import fs from 'fs'
import path from 'path'
import { AppConfig, AccountInfo, ProxyConfig, CacheStats, MessageItem, MessageEntityItem, MessageEditRevision, DialogItem, ContactItem, ShieldAuditStats } from './types'
import { SecureStorage } from './secureStorage'
import { MediaCacheManager, QuotaEnforcementResult } from '../mediaCacheManager'
import {
  gzipCompress as rustGzipCompress,
  gzipDecompress as rustGzipDecompress,
} from '../native/rustCore.ts'

export class SessionStore {
  private dataDir: string
  private sessionsDir: string
  private auditLogsDir: string
  private botMessagesDir: string
  private cacheDir: string
  private configFilePath: string
  private config: AppConfig
  private safeBackupDir: string
  private backupConfigPath: string
  private backupSessionsDir: string
  private backupAuditLogsDir: string
  private auditCache: Map<string, Record<string, Record<number, MessageItem>>> = new Map()
  private saveAuditTimers: Map<string, NodeJS.Timeout> = new Map()
  private isSavingAudit: Map<string, boolean> = new Map()
  private pendingSaveAudit: Map<string, boolean> = new Map()
  private messageChatIndex: Map<string, Map<number, string>> = new Map()
  private recentMessagesCache: Map<string, Map<string, MessageItem>> = new Map()
  private botMessagesCache: Map<string, MessageItem[]> = new Map()
  private botChatsCache: Map<string, string[]> = new Map()
  private saveBotMessagesTimers: Map<string, NodeJS.Timeout> = new Map()
  private saveBotChatsTimers: Map<string, NodeJS.Timeout> = new Map()
  private saveDialogsTimers: Map<string, NodeJS.Timeout> = new Map()
  private pendingDialogsToSave: Map<string, DialogItem[]> = new Map()
  private dialogsMemoryCache: Map<string, DialogItem[]> = new Map()
  private saveConfigTimer: NodeJS.Timeout | null = null
  private isConfigDirty = false

  constructor(baseDataDir: string) {
    this.dataDir = baseDataDir
    this.sessionsDir = path.join(this.dataDir, 'sessions')
    this.auditLogsDir = path.join(this.dataDir, 'audit_logs')
    this.botMessagesDir = path.join(this.dataDir, 'bot_messages')
    this.cacheDir = path.join(this.dataDir, 'cache')
    this.configFilePath = path.join(this.dataDir, 'config.json')

    const appData = process.env.APPDATA || (process.platform === 'darwin' ? path.join(process.env.HOME || '', 'Library/Application Support') : path.join(process.env.HOME || '', '.config'))
    this.safeBackupDir = path.join(appData, 'Guidegram', 'safe_backup')
    this.backupConfigPath = path.join(this.safeBackupDir, 'config.json')
    this.backupSessionsDir = path.join(this.safeBackupDir, 'sessions')
    this.backupAuditLogsDir = path.join(this.safeBackupDir, 'audit_logs')

    this.ensureDirectories()
    this.config = this.loadConfig()
  }

  private ensureDirectories(): void {
    if (!fs.existsSync(this.dataDir)) {
      fs.mkdirSync(this.dataDir, { recursive: true })
    }
    if (!fs.existsSync(this.sessionsDir)) {
      fs.mkdirSync(this.sessionsDir, { recursive: true })
    }
    if (!fs.existsSync(this.auditLogsDir)) {
      fs.mkdirSync(this.auditLogsDir, { recursive: true })
    }
    if (!fs.existsSync(this.cacheDir)) {
      fs.mkdirSync(this.cacheDir, { recursive: true })
    }
    if (!fs.existsSync(this.botMessagesDir)) {
      fs.mkdirSync(this.botMessagesDir, { recursive: true })
    }
    try {
      if (!fs.existsSync(this.safeBackupDir)) {
        fs.mkdirSync(this.safeBackupDir, { recursive: true })
      }
      if (!fs.existsSync(this.backupSessionsDir)) {
        fs.mkdirSync(this.backupSessionsDir, { recursive: true })
      }
      if (!fs.existsSync(this.backupAuditLogsDir)) {
        fs.mkdirSync(this.backupAuditLogsDir, { recursive: true })
      }
    } catch {
      // Safe fallback if restricted
    }
  }

  private loadConfig(): AppConfig {
    const defaultConfig: AppConfig = {
      apiId: 2040, // Standard Telegram Desktop public test ID fallback or user-defined
      apiHash: 'b18441a1ff607e10a989891a5462e627',
      ghostMode: false,
      theme: 'dark',
      accounts: [],
      proxies: [],
      closeAction: 'ask',
      rememberCloseAction: false,
      showChatId: true,
      showMessageId: true,
      showSeconds: true,
      showSenderAvatar: true,
      quickForwardToSaved: true,
      alwaysDeleteBoth: true,
      keepDeletedMessagesLocally: true,
      auditTrackDeletedPrivate: true,
      auditTrackEditedPrivate: true,
      auditTrackDeletedGroups: true,
      auditTrackEditedGroups: true,
      auditTrackDeletedChannels: false,
      auditTrackEditedChannels: false,
      auditMaxTrackedGroups: 25,
      auditMaxTrackedChannels: 10,
      markAllReadEnabled: true,
      copyCallbackData: true,
      disableAnimations: false,
      composerSendAnimation: true,
      suppressLinkWarning: false,
      antiFingerprinting: true,
      autoDownload: {
        enabled: true,
        photosInPrivate: true,
        photosInGroups: true,
        photosInChannels: false, // OFF by default in channels to avoid flooding downloads!
        videosInPrivate: false,
        videosInGroups: false,
        videosInChannels: false,
        filesInPrivate: false,
        filesInGroups: false,
        filesInChannels: false,
        maxPhotoSizeMB: 5,
        maxVideoSizeMB: 10,
        maxFileSizeMB: 5,
        activeNetworkProfile: 'wifi',
        networkProfiles: {
          activeProfile: 'wifi',
          cellular: {
            photos: true,
            maxPhotoSizeMB: 10,
            videos: false,
            maxVideoSizeMB: 5,
            files: false,
            maxFileSizeMB: 1,
            voice: true,
            autoPlayGifs: false,
            autoPlayVideos: false,
            peers: { contacts: true, privateChats: true, groups: false, channels: false },
          },
          wifi: {
            photos: true,
            maxPhotoSizeMB: 10,
            videos: true,
            maxVideoSizeMB: 15,
            files: true,
            maxFileSizeMB: 3,
            voice: true,
            autoPlayGifs: true,
            autoPlayVideos: true,
            peers: { contacts: true, privateChats: true, groups: true, channels: false },
          },
          roaming: {
            photos: false,
            maxPhotoSizeMB: 1,
            videos: false,
            maxVideoSizeMB: 1,
            files: false,
            maxFileSizeMB: 1,
            voice: false,
            autoPlayGifs: false,
            autoPlayVideos: false,
            peers: { contacts: false, privateChats: false, groups: false, channels: false },
          },
        },
      },
      notificationsEnabled: true,
      soundEnabled: true,
      notificationTone: 'classic',
      notificationPosition: 'bottom-right',
      notificationMaxStack: 3,
      notificationPrivateChats: true,
      notificationGroups: true,
      notificationChannels: false,
      notificationPrivacyMode: 'full',
      notificationQuickReply: true,
      notificationBatching: true,
      notificationVibrate: true,
      notificationFlashTaskbar: true,
      downloadsPath: path.join(this.dataDir, 'downloads'),
      alwaysAskDownloadPath: false,
      chatFontSize: 14,
      bubbleRadius: 16,
      bubblePadding: 10,
      activityTrackerEnabled: true,
      profileChangeAuditorEnabled: true,
      activityRetentionPeriod: '30d',
      ignoredUserTrackingIds: [],
      profileAuditInteractionRange: '180d',
      profileAuditScanOnOnline: true,
      profileAuditContactsOnly: false,
      mcp: {
        enabled: true,
        port: 39527,
        allowedChatIds: [],
        defaultDownloadDir: path.join(this.dataDir, 'downloads'),
        autoStartWithApp: true,
      },
      autoConnectOnVpnDrop: true,
    }

    try {
      if (fs.existsSync(this.configFilePath)) {
        const raw = fs.readFileSync(this.configFilePath, 'utf-8')
        const parsed = JSON.parse(raw)
        const loaded = {
          ...defaultConfig,
          ...parsed,
          autoDownload: {
            ...defaultConfig.autoDownload!,
            ...(parsed.autoDownload || {}),
            networkProfiles: {
              ...defaultConfig.autoDownload!.networkProfiles!,
              ...(parsed.autoDownload?.networkProfiles || {}),
              cellular: {
                ...defaultConfig.autoDownload!.networkProfiles!.cellular,
                ...(parsed.autoDownload?.networkProfiles?.cellular || {}),
              },
              wifi: {
                ...defaultConfig.autoDownload!.networkProfiles!.wifi,
                ...(parsed.autoDownload?.networkProfiles?.wifi || {}),
              },
              roaming: {
                ...defaultConfig.autoDownload!.networkProfiles!.roaming,
                ...(parsed.autoDownload?.networkProfiles?.roaming || {}),
              },
            },
          },
          mcp: {
            ...defaultConfig.mcp!,
            ...(parsed.mcp || {}),
          },
        }

        // If local config has no accounts, but safe backup has accounts, auto-restore!
        if ((!loaded.accounts || loaded.accounts.length === 0) && fs.existsSync(this.backupConfigPath)) {
          try {
            const backupRaw = fs.readFileSync(this.backupConfigPath, 'utf-8')
            const backupParsed = JSON.parse(backupRaw)
            if (backupParsed.accounts && backupParsed.accounts.length > 0) {
              console.log(`[SessionStore] 🛡️ Guidegram Data Shield: Auto-restoring ${backupParsed.accounts.length} account(s) from system safe backup!`)
              this.restoreFromSafeBackup(backupParsed)
              return { ...loaded, ...backupParsed }
            }
          } catch (e) {
            console.error('[SessionStore] Failed to read safe backup:', e)
          }
        }

        return loaded
      } else if (fs.existsSync(this.backupConfigPath)) {
        // Local config is missing completely, restore from safe backup!
        try {
          const backupRaw = fs.readFileSync(this.backupConfigPath, 'utf-8')
          const backupParsed = JSON.parse(backupRaw)
          console.log(`[SessionStore] 🛡️ Guidegram Data Shield: Missing local config! Restoring from system safe backup...`)
          this.restoreFromSafeBackup(backupParsed)
          return { ...defaultConfig, ...backupParsed }
        } catch (e) {
          console.error('[SessionStore] Failed to restore from safe backup:', e)
        }
      }
    } catch (err) {
      console.error('[SessionStore] Failed to parse config.json, resetting to default:', err)
    }

    this.saveConfig(defaultConfig)
    return defaultConfig
  }

  private restoreFromSafeBackup(backupConfig: AppConfig): void {
    try {
      this.config = backupConfig
      fs.writeFileSync(this.configFilePath, JSON.stringify(backupConfig, null, 2), 'utf-8')
      if (fs.existsSync(this.backupSessionsDir)) {
        const sessionFiles = fs.readdirSync(this.backupSessionsDir)
        for (const file of sessionFiles) {
          if (file.startsWith('session_') && file.endsWith('.txt')) {
            const src = path.join(this.backupSessionsDir, file)
            const dest = path.join(this.sessionsDir, file)
            fs.copyFileSync(src, dest)
          }
        }
      }
    } catch (err) {
      console.error('[SessionStore] Error during safe backup restoration:', err)
    }
  }

  public saveConfig(config?: AppConfig): void {
    if (config) {
      this.config = config
    }
    this.isConfigDirty = false
    if (this.saveConfigTimer) {
      clearTimeout(this.saveConfigTimer)
      this.saveConfigTimer = null
    }
    try {
      const payload = JSON.stringify(this.config)
      fs.writeFileSync(this.configFilePath, payload, 'utf-8')
      // Dual-layer mirroring: mirror config with accounts to safe backup
      if (this.config.accounts && this.config.accounts.length > 0) {
        fs.writeFileSync(this.backupConfigPath, payload, 'utf-8')
      }
    } catch (err) {
      console.error('[SessionStore] Failed to save config:', err)
    }
  }

  public scheduleSaveConfig(config?: AppConfig): void {
    if (config) {
      this.config = config
    }
    this.isConfigDirty = true
    if (this.saveConfigTimer) return
    this.saveConfigTimer = setTimeout(async () => {
      this.saveConfigTimer = null
      if (!this.isConfigDirty) return
      this.isConfigDirty = false
      try {
        const payload = JSON.stringify(this.config)
        await fs.promises.writeFile(this.configFilePath, payload, 'utf-8')
        if (this.config.accounts && this.config.accounts.length > 0) {
          await fs.promises.writeFile(this.backupConfigPath, payload, 'utf-8')
        }
      } catch (err) {
        console.error('[SessionStore] Failed to async save config:', err)
      }
    }, 1200)
    if (this.saveConfigTimer.unref) {
      this.saveConfigTimer.unref()
    }
  }

  public flushConfigSync(): void {
    if (!this.isConfigDirty) return
    this.saveConfig()
  }

  public getConfig(): AppConfig {
    return { ...this.config }
  }

  public updateConfig(partial: Partial<AppConfig>): AppConfig {
    this.config = { ...this.config, ...partial }
    this.scheduleSaveConfig()
    return this.config
  }

  public getSessionsDir(): string {
    return this.sessionsDir
  }

  public getCacheDir(): string {
    return this.cacheDir
  }

  public getDataDir(): string {
    return this.dataDir
  }

  public saveSessionString(accountId: string, sessionString: string): void {
    const safeId = SecureStorage.sanitizeAccountId(accountId)
    const encrypted = SecureStorage.encrypt(sessionString)
    const filePath = path.join(this.sessionsDir, `session_${safeId}.txt`)
    fs.writeFileSync(filePath, encrypted, 'utf-8')
    try {
      const backupFilePath = path.join(this.backupSessionsDir, `session_${safeId}.txt`)
      fs.writeFileSync(backupFilePath, encrypted, 'utf-8')
    } catch (err) {
      console.error('[SessionStore] Failed to mirror session to safe backup:', err)
    }
  }

  public getSessionString(accountId: string): string | null {
    const safeId = SecureStorage.sanitizeAccountId(accountId)
    const filePath = path.join(this.sessionsDir, `session_${safeId}.txt`)
    let raw: string | null = null

    if (fs.existsSync(filePath)) {
      raw = fs.readFileSync(filePath, 'utf-8').trim()
    } else {
      // Fallback: recover from mirrored safe backup if local file was deleted!
      try {
        const backupFilePath = path.join(this.backupSessionsDir, `session_${safeId}.txt`)
        if (fs.existsSync(backupFilePath)) {
          raw = fs.readFileSync(backupFilePath, 'utf-8').trim()
          fs.writeFileSync(filePath, raw, 'utf-8')
        }
      } catch {
        // Safe fallback
      }
    }

    if (!raw) return null

    try {
      const decrypted = SecureStorage.decrypt(raw)
      // Transparent in-place migration if file was unencrypted legacy plaintext
      if (!raw.startsWith('ENC:')) {
        this.saveSessionString(safeId, decrypted)
      }
      return decrypted
    } catch (err) {
      console.error(`[SessionStore] Failed to decrypt session for ${safeId}:`, err)
      return null
    }
  }

  public removeSession(accountId: string): void {
    const safeId = SecureStorage.sanitizeAccountId(accountId)
    const filePath = path.join(this.sessionsDir, `session_${safeId}.txt`)
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath)
    }
    try {
      const backupFilePath = path.join(this.backupSessionsDir, `session_${safeId}.txt`)
      if (fs.existsSync(backupFilePath)) {
        fs.unlinkSync(backupFilePath)
      }
    } catch {
      // Safe fallback
    }
    this.config.accounts = this.config.accounts.filter(a => a.id !== accountId)
    this.dialogsMemoryCache.delete(accountId)
    this.pendingDialogsToSave.delete(accountId)
    const pendingTimer = this.saveDialogsTimers.get(accountId)
    if (pendingTimer) {
      clearTimeout(pendingTimer)
      this.saveDialogsTimers.delete(accountId)
    }
    this.saveConfig()
  }

  public getDataDirectory(): string {
    return this.dataDir
  }

  public getCacheStats(): CacheStats {
    let totalBytes = 0
    let filesCount = 0

    const scanDir = (dir: string) => {
      if (!fs.existsSync(dir)) return
      try {
        const entries = fs.readdirSync(dir, { withFileTypes: true })
        for (const entry of entries) {
          const fullPath = path.join(dir, entry.name)
          if (entry.isDirectory()) {
            if (entry.name !== 'sessions') {
              scanDir(fullPath)
            }
          } else if (entry.isFile()) {
            try {
              const stat = fs.statSync(fullPath)
              totalBytes += stat.size
              filesCount++
            } catch {}
          }
        }
      } catch {}
    }

    scanDir(path.join(this.dataDir, 'media'))
    scanDir(path.join(this.dataDir, 'media_cache'))
    scanDir(path.join(this.dataDir, 'temp'))

    const formattedSize =
      totalBytes < 1024 * 1024
        ? `${(totalBytes / 1024).toFixed(1)} KB`
        : `${(totalBytes / (1024 * 1024)).toFixed(1)} MB`

    return {
      totalBytes,
      formattedSize,
      filesCount,
    }
  }

  public enforceMediaQuota(maxBytes?: number): QuotaEnforcementResult {
    const quotaLimit = maxBytes ?? MediaCacheManager.DEFAULT_MAX_QUOTA_BYTES
    const cacheDirs = [
      path.join(this.dataDir, 'media'),
      path.join(this.dataDir, 'media_cache'),
      path.join(this.dataDir, 'temp'),
    ]
    const allFiles = cacheDirs.flatMap((dir) => MediaCacheManager.scanCacheFiles(dir))
    let totalBytes = allFiles.reduce((acc, f) => acc + f.size, 0)

    if (totalBytes <= quotaLimit) {
      return {
        evictedFiles: 0,
        freedBytes: 0,
        remainingBytes: totalBytes,
        totalFiles: allFiles.length,
      }
    }

    allFiles.sort((a, b) => a.lastAccessed - b.lastAccessed)
    const targetCeiling = Math.floor(quotaLimit * 0.8)
    let evictedFiles = 0
    let freedBytes = 0

    for (const file of allFiles) {
      if (totalBytes <= targetCeiling) break
      try {
        if (fs.existsSync(file.filePath)) {
          fs.unlinkSync(file.filePath)
          evictedFiles++
          freedBytes += file.size
          totalBytes -= file.size
        }
      } catch {}
    }

    return {
      evictedFiles,
      freedBytes,
      remainingBytes: totalBytes,
      totalFiles: allFiles.length - evictedFiles,
    }
  }

  public clearCache(): { clearedBytes: number; clearedFiles: number } {
    let clearedBytes = 0
    let clearedFiles = 0

    const cleanDir = (dir: string) => {
      if (!fs.existsSync(dir)) return
      try {
        const entries = fs.readdirSync(dir, { withFileTypes: true })
        for (const entry of entries) {
          const fullPath = path.join(dir, entry.name)
          if (entry.isDirectory()) {
            if (entry.name !== 'sessions') {
              cleanDir(fullPath)
              try {
                fs.rmdirSync(fullPath)
              } catch {}
            }
          } else if (entry.isFile()) {
            try {
              const stat = fs.statSync(fullPath)
              clearedBytes += stat.size
              fs.unlinkSync(fullPath)
              clearedFiles++
            } catch {}
          }
        }
      } catch {}
    }

    cleanDir(path.join(this.dataDir, 'media'))
    cleanDir(path.join(this.dataDir, 'media_cache'))
    cleanDir(path.join(this.dataDir, 'temp'))

    return { clearedBytes, clearedFiles }
  }

  // ==========================================
  // 64Gram Local Anti-Delete & Edit History Audit Log
  // ==========================================

  public getAuditFilePath(accountId: string): string {
    return path.join(this.auditLogsDir, `audit_${accountId}.json`)
  }

  public getBackupAuditFilePath(accountId: string): string {
    return path.join(this.backupAuditLogsDir, `audit_${accountId}.json`)
  }

  private readAuditJsonText(filePath: string): string {
    const rawBuf = fs.readFileSync(filePath)
    if (rawBuf.length >= 2 && rawBuf[0] === 0x1f && rawBuf[1] === 0x8b) {
      return rustGzipDecompress(rawBuf).toString('utf-8')
    }
    return rawBuf.toString('utf-8')
  }

  private async readAuditJsonTextAsync(filePath: string): Promise<string> {
    const rawBuf = await fs.promises.readFile(filePath)
    if (rawBuf.length >= 2 && rawBuf[0] === 0x1f && rawBuf[1] === 0x8b) {
      return rustGzipDecompress(rawBuf).toString('utf-8')
    }
    return rawBuf.toString('utf-8')
  }

  public sanitizeAuditData(data: Record<string, Record<number, MessageItem>>): { data: Record<string, Record<number, MessageItem>>; wasPruned: boolean } {
    let wasPruned = false
    const cleanChats: Record<string, Record<number, MessageItem>> = {}

    for (const [cId, msgs] of Object.entries(data || {})) {
      if (!msgs || typeof msgs !== 'object') {
        wasPruned = true
        continue
      }
      const keepMsgs: Record<number, MessageItem> = {}
      for (const [mIdStr, m] of Object.entries(msgs)) {
        if (!m || typeof m !== 'object') {
          wasPruned = true
          continue
        }
        const mId = Number(mIdStr)
        const isDeleted = Boolean(m.isDeletedLocally)
        const isEdited = Boolean(m.editHistory && m.editHistory.length > 0)

        // Drop empty ghost tombstones that have no real content or media
        const isGhost = (!m.text || m.text === '[Message deleted]') && !m.mediaType && (!m.editHistory || m.editHistory.length === 0)
        if (isGhost) {
          wasPruned = true
          continue
        }

        if (isDeleted || isEdited) {
          let item = m
          // Strip bloated base64 data URLs in avatars that inflate audit logs to tens of MBs
          if (item.senderAvatarUrl && item.senderAvatarUrl.startsWith('data:')) {
            item = { ...item }
            delete item.senderAvatarUrl
            wasPruned = true
          }
          // Also strip duplicate strippedThumb from editHistory revisions if redundant
          if (item.editHistory && Array.isArray(item.editHistory)) {
            for (const rev of item.editHistory) {
              if (rev.strippedThumb && (rev.strippedThumb === item.strippedThumb || rev.strippedThumb.length > 500)) {
                delete rev.strippedThumb
                wasPruned = true
              }
            }
          }
          keepMsgs[mId] = item
        } else {
          // Normal, unedited and non-deleted message found in audit logs - PRUNE IT!
          wasPruned = true
        }
      }
      if (Object.keys(keepMsgs).length > 0) {
        cleanChats[cId] = keepMsgs
      } else {
        // Chat had only normal messages - entirely drop this empty chat
        wasPruned = true
      }
    }

    return { data: cleanChats, wasPruned }
  }

  public sanitizeAllExistingAuditFiles(): void {
    const sanitizeDirectory = (dirPath: string) => {
      if (!fs.existsSync(dirPath)) return
      try {
        const files = fs.readdirSync(dirPath)
        for (const file of files) {
          if (!file.startsWith('audit_') || !file.endsWith('.json')) continue
          const fullPath = path.join(dirPath, file)
          try {
            const raw = this.readAuditJsonText(fullPath)
            const parsed = JSON.parse(raw)
            const chats = parsed.chats || parsed || {}
            const { data: cleanChats, wasPruned } = this.sanitizeAuditData(chats)
            if (wasPruned) {
              const payload = JSON.stringify({ chats: cleanChats })
              fs.writeFileSync(fullPath, payload, 'utf-8')
            }
          } catch (e) {
            console.error(`[SessionStore] Failed to sanitize ${fullPath}:`, e)
          }
        }
      } catch (err) {
        console.error(`[SessionStore] Failed reading directory for sanitation ${dirPath}:`, err)
      }
    }

    sanitizeDirectory(this.auditLogsDir)
    sanitizeDirectory(this.backupAuditLogsDir)
  }

  public async sanitizeAllExistingAuditFilesAsync(): Promise<void> {
    const sanitizeDirectory = async (dirPath: string) => {
      if (!fs.existsSync(dirPath)) return
      try {
        const files = await fs.promises.readdir(dirPath)
        for (const file of files) {
          if (!file.startsWith('audit_') || !file.endsWith('.json')) continue
          const fullPath = path.join(dirPath, file)
          try {
            const raw = await this.readAuditJsonTextAsync(fullPath)
            const parsed = JSON.parse(raw)
            const chats = parsed.chats || parsed || {}
            const { data: cleanChats, wasPruned } = this.sanitizeAuditData(chats)
            if (wasPruned) {
              const payload = JSON.stringify({ chats: cleanChats })
              await fs.promises.writeFile(fullPath, payload, 'utf-8')
            }
          } catch (e) {
            console.error(`[SessionStore] Failed to sanitize ${fullPath}:`, e)
          }
          await new Promise<void>((resolve) => setImmediate(resolve))
        }
      } catch (err) {
        console.error(`[SessionStore] Failed reading directory for sanitation ${dirPath}:`, err)
      }
    }

    await sanitizeDirectory(this.auditLogsDir)
    await sanitizeDirectory(this.backupAuditLogsDir)
  }

  public loadAccountAudit(accountId: string): Record<string, Record<number, MessageItem>> {
    if (this.auditCache.has(accountId)) {
      return this.auditCache.get(accountId)!
    }
    const filePath = this.getAuditFilePath(accountId)
    const backupFilePath = this.getBackupAuditFilePath(accountId)
    let data: Record<string, Record<number, MessageItem>> = {}

    if (fs.existsSync(filePath)) {
      try {
        const raw = this.readAuditJsonText(filePath)
        const parsed = JSON.parse(raw)
        data = parsed.chats || parsed || {}
      } catch (err) {
        console.error(`[SessionStore] Failed to parse audit log for account ${accountId}:`, err)
      }
    } else if (fs.existsSync(backupFilePath)) {
      try {
        const raw = this.readAuditJsonText(backupFilePath)
        const parsed = JSON.parse(raw)
        data = parsed.chats || parsed || {}
        if (!fs.existsSync(this.auditLogsDir)) {
          fs.mkdirSync(this.auditLogsDir, { recursive: true })
        }
        fs.writeFileSync(filePath, JSON.stringify({ chats: data }, null, 2), 'utf-8')
      } catch (err) {
        console.error(`[SessionStore] Failed to restore backup audit log for account ${accountId}:`, err)
      }
    } else if (fs.existsSync(`${backupFilePath}.gz`)) {
      try {
        const raw = this.readAuditJsonText(`${backupFilePath}.gz`)
        const parsed = JSON.parse(raw)
        data = parsed.chats || parsed || {}
        if (!fs.existsSync(this.auditLogsDir)) {
          fs.mkdirSync(this.auditLogsDir, { recursive: true })
        }
        fs.writeFileSync(filePath, JSON.stringify({ chats: data }, null, 2), 'utf-8')
      } catch (err) {
        console.error(`[SessionStore] Failed to restore compressed backup audit log for account ${accountId}:`, err)
      }
    }

    const { data: cleanData, wasPruned } = this.sanitizeAuditData(data)
    if (wasPruned) {
      data = cleanData
      this.auditCache.set(accountId, data)
      this.flushSaveAccountAuditSync(accountId)
    } else {
      this.auditCache.set(accountId, data)
    }

    return data
  }

  private saveAccountAudit(accountId: string, data: Record<string, Record<number, MessageItem>>, immediate: boolean = false): void {
    this.auditCache.set(accountId, data)
    if (immediate) {
      this.flushSaveAccountAuditSync(accountId)
    } else {
      this.scheduleSaveAccountAudit(accountId)
    }
  }

  public scheduleSaveAccountAudit(accountId: string, delayMs: number = 800): void {
    const existing = this.saveAuditTimers.get(accountId)
    if (existing) clearTimeout(existing)

    const timer = setTimeout(() => {
      this.saveAuditTimers.delete(accountId)
      this.flushSaveAccountAudit(accountId).catch((err) => {
        console.error(`[SessionStore] Async save audit log error for account ${accountId}:`, err)
      })
    }, delayMs)
    this.saveAuditTimers.set(accountId, timer)
  }

  public async flushSaveAccountAudit(accountId: string): Promise<void> {
    const data = this.auditCache.get(accountId)
    if (!data) return

    if (this.isSavingAudit.get(accountId)) {
      this.pendingSaveAudit.set(accountId, true)
      return
    }

    this.isSavingAudit.set(accountId, true)
    try {
      // Use compact JSON to avoid 80% CPU serialization overhead on large audit logs
      const payload = JSON.stringify({ chats: data })
      const filePath = this.getAuditFilePath(accountId)
      const backupFilePath = this.getBackupAuditFilePath(accountId)

      if (!fs.existsSync(this.auditLogsDir)) {
        await fs.promises.mkdir(this.auditLogsDir, { recursive: true })
      }
      await fs.promises.writeFile(filePath, payload, 'utf-8')

      // Dual-layer safe backup mirroring (Guidegram Data Shield) + Rust gzip archive
      try {
        if (!fs.existsSync(this.backupAuditLogsDir)) {
          await fs.promises.mkdir(this.backupAuditLogsDir, { recursive: true })
        }
        await fs.promises.writeFile(backupFilePath, payload, 'utf-8')
        const compressed = rustGzipCompress(Buffer.from(payload, 'utf-8'))
        await fs.promises.writeFile(`${backupFilePath}.gz`, compressed)
      } catch (backupErr) {
        console.error(`[SessionStore] Failed to mirror audit log to safe backup:`, backupErr)
      }
    } catch (err) {
      console.error(`[SessionStore] Failed to save audit log for account ${accountId}:`, err)
    } finally {
      this.isSavingAudit.set(accountId, false)
      if (this.pendingSaveAudit.get(accountId)) {
        this.pendingSaveAudit.delete(accountId)
        this.flushSaveAccountAudit(accountId).catch(() => {})
      }
    }
  }

  public flushSaveAccountAuditSync(accountId: string): void {
    const timer = this.saveAuditTimers.get(accountId)
    if (timer) {
      clearTimeout(timer)
      this.saveAuditTimers.delete(accountId)
    }
    const data = this.auditCache.get(accountId)
    if (!data) return

    try {
      const payload = JSON.stringify({ chats: data })
      const filePath = this.getAuditFilePath(accountId)
      const backupFilePath = this.getBackupAuditFilePath(accountId)

      if (!fs.existsSync(this.auditLogsDir)) {
        fs.mkdirSync(this.auditLogsDir, { recursive: true })
      }
      fs.writeFileSync(filePath, payload, 'utf-8')

      try {
        if (!fs.existsSync(this.backupAuditLogsDir)) {
          fs.mkdirSync(this.backupAuditLogsDir, { recursive: true })
        }
        fs.writeFileSync(backupFilePath, payload, 'utf-8')
        const compressed = rustGzipCompress(Buffer.from(payload, 'utf-8'))
        fs.writeFileSync(`${backupFilePath}.gz`, compressed)
      } catch (backupErr) {
        console.error(`[SessionStore] Failed to mirror audit log to safe backup:`, backupErr)
      }
    } catch (err) {
      console.error(`[SessionStore] Failed to sync save audit log for account ${accountId}:`, err)
    }
  }

  public flushAllAuditsSync(): void {
    this.flushConfigSync()
    for (const [accountId, timer] of this.saveAuditTimers.entries()) {
      clearTimeout(timer)
      this.flushSaveAccountAuditSync(accountId)
    }
    this.saveAuditTimers.clear()

    for (const [key, timer] of this.saveBotMessagesTimers.entries()) {
      clearTimeout(timer)
      const list = this.botMessagesCache.get(key)
      if (list) {
        const [accId, ...rest] = key.split('_')
        const chId = rest.join('_')
        try {
          fs.writeFileSync(this.getBotMessagesFilePath(accId, chId), JSON.stringify(list), 'utf-8')
        } catch (_) {}
      }
    }
    this.saveBotMessagesTimers.clear()

    for (const [accountId, timer] of this.saveBotChatsTimers.entries()) {
      clearTimeout(timer)
      const chats = this.botChatsCache.get(accountId)
      if (chats) {
        try {
          fs.writeFileSync(this.getBotChatsFilePath(accountId), JSON.stringify(chats), 'utf-8')
        } catch (_) {}
      }
    }
    this.saveBotChatsTimers.clear()
  }

  public indexMessageChat(accountId: string, chatId: string, messageId: number): void {
    if (!accountId || !chatId || !messageId) return
    // CRITICAL: Channels and supergroups (-100...) ALWAYS provide update.channelId in MTProto
    // UpdateDeleteChannelMessages. They have an independent message ID space (starts at 1)
    // that collides with user mailbox message IDs. Never index channels here so they don't
    // hijack private chat deletion resolution!
    if (chatId.startsWith('-100')) return

    let accMap = this.messageChatIndex.get(accountId)
    if (!accMap) {
      accMap = new Map()
      this.messageChatIndex.set(accountId, accMap)
    }
    accMap.set(messageId, chatId)
    if (accMap.size > 10000) {
      const keys = Array.from(accMap.keys()).slice(0, 2000)
      for (const k of keys) accMap.delete(k)
    }
  }

  private getRecentCacheKey(chatId: string, messageId: number): string {
    return `${chatId}:${messageId}`
  }

  public storeRecentMessage(accountId: string, chatId: string, msg: MessageItem): void {
    if (!accountId || !chatId || !msg?.id) return
    let accMap = this.recentMessagesCache.get(accountId)
    if (!accMap) {
      accMap = new Map()
      this.recentMessagesCache.set(accountId, accMap)
    }
    // Store lightweight version without giant base64 payloads to keep memory usage minimal
    const clone = { ...msg }
    if (clone.senderAvatarUrl && clone.senderAvatarUrl.startsWith('data:')) {
      delete clone.senderAvatarUrl
    }
    const key = this.getRecentCacheKey(chatId, msg.id)
    accMap.set(key, clone)
    if (accMap.size > 5000) {
      const keys = Array.from(accMap.keys()).slice(0, 1500)
      for (const k of keys) accMap.delete(k)
    }
  }

  public getRecentMessage(accountId: string, messageId: number, chatId?: string): MessageItem | null {
    if (!accountId || !messageId) return null
    const accMap = this.recentMessagesCache.get(accountId)
    if (!accMap) return null
    if (chatId) {
      const exact = accMap.get(this.getRecentCacheKey(chatId, messageId))
      if (exact) return exact
    }
    // Fallback if chatId is not known: search for matching messageId, preferring non-channels
    const suffix = `:${messageId}`
    let fallbackChannelItem: MessageItem | null = null
    for (const [k, v] of accMap.entries()) {
      if (k.endsWith(suffix)) {
        if (!k.startsWith('-100')) {
          return v
        }
        if (!fallbackChannelItem) fallbackChannelItem = v
      }
    }
    return fallbackChannelItem
  }

  public recordMessages(accountId: string, chatId: string, msgs: MessageItem[]): void {
    if (!accountId || !chatId || !Array.isArray(msgs) || msgs.length === 0) return

    for (const msg of msgs) {
      if (msg?.id) {
        this.indexMessageChat(accountId, chatId, msg.id)
        this.storeRecentMessage(accountId, chatId, msg)
      }
    }

    // CRITICAL: Normal unedited and non-deleted messages must NEVER be persisted to audit logs!
    const auditableMsgs = msgs.filter((m) => m?.id && (m.isDeletedLocally || (m.editHistory && m.editHistory.length > 0)))
    if (auditableMsgs.length === 0) return

    const audit = this.loadAccountAudit(accountId)
    if (!audit[chatId]) {
      audit[chatId] = {}
    }

    for (const msg of auditableMsgs) {
      const existing = audit[chatId][msg.id]
      if (existing) {
        audit[chatId][msg.id] = {
          ...existing,
          ...msg,
          isDeletedLocally: existing.isDeletedLocally || msg.isDeletedLocally,
          deletedAt: existing.deletedAt || msg.deletedAt,
          editDate: msg.editDate || existing.editDate,
          editHistory:
            existing.editHistory && existing.editHistory.length > 0
              ? existing.editHistory
              : msg.editHistory,
        }
      } else {
        audit[chatId][msg.id] = { ...msg }
      }
    }

    this.saveAccountAudit(accountId, audit)
  }

  public recordMessage(accountId: string, chatId: string, msg: MessageItem): void {
    if (!accountId || !chatId || !msg?.id) return

    this.indexMessageChat(accountId, chatId, msg.id)
    this.storeRecentMessage(accountId, chatId, msg)

    // CRITICAL: Normal unedited and non-deleted messages must NEVER be persisted to audit logs!
    if (!msg.isDeletedLocally && (!msg.editHistory || msg.editHistory.length === 0)) {
      return
    }

    const audit = this.loadAccountAudit(accountId)
    if (!audit[chatId]) {
      audit[chatId] = {}
    }

    const existing = audit[chatId][msg.id]
    if (existing) {
      audit[chatId][msg.id] = {
        ...existing,
        ...msg,
        isDeletedLocally: existing.isDeletedLocally || msg.isDeletedLocally,
        deletedAt: existing.deletedAt || msg.deletedAt,
        editDate: msg.editDate || existing.editDate,
        editHistory:
          existing.editHistory && existing.editHistory.length > 0
            ? existing.editHistory
            : msg.editHistory,
      }
    } else {
      audit[chatId][msg.id] = { ...msg }
    }

    this.saveAccountAudit(accountId, audit)
  }

  private getBotMessagesFilePath(accountId: string, chatId: string): string {
    return path.join(this.botMessagesDir, `bot_${accountId}_${chatId}.json`)
  }

  private getBotChatsFilePath(accountId: string): string {
    return path.join(this.botMessagesDir, `chats_${accountId}.json`)
  }

  private scheduleSaveBotMessages(accountId: string, chatId: string): void {
    const key = `${accountId}_${chatId}`
    if (this.saveBotMessagesTimers.has(key)) return
    const timer = setTimeout(async () => {
      this.saveBotMessagesTimers.delete(key)
      try {
        const list = this.botMessagesCache.get(key)
        if (list) {
          if (!fs.existsSync(this.botMessagesDir)) {
            await fs.promises.mkdir(this.botMessagesDir, { recursive: true })
          }
          await fs.promises.writeFile(this.getBotMessagesFilePath(accountId, chatId), JSON.stringify(list), 'utf-8')
        }
      } catch (e) {
        console.error(`[SessionStore] Failed to save bot messages for ${key}:`, e)
      }
    }, 2500)
    if (timer.unref) timer.unref()
    this.saveBotMessagesTimers.set(key, timer)
  }

  private scheduleSaveBotChats(accountId: string): void {
    if (this.saveBotChatsTimers.has(accountId)) return
    const timer = setTimeout(async () => {
      this.saveBotChatsTimers.delete(accountId)
      try {
        const chats = this.botChatsCache.get(accountId)
        if (chats) {
          if (!fs.existsSync(this.botMessagesDir)) {
            await fs.promises.mkdir(this.botMessagesDir, { recursive: true })
          }
          await fs.promises.writeFile(this.getBotChatsFilePath(accountId), JSON.stringify(chats), 'utf-8')
        }
      } catch (e) {
        console.error(`[SessionStore] Failed to save bot chats for ${accountId}:`, e)
      }
    }, 3000)
    if (timer.unref) timer.unref()
    this.saveBotChatsTimers.set(accountId, timer)
  }

  public recordBotMessage(accountId: string, chatId: string, msg: MessageItem): void {
    if (!accountId || !chatId || !msg?.id) return
    try {
      const key = `${accountId}_${chatId}`
      let list = this.botMessagesCache.get(key)
      if (!list) {
        list = this.loadBotMessages(accountId, chatId)
      }
      const cleanMsg = { ...msg }
      if (cleanMsg.senderAvatarUrl && cleanMsg.senderAvatarUrl.startsWith('data:')) {
        delete cleanMsg.senderAvatarUrl
      }
      const existingIdx = list.findIndex((m) => m.id === msg.id)
      if (existingIdx >= 0) {
        list[existingIdx] = { ...list[existingIdx], ...cleanMsg }
      } else {
        list.push(cleanMsg)
      }
      if (list.length > 2000) {
        list = list.slice(list.length - 2000)
      }
      this.botMessagesCache.set(key, list)
      this.scheduleSaveBotMessages(accountId, chatId)
      this.indexBotChat(accountId, chatId)
    } catch (e) {
      console.error('[SessionStore] recordBotMessage error:', e)
    }
  }

  public recordBotMessages(accountId: string, chatId: string, msgs: MessageItem[]): void {
    if (!accountId || !chatId || !Array.isArray(msgs) || msgs.length === 0) return
    try {
      const key = `${accountId}_${chatId}`
      let list = this.botMessagesCache.get(key)
      if (!list) {
        list = this.loadBotMessages(accountId, chatId)
      }
      const map = new Map<number, MessageItem>()
      for (const m of list) map.set(m.id, m)
      for (const m of msgs) {
        if (!m?.id) continue
        const cleanMsg = { ...m }
        if (cleanMsg.senderAvatarUrl && cleanMsg.senderAvatarUrl.startsWith('data:')) {
          delete cleanMsg.senderAvatarUrl
        }
        const existing = map.get(m.id)
        if (existing) {
          map.set(m.id, { ...existing, ...cleanMsg })
        } else {
          map.set(m.id, cleanMsg)
        }
      }
      let merged = Array.from(map.values()).sort((a, b) => (a.date - b.date) || (a.id - b.id))
      if (merged.length > 2000) {
        merged = merged.slice(merged.length - 2000)
      }
      this.botMessagesCache.set(key, merged)
      this.scheduleSaveBotMessages(accountId, chatId)
      this.indexBotChat(accountId, chatId)
    } catch (e) {
      console.error('[SessionStore] recordBotMessages error:', e)
    }
  }

  public removeBotMessages(accountId: string, chatId: string, messageIds: Set<number>): void {
    if (!accountId || !chatId || !messageIds || messageIds.size === 0) return
    try {
      const key = `${accountId}_${chatId}`
      const list = this.botMessagesCache.get(key) ?? this.loadBotMessages(accountId, chatId)
      const filtered = list.filter((m) => !messageIds.has(m.id))
      if (filtered.length !== list.length) {
        this.botMessagesCache.set(key, filtered)
        this.scheduleSaveBotMessages(accountId, chatId)
      }
    } catch (e) {
      console.error('[SessionStore] removeBotMessages error:', e)
    }
  }

  public loadBotMessages(accountId: string, chatId: string): MessageItem[] {
    if (!accountId || !chatId) return []
    const key = `${accountId}_${chatId}`
    if (this.botMessagesCache.has(key)) {
      return this.botMessagesCache.get(key)!
    }
    try {
      const filePath = this.getBotMessagesFilePath(accountId, chatId)
      if (fs.existsSync(filePath)) {
        const raw = fs.readFileSync(filePath, 'utf-8')
        const parsed = JSON.parse(raw)
        if (Array.isArray(parsed)) {
          const sorted = parsed.sort((a, b) => (a.date - b.date) || (a.id - b.id))
          this.botMessagesCache.set(key, sorted)
          return sorted
        }
      }
    } catch (e) {
      console.error('[SessionStore] loadBotMessages error:', e)
    }
    const emptyList: MessageItem[] = []
    this.botMessagesCache.set(key, emptyList)
    return emptyList
  }

  private indexBotChat(accountId: string, chatId: string): void {
    try {
      let chats = this.botChatsCache.get(accountId)
      if (!chats) {
        chats = this.loadBotChatList(accountId)
      }
      if (!chats.includes(chatId)) {
        chats.push(chatId)
        this.botChatsCache.set(accountId, chats)
        this.scheduleSaveBotChats(accountId)
      }
    } catch (_) {}
  }

  public loadBotChatList(accountId: string): string[] {
    if (this.botChatsCache.has(accountId)) {
      return this.botChatsCache.get(accountId)!
    }
    try {
      const listPath = this.getBotChatsFilePath(accountId)
      if (fs.existsSync(listPath)) {
        const raw = fs.readFileSync(listPath, 'utf-8')
        const parsed = JSON.parse(raw)
        if (Array.isArray(parsed)) {
          this.botChatsCache.set(accountId, parsed)
          return parsed
        }
      }
    } catch (_) {}
    const emptyChats: string[] = []
    this.botChatsCache.set(accountId, emptyChats)
    return emptyChats
  }

  public shouldAuditChat(accountId: string, chatId: string, isEdit: boolean): boolean {
    if (!chatId) return false
    const cfg = this.getConfig()
    const isChannel = chatId.startsWith('-100')
    const isGroup = chatId.startsWith('-') && !isChannel
    const isPrivate = !chatId.startsWith('-')

    if (isPrivate) {
      return isEdit ? (cfg.auditTrackEditedPrivate !== false) : (cfg.auditTrackDeletedPrivate !== false)
    }

    const audit = this.loadAccountAudit(accountId)
    if (isGroup) {
      const allowed = isEdit ? (cfg.auditTrackEditedGroups !== false) : (cfg.auditTrackDeletedGroups !== false)
      if (!allowed) return false
      if (audit[chatId]) return true
      const maxGroups = cfg.auditMaxTrackedGroups ?? 25
      const currentGroupCount = Object.keys(audit).filter((id) => id.startsWith('-') && !id.startsWith('-100')).length
      return currentGroupCount < maxGroups
    }

    if (isChannel) {
      const allowed = isEdit ? Boolean(cfg.auditTrackEditedChannels) : Boolean(cfg.auditTrackDeletedChannels)
      if (!allowed) return false
      if (audit[chatId]) return true
      const maxChannels = cfg.auditMaxTrackedChannels ?? 10
      const currentChannelCount = Object.keys(audit).filter((id) => id.startsWith('-100')).length
      return currentChannelCount < maxChannels
    }

    return true
  }

  public recordMessageEdit(
    accountId: string,
    chatId: string,
    messageId: number,
    newText: string,
    editDate: number,
    entities?: MessageEntityItem[],
    isOutgoing?: boolean,
    senderName?: string
  ): MessageItem | null {
    if (!accountId || !messageId) return null
    let targetChatId = chatId
    if (!targetChatId) {
      targetChatId = this.findChatIdForMessageId(accountId, messageId) || ''
    }
    if (!targetChatId) return null

    this.indexMessageChat(accountId, targetChatId, messageId)

    if (!this.shouldAuditChat(accountId, targetChatId, true)) {
      return null
    }

    const audit = this.loadAccountAudit(accountId)
    if (!audit[targetChatId]) {
      audit[targetChatId] = {}
    }

    const existing = audit[targetChatId][messageId]
    if (existing) {
      const priorHistory = existing.editHistory ? [...existing.editHistory] : []
      const priorText = existing.text
      const lastRev = priorHistory.length > 0 ? priorHistory[priorHistory.length - 1] : null
      if (priorText && priorText !== newText && (!lastRev || lastRev.text !== priorText)) {
        priorHistory.push({
          text: priorText,
          date: existing.editDate || existing.date || Math.floor(Date.now() / 1000),
          entities: existing.entities,
          mediaType: existing.mediaType,
          mediaThumbnailUrl: existing.mediaThumbnailUrl,
        })
      }

      existing.text = newText
      existing.editDate = editDate
      if (entities) existing.entities = entities
      if (typeof isOutgoing === 'boolean') existing.isOutgoing = isOutgoing
      if (senderName && !existing.senderName) existing.senderName = senderName
      existing.editHistory = priorHistory
      this.saveAccountAudit(accountId, audit)
      this.storeRecentMessage(accountId, targetChatId, existing)
      return existing
    } else {
      // Message was not previously in audit log. Capture original text from recent in-memory cache
      const recent = this.getRecentMessage(accountId, messageId, targetChatId)
      const priorHistory: MessageEditRevision[] = []
      if (recent?.text && recent.text !== newText) {
        priorHistory.push({
          text: recent.text,
          date: recent.editDate || recent.date || Math.floor(Date.now() / 1000),
          entities: recent.entities,
          mediaType: recent.mediaType,
          mediaThumbnailUrl: recent.mediaThumbnailUrl,
        })
      }

      const item: MessageItem = {
        ...(recent || {}),
        id: messageId,
        chatId: targetChatId,
        accountId,
        text: newText,
        date: recent?.date || editDate,
        editDate,
        isOutgoing: typeof isOutgoing === 'boolean' ? isOutgoing : (recent?.isOutgoing ?? false),
        senderName: senderName || recent?.senderName,
        entities,
        editHistory: priorHistory,
      }
      audit[targetChatId][messageId] = item
      this.saveAccountAudit(accountId, audit)
      this.storeRecentMessage(accountId, targetChatId, item)
      return item
    }
  }

  public recordMessageDelete(accountId: string, chatId: string, messageIds: number[]): MessageItem[] {
    if (!accountId || !messageIds || messageIds.length === 0) return []
    const audit = this.loadAccountAudit(accountId)
    const deletedItems: MessageItem[] = []
    const now = Math.floor(Date.now() / 1000)
    let auditModified = false

    for (const msgId of messageIds) {
      let targetChatId = chatId
      if (!targetChatId) {
        targetChatId = this.findChatIdForMessageId(accountId, msgId) || ''
      }
      if (!targetChatId) continue
      if (!this.shouldAuditChat(accountId, targetChatId, false)) continue

      let existing = audit[targetChatId]?.[msgId]
      if (existing) {
        existing.isDeletedLocally = true
        existing.deletedAt = existing.deletedAt || now
        deletedItems.push(existing)
        auditModified = true
      } else {
        const recent = this.getRecentMessage(accountId, msgId, targetChatId)
        if (recent) {
          if (!audit[targetChatId]) {
            audit[targetChatId] = {}
          }
          existing = {
            ...recent,
            isDeletedLocally: true,
            deletedAt: now,
          }
          audit[targetChatId][msgId] = existing
          deletedItems.push(existing)
          auditModified = true
        } else {
          // Untracked message deletion (never in recent memory or audit store).
          // Do NOT persist empty ghost [Message deleted] tombstones to disk!
          deletedItems.push({
            id: msgId,
            chatId: targetChatId,
            accountId,
            text: '[Message deleted]',
            date: now,
            isOutgoing: false,
            isDeletedLocally: true,
            deletedAt: now,
          })
        }
      }
    }

    if (auditModified) {
      this.saveAccountAudit(accountId, audit)
    }
    return deletedItems
  }

  public findChatIdForMessageId(accountId: string, messageId: number): string | null {
    if (!accountId || !messageId) return null
    const indexed = this.messageChatIndex.get(accountId)?.get(messageId)
    if (indexed) return indexed

    const audit = this.loadAccountAudit(accountId)
    let fallbackChannelId: string | null = null
    for (const [cId, msgs] of Object.entries(audit)) {
      if (msgs[messageId]) {
        if (!cId.startsWith('-100')) {
          return cId
        }
        if (!fallbackChannelId) fallbackChannelId = cId
      }
    }
    return fallbackChannelId
  }

  public getAuditLog(accountId: string, chatId: string): MessageItem[] {
    if (!accountId || !chatId) return []
    const audit = this.loadAccountAudit(accountId)
    const msgs = audit[chatId] || {}
    return Object.values(msgs).sort((a, b) => (a.date - b.date) || (a.id - b.id))
  }

  public mergeAuditLogIntoMessages(
    accountId: string,
    chatId: string,
    liveMessages: MessageItem[],
    keepDeleted = true
  ): MessageItem[] {
    if (!accountId || !chatId) return liveMessages
    const audit = this.loadAccountAudit(accountId)
    const auditMsgs = audit[chatId] || {}

    const map = new Map<number, MessageItem>()
    for (const live of liveMessages) {
      map.set(live.id, { ...live })
    }

    for (const [idStr, auditMsg] of Object.entries(auditMsgs)) {
      const id = Number(idStr)
      const live = map.get(id)
      if (live) {
        if (auditMsg.editHistory && auditMsg.editHistory.length > 0) {
          live.editHistory = auditMsg.editHistory
        }
        if (auditMsg.editDate) {
          live.editDate = auditMsg.editDate
        }
        if (auditMsg.isDeletedLocally) {
          live.isDeletedLocally = true
          live.deletedAt = auditMsg.deletedAt
        }
      } else if (keepDeleted && auditMsg.isDeletedLocally) {
        // Prevent injecting ghost placeholders that have no real message content or media
        const isGhost = (!auditMsg.text || auditMsg.text === '[Message deleted]') && !auditMsg.mediaType
        if (!isGhost) {
          map.set(id, { ...auditMsg })
        }
      }
    }

    const result = Array.from(map.values())
    result.sort((a, b) => (a.date - b.date) || (a.id - b.id))
    return result
  }

  /**
   * Get live storage and message counts for Message Shield & Local Vault
   */
  public getAuditStats(accountId: string, chatId?: string): ShieldAuditStats {
    if (!accountId) {
      return { totalDeleted: 0, totalEdits: 0, totalChats: 0, diskSizeBytes: 0 }
    }
    const audit = this.loadAccountAudit(accountId)
    let totalDeleted = 0
    let totalEdits = 0
    let totalChats = 0

    if (chatId) {
      const msgs = audit[chatId] || {}
      if (Object.keys(msgs).length > 0) totalChats = 1
      for (const m of Object.values(msgs)) {
        if (m.isDeletedLocally) totalDeleted++
        if (m.editHistory && m.editHistory.length > 0) totalEdits += m.editHistory.length
      }
    } else {
      const chatEntries = Object.entries(audit)
      totalChats = chatEntries.length
      for (const [, msgs] of chatEntries) {
        for (const m of Object.values(msgs)) {
          if (m.isDeletedLocally) totalDeleted++
          if (m.editHistory && m.editHistory.length > 0) totalEdits += m.editHistory.length
        }
      }
    }

    let diskSizeBytes = 0
    const filePath = this.getAuditFilePath(accountId)
    if (fs.existsSync(filePath)) {
      try {
        diskSizeBytes = fs.statSync(filePath).size
      } catch (_) {}
    }

    return { totalDeleted, totalEdits, totalChats, diskSizeBytes }
  }

  /**
   * Purge deleted messages from a specific chat from the local audit vault
   */
  public purgeChatDeletedMessages(accountId: string, chatId: string): { purgedCount: number } {
    if (!accountId || !chatId) return { purgedCount: 0 }
    const audit = this.loadAccountAudit(accountId)
    const msgs = audit[chatId]
    if (!msgs) return { purgedCount: 0 }

    let purgedCount = 0
    for (const [idStr, m] of Object.entries(msgs)) {
      if (m.isDeletedLocally) {
        // If it only had deleted status and no edit history, delete entire record
        if (!m.editHistory || m.editHistory.length === 0) {
          delete msgs[Number(idStr)]
        } else {
          // If it had edit history, retain edits but clear deleted flag
          delete m.isDeletedLocally
          delete m.deletedAt
        }
        purgedCount++
      }
    }

    if (Object.keys(msgs).length === 0) {
      delete audit[chatId]
    }

    if (purgedCount > 0) {
      this.saveAccountAudit(accountId, audit, true)
    }

    return { purgedCount }
  }

  /**
   * Purge a single message from the local audit vault
   */
  public purgeSingleAuditMessage(accountId: string, chatId: string, messageId: number): boolean {
    if (!accountId || !chatId || !messageId) return false
    const audit = this.loadAccountAudit(accountId)
    const msgs = audit[chatId]
    if (!msgs || !msgs[messageId]) return false

    delete msgs[messageId]
    if (Object.keys(msgs).length === 0) {
      delete audit[chatId]
    }
    this.saveAccountAudit(accountId, audit, true)
    return true
  }

  /**
   * Remove all locally cached audit entries for a chat (e.g. when leaving or pruning a non-member chat)
   */
  public removeAuditChat(accountId: string, chatId: string): boolean {
    if (!accountId || !chatId) return false
    const audit = this.loadAccountAudit(accountId)
    const bare = chatId.replace(/^-100/, '').replace(/^-/, '')
    const candidates = new Set([chatId, bare, `-${bare}`, `-100${bare}`])
    let removed = false
    for (const key of candidates) {
      if (audit[key]) {
        delete audit[key]
        removed = true
      }
    }
    if (removed) {
      this.saveAccountAudit(accountId, audit, true)
    }
    return removed
  }

  /**
   * Purge the entire audit vault (both deleted messages and edit histories) for an account
   */
  public purgeAllShieldVault(accountId: string): boolean {
    if (!accountId) return false
    const audit: Record<string, Record<number, MessageItem>> = {}
    this.auditCache.set(accountId, audit)
    this.flushSaveAccountAuditSync(accountId)
    return true
  }

  /**
   * Get a categorized summary of all deleted messages and edit histories in the local audit vault
   */
  public getShieldVaultSummary(accountId: string): {
    totalDeletedCount: number
    totalEditedCount: number
    estimatedDiskBytes: number
    estimatedRamBytes: number
    chats: Array<{
      chatId: string
      deletedCount: number
      editedCount: number
      estimatedBytes: number
      deletedMessages: Array<{
        id: number
        text: string
        date: number
        deletedAt?: number
        senderName?: string
        mediaType?: string
      }>
    }>
  } {
    if (!accountId) {
      return { totalDeletedCount: 0, totalEditedCount: 0, estimatedDiskBytes: 0, estimatedRamBytes: 0, chats: [] }
    }
    const audit = this.loadAccountAudit(accountId)
    let totalDeletedCount = 0
    let totalEditedCount = 0
    let estimatedDiskBytes = 0
    const chats: Array<{
      chatId: string
      deletedCount: number
      editedCount: number
      estimatedBytes: number
      deletedMessages: Array<{
        id: number
        text: string
        date: number
        deletedAt?: number
        senderName?: string
        mediaType?: string
      }>
    }> = []

    for (const [chatId, msgs] of Object.entries(audit)) {
      if (!msgs) continue
      const chatJson = JSON.stringify(msgs)
      const chatBytes = Buffer.byteLength(chatJson, 'utf8')
      estimatedDiskBytes += chatBytes

      let deletedCount = 0
      let editedCount = 0
      const deletedMessages: Array<{
        id: number
        text: string
        date: number
        deletedAt?: number
        senderName?: string
        mediaType?: string
      }> = []

      for (const m of Object.values(msgs)) {
        if (m.isDeletedLocally) {
          deletedCount++
          totalDeletedCount++
          deletedMessages.push({
            id: m.id,
            text: (m.text || '').slice(0, 160),
            date: m.date,
            deletedAt: m.deletedAt,
            senderName: m.senderName,
            mediaType: m.mediaType
          })
        }
        if (m.editHistory && m.editHistory.length > 0) {
          editedCount++
          totalEditedCount++
        }
      }

      if (deletedCount > 0 || editedCount > 0) {
        deletedMessages.sort((a, b) => (b.deletedAt || b.date) - (a.deletedAt || a.date))
        chats.push({
          chatId,
          deletedCount,
          editedCount,
          estimatedBytes: chatBytes,
          deletedMessages
        })
      }
    }

    chats.sort((a, b) => b.deletedCount - a.deletedCount || b.estimatedBytes - a.estimatedBytes)
    // In-memory JS object overhead is roughly ~2.5x serialized JSON size
    const estimatedRamBytes = Math.round(estimatedDiskBytes * 2.5)

    return {
      totalDeletedCount,
      totalEditedCount,
      estimatedDiskBytes,
      estimatedRamBytes,
      chats
    }
  }

  /**
   * Save dialog list cache to disk for instant zero-latency startup (< 10ms read)
   * Debounced with atomic async writes and heavy base64 avatar stripping to prevent event-loop freeze
   */
  public saveDialogsCache(accountId: string, dialogs: DialogItem[]): void {
    if (!accountId || !Array.isArray(dialogs) || dialogs.length === 0) return
    this.dialogsMemoryCache.set(accountId, dialogs)
    this.pendingDialogsToSave.set(accountId, dialogs)

    if (this.saveDialogsTimers.has(accountId)) return

    const timer = setTimeout(async () => {
      this.saveDialogsTimers.delete(accountId)
      const toSave = this.pendingDialogsToSave.get(accountId)
      if (!toSave) return
      this.pendingDialogsToSave.delete(accountId)

      try {
        if (!fs.existsSync(this.cacheDir)) {
          fs.mkdirSync(this.cacheDir, { recursive: true })
        }
        const filePath = path.join(this.cacheDir, `dialogs_${accountId}.json`)
        // Save up to 500 most recent dialogs and strip massive data URIs to keep cache lightweight (~100KB)
        const dataToSave = toSave.slice(0, 500).map((d) => {
          const isSelf = d.id === accountId || d.id === 'self' || d.id === 'me'
          const strippedAvatar =
            d.avatarUrl && d.avatarUrl.length > 1000 && d.avatarUrl.startsWith('data:image/')
              ? undefined
              : d.avatarUrl

          if (isSelf) {
            return {
              ...d,
              avatarUrl: strippedAvatar,
              title: 'Saved Messages',
              isSavedMessages: true,
              isContact: false,
              isUser: true,
            }
          }
          return {
            ...d,
            avatarUrl: strippedAvatar,
          }
        })

        const payloadJson = JSON.stringify(dataToSave)
        const tempPath = `${filePath}.tmp.${Date.now()}`
        await fs.promises.writeFile(tempPath, payloadJson, 'utf-8')
        await fs.promises.rename(tempPath, filePath).catch(async () => {
          await fs.promises.writeFile(filePath, payloadJson, 'utf-8')
        })
      } catch (err) {
        console.error(`[SessionStore] Failed to save dialogs cache for ${accountId}:`, err)
      }
    }, 1500)

    if (timer.unref) timer.unref()
    this.saveDialogsTimers.set(accountId, timer)
  }

  /**
   * Flush any debounced pending dialog caches synchronously on app shutdown
   */
  public flushPendingDialogsSync(): void {
    for (const [accountId, toSave] of this.pendingDialogsToSave.entries()) {
      try {
        const filePath = path.join(this.cacheDir, `dialogs_${accountId}.json`)
        const dataToSave = toSave.slice(0, 500).map((d) => {
          const isSelf = d.id === accountId || d.id === 'self' || d.id === 'me'
          const strippedAvatar =
            d.avatarUrl && d.avatarUrl.length > 1000 && d.avatarUrl.startsWith('data:image/')
              ? undefined
              : d.avatarUrl
          return isSelf
            ? { ...d, avatarUrl: strippedAvatar, title: 'Saved Messages', isSavedMessages: true, isContact: false, isUser: true }
            : { ...d, avatarUrl: strippedAvatar }
        })
        fs.writeFileSync(filePath, JSON.stringify(dataToSave), 'utf-8')
      } catch (_) {}
    }
    this.pendingDialogsToSave.clear()
  }

  /**
   * Load cached dialogs from disk for instant UI display
   */
  public loadDialogsCache(accountId: string): DialogItem[] {
    if (!accountId) return []
    const pending = this.pendingDialogsToSave.get(accountId)
    if (pending && pending.length > 0) {
      return pending
    }
    const memCached = this.dialogsMemoryCache.get(accountId)
    if (memCached && memCached.length > 0) {
      return memCached
    }
    try {
      const filePath = path.join(this.cacheDir, `dialogs_${accountId}.json`)
      if (fs.existsSync(filePath)) {
        const raw = fs.readFileSync(filePath, 'utf-8')
        const parsed = JSON.parse(raw)
        if (Array.isArray(parsed)) {
          const avatarsDir = path.join(this.dataDir, 'avatars')
          const hydrated = parsed.map((d: DialogItem, idx: number) => {
            const isSelf = d.id === accountId || d.id === 'self' || d.id === 'me'
            if (isSelf) {
              d.title = 'Saved Messages'
              d.isSavedMessages = true
              d.isContact = false
              d.isUser = true
            }
            // Only probe and load disk avatar base64 synchronously for the top 30 visible dialogs on cold load
            if (idx < 30 && (!d.avatarUrl || d.avatarUrl.length < 2000)) {
              const cleanId = String(d.id).replace(/^-100/, '').replace(/^-/, '')
              const candidates = [
                path.join(avatarsDir, `avatar_${accountId}_${d.id}.jpg`),
                path.join(avatarsDir, `avatar_${accountId}_-100${cleanId}.jpg`),
                path.join(avatarsDir, `avatar_${accountId}_${cleanId}.jpg`),
              ]
              for (const p of candidates) {
                if (fs.existsSync(p)) {
                  try {
                    const stat = fs.statSync(p)
                    if (stat.size > 500) {
                      const data = fs.readFileSync(p)
                      d.avatarUrl = `data:image/jpeg;base64,${data.toString('base64')}`
                      break
                    }
                  } catch (_) {}
                }
              }
            }
            return d
          })
          this.dialogsMemoryCache.set(accountId, hydrated)
          return hydrated
        }
      }
    } catch (err) {
      console.error(`[SessionStore] Failed to load dialogs cache for ${accountId}:`, err)
    }
    return []
  }

  /**
   * Save contacts to disk cache for instant offline lookups and contact name preservation
   */
  public saveContactsCache(accountId: string, contacts: ContactItem[]): void {
    if (!accountId || !Array.isArray(contacts)) return
    try {
      if (!fs.existsSync(this.cacheDir)) {
        fs.mkdirSync(this.cacheDir, { recursive: true })
      }
      const filePath = path.join(this.cacheDir, `contacts_${accountId}.json`)
      fs.writeFileSync(filePath, JSON.stringify(contacts), 'utf-8')
    } catch (err) {
      console.error(`[SessionStore] Failed to save contacts cache for ${accountId}:`, err)
    }
  }

  /**
   * Load cached contacts from disk for instant contact name resolution
   */
  public loadContactsCache(accountId: string): ContactItem[] {
    if (!accountId) return []
    try {
      const filePath = path.join(this.cacheDir, `contacts_${accountId}.json`)
      if (fs.existsSync(filePath)) {
        const raw = fs.readFileSync(filePath, 'utf-8')
        const parsed = JSON.parse(raw)
        if (Array.isArray(parsed)) return parsed
      }
    } catch (err) {
      console.error(`[SessionStore] Failed to load contacts cache for ${accountId}:`, err)
    }
    return []
  }

  /**
   * Prune stale cache files older than maxAgeDays to free memory and disk (Phase 18-19)
   */
  public pruneExpiredCache(maxAgeDays = 14): { removedFiles: number; freedBytes: number } {
    let removedFiles = 0
    let freedBytes = 0
    try {
      if (!fs.existsSync(this.cacheDir)) return { removedFiles, freedBytes }
      const now = Date.now()
      const maxAgeMs = maxAgeDays * 24 * 60 * 60 * 1000
      const entries = fs.readdirSync(this.cacheDir, { withFileTypes: true })
      for (const entry of entries) {
        if (entry.isFile()) {
          const fullPath = path.join(this.cacheDir, entry.name)
          const stat = fs.statSync(fullPath)
          if (now - stat.mtimeMs > maxAgeMs) {
            freedBytes += stat.size
            fs.unlinkSync(fullPath)
            removedFiles++
          }
        }
      }
    } catch (err) {
      console.error('[SessionStore] pruneExpiredCache error:', err)
    }
    return { removedFiles, freedBytes }
  }

  /**
   * Load persistent peer access hashes across restarts
   */
  public loadPeerHashes(): Record<string, string> {
    try {
      const filePath = path.join(this.dataDir, 'peer_hashes.json')
      if (fs.existsSync(filePath)) {
        const raw = fs.readFileSync(filePath, 'utf-8')
        const parsed = JSON.parse(raw)
        if (parsed && typeof parsed === 'object') {
          return parsed
        }
      }
    } catch {}
    return {}
  }

  /**
   * Persist peer access hashes to disk
   */
  public savePeerHashes(hashes: Record<string, string>): void {
    try {
      const filePath = path.join(this.dataDir, 'peer_hashes.json')
      fs.promises.writeFile(filePath, JSON.stringify(hashes), 'utf-8').catch((err) => {
        console.error('[SessionStore] savePeerHashes error:', err)
      })
    } catch (err) {
      console.error('[SessionStore] savePeerHashes error:', err)
    }
  }
}

