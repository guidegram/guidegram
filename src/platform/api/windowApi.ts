import { ipcContract } from './ipcContract'
import type { MtprotoDynamicResult } from './ipcTypes'

export interface DesktopNotificationSyncItem {
  id: string
  accountId?: string
  chatId?: string
  messageId?: number
  title?: string
  body?: string
  senderName?: string
  timestamp?: number
  avatarUrl?: string
}

export const windowApi = {
  minimizeWindow: (): Promise<void> => ipcContract.invoke('window:minimize'),
  maximizeWindow: (): Promise<boolean> => ipcContract.invoke('window:maximize'),
  closeWindow: (): Promise<void> => ipcContract.invoke('window:close'),
  requestClose: (): Promise<{ action: 'ask' | 'minimize' | 'quit' }> =>
    ipcContract.invoke('window:request-close'),
  confirmClose: (action: 'minimize' | 'quit', remember: boolean): Promise<void> =>
    ipcContract.invoke('window:confirm-close', { action, remember }),
  isMaximized: (): Promise<boolean> => ipcContract.invoke('window:is-maximized'),
  openAccountWindow: (accountId: string): Promise<{ success: boolean; error?: string }> =>
    ipcContract.invoke('window:open-account-window', { accountId }),
  openNewsWindow: (
    accountId?: string
  ): Promise<{ success: boolean; reused?: boolean; error?: string }> =>
    ipcContract.invoke('window:open-news', { accountId }),
  showTitlebarMenu: (): Promise<void> => ipcContract.invoke('window:show-titlebar-menu'),
  flashWindow: (flag: boolean = true): Promise<boolean> =>
    ipcContract.invoke('window:flash', flag),
  focusWindow: (): Promise<boolean> =>
    ipcContract.invoke('window:focus'),
  syncDesktopNotifications: (payload: {
    notifications: DesktopNotificationSyncItem[]
    position?: 'bottom-right' | 'top-right' | 'bottom-left' | 'top-left'
    privacyMode?: 'full' | 'hide-text' | 'hide-all'
    quickReplyEnabled?: boolean
  }): Promise<boolean> => ipcContract.invoke('notifications:sync', payload),
  dispatchNotificationAction: (
    action: string,
    payload: Record<string, unknown>
  ): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('notifications:dispatch-action', { action, payload }),
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  on: (channel: string, callback: (...args: any[]) => void): (() => void) =>
    ipcContract.on(channel, callback),
}
