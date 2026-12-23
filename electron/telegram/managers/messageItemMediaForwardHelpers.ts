import { formatEntityName } from '../helpers/peerHelpers'
import {
  decodeMtprotoWaveform,
  extractMediaDimensions,
  extractStrippedThumb,
} from '../helpers/mediaHelpers'
import { extractExtraMediaInfo, parsePollFromMedia } from '../helpers/actionPollHelpers'
import { PollItem, ReplyInfo } from '../types'
import { ManagerContext } from './managerContext'

export function extractMediaFieldsFromRaw(m: any, id: number) {
  let mediaType: any = undefined
  let mediaFileName: string | undefined = undefined
  let mediaFileSize: number | undefined = undefined
  let mediaDuration: number | undefined = undefined
  let mediaWidth: number | undefined = undefined
  let mediaHeight: number | undefined = undefined
  let mediaTitle: string | undefined = undefined
  let mediaPerformer: string | undefined = undefined
  let strippedThumb: string | undefined = undefined
  let isVoice = false
  let isRoundVideo = false
  let isSticker = false
  let voiceWaveform: number[] | undefined = undefined
  let poll: PollItem | undefined = undefined
  let paidMediaStars: number | undefined = undefined
  let paidMediaCount: number | undefined = undefined
  let mediaMeta: Record<string, any> | undefined = undefined

  if (m.media) {
    if (m.media._ === 'messageMediaPhoto') {
      mediaType = 'photo'
      strippedThumb = extractStrippedThumb(m.media.photo)
      const dims = extractMediaDimensions(m.media.photo)
      if (dims.mediaWidth && dims.mediaHeight) {
        mediaWidth = dims.mediaWidth
        mediaHeight = dims.mediaHeight
      }
    } else if (m.media._ === 'messageMediaDocument') {
      const doc = m.media.document
      if (doc && doc._ === 'document') {
        mediaFileSize = Number(doc.size || 0)
        mediaType = 'document'
        strippedThumb = extractStrippedThumb(doc)
        const dims = extractMediaDimensions(doc)
        if (dims.mediaWidth && dims.mediaHeight) {
          mediaWidth = dims.mediaWidth
          mediaHeight = dims.mediaHeight
        }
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
    } else if (m.media._ === 'messageMediaWebPage') {
      mediaType = 'webpage'
    } else if (m.media._ === 'messageMediaPoll') {
      mediaType = 'poll'
      poll = parsePollFromMedia(m.media, id)
    } else if (m.media._ === 'messageMediaPaidMedia') {
      mediaType = 'paid_media'
      paidMediaStars = m.media.starsAmount ? Number(m.media.starsAmount) : 0
      paidMediaCount = Array.isArray(m.media.extendedMedia) ? m.media.extendedMedia.length : 1
    } else {
      const extra = extractExtraMediaInfo(m.media)
      if (extra.mediaType) {
        mediaType = extra.mediaType
        mediaMeta = extra.mediaMeta
      }
    }
  }

  return {
    mediaType, mediaMeta, mediaFileName, mediaFileSize, mediaDuration,
    mediaWidth, mediaHeight, mediaTitle, mediaPerformer, strippedThumb,
    isVoice, voiceWaveform, isRoundVideo, isSticker, poll, paidMediaStars, paidMediaCount,
  }
}

export function extractReplyInfoFromRaw(
  m: any,
  rawMsgMap: Map<number, any>,
  users: Map<number, any>,
  chats: Map<number, any>
): ReplyInfo | undefined {
  if (!m.replyTo?.replyToMsgId) return undefined
  const refMsg = rawMsgMap.get(m.replyTo.replyToMsgId)
  if (!refMsg) {
    return {
      replyToMsgId: m.replyTo.replyToMsgId,
      text: m.replyTo.quoteText || '',
      senderName: 'Reply',
    }
  }
  let refSenderName = ''
  let refSenderId = ''
  if (refMsg.fromId) {
    if (refMsg.fromId._ === 'peerUser') {
      refSenderId = refMsg.fromId.userId.toString()
      const u = users.get(refMsg.fromId.userId)
      if (u) refSenderName = formatEntityName(u)
    } else if (refMsg.fromId._ === 'peerChannel') {
      refSenderId = `-${refMsg.fromId.channelId}`
      const c = chats.get(refMsg.fromId.channelId)
      if (c) refSenderName = formatEntityName(c)
    }
  }
  let refMediaType: any = undefined
  let refThumb: string | undefined = undefined
  let refIsVoice = false
  let refIsSticker = false
  if (refMsg.media) {
    if (refMsg.media._ === 'messageMediaPhoto') {
      refMediaType = 'photo'
      refThumb = extractStrippedThumb(refMsg.media.photo)
    } else if (refMsg.media._ === 'messageMediaDocument') {
      refMediaType = 'document'
      refThumb = extractStrippedThumb(refMsg.media.document)
      if (refMsg.media.document?.attributes) {
        for (const a of refMsg.media.document.attributes) {
          if (a._ === 'documentAttributeAudio' && a.voice) {
            refIsVoice = true
            refMediaType = 'voice'
          }
          if (a._ === 'documentAttributeVideo') refMediaType = 'video'
          if (a._ === 'documentAttributeSticker') {
            refIsSticker = true
            refMediaType = 'sticker'
          }
        }
      }
    }
  }
  return {
    replyToMsgId: m.replyTo.replyToMsgId,
    senderName: refSenderName || 'Reply',
    senderId: refSenderId,
    text: refMsg.message || m.replyTo.quoteText || '',
    mediaType: refMediaType,
    strippedThumb: refThumb,
    isVoice: refIsVoice,
    isSticker: refIsSticker,
  }
}

export function extractForwardAndSavedFields(
  ctx: ManagerContext,
  accountId: string,
  m: any,
  users: Map<number, any>,
  chats: Map<number, any>,
  isSavedSelfChat: boolean
) {
  const rawSavedPeer = (m as any).savedPeerId || (m as any).saved_peer_id
  const isForwarded = Boolean((m as any).fwdFrom || (m as any).fwd_from || (isSavedSelfChat && rawSavedPeer))
  let forwardFromName: string | undefined = undefined
  let forwardFromId: string | undefined = undefined
  let forwardDate: number | undefined = undefined
  let msgSavedPeerId: string | undefined = undefined
  let msgSavedPeerName: string | undefined = undefined
  let msgSavedPeerAvatarUrl: string | undefined = undefined

  const fwd = (m as any).fwdFrom || (m as any).fwd_from
  if (fwd) {
    if (fwd.date) forwardDate = fwd.date < 1e11 ? fwd.date * 1000 : fwd.date
    if (fwd.fromName || fwd.from_name) forwardFromName = fwd.fromName || fwd.from_name
    if (fwd.savedFromName || fwd.saved_from_name) forwardFromName = fwd.savedFromName || fwd.saved_from_name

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

  const forwardInfo = isForwarded ? {
    fromId: forwardFromId,
    fromTitle: forwardFromName,
    date: forwardDate,
  } : undefined

  return {
    isForwarded, forwardFromName, forwardFromId, forwardInfo,
    msgSavedPeerId, msgSavedPeerName, msgSavedPeerAvatarUrl,
  }
}
