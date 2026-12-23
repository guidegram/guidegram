import { Logger } from '../../telegram/logger'
import { mainContext } from '../context'
import { registerUniqueIpcHandle } from '../ipcRegistry'

export function registerRawRpcIpcPart14(): void {
  registerUniqueIpcHandle('telegram:messages:send-message-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.sendMessageRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] sendMessageRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:send-multi-media-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.sendMultiMediaRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] sendMultiMediaRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:send-paid-reaction-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.sendPaidReactionRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] sendPaidReactionRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:send-quick-reply-messages-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.sendQuickReplyMessagesRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] sendQuickReplyMessagesRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:send-reaction-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.sendReactionRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] sendReactionRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:send-scheduled-messages-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.sendScheduledMessagesRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] sendScheduledMessagesRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:send-screenshot-notification-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.sendScreenshotNotificationRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] sendScreenshotNotificationRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:send-vote-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.sendVoteRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] sendVoteRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:send-web-view-data-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.sendWebViewDataRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] sendWebViewDataRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:send-web-view-result-message-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.sendWebViewResultMessageRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] sendWebViewResultMessageRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:set-bot-callback-answer-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.setBotCallbackAnswerRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] setBotCallbackAnswerRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:set-bot-guest-chat-result-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.setBotGuestChatResultRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] setBotGuestChatResultRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:set-bot-precheckout-results-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.setBotPrecheckoutResultsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] setBotPrecheckoutResultsRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:set-bot-shipping-results-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.setBotShippingResultsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] setBotShippingResultsRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:set-chat-available-reactions-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.setChatAvailableReactionsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] setChatAvailableReactionsRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:set-chat-theme-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.setChatThemeRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] setChatThemeRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:set-chat-wall-paper-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.setChatWallPaperRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] setChatWallPaperRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:set-default-history-ttl-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.setDefaultHistoryTTLRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] setDefaultHistoryTTLRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:set-default-reaction-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.setDefaultReactionRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] setDefaultReactionRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:set-encrypted-typing-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.setEncryptedTypingRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] setEncryptedTypingRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:set-game-score-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.setGameScoreRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] setGameScoreRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:set-history-ttl-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.setHistoryTTLRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] setHistoryTTLRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:set-inline-bot-results-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.setInlineBotResultsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] setInlineBotResultsRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:set-inline-game-score-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.setInlineGameScoreRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] setInlineGameScoreRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:set-share-theme-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.setShareThemeRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] setShareThemeRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:set-typing-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.setTypingRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] setTypingRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:start-bot-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.startBotRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] startBotRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:start-history-import-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.startHistoryImportRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] startHistoryImportRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:summarize-text-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.summarizeTextRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] summarizeTextRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:toggle-bot-in-attach-menu-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.toggleBotInAttachMenuRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] toggleBotInAttachMenuRaw error:', err)
      return null
    }
  })
}
