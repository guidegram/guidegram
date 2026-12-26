import { Long } from '@mtcute/core'
import { Logger } from '../logger'
import { formatEntityName, isPeerMatch } from '../helpers/peerHelpers'
import { ManagerContext } from './managerContext'

export const messagePinReadMethods = {
  async pinMessage(
    accountId: string,
    chatId: string,
    messageId: number,
    notify = true,
    bothSides = true
  ): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)

    const inputPeer = await this.resolveInputPeer(accountId, chatId)
    try {
      await holder.client.pinMessage({
        chatId: inputPeer as any,
        message: messageId,
        notify,
        bothSides,
      })
      return true
    } catch (err: any) {
      Logger.warn(`[AccountManager] pinMessage high-level failed for ${chatId}/${messageId}, using raw TL:`, err?.message || err)
      await holder.client.call({
        _: 'messages.updatePinnedMessage',
        peer: inputPeer,
        id: messageId,
        silent: !notify,
        pmOneside: !bothSides,
      } as any)
      return true
    }
  },

  async unpinMessage(accountId: string, chatId: string, messageId: number): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)

    const inputPeer = await this.resolveInputPeer(accountId, chatId)
    try {
      await holder.client.unpinMessage({
        chatId: inputPeer as any,
        message: messageId,
      })
      return true
    } catch (err: any) {
      Logger.warn(`[AccountManager] unpinMessage high-level failed for ${chatId}/${messageId}, using raw TL:`, err?.message || err)
      await holder.client.call({
        _: 'messages.updatePinnedMessage',
        peer: inputPeer,
        id: messageId,
        unpin: true,
      } as any)
      return true
    }
  },

  async getPinnedMessages(
    accountId: string,
    chatId: string,
    limit = 50,
    offsetId = 0
  ): Promise<{ count: number; messages: any[] }> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)

    try {
      const inputPeer = await this.resolveInputPeer(accountId, chatId)
      const res: any = await holder.client.call({
        _: 'messages.search',
        peer: inputPeer,
        q: '',
        filter: { _: 'inputMessagesFilterPinned' },
        minDate: 0,
        maxDate: 0,
        offsetId: offsetId || 0,
        addOffset: 0,
        limit: Math.min(100, Math.max(1, limit)),
        maxId: 0,
        minId: 0,
        hash: Long.ZERO,
      } as any)

      const userMap = new Map<string, string>()
      if (Array.isArray(res.users)) {
        for (const u of res.users) {
          if (u && u.id) userMap.set(String(u.id), formatEntityName(u))
        }
      }
      if (Array.isArray(res.chats)) {
        for (const c of res.chats) {
          if (c && c.id) userMap.set(String(c.id), c.title || formatEntityName(c))
        }
      }

      const rawMessages = Array.isArray(res.messages) ? res.messages : []
      const items = rawMessages
        .filter((m: any) => m && m._ !== 'messageEmpty')
        .map((m: any) => {
          const senderId = m.fromId
            ? (m.fromId.userId ? String(m.fromId.userId) : (m.fromId.channelId ? String(m.fromId.channelId) : String(m.fromId.chatId || '')))
            : chatId
          const senderName = userMap.get(senderId)

          let text = m.message || ''
          if (!text && m.media) {
            if (m.media._ === 'messageMediaPhoto') text = '📷 Photo'
            else if (m.media._ === 'messageMediaDocument') {
              const doc = m.media.document
              const fileName = doc?.attributes?.find((a: any) => a._ === 'documentAttributeFilename')?.fileName
              const isVoice = doc?.attributes?.some((a: any) => a._ === 'documentAttributeAudio' && a.voice)
              const isAudio = doc?.attributes?.some((a: any) => a._ === 'documentAttributeAudio' && !a.voice)
              const isVideo = doc?.attributes?.some((a: any) => a._ === 'documentAttributeVideo')
              const isSticker = doc?.attributes?.some((a: any) => a._ === 'documentAttributeSticker')
              if (isVoice) text = '🎙 Voice message'
              else if (isAudio) text = '🎵 Audio'
              else if (isVideo) text = '📹 Video'
              else if (isSticker) text = 'Sticker'
              else text = fileName ? `📎 ${fileName}` : '📎 Document'
            } else if (m.media._ === 'messageMediaPoll') {
              text = `📊 Poll: ${m.media.poll?.question || ''}`
            } else if (m.media._ === 'messageMediaContact') {
              text = `👤 Contact: ${m.media.firstName || ''} ${m.media.lastName || ''}`.trim()
            } else if (m.media._ === 'messageMediaGeo' || m.media._ === 'messageMediaVenue') {
              text = '📍 Location'
            }
          }

          return {
            id: m.id,
            chatId,
            senderId,
            senderName,
            text,
            timestamp: m.date ? m.date * 1000 : Date.now(),
            isOutgoing: Boolean(m.out),
            replyToMsgId: m.replyTo?.replyToMsgId,
            pinned: true,
            views: m.views,
            forwards: m.forwards,
          }
        })

      return {
        count: res.count !== undefined ? res.count : items.length,
        messages: items,
      }
    } catch (err: any) {
      Logger.warn(`[AccountManager] getPinnedMessages error for ${chatId}:`, err?.message || err)
      return { count: 0, messages: [] }
    }
  },

  async unpinAllMessages(accountId: string, chatId: string, topMsgId?: number): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)

    try {
      const inputPeer = await this.resolveInputPeer(accountId, chatId)
      await holder.client.call({
        _: 'messages.unpinAllMessages',
        peer: inputPeer,
        topMsgId: topMsgId || 0,
      } as any)
      return true
    } catch (err: any) {
      Logger.warn(`[AccountManager] unpinAllMessages error for ${chatId}:`, err?.message || err)
      return false
    }
  },

  async markAllAsRead(accountId: string): Promise<{ success: boolean; count: number }> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account  is not connected.`)

    try {
      let count = 0
      for await (const d of holder.client.iterDialogs({ limit: 50 })) {
        if (d.unreadCount && d.unreadCount > 0) {
          await this.markAsRead(accountId, d.peer.id.toString()).catch(() => {})
          count++
        }
      }
      return { success: true, count }
    } catch (_err: any) {
      return { success: false, count: 0 }
    }
  },

  async markAsRead(accountId: string, chatId: string, maxId?: number, savedPeerId?: string): Promise<void> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)
    const client = holder.client

    try {
      const inputPeer = await this.resolveInputPeer(accountId, chatId)
      const targetMaxId = typeof maxId === 'number' && maxId > 0 ? maxId : 2147483647

      if (savedPeerId) {
        const topicPeer = await this.resolveInputPeer(accountId, savedPeerId)
        await client.call({
          _: 'messages.readSavedHistory',
          parentPeer: inputPeer,
          peer: topicPeer,
          maxId: targetMaxId,
        })
        return
      }

      if (inputPeer._ === 'inputPeerChannel') {
        await client.call({
          _: 'channels.readHistory',
          channel: { _: 'inputChannel', channelId: inputPeer.channelId, accessHash: inputPeer.accessHash },
          maxId: targetMaxId,
        })
      } else {
        await client.call({
          _: 'messages.readHistory',
          peer: inputPeer,
          maxId: targetMaxId,
        })
      }

      try {
        const cached = this.store.loadDialogsCache(accountId)
        if (cached && cached.length > 0) {
          let changed = false
          const next = cached.map((d) => {
            if ((d.id === chatId || isPeerMatch(d.id, chatId)) && (d.unreadCount || 0) > 0) {
              changed = true
              return { ...d, unreadCount: 0, readInboxMaxId: targetMaxId }
            }
            return d
          })
          if (changed) {
            this.store.saveDialogsCache(accountId, next)
          }
        }
      } catch (_) {}
    } catch (err: any) {
      Logger.warn(`[AccountManager] markAsRead warning for ${chatId}:`, err?.message || err)
    }
  },
} satisfies ThisType<ManagerContext>
