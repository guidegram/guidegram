import { Logger } from '../../telegram/logger'
import { mainContext } from '../context'
import { registerUniqueIpcHandle } from '../ipcRegistry'

export function registerRawRpcIpcPart10(): void {
  registerUniqueIpcHandle('telegram:messages:get-fact-check', async (_event, { accountId, peerId, msgId }) => {
    try {
      return await mainContext.accountManager.getFactCheck(accountId, peerId, msgId)
    } catch (err: any) {
      Logger.warn('[IPC] getFactCheck error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-faved-stickers', async (_event, { accountId, hash }) => {
    try {
      return await mainContext.accountManager.getFavedStickers(accountId, hash)
    } catch (err: any) {
      Logger.warn('[IPC] getFavedStickers error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-featured-emoji-stickers', async (_event, { accountId, hash }) => {
    try {
      return await mainContext.accountManager.getFeaturedEmojiStickers(accountId, hash)
    } catch (err: any) {
      Logger.warn('[IPC] getFeaturedEmojiStickers error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-featured-stickers', async (_event, { accountId, hash }) => {
    try {
      return await mainContext.accountManager.getFeaturedStickers(accountId, hash)
    } catch (err: any) {
      Logger.warn('[IPC] getFeaturedStickers error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-forum-topics', async (_event, { accountId, peerId, q, offsetDate, offsetId, offsetTopic, limit }) => {
    try {
      return await mainContext.accountManager.getForumTopicsRaw(accountId, peerId, q, offsetDate, offsetId, offsetTopic, limit)
    } catch (err: any) {
      Logger.warn('[IPC] getForumTopics error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-forum-topics-by-id', async (_event, { accountId, peerId, topics }) => {
    try {
      return await mainContext.accountManager.getForumTopicsByID(accountId, peerId, topics)
    } catch (err: any) {
      Logger.warn('[IPC] getForumTopicsByID error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-full-chat', async (_event, { accountId, chatId }) => {
    try {
      return await mainContext.accountManager.getFullChat(accountId, chatId)
    } catch (err: any) {
      Logger.warn('[IPC] getFullChat error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-future-chat-creator-after-leave', async (_event, { accountId, peerId }) => {
    try {
      return await mainContext.accountManager.getFutureChatCreatorAfterLeave(accountId, peerId)
    } catch (err: any) {
      Logger.warn('[IPC] getFutureChatCreatorAfterLeave error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-game-high-scores', async (_event, { accountId, peerId, id, userIdId }) => {
    try {
      return await mainContext.accountManager.getGameHighScoresRaw(accountId, peerId, id, userIdId)
    } catch (err: any) {
      Logger.warn('[IPC] getGameHighScores error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-history', async (_event, { accountId, peerId, offsetId, offsetDate, addOffset, limit, maxId, minId, hash }) => {
    try {
      return await mainContext.accountManager.getHistoryRaw(accountId, peerId, offsetId, offsetDate, addOffset, limit, maxId, minId, hash)
    } catch (err: any) {
      Logger.warn('[IPC] getHistory error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-inline-bot-results', async (_event, { accountId, botId, peerId, geoPoint, query, offset }) => {
    try {
      return await mainContext.accountManager.getInlineBotResultsRaw(accountId, botId, peerId, geoPoint, query, offset)
    } catch (err: any) {
      Logger.warn('[IPC] getInlineBotResults error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-inline-game-high-scores', async (_event, { accountId, id, userIdId }) => {
    try {
      return await mainContext.accountManager.getInlineGameHighScores(accountId, id, userIdId)
    } catch (err: any) {
      Logger.warn('[IPC] getInlineGameHighScores error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-mask-stickers', async (_event, { accountId, hash }) => {
    try {
      return await mainContext.accountManager.getMaskStickers(accountId, hash)
    } catch (err: any) {
      Logger.warn('[IPC] getMaskStickers error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-message-edit-data', async (_event, { accountId, peerId, id }) => {
    try {
      return await mainContext.accountManager.getMessageEditData(accountId, peerId, id)
    } catch (err: any) {
      Logger.warn('[IPC] getMessageEditData error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-message-reactions-list', async (_event, { accountId, peerId, id, reaction, offset, limit }) => {
    try {
      return await mainContext.accountManager.getMessageReactionsListRaw(accountId, peerId, id, reaction, offset, limit)
    } catch (err: any) {
      Logger.warn('[IPC] getMessageReactionsList error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-message-read-participants', async (_event, { accountId, peerId, msgId }) => {
    try {
      return await mainContext.accountManager.getMessageReadParticipants(accountId, peerId, msgId)
    } catch (err: any) {
      Logger.warn('[IPC] getMessageReadParticipants error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-messages', async (_event, { accountId, id }) => {
    try {
      return await mainContext.accountManager.getMessagesRaw(accountId, id)
    } catch (err: any) {
      Logger.warn('[IPC] getMessages error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-messages-reactions', async (_event, { accountId, peerId, id }) => {
    try {
      return await mainContext.accountManager.getMessagesReactions(accountId, peerId, id)
    } catch (err: any) {
      Logger.warn('[IPC] getMessagesReactions error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-messages-views', async (_event, { accountId, peerId, id, increment }) => {
    try {
      return await mainContext.accountManager.getMessagesViews(accountId, peerId, id, increment)
    } catch (err: any) {
      Logger.warn('[IPC] getMessagesViews error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-my-stickers', async (_event, { accountId, offsetId, limit }) => {
    try {
      return await mainContext.accountManager.getMyStickers(accountId, offsetId, limit)
    } catch (err: any) {
      Logger.warn('[IPC] getMyStickers error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-old-featured-stickers', async (_event, { accountId, offset, limit, hash }) => {
    try {
      return await mainContext.accountManager.getOldFeaturedStickers(accountId, offset, limit, hash)
    } catch (err: any) {
      Logger.warn('[IPC] getOldFeaturedStickers error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-onlines', async (_event, { accountId, peerId }) => {
    try {
      return await mainContext.accountManager.getOnlines(accountId, peerId)
    } catch (err: any) {
      Logger.warn('[IPC] getOnlines error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-outbox-read-date', async (_event, { accountId, peerId, msgId }) => {
    try {
      return await mainContext.accountManager.getOutboxReadDate(accountId, peerId, msgId)
    } catch (err: any) {
      Logger.warn('[IPC] getOutboxReadDate error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-paid-reaction-privacy', async (_event, { accountId, params }) => {
    try {
      return await mainContext.accountManager.getPaidReactionPrivacy(accountId, params)
    } catch (err: any) {
      Logger.warn('[IPC] getPaidReactionPrivacy error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-peer-dialogs', async (_event, { accountId, peers }) => {
    try {
      return await mainContext.accountManager.getPeerDialogs(accountId, peers)
    } catch (err: any) {
      Logger.warn('[IPC] getPeerDialogs error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-peer-settings', async (_event, { accountId, peerId }) => {
    try {
      return await mainContext.accountManager.getPeerSettings(accountId, peerId)
    } catch (err: any) {
      Logger.warn('[IPC] getPeerSettings error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-personal-channel-history', async (_event, { accountId, userIdId, limit, maxId, minId, hash }) => {
    try {
      return await mainContext.accountManager.getPersonalChannelHistory(accountId, userIdId, limit, maxId, minId, hash)
    } catch (err: any) {
      Logger.warn('[IPC] getPersonalChannelHistory error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-pinned-dialogs', async (_event, { accountId, folderId }) => {
    try {
      return await mainContext.accountManager.getPinnedDialogs(accountId, folderId)
    } catch (err: any) {
      Logger.warn('[IPC] getPinnedDialogs error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-pinned-saved-dialogs', async (_event, { accountId, params }) => {
    try {
      return await mainContext.accountManager.getPinnedSavedDialogs(accountId, params)
    } catch (err: any) {
      Logger.warn('[IPC] getPinnedSavedDialogs error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-poll-results', async (_event, { accountId, peerId, msgId, pollHash }) => {
    try {
      return await mainContext.accountManager.getPollResults(accountId, peerId, msgId, pollHash)
    } catch (err: any) {
      Logger.warn('[IPC] getPollResults error:', err)
      return null
    }
  })
}
