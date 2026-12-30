import React, { useCallback, useEffect, useRef, useState } from 'react'
import { DialogItem, MessageItem } from '../../../types/telegram'
import { AudioResourceManager, VoiceVisualizerSession } from '../../../utils/audioResourceManager'
import { isWebmBuffer, remuxWebmOpusToOgg } from '../../../utils/webmOpusToOgg'

export type VideoNoteShape = 'circle' | 'rounded-square' | 'heart' | 'star' | 'hexagon'

export interface VideoNoteShapeOption {
  id: VideoNoteShape
  label: string
  emoji: string
  clipPath: string
  borderRadius?: string
}

export const VIDEO_NOTE_SHAPES: VideoNoteShapeOption[] = [
  {
    id: 'circle',
    label: 'Circle',
    emoji: '⚪',
    clipPath: 'circle(50% at 50% 50%)',
    borderRadius: '9999px',
  },
  {
    id: 'rounded-square',
    label: 'Squircle',
    emoji: '▢',
    clipPath: 'inset(0% round 24%)',
    borderRadius: '24%',
  },
  {
    id: 'heart',
    label: 'Heart',
    emoji: '❤️',
    clipPath:
      'polygon(50% 92%, 14% 58%, 4% 38%, 8% 18%, 24% 8%, 40% 12%, 50% 24%, 60% 12%, 76% 8%, 92% 18%, 96% 38%, 86% 58%)',
  },
  {
    id: 'star',
    label: 'Star',
    emoji: '⭐',
    clipPath:
      'polygon(50% 2%, 63% 35%, 98% 38%, 71% 61%, 79% 96%, 50% 77%, 21% 96%, 29% 61%, 2% 38%, 37% 35%)',
  },
  {
    id: 'hexagon',
    label: 'Hexagon',
    emoji: '⬡',
    clipPath: 'polygon(25% 4%, 75% 4%, 98% 50%, 75% 96%, 25% 96%, 2% 50%)',
  },
]

const VALID_SHAPES = new Set<VideoNoteShape>(['circle', 'rounded-square', 'heart', 'star', 'hexagon'])
const VIDEO_NOTE_SHAPE_STORAGE_KEY = 'guidegram_video_note_shapes_v1'
const MAX_CACHED_SHAPES = 120
const sentVideoNoteShapeCache = new Map<string, VideoNoteShape>()

function loadPersistedShapes(): void {
  if (typeof window === 'undefined' || sentVideoNoteShapeCache.size > 0) return
  try {
    const raw = window.localStorage.getItem(VIDEO_NOTE_SHAPE_STORAGE_KEY)
    if (!raw) return
    const parsed = JSON.parse(raw) as Record<string, VideoNoteShape>
    for (const [k, v] of Object.entries(parsed)) {
      if (VALID_SHAPES.has(v)) sentVideoNoteShapeCache.set(k, v)
    }
  } catch {}
}

export function rememberVideoNoteShape(key: string, shape: VideoNoteShape): void {
  if (!key || !VALID_SHAPES.has(shape)) return
  loadPersistedShapes()
  if (sentVideoNoteShapeCache.has(key)) sentVideoNoteShapeCache.delete(key)
  while (sentVideoNoteShapeCache.size >= MAX_CACHED_SHAPES) {
    const oldest = sentVideoNoteShapeCache.keys().next().value
    if (oldest === undefined) break
    sentVideoNoteShapeCache.delete(oldest)
  }
  sentVideoNoteShapeCache.set(key, shape)
  if (typeof window !== 'undefined') {
    try {
      const obj: Record<string, VideoNoteShape> = {}
      for (const [k, v] of sentVideoNoteShapeCache.entries()) obj[k] = v
      window.localStorage.setItem(VIDEO_NOTE_SHAPE_STORAGE_KEY, JSON.stringify(obj))
    } catch {}
  }
}

export function getVideoNoteClipStyle(shape: VideoNoteShape): React.CSSProperties {
  const opt = VIDEO_NOTE_SHAPES.find((s) => s.id === shape) || VIDEO_NOTE_SHAPES[0]
  return {
    clipPath: opt.clipPath,
    WebkitClipPath: opt.clipPath,
    borderRadius: opt.borderRadius,
  }
}

export function resolveVideoNoteShape(msg: Partial<MessageItem> & Record<string, any>): VideoNoteShape {
  loadPersistedShapes()
  const extractShape = (candidate: unknown): VideoNoteShape | null => {
    if (!candidate) return null
    if (typeof candidate === 'string') {
      const norm = candidate.trim().toLowerCase() as VideoNoteShape
      if (VALID_SHAPES.has(norm)) return norm
      try {
        return extractShape(JSON.parse(candidate))
      } catch {
        return null
      }
    }
    if (typeof candidate === 'object') {
      const obj = candidate as Record<string, any>
      const direct = obj.shape || obj.mask || obj.videoShape
      if (typeof direct === 'string' && VALID_SHAPES.has(direct.toLowerCase() as VideoNoteShape)) {
        return direct.toLowerCase() as VideoNoteShape
      }
      if (Array.isArray(obj.events)) {
        for (const ev of obj.events) {
          const found = extractShape(ev)
          if (found) return found
        }
      }
    }
    return null
  }

  const fromMeta =
    extractShape(msg?.mediaMeta?.display_metadata) ||
    extractShape(msg?.mediaMeta?.displayMetadata) ||
    extractShape(msg?.mediaMeta?.shape) ||
    extractShape(msg?.display_metadata) ||
    extractShape(msg?.displayMetadata)
  if (fromMeta) return fromMeta

  if (msg?.id && sentVideoNoteShapeCache.has(`msg:${msg.id}`)) {
    return sentVideoNoteShapeCache.get(`msg:${msg.id}`)!
  }
  if (msg?.mediaFileName && sentVideoNoteShapeCache.has(`file:${msg.mediaFileName}`)) {
    return sentVideoNoteShapeCache.get(`file:${msg.mediaFileName}`)!
  }
  return 'circle'
}

export const VOICE_AUDIO_CONSTRAINTS: MediaTrackConstraints = {
  echoCancellation: true,
  noiseSuppression: true,
  autoGainControl: false,
  channelCount: 1,
}

const PRE_ROLL_WARMUP_MS = 160
const PRE_ROLL_BUFFER_SECONDS = 0.25

/**
 * Bounded circular PCM buffer for CAP-037 pre-roll capture so the initial
 * ~160-250ms of speech isn't lost to hardware/MediaRecorder startup latency.
 */
export class PreRollPcmRingBuffer {
  public readonly capacitySamples: number
  private readonly buffer: Float32Array
  private writeIndex = 0
  private totalWritten = 0

  constructor(capacitySamples: number) {
    this.capacitySamples = capacitySamples
    this.buffer = new Float32Array(Math.max(1024, capacitySamples))
  }

  push(samples: Float32Array): void {
    const cap = this.buffer.length
    for (let i = 0; i < samples.length; i++) {
      this.buffer[this.writeIndex] = samples[i]
      this.writeIndex = (this.writeIndex + 1) % cap
    }
    this.totalWritten = Math.min(cap, this.totalWritten + samples.length)
  }

  /**
   * Drains non-silent leading-trimmed PCM frames for seamless flush before
   * opening the live gain gate.
   */
  drainTrimmed(silenceThreshold = 0.0025): Float32Array {
    if (this.totalWritten === 0) return new Float32Array(0)
    const cap = this.buffer.length
    const out = new Float32Array(this.totalWritten)
    const start = (this.writeIndex - this.totalWritten + cap) % cap
    for (let i = 0; i < this.totalWritten; i++) {
      out[i] = this.buffer[(start + i) % cap]
    }
    let firstActive = 0
    while (firstActive < out.length && Math.abs(out[firstActive]) < silenceThreshold) {
      firstActive++
    }
    this.totalWritten = 0
    this.writeIndex = 0
    if (firstActive >= out.length) return new Float32Array(0)
    const leadInStart = Math.max(0, firstActive - 128)
    return out.slice(leadInStart)
  }

  clear(): void {
    this.totalWritten = 0
    this.writeIndex = 0
  }
}

async function requestAudioStreamWithPreRollConstraints(): Promise<MediaStream> {
  try {
    return await navigator.mediaDevices.getUserMedia({ audio: VOICE_AUDIO_CONSTRAINTS })
  } catch {
    return await navigator.mediaDevices.getUserMedia({ audio: true })
  }
}

export interface UseVideoNoteRecorderParams {
  chat: DialogItem | null
  replyMessage: MessageItem | null
  setReplyMessage: React.Dispatch<React.SetStateAction<MessageItem | null>>
  activeTopicId: number | null
  isMonoforumChat: boolean
  activeMonoforumPeerId: string | null
  onSendMedia?: (filePath: string, options?: any) => Promise<void> | void
  showToast: (msg: string, variant?: 'success' | 'error') => void
}

export function useVideoNoteRecorder({
  chat,
  replyMessage,
  setReplyMessage,
  activeTopicId,
  isMonoforumChat,
  activeMonoforumPeerId,
  onSendMedia,
  showToast,
}: UseVideoNoteRecorderParams) {
  const [isRecordingVideoNote, setIsRecordingVideoNote] = useState(false)
  const [videoNoteDuration, setVideoNoteDuration] = useState(0)
  const [videoNoteShape, setVideoNoteShape] = useState<VideoNoteShape>('circle')
  const [videoNoteStream, setVideoNoteStream] = useState<MediaStream | null>(null)
  const [isUploadingVideoNote, setIsUploadingVideoNote] = useState(false)

  const videoRecorderRef = useRef<MediaRecorder | null>(null)
  const videoStreamRef = useRef<MediaStream | null>(null)
  const videoTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const videoChunksRef = useRef<Blob[]>([])
  const selectedShapeRef = useRef<VideoNoteShape>('circle')
  selectedShapeRef.current = videoNoteShape

  const cleanupVideoStreams = useCallback(() => {
    if (videoTimerRef.current) {
      clearInterval(videoTimerRef.current)
      videoTimerRef.current = null
    }
    if (videoStreamRef.current) {
      AudioResourceManager.stopMediaStream(videoStreamRef.current)
      videoStreamRef.current = null
    }
    setVideoNoteStream(null)
  }, [])

  const handleStartVideoNoteRecording = useCallback(async (initialShape?: VideoNoteShape) => {
    if (initialShape && VALID_SHAPES.has(initialShape)) {
      setVideoNoteShape(initialShape)
      selectedShapeRef.current = initialShape
    }
    try {
      let stream: MediaStream
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 480 }, height: { ideal: 480 }, facingMode: 'user' },
          audio: VOICE_AUDIO_CONSTRAINTS,
        })
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true })
      }
      videoStreamRef.current = stream
      setVideoNoteStream(stream)

      const mimeCandidates = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4']
      const mimeType = mimeCandidates.find((m) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m)) || ''
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream)
      videoRecorderRef.current = recorder
      videoChunksRef.current = []
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) videoChunksRef.current.push(e.data)
      }
      recorder.start(100)
      setIsRecordingVideoNote(true)
      setVideoNoteDuration(0)
      window.guidegram?.sendTyping?.(chat?.accountId || '', chat?.id || '', 'record_round').catch(() => {})

      videoTimerRef.current = setInterval(() => {
        setVideoNoteDuration((prev) => {
          const next = prev + 1
          if (next % 4 === 0 && chat?.accountId && chat?.id) {
            window.guidegram?.sendTyping?.(chat.accountId, chat.id, 'record_round').catch(() => {})
          }
          return next
        })
      }, 1000)
    } catch {
      cleanupVideoStreams()
      showToast('Camera or microphone access denied', 'error')
    }
  }, [chat?.accountId, chat?.id, cleanupVideoStreams, showToast])

  const handleCancelVideoNoteRecording = useCallback(() => {
    if (chat?.accountId && chat?.id) window.guidegram?.sendTyping?.(chat.accountId, chat.id, 'cancel').catch(() => {})
    if (videoRecorderRef.current && videoRecorderRef.current.state !== 'inactive') {
      videoRecorderRef.current.onstop = null
      videoRecorderRef.current.stop()
    }
    cleanupVideoStreams()
    videoChunksRef.current = []
    setIsRecordingVideoNote(false)
    setVideoNoteDuration(0)
    showToast('Video note cancelled')
  }, [chat?.accountId, chat?.id, cleanupVideoStreams, showToast])

  const handleStopAndSendVideoNoteRecording = useCallback(() => {
    if (!videoRecorderRef.current || videoRecorderRef.current.state === 'inactive') return
    if (videoNoteDuration < 1) {
      showToast('Video message too short')
      handleCancelVideoNoteRecording()
      return
    }
    if (videoTimerRef.current) {
      clearInterval(videoTimerRef.current)
      videoTimerRef.current = null
    }
    setIsUploadingVideoNote(true)
    if (chat?.accountId && chat?.id) window.guidegram?.sendTyping?.(chat.accountId, chat.id, 'upload_round').catch(() => {})

    const recorder = videoRecorderRef.current
    const duration = videoNoteDuration
    const chosenShape = selectedShapeRef.current
    recorder.onstop = async () => {
      try {
        const blob = new Blob(videoChunksRef.current, { type: recorder.mimeType || 'video/webm' })
        const buffer = await blob.arrayBuffer()
        const ext = (recorder.mimeType || '').includes('mp4') ? 'mp4' : 'webm'
        const fileName = `video_note_${chosenShape}_${Date.now()}.${ext}`
        rememberVideoNoteShape(`file:${fileName}`, chosenShape)
        const tempPath = await window.guidegram.saveTempFile({ buffer, filename: fileName })
        const monoforumPeerId = isMonoforumChat ? (activeMonoforumPeerId || replyMessage?.savedPeerId || undefined) : undefined
        const displayMetadata = {
          shape: chosenShape,
          mask: chosenShape,
          events: [{ type: 'shape', shape: chosenShape, time: 0 }],
        }
        const opts: Record<string, unknown> = {
          isRoundVideo: true,
          roundMessage: true,
          mediaType: 'video',
          duration,
          width: 480,
          height: 480,
          replyToMsgId: replyMessage?.id ?? activeTopicId ?? undefined,
          monoforumPeerId,
          display_metadata: displayMetadata,
          displayMetadata,
        }
        if (onSendMedia) await onSendMedia(tempPath, opts)
        else if (chat?.accountId && chat?.id && window.guidegram?.sendMedia) {
          await window.guidegram.sendMedia(chat.accountId, chat.id, tempPath, opts as any)
        }
        setReplyMessage(null)
        showToast(`Video note sent (${chosenShape})`)
      } catch (err) {
        console.error('Failed to send video note:', err)
        showToast('Failed to send video note', 'error')
      } finally {
        cleanupVideoStreams()
        setIsUploadingVideoNote(false)
        setIsRecordingVideoNote(false)
        setVideoNoteDuration(0)
        videoChunksRef.current = []
      }
    }
    recorder.stop()
  }, [
    activeMonoforumPeerId, activeTopicId, chat?.accountId, chat?.id, cleanupVideoStreams,
    handleCancelVideoNoteRecording, isMonoforumChat, onSendMedia, replyMessage?.id, replyMessage?.savedPeerId,
    setReplyMessage, showToast, videoNoteDuration,
  ])

  useEffect(() => {
    return () => {
      if (videoRecorderRef.current && videoRecorderRef.current.state !== 'inactive') {
        videoRecorderRef.current.onstop = null
        videoRecorderRef.current.stop()
      }
      cleanupVideoStreams()
    }
  }, [cleanupVideoStreams])

  return {
    isRecordingVideoNote,
    videoNoteDuration,
    videoNoteShape,
    setVideoNoteShape,
    videoNoteStream,
    isUploadingVideoNote,
    handleStartVideoNoteRecording,
    handleCancelVideoNoteRecording,
    handleStopAndSendVideoNoteRecording,
  }
}

interface UseVoiceRecorderParams {
  chat: DialogItem | null
  replyMessage: MessageItem | null
  setReplyMessage: React.Dispatch<React.SetStateAction<MessageItem | null>>
  activeTopicId: number | null
  isMonoforumChat: boolean
  activeMonoforumPeerId: string | null
  onSendMedia?: (filePath: string, options?: any) => Promise<void> | void
  showToast: (msg: string, variant?: 'success' | 'error') => void
}

interface PreRollAudioGraph {
  ctx: AudioContext
  sourceNode: MediaStreamAudioSourceNode
  compressorNode: DynamicsCompressorNode
  gateGainNode: GainNode
  destNode: MediaStreamAudioDestinationNode
  processorNode: ScriptProcessorNode | null
  sinkGainNode: GainNode | null
  ringBuffer: PreRollPcmRingBuffer
  warmupTimer: ReturnType<typeof setTimeout> | null
  flushed: boolean
}

export function useVoiceRecorder({
  chat,
  replyMessage,
  setReplyMessage,
  activeTopicId,
  isMonoforumChat,
  activeMonoforumPeerId,
  onSendMedia,
  showToast,
}: UseVoiceRecorderParams) {
  const [isRecordingVoice, setIsRecordingVoice] = useState(false)
  const [recordingDuration, setRecordingDuration] = useState(0)
  const [recordingWaveform, setRecordingWaveform] = useState<number[]>([30, 45, 60, 40, 70, 55, 80, 50, 40, 60, 45, 30])
  const [isUploadingVoice, setIsUploadingVoice] = useState(false)

  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const mediaStreamRef = useRef<MediaStream | null>(null)
  const visualizerSessionRef = useRef<VoiceVisualizerSession | null>(null)
  const recordingTimerRef = useRef<NodeJS.Timeout | null>(null)
  const recordingChunksRef = useRef<Blob[]>([])
  const preRollGraphRef = useRef<PreRollAudioGraph | null>(null)

  const videoNote = useVideoNoteRecorder({
    chat,
    replyMessage,
    setReplyMessage,
    activeTopicId,
    isMonoforumChat,
    activeMonoforumPeerId,
    onSendMedia,
    showToast,
  })

  const cleanupStreams = () => {
    if (recordingTimerRef.current) { clearInterval(recordingTimerRef.current); recordingTimerRef.current = null }
    if (visualizerSessionRef.current) { visualizerSessionRef.current.stop(); visualizerSessionRef.current = null }
    const graph = preRollGraphRef.current
    if (graph) {
      if (graph.warmupTimer) clearTimeout(graph.warmupTimer)
      try { graph.processorNode?.disconnect() } catch {}
      try { graph.sinkGainNode?.disconnect() } catch {}
      try { graph.sourceNode.disconnect() } catch {}
      try { graph.compressorNode.disconnect() } catch {}
      try { graph.gateGainNode.disconnect() } catch {}
      graph.ringBuffer.clear()
      AudioResourceManager.closeAudioContext(graph.ctx).catch(() => {})
      preRollGraphRef.current = null
    }
    if (mediaStreamRef.current) { AudioResourceManager.stopMediaStream(mediaStreamRef.current); mediaStreamRef.current = null }
  }

  const flushPreRollAndStartRecorder = (recorder: MediaRecorder) => {
    const graph = preRollGraphRef.current
    if (!graph || graph.flushed) {
      if (recorder.state === 'inactive') recorder.start(100)
      return
    }
    graph.flushed = true
    if (graph.warmupTimer) {
      clearTimeout(graph.warmupTimer)
      graph.warmupTimer = null
    }
    const { ctx, ringBuffer, destNode, gateGainNode } = graph
    const preRollPcm = ringBuffer.drainTrimmed()
    if (recorder.state === 'inactive') {
      recorder.start(100)
    }

    const now = ctx.currentTime
    if (preRollPcm.length > 0) {
      const audioBuf = ctx.createBuffer(1, preRollPcm.length, ctx.sampleRate)
      audioBuf.getChannelData(0).set(preRollPcm)
      const preSource = ctx.createBufferSource()
      preSource.buffer = audioBuf
      preSource.connect(destNode)
      preSource.start(now)
      const preDuration = preRollPcm.length / ctx.sampleRate
      gateGainNode.gain.setValueAtTime(1.15, now + preDuration)
    } else {
      gateGainNode.gain.setValueAtTime(1.15, now)
    }
  }

  const handleStartRecording = async () => {
    try {
      const stream = await requestAudioStreamWithPreRollConstraints()
      mediaStreamRef.current = stream
      let mimeType = 'audio/webm;codecs=opus'
      if (MediaRecorder.isTypeSupported('audio/ogg;codecs=opus')) mimeType = 'audio/ogg;codecs=opus'
      else if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) mimeType = 'audio/webm;codecs=opus'

      let recordStream = stream
      const AudioCtxClass =
        typeof window !== 'undefined'
          ? window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
          : undefined

      if (AudioCtxClass) {
        try {
          const ctx = new AudioCtxClass()
          if (ctx.state === 'suspended') {
            await ctx.resume().catch(() => {})
          }
          if (typeof ctx.createMediaStreamDestination === 'function') {
            const sourceNode = ctx.createMediaStreamSource(stream)
            const compressorNode = ctx.createDynamicsCompressor()
            compressorNode.threshold.setValueAtTime(-20, ctx.currentTime)
            compressorNode.knee.setValueAtTime(12, ctx.currentTime)
            compressorNode.ratio.setValueAtTime(4, ctx.currentTime)
            compressorNode.attack.setValueAtTime(0, ctx.currentTime)
            compressorNode.release.setValueAtTime(0.15, ctx.currentTime)

            const gateGainNode = ctx.createGain()
            gateGainNode.gain.setValueAtTime(0, ctx.currentTime)

            const destNode = ctx.createMediaStreamDestination()
            sourceNode.connect(compressorNode)
            compressorNode.connect(gateGainNode)
            gateGainNode.connect(destNode)

            const ringBuffer = new PreRollPcmRingBuffer(Math.ceil((ctx.sampleRate || 48000) * PRE_ROLL_BUFFER_SECONDS))
            let processorNode: ScriptProcessorNode | null = null
            let sinkGainNode: GainNode | null = null
            if (typeof ctx.createScriptProcessor === 'function') {
              processorNode = ctx.createScriptProcessor(1024, 1, 1)
              sinkGainNode = ctx.createGain()
              sinkGainNode.gain.setValueAtTime(0, ctx.currentTime)
              processorNode.onaudioprocess = (ev) => {
                if (!preRollGraphRef.current || preRollGraphRef.current.flushed) return
                ringBuffer.push(ev.inputBuffer.getChannelData(0))
              }
              sourceNode.connect(processorNode)
              processorNode.connect(sinkGainNode)
              sinkGainNode.connect(ctx.destination)
            }

            recordStream = destNode.stream
            preRollGraphRef.current = {
              ctx,
              sourceNode,
              compressorNode,
              gateGainNode,
              destNode,
              processorNode,
              sinkGainNode,
              ringBuffer,
              warmupTimer: null,
              flushed: false,
            }
          } else {
            AudioResourceManager.closeAudioContext(ctx).catch(() => {})
          }
        } catch {
          // Fall back to direct MediaStream recording if WebAudio graph fails
        }
      }

      const recorder = new MediaRecorder(recordStream, { mimeType })
      mediaRecorderRef.current = recorder
      recordingChunksRef.current = []
      recorder.ondataavailable = (e) => { if (e.data && e.data.size > 0) recordingChunksRef.current.push(e.data) }

      visualizerSessionRef.current = AudioResourceManager.createVoiceVisualizer(stream, (sampled) => setRecordingWaveform(sampled))

      if (preRollGraphRef.current) {
        preRollGraphRef.current.warmupTimer = setTimeout(() => {
          if (mediaRecorderRef.current === recorder) {
            flushPreRollAndStartRecorder(recorder)
          }
        }, PRE_ROLL_WARMUP_MS)
      } else {
        recorder.start(100)
      }

      setIsRecordingVoice(true)
      setRecordingDuration(0)
      window.guidegram?.sendTyping?.(chat?.accountId || '', chat?.id || '', 'record_voice').catch(() => {})

      recordingTimerRef.current = setInterval(() => {
        setRecordingDuration((prev) => {
          const next = prev + 1
          if (next % 4 === 0 && chat?.accountId && chat?.id) {
            window.guidegram?.sendTyping?.(chat.accountId, chat.id, 'record_voice').catch(() => {})
          }
          return next
        })
      }, 1000)
    } catch {
      cleanupStreams()
      showToast('Microphone access denied or audio device not found')
    }
  }

  const handleCancelRecording = () => {
    if (chat?.accountId && chat?.id) window.guidegram?.sendTyping?.(chat.accountId, chat.id, 'cancel').catch(() => {})
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.onstop = null
      mediaRecorderRef.current.stop()
    }
    cleanupStreams()
    recordingChunksRef.current = []
    setIsRecordingVoice(false)
    setRecordingDuration(0)
    showToast('Recording cancelled')
  }

  const handleStopAndSendRecording = () => {
    if (!mediaRecorderRef.current) return
    if (mediaRecorderRef.current.state === 'inactive') {
      if (preRollGraphRef.current && !preRollGraphRef.current.flushed) {
        flushPreRollAndStartRecorder(mediaRecorderRef.current)
      }
      if (mediaRecorderRef.current.state === 'inactive') return
    }
    if (recordingDuration < 1) {
      showToast('Voice message too short')
      handleCancelRecording()
      return
    }
    if (recordingTimerRef.current) { clearInterval(recordingTimerRef.current); recordingTimerRef.current = null }
    if (visualizerSessionRef.current) { visualizerSessionRef.current.stop(); visualizerSessionRef.current = null }
    setIsUploadingVoice(true)
    if (chat?.accountId && chat?.id) window.guidegram?.sendTyping?.(chat.accountId, chat.id, 'upload_voice').catch(() => {})

    const recorder = mediaRecorderRef.current
    const duration = recordingDuration
    recorder.onstop = async () => {
      try {
        const blob = new Blob(recordingChunksRef.current, { type: recorder.mimeType })
        let buffer: ArrayBuffer | Uint8Array = await blob.arrayBuffer()
        if (isWebmBuffer(buffer)) {
          try { buffer = remuxWebmOpusToOgg(buffer) } catch (err) { console.error('WebM->OGG failed:', err) }
        }
        const tempPath = await window.guidegram.saveTempFile({ buffer, filename: `voice_${Date.now()}.ogg` })
        const voiceMonoforumPeerId = isMonoforumChat ? (activeMonoforumPeerId || replyMessage?.savedPeerId || undefined) : undefined
        const opts = { isVoice: true, duration, replyToMsgId: replyMessage?.id ?? activeTopicId ?? undefined, monoforumPeerId: voiceMonoforumPeerId }
        if (onSendMedia) await onSendMedia(tempPath, opts)
        else if (chat?.accountId && chat?.id && window.guidegram?.sendMedia) await window.guidegram.sendMedia(chat.accountId, chat.id, tempPath, opts)
        setReplyMessage(null)
        showToast('Voice message sent')
      } catch (err) {
        console.error('Failed to send voice message:', err)
        showToast('Failed to send voice message')
      } finally {
        cleanupStreams()
        setIsUploadingVoice(false)
        setIsRecordingVoice(false)
        setRecordingDuration(0)
        recordingChunksRef.current = []
      }
    }
    recorder.stop()
  }

  useEffect(() => {
    return () => {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.onstop = null
        mediaRecorderRef.current.stop()
      }
      cleanupStreams()
    }
  }, [])

  return {
    isRecordingVoice,
    recordingDuration,
    recordingWaveform,
    isUploadingVoice,
    handleStartRecording,
    handleCancelRecording,
    handleStopAndSendRecording,
    ...videoNote,
  }
}
