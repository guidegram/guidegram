import { session } from 'electron'
import { Logger } from '../../telegram/logger'
import { mainContext } from '../context'
import { registerUniqueIpcHandle } from '../ipcRegistry'

export function registerRawRpcIpcPart4(): void {
  registerUniqueIpcHandle('telegram:get-notify-exceptions', async (_event, { accountId, compareSound, compareStories }) => {
    try {
      return await mainContext.accountManager.getNotifyExceptions(accountId, compareSound, compareStories)
    } catch (err: any) {
      Logger.warn(`[IPC] getNotifyExceptions error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:get-paid-messages-revenue', async (_event, { accountId, userId, parentPeerId }) => {
    try {
      return await mainContext.accountManager.getPaidMessagesRevenue(accountId, userId, parentPeerId)
    } catch (err: any) {
      Logger.warn(`[IPC] getPaidMessagesRevenue error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:get-passkeys', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.getPasskeys(accountId)
    } catch (err: any) {
      Logger.warn(`[IPC] getPasskeys error:`, err)
      return { passkeys: [] }
    }
  })

  registerUniqueIpcHandle('telegram:get-password-settings', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.getPasswordSettings(accountId)
    } catch (err: any) {
      Logger.warn(`[IPC] getPasswordSettings error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:get-reactions-notify-settings', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.getReactionsNotifySettings(accountId)
    } catch (err: any) {
      Logger.warn(`[IPC] getReactionsNotifySettings error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:get-recent-emoji-statuses', async (_event, { accountId, hash }) => {
    try {
      return await mainContext.accountManager.getRecentEmojiStatuses(accountId, hash)
    } catch (err: any) {
      Logger.warn(`[IPC] getRecentEmojiStatuses error:`, err)
      return { statuses: [] }
    }
  })

  registerUniqueIpcHandle('telegram:get-saved-music-ids', async (_event, { accountId, hash }) => {
    try {
      return await mainContext.accountManager.getSavedMusicIds(accountId, hash)
    } catch (err: any) {
      Logger.warn(`[IPC] getSavedMusicIds error:`, err)
      return []
    }
  })

  registerUniqueIpcHandle('telegram:get-theme', async (_event, { accountId, format, theme }) => {
    try {
      return await mainContext.accountManager.getTheme(accountId, format, theme)
    } catch (err: any) {
      Logger.warn(`[IPC] getTheme error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:get-themes', async (_event, { accountId, format, hash }) => {
    try {
      return await mainContext.accountManager.getThemes(accountId, format, hash)
    } catch (err: any) {
      Logger.warn(`[IPC] getThemes error:`, err)
      return { themes: [] }
    }
  })

  registerUniqueIpcHandle('telegram:get-tmp-password', async (_event, { accountId, passwordSRP, period }) => {
    try {
      return await mainContext.accountManager.getTmpPassword(accountId, passwordSRP, period)
    } catch (err: any) {
      Logger.warn(`[IPC] getTmpPassword error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:get-unique-gift-chat-themes', async (_event, { accountId, offset, limit, hash }) => {
    try {
      return await mainContext.accountManager.getUniqueGiftChatThemes(accountId, offset, limit, hash)
    } catch (err: any) {
      Logger.warn(`[IPC] getUniqueGiftChatThemes error:`, err)
      return { themes: [] }
    }
  })

  registerUniqueIpcHandle('telegram:get-wallpaper', async (_event, { accountId, wallpaper }) => {
    try {
      return await mainContext.accountManager.getWallPaper(accountId, wallpaper)
    } catch (err: any) {
      Logger.warn(`[IPC] getWallPaper error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:get-wallpapers', async (_event, { accountId, hash }) => {
    try {
      return await mainContext.accountManager.getWallPapers(accountId, hash)
    } catch (err: any) {
      Logger.warn(`[IPC] getWallPapers error:`, err)
      return { wallpapers: [] }
    }
  })

  registerUniqueIpcHandle('telegram:get-web-authorizations', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.getWebAuthorizations(accountId)
    } catch (err: any) {
      Logger.warn(`[IPC] getWebAuthorizations error:`, err)
      return { authorizations: [] }
    }
  })

  registerUniqueIpcHandle('telegram:get-web-browser-settings', async (_event, { accountId, hash }) => {
    try {
      return await mainContext.accountManager.getWebBrowserSettings(accountId, hash)
    } catch (err: any) {
      Logger.warn(`[IPC] getWebBrowserSettings error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:init-passkey-registration', async (_event, { accountId, params }) => {
    try {
      return await mainContext.accountManager.initPasskeyRegistration(accountId, params)
    } catch (err: any) {
      Logger.warn(`[IPC] initPasskeyRegistration error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:init-takeout-session', async (_event, { accountId, options }) => {
    try {
      return await mainContext.accountManager.initTakeoutSession(accountId, options)
    } catch (err: any) {
      Logger.warn(`[IPC] initTakeoutSession error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:install-theme', async (_event, { accountId, dark, theme, format, baseTheme }) => {
    try {
      return await mainContext.accountManager.installTheme(accountId, dark, theme, format, baseTheme)
    } catch (err: any) {
      Logger.warn(`[IPC] installTheme error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:install-wallpaper', async (_event, { accountId, wallpaper, settings }) => {
    try {
      return await mainContext.accountManager.installWallPaper(accountId, wallpaper, settings)
    } catch (err: any) {
      Logger.warn(`[IPC] installWallPaper error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:invalidate-signin-codes', async (_event, { accountId, codes }) => {
    try {
      return await mainContext.accountManager.invalidateSignInCodes(accountId, codes)
    } catch (err: any) {
      Logger.warn(`[IPC] invalidateSignInCodes error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:register-device', async (_event, { accountId, options }) => {
    try {
      return await mainContext.accountManager.registerDevice(accountId, options)
    } catch (err: any) {
      Logger.warn(`[IPC] registerDevice error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:register-passkey', async (_event, { accountId, credential }) => {
    try {
      return await mainContext.accountManager.registerPasskey(accountId, credential)
    } catch (err: any) {
      Logger.warn(`[IPC] registerPasskey error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:reorder-usernames', async (_event, { accountId, order }) => {
    try {
      return await mainContext.accountManager.reorderUsernames(accountId, order)
    } catch (err: any) {
      Logger.warn(`[IPC] reorderUsernames error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:report-peer', async (_event, { accountId, peerId, reason, message }) => {
    try {
      return await mainContext.accountManager.reportPeer(accountId, peerId, reason, message)
    } catch (err: any) {
      Logger.warn(`[IPC] reportPeer error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:report-profile-photo', async (_event, { accountId, peerId, photoId, reason, message }) => {
    try {
      return await mainContext.accountManager.reportProfilePhoto(accountId, peerId, photoId, reason, message)
    } catch (err: any) {
      Logger.warn(`[IPC] reportProfilePhoto error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:resend-password-email', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.resendPasswordEmail(accountId)
    } catch (err: any) {
      Logger.warn(`[IPC] resendPasswordEmail error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:reset-authorization', async (_event, { accountId, hash }) => {
    try {
      return await mainContext.accountManager.resetAuthorization(accountId, hash)
    } catch (err: any) {
      Logger.warn(`[IPC] resetAuthorization error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:reset-notify-settings', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.resetNotifySettings(accountId)
    } catch (err: any) {
      Logger.warn(`[IPC] resetNotifySettings error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:reset-password', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.resetPassword(accountId)
    } catch (err: any) {
      Logger.warn(`[IPC] resetPassword error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:reset-wallpapers', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.resetWallPapers(accountId)
    } catch (err: any) {
      Logger.warn(`[IPC] resetWallPapers error:`, err)
      return false
    }
  })
}
