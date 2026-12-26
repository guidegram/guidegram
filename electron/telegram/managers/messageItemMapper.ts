import { formatEntityName } from '../helpers/peerHelpers'
import { extractStrippedThumb } from '../helpers/mediaHelpers'
import {
  extractRichMessagePayload,
  parseMarkdownTable,
  parseMtprotoEntities,
  parseMtprotoReplyMarkup,
} from '../helpers/entityRichHelpers'
import { parseMessageAction } from '../helpers/actionPollHelpers'
import {
  MessageItem,
  MessageReactionItem,
  ServiceActionData,
  ServiceActionType,
} from '../types'
import { ManagerContext } from './managerContext'
import {
  extractForwardAndSavedFields,
  extractMediaFieldsFromRaw,
  extractReplyInfoFromRaw,
} from './messageItemMediaForwardHelpers'

export function mapRawMessageToItem(
  ctx: ManagerContext,
  accountId: string,
  chatId: string,
  m: any,
  users: Map<number, any>,
  chats: Map<number, any>,
  rawMsgMap: Map<number, any>,
  isSelf: boolean,
  chatReadOutboxMaxId: number,
  isSavedSelfChat: boolean,
  savedPeerId?: string
): MessageItem {
  const id = m.id
  const date = m.date || 0
  const isOutgoing = m.out || false
  const isRead = isOutgoing
    ? Boolean(isSelf || (chatReadOutboxMaxId > 0 && id <= chatReadOutboxMaxId))
    : true
  let text = m.message || ''

  let senderId = ''
  let senderName = ''
  let senderUsername: string | undefined = undefined
  let senderAvatarUrl: string | undefined = undefined
  let senderEmojiStatusId: string | undefined = undefined
  let senderColor: number | undefined = undefined
  let senderIsPremium: boolean | undefined = undefined

  if (m.fromId) {
    if (m.fromId._ === 'peerUser') {
      senderId = m.fromId.userId.toString()
      const senderUser = users.get(m.fromId.userId)
      if (senderUser) {
        senderName = formatEntityName(senderUser)
        senderUsername = senderUser.username
        senderAvatarUrl = ctx.avatarCache.get(`${accountId}_${senderUser.id}`) || ctx.thumbCache.get(`${accountId}_${senderUser.id}`) || extractStrippedThumb(senderUser.photo)
        if (senderUser.emojiStatus?.documentId) {
          senderEmojiStatusId = senderUser.emojiStatus.documentId.toString()
        }
        const senderColorVal = senderUser?.color?.color
        senderColor = senderColorVal !== undefined
          ? senderColorVal
          : (senderUser.id ? Math.abs(Number(senderUser.id)) % 7 : undefined)
        senderIsPremium = senderUser.premium === true
      }
    } else if (m.fromId._ === 'peerChannel') {
      const chStr = m.fromId.channelId.toString()
      senderId = chStr.startsWith('-100') ? chStr : `-100${chStr}`
      const c = chats.get(m.fromId.channelId)
      if (c) {
        senderName = formatEntityName(c)
        senderUsername = c.username
        senderAvatarUrl = ctx.avatarCache.get(`${accountId}_-100${c.id}`) || ctx.avatarCache.get(`${accountId}_-${c.id}`) || ctx.thumbCache.get(`${accountId}_-100${c.id}`) || ctx.thumbCache.get(`${accountId}_-${c.id}`) || extractStrippedThumb(c.photo)
        if (c.color?.color !== undefined) {
          senderColor = c.color.color
        }
      }
    } else if (m.fromId._ === 'peerChat') {
      senderId = `-${m.fromId.chatId}`
      const c = chats.get(m.fromId.chatId)
      if (c) {
        senderName = formatEntityName(c)
        senderAvatarUrl = ctx.avatarCache.get(`${accountId}_-${c.id}`) || ctx.thumbCache.get(`${accountId}_-${c.id}`) || extractStrippedThumb(c.photo)
      }
    }
  }
  const isService = m._ === 'messageService'
  let actionType: ServiceActionType | undefined = undefined
  let actionData: ServiceActionData | undefined = undefined

  if (isService && m.action) {
    const parsed = parseMessageAction(m.action, m.fromId, users, chats, senderName)
    text = parsed.text
    actionType = parsed.actionType
    actionData = parsed.actionData
  }

  const mediaFields = extractMediaFieldsFromRaw(m, id)

  const reactions: MessageReactionItem[] = []
  if (m.reactions?.results) {
    for (const r of m.reactions.results) {
      if (r.reaction?._ === 'reactionEmoji') {
        reactions.push({ emoji: r.reaction.emoticon, count: r.count, chosen: r.chosen || false })
      } else if (r.reaction?._ === 'reactionPaid') {
        reactions.push({ emoji: '⭐️', count: r.count, chosen: r.chosen || false, isPaid: true })
      }
    }
  }

  const rawMarkup = m.replyMarkup || (m as any).reply_markup
  const replyMarkup = parseMtprotoReplyMarkup(rawMarkup, chatId, id, (key, data) => {
    ctx.botButtonCache.set(`${accountId}_${key}`, data)
  })

  const replyTo = extractReplyInfoFromRaw(m, rawMsgMap, users, chats)
  const entities = parseMtprotoEntities(m.entities)
  const fwdFields = extractForwardAndSavedFields(ctx, accountId, m, users, chats, isSavedSelfChat)

  ctx.registerRichPhotosFromMessage(accountId, m)
  const richMsgPayload = extractRichMessagePayload(m)
  let richMessage = richMsgPayload
  if (!richMessage && text) {
    const parsedTable = parseMarkdownTable(text)
    if (parsedTable) {
      richMessage = { blocks: [parsedTable], rtl: true }
    }
  }

  return {
    id,
    chatId,
    accountId,
    senderId,
    senderName,
    senderUsername,
    senderAvatarUrl,
    senderEmojiStatusId,
    senderColor,
    senderIsPremium,
    text,
    date,
    isOutgoing,
    isRead,
    isForwarded: fwdFields.isForwarded,
    forwardFromName: fwdFields.forwardFromName,
    forwardFromId: fwdFields.forwardFromId,
    savedPeerId: fwdFields.msgSavedPeerId || savedPeerId,
    savedPeerName: fwdFields.msgSavedPeerName,
    savedPeerAvatarUrl: fwdFields.msgSavedPeerAvatarUrl,
    forwardInfo: fwdFields.forwardInfo,
    groupedId: (m as any).groupedId ? String((m as any).groupedId) : undefined,
    views: typeof (m as any).views === 'number' ? (m as any).views : undefined,
    forwards: typeof (m as any).forwards === 'number' ? (m as any).forwards : undefined,
    ...mediaFields,
    reactions: reactions.length > 0 ? reactions : undefined,
    replyToMsgId: m.replyTo?.replyToMsgId,
    replyTo,
    replyMarkup,
    richMessage,
    entities,
    isService,
    actionType,
    actionData,
  }
}
