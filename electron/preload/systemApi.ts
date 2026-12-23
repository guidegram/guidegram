import { ipcRenderer, webUtils } from 'electron'
import type { MtprotoDynamicResult } from './ipcTypes'
import type {
  ProxyConfig,
  UpdateInfo,
  WebPagePreview,
} from '../telegram/types'

export const systemApi = {
  getMtprotoStatus: (): Promise<{
    layer: number
    totalMethods: number
    totalNamespaces: number
    status: string
    services: Array<{ name: string; methods: number; desc: string }>
  }> => ipcRenderer.invoke('telegram:get-mtproto-status'),
  saveTempFile: (params: { buffer: ArrayBuffer | Uint8Array; filename: string }): Promise<string> =>
    ipcRenderer.invoke('system:save-temp-file', params),
  getPathForFile: (file: File): string => {
    try {
      return webUtils.getPathForFile(file)
    } catch {
      return (file as any).path || ''
    }
  },
  copyToClipboard: (
    text: string,
    options?: { isSensitive?: boolean; ttlMs?: number }
  ): Promise<boolean> =>
    ipcRenderer.invoke('system:copy-to-clipboard', { text, ...options }),
  copyImageToClipboard: (payload: {
    dataUrl?: string
    filePath?: string
  }): Promise<boolean> =>
    ipcRenderer.invoke('system:copy-image-to-clipboard', payload),
  saveImageToFile: (payload: {
    dataUrl?: string
    filePath?: string
    defaultName?: string
  }): Promise<{ success: boolean; filePath?: string; canceled?: boolean; error?: string }> =>
    ipcRenderer.invoke('system:save-image-to-file', payload),
  getRateLimitMetrics: (): Promise<{
    totalRequests: number
    allowedRequests: number
    throttledRequests: number
    activeBuckets: number
    violationsByMethod: Record<string, number>
  }> => ipcRenderer.invoke('system:get-rate-limit-metrics'),
  showItemInFolder: (filePath: string): Promise<boolean> =>
    ipcRenderer.invoke('system:show-in-folder', { filePath }),
  openExternal: (url: string): Promise<void> =>
    ipcRenderer.invoke('system:open-external', { url }),
  getLinkPreview: (url: string, accountId?: string): Promise<WebPagePreview | null> =>
    ipcRenderer.invoke('web:get-link-preview', { url, accountId }),
  systemGetConfig: (accountId: string): Promise<Record<string, unknown>> =>
    ipcRenderer.invoke('telegram:system-get-config', { accountId }),
  systemGetAppConfig: (accountId: string, hash = 0): Promise<Record<string, unknown>> =>
    ipcRenderer.invoke('telegram:system-get-app-config', { accountId, hash }),
  systemGetNearestDc: (accountId: string): Promise<Record<string, unknown>> =>
    ipcRenderer.invoke('telegram:system-get-nearest-dc', { accountId }),
  systemPhoneGetCallConfig: (accountId: string): Promise<Record<string, unknown>> =>
    ipcRenderer.invoke('telegram:system-phone-get-call-config', { accountId }),
  systemStatsGetBroadcastStats: (accountId: string, channelId: string, dark = false): Promise<Record<string, unknown>> =>
    ipcRenderer.invoke('telegram:system-stats-get-broadcast-stats', { accountId, channelId, dark }),
  systemChatlistsGetExportedInvites: (accountId: string, chatlistId: string): Promise<Array<Record<string, unknown>>> =>
    ipcRenderer.invoke('telegram:system-chatlists-get-exported-invites', { accountId, chatlistId }),
  getCrashReports: (): Promise<Array<MtprotoDynamicResult>> => ipcRenderer.invoke('system:get-crash-reports'),
  purgeCrashReports: (): Promise<MtprotoDynamicResult> => ipcRenderer.invoke('system:purge-crash-reports'),
  onHarvestedProxiesUpdated: (callback: (data: { proxies: ProxyConfig[] }) => void): (() => void) => {
    const handler = (_event: Electron.IpcRendererEvent, data: { proxies: ProxyConfig[] }) => callback(data)
    ipcRenderer.on('proxy:harvested-updated', handler)
    return () => ipcRenderer.removeListener('proxy:harvested-updated', handler)
  },
  getPortableDataPath: () => ipcRenderer.invoke('system:get-portable-data-path'),
  getAppVersion: (): Promise<string> =>
    ipcRenderer.invoke('app:get-version'),
  checkForUpdates: (): Promise<UpdateInfo | null> =>
    ipcRenderer.invoke('system:check-for-updates'),
  installUpdate: (downloadUrl: string, version?: string): Promise<{ success: boolean; error?: string }> =>
    ipcRenderer.invoke('system:install-update', { downloadUrl, version }),
  getLogs: (maxLines?: number) => ipcRenderer.invoke('system:get-logs', { maxLines }),
  openLogsFolder: () => ipcRenderer.invoke('system:open-logs-folder'),
  logError: (message: string, stack?: string) =>
    ipcRenderer.invoke('system:log-renderer-error', { message, stack }),
  getMediaStreamTelemetry: (): Promise<Record<string, unknown>> =>
    ipcRenderer.invoke('system:get-media-stream-telemetry'),
  getNetworkReconnectTelemetry: (): Promise<Record<string, unknown>> =>
    ipcRenderer.invoke('system:get-network-reconnect-telemetry'),
  sanitizeDroppedFile: (file: { name: string; path?: string; size?: number; type?: string }): Promise<{
    safe: boolean
    sanitizedName: string
    reason?: string
    extension?: string
    isDoubleExtension?: boolean
  }> => ipcRenderer.invoke('system:sanitize-dropped-file', file),
  sanitizeDroppedText: (text: string): Promise<{
    safe: boolean
    sanitizedText: string
    isUrl: boolean
    isDangerousUri: boolean
    warning?: string
  }> => ipcRenderer.invoke('system:sanitize-dropped-text', text),
  getDragDropTelemetry: (): Promise<Record<string, unknown>> =>
    ipcRenderer.invoke('system:get-drag-drop-telemetry'),
  getMemoryPressureTelemetry: (): Promise<Record<string, unknown>> =>
    ipcRenderer.invoke('system:get-memory-pressure-telemetry'),
  forceMemoryCleanup: (): Promise<{ ok: boolean }> =>
    ipcRenderer.invoke('system:force-memory-cleanup'),
  getIpcRedactionTelemetry: (): Promise<Record<string, unknown>> =>
    ipcRenderer.invoke('system:get-ipc-redaction-telemetry'),
  redactIpcPayload: (payload: any, options?: Record<string, any>): Promise<MtprotoDynamicResult> =>
    ipcRenderer.invoke('system:redact-ipc-payload', payload, options),
  resetIpcRedactionTelemetry: (): Promise<{ ok: boolean }> =>
    ipcRenderer.invoke('system:reset-ipc-redaction-telemetry'),
  getPowerLifecycleTelemetry: (): Promise<Record<string, unknown>> =>
    ipcRenderer.invoke('system:get-power-lifecycle-telemetry'),
  simulatePowerSuspend: (): Promise<{ ok: boolean }> =>
    ipcRenderer.invoke('system:simulate-power-suspend'),
  simulatePowerResume: (sleepDurationMs?: number): Promise<Record<string, unknown>> =>
    ipcRenderer.invoke('system:simulate-power-resume', { sleepDurationMs }),
  getMtprotoAuditReport: (): Promise<Record<string, unknown>> =>
    ipcRenderer.invoke('telegram:get-mtproto-audit'),
}
