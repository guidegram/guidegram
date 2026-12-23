import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ChannelBoostStatus,
  ChatDetails,
  DialogItem,
  ForumTopicItem,
  MessageItem,
  SavedDialogItem,
  ScheduledMessageItem,
} from '../../../types/telegram'
import { BotMenuButtonType } from '../BotMenuDrawer'
import { StreamingDraftItem } from '../chatTypes'

interface UseChatRealtimeParams {
  chat: DialogItem | null
  messages: MessageItem[]
  isInfoOpen: boolean
  setDownloadProgress: React.Dispatch<React.SetStateAction<Record<number, { progress: number; bytesReceived: number; totalBytes?: number }>>>
  showToast: (msg: string, variant?: 'success' | 'error') => void
  onResetForChatSwitch: () => void
}

export function useChatRealtime({
  chat,
  messages,
  isInfoOpen,
  setDownloadProgress,
  showToast,
  onResetForChatSwitch,
}: UseChatRealtimeParams) {
  const [chatDetails, setChatDetails] = useState<ChatDetails | null>(null)
  const [isMuted, setIsMuted] = useState(false)
  const [slowModeSecondsLeft, setSlowModeSecondsLeft] = useState(0)
  const [forumTopics, setForumTopics] = useState<ForumTopicItem[]>([])
  const [activeTopicId, setActiveTopicId] = useState<number | null>(null)
  const [monoforumThreads, setMonoforumThreads] = useState<SavedDialogItem[]>([])
  const [monoforumLoading, setMonoforumLoading] = useState(false)
  const [monoforumError, setMonoforumError] = useState<string | null>(null)
  const [activeMonoforumPeerId, setActiveMonoforumPeerId] = useState<string | null>(null)
  const [monoforumMessages, setMonoforumMessages] = useState<MessageItem[] | null>(null)
  const [chatScheduledMessages, setChatScheduledMessages] = useState<ScheduledMessageItem[]>([])
  const [scheduledTickerNow, setScheduledTickerNow] = useState<number>(Date.now())
  const [boostStatus, setBoostStatus] = useState<ChannelBoostStatus | null>(null)
  const [botInfoState, setBotInfoState] = useState<any>(null)
  const [botMenuButtonState, setBotMenuButtonState] = useState<BotMenuButtonType | null>(null)
  const [uploadProgress, setUploadProgress] = useState<{ isUploading: boolean; percent: number; fileName?: string }>({ isUploading: false, percent: 0 })

  const [typingUsers, setTypingUsers] = useState<Array<{ userId: string; name: string; status: string }>>([])
  const typingExpiryRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map())
  const [streamingDrafts, setStreamingDrafts] = useState<StreamingDraftItem[]>([])
  const streamingDraftExpiryRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map())
  const messagesRef = useRef(messages)
  messagesRef.current = messages

  const isMonoforumChat = Boolean(chat?.isMonoforum || chatDetails?.isMonoforum)

  useEffect(() => { setIsMuted(!!chat?.isMuted || !!chatDetails?.isMuted) }, [chat?.id, chat?.isMuted, chatDetails?.isMuted])

  useEffect(() => {
    if (chatDetails?.slowmodeNextSendDate) {
      const diff = chatDetails.slowmodeNextSendDate - Math.floor(Date.now() / 1000)
      if (diff > 0) { setSlowModeSecondsLeft(diff); return }
    }
    setSlowModeSecondsLeft(0)
  }, [chat?.id, chat?.accountId, chatDetails?.slowmodeNextSendDate])

  useEffect(() => {
    if (slowModeSecondsLeft <= 0) return
    const timer = setInterval(() => {
      setSlowModeSecondsLeft((prev) => { if (prev <= 1) { clearInterval(timer); return 0 } return prev - 1 })
    }, 1000)
    return () => clearInterval(timer)
  }, [slowModeSecondsLeft])

  const refreshScheduledMessages = useCallback(async () => {
    if (!chat?.accountId || !chat?.id || !window.guidegram?.getScheduledMessages) {
      setChatScheduledMessages([]); return
    }
    try {
      const res = await window.guidegram.getScheduledMessages(chat.accountId, chat.id)
      setChatScheduledMessages(res || [])
    } catch { setChatScheduledMessages([]) }
  }, [chat?.accountId, chat?.id])

  useEffect(() => {
    refreshScheduledMessages()
    const t = setInterval(() => { if (!document.hidden) refreshScheduledMessages() }, 30000)
    return () => clearInterval(t)
  }, [refreshScheduledMessages])

  useEffect(() => {
    if (chatScheduledMessages.length === 0) return
    const t = setInterval(() => { if (!document.hidden) setScheduledTickerNow(Date.now()) }, 1000)
    return () => clearInterval(t)
  }, [chatScheduledMessages.length])

  const nextScheduledItem = useMemo(() => {
    if (!chatScheduledMessages?.length) return null
    const future = chatScheduledMessages.filter((m) => m.scheduledDate && !m.isWhenOnline && m.scheduledDate > scheduledTickerNow)
    if (future.length > 0) return future.sort((a, b) => a.scheduledDate - b.scheduledDate)[0]
    return chatScheduledMessages.find((m) => m.isWhenOnline) || chatScheduledMessages[0] || null
  }, [chatScheduledMessages, scheduledTickerNow])

  useEffect(() => {
    setBoostStatus(null)
    if (!chat?.accountId || !chat?.id || (!chat.isChannel && !chatDetails?.isChannel)) return
    window.guidegram?.getChannelBoostStatus?.(chat.accountId, chat.id).then((s) => { if (s) setBoostStatus(s) }).catch(() => {})
  }, [chat?.accountId, chat?.id, chat?.isChannel, chatDetails?.isChannel, isInfoOpen])

  useEffect(() => {
    setActiveTopicId(null); setForumTopics([])
    if (!chat?.accountId || !chat?.id) return
    if (chat.isGroup || chat.isForum || chatDetails?.isForum) {
      window.guidegram?.getForumTopics?.(chat.accountId, chat.id).then((topics) => { if (topics?.length) setForumTopics(topics) }).catch(() => {})
    }
  }, [chat?.accountId, chat?.id, chat?.isGroup, chat?.isForum, chatDetails?.isForum])

  const loadMonoforumThreads = useCallback(async () => {
    if (!chat?.accountId || !chat?.id || !isMonoforumChat || !window.guidegram?.getSavedDialogs) {
      setMonoforumThreads([]); setMonoforumError(null); return
    }
    setMonoforumLoading(true); setMonoforumError(null)
    try {
      const threads = await window.guidegram.getSavedDialogs(chat.accountId, 100, chat.id)
      setMonoforumThreads(Array.isArray(threads) ? threads : [])
    } catch (err: any) {
      setMonoforumError(err?.message || 'Failed to load direct conversations')
    } finally { setMonoforumLoading(false) }
  }, [chat?.accountId, chat?.id, isMonoforumChat])

  useEffect(() => {
    setActiveMonoforumPeerId(null); setMonoforumMessages(null); setMonoforumThreads([]); setMonoforumError(null)
    if (isMonoforumChat) loadMonoforumThreads()
  }, [chat?.accountId, chat?.id, isMonoforumChat, loadMonoforumThreads])

  useEffect(() => {
    let cancelled = false
    if (!isMonoforumChat || !activeMonoforumPeerId || !chat?.accountId || !chat?.id || !window.guidegram?.getMessages) {
      setMonoforumMessages(null); return
    }
    setMonoforumMessages([])
    window.guidegram.getMessages(chat.accountId, chat.id, 60, 0, 0, activeMonoforumPeerId)
      .then((msgs) => {
        if (cancelled) return
        const sorted = Array.isArray(msgs) ? [...msgs].sort((a, b) => (a.date - b.date) || (a.id - b.id)) : []
        setMonoforumMessages(sorted)
        if (sorted.length > 0 && window.guidegram?.markAsRead) {
          window.guidegram.markAsRead(chat.accountId, chat.id, Math.max(...sorted.map((m) => m.id)), activeMonoforumPeerId).catch(() => {})
          setMonoforumThreads((prev) => prev.map((th) => (th.id === activeMonoforumPeerId ? { ...th, unreadCount: 0, unreadMark: false } : th)))
        }
      })
      .catch(() => { if (!cancelled) setMonoforumMessages([]) })
    return () => { cancelled = true }
  }, [isMonoforumChat, activeMonoforumPeerId, chat?.accountId, chat?.id])

  useEffect(() => {
    if (!window.guidegram?.on) return
    return window.guidegram.on('telegram:upload-progress', (data: any) => {
      if (data && (!chat || data.chatId === chat.id)) {
        setUploadProgress({ isUploading: data.progress < 100, percent: data.progress, fileName: data.filePath?.split(/[\\/]/).pop() })
        if (data.progress >= 100) setTimeout(() => setUploadProgress({ isUploading: false, percent: 0 }), 600)
      }
    })
  }, [chat?.id])

  useEffect(() => {
    if (!window.guidegram?.on) return
    return window.guidegram.on('telegram:download-progress', (p: any) => {
      if (!p?.messageId || p.isThumb) return
      if (p.progress === -1 || p.progress >= 100) {
        setDownloadProgress((prev) => { const n = { ...prev }; delete n[p.messageId]; return n })
      } else {
        setDownloadProgress((prev) => ({
          ...prev,
          [p.messageId]: {
            progress: Number.isFinite(p.progress) ? p.progress : 0,
            bytesReceived: Number.isFinite(p.bytesReceived) ? p.bytesReceived : 0,
            totalBytes: Number.isFinite(p.totalBytes) ? p.totalBytes : 0,
          },
        }))
      }
    })
  }, [setDownloadProgress])

  useEffect(() => {
    setChatDetails(null); setTypingUsers([]); setStreamingDrafts([])
    typingExpiryRef.current.forEach(clearTimeout); typingExpiryRef.current.clear()
    streamingDraftExpiryRef.current.forEach(clearTimeout); streamingDraftExpiryRef.current.clear()
    onResetForChatSwitch()
    if (chat && window.guidegram?.getChatDetails) {
      window.guidegram.getChatDetails(chat.accountId, chat.id).then((d) => { if (d) setChatDetails(d) }).catch(() => {})
    }
    if (chat && (chat.isBot || chatDetails?.isBot)) {
      window.guidegram?.getBotInfo?.(chat.accountId, chat.id).then((i) => { if (i) setBotInfoState(i) }).catch(() => {})
      window.guidegram?.getBotMenuButton?.(chat.accountId, chat.id).then((b) => { if (b) setBotMenuButtonState(b) }).catch(() => {})
    } else { setBotInfoState(null); setBotMenuButtonState(null) }
  }, [chat?.id, chat?.accountId])

  useEffect(() => {
    if (!chat || !window.guidegram?.on) return
    return window.guidegram.on('telegram:pinned-messages-updated', async (p: any) => {
      if (p && String(p.accountId) === String(chat.accountId) && String(p.chatId) === String(chat.id)) {
        try { const d = await window.guidegram.getChatDetails(chat.accountId, chat.id); if (d) setChatDetails(d) } catch {}
      }
    })
  }, [chat?.id, chat?.accountId])

  useEffect(() => {
    if (!chat || !window.guidegram?.on) return
    const unsub = window.guidegram.on('telegram:user-typing', (p: any) => {
      if (!p || String(p.accountId) !== String(chat.accountId) || String(p.chatId) !== String(chat.id)) return
      if (activeTopicId !== null && p.threadId != null && Number(p.threadId) !== Number(activeTopicId)) return
      const userId = String(p.userId), status = String(p.status || '')
      if (!status || status === 'cancel') {
        setTypingUsers((prev) => prev.filter((u) => u.userId !== userId))
        const ex = typingExpiryRef.current.get(userId); if (ex) clearTimeout(ex); typingExpiryRef.current.delete(userId); return
      }
      const name = chat.isUser ? chat.title : messagesRef.current.find((m) => String(m.senderId) === userId)?.senderName || 'Someone'
      setTypingUsers((prev) => [...prev.filter((u) => u.userId !== userId), { userId, name, status }])
      const ex = typingExpiryRef.current.get(userId); if (ex) clearTimeout(ex)
      typingExpiryRef.current.set(userId, setTimeout(() => { setTypingUsers((prev) => prev.filter((u) => u.userId !== userId)); typingExpiryRef.current.delete(userId) }, 6500))
    })
    return () => { unsub(); typingExpiryRef.current.forEach(clearTimeout); typingExpiryRef.current.clear() }
  }, [chat?.id, chat?.accountId, chat?.isUser, chat?.title, activeTopicId])

  useEffect(() => {
    if (!chat || !window.guidegram?.on) return
    const unsub = window.guidegram.on('telegram:streaming-draft', (p: any) => {
      if (!p || String(p.accountId) !== String(chat.accountId) || String(p.chatId) !== String(chat.id)) return
      if (activeTopicId !== null && p.threadId != null && Number(p.threadId) !== Number(activeTopicId)) return
      const draftId = String(p.draftId || p.userId || '0'), userId = String(p.userId || '')
      if (p.stopped) {
        const ex = streamingDraftExpiryRef.current.get(draftId); if (ex) clearTimeout(ex); streamingDraftExpiryRef.current.delete(draftId)
        if (!p.keepOnStop) setStreamingDrafts((prev) => prev.filter((d) => d.draftId !== draftId)); return
      }
      setStreamingDrafts((prev) => {
        const nextItem: StreamingDraftItem = { draftId, userId, text: p.text, entities: p.entities, richMessage: p.richMessage, updatedAt: Date.now() }
        const idx = prev.findIndex((d) => d.draftId === draftId)
        if (idx >= 0) { const copy = [...prev]; copy[idx] = nextItem; return copy }
        return [...prev, nextItem]
      })
      const ex = streamingDraftExpiryRef.current.get(draftId); if (ex) clearTimeout(ex)
      streamingDraftExpiryRef.current.set(draftId, setTimeout(() => { setStreamingDrafts((prev) => prev.filter((d) => d.draftId !== draftId)); streamingDraftExpiryRef.current.delete(draftId) }, 15000))
    })
    return () => { unsub(); streamingDraftExpiryRef.current.forEach(clearTimeout); streamingDraftExpiryRef.current.clear() }
  }, [chat?.id, chat?.accountId, activeTopicId])

  useEffect(() => {
    if (streamingDrafts.length === 0 || messages.length === 0) return
    const latest = messages[messages.length - 1]
    if (!latest || latest.isOutgoing) return
    const latestSender = String(latest.senderId || '')
    setStreamingDrafts((prev) => {
      const rem = prev.filter((d) => !((latestSender && d.userId && latestSender === d.userId) || Date.now() - d.updatedAt > 12000))
      return rem.length === prev.length ? prev : rem
    })
  }, [messages.length, streamingDrafts.length])

  const handleToggleNotifications = async () => {
    if (!chat || !window.guidegram?.toggleChatNotifications) return
    const nextMuted = !isMuted
    if (await window.guidegram.toggleChatNotifications(chat.accountId, chat.id, nextMuted)) {
      setIsMuted(nextMuted); chat.isMuted = nextMuted
      showToast(nextMuted ? 'Notifications muted' : 'Notifications unmuted')
    }
  }

  return {
    chatDetails, setChatDetails, isMuted, slowModeSecondsLeft, setSlowModeSecondsLeft,
    forumTopics, setForumTopics, activeTopicId, setActiveTopicId,
    monoforumThreads, monoforumLoading, monoforumError, activeMonoforumPeerId, setActiveMonoforumPeerId,
    monoforumMessages, isMonoforumChat, loadMonoforumThreads,
    chatScheduledMessages, scheduledTickerNow, nextScheduledItem, refreshScheduledMessages,
    boostStatus, botInfoState, botMenuButtonState, setBotMenuButtonState,
    uploadProgress, setUploadProgress, typingUsers, streamingDrafts, handleToggleNotifications,
  }
}
