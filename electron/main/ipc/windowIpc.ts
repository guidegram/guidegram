import { app, BrowserWindow, Menu } from 'electron'
import { Logger } from '../../telegram/logger'
import { mainContext } from '../context'
import { registerUniqueIpcHandle } from '../ipcRegistry'
import { openAccountWindow, getOrCreateNotificationWindow, repositionNotificationWindow } from '../trayAndWindows'

let lastSyncedNotifications: any[] = []

export function registerWindowIpc(): void {
  registerUniqueIpcHandle('window:minimize', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender) || mainContext.mainWindow
    win?.minimize()
  })

  registerUniqueIpcHandle('window:maximize', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender) || mainContext.mainWindow
    if (!win) return false
    if (win.isMaximized()) {
      win.unmaximize()
      return false
    } else {
      win.maximize()
      return true
    }
  })

  registerUniqueIpcHandle('window:request-close', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender) || mainContext.mainWindow
    if (win && win !== mainContext.mainWindow) {
      win.close()
      return { action: 'quit' }
    }
    const cfg = mainContext.sessionStore.getConfig()
    if (cfg.closeAction === 'minimize') {
      mainContext.mainWindow?.minimize()
      return { action: 'minimize' }
    } else if (cfg.closeAction === 'quit') {
      mainContext.isQuitting = true
      mainContext.mainWindow?.close()
      return { action: 'quit' }
    }
    // Default or 'ask': renderer will show modal
    return { action: 'ask' }
  })

  registerUniqueIpcHandle('window:confirm-close', (event, { action, remember }: { action: 'minimize' | 'quit'; remember: boolean }) => {
    const win = BrowserWindow.fromWebContents(event.sender) || mainContext.mainWindow
    if (win && win !== mainContext.mainWindow) {
      win.close()
      return
    }
    Logger.info(`[IPC] window:confirm-close action=${action} remember=${remember}`)
    if (remember) {
      mainContext.sessionStore.updateConfig({
        closeAction: action,
        rememberCloseAction: true,
      })
    }
    if (action === 'minimize') {
      mainContext.mainWindow?.minimize()
    } else {
      mainContext.isQuitting = true
      mainContext.mainWindow?.close()
    }
  })

  registerUniqueIpcHandle('window:close', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender) || mainContext.mainWindow
    if (win && win !== mainContext.mainWindow) {
      win.close()
      return
    }
    const cfg = mainContext.sessionStore.getConfig()
    if (cfg.closeAction === 'minimize') {
      mainContext.mainWindow?.minimize()
    } else if (cfg.closeAction === 'quit') {
      mainContext.isQuitting = true
      mainContext.mainWindow?.close()
    } else {
      mainContext.mainWindow?.webContents.send('app:request-close-confirm')
    }
  })

  registerUniqueIpcHandle('window:is-maximized', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender) || mainContext.mainWindow
    return win?.isMaximized() || false
  })

  registerUniqueIpcHandle('window:open-account-window', (_event, { accountId }: { accountId: string }) => {
    if (!accountId) return { success: false, error: 'Account ID required' }
    openAccountWindow(accountId)
    return { success: true }
  })

  registerUniqueIpcHandle('window:flash', (_event, flag: boolean = true) => {
    if (mainContext.mainWindow && !mainContext.mainWindow.isDestroyed()) {
      mainContext.mainWindow.flashFrame(flag)
    }
    return true
  })

  registerUniqueIpcHandle('window:focus', () => {
    if (mainContext.mainWindow && !mainContext.mainWindow.isDestroyed()) {
      if (mainContext.mainWindow.isMinimized()) mainContext.mainWindow.restore()
      if (!mainContext.mainWindow.isVisible()) mainContext.mainWindow.show()
      mainContext.mainWindow.show()
      mainContext.mainWindow.focus()
      mainContext.mainWindow.webContents?.focus()
      mainContext.mainWindow.flashFrame(false)
    }
    return true
  })

  registerUniqueIpcHandle('window:show-titlebar-menu', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender) || mainContext.mainWindow
    if (!win || win.isDestroyed()) return

    const isMax = win.isMaximized()
    const menu = Menu.buildFromTemplate([
      {
        label: isMax ? 'Restore' : 'Maximize',
        click: () => {
          if (isMax) win.unmaximize()
          else win.maximize()
        },
      },
      {
        label: 'Minimize',
        click: () => {
          win.minimize()
        },
      },
      { type: 'separator' },
      {
        label: 'Close (Alt+F4)',
        click: () => {
          win.close()
        },
      },
      { type: 'separator' },
      {
        label: 'Quit Guidegram Completely',
        click: () => {
          mainContext.isQuitting = true
          if (mainContext.tray) {
            mainContext.tray.destroy()
            mainContext.tray = null
          }
          app.quit()
        },
      },
    ])

    menu.popup({ window: win })
  })

  registerUniqueIpcHandle(
    'notifications:sync',
    async (
      _event,
      payload: {
        notifications: any[]
        position?: 'bottom-right' | 'top-right' | 'bottom-left' | 'top-left'
        privacyMode?: 'full' | 'hide-text' | 'hide-all'
        quickReplyEnabled?: boolean
      }
    ) => {
      const { notifications, position = 'bottom-right', privacyMode = 'full', quickReplyEnabled = true } = payload || {}
      lastSyncedNotifications = notifications || []

      if (lastSyncedNotifications.length === 0) {
        if (
          mainContext.notificationWindow &&
          !mainContext.notificationWindow.isDestroyed() &&
          mainContext.notificationWindow.isVisible()
        ) {
          mainContext.notificationWindow.hide()
        }
        return true
      }

      const win = getOrCreateNotificationWindow(position)
      repositionNotificationWindow(position)

      const sendPayload = () => {
        if (!win.isDestroyed() && win.webContents) {
          win.webContents.send('notifications:render', {
            notifications: lastSyncedNotifications,
            position,
            privacyMode,
            quickReplyEnabled,
          })
          if (!win.isVisible()) {
            win.showInactive()
          }
        }
      }

      if (win.webContents.isLoading()) {
        win.webContents.once('did-finish-load', sendPayload)
      } else {
        sendPayload()
      }

      return true
    }
  )

  registerUniqueIpcHandle(
    'notifications:dispatch-action',
    async (_event, { action, payload }: { action: string; payload: any }) => {
      switch (action) {
        case 'dismiss': {
          if (mainContext.mainWindow && !mainContext.mainWindow.isDestroyed()) {
            mainContext.mainWindow.webContents.send('notification:action:dismiss', payload)
          }
          break
        }
        case 'select': {
          if (mainContext.mainWindow && !mainContext.mainWindow.isDestroyed()) {
            if (mainContext.mainWindow.isMinimized()) mainContext.mainWindow.restore()
            if (!mainContext.mainWindow.isVisible()) mainContext.mainWindow.show()
            mainContext.mainWindow.show()
            mainContext.mainWindow.focus()
            mainContext.mainWindow.webContents.send('notification:action:select', payload)
          }
          break
        }
        case 'read': {
          const { accountId, chatId, messageId } = payload || {}
          if (accountId && chatId) {
            try {
              await mainContext.accountManager.markAsRead(accountId, chatId, messageId ? Number(messageId) : undefined)
            } catch (err) {
              Logger.warn('[Notification] markAsRead action error:', err)
            }
          }
          if (mainContext.mainWindow && !mainContext.mainWindow.isDestroyed()) {
            mainContext.mainWindow.webContents.send('notification:action:read', payload)
          }
          break
        }
        case 'reply': {
          const { accountId, chatId, text, replyToMsgId } = payload || {}
          if (accountId && chatId && text) {
            try {
              await mainContext.accountManager.sendMessage(
                accountId,
                chatId,
                text,
                replyToMsgId ? Number(replyToMsgId) : undefined
              )
            } catch (err) {
              Logger.warn('[Notification] quick reply action error:', err)
            }
          }
          if (mainContext.mainWindow && !mainContext.mainWindow.isDestroyed()) {
            mainContext.mainWindow.webContents.send('notification:action:reply', payload)
          }
          break
        }
        case 'mute': {
          const { accountId, chatId } = payload || {}
          if (accountId && chatId) {
            try {
              await mainContext.accountManager.toggleChatNotifications(accountId, chatId, true)
            } catch (err) {
              Logger.warn('[Notification] mute chat action error:', err)
            }
          }
          if (mainContext.mainWindow && !mainContext.mainWindow.isDestroyed()) {
            mainContext.mainWindow.webContents.send('notification:action:mute', payload)
          }
          break
        }
      }
      return true
    }
  )
}
