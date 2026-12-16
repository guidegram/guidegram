import fs from 'fs'
import path from 'path'
import {
  UserOnlineStatusType,
  UserActivitySession,
  UserActivityStats,
  ContactChangeType,
  ContactChangeEvent,
  ActivityLogRetentionPeriod,
  ContactChangeFilter,
  AppConfig,
  ContactOnlineSessionItem,
  AccountOnlineTimelineData,
  AccountOnlineTimelineUser,
} from './types'
import { Logger } from './logger'

interface UserStatusRecord {
  timestamp: number
  status: UserOnlineStatusType
  wasOnline?: number
  expires?: number
}

export interface UserSnapshot {
  id: string
  name: string
  username?: string
  phone?: string
  bio?: string
  personalChannelId?: string
  personalChannelTitle?: string
  photoId?: string
  avatarUrl?: string
  isMutualContact?: boolean
  isContact?: boolean
  lastSeen?: number
  updatedAt: number
}

export class ActivityTrackerService {
  private baseDir: string
  private activityDir: string
  private onEventCallback?: (event: string, payload: any) => void
  private getConfig: () => AppConfig

  // In-memory caches per account
  // accountId -> userId -> UserStatusRecord[]
  private statusCache = new Map<string, Record<string, UserStatusRecord[]>>()
  // accountId -> userId -> { startTime: number, status: UserOnlineStatusType }
  private activeSessions = new Map<string, Record<string, { startTime: number; status: UserOnlineStatusType }>>()
  // accountId -> ContactChangeEvent[]
  private changesCache = new Map<string, ContactChangeEvent[]>()
  // accountId -> userId -> UserSnapshot
  private snapshotsCache = new Map<string, Record<string, UserSnapshot>>()

  // Debounced save timers per account
  private saveStatusTimers = new Map<string, NodeJS.Timeout>()
  private saveChangesTimers = new Map<string, NodeJS.Timeout>()
  private saveSnapshotsTimers = new Map<string, NodeJS.Timeout>()
  private uptimeHeartbeatInterval?: NodeJS.Timeout
  private appUptimeIntervals: Array<{ start: number; end: number }> = []

  // Local contact renames suppression map: `${accountId}:${userId}` -> timestamp
  private recentlyRenamedLocally = new Map<string, number>()
  private onExcludeUserCallback?: (accountId: string, userId: string, reason: string) => void
  private clockNameChangeCounts = new Map<string, number>()

  constructor(
    baseDataDir: string,
    onEvent?: (event: string, payload: any) => void,
    getConfig?: () => AppConfig,
    onExcludeUser?: (accountId: string, userId: string, reason: string) => void
  ) {
    this.baseDir = baseDataDir
    this.activityDir = path.join(baseDataDir, 'activity_tracker')
    this.onEventCallback = onEvent
    this.getConfig = getConfig || (() => ({} as AppConfig))
    this.onExcludeUserCallback = onExcludeUser
    this.ensureDirectory()
    this.initUptimeTracker()
    const sanitizeTimer = setTimeout(() => {
      this.sanitizeAllDiskFiles().catch(() => {})
    }, 15_000)
    if (sanitizeTimer.unref) sanitizeTimer.unref()
  }

  private ensureDirectory(): void {
    try {
      if (!fs.existsSync(this.activityDir)) {
        fs.mkdirSync(this.activityDir, { recursive: true })
      }
    } catch (err) {
      Logger.warn('[ActivityTracker] Failed to create directory:', err)
    }
  }

  private getUptimeFilePath(): string {
    return path.join(this.activityDir, 'platform_uptime.json')
  }

  private initUptimeTracker(): void {
    const fp = this.getUptimeFilePath()
    try {
      if (fs.existsSync(fp)) {
        const raw = fs.readFileSync(fp, 'utf-8')
        this.appUptimeIntervals = JSON.parse(raw)
      }
    } catch (err) {
      Logger.warn('[ActivityTracker] Failed to load uptime history:', err)
    }

    const now = Math.floor(Date.now() / 1000)
    // If the last interval was updated within 3 minutes, extend it; otherwise start a new interval
    const last = this.appUptimeIntervals[this.appUptimeIntervals.length - 1]
    if (last && now - last.end < 180) {
      last.end = now
    } else {
      this.appUptimeIntervals.push({ start: now, end: now })
    }

    // Keep up to 30 days of uptime intervals
    const retentionCutoff = now - 30 * 86400
    this.appUptimeIntervals = this.appUptimeIntervals.filter((iv) => iv.end >= retentionCutoff)

    const persistUptime = () => {
      try {
        const curNow = Math.floor(Date.now() / 1000)
        const curLast = this.appUptimeIntervals[this.appUptimeIntervals.length - 1]
        if (curLast) {
          curLast.end = curNow
        }
        fs.promises.writeFile(fp, JSON.stringify(this.appUptimeIntervals, null, 2), 'utf-8').catch(() => {})
      } catch (err) {
        // Silent fail on write
      }
    }

    persistUptime()
    this.uptimeHeartbeatInterval = setInterval(persistUptime, 30000)
    if (this.uptimeHeartbeatInterval.unref) {
      this.uptimeHeartbeatInterval.unref()
    }
  }

  // =========================================================================
  // File Paths
  // =========================================================================

  private getStatusFilePath(accountId: string): string {
    return path.join(this.activityDir, `status_${accountId}.json`)
  }

  private getChangesFilePath(accountId: string): string {
    return path.join(this.activityDir, `changes_${accountId}.json`)
  }

  private getSnapshotsFilePath(accountId: string): string {
    return path.join(this.activityDir, `snapshots_${accountId}.json`)
  }

  private isOnlineStatus(status: UserOnlineStatusType): boolean {
    return status === 'online'
  }

  private isOfflineStatus(status: UserOnlineStatusType): boolean {
    return (
      status === 'offline' ||
      status === 'recently' ||
      status === 'within_week' ||
      status === 'within_month' ||
      status === 'long_time_ago'
    )
  }

  public async sanitizeAllDiskFiles(): Promise<void> {
    const candidateDirs = [
      this.activityDir,
      path.join(this.baseDir, 'activity_tracker'),
      'D:\\Guidegram\\data\\activity_tracker'
    ]
    const seenDirs = new Set<string>()

    for (const targetDir of candidateDirs) {
      if (!targetDir || seenDirs.has(targetDir)) continue
      seenDirs.add(targetDir)
      try {
        if (!fs.existsSync(targetDir)) continue
        const files = await fs.promises.readdir(targetDir)

        // 1. Sanitize status_*.json
        const statusFiles = files.filter((f) => f.startsWith('status_') && f.endsWith('.json'))
        for (const sf of statusFiles) {
          try {
            const filePath = path.join(targetDir, sf)
            const raw = await fs.promises.readFile(filePath, 'utf-8')
            const data: Record<string, UserStatusRecord[]> = JSON.parse(raw)
            let modified = false
            const cleaned: Record<string, UserStatusRecord[]> = {}

            for (const [userId, recs] of Object.entries(data)) {
              if (!Array.isArray(recs) || recs.length === 0) continue
              const filtered: UserStatusRecord[] = []
              for (const r of recs) {
                if (!r || r.status === 'empty') {
                  modified = true
                  continue
                }
                const last = filtered[filtered.length - 1]
                if (!last) {
                  filtered.push(r)
                  continue
                }
                if (this.isOnlineStatus(r.status) && this.isOnlineStatus(last.status)) {
                  if (r.expires && (!last.expires || r.expires > last.expires)) {
                    last.expires = r.expires
                  }
                  modified = true
                  continue
                }
                if (this.isOfflineStatus(r.status) && this.isOfflineStatus(last.status)) {
                  if (r.wasOnline && (!last.wasOnline || r.wasOnline > last.wasOnline)) {
                    last.wasOnline = r.wasOnline
                  }
                  modified = true
                  continue
                }
                filtered.push(r)
              }
              if (filtered.length > 0) {
                const bounded = filtered.length > 30 ? filtered.slice(-30) : filtered
                if (bounded.length !== recs.length) modified = true
                cleaned[userId] = bounded
              } else {
                modified = true
              }
            }

            if (modified || Object.keys(cleaned).length !== Object.keys(data).length) {
              await fs.promises.writeFile(filePath, JSON.stringify(cleaned), 'utf-8')
              Logger.info(`[ActivityTracker] Sanitized and pruned bloated status file: ${sf}`)
            }
          } catch (e) {
            Logger.warn(`[ActivityTracker] Failed sanitizing ${sf}:`, e)
          }
        }

        // 2. Sanitize snapshots_*.json
        const snapshotFiles = files.filter((f) => f.startsWith('snapshots_') && f.endsWith('.json'))
        for (const snf of snapshotFiles) {
          try {
            const filePath = path.join(targetDir, snf)
            const raw = await fs.promises.readFile(filePath, 'utf-8')
            const data: Record<string, UserSnapshot> = JSON.parse(raw)
            let modified = false

            for (const [userId, s] of Object.entries(data)) {
              if (s && s.avatarUrl && typeof s.avatarUrl === 'string' && s.avatarUrl.startsWith('data:image')) {
                s.avatarUrl = undefined
                modified = true
              }
            }

            if (modified) {
              await fs.promises.writeFile(filePath, JSON.stringify(data), 'utf-8')
              Logger.info(`[ActivityTracker] Stripped base64 images from snapshot file: ${snf}`)
            }
          } catch (e) {
            Logger.warn(`[ActivityTracker] Failed sanitizing ${snf}:`, e)
          }
        }

        // 3. Sanitize changes_*.json
        const changeFiles = files.filter((f) => f.startsWith('changes_') && f.endsWith('.json'))
        for (const cf of changeFiles) {
          try {
            const filePath = path.join(targetDir, cf)
            const raw = await fs.promises.readFile(filePath, 'utf-8')
            let data: ContactChangeEvent[] = JSON.parse(raw)
            let modified = false

            if (Array.isArray(data)) {
              const initialLen = data.length
              for (const c of data) {
                if (c && c.userAvatarUrl && typeof c.userAvatarUrl === 'string' && c.userAvatarUrl.startsWith('data:image')) {
                  c.userAvatarUrl = undefined
                  modified = true
                }
                if ((c as any).oldPhotoUrl && typeof (c as any).oldPhotoUrl === 'string' && (c as any).oldPhotoUrl.startsWith('data:image')) {
                  ;(c as any).oldPhotoUrl = undefined
                  modified = true
                }
                if ((c as any).newPhotoUrl && typeof (c as any).newPhotoUrl === 'string' && (c as any).newPhotoUrl.startsWith('data:image')) {
                  ;(c as any).newPhotoUrl = undefined
                  modified = true
                }
              }
              if (data.length > 100) {
                data = data.slice(0, 100)
                modified = true
              }
              if (modified || data.length !== initialLen) {
                await fs.promises.writeFile(filePath, JSON.stringify(data), 'utf-8')
                Logger.info(`[ActivityTracker] Stripped base64 images and pruned changes file: ${cf}`)
              }
            }
          } catch (e) {
            Logger.warn(`[ActivityTracker] Failed sanitizing ${cf}:`, e)
          }
        }
      } catch (err) {
        Logger.warn('[ActivityTracker] Error during auto-sanitization of disk files:', err)
      }
    }
  }

  // =========================================================================
  // Cache Loaders & Disk Persistence
  // =========================================================================

  private loadStatus(accountId: string): Record<string, UserStatusRecord[]> {
    if (this.statusCache.has(accountId)) {
      return this.statusCache.get(accountId)!
    }
    const fp = this.getStatusFilePath(accountId)
    let data: Record<string, UserStatusRecord[]> = {}
    if (fs.existsSync(fp)) {
      try {
        const raw = fs.readFileSync(fp, 'utf-8')
        data = JSON.parse(raw)
      } catch (err) {
        Logger.warn(`[ActivityTracker] Error loading status file for ${accountId}:`, err)
      }
    }
    // Universal self-exclusion migration cleanup: never keep account's own status in tracking
    if (data[accountId]) {
      delete data[accountId]
      this.scheduleSaveStatus(accountId)
    }

    // Auto-sanitization: deduplicate transitions and limit to 30 events per user
    let didSanitize = false
    const cleaned: Record<string, UserStatusRecord[]> = {}

    for (const [userId, recs] of Object.entries(data)) {
      if (!Array.isArray(recs) || recs.length === 0) continue
      const filtered: UserStatusRecord[] = []
      for (const r of recs) {
        if (!r || r.status === 'empty') {
          didSanitize = true
          continue
        }
        const last = filtered[filtered.length - 1]
        if (!last) {
          filtered.push(r)
          continue
        }
        if (this.isOnlineStatus(r.status) && this.isOnlineStatus(last.status)) {
          if (r.expires && (!last.expires || r.expires > last.expires)) {
            last.expires = r.expires
          }
          didSanitize = true
          continue
        }
        if (this.isOfflineStatus(r.status) && this.isOfflineStatus(last.status)) {
          if (r.wasOnline && (!last.wasOnline || r.wasOnline > last.wasOnline)) {
            last.wasOnline = r.wasOnline
          }
          didSanitize = true
          continue
        }
        filtered.push(r)
      }
      if (filtered.length > 0) {
        const bounded = filtered.length > 30 ? filtered.slice(-30) : filtered
        if (bounded.length !== recs.length) didSanitize = true
        cleaned[userId] = bounded
      } else {
        didSanitize = true
      }
    }

    if (didSanitize) {
      data = cleaned
      this.scheduleSaveStatus(accountId)
    }

    this.statusCache.set(accountId, data)
    return data
  }

  private loadChanges(accountId: string): ContactChangeEvent[] {
    if (this.changesCache.has(accountId)) {
      return this.changesCache.get(accountId)!
    }
    const fp = this.getChangesFilePath(accountId)
    let data: ContactChangeEvent[] = []
    if (fs.existsSync(fp)) {
      try {
        const raw = fs.readFileSync(fp, 'utf-8')
        data = JSON.parse(raw)
      } catch (err) {
        Logger.warn(`[ActivityTracker] Error loading changes file for ${accountId}:`, err)
      }
    }
    // Universal self-exclusion migration cleanup: never keep account's own changes
    const initialLen = data.length
    data = data.filter((c) => c.userId !== accountId)

    // Strip inline base64 data URLs to prevent JSON bloat
    let didSanitizeChanges = false
    for (const c of data) {
      if (c && c.userAvatarUrl && typeof c.userAvatarUrl === 'string' && c.userAvatarUrl.startsWith('data:image')) {
        c.userAvatarUrl = undefined
        didSanitizeChanges = true
      }
      if ((c as any).oldPhotoUrl && typeof (c as any).oldPhotoUrl === 'string' && (c as any).oldPhotoUrl.startsWith('data:image')) {
        ;(c as any).oldPhotoUrl = undefined
        didSanitizeChanges = true
      }
      if ((c as any).newPhotoUrl && typeof (c as any).newPhotoUrl === 'string' && (c as any).newPhotoUrl.startsWith('data:image')) {
        ;(c as any).newPhotoUrl = undefined
        didSanitizeChanges = true
      }
    }
    if (data.length > 100) {
      data = data.slice(0, 100)
      didSanitizeChanges = true
    }

    if (data.length !== initialLen || didSanitizeChanges) {
      this.scheduleSaveChanges(accountId)
    }
    this.changesCache.set(accountId, data)
    return data
  }

  private loadSnapshots(accountId: string): Record<string, UserSnapshot> {
    if (this.snapshotsCache.has(accountId)) {
      return this.snapshotsCache.get(accountId)!
    }
    const fp = this.getSnapshotsFilePath(accountId)
    let data: Record<string, UserSnapshot> = {}
    if (fs.existsSync(fp)) {
      try {
        const raw = fs.readFileSync(fp, 'utf-8')
        data = JSON.parse(raw)
      } catch (err) {
        Logger.warn(`[ActivityTracker] Error loading snapshots file for ${accountId}:`, err)
      }
    }
    // Universal self-exclusion migration cleanup: never keep account's own snapshot
    if (data[accountId]) {
      delete data[accountId]
      this.scheduleSaveSnapshots(accountId)
    }

    // Strip inline base64 data URLs
    let didSanitizeSnapshots = false
    for (const [userId, s] of Object.entries(data)) {
      if (s && s.avatarUrl && typeof s.avatarUrl === 'string' && s.avatarUrl.startsWith('data:image')) {
        s.avatarUrl = undefined
        didSanitizeSnapshots = true
      }
    }
    if (didSanitizeSnapshots) {
      this.scheduleSaveSnapshots(accountId)
    }

    this.snapshotsCache.set(accountId, data)
    return data
  }

  private scheduleSaveStatus(accountId: string): void {
    if (this.saveStatusTimers.has(accountId)) return
    const timer = setTimeout(async () => {
      this.saveStatusTimers.delete(accountId)
      try {
        const data = this.statusCache.get(accountId)
        if (data) {
          await fs.promises.writeFile(this.getStatusFilePath(accountId), JSON.stringify(data), 'utf-8')
        }
      } catch (err) {
        Logger.warn(`[ActivityTracker] Failed to save status for ${accountId}:`, err)
      }
    }, 6000)
    if (timer.unref) timer.unref()
    this.saveStatusTimers.set(accountId, timer)
  }

  private scheduleSaveChanges(accountId: string): void {
    if (this.saveChangesTimers.has(accountId)) return
    const timer = setTimeout(async () => {
      this.saveChangesTimers.delete(accountId)
      try {
        const data = this.changesCache.get(accountId)
        if (data) {
          await fs.promises.writeFile(this.getChangesFilePath(accountId), JSON.stringify(data), 'utf-8')
        }
      } catch (err) {
        Logger.warn(`[ActivityTracker] Failed to save changes for ${accountId}:`, err)
      }
    }, 6000)
    if (timer.unref) timer.unref()
    this.saveChangesTimers.set(accountId, timer)
  }

  private scheduleSaveSnapshots(accountId: string): void {
    if (this.saveSnapshotsTimers.has(accountId)) return
    const timer = setTimeout(async () => {
      this.saveSnapshotsTimers.delete(accountId)
      try {
        const data = this.snapshotsCache.get(accountId)
        if (data) {
          await fs.promises.writeFile(this.getSnapshotsFilePath(accountId), JSON.stringify(data), 'utf-8')
        }
      } catch (err) {
        Logger.warn(`[ActivityTracker] Failed to save snapshots for ${accountId}:`, err)
      }
    }, 8000)
    if (timer.unref) timer.unref()
    this.saveSnapshotsTimers.set(accountId, timer)
  }

  public flushSync(): void {
    for (const [accountId, data] of this.statusCache.entries()) {
      try {
        fs.writeFileSync(this.getStatusFilePath(accountId), JSON.stringify(data), 'utf-8')
      } catch (_) {}
    }
    for (const [accountId, data] of this.changesCache.entries()) {
      try {
        fs.writeFileSync(this.getChangesFilePath(accountId), JSON.stringify(data), 'utf-8')
      } catch (_) {}
    }
    for (const [accountId, data] of this.snapshotsCache.entries()) {
      try {
        fs.writeFileSync(this.getSnapshotsFilePath(accountId), JSON.stringify(data), 'utf-8')
      } catch (_) {}
    }
  }

  // =========================================================================
  // Status Normalizer & Online/Offline Session Tracking
  // =========================================================================

  public parseUserStatusType(raw: any): {
    status: UserOnlineStatusType
    wasOnline?: number
    expires?: number
  } {
    if (!raw) return { status: 'empty' }
    const typeStr = (raw._ || raw.className || raw.type || '').toString()

    if (typeStr === 'userStatusOnline' || typeStr === 'online') {
      return { status: 'online', expires: Number(raw.expires || 0) }
    }
    if (typeStr === 'userStatusOffline' || typeStr === 'offline') {
      const was = Number(raw.wasOnline ?? raw.was_online ?? 0)
      return { status: 'offline', wasOnline: was > 0 ? was : Math.floor(Date.now() / 1000) }
    }
    if (typeStr === 'userStatusRecently' || typeStr === 'recently') {
      return { status: 'recently' }
    }
    if (typeStr === 'userStatusLastWeek' || typeStr === 'within_week' || typeStr === 'lastWeek') {
      return { status: 'within_week' }
    }
    if (typeStr === 'userStatusLastMonth' || typeStr === 'within_month' || typeStr === 'lastMonth') {
      return { status: 'within_month' }
    }
    if (typeStr === 'userStatusLastQuarter' || typeStr === 'long_time_ago' || typeStr === 'lastQuarter') {
      return { status: 'long_time_ago' }
    }
    return { status: 'empty' }
  }

  public recordUserStatus(
    accountId: string,
    userId: string,
    rawStatus: any,
    meta?: { title?: string; avatarUrl?: string; username?: string },
    silent = false
  ): void {
    if (userId === accountId) return // Universal self-exclusion: never track self
    const cfg = this.getConfig()
    if (cfg.activityTrackerEnabled === false) return
    if (cfg.ignoredUserTrackingIds?.includes(userId)) return
    if (cfg.profileAuditContactsOnly) {
      const snap = this.loadSnapshots(accountId)[userId]
      if (!snap?.isContact && !(meta as any)?.isContact) return
    }

    const parsed = this.parseUserStatusType(rawStatus)
    if (parsed.status === 'empty') return // Ignore empty/unspecified status updates
    const now = Math.floor(Date.now() / 1000)

    const allStatus = this.loadStatus(accountId)
    if (!allStatus[userId]) {
      allStatus[userId] = []
    }
    const history = allStatus[userId]

    // Deduplicate transitions: only record when status ACTUALLY changes between online & offline states!
    const lastRec = history[history.length - 1]
    if (lastRec) {
      if (this.isOnlineStatus(parsed.status) && this.isOnlineStatus(lastRec.status)) {
        if (parsed.expires && (!lastRec.expires || parsed.expires > lastRec.expires)) {
          lastRec.expires = parsed.expires
          this.scheduleSaveStatus(accountId)
        }
        return
      }
      if (this.isOfflineStatus(parsed.status) && this.isOfflineStatus(lastRec.status)) {
        if (parsed.wasOnline && (!lastRec.wasOnline || parsed.wasOnline > lastRec.wasOnline)) {
          lastRec.wasOnline = parsed.wasOnline
          this.scheduleSaveStatus(accountId)
        }
        return
      }
    }

    const newRecord: UserStatusRecord = {
      timestamp: now,
      status: parsed.status,
      wasOnline: parsed.wasOnline,
      expires: parsed.expires,
    }
    history.push(newRecord)

    // Keep memory history bounded (max 30 genuine transition events per user)
    if (history.length > 30) {
      allStatus[userId] = history.slice(-30)
    }

    // Active session handling
    let accountSessions = this.activeSessions.get(accountId)
    if (!accountSessions) {
      accountSessions = {}
      this.activeSessions.set(accountId, accountSessions)
    }

    if (parsed.status === 'online') {
      if (!accountSessions[userId]) {
        accountSessions[userId] = { startTime: now, status: 'online' }
      }
    } else if (parsed.status === 'offline') {
      if (accountSessions[userId]) {
        delete accountSessions[userId]
      }
    }

    this.scheduleSaveStatus(accountId)

    // Notify renderer only for genuine live events, suppressing bulk audit storms
    if (!silent) {
      this.onEventCallback?.('telegram:user-status-changed', {
        accountId,
        userId,
        status: parsed.status,
        wasOnline: parsed.wasOnline,
        timestamp: now,
        meta,
      })
    }
  }

  // =========================================================================
  // Contact Profile Changes Auditor
  // =========================================================================

  public recordContactChange(
    accountId: string,
    change: Omit<ContactChangeEvent, 'id' | 'timestamp' | 'accountId'>
  ): void {
    if (change.userId === accountId) return // Universal self-exclusion: never record changes for self
    const cfg = this.getConfig()
    if (cfg.profileChangeAuditorEnabled === false) return
    if (cfg.ignoredUserTrackingIds?.includes(change.userId)) return
    if (cfg.profileAuditContactsOnly && !change.isMyContact) return

    const changes = this.loadChanges(accountId)
    const now = Math.floor(Date.now() / 1000)
    const id = `change_${now}_${Math.random().toString(36).substring(2, 8)}`

    // Avoid duplicate event within 10 seconds for same type & user
    const recent = changes.find(
      (c) =>
        c.userId === change.userId &&
        c.changeType === change.changeType &&
        Math.abs(now - c.timestamp) < 10 &&
        c.newValue === change.newValue
    )
    if (recent) return

    const event: ContactChangeEvent = {
      id,
      accountId,
      timestamp: now,
      ...change,
    }

    if (event.userAvatarUrl && typeof event.userAvatarUrl === 'string' && event.userAvatarUrl.startsWith('data:image')) {
      event.userAvatarUrl = undefined
    }
    if ((event as any).oldPhotoUrl && typeof (event as any).oldPhotoUrl === 'string' && (event as any).oldPhotoUrl.startsWith('data:image')) {
      ;(event as any).oldPhotoUrl = undefined
    }
    if ((event as any).newPhotoUrl && typeof (event as any).newPhotoUrl === 'string' && (event as any).newPhotoUrl.startsWith('data:image')) {
      ;(event as any).newPhotoUrl = undefined
    }

    // Prepend (newest first)
    changes.unshift(event)

    // Bound maximum change history per account to 500 events to prevent JSON bloat
    if (changes.length > 500) {
      this.changesCache.set(accountId, changes.slice(0, 500))
    }

    this.scheduleSaveChanges(accountId)

    this.onEventCallback?.('telegram:contact-change-detected', {
      accountId,
      event,
    })
  }

  /**
   * Updates the photo URL of the most recent photo_change event for a user
   * once the high-resolution photo has finished downloading asynchronously.
   */
  public updateLatestPhotoChangeUrl(
    accountId: string,
    userId: string,
    newPhotoUrl: string
  ): void {
    if (!accountId || !userId || !newPhotoUrl || newPhotoUrl.startsWith('data:image')) return
    const changes = this.loadChanges(accountId)
    const target = changes.find(
      (c) => c.userId === userId && c.changeType === 'photo_change'
    )
    if (target) {
      target.newPhotoUrl = newPhotoUrl
      target.userAvatarUrl = newPhotoUrl
      this.scheduleSaveChanges(accountId)
      this.onEventCallback?.('telegram:contact-change-detected', {
        accountId,
        event: target,
      })
    }
    const snapshots = this.loadSnapshots(accountId)
    if (snapshots[userId]) {
      snapshots[userId].avatarUrl = newPhotoUrl
      this.scheduleSaveSnapshots(accountId)
    }
  }

  /**
   * Mark a contact as locally renamed so that subsequent snapshot diffing
   * does not trigger a fake public name_change event.
   */
  public markContactRenamedLocally(accountId: string, userId: string): void {
    this.recentlyRenamedLocally.set(`${accountId}:${userId}`, Math.floor(Date.now() / 1000))
  }

  /**
   * Silently update a contact snapshot's name when renamed locally by user in phonebook.
   */
  public updateSnapshotNameSilently(accountId: string, userId: string, newName: string): void {
    this.markContactRenamedLocally(accountId, userId)
    const snapshots = this.loadSnapshots(accountId)
    if (snapshots[userId]) {
      snapshots[userId].name = newName
      snapshots[userId].updatedAt = Math.floor(Date.now() / 1000)
      this.scheduleSaveSnapshots(accountId)
    }
  }

  /**
   * Detects whether a display name change is purely a clock/time bot update.
   * Users who connect a userbot changing clock in their name (e.g. "Name 03:52" or "Name 𝟬𝟯:𝟱𝟮")
   * have their name change every minute.
   * If a colon exists, and changes between oldName and newName are localized within 6 characters
   * around the colon and involve digits, this returns true.
   */
  public isClockNameChange(oldName?: string, newName?: string): boolean {
    if (!oldName || !newName || oldName === newName) return false

    const colonRegex = /[:：﹕ː∶]/
    if (!colonRegex.test(oldName) && !colonRegex.test(newName)) return false

    // Multi-script digit detection: ASCII 0-9, Arabic/Persian digits, Unicode mathematical bold/monospace digits
    const digitRegex = /[0-9\u0660-\u0669\u06F0-\u06F9\u{1D7CE}-\u{1D805}]/u

    let prefixLen = 0
    const minLen = Math.min(oldName.length, newName.length)
    while (prefixLen < minLen && oldName[prefixLen] === newName[prefixLen]) {
      prefixLen++
    }

    let suffixLen = 0
    const maxSuffixLen = minLen - prefixLen
    while (
      suffixLen < maxSuffixLen &&
      oldName[oldName.length - 1 - suffixLen] === newName[newName.length - 1 - suffixLen]
    ) {
      suffixLen++
    }

    const oldDiff = oldName.slice(prefixLen, oldName.length - suffixLen)
    const newDiff = newName.slice(prefixLen, newName.length - suffixLen)

    if (oldDiff.length > 16 || newDiff.length > 16) return false

    // Check if colon exists within 6 characters of the diff
    const oldStart = Math.max(0, prefixLen - 6)
    const oldEnd = Math.min(oldName.length, oldName.length - suffixLen + 6)
    const oldWindow = oldName.slice(oldStart, oldEnd)

    const newStart = Math.max(0, prefixLen - 6)
    const newEnd = Math.min(newName.length, newName.length - suffixLen + 6)
    const newWindow = newName.slice(newStart, newEnd)

    const hasColonInWindow = colonRegex.test(oldWindow) || colonRegex.test(newWindow)
    if (!hasColonInWindow) return false

    const hasDigits =
      digitRegex.test(oldDiff) ||
      digitRegex.test(newDiff) ||
      (digitRegex.test(oldWindow) && digitRegex.test(newWindow))

    return hasDigits
  }

  public inspectUserSnapshot(
    accountId: string,
    user: any,
    fullUser?: any,
    relation?: { isMutual?: boolean; isContact?: boolean },
    meta?: { avatarUrl?: string }
  ): void {
    if (!user || !user.id) return
    const userId = String(user.id)
    if (userId === accountId || user.self) return // Universal self-exclusion: never audit self

    const cfg = this.getConfig()
    if (cfg.profileChangeAuditorEnabled === false) return
    if (cfg.ignoredUserTrackingIds?.includes(userId)) return

    const snapshots = this.loadSnapshots(accountId)
    const prev = snapshots[userId]
    if (cfg.profileAuditContactsOnly && !relation?.isContact && !user.contact && !prev?.isContact) {
      return
    }
    const now = Math.floor(Date.now() / 1000)

    // Extract current fields safely, respecting partial updates
    const hasNameInfo = user.firstName !== undefined || user.lastName !== undefined || user.title !== undefined
    const nameParts = hasNameInfo
      ? [user.firstName, user.lastName].filter(Boolean).map((s: any) => String(s).trim())
      : []
    const currentName = hasNameInfo
      ? (nameParts.length > 0 ? nameParts.join(' ') : (user.title || user.username || 'User'))
      : (prev?.name || 'User')

    const hasUsernameInfo = user.username !== undefined || user.usernames !== undefined
    const currentUsername = hasUsernameInfo
      ? (user.username
          ? String(user.username).replace(/^@/, '')
          : (Array.isArray(user.usernames) && user.usernames[0]?.username
              ? String(user.usernames[0].username).replace(/^@/, '')
              : undefined))
      : prev?.username

    const hasPhoneInfo = user.phone !== undefined || user.phoneNumber !== undefined
    const currentPhone = hasPhoneInfo ? (user.phone || user.phoneNumber || undefined) : prev?.phone

    const hasFullUserInfo = fullUser !== undefined
    const currentBio = hasFullUserInfo ? (fullUser.about ? String(fullUser.about).trim() : '') : undefined
    const currentPersonalChannelId = hasFullUserInfo
      ? (fullUser.personalChannelId ? String(fullUser.personalChannelId) : '')
      : undefined
    const currentPersonalChannelTitle = hasFullUserInfo
      ? (fullUser.personalChannelTitle ? String(fullUser.personalChannelTitle) : '')
      : undefined

    const isMutual = relation?.isMutual ?? (user.mutualContact !== undefined ? Boolean(user.mutualContact) : prev?.isMutualContact)
    const isContact = relation?.isContact ?? (user.contact !== undefined ? Boolean(user.contact) : prev?.isContact)
    const rawAvatarUrl = meta?.avatarUrl || user.avatarUrl
    const currentAvatarUrl = rawAvatarUrl && typeof rawAvatarUrl === 'string' && !rawAvatarUrl.startsWith('data:image') ? rawAvatarUrl : undefined

    // Robust Photo Extraction
    const hasPhotoInfo = user.photo !== undefined || user.raw?.photo !== undefined
    let photoId: string | null | undefined = undefined // undefined = not checked, null = explicitly empty/deleted, string = photoId

    if (hasPhotoInfo) {
      const p = user.photo ?? user.raw?.photo
      if (!p || p._ === 'userProfilePhotoEmpty' || p._ === 'chatPhotoEmpty') {
        photoId = null
      } else {
        const idVal =
          p.photoId ??
          p.id ??
          (user.raw?.photo as any)?.photoId ??
          (p.big as any)?.fileId ??
          (p.small as any)?.fileId
        photoId = idVal ? String(idVal) : null
      }
    }

    // If this is the very first time we see this user, just record baseline snapshot
    if (!prev) {
      snapshots[userId] = {
        id: userId,
        name: currentName,
        username: currentUsername,
        phone: currentPhone,
        bio: currentBio !== undefined ? currentBio : undefined,
        personalChannelId: currentPersonalChannelId !== undefined ? currentPersonalChannelId : undefined,
        personalChannelTitle: currentPersonalChannelTitle !== undefined ? currentPersonalChannelTitle : undefined,
        photoId: typeof photoId === 'string' ? photoId : undefined,
        avatarUrl: currentAvatarUrl,
        isMutualContact: isMutual,
        isContact,
        updatedAt: now,
      }
      this.scheduleSaveSnapshots(accountId)
      return
    }

    // Diff inspection
    // 1. Name change:
    // In Telegram MTProto, for any saved contact (isContact: true), first_name/last_name are ALWAYS
    // the user's local phonebook name, overridden by Telegram. Any change is user's own phonebook edit,
    // whether done in Guidegram, mobile, or desktop. Only non-contacts show real public profile name changes.
    const localRenameKey = `${accountId}:${userId}`
    const localRenameTime = this.recentlyRenamedLocally.get(localRenameKey)
    const isLocalRename = Boolean(localRenameTime && now - localRenameTime < 120)
    const isPhonebookContact = Boolean(isContact || prev.isContact || isLocalRename)

    if (hasNameInfo && prev.name && currentName && prev.name !== currentName) {
      if (isPhonebookContact) {
        // Silently update local snapshot to reflect user's phonebook name edit without cluttering timeline
        prev.name = currentName
      } else {
        const isClock = this.isClockNameChange(prev.name, currentName)
        if (isClock) {
          const countKey = `${accountId}:${userId}`
          const count = (this.clockNameChangeCounts.get(countKey) || 0) + 1
          this.clockNameChangeCounts.set(countKey, count)

          if (count >= 5) {
            Logger.info(
              `[ActivityTracker] Auto-excluding user ${userId} (${currentName}) after 5 clock bot name changes`
            )
            this.onExcludeUserCallback?.(accountId, userId, 'clock_bot_detected')
            prev.name = currentName
            this.scheduleSaveSnapshots(accountId)

            // Purge repetitive spam clock name_change events for this user
            const changes = this.loadChanges(accountId)
            const filtered = changes.filter(
              (c) =>
                !(
                  c.userId === userId &&
                  c.changeType === 'name_change' &&
                  (this.isClockNameChange(c.oldValue, c.newValue) || (c.newValue && /[:：﹕ː∶]/.test(c.newValue)))
                )
            )
            this.changesCache.set(accountId, filtered)
            this.scheduleSaveChanges(accountId)
            return
          }
        } else {
          this.clockNameChangeCounts.delete(`${accountId}:${userId}`)
        }

        this.recordContactChange(accountId, {
          userId,
          changeType: 'name_change',
          title: 'Name Changed',
          oldValue: prev.name,
          newValue: currentName,
          isMutualContact: isMutual,
          isMyContact: isContact,
          userName: currentName,
          userUsername: currentUsername,
          userAvatarUrl: currentAvatarUrl || prev.avatarUrl,
        })
        prev.name = currentName
      }
    }

    // 2. Username change (only if username was provided in this inspection)
    if (hasUsernameInfo && prev.username !== currentUsername) {
      this.recordContactChange(accountId, {
        userId,
        changeType: 'username_change',
        title: 'Username Changed',
        oldValue: prev.username ? `@${prev.username}` : 'None',
        newValue: currentUsername ? `@${currentUsername}` : 'Removed',
        isMutualContact: isMutual,
        isMyContact: isContact,
        userName: currentName,
        userUsername: currentUsername,
        userAvatarUrl: currentAvatarUrl || prev.avatarUrl,
      })
      prev.username = currentUsername
    }

    // 3. Bio change (tri-state handling and baseline seeding on first inspection)
    if (currentBio !== undefined) {
      if (prev.bio === undefined) {
        // Initial baseline seed on first inspection with fullUser
        prev.bio = currentBio
      } else if (prev.bio !== currentBio) {
        this.recordContactChange(accountId, {
          userId,
          changeType: 'bio_change',
          title: 'Bio Changed',
          oldValue: prev.bio || 'بیوگرافی خالی',
          newValue: currentBio || 'بیوگرافی پاک شد',
          isMutualContact: isMutual,
          isMyContact: isContact,
          userName: currentName,
          userUsername: currentUsername,
          userAvatarUrl: currentAvatarUrl || prev.avatarUrl,
        })
        prev.bio = currentBio
      }
    }

    // 4. Personal channel change (tri-state handling and baseline seeding)
    if (currentPersonalChannelId !== undefined) {
      if (prev.personalChannelId === undefined) {
        prev.personalChannelId = currentPersonalChannelId
        prev.personalChannelTitle = currentPersonalChannelTitle
      } else if (prev.personalChannelId !== currentPersonalChannelId) {
        this.recordContactChange(accountId, {
          userId,
          changeType: 'personal_channel_change',
          title: 'Personal Channel Changed',
          oldValue:
            prev.personalChannelTitle || prev.personalChannelId
              ? `کانال: ${prev.personalChannelTitle || prev.personalChannelId}`
              : 'ندارد',
          newValue: currentPersonalChannelId
            ? `کانال: ${currentPersonalChannelTitle || currentPersonalChannelId}`
            : 'حذف شد',
          isMutualContact: isMutual,
          isMyContact: isContact,
          userName: currentName,
          userUsername: currentUsername,
          userAvatarUrl: currentAvatarUrl || prev.avatarUrl,
        })
        prev.personalChannelId = currentPersonalChannelId
        prev.personalChannelTitle = currentPersonalChannelTitle
      }
    }

    // 5. Profile photo change / removal (only if photo was provided in this inspection)
    if (hasPhotoInfo) {
      if (prev.photoId && photoId === null) {
        this.recordContactChange(accountId, {
          userId,
          changeType: 'photo_delete',
          title: 'Profile Photo Deleted',
          oldValue: 'عکس قبلی',
          newValue: 'عکس پروفایل حذف شد',
          oldPhotoUrl: prev.avatarUrl,
          newPhotoUrl: undefined,
          isMutualContact: isMutual,
          isMyContact: isContact,
          userName: currentName,
          userUsername: currentUsername,
          userAvatarUrl: undefined,
        })
        prev.photoId = undefined
        prev.avatarUrl = undefined
      } else if (typeof photoId === 'string' && prev.photoId !== photoId) {
        // Priority: High-res new photo. Do not fall back to old thumbnail!
        const nextAvatarUrl = currentAvatarUrl || undefined
        this.recordContactChange(accountId, {
          userId,
          changeType: 'photo_change',
          title: 'Profile Photo Changed',
          oldValue: prev.photoId ? 'عکس قبلی' : 'نداشت',
          newValue: 'عکس پروفایل جدید ثبت شد',
          oldPhotoUrl: prev.avatarUrl,
          newPhotoUrl: nextAvatarUrl,
          isMutualContact: isMutual,
          isMyContact: isContact,
          userName: currentName,
          userUsername: currentUsername,
          userAvatarUrl: nextAvatarUrl || prev.avatarUrl,
        })
        prev.photoId = photoId
        if (nextAvatarUrl) {
          prev.avatarUrl = nextAvatarUrl
        }
      }
    }

    if (currentAvatarUrl && !prev.avatarUrl) {
      prev.avatarUrl = currentAvatarUrl
    }

    // Update contacts status
    if (isMutual !== undefined) prev.isMutualContact = isMutual
    if (isContact !== undefined) prev.isContact = isContact
    if (hasPhoneInfo && currentPhone) prev.phone = currentPhone
    prev.updatedAt = now
    this.scheduleSaveSnapshots(accountId)
  }

  // =========================================================================
  // Queries: User Activity Stats & Sessions Computation
  // =========================================================================

  public getUserActivityStats(accountId: string, userId: string): UserActivityStats {
    const allStatus = this.loadStatus(accountId)
    const history = allStatus[userId] || []
    const cfg = this.getConfig()
    const trackingEnabled =
      cfg.activityTrackerEnabled !== false && !cfg.ignoredUserTrackingIds?.includes(userId)

    const now = Math.floor(Date.now() / 1000)
    const startOfToday = new Date().setHours(0, 0, 0, 0) / 1000
    const startOfWeek = now - 7 * 86400

    let currentStatus: UserOnlineStatusType = 'empty'
    let lastSeenTimestamp: number | undefined = undefined

    // Derive sessions from status events
    const sessions: UserActivitySession[] = []
    let currentSessionStart: number | null = null

    for (let i = 0; i < history.length; i++) {
      const rec = history[i]
      if (rec.status === 'online') {
        currentSessionStart = rec.timestamp
        currentStatus = 'online'
      } else if (rec.status === 'offline') {
        currentStatus = 'offline'
        const offlineTime = rec.wasOnline || rec.timestamp
        lastSeenTimestamp = offlineTime

        if (currentSessionStart != null) {
          const duration = Math.max(15, offlineTime - currentSessionStart)
          sessions.push({
            id: `sess_${currentSessionStart}`,
            startTime: currentSessionStart,
            endTime: offlineTime,
            durationSeconds: duration,
          })
          currentSessionStart = null
        }
      } else {
        // recently, within_week, within_month, etc.
        currentStatus = rec.status
      }
    }

    // If currently online and session is open
    if (currentSessionStart != null) {
      sessions.push({
        id: `sess_${currentSessionStart}`,
        startTime: currentSessionStart,
        endTime: now,
        durationSeconds: Math.max(15, now - currentSessionStart),
      })
    }

    // Calculate totals and precise hourly duration (seconds active in each hour today)
    let totalOnlineSecondsToday = 0
    let totalOnlineSecondsWeek = 0
    let totalSessionsToday = 0
    const hourlyDistribution = new Array(24).fill(0)
    const hourlyDurationSeconds = new Array(24).fill(0)

    for (const sess of sessions) {
      if (sess.endTime >= startOfToday) {
        totalOnlineSecondsToday += sess.durationSeconds
        totalSessionsToday++

        // Calculate overlap for each hour of today (0 to 23)
        for (let h = 0; h < 24; h++) {
          const hourStart = startOfToday + h * 3600
          const hourEnd = hourStart + 3600
          const overlapStart = Math.max(sess.startTime, hourStart)
          const overlapEnd = Math.min(sess.endTime, hourEnd)
          if (overlapEnd > overlapStart) {
            hourlyDurationSeconds[h] += (overlapEnd - overlapStart)
            hourlyDistribution[h] = (hourlyDistribution[h] || 0) + 1
          }
        }
      }
      if (sess.endTime >= startOfWeek) {
        totalOnlineSecondsWeek += sess.durationSeconds
      }
    }

    // Clamp hourly duration to maximum 3600 seconds per hour
    for (let h = 0; h < 24; h++) {
      hourlyDurationSeconds[h] = Math.min(3600, hourlyDurationSeconds[h])
    }

    return {
      userId,
      currentStatus,
      lastSeenTimestamp,
      totalOnlineSecondsToday,
      totalOnlineSecondsWeek,
      totalSessionsToday,
      sessions: sessions.slice(-500), // Return up to 500 sessions for multi-day history
      hourlyDistribution,
      hourlyDurationSeconds,
      appUptimeIntervals: this.appUptimeIntervals,
      trackingEnabled,
    }
  }

  // =========================================================================
  // Queries: Contact Changes Timeline & Filtering
  // =========================================================================

  public getContactChanges(
    accountId: string,
    filter?: ContactChangeFilter
  ): ContactChangeEvent[] {
    const changes = this.loadChanges(accountId)
    let result = [...changes]

    const cfg = this.getConfig()
    if (cfg.ignoredUserTrackingIds && cfg.ignoredUserTrackingIds.length > 0) {
      const ignored = new Set(cfg.ignoredUserTrackingIds)
      result = result.filter((c) => !ignored.has(c.userId))
    }
    if (cfg.profileAuditContactsOnly) {
      result = result.filter((c) => c.isMyContact === true)
    }

    if (filter) {
      // 1. Relationship filter
      if (filter.relation === 'mutual') {
        result = result.filter((c) => c.isMutualContact === true)
      } else if (filter.relation === 'my_contacts') {
        result = result.filter((c) => c.isMyContact === true)
      } else if (filter.relation === 'saved') {
        result = result.filter((c) => !c.isMutualContact && !c.isMyContact)
      }

      // 2. Change Type filter
      if (filter.changeType && filter.changeType !== 'all') {
        result = result.filter((c) => c.changeType === filter.changeType)
      }

      // 3. Search query
      if (filter.query && filter.query.trim()) {
        const q = filter.query.trim().toLowerCase()
        result = result.filter(
          (c) =>
            (c.userName && c.userName.toLowerCase().includes(q)) ||
            (c.userUsername && c.userUsername.toLowerCase().includes(q)) ||
            (c.oldValue && c.oldValue.toLowerCase().includes(q)) ||
            (c.newValue && c.newValue.toLowerCase().includes(q)) ||
            (c.title && c.title.toLowerCase().includes(q))
        )
      }
    }

    return result
  }

  public getUserChangeHistory(accountId: string, userId: string): ContactChangeEvent[] {
    const changes = this.loadChanges(accountId)
    return changes.filter((c) => c.userId === userId)
  }

  public getUserSnapshot(accountId: string, userId: string): UserSnapshot | undefined {
    const snapshots = this.loadSnapshots(accountId)
    return snapshots[userId]
  }

  // =========================================================================
  // Per-User Tracking Toggle
  // =========================================================================

  public isUserTrackingEnabled(accountId: string, userId: string): boolean {
    const cfg = this.getConfig()
    if (cfg.activityTrackerEnabled === false) return false
    return !cfg.ignoredUserTrackingIds?.includes(userId)
  }

  // =========================================================================
  // Retention Policy Auto-Pruning
  // =========================================================================

  public pruneOldRecords(
    accountId: string,
    retentionPeriod?: ActivityLogRetentionPeriod
  ): { prunedStatusCount: number; prunedChangesCount: number } {
    const period = retentionPeriod || this.getConfig().activityRetentionPeriod || '30d'
    if (period === 'forever') {
      return { prunedStatusCount: 0, prunedChangesCount: 0 }
    }

    let cutoffSeconds = 30 * 86400
    if (period === '1d') cutoffSeconds = 86400
    else if (period === '7d') cutoffSeconds = 7 * 86400
    else if (period === '30d') cutoffSeconds = 30 * 86400
    else if (period === '90d') cutoffSeconds = 90 * 86400
    else if (period === '180d') cutoffSeconds = 180 * 86400
    else if (period === '365d') cutoffSeconds = 365 * 86400

    const now = Math.floor(Date.now() / 1000)
    const threshold = now - cutoffSeconds

    let prunedStatusCount = 0
    let prunedChangesCount = 0

    // Prune status
    const allStatus = this.loadStatus(accountId)
    for (const [userId, records] of Object.entries(allStatus)) {
      const beforeLen = records.length
      const filtered = records.filter((r) => r.timestamp >= threshold)
      if (filtered.length < beforeLen) {
        prunedStatusCount += beforeLen - filtered.length
        allStatus[userId] = filtered
      }
    }

    // Prune changes
    const allChanges = this.loadChanges(accountId)
    const beforeChangesLen = allChanges.length
    const filteredChanges = allChanges.filter((c) => c.timestamp >= threshold)
    if (filteredChanges.length < beforeChangesLen) {
      prunedChangesCount += beforeChangesLen - filteredChanges.length
      this.changesCache.set(accountId, filteredChanges)
    }

    this.scheduleSaveStatus(accountId)
    this.scheduleSaveChanges(accountId)

    return { prunedStatusCount, prunedChangesCount }
  }

  // =========================================================================
  // Cleanup / Storage Stats
  // =========================================================================

  public clearData(accountId: string, type: 'all' | 'status' | 'changes'): void {
    if (type === 'all' || type === 'status') {
      this.statusCache.set(accountId, {})
      const fp = this.getStatusFilePath(accountId)
      try {
        if (fs.existsSync(fp)) fs.unlinkSync(fp)
      } catch (_) {}
    }

    if (type === 'all' || type === 'changes') {
      this.changesCache.set(accountId, [])
      const fp = this.getChangesFilePath(accountId)
      try {
        if (fs.existsSync(fp)) fs.unlinkSync(fp)
      } catch (_) {}
    }

    if (type === 'all') {
      this.snapshotsCache.set(accountId, {})
      const fp = this.getSnapshotsFilePath(accountId)
      try {
        if (fs.existsSync(fp)) fs.unlinkSync(fp)
      } catch (_) {}
    }
  }

  public getStorageStats(accountId: string): {
    totalEvents: number
    totalSessions: number
    totalUsersTracked: number
    dataSizeBytes: number
  } {
    const allStatus = this.loadStatus(accountId)
    const allChanges = this.loadChanges(accountId)

    let totalStatusEvents = 0
    let totalUsersTracked = Object.keys(allStatus).length

    for (const recs of Object.values(allStatus)) {
      totalStatusEvents += recs.length
    }

    let dataSizeBytes = 0
    try {
      const p1 = this.getStatusFilePath(accountId)
      if (fs.existsSync(p1)) dataSizeBytes += fs.statSync(p1).size
      const p2 = this.getChangesFilePath(accountId)
      if (fs.existsSync(p2)) dataSizeBytes += fs.statSync(p2).size
      const p3 = this.getSnapshotsFilePath(accountId)
      if (fs.existsSync(p3)) dataSizeBytes += fs.statSync(p3).size
    } catch (_) {}

    return {
      totalEvents: allChanges.length,
      totalSessions: totalStatusEvents,
      totalUsersTracked,
      dataSizeBytes,
    }
  }

  // =========================================================================
  // Queries: Multi-User Online Activity Timeline Map
  // =========================================================================

  public getOnlineTimeline(accountId: string): AccountOnlineTimelineData {
    const allStatus = this.loadStatus(accountId)
    const snapshots = this.loadSnapshots(accountId)
    const activeSessions = this.activeSessions.get(accountId) || {}
    const now = Math.floor(Date.now() / 1000)
    const dayStartSec = new Date().setHours(0, 0, 0, 0) / 1000
    // Time range: last 48 hours to now
    const rangeStart = dayStartSec - 86400
    const rangeEnd = now

    const allSessions: ContactOnlineSessionItem[] = []
    const usersMap = new Map<string, AccountOnlineTimelineUser>()
    const cfg = this.getConfig()
    const ignoredSet = new Set(cfg.ignoredUserTrackingIds || [])

    for (const [userId, history] of Object.entries(allStatus)) {
      if (userId === accountId || ignoredSet.has(userId)) continue
      const snap = snapshots[userId]
      const isContact = snap?.isContact
      if (cfg.profileAuditContactsOnly && !isContact) continue

      const userName = snap?.name || 'کاربر تلگرام'
      const userUsername = snap?.username
      const avatarUrl = snap?.avatarUrl
      const isMutual = snap?.isMutualContact

      let currentStatus: UserOnlineStatusType = 'empty'
      let lastSeenTimestamp: number | undefined = undefined
      let currentSessionStart: number | null = null
      let totalOnlineToday = 0
      let sessionCountToday = 0
      let lastOnlineTimestamp: number | undefined = undefined

      for (let i = 0; i < history.length; i++) {
        const rec = history[i]
        if (rec.status === 'online') {
          currentSessionStart = rec.timestamp
          currentStatus = 'online'
          lastOnlineTimestamp = rec.timestamp
        } else if (rec.status === 'offline') {
          currentStatus = 'offline'
          const offlineTime = rec.wasOnline || rec.timestamp
          lastSeenTimestamp = offlineTime
          lastOnlineTimestamp = offlineTime

          if (currentSessionStart != null) {
            const dur = Math.max(15, offlineTime - currentSessionStart)
            if (offlineTime >= rangeStart) {
              allSessions.push({
                id: `sess_${userId}_${currentSessionStart}`,
                userId,
                userName,
                userUsername,
                avatarUrl,
                isMutualContact: isMutual,
                isContact,
                startTime: currentSessionStart,
                endTime: offlineTime,
                durationSeconds: dur,
                isCurrentSession: false,
              })
            }
            if (offlineTime >= dayStartSec) {
              totalOnlineToday += dur
              sessionCountToday++
            }
            currentSessionStart = null
          }
        } else {
          currentStatus = rec.status
        }
      }

      // If active session is open right now
      if (currentSessionStart != null || activeSessions[userId]) {
        const start = currentSessionStart || activeSessions[userId]?.startTime || (now - 30)
        const dur = Math.max(15, now - start)
        allSessions.push({
          id: `sess_${userId}_${start}_live`,
          userId,
          userName,
          userUsername,
          avatarUrl,
          isMutualContact: isMutual,
          isContact,
          startTime: start,
          endTime: now,
          durationSeconds: dur,
          isCurrentSession: true,
        })
        currentStatus = 'online'
        lastOnlineTimestamp = now
        totalOnlineToday += dur
        sessionCountToday++
      }

      usersMap.set(userId, {
        userId,
        userName,
        userUsername,
        avatarUrl,
        isMutualContact: isMutual,
        isContact,
        lastSeen: lastSeenTimestamp,
        currentStatus,
        totalOnlineToday,
        sessionCountToday,
        lastOnlineTimestamp,
      })
    }

    // Sort sessions chronologically (ascending for timeline rendering)
    allSessions.sort((a, b) => a.startTime - b.startTime)

    // Sort users: currently online first, then by lastOnlineTimestamp desc
    const userList = Array.from(usersMap.values()).sort((a, b) => {
      if (a.currentStatus === 'online' && b.currentStatus !== 'online') return -1
      if (b.currentStatus === 'online' && a.currentStatus !== 'online') return 1
      return (b.lastOnlineTimestamp || 0) - (a.lastOnlineTimestamp || 0)
    })

    return {
      sessions: allSessions,
      users: userList,
      timeRange: {
        start: rangeStart,
        end: rangeEnd,
      },
    }
  }
}

