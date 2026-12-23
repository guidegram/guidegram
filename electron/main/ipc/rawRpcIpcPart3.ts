import { session } from 'electron'
import { Logger } from '../../telegram/logger'
import { mainContext } from '../context'
import { registerUniqueIpcHandle } from '../ipcRegistry'

export function registerRawRpcIpcPart3(): void {
  registerUniqueIpcHandle('telegram:get-channel-boosts', async (_event, { accountId, channelId }) => {
    try {
      return await mainContext.accountManager.getChannelBoostStatus(accountId, channelId)
    } catch (err: any) {
      Logger.warn(`[IPC] getChannelBoostStatus error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:get-two-factor-status', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.getTwoFactorStatus(accountId)
    } catch (err: any) {
      Logger.warn(`[IPC] getTwoFactorStatus error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:account-reset-password', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.accountResetPassword(accountId)
    } catch (err: any) {
      Logger.warn(`[IPC] accountResetPassword error:`, err)
      return { status: 'failed', error: err?.message || String(err) }
    }
  })

  registerUniqueIpcHandle('telegram:account-decline-password-reset', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.accountDeclinePasswordReset(accountId)
    } catch (err: any) {
      Logger.warn(`[IPC] accountDeclinePasswordReset error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:clear-recent-emoji-statuses', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.clearRecentEmojiStatuses(accountId)
    } catch (err: any) {
      Logger.warn(`[IPC] clearRecentEmojiStatuses error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:delete-autosave-exceptions', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.deleteAutoSaveExceptions(accountId)
    } catch (err: any) {
      Logger.warn(`[IPC] deleteAutoSaveExceptions error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:create-theme', async (_event, { accountId, slug, title, settings }) => {
    try {
      return await mainContext.accountManager.createTheme(accountId, { slug, title, settings })
    } catch (err: any) {
      Logger.warn(`[IPC] createTheme error:`, err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:delete-passkey', async (_event, { accountId, id }) => {
    try {
      return await mainContext.accountManager.deletePasskey(accountId, id)
    } catch (err: any) {
      Logger.warn(`[IPC] deletePasskey error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:delete-web-browser-settings-exceptions', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.deleteWebBrowserSettingsExceptions(accountId)
    } catch (err: any) {
      Logger.warn(`[IPC] deleteWebBrowserSettingsExceptions error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:disable-peer-connected-bot', async (_event, { accountId, peerId }) => {
    try {
      return await mainContext.accountManager.disablePeerConnectedBot(accountId, peerId)
    } catch (err: any) {
      Logger.warn(`[IPC] disablePeerConnectedBot error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:finish-takeout-session', async (_event, { accountId, success }) => {
    try {
      return await mainContext.accountManager.finishTakeoutSession(accountId, success)
    } catch (err: any) {
      Logger.warn(`[IPC] finishTakeoutSession error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:get-account-ttl', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.getAccountTTL(accountId)
    } catch (err: any) {
      Logger.warn(`[IPC] getAccountTTL error:`, err)
      return 180
    }
  })

  registerUniqueIpcHandle('telegram:set-account-ttl', async (_event, { accountId, days }) => {
    try {
      return await mainContext.accountManager.setAccountTTL(accountId, days)
    } catch (err: any) {
      Logger.warn(`[IPC] setAccountTTL error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:get-autosave-settings', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.getAutoSaveSettings(accountId)
    } catch (err: any) {
      Logger.warn(`[IPC] getAutoSaveSettings error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:get-authorizations', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.getAuthorizations(accountId)
    } catch (err: any) {
      Logger.warn(`[IPC] getAuthorizations error:`, err)
      return { authorizations: [] }
    }
  })

  registerUniqueIpcHandle(
    'telegram:get-authorization-form',
    async (_event, { accountId, botId, scope, publicKey }) => {
      try {
        return await mainContext.accountManager.getAuthorizationForm(accountId, botId, scope, publicKey)
      } catch (err: any) {
        Logger.warn(`[IPC] getAuthorizationForm error:`, err)
        return null
      }
    }
  )

  registerUniqueIpcHandle('telegram:get-bot-business-connection', async (_event, { accountId, connectionId }) => {
    try {
      return await mainContext.accountManager.getBotBusinessConnection(accountId, connectionId)
    } catch (err: any) {
      Logger.warn(`[IPC] getBotBusinessConnection error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:get-contact-signup-notification', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.getContactSignUpNotification(accountId)
    } catch (err: any) {
      Logger.warn(`[IPC] getContactSignUpNotification error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:get-chat-themes', async (_event, { accountId, hash }) => {
    try {
      return await mainContext.accountManager.getChatThemes(accountId, hash)
    } catch (err: any) {
      Logger.warn(`[IPC] getChatThemes error:`, err)
      return { themes: [] }
    }
  })

  registerUniqueIpcHandle('telegram:get-channel-default-emoji-statuses', async (_event, { accountId, hash }) => {
    try {
      return await mainContext.accountManager.getChannelDefaultEmojiStatuses(accountId, hash)
    } catch (err: any) {
      Logger.warn(`[IPC] getChannelDefaultEmojiStatuses error:`, err)
      return { statuses: [] }
    }
  })

  registerUniqueIpcHandle('telegram:get-channel-restricted-status-emojis', async (_event, { accountId, hash }) => {
    try {
      return await mainContext.accountManager.getChannelRestrictedStatusEmojis(accountId, hash)
    } catch (err: any) {
      Logger.warn(`[IPC] getChannelRestrictedStatusEmojis error:`, err)
      return { documentIds: [] }
    }
  })

  registerUniqueIpcHandle('telegram:get-connected-bots', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.getConnectedBots(accountId)
    } catch (err: any) {
      Logger.warn(`[IPC] getConnectedBots error:`, err)
      return { connectedBots: [] }
    }
  })

  registerUniqueIpcHandle('telegram:get-content-settings', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.getContentSettings(accountId)
    } catch (err: any) {
      Logger.warn(`[IPC] getContentSettings error:`, err)
      return { sensitiveEnabled: false, sensitiveCanChange: false }
    }
  })

  registerUniqueIpcHandle('telegram:get-global-privacy-settings', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.getGlobalPrivacySettings(accountId)
    } catch (err: any) {
      Logger.warn(`[IPC] getGlobalPrivacySettings error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:get-multi-wallpapers', async (_event, { accountId, wallpapers }) => {
    try {
      return await mainContext.accountManager.getMultiWallPapers(accountId, wallpapers)
    } catch (err: any) {
      Logger.warn(`[IPC] getMultiWallPapers error:`, err)
      return []
    }
  })

  registerUniqueIpcHandle('telegram:get-default-background-emojis', async (_event, { accountId, hash }) => {
    try {
      return await mainContext.accountManager.getDefaultBackgroundEmojis(accountId, hash)
    } catch (err: any) {
      Logger.warn(`[IPC] getDefaultBackgroundEmojis error:`, err)
      return { documentIds: [] }
    }
  })

  registerUniqueIpcHandle('telegram:get-default-profile-photo-emojis', async (_event, { accountId, hash }) => {
    try {
      return await mainContext.accountManager.getDefaultProfilePhotoEmojis(accountId, hash)
    } catch (err: any) {
      Logger.warn(`[IPC] getDefaultProfilePhotoEmojis error:`, err)
      return { documentIds: [] }
    }
  })

  registerUniqueIpcHandle('telegram:get-default-group-photo-emojis', async (_event, { accountId, hash }) => {
    try {
      return await mainContext.accountManager.getDefaultGroupPhotoEmojis(accountId, hash)
    } catch (err: any) {
      Logger.warn(`[IPC] getDefaultGroupPhotoEmojis error:`, err)
      return { documentIds: [] }
    }
  })

  registerUniqueIpcHandle('telegram:get-notify-settings', async (_event, { accountId, scope }) => {
    try {
      return await mainContext.accountManager.getNotifySettings(accountId, scope)
    } catch (err: any) {
      Logger.warn(`[IPC] getNotifySettings error:`, err)
      return null
    }
  })
}
