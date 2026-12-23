import { Logger } from '../../telegram/logger'
import { mainContext } from '../context'
import { registerUniqueIpcHandle } from '../ipcRegistry'

export function registerChannelsIpcPart2(): void {
  registerUniqueIpcHandle('telegram:get-chat-stats', async (_event, { accountId, chatId }) => {
    try {
      return await mainContext.accountManager.getChatStats(accountId, chatId)
    } catch (err: any) {
      Logger.warn(`[IPC] getChatStats error:`, err)
      return {
        ok: false,
        error: 'unknown',
        message: 'Failed to load Telegram statistics.',
      }
    }
  })

  registerUniqueIpcHandle('telegram:channel-get-participants', async (_event, { accountId, channelId, filterName, offset, limit }) => {
    try {
      return await mainContext.accountManager.channelGetParticipants(accountId, channelId, filterName, offset, limit)
    } catch (err: any) {
      Logger.warn(`[IPC] channelGetParticipants error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:channel-get-admin-log', async (_event, { accountId, channelId, options }) => {
    try {
      return await mainContext.accountManager.channelGetAdminLog(accountId, channelId, options)
    } catch (err: any) {
      Logger.warn(`[IPC] channelGetAdminLog error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:channel-toggle-slow-mode', async (_event, { accountId, channelId, seconds }) => {
    try {
      return await mainContext.accountManager.channelToggleSlowMode(accountId, channelId, seconds)
    } catch (err: any) {
      Logger.warn(`[IPC] channelToggleSlowMode error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:channel-toggle-join-request', async (_event, { accountId, channelId, enabled }) => {
    try {
      return await mainContext.accountManager.channelToggleJoinRequest(accountId, channelId, enabled)
    } catch (err: any) {
      Logger.warn(`[IPC] channelToggleJoinRequest error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:channel-toggle-anti-spam', async (_event, { accountId, channelId, enabled }) => {
    try {
      return await mainContext.accountManager.channelToggleAntiSpam(accountId, channelId, enabled)
    } catch (err: any) {
      Logger.warn(`[IPC] channelToggleAntiSpam error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:channel-toggle-forum', async (_event, { accountId, channelId, enabled }) => {
    try {
      return await mainContext.accountManager.channelToggleForum(accountId, channelId, enabled)
    } catch (err: any) {
      Logger.warn(`[IPC] channelToggleForum error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:channel-get-recommendations', async (_event, { accountId, channelId }) => {
    try {
      return await mainContext.accountManager.channelGetRecommendations(accountId, channelId)
    } catch (err: any) {
      Logger.warn(`[IPC] channelGetRecommendations error:`, err)
      return []
    }
  })

  registerUniqueIpcHandle('telegram:channel-update-paid-messages-price', async (_event, { accountId, channelId, stars }) => {
    try {
      return await mainContext.accountManager.channelUpdatePaidMessagesPrice(accountId, channelId, stars)
    } catch (err: any) {
      Logger.warn(`[IPC] channelUpdatePaidMessagesPrice error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:create-group', async (_event, { accountId, title, userIds }) => {
    try {
      return await mainContext.accountManager.createGroup(accountId, title, userIds)
    } catch (err: any) {
      Logger.error(`[IPC] createGroup error:`, err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:create-channel', async (_event, { accountId, title, about, isMegagroup }) => {
    try {
      return await mainContext.accountManager.createChannel(accountId, title, about, isMegagroup)
    } catch (err: any) {
      Logger.error(`[IPC] createChannel error:`, err)
      throw err
    }
  })
}
