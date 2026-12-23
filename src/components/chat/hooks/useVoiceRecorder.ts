import { useEffect, useRef, useState } from 'react'
import { DialogItem, MessageItem } from '../../../types/telegram'
import { AudioResourceManager, VoiceVisualizerSession } from '../../../utils/audioResourceManager'
import { isWebmBuffer, remuxWebmOpusToOgg } from '../../../utils/webmOpusToOgg'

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

  const cleanupStreams = () => {
    if (recordingTimerRef.current) { clearInterval(recordingTimerRef.current); recordingTimerRef.current = null }
    if (visualizerSessionRef.current) { visualizerSessionRef.current.stop(); visualizerSessionRef.current = null }
    if (mediaStreamRef.current) { AudioResourceManager.stopMediaStream(mediaStreamRef.current); mediaStreamRef.current = null }
  }

  const handleStartRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      mediaStreamRef.current = stream
      let mimeType = 'audio/webm;codecs=opus'
      if (MediaRecorder.isTypeSupported('audio/ogg;codecs=opus')) mimeType = 'audio/ogg;codecs=opus'
      else if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) mimeType = 'audio/webm;codecs=opus'

      const recorder = new MediaRecorder(stream, { mimeType })
      mediaRecorderRef.current = recorder
      recordingChunksRef.current = []
      recorder.ondataavailable = (e) => { if (e.data && e.data.size > 0) recordingChunksRef.current.push(e.data) }

      visualizerSessionRef.current = AudioResourceManager.createVoiceVisualizer(stream, (sampled) => setRecordingWaveform(sampled))
      recorder.start(100)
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
    if (!mediaRecorderRef.current || mediaRecorderRef.current.state === 'inactive') return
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
  }
}
