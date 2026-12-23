import { Logger } from '../../telegram/logger'
import { mainContext } from '../context'
import { registerUniqueIpcHandle } from '../ipcRegistry'

export function registerRawRpcIpcPart18(): void {
  registerUniqueIpcHandle('telegram:channels:get-participants-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.channelsGetParticipantsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] channelsGetParticipantsRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:channels:get-send-as-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.channelsGetSendAsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] channelsGetSendAsRaw error:', err)
      return []
    }
  })

  registerUniqueIpcHandle('telegram:channels:invite-to-channel-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.channelsInviteToChannelRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] channelsInviteToChannelRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:channels:join-channel-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.channelsJoinChannelRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] channelsJoinChannelRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:channels:leave-channel-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.channelsLeaveChannelRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] channelsLeaveChannelRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:channels:read-history-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.channelsReadHistoryRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] channelsReadHistoryRaw error:', err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:channels:read-message-contents-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.channelsReadMessageContentsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] channelsReadMessageContentsRaw error:', err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:channels:reorder-usernames-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.channelsReorderUsernamesRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] channelsReorderUsernamesRaw error:', err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:channels:report-anti-spam-false-positive-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.channelsReportAntiSpamFalsePositiveRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] channelsReportAntiSpamFalsePositiveRaw error:', err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:channels:report-spam-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.channelsReportSpamRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] channelsReportSpamRaw error:', err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:channels:restrict-sponsored-messages-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.channelsRestrictSponsoredMessagesRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] channelsRestrictSponsoredMessagesRaw error:', err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:channels:search-posts-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.channelsSearchPostsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] channelsSearchPostsRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:channels:set-boosts-to-unblock-restrictions-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.channelsSetBoostsToUnblockRestrictionsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] channelsSetBoostsToUnblockRestrictionsRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:channels:set-discussion-group-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.channelsSetDiscussionGroupRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] channelsSetDiscussionGroupRaw error:', err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:channels:set-emoji-stickers-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.channelsSetEmojiStickersRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] channelsSetEmojiStickersRaw error:', err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:channels:set-main-profile-tab-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.channelsSetMainProfileTabRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] channelsSetMainProfileTabRaw error:', err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:channels:set-stickers-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.channelsSetStickersRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] channelsSetStickersRaw error:', err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:channels:toggle-anti-spam-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.channelsToggleAntiSpamRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] channelsToggleAntiSpamRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:channels:toggle-autotranslation-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.channelsToggleAutotranslationRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] channelsToggleAutotranslationRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:channels:toggle-forum-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.channelsToggleForumRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] channelsToggleForumRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:channels:toggle-join-request-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.channelsToggleJoinRequestRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] channelsToggleJoinRequestRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:channels:toggle-join-to-send-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.channelsToggleJoinToSendRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] channelsToggleJoinToSendRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:channels:toggle-participants-hidden-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.channelsToggleParticipantsHiddenRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] channelsToggleParticipantsHiddenRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:channels:toggle-pre-history-hidden-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.channelsTogglePreHistoryHiddenRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] channelsTogglePreHistoryHiddenRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:channels:toggle-signatures-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.channelsToggleSignaturesRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] channelsToggleSignaturesRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:channels:toggle-slow-mode-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.channelsToggleSlowModeRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] channelsToggleSlowModeRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:channels:toggle-username-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.channelsToggleUsernameRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] channelsToggleUsernameRaw error:', err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:channels:toggle-view-forum-as-messages-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.channelsToggleViewForumAsMessagesRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] channelsToggleViewForumAsMessagesRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:channels:update-color-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.channelsUpdateColorRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] channelsUpdateColorRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:channels:update-emoji-status-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.channelsUpdateEmojiStatusRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] channelsUpdateEmojiStatusRaw error:', err)
      return null
    }
  })
}
