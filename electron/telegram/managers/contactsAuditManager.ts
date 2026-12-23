import { Logger } from '../logger'
import { ContactItem } from '../types'
import { ManagerContext } from './managerContext'

export const contactsAuditMethods = {
  async getContacts(accountId: string): Promise<ContactItem[]> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)
    const isBot = Boolean(
      holder.info?.isBot ||
      holder.info?.botToken ||
      holder.info?.phone?.startsWith('@') ||
      (holder.client as any)?.isBot
    )
    if (isBot) return []

    const floodCooldown = this.contactsFloodWaitUntil.get(accountId) || 0
    if (Date.now() < floodCooldown) {
      return []
    }

    try {
      const contacts = await holder.client.getContacts()
      const contactItems: ContactItem[] = contacts.map((c: any) => {
        const id = c.id.toString()
        this.addContactPeer(accountId, id)
        if (c.accessHash) {
          this.peerAccessHashes.set(`${accountId}_${id}`, c.accessHash)
        }
        if (c.photo?.small) {
          this.peerPhotos.set(`${accountId}_${id}`, c.photo.small)
        }
        if (c.photo?.big) {
          this.peerBigPhotos.set(`${accountId}_${id}`, c.photo.big)
        }
        let avatarUrl: string | undefined = undefined
        const avatarCacheKey = `${accountId}_${id}`
        if (this.avatarCache.has(avatarCacheKey)) {
          avatarUrl = this.avatarCache.get(avatarCacheKey)
        } else if (c.photo?.thumb) {
          try {
            avatarUrl = `data:image/jpeg;base64,${Buffer.from(c.photo.thumb).toString('base64')}`
          } catch (_) {}
        }
        try {
          if (id !== accountId && !c.self) {
            const isMutual = Boolean(c.isMutualContact || c.raw?.mutualContact || c.mutualContact)
            const isContact = Boolean(c.isContact || c.raw?.contact || (c.contact ?? true))
            if (c.status) {
              this.activityTrackerService.recordUserStatus(
                accountId,
                id,
                c.status,
                {
                  title: `${c.firstName || ''} ${c.lastName || ''}`.trim() || c.username,
                  avatarUrl,
                  username: c.username,
                },
                true
              )
            }
            this.activityTrackerService.inspectUserSnapshot(accountId, c, undefined, {
              isMutual,
              isContact,
            }, { avatarUrl })
          }
        } catch (_) {}

        const item: ContactItem = {
          id,
          firstName: c.firstName || '',
          lastName: c.lastName || undefined,
          phone: c.phoneNumber || undefined,
          username: c.username || undefined,
          avatarUrl,
        }
        this.setContactInfo(accountId, item)
        return item
      })

      this.store.saveContactsCache(accountId, contactItems)
      return contactItems
    } catch (err: any) {
      const errMsg = String(err?.message || err)
      const floodMatch = errMsg.match(/FLOOD_WAIT_(\d+)/i)
      if (floodMatch) {
        const waitSec = parseInt(floodMatch[1], 10) || 60
        this.contactsFloodWaitUntil.set(accountId, Date.now() + (waitSec + 5) * 1000)
        Logger.warn(`[AccountManager] getContacts rate limited for ${accountId}: pausing for ${waitSec}s`)
      } else {
        Logger.error(`[AccountManager] getContacts error for ${accountId}:`, err)
      }
      return []
    }
  },

  async syncAndAuditContacts(
    accountId: string
  ): Promise<{ totalContacts: number; newEventsCount: number }> {
    try {
      const holder = this.clients.get(accountId)
      const isBot = Boolean(
        holder?.info?.isBot ||
        holder?.info?.botToken ||
        holder?.info?.phone?.startsWith('@') ||
        (holder?.client as any)?.isBot
      )
      if (!holder?.client || isBot) return { totalContacts: 0, newEventsCount: 0 }

      const floodCooldown = this.contactsFloodWaitUntil.get(accountId) || 0
      if (Date.now() < floodCooldown) {
        return { totalContacts: 0, newEventsCount: 0 }
      }

      const beforeCount = this.activityTrackerService.getContactChanges(accountId).length
      const contacts = await this.getContacts(accountId)
      for (const c of contacts) {
        this.setContactInfo(accountId, c)
      }

      try {
        const cached = this.store.loadDialogsCache(accountId)
        let cacheUpdated = false
        for (const d of cached) {
          const contactName = this.getContactName(accountId, d.id)
          if (this.isContactPeer(accountId, d.id)) {
            if (!d.isContact) {
              d.isContact = true
              cacheUpdated = true
            }
            if (contactName && (!d.title || d.title.startsWith('User ') || d.title.startsWith('Chat ') || d.title.startsWith('کاربر '))) {
              d.title = contactName
              cacheUpdated = true
            }
          }
        }
        if (cacheUpdated) {
          this.store.saveDialogsCache(accountId, cached)
          this.onEventCallback?.('telegram:dialogs-updated', { accountId, dialogs: cached })
        }
      } catch (_) {}

      const afterCount = this.activityTrackerService.getContactChanges(accountId).length
      const newEventsCount = Math.max(0, afterCount - beforeCount)

      Logger.info(
        `[ActivityTracker] Audited ${contacts.length} contacts for account ${accountId}. New events: ${newEventsCount}`
      )
      this.enqueueRecentInteractionUsers(accountId).catch(() => {})
      return { totalContacts: contacts.length, newEventsCount }
    } catch (err: any) {
      Logger.warn(`[ActivityTracker] syncAndAuditContacts error for ${accountId}:`, err)
      return { totalContacts: 0, newEventsCount: 0 }
    }
  },

  enqueueUserForAudit(accountId: string, userId: string): void {
    if (!accountId || !userId || userId === accountId) return
    const cfg = this.store.getConfig()
    if (cfg.profileChangeAuditorEnabled === false) return
    if (cfg.ignoredUserTrackingIds?.includes(userId)) return

    let q = this.auditQueue.get(accountId)
    if (!q) {
      q = new Set<string>()
      this.auditQueue.set(accountId, q)
    }
    q.add(userId)
  },

  async enqueueRecentInteractionUsers(accountId: string): Promise<void> {
    try {
      const cfg = this.store.getConfig()
      if (cfg.profileChangeAuditorEnabled === false) return

      const range = cfg.profileAuditInteractionRange || '180d'
      let cutoffSeconds = 180 * 86400
      if (range === '24h') cutoffSeconds = 86400
      else if (range === '7d') cutoffSeconds = 7 * 86400
      else if (range === '30d') cutoffSeconds = 30 * 86400
      else if (range === '90d') cutoffSeconds = 90 * 86400
      else if (range === '180d') cutoffSeconds = 180 * 86400
      else if (range === 'all') cutoffSeconds = Infinity

      const now = Math.floor(Date.now() / 1000)
      const cached = this.store.loadDialogsCache(accountId)
      if (cached && Array.isArray(cached)) {
        for (const d of cached) {
          const peerId = d.id
          if (peerId && !peerId.startsWith('-') && peerId !== accountId) {
            if (cfg.profileAuditContactsOnly && !(d as any).isContact) {
              continue
            }
            const lastDate = d.lastMessageDate || 0
            if (cutoffSeconds === Infinity || now - lastDate <= cutoffSeconds) {
              this.enqueueUserForAudit(accountId, peerId)
            }
          }
        }
      }
    } catch (_) {}
  },

  startAuditQueueProcessor(): void {
    if (this.auditQueueInterval) return

    this.auditQueueInterval = setInterval(async () => {
      const cfg = this.store.getConfig()
      if (cfg.profileChangeAuditorEnabled === false) return

      let hasAny = false
      for (const q of this.auditQueue.values()) {
        if (q && q.size > 0) {
          hasAny = true
          break
        }
      }
      if (!hasAny) return

      for (const [accId, holder] of this.clients.entries()) {
        if (holder?.info?.status !== 'connected' || !holder.client || holder?.info?.isBot) continue

        const now = Math.floor(Date.now() / 1000)
        const floodWaitUntil = this.auditQueueFloodWaitUntil.get(accId) || 0
        if (now < floodWaitUntil) {
          continue
        }

        const q = this.auditQueue.get(accId)
        if (!q || q.size === 0) continue

        const nextUserId = q.values().next().value
        if (!nextUserId) continue
        q.delete(nextUserId)

        const auditKey = `${accId}:${nextUserId}`
        const lastAudit = this.lastAuditedTime.get(auditKey) || 0
        if (now - lastAudit < 12 * 3600) {
          continue
        }

        try {
          const peer = await this.resolveInputPeer(accId, nextUserId)
          if (peer && peer._ === 'inputPeerUser') {
            const res: any = await holder.client.call({
              _: 'users.getFullUser',
              id: { _: 'inputUser', userId: peer.userId, accessHash: peer.accessHash },
            })
            const u = res?.users?.find((x: any) => String(x.id) === nextUserId) || res?.users?.[0]
            if (u) {
              if (u.photo?.small) this.peerPhotos.set(`${accId}_${nextUserId}`, u.photo.small)
              if (u.photo?.big) this.peerBigPhotos.set(`${accId}_${nextUserId}`, u.photo.big)

              let avatarUrl = this.avatarCache.get(`${accId}_${nextUserId}`)
              if (!avatarUrl && u.photo && u.photo._ !== 'userProfilePhotoEmpty') {
                avatarUrl = (await this.getProfilePhoto(accId, nextUserId, false, false).catch(() => null)) || undefined
              }

              this.activityTrackerService.inspectUserSnapshot(
                accId,
                u,
                res.fullUser,
                {
                  isMutual: Boolean(u.mutualContact),
                  isContact: Boolean(u.contact),
                },
                { avatarUrl }
              )
            }
            this.lastAuditedTime.set(auditKey, now)
          }
        } catch (err: any) {
          const errMsg = String(err?.message || err)
          const floodMatch = errMsg.match(/FLOOD_WAIT_(\d+)/i)
          if (floodMatch) {
            const waitSec = parseInt(floodMatch[1], 10) || 60
            Logger.warn(`[ActivityTracker] FloodWait hit in audit queue for ${accId}: pausing for ${waitSec}s`)
            this.auditQueueFloodWaitUntil.set(accId, now + waitSec + 5)
          }
          this.lastAuditedTime.set(auditKey, now)
        }
      }
    }, 45000)

    if (this.auditQueueInterval.unref) {
      this.auditQueueInterval.unref()
    }
  },
} satisfies ThisType<ManagerContext>
