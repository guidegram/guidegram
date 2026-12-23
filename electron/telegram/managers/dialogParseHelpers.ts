import fs from 'fs'
import path from 'path'
import { ClientHolder, extractUserStatus, formatEntityName } from '../helpers/peerHelpers'
import { strippedThumbToDataUrl } from '../helpers/mediaHelpers'
import { parseMtprotoEntities } from '../helpers/entityRichHelpers'
import { DialogItem, DraftItem, UserStatusInfo } from '../types'
import { ManagerContext } from './managerContext'
import { parseDialogLastMessage } from './dialogLastMessageHelper'

export function parseServerDialogItem(
  ctx: ManagerContext,
  accountId: string,
  holder: ClientHolder,
  d: any
): DialogItem {
  const peer = d.peer as any
  const peerId = peer.id.toString()

  const rawAccessHash = (peer.raw as any)?.accessHash || (peer.inputPeer as any)?.accessHash || (peer as any).accessHash
  if (rawAccessHash) {
    ctx.setPeerAccessHash(accountId, peerId, rawAccessHash)
  }

  if (peer.photo?.small) {
    ctx.peerPhotos.set(`${accountId}_${peerId}`, peer.photo.small)
  }
  if (peer.photo?.big) {
    ctx.peerBigPhotos.set(`${accountId}_${peerId}`, peer.photo.big)
  }

  const currentPhotoId = (
    peer.photo?.photoId?.toString?.() ||
    (peer.photo as any)?.photoId?.toString?.() ||
    (peer.photo as any)?.photo_id?.toString?.() ||
    peer.photo?.id?.toString?.() ||
    (peer.photo?.raw as any)?.photoId?.toString?.() ||
    (peer.photo?.raw as any)?.photo_id?.toString?.() ||
    (peer.raw?.photo as any)?.photoId?.toString?.() ||
    (peer.raw?.photo as any)?.photo_id?.toString?.() ||
    ''
  )
  const hasPhoto = Boolean(peer.photo && peer.photo._ !== 'userProfilePhotoEmpty' && peer.photo._ !== 'chatPhotoEmpty')

  let avatarUrl: string | undefined = undefined
  const avatarCacheKey = `${accountId}_${peerId}`
  const cleanId = peerId.replace(/^-100/, '').replace(/^-/, '')
  const diskCandidates = [
    path.join(ctx.avatarsDir, `avatar_${accountId}_${peerId}.jpg`),
    path.join(ctx.avatarsDir, `avatar_${accountId}_-100${cleanId}.jpg`),
    path.join(ctx.avatarsDir, `avatar_${accountId}_${cleanId}.jpg`),
  ]

  if (!hasPhoto) {
    ctx.avatarCache.delete(avatarCacheKey)
    ctx.avatarCache.delete(`${avatarCacheKey}_big`)
    for (const cand of diskCandidates) {
      try { if (fs.existsSync(cand)) fs.unlinkSync(cand) } catch (_) {}
    }
    if (ctx.peerPhotoIds.has(avatarCacheKey)) {
      ctx.peerPhotoIds.delete(avatarCacheKey)
      ctx.savePhotoIdsDebounced()
    }
  } else if (currentPhotoId) {
    const prevPhotoId = ctx.peerPhotoIds.get(avatarCacheKey)
    const diskExists = diskCandidates.some((c) => fs.existsSync(c))

    if (prevPhotoId && prevPhotoId !== currentPhotoId) {
      ctx.avatarCache.delete(avatarCacheKey)
      ctx.avatarCache.delete(`${avatarCacheKey}_big`)
      for (const cand of diskCandidates) {
        try { if (fs.existsSync(cand)) fs.unlinkSync(cand) } catch (_) {}
      }
      ctx.getProfilePhoto(accountId, peerId, false, true).catch(() => {})
      ctx.getProfilePhoto(accountId, peerId, true, true).catch(() => {})
    } else if (!prevPhotoId && diskExists) {
      ctx.getProfilePhoto(accountId, peerId, false, true).catch(() => {})
    }
    ctx.peerPhotoIds.set(avatarCacheKey, currentPhotoId)
    ctx.savePhotoIdsDebounced()
  }

  if (hasPhoto) {
    if (ctx.avatarCache.has(avatarCacheKey)) {
      avatarUrl = ctx.avatarCache.get(avatarCacheKey)
    } else {
      for (const cand of diskCandidates) {
        if (fs.existsSync(cand)) {
          try {
            const stat = fs.statSync(cand)
            if (stat.size > 500) {
              const fileData = fs.readFileSync(cand)
              avatarUrl = `data:image/jpeg;base64,${fileData.toString('base64')}`
              ctx.avatarCache.set(avatarCacheKey, avatarUrl)
              break
            }
          } catch (_) {}
        }
      }
    }
    if (!avatarUrl) {
      if (peer.photo?.thumb) {
        try {
          avatarUrl = `data:image/jpeg;base64,${Buffer.from(peer.photo.thumb).toString('base64')}`
        } catch (_) {}
      } else if (peer.photo?.raw?.strippedThumb) {
        const thumb = strippedThumbToDataUrl(peer.photo.raw.strippedThumb)
        if (thumb) avatarUrl = thumb
      } else if ((peer.photo as any)?.strippedThumb) {
        const thumb = strippedThumbToDataUrl((peer.photo as any).strippedThumb)
        if (thumb) avatarUrl = thumb
      }
    }
  }

  const isUser = peer._ === 'user' || typeof peer.firstName === 'string'
  const isSelf = Boolean(
    (peer as any).self ||
    (peer as any).isSelf ||
    peerId === accountId ||
    (holder.info?.id && peerId === holder.info.id.toString())
  )
  const isBot = Boolean(peer.isBot)
  const isMonoforum =
    peer.chatType === 'monoforum' ||
    Boolean((peer as any).raw?.monoforum) ||
    Boolean((peer as any).monoforum)
  const rawLinkedMono =
    (peer as any).monoforumLinkedChatId ??
    (peer as any).raw?.linkedMonoforumId ??
    (peer as any).raw?.linked_monoforum_id
  const linkedMonoforumId = rawLinkedMono ? `-100${Math.abs(Number(rawLinkedMono))}` : undefined
  const broadcastMessagesAllowed = Boolean(
    (peer as any).raw?.broadcastMessagesAllowed ||
    (peer as any).broadcastMessagesAllowed
  )
  if (isMonoforum) {
    ctx.markKnownMonoforum(accountId, peerId)
  }
  const isGroup = peer.chatType === 'group' || peer.chatType === 'supergroup' || Boolean(peer.isGroup)
  const isChannel = peer.chatType === 'channel' || isMonoforum || (Boolean(peer.isChannel) && !peer.isGroup)
  const isBroadcast = isChannel && !isGroup && !isMonoforum

  const isCreator = Boolean((peer as any).creator || (peer as any).isCreator)
  const peerAdminRights = (peer as any).adminRights || (peer as any).admin_rights
  const isAdmin = isCreator || Boolean(peerAdminRights)
  const canSendMessages = isUser || isSelf
    ? true
    : isMonoforum
      ? (isCreator || Boolean(peerAdminRights?.manageDirectMessages || (peerAdminRights as any)?.manage_direct_messages) || !(peer as any).defaultBannedRights?.sendMessages)
      : isBroadcast
        ? (isCreator || Boolean(peerAdminRights?.postMessages || (peerAdminRights as any)?.post_messages))
        : (isCreator || Boolean(peerAdminRights) || !(peer as any).defaultBannedRights?.sendMessages)

  const contactName = ctx.getContactName(accountId, peerId)
  let title = formatEntityName(peer, 'Unknown Chat')
  if (contactName && (!title || title === 'Unknown Chat' || title.startsWith('User ') || title.startsWith('کاربر '))) {
    title = contactName
  }
  const readInboxMaxId = (d as any).lastReadIngoing ?? (d as any).readInboxMaxId ?? (d.raw as any)?.readInboxMaxId ?? (d.raw as any)?.read_inbox_max_id ?? 0
  const readOutboxMaxId = (d as any).lastReadOutgoing ?? (d as any).readOutboxMaxId ?? (d.raw as any)?.readOutboxMaxId ?? (d.raw as any)?.read_outbox_max_id ?? 0
  if (readOutboxMaxId > 0) {
    ctx.readOutboxMaxIds.set(`${accountId}_${peerId}`, readOutboxMaxId)
  }
  const unreadMentionsCount = d.unreadMentionsCount || 0
  const isPinned = Boolean(d.isPinned)

  const rawNotify = (d.raw as any)?.notifySettings || (d.raw as any)?.notify_settings
  const peerType: 'user' | 'group' | 'channel' = isBroadcast ? 'channel' : (isGroup ? 'group' : 'user')
  const isMuted = ctx.isNotifySettingsMuted(rawNotify, peerType, accountId, d.isMuted)

  ctx.setPeerNotify(accountId, peerId, isMuted)

  const lastMsg = parseDialogLastMessage(ctx, accountId, holder, peerId, d, readOutboxMaxId)

  const isManuallyUnread = Boolean((d.raw as any)?.unreadMark)
  const unreadCount = isSelf
    ? 0
    : (isManuallyUnread
      ? Math.max(1, d.unreadCount || 1)
      : (lastMsg.lastMessageIsOutgoing ? 0 : (d.unreadCount || 0)))

  const initials = title
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)

  let draft: DraftItem | undefined = undefined
  const rawDraft = (d.raw as any)?.draft || (d as any).draft
  if (rawDraft && rawDraft._ === 'draftMessage' && rawDraft.message) {
    draft = {
      text: rawDraft.message,
      date: rawDraft.date ? rawDraft.date * 1000 : undefined,
      replyToMsgId: rawDraft.replyTo?.replyToMsgId || rawDraft.replyToMsgId,
      entities: rawDraft.entities ? parseMtprotoEntities(rawDraft.entities) : undefined,
    }
  }

  let userStatus: UserStatusInfo | undefined = undefined
  if (isUser && !isBot && !isSelf && peerId !== accountId) {
    const rawStatus = (peer as any).raw?.status || (peer as any).status
    if (rawStatus) {
      userStatus = extractUserStatus(rawStatus, false)
      try {
        ctx.activityTrackerService.recordUserStatus(accountId, peerId, rawStatus, {
          title,
          avatarUrl,
          username: peer.username,
        })
      } catch (_) {}
    }
    try {
      ctx.activityTrackerService.inspectUserSnapshot(accountId, peer, undefined, {
        isMutual: Boolean(peer.isMutualContact || (peer as any).raw?.mutualContact || (peer as any).mutualContact),
        isContact: Boolean(peer.isContact || (peer as any).raw?.contact || (peer as any).contact),
      }, { avatarUrl })
    } catch (_) {}
  }

  return {
    id: peerId,
    accountId,
    title: isSelf ? 'Saved Messages' : title,
    unreadCount,
    readInboxMaxId,
    readOutboxMaxId,
    unreadMentionsCount,
    isMuted,
    isUser,
    isGroup,
    isChannel,
    isBroadcast,
    isBot,
    isPinned,
    isSavedMessages: isSelf,
    canSendMessages,
    isCreator,
    isAdmin,
    ...lastMsg,
    avatarInitials: initials,
    avatarUrl,
    photoId: currentPhotoId || undefined,
    username: (peer as any).username,
    customEmojiStatusId:
      (peer as any).emojiStatus?.emoji?.toString() ||
      (peer as any).emojiStatus?.raw?.documentId?.toString() ||
      (peer as any).raw?.emojiStatus?.documentId?.toString() ||
      (peer as any).emojiStatus?.documentId?.toString() ||
      undefined,
    isPremium: Boolean((peer as any).isPremium),
    isForum: (peer as any).isForum,
    isMonoforum: isMonoforum || undefined,
    linkedMonoforumId,
    broadcastMessagesAllowed: broadcastMessagesAllowed || undefined,
    isSponsored: Boolean((d as any).isSponsored || (d as any).sponsored || (peer as any).isSponsored),
    isSponsorChannel: Boolean((d as any).isSponsored || (d as any).sponsored || (peer as any).isSponsored),
    accessHash: rawAccessHash ? rawAccessHash.toString() : undefined,
    draft,
    userStatus,
    isContact: Boolean(peer.isContact || (peer as any).raw?.contact || (peer as any).contact || ctx.isContactPeer(accountId, peerId)),
    isMutualContact: Boolean(peer.isMutualContact || (peer as any).raw?.mutualContact || (peer as any).mutualContact),
  }
}
