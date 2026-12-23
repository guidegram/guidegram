import { useCallback, useRef, useState } from 'react'
import { DialogItem, MessageItem } from '../../../types/telegram'
import { audioLifecycleGuard } from '../../../utils/audioLifecycleGuard'

export function useVoiceTranscription(
  chat: DialogItem | null,
  downloadedMedia: Record<string, string>,
  setDownloadedMedia: React.Dispatch<React.SetStateAction<Record<string, string>>>,
  setLoadingMediaIds: React.Dispatch<React.SetStateAction<Record<string, boolean>>>,
  showToast: (msg: string, variant?: 'success' | 'error') => void
) {
  const [playingVoiceId, setPlayingVoiceId] = useState<number | null>(null)
  const [playingVoiceMsg, setPlayingVoiceMsg] = useState<MessageItem | null>(null)
  const [voicePlaybackSpeed, setVoicePlaybackSpeed] = useState<number>(1)
  const [voiceCurrentTime, setVoiceCurrentTime] = useState<number>(0)
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null)

  const [transcriptions, setTranscriptions] = useState<
    Record<number, { text: string; isPending?: boolean; error?: string }>
  >({})
  const [transcribingIds, setTranscribingIds] = useState<Record<number, boolean>>({})

  const handleTranscribeAudio = useCallback(
    async (msgId: number) => {
      if (!chat) return
      if (transcriptions[msgId]?.text) {
        setTranscriptions((prev) => {
          const copy = { ...prev }
          delete copy[msgId]
          return copy
        })
        return
      }
      setTranscribingIds((prev) => ({ ...prev, [msgId]: true }))
      try {
        if (window.guidegram?.transcribeAudio) {
          const res = await window.guidegram.transcribeAudio(chat.accountId, chat.id, msgId)
          if (res?.text) {
            setTranscriptions((prev) => ({ ...prev, [msgId]: { text: res.text, isPending: res.isPending } }))
          } else {
            setTranscriptions((prev) => ({ ...prev, [msgId]: { text: '', error: 'No transcription available' } }))
          }
        }
      } catch (err: any) {
        setTranscriptions((prev) => ({ ...prev, [msgId]: { text: '', error: err?.message || 'Transcription unavailable' } }))
      } finally {
        setTranscribingIds((prev) => ({ ...prev, [msgId]: false }))
      }
    },
    [chat, transcriptions]
  )

  const handlePlayVoice = useCallback(
    async (msg: MessageItem) => {
      if (playingVoiceId === msg.id && audioPlayerRef.current) {
        if (audioPlayerRef.current.paused) audioPlayerRef.current.play().catch(() => {})
        else {
          audioPlayerRef.current.pause()
          setPlayingVoiceId(null)
        }
        return
      }
      audioLifecycleGuard.stopCurrentVoice()
      audioPlayerRef.current = null

      let audioSrc = downloadedMedia[msg.id] || msg.mediaUrl
      if (!audioSrc && window.guidegram?.downloadMedia) {
        setLoadingMediaIds((prev) => ({ ...prev, [msg.id]: true }))
        try {
          const dl = await window.guidegram.downloadMedia(msg.accountId, msg.chatId, msg.id, false)
          if (dl) {
            audioSrc = dl
            setDownloadedMedia((prev) => {
              const next: Record<string, string> = { ...prev, [msg.id]: dl }
              const keys = Object.keys(next)
              if (keys.length > 60) {
                for (const k of keys.slice(0, keys.length - 60)) delete next[k]
              }
              return next
            })
          }
        } finally {
          setLoadingMediaIds((prev) => {
            const next = { ...prev }
            delete next[msg.id]
            return next
          })
        }
      }

      if (!audioSrc) {
        showToast('Could not load voice audio')
        return
      }

      const session = audioLifecycleGuard.playVoice({
        id: msg.id,
        src: audioSrc,
        playbackRate: voicePlaybackSpeed,
        onTimeUpdate: (t) => setVoiceCurrentTime(t),
        onEnded: () => {
          setPlayingVoiceId(null)
          setPlayingVoiceMsg(null)
          setVoiceCurrentTime(0)
          audioPlayerRef.current = null
        },
        onError: () => {
          setPlayingVoiceId(null)
          setPlayingVoiceMsg(null)
          audioPlayerRef.current = null
          showToast('Error playing audio format')
        },
      })
      audioPlayerRef.current = session.audio
      setPlayingVoiceId(msg.id)
      setPlayingVoiceMsg(msg)
      setVoiceCurrentTime(0)
    },
    [downloadedMedia, playingVoiceId, setDownloadedMedia, setLoadingMediaIds, showToast, voicePlaybackSpeed]
  )

  const handleStopVoice = useCallback(() => {
    audioLifecycleGuard.stopCurrentVoice()
    audioPlayerRef.current = null
    setPlayingVoiceId(null)
    setPlayingVoiceMsg(null)
    setVoiceCurrentTime(0)
  }, [])

  const handleSeekVoice = useCallback((seekSeconds: number) => {
    if (audioPlayerRef.current) {
      audioPlayerRef.current.currentTime = seekSeconds
      setVoiceCurrentTime(seekSeconds)
    }
  }, [])

  const handleToggleVoiceSpeed = useCallback(
    (e?: React.MouseEvent) => {
      e?.stopPropagation()
      const speeds = [1, 1.5, 2]
      const nextSpeed = speeds[(speeds.indexOf(voicePlaybackSpeed) + 1) % speeds.length]
      setVoicePlaybackSpeed(nextSpeed)
      if (audioPlayerRef.current) audioPlayerRef.current.playbackRate = nextSpeed
    },
    [voicePlaybackSpeed]
  )

  return {
    playingVoiceId,
    playingVoiceMsg,
    voicePlaybackSpeed,
    voiceCurrentTime,
    setVoiceCurrentTime,
    audioPlayerRef,
    transcriptions,
    transcribingIds,
    handleTranscribeAudio,
    handlePlayVoice,
    handleStopVoice,
    handleSeekVoice,
    handleToggleVoiceSpeed,
  }
}
