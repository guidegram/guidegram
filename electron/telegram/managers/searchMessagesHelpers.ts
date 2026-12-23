import { formatEntityName } from '../helpers/peerHelpers'
import { decodeMtprotoWaveform, extractMediaDimensions, extractStrippedThumb } from '../helpers/mediaHelpers'
import { parseMtprotoEntities } from '../helpers/entityRichHelpers'
import { MessageItem, MessageReactionItem } from '../types'
import { ManagerContext } from './managerContext'

export function mapSearchMessageItem(
  ctx: ManagerContext,
  accountId: string,
  chatId: string,
  m: any,
  users: Map<string, any>,
  chats: Map<string, any>,
  isSelf: boolean,
  fallbackAccountName?: string,
  fallbackAccountId?: string
): MessageItem {
  const id = m.id
  const date = m.date ? (m.date < 1e11 ? m.date * 1000 : m.date) : Date.now()
  const isOutgoing = Boolean(m.out)
  const text = m.message || ''

  let senderId = ''
  let senderName = ''
  let senderUsername: string | undefined = undefined
  let senderAvatarUrl: string | undefined = undefined

  if (m.fromId) {
    if (m.fromId._ === 'peerUser') {
      const uid = m.fromId.userId?.toString()
      senderId = uid
      const u = users.get(uid)
      if (u) {
        senderName = formatEntityName(u)
        senderUsername = u.username
        senderAvatarUrl =
          ctx.avatarCache.get(`${accountId}_${uid}`) ||
          ctx.thumbCache.get(`${accountId}_${uid}`) ||
          extractStrippedThumb(u.photo)
      }
    } else if (m.fromId._ === 'peerChannel') {
      const cid = m.fromId.channelId?.toString()
      senderId = `-100${cid}`
      const c = chats.get(cid)
      if (c) {
        senderName = formatEntityName(c)
        senderUsername = c.username
        senderAvatarUrl =
          ctx.avatarCache.get(`${accountId}_${senderId}`) ||
          ctx.avatarCache.get(`${accountId}_-${cid}`) ||
          ctx.thumbCache.get(`${accountId}_${senderId}`) ||
          extractStrippedThumb(c.photo)
      }
    } else if (m.fromId._ === 'peerChat') {
      const cid = m.fromId.chatId?.toString()
      senderId = `-${cid}`
      const c = chats.get(cid)
      if (c) {
        senderName = formatEntityName(c)
        senderAvatarUrl =
          ctx.avatarCache.get(`${accountId}_-${cid}`) ||
          ctx.thumbCache.get(`${accountId}_-${cid}`) ||
          extractStrippedThumb(c.photo)
      }
    }
  }

  const isSavedSelfChat = Boolean(isSelf)
  const rawSavedPeer = (m as any).savedPeerId || (m as any).saved_peer_id
  const isForwarded = Boolean((m as any).fwdFrom || (m as any).fwd_from || (isSavedSelfChat && rawSavedPeer))
  let forwardFromName: string | undefined = undefined
  let forwardFromId: string | undefined = undefined
  let forwardDate: number | undefined = undefined
  let postAuthor: string | undefined = undefined
  let msgSavedPeerId: string | undefined = undefined
  let msgSavedPeerName: string | undefined = undefined
  let msgSavedPeerAvatarUrl: string | undefined = undefined

  const fwd = (m as any).fwdFrom || (m as any).fwd_from
  if (fwd) {
    if (fwd.date) forwardDate = fwd.date < 1e11 ? fwd.date * 1000 : fwd.date
    if (fwd.fromName || fwd.from_name) forwardFromName = fwd.fromName || fwd.from_name
    if (fwd.savedFromName || fwd.saved_from_name) forwardFromName = fwd.savedFromName || fwd.saved_from_name
    if (fwd.postAuthor || fwd.post_author) postAuthor = fwd.postAuthor || fwd.post_author

    const targetPeer = fwd.fromId || fwd.from_id || fwd.savedFromPeer || fwd.saved_from_peer || fwd.savedFromId || fwd.saved_from_id
    if (targetPeer) {
      if (targetPeer._ === 'peerChannel') {
        const cid = targetPeer.channelId?.toString()
        forwardFromId = `-100${cid}`
        const c = chats.get(cid) || chats.get(targetPeer.channelId)
        if (c && !forwardFromName) forwardFromName = formatEntityName(c)
      } else if (targetPeer._ === 'peerUser') {
        const uid = targetPeer.userId?.toString()
        forwardFromId = uid
        const u = users.get(uid) || users.get(targetPeer.userId)
        if (u && !forwardFromName) forwardFromName = formatEntityName(u)
      } else if (targetPeer._ === 'peerChat') {
        const cid = targetPeer.chatId?.toString()
        forwardFromId = `-${cid}`
        const c = chats.get(cid) || chats.get(targetPeer.chatId)
        if (c && !forwardFromName) forwardFromName = formatEntityName(c)
      }
    }
  }

  if (rawSavedPeer) {
    if (rawSavedPeer._ === 'peerChannel') {
      const cid = rawSavedPeer.channelId?.toString()
      msgSavedPeerId = `-100${cid}`
      const c = chats.get(cid) || chats.get(rawSavedPeer.channelId)
      if (c) {
        msgSavedPeerName = formatEntityName(c)
        msgSavedPeerAvatarUrl =
          ctx.avatarCache.get(`${accountId}_-100${cid}`) ||
          ctx.avatarCache.get(`${accountId}_-${cid}`) ||
          ctx.thumbCache.get(`${accountId}_${cid}`) ||
          extractStrippedThumb(c.photo)
      }
      if (isSavedSelfChat) {
        if (!forwardFromId) forwardFromId = `-100${cid}`
        if (c && !forwardFromName) forwardFromName = msgSavedPeerName
      }
    } else if (rawSavedPeer._ === 'peerUser') {
      const uid = rawSavedPeer.userId?.toString()
      msgSavedPeerId = uid
      const u = users.get(uid) || users.get(rawSavedPeer.userId)
      if (u) {
        msgSavedPeerName = formatEntityName(u)
        msgSavedPeerAvatarUrl =
          ctx.avatarCache.get(`${accountId}_${uid}`) ||
          ctx.thumbCache.get(`${accountId}_${uid}`) ||
          extractStrippedThumb(u.photo)
      }
      if (isSavedSelfChat) {
        if (!forwardFromId) forwardFromId = uid
        if (u && !forwardFromName) forwardFromName = msgSavedPeerName
      }
    } else if (rawSavedPeer._ === 'peerChat') {
      const cid = rawSavedPeer.chatId?.toString()
      msgSavedPeerId = `-${cid}`
      const c = chats.get(cid) || chats.get(rawSavedPeer.chatId)
      if (c) {
        msgSavedPeerName = formatEntityName(c)
        msgSavedPeerAvatarUrl =
          ctx.avatarCache.get(`${accountId}_-${cid}`) ||
          ctx.thumbCache.get(`${accountId}_${cid}`) ||
          extractStrippedThumb(c.photo)
      }
      if (isSavedSelfChat) {
        if (!forwardFromId) forwardFromId = `-${cid}`
        if (c && !forwardFromName) forwardFromName = msgSavedPeerName
      }
    }
  }

  if (!senderName) {
    if (m.peerId) {
      if (m.peerId._ === 'peerChannel') {
        const cid = m.peerId.channelId?.toString()
        senderId = `-100${cid}`
        const c = chats.get(cid)
        if (c) {
          senderName = formatEntityName(c)
          senderUsername = c.username
          senderAvatarUrl =
            ctx.avatarCache.get(`${accountId}_${senderId}`) ||
            ctx.avatarCache.get(`${accountId}_-${cid}`) ||
            ctx.thumbCache.get(`${accountId}_${senderId}`) ||
            extractStrippedThumb(c.photo)
        }
      } else if (m.peerId._ === 'peerChat') {
        const cid = m.peerId.chatId?.toString()
        senderId = `-${cid}`
        const c = chats.get(cid)
        if (c) {
          senderName = formatEntityName(c)
          senderAvatarUrl =
            ctx.avatarCache.get(`${accountId}_-${cid}`) ||
            ctx.thumbCache.get(`${accountId}_-${cid}`) ||
            extractStrippedThumb(c.photo)
        }
      } else if (m.peerId._ === 'peerUser') {
        const uid = m.peerId.userId?.toString()
        senderId = uid
        const u = users.get(uid)
        if (u) {
          senderName = formatEntityName(u)
          senderUsername = u.username
          senderAvatarUrl =
            ctx.avatarCache.get(`${accountId}_${uid}`) ||
            ctx.thumbCache.get(`${accountId}_${uid}`) ||
            extractStrippedThumb(u.photo)
        }
      }
    }
    if (!senderName && forwardFromName) {
      senderName = forwardFromName
      senderId = forwardFromId || ''
    } else if (!senderName && isOutgoing) {
      senderName = fallbackAccountName || 'You'
      senderId = fallbackAccountId || ''
    } else if (!senderName) {
      senderName = 'Telegram User'
    }
  }

  const forwardInfo = isForwarded
    ? { fromId: forwardFromId, fromTitle: forwardFromName, date: forwardDate }
    : undefined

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

  let mediaType: MessageItem['mediaType']
  let mediaFileName: string | undefined
  let mediaFileSize: number | undefined
  let mediaDuration: number | undefined
  let mediaWidth: number | undefined
  let mediaHeight: number | undefined
  let mediaTitle: string | undefined
  let mediaPerformer: string | undefined
  let isVoice = false
  let isRoundVideo = false
  let isSticker = false
  let strippedThumb: string | undefined
  let voiceWaveform: number[] | undefined

  if (m.media) {
    const mType = m.media._
    if (mType === 'messageMediaPhoto') {
      mediaType = 'photo'
      strippedThumb = extractStrippedThumb(m.media.photo)
      ;({ mediaWidth, mediaHeight } = extractMediaDimensions(m.media.photo))
    } else if (mType === 'messageMediaDocument') {
      const doc = m.media.document
      if (doc && doc._ === 'document') {
        mediaFileSize = Number(doc.size || 0)
        mediaType = 'document'
        strippedThumb = extractStrippedThumb(doc)
        ;({ mediaWidth, mediaHeight } = extractMediaDimensions(doc))
        if (doc.attributes) {
          for (const attr of doc.attributes) {
            if (attr._ === 'documentAttributeFilename') mediaFileName = attr.fileName
            if (attr._ === 'documentAttributeAudio') {
              mediaDuration = attr.duration
              if (attr.waveform) voiceWaveform = decodeMtprotoWaveform(attr.waveform)
              if (attr.voice) {
                isVoice = true
                mediaType = 'voice'
              } else {
                mediaType = 'audio'
                mediaTitle = attr.title
                mediaPerformer = attr.performer
              }
            }
            if (attr._ === 'documentAttributeVideo') {
              mediaDuration = attr.duration
              if (attr.roundMessage) isRoundVideo = true
              mediaType = 'video'
            }
            if (attr._ === 'documentAttributeSticker') {
              isSticker = true
              mediaType = 'sticker'
            }
          }
        }
      }
    } else if (mType === 'messageMediaWebPage') {
      mediaType = 'webpage'
    }
  }

  const entities = parseMtprotoEntities(m.entities)

  return {
    id, chatId, accountId, senderId, senderName, senderUsername, senderAvatarUrl,
    text, date, isOutgoing, isRead: true, isForwarded, forwardFromName, forwardFromId,
    savedPeerId: msgSavedPeerId, savedPeerName: msgSavedPeerName, savedPeerAvatarUrl: msgSavedPeerAvatarUrl,
    forwardInfo, postAuthor,
    reactions: reactions.length > 0 ? reactions : undefined,
    groupedId: (m as any).groupedId ? String((m as any).groupedId) : undefined,
    views: typeof (m as any).views === 'number' ? (m as any).views : undefined,
    forwards: typeof (m as any).forwards === 'number' ? (m as any).forwards : undefined,
    mediaType, mediaFileName, mediaFileSize, mediaDuration, mediaWidth, mediaHeight,
    mediaTitle, mediaPerformer, strippedThumb, isVoice, voiceWaveform, isRoundVideo, isSticker,
    entities, replyToMsgId: m.replyTo?.replyToMsgId,
  }
}
