import { Logger } from '../../telegram/logger'
import { mainContext } from '../context'
import { registerUniqueIpcHandle } from '../ipcRegistry'
import { idempotencyManager } from '../../idempotency'
import { offlineQueue } from '../../offlineQueue'

export function registerMessagingIpcPart1(): void {
  registerUniqueIpcHandle('telegram:get-messages', async (_event, { accountId, chatId, limit, offsetId, addOffset, savedPeerId }) => {
    try {
      return await mainContext.accountManager.getMessages(accountId, chatId, limit, offsetId, addOffset, savedPeerId)
    } catch (err: any) {
      Logger.error(`[IPC] getMessages failed:`, err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:send-message', async (_event, { accountId, chatId, text, replyToMsgId, options, idempotencyKey }) => {
    try {
      const key = idempotencyKey || idempotencyManager.generateKey('send-message', { accountId, chatId, text, replyToMsgId })
      return await idempotencyManager.execute(key, () =>
        mainContext.accountManager.sendMessage(accountId, chatId, text, replyToMsgId, options)
      )
    } catch (err: any) {
      Logger.error(`[IPC] sendMessage failed:`, err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:edit-message', async (_event, { accountId, chatId, messageId, text }) => {
    try {
      return await mainContext.accountManager.editMessage(accountId, chatId, messageId, text)
    } catch (err: any) {
      Logger.error(`[IPC] editMessage failed:`, err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:pin-message', async (_event, { accountId, chatId, messageId, notify, bothSides }) => {
    try {
      return await mainContext.accountManager.pinMessage(accountId, chatId, messageId, notify, bothSides)
    } catch (err: any) {
      Logger.error(`[IPC] pinMessage failed:`, err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:unpin-message', async (_event, { accountId, chatId, messageId }) => {
    try {
      return await mainContext.accountManager.unpinMessage(accountId, chatId, messageId)
    } catch (err: any) {
      Logger.error(`[IPC] unpinMessage failed:`, err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:get-pinned-messages', async (_event, { accountId, chatId, limit, offsetId }) => {
    try {
      return await mainContext.accountManager.getPinnedMessages(accountId, chatId, limit, offsetId)
    } catch (err: any) {
      Logger.error(`[IPC] getPinnedMessages failed:`, err)
      return { count: 0, messages: [] }
    }
  })

  registerUniqueIpcHandle('telegram:unpin-all-messages', async (_event, { accountId, chatId, topMsgId }) => {
    try {
      return await mainContext.accountManager.unpinAllMessages(accountId, chatId, topMsgId)
    } catch (err: any) {
      Logger.error(`[IPC] unpinAllMessages failed:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:send-typing', async (_event, { accountId, chatId, status }) => {
    try {
      return await mainContext.accountManager.sendTyping(accountId, chatId, status)
    } catch (err: any) {
      Logger.warn(`[IPC] sendTyping failed:`, err)
      return false
    }
  })

  registerUniqueIpcHandle(
    'telegram:forward-messages',
    async (_event, { accountId, fromChatId, toChatId, toChatIds, messageIds, options }) => {
      try {
        const target = toChatIds || toChatId
        return await mainContext.accountManager.forwardMessages(accountId, fromChatId, target, messageIds, options)
      } catch (err: any) {
        Logger.error(`[IPC] forwardMessages failed:`, err)
        throw err
      }
    }
  )

  registerUniqueIpcHandle('telegram:mark-as-read', async (_event, { accountId, chatId, maxId, savedPeerId }) => {
    return mainContext.accountManager.markAsRead(accountId, chatId, maxId, savedPeerId)
  })

  registerUniqueIpcHandle('telegram:mark-all-as-read', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.markAllAsRead(accountId)
    } catch (err: any) {
      Logger.error(`[IPC] markAllAsRead failed:`, err)
      throw err
    }
  })

  registerUniqueIpcHandle(
    'telegram:delete-messages',
    async (_event, { accountId, chatId, messageIds, revoke }) => {
      try {
        return await mainContext.accountManager.deleteMessages(accountId, chatId, messageIds, revoke)
      } catch (err: any) {
        Logger.error(`[IPC] deleteMessages failed:`, err)
        throw err
      }
    }
  )

  registerUniqueIpcHandle('telegram:get-webpage-preview', async (_event, { accountId, message, entities }: { accountId: string; message: string; entities?: any }) => {
    try {
      return await mainContext.accountManager.getWebPagePreview(accountId, message, entities)
    } catch (err: any) {
      Logger.warn('[IPC] telegram:get-webpage-preview error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:get-webpage', async (_event, { accountId, url, hash }: { accountId: string; url: string; hash?: number }) => {
    try {
      return await mainContext.accountManager.getWebPage(accountId, url, hash)
    } catch (err: any) {
      Logger.warn('[IPC] telegram:get-webpage error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:get-instant-view', async (_event, { accountId, url, hash }: { accountId: string; url: string; hash?: number }) => {
    try {
      return await mainContext.accountManager.getInstantView(accountId, url, hash)
    } catch (err: any) {
      Logger.warn('[IPC] telegram:get-instant-view error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:get-scheduled-messages', async (_event, { accountId, chatId }) => {
    try {
      return await mainContext.accountManager.getScheduledMessages(accountId, chatId)
    } catch (err: any) {
      Logger.warn(`[IPC] getScheduledMessages error:`, err)
      return []
    }
  })

  registerUniqueIpcHandle('telegram:send-scheduled-message-now', async (_event, { accountId, chatId, messageId }) => {
    try {
      return await mainContext.accountManager.sendScheduledMessageNow(accountId, chatId, messageId)
    } catch (err: any) {
      Logger.warn(`[IPC] sendScheduledMessageNow error:`, err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:delete-scheduled-messages', async (_event, { accountId, chatId, messageIds }) => {
    try {
      return await mainContext.accountManager.deleteScheduledMessages(accountId, chatId, messageIds)
    } catch (err: any) {
      Logger.warn(`[IPC] deleteScheduledMessages error:`, err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:send-reaction', async (_event, { accountId, chatId, messageId, reactionEmoji, reaction, options, idempotencyKey }) => {
    try {
      const activeReaction = reaction !== undefined ? reaction : reactionEmoji
      const key = idempotencyKey || idempotencyManager.generateKey('send-reaction', { accountId, chatId, messageId, activeReaction })
      return await idempotencyManager.execute(key, () =>
        mainContext.accountManager.sendReaction(accountId, chatId, messageId, activeReaction, options)
      )
    } catch (err: any) {
      Logger.warn(`[IPC] sendReaction error:`, err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:get-message-reactions-list', async (_event, { accountId, chatId, messageId, options }) => {
    try {
      return await mainContext.accountManager.getMessageReactionsList(accountId, chatId, messageId, options)
    } catch (err: any) {
      Logger.warn(`[IPC] getMessageReactionsList error:`, err)
      return { _: 'messages.messageReactionsList', count: 0, reactions: [], users: [] }
    }
  })

  registerUniqueIpcHandle('telegram:get-available-reactions', async (_event, { accountId, hash }) => {
    try {
      return await mainContext.accountManager.getAvailableReactions(accountId, hash)
    } catch (err: any) {
      Logger.warn(`[IPC] getAvailableReactions error:`, err)
      return { _: 'messages.availableReactionsNotModified' }
    }
  })

  registerUniqueIpcHandle('telegram:send-vote', async (_event, { accountId, chatId, messageId, options }) => {
    try {
      return await mainContext.accountManager.sendVote(accountId, chatId, messageId, options)
    } catch (err: any) {
      Logger.warn(`[IPC] sendVote error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:create-poll', async (_event, { accountId, chatId, question, answers, options }) => {
    try {
      return await mainContext.accountManager.createPoll(accountId, chatId, question, answers, options)
    } catch (err: any) {
      Logger.error(`[IPC] createPoll error:`, err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:send-location', async (_event, { accountId, chatId, params }) => {
    try {
      return await mainContext.accountManager.sendLocation(accountId, chatId, params)
    } catch (err: any) {
      Logger.error(`[IPC] sendLocation error:`, err)
      return { success: false, error: err?.message || String(err) }
    }
  })

  registerUniqueIpcHandle('telegram:edit-live-location', async (_event, { accountId, chatId, messageId, params }) => {
    try {
      return await mainContext.accountManager.editLiveLocation(accountId, chatId, messageId, params)
    } catch (err: any) {
      Logger.warn(`[IPC] editLiveLocation error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:stop-live-location', async (_event, { accountId, chatId, messageId }) => {
    try {
      return await mainContext.accountManager.stopLiveLocation(accountId, chatId, messageId)
    } catch (err: any) {
      Logger.warn(`[IPC] stopLiveLocation error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:get-recent-locations', async (_event, { accountId, chatId, limit }) => {
    try {
      return await mainContext.accountManager.getRecentLocations(accountId, chatId, limit)
    } catch (err: any) {
      Logger.warn(`[IPC] getRecentLocations error:`, err)
      return { count: 0, locations: [] }
    }
  })

  offlineQueue.registerHandler('send-message', async (task) => {
    const { accountId, chatId, text, replyToMsgId, options } = task.payload
    return await mainContext.accountManager.sendMessage(accountId, chatId, text, replyToMsgId, options)
  })

  offlineQueue.registerHandler('send-reaction', async (task) => {
    const { accountId, chatId, messageId, reactionEmoji } = task.payload
    return await mainContext.accountManager.sendReaction(accountId, chatId, messageId, reactionEmoji)
  })

  registerUniqueIpcHandle('telegram:get-offline-stats', () => {
    return offlineQueue.getStats()
  })

  registerUniqueIpcHandle('telegram:get-dead-letters', () => {
    return offlineQueue.getDeadLetters()
  })
}
