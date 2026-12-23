import { formatEntityName } from './peerHelpers'
import { ServiceActionType, ServiceActionData } from '../types'

export function parseMessageAction(
  rawAction: any,
  fromId: any,
  usersMap?: Map<number, any>,
  chatsMap?: Map<number, any>,
  fallbackActorName?: string
): { text: string; actionType: ServiceActionType; actionData: ServiceActionData } {
  if (!rawAction) {
    return { text: '', actionType: 'unknown', actionData: {} }
  }

  const actType = rawAction._ || rawAction.type || ''
  const resolveUserName = (userId: any): string => {
    if (!userId) return 'User'
    const numId = typeof userId === 'number' ? userId : parseInt(String(userId), 10)
    if (usersMap && !isNaN(numId) && usersMap.has(numId)) {
      return formatEntityName(usersMap.get(numId))
    }
    return 'User'
  }

  const fromUserId =
    fromId?._ === 'peerUser'
      ? fromId.userId
      : fromId?.userId
      ? fromId.userId
      : typeof fromId === 'number'
      ? fromId
      : undefined
  const actorIdStr = fromUserId !== undefined ? String(fromUserId) : undefined
  const actorName = fallbackActorName || (fromUserId ? resolveUserName(fromUserId) : 'User')

  if (
    actType === 'messageActionChatDeleteUser' ||
    actType === 'user_left' ||
    actType === 'user_removed'
  ) {
    const rawTargetId = rawAction.userId ?? rawAction.user_id ?? rawAction.user
    const targetIdStr = rawTargetId !== undefined ? String(rawTargetId) : undefined
    const isSelfLeft =
      actType === 'user_left' ||
      !targetIdStr ||
      !actorIdStr ||
      targetIdStr === actorIdStr

    if (isSelfLeft) {
      const name = fallbackActorName || (targetIdStr ? resolveUserName(targetIdStr) : actorName)
      return {
        text: `${name} left the group`,
        actionType: 'user_left',
        actionData: {
          actorName: name,
          actorId: targetIdStr || actorIdStr,
          targetName: name,
          targetId: targetIdStr || actorIdStr,
        },
      }
    } else {
      const targetName = resolveUserName(rawTargetId)
      return {
        text: `${actorName} removed ${targetName}`,
        actionType: 'user_removed',
        actionData: {
          actorName,
          actorId: actorIdStr,
          targetName,
          targetId: targetIdStr,
        },
      }
    }
  }

  if (
    actType === 'messageActionChatAddUser' ||
    actType === 'users_added' ||
    actType === 'user_joined'
  ) {
    const rawUsers: any[] = Array.isArray(rawAction.users)
      ? rawAction.users
      : rawAction.user
      ? [rawAction.user]
      : []
    const userNames = rawUsers
      .map((u) => resolveUserName(u))
      .filter((n) => n && n !== 'User')
    const targetNames =
      userNames.length > 0 ? userNames.join(', ') : 'member'

    if (rawUsers.length === 1 && String(rawUsers[0]) === actorIdStr) {
      return {
        text: `${actorName} joined the group`,
        actionType: 'user_joined',
        actionData: { actorName, targetName: actorName, targetId: actorIdStr },
      }
    }
    return {
      text: `${actorName} added ${targetNames}`,
      actionType: 'users_added',
      actionData: { actorName, actorId: actorIdStr, targetName: targetNames },
    }
  }

  if (actType === 'messageActionChatJoinedByLink' || actType === 'user_joined_link') {
    return {
      text: `${actorName} joined the group via invite link`,
      actionType: 'user_joined_link',
      actionData: { actorName, actorId: actorIdStr },
    }
  }

  if (
    actType === 'messageActionChatJoinedByRequest' ||
    actType === 'user_joined_approved' ||
    actType === 'user_joined_request'
  ) {
    return {
      text: `${actorName} joined the group via request`,
      actionType: 'user_joined_request',
      actionData: { actorName, actorId: actorIdStr },
    }
  }

  if (actType === 'messageActionChatCreate' || actType === 'chat_created') {
    const title = rawAction.title || 'Group'
    return {
      text: `${actorName} created the group "${title}"`,
      actionType: 'chat_created',
      actionData: { actorName, actorId: actorIdStr, title },
    }
  }
  if (actType === 'messageActionChannelCreate' || actType === 'channel_created') {
    const title = rawAction.title || 'Channel'
    return {
      text: `${actorName} created the channel "${title}"`,
      actionType: 'channel_created',
      actionData: { actorName, actorId: actorIdStr, title },
    }
  }

  if (actType === 'messageActionChatEditTitle' || actType === 'title_changed') {
    const title = rawAction.title || ''
    return {
      text: `${actorName} changed group name to "${title}"`,
      actionType: 'title_changed',
      actionData: { actorName, actorId: actorIdStr, title },
    }
  }

  if (actType === 'messageActionChatEditPhoto' || actType === 'photo_changed') {
    return {
      text: `${actorName} updated group photo`,
      actionType: 'photo_changed',
      actionData: { actorName, actorId: actorIdStr },
    }
  }

  if (actType === 'messageActionChatDeletePhoto' || actType === 'photo_deleted') {
    return {
      text: `${actorName} removed group photo`,
      actionType: 'photo_deleted',
      actionData: { actorName, actorId: actorIdStr },
    }
  }

  if (actType === 'messageActionPinMessage' || actType === 'message_pinned') {
    return {
      text: `${actorName} pinned a message`,
      actionType: 'message_pinned',
      actionData: { actorName, actorId: actorIdStr },
    }
  }

  if (actType === 'messageActionHistoryClear' || actType === 'history_cleared') {
    return {
      text: 'Chat history was cleared',
      actionType: 'history_cleared',
      actionData: {},
    }
  }

  if (actType === 'messageActionContactSignUp' || actType === 'contact_joined') {
    return {
      text: `${actorName} joined Telegram!`,
      actionType: 'contact_joined',
      actionData: { actorName, actorId: actorIdStr },
    }
  }

  if (actType === 'messageActionSetMessagesTTL' || actType === 'ttl_changed') {
    const period = Number(rawAction.period || 0)
    return {
      text: `${actorName} set auto-delete timer`,
      actionType: 'ttl_changed',
      actionData: { actorName, actorId: actorIdStr, period },
    }
  }

  if (
    actType === 'messageActionGroupCall' ||
    actType === 'group_call_started' ||
    actType === 'group_call_ended'
  ) {
    const duration = rawAction.duration ? Number(rawAction.duration) : undefined
    const isEnded = Boolean(duration) || actType === 'group_call_ended'
    return {
      text: isEnded
        ? duration
          ? `Voice chat ended (${duration}s)`
          : 'Voice chat ended'
        : `${actorName} started a voice chat`,
      actionType: isEnded ? 'group_call_ended' : 'group_call_started',
      actionData: { actorName, actorId: actorIdStr, duration },
    }
  }

  if (actType === 'messageActionTopicCreate' || actType === 'topic_created') {
    const title = rawAction.title || ''
    return {
      text: `${actorName} created topic "${title}"`,
      actionType: 'topic_created',
      actionData: { actorName, actorId: actorIdStr, title },
    }
  }
  if (actType === 'messageActionTopicEdit' || actType === 'topic_edited') {
    const title = rawAction.title || ''
    return {
      text: `${actorName} edited topic "${title}"`,
      actionType: 'topic_edited',
      actionData: { actorName, actorId: actorIdStr, title },
    }
  }

  if (actType === 'messageActionCustomAction' || actType === 'custom') {
    const msgText = rawAction.message || rawAction.action || 'Action'
    return {
      text: msgText,
      actionType: 'custom',
      actionData: { actorName, title: msgText },
    }
  }

  return {
    text: `${actorName} performed an action`,
    actionType: 'unknown',
    actionData: { actorName, actorId: actorIdStr },
  }
}
