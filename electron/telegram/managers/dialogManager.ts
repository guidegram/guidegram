import fs from 'fs'
import path from 'path'
import { Long } from '@mtcute/core'
import { Logger } from '../logger'
import { swrCache } from '../../swrCache'
import { parseMtprotoEntities } from '../helpers/entityRichHelpers'
import { DialogItem } from '../types'
import { ManagerContext } from './managerContext'
import { buildBotDialogs } from './dialogBotHelpers'
import { parseServerDialogItem } from './dialogParseHelpers'
import { mergeAuditDialogsIntoList, persistAndMergeDialogsCache } from './dialogMergeHelpers'

export const dialogManagerMethods = {
  async getDialogs(
    accountId: string,
    limit = 350,
    offsetDate = 0,
    offsetId = 0,
    offsetPeerId?: string
  ): Promise<DialogItem[]> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)

    if (holder.info?.isBot) {
      return buildBotDialogs(this, accountId, holder)
    }

    try {
      const dialogs: DialogItem[] = []
      const seenIds = new Set<string>()
      const serverLeftIds = new Set<string>()
      let serverDialogCount = 0

      const iterParams: any = { limit }
      if (offsetDate && offsetDate > 0) {
        iterParams.offsetDate = offsetDate < 10000000000 ? offsetDate * 1000 : offsetDate
      }
      if (offsetId && offsetId > 0) {
        iterParams.offsetId = offsetId
      }
      if (offsetPeerId) {
        try {
          iterParams.offsetPeer = await this.resolveInputPeer(accountId, offsetPeerId)
        } catch (peerErr) {
          Logger.warn(`[AccountManager] Failed to resolve offsetPeer for ${offsetPeerId}:`, peerErr)
        }
      } else if (iterParams.offsetDate && !iterParams.offsetPeer) {
        try {
          const cached = this.store.loadDialogsCache(accountId)
          const targetSec = Math.floor(iterParams.offsetDate / 1000)
          const match = cached.find((d) => d.lastMessageDate && Math.floor(d.lastMessageDate / 1000) <= targetSec)
          if (match) {
            iterParams.offsetPeer = await this.resolveInputPeer(accountId, match.id)
            if (!iterParams.offsetId && match.lastMessageId) {
              iterParams.offsetId = match.lastMessageId
            }
          }
        } catch (_) {}
      }

      for await (const d of holder.client.iterDialogs(iterParams)) {
        serverDialogCount++
        const peer = d.peer as any
        const peerId = peer.id.toString()
        if (seenIds.has(peerId)) continue
        seenIds.add(peerId)

        if (this.isNonMemberChatEntity(peer)) {
          serverLeftIds.add(peerId)
          serverLeftIds.add(peerId.replace(/^-100/, '').replace(/^-/, ''))
          continue
        }

        const item = parseServerDialogItem(this, accountId, holder, d)
        dialogs.push(item)
      }

      const isInitialDialogLoad = (!offsetDate || offsetDate === 0) && (!offsetId || offsetId === 0)
      const serverFetchedAll = isInitialDialogLoad && serverDialogCount < limit

      if (isInitialDialogLoad) {
        mergeAuditDialogsIntoList(this, accountId, holder, dialogs, seenIds, serverLeftIds, serverFetchedAll)
      }

      if (!offsetDate || offsetDate === 0) {
        persistAndMergeDialogsCache(this, accountId, holder, dialogs, seenIds, serverLeftIds, serverFetchedAll)
        this.prefetchAvatars(accountId, dialogs.slice(0, 40))
      }

      return dialogs
    } catch (err: any) {
      const errMsg = String(err?.message || err)
      if (errMsg.includes('FLOOD_WAIT')) {
        Logger.warn(`[AccountManager] getDialogs rate limited for ${accountId}: ${errMsg}`)
      } else {
        Logger.error(`[AccountManager] getDialogs error for ${accountId}:`, err)
      }
      return []
    }
  },

  getCachedDialogs(accountId: string): DialogItem[] {
    const swrHit = swrCache.get<DialogItem[]>(`${accountId}_dialogs`)
    if (swrHit?.data && Array.isArray(swrHit.data)) {
      return swrHit.data
    }

    const cached = this.store.loadDialogsCache(accountId)
    for (const d of cached) {
      if (!d.lastMessageEntities && d.lastMessageId) {
        const raw = this.rawMessagesCache.get(`${accountId}_${d.id}_${d.lastMessageId}`)
        if (raw?.entities) {
          d.lastMessageEntities = parseMtprotoEntities(raw.entities)
        }
      }
      if (d.accessHash) {
        try {
          const hash = Long.fromString(d.accessHash)
          this.peerAccessHashes.set(`${accountId}_${d.id}`, hash)
          const bareId = d.id.replace(/^-100/, '').replace(/^-/, '')
          this.peerAccessHashes.set(`${accountId}_${bareId}`, hash)
          this.peerAccessHashes.set(`${accountId}_-${bareId}`, hash)
          this.peerAccessHashes.set(`${accountId}_-100${bareId}`, hash)
        } catch (_) {}
      }
    }

    swrCache.set(`${accountId}_dialogs`, cached, 30_000, 300_000)
    return cached
  },

  prefetchAvatars(accountId: string, dialogs: DialogItem[]): void {
    setTimeout(async () => {
      const concurrency = 4
      let index = 0
      const worker = async () => {
        while (index < dialogs.length) {
          const d = dialogs[index++]
          if (!d) continue
          try {
            const cacheKey = `${accountId}_${d.id}`
            const baseName = `${cacheKey}.jpg`
            const avatarFile = path.join(this.avatarsDir, `avatar_${baseName}`)
            const recordedPhotoId = this.peerPhotoIds.get(cacheKey)
            const needsRefresh = Boolean(
              !fs.existsSync(avatarFile) ||
              !d.avatarUrl ||
              d.avatarUrl.length < 2000 ||
              (d.photoId && recordedPhotoId && recordedPhotoId !== d.photoId) ||
              (d.photoId && !recordedPhotoId)
            )

            if (needsRefresh) {
              await this.getProfilePhoto(accountId, d.id, false, true).catch(() => {})
            }
          } catch (_) {}
        }
      }
      await Promise.all(Array.from({ length: Math.min(concurrency, dialogs.length) }, () => worker()))
    }, 150)
  },

  markKnownMonoforum(accountId: string, chatId: string): void {
    const clean = String(chatId).replace(/^-100/, '').replace(/^-/, '')
    this.monoforumPeers.add(`${accountId}_${chatId}`)
    if (clean) this.monoforumPeers.add(`${accountId}_${clean}`)
  },

  isKnownMonoforum(accountId: string, chatId: string): boolean {
    const clean = String(chatId).replace(/^-100/, '').replace(/^-/, '')
    return this.monoforumPeers.has(`${accountId}_${chatId}`) || (Boolean(clean) && this.monoforumPeers.has(`${accountId}_${clean}`))
  },
} satisfies ThisType<ManagerContext>
