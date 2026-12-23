import { tl, Long } from '@mtcute/core'
import { Logger } from '../logger'
import { toRawPeer } from '../helpers/peerHelpers'
import { parseMtprotoEntities, parseMtprotoReplyMarkup } from '../helpers/entityRichHelpers'
import { parseMessageAction } from '../helpers/actionPollHelpers'
import { MessageItem, ServiceActionData, ServiceActionType } from '../types'
import { ManagerContext } from './managerContext'

export const peerResolverMethods = {
  async resolveInputPeer(accountId: string, peerId: string | number): Promise<tl.TypeInputPeer> {
    const holder = this.clients.get(accountId)
    const s = String(peerId).trim()
    if (s === 'self' || s === 'me' || s === 'saved_messages' || (holder?.info && s === holder.info.id)) return { _: 'inputPeerSelf' }

    let normalized = s
    if (s.startsWith('-') && !s.startsWith('-100')) {
      const val = Math.abs(Number(s))
      if (val > 2000000000) {
        normalized = `-100${val}`
      }
    }

    if (holder?.client) {
      try {
        const num = Number(normalized)
        const target = !isNaN(num) ? num : normalized
        const resolved: any = await holder.client.resolvePeer(target)
        if (resolved) {
          if (resolved.accessHash) {
            this.peerAccessHashes.set(`${accountId}_${s}`, resolved.accessHash)
            this.peerAccessHashes.set(`${accountId}_${normalized}`, resolved.accessHash)
          }
          return resolved
        }
      } catch (_) {}
    }

    const bareId = normalized.replace(/^-100/, '').replace(/^-/, '')
    let cachedHash =
      this.peerAccessHashes.get(`${accountId}_${normalized}`) ||
      this.peerAccessHashes.get(`${accountId}_${s}`) ||
      this.peerAccessHashes.get(`${accountId}_-${bareId}`) ||
      this.peerAccessHashes.get(`${accountId}_${bareId}`)

    if (!cachedHash) {
      const cachedDialogs = this.store.loadDialogsCache(accountId)
      const found = cachedDialogs.find((d) => d.id === s || d.id === normalized || d.id.endsWith(bareId))
      if (found && found.accessHash) {
        try {
          cachedHash = Long.fromString(found.accessHash)
          this.setPeerAccessHash(accountId, normalized, cachedHash)
          this.setPeerAccessHash(accountId, s, cachedHash)
        } catch (_) {}
      }
    }

    if (normalized.startsWith('-') && !normalized.startsWith('-100')) {
      const chatId = Math.abs(Number(normalized))
      if (chatId <= 2000000000) {
        return { _: 'inputPeerChat', chatId }
      }
    }

    if (!cachedHash && holder?.client) {
      const cachedDialogs = this.store.loadDialogsCache(accountId)
      const found = cachedDialogs.find((d) => d.id === s || d.id === normalized || d.id.endsWith(bareId))
      if (found && found.username) {
        try {
          const cleanUser = found.username.replace(/^@/, '').trim()
          if (cleanUser) {
            const resolved: any = await holder.client.call({
              _: 'contacts.resolveUsername',
              username: cleanUser,
            }).catch(() => null)
            const ch = resolved?.chats?.[0]
            if (ch?.accessHash) {
              cachedHash = ch.accessHash
              this.setPeerAccessHash(accountId, normalized, ch.accessHash)
              this.setPeerAccessHash(accountId, s, ch.accessHash)
            } else {
              const u = resolved?.users?.[0]
              if (u?.accessHash) {
                cachedHash = u.accessHash
                this.setPeerAccessHash(accountId, normalized, u.accessHash)
                this.setPeerAccessHash(accountId, s, u.accessHash)
              }
            }
          }
        } catch (_) {}
      }
    }

    if (cachedHash) {
      if (normalized.startsWith('-100')) {
        const channelId = parseInt(normalized.slice(4), 10)
        return { _: 'inputPeerChannel', channelId, accessHash: cachedHash }
      } else if (normalized.startsWith('-')) {
        const chatId = Math.abs(Number(normalized))
        return { _: 'inputPeerChannel', channelId: chatId, accessHash: cachedHash }
      } else {
        const userId = parseInt(normalized, 10)
        return { _: 'inputPeerUser', userId, accessHash: cachedHash }
      }
    }

    if (holder?.client) {
      if (normalized.startsWith('-100') || (normalized.startsWith('-') && Math.abs(Number(normalized)) > 2000000000)) {
        const channelId = normalized.startsWith('-100')
          ? parseInt(normalized.slice(4), 10)
          : Math.abs(Number(normalized))
        try {
          const res: any = await holder.client.call({
            _: 'channels.getChannels',
            id: [{ _: 'inputChannel', channelId, accessHash: Long.ZERO }],
          }).catch(() => null)
          const ch = res?.chats?.[0]
          if (ch?.accessHash) {
            this.peerAccessHashes.set(`${accountId}_${normalized}`, ch.accessHash)
            this.peerAccessHashes.set(`${accountId}_${s}`, ch.accessHash)
            return { _: 'inputPeerChannel', channelId, accessHash: ch.accessHash }
          }
        } catch (_) {}
      } else if (!normalized.startsWith('-')) {
        const userId = parseInt(normalized, 10)
        if (!isNaN(userId) && userId > 0) {
          try {
            const res: any = await holder.client.call({
              _: 'users.getUsers',
              id: [{ _: 'inputUser', userId, accessHash: Long.ZERO }],
            }).catch(() => null)
            const u = res?.[0]
            if (u?.accessHash) {
              this.peerAccessHashes.set(`${accountId}_${normalized}`, u.accessHash)
              this.peerAccessHashes.set(`${accountId}_${s}`, u.accessHash)
              return { _: 'inputPeerUser', userId, accessHash: u.accessHash }
            }
          } catch (_) {}
        }
      }
    }

    const raw = toRawPeer(normalized)
    return raw
  },

  recordDialogLastMessage(accountId: string, chatId: string, msg: any): void {
    try {
      if (!accountId || !chatId || !msg || !msg.id) return
      const raw = msg.raw || msg
      let text = msg.text || raw.message || ''
      const date = msg.date ? Math.floor(msg.date.getTime() / 1000) : (raw.date || Math.floor(Date.now() / 1000))
      const isOutgoing = Boolean(msg.isOutgoing || raw.out)

      const isService = raw._ === 'messageService' || Boolean(msg.action)
      let actionType: ServiceActionType | undefined = undefined
      let actionData: ServiceActionData | undefined = undefined

      if (isService) {
        const actionObj = raw.action || msg.action
        if (actionObj) {
          const parsed = parseMessageAction(
            actionObj,
            raw.fromId,
            undefined,
            undefined,
            msg.sender?.displayName || msg.sender?.title || msg.sender?.firstName
          )
          text = parsed.text
          actionType = parsed.actionType
          actionData = parsed.actionData
        }
      }

      const rawMarkup = raw.replyMarkup || raw.reply_markup
      const replyMarkup = parseMtprotoReplyMarkup(rawMarkup, chatId, msg.id, (key, data) => {
        this.botButtonCache.set(`${accountId}_${key}`, data)
      })

      const rawEnts = (msg as any).entities || raw.entities
      const entities = parseMtprotoEntities(rawEnts)

      const item: MessageItem = {
        id: msg.id,
        chatId,
        accountId,
        text,
        date,
        isOutgoing,
        replyMarkup,
        entities,
        isService,
        actionType,
        actionData,
      }
      this.store.recordMessage(accountId, chatId, item)
    } catch (e) {
      Logger.warn('[AccountManager] recordDialogLastMessage warning:', e)
    }
  },

  isNonMemberChatEntity(chat: any): boolean {
    if (!chat) return false
    const isGroupOrChannel =
      chat.chatType === 'group' ||
      chat.chatType === 'supergroup' ||
      chat.chatType === 'channel' ||
      Boolean(chat.isGroup) ||
      Boolean(chat.isChannel)
    if (!isGroupOrChannel) return false
    return chat.isMember === false || Boolean(chat.left) || Boolean(chat.raw?.left)
  },
} satisfies ThisType<ManagerContext>
