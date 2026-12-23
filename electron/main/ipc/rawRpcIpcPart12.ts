import { dialog } from 'electron'
import { Logger } from '../../telegram/logger'
import { mainContext } from '../context'
import { registerUniqueIpcHandle } from '../ipcRegistry'

export function registerRawRpcIpcPart12(): void {
  registerUniqueIpcHandle('telegram:messages:get-web-page-preview', async (_event, { accountId, message, entities }) => {
    try {
      return await mainContext.accountManager.getWebPagePreviewRaw(accountId, message, entities)
    } catch (err: any) {
      Logger.warn('[IPC] getWebPagePreview error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:hide-all-chat-join-requests', async (_event, { accountId, approved, peerId, link }) => {
    try {
      return await mainContext.accountManager.hideAllChatJoinRequestsRaw(accountId, approved, peerId, link)
    } catch (err: any) {
      Logger.warn('[IPC] hideAllChatJoinRequests error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:hide-chat-join-request', async (_event, { accountId, approved, peerId, userIdId }) => {
    try {
      return await mainContext.accountManager.hideChatJoinRequestRaw(accountId, approved, peerId, userIdId)
    } catch (err: any) {
      Logger.warn('[IPC] hideChatJoinRequest error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:import-chat-invite', async (_event, { accountId, hash }) => {
    try {
      return await mainContext.accountManager.importChatInvite(accountId, hash)
    } catch (err: any) {
      Logger.warn('[IPC] importChatInvite error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:init-history-import', async (_event, { accountId, peerId, file, mediaCount }) => {
    try {
      return await mainContext.accountManager.initHistoryImport(accountId, peerId, file, mediaCount)
    } catch (err: any) {
      Logger.warn('[IPC] initHistoryImport error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:install-sticker-set', async (_event, { accountId, stickerset, archived }) => {
    try {
      return await mainContext.accountManager.installStickerSetRaw(accountId, stickerset, archived)
    } catch (err: any) {
      Logger.warn('[IPC] installStickerSet error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:hide-peer-settings-bar', async (_event, { accountId, peerId }) => {
    try {
      return await mainContext.accountManager.hidePeerSettingsBar(accountId, peerId)
    } catch (err: any) {
      Logger.warn('[IPC] hidePeerSettingsBar error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:mark-dialog-unread-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.markDialogUnreadRaw(accountId, params)
    } catch (err: any) {
      Logger.warn('[IPC] markDialogUnreadRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:migrate-chat', async (_event, { accountId, chatId }) => {
    try {
      return await mainContext.accountManager.migrateChatRaw(accountId, chatId)
    } catch (err: any) {
      Logger.warn('[IPC] migrateChat error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:prolong-web-view', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.prolongWebViewRaw(accountId, params)
    } catch (err: any) {
      Logger.warn('[IPC] prolongWebView error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:rate-transcribed-audio', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.rateTranscribedAudioRaw(accountId, params)
    } catch (err: any) {
      Logger.warn('[IPC] rateTranscribedAudio error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:read-discussion', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.readDiscussionRaw(accountId, params)
    } catch (err: any) {
      Logger.warn('[IPC] readDiscussion error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:read-encrypted-history', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.readEncryptedHistoryRaw(accountId, params)
    } catch (err: any) {
      Logger.warn('[IPC] readEncryptedHistory error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:read-featured-stickers', async (_event, { accountId, id }) => {
    try {
      return await mainContext.accountManager.readFeaturedStickersRaw(accountId, id)
    } catch (err: any) {
      Logger.warn('[IPC] readFeaturedStickers error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:read-history-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.readHistoryRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] readHistoryRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:read-mentions-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.readMentionsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] readMentionsRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:read-message-contents-raw', async (_event, { accountId, id }) => {
    try {
      return await mainContext.accountManager.readMessageContentsRaw(accountId, id)
    } catch (err: any) {
      Logger.warn('[IPC] readMessageContentsRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:read-poll-votes-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.readPollVotesRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] readPollVotesRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:read-reactions-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.readReactionsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] readReactionsRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:read-saved-history-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.readSavedHistoryRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] readSavedHistoryRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:received-messages-raw', async (_event, { accountId, maxId }) => {
    try {
      return await mainContext.accountManager.receivedMessagesRaw(accountId, maxId)
    } catch (err: any) {
      Logger.warn('[IPC] receivedMessagesRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:received-queue-raw', async (_event, { accountId, maxQts }) => {
    try {
      return await mainContext.accountManager.receivedQueueRaw(accountId, maxQts)
    } catch (err: any) {
      Logger.warn('[IPC] receivedQueueRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:reorder-pinned-dialogs-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.reorderPinnedDialogsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] reorderPinnedDialogsRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:reorder-pinned-forum-topics-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.reorderPinnedForumTopicsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] reorderPinnedForumTopicsRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:reorder-pinned-saved-dialogs-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.reorderPinnedSavedDialogsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] reorderPinnedSavedDialogsRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:reorder-quick-replies-raw', async (_event, { accountId, order }) => {
    try {
      return await mainContext.accountManager.reorderQuickRepliesRaw(accountId, order)
    } catch (err: any) {
      Logger.warn('[IPC] reorderQuickRepliesRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:reorder-sticker-sets-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.reorderStickerSetsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] reorderStickerSetsRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:report-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.reportRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] reportRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:report-encrypted-spam-raw', async (_event, { accountId, peer }) => {
    try {
      return await mainContext.accountManager.reportEncryptedSpamRaw(accountId, peer)
    } catch (err: any) {
      Logger.warn('[IPC] reportEncryptedSpamRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:report-messages-delivery-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.reportMessagesDeliveryRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] reportMessagesDeliveryRaw error:', err)
      return null
    }
  })
}
