import { dialog } from 'electron'
import { Logger } from '../../telegram/logger'
import { mainContext } from '../context'
import { registerUniqueIpcHandle } from '../ipcRegistry'

export function registerRawRpcIpcPart11(): void {
  registerUniqueIpcHandle('telegram:messages:get-poll-votes', async (_event, { accountId, peerId, id, option, offset, limit }) => {
    try {
      return await mainContext.accountManager.getPollVotes(accountId, peerId, id, option, offset, limit)
    } catch (err: any) {
      Logger.warn('[IPC] getPollVotes error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-prepared-inline-message', async (_event, { accountId, botId, id }) => {
    try {
      return await mainContext.accountManager.getPreparedInlineMessage(accountId, botId, id)
    } catch (err: any) {
      Logger.warn('[IPC] getPreparedInlineMessage error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-quick-replies', async (_event, { accountId, hash }) => {
    try {
      return await mainContext.accountManager.getQuickRepliesRaw(accountId, hash)
    } catch (err: any) {
      Logger.warn('[IPC] getQuickReplies error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-quick-reply-messages', async (_event, { accountId, shortcutId, id, hash }) => {
    try {
      return await mainContext.accountManager.getQuickReplyMessages(accountId, shortcutId, id, hash)
    } catch (err: any) {
      Logger.warn('[IPC] getQuickReplyMessages error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-recent-locations', async (_event, { accountId, peerId, limit, hash }) => {
    try {
      return await mainContext.accountManager.getRecentLocationsRaw(accountId, peerId, limit, hash)
    } catch (err: any) {
      Logger.warn('[IPC] getRecentLocations error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-recent-reactions', async (_event, { accountId, limit, hash }) => {
    try {
      return await mainContext.accountManager.getRecentReactions(accountId, limit, hash)
    } catch (err: any) {
      Logger.warn('[IPC] getRecentReactions error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-recent-stickers', async (_event, { accountId, attached, hash }) => {
    try {
      return await mainContext.accountManager.getRecentStickersRaw(accountId, attached, hash)
    } catch (err: any) {
      Logger.warn('[IPC] getRecentStickers error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-replies', async (_event, { accountId, peerId, msgId, offsetId, offsetDate, addOffset, limit, maxId, minId, hash }) => {
    try {
      return await mainContext.accountManager.getReplies(accountId, peerId, msgId, offsetId, offsetDate, addOffset, limit, maxId, minId, hash)
    } catch (err: any) {
      Logger.warn('[IPC] getReplies error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-rich-message', async (_event, { accountId, peerId, id }) => {
    try {
      return await mainContext.accountManager.getRichMessage(accountId, peerId, id)
    } catch (err: any) {
      Logger.warn('[IPC] getRichMessage error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-saved-dialogs', async (_event, { accountId, excludePinned, parentPeerId, offsetDate, offsetId, offsetPeerId, limit, hash }) => {
    try {
      return await mainContext.accountManager.getSavedDialogsRaw(accountId, excludePinned, parentPeerId, offsetDate, offsetId, offsetPeerId, limit, hash)
    } catch (err: any) {
      Logger.warn('[IPC] getSavedDialogs error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-saved-dialogs-by-id', async (_event, { accountId, parentPeerId, ids }) => {
    try {
      return await mainContext.accountManager.getSavedDialogsByID(accountId, parentPeerId, ids)
    } catch (err: any) {
      Logger.warn('[IPC] getSavedDialogsByID error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-saved-gifs', async (_event, { accountId, hash }) => {
    try {
      return await mainContext.accountManager.getSavedGifsRaw(accountId, hash)
    } catch (err: any) {
      Logger.warn('[IPC] getSavedGifs error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-saved-history', async (_event, { accountId, parentPeerId, peerId, offsetId, offsetDate, addOffset, limit, maxId, minId, hash }) => {
    try {
      return await mainContext.accountManager.getSavedHistory(accountId, parentPeerId, peerId, offsetId, offsetDate, addOffset, limit, maxId, minId, hash)
    } catch (err: any) {
      Logger.warn('[IPC] getSavedHistory error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-saved-reaction-tags', async (_event, { accountId, peerId, hash }) => {
    try {
      return await mainContext.accountManager.getSavedReactionTagsRaw(accountId, peerId, hash)
    } catch (err: any) {
      Logger.warn('[IPC] getSavedReactionTags error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-scheduled-history', async (_event, { accountId, peerId, hash }) => {
    try {
      return await mainContext.accountManager.getScheduledHistory(accountId, peerId, hash)
    } catch (err: any) {
      Logger.warn('[IPC] getScheduledHistory error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-scheduled-messages', async (_event, { accountId, peerId, id }) => {
    try {
      return await mainContext.accountManager.getScheduledMessagesRaw(accountId, peerId, id)
    } catch (err: any) {
      Logger.warn('[IPC] getScheduledMessages error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-search-counters', async (_event, { accountId, peerId, savedPeerIdId, topMsgId, filters }) => {
    try {
      return await mainContext.accountManager.getSearchCounters(accountId, peerId, savedPeerIdId, topMsgId, filters)
    } catch (err: any) {
      Logger.warn('[IPC] getSearchCounters error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-search-results-calendar', async (_event, { accountId, peerId, savedPeerIdId, filter, offsetId, offsetDate }) => {
    try {
      return await mainContext.accountManager.getSearchResultsCalendar(accountId, peerId, savedPeerIdId, filter, offsetId, offsetDate)
    } catch (err: any) {
      Logger.warn('[IPC] getSearchResultsCalendar error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-search-results-positions', async (_event, { accountId, peerId, savedPeerIdId, filter, offsetId, limit }) => {
    try {
      return await mainContext.accountManager.getSearchResultsPositions(accountId, peerId, savedPeerIdId, filter, offsetId, limit)
    } catch (err: any) {
      Logger.warn('[IPC] getSearchResultsPositions error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-share-theme-backdrops', async (_event, { accountId, params }) => {
    try {
      return await mainContext.accountManager.getShareThemeBackdrops(accountId, params)
    } catch (err: any) {
      Logger.warn('[IPC] getShareThemeBackdrops error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-split-ranges', async (_event, { accountId, params }) => {
    try {
      return await mainContext.accountManager.getSplitRanges(accountId, params)
    } catch (err: any) {
      Logger.warn('[IPC] getSplitRanges error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-sponsored-messages', async (_event, { accountId, peerId, msgId }) => {
    try {
      return await mainContext.accountManager.getSponsoredMessagesRaw(accountId, peerId, msgId)
    } catch (err: any) {
      Logger.warn('[IPC] getSponsoredMessages error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-stickers', async (_event, { accountId, emoticon, hash }) => {
    try {
      return await mainContext.accountManager.getStickersRaw(accountId, emoticon, hash)
    } catch (err: any) {
      Logger.warn('[IPC] getStickers error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-sticker-set', async (_event, { accountId, stickerset, hash }) => {
    try {
      return await mainContext.accountManager.getStickerSetRaw(accountId, stickerset, hash)
    } catch (err: any) {
      Logger.warn('[IPC] getStickerSet error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-suggested-dialog-filters', async (_event, { accountId, params }) => {
    try {
      return await mainContext.accountManager.getSuggestedDialogFiltersRaw(accountId, params)
    } catch (err: any) {
      Logger.warn('[IPC] getSuggestedDialogFilters error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-top-reactions', async (_event, { accountId, limit, hash }) => {
    try {
      return await mainContext.accountManager.getTopReactions(accountId, limit, hash)
    } catch (err: any) {
      Logger.warn('[IPC] getTopReactions error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-unread-mentions', async (_event, { accountId, peerId, topMsgId, offsetId, addOffset, limit, maxId, minId }) => {
    try {
      return await mainContext.accountManager.getUnreadMentions(accountId, peerId, topMsgId, offsetId, addOffset, limit, maxId, minId)
    } catch (err: any) {
      Logger.warn('[IPC] getUnreadMentions error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-unread-poll-votes', async (_event, { accountId, peerId, topMsgId, offsetId, addOffset, limit, maxId, minId }) => {
    try {
      return await mainContext.accountManager.getUnreadPollVotes(accountId, peerId, topMsgId, offsetId, addOffset, limit, maxId, minId)
    } catch (err: any) {
      Logger.warn('[IPC] getUnreadPollVotes error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-unread-reactions', async (_event, { accountId, peerId, topMsgId, savedPeerIdId, offsetId, addOffset, limit, maxId, minId }) => {
    try {
      return await mainContext.accountManager.getUnreadReactions(accountId, peerId, topMsgId, savedPeerIdId, offsetId, addOffset, limit, maxId, minId)
    } catch (err: any) {
      Logger.warn('[IPC] getUnreadReactions error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-web-page', async (_event, { accountId, url, hash }) => {
    try {
      return await mainContext.accountManager.getWebPageRaw(accountId, url, hash)
    } catch (err: any) {
      Logger.warn('[IPC] getWebPage error:', err)
      return null
    }
  })
}
