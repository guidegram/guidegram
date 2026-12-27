import { useEffect, useRef } from 'react'
import { DialogItem, MessageItem } from '../../../types/telegram'
import { getVirtualMessageController } from '../../virtual/VirtualMessageList'

interface UseChatScrollPositioningParams {
  chat: DialogItem | null
  messages: MessageItem[]
  initialScrollMsgId?: number | null
  onClearInitialScroll?: () => void
  handleScrollToReply: (msgId: number) => void
  messagesContainerRef: React.RefObject<HTMLDivElement | null>
  messagesEndRef: React.RefObject<HTMLDivElement | null>
  userHasScrolledRef: React.MutableRefObject<boolean>
  initialPositionDoneRef: React.MutableRefObject<string | null>
  hasMoreOlderRef: React.MutableRefObject<boolean>
  isLoadingOlderRef: React.MutableRefObject<boolean>
  autoDownloadedIdsRef: React.MutableRefObject<Set<string | number>>
  setIsLoadingOlder: (v: boolean) => void
  setShowScrollBottom: (v: boolean) => void
  setUnreadScrollCount: React.Dispatch<React.SetStateAction<number>>
  onResetChatSwitchState: () => void
}

export function useChatScrollPositioning(p: UseChatScrollPositioningParams) {
  const previousChatIdRef = useRef<string | null>(null)
  const previousAccountIdRef = useRef<string | null>(null)
  const prevLastMessageIdRef = useRef<number | null>(null)
  const prevMessagesLengthRef = useRef<number>(0)

  useEffect(() => {
    const nextAccountId = p.chat?.accountId || null
    const resetOnChatSwitch = () => {
      previousChatIdRef.current = p.chat?.id || null
      previousAccountIdRef.current = nextAccountId
      p.initialPositionDoneRef.current = null
      p.userHasScrolledRef.current = false
      p.hasMoreOlderRef.current = true
      p.isLoadingOlderRef.current = false
      p.setIsLoadingOlder(false)
      p.setShowScrollBottom(false)
      p.setUnreadScrollCount(0)
      p.autoDownloadedIdsRef.current.clear()
      p.onResetChatSwitchState()
      if (p.messagesContainerRef.current) {
        p.messagesContainerRef.current.scrollTop =
          p.chat?.unreadCount && p.chat.unreadCount > 0 ? 0 : p.messagesContainerRef.current.scrollHeight
      }
    }

    if (p.chat?.id !== previousChatIdRef.current) {
      resetOnChatSwitch()
    } else if (nextAccountId !== previousAccountIdRef.current) {
      resetOnChatSwitch()
    }
  }, [p.chat?.accountId, p.chat?.id])

  useEffect(() => {
    if (!p.chat || p.messages.length === 0) return
    const chatScopeKey = `${p.chat.accountId}_${p.chat.id}`
    if (p.initialPositionDoneRef.current !== chatScopeKey) {
      prevLastMessageIdRef.current = p.messages[p.messages.length - 1].id
      prevMessagesLengthRef.current = p.messages.length

      if (p.initialScrollMsgId) {
        const timer = setTimeout(() => {
          p.handleScrollToReply(p.initialScrollMsgId!)
          p.onClearInitialScroll?.()
          p.initialPositionDoneRef.current = chatScopeKey
        }, 100)
        return () => clearTimeout(timer)
      }

      const unreadCount = p.chat.unreadCount || 0
      if (unreadCount > 0) {
        const incoming = p.messages.filter((m) => !m.isOutgoing)
        const firstUnread =
          p.chat.readInboxMaxId && p.chat.readInboxMaxId > 0
            ? p.messages.find((m) => m.id > p.chat!.readInboxMaxId! && !m.isOutgoing)
            : incoming.length > 0
            ? incoming[Math.max(0, incoming.length - unreadCount)]
            : null
        const timer = setTimeout(() => {
          const container = p.messagesContainerRef.current
          if (!container) return
          const controller = getVirtualMessageController(container)
          if (controller && firstUnread) {
            const scrolledUnread = controller.scrollToKey(`unread:${firstUnread.id}`, {
              align: 'start',
              offset: -50,
              behavior: 'auto',
            })
            if (!scrolledUnread) {
              const scrolledMsg = controller.scrollToKey(`msg:${firstUnread.id}`, {
                align: 'start',
                offset: -50,
                behavior: 'auto',
              })
              if (!scrolledMsg) container.scrollTop = 0
            }
          } else {
            container.scrollTop = 0
          }
          p.setShowScrollBottom(true)
          p.setUnreadScrollCount(unreadCount)
          p.initialPositionDoneRef.current = chatScopeKey
        }, 40)
        return () => clearTimeout(timer)
      }

      const scrollToBottomImmediate = () => {
        const container = p.messagesContainerRef.current
        const controller = getVirtualMessageController(container)
        if (controller) {
          controller.scrollToBottom('auto')
        } else if (container) {
          container.scrollTop = container.scrollHeight
          p.messagesEndRef.current?.scrollIntoView({ behavior: 'auto' })
        }
        p.setShowScrollBottom(false)
        p.setUnreadScrollCount(0)
      }
      scrollToBottomImmediate()
      p.initialPositionDoneRef.current = chatScopeKey
      const timers = [
        setTimeout(() => { if (!p.userHasScrolledRef.current && p.initialPositionDoneRef.current === chatScopeKey) scrollToBottomImmediate() }, 80),
        setTimeout(() => { if (!p.userHasScrolledRef.current && p.initialPositionDoneRef.current === chatScopeKey) scrollToBottomImmediate() }, 220),
      ]
      return () => timers.forEach(clearTimeout)
    }

    const lastMsg = p.messages[p.messages.length - 1]
    const prevLastId = prevLastMessageIdRef.current
    const prevLen = prevMessagesLengthRef.current
    prevLastMessageIdRef.current = lastMsg ? lastMsg.id : null
    prevMessagesLengthRef.current = p.messages.length
    if (!lastMsg || prevLastId === null || lastMsg.id <= prevLastId || p.messages.length <= prevLen) return

    const el = p.messagesContainerRef.current
    const controller = getVirtualMessageController(el)
    const totalHeight = controller && el ? Math.max(el.scrollHeight, controller.getTotalSize()) : el?.scrollHeight ?? 0

    if (lastMsg.isOutgoing) {
      if (controller) controller.scrollToBottom('smooth')
      else p.messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
      p.setShowScrollBottom(false)
      p.setUnreadScrollCount(0)
      return
    }

    if (!el || totalHeight - el.scrollTop - el.clientHeight <= 300) {
      if (controller) controller.scrollToBottom('smooth')
      else p.messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
      p.setShowScrollBottom(false)
      p.setUnreadScrollCount(0)
    } else {
      p.setUnreadScrollCount((prev) => prev + 1)
      p.setShowScrollBottom(true)
    }
  }, [p.chat?.accountId, p.chat?.id, p.messages, p.initialScrollMsgId, p.onClearInitialScroll])

  useEffect(() => {
    const chatScopeKey = p.chat ? `${p.chat.accountId}_${p.chat.id}` : null
    if (p.initialScrollMsgId && p.messages.length > 0 && chatScopeKey && p.initialPositionDoneRef.current === chatScopeKey) {
      const timer = setTimeout(() => {
        p.handleScrollToReply(p.initialScrollMsgId!)
        p.onClearInitialScroll?.()
      }, 150)
      return () => clearTimeout(timer)
    }
  }, [p.initialScrollMsgId, p.messages.length, p.chat?.accountId, p.chat?.id])
}
