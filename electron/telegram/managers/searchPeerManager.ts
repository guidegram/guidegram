import { Long } from '@mtcute/core'
import { Logger } from '../logger'
import { formatEntityName } from '../helpers/peerHelpers'
import { DialogItem } from '../types'
import { ManagerContext } from './managerContext'

export const searchPeerMethods = {
  async resolvePeer(accountId: string, target: string): Promise<DialogItem> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)

    const clean = target.replace(/^@/, '').trim()
    const isNumeric = /^-?\d+$/.test(clean)

    if (isNumeric) {
      const inputPeer = await this.resolveInputPeer(accountId, clean)
      if (inputPeer._ === 'inputPeerChannel') {
        const res: any = await holder.client.call({
          _: 'channels.getChannels',
          id: [{ _: 'inputChannel', channelId: inputPeer.channelId, accessHash: inputPeer.accessHash || Long.ZERO }],
        }).catch(() => null)
        const c = res?.chats?.[0]
        if (c) {
          const peerId = `-100${c.id}`
          if (c.accessHash) {
            this.peerAccessHashes.set(`${accountId}_${peerId}`, c.accessHash)
            this.peerAccessHashes.set(`${accountId}_-${c.id}`, c.accessHash)
            this.peerAccessHashes.set(`${accountId}_${c.id}`, c.accessHash)
            this.peerAccessHashes.set(`${accountId}_-100${c.id}`, c.accessHash)
          }
          return {
            id: peerId,
            accountId,
            title: c.title || 'Channel',
            unreadCount: 0,
            isUser: false,
            isGroup: !c.broadcast,
            isChannel: !!c.broadcast,
            isBot: false,
            isPinned: false,
            username: c.username,
          }
        }
      } else if (inputPeer._ === 'inputPeerUser') {
        const res: any = await holder.client.call({
          _: 'users.getUsers',
          id: [{ _: 'inputUser', userId: inputPeer.userId, accessHash: inputPeer.accessHash || Long.ZERO }],
        }).catch(() => null)
        const u = res?.[0] || res?.users?.[0]
        if (u) {
          const peerId = u.id.toString()
          if (u.accessHash) {
            this.peerAccessHashes.set(`${accountId}_${peerId}`, u.accessHash)
          }
          return {
            id: peerId,
            accountId,
            title: formatEntityName(u),
            unreadCount: 0,
            isUser: true,
            isGroup: false,
            isChannel: false,
            isBot: !!u.bot,
            isPinned: false,
            username: u.username,
          }
        }
      }

      const snapshot = this.activityTrackerService.getUserSnapshot(accountId, clean)
      if (snapshot) {
        return {
          id: clean,
          accountId,
          title: snapshot.name || 'User',
          unreadCount: 0,
          isUser: true,
          isGroup: false,
          isChannel: false,
          isBot: false,
          isPinned: false,
          username: snapshot.username,
          avatarUrl: snapshot.avatarUrl,
        }
      }
    }

    const res: any = await holder.client.call({
      _: 'contacts.resolveUsername',
      username: clean,
    })

    const peer = res.peer
    const isChan = peer._ === 'peerChannel'
    const peerId =
      peer._ === 'peerUser'
        ? peer.userId.toString()
        : isChan
        ? `-100${peer.channelId}`
        : `-${peer.chatId}`

    const user = res.users?.[0]
    const chat = res.chats?.[0]
    const entity = user || chat
    const title = formatEntityName(entity, clean)

    if (chat?.accessHash) {
      this.peerAccessHashes.set(`${accountId}_${peerId}`, chat.accessHash)
      this.peerAccessHashes.set(`${accountId}_-${chat.id}`, chat.accessHash)
      this.peerAccessHashes.set(`${accountId}_-100${chat.id}`, chat.accessHash)
      this.peerAccessHashes.set(`${accountId}_${chat.id}`, chat.accessHash)
    }
    if (user?.accessHash) {
      this.peerAccessHashes.set(`${accountId}_${user.id}`, user.accessHash)
    }

    return {
      id: peerId,
      accountId,
      title,
      unreadCount: 0,
      isUser: peer._ === 'peerUser',
      isGroup: peer._ === 'peerChat' || (chat && !chat.broadcast),
      isChannel: peer._ === 'peerChannel' && !!chat?.broadcast,
      isBot: !!user?.bot,
      isPinned: false,
    }
  },

  async searchPublicPeers(accountId: string, query: string): Promise<DialogItem[]> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)

    try {
      const res: any = await holder.client.call({
        _: 'contacts.search',
        q: query,
        limit: 30,
      })

      const chats = res.chats || []
      const users = res.users || []

      const chatMap = new Map<string, any>()
      const userMap = new Map<string, any>()

      for (const c of chats) {
        const isChan = Boolean(c.broadcast || c.megagroup || c.gigagroup || c._ === 'channel')
        const peerId = isChan ? `-100${c.id}` : `-${c.id}`
        chatMap.set(String(c.id), c)
        chatMap.set(peerId, c)
        chatMap.set(`-${c.id}`, c)
        chatMap.set(`-100${c.id}`, c)

        if (c.accessHash) {
          this.peerAccessHashes.set(`${accountId}_${peerId}`, c.accessHash)
          this.peerAccessHashes.set(`${accountId}_-${c.id}`, c.accessHash)
          this.peerAccessHashes.set(`${accountId}_-100${c.id}`, c.accessHash)
          this.peerAccessHashes.set(`${accountId}_${c.id}`, c.accessHash)
        }
      }

      for (const u of users) {
        userMap.set(String(u.id), u)
        if (u.accessHash) {
          this.peerAccessHashes.set(`${accountId}_${u.id}`, u.accessHash)
        }
      }

      const convertPeerToDialogItem = (p: any, isMyPeer: boolean): DialogItem | null => {
        let entityId = ''
        let isUser = false
        let isChannel = false
        let isGroup = false
        let entity: any = null

        if (p._ === 'peerUser' || p.userId) {
          entityId = String(p.userId || p.id)
          entity = userMap.get(entityId)
          isUser = true
        } else if (p._ === 'peerChannel' || p.channelId) {
          entityId = String(p.channelId || p.id)
          entity = chatMap.get(entityId)
          isChannel = Boolean(entity?.broadcast)
          isGroup = !isChannel
        } else if (p._ === 'peerChat' || p.chatId) {
          entityId = String(p.chatId || p.id)
          entity = chatMap.get(entityId)
          isGroup = true
        }

        if (!entity) return null

        const isChan = isChannel || Boolean(entity.broadcast || entity.megagroup || entity.gigagroup || entity._ === 'channel')
        const peerId = isUser ? entityId : (isChan ? `-100${entity.id}` : `-${entity.id}`)

        return {
          id: peerId,
          accountId,
          title: isUser ? formatEntityName(entity) : (entity.title || 'Chat'),
          unreadCount: 0,
          isUser,
          isGroup: !isUser && !isChan,
          isChannel: !isUser && isChan,
          isBot: isUser && !!entity.bot,
          isPinned: false,
          username: entity.username,
          accessHash: entity.accessHash ? entity.accessHash.toString() : undefined,
          isMyPeer,
        }
      }

      const items: DialogItem[] = []
      const seenIds = new Set<string>()

      for (const p of res.my_results || []) {
        const item = convertPeerToDialogItem(p, true)
        if (item && !seenIds.has(item.id)) {
          seenIds.add(item.id)
          items.push(item)
        }
      }

      for (const p of res.results || []) {
        const item = convertPeerToDialogItem(p, false)
        if (item && !seenIds.has(item.id)) {
          seenIds.add(item.id)
          items.push(item)
        }
      }

      if (items.length === 0) {
        for (const c of chats) {
          const isChan = Boolean(c.broadcast || c.megagroup || c.gigagroup || c._ === 'channel')
          const peerId = isChan ? `-100${c.id}` : `-${c.id}`
          if (!seenIds.has(peerId)) {
            seenIds.add(peerId)
            items.push({
              id: peerId,
              accountId,
              title: c.title || 'Channel',
              unreadCount: 0,
              isUser: false,
              isGroup: !c.broadcast,
              isChannel: !!c.broadcast,
              isBot: false,
              isPinned: false,
              username: c.username,
              accessHash: c.accessHash ? c.accessHash.toString() : undefined,
              isMyPeer: false,
            })
          }
        }
        for (const u of users) {
          const peerId = u.id.toString()
          if (!seenIds.has(peerId)) {
            seenIds.add(peerId)
            items.push({
              id: peerId,
              accountId,
              title: formatEntityName(u),
              unreadCount: 0,
              isUser: true,
              isGroup: false,
              isChannel: false,
              isBot: !!u.bot,
              isPinned: false,
              username: u.username,
              accessHash: u.accessHash ? u.accessHash.toString() : undefined,
              isMyPeer: false,
            })
          }
        }
      }

      return items
    } catch (err) {
      Logger.error('[AccountManager] searchPublicPeers error:', err)
      return []
    }
  },
} satisfies ThisType<ManagerContext>
