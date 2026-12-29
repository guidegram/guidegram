import { ipcContract } from './ipcContract'
import type {
  MessageItem,
  DialogItem,
  OpenFileDialogOptions,
  OpenFileDialogResult,
  DraftItem,
  MessageEntityItem,
  SavedDialogItem,
  SavedReactionTagItem,
} from '../../types/telegramTypes'

export const dialogApi = {
  getCachedDialogs: (accountId: string): Promise<DialogItem[]> =>
    ipcContract.invoke('telegram:get-cached-dialogs', { accountId }),
  getDialogs: (
    accountId: string,
    limit?: number,
    offsetDate?: number,
    offsetId?: number,
    offsetPeerId?: string
  ): Promise<DialogItem[]> =>
    ipcContract.invoke('telegram:get-dialogs', { accountId, limit, offsetDate, offsetId, offsetPeerId }),
  openFileDialog: (options?: OpenFileDialogOptions): Promise<OpenFileDialogResult> =>
    ipcContract.invoke('dialog:open-file', options),
  resolvePeer: (accountId: string, target: string): Promise<DialogItem | null> =>
    ipcContract.invoke('telegram:resolve-peer', { accountId, target }),
  toggleChatNotifications: (accountId: string, chatId: string, mute: boolean): Promise<boolean> =>
    ipcContract.invoke('telegram:toggle-chat-notifications', { accountId, chatId, mute }),
  toggleDialogPin: (accountId: string, chatId: string, pinned: boolean): Promise<boolean> =>
    ipcContract.invoke('telegram:toggle-dialog-pin', { accountId, chatId, pinned }),
  markDialogUnread: (accountId: string, chatId: string, unread: boolean): Promise<boolean> =>
    ipcContract.invoke('telegram:mark-dialog-unread', { accountId, chatId, unread }),
  deleteChatHistory: (accountId: string, chatId: string, revoke = true): Promise<boolean> =>
    ipcContract.invoke('telegram:delete-chat-history', { accountId, chatId, revoke }),
  leaveChat: (accountId: string, chatId: string): Promise<boolean> =>
    ipcContract.invoke('telegram:leave-chat', { accountId, chatId }),
  searchPublicPeers: (accountId: string, query: string): Promise<DialogItem[]> =>
    ipcContract.invoke('telegram:search-public-peers', { accountId, query }),
  searchGlobal: (accountId: string, query: string, filterType?: string, limit?: number, minDate?: number, maxDate?: number, chatTypeScope?: string): Promise<MessageItem[]> =>
    ipcContract.invoke('telegram:search-global', { accountId, query, filterType, limit, minDate, maxDate, chatTypeScope }),
  searchMessages: (
    accountId: string,
    chatId: string,
    query: string,
    options?: {
      filterType?: string
      savedSourceId?: string
      savedTag?: string
      limit?: number
      offsetId?: number
      minDate?: number
      maxDate?: number
      fromId?: string
    }
  ): Promise<MessageItem[]> =>
    ipcContract.invoke('telegram:search-messages', { accountId, chatId, query, options }),
  getHistoricalMessages: (accountId: string, chatId: string, limit?: number, offsetDate?: number, offsetId?: number): Promise<MessageItem[]> =>
    ipcContract.invoke('telegram:get-historical-messages', { accountId, chatId, limit, offsetDate, offsetId }),
  saveDraft: (
    accountId: string,
    chatId: string,
    message: string,
    replyToMsgId?: number,
    entities?: MessageEntityItem[]
  ): Promise<boolean> =>
    ipcContract.invoke('telegram:save-draft', { accountId, chatId, message, replyToMsgId, entities }),
  clearDraft: (accountId: string, chatId: string): Promise<boolean> =>
    ipcContract.invoke('telegram:clear-draft', { accountId, chatId }),
  getAllDrafts: (accountId: string): Promise<Record<string, DraftItem>> =>
    ipcContract.invoke('telegram:get-all-drafts', { accountId }),
  getSavedDialogs: (
    accountId: string,
    limit?: number,
    parentPeerId?: string
  ): Promise<SavedDialogItem[]> =>
    ipcContract.invoke('telegram:get-saved-dialogs', { accountId, limit, parentPeerId }),
  getSavedReactionTags: (
    accountId: string
  ): Promise<SavedReactionTagItem[]> =>
    ipcContract.invoke('telegram:get-saved-reaction-tags', { accountId }),
}
