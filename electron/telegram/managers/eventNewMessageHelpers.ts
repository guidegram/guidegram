import { isPeerMatch, formatEntityName } from '../helpers/peerHelpers'
import { extractStrippedThumb, extractMediaDimensions, decodeMtprotoWaveform } from '../helpers/mediaHelpers'
import { extractExtraMediaInfo } from '../helpers/actionPollHelpers'
import { MessageItem } from '../types'
import { ManagerContext } from './managerContext'

export interface ParsedIncomingMediaFields {
  mediaType: any
  mediaFileName?: string
  mediaFileSize?: number
  mediaDuration?: number
  mediaWidth?: number
  mediaHeight?: number
  mediaTitle?: string
  mediaPerformer?: string
  strippedThumb?: string
  isVoice: boolean
  isRoundVideo: boolean
  isSticker: boolean
  voiceWaveform?: number[]
  mediaMeta?: Record<string, any>
}

export function parseIncomingMessageMedia(rawM: any): ParsedIncomingMediaFields {
  const result: ParsedIncomingMediaFields = {
    mediaType: undefined,
    isVoice: false,
    isRoundVideo: false,
    isSticker: false,
  }
  if (!rawM) return result

  if (rawM._ === 'messageMediaPhoto') {
    result.mediaType = 'photo'
    result.strippedThumb = extractStrippedThumb(rawM.photo)
    const dims = extractMediaDimensions(rawM.photo)
    result.mediaWidth = dims.mediaWidth
    result.mediaHeight = dims.mediaHeight
  } else if (rawM._ === 'messageMediaDocument') {
    const doc = rawM.document
    if (doc && doc._ === 'document') {
      result.mediaFileSize = Number(doc.size || 0)
      result.mediaType = 'document'
      result.strippedThumb = extractStrippedThumb(doc)
      const dims = extractMediaDimensions(doc)
      result.mediaWidth = dims.mediaWidth
      result.mediaHeight = dims.mediaHeight
      if (doc.attributes) {
        for (const attr of doc.attributes) {
          if (attr._ === 'documentAttributeFilename') result.mediaFileName = attr.fileName
          if (attr._ === 'documentAttributeAudio') {
            result.mediaDuration = attr.duration
            if (attr.waveform) {
              result.voiceWaveform = decodeMtprotoWaveform(attr.waveform)
            }
            if (attr.voice) {
              result.isVoice = true
              result.mediaType = 'voice'
            } else {
              result.mediaType = 'audio'
              result.mediaTitle = attr.title
              result.mediaPerformer = attr.performer
            }
          }
          if (attr._ === 'documentAttributeVideo') {
            result.mediaDuration = attr.duration
            if (attr.roundMessage) result.isRoundVideo = true
            result.mediaType = 'video'
          }
          if (attr._ === 'documentAttributeSticker') {
            result.isSticker = true
            result.mediaType = 'sticker'
          }
        }
      }
    }
  } else {
    const extra = extractExtraMediaInfo(rawM)
    if (extra.mediaType) {
      result.mediaType = extra.mediaType
      result.mediaMeta = extra.mediaMeta
    }
  }
  return result
}

export function updateDialogsCacheOnNewMessage(
  ctx: ManagerContext,
  accountId: string,
  chatId: string,
  chat: any,
  item: MessageItem,
  entities: any,
  isLeftChat: boolean,
  isChatMuted: boolean
): void {
  try {
    const cached = ctx.store.loadDialogsCache(accountId) || []
    const idx = cached.findIndex((d) => d.id === chatId || isPeerMatch(d.id, chatId))
    if (isLeftChat) {
      if (idx >= 0) {
        cached.splice(idx, 1)
        ctx.store.saveDialogsCache(accountId, cached)
      }
      return
    }
    const contactName = ctx.getContactName(accountId, chatId)
    const fallbackTitle =
      contactName ||
      (chat
        ? formatEntityName(chat, 'Chat')
        : !item.isOutgoing && item.senderName
          ? item.senderName
          : chatId.startsWith('-')
            ? `گروه ${chatId}`
            : `کاربر ${chatId}`)
    const cleanAvatar =
      !item.isOutgoing && item.senderAvatarUrl && item.senderAvatarUrl.length > 2000
        ? item.senderAvatarUrl
        : undefined
    const msgDateMs = item.date ? (item.date < 1e11 ? item.date * 1000 : item.date) : Date.now()
    if (idx >= 0) {
      const currentTitle = cached[idx].title
      const resolvedTitle =
        contactName ||
        (currentTitle && !currentTitle.startsWith('کاربر ') && !currentTitle.startsWith('User ')
          ? currentTitle
          : fallbackTitle)
      cached[idx] = {
        ...cached[idx],
        title: resolvedTitle,
        avatarUrl: cleanAvatar || cached[idx].avatarUrl,
        lastMessageText: item.text || (item.mediaType ? `[${item.mediaType}]` : ''),
        lastMessageEntities: entities,
        lastMessageDate: msgDateMs,
        lastMessageId: item.id,
        lastMessageIsOutgoing: item.isOutgoing,
        lastMessageRead: item.isOutgoing,
        unreadCount: (cached[idx].unreadCount || 0) + (item.isOutgoing ? 0 : 1),
        isMuted: isChatMuted,
      }
    } else {
      cached.unshift({
        id: chatId,
        accountId,
        title: fallbackTitle,
        avatarUrl: cleanAvatar,
        unreadCount: item.isOutgoing ? 0 : 1,
        lastMessageText: item.text || (item.mediaType ? `[${item.mediaType}]` : ''),
        lastMessageEntities: entities,
        lastMessageDate: msgDateMs,
        lastMessageId: item.id,
        lastMessageIsOutgoing: item.isOutgoing,
        lastMessageRead: item.isOutgoing,
        isUser: !chatId.startsWith('-'),
        isGroup: chatId.startsWith('-') && !chatId.startsWith('-100'),
        isChannel: chatId.startsWith('-100'),
        isBot: false,
        isPinned: false,
        isMuted: isChatMuted,
      })
    }
    ctx.store.saveDialogsCache(accountId, cached)
  } catch (_) {}
}
