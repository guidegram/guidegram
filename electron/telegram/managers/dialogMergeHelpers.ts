import fs from 'fs'
import path from 'path'
import { Logger } from '../logger'
import { swrCache } from '../../swrCache'
import { ClientHolder } from '../helpers/peerHelpers'
import { DialogItem } from '../types'
import { ManagerContext } from './managerContext'

export function mergeAuditDialogsIntoList(
  ctx: ManagerContext,
  accountId: string,
  holder: ClientHolder,
  dialogs: DialogItem[],
  seenIds: Set<string>,
  serverLeftIds: Set<string>,
  serverFetchedAll: boolean
): void {
  try {
    const audit = ctx.store.loadAccountAudit(accountId)
    const cachedDialogs = ctx.store.loadDialogsCache(accountId) || []
    for (const [cId, msgs] of Object.entries(audit)) {
      if (seenIds.has(cId)) continue
      const cleanCId = cId.replace(/^-100/, '').replace(/^-/, '')
      if (serverLeftIds.has(cId) || serverLeftIds.has(cleanCId)) continue

      const existingCached = cachedDialogs.find((d) => d.id === cId || d.id.replace(/^-100/, '').replace(/^-/, '') === cleanCId)
      if (cId.startsWith('-') && (!existingCached || serverFetchedAll)) {
        continue
      }
      seenIds.add(cId)
      const msgList = Object.values(msgs).sort((a, b) => (b.date - a.date) || (b.id - a.id))
      const topMsg = msgList[0]
      if (!topMsg) continue

      const isGroup = cId.startsWith('-') && !cId.startsWith('-100')
      const isChannel = cId.startsWith('-100')
      const isUser = !isGroup && !isChannel
      const isSelf = cId === accountId || cId === 'self' || cId === 'me' || Boolean(holder.info?.id && cId === holder.info.id.toString())

      const incomingMsg = msgList.find((m) => !m.isOutgoing && m.senderName && !m.senderName.startsWith('کاربر ') && !m.senderName.startsWith('User '))

      const contactName = ctx.getContactName(accountId, cId)
      let title = ''
      if (isSelf) {
        title = 'Saved Messages'
      } else if (contactName) {
        title = contactName
      } else if (existingCached?.title && !existingCached.title.startsWith('کاربر ') && !existingCached.title.startsWith('User ') && !existingCached.title.toLowerCase().startsWith('ershad')) {
        title = existingCached.title
      } else if (incomingMsg?.senderName) {
        title = incomingMsg.senderName
      } else if (topMsg && !topMsg.isOutgoing && topMsg.senderName) {
        title = topMsg.senderName
      } else {
        title = isUser ? `کاربر ${cId}` : (isGroup ? `گروه ${cId}` : `کانال ${cId}`)
      }

      const initials = isSelf ? '🔖' : title
        .split(' ')
        .map((n) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2)

      let avatarUrl: string | undefined = undefined
      if (!isSelf) {
        avatarUrl = ctx.avatarCache.get(`${accountId}_${cId}`) || ctx.avatarCache.get(`${accountId}_${cleanCId}`)
        if (!avatarUrl && existingCached?.avatarUrl) {
          avatarUrl = existingCached.avatarUrl
        }
        if (!avatarUrl) {
          const diskCand = path.join(ctx.avatarsDir, `avatar_${accountId}_${cId}.jpg`)
          if (fs.existsSync(diskCand)) {
            try {
              avatarUrl = `data:image/jpeg;base64,${fs.readFileSync(diskCand).toString('base64')}`
            } catch (_) {}
          }
        }
        if (!avatarUrl && incomingMsg?.senderAvatarUrl) {
          avatarUrl = incomingMsg.senderAvatarUrl
        }
      }

      let username: string | undefined = undefined
      if (!isSelf) {
        username = existingCached?.username || incomingMsg?.senderUsername || (topMsg && !topMsg.isOutgoing ? topMsg.senderUsername : undefined)
      }

      const isMuted = existingCached?.isMuted ?? (isChannel || isGroup)
      const fallbackDateMs = topMsg.date ? (topMsg.date < 1e11 ? topMsg.date * 1000 : topMsg.date) : 0

      dialogs.push({
        id: cId,
        accountId,
        title,
        unreadCount: 0,
        readInboxMaxId: topMsg.id,
        unreadMentionsCount: 0,
        isMuted,
        isUser,
        isGroup,
        isChannel,
        isBroadcast: isChannel,
        isBot: false,
        isPinned: false,
        isSavedMessages: isSelf,
        lastMessageText: topMsg.text || '',
        lastMessageDate: fallbackDateMs,
        lastMessageId: topMsg.id,
        lastMessageIsOutgoing: Boolean(topMsg.isOutgoing),
        avatarInitials: initials,
        avatarUrl,
        username,
        isContact: isSelf ? false : Boolean(contactName || ctx.isContactPeer(accountId, cId)),
      })
    }
  } catch (auditDialogErr) {
    Logger.warn('[AccountManager] Failed to merge audit dialogs:', auditDialogErr)
  }
}

export function persistAndMergeDialogsCache(
  ctx: ManagerContext,
  accountId: string,
  holder: ClientHolder,
  dialogs: DialogItem[],
  seenIds: Set<string>,
  serverLeftIds: Set<string>,
  serverFetchedAll: boolean
): void {
  try {
    const existingCached = ctx.store.loadDialogsCache(accountId) || []
    const mergedMap = new Map<string, DialogItem>()
    for (const cd of existingCached) {
      if (!cd.id) continue
      const bareCd = cd.id.replace(/^-100/, '').replace(/^-/, '')
      if (serverLeftIds.has(cd.id) || serverLeftIds.has(bareCd)) continue
      if (serverFetchedAll && (cd.isGroup || cd.isChannel || cd.id.startsWith('-')) && !seenIds.has(cd.id)) {
        continue
      }
      mergedMap.set(cd.id, cd)
    }
    for (const nd of dialogs) {
      if (nd.id) {
        const isSelf = nd.id === accountId || nd.id === 'self' || nd.id === 'me' || Boolean(holder.info?.id && nd.id === holder.info.id.toString())
        const prevItem = mergedMap.get(nd.id)
        let merged: DialogItem
        if (!prevItem) {
          merged = { ...nd }
        } else {
          const prevDate = (prevItem.lastMessageDate || 0) < 1e11 ? (prevItem.lastMessageDate || 0) * 1000 : (prevItem.lastMessageDate || 0)
          const newDate = (nd.lastMessageDate || 0) < 1e11 ? (nd.lastMessageDate || 0) * 1000 : (nd.lastMessageDate || 0)
          const isPrevNewer = prevDate > newDate || ((prevItem.lastMessageId || 0) > (nd.lastMessageId || 0))

          const contactName = ctx.getContactName(accountId, nd.id)
          const resolvedTitle = contactName || ((nd.title && !nd.title.startsWith('User ') && !nd.title.startsWith('کاربر ')) ? nd.title : (prevItem.title || nd.title))

          merged = {
            ...prevItem,
            ...nd,
            title: resolvedTitle,
            isContact: isSelf ? false : Boolean(contactName || nd.isContact || prevItem.isContact),
            lastMessageDate: Math.max(prevDate, newDate),
            lastMessageText: isPrevNewer ? (prevItem.lastMessageText || nd.lastMessageText) : (nd.lastMessageText || prevItem.lastMessageText),
            lastMessageEntities: isPrevNewer ? (prevItem.lastMessageEntities || nd.lastMessageEntities) : (nd.lastMessageEntities || prevItem.lastMessageEntities),
            lastMessageId: isPrevNewer ? (prevItem.lastMessageId || nd.lastMessageId) : (nd.lastMessageId || prevItem.lastMessageId),
            lastMessageIsOutgoing: isPrevNewer ? prevItem.lastMessageIsOutgoing : nd.lastMessageIsOutgoing,
            lastMessageRead: isPrevNewer ? prevItem.lastMessageRead : nd.lastMessageRead,
            lastMessageMediaType: isPrevNewer ? (prevItem.lastMessageMediaType || nd.lastMessageMediaType) : (nd.lastMessageMediaType || prevItem.lastMessageMediaType),
          }
        }
        if (isSelf) {
          merged.title = 'Saved Messages'
          merged.isSavedMessages = true
          merged.isContact = false
          merged.isUser = true
        }
        mergedMap.set(nd.id, merged)
      }
    }
    const fullCached = Array.from(mergedMap.values())
    ctx.store.saveDialogsCache(accountId, fullCached)
    swrCache.set(`${accountId}_dialogs`, fullCached, 30_000, 300_000)
  } catch (_) {
    ctx.store.saveDialogsCache(accountId, dialogs)
    swrCache.set(`${accountId}_dialogs`, dialogs, 30_000, 300_000)
  }
}
