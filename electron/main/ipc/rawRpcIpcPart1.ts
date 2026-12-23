import { dialog } from 'electron'
import { Logger } from '../../telegram/logger'
import { mainContext } from '../context'
import { registerUniqueIpcHandle } from '../ipcRegistry'

export function registerRawRpcIpcPart1(): void {
  registerUniqueIpcHandle('telegram:invoke-mtproto-rpc', async (_event, { accountId, method, params }) => {
    try {
      return await mainContext.accountManager.invokeMtprotoRpc(accountId, method, params)
    } catch (err: any) {
      Logger.warn(`[IPC] invokeMtprotoRpc error (${method}):`, err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:get-all-mtproto-methods', async () => {
    return mainContext.accountManager.getAllMtprotoMethods()
  })

  registerUniqueIpcHandle('telegram:translate-message', async (_event, { accountId, chatId, messageId, toLang }) => {
    try {
      return await mainContext.accountManager.translateMessage(accountId, chatId, messageId, toLang)
    } catch (err: any) {
      Logger.warn(`[IPC] translateMessage error:`, err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:get-cloud-folders', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.getCloudFolders(accountId)
    } catch (err: any) {
      Logger.warn(`[IPC] getCloudFolders error:`, err)
      return []
    }
  })

  registerUniqueIpcHandle('telegram:update-dialog-filter', async (_event, { accountId, id, filterData }) => {
    try {
      return await mainContext.accountManager.updateDialogFilter(accountId, id, filterData)
    } catch (err: any) {
      Logger.warn(`[IPC] updateDialogFilter error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:update-dialog-filters-order', async (_event, { accountId, order }) => {
    try {
      return await mainContext.accountManager.updateDialogFiltersOrder(accountId, order)
    } catch (err: any) {
      Logger.warn(`[IPC] updateDialogFiltersOrder error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:get-suggested-dialog-filters', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.getSuggestedDialogFilters(accountId)
    } catch (err: any) {
      Logger.warn(`[IPC] getSuggestedDialogFilters error:`, err)
      return []
    }
  })

  registerUniqueIpcHandle('telegram:toggle-folder-pin', async (_event, { accountId, folderId, chatId, pinned }) => {
    try {
      return await mainContext.accountManager.toggleFolderPin(accountId, folderId, chatId, pinned)
    } catch (err: any) {
      Logger.warn(`[IPC] toggleFolderPin error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:get-folder-peer-dialogs', async (_event, { accountId, peerIds }) => {
    try {
      return await mainContext.accountManager.getFolderPeerDialogs(accountId, peerIds)
    } catch (err: any) {
      Logger.warn(`[IPC] getFolderPeerDialogs error:`, err)
      return []
    }
  })

  registerUniqueIpcHandle('telegram:get-installed-stickers', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.getInstalledStickerSets(accountId)
    } catch (err: any) {
      Logger.warn(`[IPC] getInstalledStickerSets error:`, err)
      return []
    }
  })

  registerUniqueIpcHandle('telegram:get-stickerset', async (_event, { accountId, setId, accessHash }) => {
    try {
      return await mainContext.accountManager.getStickerSet(accountId, setId, accessHash)
    } catch (err: any) {
      Logger.warn(`[IPC] getStickerSet error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:install-stickerset', async (_event, { accountId, setId, accessHash, archived }) => {
    try {
      return await mainContext.accountManager.installStickerSet(accountId, setId, accessHash, archived)
    } catch (err: any) {
      Logger.warn(`[IPC] installStickerSet error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:uninstall-stickerset', async (_event, { accountId, setId, accessHash }) => {
    try {
      return await mainContext.accountManager.uninstallStickerSet(accountId, setId, accessHash)
    } catch (err: any) {
      Logger.warn(`[IPC] uninstallStickerSet error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:check-sticker-short-name', async (_event, { accountId, shortName }) => {
    try {
      return await mainContext.accountManager.checkStickerShortName(accountId, shortName)
    } catch (err: any) {
      Logger.warn(`[IPC] checkStickerShortName error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:suggest-sticker-short-name', async (_event, { accountId, title }) => {
    try {
      return await mainContext.accountManager.suggestStickerShortName(accountId, title)
    } catch (err: any) {
      Logger.warn(`[IPC] suggestStickerShortName error:`, err)
      return ''
    }
  })

  registerUniqueIpcHandle('telegram:rename-stickerset', async (_event, { accountId, setId, accessHash, title }) => {
    try {
      return await mainContext.accountManager.renameStickerSet(accountId, setId, accessHash, title)
    } catch (err: any) {
      Logger.warn(`[IPC] renameStickerSet error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:delete-stickerset', async (_event, { accountId, setId, accessHash }) => {
    try {
      return await mainContext.accountManager.deleteStickerSet(accountId, setId, accessHash)
    } catch (err: any) {
      Logger.warn(`[IPC] deleteStickerSet error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:remove-sticker-from-set', async (_event, { accountId, docId, accessHash, fileReferenceHex }) => {
    try {
      return await mainContext.accountManager.removeStickerFromSet(accountId, docId, accessHash, fileReferenceHex)
    } catch (err: any) {
      Logger.warn(`[IPC] removeStickerFromSet error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:change-sticker-position', async (_event, { accountId, docId, accessHash, position, fileReferenceHex }) => {
    try {
      return await mainContext.accountManager.changeStickerPosition(accountId, docId, accessHash, position, fileReferenceHex)
    } catch (err: any) {
      Logger.warn(`[IPC] changeStickerPosition error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:send-sticker', async (_event, { accountId, chatId, documentId, accessHash, fileRef, replyToMsgId }) => {
    try {
      return await mainContext.accountManager.sendSticker(accountId, chatId, documentId, accessHash, fileRef, replyToMsgId)
    } catch (err: any) {
      Logger.warn(`[IPC] sendSticker error:`, err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:get-sticker-data', async (_event, { accountId, documentId, accessHash, fileRef }) => {
    try {
      return await mainContext.accountManager.getStickerData(accountId, documentId, accessHash, fileRef)
    } catch (err: any) {
      return null
    }
  })

  registerUniqueIpcHandle('telegram:get-installed-emojis', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.getInstalledEmojiSets(accountId)
    } catch (err: any) {
      Logger.warn(`[IPC] getInstalledEmojiSets error:`, err)
      return []
    }
  })

  registerUniqueIpcHandle('telegram:get-recent-stickers', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.getRecentStickers(accountId)
    } catch (err: any) {
      Logger.warn(`[IPC] getRecentStickers error:`, err)
      return []
    }
  })

  registerUniqueIpcHandle('telegram:get-saved-gifs', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.getSavedGifs(accountId)
    } catch (err: any) {
      Logger.warn(`[IPC] getSavedGifs error:`, err)
      return []
    }
  })

  registerUniqueIpcHandle('telegram:send-saved-gif', async (_event, { accountId, chatId, documentId, accessHash, fileRef, replyToMsgId }) => {
    try {
      return await mainContext.accountManager.sendSavedGif(accountId, chatId, documentId, accessHash, fileRef, replyToMsgId)
    } catch (err: any) {
      Logger.warn(`[IPC] sendSavedGif error:`, err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:get-all-stories', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.getAllStories(accountId)
    } catch (err: any) {
      Logger.warn(`[IPC] getAllStories error:`, err)
      return { peers: [], totalCount: 0, hasMore: false }
    }
  })

  registerUniqueIpcHandle('telegram:get-peer-stories', async (_event, { accountId, peerId }) => {
    try {
      return await mainContext.accountManager.getPeerStories(accountId, peerId)
    } catch (err: any) {
      Logger.warn(`[IPC] getPeerStories error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:get-story-media', async (_event, { accountId, peerId, storyId }) => {
    try {
      return await mainContext.accountManager.getStoryMedia(accountId, peerId, storyId)
    } catch (err: any) {
      Logger.warn(`[IPC] getStoryMedia error:`, err)
      return { error: err?.message || 'Failed to load story media.' }
    }
  })

  registerUniqueIpcHandle('telegram:read-stories', async (_event, { accountId, peerId, maxId }) => {
    try {
      return await mainContext.accountManager.readStories(accountId, peerId, maxId)
    } catch (err: any) {
      Logger.warn(`[IPC] readStories error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:send-story', async (_event, { accountId, filePath, options }) => {
    try {
      return await mainContext.accountManager.sendStory(accountId, filePath, options)
    } catch (err: any) {
      Logger.warn(`[IPC] sendStory error:`, err)
      throw err
    }
  })
}
