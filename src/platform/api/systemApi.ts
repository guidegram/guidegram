import { ipcContract } from './ipcContract'
import type { MtprotoDynamicResult } from './ipcTypes'
import type {
  ProxyConfig,
  UpdateInfo,
  WebPagePreview,
} from '../../types/telegramTypes'

export interface TextLidCandidate {
  language: string
  score: number
}

export interface TextLidResult {
  language: string
  confidence: number
  script: string
  alternatives: TextLidCandidate[]
}

export interface OfflineTranslateResult {
  ok: boolean
  sourceLang: string
  targetLang: string
  sourceText: string
  translatedText: string
  provider: string
  fromCache: boolean
  confidence: number
  note?: string
}

export interface SpellcheckIssue {
  word: string
  offset: number
  length: number
  suggestions: string[]
}

export interface SpellcheckResult {
  language: string
  totalWords: number
  misspelledCount: number
  issues: SpellcheckIssue[]
  loadedDictionaries: string[]
}

export interface DictionaryInfo {
  name: string
  wordCount: number
  path: string
  isCustom: boolean
}

export interface DictionaryListResult {
  dictionaries: DictionaryInfo[]
  customWordsCount: number
}

export interface EncryptedBackupSummary {
  outputPath?: string
  canceled?: boolean
  fileCount?: number
  rawBytes?: number
  compressedBytes?: number
  encryptedBytes?: number
  sha256Hex?: string
  createdAt?: number
}

export interface EncryptedBackupEntryMeta {
  path: string
  sizeBytes: number
  sha256Hex: string
}

export interface EncryptedBackupManifest {
  format: string
  entryCount: number
  totalRawBytes: number
  entries: EncryptedBackupEntryMeta[]
}

export interface EncryptedRestoreSummary {
  targetDir: string
  restoredFiles: number
  skippedFiles: number
  totalBytes: number
}

export const systemApi = {
  getMtprotoStatus: (): Promise<{
    layer: number
    totalMethods: number
    totalNamespaces: number
    status: string
    services: Array<{ name: string; methods: number; desc: string }>
  }> => ipcContract.invoke('telegram:get-mtproto-status'),
  saveTempFile: (params: { buffer: ArrayBuffer | Uint8Array; filename: string }): Promise<string> =>
    ipcContract.invoke('system:save-temp-file', params),
  getPathForFile: (file: File): string =>
    (file as unknown as { path?: string }).path || '',
  copyToClipboard: (
    text: string,
    options?: { isSensitive?: boolean; ttlMs?: number }
  ): Promise<boolean> =>
    ipcContract.invoke('system:copy-to-clipboard', { text, ...options }),
  copyImageToClipboard: (payload: {
    dataUrl?: string
    filePath?: string
  }): Promise<boolean> =>
    ipcContract.invoke('system:copy-image-to-clipboard', payload),
  saveImageToFile: (payload: {
    dataUrl?: string
    filePath?: string
    defaultName?: string
  }): Promise<{ success: boolean; filePath?: string; canceled?: boolean; error?: string }> =>
    ipcContract.invoke('system:save-image-to-file', payload),
  getRateLimitMetrics: (): Promise<{
    totalRequests: number
    allowedRequests: number
    throttledRequests: number
    activeBuckets: number
    violationsByMethod: Record<string, number>
  }> => ipcContract.invoke('system:get-rate-limit-metrics'),
  showItemInFolder: (filePath: string): Promise<boolean> =>
    ipcContract.invoke('system:show-in-folder', { filePath }),
  openExternal: (url: string): Promise<void> =>
    ipcContract.invoke('system:open-external', { url }),
  getLinkPreview: (url: string, accountId?: string): Promise<WebPagePreview | null> =>
    ipcContract.invoke('web:get-link-preview', { url, accountId }),
  systemGetConfig: (accountId: string): Promise<Record<string, unknown>> =>
    ipcContract.invoke('telegram:system-get-config', { accountId }),
  systemGetAppConfig: (accountId: string, hash = 0): Promise<Record<string, unknown>> =>
    ipcContract.invoke('telegram:system-get-app-config', { accountId, hash }),
  systemGetNearestDc: (accountId: string): Promise<Record<string, unknown>> =>
    ipcContract.invoke('telegram:system-get-nearest-dc', { accountId }),
  systemPhoneGetCallConfig: (accountId: string): Promise<Record<string, unknown>> =>
    ipcContract.invoke('telegram:system-phone-get-call-config', { accountId }),
  systemStatsGetBroadcastStats: (accountId: string, channelId: string, dark = false): Promise<Record<string, unknown>> =>
    ipcContract.invoke('telegram:system-stats-get-broadcast-stats', { accountId, channelId, dark }),
  systemChatlistsGetExportedInvites: (accountId: string, chatlistId: string): Promise<Array<Record<string, unknown>>> =>
    ipcContract.invoke('telegram:system-chatlists-get-exported-invites', { accountId, chatlistId }),
  getCrashReports: (): Promise<Array<MtprotoDynamicResult>> => ipcContract.invoke('system:get-crash-reports'),
  purgeCrashReports: (): Promise<MtprotoDynamicResult> => ipcContract.invoke('system:purge-crash-reports'),
  onHarvestedProxiesUpdated: (callback: (data: { proxies: ProxyConfig[] }) => void): (() => void) =>
    ipcContract.on('proxy:harvested-updated', callback),
  getPortableDataPath: (): Promise<string> => ipcContract.invoke('system:get-portable-data-path'),
  getAppVersion: (): Promise<string> =>
    ipcContract.invoke('app:get-version'),
  checkForUpdates: (): Promise<UpdateInfo | null> =>
    ipcContract.invoke('system:check-for-updates'),
  installUpdate: (downloadUrl: string, version?: string): Promise<{ success: boolean; error?: string }> =>
    ipcContract.invoke('system:install-update', { downloadUrl, version }),
  getLogs: (maxLines?: number): Promise<{ logPath: string; content: string }> =>
    ipcContract.invoke('system:get-logs', { maxLines }),
  openLogsFolder: (): Promise<string> => ipcContract.invoke('system:open-logs-folder'),
  logError: (message: string, stack?: string): Promise<void> =>
    ipcContract.invoke('system:log-renderer-error', { message, stack }),
  getMediaStreamTelemetry: (): Promise<Record<string, unknown>> =>
    ipcContract.invoke('system:get-media-stream-telemetry'),
  getNetworkReconnectTelemetry: (): Promise<Record<string, unknown>> =>
    ipcContract.invoke('system:get-network-reconnect-telemetry'),
  sanitizeDroppedFile: (file: { name: string; path?: string; size?: number; type?: string }): Promise<{
    safe: boolean
    sanitizedName: string
    reason?: string
    extension?: string
    isDoubleExtension?: boolean
  }> => ipcContract.invoke('system:sanitize-dropped-file', file),
  sanitizeDroppedText: (text: string): Promise<{
    safe: boolean
    sanitizedText: string
    isUrl: boolean
    isDangerousUri: boolean
    warning?: string
  }> => ipcContract.invoke('system:sanitize-dropped-text', text),
  getDragDropTelemetry: (): Promise<Record<string, unknown>> =>
    ipcContract.invoke('system:get-drag-drop-telemetry'),
  getMemoryPressureTelemetry: (): Promise<Record<string, unknown>> =>
    ipcContract.invoke('system:get-memory-pressure-telemetry'),
  forceMemoryCleanup: (): Promise<{ ok: boolean }> =>
    ipcContract.invoke('system:force-memory-cleanup'),
  getIpcRedactionTelemetry: (): Promise<Record<string, unknown>> =>
    ipcContract.invoke('system:get-ipc-redaction-telemetry'),
  redactIpcPayload: (payload: any, options?: Record<string, any>): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('system:redact-ipc-payload', payload, options),
  resetIpcRedactionTelemetry: (): Promise<{ ok: boolean }> =>
    ipcContract.invoke('system:reset-ipc-redaction-telemetry'),
  getPowerLifecycleTelemetry: (): Promise<Record<string, unknown>> =>
    ipcContract.invoke('system:get-power-lifecycle-telemetry'),
  simulatePowerSuspend: (): Promise<{ ok: boolean }> =>
    ipcContract.invoke('system:simulate-power-suspend'),
  simulatePowerResume: (sleepDurationMs?: number): Promise<Record<string, unknown>> =>
    ipcContract.invoke('system:simulate-power-resume', { sleepDurationMs }),
  getMtprotoAuditReport: (): Promise<Record<string, unknown>> =>
    ipcContract.invoke('telegram:get-mtproto-audit'),
  detectTextLanguage: (text: string): Promise<TextLidResult> =>
    ipcContract.invoke('lid:detect-text', { text }),
  offlineTranslateText: (
    text: string,
    targetLang: string,
    sourceLang?: string
  ): Promise<OfflineTranslateResult> =>
    ipcContract.invoke('offline:translate-text', { text, targetLang, sourceLang }),
  saveTranslationMemory: (
    sourceLang: string,
    targetLang: string,
    sourceText: string,
    translatedText: string
  ): Promise<boolean> =>
    ipcContract.invoke('offline:save-translation-memory', {
      sourceLang,
      targetLang,
      sourceText,
      translatedText,
    }),
  spellcheckOffline: (text: string, lang?: string): Promise<SpellcheckResult> =>
    ipcContract.invoke('offline:spellcheck', { text, lang }),
  addCustomDictionaryWord: (word: string): Promise<{ added: boolean; totalCustomWords: number }> =>
    ipcContract.invoke('offline:add-custom-word', { word }),
  listOfflineDictionaries: (): Promise<DictionaryListResult> =>
    ipcContract.invoke('offline:list-dictionaries'),
  exportEncryptedDataBackup: (
    passphrase: string,
    outputPath?: string
  ): Promise<EncryptedBackupSummary> =>
    ipcContract.invoke('backup:export-encrypted-data', { passphrase, outputPath }),
  inspectEncryptedDataBackup: (
    archivePath: string,
    passphrase: string
  ): Promise<EncryptedBackupManifest> =>
    ipcContract.invoke('backup:inspect-encrypted-data', { archivePath, passphrase }),
  restoreEncryptedDataBackup: (
    archivePath: string,
    passphrase: string,
    overwrite = true,
    targetDir?: string
  ): Promise<EncryptedRestoreSummary> =>
    ipcContract.invoke('backup:restore-encrypted-data', {
      archivePath,
      passphrase,
      overwrite,
      targetDir,
    }),
}
