import { app } from 'electron'
import { Logger } from '../../telegram/logger'
import { mainContext } from '../context'
import { registerUniqueIpcHandle } from '../ipcRegistry'

export function registerRawRpcIpcPart17(): void {
  registerUniqueIpcHandle('telegram:help:get-user-info-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.helpGetUserInfoRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] helpGetUserInfoRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:help:hide-promo-data-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.helpHidePromoDataRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] helpHidePromoDataRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:help:save-app-log-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.helpSaveAppLogRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] helpSaveAppLogRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:help:set-bot-updates-status-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.helpSetBotUpdatesStatusRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] helpSetBotUpdatesStatusRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:channels:check-search-posts-flood-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.channelsCheckSearchPostsFloodRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] channelsCheckSearchPostsFloodRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:channels:check-username-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.channelsCheckUsernameRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] channelsCheckUsernameRaw error:', err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:channels:convert-to-gigagroup-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.channelsConvertToGigagroupRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] channelsConvertToGigagroupRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:channels:create-channel-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.channelsCreateChannelRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] channelsCreateChannelRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:channels:deactivate-all-usernames-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.channelsDeactivateAllUsernamesRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] channelsDeactivateAllUsernamesRaw error:', err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:channels:delete-channel-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.channelsDeleteChannelRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] channelsDeleteChannelRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:channels:delete-history-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.channelsDeleteHistoryRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] channelsDeleteHistoryRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:channels:delete-messages-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.channelsDeleteMessagesRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] channelsDeleteMessagesRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:channels:delete-participant-history-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.channelsDeleteParticipantHistoryRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] channelsDeleteParticipantHistoryRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:channels:edit-admin-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.channelsEditAdminRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] channelsEditAdminRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:channels:edit-banned-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.channelsEditBannedRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] channelsEditBannedRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:channels:edit-location-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.channelsEditLocationRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] channelsEditLocationRaw error:', err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:channels:edit-photo-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.channelsEditPhotoRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] channelsEditPhotoRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:channels:edit-title-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.channelsEditTitleRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] channelsEditTitleRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:channels:export-message-link-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.channelsExportMessageLinkRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] channelsExportMessageLinkRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:channels:get-admin-log-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.channelsGetAdminLogRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] channelsGetAdminLogRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:channels:get-admined-public-channels-raw', async (_event, { accountId, ...options }) => {
    try {
      return await mainContext.accountManager.channelsGetAdminedPublicChannelsRaw(accountId, options)
    } catch (err: any) {
      Logger.warn('[IPC] channelsGetAdminedPublicChannelsRaw error:', err)
      return []
    }
  })

  registerUniqueIpcHandle('telegram:channels:get-channel-recommendations-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.channelsGetChannelRecommendationsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] channelsGetChannelRecommendationsRaw error:', err)
      return []
    }
  })

  registerUniqueIpcHandle('telegram:channels:get-channels-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.channelsGetChannelsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] channelsGetChannelsRaw error:', err)
      return []
    }
  })

  registerUniqueIpcHandle('telegram:channels:get-full-channel-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.channelsGetFullChannelRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] channelsGetFullChannelRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:channels:get-groups-for-discussion-raw', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.channelsGetGroupsForDiscussionRaw(accountId)
    } catch (err: any) {
      Logger.warn('[IPC] channelsGetGroupsForDiscussionRaw error:', err)
      return []
    }
  })

  registerUniqueIpcHandle('telegram:channels:get-inactive-channels-raw', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.channelsGetInactiveChannelsRaw(accountId)
    } catch (err: any) {
      Logger.warn('[IPC] channelsGetInactiveChannelsRaw error:', err)
      return []
    }
  })

  registerUniqueIpcHandle('telegram:channels:get-left-channels-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.channelsGetLeftChannelsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] channelsGetLeftChannelsRaw error:', err)
      return []
    }
  })

  registerUniqueIpcHandle('telegram:channels:get-message-author-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.channelsGetMessageAuthorRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] channelsGetMessageAuthorRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:channels:get-messages-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.channelsGetMessagesRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] channelsGetMessagesRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:channels:get-participant-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.channelsGetParticipantRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] channelsGetParticipantRaw error:', err)
      return null
    }
  })
}
