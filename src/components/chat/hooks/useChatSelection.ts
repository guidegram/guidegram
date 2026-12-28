import { useCallback, useEffect, useRef, useState } from 'react'
import { MessageItem } from '../../../types/telegram'
import { copyTextToClipboard } from '../../../utils/clipboard'
import { useI18n } from '../../../i18n'
import { getVirtualMessageController } from '../../virtual/VirtualMessageList'

interface UseChatSelectionParams {
  messages: MessageItem[]
  filteredMessages: MessageItem[]
  messagesContainerRef: React.RefObject<HTMLDivElement | null>
  canDeleteMessage: (msg: MessageItem) => boolean
  onQuickForwardToSaved?: (msg: MessageItem) => Promise<boolean> | void
  onOpenDirectForward: (msg: MessageItem) => void
  onOpenBatchDirectForward?: (msgs: MessageItem[]) => void
  onDeleteMessage?: (msg: MessageItem) => Promise<boolean> | void
  onDeleteMessages?: (msgs: MessageItem[]) => Promise<boolean> | void
  showToast: (msg: string, variant?: 'success' | 'error') => void
}

export function useChatSelection({
  messages,
  filteredMessages,
  messagesContainerRef,
  canDeleteMessage,
  onQuickForwardToSaved,
  onOpenDirectForward,
  onOpenBatchDirectForward,
  onDeleteMessage,
  onDeleteMessages,
  showToast,
}: UseChatSelectionParams) {
  const { t, formatNumber: formatLocalizedNumber } = useI18n()
  const [selectedMessageIds, setSelectedMessageIds] = useState<Set<number>>(new Set())
  const isSelectionMode = selectedMessageIds.size > 0

  const isDragSelectingRef = useRef(false)
  const dragStartYRef = useRef<number | null>(null)
  const dragStartScrollYRef = useRef<number | null>(null)
  const dragStartSelectionRef = useRef<Set<number>>(new Set())
  const hasMovedPastThresholdRef = useRef(false)
  const resetThresholdRafRef = useRef<number>(0)

  const toggleSelectMessage = useCallback((msgId: number) => {
    setSelectedMessageIds((prev) => {
      const next = new Set(prev)
      if (next.has(msgId)) next.delete(msgId)
      else next.add(msgId)
      return next
    })
  }, [])

  const clearSelection = useCallback(() => setSelectedMessageIds(new Set()), [])

  const selectAllMessages = useCallback(() => {
    setSelectedMessageIds(new Set(filteredMessages.map((m) => m.id)))
  }, [filteredMessages])

  const isMessageSelected = useCallback((msgId: number) => selectedMessageIds.has(msgId), [selectedMessageIds])

  const handleMessagesMouseDown = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (e.button !== 0) return
      const target = e.target as HTMLElement
      if (
        target.closest('button, a, input, textarea, [role="button"], .reaction-picker-spring, .avatar-element') ||
        target.closest('.message-bubble-text, pre, code, blockquote')
      ) {
        return
      }
      isDragSelectingRef.current = true
      dragStartYRef.current = e.clientY
      const container = messagesContainerRef.current
      if (container) {
        const rect = container.getBoundingClientRect()
        dragStartScrollYRef.current = e.clientY - rect.top + container.scrollTop
      } else {
        dragStartScrollYRef.current = null
      }
      if (resetThresholdRafRef.current) {
        cancelAnimationFrame(resetThresholdRafRef.current)
        resetThresholdRafRef.current = 0
      }
      hasMovedPastThresholdRef.current = false
      dragStartSelectionRef.current = new Set(selectedMessageIds)
    },
    [messagesContainerRef, selectedMessageIds]
  )

  useEffect(() => {
    const handleGlobalMouseMove = (e: MouseEvent) => {
      if (!isDragSelectingRef.current || dragStartYRef.current === null) return
      if (!hasMovedPastThresholdRef.current && Math.abs(e.clientY - dragStartYRef.current) > 8) {
        hasMovedPastThresholdRef.current = true
        window.getSelection()?.removeAllRanges()
      }
      if (hasMovedPastThresholdRef.current) {
        const container = messagesContainerRef.current
        if (!container) return
        const newlySelected = new Set(dragStartSelectionRef.current)
        const controller = getVirtualMessageController(container)

        if (controller && dragStartScrollYRef.current !== null) {
          const rect = container.getBoundingClientRect()
          const currentScrollY = e.clientY - rect.top + container.scrollTop
          const minScrollY = Math.min(dragStartScrollYRef.current, currentScrollY)
          const maxScrollY = Math.max(dragStartScrollYRef.current, currentScrollY)
          const rows = controller.getRows()
          if (rows.length > 0) {
            const startIdx = Math.max(0, controller.findIndexAtOffset(minScrollY))
            const endIdx = Math.min(rows.length - 1, controller.findIndexAtOffset(maxScrollY))
            for (let i = startIdx; i <= endIdx; i++) {
              const row = rows[i]
              if (row?.type === 'message') {
                const rowStart = controller.getItemOffset(i)
                const rowEnd = rowStart + controller.getItemSize(i)
                if (rowEnd >= minScrollY && rowStart <= maxScrollY) {
                  newlySelected.add(row.msg.id)
                }
              }
            }
          }
        } else {
          const topY = Math.min(dragStartYRef.current, e.clientY)
          const bottomY = Math.max(dragStartYRef.current, e.clientY)
          container.querySelectorAll<HTMLElement>('.message-bubble-container').forEach((el) => {
            const rect = el.getBoundingClientRect()
            const msgId = Number(el.dataset.messageId || el.id?.replace(/^msg-/, ''))
            if (msgId && !isNaN(msgId) && rect.bottom >= topY && rect.top <= bottomY) {
              newlySelected.add(msgId)
            }
          })
        }
        setSelectedMessageIds(newlySelected)
      }
    }
    const handleGlobalMouseUp = () => {
      if (!isDragSelectingRef.current) return
      isDragSelectingRef.current = false
      dragStartYRef.current = null
      dragStartScrollYRef.current = null
      if (hasMovedPastThresholdRef.current) {
        if (resetThresholdRafRef.current) {
          cancelAnimationFrame(resetThresholdRafRef.current)
        }
        resetThresholdRafRef.current = requestAnimationFrame(() => {
          resetThresholdRafRef.current = 0
          hasMovedPastThresholdRef.current = false
        })
      }
    }
    window.addEventListener('mousemove', handleGlobalMouseMove)
    window.addEventListener('mouseup', handleGlobalMouseUp)
    return () => {
      window.removeEventListener('mousemove', handleGlobalMouseMove)
      window.removeEventListener('mouseup', handleGlobalMouseUp)
      if (resetThresholdRafRef.current) {
        cancelAnimationFrame(resetThresholdRafRef.current)
        resetThresholdRafRef.current = 0
      }
    }
  }, [messagesContainerRef])

  const getSelectedMessages = useCallback(() => messages.filter((m) => selectedMessageIds.has(m.id)), [messages, selectedMessageIds])
  const canDeleteSelected = useCallback(() => {
    const selected = getSelectedMessages()
    return selected.length > 0 && selected.every((m) => canDeleteMessage(m))
  }, [getSelectedMessages, canDeleteMessage])

  const handleBatchCopyText = useCallback(async () => {
    const texts = getSelectedMessages().map((m) => m.text?.trim()).filter(Boolean)
    if (texts.length === 0) return showToast('Selected messages have no text to copy')
    const ok = await copyTextToClipboard(texts.join('\n\n'))
    showToast(ok ? `Copied text from ${texts.length} messages` : 'Failed to copy text')
  }, [getSelectedMessages, showToast])

  const handleBatchSaveToSaved = useCallback(async () => {
    const selected = getSelectedMessages()
    if (selected.length === 0 || !onQuickForwardToSaved) return
    let count = 0
    for (const m of selected) {
      if ((await onQuickForwardToSaved(m)) !== false) count++
    }
    if (count > 0) {
      showToast(`Saved ${count} message${count > 1 ? 's' : ''} to Saved Messages!`)
      clearSelection()
    } else showToast('Failed to save selected messages')
  }, [getSelectedMessages, onQuickForwardToSaved, clearSelection, showToast])

  const handleBatchForward = useCallback(() => {
    const selected = getSelectedMessages()
    if (selected.length === 0) return
    if (onOpenBatchDirectForward) onOpenBatchDirectForward(selected)
    else onOpenDirectForward(selected[0])
    clearSelection()
  }, [getSelectedMessages, onOpenBatchDirectForward, onOpenDirectForward, clearSelection])

  const handleBatchDelete = useCallback(async () => {
    const selected = getSelectedMessages()
    if (selected.length === 0) return
    const count = selected.length
    const confirmMsg = t('chat.delete_selected_confirm', { count: formatLocalizedNumber(count) }) || `Delete ${count} selected messages?`
    if (!window.confirm(confirmMsg)) return
    if (onDeleteMessages) {
      const ok = await onDeleteMessages(selected)
      if (ok !== false) { showToast(`Deleted ${count} messages`); clearSelection() }
      else showToast('Failed to delete messages')
    } else if (onDeleteMessage) {
      let okCount = 0
      for (const m of selected) if ((await onDeleteMessage(m)) !== false) okCount++
      if (okCount > 0) { showToast(`Deleted ${okCount} messages`); clearSelection() }
      else showToast('Failed to delete messages')
    }
  }, [getSelectedMessages, t, formatLocalizedNumber, onDeleteMessages, onDeleteMessage, clearSelection, showToast])

  return {
    selectedMessageIds,
    isSelectionMode,
    hasMovedPastThresholdRef,
    toggleSelectMessage,
    clearSelection,
    selectAllMessages,
    isMessageSelected,
    handleMessagesMouseDown,
    canDeleteSelected,
    handleBatchCopyText,
    handleBatchSaveToSaved,
    handleBatchForward,
    handleBatchDelete,
  }
}
