import { ipcRenderer } from 'electron'
import type {
  MessageItem,
  DialogItem,
  OpenFileDialogOptions,
  OpenFileDialogResult,
  DraftItem,
  MessageEntityItem,
  SavedDialogItem,
  SavedReactionTagItem,
} from '../telegram/types'

export const dialogApi = {
  getCachedDialogs: (accountId: string): Promise<DialogItem[]> =>
    ipcRenderer.invoke('telegram:get-cached-dialogs', { accountId }),
  getDialogs: (
    accountId: string,
    limit?: number,
    offsetDate?: number,
    offsetId?: number,
    offsetPeerId?: string
  ): Promise<DialogItem[]> =>
    ipcRenderer.invoke('telegram:get-dialogs', { accountId, limit, offsetDate, offsetId, offsetPeerId }),
  openFileDialog: (options?: OpenFileDialogOptions): Promise<OpenFileDialogResult> =>
    ipcRenderer.invoke('dialog:open-file', options),
  resolvePeer: (accountId: string, target: string): Promise<DialogItem | null> =>
    ipcRenderer.invoke('telegram:resolve-peer', { accountId, target }),
  toggleChatNotifications: (accountId: string, chatId: string, mute: boolean): Promise<boolean> =>
    ipcRenderer.invoke('telegram:toggle-chat-notifications', { accountId, chatId, mute }),
  toggleDialogPin: (accountId: string, chatId: string, pinned: boolean): Promise<boolean> =>
    ipcRenderer.invoke('telegram:toggle-dialog-pin', { accountId, chatId, pinned }),
  markDialogUnread: (accountId: string, chatId: string, unread: boolean): Promise<boolean> =>
    ipcRenderer.invoke('telegram:mark-dialog-unread', { accountId, chatId, unread }),
  deleteChatHistory: (accountId: string, chatId: string, revoke = true): Promise<boolean> =>
    ipcRenderer.invoke('telegram:delete-chat-history', { accountId, chatId, revoke }),
  leaveChat: (accountId: string, chatId: string): Promise<boolean> =>
    ipcRenderer.invoke('telegram:leave-chat', { accountId, chatId }),
  searchPublicPeers: (accountId: string, query: string): Promise<DialogItem[]> =>
    ipcRenderer.invoke('telegram:search-public-peers', { accountId, query }),
  searchGlobal: (accountId: string, query: string, filterType?: string, limit?: number, minDate?: number, maxDate?: number, chatTypeScope?: string): Promise<MessageItem[]> =>
    ipcRenderer.invoke('telegram:search-global', { accountId, query, filterType, limit, minDate, maxDate, chatTypeScope }),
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
    ipcRenderer.invoke('telegram:search-messages', { accountId, chatId, query, options }),
  getHistoricalMessages: (accountId: string, chatId: string, limit?: number, offsetDate?: number, offsetId?: number): Promise<MessageItem[]> =>
    ipcRenderer.invoke('telegram:get-historical-messages', { accountId, chatId, limit, offsetDate, offsetId }),
  saveDraft: (
    accountId: string,
    chatId: string,
    message: string,
    replyToMsgId?: number,
    entities?: MessageEntityItem[]
  ): Promise<boolean> =>
    ipcRenderer.invoke('telegram:save-draft', { accountId, chatId, message, replyToMsgId, entities }),
  clearDraft: (accountId: string, chatId: string): Promise<boolean> =>
    ipcRenderer.invoke('telegram:clear-draft', { accountId, chatId }),
  getAllDrafts: (accountId: string): Promise<Record<string, DraftItem>> =>
    ipcRenderer.invoke('telegram:get-all-drafts', { accountId }),
  getSavedDialogs: (
    accountId: string,
    limit?: number,
    parentPeerId?: string
  ): Promise<SavedDialogItem[]> =>
    ipcRenderer.invoke('telegram:get-saved-dialogs', { accountId, limit, parentPeerId }),
  getSavedReactionTags: (
    accountId: string
  ): Promise<SavedReactionTagItem[]> =>
    ipcRenderer.invoke('telegram:get-saved-reaction-tags', { accountId }),
}
