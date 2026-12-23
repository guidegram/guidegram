import { BrowserWindow, dialog } from 'electron'
import { Logger } from '../../telegram/logger'
import { mainContext } from '../context'
import { registerUniqueIpcHandle } from '../ipcRegistry'

export function registerDialogIpc(): void {
  registerUniqueIpcHandle('telegram:get-cached-dialogs', async (_event, { accountId }) => {
    try {
      return mainContext.accountManager.getCachedDialogs(accountId)
    } catch (err: any) {
      Logger.error(`[IPC] getCachedDialogs failed for ${accountId}:`, err)
      return []
    }
  })

  registerUniqueIpcHandle(
    'telegram:get-dialogs',
    async (_event, args: any) => {
      const { accountId, limit, offsetDate, offsetId } = args || {}
      const offsetPeerId = args?.offsetPeerId
      try {
        if (offsetPeerId) {
          return await mainContext.accountManager.getDialogs(accountId, limit, offsetDate, offsetId, offsetPeerId)
        }
        return await mainContext.accountManager.getDialogs(accountId, limit, offsetDate, offsetId)
      } catch (err: any) {
        Logger.error(`[IPC] getDialogs failed for ${accountId}:`, err)
        throw err
      }
    }
  )

  registerUniqueIpcHandle('dialog:open-file', async (_event, options?: { type?: 'media' | 'document' | 'audio'; allowMultiple?: boolean; title?: string; filters?: Array<{ name: string; extensions: string[] }>; properties?: Array<'openFile' | 'multiSelections'> }) => {
    const win = BrowserWindow.getFocusedWindow() || mainContext.mainWindow
    if (!win) return { canceled: true, filePaths: [] }

    let filters = options?.filters
    let title = options?.title || 'Select File'

    if (!filters) {
      const type = options?.type || 'document'
      if (type === 'media') {
        title = options?.title || 'Select Photo or Video'
        filters = [
          { name: 'Photos & Videos', extensions: ['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp', 'mp4', 'mov', 'avi', 'mkv', 'webm'] },
          { name: 'Images', extensions: ['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp'] },
          { name: 'Videos', extensions: ['mp4', 'mov', 'avi', 'mkv', 'webm'] },
          { name: 'All Files', extensions: ['*'] },
        ]
      } else if (type === 'audio') {
        title = options?.title || 'Select Audio File'
        filters = [
          { name: 'Audio Files', extensions: ['mp3', 'm4a', 'ogg', 'opus', 'flac', 'wav', 'aac', 'wma'] },
          { name: 'All Files', extensions: ['*'] },
        ]
      } else {
        title = options?.title || 'Select Document or File'
        filters = [
          { name: 'All Files', extensions: ['*'] },
        ]
      }
    }

    const properties = options?.properties || (options?.allowMultiple !== false ? ['openFile', 'multiSelections'] : ['openFile'])

    const result = await dialog.showOpenDialog(win, {
      title,
      properties: properties as any,
      filters,
    })

    return {
      canceled: result.canceled,
      filePaths: result.filePaths || [],
    }
  })

  registerUniqueIpcHandle('telegram:resolve-peer', async (_event, { accountId, target }) => {
    try {
      return await mainContext.accountManager.resolvePeer(accountId, target)
    } catch (err: any) {
      Logger.warn(`[IPC] resolvePeer error:`, err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:toggle-chat-notifications', async (_event, { accountId, chatId, mute }) => {
    try {
      return await mainContext.accountManager.toggleChatNotifications(accountId, chatId, mute)
    } catch (err: any) {
      Logger.warn(`[IPC] toggleChatNotifications error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:toggle-dialog-pin', async (_event, { accountId, chatId, pinned }) => {
    try {
      return await mainContext.accountManager.toggleDialogPin(accountId, chatId, pinned)
    } catch (err: any) {
      Logger.warn(`[IPC] toggleDialogPin error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:mark-dialog-unread', async (_event, { accountId, chatId, unread }) => {
    try {
      return await mainContext.accountManager.markDialogUnread(accountId, chatId, unread)
    } catch (err: any) {
      Logger.warn(`[IPC] markDialogUnread error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:delete-chat-history', async (_event, { accountId, chatId, revoke }) => {
    try {
      return await mainContext.accountManager.deleteChatHistory(accountId, chatId, revoke)
    } catch (err: any) {
      Logger.warn(`[IPC] deleteChatHistory error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:leave-chat', async (_event, { accountId, chatId }) => {
    try {
      return await mainContext.accountManager.leaveChat(accountId, chatId)
    } catch (err: any) {
      Logger.warn(`[IPC] leaveChat error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:search-public-peers', async (_event, { accountId, query }) => {
    try {
      return await mainContext.accountManager.searchPublicPeers(accountId, query)
    } catch (err: any) {
      Logger.warn(`[IPC] searchPublicPeers error:`, err)
      return []
    }
  })

  registerUniqueIpcHandle('telegram:search-global', async (_event, { accountId, query, filterType, limit, minDate, maxDate, chatTypeScope }) => {
    try {
      return await mainContext.accountManager.searchGlobal(accountId, query, filterType, limit, minDate, maxDate, chatTypeScope)
    } catch (err: any) {
      Logger.warn(`[IPC] searchGlobal error:`, err)
      return []
    }
  })

  registerUniqueIpcHandle('telegram:search-messages', async (_event, { accountId, chatId, query, options }) => {
    try {
      return await mainContext.accountManager.searchMessages(accountId, chatId, query, options)
    } catch (err: any) {
      Logger.warn(`[IPC] searchMessages error:`, err)
      return []
    }
  })

  registerUniqueIpcHandle('telegram:get-historical-messages', async (_event, { accountId, chatId, limit, offsetDate, offsetId }) => {
    try {
      return await mainContext.accountManager.getHistoricalMessages(accountId, chatId, limit, offsetDate, offsetId)
    } catch (err: any) {
      Logger.warn(`[IPC] getHistoricalMessages error:`, err)
      return []
    }
  })

  registerUniqueIpcHandle('telegram:save-draft', async (_event, { accountId, chatId, message, replyToMsgId, entities }) => {
    try {
      return await mainContext.accountManager.saveDraft(accountId, chatId, message, replyToMsgId, entities)
    } catch (err: any) {
      Logger.error(`[IPC] saveDraft error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:clear-draft', async (_event, { accountId, chatId }) => {
    try {
      return await mainContext.accountManager.clearDraft(accountId, chatId)
    } catch (err: any) {
      Logger.error(`[IPC] clearDraft error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:get-all-drafts', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.getAllDrafts(accountId)
    } catch (err: any) {
      Logger.error(`[IPC] getAllDrafts error:`, err)
      return {}
    }
  })

  registerUniqueIpcHandle('telegram:get-saved-dialogs', async (_event, { accountId, limit, parentPeerId }) => {
    try {
      return await mainContext.accountManager.getSavedDialogs(accountId, limit, parentPeerId)
    } catch (err: any) {
      Logger.warn(`[IPC] getSavedDialogs error:`, err)
      return []
    }
  })

  registerUniqueIpcHandle('telegram:get-saved-reaction-tags', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.getSavedReactionTags(accountId)
    } catch (err: any) {
      Logger.warn(`[IPC] getSavedReactionTags error:`, err)
      return []
    }
  })
}
