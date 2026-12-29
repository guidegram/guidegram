import { ipcContract } from './ipcContract'
import type { MtprotoDynamicResult } from './ipcTypes'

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
  showTitlebarMenu: (): Promise<void> => ipcContract.invoke('window:show-titlebar-menu'),
  flashWindow: (flag: boolean = true): Promise<boolean> =>
    ipcContract.invoke('window:flash', flag),
  focusWindow: (): Promise<boolean> =>
    ipcContract.invoke('window:focus'),
  syncDesktopNotifications: (payload: {
    notifications: any[]
    position?: 'bottom-right' | 'top-right' | 'bottom-left' | 'top-left'
    privacyMode?: 'full' | 'hide-text' | 'hide-all'
    quickReplyEnabled?: boolean
  }): Promise<boolean> => ipcContract.invoke('notifications:sync', payload),
  dispatchNotificationAction: (action: string, payload: any): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('notifications:dispatch-action', { action, payload }),
  on: (channel: string, callback: (...args: any[]) => void): (() => void) =>
    ipcContract.on(channel, callback),
}
