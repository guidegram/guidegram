import { Logger } from '../logger'
import { toLong } from '../helpers/peerHelpers'
import { extractStrippedThumb } from '../helpers/mediaHelpers'
import { SavedDialogItem, SavedReactionTagItem } from '../types'
import { ManagerContext } from './managerContext'

export const savedDialogsMethods = {
  async getSavedDialogs(
    accountId: string,
    limit = 50,
    parentPeerId?: string
  ): Promise<SavedDialogItem[]> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return []

    try {
      const parentPeer = parentPeerId ? await this.resolveInputPeer(accountId, parentPeerId) : undefined
      const res: any = await holder.client.call({
        _: 'messages.getSavedDialogs',
        parentPeer,
        offsetDate: 0,
        offsetId: 0,
        offsetPeer: { _: 'inputPeerEmpty' },
        limit: Math.min(100, Math.max(1, limit)),
        hash: toLong(0),
      })

      if (!res || !Array.isArray(res.dialogs)) {
        return []
      }

      const chatMap = new Map<string, any>()
      const userMap = new Map<string, any>()
      const msgMap = new Map<number, any>()
      if (Array.isArray(res.chats)) {
        for (const c of res.chats) {
          const cid = c.id?.toString()
          chatMap.set(cid, c)
          if (c.accessHash) {
            this.setPeerAccessHash(accountId, cid, c.accessHash)
            this.setPeerAccessHash(accountId, `-${cid}`, c.accessHash)
            this.setPeerAccessHash(accountId, `-100${cid}`, c.accessHash)
          }
        }
      }
      if (Array.isArray(res.users)) {
        for (const u of res.users) {
          const uid = u.id?.toString()
          userMap.set(uid, u)
          if (u.accessHash) {
            this.setPeerAccessHash(accountId, uid, u.accessHash)
          }
        }
      }
      if (Array.isArray(res.messages)) {
        for (const m of res.messages) {
          if (m && typeof m.id === 'number') {
            msgMap.set(m.id, m)
          }
        }
      }

      const items: SavedDialogItem[] = []
      for (const d of res.dialogs) {
        if (!d || (d._ !== 'savedDialog' && d._ !== 'monoForumDialog')) continue
        let peerId = ''
        let title = 'Saved Chat'
        let username: string | undefined
        let avatarUrl: string | undefined
        let peerType: 'user' | 'chat' | 'channel' = 'user'

        if (d.peer?._ === 'peerUser') {
          const rawId = d.peer.userId?.toString()
          peerId = rawId
          peerType = 'user'
          const user = userMap.get(rawId)
          if (user) {
            title = [user.firstName, user.lastName].filter(Boolean).join(' ') || user.username || 'User'
            username = user.username
            avatarUrl =
              this.avatarCache.get(`${accountId}_${rawId}`) ||
              this.thumbCache.get(`${accountId}_${rawId}`) ||
              extractStrippedThumb(user.photo)
          }
        } else if (d.peer?._ === 'peerChannel') {
          const rawId = d.peer.channelId?.toString()
          peerId = `-100${rawId}`
          peerType = 'channel'
          const channel = chatMap.get(rawId)
          if (channel) {
            title = channel.title || 'Channel'
            username = channel.username
            avatarUrl =
              this.avatarCache.get(`${accountId}_-100${rawId}`) ||
              this.avatarCache.get(`${accountId}_-${rawId}`) ||
              this.thumbCache.get(`${accountId}_${rawId}`) ||
              extractStrippedThumb(channel.photo)
          }
        } else if (d.peer?._ === 'peerChat') {
          const rawId = d.peer.chatId?.toString()
          peerId = `-${rawId}`
          peerType = 'chat'
          const chat = chatMap.get(rawId)
          if (chat) {
            title = chat.title || 'Group'
            avatarUrl =
              this.avatarCache.get(`${accountId}_-${rawId}`) ||
              this.thumbCache.get(`${accountId}_${rawId}`) ||
              extractStrippedThumb(chat.photo)
          }
        }

        const topMsgId = typeof d.topMessage === 'number' ? d.topMessage : Number(d.topMessage || 0)
        const topMsg = topMsgId ? msgMap.get(topMsgId) : undefined
        const lastMessageDate = topMsg?.date ? (topMsg.date < 1e11 ? topMsg.date * 1000 : topMsg.date) : undefined
        const lastMessageText = topMsg?.message || (topMsg?.media ? '[Media]' : undefined)

        items.push({
          id: peerId,
          title,
          username,
          avatarUrl,
          pinned: Boolean(d.pinned),
          unreadCount: d.unreadCount || 0,
          readInboxMaxId: typeof d.readInboxMaxId === 'number' ? d.readInboxMaxId : undefined,
          readOutboxMaxId: typeof d.readOutboxMaxId === 'number' ? d.readOutboxMaxId : undefined,
          unreadMark: Boolean(d.unreadMark),
          topMessage: d.topMessage ? d.topMessage.toString() : undefined,
          lastMessageText,
          lastMessageDate,
          date: lastMessageDate,
          peerType,
        })
      }

      return items
    } catch (err) {
      Logger.warn('[AccountManager] getSavedDialogs error:', err)
      return []
    }
  },

  async getSavedReactionTags(accountId: string): Promise<SavedReactionTagItem[]> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return []

    try {
      const res: any = await holder.client.call({
        _: 'messages.getSavedReactionTags',
        hash: toLong(0),
      })

      if (!res || !Array.isArray(res.tags)) return []

      return res.tags.map((t: any) => {
        let emoji = '⭐️'
        if (t.reaction?._ === 'reactionEmoji') {
          emoji = t.reaction.emoticon
        } else if (t.reaction?._ === 'reactionCustomEmoji') {
          emoji = '🔖'
        }
        return {
          emoji,
          title: t.title,
          count: t.count || 0,
        }
      })
    } catch (err) {
      Logger.warn('[AccountManager] getSavedReactionTags error:', err)
      return []
    }
  },
} satisfies ThisType<ManagerContext>
