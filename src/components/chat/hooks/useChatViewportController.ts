import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { InlineBotResultsPayload, MessageItem, QuickReplyShortcutItem } from '../../../types/telegram'
import { useI18n } from '../../../i18n'
import { copyTextToClipboard } from '../../../utils/clipboard'
import { isPeerSelf } from '../chatDateHelpers'
import { ChatViewportProps } from '../chatTypes'
import { useChatDrafts } from './useChatDrafts'
import { useChatRealtime } from './useChatRealtime'
import { useChatScroll } from './useChatScroll'
import { useChatSearch } from './useChatSearch'
import { useChatSelection } from './useChatSelection'
import { useChatSendActions } from './useChatSendActions'
import { useChatShortcutsAndModals } from './useChatShortcutsAndModals'
import { useChatUiModals } from './useChatUiModals'
import { useMediaLoader } from './useMediaLoader'
import { useVoiceRecorder } from './useVoiceRecorder'
import { useVoiceTranscription } from './useVoiceTranscription'

function encodeJsonToHex(payload: unknown): string {
  const bytes = new TextEncoder().encode(JSON.stringify(payload))
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

export function useChatViewportController(props: ChatViewportProps) {
  const {
    chat, messages, isBotAccount = false, ghostMode, onBack, showChatId = true, showMessageId = true,
    showSeconds = true, showSenderAvatar = true, quickForwardToSaved = true, alwaysDeleteBoth = true,
    copyCallbackData = true, suppressLinkWarning = false, disableAnimations = false, enableThanosDust = true,
    autoDownload, chatFontSize = 14, bubbleRadius = 16, bubblePadding = 10, onSendMessage, onSendMedia,
    onSendMediaGroup, onOpenDirectForward, onOpenBatchDirectForward, onQuickForwardToSaved, onDeleteMessage,
    onDeleteMessages, onEditMessage, onToggleGhostMode, onSelectUserOrChat, onOpenUserProfile,
    initialScrollMsgId, onClearInitialScroll, onMergeHistoricalMessages, onPurgeLocalDeletedMessages,
    onUpdateUnreadCount, onOpenProxyModal,
  } = props

  const { language } = useI18n()
  const isFa = language === 'fa'
  const [inputText, setInputText] = useState('')
  const [pendingCustomEmojis, setPendingCustomEmojis] = useState<Array<{ id: string; documentId: string; emoticon: string }>>([])
  const [replyMessage, setReplyMessage] = useState<MessageItem | null>(null)
  const [editingMessage, setEditingMessage] = useState<MessageItem | null>(null)
  const [inlineBotState, setInlineBotState] = useState<{ botUsername: string; query: string; payload: InlineBotResultsPayload | null; isLoading: boolean } | null>(null)
  const [quickReplyQuery, setQuickReplyQuery] = useState<string | null>(null)
  const editingDraftBackupRef = useRef('')
  const hoveredMessageRef = useRef<MessageItem | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const imageInputRef = useRef<HTMLInputElement>(null)
  const audioInputRef = useRef<HTMLInputElement>(null)

  const toastShimRef = useRef<(m: string, v?: 'success' | 'error') => void>(() => {})
  const showToast = useCallback((m: string, v?: 'success' | 'error') => toastShimRef.current(m, v), [])
  const scrollReplyRef = useRef<(id: number) => void>(() => {})

  const media = useMediaLoader(chat, showToast)
  const voice = useVoiceTranscription(chat, media.downloadedMedia, media.setDownloadedMedia, media.setLoadingMediaIds, showToast)
  const resetFnsRef = useRef({ search: () => {}, modals: () => {}, voice: () => {} })

  const [isInfoState, setIsInfoState] = useState(false)
  const rt = useChatRealtime({
    chat, messages, isInfoOpen: isInfoState, setDownloadProgress: media.setDownloadProgress, showToast,
    onResetForChatSwitch: () => {
      setReplyMessage(null); setEditingMessage(null)
      resetFnsRef.current.search(); resetFnsRef.current.modals(); resetFnsRef.current.voice()
    },
  })
  resetFnsRef.current.voice = voice.handleStopVoice

  const ui = useChatUiModals({
    chat, messages, chatDetails: rt.chatDetails, setChatDetails: rt.setChatDetails, downloadedMedia: media.downloadedMedia,
    requestMediaDownload: media.requestMediaDownload, suppressLinkWarning, enableThanosDust, disableAnimations,
    handleScrollToReply: (id) => scrollReplyRef.current(id), onSelectUserOrChat, onOpenUserProfile, onOpenProxyModal,
    onDeleteMessage, onPurgeLocalDeletedMessages, onMergeHistoricalMessages, onSendMessage,
  })
  toastShimRef.current = ui.showToast
  useEffect(() => { setIsInfoState(ui.isInfoOpen) }, [ui.isInfoOpen])

  const scroll = useChatScroll({
    chat, messages, ghostMode, initialScrollMsgId, onClearInitialScroll, onMergeHistoricalMessages, onUpdateUnreadCount,
    autoDownloadedIdsRef: media.autoDownloadedIdsRef, showToast,
    onResetChatSwitchState: () => { setReplyMessage(null); sendActions.setStagedAttachments([]); flags.setDismissedComposerUrl(null) },
  })
  scrollReplyRef.current = scroll.handleScrollToReply

  const search = useChatSearch({
    chat, messages, activeTopicId: rt.activeTopicId, isMonoforumChat: rt.isMonoforumChat,
    activeMonoforumPeerId: rt.activeMonoforumPeerId, monoforumMessages: rt.monoforumMessages,
    handleScrollToReply: scroll.handleScrollToReply, showToast,
  })
  resetFnsRef.current.search = search.resetSearchState

  const isSavedChat = Boolean(
    chat?.isSavedMessages || chat?.id === 'saved_messages' || chat?.id === 'self' || chat?.id === 'me' ||
    (chat?.accountId && (chat.id === chat.accountId || isPeerSelf(chat.id, chat.accountId))) ||
    chat?.title?.toLowerCase() === 'saved messages' || chat?.title === 'پیام‌های ذخیره‌شده'
  )
  const isUserAdminOrCreator = Boolean(rt.chatDetails?.isAdmin || rt.chatDetails?.isCreator || chat?.isCreator || chat?.isAdmin)
  const canSendMessages = Boolean(isSavedChat || chat?.isSavedMessages || isUserAdminOrCreator || (rt.chatDetails?.permissionsMatrix?.sendMessages !== false && (chat?.isChannel ? (rt.chatDetails?.canSendMessages ?? chat?.canSendMessages ?? false) : true)))
  const canSendMedia = isUserAdminOrCreator || rt.chatDetails?.permissionsMatrix?.sendMedia !== false
  const canSendStickers = isUserAdminOrCreator || rt.chatDetails?.permissionsMatrix?.sendStickers !== false

  const { isInputDirtyRef, markDraftCleared } = useChatDrafts({ chat, inputText, setInputText, replyMessage, canSendMessages })

  const canDeleteMessage = useCallback((msg: MessageItem) => Boolean(chat?.isSavedMessages || chat?.id === 'saved_messages' || msg.isOutgoing || (!chat?.isChannel && !chat?.isGroup) || rt.chatDetails?.isCreator || rt.chatDetails?.canDeleteMessages), [chat, rt.chatDetails])
  const canPinMessage = useMemo(() => Boolean(chat && ((!chat.isGroup && !chat.isChannel) || rt.chatDetails?.permissionsMatrix?.pinMessages !== false)), [chat, rt.chatDetails])
  const isMessagePinned = useCallback((id: number) => (rt.chatDetails?.pinnedMessages?.length ? rt.chatDetails.pinnedMessages : rt.chatDetails?.pinnedMessage ? [rt.chatDetails.pinnedMessage] : []).some((x) => x.id === id), [rt.chatDetails])
  const allowedReactions = useMemo(() => {
    if (rt.chatDetails?.availableReactions !== undefined) {
      if (rt.chatDetails.availableReactions.length === 0) return []
      const list = [...rt.chatDetails.availableReactions]
      if (rt.chatDetails.canReactWithStars !== false && !list.includes('⭐')) list.push('⭐')
      return list
    }
    return ['👍', '❤️', '🔥', '🎉', '👏', '😂', '😮', '😢', '😍', '🤔', '🤝', '⚡', '⭐']
  }, [rt.chatDetails?.availableReactions, rt.chatDetails?.canReactWithStars])

  const selection = useChatSelection({
    messages, filteredMessages: search.filteredMessages, messagesContainerRef: scroll.messagesContainerRef,
    canDeleteMessage, onQuickForwardToSaved, onOpenDirectForward, onOpenBatchDirectForward, onDeleteMessage, onDeleteMessages, showToast,
  })
  const recorder = useVoiceRecorder({
    chat, replyMessage, setReplyMessage, activeTopicId: rt.activeTopicId, isMonoforumChat: rt.isMonoforumChat,
    activeMonoforumPeerId: rt.activeMonoforumPeerId, onSendMedia, showToast,
  })
  const sendActions = useChatSendActions({
    chat, chatDetails: rt.chatDetails, inputText, setInputText, pendingCustomEmojis, setPendingCustomEmojis,
    replyMessage, setReplyMessage, editingMessage, setEditingMessage, activeTopicId: rt.activeTopicId,
    isMonoforumChat: rt.isMonoforumChat, activeMonoforumPeerId: rt.activeMonoforumPeerId,
    isRecordingVoice: recorder.isRecordingVoice, slowModeSecondsLeft: rt.slowModeSecondsLeft, setSlowModeSecondsLeft: rt.setSlowModeSecondsLeft,
    canSendMedia, canSendStickers, textareaRef, fileInputRef, imageInputRef, audioInputRef, markDraftCleared,
    setUploadProgress: rt.setUploadProgress, setIsStickerDrawerOpen: (v) => flags.setIsStickerDrawerOpen(v),
    setIsAttachMenuOpen: (v) => flags.setIsAttachMenuOpen(v), setIsSendMenuOpen: (v) => flags.setIsSendMenuOpen(v),
    setDismissedComposerUrl: (v) => flags.setDismissedComposerUrl(v), refreshScheduledMessages: rt.refreshScheduledMessages,
    onSendMessage, onSendMedia, onSendMediaGroup, onEditMessage, showToast,
  })
  const flags = useChatShortcutsAndModals({
    chat, chatDetails: rt.chatDetails, messages, filteredMessages: search.filteredMessages,
    selectedMessageIds: selection.selectedMessageIds, isSelectionMode: selection.isSelectionMode,
    clearSelection: selection.clearSelection, selectAllMessages: selection.selectAllMessages,
    lightboxUrl: ui.lightboxUrl, setLightboxUrl: ui.setLightboxUrl, isInfoOpen: ui.isInfoOpen, setIsInfoOpen: ui.setIsInfoOpen,
    replyMessage, setReplyMessage, textareaRef, hoveredMessageRef, onOpenDirectForward,
    handlePaste: sendActions.handlePaste, setPeerStarGifts: ui.setPeerStarGifts, showToast,
  })
  resetFnsRef.current.modals = () => { ui.setIsInfoOpen(false); ui.setReactionOverrides({}); flags.resetModalFlagsOnChatSwitch() }

  useEffect(() => {
    if (chat?.id && canSendMessages) { const tm = setTimeout(() => textareaRef.current?.focus(), 60); return () => clearTimeout(tm) }
  }, [chat?.id, canSendMessages])

  useEffect(() => {
    if (!chat?.id || !canSendMessages) return
    const onKey = (e: KeyboardEvent) => {
      const ae = document.activeElement
      if (ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || (ae as HTMLElement).isContentEditable)) return
      if (e.ctrlKey || e.altKey || e.metaKey || e.key.length > 1) return
      textareaRef.current?.focus()
    }
    window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey)
  }, [chat?.id, canSendMessages])

  useEffect(() => {
    const el = textareaRef.current; if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(Math.max(el.scrollHeight, 24), 160)}px`
    el.style.overflowY = el.scrollHeight > 160 ? 'auto' : 'hidden'
  }, [inputText])

  useEffect(() => {
    if (!inlineBotState?.botUsername || !chat) return
    const tm = setTimeout(async () => {
      try {
        const res: any = await window.guidegram?.getInlineBotResults?.(chat.accountId, inlineBotState.botUsername, inlineBotState.query, '', chat.id)
        if (res) setInlineBotState((p) => p ? { ...p, payload: { queryId: String(res.queryId || res.query_id || ''), nextOffset: res.nextOffset || res.next_offset, switchPm: res.switchPm || res.switch_pm, switchWebview: res.switchWebview || res.switch_webview, results: res.results || [], gallery: Boolean(res.gallery) }, isLoading: false } : null)
      } catch { setInlineBotState((p) => (p ? { ...p, isLoading: false } : null)) }
    }, 250)
    return () => clearTimeout(tm)
  }, [inlineBotState?.botUsername, inlineBotState?.query, chat?.accountId, chat?.id])

  const activeReplyMarkup = useMemo(() => {
    if (!chat?.isBot && !rt.chatDetails?.isBot && !isBotAccount) return null
    for (let i = messages.length - 1; i >= 0; i--) {
      const m = messages[i]
      if (m.replyMarkup?._ === 'replyKeyboardHide') return null
      if ((isBotAccount ? Boolean(m.isOutgoing) : !m.isOutgoing) && m.replyMarkup && (m.replyMarkup._ === 'replyKeyboardMarkup' || (!m.replyMarkup._ && m.replyMarkup.rows.length > 0)) && m.replyMarkup.rows?.length) {
        return { rows: m.replyMarkup.rows, resize: m.replyMarkup.resize ?? true, resize_keyboard: m.replyMarkup.resize ?? true, single_use: m.replyMarkup.singleUse, one_time_keyboard: m.replyMarkup.singleUse, selective: m.replyMarkup.selective, persistent: m.replyMarkup.persistent, placeholder: m.replyMarkup.placeholder }
      }
    }
    return null
  }, [messages, chat?.isBot, rt.chatDetails?.isBot, isBotAccount])

  const localDeletedCount = useMemo(() => messages.filter((m) => m.isDeletedLocally).length, [messages])
  const startEdit = useCallback((m: MessageItem) => { editingDraftBackupRef.current = inputText; setEditingMessage(m); setReplyMessage(null); setInputText(m.text || ''); setTimeout(() => textareaRef.current?.focus(), 50) }, [inputText])
  const startReply = useCallback((m: MessageItem) => { setReplyMessage(m); setEditingMessage(null); setTimeout(() => textareaRef.current?.focus(), 50) }, [])

  const handleTogglePin = useCallback(async (m: MessageItem) => {
    if (!chat) return
    const pinned = isMessagePinned(m.id)
    try {
      if (pinned) await window.guidegram.unpinMessage(chat.accountId, chat.id, m.id)
      else await window.guidegram.pinMessage(chat.accountId, chat.id, m.id, true)
      const d = await window.guidegram.getChatDetails(chat.accountId, chat.id); if (d) rt.setChatDetails(d)
      showToast(pinned ? 'Message unpinned' : 'Message pinned')
    } catch (err: any) { showToast(`Failed to ${pinned ? 'unpin' : 'pin'} message: ${err?.message || err}`) }
  }, [chat, isMessagePinned, rt.setChatDetails, showToast])

  const handleCopyChatId = useCallback(async () => {
    if (!chat) return
    await copyTextToClipboard(chat.id); flags.setCopiedChatId(true)
    showToast(`Copied Chat ID: ${chat.id}`); setTimeout(() => flags.setCopiedChatId(false), 2000)
  }, [chat, flags.setCopiedChatId, showToast])

  const handleSetSecretChatTtl = useCallback(async (ttl: number): Promise<void> => {
    if (!chat?.accessHash) return
    try {
      await window.guidegram?.sendEncryptedService?.(chat.accountId, Number(chat.id), chat.accessHash, encodeJsonToHex({ action: 'setMessageTTL', ttl }))
      showToast(`TTL: ${ttl}s`)
    } catch {}
  }, [chat?.accessHash, chat?.accountId, chat?.id, showToast])

  const handleSetChatTheme = useCallback(async (em: string, _forBoth: boolean): Promise<void> => {
    if (!chat) return
    try {
      await window.guidegram?.setChatTheme?.(chat.accountId, chat.id, em)
      showToast(`Theme updated: ${em || 'Default'}`)
      if (rt.chatDetails) rt.setChatDetails({ ...rt.chatDetails, chatTheme: em })
    } catch (e: any) { showToast(e?.message || 'Failed to set chat theme') }
  }, [chat, rt.chatDetails, rt.setChatDetails, showToast])

  const handleCancelEdit = useCallback(() => {
    setEditingMessage(null); setInputText(editingDraftBackupRef.current)
    setTimeout(() => textareaRef.current?.focus(), 50)
  }, [])

  const handleSelectInlineResult = useCallback(async (qId: string, res: { id: string }) => {
    if (!chat) return
    if (await window.guidegram?.sendInlineBotResult?.(chat.accountId, chat.id, qId, res.id, { replyToMsgId: replyMessage?.id })) {
      setInputText(''); setInlineBotState(null); setReplyMessage(null)
    }
  }, [chat, replyMessage?.id])

  const handleSelectQuickReply = useCallback(async (sc: QuickReplyShortcutItem, imm?: boolean) => {
    if (!chat) return
    setQuickReplyQuery(null)
    if (imm) {
      await window.guidegram?.sendQuickReplyMessages?.(chat.accountId, chat.id, sc.shortcutId)
      showToast(`Sent shortcut /${sc.shortcut}`); setInputText('')
    } else setInputText(sc.messages?.[0]?.text || `/${sc.shortcut}`)
  }, [chat, showToast])

  return {
    chat, messages, ghostMode, onBack, showChatId, showMessageId, showSeconds, showSenderAvatar,
    quickForwardToSaved, alwaysDeleteBoth, copyCallbackData, autoDownload, chatFontSize, bubbleRadius, bubblePadding,
    onSendMessage, onOpenDirectForward, onQuickForwardToSaved, onDeleteMessage, onToggleGhostMode,
    onSelectUserOrChat, onMergeHistoricalMessages, onUpdateUnreadCount, isFa,
    inputText, setInputText, pendingCustomEmojis, setPendingCustomEmojis, replyMessage, setReplyMessage,
    editingMessage, inlineBotState, setInlineBotState, quickReplyQuery, setQuickReplyQuery,
    hoveredMessageRef, textareaRef, fileInputRef, imageInputRef, audioInputRef,
    showToast, media, voice, rt, ui, scroll, search, flags, selection, recorder, sendActions,
    isSavedChat, canSendMessages, canSendMedia, canSendStickers, isInputDirtyRef, markDraftCleared,
    canDeleteMessage, canPinMessage, isMessagePinned, allowedReactions, activeReplyMarkup, localDeletedCount,
    startEdit, startReply, handleTogglePin, handleCopyChatId, handleSetSecretChatTtl, handleSetChatTheme,
    handleCancelEdit, handleSelectInlineResult, handleSelectQuickReply,
  }
}

export type ChatViewportController = ReturnType<typeof useChatViewportController>
