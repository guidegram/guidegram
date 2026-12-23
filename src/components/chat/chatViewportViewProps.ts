import React from 'react'
import { DialogItem } from '../../types/telegram'
import { formatScheduledRemaining, typingStatusLabel } from './chatDateHelpers'
import { ChatComposer } from './ChatComposer'
import { ChatContextMenu } from './ChatContextMenu'
import { ChatHeader } from './ChatHeader'
import { ChatInfoDrawer } from './ChatInfoDrawer'
import { ChatInlineModals } from './ChatInlineModals'
import { ChatLazyModals } from './ChatLazyModals'
import { ChatViewportController } from './hooks/useChatViewportController'
import { MessageList } from './MessageList'
import { SearchAndBanners } from './SearchAndBanners'
import { UserProfileDrawerPanel } from './UserProfileDrawerPanel'

export function buildChatHeaderProps(c: ChatViewportController, chat: DialogItem): React.ComponentProps<typeof ChatHeader> {
  const { rt, ui, search, flags } = c
  return {
    chat, chatDetails: rt.chatDetails, ghostMode: c.ghostMode, showChatId: c.showChatId, copiedChatId: flags.copiedChatId,
    isSavedChat: c.isSavedChat, isFa: c.isFa, typingUsers: rt.typingUsers, localDeletedCount: c.localDeletedCount,
    isLaunchingMiniApp: ui.isLaunchingMiniApp, isCallJoined: flags.isCallJoined, isSearchOpen: search.isSearchOpen,
    savedSearchQuery: search.savedSearchQuery, chatScheduledMessages: rt.chatScheduledMessages, nextScheduledItem: rt.nextScheduledItem,
    scheduledTickerNow: rt.scheduledTickerNow, isHeaderMoreMenuOpen: flags.isHeaderMoreMenuOpen,
    setIsHeaderMoreMenuOpen: flags.setIsHeaderMoreMenuOpen, headerMoreMenuRef: flags.headerMoreMenuRef,
    onBack: c.onBack, onOpenInfo: ui.handleOpenInfo, onOpenSecretFingerprint: () => flags.setIsSecretFingerprintOpen(true),
    onOpenAutoDelete: () => flags.setIsAutoDeleteModalOpen(true), onCopyChatId: c.handleCopyChatId,
    onToggleGhostMode: c.onToggleGhostMode, onLaunchMiniApp: () => ui.handleLaunchMiniApp(),
    onPurgeChatDeleted: () => c.localDeletedCount > 0 && ui.setIsPurgeModalOpen(true),
    onOpenGroupCall: () => { flags.setIsCallJoined(true); flags.setIsGroupCallModalOpen(true) },
    onSelectUserOrChat: c.onSelectUserOrChat,
    onToggleSearch: () => chat.isSavedMessages ? search.savedSearchInputRef.current?.focus() : search.setIsSearchOpen((v) => !v),
    onOpenScheduledList: () => flags.setIsScheduledListOpen(true), onOpenSharedMedia: () => flags.setIsSharedMediaOpen(true),
    onOpenStatsModal: () => flags.setIsStatsModalOpen(true), onOpenExportChat: () => flags.setIsExportChatOpen(true),
    onOpenChatTheme: () => flags.setIsChatThemeModalOpen(true), onOpenBusinessModal: () => flags.setIsBusinessModalOpen(true),
    formatScheduledRemaining, typingStatusLabel,
  }
}

export function buildSearchAndBannersProps(c: ChatViewportController, chat: DialogItem): React.ComponentProps<typeof SearchAndBanners> {
  const { rt, search, scroll, voice, flags } = c
  return {
    chat, chatDetails: rt.chatDetails, messages: c.messages, isSearchOpen: search.isSearchOpen, setIsSearchOpen: search.setIsSearchOpen,
    searchQuery: search.searchQuery, setSearchQuery: search.setSearchQuery, searchSenderFilter: search.searchSenderFilter,
    setSearchSenderFilter: search.setSearchSenderFilter, searchInputRef: search.searchInputRef, isChatSearching: search.isChatSearching,
    activeSearchMatches: search.activeSearchMatches, searchMatchIndex: search.searchMatchIndex, totalSearchCount: search.totalSearchCount,
    isSearchResultsDrawerOpen: search.isSearchResultsDrawerOpen, setIsSearchResultsDrawerOpen: search.setIsSearchResultsDrawerOpen,
    setChatSearchResults: search.setChatSearchResults, onPrevSearchMatch: search.handlePrevSearchMatch,
    onNextSearchMatch: search.handleNextSearchMatch, onScrollToReply: scroll.handleScrollToReply, onShowToast: c.showToast,
    playingVoiceId: voice.playingVoiceId, playingVoiceMsg: voice.playingVoiceMsg, voiceCurrentTime: voice.voiceCurrentTime,
    voicePlaybackSpeed: voice.voicePlaybackSpeed, audioPlayerRef: voice.audioPlayerRef, onPlayVoice: voice.handlePlayVoice,
    onSeekVoice: voice.handleSeekVoice, onToggleVoiceSpeed: voice.handleToggleVoiceSpeed, onStopVoice: voice.handleStopVoice,
    activePinnedIdx: flags.activePinnedIdx, setActivePinnedIdx: flags.setActivePinnedIdx,
    onOpenPinnedDrawer: () => flags.setIsPinnedDrawerOpen(true),
  }
}

export function buildMessageListProps(c: ChatViewportController, chat: DialogItem): React.ComponentProps<typeof MessageList> {
  const { rt, ui, search, scroll, media, voice, flags, selection } = c
  return {
    messages: c.messages, filteredMessages: search.filteredMessages, streamingDrafts: rt.streamingDrafts, chat, chatDetails: rt.chatDetails,
    ghostMode: c.ghostMode, isFa: c.isFa, isSelectionMode: selection.isSelectionMode, showSenderAvatar: c.showSenderAvatar,
    showMessageId: c.showMessageId, showSeconds: c.showSeconds, quickForwardToSaved: c.quickForwardToSaved,
    alwaysDeleteBoth: c.alwaysDeleteBoth, copyCallbackData: c.copyCallbackData, chatFontSize: c.chatFontSize,
    bubbleRadius: c.bubbleRadius, bubblePadding: c.bubblePadding, searchQuery: search.searchQuery,
    savedSearchQuery: search.savedSearchQuery, savedSourceFilter: search.savedSourceFilter, savedTagFilter: search.savedTagFilter,
    savedMediaFilter: search.savedMediaFilter, isSavedSearching: search.isSavedSearching,
    onClearSavedFilters: () => { search.setSavedSearchQuery(''); search.setSavedSourceFilter(null); search.setSavedTagFilter(null); search.setSavedMediaFilter('all') },
    activeTopicId: rt.activeTopicId, isMonoforumChat: rt.isMonoforumChat, activeMonoforumPeerId: rt.activeMonoforumPeerId,
    monoforumThreads: rt.monoforumThreads, setActiveMonoforumPeerId: rt.setActiveMonoforumPeerId, allowedReactions: c.allowedReactions,
    reactionOverrides: ui.reactionOverrides, activeReactionPickerMsgId: flags.activeReactionPickerMsgId,
    setActiveReactionPickerMsgId: flags.setActiveReactionPickerMsgId, showAllReactions: flags.showAllReactions,
    setShowAllReactions: flags.setShowAllReactions, translations: ui.translations, setTranslations: ui.setTranslations,
    translatingIds: ui.translatingIds, callingBotBtnId: flags.callingBotBtnId, setCallingBotBtnId: flags.setCallingBotBtnId,
    groupedAlbums: search.groupedAlbums, downloadedMedia: media.downloadedMedia, loadingMediaIds: media.loadingMediaIds,
    downloadProgress: media.downloadProgress, autoDownload: c.autoDownload, activeVideoId: flags.activeVideoId,
    setActiveVideoId: flags.setActiveVideoId, playingVoiceId: voice.playingVoiceId, voiceCurrentTime: voice.voiceCurrentTime,
    voicePlaybackSpeed: voice.voicePlaybackSpeed, transcriptions: voice.transcriptions, transcribingIds: voice.transcribingIds,
    audioPlayerRef: voice.audioPlayerRef, autoDownloadedIdsRef: media.autoDownloadedIdsRef, failedMediaKeysRef: media.failedMediaKeysRef,
    hasMovedPastThresholdRef: selection.hasMovedPastThresholdRef, hoveredMessageRef: c.hoveredMessageRef,
    setContextMenu: flags.setContextMenu, onToggleSelect: selection.toggleSelectMessage,
    onQuickForwardToSaved: c.onQuickForwardToSaved, onOpenDirectForward: c.onOpenDirectForward, onReply: c.startReply,
    onStartEdit: c.startEdit, onDelete: c.onDeleteMessage ? ui.handleDeleteWithThanos : undefined,
    onToggleReaction: ui.handleToggleReaction, onOpenPaidReaction: (id) => flags.setPaidReactionModalState({ isOpen: true, messageId: id }),
    onTranslate: ui.handleTranslateMessage, onViewEditHistory: ui.setViewingEditHistoryMsg,
    onOpenUserProfile: ui.handleOpenUserProfile, onSearchFromUser: search.handleSearchFromUser,
    onScrollToReply: scroll.handleScrollToReply, onSelectUserOrChat: c.onSelectUserOrChat, onSafeOpenUrl: ui.handleSafeOpenUrl,
    onOpenInstantView: ui.handleOpenInstantView, onLaunchMiniApp: ui.handleLaunchMiniApp,
    onOpenGameScore: (id, title) => flags.setGameScoreModalState({ isOpen: true, messageId: id, gameTitle: title }),
    onSendMessage: (txt) => c.onSendMessage(txt), setInputText: c.setInputText, onOpenMediaViewer: ui.handleOpenMediaViewer,
    onRequestMediaDownload: media.requestMediaDownload, onCancelDownload: media.handleCancelDownload,
    onSaveMedia: media.handleSaveMedia, onPlayVoice: voice.handlePlayVoice, onSeekVoice: voice.handleSeekVoice,
    onToggleVoiceSpeed: voice.handleToggleVoiceSpeed, onTranscribeAudio: voice.handleTranscribeAudio,
    onMergeHistoricalMessages: c.onMergeHistoricalMessages, onShowToast: c.showToast, botInfoState: rt.botInfoState,
    isBotStarting: ui.isBotStarting, onStartBot: ui.handleStartBot, isLoadingOlder: scroll.isLoadingOlder,
    firstUnreadMessageId: scroll.firstUnreadMessageId, lastMarkedReadIdRef: scroll.lastMarkedReadIdRef,
    onUpdateUnreadCount: c.onUpdateUnreadCount, messagesContainerRef: scroll.messagesContainerRef,
    messagesEndRef: scroll.messagesEndRef, userHasScrolledRef: scroll.userHasScrolledRef, onScroll: scroll.handleScroll,
    onMouseDown: selection.handleMessagesMouseDown, clearSelection: selection.clearSelection,
    showScrollBottom: scroll.showScrollBottom, unreadScrollCount: scroll.unreadScrollCount,
    onScrollToBottom: scroll.handleScrollToBottom, floatingScrollDate: scroll.floatingScrollDate,
    showFloatingDate: scroll.showFloatingDate, setShowFloatingDate: scroll.setShowFloatingDate,
    isDateNavOpen: scroll.isDateNavOpen, setIsDateNavOpen: scroll.setIsDateNavOpen,
    targetJumpDate: scroll.targetJumpDate, setTargetJumpDate: scroll.setTargetJumpDate,
    floatingDateTimerRef: scroll.floatingDateTimerRef, isFloatingDateHoveredRef: scroll.isFloatingDateHoveredRef,
    formatFloatingDate: scroll.formatFloatingDate, onJumpToPreset: scroll.handleJumpToPreset,
    onJumpToTimestamp: scroll.handleJumpToTimestamp, isMessageSelected: selection.isMessageSelected,
    isMessagePinned: c.isMessagePinned, canDeleteMessage: c.canDeleteMessage,
  }
}

export function buildChatComposerProps(c: ChatViewportController, chat: DialogItem): React.ComponentProps<typeof ChatComposer> {
  const { rt, ui, media, flags, selection, recorder, sendActions } = c
  return {
    chat, chatDetails: rt.chatDetails, messages: c.messages, isFa: c.isFa, isSelectionMode: selection.isSelectionMode,
    selectedCount: selection.selectedMessageIds.size, quickForwardToSaved: c.quickForwardToSaved,
    canDeleteSelected: selection.canDeleteSelected(), hasDeleteHandler: Boolean(c.onDeleteMessage),
    hasQuickForwardHandler: Boolean(c.onQuickForwardToSaved), onClearSelection: selection.clearSelection,
    onSelectAll: selection.selectAllMessages, onBatchCopyText: selection.handleBatchCopyText,
    onBatchSaveToSaved: selection.handleBatchSaveToSaved, onBatchForward: selection.handleBatchForward,
    onBatchDelete: selection.handleBatchDelete, canSendMessages: c.canSendMessages, canSendMedia: c.canSendMedia,
    canSendStickers: c.canSendStickers, isMuted: rt.isMuted, onToggleNotifications: rt.handleToggleNotifications,
    inputText: c.inputText, setInputText: c.setInputText, isInputDirtyRef: c.isInputDirtyRef,
    pendingCustomEmojis: c.pendingCustomEmojis, setPendingCustomEmojis: c.setPendingCustomEmojis,
    replyMessage: c.replyMessage, setReplyMessage: c.setReplyMessage, editingMessage: c.editingMessage,
    onCancelEdit: c.handleCancelEdit, downloadedMedia: media.downloadedMedia,
    dismissedComposerUrl: flags.dismissedComposerUrl, setDismissedComposerUrl: flags.setDismissedComposerUrl,
    stagedAttachments: sendActions.stagedAttachments, setStagedAttachments: sendActions.setStagedAttachments,
    setEditingAttachment: sendActions.setEditingAttachment, setSendMediaModalState: sendActions.setSendMediaModalState,
    uploadProgress: rt.uploadProgress, textareaRef: c.textareaRef, fileInputRef: c.fileInputRef,
    imageInputRef: c.imageInputRef, audioInputRef: c.audioInputRef, isAttachMenuOpen: flags.isAttachMenuOpen,
    setIsAttachMenuOpen: flags.setIsAttachMenuOpen, isStickerDrawerOpen: flags.isStickerDrawerOpen,
    setIsStickerDrawerOpen: flags.setIsStickerDrawerOpen, isSendMenuOpen: flags.isSendMenuOpen,
    setIsSendMenuOpen: flags.setIsSendMenuOpen, isScheduleModalOpen: flags.isScheduleModalOpen,
    setIsScheduleModalOpen: flags.setIsScheduleModalOpen, isMonoforumChat: rt.isMonoforumChat,
    activeMonoforumPeerId: rt.activeMonoforumPeerId, slowModeSecondsLeft: rt.slowModeSecondsLeft,
    isRecordingVoice: recorder.isRecordingVoice, recordingDuration: recorder.recordingDuration,
    recordingWaveform: recorder.recordingWaveform, isUploadingVoice: recorder.isUploadingVoice,
    onStartRecording: recorder.handleStartRecording, onCancelRecording: recorder.handleCancelRecording,
    onStopAndSendRecording: recorder.handleStopAndSendRecording, botInfoState: rt.botInfoState,
    botMenuButtonState: rt.botMenuButtonState, activeReplyMarkup: c.activeReplyMarkup,
    isReplyKeyboardOpen: flags.isReplyKeyboardOpen, setIsReplyKeyboardOpen: flags.setIsReplyKeyboardOpen,
    inlineBotState: c.inlineBotState, setInlineBotState: c.setInlineBotState,
    onSelectInlineResult: c.handleSelectInlineResult, quickReplyQuery: c.quickReplyQuery,
    setQuickReplyQuery: c.setQuickReplyQuery, onSelectQuickReply: c.handleSelectQuickReply,
    chatScheduledMessages: rt.chatScheduledMessages, nextScheduledItem: rt.nextScheduledItem,
    scheduledTickerNow: rt.scheduledTickerNow, onOpenScheduledList: () => flags.setIsScheduledListOpen(true),
    onOpenLocationModal: () => flags.setIsLiveLocationModalOpen(true),
    onOpenCreatePollModal: () => flags.setIsCreatePollOpen(true),
    onRemoveStagedAttachment: sendActions.handleRemoveStagedAttachment, onSend: sendActions.handleSend,
    onSendAsFile: sendActions.handleSendAsFile, onSendSplit: sendActions.handleSendSplit,
    onPaste: sendActions.handlePaste, onSendMessage: (txt) => c.onSendMessage(txt),
    onSafeOpenUrl: ui.handleSafeOpenUrl, onSelectUserOrChat: c.onSelectUserOrChat, onShowToast: c.showToast,
  }
}

export function buildChatInfoDrawerProps(c: ChatViewportController, chat: DialogItem): React.ComponentProps<typeof ChatInfoDrawer> {
  const { rt, ui, flags } = c
  return {
    isOpen: ui.isInfoOpen, onClose: () => ui.setIsInfoOpen(false), chat, chatDetails: rt.chatDetails,
    boostStatus: rt.boostStatus, peerStarGifts: ui.peerStarGifts, inviteLink: ui.inviteLink, setInviteLink: ui.setInviteLink,
    isExportingInvite: ui.isExportingInvite, setIsExportingInvite: ui.setIsExportingInvite, isFa: c.isFa, isMuted: rt.isMuted,
    localDeletedCount: c.localDeletedCount, onOpenProfileAvatar: ui.handleOpenProfileAvatar, onSelectStarGift: ui.setSelectedStarGift,
    onOpenStarGiftsModal: () => flags.setIsStarGiftsModalOpen(true), onCopyChatId: c.handleCopyChatId,
    onOpenInviteLinksModal: () => flags.setIsInviteLinksModalOpen(true),
    onPurgeChatDeleted: () => c.localDeletedCount > 0 && ui.setIsPurgeModalOpen(true),
    onOpenStatsModal: () => flags.setIsStatsModalOpen(true), onOpenAdminLog: () => flags.setIsAdminLogOpen(true),
    onOpenChannelBoost: () => flags.setIsChannelBoostModalOpen(true),
    onOpenStarSubscriptions: () => flags.setIsStarSubscriptionsModalOpen(true),
    onOpenBotMenuConfig: () => flags.setIsBotMenuConfigModalOpen(true),
    onOpenPaidMediaComposer: () => flags.setIsPaidMediaComposerModalOpen(true),
    onOpenMembersModal: () => flags.setIsMembersModalOpen(true),
    onOpenChatSettingsModal: () => flags.setIsChatSettingsModalOpen(true),
    onToggleNotifications: rt.handleToggleNotifications,
    onUseBotCommand: (cmd) => { c.setInputText(cmd); ui.setIsInfoOpen(false) },
    onSafeOpenUrl: ui.handleSafeOpenUrl, onSelectUserOrChat: c.onSelectUserOrChat, onShowToast: c.showToast,
  }
}

export function buildChatContextMenuProps(c: ChatViewportController, chat: DialogItem): React.ComponentProps<typeof ChatContextMenu> {
  const { ui, media, search, flags, selection } = c
  return {
    contextMenu: flags.contextMenu, setContextMenu: flags.setContextMenu, chat, messages: c.messages,
    downloadedMedia: media.downloadedMedia, isFa: c.isFa, quickForwardToSaved: c.quickForwardToSaved,
    alwaysDeleteBoth: c.alwaysDeleteBoth, hasQuickForwardHandler: Boolean(c.onQuickForwardToSaved),
    hasDeleteHandler: Boolean(c.onDeleteMessage), canPinMessage: c.canPinMessage, canDeleteMessage: c.canDeleteMessage,
    isMessageSelected: selection.isMessageSelected, isMessagePinned: c.isMessagePinned,
    onOpenMediaViewer: ui.handleOpenMediaViewer, onRequestMediaDownload: media.requestMediaDownload,
    onSaveMedia: media.handleSaveMedia, onSafeOpenUrl: ui.handleSafeOpenUrl, onReply: c.startReply,
    onToggleSelect: selection.toggleSelectMessage, onStartEdit: c.startEdit, onTogglePin: c.handleTogglePin,
    onQuoteSelection: (q) => { c.setInputText((p) => (p ? `${p}\n${q}` : q)); c.showToast('Quoted selected text') },
    onOpenUserProfile: ui.handleOpenUserProfile, onSearchFromUser: search.handleSearchFromUser,
    onOpenDirectForward: c.onOpenDirectForward, onQuickForwardToSaved: c.onQuickForwardToSaved,
    onDeleteWithThanos: ui.handleDeleteWithThanos, onDeleteMessage: c.onDeleteMessage,
    onMergeHistoricalMessages: c.onMergeHistoricalMessages, onShowToast: c.showToast,
  }
}

export function buildChatInlineModalsProps(c: ChatViewportController, chat: DialogItem): React.ComponentProps<typeof ChatInlineModals> {
  const { rt, ui, scroll, flags } = c
  return {
    chat, chatDetails: rt.chatDetails, setChatDetails: rt.setChatDetails, isFa: c.isFa, showSeconds: c.showSeconds,
    pendingExternalUrl: ui.pendingExternalUrl, setPendingExternalUrl: ui.setPendingExternalUrl,
    isPinnedDrawerOpen: flags.isPinnedDrawerOpen, setIsPinnedDrawerOpen: flags.setIsPinnedDrawerOpen,
    pinnedSearchQuery: flags.pinnedSearchQuery, setPinnedSearchQuery: flags.setPinnedSearchQuery,
    canPinMessage: c.canPinMessage, onScrollToReply: scroll.handleScrollToReply,
    viewingEditHistoryMsg: ui.viewingEditHistoryMsg, setViewingEditHistoryMsg: ui.setViewingEditHistoryMsg,
    thanosTarget: ui.thanosTarget, setThanosTarget: ui.setThanosTarget, isPurgeModalOpen: ui.isPurgeModalOpen,
    setIsPurgeModalOpen: ui.setIsPurgeModalOpen, isPurgingChat: ui.isPurgingChat, localDeletedCount: c.localDeletedCount,
    onExecutePurge: ui.executePurgeChatDeleted, onShowToast: c.showToast,
  }
}

export function buildChatLazyModalsProps(c: ChatViewportController, chat: DialogItem): React.ComponentProps<typeof ChatLazyModals> {
  const { rt, ui, scroll, search, flags, sendActions } = c
  return {
    chat, chatDetails: rt.chatDetails, setChatDetails: rt.setChatDetails, messages: c.messages,
    lightboxUrl: ui.lightboxUrl, setLightboxUrl: ui.setLightboxUrl, activeViewerMessage: ui.activeViewerMessage,
    setActiveViewerMessage: ui.setActiveViewerMessage, allPhotoMessages: ui.allPhotoMessages,
    activeCustomGallery: ui.activeCustomGallery, setActiveCustomGallery: ui.setActiveCustomGallery,
    onNavigatePhoto: ui.handleOpenMediaViewer, onOpenDirectForward: c.onOpenDirectForward,
    onDeleteMessage: c.onDeleteMessage, onStartEdit: c.startEdit, onScrollToReply: scroll.handleScrollToReply,
    isStatsModalOpen: flags.isStatsModalOpen, setIsStatsModalOpen: flags.setIsStatsModalOpen,
    isScheduledListOpen: flags.isScheduledListOpen, setIsScheduledListOpen: flags.setIsScheduledListOpen,
    onEditScheduledText: (txt) => { c.setInputText(txt); setTimeout(() => c.textareaRef.current?.focus(), 80) },
    refreshScheduledMessages: rt.refreshScheduledMessages, isSharedMediaOpen: flags.isSharedMediaOpen,
    setIsSharedMediaOpen: flags.setIsSharedMediaOpen, isSearchResultsDrawerOpen: search.isSearchResultsDrawerOpen,
    setIsSearchResultsDrawerOpen: search.setIsSearchResultsDrawerOpen, searchQuery: search.searchQuery,
    setSearchQuery: search.setSearchQuery, chatSearchResults: search.chatSearchResults,
    isChatSearching: search.isChatSearching, searchMatchIndex: search.searchMatchIndex,
    setSearchMatchIndex: search.setSearchMatchIndex, isStickerDrawerOpen: flags.isStickerDrawerOpen,
    setIsStickerDrawerOpen: flags.setIsStickerDrawerOpen, onInsertEmoji: sendActions.handleInsertEmoji,
    onSendSticker: sendActions.handleSendSticker, onSendGif: sendActions.handleSendGif,
    isCreatePollOpen: flags.isCreatePollOpen, setIsCreatePollOpen: flags.setIsCreatePollOpen,
    activeMiniApp: ui.activeMiniApp, setActiveMiniApp: ui.setActiveMiniApp,
    isAdminLogOpen: flags.isAdminLogOpen, setIsAdminLogOpen: flags.setIsAdminLogOpen,
    isMembersModalOpen: flags.isMembersModalOpen, setIsMembersModalOpen: flags.setIsMembersModalOpen,
    onCloseInfo: () => ui.setIsInfoOpen(false), onOpenUserProfile: ui.handleOpenUserProfile,
    onSearchFromUser: search.handleSearchFromUser, isChatSettingsModalOpen: flags.isChatSettingsModalOpen,
    setIsChatSettingsModalOpen: flags.setIsChatSettingsModalOpen, isForumTopicsModalOpen: flags.isForumTopicsModalOpen,
    setIsForumTopicsModalOpen: flags.setIsForumTopicsModalOpen, forumTopics: rt.forumTopics,
    setForumTopics: rt.setForumTopics, activeTopicId: rt.activeTopicId, setActiveTopicId: rt.setActiveTopicId,
    isInviteLinksModalOpen: flags.isInviteLinksModalOpen, setIsInviteLinksModalOpen: flags.setIsInviteLinksModalOpen,
    setInviteLink: ui.setInviteLink, paidReactionModalState: flags.paidReactionModalState,
    setPaidReactionModalState: flags.setPaidReactionModalState, isGroupCallModalOpen: flags.isGroupCallModalOpen,
    setIsGroupCallModalOpen: flags.setIsGroupCallModalOpen, setIsCallJoined: flags.setIsCallJoined,
    isInstantViewOpen: ui.isInstantViewOpen, setIsInstantViewOpen: ui.setIsInstantViewOpen,
    instantViewArticle: ui.instantViewArticle, isInstantViewLoading: ui.isInstantViewLoading,
    isExportChatOpen: flags.isExportChatOpen, setIsExportChatOpen: flags.setIsExportChatOpen,
    isSecretFingerprintOpen: flags.isSecretFingerprintOpen, setIsSecretFingerprintOpen: flags.setIsSecretFingerprintOpen,
    onSetSecretChatTtl: c.handleSetSecretChatTtl, gameScoreModalState: flags.gameScoreModalState,
    setGameScoreModalState: flags.setGameScoreModalState, isAutoDeleteModalOpen: flags.isAutoDeleteModalOpen,
    setIsAutoDeleteModalOpen: flags.setIsAutoDeleteModalOpen, isChatThemeModalOpen: flags.isChatThemeModalOpen,
    setIsChatThemeModalOpen: flags.setIsChatThemeModalOpen, onSetChatTheme: c.handleSetChatTheme,
    isBusinessModalOpen: flags.isBusinessModalOpen, setIsBusinessModalOpen: flags.setIsBusinessModalOpen,
    isChannelBoostModalOpen: flags.isChannelBoostModalOpen, setIsChannelBoostModalOpen: flags.setIsChannelBoostModalOpen,
    isLiveLocationModalOpen: flags.isLiveLocationModalOpen, setIsLiveLocationModalOpen: flags.setIsLiveLocationModalOpen,
    isStarSubscriptionsModalOpen: flags.isStarSubscriptionsModalOpen,
    setIsStarSubscriptionsModalOpen: flags.setIsStarSubscriptionsModalOpen,
    isBotMenuConfigModalOpen: flags.isBotMenuConfigModalOpen, setIsBotMenuConfigModalOpen: flags.setIsBotMenuConfigModalOpen,
    setBotMenuButtonState: rt.setBotMenuButtonState, isPaidMediaComposerModalOpen: flags.isPaidMediaComposerModalOpen,
    setIsPaidMediaComposerModalOpen: flags.setIsPaidMediaComposerModalOpen,
    isStarGiftsModalOpen: flags.isStarGiftsModalOpen, setIsStarGiftsModalOpen: flags.setIsStarGiftsModalOpen,
    selectedStarGift: ui.selectedStarGift, setSelectedStarGift: ui.setSelectedStarGift,
    editingAttachment: sendActions.editingAttachment, setEditingAttachment: sendActions.setEditingAttachment,
    onSaveEditedImage: sendActions.handleSaveEditedImage, sendMediaModalState: sendActions.sendMediaModalState,
    setSendMediaModalState: sendActions.setSendMediaModalState,
    onSendFromPreviewModal: sendActions.handleSendFromPreviewModal, onSafeOpenUrl: ui.handleSafeOpenUrl,
    onMergeHistoricalMessages: c.onMergeHistoricalMessages, onShowToast: c.showToast,
  }
}

export function buildUserProfileDrawerProps(c: ChatViewportController, chat: DialogItem): React.ComponentProps<typeof UserProfileDrawerPanel> {
  const { rt, ui, search } = c
  return {
    chat, userProfilePeerId: ui.userProfilePeerId, userProfileDetails: ui.userProfileDetails,
    setUserProfilePeerId: ui.setUserProfilePeerId, setUserProfileDetails: ui.setUserProfileDetails,
    setChatDetails: rt.setChatDetails, onOpenProfileAvatar: ui.handleOpenProfileAvatar,
    onSelectUserOrChat: c.onSelectUserOrChat, onSearchFromUser: search.handleSearchFromUser,
    onMentionUser: (m) => { c.setInputText((p) => p + m); c.textareaRef.current?.focus() },
    onShowToast: c.showToast,
  }
}
