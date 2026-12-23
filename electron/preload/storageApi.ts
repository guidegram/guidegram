import { ipcRenderer } from 'electron'
import type {
  PortableLocatorInfo,
  CacheStats,
} from '../telegram/types'

export const storageApi = {
  getSqliteStatus: (): Promise<{
    journalMode: string
    synchronous: number | string
    busyTimeout: number
    cacheSize: number
    tempStore: number | string
    mmapSize: number
    foreignKeys: boolean
  }> => ipcRenderer.invoke('system:get-sqlite-status'),
  getPortableLocator: (): Promise<PortableLocatorInfo | null> =>
    ipcRenderer.invoke('system:get-portable-locator'),
  syncFromPortable: (sourceDataPath: string): Promise<{ success: boolean; error?: string }> =>
    ipcRenderer.invoke('system:sync-from-portable', { sourceDataPath }),
  getCacheStats: (): Promise<CacheStats> =>
    ipcRenderer.invoke('telegram:get-cache-stats'),
  clearCache: (): Promise<{ clearedBytes: number; clearedFiles: number }> =>
    ipcRenderer.invoke('telegram:clear-cache'),
  enforceMediaQuota: (maxBytes?: number): Promise<{
    evictedFiles: number
    freedBytes: number
    remainingBytes: number
    totalFiles: number
  }> => ipcRenderer.invoke('telegram:enforce-media-quota', { maxBytes }),
  selectDownloadDirectory: (): Promise<string | null> =>
    ipcRenderer.invoke('telegram:select-download-directory'),
  getSqliteDeadlockTelemetry: (): Promise<Record<string, unknown>> =>
    ipcRenderer.invoke('system:get-sqlite-deadlock-telemetry'),
}
