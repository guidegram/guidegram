import { dialog, session } from 'electron'
import path from 'path'
import fs from 'fs'
import { Logger } from '../../telegram/logger'
import { mainContext } from '../context'
import { registerUniqueIpcHandle } from '../ipcRegistry'
import { readPortableLocator } from '../bootstrap'
import { SessionStore } from '../../telegram/sessionStore'
import { AccountManager } from '../../telegram/accountManager'
import { StorageGuardrails } from '../../storageGuardrails'
import { SqliteTuner } from '../../telegram/sqliteTuner'
import { sqliteDeadlockGuard } from '../../telegram/sqliteDeadlockGuard'

export function registerStorageIpc(): void {
  registerUniqueIpcHandle('telegram:get-cache-stats', async () => {
    try {
      return mainContext.sessionStore.getCacheStats()
    } catch (err: any) {
      Logger.warn('[IPC] getCacheStats error:', err)
      return { totalBytes: 0, formattedSize: '0 KB', filesCount: 0 }
    }
  })

  registerUniqueIpcHandle('telegram:clear-cache', async () => {
    try {
      return mainContext.sessionStore.clearCache()
    } catch (err: any) {
      Logger.error('[IPC] clearCache error:', err)
      return { clearedBytes: 0, clearedFiles: 0 }
    }
  })

  registerUniqueIpcHandle('telegram:enforce-media-quota', async (_event, { maxBytes }: { maxBytes?: number } = {}) => {
    try {
      return mainContext.sessionStore.enforceMediaQuota(maxBytes)
    } catch (err: any) {
      Logger.warn('[IPC] enforceMediaQuota error:', err)
      return { evictedFiles: 0, freedBytes: 0, remainingBytes: 0, totalFiles: 0 }
    }
  })

  registerUniqueIpcHandle('telegram:select-download-directory', async () => {
    try {
      const res = await dialog.showOpenDialog(mainContext.mainWindow!, {
        title: 'Select Downloads Folder',
        properties: ['openDirectory', 'createDirectory'],
      })
      if (!res.canceled && res.filePaths.length > 0) {
        return res.filePaths[0]
      }
      return null
    } catch (err: any) {
      Logger.error('[IPC] selectDownloadDirectory error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('system:get-portable-locator', async () => {
    return readPortableLocator()
  })

  registerUniqueIpcHandle('system:sync-from-portable', async (_event, { sourceDataPath }) => {
    try {
      if (!sourceDataPath || !StorageGuardrails.isSafeDirectoryForSync(sourceDataPath)) {
        return { success: false, error: 'Invalid or restricted source directory' }
      }
      const targetDir = mainContext.sessionStore.getDataDirectory()
      if (path.resolve(sourceDataPath) === path.resolve(targetDir)) {
        return { success: false, error: 'Source and destination are the same folder' }
      }

      // Copy config.json and sessions
      const sourceConfig = path.join(sourceDataPath, 'config.json')
      const targetConfig = path.join(targetDir, 'config.json')
      if (fs.existsSync(sourceConfig)) {
        await fs.promises.copyFile(sourceConfig, targetConfig)
      }

      const sourceSessions = path.join(sourceDataPath, 'sessions')
      const targetSessions = path.join(targetDir, 'sessions')
      if (fs.existsSync(sourceSessions)) {
        if (!fs.existsSync(targetSessions)) fs.mkdirSync(targetSessions, { recursive: true })
        const files = await fs.promises.readdir(sourceSessions)
        for (const file of files) {
          await fs.promises.copyFile(path.join(sourceSessions, file), path.join(targetSessions, file))
        }
      }

      // Re-initialize session store
      mainContext.sessionStore = new SessionStore(targetDir)
      mainContext.accountManager = new AccountManager(mainContext.sessionStore, (event, payload) => {
        if (mainContext.mainWindow && !mainContext.mainWindow.isDestroyed()) {
          mainContext.mainWindow.webContents.send(event, payload)
        }
      })

      return { success: true }
    } catch (err: any) {
      Logger.error(`[System] syncFromPortable error:`, err)
      return { success: false, error: err?.message || 'Failed to sync data' }
    }
  })

  registerUniqueIpcHandle('system:get-sqlite-status', async () => {
    return SqliteTuner.getPragmaStatus(null)
  })

  registerUniqueIpcHandle('system:get-sqlite-deadlock-telemetry', async () => {
    return sqliteDeadlockGuard.getTelemetry()
  })
}
