import { app, shell, session, powerMonitor } from 'electron'
import path from 'path'
import fs from 'fs'
import { Logger } from '../../telegram/logger'
import { mainContext } from '../context'
import { registerUniqueIpcHandle } from '../ipcRegistry'
import { scrapeLinkPreview } from '../linkPreview'
import { ProxyManager } from '../../telegram/proxyManager'
import { memoryMonitor } from '../../memoryMonitor'
import { SafeDownloader } from '../../safeDownloader'
import { crashRecoveryManager } from '../../crashRecovery'
import { StorageGuardrails } from '../../storageGuardrails'
import { DohResolver } from '../../telegram/dohResolver'
import { SqliteTuner } from '../../telegram/sqliteTuner'
import { IpcSecurityFilter } from '../../ipcSecurityFilter'
import { networkReconnectManager } from '../../telegram/reconnectManager'
import { memoryPressureManager } from '../../memoryPressureManager'
import { swrCache } from '../../swrCache'
import { powerLifecycleManager } from '../../powerLifecycleManager'

export function registerSystemIpcPart1(): void {
  registerUniqueIpcHandle('app:get-version', () => {
    return app.getVersion()
  })

  registerUniqueIpcHandle('system:check-for-updates', async () => {
    const cfg = mainContext.sessionStore.getConfig()
    const activeProxy = cfg.proxies.find((p) => p.enabled)
    const info = await mainContext.updateManager.checkForUpdates(activeProxy)
    if (info && info.hasUpdate && mainContext.mainWindow && !mainContext.mainWindow.isDestroyed()) {
      mainContext.mainWindow.webContents.send('app:update-available', info)
    }
    return info
  })

  registerUniqueIpcHandle('system:install-update', async (_event, { downloadUrl, version }: { downloadUrl: string; version?: string }) => {
    const appDir = mainContext.isDev
      ? path.resolve(mainContext.electronDir, '..')
      : path.dirname(app.getPath('exe'))
    return mainContext.updateManager.performPortableUpdate(downloadUrl, appDir, mainContext.portableDataDir, version, (progress) => {
      if (mainContext.mainWindow && !mainContext.mainWindow.isDestroyed()) {
        mainContext.mainWindow.webContents.send('app:update-progress', progress)
      }
    })
  })

  registerUniqueIpcHandle('telegram:get-mtproto-status', async () => {
    return mainContext.accountManager.getMtprotoStatus()
  })

  registerUniqueIpcHandle('system:save-temp-file', async (_event, { buffer, filename }: { buffer: ArrayBuffer | Uint8Array; filename: string }) => {
    const tempDir = app.getPath('temp')
    const sanitized = SafeDownloader.sanitizeFilename(filename, 'temp_media.bin')
    const safeTarget = SafeDownloader.resolveSafePath(tempDir, sanitized)
    const nonColliding = SafeDownloader.getNonCollidingPath(safeTarget)
    const nodeBuf = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer as any)
    await fs.promises.writeFile(nonColliding, nodeBuf)
    return nonColliding
  })

  registerUniqueIpcHandle('temp:save-file', async (_event, params: { buffer: ArrayBuffer | Uint8Array; filename: string }) => {
    const tempDir = app.getPath('temp')
    const sanitized = SafeDownloader.sanitizeFilename(params.filename, 'temp_file.bin')
    const safeTarget = SafeDownloader.resolveSafePath(tempDir, sanitized)
    const nonColliding = SafeDownloader.getNonCollidingPath(safeTarget)
    const nodeBuf = Buffer.isBuffer(params.buffer) ? params.buffer : Buffer.from(params.buffer as any)
    await fs.promises.writeFile(nonColliding, nodeBuf)
    return nonColliding
  })

  registerUniqueIpcHandle('system:show-in-folder', async (_event, { filePath }: { filePath: string }) => {
    if (!filePath || typeof filePath !== 'string') return false
    try {
      const normalized = path.normalize(filePath)
      if (!StorageGuardrails.isPathWithinAuthorizedBounds(normalized)) {
        Logger.warn(`[IPC] Access denied for system:show-in-folder: "${normalized}" outside authorized bounds.`)
        return false
      }
      shell.showItemInFolder(normalized)
      return true
    } catch (err) {
      Logger.warn('[IPC] showItemInFolder error:', err)
      return false
    }
  })

  registerUniqueIpcHandle('system:open-external', async (_event, { url }: { url: string }) => {
    if (!url || typeof url !== 'string') return
    let targetUrl = url.trim()
    if (!targetUrl) return

    // 1. Normalize protocol-relative URLs
    if (targetUrl.startsWith('//')) {
      targetUrl = `https:${targetUrl}`
    }

    // 2. Normalize scheme-less URLs (e.g. google.com, www.site.org, t.me/user)
    if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(targetUrl) && !targetUrl.startsWith('mailto:') && !targetUrl.startsWith('tel:')) {
      targetUrl = `https://${targetUrl}`
    }

    // 3. Security verification: Allow only web and safe standard protocols
    try {
      const parsed = new URL(targetUrl)
      const allowedProtocols = ['http:', 'https:', 'tg:', 'mailto:', 'tel:']
      if (!allowedProtocols.includes(parsed.protocol)) {
        Logger.warn(`[IPC] Blocked unsafe external URL protocol: ${parsed.protocol} for ${targetUrl}`)
        return
      }
    } catch {
      if (!targetUrl.startsWith('tg://')) {
        Logger.warn(`[IPC] Malformed external URL format: ${targetUrl}`)
        return
      }
    }

    try {
      await shell.openExternal(targetUrl)
    } catch (err: any) {
      Logger.warn(`[IPC] shell.openExternal failed for ${targetUrl}:`, err?.message || err)

      // Fallback 1: If tg:// protocol is unmapped on the OS, convert to t.me web URL
      if (targetUrl.startsWith('tg://')) {
        let webUrl = targetUrl
          .replace(/^tg:\/\/resolve\?(?:.*&)?domain=([a-zA-Z0-9_]+)(?:&post=([0-9]+))?.*$/, 'https://t.me/$1/$2')
          .replace(/^tg:\/\/join\?(?:.*&)?invite=([a-zA-Z0-9_-]+).*$/, 'https://t.me/+$1')
          .replace(/^tg:\/\/proxy\?/, 'https://t.me/proxy?')
          .replace(/^tg:\/\/socks\?/, 'https://t.me/socks?')
        if (webUrl.endsWith('/undefined')) webUrl = webUrl.replace('/undefined', '')
        if (webUrl !== targetUrl && webUrl.startsWith('https://')) {
          try {
            await shell.openExternal(webUrl)
            return
          } catch (_) {}
        }
      }

      // Fallback 2: Windows OS cmd start fallback
      if (process.platform === 'win32') {
        try {
          const { execFile } = await import('child_process')
          execFile('cmd.exe', ['/c', 'start', '', targetUrl], (cmdErr) => {
            if (cmdErr) Logger.error(`[IPC] Windows cmd.exe start fallback failed for ${targetUrl}:`, cmdErr)
          })
        } catch (fbErr) {
          Logger.error(`[IPC] Windows start fallback invocation error:`, fbErr)
        }
      }
    }
  })

  registerUniqueIpcHandle('web:get-link-preview', async (_event, { url, accountId }: { url: string; accountId?: string }) => {
    if (accountId) {
      try {
        const mtprotoPreview = await mainContext.accountManager.getWebPagePreview(accountId, url)
        if (mtprotoPreview) return mtprotoPreview
      } catch (_) {}
    }
    return scrapeLinkPreview(url)
  })

  registerUniqueIpcHandle('system:get-portable-data-path', async () => {
    return mainContext.sessionStore.getDataDirectory()
  })

  memoryMonitor.registerIpc()

  memoryPressureManager.setTotalRssProvider(() => {
    try {
      const metrics = app.getAppMetrics()
      let totalKb = 0
      for (const m of metrics) {
        totalKb += m.memory?.workingSetSize || 0
      }
      return Math.round((totalKb / 1024) * 100) / 100
    } catch {
      return 0
    }
  })

  memoryPressureManager.registerHandler('elevated', 'swr_cache', () => {
    swrCache.clear()
  })

  memoryPressureManager.registerHandler('elevated', 'account_manager', () => {
    mainContext.accountManager.purgeStaleCaches()
  })

  memoryPressureManager.registerHandler('elevated', 'renderer_trim', () => {
    if (mainContext.mainWindow && !mainContext.mainWindow.isDestroyed()) {
      IpcSecurityFilter.safeSend(mainContext.mainWindow.webContents, 'system:memory-trim', { reason: 'elevated-pressure' })
    }
  })

  memoryPressureManager.registerHandler('critical', 'all_caches', () => {
    swrCache.clear()
    mainContext.accountManager.purgeStaleCaches()
    const sess: any = session.defaultSession
    if (typeof sess.clearImageCache === 'function') {
      sess.clearImageCache().catch(() => {})
    }
    sess.clearCache().catch(() => {})
    if (mainContext.mainWindow && !mainContext.mainWindow.isDestroyed()) {
      IpcSecurityFilter.safeSend(mainContext.mainWindow.webContents, 'system:memory-trim', { reason: 'critical-pressure' })
    }
  })

  memoryPressureManager.start(30_000)

  powerLifecycleManager.updateDependencies({
    powerMonitor,
    accountManager: mainContext.accountManager,
    networkReconnectManager,
    dohResolver: DohResolver,
    sqliteTuner: SqliteTuner,
    getDatabase: () => (mainContext.accountManager as any).database,
    getProxyConfig: () => mainContext.sessionStore.getConfig()?.proxies?.find((p) => p.enabled),
    testProxyPing: (proxy: any) => ProxyManager.testProxyPing(proxy),
    broadcastWebContents: (channel: string, payload: any) => {
      if (mainContext.mainWindow && !mainContext.mainWindow.isDestroyed()) {
        IpcSecurityFilter.safeSend(mainContext.mainWindow.webContents, channel, payload)
      }
    },
  })

  powerLifecycleManager.init()

  registerUniqueIpcHandle('system:get-crash-reports', () => {
    return crashRecoveryManager.getCrashReports()
  })

  registerUniqueIpcHandle('system:purge-crash-reports', () => {
    return crashRecoveryManager.purgeCrashReports()
  })

  registerUniqueIpcHandle('telegram:system-get-config', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.systemGetConfig(accountId)
    } catch (err: any) {
      Logger.warn(`[IPC] systemGetConfig error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:system-get-app-config', async (_event, { accountId, hash }) => {
    try {
      return await mainContext.accountManager.systemGetAppConfig(accountId, hash)
    } catch (err: any) {
      Logger.warn(`[IPC] systemGetAppConfig error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:system-get-nearest-dc', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.systemGetNearestDc(accountId)
    } catch (err: any) {
      Logger.warn(`[IPC] systemGetNearestDc error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:system-phone-get-call-config', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.systemPhoneGetCallConfig(accountId)
    } catch (err: any) {
      Logger.warn(`[IPC] systemPhoneGetCallConfig error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:system-stats-get-broadcast-stats', async (_event, { accountId, channelId, dark }) => {
    try {
      return await mainContext.accountManager.systemStatsGetBroadcastStats(accountId, channelId, dark)
    } catch (err: any) {
      Logger.warn(`[IPC] systemStatsGetBroadcastStats error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:system-chatlists-get-exported-invites', async (_event, { accountId, chatlistId }) => {
    try {
      return await mainContext.accountManager.systemChatlistsGetExportedInvites(accountId, chatlistId)
    } catch (err: any) {
      Logger.warn(`[IPC] systemChatlistsGetExportedInvites error:`, err)
      return []
    }
  })
}
