import { Long } from '@mtcute/core'
import { Logger } from '../logger'
import { extractMessagePeerId, isPeerMatch } from '../helpers/peerHelpers'
import { extractStrippedThumb } from '../helpers/mediaHelpers'
import { MessageItem } from '../types'
import { ManagerContext } from './managerContext'
import { fetchRawHistoryBatch, hydrateMissingReplyMessages } from './messageFetchHelpers'
import { mapRawMessageToItem } from './messageItemMapper'

export const messageQueryMethods = {
  async getMessages(
    accountId: string,
    chatId: string,
    limit = 50,
    offsetId = 0,
    addOffset = 0,
    savedPeerId?: string
  ): Promise<MessageItem[]> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)

    try {
      const inputPeer = await this.resolveInputPeer(accountId, chatId)
      const res = await fetchRawHistoryBatch(
        this,
        accountId,
        holder,
        chatId,
        inputPeer,
        limit,
        offsetId,
        addOffset,
        savedPeerId
      )

      const targetChatId = chatId === 'me' && holder.info?.id ? String(holder.info.id) : chatId
      const isBotNonChannel = Boolean(holder.info?.isBot && inputPeer._ !== 'inputPeerChannel')
      const foreignMsgIds = new Set<number>()
      const rawMessages = (res?.messages || []).filter((m: any) => {
        if (!m || m._ === 'messageEmpty') return false
        const msgPeerId = extractMessagePeerId(m.peerId)
        if (isBotNonChannel) {
          const belongsToChat = Boolean(msgPeerId && isPeerMatch(msgPeerId, targetChatId))
          if (!belongsToChat && typeof m.id === 'number' && m.id > 0) {
            foreignMsgIds.add(m.id)
          }
          return belongsToChat
        }
        if (msgPeerId && !isPeerMatch(msgPeerId, targetChatId)) {
          return false
        }
        return true
      })
      const users = new Map<number, any>()
      const chats = new Map<number, any>()
      const rawMsgMap = new Map<number, any>()
      if (res?.users) {
        res.users.forEach((u: any) => {
          const uid = u.id?.toString()
          users.set(u.id, u)
          if (uid) {
            users.set(uid, u)
            const cName = `${u.firstName || ''} ${u.lastName || ''}`.trim() || u.username
            if (cName) {
              this.contactNames.set(`${accountId}_${uid}`, cName)
              const cleanUid = uid.replace(/^-100/, '').replace(/^-/, '')
              this.contactNames.set(`${accountId}_${cleanUid}`, cName)
            }
          }
          if (u.accessHash) this.setPeerAccessHash(accountId, u.id.toString(), u.accessHash)
          const thumb = extractStrippedThumb(u.photo)
          if (thumb) this.thumbCache.set(`${accountId}_${u.id}`, thumb)
          if (u.photo?._ === 'userProfilePhoto' && u.photo.photoId) {
            const accessHash = u.accessHash || this.peerAccessHashes.get(`${accountId}_${u.id}`) || Long.ZERO
            const loc = {
              _: 'inputPeerPhotoFileLocation',
              peer: { _: 'inputPeerUser', userId: u.id, accessHash },
              photoId: u.photo.photoId,
              big: false,
            }
            this.peerPhotos.set(`${accountId}_${u.id}`, loc)
          }
        })
      }
      if (res?.chats) {
        res.chats.forEach((c: any) => {
          const cid = c.id?.toString()
          chats.set(c.id, c)
          if (cid) chats.set(cid, c)
          const isChan = Boolean(c.broadcast || c.megagroup || c.gigagroup || c._ === 'channel')
          const peerId = isChan ? `-100${c.id}` : `-${c.id}`
          if (c.accessHash) {
            this.setPeerAccessHash(accountId, peerId, c.accessHash)
          }
          const thumb = extractStrippedThumb(c.photo)
          if (thumb) {
            this.thumbCache.set(`${accountId}_${peerId}`, thumb)
            this.thumbCache.set(`${accountId}_-${c.id}`, thumb)
            this.thumbCache.set(`${accountId}_-100${c.id}`, thumb)
          }
        })
      }
      for (const m of rawMessages) {
        if (m.id) {
          rawMsgMap.set(m.id, m)
          this.rawMessagesCache.set(`${accountId}_${chatId}_${m.id}`, m)
          const currTop = this.topMessageIds.get(`${accountId}_${chatId}`) || 0
          if (m.id > currTop) this.topMessageIds.set(`${accountId}_${chatId}`, m.id)
        }
      }
      if (this.rawMessagesCache.size > 3000) {
        const keys = Array.from(this.rawMessagesCache.keys()).slice(0, 500)
        for (const k of keys) this.rawMessagesCache.delete(k)
      }

      if ((!offsetId || offsetId === 0) && rawMessages.length > 0) {
        try {
          let topRaw: any = null
          let topRawDateMs = -1
          for (const m of rawMessages) {
            if (!m || !m.id) continue
            const mDateMs = m.date
              ? (typeof m.date.getTime === 'function' ? m.date.getTime() : (m.date < 1e11 ? m.date * 1000 : m.date))
              : 0
            if (
              !topRaw ||
              mDateMs > topRawDateMs ||
              (mDateMs === topRawDateMs && m.id > topRaw.id)
            ) {
              topRaw = m
              topRawDateMs = mDateMs
            }
          }
          if (topRaw && topRaw.id) {
            const cached = this.store.loadDialogsCache(accountId) || []
            const idx = cached.findIndex((d) => d.id === chatId || isPeerMatch(d.id, chatId))
            if (idx >= 0) {
              const topDateMs = topRawDateMs > 0 ? topRawDateMs : Date.now()
              const curDateMs = (cached[idx].lastMessageDate || 0) < 1e11 ? (cached[idx].lastMessageDate || 0) * 1000 : (cached[idx].lastMessageDate || 0)
              if (topDateMs >= curDateMs || (topRaw.id && (!cached[idx].lastMessageId || topRaw.id >= cached[idx].lastMessageId))) {
                const contactName = this.getContactName(accountId, chatId)
                cached[idx] = {
                  ...cached[idx],
                  title: contactName && (cached[idx].title.startsWith('User ') || cached[idx].title.startsWith('کاربر ')) ? contactName : cached[idx].title,
                  lastMessageText: topRaw.text || (topRaw.message || cached[idx].lastMessageText),
                  lastMessageDate: topDateMs,
                  lastMessageId: topRaw.id,
                  lastMessageIsOutgoing: Boolean(topRaw.isOutgoing || topRaw.out),
                }
                this.store.saveDialogsCache(accountId, cached)
              }
            }
          }
        } catch (_) {}
      }

      await hydrateMissingReplyMessages(
        this,
        accountId,
        holder,
        chatId,
        targetChatId,
        inputPeer,
        isBotNonChannel,
        rawMessages,
        rawMsgMap,
        users,
        chats
      )

      let chatReadOutboxMaxId = this.readOutboxMaxIds.get(`${accountId}_${chatId}`) || 0
      const isSelf = chatId === 'me' || (holder.info?.id && (chatId === String(holder.info.id) || chatId === holder.info.id))
      if (!chatReadOutboxMaxId && !isSelf) {
        const cached = this.store.loadDialogsCache(accountId)
        const d = cached.find((item) => item.id === chatId || item.id.replace(/^-100/, '').replace(/^-/, '') === chatId.replace(/^-100/, '').replace(/^-/, ''))
        if (d?.readOutboxMaxId) {
          chatReadOutboxMaxId = d.readOutboxMaxId
          this.readOutboxMaxIds.set(`${accountId}_${chatId}`, chatReadOutboxMaxId)
        }
      }

      const isSavedSelfChat =
        targetChatId === 'me' ||
        targetChatId === 'self' ||
        Boolean(holder.info?.id && isPeerMatch(targetChatId, String(holder.info.id)))

      const items: MessageItem[] = []
      for (const m of rawMessages) {
        if (m._ === 'messageEmpty') continue
        items.push(
          mapRawMessageToItem(
            this,
            accountId,
            chatId,
            m,
            users,
            chats,
            rawMsgMap,
            Boolean(isSelf),
            chatReadOutboxMaxId,
            isSavedSelfChat,
            savedPeerId
          )
        )
      }

      let finalItems = items
      if (holder.info?.isBot) {
        if (foreignMsgIds.size > 0) {
          this.store.removeBotMessages(accountId, chatId, foreignMsgIds)
        }
        if (items.length > 0) {
          this.store.recordBotMessages(accountId, chatId, items)
        }
        const localBotMsgs = this.store.loadBotMessages(accountId, chatId) || []
        const mergedMap = new Map<number, MessageItem>()
        for (const m of localBotMsgs) mergedMap.set(m.id, m)
        for (const m of items) mergedMap.set(m.id, m)
        finalItems = Array.from(mergedMap.values()).sort((a, b) => (a.date - b.date) || (a.id - b.id))
      } else {
        if (items.length > 0) {
          this.store.recordMessages(accountId, chatId, items)
        }
      }
      const keepDeleted = this.store.getConfig().keepDeletedMessagesLocally !== false
      return this.store.mergeAuditLogIntoMessages(accountId, chatId, finalItems, keepDeleted)
    } catch (err: any) {
      Logger.error(`[AccountManager] getMessages error for ${chatId}:`, err)
      if (holder?.info?.isBot) {
        const localBotMsgs = this.store.loadBotMessages(accountId, chatId)
        if (localBotMsgs.length > 0) return localBotMsgs
      }
      const fallback = this.store.getAuditLog(accountId, chatId)
      if (fallback && fallback.length > 0) {
        return fallback
      }
      return []
    }
  },
} satisfies ThisType<ManagerContext>
