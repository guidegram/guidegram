import { Logger } from '../../telegram/logger'
import { mainContext } from '../context'
import { registerUniqueIpcHandle } from '../ipcRegistry'

export function registerRawRpcIpcPart26(): void {
  registerUniqueIpcHandle('telegram:stories:get-peer-stories-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.storiesGetPeerStoriesRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] storiesGetPeerStoriesRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:stories:get-pinned-stories-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.storiesGetPinnedStoriesRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] storiesGetPinnedStoriesRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:stories:get-stories-archive-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.storiesGetStoriesArchiveRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] storiesGetStoriesArchiveRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:stories:get-stories-by-id-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.storiesGetStoriesByIDRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] storiesGetStoriesByIDRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:stories:get-stories-views-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.storiesGetStoriesViewsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] storiesGetStoriesViewsRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:stories:get-story-reactions-list-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.storiesGetStoryReactionsListRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] storiesGetStoryReactionsListRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:stories:get-story-views-list-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.storiesGetStoryViewsListRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] storiesGetStoryViewsListRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:stories:increment-story-views-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.storiesIncrementStoryViewsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] storiesIncrementStoryViewsRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:stories:read-stories-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.storiesReadStoriesRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] storiesReadStoriesRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:stories:reorder-albums-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.storiesReorderAlbumsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] storiesReorderAlbumsRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:stories:report-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.storiesReportRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] storiesReportRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:stories:search-posts-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.storiesSearchPostsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] storiesSearchPostsRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:stories:send-reaction-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.storiesSendReactionRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] storiesSendReactionRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:stories:send-story-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.storiesSendStoryRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] storiesSendStoryRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:stories:start-live-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.storiesStartLiveRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] storiesStartLiveRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:stories:toggle-all-stories-hidden-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.storiesToggleAllStoriesHiddenRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] storiesToggleAllStoriesHiddenRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:stories:toggle-peer-stories-hidden-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.storiesTogglePeerStoriesHiddenRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] storiesTogglePeerStoriesHiddenRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:stories:toggle-pinned-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.storiesTogglePinnedRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] storiesTogglePinnedRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:stories:toggle-pinned-to-top-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.storiesTogglePinnedToTopRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] storiesTogglePinnedToTopRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:stories:update-album-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.storiesUpdateAlbumRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] storiesUpdateAlbumRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:premium:apply-boost-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.premiumApplyBoostRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] premiumApplyBoostRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:premium:get-boosts-list-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.premiumGetBoostsListRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] premiumGetBoostsListRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:premium:get-boosts-status-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.premiumGetBoostsStatusRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] premiumGetBoostsStatusRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:premium:get-my-boosts-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.premiumGetMyBoostsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] premiumGetMyBoostsRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:premium:get-user-boosts-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.premiumGetUserBoostsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] premiumGetUserBoostsRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:smsjobs:is-eligible-to-join-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.smsjobsIsEligibleToJoinRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] smsjobsIsEligibleToJoinRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:smsjobs:join-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.smsjobsJoinRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] smsjobsJoinRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:smsjobs:leave-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.smsjobsLeaveRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] smsjobsLeaveRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:smsjobs:update-settings-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.smsjobsUpdateSettingsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] smsjobsUpdateSettingsRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:smsjobs:get-status-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.smsjobsGetStatusRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] smsjobsGetStatusRaw error:', err)
      throw err
    }
  })
}
