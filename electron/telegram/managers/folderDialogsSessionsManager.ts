import { DialogItem, ActiveSessionItem, TranslatedTextResult } from '../types'
import { formatEntityName, toLong, toRawPeer } from '../helpers/peerHelpers'
import { strippedThumbToDataUrl } from '../helpers/mediaHelpers'
import { Logger } from '../logger'
import { ManagerContext } from './managerContext'

export const folderDialogsSessionsMethods = {
  async getFolderPeerDialogs(accountId: string, peerIds: string[]): Promise<DialogItem[]> {
    if (!peerIds || peerIds.length === 0) return []
    const holder = this.clients.get(accountId)
    if (!holder?.client) return []

    const cleanList = Array.from(new Set(peerIds.map((p) => String(p).trim()).filter(Boolean)))
    const result: DialogItem[] = []
    const missing: string[] = []

    const cachedDialogs = this.store.loadDialogsCache(accountId) || []
    const cachedMap = new Map<string, DialogItem>()
    for (const cd of cachedDialogs) {
      if (cd.id) {
        cachedMap.set(cd.id, cd)
        const clean = cd.id.replace(/^-100/, '').replace(/^-/, '')
        cachedMap.set(clean, cd)
      }
    }

    for (const pid of cleanList) {
      const clean = pid.replace(/^-100/, '').replace(/^-/, '')
      const found = cachedMap.get(pid) || cachedMap.get(clean)
      if (found) {
        result.push(found)
      } else {
        missing.push(pid)
      }
    }

    if (missing.length === 0) {
      return result
    }

    const inputDialogPeers: any[] = []
    for (const pid of missing) {
      try {
        const ip = await this.resolveInputPeer(accountId, pid)
        if (ip) {
          inputDialogPeers.push({ _: 'inputDialogPeer', peer: ip })
        }
      } catch (_) {}
    }

    if (inputDialogPeers.length > 0) {
      try {
        const res: any = await holder.client.call({
          _: 'messages.getPeerDialogs',
          peers: inputDialogPeers,
        })

        const rawUsers = res?.users || []
        const rawChats = res?.chats || []
        const rawMessages = res?.messages || []

        const msgMap = new Map<string, any>()
        for (const m of rawMessages) {
          const mPeerId = m.peerId?.userId ?? m.peerId?.channelId ?? m.peerId?.chatId ?? m.fromId?.userId ?? ''
          if (mPeerId) {
            const sId = mPeerId.toString()
            if (!msgMap.has(sId) || m.id > msgMap.get(sId).id) {
              msgMap.set(sId, m)
            }
          }
        }

        // Parse users
        for (const u of rawUsers) {
          if (!u || u._ === 'userEmpty') continue
          const uId = u.id.toString()
          const isBot = Boolean(u.bot)
          const fullName = formatEntityName(u, isBot ? 'Bot' : 'User')
          const lastMsg = msgMap.get(uId)
          
          let avatarUrl: string | undefined = undefined
          if (u.photo && u.photo._ !== 'userProfilePhotoEmpty') {
            const stripped = (u.photo as any).strippedThumb || (u.photo as any)?.raw?.strippedThumb
            if (stripped) {
              avatarUrl = strippedThumbToDataUrl(stripped) || undefined
            }
          }

          const dialogItem: DialogItem = {
            id: uId,
            accountId,
            title: fullName,
            unreadCount: 0,
            isUser: true,
            isGroup: false,
            isChannel: false,
            isBroadcast: false,
            isBot,
            isPinned: false,
            lastMessageText: lastMsg?.message || '',
            lastMessageDate: lastMsg?.date ? lastMsg.date * 1000 : 0,
            lastMessageId: lastMsg?.id,
            avatarInitials: fullName.slice(0, 2).toUpperCase(),
            avatarUrl,
            username: u.username,
            isPremium: Boolean(u.premium),
            isContact: Boolean(u.contact || this.isContactPeer(accountId, uId)),
          }
          result.push(dialogItem)
          cachedDialogs.push(dialogItem)
        }

        // Parse chats & channels
        for (const c of rawChats) {
          if (!c || c._ === 'chatEmpty' || c._ === 'channelEmpty') continue
          const isChannel = c._ === 'channel'
          const isBroadcast = isChannel && Boolean(c.broadcast)
          const isGroup = !isBroadcast
          const peerId = isChannel ? `-100${c.id}` : `-${c.id}`
          const title = formatEntityName(c, 'Chat')
          const lastMsg = msgMap.get(c.id.toString()) || msgMap.get(peerId)

          let avatarUrl: string | undefined = undefined
          if (c.photo && c.photo._ !== 'chatPhotoEmpty') {
            const stripped = (c.photo as any).strippedThumb || (c.photo as any)?.raw?.strippedThumb
            if (stripped) {
              avatarUrl = strippedThumbToDataUrl(stripped) || undefined
            }
          }

          const dialogItem: DialogItem = {
            id: peerId,
            accountId,
            title,
            unreadCount: 0,
            isUser: false,
            isGroup,
            isChannel,
            isBroadcast,
            isBot: false,
            isPinned: false,
            lastMessageText: lastMsg?.message || '',
            lastMessageDate: lastMsg?.date ? lastMsg.date * 1000 : 0,
            lastMessageId: lastMsg?.id,
            avatarInitials: title.slice(0, 2).toUpperCase(),
            avatarUrl,
            username: c.username,
          }
          result.push(dialogItem)
          cachedDialogs.push(dialogItem)
        }

        this.store.saveDialogsCache(accountId, cachedDialogs)
      } catch (err) {
        Logger.warn('[AccountManager] getFolderPeerDialogs MTProto fetch error:', err)
      }
    }

    return result
  },

  async getActiveSessions(accountId: string): Promise<ActiveSessionItem[]> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return []

    try {
      const res: any = await holder.client.call({ _: 'account.getAuthorizations' })
      return (res.authorizations || []).map((a: any) => ({
        hash: a.hash?.toString() || '',
        deviceModel: a.deviceModel || 'Unknown',
        platform: a.platform || 'Unknown',
        systemVersion: a.systemVersion || '',
        appName: a.appName || 'Telegram App',
        appVersion: a.appVersion || '',
        dateActive: a.dateActive || 0,
        dateCreated: a.dateCreated || 0,
        ip: a.ip || '',
        country: a.country || '',
        region: a.region || '',
        isCurrent: a.current || false,
      }))
    } catch (_) {
      return []
    }
  },

  async terminateSession(accountId: string, hash: string): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false

    try {
      await holder.client.call({
        _: 'account.resetAuthorization',
        hash: toLong(hash),
      })
      return true
    } catch (_) {
      return false
    }
  },

  async translateMessage(
    accountId: string,
    chatId: string,
    messageId: number,
    toLang: string
  ): Promise<TranslatedTextResult> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account  is not connected.`)

    const inputPeer = toRawPeer(chatId)
    const res: any = await holder.client.call({
      _: 'messages.translateText',
      peer: inputPeer,
      id: [messageId],
      toLang,
    })

    const text = res.result?.[0]?.text || ''
    return { text, toLang }
  },
} satisfies ThisType<ManagerContext>
