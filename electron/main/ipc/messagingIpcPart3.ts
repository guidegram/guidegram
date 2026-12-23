import { Logger } from '../../telegram/logger'
import { mainContext } from '../context'
import { registerUniqueIpcHandle } from '../ipcRegistry'

export function registerMessagingIpcPart3(): void {
  registerUniqueIpcHandle('telegram:send-encrypted-file', async (_event, { accountId, chatId, accessHash, dataHex, fileInput, silent }) => {
    try {
      return await mainContext.accountManager.sendEncryptedFile(accountId, chatId, accessHash, dataHex, fileInput, silent)
    } catch (err: any) {
      Logger.warn(`[IPC] sendEncryptedFile error:`, err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:messaging-get-history', async (_event, { accountId, peerId, offsetId, offsetDate, addOffset, limit, maxId, minId, hash }) => {
    try {
      return await mainContext.accountManager.messagingGetHistory(accountId, peerId, offsetId, offsetDate, addOffset, limit, maxId, minId, hash)
    } catch (err: any) {
      Logger.warn(`[IPC] messagingGetHistory error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messaging-search-global', async (_event, { accountId, q, filter, minDate, maxDate, offsetRate, offsetId, limit }) => {
    try {
      return await mainContext.accountManager.messagingSearchGlobal(accountId, q, filter, minDate, maxDate, offsetRate, offsetId, limit)
    } catch (err: any) {
      Logger.warn(`[IPC] messagingSearchGlobal error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messaging-send-reaction', async (_event, { accountId, peerId, msgId, reaction, big, addToRecent }) => {
    try {
      return await mainContext.accountManager.messagingSendReaction(accountId, peerId, msgId, reaction, big, addToRecent)
    } catch (err: any) {
      Logger.warn(`[IPC] messagingSendReaction error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messaging-stories-get-peer-stories', async (_event, { accountId, peerId }) => {
    try {
      return await mainContext.accountManager.messagingStoriesGetPeerStories(accountId, peerId)
    } catch (err: any) {
      Logger.warn(`[IPC] messagingStoriesGetPeerStories error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messaging-stories-send-story', async (_event, { accountId, peerId, media, privacyRules, caption }) => {
    try {
      return await mainContext.accountManager.messagingStoriesSendStory(accountId, peerId, media, privacyRules, caption)
    } catch (err: any) {
      Logger.warn(`[IPC] messagingStoriesSendStory error:`, err)
      return null
    }
  })
}
