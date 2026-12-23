import { app, BrowserWindow, Tray, Menu, session } from 'electron'
import path from 'path'
import fs from 'fs'
import { Logger } from '../telegram/logger'
import { SecurityGuardrails } from '../securityGuardrails'
import { crashRecoveryManager } from '../crashRecovery'
import { DeepLinkHandler } from '../deepLinkHandler'
import { IpcSecurityFilter } from '../ipcSecurityFilter'
import { privacyProtectionGuard } from '../privacyProtectionGuard'
import { dragDropSanitizer } from '../dragDropSanitizer'
import { memoryPressureManager } from '../memoryPressureManager'
import { swrCache } from '../swrCache'
import { mainContext } from './context'
import { getAppIcon, getTrayIcon, broadcastToAllWindows } from './windowIcons'
import {
  getOrCreateNotificationWindow,
  repositionNotificationWindow,
  openAccountWindow,
  openMiniAppWindow,
} from './auxiliaryWindows'

export {
  broadcastToAllWindows,
  getOrCreateNotificationWindow,
  repositionNotificationWindow,
  openAccountWindow,
  openMiniAppWindow,
}

export function createTray(): void {
  if (mainContext.tray) return

  const trayIcon = getTrayIcon()
  const tray = new Tray(trayIcon)
  mainContext.tray = tray
  tray.setToolTip('Guidegram')

  const contextMenu = Menu.buildFromTemplate([
    {
      label: 'Open Guidegram',
      click: () => {
        const win = mainContext.mainWindow
        if (win) {
          if (win.isMinimized()) win.restore()
          win.show()
          win.focus()
        } else {
          createWindow()
        }
      },
    },
    {
      label: 'Check for Updates...',
      click: async () => {
        const win = mainContext.mainWindow
        if (win) {
          win.show()
          win.focus()
        }
        const cfg = mainContext.sessionStore.getConfig()
        const activeProxy = cfg.proxies.find((p) => p.enabled)
        try {
          const info = await mainContext.updateManager.checkForUpdates(activeProxy)
          if (info && info.hasUpdate && win && !win.isDestroyed()) {
            win.webContents.send('app:update-available', info)
          }
        } catch (e) {
          Logger.warn('[Tray] Check updates error:', e)
        }
      },
    },
    { type: 'separator' },
    {
      label: 'Quit Guidegram',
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

  tray.setContextMenu(contextMenu)

  const showMainWindow = () => {
    const win = mainContext.mainWindow
    if (!win || win.isDestroyed()) {
      createWindow()
      return
    }
    if (win.isMinimized()) win.restore()
    if (!win.isVisible()) win.show()
    win.focus()
    win.setAlwaysOnTop(true)
    win.show()
    win.focus()
    win.setAlwaysOnTop(false)
  }

  tray.on('click', showMainWindow)
  tray.on('double-click', showMainWindow)
}

export function createWindow(): void {
  Logger.info('[Window] Creating main application window...')
  SecurityGuardrails.configureSecurityHeaders()
  SecurityGuardrails.configurePermissionLockdown()

  const win = new BrowserWindow({
    width: 1260,
    height: 840,
    minWidth: 960,
    minHeight: 640,
    center: true,
    show: false,
    backgroundColor: '#08090C',
    title: 'Guidegram',
    frame: false,
    icon: getAppIcon(),
    webPreferences: SecurityGuardrails.getHardenedWebPreferences({
      preload: path.join(mainContext.electronDir, 'preload.cjs'),
      sandbox: true,
    }) as any,
  })
  mainContext.mainWindow = win

  SecurityGuardrails.attachSecureWindowHandlers(win, true)
  privacyProtectionGuard.attachWindow(win)
  dragDropSanitizer.attachToWebContents(win.webContents)

  win.once('ready-to-show', () => {
    Logger.info('[Window] Window is ready to show. Displaying now.')
    if (!win.isDestroyed()) {
      if (win.isMinimized()) win.restore()
      win.show()
      win.focus()
      win.webContents?.focus()
    }
  })

  let lastFocusProfileSync = 0
  win.on('focus', () => {
    if (!win.isDestroyed()) {
      win.webContents?.focus()
      const now = Date.now()
      if (now - lastFocusProfileSync > 120_000) {
        lastFocusProfileSync = now
        mainContext.accountManager?.syncAllActiveAccountsProfile?.().catch(() => {})
      }
    }
  })

  const trimWindowCaches = (reason: string) => {
    try {
      const sess: any = session.defaultSession
      if (typeof sess.clearImageCache === 'function') sess.clearImageCache().catch(() => {})
      else sess.clearCache().catch(() => {})
      if (!win.isDestroyed()) {
        IpcSecurityFilter.safeSend(win.webContents, 'system:memory-trim', { reason })
      }
      mainContext.accountManager?.purgeStaleCaches?.()
      swrCache.pruneExpired()
      if (reason === 'window-minimized') {
        memoryPressureManager.evaluatePressure().catch(() => {})
      }
    } catch {}
  }

  win.on('minimize', () => trimWindowCaches('window-minimized'))
  win.on('hide', () => trimWindowCaches('window-hidden'))

  win.webContents.on('did-finish-load', () => {
    Logger.info('[Renderer] Main HTML content loaded successfully.')
    if (!win.isDestroyed() && !win.isVisible()) {
      win.show()
      win.focus()
    }
    try {
      const updateMarkerPath = path.join(mainContext.portableDataDir, 'temp', 'update_completed.json')
      if (fs.existsSync(updateMarkerPath)) {
        const markerRaw = fs.readFileSync(updateMarkerPath, 'utf-8').replace(/^\uFEFF/, '').trim()
        const marker = JSON.parse(markerRaw)
        fs.unlinkSync(updateMarkerPath)
        Logger.info(`[Main] Detected fresh update to v${marker.version || app.getVersion()}. Notifying renderer...`)
        win.webContents.send('app:update-installed', marker)
      }
    } catch (markerErr) {
      Logger.warn('[Main] Error reading update marker:', markerErr)
    }

    try {
      const rawDeepLink = DeepLinkHandler.extractDeepLinkFromArgv(process.argv)
      if (rawDeepLink) {
        const parsed = DeepLinkHandler.parseAndValidateDeepLink(rawDeepLink)
        if (parsed) {
          Logger.info(`[DeepLink] Dispatching startup deep link: ${parsed.scheme}://${parsed.action}`)
          DeepLinkHandler.dispatchDeepLink(win, parsed)
        }
      }
    } catch (deepLinkErr) {
      Logger.warn('[DeepLink] Error checking startup deep link:', deepLinkErr)
    }
  })

  win.webContents.on('did-fail-load', (_event, errorCode, errorDescription, validatedURL) => {
    Logger.error(`[Renderer] Failed to load URL: ${validatedURL}, Code: ${errorCode}, Description: ${errorDescription}`)
  })
  win.webContents.on('render-process-gone', (_event, details) => {
    Logger.error('[Renderer] Renderer process gone / crashed:', details)
    crashRecoveryManager.handleRendererCrash(win, details)
  })
  win.webContents.on('unresponsive', () => {
    Logger.warn('[Renderer] Window became unresponsive.')
  })
  win.webContents.on('console-message', (_event, level, message, line, sourceId) => {
    const levelName = level === 3 ? 'ERROR' : level === 2 ? 'WARN' : 'INFO'
    const cleanSource = sourceId ? path.basename(sourceId) : 'app'
    if (level >= 2) Logger.warn(`[Renderer:${levelName}] (${cleanSource}:${line}) ${message}`)
    else Logger.info(`[Renderer:${levelName}] ${message}`)
  })

  if (process.env.VITE_DEV_SERVER_URL) {
    Logger.info(`[Window] Loading Vite Dev Server: ${process.env.VITE_DEV_SERVER_URL}`)
    win.loadURL(process.env.VITE_DEV_SERVER_URL)
  } else {
    const htmlPath = path.join(mainContext.electronDir, '../dist/index.html')
    Logger.info(`[Window] Loading production bundle: ${htmlPath}`)
    win.loadFile(htmlPath)
  }

  win.on('close', (event) => {
    if (mainContext.isQuitting) return
    const cfg = mainContext.sessionStore ? mainContext.sessionStore.getConfig() : null
    const action = cfg?.closeAction || 'ask'
    if (action === 'minimize') {
      event.preventDefault()
      win.minimize()
      Logger.info('[Window] Close event intercepted: window minimized to taskbar.')
      return
    }
    if (action === 'ask') {
      event.preventDefault()
      win.show()
      win.focus()
      win.webContents.send('app:request-close-confirm')
      Logger.info('[Window] Close event intercepted: prompting user for confirmation.')
      return
    }
    Logger.info('[Window] Close event proceeding: action is quit.')
  })

  win.on('closed', () => {
    Logger.info('[Window] Main window closed.')
    mainContext.mainWindow = null
  })
}
