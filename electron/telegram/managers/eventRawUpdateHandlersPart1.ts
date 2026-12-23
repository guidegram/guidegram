import { swrCache } from '../../swrCache'
import { extractUserStatus } from '../helpers/peerHelpers'
import { ManagerContext } from './managerContext'

export function isRawPeerMatch(dId: string, pId: string): boolean {
  if (dId === pId) return true
  const cleanD = dId.replace(/^-100/, '').replace(/^-/, '')
  const cleanP = pId.replace(/^-100/, '').replace(/^-/, '')
  return cleanD === cleanP
}

export function extractRawUpdatePeerId(update: any): string {
  const peer = update.peer?.peer || update.peer
  if (peer) {
    if (peer.userId !== undefined || peer.user_id !== undefined) return (peer.userId ?? peer.user_id).toString()
    if (peer.chatId !== undefined || peer.chat_id !== undefined) return `-${peer.chatId ?? peer.chat_id}`
    if (peer.channelId !== undefined || peer.channel_id !== undefined) {
      const chStr = (peer.channelId ?? peer.channel_id).toString()
      return chStr.startsWith('-100') ? chStr : chStr.startsWith('-') ? `-100${chStr.slice(1)}` : `-100${chStr}`
    }
    if (peer.id !== undefined) return peer.id.toString()
  } else if (update.channelId !== undefined || update.channel_id !== undefined) {
    const chStr = (update.channelId ?? update.channel_id).toString()
    return chStr.startsWith('-100') ? chStr : chStr.startsWith('-') ? `-100${chStr.slice(1)}` : `-100${chStr}`
  } else if (update.chatId !== undefined || update.chat_id !== undefined) {
    const cid = (update.chatId ?? update.chat_id).toString()
    return cid.startsWith('-') ? cid : `-${cid}`
  }
  return ''
}

export function handleNotifyAndReadRawUpdate(ctx: ManagerContext, accountId: string, update: any): boolean {
  if (update._ === 'updateUserStatus') {
    const userId = (update.userId ?? update.user_id)?.toString()
    if (userId && update.status) {
      const userStatus = extractUserStatus(update.status, false)
      ctx.onEventCallback?.('telegram:user-status', { accountId, userId, userStatus })
    }
    if (userId && userId !== accountId) {
      ctx.activityTrackerService.recordUserStatus(accountId, userId, update.status)
      const parsed = ctx.activityTrackerService.parseUserStatusType(update.status)
      if (parsed.status === 'online' && ctx.store.getConfig().profileAuditScanOnOnline !== false) {
        ctx.enqueueUserForAudit(accountId, userId)
      }
    }
    return true
  }

  if (update._ === 'updateNotifySettings') {
    const rawNotify = update.notifySettings || update.notify_settings
    const scopeType = update.peer?._
    if (
      rawNotify &&
      (scopeType === 'notifyUsers' ||
        scopeType === 'inputNotifyUsers' ||
        scopeType === 'notifyChats' ||
        scopeType === 'inputNotifyChats' ||
        scopeType === 'notifyBroadcasts' ||
        scopeType === 'inputNotifyBroadcasts')
    ) {
      const parsed = ctx.parseNotifyMuted(rawNotify)
      if (parsed !== null) {
        const prev = ctx.globalNotifyDefaults.get(accountId) || { users: false, chats: false, broadcasts: true }
        if (scopeType === 'notifyUsers' || scopeType === 'inputNotifyUsers') prev.users = parsed
        else if (scopeType === 'notifyChats' || scopeType === 'inputNotifyChats') prev.chats = parsed
        else prev.broadcasts = parsed
        ctx.globalNotifyDefaults.set(accountId, prev)
        ctx.scheduleSaveNotifySettings(accountId)
      }
    }
    const peerId = extractRawUpdatePeerId({ peer: update.peer })
    if (peerId && rawNotify) {
      const isBroadcastChannel = peerId.startsWith('-100')
      const peerType: 'user' | 'group' | 'channel' = isBroadcastChannel ? 'channel' : peerId.startsWith('-') ? 'group' : 'user'
      const isMuted = ctx.isNotifySettingsMuted(rawNotify, peerType, accountId)
      ctx.setPeerNotify(accountId, peerId, isMuted, true)

      try {
        const cached = ctx.store.loadDialogsCache(accountId)
        if (cached && cached.length > 0) {
          const next = cached.map((d) => (isRawPeerMatch(d.id, peerId) ? { ...d, isMuted } : d))
          ctx.store.saveDialogsCache(accountId, next)
        }
      } catch (_) {}

      ctx.onEventCallback?.('telegram:dialog-mute-updated', { accountId, chatId: peerId, isMuted })
    }
    return true
  }

  if (
    update._ === 'updateReadHistoryInbox' ||
    update._ === 'updateReadChannelInbox' ||
    update._ === 'updateDialogUnreadMark' ||
    update._ === 'updateChannelReadMarkup'
  ) {
    const peerId = extractRawUpdatePeerId(update)
    if (peerId) {
      const maxId = update.maxId ?? update.max_id ?? 0
      const stillUnreadCount =
        update._ === 'updateDialogUnreadMark'
          ? update.unread
            ? 1
            : 0
          : (update.stillUnreadCount ?? update.still_unread_count ?? 0)

      ctx.onEventCallback?.('telegram:read-history', { accountId, chatId: peerId, maxId, stillUnreadCount })
      try {
        const cached = ctx.store.loadDialogsCache(accountId)
        if (cached && cached.length > 0) {
          let changed = false
          const next = cached.map((d) => {
            if (isRawPeerMatch(d.id, peerId)) {
              const nextCount = typeof stillUnreadCount === 'number' ? stillUnreadCount : 0
              if (d.unreadCount !== nextCount) {
                changed = true
                return {
                  ...d,
                  unreadCount: nextCount,
                  readInboxMaxId: maxId ? Math.max(d.readInboxMaxId || 0, maxId) : d.readInboxMaxId,
                }
              }
            }
            return d
          })
          if (changed) {
            ctx.store.saveDialogsCache(accountId, next)
            swrCache.set(`${accountId}_dialogs`, next, 30_000, 300_000)
          }
        }
      } catch (_) {}
    }
    return true
  }

  if (update._ === 'updateReadHistoryOutbox' || update._ === 'updateReadChannelOutbox') {
    const peerId = extractRawUpdatePeerId(update)
    if (peerId) {
      const maxId = update.maxId ?? update.max_id ?? 0
      ctx.readOutboxMaxIds.set(`${accountId}_${peerId}`, maxId)
      ctx.onEventCallback?.('telegram:read-outbox', { accountId, chatId: peerId, maxId })
      try {
        const cached = ctx.store.loadDialogsCache(accountId)
        if (cached && cached.length > 0) {
          let changed = false
          const next = cached.map((d) => {
            if (isRawPeerMatch(d.id, peerId)) {
              changed = true
              return {
                ...d,
                readOutboxMaxId: Math.max(d.readOutboxMaxId || 0, maxId || 0),
                lastMessageRead: d.lastMessageId ? d.lastMessageId <= (maxId || 0) : true,
              }
            }
            return d
          })
          if (changed) ctx.store.saveDialogsCache(accountId, next)
        }
      } catch (_) {}
    }
    return true
  }

  return false
}
