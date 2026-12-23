import { Logger } from '../../telegram/logger'
import { mainContext } from '../context'
import { registerUniqueIpcHandle } from '../ipcRegistry'

export function registerRawRpcIpcPart25(): void {
  registerUniqueIpcHandle('telegram:stats:get-message-public-forwards-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.statsGetMessagePublicForwardsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] statsGetMessagePublicForwardsRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:stats:get-message-stats-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.statsGetMessageStatsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] statsGetMessageStatsRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:stats:get-poll-stats-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.statsGetPollStatsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] statsGetPollStatsRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:stats:get-story-public-forwards-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.statsGetStoryPublicForwardsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] statsGetStoryPublicForwardsRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:stats:get-story-stats-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.statsGetStoryStatsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] statsGetStoryStatsRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:stats:load-async-graph-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.statsLoadAsyncGraphRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] statsLoadAsyncGraphRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:chatlists:check-chatlist-invite-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.chatlistsCheckChatlistInviteRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] chatlistsCheckChatlistInviteRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:chatlists:delete-exported-invite-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.chatlistsDeleteExportedInviteRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] chatlistsDeleteExportedInviteRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:chatlists:edit-exported-invite-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.chatlistsEditExportedInviteRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] chatlistsEditExportedInviteRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:chatlists:export-chatlist-invite-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.chatlistsExportChatlistInviteRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] chatlistsExportChatlistInviteRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:chatlists:get-chatlist-updates-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.chatlistsGetChatlistUpdatesRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] chatlistsGetChatlistUpdatesRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:chatlists:get-exported-invites-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.chatlistsGetExportedInvitesRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] chatlistsGetExportedInvitesRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:chatlists:get-leave-chatlist-suggestions-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.chatlistsGetLeaveChatlistSuggestionsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] chatlistsGetLeaveChatlistSuggestionsRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:chatlists:hide-chatlist-updates-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.chatlistsHideChatlistUpdatesRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] chatlistsHideChatlistUpdatesRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:chatlists:join-chatlist-invite-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.chatlistsJoinChatlistInviteRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] chatlistsJoinChatlistInviteRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:chatlists:join-chatlist-updates-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.chatlistsJoinChatlistUpdatesRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] chatlistsJoinChatlistUpdatesRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:chatlists:leave-chatlist-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.chatlistsLeaveChatlistRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] chatlistsLeaveChatlistRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:stories:activate-stealth-mode-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.storiesActivateStealthModeRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] storiesActivateStealthModeRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:stories:can-send-story-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.storiesCanSendStoryRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] storiesCanSendStoryRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:stories:create-album-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.storiesCreateAlbumRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] storiesCreateAlbumRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:stories:delete-album-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.storiesDeleteAlbumRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] storiesDeleteAlbumRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:stories:delete-stories-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.storiesDeleteStoriesRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] storiesDeleteStoriesRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:stories:edit-story-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.storiesEditStoryRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] storiesEditStoryRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:stories:export-story-link-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.storiesExportStoryLinkRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] storiesExportStoryLinkRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:stories:get-album-stories-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.storiesGetAlbumStoriesRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] storiesGetAlbumStoriesRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:stories:get-albums-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.storiesGetAlbumsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] storiesGetAlbumsRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:stories:get-all-read-peer-stories-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.storiesGetAllReadPeerStoriesRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] storiesGetAllReadPeerStoriesRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:stories:get-all-stories-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.storiesGetAllStoriesRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] storiesGetAllStoriesRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:stories:get-chats-to-send-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.storiesGetChatsToSendRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] storiesGetChatsToSendRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:stories:get-peer-max-ids-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.storiesGetPeerMaxIDsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] storiesGetPeerMaxIDsRaw error:', err)
      throw err
    }
  })
}
