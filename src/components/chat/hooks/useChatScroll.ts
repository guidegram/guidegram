import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { DialogItem, MessageItem } from '../../../types/telegram'
import { useI18n } from '../../../i18n'
import { isSameDay } from '../chatDateHelpers'
import { getVirtualMessageController } from '../../virtual/VirtualMessageList'
import { useChatScrollPositioning } from './useChatScrollPositioning'

interface UseChatScrollParams {
  chat: DialogItem | null
  messages: MessageItem[]
  ghostMode: boolean
  initialScrollMsgId?: number | null
  onClearInitialScroll?: () => void
  onMergeHistoricalMessages?: (newMessages: MessageItem[]) => void
  onUpdateUnreadCount?: (chatId: string, unreadCount: number) => void
  autoDownloadedIdsRef: React.MutableRefObject<Set<string | number>>
  onResetChatSwitchState: () => void
  showToast: (msg: string, variant?: 'success' | 'error') => void
}

export function useChatScroll({
  chat, messages, ghostMode, initialScrollMsgId, onClearInitialScroll,
  onMergeHistoricalMessages, onUpdateUnreadCount, autoDownloadedIdsRef, onResetChatSwitchState, showToast,
}: UseChatScrollParams) {
  const { t, language } = useI18n()
  const isFa = language === 'fa'
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const messagesContainerRef = useRef<HTMLDivElement>(null)

  const [isLoadingOlder, setIsLoadingOlder] = useState(false)
  const isLoadingOlderRef = useRef(false)
  const hasMoreOlderRef = useRef(true)
  const [showScrollBottom, setShowScrollBottom] = useState(false)
  const [unreadScrollCount, setUnreadScrollCount] = useState(0)
  const isScrollingRef = useRef(false)

  const [floatingScrollDate, setFloatingScrollDate] = useState<number | null>(null)
  const [showFloatingDate, setShowFloatingDate] = useState(false)
  const [isDateNavOpen, setIsDateNavOpen] = useState(false)
  const [targetJumpDate, setTargetJumpDate] = useState('')
  const floatingDateTimerRef = useRef<NodeJS.Timeout | null>(null)
  const isFloatingDateHoveredRef = useRef(false)
  const lastShowScrollBottomRef = useRef(false)
  const lastShowFloatingDateRef = useRef(false)
  const lastFloatingDateDayRef = useRef<number>(-1)
  const lastDateLookupTsRef = useRef<number>(0)

  const initialPositionDoneRef = useRef<string | null>(null)
  const userHasScrolledRef = useRef(false)
  const lastMarkedReadIdRef = useRef(0)
  const markAsReadTimerRef = useRef<any>(null)

  useEffect(() => {
    lastMarkedReadIdRef.current = chat?.readInboxMaxId || 0
    hasMoreOlderRef.current = true
    lastShowScrollBottomRef.current = false
    lastShowFloatingDateRef.current = false
    lastFloatingDateDayRef.current = -1
    lastDateLookupTsRef.current = 0
    return () => {
      if (floatingDateTimerRef.current) {
        clearTimeout(floatingDateTimerRef.current)
        floatingDateTimerRef.current = null
      }
      if (markAsReadTimerRef.current) {
        clearTimeout(markAsReadTimerRef.current)
        markAsReadTimerRef.current = null
      }
    }
  }, [chat?.accountId, chat?.id])

  const firstUnreadMessageId = useMemo(() => {
    if (!chat || !chat.unreadCount || chat.unreadCount <= 0 || messages.length === 0) return null
    if (chat.readInboxMaxId && chat.readInboxMaxId > 0) {
      const found = messages.find((m) => m.id > chat.readInboxMaxId! && !m.isOutgoing)
      if (found) return found.id
    }
    const incoming = messages.filter((m) => !m.isOutgoing)
    return incoming[Math.max(0, incoming.length - chat.unreadCount)]?.id || null
  }, [chat?.accountId, chat?.id, chat?.unreadCount, chat?.readInboxMaxId, messages])

  const highlightMessageWhenMounted = useCallback((targetId: number, maxAttempts = 12) => {
    let attempts = 0
    const tryHighlight = () => {
      const targetEl = document.getElementById(`msg-${targetId}`)
      if (targetEl) {
        targetEl.classList.add('reply-highlight')
        setTimeout(() => targetEl.classList.remove('reply-highlight'), 1800)
        return
      }
      if (attempts < maxAttempts) {
        attempts++
        requestAnimationFrame(tryHighlight)
      }
    }
    requestAnimationFrame(tryHighlight)
  }, [])

  const handleScrollToReply = useCallback(async (replyId: number) => {
    const controller = getVirtualMessageController(messagesContainerRef.current)
    const rowKey = `msg:${replyId}`
    if (controller?.hasKey(rowKey)) {
      controller.scrollToKey(rowKey, { align: 'center', behavior: 'smooth' })
      highlightMessageWhenMounted(replyId)
      return
    }

    const directEl = document.getElementById(`msg-${replyId}`)
    if (directEl) {
      directEl.scrollIntoView({ behavior: 'smooth', block: 'center' })
      directEl.classList.add('reply-highlight')
      setTimeout(() => directEl.classList.remove('reply-highlight'), 1800)
      return
    }

    if (chat && window.guidegram?.getMessages) {
      showToast(`Loading original message #${replyId}...`)
      try {
        const chunk = await window.guidegram.getMessages(chat.accountId, chat.id, 50, replyId, -25)
        if (chunk?.length) {
          onMergeHistoricalMessages?.(chunk)
          let attempts = 0
          const checkTarget = () => {
            const ctrl = getVirtualMessageController(messagesContainerRef.current)
            if (ctrl?.hasKey(rowKey)) {
              ctrl.scrollToKey(rowKey, { align: 'center', behavior: 'smooth' })
              highlightMessageWhenMounted(replyId)
              return
            }
            const targetEl = document.getElementById(`msg-${replyId}`)
            if (targetEl) {
              targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' })
              targetEl.classList.add('reply-highlight')
              setTimeout(() => targetEl.classList.remove('reply-highlight'), 1800)
            } else if (attempts < 10) {
              attempts++
              setTimeout(checkTarget, 50)
            } else {
              showToast(`Original message #${replyId} not in loaded history`)
            }
          }
          setTimeout(checkTarget, 40)
          return
        }
      } catch (err) { console.warn('Failed to load message context:', err) }
    }
    showToast(`Original message #${replyId} not in loaded history`)
  }, [chat, highlightMessageWhenMounted, onMergeHistoricalMessages, showToast])

  useChatScrollPositioning({
    chat, messages, initialScrollMsgId, onClearInitialScroll, handleScrollToReply,
    messagesContainerRef, messagesEndRef, userHasScrolledRef, initialPositionDoneRef,
    hasMoreOlderRef, isLoadingOlderRef, autoDownloadedIdsRef,
    setIsLoadingOlder, setShowScrollBottom, setUnreadScrollCount, onResetChatSwitchState,
  })

  const handleScroll = useCallback(() => {
    if (isScrollingRef.current) return
    isScrollingRef.current = true
    requestAnimationFrame(() => {
      const el = messagesContainerRef.current
      if (el) {
        const controller = getVirtualMessageController(el)
        const totalHeight = controller ? Math.max(el.scrollHeight, controller.getTotalSize()) : el.scrollHeight
        const distanceFromBottom = totalHeight - el.scrollTop - el.clientHeight
        const nextShowBottom = distanceFromBottom > 300
        if (nextShowBottom !== lastShowScrollBottomRef.current) {
          lastShowScrollBottomRef.current = nextShowBottom
          setShowScrollBottom(nextShowBottom)
        }

        const nowMs = performance.now()
        if (messages.length > 0 && el.scrollTop > 60 && distanceFromBottom > 150) {
          if (nowMs - lastDateLookupTsRef.current >= 90) {
            lastDateLookupTsRef.current = nowMs
            const topRow = controller?.getRowAtOffset(el.scrollTop + 60)
            if (topRow) {
              const ms = topRow.date < 1e11 ? topRow.date * 1000 : topRow.date
              const dayKey = Math.floor(ms / 86400000)
              if (dayKey !== lastFloatingDateDayRef.current) {
                lastFloatingDateDayRef.current = dayKey
                setFloatingScrollDate(ms)
              }
              if (!lastShowFloatingDateRef.current) {
                lastShowFloatingDateRef.current = true
                setShowFloatingDate(true)
              }
            }
          }
          if (floatingDateTimerRef.current) clearTimeout(floatingDateTimerRef.current)
          floatingDateTimerRef.current = setTimeout(() => {
            if (!isFloatingDateHoveredRef.current) {
              lastShowFloatingDateRef.current = false
              setShowFloatingDate(false)
            }
          }, 2000)
        } else if (!isFloatingDateHoveredRef.current && lastShowFloatingDateRef.current) {
          lastShowFloatingDateRef.current = false
          setShowFloatingDate(false)
        }

        if (distanceFromBottom <= 50 && messages.length > 0) {
          const lastMsg = messages[messages.length - 1]
          if (lastMsg && lastMsg.id > lastMarkedReadIdRef.current) {
            lastMarkedReadIdRef.current = lastMsg.id
            if (!ghostMode && chat && window.guidegram?.markAsRead) {
              if (markAsReadTimerRef.current) clearTimeout(markAsReadTimerRef.current)
              markAsReadTimerRef.current = setTimeout(() => { window.guidegram.markAsRead(chat.accountId, chat.id, lastMsg.id); onUpdateUnreadCount?.(chat.id, 0) }, 350)
            }
          }
        } else if (unreadScrollCount > 0 || (chat?.unreadCount && chat.unreadCount > 0)) {
          if (markAsReadTimerRef.current) clearTimeout(markAsReadTimerRef.current)
          markAsReadTimerRef.current = setTimeout(() => {
            const container = messagesContainerRef.current
            if (!container) return
            const ctrl = getVirtualMessageController(container)
            let maxVisibleId = 0
            if (ctrl) {
              const rows = ctrl.getRows()
              const range = ctrl.getVisibleRange()
              for (let i = Math.min(range.endIndex, rows.length - 1); i >= Math.max(0, range.startIndex); i--) {
                const row = rows[i]
                if (row?.type === 'message') {
                  maxVisibleId = row.msg.id
                  break
                }
              }
            }
            if (maxVisibleId > lastMarkedReadIdRef.current) {
              lastMarkedReadIdRef.current = maxVisibleId
              if (!ghostMode && chat && window.guidegram?.markAsRead) window.guidegram.markAsRead(chat.accountId, chat.id, maxVisibleId)
              if (chat && onUpdateUnreadCount) onUpdateUnreadCount(chat.id, messages.filter((m) => !m.isOutgoing && m.id > maxVisibleId).length)
            }
          }, 350)
        }

        if (chat && initialPositionDoneRef.current === `${chat.accountId}_${chat.id}` && userHasScrolledRef.current && el.scrollTop < 120 && !isLoadingOlderRef.current && hasMoreOlderRef.current && messages.length > 0 && window.guidegram?.getMessages) {
          const oldest = messages.find((m) => !m.isDeletedLocally) || messages[0]
          if (oldest && oldest.id > 1) {
            isLoadingOlderRef.current = true; setIsLoadingOlder(true)
            const prevH = el.scrollHeight, prevTop = el.scrollTop
            window.guidegram.getMessages(chat.accountId, chat.id, 50, oldest.id)
              .then((olderChunk) => {
                if (!olderChunk?.length) hasMoreOlderRef.current = false
                else {
                  onMergeHistoricalMessages?.(olderChunk)
                  // VirtualMessageList anchors prepended rows in useLayoutEffect via key-offset delta;
                  // fallback only when virtual controller is absent.
                  if (!getVirtualMessageController(messagesContainerRef.current)) {
                    requestAnimationFrame(() => {
                      if (messagesContainerRef.current) {
                        messagesContainerRef.current.scrollTop = messagesContainerRef.current.scrollHeight - prevH + prevTop
                      }
                    })
                  }
                }
              })
              .catch((err) => console.warn('[ChatViewport] Failed to fetch older messages:', err))
              .finally(() => { isLoadingOlderRef.current = false; setIsLoadingOlder(false) })
          }
        }
      }
      isScrollingRef.current = false
    })
  }, [messages, chat, onMergeHistoricalMessages, ghostMode, onUpdateUnreadCount, unreadScrollCount])

  const handleScrollToBottom = useCallback(async () => {
    const controller = getVirtualMessageController(messagesContainerRef.current)
    if (controller) controller.scrollToBottom('smooth')
    else messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    setShowScrollBottom(false); setUnreadScrollCount(0)
    let latestMsgId = messages.length > 0 ? messages[messages.length - 1].id : 0
    if (chat && window.guidegram?.getMessages) {
      try {
        const latest = await window.guidegram.getMessages(chat.accountId, chat.id, 50)
        if (latest?.length) {
          const maxId = Math.max(...latest.map((m) => m.id))
          if (maxId > latestMsgId) {
            latestMsgId = maxId; onMergeHistoricalMessages?.(latest)
            requestAnimationFrame(() => requestAnimationFrame(() => {
              const ctrl = getVirtualMessageController(messagesContainerRef.current)
              if (ctrl) ctrl.scrollToBottom('smooth')
              else messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
            }))
          }
        }
      } catch {}
    }
    if (!ghostMode && chat && window.guidegram?.markAsRead && latestMsgId > 0) {
      lastMarkedReadIdRef.current = latestMsgId; window.guidegram.markAsRead(chat.accountId, chat.id, latestMsgId); onUpdateUnreadCount?.(chat.id, 0)
    }
  }, [chat, ghostMode, messages, onMergeHistoricalMessages, onUpdateUnreadCount])

  const formatFloatingDate = useCallback((ts: number) => {
    const ms = ts < 1e11 ? ts * 1000 : ts, d = new Date(ms), now = new Date()
    if (isSameDay(d.getTime(), now.getTime())) return t('date.today') || 'Today'
    if (isSameDay(d.getTime(), now.getTime() - 86400000)) return t('date.yesterday') || 'Yesterday'
    const opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', ...(d.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }) }
    return isFa ? new Intl.DateTimeFormat('fa-IR-u-ca-persian', opts).format(d) : d.toLocaleDateString('en-US', opts)
  }, [t, isFa])

  const handleJumpToTimestamp = useCallback((targetTs: number) => {
    if (!messages.length) return
    let closest = messages[0], minDiff = Math.abs((closest.date < 1e11 ? closest.date * 1000 : closest.date) - targetTs)
    for (let i = 1; i < messages.length; i++) {
      const m = messages[i], diff = Math.abs((m.date < 1e11 ? m.date * 1000 : m.date) - targetTs)
      if (diff < minDiff) { minDiff = diff; closest = m }
    }
    handleScrollToReply(closest.id)
    const dt = closest.date < 1e11 ? closest.date * 1000 : closest.date
    const pDate = new Intl.DateTimeFormat('fa-IR-u-ca-persian', { year: 'numeric', month: 'short', day: 'numeric' }).format(dt)
    const gDate = new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'short', day: 'numeric' }).format(dt)
    showToast(isFa ? `📅 پرش به پیام‌های ${pDate} (${gDate})` : `📅 Jumped to messages of ${gDate}`)
    setIsDateNavOpen(false)
  }, [messages, handleScrollToReply, isFa, showToast])

  const handleJumpToPreset = useCallback((preset: 'today' | 'yesterday' | 'week' | 'month' | 'threeMonths' | 'first') => {
    if (!messages.length) return
    if (preset === 'today') { handleScrollToBottom(); setIsDateNavOpen(false); return }
    if (preset === 'first') { handleScrollToReply(messages[0].id); setIsDateNavOpen(false); showToast(isFa ? '⏮ پرش به اولین پیام چت' : '⏮ Jumped to first chat message'); return }
    handleJumpToTimestamp(Date.now() - (preset === 'yesterday' ? 1 : preset === 'week' ? 7 : preset === 'month' ? 30 : 90) * 86400000)
  }, [messages, handleScrollToBottom, handleScrollToReply, handleJumpToTimestamp, isFa, showToast])

  return {
    messagesEndRef, messagesContainerRef, userHasScrolledRef, lastMarkedReadIdRef,
    isLoadingOlder, showScrollBottom, unreadScrollCount, firstUnreadMessageId,
    floatingScrollDate, showFloatingDate, setShowFloatingDate, isDateNavOpen, setIsDateNavOpen,
    targetJumpDate, setTargetJumpDate, floatingDateTimerRef, isFloatingDateHoveredRef,
    handleScroll, handleScrollToBottom, handleScrollToReply, formatFloatingDate, handleJumpToTimestamp, handleJumpToPreset,
  }
}
