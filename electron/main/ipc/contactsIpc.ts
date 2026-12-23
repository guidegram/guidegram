import { dialog } from 'electron'
import fs from 'fs'
import { Logger } from '../../telegram/logger'
import { mainContext } from '../context'
import { registerUniqueIpcHandle } from '../ipcRegistry'

export function registerContactsIpc(): void {
  registerUniqueIpcHandle('telegram:get-contacts', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.getContacts(accountId)
    } catch (err: any) {
      Logger.warn(`[IPC] getContacts failed for ${accountId}:`, err)
      return []
    }
  })

  registerUniqueIpcHandle('telegram:block-user', async (_event, { accountId, userId, blocked }) => {
    try {
      return await mainContext.accountManager.blockUser(accountId, userId, blocked)
    } catch (err: any) {
      Logger.error(`[IPC] blockUser failed:`, err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:get-common-chats', async (_event, { accountId, userId, limit }) => {
    try {
      return await mainContext.accountManager.getCommonChats(accountId, userId, limit)
    } catch (err: any) {
      Logger.error(`[IPC] getCommonChats failed:`, err)
      return []
    }
  })

  registerUniqueIpcHandle('telegram:get-user-activity', async (_event, { accountId, userId }) => {
    try {
      return mainContext.accountManager.activityTrackerService.getUserActivityStats(accountId, userId)
    } catch (err: any) {
      Logger.error(`[IPC] getUserActivity failed:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:get-contact-changes', async (_event, { accountId, filter }) => {
    try {
      return mainContext.accountManager.activityTrackerService.getContactChanges(accountId, filter)
    } catch (err: any) {
      Logger.error(`[IPC] getContactChanges failed:`, err)
      return []
    }
  })

  registerUniqueIpcHandle('telegram:get-online-timeline', async (_event, { accountId }) => {
    try {
      return mainContext.accountManager.activityTrackerService.getOnlineTimeline(accountId)
    } catch (err: any) {
      Logger.error(`[IPC] getOnlineTimeline failed:`, err)
      return { sessions: [], users: [], timeRange: { start: 0, end: 0 } }
    }
  })

  registerUniqueIpcHandle('telegram:sync-contacts-audit', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.syncAndAuditContacts(accountId)
    } catch (err: any) {
      Logger.error(`[IPC] syncContactsAudit failed for ${accountId}:`, err)
      return { totalContacts: 0, newEventsCount: 0 }
    }
  })

  registerUniqueIpcHandle('telegram:get-user-change-history', async (_event, { accountId, userId }) => {
    try {
      return mainContext.accountManager.activityTrackerService.getUserChangeHistory(accountId, userId)
    } catch (err: any) {
      Logger.error(`[IPC] getUserChangeHistory failed:`, err)
      return []
    }
  })

  registerUniqueIpcHandle('telegram:set-user-tracking', async (_event, { userId, enabled }) => {
    try {
      const cfg = mainContext.sessionStore.getConfig()
      const current = cfg.ignoredUserTrackingIds || []
      let next: string[]
      if (enabled) {
        next = current.filter((id) => id !== userId)
      } else {
        next = Array.from(new Set([...current, userId]))
      }
      mainContext.sessionStore.updateConfig({ ignoredUserTrackingIds: next })
      mainContext.mainWindow?.webContents.send('telegram:user-tracking-changed', { userId, enabled })
      return true
    } catch (err: any) {
      Logger.error(`[IPC] setUserTracking failed:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:get-user-tracking', async (_event, { accountId, userId }) => {
    try {
      return mainContext.accountManager.activityTrackerService.isUserTrackingEnabled(accountId, userId)
    } catch (err: any) {
      Logger.error(`[IPC] getUserTracking failed:`, err)
      return true
    }
  })

  registerUniqueIpcHandle('telegram:clear-activity-data', async (_event, { accountId, type }) => {
    try {
      mainContext.accountManager.activityTrackerService.clearData(accountId, type || 'all')
      return true
    } catch (err: any) {
      Logger.error(`[IPC] clearActivityData failed:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:get-activity-stats', async (_event, { accountId }) => {
    try {
      return mainContext.accountManager.activityTrackerService.getStorageStats(accountId)
    } catch (err: any) {
      Logger.error(`[IPC] getActivityStats failed:`, err)
      return { totalEvents: 0, totalSessions: 0, totalUsersTracked: 0, dataSizeBytes: 0 }
    }
  })

  registerUniqueIpcHandle('telegram:prune-activity-data', async (_event, { accountId, retentionPeriod }) => {
    try {
      return mainContext.accountManager.activityTrackerService.pruneOldRecords(accountId, retentionPeriod)
    } catch (err: any) {
      Logger.error(`[IPC] pruneActivityData failed:`, err)
      return { prunedStatusCount: 0, prunedChangesCount: 0 }
    }
  })

  registerUniqueIpcHandle('telegram:get-full-user', async (_event, { accountId, userId }) => {
    try {
      return await mainContext.accountManager.getFullUser(accountId, userId)
    } catch (err: any) {
      Logger.warn(`[IPC] getFullUser error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:import-contacts', async (_event, { accountId, contacts }) => {
    try {
      return await mainContext.accountManager.importContacts(accountId, contacts)
    } catch (err: any) {
      Logger.warn(`[IPC] importContacts error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:add-contact', async (_event, { accountId, userId, firstName, lastName, phone, addPhonePrivacyException, note }) => {
    try {
      return await mainContext.accountManager.addContact(accountId, userId, firstName, lastName, phone, addPhonePrivacyException, note)
    } catch (err: any) {
      Logger.warn(`[IPC] addContact error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:block-peer', async (_event, { accountId, peerId, myStoriesFrom }) => {
    try {
      return await mainContext.accountManager.blockPeer(accountId, peerId, myStoriesFrom)
    } catch (err: any) {
      Logger.warn(`[IPC] blockPeer error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:unblock-peer', async (_event, { accountId, peerId, myStoriesFrom }) => {
    try {
      return await mainContext.accountManager.unblockPeer(accountId, peerId, myStoriesFrom)
    } catch (err: any) {
      Logger.warn(`[IPC] unblockPeer error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:get-blocked-peers', async (_event, { accountId, offset, limit, myStoriesFrom }) => {
    try {
      return await mainContext.accountManager.getBlockedPeers(accountId, offset, limit, myStoriesFrom)
    } catch (err: any) {
      Logger.warn(`[IPC] getBlockedPeers error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:get-top-peers', async (_event, { accountId, options }) => {
    try {
      return await mainContext.accountManager.getTopPeers(accountId, options)
    } catch (err: any) {
      Logger.warn(`[IPC] getTopPeers error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:get-birthdays', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.getBirthdays(accountId)
    } catch (err: any) {
      Logger.warn(`[IPC] getBirthdays error:`, err)
      return []
    }
  })

  registerUniqueIpcHandle('telegram:update-contact-note', async (_event, { accountId, userId, note }) => {
    try {
      return await mainContext.accountManager.updateContactNote(accountId, userId, note)
    } catch (err: any) {
      Logger.warn(`[IPC] updateContactNote error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:get-requirements-to-contact', async (_event, { accountId, userIds }) => {
    try {
      return await mainContext.accountManager.getRequirementsToContact(accountId, userIds)
    } catch (err: any) {
      Logger.warn(`[IPC] getRequirementsToContact error:`, err)
      return []
    }
  })

  registerUniqueIpcHandle('telegram:export-contact-card', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.exportContactCard(accountId)
    } catch (err: any) {
      Logger.warn(`[IPC] exportContactCard error:`, err)
      return []
    }
  })

  registerUniqueIpcHandle('telegram:export-chat-history', async (_event, { accountId, chatId, options, saveToFile }) => {
    try {
      const res = await mainContext.accountManager.exportChatHistory(accountId, chatId, options)
      if (!res.success || !res.content) {
        return res
      }

      if (saveToFile) {
        const ext = options.format === 'html' ? 'html' : 'json'
        const filterName = options.format === 'html' ? 'HTML Archive (*.html)' : 'JSON Data (*.json)'
        const dialogRes = await dialog.showSaveDialog({
          title: 'Save Chat Export',
          defaultPath: `chat_export_${chatId.replace(/[^a-zA-Z0-9_-]/g, '_')}_${Date.now()}.${ext}`,
          filters: [{ name: filterName, extensions: [ext] }],
        })

        if (!dialogRes.canceled && dialogRes.filePath) {
          await fs.promises.writeFile(dialogRes.filePath, res.content, 'utf8')
          return {
            success: true,
            totalMessages: res.totalMessages,
            filePath: dialogRes.filePath,
          }
        }
      }

      return res
    } catch (err: any) {
      Logger.error(`[IPC] exportChatHistory error for ${chatId}:`, err)
      return { success: false, totalMessages: 0, error: err?.message || 'Export failed' }
    }
  })

  registerUniqueIpcHandle('telegram:get-my-full-profile', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.getMyFullProfile(accountId)
    } catch (err: any) {
      Logger.warn(`[IPC] getMyFullProfile error:`, err)
      return null
    }
  })
}
