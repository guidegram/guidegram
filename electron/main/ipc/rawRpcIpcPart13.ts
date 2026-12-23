import { app } from 'electron'
import { Logger } from '../../telegram/logger'
import { mainContext } from '../context'
import { registerUniqueIpcHandle } from '../ipcRegistry'

export function registerRawRpcIpcPart13(): void {
  registerUniqueIpcHandle('telegram:messages:report-music-listen-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.reportMusicListenRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] reportMusicListenRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:report-reaction-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.reportReactionRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] reportReactionRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:report-read-metrics-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.reportReadMetricsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] reportReadMetricsRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:report-spam-raw', async (_event, { accountId, peerId }) => {
    try {
      return await mainContext.accountManager.reportSpamRaw(accountId, peerId)
    } catch (err: any) {
      Logger.warn('[IPC] reportSpamRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:report-sponsored-message-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.reportSponsoredMessageRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] reportSponsoredMessageRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:request-app-web-view-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.requestAppWebViewRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] requestAppWebViewRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:request-chat-join-web-view-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.requestChatJoinWebViewRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] requestChatJoinWebViewRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:request-encryption-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.requestEncryptionRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] requestEncryptionRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:request-main-web-view-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.requestMainWebViewRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] requestMainWebViewRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:request-simple-web-view-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.requestSimpleWebViewRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] requestSimpleWebViewRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:request-url-auth-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.requestUrlAuthRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] requestUrlAuthRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:request-web-view-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.requestWebViewRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] requestWebViewRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:save-default-send-as-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.saveDefaultSendAsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] saveDefaultSendAsRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:save-draft-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.saveDraftRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] saveDraftRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:save-gif-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.saveGifRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] saveGifRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:save-prepared-inline-message-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.savePreparedInlineMessageRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] savePreparedInlineMessageRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:save-recent-sticker-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.saveRecentStickerRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] saveRecentStickerRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:search-messages-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.searchMessagesRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] searchMessagesRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:search-custom-emoji-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.searchCustomEmojiRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] searchCustomEmojiRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:search-emoji-sticker-sets-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.searchEmojiStickerSetsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] searchEmojiStickerSetsRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:search-global-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.searchGlobalRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] searchGlobalRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:search-sent-media-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.searchSentMediaRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] searchSentMediaRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:search-sticker-sets-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.searchStickerSetsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] searchStickerSetsRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:search-stickers-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.searchStickersRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] searchStickersRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:send-bot-requested-peer-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.sendBotRequestedPeerRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] sendBotRequestedPeerRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:send-encrypted-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.sendEncryptedRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] sendEncryptedRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:send-encrypted-file-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.sendEncryptedFileRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] sendEncryptedFileRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:send-encrypted-service-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.sendEncryptedServiceRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] sendEncryptedServiceRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:send-inline-bot-result-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.sendInlineBotResultRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] sendInlineBotResultRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:send-media-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.sendMediaRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] sendMediaRaw error:', err)
      return null
    }
  })
}
