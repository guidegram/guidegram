import { ipcContract } from './ipcContract'
import type { MtprotoDynamicParams, MtprotoDynamicResult } from './ipcTypes'

export const rawRpcApiPart5 = {
  reorderQuickRepliesRaw: (accountId: string, order?: number[] | number): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:reorder-quick-replies-raw', { accountId, order }),
  reorderStickerSetsRaw: (accountId: string, params: { masks?: boolean; emojis?: boolean; order?: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:reorder-sticker-sets-raw', { accountId, ...params }),
  reportRaw: (accountId: string, params: { peerId: string; id: number[] | number; option?: any; message?: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:report-raw', { accountId, ...params }),
  reportEncryptedSpamRaw: (accountId: string, peer: any): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:report-encrypted-spam-raw', { accountId, peer }),
  reportMessagesDeliveryRaw: (accountId: string, params: { push?: boolean; peerId?: string; id?: number[] | number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:report-messages-delivery-raw', { accountId, ...params }),
  reportMusicListenRaw: (accountId: string, params: { id: any; listenedDuration?: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:report-music-listen-raw', { accountId, ...params }),
  reportReactionRaw: (accountId: string, params: { peerId: string; id: number; reactionPeerId: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:report-reaction-raw', { accountId, ...params }),
  reportReadMetricsRaw: (accountId: string, params: { peerId: string; metrics?: any[] }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:report-read-metrics-raw', { accountId, ...params }),
  reportSpamRaw: (accountId: string, peerId: string): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:report-spam-raw', { accountId, peerId }),
  reportSponsoredMessageRaw: (accountId: string, params: { randomId: any; option?: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:report-sponsored-message-raw', { accountId, ...params }),
  requestAppWebViewRaw: (accountId: string, params: { writeAllowed?: boolean; compact?: boolean; fullscreen?: boolean; peerId?: string; app?: any; startParam?: string; themeParams?: any; platform?: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:request-app-web-view-raw', { accountId, ...params }),
  requestChatJoinWebViewRaw: (accountId: string, params: { queryId: bigint | number | string | any; themeParams?: any; platform?: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:request-chat-join-web-view-raw', { accountId, ...params }),
  requestEncryptionRaw: (accountId: string, params: { userId: string; randomId?: number; gA?: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:request-encryption-raw', { accountId, ...params }),
  requestMainWebViewRaw: (accountId: string, params: { compact?: boolean; fullscreen?: boolean; peerId?: string; botId?: string; startParam?: string; themeParams?: any; platform?: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:request-main-web-view-raw', { accountId, ...params }),
  requestSimpleWebViewRaw: (accountId: string, params: { fromSwitchWebview?: boolean; fromSideMenu?: boolean; compact?: boolean; fullscreen?: boolean; botId?: string; url?: string; startParam?: string; themeParams?: any; platform?: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:request-simple-web-view-raw', { accountId, ...params }),
  requestUrlAuthRaw: (accountId: string, params: { peerId?: string; msgId?: number; buttonId?: number; url?: string; inAppOrigin?: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:request-url-auth-raw', { accountId, ...params }),
  requestWebViewRaw: (accountId: string, params: { fromBotMenu?: boolean; silent?: boolean; compact?: boolean; fullscreen?: boolean; peerId?: string; botId?: string; url?: string; startParam?: string; themeParams?: any; platform?: string; replyTo?: any; sendAsId?: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:request-web-view-raw', { accountId, ...params }),
  saveDefaultSendAsRaw: (accountId: string, params: { peerId: string; sendAsId: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:save-default-send-as-raw', { accountId, ...params }),
  saveDraftRaw: (accountId: string, params: { noWebpage?: boolean; invertMedia?: boolean; replyTo?: any; peerId?: string; message?: string; entities?: any; media?: any; effect?: bigint | number | any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:save-draft-raw', { accountId, ...params }),
  saveGifRaw: (accountId: string, params: { id: any; unsave?: boolean }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:save-gif-raw', { accountId, ...params }),
  savePreparedInlineMessageRaw: (accountId: string, params: { result: any; userId: string; peerTypes?: any[] }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:save-prepared-inline-message-raw', { accountId, ...params }),
  saveRecentStickerRaw: (accountId: string, params: { attached?: boolean; id?: any; unsave?: boolean }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:save-recent-sticker-raw', { accountId, ...params }),
  searchMessagesRaw: (accountId: string, params: { peerId?: string; q?: string; fromId?: string; savedPeerId?: string; savedReaction?: any; topMsgId?: number; filter?: MtprotoDynamicParams; minDate?: number; maxDate?: number; offsetId?: number; addOffset?: number; limit?: number; maxId?: number; minId?: number; hash?: bigint | number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:search-messages-raw', { accountId, ...params }),
  searchCustomEmojiRaw: (accountId: string, params: { emoticon: string; hash?: bigint | number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:search-custom-emoji-raw', { accountId, ...params }),
  searchEmojiStickerSetsRaw: (accountId: string, params: { excludeFeatured?: boolean; q?: string; hash?: bigint | number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:search-emoji-sticker-sets-raw', { accountId, ...params }),
  searchGlobalRaw: (accountId: string, params: { broadcastsOnly?: boolean; groupsOnly?: boolean; usersOnly?: boolean; folderId?: number; community?: any; q?: string; filter?: MtprotoDynamicParams; minDate?: number; maxDate?: number; offsetRate?: number; offsetPeerId?: string; offsetId?: number; limit?: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:search-global-raw', { accountId, ...params }),
  searchSentMediaRaw: (accountId: string, params: { q?: string; filter?: MtprotoDynamicParams; limit?: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:search-sent-media-raw', { accountId, ...params }),
  searchStickerSetsRaw: (accountId: string, params: { excludeFeatured?: boolean; q?: string; hash?: bigint | number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:search-sticker-sets-raw', { accountId, ...params }),
  searchStickersRaw: (accountId: string, params: { emojis?: boolean; q?: string; emoticon?: string; langCode?: string[] | string; offset?: number; limit?: number; hash?: bigint | number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:search-stickers-raw', { accountId, ...params }),
  sendBotRequestedPeerRaw: (accountId: string, params: { peerId: string; buttonId: number; requestedPeers: string[] | string; msgId?: number; webappReqId?: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:send-bot-requested-peer-raw', { accountId, ...params }),
  sendEncryptedRaw: (accountId: string, params: { silent?: boolean; peer?: any; randomId?: bigint | number; data?: Uint8Array | string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:send-encrypted-raw', { accountId, ...params }),
  sendEncryptedFileRaw: (accountId: string, params: { silent?: boolean; peer?: any; randomId?: bigint | number; data?: Uint8Array | string; file?: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:send-encrypted-file-raw', { accountId, ...params }),
  sendEncryptedServiceRaw: (accountId: string, params: { peer?: any; randomId?: bigint | number; data?: Uint8Array | string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:send-encrypted-service-raw', { accountId, ...params }),
  sendInlineBotResultRaw: (accountId: string, params: { silent?: boolean; background?: boolean; clearDraft?: boolean; hideVia?: boolean; peerId?: string; replyTo?: any; randomId?: bigint | number; queryId?: bigint | number; id?: string; scheduleDate?: number; sendAsId?: string; quickReplyShortcut?: any; allowPaidStars?: bigint | number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:send-inline-bot-result-raw', { accountId, ...params }),
  sendMediaRaw: (accountId: string, params: { silent?: boolean; background?: boolean; clearDraft?: boolean; noforwards?: boolean; updateStickersetsOrder?: boolean; invertMedia?: boolean; allowPaidFloodskip?: boolean; peerId?: string; replyTo?: any; media?: any; message?: string; randomId?: bigint | number; replyMarkup?: any; entities?: any; scheduleDate?: number; scheduleRepeatPeriod?: number; sendAsId?: string; quickReplyShortcut?: any; effect?: bigint | number; allowPaidStars?: bigint | number; suggestedPost?: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:send-media-raw', { accountId, ...params }),
  sendMessageRaw: (accountId: string, params: { noWebpage?: boolean; silent?: boolean; background?: boolean; clearDraft?: boolean; noforwards?: boolean; updateStickersetsOrder?: boolean; invertMedia?: boolean; allowPaidFloodskip?: boolean; peerId?: string; replyTo?: any; message?: string; randomId?: bigint | number; replyMarkup?: any; entities?: any; scheduleDate?: number; scheduleRepeatPeriod?: number; sendAsId?: string; quickReplyShortcut?: any; effect?: bigint | number; allowPaidStars?: bigint | number; suggestedPost?: any; richMessage?: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:send-message-raw', { accountId, ...params }),
  sendMultiMediaRaw: (accountId: string, params: { silent?: boolean; background?: boolean; clearDraft?: boolean; noforwards?: boolean; updateStickersetsOrder?: boolean; invertMedia?: boolean; allowPaidFloodskip?: boolean; peerId?: string; replyTo?: any; multiMedia?: any[]; scheduleDate?: number; sendAsId?: string; quickReplyShortcut?: any; effect?: bigint | number; allowPaidStars?: bigint | number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:send-multi-media-raw', { accountId, ...params }),
  sendPaidReactionRaw: (accountId: string, params: { peerId: string; msgId: number; count: number; randomId?: bigint | number; isPrivate?: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:send-paid-reaction-raw', { accountId, ...params }),
  sendQuickReplyMessagesRaw: (accountId: string, params: { peerId: string; shortcutId: number; id?: number | number[]; randomId?: (bigint | number)[] | bigint | number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:send-quick-reply-messages-raw', { accountId, ...params }),
  sendReactionRaw: (accountId: string, params: { big?: boolean; addToRecent?: boolean; peerId: string; msgId: number; reaction?: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:send-reaction-raw', { accountId, ...params }),
  sendScheduledMessagesRaw: (accountId: string, params: { peerId: string; id: number | number[] }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:send-scheduled-messages-raw', { accountId, ...params }),
  sendScreenshotNotificationRaw: (accountId: string, params: { peerId: string; replyTo?: any; randomId?: bigint | number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:send-screenshot-notification-raw', { accountId, ...params }),
  sendVoteRaw: (accountId: string, params: { peerId: string; msgId: number; options: (Uint8Array | string)[] | Uint8Array | string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:send-vote-raw', { accountId, ...params }),
  sendWebViewDataRaw: (accountId: string, params: { botId: string; buttonText: string; data: string; randomId?: bigint | number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:send-web-view-data-raw', { accountId, ...params }),
  sendWebViewResultMessageRaw: (accountId: string, params: { botQueryId: string; result?: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:send-web-view-result-message-raw', { accountId, ...params }),
  setBotCallbackAnswerRaw: (accountId: string, params: { alert?: boolean; queryId: bigint | number | any; message?: string; url?: string; cacheTime?: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:set-bot-callback-answer-raw', { accountId, ...params }),
  setBotGuestChatResultRaw: (accountId: string, params: { queryId: bigint | number | any; result?: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:set-bot-guest-chat-result-raw', { accountId, ...params }),
  setBotPrecheckoutResultsRaw: (accountId: string, params: { success?: boolean; queryId: bigint | number | any; error?: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:set-bot-precheckout-results-raw', { accountId, ...params }),
  setBotShippingResultsRaw: (accountId: string, params: { queryId: bigint | number | any; error?: string; shippingOptions?: any[] }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:set-bot-shipping-results-raw', { accountId, ...params }),
  setChatAvailableReactionsRaw: (accountId: string, params: { peerId: string; availableReactions?: any; reactionsLimit?: number; paidEnabled?: boolean }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:set-chat-available-reactions-raw', { accountId, ...params }),
  setChatThemeRaw: (accountId: string, params: { peerId: string; theme?: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:set-chat-theme-raw', { accountId, ...params }),
  setChatWallPaperRaw: (accountId: string, params: { forBoth?: boolean; revert?: boolean; peerId: string; wallpaper?: any; settings?: MtprotoDynamicParams; id?: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:set-chat-wall-paper-raw', { accountId, ...params }),
  setDefaultHistoryTTLRaw: (accountId: string, params: { period: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:set-default-history-ttl-raw', { accountId, ...params }),
  setDefaultReactionRaw: (accountId: string, params: { reaction: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:set-default-reaction-raw', { accountId, ...params }),
  setEncryptedTypingRaw: (accountId: string, params: { peer: any; typing?: boolean }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:set-encrypted-typing-raw', { accountId, ...params }),
  setGameScoreRaw: (accountId: string, params: { editMessage?: boolean; force?: boolean; peerId: string; id: number; userIdId: string; score: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:set-game-score-raw', { accountId, ...params }),
  setHistoryTTLRaw: (accountId: string, params: { peerId: string; period: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:set-history-ttl-raw', { accountId, ...params }),
  setInlineBotResultsRaw: (accountId: string, params: { gallery?: boolean; isPrivate?: boolean; queryId: bigint | number | any; results?: any[]; cacheTime?: number; nextOffset?: string; switchPm?: any; switchWebview?: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:set-inline-bot-results-raw', { accountId, ...params }),
  setInlineGameScoreRaw: (accountId: string, params: { editMessage?: boolean; force?: boolean; id: any; userIdId: string; score: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:set-inline-game-score-raw', { accountId, ...params }),
  setShareThemeRaw: (accountId: string, params: { peerId: string; theme?: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:set-share-theme-raw', { accountId, ...params }),
  setTypingRaw: (accountId: string, params: { peerId: string; topMsgId?: number; action?: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:set-typing-raw', { accountId, ...params }),
  startBotRaw: (accountId: string, params: { botId: string; peerId?: string; randomId?: bigint | number | any; startParam?: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:start-bot-raw', { accountId, ...params }),
  startHistoryImportRaw: (accountId: string, params: { peerId: string; importId: bigint | number | any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:start-history-import-raw', { accountId, ...params }),
  summarizeTextRaw: (accountId: string, params: { peerId: string; id: number; toLang?: string; tone?: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:summarize-text-raw', { accountId, ...params }),
  toggleBotInAttachMenuRaw: (accountId: string, params: { writeAllowed?: boolean; botId: string; enabled: boolean }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:toggle-bot-in-attach-menu-raw', { accountId, ...params }),
  toggleDialogFilterTagsRaw: (accountId: string, params: { enabled: boolean }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:toggle-dialog-filter-tags-raw', { accountId, ...params }),
  toggleDialogPinRaw: (accountId: string, params: { pinned?: boolean; peerId?: string; peer?: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:toggle-dialog-pin-raw', { accountId, ...params }),
  toggleNoForwardsRaw: (accountId: string, params: { peerId: string; enabled: boolean; requestMsgId?: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:toggle-no-forwards-raw', { accountId, ...params }),
  togglePaidReactionPrivacyRaw: (accountId: string, params: { peerId: string; msgId: number; private?: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:toggle-paid-reaction-privacy-raw', { accountId, ...params }),
  togglePeerTranslationsRaw: (accountId: string, params: { disabled?: boolean; peerId: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:toggle-peer-translations-raw', { accountId, ...params }),
  toggleSavedDialogPinRaw: (accountId: string, params: { pinned?: boolean; peerId?: string; peer?: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:toggle-saved-dialog-pin-raw', { accountId, ...params }),
  toggleStickerSetsRaw: (accountId: string, params: { uninstall?: boolean; archive?: boolean; unarchive?: boolean; stickersets?: any[] }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:toggle-sticker-sets-raw', { accountId, ...params }),
  toggleSuggestedPostApprovalRaw: (accountId: string, params: { reject?: boolean; peerId: string; msgId: number; scheduleDate?: number; rejectComment?: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:toggle-suggested-post-approval-raw', { accountId, ...params }),
  toggleTodoCompletedRaw: (accountId: string, params: { peerId: string; msgId: number; completed?: number[] | number; incompleted?: number[] | number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:toggle-todo-completed-raw', { accountId, ...params }),
  transcribeAudioRaw: (accountId: string, params: { peerId: string; msgId: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:transcribe-audio-raw', { accountId, ...params }),
  translateRichMessageRaw: (accountId: string, params: { peerId?: string; id?: number[] | number; text?: any; toLang?: string; tone?: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:translate-rich-message-raw', { accountId, ...params }),
  translateTextRaw: (accountId: string, params: { peerId?: string; id?: number[] | number; text?: any; toLang?: string; tone?: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:translate-text-raw', { accountId, ...params }),
  uninstallStickerSetRaw: (accountId: string, params: { stickerset: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:uninstall-sticker-set-raw', { accountId, ...params }),
  unpinAllMessagesRaw: (accountId: string, params: { peerId: string; topMsgId?: number; savedPeerIdId?: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:unpin-all-messages-raw', { accountId, ...params }),
  updateDialogFilterRaw: (accountId: string, params: { id: number; filter?: MtprotoDynamicParams }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:update-dialog-filter-raw', { accountId, ...params }),
  updateDialogFiltersOrderRaw: (accountId: string, params: { order: number[] | number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:update-dialog-filters-order-raw', { accountId, ...params }),
  updatePinnedForumTopicRaw: (accountId: string, params: { peerId: string; topicId: number; pinned?: boolean }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:update-pinned-forum-topic-raw', { accountId, ...params }),
  updatePinnedMessageRaw: (accountId: string, params: { silent?: boolean; unpin?: boolean; pmOneside?: boolean; peerId: string; id: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:update-pinned-message-raw', { accountId, ...params }),
  updateSavedReactionTagRaw: (accountId: string, params: { reaction?: any; title?: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:update-saved-reaction-tag-raw', { accountId, ...params }),
  uploadEncryptedFileRaw: (accountId: string, params: { peer?: any; file?: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:upload-encrypted-file-raw', { accountId, ...params }),
  uploadImportedMediaRaw: (accountId: string, params: { peerId: string; importId: bigint | number | string | any; fileName?: string; media?: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:upload-imported-media-raw', { accountId, ...params }),
  uploadMediaRaw: (accountId: string, params: { businessConnectionId?: string; peerId?: string; media?: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:upload-media-raw', { accountId, ...params }),
  viewSponsoredMessageRaw: (accountId: string, params: { randomId?: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:view-sponsored-message-raw', { accountId, ...params }),
  updatesGetStateRaw: (accountId: string): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:updates:get-state-raw', { accountId }),
  updatesGetDifferenceRaw: (accountId: string, params: { pts?: number; ptsLimit?: number; ptsTotalLimit?: number; date?: number; qts?: number; qtsLimit?: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:updates:get-difference-raw', { accountId, ...params }),
  updatesGetChannelDifferenceRaw: (accountId: string, params: { force?: boolean; channel: any; filter?: MtprotoDynamicParams; pts?: number; limit?: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:updates:get-channel-difference-raw', { accountId, ...params }),
  photosUpdateProfilePhotoRaw: (accountId: string, params: { fallback?: boolean; botId?: string; id?: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:photos:update-profile-photo-raw', { accountId, ...params }),
  photosUploadProfilePhotoRaw: (accountId: string, params: { fallback?: boolean; botId?: string; file?: any; video?: any; videoStartTs?: any; videoEmojiMarkup?: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:photos:upload-profile-photo-raw', { accountId, ...params }),
  photosDeletePhotosRaw: (accountId: string, params: { id?: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:photos:delete-photos-raw', { accountId, ...params }),
  photosGetUserPhotosRaw: (accountId: string, params: { userId?: string; offset?: number; maxId?: bigint | number | string; limit?: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:photos:get-user-photos-raw', { accountId, ...params }),
  photosUploadContactProfilePhotoRaw: (accountId: string, params: { suggest?: boolean; save?: boolean; userId?: string; file?: any; video?: any; videoStartTs?: any; videoEmojiMarkup?: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:photos:upload-contact-profile-photo-raw', { accountId, ...params }),
  uploadGetFileRaw: (accountId: string, params: { precise?: boolean; cdnSupported?: boolean; location?: any; offset?: bigint | number | string; limit?: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:upload:get-file-raw', { accountId, ...params }),
  uploadSaveBigFilePartRaw: (accountId: string, params: { fileId?: bigint | number | string; filePart?: number; fileTotalParts?: number; bytes?: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:upload:save-big-file-part-raw', { accountId, ...params }),
  uploadGetWebFileRaw: (accountId: string, params: { location?: any; offset?: number; limit?: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:upload:get-web-file-raw', { accountId, ...params }),
  uploadGetCdnFileRaw: (accountId: string, params: { fileToken?: any; offset?: bigint | number | string; limit?: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:upload:get-cdn-file-raw', { accountId, ...params }),
  uploadReuploadCdnFileRaw: (accountId: string, params: { fileToken?: any; requestToken?: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:upload:reupload-cdn-file-raw', { accountId, ...params }),
  uploadGetCdnFileHashesRaw: (accountId: string, params: { fileToken?: any; offset?: bigint | number | string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:upload:get-cdn-file-hashes-raw', { accountId, ...params }),
  uploadGetFileHashesRaw: (accountId: string, params: { location?: any; offset?: bigint | number | string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:upload:get-file-hashes-raw', { accountId, ...params }),
  uploadSaveFilePartRaw: (accountId: string, params: { fileId?: bigint | number | string; filePart?: number; bytes?: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:upload:save-file-part-raw', { accountId, ...params }),
  helpAcceptTermsOfServiceRaw: (accountId: string, params: { id?: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:help:accept-terms-of-service-raw', { accountId, ...params }),
  helpDismissSuggestionRaw: (accountId: string, params: { peerId?: string; suggestion?: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:help:dismiss-suggestion-raw', { accountId, ...params }),
  helpEditUserInfoRaw: (accountId: string, params: { userId?: string; message?: string; entities?: any[] }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:help:edit-user-info-raw', { accountId, ...params }),
  helpGetAppConfigRaw: (accountId: string, params: { hash?: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:help:get-app-config-raw', { accountId, ...params }),
  helpGetAppUpdateRaw: (accountId: string, params: { source?: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:help:get-app-update-raw', { accountId, ...params }),
  helpGetCdnConfigRaw: (accountId: string): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:help:get-cdn-config-raw', { accountId }),
  helpGetConfigRaw: (accountId: string): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:help:get-config-raw', { accountId }),
  helpGetCountriesListRaw: (accountId: string, params: { langCode?: string; hash?: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:help:get-countries-list-raw', { accountId, ...params }),
  helpGetDeepLinkInfoRaw: (accountId: string, params: { path?: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:help:get-deep-link-info-raw', { accountId, ...params }),
  helpGetInviteTextRaw: (accountId: string): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:help:get-invite-text-raw', { accountId }),
  helpGetNearestDcRaw: (accountId: string): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:help:get-nearest-dc-raw', { accountId }),
  helpGetPassportConfigRaw: (accountId: string, params: { hash?: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:help:get-passport-config-raw', { accountId, ...params }),
  helpGetPeerColorsRaw: (accountId: string, params: { hash?: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:help:get-peer-colors-raw', { accountId, ...params }),
  helpGetPeerProfileColorsRaw: (accountId: string, params: { hash?: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:help:get-peer-profile-colors-raw', { accountId, ...params }),
  helpGetPremiumPromoRaw: (accountId: string): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:help:get-premium-promo-raw', { accountId }),
  helpGetPromoDataRaw: (accountId: string): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:help:get-promo-data-raw', { accountId }),
  helpGetRecentMeUrlsRaw: (accountId: string, params: { referer?: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:help:get-recent-me-urls-raw', { accountId, ...params }),
  helpGetSupportRaw: (accountId: string): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:help:get-support-raw', { accountId }),
  helpGetSupportNameRaw: (accountId: string): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:help:get-support-name-raw', { accountId }),
  helpGetTermsOfServiceUpdateRaw: (accountId: string): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:help:get-terms-of-service-update-raw', { accountId }),
  helpGetTimezonesListRaw: (accountId: string, params: { hash?: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:help:get-timezones-list-raw', { accountId, ...params }),
}
