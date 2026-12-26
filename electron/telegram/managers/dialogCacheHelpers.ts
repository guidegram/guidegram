import fs from 'fs'
import path from 'path'
import { Long } from '@mtcute/core'
import { Logger } from '../logger'
import { ContactItem } from '../types'
import { ManagerContext } from './managerContext'

export const dialogCacheMethods = {
  savePhotoIdsDebounced(): void {
    if (this.savePhotoIdsTimer) clearTimeout(this.savePhotoIdsTimer)
    this.savePhotoIdsTimer = setTimeout(async () => {
      try {
        if (!this.photoIdsMetaPath) return
        const obj: Record<string, string> = {}
        for (const [k, v] of this.peerPhotoIds.entries()) {
          obj[k] = v
        }
        await fs.promises.writeFile(this.photoIdsMetaPath, JSON.stringify(obj, null, 2), 'utf-8')
      } catch (_) {}
    }, 1000)
    if (this.savePhotoIdsTimer.unref) {
      this.savePhotoIdsTimer.unref()
    }
  },

  isContactPeer(accountId: string, peerId: string): boolean {
    if (!accountId || !peerId) return false
    const cleanId = peerId.replace(/^-100/, '').replace(/^-/, '')
    const set = this.contactPeerIds.get(accountId)
    if (!set) return false
    return set.has(peerId) || set.has(cleanId)
  },

  addContactPeer(accountId: string, peerId: string): void {
    if (!accountId || !peerId) return
    const cleanId = peerId.replace(/^-100/, '').replace(/^-/, '')
    let set = this.contactPeerIds.get(accountId)
    if (!set) {
      set = new Set<string>()
      this.contactPeerIds.set(accountId, set)
    }
    set.add(peerId)
    set.add(cleanId)
  },

  getContactName(accountId: string, peerId: string): string | undefined {
    if (!accountId || !peerId) return undefined
    const cleanId = peerId.replace(/^-100/, '').replace(/^-/, '')
    return this.contactNames.get(`${accountId}_${cleanId}`) || this.contactNames.get(`${accountId}_${peerId}`)
  },

  setContactInfo(accountId: string, contact: ContactItem): void {
    if (!accountId || !contact?.id) return
    const id = contact.id.toString()
    const cleanId = id.replace(/^-100/, '').replace(/^-/, '')
    this.addContactPeer(accountId, id)

    let accMap = this.contactItemsMap.get(accountId)
    if (!accMap) {
      accMap = new Map<string, ContactItem>()
      this.contactItemsMap.set(accountId, accMap)
    }
    accMap.set(id, contact)
    accMap.set(cleanId, contact)

    const fullName = `${contact.firstName || ''} ${contact.lastName || ''}`.trim() || contact.username
    if (fullName) {
      this.contactNames.set(`${accountId}_${id}`, fullName)
      this.contactNames.set(`${accountId}_${cleanId}`, fullName)
    }
  },

  hydrateContactsFromCache(accountId: string): void {
    try {
      const cached = this.store.loadContactsCache(accountId)
      if (Array.isArray(cached)) {
        for (const c of cached) {
          this.setContactInfo(accountId, c)
        }
      }
    } catch (_) {}
  },

  setPeerNotify(accountId: string, peerId: string, isMuted: boolean, persist = false): void {
    if (!peerId) return
    const isNeg = peerId.startsWith('-')
    this.peerNotifySettings.set(`${accountId}_${peerId}`, { isMuted })
    if (isNeg) {
      const bare = peerId.replace(/^-100/, '').replace(/^-/, '')
      this.peerNotifySettings.set(`${accountId}_-100${bare}`, { isMuted })
      this.peerNotifySettings.set(`${accountId}_-${bare}`, { isMuted })
    }
    if (persist) {
      this.scheduleSaveNotifySettings(accountId)
    }
  },

  getPeerNotify(accountId: string, peerId: string): { isMuted: boolean } | undefined {
    if (!peerId) return undefined
    let res = this.peerNotifySettings.get(`${accountId}_${peerId}`)
    if (!res && peerId.startsWith('-')) {
      const bare = peerId.replace(/^-100/, '').replace(/^-/, '')
      res =
        this.peerNotifySettings.get(`${accountId}_-100${bare}`) ||
        this.peerNotifySettings.get(`${accountId}_-${bare}`)
    }
    return res
  },

  getNotifyFilePath(accountId: string): string {
    return path.join(this.store.getSessionsDir(), `notify_settings_${accountId}.json`)
  },

  scheduleSaveNotifySettings(accountId: string): void {
    const existing = this.saveNotifyTimers.get(accountId)
    if (existing) clearTimeout(existing)
    const timer = setTimeout(() => {
      this.saveNotifyTimers.delete(accountId)
      try {
        const peers: Record<string, boolean> = {}
        const prefix = `${accountId}_`
        for (const [key, val] of this.peerNotifySettings.entries()) {
          if (key.startsWith(prefix)) {
            peers[key.slice(prefix.length)] = val.isMuted
          }
        }
        const defaults = this.globalNotifyDefaults.get(accountId) || { users: false, chats: false, broadcasts: true }
        fs.promises.writeFile(this.getNotifyFilePath(accountId), JSON.stringify({ defaults, peers }), 'utf8').catch(() => {})
      } catch (_) {}
    }, 300)
    this.saveNotifyTimers.set(accountId, timer)
  },

  parseNotifyMuted(rawNotify: any): boolean | null {
    if (!rawNotify) return null
    const muteUntil = rawNotify.muteUntil ?? rawNotify.mute_until
    const silent = rawNotify.silent
    const nowSec = Math.floor(Date.now() / 1000)
    if (
      silent === true ||
      (muteUntil !== undefined && muteUntil !== null && Number(muteUntil) > nowSec) ||
      Number(muteUntil) === 2147483647
    ) {
      return true
    }
    if (muteUntil !== undefined && muteUntil !== null && Number(muteUntil) === 0) {
      return false
    }
    if (silent === false) {
      return false
    }
    return null
  },

  isNotifySettingsMuted(
    rawNotify: any,
    peerType: 'user' | 'group' | 'channel',
    accountId: string,
    dIsMuted?: boolean | null
  ): boolean {
    const parsed = this.parseNotifyMuted(rawNotify)
    if (parsed !== null) return parsed
    if (dIsMuted === true) return true
    const defaults = this.globalNotifyDefaults.get(accountId)
    if (defaults) {
      if (peerType === 'channel') return defaults.broadcasts
      if (peerType === 'group') return defaults.chats
      return defaults.users
    }
    if (dIsMuted === false) return false
    return peerType === 'channel'
  },

  async syncGlobalNotifySettings(accountId: string): Promise<void> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return
    const current = this.globalNotifyDefaults.get(accountId) || { users: false, chats: false, broadcasts: true }
    try {
      const [usersRes, chatsRes, broadcastsRes] = await Promise.all([
        holder.client.call({ _: 'account.getNotifySettings', peer: { _: 'inputNotifyUsers' } }).catch(() => null),
        holder.client.call({ _: 'account.getNotifySettings', peer: { _: 'inputNotifyChats' } }).catch(() => null),
        holder.client.call({ _: 'account.getNotifySettings', peer: { _: 'inputNotifyBroadcasts' } }).catch(() => null),
      ])
      const u = this.parseNotifyMuted(usersRes)
      const c = this.parseNotifyMuted(chatsRes)
      const b = this.parseNotifyMuted(broadcastsRes)
      this.globalNotifyDefaults.set(accountId, {
        users: u !== null ? u : current.users,
        chats: c !== null ? c : current.chats,
        broadcasts: b !== null ? b : current.broadcasts,
      })
      this.scheduleSaveNotifySettings(accountId)
    } catch (err) {
      Logger.warn(`[AccountManager] syncGlobalNotifySettings warning for ${accountId}:`, err)
    }
  },

  hydrateNotifySettingsFromCache(accountId: string): void {
    try {
      const notifyPath = this.getNotifyFilePath(accountId)
      if (fs.existsSync(notifyPath)) {
        const parsed = JSON.parse(fs.readFileSync(notifyPath, 'utf8'))
        if (parsed?.defaults) {
          this.globalNotifyDefaults.set(accountId, {
            users: Boolean(parsed.defaults.users),
            chats: Boolean(parsed.defaults.chats),
            broadcasts: parsed.defaults.broadcasts !== undefined ? Boolean(parsed.defaults.broadcasts) : true,
          })
        }
        if (parsed?.peers && typeof parsed.peers === 'object') {
          for (const [peerId, isMuted] of Object.entries(parsed.peers)) {
            if (typeof isMuted === 'boolean') {
              this.peerNotifySettings.set(`${accountId}_${peerId}`, { isMuted })
            }
          }
        }
      }
      const cached = this.store.loadDialogsCache(accountId)
      if (Array.isArray(cached)) {
        for (const d of cached) {
          if (d.id && typeof d.isMuted === 'boolean' && !this.peerNotifySettings.has(`${accountId}_${d.id}`)) {
            this.setPeerNotify(accountId, d.id, d.isMuted)
          }
        }
      }
    } catch (_) {}
  },

  setPeerAccessHash(accountId: string, key: string, hash: Long | string): void {
    if (!key || !hash) return
    const longVal = typeof hash === 'string' ? Long.fromString(hash) : hash
    const clean = String(key).trim()
    const bareId = clean.replace(/^-100/, '').replace(/^-/, '')
    this.peerAccessHashes.set(`${accountId}_${clean}`, longVal)
    this.peerAccessHashes.set(`${accountId}_${bareId}`, longVal)
    this.peerAccessHashes.set(`${accountId}_-${bareId}`, longVal)
    this.peerAccessHashes.set(`${accountId}_-100${bareId}`, longVal)
    this.scheduleSavePeerHashes()
  },

  scheduleSavePeerHashes(): void {
    if (this.savePeerHashesTimer) return
    this.savePeerHashesTimer = setTimeout(() => {
      this.savePeerHashesTimer = undefined
      const out: Record<string, string> = {}
      for (const [k, v] of this.peerAccessHashes.entries()) {
        out[k] = v.toString()
      }
      this.store.savePeerHashes(out)
    }, 1500)
  },

  trimMapToLimit<K, V>(map: Map<K, V>, maxEntries: number, targetEntries: number): void {
    if (map.size <= maxEntries) return
    const toDelete = map.size - targetEntries
    let deleted = 0
    for (const key of map.keys()) {
      map.delete(key)
      deleted++
      if (deleted >= toDelete) break
    }
  },

  purgeStaleCaches(): void {
    this.trimMapToLimit(this.rawMessagesCache, 60, 30)
    this.trimMapToLimit(this.peerPhotos, 100, 50)
    this.trimMapToLimit(this.peerBigPhotos, 60, 30)
    this.trimMapToLimit(this.avatarCache, 100, 50)
    this.trimMapToLimit(this.thumbCache, 100, 50)
    this.trimMapToLimit(this.mediaCache, 50, 25)
    this.trimMapToLimit(this.customEmojiCache, 240, 160)
    this.trimMapToLimit(this.stickerDataCache, 300, 200)
    this.trimMapToLimit(this.stickerDocMetaCache, 2000, 1200)
    this.trimMapToLimit(this.botButtonCache, 400, 100)
    if (this.failedMediaKeys.size > 1000) {
      const keys = Array.from(this.failedMediaKeys).slice(0, this.failedMediaKeys.size - 500)
      for (const k of keys) this.failedMediaKeys.delete(k)
    }
  },
} satisfies ThisType<ManagerContext>
