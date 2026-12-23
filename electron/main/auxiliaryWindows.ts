import { BrowserWindow, screen } from 'electron'
import path from 'path'
import { Logger } from '../telegram/logger'
import { SecurityGuardrails } from '../securityGuardrails'
import { privacyProtectionGuard } from '../privacyProtectionGuard'
import { dragDropSanitizer } from '../dragDropSanitizer'
import { mainContext } from './context'
import { getAppIcon } from './windowIcons'
import { registerMediaProtocols } from './mediaProtocol'

export function repositionNotificationWindow(position: string = 'bottom-right'): void {
  const win = mainContext.notificationWindow
  if (!win || win.isDestroyed()) return
  const primaryDisplay = screen.getPrimaryDisplay()
  const { workArea } = primaryDisplay
  const width = 400
  const height = 520

  let x = workArea.x + workArea.width - width - 16
  let y = workArea.y + workArea.height - height - 16

  if (position === 'top-right') {
    x = workArea.x + workArea.width - width - 16
    y = workArea.y + 16
  } else if (position === 'top-left') {
    x = workArea.x + 16
    y = workArea.y + 16
  } else if (position === 'bottom-left') {
    x = workArea.x + 16
    y = workArea.y + workArea.height - height - 16
  }

  win.setBounds({ x, y, width, height })
}

export function getOrCreateNotificationWindow(position: string = 'bottom-right'): BrowserWindow {
  if (mainContext.notificationWindow && !mainContext.notificationWindow.isDestroyed()) {
    repositionNotificationWindow(position)
    return mainContext.notificationWindow
  }

  const primaryDisplay = screen.getPrimaryDisplay()
  const { workArea } = primaryDisplay
  const width = 400
  const height = 520

  let x = workArea.x + workArea.width - width - 16
  let y = workArea.y + workArea.height - height - 16

  if (position === 'top-right') {
    x = workArea.x + workArea.width - width - 16
    y = workArea.y + 16
  } else if (position === 'top-left') {
    x = workArea.x + 16
    y = workArea.y + 16
  } else if (position === 'bottom-left') {
    x = workArea.x + 16
    y = workArea.y + workArea.height - height - 16
  }

  const win = new BrowserWindow({
    width,
    height,
    x,
    y,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    show: false,
    hasShadow: false,
    focusable: true,
    backgroundColor: '#00000000',
    webPreferences: SecurityGuardrails.getHardenedWebPreferences({
      preload: path.join(mainContext.electronDir, 'preload.cjs'),
      sandbox: true,
    }) as any,
  })

  mainContext.notificationWindow = win
  win.setAlwaysOnTop(true, 'screen-saver')
  win.setVisibleOnAllWorkspaces(true)
  SecurityGuardrails.attachSecureWindowHandlers(win, false)

  if (process.env.VITE_DEV_SERVER_URL) {
    win.loadURL(`${process.env.VITE_DEV_SERVER_URL}?window=notifications`)
  } else {
    const htmlPath = path.join(mainContext.electronDir, '../dist/index.html')
    win.loadFile(htmlPath, { query: { window: 'notifications' } })
  }

  win.on('closed', () => {
    mainContext.notificationWindow = null
  })

  return win
}

export function openMiniAppWindow(url: string, title = 'Telegram Mini App'): BrowserWindow {
  const win = new BrowserWindow({
    width: 480,
    height: 760,
    minWidth: 360,
    minHeight: 520,
    title,
    backgroundColor: '#0F1117',
    icon: getAppIcon(),
    webPreferences: SecurityGuardrails.getHardenedWebPreferences({
      sandbox: true,
    }) as any,
  })

  mainContext.activeMiniApps.add(win)
  win.setMenu(null)
  SecurityGuardrails.attachSecureWindowHandlers(win, false)

  win.webContents.on('dom-ready', () => {
    win.webContents.executeJavaScript(`
      if (!window.Telegram) window.Telegram = {};
      if (!window.Telegram.WebApp) {
        window.Telegram.WebApp = {
          initData: "",
          initDataUnsafe: {},
          version: "8.0",
          platform: "tdesktop",
          colorScheme: "dark",
          themeParams: {
            bg_color: "#0F1117",
            text_color: "#FFFFFF",
            hint_color: "#7E8597",
            link_color: "#6366F1",
            button_color: "#6366F1",
            button_text_color: "#FFFFFF",
            secondary_bg_color: "#181B26"
          },
          isExpanded: true,
          viewportHeight: window.innerHeight,
          viewportStableHeight: window.innerHeight,
          headerColor: "#0F1117",
          backgroundColor: "#0F1117",
          BackButton: {
            isVisible: false,
            show: function() { this.isVisible = true; },
            hide: function() { this.isVisible = false; },
            onClick: function(cb) { window.addEventListener('popstate', cb); }
          },
          MainButton: {
            text: "CONTINUE",
            color: "#6366F1",
            textColor: "#FFFFFF",
            isVisible: false,
            isActive: true,
            isProgressVisible: false,
            setText: function(t) { this.text = t; },
            onClick: function(cb) {},
            show: function() { this.isVisible = true; },
            hide: function() { this.isVisible = false; },
            enable: function() { this.isActive = true; },
            disable: function() { this.isActive = false; }
          },
          HapticFeedback: {
            impactOccurred: function() {},
            notificationOccurred: function() {},
            selectionChanged: function() {}
          },
          ready: function() {},
          expand: function() {},
          close: function() { window.close(); },
          openLink: function(url) { window.open(url, '_blank'); },
          openTelegramLink: function(url) { window.open(url, '_blank'); },
          sendData: function(data) {}
        };
      }
    `).catch(() => {})
  })

  win.on('closed', () => {
    mainContext.activeMiniApps.delete(win)
  })

  win.loadURL(url)
  return win
}

export function openAccountWindow(accountId: string): BrowserWindow {
  Logger.info(`[Window] Opening dedicated window for account: ${accountId}`)
  const existing = mainContext.accountWindows.get(accountId)
  if (existing && !existing.isDestroyed()) {
    if (existing.isMinimized()) existing.restore()
    existing.show()
    existing.focus()
    existing.webContents?.focus()
    return existing
  }

  const safePartitionId = accountId.replace(/[^a-zA-Z0-9_-]/g, '_')
  const accWin = new BrowserWindow({
    width: 1260,
    height: 840,
    minWidth: 960,
    minHeight: 640,
    center: true,
    show: false,
    backgroundColor: '#08090C',
    title: `Guidegram - Account ${accountId}`,
    frame: false,
    icon: getAppIcon(),
    webPreferences: {
      ...SecurityGuardrails.getHardenedWebPreferences({
        preload: path.join(mainContext.electronDir, 'preload.cjs'),
        sandbox: true,
      }),
      partition: `persist:account-${safePartitionId}`,
    } as any,
  })

  const accSession = accWin.webContents.session
  SecurityGuardrails.configureSecurityHeaders(accSession)
  SecurityGuardrails.configurePermissionLockdown(accSession)
  registerMediaProtocols(accSession)
  SecurityGuardrails.attachSecureWindowHandlers(accWin, true)
  privacyProtectionGuard.attachWindow(accWin)
  dragDropSanitizer.attachToWebContents(accWin.webContents)

  mainContext.accountWindows.set(accountId, accWin)

  accWin.once('ready-to-show', () => {
    Logger.info(`[Window] Dedicated account window for ${accountId} ready to show.`)
    if (!accWin.isDestroyed()) {
      accWin.show()
      accWin.focus()
      accWin.webContents?.focus()
    }
  })

  accWin.on('closed', () => {
    Logger.info(`[Window] Dedicated window for account ${accountId} closed.`)
    mainContext.accountWindows.delete(accountId)
  })

  if (process.env.VITE_DEV_SERVER_URL) {
    accWin.loadURL(`${process.env.VITE_DEV_SERVER_URL}?accountId=${encodeURIComponent(accountId)}`)
  } else {
    const htmlPath = path.join(mainContext.electronDir, '../dist/index.html')
    accWin.loadFile(htmlPath, { query: { accountId } })
  }

  return accWin
}
