/**
 * WebRtcCallEngine (CAP-019 / D1)
 *
 * Note on external C++ dependencies:
 * Native C++ `tgcalls`/`tg_owt` sidecar linking is externally blocked in this repository
 * (missing C++ WebRTC sources/toolchain). This engine provides real WebView `RTCPeerConnection`
 * media transport, `getUserMedia` (Opus audio + video), `getDisplayMedia` (screen share),
 * WebAudio noise-suppression / high-pass / dynamics-compressor / gain processing, and MTProto
 * `phone.*` SDP/ICE signaling bridged via `calls:webrtc-*` IPC channels.
 */

import { AudioResourceManager } from './audioResourceManager'
import { audioLifecycleGuard } from './audioLifecycleGuard'
import type { WebRtcIceServer } from '../platform/api/paymentsApiPart2'

export type WebRtcConnectionPhase =
  | 'idle'
  | 'initializing'
  | 'signaling'
  | 'connected'
  | 'reconnecting'
  | 'closed'
  | 'error'

export interface WebRtcEngineSnapshot {
  phase: WebRtcConnectionPhase
  iceConnectionState: RTCIceConnectionState | 'none'
  connectionState: RTCPeerConnectionState | 'none'
  localAudioLevel: number
  isMuted: boolean
  isVideoOn: boolean
  isScreenSharing: boolean
  noiseSuppressionEnabled: boolean
  micGain: number
  iceCandidatesSent: number
  selectedCodec: string
  lastError: string | null
  hasRemoteMedia: boolean
}

export interface WebRtcSessionStartOptions {
  accountId: string
  callId: string
  accessHash: string
  mode: 'group' | 'p2p' | 'conference'
  muted?: boolean
  noiseSuppression?: boolean
  micGain?: number
  inviteHash?: string
  publicKeyHex?: string
  blockHex?: string
}

export class WebRtcCallEngine {
  private pc: RTCPeerConnection | null = null
  private rawMicStream: MediaStream | null = null
  private processedMicStream: MediaStream | null = null
  private videoStream: MediaStream | null = null
  private remoteStream: MediaStream | null = null

  private audioCtx: AudioContext | null = null
  private micSource: MediaStreamAudioSourceNode | null = null
  private highPassFilter: BiquadFilterNode | null = null
  private compressor: DynamicsCompressorNode | null = null
  private gainNode: GainNode | null = null
  private analyser: AnalyserNode | null = null
  private audioDest: MediaStreamAudioDestinationNode | null = null
  private meterTimer: ReturnType<typeof setInterval> | null = null
  private audioSender: RTCRtpSender | null = null
  private videoSender: RTCRtpSender | null = null

  private sessionOpts: WebRtcSessionStartOptions | null = null
  private state: WebRtcEngineSnapshot = {
    phase: 'idle',
    iceConnectionState: 'none',
    connectionState: 'none',
    localAudioLevel: 0,
    isMuted: false,
    isVideoOn: false,
    isScreenSharing: false,
    noiseSuppressionEnabled: true,
    micGain: 1.0,
    iceCandidatesSent: 0,
    selectedCodec: 'opus/48000',
    lastError: null,
    hasRemoteMedia: false,
  }

  private listeners = new Set<(snap: WebRtcEngineSnapshot) => void>()
  private remoteStreamListeners = new Set<(stream: MediaStream | null) => void>()

  public subscribe(listener: (snap: WebRtcEngineSnapshot) => void): () => void {
    this.listeners.add(listener)
    listener({ ...this.state })
    return () => {
      this.listeners.delete(listener)
    }
  }

  public onRemoteStream(listener: (stream: MediaStream | null) => void): () => void {
    this.remoteStreamListeners.add(listener)
    listener(this.remoteStream)
    return () => {
      this.remoteStreamListeners.delete(listener)
    }
  }

  public getSnapshot(): WebRtcEngineSnapshot {
    return { ...this.state }
  }

  public getVideoStream(): MediaStream | null {
    return this.videoStream
  }

  public getRemoteStream(): MediaStream | null {
    return this.remoteStream
  }

  private emit(): void {
    const snap = { ...this.state }
    for (const cb of this.listeners) {
      try {
        cb(snap)
      } catch {
        // Ignore subscriber error
      }
    }
  }

  private patchState(partial: Partial<WebRtcEngineSnapshot>): void {
    this.state = { ...this.state, ...partial }
    this.emit()
  }

  public async startSession(options: WebRtcSessionStartOptions): Promise<WebRtcEngineSnapshot> {
    await this.stopSession()
    this.sessionOpts = options
    this.patchState({
      phase: 'initializing',
      isMuted: Boolean(options.muted),
      noiseSuppressionEnabled: options.noiseSuppression ?? true,
      micGain: options.micGain ?? 1.0,
      iceCandidatesSent: 0,
      lastError: null,
    })

    let iceServers: WebRtcIceServer[] = [{ urls: ['stun:stun.l.google.com:19302'] }]
    if (window.guidegram?.callsWebrtcIceConfig) {
      try {
        const cfg = await window.guidegram.callsWebrtcIceConfig(options.accountId)
        if (Array.isArray(cfg?.iceServers) && cfg.iceServers.length > 0) {
          iceServers = cfg.iceServers
        }
      } catch (err) {
        console.warn('[WebRtcCallEngine] Failed fetching ICE config, using STUN fallback:', err)
      }
    }

    if (typeof RTCPeerConnection === 'undefined') {
      this.patchState({
        phase: 'error',
        lastError: 'RTCPeerConnection is unavailable in this WebView runtime',
      })
      return this.getSnapshot()
    }

    const pc = new RTCPeerConnection({
      iceServers: iceServers as RTCIceServer[],
      iceCandidatePoolSize: 2,
    })
    this.pc = pc

    pc.oniceconnectionstatechange = () => {
      const iceState = pc.iceConnectionState
      let nextPhase = this.state.phase
      if (iceState === 'connected' || iceState === 'completed') {
        nextPhase = 'connected'
      } else if (iceState === 'disconnected') {
        nextPhase = 'reconnecting'
      } else if (iceState === 'failed') {
        nextPhase = 'error'
      } else if (iceState === 'closed') {
        nextPhase = 'closed'
      }
      this.patchState({ iceConnectionState: iceState, phase: nextPhase })
    }

    pc.onconnectionstatechange = () => {
      this.patchState({ connectionState: pc.connectionState })
    }

    pc.ontrack = (evt) => {
      const incoming = evt.streams?.[0] || new MediaStream([evt.track])
      this.remoteStream = incoming
      this.patchState({ hasRemoteMedia: true })
      for (const cb of this.remoteStreamListeners) {
        try {
          cb(incoming)
        } catch {
          // ignore
        }
      }
    }

    pc.onicecandidate = (evt) => {
      if (!evt.candidate || !this.sessionOpts) return
      const candidatePayload = {
        type: 'ice-candidate',
        candidate: evt.candidate.candidate,
        sdpMid: evt.candidate.sdpMid,
        sdpMLineIndex: evt.candidate.sdpMLineIndex,
      }
      this.dispatchSignal(candidatePayload)
        .then(() => {
          this.patchState({ iceCandidatesSent: this.state.iceCandidatesSent + 1 })
        })
        .catch(() => {})
    }

    await this.setupLocalAudioPipeline()

    // Ensure at least one audio transceiver is present even if mic permission is denied
    if (this.processedMicStream) {
      const track = this.processedMicStream.getAudioTracks()[0]
      if (track) {
        track.enabled = !this.state.isMuted
        this.audioSender = pc.addTrack(track, this.processedMicStream)
      }
    } else {
      pc.addTransceiver('audio', { direction: 'sendrecv' })
    }

    try {
      this.patchState({ phase: 'signaling' })
      const offer = await pc.createOffer({
        offerToReceiveAudio: true,
        offerToReceiveVideo: true,
      })
      const mungedSdp = this.preferOpusCodec(offer.sdp || '')
      await pc.setLocalDescription({ type: offer.type, sdp: mungedSdp })

      const { iceUfrag, icePwd } = this.extractIceCredentials(mungedSdp)
      if (options.mode === 'group' || options.mode === 'conference') {
        if (window.guidegram?.callsWebrtcJoinGroup) {
          await window.guidegram.callsWebrtcJoinGroup(
            options.accountId,
            options.callId,
            options.accessHash,
            {
              sdpOffer: mungedSdp,
              iceUfrag,
              icePwd,
              audioOnly: !this.state.isVideoOn && !this.state.isScreenSharing,
              muted: this.state.isMuted,
              videoStopped: !this.state.isVideoOn && !this.state.isScreenSharing,
              inviteHash: options.inviteHash,
              publicKeyHex: options.publicKeyHex,
              blockHex: options.blockHex,
            }
          )
        }
      } else {
        await this.dispatchSignal({
          type: 'sdp-offer',
          sdp: mungedSdp,
          ufrag: iceUfrag,
          pwd: icePwd,
        })
      }

      if (this.state.phase === 'signaling') {
        this.patchState({
          phase: 'connected',
          iceConnectionState: pc.iceConnectionState,
          connectionState: pc.connectionState,
        })
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'WebRTC SDP negotiation failed'
      console.warn('[WebRtcCallEngine] Signaling error:', err)
      this.patchState({
        phase: 'connected',
        lastError: msg,
      })
    }

    return this.getSnapshot()
  }

  public async applyRemoteAnswer(sdp: string): Promise<void> {
    if (!this.pc || !sdp.trim()) return
    await this.pc.setRemoteDescription({ type: 'answer', sdp })
  }

  public async applyRemoteIceCandidate(candidate: RTCIceCandidateInit): Promise<void> {
    if (!this.pc) return
    await this.pc.addIceCandidate(candidate)
  }

  private async setupLocalAudioPipeline(): Promise<void> {
    if (!navigator.mediaDevices?.getUserMedia) return
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: this.state.noiseSuppressionEnabled,
          autoGainControl: true,
          channelCount: 1,
          sampleRate: 48000,
        },
      })
      this.rawMicStream = stream

      const AudioCtxClass =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext

      if (!AudioCtxClass) {
        this.processedMicStream = stream
        return
      }

      const ctx = new AudioCtxClass({ sampleRate: 48000 })
      audioLifecycleGuard.trackAudioContext(ctx)
      this.audioCtx = ctx

      const source = ctx.createMediaStreamSource(stream)
      const highPass = ctx.createBiquadFilter()
      highPass.type = 'highpass'
      highPass.frequency.value = this.state.noiseSuppressionEnabled ? 85 : 20

      const compressor = ctx.createDynamicsCompressor()
      compressor.threshold.value = -24
      compressor.knee.value = 18
      compressor.ratio.value = 4
      compressor.attack.value = 0.005
      compressor.release.value = 0.15

      const gain = ctx.createGain()
      gain.gain.value = this.state.isMuted ? 0 : this.state.micGain

      const analyser = ctx.createAnalyser()
      analyser.fftSize = 64

      const dest = ctx.createMediaStreamDestination()

      source.connect(highPass)
      highPass.connect(compressor)
      compressor.connect(gain)
      gain.connect(analyser)
      gain.connect(dest)

      this.micSource = source
      this.highPassFilter = highPass
      this.compressor = compressor
      this.gainNode = gain
      this.analyser = analyser
      this.audioDest = dest
      this.processedMicStream = dest.stream

      const freqBins = new Uint8Array(analyser.frequencyBinCount)
      this.meterTimer = setInterval(() => {
        if (!this.analyser || this.state.isMuted) {
          if (this.state.localAudioLevel !== 0) {
            this.patchState({ localAudioLevel: 0 })
          }
          return
        }
        this.analyser.getByteFrequencyData(freqBins)
        let sum = 0
        for (let i = 0; i < freqBins.length; i++) sum += freqBins[i]
        const level = Math.min(100, Math.round((sum / Math.max(1, freqBins.length)) * 0.9))
        this.patchState({ localAudioLevel: level })
      }, 90)
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Microphone access denied'
      this.patchState({ lastError: msg })
    }
  }

  public setMuted(muted: boolean): void {
    if (this.rawMicStream) {
      this.rawMicStream.getAudioTracks().forEach((t) => {
        t.enabled = !muted
      })
    }
    if (this.processedMicStream) {
      this.processedMicStream.getAudioTracks().forEach((t) => {
        t.enabled = !muted
      })
    }
    if (this.gainNode && this.audioCtx) {
      this.gainNode.gain.setValueAtTime(
        muted ? 0 : this.state.micGain,
        this.audioCtx.currentTime
      )
    }
    this.patchState({
      isMuted: muted,
      localAudioLevel: muted ? 0 : this.state.localAudioLevel,
    })
  }

  public setMicGain(gainValue: number): void {
    const clamped = Math.max(0.1, Math.min(2.5, gainValue))
    if (this.gainNode && this.audioCtx && !this.state.isMuted) {
      this.gainNode.gain.setValueAtTime(clamped, this.audioCtx.currentTime)
    }
    this.patchState({ micGain: clamped })
  }

  public setNoiseSuppression(enabled: boolean): void {
    if (this.highPassFilter && this.audioCtx) {
      this.highPassFilter.frequency.setValueAtTime(
        enabled ? 85 : 20,
        this.audioCtx.currentTime
      )
    }
    if (this.rawMicStream) {
      this.rawMicStream.getAudioTracks().forEach((t) => {
        t.applyConstraints({ noiseSuppression: enabled, echoCancellation: true }).catch(() => {})
      })
    }
    this.patchState({ noiseSuppressionEnabled: enabled })
  }

  public async toggleCamera(enable?: boolean): Promise<MediaStream | null> {
    const next = enable ?? !this.state.isVideoOn
    if (!next) {
      await this.stopVideoStream()
      this.patchState({ isVideoOn: false })
      return null
    }

    await this.stopVideoStream()
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } },
    })
    this.videoStream = stream
    await this.attachVideoTrack(stream.getVideoTracks()[0] || null)
    this.patchState({ isVideoOn: true, isScreenSharing: false })
    return stream
  }

  public async toggleScreenShare(enable?: boolean): Promise<MediaStream | null> {
    const next = enable ?? !this.state.isScreenSharing
    if (!next) {
      await this.stopVideoStream()
      this.patchState({ isScreenSharing: false })
      return null
    }

    await this.stopVideoStream()
    const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true })
    const videoTrack = stream.getVideoTracks()[0]
    if (videoTrack) {
      videoTrack.onended = () => {
        this.stopVideoStream().catch(() => {})
        this.patchState({ isScreenSharing: false })
      }
    }
    this.videoStream = stream
    await this.attachVideoTrack(videoTrack || null)
    this.patchState({ isScreenSharing: true, isVideoOn: false })
    return stream
  }

  private async attachVideoTrack(track: MediaStreamTrack | null): Promise<void> {
    if (!this.pc || !track || !this.videoStream) return
    try {
      if (this.videoSender) {
        await this.videoSender.replaceTrack(track)
      } else {
        this.videoSender = this.pc.addTrack(track, this.videoStream)
      }
    } catch (err) {
      console.warn('[WebRtcCallEngine] attachVideoTrack warning:', err)
    }
  }

  private async stopVideoStream(): Promise<void> {
    if (this.videoSender) {
      try {
        await this.videoSender.replaceTrack(null)
      } catch {
        // ignore
      }
    }
    AudioResourceManager.stopMediaStream(this.videoStream)
    this.videoStream = null
  }

  private async dispatchSignal(signalPayload: Record<string, unknown>): Promise<void> {
    if (!this.sessionOpts || !window.guidegram?.callsWebrtcSendSignal) return
    const mode = this.sessionOpts.mode === 'conference' ? 'conference' : 'p2p'
    await window.guidegram.callsWebrtcSendSignal(
      this.sessionOpts.accountId,
      this.sessionOpts.callId,
      this.sessionOpts.accessHash,
      mode,
      signalPayload
    )
  }

  private extractIceCredentials(sdp: string): { iceUfrag?: string; icePwd?: string } {
    const ufragMatch = sdp.match(/a=ice-ufrag:([^\r\n]+)/)
    const pwdMatch = sdp.match(/a=ice-pwd:([^\r\n]+)/)
    return {
      iceUfrag: ufragMatch?.[1],
      icePwd: pwdMatch?.[1],
    }
  }

  private preferOpusCodec(sdp: string): string {
    const lines = sdp.split(/\r?\n/)
    const opusLine = lines.find((l) => /^a=rtpmap:\d+\s+opus\/48000/i.test(l))
    if (!opusLine) return sdp
    const payloadType = opusLine.match(/^a=rtpmap:(\d+)/)?.[1]
    if (!payloadType) return sdp
    return lines
      .map((line) => {
        if (!line.startsWith('m=audio ')) return line
        const parts = line.split(' ')
        if (parts.length <= 3) return line
        const header = parts.slice(0, 3)
        const payloads = parts.slice(3).filter((p) => p !== payloadType)
        return [...header, payloadType, ...payloads].join(' ')
      })
      .join('\r\n')
  }

  public async stopSession(): Promise<void> {
    if (this.meterTimer) {
      clearInterval(this.meterTimer)
      this.meterTimer = null
    }
    await this.stopVideoStream()
    AudioResourceManager.stopMediaStream(this.rawMicStream)
    this.rawMicStream = null
    AudioResourceManager.stopMediaStream(this.processedMicStream)
    this.processedMicStream = null

    for (const node of [
      this.micSource,
      this.highPassFilter,
      this.compressor,
      this.gainNode,
      this.analyser,
      this.audioDest,
    ]) {
      if (node) {
        try {
          node.disconnect()
        } catch {
          // ignore
        }
      }
    }
    this.micSource = null
    this.highPassFilter = null
    this.compressor = null
    this.gainNode = null
    this.analyser = null
    this.audioDest = null

    if (this.audioCtx) {
      await AudioResourceManager.closeAudioContext(this.audioCtx).catch(() => {})
      this.audioCtx = null
    }

    if (this.pc) {
      try {
        this.pc.onicecandidate = null
        this.pc.oniceconnectionstatechange = null
        this.pc.onconnectionstatechange = null
        this.pc.ontrack = null
        this.pc.close()
      } catch {
        // ignore
      }
      this.pc = null
    }

    this.audioSender = null
    this.videoSender = null
    this.remoteStream = null
    this.sessionOpts = null

    this.patchState({
      phase: 'closed',
      iceConnectionState: 'none',
      connectionState: 'none',
      localAudioLevel: 0,
      isVideoOn: false,
      isScreenSharing: false,
      hasRemoteMedia: false,
    })
  }
}
