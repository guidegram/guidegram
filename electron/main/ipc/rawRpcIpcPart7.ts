import { Logger } from '../../telegram/logger'
import { mainContext } from '../context'
import { registerUniqueIpcHandle } from '../ipcRegistry'

export function registerRawRpcIpcPart7(): void {
  registerUniqueIpcHandle('telegram:get-sponsored-peers', async (_event, { accountId, query }) => {
    try {
      return await mainContext.accountManager.getSponsoredPeers(accountId, query)
    } catch (err: any) {
      Logger.warn(`[IPC] getSponsoredPeers error:`, err)
      return []
    }
  })

  registerUniqueIpcHandle('telegram:get-contact-statuses', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.getContactStatuses(accountId)
    } catch (err: any) {
      Logger.warn(`[IPC] getContactStatuses error:`, err)
      return []
    }
  })

  registerUniqueIpcHandle('telegram:import-contact-token', async (_event, { accountId, token }) => {
    try {
      return await mainContext.accountManager.importContactToken(accountId, token)
    } catch (err: any) {
      Logger.warn(`[IPC] importContactToken error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle(
    'telegram:import-no-paid-messages-token',
    async (_event, { accountId, userId, token }) => {
      try {
        return await mainContext.accountManager.importNoPaidMessagesToken(accountId, userId, token)
      } catch (err: any) {
        Logger.warn(`[IPC] importNoPaidMessagesToken error:`, err)
        return null
      }
    }
  )

  registerUniqueIpcHandle('telegram:reset-saved-contacts', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.resetSavedContacts(accountId)
    } catch (err: any) {
      Logger.warn(`[IPC] resetSavedContacts error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:reset-top-peer-rating', async (_event, { accountId, category, peer }) => {
    try {
      return await mainContext.accountManager.resetTopPeerRating(accountId, category, peer)
    } catch (err: any) {
      Logger.warn(`[IPC] resetTopPeerRating error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:resolve-phone', async (_event, { accountId, phone }) => {
    try {
      return await mainContext.accountManager.resolvePhone(accountId, phone)
    } catch (err: any) {
      Logger.warn(`[IPC] resolvePhone error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:resolve-username', async (_event, { accountId, username, referer }) => {
    try {
      return await mainContext.accountManager.resolveUsername(accountId, username, referer)
    } catch (err: any) {
      Logger.warn(`[IPC] resolveUsername error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:search-contacts', async (_event, { accountId, query, limit }) => {
    try {
      return await mainContext.accountManager.searchContacts(accountId, query, limit)
    } catch (err: any) {
      Logger.warn(`[IPC] searchContacts error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:set-blocked', async (_event, { accountId, id, myStoriesFrom }) => {
    try {
      return await mainContext.accountManager.setBlocked(accountId, id, myStoriesFrom)
    } catch (err: any) {
      Logger.warn(`[IPC] setBlocked error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:toggle-top-peers', async (_event, { accountId, enabled }) => {
    try {
      return await mainContext.accountManager.toggleTopPeers(accountId, enabled)
    } catch (err: any) {
      Logger.warn(`[IPC] toggleTopPeers error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:messages:add-chat-user', async (_event, { accountId, chatId, userId, fwdLimit }) => {
    try {
      return await mainContext.accountManager.addChatUser(accountId, chatId, userId, fwdLimit)
    } catch (err: any) {
      Logger.warn('[IPC] addChatUser error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:check-chat-invite', async (_event, { accountId, hash }) => {
    try {
      return await mainContext.accountManager.checkChatInvite(accountId, hash)
    } catch (err: any) {
      Logger.warn('[IPC] checkChatInvite error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:accept-url-auth', async (_event, { accountId, options }) => {
    try {
      return await mainContext.accountManager.acceptUrlAuth(accountId, options)
    } catch (err: any) {
      Logger.warn('[IPC] acceptUrlAuth error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:check-history-import', async (_event, { accountId, importHead }) => {
    try {
      return await mainContext.accountManager.checkHistoryImport(accountId, importHead)
    } catch (err: any) {
      Logger.warn('[IPC] checkHistoryImport error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:append-todo-list', async (_event, { accountId, peerId, msgId, list }) => {
    try {
      return await mainContext.accountManager.appendTodoList(accountId, peerId, msgId, list)
    } catch (err: any) {
      Logger.warn('[IPC] appendTodoList error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:add-poll-answer', async (_event, { accountId, peerId, msgId, answer }) => {
    try {
      return await mainContext.accountManager.addPollAnswer(accountId, peerId, msgId, answer)
    } catch (err: any) {
      Logger.warn('[IPC] addPollAnswer error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:check-history-import-peer', async (_event, { accountId, peerId }) => {
    try {
      return await mainContext.accountManager.checkHistoryImportPeer(accountId, peerId)
    } catch (err: any) {
      Logger.warn('[IPC] checkHistoryImportPeer error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:check-quick-reply-shortcut', async (_event, { accountId, shortcut }) => {
    try {
      return await mainContext.accountManager.checkQuickReplyShortcut(accountId, shortcut)
    } catch (err: any) {
      Logger.warn('[IPC] checkQuickReplyShortcut error:', err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:messages:clear-all-drafts', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.clearAllDrafts(accountId)
    } catch (err: any) {
      Logger.warn('[IPC] clearAllDrafts error:', err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:messages:clear-recent-reactions', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.clearRecentReactions(accountId)
    } catch (err: any) {
      Logger.warn('[IPC] clearRecentReactions error:', err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:messages:clear-recent-stickers', async (_event, { accountId, attached }) => {
    try {
      return await mainContext.accountManager.clearRecentStickers(accountId, attached)
    } catch (err: any) {
      Logger.warn('[IPC] clearRecentStickers error:', err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:messages:create-chat', async (_event, { accountId, userIds, title, ttlPeriod }) => {
    try {
      return await mainContext.accountManager.createChat(accountId, userIds, title, ttlPeriod)
    } catch (err: any) {
      Logger.warn('[IPC] createChat error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:delete-chat', async (_event, { accountId, chatId }) => {
    try {
      return await mainContext.accountManager.deleteChat(accountId, chatId)
    } catch (err: any) {
      Logger.warn('[IPC] deleteChat error:', err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:messages:check-url-auth-match-code', async (_event, { accountId, url, matchCode }) => {
    try {
      return await mainContext.accountManager.checkUrlAuthMatchCode(accountId, url, matchCode)
    } catch (err: any) {
      Logger.warn('[IPC] checkUrlAuthMatchCode error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:compose-message-with-ai', async (_event, { accountId, options }) => {
    try {
      return await mainContext.accountManager.composeMessageWithAI(accountId, options)
    } catch (err: any) {
      Logger.warn('[IPC] composeMessageWithAI error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:compose-rich-message-with-ai', async (_event, { accountId, options }) => {
    try {
      return await mainContext.accountManager.composeRichMessageWithAI(accountId, options)
    } catch (err: any) {
      Logger.warn('[IPC] composeRichMessageWithAI error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:decline-url-auth', async (_event, { accountId, url }) => {
    try {
      return await mainContext.accountManager.declineUrlAuth(accountId, url)
    } catch (err: any) {
      Logger.warn('[IPC] declineUrlAuth error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:delete-chat-user', async (_event, { accountId, chatId, userId, revokeHistory }) => {
    try {
      return await mainContext.accountManager.deleteChatUser(accountId, chatId, userId, revokeHistory)
    } catch (err: any) {
      Logger.warn('[IPC] deleteChatUser error:', err)
      return null
    }
  })
}
