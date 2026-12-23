import { ipcRenderer } from 'electron'
import type { MtprotoDynamicResult } from './ipcTypes'

export const windowApi = {
  minimizeWindow: () => ipcRenderer.invoke('window:minimize'),
  maximizeWindow: () => ipcRenderer.invoke('window:maximize'),
  closeWindow: () => ipcRenderer.invoke('window:close'),
  requestClose: (): Promise<{ action: 'ask' | 'minimize' | 'quit' }> =>
    ipcRenderer.invoke('window:request-close'),
  confirmClose: (action: 'minimize' | 'quit', remember: boolean): Promise<void> =>
    ipcRenderer.invoke('window:confirm-close', { action, remember }),
  isMaximized: () => ipcRenderer.invoke('window:is-maximized'),
  openAccountWindow: (accountId: string): Promise<{ success: boolean; error?: string }> =>
    ipcRenderer.invoke('window:open-account-window', { accountId }),
  showTitlebarMenu: () => ipcRenderer.invoke('window:show-titlebar-menu'),
  flashWindow: (flag: boolean = true): Promise<boolean> =>
    ipcRenderer.invoke('window:flash', flag),
  focusWindow: (): Promise<boolean> =>
    ipcRenderer.invoke('window:focus'),
  syncDesktopNotifications: (payload: {
    notifications: any[]
    position?: 'bottom-right' | 'top-right' | 'bottom-left' | 'top-left'
    privacyMode?: 'full' | 'hide-text' | 'hide-all'
    quickReplyEnabled?: boolean
  }): Promise<boolean> => ipcRenderer.invoke('notifications:sync', payload),
  dispatchNotificationAction: (action: string, payload: any): Promise<MtprotoDynamicResult> =>
    ipcRenderer.invoke('notifications:dispatch-action', { action, payload }),
  on: (channel: string, callback: (...args: any[]) => void) => {
    const subscription = (_event: Electron.IpcRendererEvent, ...args: any[]) => callback(...args)
    ipcRenderer.on(channel, subscription)
    return () => {
      ipcRenderer.removeListener(channel, subscription)
    }
  },
}
