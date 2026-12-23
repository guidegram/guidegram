import { ipcRenderer } from 'electron'
import type { MtprotoDynamicParams, MtprotoDynamicResult } from './ipcTypes'
import type {
  ChannelBoostStatus,
  TwoFactorStatus,
  MyFullProfile,
  EmojiStatusesResult,
  PrivacySecuritySettings,
  QuickReplyShortcutItem,
} from '../telegram/types'

export const rawRpcApiPart2 = {
  sendInlineBotResult: (
    accountId: string,
    peerId: string,
    queryId: string,
    resultId: string,
    options?: {
      replyToMsgId?: number
      silent?: boolean
      clearDraft?: boolean
      hideVia?: boolean
      scheduleDate?: number
    }
  ): Promise<Record<string, unknown>> =>
    ipcRenderer.invoke('telegram:send-inline-bot-result', {
      accountId,
      peerId,
      queryId,
      resultId,
      options,
    }),
  getGameHighScores: (
    accountId: string,
    peerId: string,
    messageId: number,
    userId?: string
  ): Promise<Record<string, unknown> | null> =>
    ipcRenderer.invoke('telegram:get-game-high-scores', {
      accountId,
      peerId,
      messageId,
      userId,
    }),
  setGameScore: (
    accountId: string,
    peerId: string,
    messageId: number,
    score: number,
    userId?: string,
    force = false,
    editMessage = true
  ): Promise<Record<string, unknown>> =>
    ipcRenderer.invoke('telegram:set-game-score', {
      accountId,
      peerId,
      messageId,
      score,
      userId,
      force,
      editMessage,
    }),
  setHistoryTTL: (accountId: string, peerId: string, period: number): Promise<Record<string, unknown>> =>
    ipcRenderer.invoke('telegram:set-history-ttl', { accountId, peerId, period }),
  getDefaultHistoryTTL: (accountId: string): Promise<{ period: number } | null> =>
    ipcRenderer.invoke('telegram:get-default-history-ttl', { accountId }),
  setDefaultHistoryTTL: (accountId: string, period: number): Promise<boolean> =>
    ipcRenderer.invoke('telegram:set-default-history-ttl', { accountId, period }),
  transcribeAudio: (
    accountId: string,
    chatId: string,
    messageId: number
  ): Promise<{ text: string; transcriptionId?: string; isPending?: boolean; trialRemainsNum?: number } | null> =>
    ipcRenderer.invoke('telegram:transcribe-audio', { accountId, chatId, messageId }),
  getQuickReplies: (accountId: string): Promise<QuickReplyShortcutItem[]> =>
    ipcRenderer.invoke('telegram:get-quick-replies', { accountId }),
  sendQuickReplyMessages: (accountId: string, peerId: string, shortcutId: number): Promise<Record<string, unknown>> =>
    ipcRenderer.invoke('telegram:send-quick-reply-messages', { accountId, peerId, shortcutId }),
  editQuickReplyShortcut: (accountId: string, shortcutId: number, shortcut: string): Promise<boolean> =>
    ipcRenderer.invoke('telegram:edit-quick-reply-shortcut', { accountId, shortcutId, shortcut }),
  deleteQuickReplyShortcut: (accountId: string, shortcutId: number): Promise<boolean> =>
    ipcRenderer.invoke('telegram:delete-quick-reply-shortcut', { accountId, shortcutId }),
  setChatTheme: (accountId: string, chatId: string, emoticon: string): Promise<boolean> =>
    ipcRenderer.invoke('telegram:set-chat-theme', { accountId, chatId, emoticon }),
  setChatWallPaper: (accountId: string, chatId: string, wallpaperSlug?: string, forBoth?: boolean): Promise<boolean> =>
    ipcRenderer.invoke('telegram:set-chat-wallpaper', { accountId, chatId, wallpaperSlug, forBoth }),
  getChannelBoostStatus: (accountId: string, channelId: string): Promise<ChannelBoostStatus | null> =>
    ipcRenderer.invoke('telegram:get-channel-boosts', { accountId, channelId }),
  getTwoFactorStatus: (accountId: string): Promise<TwoFactorStatus | null> =>
    ipcRenderer.invoke('telegram:get-two-factor-status', { accountId }),
  accountResetPassword: (
    accountId: string
  ): Promise<{ status: 'ok' | 'wait' | 'failed'; retryDate?: number; untilDate?: number; error?: string }> =>
    ipcRenderer.invoke('telegram:account-reset-password', { accountId }),
  accountDeclinePasswordReset: (accountId: string): Promise<boolean> =>
    ipcRenderer.invoke('telegram:account-decline-password-reset', { accountId }),
  getMyFullProfile: (accountId: string): Promise<MyFullProfile | null> =>
    ipcRenderer.invoke('telegram:get-my-full-profile', { accountId }),
  getPrivacySettings: (accountId: string): Promise<PrivacySecuritySettings> =>
    ipcRenderer.invoke('telegram:get-privacy-settings', { accountId }),
  getEmojiStatuses: (accountId: string): Promise<EmojiStatusesResult> =>
    ipcRenderer.invoke('telegram:get-emoji-statuses', { accountId }),
  clearRecentEmojiStatuses: (accountId: string): Promise<boolean> =>
    ipcRenderer.invoke('telegram:clear-recent-emoji-statuses', { accountId }),
  deleteAutoSaveExceptions: (accountId: string): Promise<boolean> =>
    ipcRenderer.invoke('telegram:delete-autosave-exceptions', { accountId }),
  createTheme: (accountId: string, params: { slug: string; title: string; settings?: MtprotoDynamicParams }): Promise<MtprotoDynamicResult> =>
    ipcRenderer.invoke('telegram:create-theme', { accountId, ...params }),
  deletePasskey: (accountId: string, id: string): Promise<boolean> =>
    ipcRenderer.invoke('telegram:delete-passkey', { accountId, id }),
  deleteWebBrowserSettingsExceptions: (accountId: string): Promise<boolean> =>
    ipcRenderer.invoke('telegram:delete-web-browser-settings-exceptions', { accountId }),
  disablePeerConnectedBot: (accountId: string, peerId: string): Promise<boolean> =>
    ipcRenderer.invoke('telegram:disable-peer-connected-bot', { accountId, peerId }),
  finishTakeoutSession: (accountId: string, success: boolean = true): Promise<boolean> =>
    ipcRenderer.invoke('telegram:finish-takeout-session', { accountId, success }),
  getAccountTTL: (accountId: string): Promise<number> =>
    ipcRenderer.invoke('telegram:get-account-ttl', { accountId }),
  setAccountTTL: (accountId: string, days: number): Promise<boolean> =>
    ipcRenderer.invoke('telegram:set-account-ttl', { accountId, days }),
  getAutoSaveSettings: (accountId: string): Promise<MtprotoDynamicResult> =>
    ipcRenderer.invoke('telegram:get-autosave-settings', { accountId }),
  getAuthorizations: (accountId: string): Promise<MtprotoDynamicResult> =>
    ipcRenderer.invoke('telegram:get-authorizations', { accountId }),
  getAuthorizationForm: (
    accountId: string,
    botId: string | number,
    scope: string,
    publicKey: string
  ): Promise<MtprotoDynamicResult> =>
    ipcRenderer.invoke('telegram:get-authorization-form', { accountId, botId, scope, publicKey }),
  getBotBusinessConnection: (accountId: string, connectionId: string): Promise<MtprotoDynamicResult> =>
    ipcRenderer.invoke('telegram:get-bot-business-connection', { accountId, connectionId }),
  getContactSignUpNotification: (accountId: string): Promise<boolean> =>
    ipcRenderer.invoke('telegram:get-contact-signup-notification', { accountId }),
  getChatThemes: (accountId: string, hash?: number | string): Promise<MtprotoDynamicResult> =>
    ipcRenderer.invoke('telegram:get-chat-themes', { accountId, hash }),
  getChannelDefaultEmojiStatuses: (accountId: string, hash?: number | string): Promise<MtprotoDynamicResult> =>
    ipcRenderer.invoke('telegram:get-channel-default-emoji-statuses', { accountId, hash }),
  getChannelRestrictedStatusEmojis: (accountId: string, hash?: number | string): Promise<MtprotoDynamicResult> =>
    ipcRenderer.invoke('telegram:get-channel-restricted-status-emojis', { accountId, hash }),
  getConnectedBots: (accountId: string): Promise<MtprotoDynamicResult> =>
    ipcRenderer.invoke('telegram:get-connected-bots', { accountId }),
  getContentSettings: (accountId: string): Promise<MtprotoDynamicResult> =>
    ipcRenderer.invoke('telegram:get-content-settings', { accountId }),
  getGlobalPrivacySettings: (accountId: string): Promise<MtprotoDynamicResult> =>
    ipcRenderer.invoke('telegram:get-global-privacy-settings', { accountId }),
  getMultiWallPapers: (accountId: string, wallpapers?: any[]): Promise<Array<MtprotoDynamicResult>> =>
    ipcRenderer.invoke('telegram:get-multi-wallpapers', { accountId, wallpapers }),
  getDefaultBackgroundEmojis: (accountId: string, hash?: number | string): Promise<MtprotoDynamicResult> =>
    ipcRenderer.invoke('telegram:get-default-background-emojis', { accountId, hash }),
  getDefaultProfilePhotoEmojis: (accountId: string, hash?: number | string): Promise<MtprotoDynamicResult> =>
    ipcRenderer.invoke('telegram:get-default-profile-photo-emojis', { accountId, hash }),
  getDefaultGroupPhotoEmojis: (accountId: string, hash?: number | string): Promise<MtprotoDynamicResult> =>
    ipcRenderer.invoke('telegram:get-default-group-photo-emojis', { accountId, hash }),
  getNotifySettings: (
    accountId: string,
    scope: 'users' | 'chats' | 'broadcasts' | string
  ): Promise<MtprotoDynamicResult> =>
    ipcRenderer.invoke('telegram:get-notify-settings', { accountId, scope }),
  getNotifyExceptions: (
    accountId: string,
    compareSound?: boolean,
    compareStories?: boolean
  ): Promise<MtprotoDynamicResult> =>
    ipcRenderer.invoke('telegram:get-notify-exceptions', { accountId, compareSound, compareStories }),
  getPaidMessagesRevenue: (
    accountId: string,
    userId: string | number,
    parentPeerId?: string
  ): Promise<MtprotoDynamicResult> =>
    ipcRenderer.invoke('telegram:get-paid-messages-revenue', { accountId, userId, parentPeerId }),
  getPasskeys: (accountId: string): Promise<MtprotoDynamicResult> =>
    ipcRenderer.invoke('telegram:get-passkeys', { accountId }),
  getPasswordSettings: (accountId: string): Promise<MtprotoDynamicResult> =>
    ipcRenderer.invoke('telegram:get-password-settings', { accountId }),
  getReactionsNotifySettings: (accountId: string): Promise<MtprotoDynamicResult> =>
    ipcRenderer.invoke('telegram:get-reactions-notify-settings', { accountId }),
  getRecentEmojiStatuses: (accountId: string, hash?: number | string): Promise<MtprotoDynamicResult> =>
    ipcRenderer.invoke('telegram:get-recent-emoji-statuses', { accountId, hash }),
  getSavedMusicIds: (accountId: string, hash?: number | string): Promise<MtprotoDynamicResult> =>
    ipcRenderer.invoke('telegram:get-saved-music-ids', { accountId, hash }),
  getTheme: (accountId: string, format: string, theme: any): Promise<MtprotoDynamicResult> =>
    ipcRenderer.invoke('telegram:get-theme', { accountId, format, theme }),
  getThemes: (accountId: string, format?: string, hash?: number | string): Promise<MtprotoDynamicResult> =>
    ipcRenderer.invoke('telegram:get-themes', { accountId, format, hash }),
  getTmpPassword: (accountId: string, passwordSRP?: any, period?: number): Promise<MtprotoDynamicResult> =>
    ipcRenderer.invoke('telegram:get-tmp-password', { accountId, passwordSRP, period }),
  getUniqueGiftChatThemes: (accountId: string, offset?: string, limit?: number, hash?: number | string): Promise<MtprotoDynamicResult> =>
    ipcRenderer.invoke('telegram:get-unique-gift-chat-themes', { accountId, offset, limit, hash }),
  getWallPaper: (accountId: string, wallpaper: any): Promise<MtprotoDynamicResult> =>
    ipcRenderer.invoke('telegram:get-wallpaper', { accountId, wallpaper }),
  getWallPapers: (accountId: string, hash?: number | string): Promise<MtprotoDynamicResult> =>
    ipcRenderer.invoke('telegram:get-wallpapers', { accountId, hash }),
  getWebAuthorizations: (accountId: string): Promise<MtprotoDynamicResult> =>
    ipcRenderer.invoke('telegram:get-web-authorizations', { accountId }),
  getWebBrowserSettings: (accountId: string, hash?: number | string): Promise<MtprotoDynamicResult> =>
    ipcRenderer.invoke('telegram:get-web-browser-settings', { accountId, hash }),
  initPasskeyRegistration: (accountId: string, params?: MtprotoDynamicParams): Promise<MtprotoDynamicResult> =>
    ipcRenderer.invoke('telegram:init-passkey-registration', { accountId, params }),
  initTakeoutSession: (accountId: string, options?: MtprotoDynamicParams): Promise<MtprotoDynamicResult> =>
    ipcRenderer.invoke('telegram:init-takeout-session', { accountId, options }),
  installTheme: (
    accountId: string,
    dark?: boolean,
    theme?: any,
    format?: string,
    baseTheme?: any
  ): Promise<MtprotoDynamicResult> =>
    ipcRenderer.invoke('telegram:install-theme', { accountId, dark, theme, format, baseTheme }),
  installWallPaper: (accountId: string, wallpaper?: any, settings?: MtprotoDynamicParams): Promise<MtprotoDynamicResult> =>
    ipcRenderer.invoke('telegram:install-wallpaper', { accountId, wallpaper, settings }),
  invalidateSignInCodes: (accountId: string, codes: string[]): Promise<MtprotoDynamicResult> =>
    ipcRenderer.invoke('telegram:invalidate-signin-codes', { accountId, codes }),
  registerDevice: (accountId: string, options?: MtprotoDynamicParams): Promise<MtprotoDynamicResult> =>
    ipcRenderer.invoke('telegram:register-device', { accountId, options }),
  registerPasskey: (accountId: string, credential?: any): Promise<MtprotoDynamicResult> =>
    ipcRenderer.invoke('telegram:register-passkey', { accountId, credential }),
  reorderUsernames: (accountId: string, order: string[]): Promise<MtprotoDynamicResult> =>
    ipcRenderer.invoke('telegram:reorder-usernames', { accountId, order }),
  reportPeer: (accountId: string, peerId?: string, reason?: any, message?: string): Promise<MtprotoDynamicResult> =>
    ipcRenderer.invoke('telegram:report-peer', { accountId, peerId, reason, message }),
  reportProfilePhoto: (accountId: string, peerId?: string, photoId?: any, reason?: any, message?: string): Promise<MtprotoDynamicResult> =>
    ipcRenderer.invoke('telegram:report-profile-photo', { accountId, peerId, photoId, reason, message }),
  resendPasswordEmail: (accountId: string): Promise<MtprotoDynamicResult> =>
    ipcRenderer.invoke('telegram:resend-password-email', { accountId }),
  resetAuthorization: (accountId: string, hash: string | bigint | number): Promise<MtprotoDynamicResult> =>
    ipcRenderer.invoke('telegram:reset-authorization', { accountId, hash }),
  resetNotifySettings: (accountId: string): Promise<MtprotoDynamicResult> =>
    ipcRenderer.invoke('telegram:reset-notify-settings', { accountId }),
  resetPassword: (accountId: string): Promise<MtprotoDynamicResult> =>
    ipcRenderer.invoke('telegram:reset-password', { accountId }),
  resetWallPapers: (accountId: string): Promise<MtprotoDynamicResult> =>
    ipcRenderer.invoke('telegram:reset-wallpapers', { accountId }),
  resetWebAuthorization: (accountId: string, hash: string | bigint | number): Promise<MtprotoDynamicResult> =>
    ipcRenderer.invoke('telegram:reset-web-authorization', { accountId, hash }),
  resetWebAuthorizations: (accountId: string): Promise<MtprotoDynamicResult> =>
    ipcRenderer.invoke('telegram:reset-web-authorizations', { accountId }),
  resolveBusinessChatLink: (accountId: string, slug?: string): Promise<MtprotoDynamicResult> =>
    ipcRenderer.invoke('telegram:resolve-business-chat-link', { accountId, slug }),
  saveAutoSaveSettings: (
    accountId: string,
    users?: boolean,
    chats?: boolean,
    broadcasts?: boolean,
    peerId?: string,
    settings?: MtprotoDynamicParams
  ): Promise<MtprotoDynamicResult> =>
    ipcRenderer.invoke('telegram:save-auto-save-settings', { accountId, users, chats, broadcasts, peerId, settings }),
  saveMusic: (accountId: string, unsave?: boolean, id?: any, afterId?: any): Promise<MtprotoDynamicResult> =>
    ipcRenderer.invoke('telegram:save-music', { accountId, unsave, id, afterId }),
  saveTheme: (accountId: string, theme?: any, unsave?: boolean): Promise<MtprotoDynamicResult> =>
    ipcRenderer.invoke('telegram:save-theme', { accountId, theme, unsave }),
  saveWallPaper: (accountId: string, wallpaper?: any, unsave?: boolean, settings?: MtprotoDynamicParams): Promise<MtprotoDynamicResult> =>
    ipcRenderer.invoke('telegram:save-wallpaper', { accountId, wallpaper, unsave, settings }),
  sendChangePhoneCode: (accountId: string, phoneNumber?: string, settings?: MtprotoDynamicParams): Promise<MtprotoDynamicResult> =>
    ipcRenderer.invoke('telegram:send-change-phone-code', { accountId, phoneNumber, settings }),
  sendConfirmPhoneCode: (accountId: string, hash?: string, settings?: MtprotoDynamicParams): Promise<MtprotoDynamicResult> =>
    ipcRenderer.invoke('telegram:send-confirm-phone-code', { accountId, hash, settings }),
  sendVerifyEmailCode: (accountId: string, purpose?: any, email?: string): Promise<MtprotoDynamicResult> =>
    ipcRenderer.invoke('telegram:send-verify-email-code', { accountId, purpose, email }),
}
