import { Logger } from '../../telegram/logger'
import { mainContext } from '../context'
import { registerUniqueIpcHandle } from '../ipcRegistry'

export function registerRawRpcIpcPart5(): void {
  registerUniqueIpcHandle('telegram:reset-web-authorization', async (_event, { accountId, hash }) => {
    try {
      return await mainContext.accountManager.resetWebAuthorization(accountId, hash)
    } catch (err: any) {
      Logger.warn(`[IPC] resetWebAuthorization error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:reset-web-authorizations', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.resetWebAuthorizations(accountId)
    } catch (err: any) {
      Logger.warn(`[IPC] resetWebAuthorizations error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:resolve-business-chat-link', async (_event, { accountId, slug }) => {
    try {
      return await mainContext.accountManager.resolveBusinessChatLink(accountId, slug)
    } catch (err: any) {
      Logger.warn(`[IPC] resolveBusinessChatLink error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:save-auto-save-settings', async (_event, { accountId, users, chats, broadcasts, peerId, settings }) => {
    try {
      return await mainContext.accountManager.saveAutoSaveSettings(accountId, users, chats, broadcasts, peerId, settings)
    } catch (err: any) {
      Logger.warn(`[IPC] saveAutoSaveSettings error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:save-music', async (_event, { accountId, unsave, id, afterId }) => {
    try {
      return await mainContext.accountManager.saveMusic(accountId, unsave, id, afterId)
    } catch (err: any) {
      Logger.warn(`[IPC] saveMusic error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:save-theme', async (_event, { accountId, theme, unsave }) => {
    try {
      return await mainContext.accountManager.saveTheme(accountId, theme, unsave)
    } catch (err: any) {
      Logger.warn(`[IPC] saveTheme error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:save-wallpaper', async (_event, { accountId, wallpaper, unsave, settings }) => {
    try {
      return await mainContext.accountManager.saveWallPaper(accountId, wallpaper, unsave, settings)
    } catch (err: any) {
      Logger.warn(`[IPC] saveWallPaper error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:send-change-phone-code', async (_event, { accountId, phoneNumber, settings }) => {
    try {
      return await mainContext.accountManager.sendChangePhoneCode(accountId, phoneNumber, settings)
    } catch (err: any) {
      Logger.warn(`[IPC] sendChangePhoneCode error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:send-confirm-phone-code', async (_event, { accountId, hash, settings }) => {
    try {
      return await mainContext.accountManager.sendConfirmPhoneCode(accountId, hash, settings)
    } catch (err: any) {
      Logger.warn(`[IPC] sendConfirmPhoneCode error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:send-verify-email-code', async (_event, { accountId, purpose, email }) => {
    try {
      return await mainContext.accountManager.sendVerifyEmailCode(accountId, purpose, email)
    } catch (err: any) {
      Logger.warn(`[IPC] sendVerifyEmailCode error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:send-verify-phone-code', async (_event, { accountId, phoneNumber, settings }) => {
    try {
      return await mainContext.accountManager.sendVerifyPhoneCode(accountId, phoneNumber, settings)
    } catch (err: any) {
      Logger.warn(`[IPC] sendVerifyPhoneCode error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:set-authorization-ttl', async (_event, { accountId, authorizationTtlDays }) => {
    try {
      return await mainContext.accountManager.setAuthorizationTTL(accountId, authorizationTtlDays)
    } catch (err: any) {
      Logger.warn(`[IPC] setAuthorizationTTL error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:set-contact-sign-up-notification', async (_event, { accountId, silent }) => {
    try {
      return await mainContext.accountManager.setContactSignUpNotification(accountId, silent)
    } catch (err: any) {
      Logger.warn(`[IPC] setContactSignUpNotification error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:set-content-settings', async (_event, { accountId, sensitiveEnabled }) => {
    try {
      return await mainContext.accountManager.setContentSettings(accountId, sensitiveEnabled)
    } catch (err: any) {
      Logger.warn(`[IPC] setContentSettings error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:set-global-privacy-settings', async (_event, { accountId, settings }) => {
    try {
      return await mainContext.accountManager.setGlobalPrivacySettings(accountId, settings)
    } catch (err: any) {
      Logger.warn(`[IPC] setGlobalPrivacySettings error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:set-main-profile-tab', async (_event, { accountId, tab }) => {
    try {
      return await mainContext.accountManager.setMainProfileTab(accountId, tab)
    } catch (err: any) {
      Logger.warn(`[IPC] setMainProfileTab error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:set-privacy', async (_event, { accountId, key, rules }) => {
    try {
      return await mainContext.accountManager.setPrivacy(accountId, key, rules)
    } catch (err: any) {
      Logger.warn(`[IPC] setPrivacy error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:set-reactions-notify-settings', async (_event, { accountId, settings }) => {
    try {
      return await mainContext.accountManager.setReactionsNotifySettings(accountId, settings)
    } catch (err: any) {
      Logger.warn(`[IPC] setReactionsNotifySettings error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:toggle-connected-bot-paused', async (_event, { accountId, peerId, paused }) => {
    try {
      return await mainContext.accountManager.toggleConnectedBotPaused(accountId, peerId, paused)
    } catch (err: any) {
      Logger.warn(`[IPC] toggleConnectedBotPaused error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle(
    'telegram:toggle-no-paid-messages-exception',
    async (_event, { accountId, refundCharged, requirePayment, parentPeerId, userIdId }) => {
      try {
        return await mainContext.accountManager.toggleNoPaidMessagesException(
          accountId,
          refundCharged,
          requirePayment,
          parentPeerId,
          userIdId
        )
      } catch (err: any) {
        Logger.warn(`[IPC] toggleNoPaidMessagesException error:`, err)
        return false
      }
    }
  )

  registerUniqueIpcHandle('telegram:toggle-account-username', async (_event, { accountId, username, active }) => {
    try {
      return await mainContext.accountManager.toggleAccountUsername(accountId, username, active)
    } catch (err: any) {
      Logger.warn(`[IPC] toggleAccountUsername error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle(
    'telegram:toggle-web-browser-settings-exception',
    async (_event, { accountId, deleteException, openExternalBrowser, url }) => {
      try {
        return await mainContext.accountManager.toggleWebBrowserSettingsException(
          accountId,
          deleteException,
          openExternalBrowser,
          url
        )
      } catch (err: any) {
        Logger.warn(`[IPC] toggleWebBrowserSettingsException error:`, err)
        return false
      }
    }
  )

  registerUniqueIpcHandle('telegram:unregister-device', async (_event, { accountId, tokenType, token, otherUids }) => {
    try {
      return await mainContext.accountManager.unregisterDevice(accountId, tokenType, token, otherUids)
    } catch (err: any) {
      Logger.warn(`[IPC] unregisterDevice error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:update-birthday', async (_event, { accountId, birthday }) => {
    try {
      return await mainContext.accountManager.updateBirthday(accountId, birthday)
    } catch (err: any) {
      Logger.warn(`[IPC] updateBirthday error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:update-color', async (_event, { accountId, forProfile, color }) => {
    try {
      return await mainContext.accountManager.updateAccountColor(accountId, forProfile, color)
    } catch (err: any) {
      Logger.warn(`[IPC] updateAccountColor error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle(
    'telegram:update-connected-bot',
    async (_event, { accountId, deleted, rights, botId, recipients }) => {
      try {
        return await mainContext.accountManager.updateConnectedBot(accountId, deleted, rights, botId, recipients)
      } catch (err: any) {
        Logger.warn(`[IPC] updateConnectedBot error:`, err)
        return false
      }
    }
  )

  registerUniqueIpcHandle('telegram:update-device-locked', async (_event, { accountId, period }) => {
    try {
      return await mainContext.accountManager.updateDeviceLocked(accountId, period)
    } catch (err: any) {
      Logger.warn(`[IPC] updateDeviceLocked error:`, err)
      return false
    }
  })
}
