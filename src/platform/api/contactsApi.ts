import { ipcContract } from './ipcContract'
import type {
  ContactItem,
  ExportChatHistoryOptions,
  ExportChatHistoryResult,
  UserActivityStats,
  ContactChangeEvent,
  ContactChangeFilter,
  ActivityLogRetentionPeriod,
  AccountOnlineTimelineData,
} from '../../types/telegramTypes'

export const contactsApi = {
  getContacts: (accountId: string): Promise<ContactItem[]> =>
    ipcContract.invoke('telegram:get-contacts', { accountId }),
  blockUser: (accountId: string, userId: string, blocked: boolean): Promise<boolean> =>
    ipcContract.invoke('telegram:block-user', { accountId, userId, blocked }),
  getUserActivity: (accountId: string, userId: string): Promise<UserActivityStats | null> =>
    ipcContract.invoke('telegram:get-user-activity', { accountId, userId }),
  getContactChanges: (
    accountId: string,
    filter?: ContactChangeFilter
  ): Promise<ContactChangeEvent[]> =>
    ipcContract.invoke('telegram:get-contact-changes', { accountId, filter }),
  getOnlineTimeline: (accountId: string): Promise<AccountOnlineTimelineData> =>
    ipcContract.invoke('telegram:get-online-timeline', { accountId }),
  getCommonChats: (
    accountId: string,
    userId: string,
    limit?: number
  ): Promise<Array<{ id: string; title: string; avatarUrl?: string; memberCount?: number; username?: string }>> =>
    ipcContract.invoke('telegram:get-common-chats', { accountId, userId, limit }),
  syncContactsAudit: (
    accountId: string
  ): Promise<{ totalContacts: number; newEventsCount: number }> =>
    ipcContract.invoke('telegram:sync-contacts-audit', { accountId }),
  getUserChangeHistory: (accountId: string, userId: string): Promise<ContactChangeEvent[]> =>
    ipcContract.invoke('telegram:get-user-change-history', { accountId, userId }),
  setUserTracking: (userId: string, enabled: boolean): Promise<boolean> =>
    ipcContract.invoke('telegram:set-user-tracking', { userId, enabled }),
  getUserTracking: (accountId: string, userId: string): Promise<boolean> =>
    ipcContract.invoke('telegram:get-user-tracking', { accountId, userId }),
  clearActivityData: (accountId: string, type?: 'all' | 'status' | 'changes'): Promise<boolean> =>
    ipcContract.invoke('telegram:clear-activity-data', { accountId, type }),
  getActivityStats: (
    accountId: string
  ): Promise<{
    totalEvents: number
    totalSessions: number
    totalUsersTracked: number
    dataSizeBytes: number
  }> => ipcContract.invoke('telegram:get-activity-stats', { accountId }),
  pruneActivityData: (
    accountId: string,
    retentionPeriod?: ActivityLogRetentionPeriod
  ): Promise<{ prunedStatusCount: number; prunedChangesCount: number }> =>
    ipcContract.invoke('telegram:prune-activity-data', { accountId, retentionPeriod }),
  getFullUser: (accountId: string, userId: string): Promise<Record<string, unknown> | null> =>
    ipcContract.invoke('telegram:get-full-user', { accountId, userId }),
  importContacts: (accountId: string, contacts: Array<Record<string, unknown>>): Promise<Record<string, unknown>> =>
    ipcContract.invoke('telegram:import-contacts', { accountId, contacts }),
  addContact: (
    accountId: string,
    userId: string,
    firstName: string,
    lastName = '',
    phone = '',
    addPhonePrivacyException = false,
    note?: string
  ): Promise<Record<string, unknown>> =>
    ipcContract.invoke('telegram:add-contact', { accountId, userId, firstName, lastName, phone, addPhonePrivacyException, note }),
  blockPeer: (accountId: string, peerId: string, myStoriesFrom = false): Promise<boolean> =>
    ipcContract.invoke('telegram:block-peer', { accountId, peerId, myStoriesFrom }),
  unblockPeer: (accountId: string, peerId: string, myStoriesFrom = false): Promise<boolean> =>
    ipcContract.invoke('telegram:unblock-peer', { accountId, peerId, myStoriesFrom }),
  getBlockedPeers: (accountId: string, offset = 0, limit = 50, myStoriesFrom = false): Promise<Record<string, unknown>> =>
    ipcContract.invoke('telegram:get-blocked-peers', { accountId, offset, limit, myStoriesFrom }),
  getTopPeers: (accountId: string, options?: Record<string, unknown>): Promise<Record<string, unknown>> =>
    ipcContract.invoke('telegram:get-top-peers', { accountId, options }),
  getBirthdays: (accountId: string): Promise<Array<Record<string, unknown>>> =>
    ipcContract.invoke('telegram:get-birthdays', { accountId }),
  updateContactNote: (accountId: string, userId: string, note: string): Promise<boolean> =>
    ipcContract.invoke('telegram:update-contact-note', { accountId, userId, note }),
  getRequirementsToContact: (accountId: string, userIds: string[]): Promise<Array<Record<string, unknown>>> =>
    ipcContract.invoke('telegram:get-requirements-to-contact', { accountId, userIds }),
  exportContactCard: (accountId: string): Promise<number[]> =>
    ipcContract.invoke('telegram:export-contact-card', { accountId }),
  exportChatHistory: (
    accountId: string,
    chatId: string,
    options: ExportChatHistoryOptions,
    saveToFile = true
  ): Promise<ExportChatHistoryResult> =>
    ipcContract.invoke('telegram:export-chat-history', { accountId, chatId, options, saveToFile }),
}
