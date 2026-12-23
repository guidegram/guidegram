import { ClientHolder } from '../helpers/peerHelpers'
import { toLong } from '../helpers/peerHelpers'
import { ChatDetails } from '../types'
import { ManagerContext } from './managerContext'

export async function resolveGroupCallSummary(holder: ClientHolder, rawCall: any) {
  let hasGroupCall = false
  let groupCallId: string | undefined
  let groupCallAccessHash: string | undefined
  let groupCallParticipantsCount: number | undefined

  if (rawCall && (rawCall._ === 'inputGroupCall' || rawCall.id)) {
    groupCallId = rawCall.id?.toString()
    groupCallAccessHash = rawCall.accessHash?.toString()
    try {
      const callRes: any = await holder.client!.call({
        _: 'phone.getGroupCall',
        call: { _: 'inputGroupCall', id: toLong(rawCall.id), accessHash: toLong(rawCall.accessHash) },
        limit: 1,
      })
      if (callRes?.call?._ === 'groupCall') {
        const c = callRes.call
        const isScheduled = Boolean(c.scheduleDate && !c.recordStartDate && Number(c.participantsCount || 0) === 0)
        if (!isScheduled && Number(c.participantsCount || 0) > 0) {
          hasGroupCall = true
          groupCallParticipantsCount = Number(c.participantsCount || 0)
        }
      }
    } catch (_) {
      hasGroupCall = false
    }
  }
  return { hasGroupCall, groupCallId, groupCallAccessHash, groupCallParticipantsCount }
}

export function parseReactionsAvailability(chatReactions: any) {
  let availableReactions: string[] | undefined = undefined
  let canReactWithStars = true
  if (chatReactions) {
    if (chatReactions._ === 'chatReactionsNone' || chatReactions.className === 'ChatReactionsNone') {
      availableReactions = []
      canReactWithStars = false
    } else if (chatReactions.reactions && Array.isArray(chatReactions.reactions)) {
      availableReactions = []
      for (const r of chatReactions.reactions) {
        if (r.emoticon) availableReactions.push(r.emoticon)
      }
    }
    if (chatReactions.allowCustom !== undefined) canReactWithStars = true
  }
  return { availableReactions, canReactWithStars }
}

export async function fetchChannelChatDetails(
  ctx: ManagerContext,
  accountId: string,
  chatId: string,
  holder: ClientHolder,
  inputPeer: any
): Promise<ChatDetails> {
  const res: any = await holder.client!.call({
    _: 'channels.getFullChannel',
    channel: { _: 'inputChannel', channelId: inputPeer.channelId, accessHash: inputPeer.accessHash },
  })
  const targetChannelId = inputPeer.channelId?.toString()
  const c = (res.chats || []).find((x: any) => {
    const xId = x.id?.toString()
    return xId === targetChannelId || (xId && targetChannelId && (xId.endsWith(targetChannelId) || targetChannelId.endsWith(xId)))
  }) || res.chats?.[0]

  const { availableReactions, canReactWithStars } = parseReactionsAvailability(res.fullChat?.availableReactions)
  const rawNotify = res.fullChat?.notifySettings || res.fullChat?.notify_settings || res.fullChat?.notificationsSettings || (res.fullChat as any)?.fullChat?.notifySettings
  let isMuted = false
  const nowSec = Math.floor(Date.now() / 1000)
  const isBroadcastChannel = Boolean(c && ((c as any).broadcast || !(c as any).megagroup))
  if (rawNotify) {
    const muteVal = rawNotify.muteUntil !== undefined && rawNotify.muteUntil !== null
      ? Number(rawNotify.muteUntil)
      : (rawNotify.mute_until !== undefined ? Number(rawNotify.mute_until) : undefined)
    if (rawNotify.silent === true || (muteVal !== undefined && (muteVal > nowSec || muteVal === 2147483647))) {
      isMuted = true
    } else if (muteVal === 0) {
      isMuted = false
    } else if (isBroadcastChannel) {
      isMuted = true
    }
  } else if (isBroadcastChannel) {
    isMuted = true
  }

  const callInfo = await resolveGroupCallSummary(holder, res.fullChat?.call)

  const isCreator = Boolean(c?.creator || (c as any)?.isCreator)
  const adminRights = c?.adminRights || (c as any)?.admin_rights
  const isAdmin = isCreator || Boolean(adminRights)
  const isMonoforum = Boolean(c?.monoforum)
  const rawLinkedMonoId = c?.linkedMonoforumId ?? (c as any)?.linked_monoforum_id
  const linkedMonoforumId = rawLinkedMonoId ? `-100${Math.abs(Number(rawLinkedMonoId))}` : undefined
  const broadcastMessagesAllowed = Boolean(c?.broadcastMessagesAllowed ?? (c as any)?.broadcast_messages_allowed)
  const canManageDirectMessages = isCreator || Boolean(adminRights?.manageDirectMessages || (adminRights as any)?.manage_direct_messages)
  if (isMonoforum) {
    ctx.markKnownMonoforum(accountId, chatId)
  }
  const isSupergroup = !c?.broadcast && !isMonoforum
  const canManageCalls = isCreator || Boolean(adminRights?.manageCall || (adminRights as any)?.manage_call)
  const canManageTopics = isCreator || Boolean(adminRights?.manageTopics || (adminRights as any)?.manage_topics)
  const canViewAdminLog = isCreator || Boolean(res.fullChat?.canViewAdminLog || (res.fullChat as any)?.can_view_admin_log || adminRights)
  const canChangeInfo = isCreator || Boolean(adminRights?.changeInfo || (adminRights as any)?.change_info)
  const canBanMembers = isCreator || Boolean(adminRights?.banUsers || (adminRights as any)?.ban_users)
  const canAddMembers = isCreator || Boolean(adminRights?.inviteUsers || (adminRights as any)?.invite_users)
  const canPromoteMembers = isCreator || Boolean(adminRights?.addAdmins || (adminRights as any)?.add_admins)
  const canManageMembers = isCreator || Boolean(
    adminRights?.banUsers || (adminRights as any)?.ban_users ||
    adminRights?.inviteUsers || (adminRights as any)?.invite_users ||
    adminRights?.addAdmins || (adminRights as any)?.add_admins ||
    adminRights?.other
  )
  const canPostMessages = isMonoforum
    ? (canManageDirectMessages || !c?.defaultBannedRights?.sendMessages)
    : c?.broadcast
      ? (isCreator || Boolean(adminRights?.postMessages || (adminRights as any)?.post_messages))
      : (isCreator || Boolean(adminRights) || !c?.defaultBannedRights?.sendMessages)

  const rawLinkedId = res.fullChat?.linkedChatId
  const linkedChatId = rawLinkedId && rawLinkedId !== 0 ? `-100${rawLinkedId}` : undefined
  const linkedChatObj = linkedChatId ? (res.chats || []).find((x: any) => x.id?.toString() === rawLinkedId?.toString()) : undefined

  return {
    id: chatId,
    title: c?.title || 'Channel',
    username: c?.username || undefined,
    about: res.fullChat?.about,
    membersCount: res.fullChat?.participantsCount,
    isChannel: Boolean(c?.broadcast || isMonoforum),
    isBroadcast: Boolean(c?.broadcast && !isMonoforum),
    isGroup: isSupergroup,
    isSupergroup,
    isUser: false,
    isBot: false,
    isMuted,
    availableReactions,
    canReactWithStars,
    verified: !!c?.verified,
    isForum: !!c?.forum,
    isMonoforum: isMonoforum || undefined,
    linkedMonoforumId,
    broadcastMessagesAllowed: broadcastMessagesAllowed || undefined,
    canManageDirectMessages: canManageDirectMessages || undefined,
    ...callInfo,
    isCreator,
    isAdmin,
    canManageCalls,
    canManageTopics,
    canViewAdminLog,
    canManageMembers,
    canPromoteMembers,
    canChangeInfo,
    canSetDescription: canChangeInfo,
    canBanMembers,
    canAddMembers,
    canSetSlowMode: isSupergroup && canChangeInfo,
    canManageJoinRequests: isCreator || Boolean(adminRights?.inviteUsers || adminRights?.banUsers),
    canEditPermissions: isCreator || Boolean(adminRights?.banUsers),
    defaultRestrictions: ctx.mapChatRestrictions(c?.defaultBannedRights),
    slowModeSeconds: isSupergroup ? Number(res.fullChat?.slowmodeSeconds || 0) : 0,
    joinRequestsEnabled: Boolean(res.fullChat?.joinRequest),
    canSendMessages: canPostMessages,
    permissionsMatrix: {
      sendMessages: canPostMessages,
      sendMedia: !c?.defaultBannedRights?.sendMedia,
      sendStickers: !c?.defaultBannedRights?.sendStickers,
      sendPolls: !c?.defaultBannedRights?.sendPolls,
      embedLinks: !c?.defaultBannedRights?.embedLinks,
      inviteUsers: isCreator || Boolean(adminRights?.inviteUsers) || !c?.defaultBannedRights?.inviteUsers,
      pinMessages: isCreator || Boolean(adminRights?.pinMessages) || !c?.defaultBannedRights?.pinMessages,
      changeInfo: isCreator || Boolean(adminRights?.changeInfo) || !c?.defaultBannedRights?.changeInfo,
    },
    linkedChatId,
    linkedChatTitle: linkedChatObj?.title,
    hasDiscussionGroup: Boolean(linkedChatId),
    antiSpamEnabled: Boolean(res.fullChat?.antispam),
    canToggleAntiSpam: isSupergroup && (isCreator || Boolean(adminRights?.changeInfo || adminRights?.banUsers)),
    slowmodeNextSendDate: res.fullChat?.slowmodeNextSendDate ? Number(res.fullChat.slowmodeNextSendDate) : undefined,
    migratedFromChatId: res.fullChat?.migratedFromChatId ? String(res.fullChat.migratedFromChatId) : undefined,
    migratedFromMaxId: res.fullChat?.migratedFromMaxId ? Number(res.fullChat.migratedFromMaxId) : undefined,
  }
}

export async function fetchGroupChatDetails(
  ctx: ManagerContext,
  chatId: string,
  holder: ClientHolder,
  inputPeer: any
): Promise<ChatDetails> {
  const res: any = await holder.client!.call({
    _: 'messages.getFullChat',
    chatId: inputPeer.chatId,
  })
  const c = res.chats?.[0]
  const { availableReactions, canReactWithStars } = parseReactionsAvailability(res.fullChat?.availableReactions)
  const rawNotify = res.fullChat?.notifySettings || res.fullChat?.notify_settings || res.fullChat?.notificationsSettings || (res.fullChat as any)?.fullChat?.notifySettings
  let isMuted = false
  const nowSec = Math.floor(Date.now() / 1000)
  if (rawNotify) {
    const muteVal = rawNotify.muteUntil !== undefined && rawNotify.muteUntil !== null
      ? Number(rawNotify.muteUntil)
      : (rawNotify.mute_until !== undefined ? Number(rawNotify.mute_until) : undefined)
    if (rawNotify.silent === true || (muteVal !== undefined && (muteVal > nowSec || muteVal === 2147483647))) {
      isMuted = true
    } else if (muteVal === 0) {
      isMuted = false
    }
  }

  const callInfo = await resolveGroupCallSummary(holder, res.fullChat?.call)
  const isCreator = Boolean(c?.creator || (c as any)?.isCreator)
  const adminRights = c?.adminRights || (c as any)?.admin_rights
  const isAdmin = isCreator || Boolean(adminRights)
  const canManageCalls = isCreator || Boolean(adminRights?.manageCall || (adminRights as any)?.manage_call)
  const canViewAdminLog = isCreator || Boolean(adminRights)
  const canChangeInfo = isCreator || Boolean(adminRights?.changeInfo || (adminRights as any)?.change_info)
  const canBanMembers = isCreator || Boolean(adminRights?.banUsers || (adminRights as any)?.ban_users)
  const canAddMembers = isCreator || Boolean(adminRights?.inviteUsers || (adminRights as any)?.invite_users)
  const canSendMessages = isCreator || Boolean(adminRights) || !c?.defaultBannedRights?.sendMessages

  return {
    id: chatId,
    title: c?.title || 'Group',
    membersCount: res.fullChat?.participants?.participants?.length,
    isGroup: true,
    isChannel: false,
    isSupergroup: false,
    isUser: false,
    isBot: false,
    isMuted,
    availableReactions,
    canReactWithStars,
    ...callInfo,
    isCreator,
    isAdmin,
    canManageCalls,
    canManageTopics: false,
    canViewAdminLog,
    canManageMembers: canBanMembers || canAddMembers,
    canPromoteMembers: false,
    canChangeInfo,
    canSetDescription: false,
    canBanMembers,
    canAddMembers,
    canSetSlowMode: false,
    canManageJoinRequests: false,
    canEditPermissions: isCreator || Boolean(adminRights?.banUsers),
    defaultRestrictions: ctx.mapChatRestrictions(c?.defaultBannedRights),
    slowModeSeconds: 0,
    joinRequestsEnabled: false,
    canSendMessages,
    permissionsMatrix: {
      sendMessages: canSendMessages,
      sendMedia: !c?.defaultBannedRights?.sendMedia,
      sendStickers: !c?.defaultBannedRights?.sendStickers,
      sendPolls: !c?.defaultBannedRights?.sendPolls,
      embedLinks: !c?.defaultBannedRights?.embedLinks,
      inviteUsers: isCreator || Boolean(adminRights?.inviteUsers) || !c?.defaultBannedRights?.inviteUsers,
      pinMessages: isCreator || Boolean(adminRights?.pinMessages) || !c?.defaultBannedRights?.pinMessages,
      changeInfo: isCreator || Boolean(adminRights?.changeInfo) || !c?.defaultBannedRights?.changeInfo,
    },
  }
}
