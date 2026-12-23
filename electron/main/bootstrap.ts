import { app, BrowserWindow, session, protocol } from 'electron'
import path from 'path'
import fs from 'fs'
import { SessionStore } from '../telegram/sessionStore'
import { AccountManager } from '../telegram/accountManager'
import { ProxyManager } from '../telegram/proxyManager'
import { Logger } from '../telegram/logger'
import { UpdateManager } from '../telegram/updateManager'
import { mcpEventBus } from '../mcp/eventBus'
import { GuidegramMcpServer } from '../mcp/mcpServer'
import { crashRecoveryManager } from '../crashRecovery'
import { StorageGuardrails } from '../storageGuardrails'
import { DeepLinkHandler } from '../deepLinkHandler'
import { WebrtcSecurityGuard } from '../webrtcSecurityGuard'
import { passcodeGuard } from '../passcodeGuard'
import { AccountExportService } from '../telegram/accountExportService'
import { mainContext } from './context'
import { registerMediaProtocols } from './mediaProtocol'
import { broadcastToAllWindows } from './windowIcons'
import { initPortableLocator, installProcessErrorGuards, readPortableLocator } from './processAndLocator'

export { readPortableLocator }

export function bootstrapApp(electronDir: string): void {
  mainContext.electronDir = electronDir
  mainContext.isDev = !app.isPackaged

  protocol.registerSchemesAsPrivileged([
    {
      scheme: 'guidegram-media',
      privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, bypassCSP: true },
    },
    {
      scheme: 'telegram-photo',
      privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, bypassCSP: true },
    },
  ])

  app.name = 'Guidegram'
  app.setName('Guidegram')
  app.setAppUserModelId('com.guidegram.desktop')

  app.commandLine.appendSwitch('enable-gpu-rasterization')
  app.commandLine.appendSwitch('enable-zero-copy')
  app.commandLine.appendSwitch('enable-features', 'CanvasOopRasterization')
  app.commandLine.appendSwitch('js-flags', '--max-old-space-size=512')
  app.commandLine.appendSwitch('renderer-process-limit', '2')
  app.commandLine.appendSwitch('disk-cache-size', '67108864')
  app.commandLine.appendSwitch('media-cache-size', '33554432')

  WebrtcSecurityGuard.applyCommandLineSwitches(app, false)

  const dataDirOverride = process.env.GUIDEGRAM_DATA_DIR?.trim()
  const portableDataDir = dataDirOverride
    ? path.resolve(dataDirOverride)
    : mainContext.isDev
      ? path.resolve(electronDir, '../data')
      : path.join(path.dirname(app.getPath('exe')), 'data')

  mainContext.portableDataDir = portableDataDir
  app.setPath('userData', portableDataDir)
  passcodeGuard.init(portableDataDir)
  StorageGuardrails.setApp(app)

  const hasSingleInstanceLock = app.requestSingleInstanceLock()
  if (!hasSingleInstanceLock) {
    app.quit()
    process.exit(0)
  }

  const systemAppDataDir = app.getPath('appData')
  const locatorDir = path.join(systemAppDataDir, 'Guidegram')
  initPortableLocator(locatorDir, app.getPath('exe'), portableDataDir)

  Logger.initialize(portableDataDir)
  installProcessErrorGuards()
}

export function registerAppLifecycleHandlers(createWindowFn: () => void): void {
  mainContext.createWindowFn = createWindowFn

  app.on('second-instance', (_event, commandLine) => {
    Logger.info('[App] Second instance launch detected.')
    const isHeadless = Array.isArray(commandLine)
      ? commandLine.some((arg) => typeof arg === 'string' && arg.includes('--headless'))
      : typeof commandLine === 'string' && (commandLine as string).includes('--headless')

    if (isHeadless) {
      Logger.info('[App] Second instance launch was headless (--headless). Keeping window state intact.')
      return
    }

    Logger.info('[App] Focusing primary window for user interaction.')
    const win = mainContext.mainWindow
    if (win && !win.isDestroyed()) {
      if (win.isMinimized()) win.restore()
      if (!win.isVisible()) win.show()
      win.show()
      win.focus()
      win.webContents?.focus()
      win.flashFrame(false)

      const rawDeepLink = DeepLinkHandler.extractDeepLinkFromArgv(commandLine)
      if (rawDeepLink) {
        const parsed = DeepLinkHandler.parseAndValidateDeepLink(rawDeepLink)
        if (parsed) {
          Logger.info(`[DeepLink] Dispatched deep link: ${parsed.scheme}://${parsed.action}`)
          DeepLinkHandler.dispatchDeepLink(win, parsed)
        } else {
          Logger.warn(`[DeepLink] Rejected invalid or malicious deep link: "${rawDeepLink}"`)
        }
      }
    } else {
      createWindowFn()
    }
  })

  app.on('open-url', (event, url) => {
    event.preventDefault()
    const parsed = DeepLinkHandler.parseAndValidateDeepLink(url)
    const win = mainContext.mainWindow
    if (parsed && win && !win.isDestroyed()) {
      Logger.info(`[DeepLink] Dispatched open-url: ${parsed.scheme}://${parsed.action}`)
      DeepLinkHandler.dispatchDeepLink(win, parsed)
    }
  })

  app.on('window-all-closed', () => {
    Logger.info('[App] All windows closed.')
    const mcpConfig = mainContext.sessionStore?.getConfig()?.mcp
    const isHeadless = process.argv.includes('--headless')
    if (isHeadless || (mcpConfig?.enabled && !mainContext.isQuitting)) {
      Logger.info('[App] Keeping background process active for MCP AI agents and system tray.')
      return
    }
    if (process.platform !== 'darwin') {
      app.quit()
    }
  })

  app.on('before-quit', () => {
    mainContext.isQuitting = true
    try {
      mainContext.mcpServer?.stop()
    } catch {}
    Logger.info('[App] Application quitting. Flushing pending audit logs...')
    mainContext.sessionStore?.flushAllAuditsSync()
    try {
      mainContext.accountManager?.activityTrackerService.flushSync()
    } catch (_) {}
  })
}

export function initializeCoreServices(): void {
  Logger.info('[App] Electron app is ready. Initializing SessionStore & AccountManager...')
  DeepLinkHandler.registerProtocolClients()
  registerMediaProtocols()

  const sessionStore = new SessionStore(mainContext.portableDataDir)
  mainContext.sessionStore = sessionStore

  const guidegramRootDir = app.isPackaged ? path.dirname(app.getPath('exe')) : process.cwd()
  const guidegramDownloadsDir = path.join(guidegramRootDir, 'downloads')
  if (!fs.existsSync(guidegramDownloadsDir)) {
    try { fs.mkdirSync(guidegramDownloadsDir, { recursive: true }) } catch {}
  }

  StorageGuardrails.addAllowedRoot(sessionStore.getDataDirectory())
  StorageGuardrails.addAllowedRoot(path.join(sessionStore.getDataDirectory(), 'media_cache'))
  StorageGuardrails.addAllowedRoot(guidegramRootDir)
  StorageGuardrails.addAllowedRoot(guidegramDownloadsDir)

  session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
    callback(permission === 'media')
  })
  session.defaultSession.setPermissionCheckHandler((_webContents, permission) => {
    return permission === 'media'
  })

  mainContext.accountManager = new AccountManager(sessionStore, (event, payload) => {
    try {
      mcpEventBus.dispatch(event, payload)
    } catch (err) {
      Logger.warn('[MCP] Event bus dispatch warning:', err)
    }
    broadcastToAllWindows(event, payload)
  })

  ProxyManager.init(
    (proxies) => {
      const win = mainContext.mainWindow
      if (win && !win.isDestroyed()) {
        win.webContents.send('proxy:harvested-updated', { proxies })
      }
    },
    () => mainContext.accountManager.getActiveClient()
  )
  const harvestTimer = setTimeout(() => {
    ProxyManager.startAutoHarvest()
  }, 8_000)
  if (harvestTimer.unref) harvestTimer.unref()

  const auditSanitizeTimer = setTimeout(() => {
    sessionStore?.sanitizeAllExistingAuditFilesAsync().catch((err) => {
      Logger.warn('[Main] Deferred audit sanitation warning:', err)
    })
  }, 10_000)
  if (auditSanitizeTimer.unref) auditSanitizeTimer.unref()

  mainContext.updateManager = new UpdateManager()
  mainContext.accountExportService = new AccountExportService(sessionStore)
}

export function startBackgroundServices(createWindowFn: () => void): void {
  try {
    mainContext.mcpServer = new GuidegramMcpServer(
      mainContext.accountManager,
      mainContext.sessionStore,
      undefined,
      mcpEventBus
    )
    mainContext.mcpServer.start().catch((err) => {
      Logger.warn('[Main] MCP Server startup warning:', err)
    })
  } catch (err) {
    Logger.error('[Main] Failed to initialize GuidegramMcpServer:', err)
  }

  mainContext.updateManager.startHourlyCheck(
    (updateInfo) => {
      Logger.info(`[Main] Update found: v${updateInfo.latestVersion}`)
      const win = mainContext.mainWindow
      if (win && !win.isDestroyed()) {
        win.webContents.send('app:update-available', updateInfo)
      }
    },
    () => {
      const cfg = mainContext.sessionStore.getConfig()
      return cfg.proxies.find((p) => p.enabled)
    }
  )

  setTimeout(() => {
    mainContext.accountManager.initialize().catch((err) => {
      Logger.warn('[Main] Background account init warning:', err)
    })
  }, 150)

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindowFn()
    else mainContext.mainWindow?.show()
  })
}
