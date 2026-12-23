import { Long } from '@mtcute/core'
import { Logger } from '../logger'
import { extractStrippedThumb } from '../helpers/mediaHelpers'
import { MessageItem } from '../types'
import { ManagerContext } from './managerContext'
import { resolveMtprotoInputFilter } from './searchGlobalManager'
import { mapSearchMessageItem } from './searchMessagesHelpers'

export const searchMessagesMethods = {
  async searchMessages(
    accountId: string,
    chatId: string,
    query: string,
    options?: {
      filterType?: string
      savedSourceId?: string
      savedTag?: string
      limit?: number
      offsetId?: number
      minDate?: number
      maxDate?: number
      fromId?: string
    }
  ): Promise<MessageItem[]> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)

    try {
      const s = String(chatId).trim()
      const isSelf = s === 'self' || s === 'me' || (holder.info && s === holder.info.id)
      const inputPeer = isSelf ? { _: 'inputPeerSelf' } : await this.resolveInputPeer(accountId, chatId)
      const mtFilter = resolveMtprotoInputFilter(options?.filterType)

      let savedPeer: any = undefined
      if (options?.savedSourceId) {
        try {
          savedPeer = await this.resolveInputPeer(accountId, options.savedSourceId)
        } catch (peerErr) {
          Logger.warn('[AccountManager] searchMessages resolve savedSourceId error:', peerErr)
        }
      }

      let savedReactionList: any[] | undefined = undefined
      if (options?.savedTag && options.savedTag.trim()) {
        savedReactionList = [{ _: 'reactionEmoji', emoticon: options.savedTag.trim() }]
      }

      const callPayload: any = {
        _: 'messages.search',
        peer: inputPeer,
        q: query || '',
        filter: mtFilter,
        minDate: options?.minDate || 0,
        maxDate: options?.maxDate || 0,
        offsetId: options?.offsetId || 0,
        addOffset: 0,
        limit: Math.min(Math.max(options?.limit || 50, 1), 100),
        maxId: 0,
        minId: 0,
        hash: Long.ZERO,
      }

      if (savedPeer) {
        callPayload.saved_peer_id = savedPeer
        callPayload.savedPeerId = savedPeer
      }
      if (options?.fromId) {
        try {
          const fromPeer = await this.resolveInputPeer(accountId, options.fromId)
          callPayload.from_id = fromPeer
          callPayload.fromId = fromPeer
        } catch (fromErr) {
          Logger.warn('[AccountManager] searchMessages resolve fromId error:', fromErr)
        }
      }
      if (savedReactionList && savedReactionList.length > 0) {
        callPayload.saved_reaction = savedReactionList
        callPayload.savedReaction = savedReactionList
      }

      const res: any = await holder.client.call(callPayload)
      const rawMessages = Array.isArray(res?.messages) ? res.messages : []
      const users = new Map<string, any>()
      const chats = new Map<string, any>()

      if (res?.users) {
        res.users.forEach((u: any) => {
          const uid = u.id?.toString()
          users.set(uid, u)
          if (u.accessHash) this.setPeerAccessHash(accountId, uid, u.accessHash)
          const thumb = extractStrippedThumb(u.photo)
          if (thumb) this.thumbCache.set(`${accountId}_${uid}`, thumb)
        })
      }
      if (res?.chats) {
        res.chats.forEach((c: any) => {
          const cid = c.id?.toString()
          chats.set(cid, c)
          const isChan = Boolean(c.broadcast || c.megagroup || c.gigagroup || c._ === 'channel')
          const peerId = isChan ? `-100${cid}` : `-${cid}`
          if (c.accessHash) {
            this.setPeerAccessHash(accountId, cid, c.accessHash)
            this.setPeerAccessHash(accountId, peerId, c.accessHash)
            this.setPeerAccessHash(accountId, `-${cid}`, c.accessHash)
          }
          const thumb = extractStrippedThumb(c.photo)
          if (thumb) {
            this.thumbCache.set(`${accountId}_${cid}`, thumb)
            this.thumbCache.set(`${accountId}_${peerId}`, thumb)
            this.thumbCache.set(`${accountId}_-${cid}`, thumb)
          }
        })
      }

      const items: MessageItem[] = []
      for (const m of rawMessages) {
        if (!m || m._ === 'messageEmpty') continue
        items.push(
          mapSearchMessageItem(
            this,
            accountId,
            chatId,
            m,
            users,
            chats,
            Boolean(isSelf),
            holder.info?.firstName,
            holder.info?.id
          )
        )
      }

      ;(items as any).totalCount = typeof res?.count === 'number' ? res.count : items.length
      return items
    } catch (err) {
      Logger.error('[AccountManager] searchMessages error:', err)
      return []
    }
  },
} satisfies ThisType<ManagerContext>
