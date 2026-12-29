import { ipcContract } from './ipcContract'
import type { MtprotoDynamicParams, MtprotoDynamicResult } from './ipcTypes'

export const rawRpcApiPart4 = {
  editChatAbout: (accountId: string, peerId: string, about: string): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:edit-chat-about', { accountId, peerId, about }),
  editChatAdmin: (accountId: string, chatId: bigint | number | string, userId: string, isAdmin: boolean): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:edit-chat-admin', { accountId, chatId, userId, isAdmin }),
  editChatCreator: (accountId: string, peerId: string, userId: string, password?: any): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:edit-chat-creator', { accountId, peerId, userId, password }),
  editChatDefaultBannedRights: (accountId: string, peerId: string, bannedRights: any): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:edit-chat-default-banned-rights', { accountId, peerId, bannedRights }),
  editChatParticipantRank: (accountId: string, peerId: string, participantId: string, rank: string): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:edit-chat-participant-rank', { accountId, peerId, participantId, rank }),
  editChatPhoto: (accountId: string, chatId: bigint | number | string, photo?: any): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:edit-chat-photo', { accountId, chatId, photo }),
  editChatTitle: (accountId: string, chatId: bigint | number | string, title: string): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:edit-chat-title', { accountId, chatId, title }),
  editExportedChatInvite: (accountId: string, peerId: string, link: string, options?: MtprotoDynamicParams): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:edit-exported-chat-invite', { accountId, peerId, link, options }),
  editFactCheck: (accountId: string, peerId: string, msgId: number, text: any): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:edit-fact-check', { accountId, peerId, msgId, text }),
  editInlineBotMessage: (accountId: string, options: MtprotoDynamicParams): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:edit-inline-bot-message', { accountId, options }),
  faveSticker: (accountId: string, id: any, unfave?: boolean): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:fave-sticker', { accountId, id, unfave }),
  getAdminsWithInvites: (accountId: string, peerId: string): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-admins-with-invites', { accountId, peerId }),
  getArchivedStickers: (accountId: string, options?: MtprotoDynamicParams): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-archived-stickers', { accountId, options }),
  getAllStickers: (accountId: string, hash?: any): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-all-stickers', { accountId, hash }),
  getAttachMenuBot: (accountId: string, botId?: string): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-attach-menu-bot', { accountId, botId }),
  getAttachMenuBots: (accountId: string, hash?: any): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-attach-menu-bots', { accountId, hash }),
  getAttachedStickers: (accountId: string, media?: any): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-attached-stickers', { accountId, media }),
  getAvailableEffects: (accountId: string, hash?: number): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-available-effects', { accountId, hash }),
  getBotApp: (accountId: string, app?: any, hash?: any): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-bot-app', { accountId, app, hash }),
  getBotCallbackAnswerDirect: (accountId: string, options: MtprotoDynamicParams): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-bot-callback-answer', { accountId, options }),
  getChatInviteImporters: (accountId: string, options?: MtprotoDynamicParams): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-chat-invite-importers', { accountId, options }),
  getChats: (accountId: string, id?: any): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-chats', { accountId, id }),
  getCustomEmojiDocuments: (accountId: string, documentId: any): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-custom-emoji-documents', { accountId, documentId }),
  getDefaultTagReactions: (accountId: string, hash?: any): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-default-tag-reactions', { accountId, hash }),
  getDialogFiltersRaw: (accountId: string): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-dialog-filters', { accountId }),
  getDialogUnreadMarks: (accountId: string, parentPeerId?: string): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-dialog-unread-marks', { accountId, parentPeerId }),
  getDocumentByHash: (accountId: string, sha256?: any, size?: bigint | number, mimeType?: string): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-document-by-hash', { accountId, sha256, size, mimeType }),
  getEmojiGameInfo: (accountId: string, params?: MtprotoDynamicParams): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-emoji-game-info', { accountId, params }),
  getEmojiGroups: (accountId: string, hash?: number): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-emoji-groups', { accountId, hash }),
  getEmojiKeywords: (accountId: string, langCode?: string): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-emoji-keywords', { accountId, langCode }),
  getEmojiKeywordsDifference: (accountId: string, langCode?: string, fromVersion?: number): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-emoji-keywords-difference', { accountId, langCode, fromVersion }),
  getEmojiKeywordsLanguages: (accountId: string, langCodes?: string): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-emoji-keywords-languages', { accountId, langCodes }),
  getEmojiProfilePhotoGroups: (accountId: string, hash?: number): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-emoji-profile-photo-groups', { accountId, hash }),
  getEmojiStatusGroups: (accountId: string, hash?: number): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-emoji-status-groups', { accountId, hash }),
  getEmojiStickerGroups: (accountId: string, hash?: number): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-emoji-sticker-groups', { accountId, hash }),
  getEmojiStickers: (accountId: string, hash?: any): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-emoji-stickers', { accountId, hash }),
  getEmojiURL: (accountId: string, langCode?: string): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-emoji-url', { accountId, langCode }),
  getExportedChatInvite: (accountId: string, peerId?: string, link?: string): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-exported-chat-invite', { accountId, peerId, link }),
  getExportedChatInvites: (accountId: string, params?: { revoked?: boolean; peerId?: string; adminIdId?: string; offsetDate?: number; offsetLink?: string; limit?: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-exported-chat-invites', { accountId, ...params }),
  getExtendedMedia: (accountId: string, peerId?: string, id?: number | number[]): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-extended-media', { accountId, peerId, id }),
  getFactCheck: (accountId: string, peerId?: string, msgId?: number | number[]): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-fact-check', { accountId, peerId, msgId }),
  getFavedStickers: (accountId: string, hash?: any): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-faved-stickers', { accountId, hash }),
  getFeaturedEmojiStickers: (accountId: string, hash?: any): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-featured-emoji-stickers', { accountId, hash }),
  getFeaturedStickers: (accountId: string, hash?: any): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-featured-stickers', { accountId, hash }),
  getForumTopicsRaw: (accountId: string, params?: { peerId?: string; q?: string; offsetDate?: number; offsetId?: number; offsetTopic?: number; limit?: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-forum-topics', { accountId, ...params }),
  getForumTopicsByID: (accountId: string, peerId?: string, topics?: number | number[]): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-forum-topics-by-id', { accountId, peerId, topics }),
  getFullChat: (accountId: string, chatId?: bigint | number): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-full-chat', { accountId, chatId }),
  getFutureChatCreatorAfterLeave: (accountId: string, peerId?: string): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-future-chat-creator-after-leave', { accountId, peerId }),
  getGameHighScoresRaw: (accountId: string, peerId?: string, id?: number, userIdId?: string): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-game-high-scores', { accountId, peerId, id, userIdId }),
  getHistoryRaw: (accountId: string, params?: { peerId?: string; offsetId?: number; offsetDate?: number; addOffset?: number; limit?: number; maxId?: number; minId?: number; hash?: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-history', { accountId, ...params }),
  getInlineBotResultsRaw: (accountId: string, params?: { botId?: string; peerId?: string; geoPoint?: any; query?: string; offset?: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-inline-bot-results', { accountId, ...params }),
  getInlineGameHighScores: (accountId: string, id?: any, userIdId?: string): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-inline-game-high-scores', { accountId, id, userIdId }),
  getMaskStickers: (accountId: string, hash?: any): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-mask-stickers', { accountId, hash }),
  getMessageEditData: (accountId: string, peerId?: string, id?: number): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-message-edit-data', { accountId, peerId, id }),
  getMessageReactionsListRaw: (accountId: string, params?: { peerId?: string; id?: number; reaction?: any; offset?: string; limit?: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-message-reactions-list', { accountId, ...params }),
  getMessageReadParticipants: (accountId: string, peerId?: string, msgId?: number): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-message-read-participants', { accountId, peerId, msgId }),
  getMessagesRaw: (accountId: string, id?: any): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-messages', { accountId, id }),
  getMessagesReactions: (accountId: string, peerId?: string, id?: number | number[]): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-messages-reactions', { accountId, peerId, id }),
  getMessagesViews: (accountId: string, peerId?: string, id?: number | number[], increment?: boolean): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-messages-views', { accountId, peerId, id, increment }),
  getMyStickers: (accountId: string, offsetId?: any, limit?: number): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-my-stickers', { accountId, offsetId, limit }),
  getOldFeaturedStickers: (accountId: string, offset?: number, limit?: number, hash?: any): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-old-featured-stickers', { accountId, offset, limit, hash }),
  getOnlines: (accountId: string, peerId?: string): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-onlines', { accountId, peerId }),
  getOutboxReadDate: (accountId: string, peerId?: string, msgId?: number): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-outbox-read-date', { accountId, peerId, msgId }),
  getPaidReactionPrivacy: (accountId: string, params?: MtprotoDynamicParams): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-paid-reaction-privacy', { accountId, params }),
  getPeerDialogs: (accountId: string, peers?: any): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-peer-dialogs', { accountId, peers }),
  getPeerSettings: (accountId: string, peerId?: string): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-peer-settings', { accountId, peerId }),
  getPersonalChannelHistory: (accountId: string, params?: { userIdId?: string; limit?: number; maxId?: number; minId?: number; hash?: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-personal-channel-history', { accountId, ...params }),
  getPinnedDialogs: (accountId: string, folderId?: number): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-pinned-dialogs', { accountId, folderId }),
  getPinnedSavedDialogs: (accountId: string, params?: MtprotoDynamicParams): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-pinned-saved-dialogs', { accountId, params }),
  getPollResults: (accountId: string, peerId?: string, msgId?: number, pollHash?: any): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-poll-results', { accountId, peerId, msgId, pollHash }),
  getPollVotes: (accountId: string, params?: { peerId?: string; id?: number; option?: any; offset?: string; limit?: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-poll-votes', { accountId, ...params }),
  getPreparedInlineMessage: (accountId: string, botId?: string, id?: string): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-prepared-inline-message', { accountId, botId, id }),
  getQuickRepliesRaw: (accountId: string, hash?: any): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-quick-replies', { accountId, hash }),
  getQuickReplyMessages: (accountId: string, params?: { shortcutId?: number; id?: number | number[]; hash?: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-quick-reply-messages', { accountId, ...params }),
  getRecentLocationsRaw: (accountId: string, params?: { peerId?: string; limit?: number; hash?: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-recent-locations', { accountId, ...params }),
  getRecentReactions: (accountId: string, limit?: number, hash?: any): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-recent-reactions', { accountId, limit, hash }),
  getRecentStickersRaw: (accountId: string, attached?: boolean, hash?: any): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-recent-stickers', { accountId, attached, hash }),
  getReplies: (accountId: string, params?: { peerId?: string; msgId?: number; offsetId?: number; offsetDate?: number; addOffset?: number; limit?: number; maxId?: number; minId?: number; hash?: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-replies', { accountId, ...params }),
  getRichMessage: (accountId: string, peerId?: string, id?: number): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-rich-message', { accountId, peerId, id }),
  getSavedDialogsRaw: (accountId: string, params?: { excludePinned?: boolean; parentPeerId?: string; offsetDate?: number; offsetId?: number; offsetPeerId?: string; limit?: number; hash?: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-saved-dialogs', { accountId, ...params }),
  getSavedDialogsByID: (accountId: string, parentPeerId?: string, ids?: string | string[]): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-saved-dialogs-by-id', { accountId, parentPeerId, ids }),
  getSavedGifsRaw: (accountId: string, hash?: any): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-saved-gifs', { accountId, hash }),
  getSavedHistory: (accountId: string, params?: { parentPeerId?: string; peerId?: string; offsetId?: number; offsetDate?: number; addOffset?: number; limit?: number; maxId?: number; minId?: number; hash?: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-saved-history', { accountId, ...params }),
  getSavedReactionTagsRaw: (accountId: string, peerId?: string, hash?: any): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-saved-reaction-tags', { accountId, peerId, hash }),
  getScheduledHistory: (accountId: string, peerId?: string, hash?: any): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-scheduled-history', { accountId, peerId, hash }),
  getScheduledMessagesRaw: (accountId: string, peerId?: string, id?: number | number[]): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-scheduled-messages', { accountId, peerId, id }),
  getSearchCounters: (accountId: string, params?: { peerId?: string; savedPeerIdId?: string; topMsgId?: number; filters?: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-search-counters', { accountId, ...params }),
  getSearchResultsCalendar: (accountId: string, params?: { peerId?: string; savedPeerIdId?: string; filter?: MtprotoDynamicParams; offsetId?: number; offsetDate?: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-search-results-calendar', { accountId, ...params }),
  getSearchResultsPositions: (accountId: string, params?: { peerId?: string; savedPeerIdId?: string; filter?: MtprotoDynamicParams; offsetId?: number; limit?: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-search-results-positions', { accountId, ...params }),
  getShareThemeBackdrops: (accountId: string, params?: MtprotoDynamicParams): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-share-theme-backdrops', { accountId, params }),
  getSplitRanges: (accountId: string, params?: MtprotoDynamicParams): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-split-ranges', { accountId, params }),
  getSponsoredMessagesRaw: (accountId: string, peerId: string, msgId?: number): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-sponsored-messages', { accountId, peerId, msgId }),
  getStickersRaw: (accountId: string, emoticon?: string, hash?: any): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-stickers', { accountId, emoticon, hash }),
  getStickerSetRaw: (accountId: string, stickerset: any, hash?: number): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-sticker-set', { accountId, stickerset, hash }),
  getSuggestedDialogFiltersRaw: (accountId: string, params?: MtprotoDynamicParams): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-suggested-dialog-filters', { accountId, params }),
  getTopReactions: (accountId: string, limit?: number, hash?: any): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-top-reactions', { accountId, limit, hash }),
  getUnreadMentions: (accountId: string, params?: { peerId?: string; topMsgId?: number; offsetId?: number; addOffset?: number; limit?: number; maxId?: number; minId?: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-unread-mentions', { accountId, ...params }),
  getUnreadPollVotes: (accountId: string, params?: { peerId?: string; topMsgId?: number; offsetId?: number; addOffset?: number; limit?: number; maxId?: number; minId?: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-unread-poll-votes', { accountId, ...params }),
  getUnreadReactions: (accountId: string, params?: { peerId?: string; topMsgId?: number; savedPeerIdId?: string; offsetId?: number; addOffset?: number; limit?: number; maxId?: number; minId?: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-unread-reactions', { accountId, ...params }),
  getWebPageRaw: (accountId: string, url?: string, hash?: number): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-web-page', { accountId, url, hash }),
  getWebPagePreviewRaw: (accountId: string, message?: string, entities?: any): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-web-page-preview', { accountId, message, entities }),
  hideAllChatJoinRequestsRaw: (accountId: string, params?: { approved?: boolean; peerId?: string; link?: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:hide-all-chat-join-requests', { accountId, ...params }),
  hideChatJoinRequestRaw: (accountId: string, params?: { approved?: boolean; peerId?: string; userIdId?: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:hide-chat-join-request', { accountId, ...params }),
  importChatInvite: (accountId: string, hash: string): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:import-chat-invite', { accountId, hash }),
  initHistoryImport: (accountId: string, params: { peerId: string; file: any; mediaCount: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:init-history-import', { accountId, ...params }),
  installStickerSetRaw: (accountId: string, stickerset: any, archived?: boolean): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:install-sticker-set', { accountId, stickerset, archived }),
  hidePeerSettingsBar: (accountId: string, peerId: string): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:hide-peer-settings-bar', { accountId, peerId }),
  markDialogUnreadRaw: (accountId: string, params: { unread?: boolean; parentPeerId?: string; peer?: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:mark-dialog-unread-raw', { accountId, ...params }),
  migrateChatRaw: (accountId: string, chatId: bigint | number): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:migrate-chat', { accountId, chatId }),
  prolongWebViewRaw: (accountId: string, params: { silent?: boolean; peerId?: string; botId?: string; queryId?: any; replyTo?: any; sendAsId?: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:prolong-web-view', { accountId, ...params }),
  rateTranscribedAudioRaw: (accountId: string, params: { peerId?: string; msgId?: number; transcriptionId?: any; good?: boolean }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:rate-transcribed-audio', { accountId, ...params }),
  readDiscussionRaw: (accountId: string, params: { peerId?: string; msgId?: number; readMaxId?: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:read-discussion', { accountId, ...params }),
  readEncryptedHistoryRaw: (accountId: string, params: { peer?: any; maxDate?: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:read-encrypted-history', { accountId, ...params }),
  readFeaturedStickersRaw: (accountId: string, id: any): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:read-featured-stickers', { accountId, id }),
  readHistoryRaw: (accountId: string, params: { peerId: string; maxId?: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:read-history-raw', { accountId, ...params }),
  readMentionsRaw: (accountId: string, params: { peerId: string; topMsgId?: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:read-mentions-raw', { accountId, ...params }),
  readMessageContentsRaw: (accountId: string, id: number[] | number): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:read-message-contents-raw', { accountId, id }),
  readPollVotesRaw: (accountId: string, params: { peerId: string; topMsgId?: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:read-poll-votes-raw', { accountId, ...params }),
  readReactionsRaw: (accountId: string, params: { peerId: string; topMsgId?: number; savedPeerIdId?: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:read-reactions-raw', { accountId, ...params }),
  readSavedHistoryRaw: (accountId: string, params: { parentPeerId: string; peerId: string; maxId?: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:read-saved-history-raw', { accountId, ...params }),
  receivedMessagesRaw: (accountId: string, maxId?: number): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:received-messages-raw', { accountId, maxId }),
  receivedQueueRaw: (accountId: string, maxQts?: number): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:received-queue-raw', { accountId, maxQts }),
  reorderPinnedDialogsRaw: (accountId: string, params: { force?: boolean; folderId?: number; order?: string[] | any[] }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:reorder-pinned-dialogs-raw', { accountId, ...params }),
  reorderPinnedForumTopicsRaw: (accountId: string, params: { force?: boolean; peerId: string; order?: number[] | number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:reorder-pinned-forum-topics-raw', { accountId, ...params }),
  reorderPinnedSavedDialogsRaw: (accountId: string, params: { force?: boolean; order?: string[] | any[] }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:reorder-pinned-saved-dialogs-raw', { accountId, ...params }),
}
