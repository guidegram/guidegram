import { ipcContract } from './ipcContract'
import type { MtprotoDynamicParams, MtprotoDynamicResult } from './ipcTypes'

export const rawRpcApiPart3 = {
  sendVerifyPhoneCode: (accountId: string, phoneNumber?: string, settings?: MtprotoDynamicParams): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:send-verify-phone-code', { accountId, phoneNumber, settings }),
  setAuthorizationTTL: (accountId: string, authorizationTtlDays?: number): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:set-authorization-ttl', { accountId, authorizationTtlDays }),
  setContactSignUpNotification: (accountId: string, silent?: boolean): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:set-contact-sign-up-notification', { accountId, silent }),
  setContentSettings: (accountId: string, sensitiveEnabled?: boolean): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:set-content-settings', { accountId, sensitiveEnabled }),
  setGlobalPrivacySettings: (accountId: string, settings?: MtprotoDynamicParams): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:set-global-privacy-settings', { accountId, settings }),
  setMainProfileTab: (accountId: string, tab?: any): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:set-main-profile-tab', { accountId, tab }),
  setPrivacy: (accountId: string, key?: any, rules?: MtprotoDynamicParams): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:set-privacy', { accountId, key, rules }),
  setReactionsNotifySettings: (accountId: string, settings?: MtprotoDynamicParams): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:set-reactions-notify-settings', { accountId, settings }),
  toggleConnectedBotPaused: (accountId: string, peerId?: string, paused?: boolean): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:toggle-connected-bot-paused', { accountId, peerId, paused }),
  toggleNoPaidMessagesException: (
    accountId: string,
    refundCharged?: boolean,
    requirePayment?: boolean,
    parentPeerId?: string,
    userIdId?: string
  ): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:toggle-no-paid-messages-exception', {
      accountId,
      refundCharged,
      requirePayment,
      parentPeerId,
      userIdId,
    }),
  toggleAccountUsername: (accountId: string, username?: string, active?: boolean): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:toggle-account-username', { accountId, username, active }),
  toggleWebBrowserSettingsException: (
    accountId: string,
    deleteException?: boolean,
    openExternalBrowser?: boolean,
    url?: string
  ): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:toggle-web-browser-settings-exception', {
      accountId,
      deleteException,
      openExternalBrowser,
      url,
    }),
  unregisterDevice: (accountId: string, tokenType?: number, token?: string, otherUids?: bigint | number): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:unregister-device', { accountId, tokenType, token, otherUids }),
  updateBirthday: (accountId: string, birthday?: any): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:update-birthday', { accountId, birthday }),
  updateAccountColor: (accountId: string, forProfile?: boolean, color?: any): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:update-color', { accountId, forProfile, color }),
  updateConnectedBot: (
    accountId: string,
    deleted?: boolean,
    rights?: any,
    botId?: string,
    recipients?: any
  ): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:update-connected-bot', { accountId, deleted, rights, botId, recipients }),
  updateDeviceLocked: (accountId: string, period?: number): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:update-device-locked', { accountId, period }),
  updatePasswordSettings: (accountId: string, password?: any, newSettings?: any): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:update-password-settings', { accountId, password, newSettings }),
  updateProfile: (accountId: string, firstName?: string, lastName?: string, about?: string): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:update-profile', { accountId, firstName, lastName, about }),
  updateStatus: (accountId: string, offline?: boolean): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:update-status', { accountId, offline }),
  updateTheme: (
    accountId: string,
    format?: string,
    theme?: any,
    slug?: string,
    title?: string,
    document?: any,
    settings?: MtprotoDynamicParams
  ): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:update-theme', { accountId, format, theme, slug, title, document, settings }),
  updateAccountUsername: (accountId: string, username?: string): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:update-account-username', { accountId, username }),
  updateWebBrowserSettings: (
    accountId: string,
    openExternalBrowser?: boolean,
    displayCloseButton?: boolean
  ): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:update-web-browser-settings', { accountId, openExternalBrowser, displayCloseButton }),
  uploadTheme: (
    accountId: string,
    file?: any,
    thumb?: any,
    fileName?: string,
    mimeType?: string
  ): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:upload-theme', { accountId, file, thumb, fileName, mimeType }),
  uploadWallPaper: (
    accountId: string,
    forChat?: boolean,
    file?: any,
    mimeType?: string,
    settings?: MtprotoDynamicParams
  ): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:upload-wallpaper', { accountId, forChat, file, mimeType, settings }),
  verifyEmail: (accountId: string, purpose?: any, verification?: any): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:verify-email', { accountId, purpose, verification }),
  verifyPhone: (accountId: string, phoneNumber?: string, phoneCodeHash?: string, phoneCode?: string): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:verify-phone', { accountId, phoneNumber, phoneCodeHash, phoneCode }),
  getUserSavedMusic: (
    accountId: string,
    userId: string,
    offset?: number,
    limit?: number,
    hash?: bigint | number
  ): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:get-user-saved-music', { accountId, userId, offset, limit, hash }),
  getUserSavedMusicByID: (
    accountId: string,
    userId: string,
    id: any[]
  ): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:get-user-saved-music-by-id', { accountId, userId, id }),
  getUsers: (accountId: string, userIds: string[]): Promise<Array<MtprotoDynamicResult>> =>
    ipcContract.invoke('telegram:get-users', { accountId, userIds }),
  setSecureValueErrors: (accountId: string, userId: string, errors: any[]): Promise<boolean> =>
    ipcContract.invoke('telegram:set-secure-value-errors', { accountId, userId, errors }),
  suggestBirthday: (
    accountId: string,
    userId: string,
    day: number,
    month: number,
    year?: number
  ): Promise<boolean> =>
    ipcContract.invoke('telegram:suggest-birthday', { accountId, userId, day, month, year }),
  acceptContact: (accountId: string, userId: string): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:accept-contact', { accountId, userId }),
  blockContact: (accountId: string, peerId: string, myStoriesFrom?: boolean): Promise<boolean> =>
    ipcContract.invoke('telegram:block-contact', { accountId, peerId, myStoriesFrom }),
  blockFromReplies: (
    accountId: string,
    msgId: number,
    deleteMessage?: boolean,
    deleteHistory?: boolean,
    reportSpam?: boolean
  ): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:block-from-replies', {
      accountId,
      msgId,
      deleteMessage,
      deleteHistory,
      reportSpam,
    }),
  deleteByPhones: (accountId: string, phones: string[]): Promise<boolean> =>
    ipcContract.invoke('telegram:delete-by-phones', { accountId, phones }),
  deleteContacts: (accountId: string, userIds: string[]): Promise<boolean> =>
    ipcContract.invoke('telegram:delete-contacts', { accountId, userIds }),
  editCloseFriends: (accountId: string, userIds: (string | number)[]): Promise<boolean> =>
    ipcContract.invoke('telegram:edit-close-friends', { accountId, userIds }),
  exportContactToken: (accountId: string): Promise<{ url: string; expires: number } | null> =>
    ipcContract.invoke('telegram:export-contact-token', { accountId }),
  exportNoPaidMessagesToken: (accountId: string): Promise<{ url: string; expires: number } | null> =>
    ipcContract.invoke('telegram:export-no-paid-messages-token', { accountId }),
  getContactIDs: (accountId: string, hash?: bigint | number): Promise<number[]> =>
    ipcContract.invoke('telegram:get-contact-ids', { accountId, hash }),
  getLocated: (
    accountId: string,
    lat: number,
    long: number,
    background?: boolean,
    selfExpires?: number
  ): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:get-located', { accountId, lat, long, background, selfExpires }),
  getSavedContacts: (accountId: string): Promise<Array<MtprotoDynamicResult>> =>
    ipcContract.invoke('telegram:get-saved-contacts', { accountId }),
  getSponsoredPeers: (accountId: string, query?: string): Promise<Array<MtprotoDynamicResult>> =>
    ipcContract.invoke('telegram:get-sponsored-peers', { accountId, query }),
  getContactStatuses: (accountId: string): Promise<Array<MtprotoDynamicResult>> =>
    ipcContract.invoke('telegram:get-contact-statuses', { accountId }),
  importContactToken: (accountId: string, token: string): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:import-contact-token', { accountId, token }),
  importNoPaidMessagesToken: (accountId: string, userId: any, token: string): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:import-no-paid-messages-token', { accountId, userId, token }),
  resetSavedContacts: (accountId: string): Promise<boolean> =>
    ipcContract.invoke('telegram:reset-saved-contacts', { accountId }),
  resetTopPeerRating: (accountId: string, category: string, peer: any): Promise<boolean> =>
    ipcContract.invoke('telegram:reset-top-peer-rating', { accountId, category, peer }),
  resolvePhone: (accountId: string, phone: string): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:resolve-phone', { accountId, phone }),
  resolveUsername: (accountId: string, username: string, referer?: string): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:resolve-username', { accountId, username, referer }),
  searchContacts: (accountId: string, query: string, limit?: number): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:search-contacts', { accountId, query, limit }),
  setBlocked: (accountId: string, id: any, myStoriesFrom?: boolean): Promise<boolean> =>
    ipcContract.invoke('telegram:set-blocked', { accountId, id, myStoriesFrom }),
  toggleTopPeers: (accountId: string, enabled: boolean): Promise<boolean> =>
    ipcContract.invoke('telegram:toggle-top-peers', { accountId, enabled }),
  addChatUser: (accountId: string, chatId: bigint | number, userId: string, fwdLimit?: number): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:add-chat-user', { accountId, chatId, userId, fwdLimit }),
  checkChatInvite: (accountId: string, hash: string): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:check-chat-invite', { accountId, hash }),
  acceptUrlAuth: (accountId: string, options: MtprotoDynamicParams): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:accept-url-auth', { accountId, options }),
  checkHistoryImport: (accountId: string, importHead: string): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:check-history-import', { accountId, importHead }),
  appendTodoList: (accountId: string, peerId: string, msgId: number, list: any): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:append-todo-list', { accountId, peerId, msgId, list }),
  addPollAnswer: (accountId: string, peerId: string, msgId: number, answer: any): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:add-poll-answer', { accountId, peerId, msgId, answer }),
  checkHistoryImportPeer: (accountId: string, peerId: string): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:check-history-import-peer', { accountId, peerId }),
  checkQuickReplyShortcut: (accountId: string, shortcut: string): Promise<boolean> =>
    ipcContract.invoke('telegram:messages:check-quick-reply-shortcut', { accountId, shortcut }),
  clearAllDrafts: (accountId: string): Promise<boolean> =>
    ipcContract.invoke('telegram:messages:clear-all-drafts', { accountId }),
  clearRecentReactions: (accountId: string): Promise<boolean> =>
    ipcContract.invoke('telegram:messages:clear-recent-reactions', { accountId }),
  clearRecentStickers: (accountId: string, attached = false): Promise<boolean> =>
    ipcContract.invoke('telegram:messages:clear-recent-stickers', { accountId, attached }),
  createChat: (accountId: string, userIds: string[], title: string, ttlPeriod?: number): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:create-chat', { accountId, userIds, title, ttlPeriod }),
  deleteChat: (accountId: string, chatId: bigint | number): Promise<boolean> =>
    ipcContract.invoke('telegram:messages:delete-chat', { accountId, chatId }),
  checkUrlAuthMatchCode: (accountId: string, url: string, matchCode: string): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:check-url-auth-match-code', { accountId, url, matchCode }),
  composeMessageWithAI: (accountId: string, options: MtprotoDynamicParams): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:compose-message-with-ai', { accountId, options }),
  composeRichMessageWithAI: (accountId: string, options: MtprotoDynamicParams): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:compose-rich-message-with-ai', { accountId, options }),
  declineUrlAuth: (accountId: string, url: string): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:decline-url-auth', { accountId, url }),
  deleteChatUser: (accountId: string, chatId: bigint | number, userId: string, revokeHistory?: boolean): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:delete-chat-user', { accountId, chatId, userId, revokeHistory }),
  deleteExportedChatInvite: (accountId: string, peerId: string, link: string): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:delete-exported-chat-invite', { accountId, peerId, link }),
  deleteFactCheck: (accountId: string, peerId: string, msgId: number): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:delete-fact-check', { accountId, peerId, msgId }),
  deleteParticipantReaction: (accountId: string, peerId: string, msgId: number, participantId?: string): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:delete-participant-reaction', { accountId, peerId, msgId, participantId }),
  deleteParticipantReactions: (accountId: string, peerId: string, participantId?: string): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:delete-participant-reactions', { accountId, peerId, participantId }),
  deletePhoneCallHistory: (accountId: string, revoke = true): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:delete-phone-call-history', { accountId, revoke }),
  deletePollAnswer: (accountId: string, peerId: string, msgId: number, option?: any): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:delete-poll-answer', { accountId, peerId, msgId, option }),
  deleteQuickReplyMessages: (accountId: string, shortcutId: number, id?: number): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:delete-quick-reply-messages', { accountId, shortcutId, id }),
  deleteRevokedExportedChatInvites: (accountId: string, peerId: string, adminId?: string): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:delete-revoked-exported-chat-invites', { accountId, peerId, adminId }),
  deleteSavedHistory: (accountId: string, options: MtprotoDynamicParams): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:delete-saved-history', { accountId, options }),
  deleteTopicHistory: (accountId: string, peerId: string, topMsgId: number): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:delete-topic-history', { accountId, peerId, topMsgId }),
}
