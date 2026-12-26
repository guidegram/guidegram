import { useEffect, useRef, useState } from 'react'
import { ChatDetails, DialogItem, MessageItem, StarGiftItem } from '../../../types/telegram'
import { copyTextToClipboard } from '../../../utils/clipboard'
import { useModalStack } from '../../../utils/modalStack'
import { classifyDroppedFile } from '../chatDateHelpers'
import { ChatContextMenuState } from '../chatTypes'

interface UseChatShortcutsParams {
  chat: DialogItem | null
  chatDetails: ChatDetails | null
  messages: MessageItem[]
  filteredMessages: MessageItem[]
  selectedMessageIds: Set<number>
  isSelectionMode: boolean
  clearSelection: () => void
  selectAllMessages: () => void
  lightboxUrl: string | null
  setLightboxUrl: (v: string | null) => void
  isInfoOpen: boolean
  setIsInfoOpen: (v: boolean) => void
  replyMessage: MessageItem | null
  setReplyMessage: (m: MessageItem | null) => void
  textareaRef: React.RefObject<HTMLTextAreaElement | null>
  hoveredMessageRef: React.MutableRefObject<MessageItem | null>
  onOpenDirectForward: (m: MessageItem) => void
  handlePaste: (e: any) => void
  setPeerStarGifts: (g: StarGiftItem[]) => void
  showToast: (msg: string) => void
}

export function useChatShortcutsAndModals(p: UseChatShortcutsParams) {
  const [copiedChatId, setCopiedChatId] = useState(false)
  const [isHeaderMoreMenuOpen, setIsHeaderMoreMenuOpen] = useState(false)
  const headerMoreMenuRef = useRef<HTMLDivElement>(null)
  const [isReplyKeyboardOpen, setIsReplyKeyboardOpen] = useState(true)
  const [isStatsModalOpen, setIsStatsModalOpen] = useState(false)
  const [isScheduledListOpen, setIsScheduledListOpen] = useState(false)
  const [isSharedMediaOpen, setIsSharedMediaOpen] = useState(false)
  const [isStickerDrawerOpen, setIsStickerDrawerOpen] = useState(false)
  const [isForumTopicsModalOpen, setIsForumTopicsModalOpen] = useState(false)
  const [isAttachMenuOpen, setIsAttachMenuOpen] = useState(false)
  const [isCreatePollOpen, setIsCreatePollOpen] = useState(false)
  const [isAdminLogOpen, setIsAdminLogOpen] = useState(false)
  const [isMembersModalOpen, setIsMembersModalOpen] = useState(false)
  const [isChatSettingsModalOpen, setIsChatSettingsModalOpen] = useState(false)
  const [isInviteLinksModalOpen, setIsInviteLinksModalOpen] = useState(false)
  const [paidReactionModalState, setPaidReactionModalState] = useState<{ isOpen: boolean; messageId: number | null }>({ isOpen: false, messageId: null })
  const [isGroupCallModalOpen, setIsGroupCallModalOpen] = useState(false)
  const [isCallJoined, setIsCallJoined] = useState(false)
  const [isCallMuted, setIsCallMuted] = useState(false)
  const [isExportChatOpen, setIsExportChatOpen] = useState(false)
  const [isSecretFingerprintOpen, setIsSecretFingerprintOpen] = useState(false)
  const [isAutoDeleteModalOpen, setIsAutoDeleteModalOpen] = useState(false)
  const [isChatThemeModalOpen, setIsChatThemeModalOpen] = useState(false)
  const [isBusinessModalOpen, setIsBusinessModalOpen] = useState(false)
  const [isChannelBoostModalOpen, setIsChannelBoostModalOpen] = useState(false)
  const [isLiveLocationModalOpen, setIsLiveLocationModalOpen] = useState(false)
  const [isStarSubscriptionsModalOpen, setIsStarSubscriptionsModalOpen] = useState(false)
  const [isBotMenuConfigModalOpen, setIsBotMenuConfigModalOpen] = useState(false)
  const [isPaidMediaComposerModalOpen, setIsPaidMediaComposerModalOpen] = useState(false)
  const [isStarGiftsModalOpen, setIsStarGiftsModalOpen] = useState(false)
  const [gameScoreModalState, setGameScoreModalState] = useState<{ isOpen: boolean; messageId: number; gameTitle?: string }>({ isOpen: false, messageId: 0 })
  const [activePinnedIdx, setActivePinnedIdx] = useState(0)
  const [isPinnedDrawerOpen, setIsPinnedDrawerOpen] = useState(false)
  const [pinnedSearchQuery, setPinnedSearchQuery] = useState('')
  const [isSendMenuOpen, setIsSendMenuOpen] = useState(false)
  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false)
  const [callingBotBtnId, setCallingBotBtnId] = useState<string | null>(null)
  const [activeVideoId, setActiveVideoId] = useState<number | null>(null)
  const [activeReactionPickerMsgId, setActiveReactionPickerMsgId] = useState<number | null>(null)
  const [showAllReactions, setShowAllReactions] = useState(false)
  const [contextMenu, setContextMenu] = useState<ChatContextMenuState | null>(null)
  const [dismissedComposerUrl, setDismissedComposerUrl] = useState<string | null>(null)

  useEffect(() => {
    if (!isHeaderMoreMenuOpen) return
    const onOut = (e: MouseEvent) => { if (headerMoreMenuRef.current && !headerMoreMenuRef.current.contains(e.target as Node)) setIsHeaderMoreMenuOpen(false) }
    document.addEventListener('mousedown', onOut)
    return () => { document.removeEventListener('mousedown', onOut) }
  }, [isHeaderMoreMenuOpen])

  useEffect(() => {
    if (!p.isInfoOpen || !p.chat?.accountId || !p.chat?.id || (p.chatDetails?.stargiftsCount ?? 0) <= 0) { p.setPeerStarGifts([]); return }
    let mounted = true
    window.guidegram?.getSavedStarGifts?.(p.chat.accountId, p.chat.id).then((res) => { if (mounted) p.setPeerStarGifts(res || []) }).catch(() => {})
    return () => { mounted = false }
  }, [p.isInfoOpen, p.chat?.accountId, p.chat?.id, p.chatDetails?.stargiftsCount])

  useEffect(() => {
    const close = () => { setActiveReactionPickerMsgId(null); setShowAllReactions(false) }
    window.addEventListener('click', close); return () => window.removeEventListener('click', close)
  }, [])

  useEffect(() => {
    const onClick = () => { if (contextMenu) setContextMenu(null); if (isSendMenuOpen) setIsSendMenuOpen(false) }
    window.addEventListener('click', onClick)
    return () => { window.removeEventListener('click', onClick) }
  }, [contextMenu, isSendMenuOpen])

  useModalStack(Boolean(p.replyMessage), () => p.setReplyMessage(null), { closeOnBackspace: false })
  useModalStack(p.isSelectionMode, () => p.clearSelection(), { closeOnBackspace: false })
  useModalStack(p.isInfoOpen, () => p.setIsInfoOpen(false), { closeOnBackspace: false })
  useModalStack(isAttachMenuOpen, () => setIsAttachMenuOpen(false), { closeOnBackspace: false })
  useModalStack(isSendMenuOpen, () => setIsSendMenuOpen(false), { closeOnBackspace: false })
  useModalStack(isScheduleModalOpen, () => setIsScheduleModalOpen(false), { closeOnBackspace: false })
  useModalStack(Boolean(contextMenu), () => setContextMenu(null), { closeOnBackspace: false })
  useModalStack(isHeaderMoreMenuOpen, () => setIsHeaderMoreMenuOpen(false), { closeOnBackspace: false })
  useModalStack(Boolean(p.lightboxUrl), () => p.setLightboxUrl(null), { closeOnBackspace: false })

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.key === 'Escape') return
      const ae = document.activeElement, isInput = ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA')
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a' && !isInput && p.filteredMessages.length > 0) {
        e.preventDefault(); p.selectAllMessages(); return
      }
      const target = (p.selectedMessageIds.size > 0 ? p.messages.find((m) => p.selectedMessageIds.has(m.id)) : null) || p.hoveredMessageRef.current || p.messages[p.messages.length - 1]
      if (!target) return
      if (e.altKey && e.key.toLowerCase() === 'f') { e.preventDefault(); p.onOpenDirectForward(target) }
      else if (e.altKey && e.key.toLowerCase() === 'c') {
        if (isInput && window.getSelection()?.toString()) return
        e.preventDefault()
        if (!target.text?.trim()) { p.showToast(`Message #${target.id} has no text to copy`); return }
        void copyTextToClipboard(target.text).then((ok) => p.showToast(ok ? `Copied text of message #${target.id}` : 'Failed to copy to clipboard')).catch(() => p.showToast('Failed to copy to clipboard'))
      }
    }
    window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey)
  }, [p.selectedMessageIds, p.messages, p.onOpenDirectForward, p.selectAllMessages, p.filteredMessages])

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if (document.activeElement === p.textareaRef.current) return
      const target = e.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return
      const cd = e.clipboardData; if (!cd) return
      const hasMedia = (cd.files?.length && Array.from(cd.files).some((f) => classifyDroppedFile(f) === 'media')) || (cd.items?.length && Array.from(cd.items).some((it) => it.kind === 'file' && it.type.startsWith('image/')))
      if (hasMedia) p.handlePaste(e)
    }
    window.addEventListener('paste', onPaste); return () => window.removeEventListener('paste', onPaste)
  }, [p.handlePaste])

  const resetModalFlagsOnChatSwitch = () => {
    setActivePinnedIdx(0); setIsPinnedDrawerOpen(false); setPinnedSearchQuery('')
    setIsMembersModalOpen(false); setIsChatSettingsModalOpen(false); setIsInviteLinksModalOpen(false)
    setIsAttachMenuOpen(false); setIsStickerDrawerOpen(false); setIsSendMenuOpen(false)
    setIsScheduleModalOpen(false); setIsHeaderMoreMenuOpen(false); setContextMenu(null)
  }

  return {
    copiedChatId, setCopiedChatId, isHeaderMoreMenuOpen, setIsHeaderMoreMenuOpen, headerMoreMenuRef,
    isReplyKeyboardOpen, setIsReplyKeyboardOpen, isStatsModalOpen, setIsStatsModalOpen,
    isScheduledListOpen, setIsScheduledListOpen, isSharedMediaOpen, setIsSharedMediaOpen,
    isStickerDrawerOpen, setIsStickerDrawerOpen, isForumTopicsModalOpen, setIsForumTopicsModalOpen,
    isAttachMenuOpen, setIsAttachMenuOpen, isCreatePollOpen, setIsCreatePollOpen,
    isAdminLogOpen, setIsAdminLogOpen, isMembersModalOpen, setIsMembersModalOpen,
    isChatSettingsModalOpen, setIsChatSettingsModalOpen, isInviteLinksModalOpen, setIsInviteLinksModalOpen,
    paidReactionModalState, setPaidReactionModalState, isGroupCallModalOpen, setIsGroupCallModalOpen,
    isCallJoined, setIsCallJoined, isCallMuted, setIsCallMuted, isExportChatOpen, setIsExportChatOpen,
    isSecretFingerprintOpen, setIsSecretFingerprintOpen, isAutoDeleteModalOpen, setIsAutoDeleteModalOpen,
    isChatThemeModalOpen, setIsChatThemeModalOpen, isBusinessModalOpen, setIsBusinessModalOpen,
    isChannelBoostModalOpen, setIsChannelBoostModalOpen, isLiveLocationModalOpen, setIsLiveLocationModalOpen,
    isStarSubscriptionsModalOpen, setIsStarSubscriptionsModalOpen, isBotMenuConfigModalOpen, setIsBotMenuConfigModalOpen,
    isPaidMediaComposerModalOpen, setIsPaidMediaComposerModalOpen, isStarGiftsModalOpen, setIsStarGiftsModalOpen,
    gameScoreModalState, setGameScoreModalState, activePinnedIdx, setActivePinnedIdx,
    isPinnedDrawerOpen, setIsPinnedDrawerOpen, pinnedSearchQuery, setPinnedSearchQuery,
    isSendMenuOpen, setIsSendMenuOpen, isScheduleModalOpen, setIsScheduleModalOpen,
    callingBotBtnId, setCallingBotBtnId, activeVideoId, setActiveVideoId,
    activeReactionPickerMsgId, setActiveReactionPickerMsgId, showAllReactions, setShowAllReactions,
    contextMenu, setContextMenu, dismissedComposerUrl, setDismissedComposerUrl, resetModalFlagsOnChatSwitch,
  }
}
