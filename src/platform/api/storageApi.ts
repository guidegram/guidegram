import { ipcContract } from './ipcContract'
import type {
  PortableLocatorInfo,
  CacheStats,
} from '../../types/telegramTypes'

export const storageApi = {
  getSqliteStatus: (): Promise<{
    journalMode: string
    synchronous: number | string
    busyTimeout: number
    cacheSize: number
    tempStore: number | string
    mmapSize: number
    foreignKeys: boolean
  }> => ipcContract.invoke('system:get-sqlite-status'),
  getPortableLocator: (): Promise<PortableLocatorInfo | null> =>
    ipcContract.invoke('system:get-portable-locator'),
  syncFromPortable: (sourceDataPath: string): Promise<{ success: boolean; error?: string }> =>
    ipcContract.invoke('system:sync-from-portable', { sourceDataPath }),
  getCacheStats: (): Promise<CacheStats> =>
    ipcContract.invoke('telegram:get-cache-stats'),
  clearCache: (): Promise<{ clearedBytes: number; clearedFiles: number }> =>
    ipcContract.invoke('telegram:clear-cache'),
  enforceMediaQuota: (maxBytes?: number): Promise<{
    evictedFiles: number
    freedBytes: number
    remainingBytes: number
    totalFiles: number
  }> => ipcContract.invoke('telegram:enforce-media-quota', { maxBytes }),
  selectDownloadDirectory: (): Promise<string | null> =>
    ipcContract.invoke('telegram:select-download-directory'),
  getSqliteDeadlockTelemetry: (): Promise<Record<string, unknown>> =>
    ipcContract.invoke('system:get-sqlite-deadlock-telemetry'),
}
