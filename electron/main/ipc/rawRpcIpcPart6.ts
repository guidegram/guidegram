import { Logger } from '../../telegram/logger'
import { mainContext } from '../context'
import { registerUniqueIpcHandle } from '../ipcRegistry'

export function registerRawRpcIpcPart6(): void {
  registerUniqueIpcHandle('telegram:update-password-settings', async (_event, { accountId, password, newSettings }) => {
    try {
      return await mainContext.accountManager.updatePasswordSettings(accountId, password, newSettings)
    } catch (err: any) {
      Logger.warn(`[IPC] updatePasswordSettings error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:update-profile', async (_event, { accountId, firstName, lastName, about }) => {
    try {
      return await mainContext.accountManager.updateProfile(accountId, firstName, lastName, about)
    } catch (err: any) {
      Logger.warn(`[IPC] updateProfile error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:update-status', async (_event, { accountId, offline }) => {
    try {
      return await mainContext.accountManager.updateStatus(accountId, offline)
    } catch (err: any) {
      Logger.warn(`[IPC] updateStatus error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle(
    'telegram:update-theme',
    async (_event, { accountId, format, theme, slug, title, document, settings }) => {
      try {
        return await mainContext.accountManager.updateTheme(accountId, format, theme, slug, title, document, settings)
      } catch (err: any) {
        Logger.warn(`[IPC] updateTheme error:`, err)
        return false
      }
    }
  )

  registerUniqueIpcHandle('telegram:update-account-username', async (_event, { accountId, username }) => {
    try {
      return await mainContext.accountManager.updateAccountUsername(accountId, username)
    } catch (err: any) {
      Logger.warn(`[IPC] updateAccountUsername error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle(
    'telegram:update-web-browser-settings',
    async (_event, { accountId, openExternalBrowser, displayCloseButton }) => {
      try {
        return await mainContext.accountManager.updateWebBrowserSettings(accountId, openExternalBrowser, displayCloseButton)
      } catch (err: any) {
        Logger.warn(`[IPC] updateWebBrowserSettings error:`, err)
        return false
      }
    }
  )

  registerUniqueIpcHandle('telegram:upload-theme', async (_event, { accountId, file, thumb, fileName, mimeType }) => {
    try {
      return await mainContext.accountManager.uploadTheme(accountId, file, thumb, fileName, mimeType)
    } catch (err: any) {
      Logger.warn(`[IPC] uploadTheme error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle(
    'telegram:upload-wallpaper',
    async (_event, { accountId, forChat, file, mimeType, settings }) => {
      try {
        return await mainContext.accountManager.uploadWallPaper(accountId, forChat, file, mimeType, settings)
      } catch (err: any) {
        Logger.warn(`[IPC] uploadWallPaper error:`, err)
        return null
      }
    }
  )

  registerUniqueIpcHandle('telegram:verify-email', async (_event, { accountId, purpose, verification }) => {
    try {
      return await mainContext.accountManager.verifyEmail(accountId, purpose, verification)
    } catch (err: any) {
      Logger.warn(`[IPC] verifyEmail error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:verify-phone', async (_event, { accountId, phoneNumber, phoneCodeHash, phoneCode }) => {
    try {
      return await mainContext.accountManager.verifyPhone(accountId, phoneNumber, phoneCodeHash, phoneCode)
    } catch (err: any) {
      Logger.warn(`[IPC] verifyPhone error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle(
    'telegram:get-user-saved-music',
    async (_event, { accountId, userId, offset, limit, hash }) => {
      try {
        return await mainContext.accountManager.getUserSavedMusic(accountId, userId, offset, limit, hash)
      } catch (err: any) {
        Logger.warn(`[IPC] getUserSavedMusic error:`, err)
        return null
      }
    }
  )

  registerUniqueIpcHandle(
    'telegram:get-user-saved-music-by-id',
    async (_event, { accountId, userId, id }) => {
      try {
        return await mainContext.accountManager.getUserSavedMusicByID(accountId, userId, id)
      } catch (err: any) {
        Logger.warn(`[IPC] getUserSavedMusicByID error:`, err)
        return []
      }
    }
  )

  registerUniqueIpcHandle('telegram:get-users', async (_event, { accountId, userIds }) => {
    try {
      return await mainContext.accountManager.getUsers(accountId, userIds)
    } catch (err: any) {
      Logger.warn(`[IPC] getUsers error:`, err)
      return []
    }
  })

  registerUniqueIpcHandle('telegram:set-secure-value-errors', async (_event, { accountId, userId, errors }) => {
    try {
      return await mainContext.accountManager.setSecureValueErrors(accountId, userId, errors)
    } catch (err: any) {
      Logger.warn(`[IPC] setSecureValueErrors error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle(
    'telegram:suggest-birthday',
    async (_event, { accountId, userId, day, month, year }) => {
      try {
        return await mainContext.accountManager.suggestBirthday(accountId, userId, day, month, year)
      } catch (err: any) {
        Logger.warn(`[IPC] suggestBirthday error:`, err)
        return false
      }
    }
  )

  registerUniqueIpcHandle('telegram:accept-contact', async (_event, { accountId, userId }) => {
    try {
      return await mainContext.accountManager.acceptContact(accountId, userId)
    } catch (err: any) {
      Logger.warn(`[IPC] acceptContact error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:block-contact', async (_event, { accountId, peerId, myStoriesFrom }) => {
    try {
      return await mainContext.accountManager.blockContact(accountId, peerId, myStoriesFrom)
    } catch (err: any) {
      Logger.warn(`[IPC] blockContact error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle(
    'telegram:block-from-replies',
    async (_event, { accountId, msgId, deleteMessage, deleteHistory, reportSpam }) => {
      try {
        return await mainContext.accountManager.blockFromReplies(
          accountId,
          msgId,
          deleteMessage,
          deleteHistory,
          reportSpam
        )
      } catch (err: any) {
        Logger.warn(`[IPC] blockFromReplies error:`, err)
        return null
      }
    }
  )

  registerUniqueIpcHandle('telegram:delete-by-phones', async (_event, { accountId, phones }) => {
    try {
      return await mainContext.accountManager.deleteByPhones(accountId, phones)
    } catch (err: any) {
      Logger.warn(`[IPC] deleteByPhones error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:delete-contacts', async (_event, { accountId, userIds }) => {
    try {
      return await mainContext.accountManager.deleteContacts(accountId, userIds)
    } catch (err: any) {
      Logger.warn(`[IPC] deleteContacts error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:edit-close-friends', async (_event, { accountId, userIds }) => {
    try {
      return await mainContext.accountManager.editCloseFriends(accountId, userIds)
    } catch (err: any) {
      Logger.warn(`[IPC] editCloseFriends error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:export-contact-token', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.exportContactToken(accountId)
    } catch (err: any) {
      Logger.warn(`[IPC] exportContactToken error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:export-no-paid-messages-token', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.exportNoPaidMessagesToken(accountId)
    } catch (err: any) {
      Logger.warn(`[IPC] exportNoPaidMessagesToken error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:get-contact-ids', async (_event, { accountId, hash }) => {
    try {
      return await mainContext.accountManager.getContactIDs(accountId, hash)
    } catch (err: any) {
      Logger.warn(`[IPC] getContactIDs error:`, err)
      return []
    }
  })

  registerUniqueIpcHandle(
    'telegram:get-located',
    async (_event, { accountId, lat, long, background, selfExpires }) => {
      try {
        return await mainContext.accountManager.getLocated(accountId, lat, long, background, selfExpires)
      } catch (err: any) {
        Logger.warn(`[IPC] getLocated error:`, err)
        return null
      }
    }
  )

  registerUniqueIpcHandle('telegram:get-saved-contacts', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.getSavedContacts(accountId)
    } catch (err: any) {
      Logger.warn(`[IPC] getSavedContacts error:`, err)
      return []
    }
  })
}
