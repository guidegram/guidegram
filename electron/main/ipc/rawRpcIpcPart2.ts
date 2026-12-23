import { Logger } from '../../telegram/logger'
import { mainContext } from '../context'
import { registerUniqueIpcHandle } from '../ipcRegistry'

export function registerRawRpcIpcPart2(): void {
  registerUniqueIpcHandle('telegram:delete-story', async (_event, { accountId, storyId, peerId }) => {
    try {
      return await mainContext.accountManager.deleteStory(accountId, storyId, peerId)
    } catch (err: any) {
      Logger.warn(`[IPC] deleteStory error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:can-send-story', async (_event, { accountId, peerId }) => {
    try {
      return await mainContext.accountManager.canSendStory(accountId, peerId)
    } catch (err: any) {
      Logger.warn(`[IPC] canSendStory error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:set-stories-privacy', async (_event, { accountId, privacy, allowedUserIds }) => {
    try {
      return await mainContext.accountManager.setStoriesPrivacy(accountId, privacy, allowedUserIds)
    } catch (err: any) {
      Logger.warn(`[IPC] setStoriesPrivacy error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:export-story-link', async (_event, { accountId, peerId, storyId }) => {
    try {
      return await mainContext.accountManager.exportStoryLink(accountId, peerId, storyId)
    } catch (err: any) {
      Logger.warn(`[IPC] exportStoryLink error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:toggle-story-pinned', async (_event, { accountId, storyIds, pinned, peerId }) => {
    try {
      return await mainContext.accountManager.toggleStoryPinned(accountId, storyIds, pinned, peerId)
    } catch (err: any) {
      Logger.warn(`[IPC] toggleStoryPinned error:`, err)
      return []
    }
  })

  registerUniqueIpcHandle('telegram:get-story-views-list', async (_event, { accountId, storyId, options }) => {
    try {
      return await mainContext.accountManager.getStoryViewsList(accountId, storyId, options)
    } catch (err: any) {
      Logger.warn(`[IPC] getStoryViewsList error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:activate-story-stealth-mode', async (_event, { accountId, past, future }) => {
    return await mainContext.accountManager.activateStoryStealthMode(accountId, { past, future })
  })

  registerUniqueIpcHandle('telegram:send-story-reaction', async (_event, { accountId, peerId, storyId, reaction }) => {
    return await mainContext.accountManager.sendStoryReaction(accountId, peerId, Number(storyId), reaction)
  })

  registerUniqueIpcHandle('telegram:get-stories-archive', async (_event, { accountId, peerId, offsetId, limit }) => {
    try {
      return await mainContext.accountManager.getStoriesArchive(accountId, peerId, offsetId, limit)
    } catch (err: any) {
      Logger.warn(`[IPC] getStoriesArchive error:`, err)
      return { count: 0, stories: [] }
    }
  })

  registerUniqueIpcHandle('telegram:get-pinned-stories', async (_event, { accountId, peerId, offsetId, limit }) => {
    try {
      return await mainContext.accountManager.getPinnedStories(accountId, peerId, offsetId, limit)
    } catch (err: any) {
      Logger.warn(`[IPC] getPinnedStories error:`, err)
      return { count: 0, stories: [] }
    }
  })

  registerUniqueIpcHandle('telegram:check-chatlist-invite', async (_event, { accountId, slug }) => {
    try {
      return await mainContext.accountManager.checkChatlistInvite(accountId, slug)
    } catch (err: any) {
      Logger.warn(`[IPC] checkChatlistInvite error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:join-chatlist-invite', async (_event, { accountId, slug, peerIds }) => {
    try {
      return await mainContext.accountManager.joinChatlistInvite(accountId, slug, peerIds)
    } catch (err: any) {
      Logger.warn(`[IPC] joinChatlistInvite error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:send-web-view-data', async (_event, { accountId, botPeerId, buttonText, data }) => {
    try {
      return await mainContext.accountManager.sendWebViewData(accountId, botPeerId, buttonText, data)
    } catch (err: any) {
      Logger.warn(`[IPC] sendWebViewData error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:prolong-web-view', async (_event, { accountId, peerId, botId, queryId, silent }) => {
    try {
      return await mainContext.accountManager.prolongWebView(accountId, peerId, botId, queryId, silent)
    } catch (err: any) {
      Logger.warn(`[IPC] prolongWebView error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:get-channel-boost-status', async (_event, { accountId, channelId }) => {
    try {
      return await mainContext.accountManager.getChannelBoostStatus(accountId, channelId)
    } catch (err: any) {
      Logger.warn(`[IPC] getChannelBoostStatus error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:apply-channel-boost', async (_event, { accountId, channelId, slots }) => {
    try {
      return await mainContext.accountManager.applyChannelBoost(accountId, channelId, slots)
    } catch (err: any) {
      Logger.warn(`[IPC] applyChannelBoost error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:get-my-boosts', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.getMyBoosts(accountId)
    } catch (err: any) {
      Logger.warn(`[IPC] getMyBoosts error:`, err)
      return []
    }
  })

  registerUniqueIpcHandle('telegram:get-inline-bot-results', async (_event, { accountId, botUsername, query, offset, peerId }) => {
    try {
      return await mainContext.accountManager.getInlineBotResults(accountId, botUsername, query, offset, peerId)
    } catch (err: any) {
      Logger.warn(`[IPC] getInlineBotResults error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:send-inline-bot-result', async (_event, { accountId, peerId, queryId, resultId, options }) => {
    try {
      return await mainContext.accountManager.sendInlineBotResult(accountId, peerId, queryId, resultId, options)
    } catch (err: any) {
      Logger.warn(`[IPC] sendInlineBotResult error:`, err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:get-game-high-scores', async (_event, { accountId, peerId, messageId, userId }) => {
    try {
      return await mainContext.accountManager.getGameHighScores(accountId, peerId, messageId, userId)
    } catch (err: any) {
      Logger.warn(`[IPC] getGameHighScores error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:set-game-score', async (_event, { accountId, peerId, messageId, score, userId, force, editMessage }) => {
    try {
      return await mainContext.accountManager.setGameScore(accountId, peerId, messageId, score, userId, force, editMessage)
    } catch (err: any) {
      Logger.warn(`[IPC] setGameScore error:`, err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:set-history-ttl', async (_event, { accountId, peerId, period }) => {
    try {
      return await mainContext.accountManager.setHistoryTTL(accountId, peerId, period)
    } catch (err: any) {
      Logger.warn(`[IPC] setHistoryTTL error:`, err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:get-default-history-ttl', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.getDefaultHistoryTTL(accountId)
    } catch (err: any) {
      Logger.warn(`[IPC] getDefaultHistoryTTL error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:set-default-history-ttl', async (_event, { accountId, period }) => {
    try {
      return await mainContext.accountManager.setDefaultHistoryTTL(accountId, period)
    } catch (err: any) {
      Logger.warn(`[IPC] setDefaultHistoryTTL error:`, err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:transcribe-audio', async (_event, { accountId, chatId, messageId }) => {
    try {
      return await mainContext.accountManager.transcribeAudio(accountId, chatId, messageId)
    } catch (err: any) {
      Logger.warn(`[IPC] transcribeAudio error:`, err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:get-quick-replies', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.getQuickReplies(accountId)
    } catch (err: any) {
      Logger.warn(`[IPC] getQuickReplies error:`, err)
      return []
    }
  })

  registerUniqueIpcHandle('telegram:send-quick-reply-messages', async (_event, { accountId, peerId, shortcutId }) => {
    try {
      return await mainContext.accountManager.sendQuickReplyMessages(accountId, peerId, shortcutId)
    } catch (err: any) {
      Logger.warn(`[IPC] sendQuickReplyMessages error:`, err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:edit-quick-reply-shortcut', async (_event, { accountId, shortcutId, shortcut }) => {
    try {
      return await mainContext.accountManager.editQuickReplyShortcut(accountId, shortcutId, shortcut)
    } catch (err: any) {
      Logger.warn(`[IPC] editQuickReplyShortcut error:`, err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:delete-quick-reply-shortcut', async (_event, { accountId, shortcutId }) => {
    try {
      return await mainContext.accountManager.deleteQuickReplyShortcut(accountId, shortcutId)
    } catch (err: any) {
      Logger.warn(`[IPC] deleteQuickReplyShortcut error:`, err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:set-chat-theme', async (_event, { accountId, chatId, emoticon }) => {
    try {
      return await mainContext.accountManager.setChatTheme(accountId, chatId, emoticon)
    } catch (err: any) {
      Logger.warn(`[IPC] setChatTheme error:`, err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:set-chat-wallpaper', async (_event, { accountId, chatId, wallpaperSlug, forBoth }) => {
    try {
      return await mainContext.accountManager.setChatWallPaper(accountId, chatId, wallpaperSlug, forBoth)
    } catch (err: any) {
      Logger.warn(`[IPC] setChatWallPaper error:`, err)
      throw err
    }
  })
}
