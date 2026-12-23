import fs from 'fs'
import path from 'path'
import { ClientHolder } from '../helpers/peerHelpers'
import { extractStrippedThumb } from '../helpers/mediaHelpers'
import { parseMtprotoEntities } from '../helpers/entityRichHelpers'
import { parseMessageAction } from '../helpers/actionPollHelpers'
import { DialogItem, MessageEntityItem } from '../types'
import { ManagerContext } from './managerContext'

export interface ParsedLastMessageFields {
  lastMessageText: string
  lastMessageEntities?: MessageEntityItem[]
  lastMessageDate: number
  lastMessageId?: number
  lastMessageIsOutgoing: boolean
  lastMessageRead: boolean
  lastMessageMediaType?: DialogItem['lastMessageMediaType']
  lastMessageThumb?: string
  lastMessageSticker?: DialogItem['lastMessageSticker']
}

export function parseDialogLastMessage(
  ctx: ManagerContext,
  accountId: string,
  holder: ClientHolder,
  peerId: string,
  d: any,
  readOutboxMaxId: number
): ParsedLastMessageFields {
  let lastMessageText = ''
  let lastMessageEntities: MessageEntityItem[] | undefined = undefined
  let lastMessageDate = 0
  let lastMessageId: number | undefined = undefined
  let lastMessageIsOutgoing = false
  let lastMessageRead = false
  let lastMessageMediaType: DialogItem['lastMessageMediaType'] = undefined
  let lastMessageThumb: string | undefined = undefined
  let lastMessageSticker: DialogItem['lastMessageSticker'] = undefined

  if (d.lastMessage) {
    lastMessageId = d.lastMessage.id
    lastMessageDate = d.lastMessage.date ? d.lastMessage.date.getTime() : 0
    lastMessageIsOutgoing = Boolean(d.lastMessage.isOutgoing || (d.lastMessage.raw as any)?.out)
    lastMessageRead = lastMessageIsOutgoing ? (d.lastMessage.id <= readOutboxMaxId) : true

    const rawMedia = (d.lastMessage.raw as any)?.media
    if (rawMedia) {
      if (rawMedia._ === 'messageMediaPhoto') {
        lastMessageMediaType = 'photo'
        lastMessageThumb = extractStrippedThumb(rawMedia.photo || rawMedia)
      } else if (rawMedia._ === 'messageMediaDocument') {
        const doc = rawMedia.document
        if (doc && doc._ === 'document') {
          lastMessageThumb = extractStrippedThumb(doc)
          let docFileName = ''
          if (doc.attributes) {
            for (const attr of doc.attributes) {
              if (attr._ === 'documentAttributeFilename') {
                docFileName = attr.fileName || ''
              } else if (attr._ === 'documentAttributeSticker') {
                lastMessageMediaType = 'sticker'
                const docIdStr = doc.id?.toString ? doc.id.toString() : String(doc.id || '')
                const accessHashStr = doc.accessHash?.toString ? doc.accessHash.toString() : String(doc.accessHash || '')
                const fileRefHex = doc.fileReference ? Buffer.from(doc.fileReference).toString('hex') : ''
                if (docIdStr) {
                  lastMessageSticker = {
                    id: docIdStr,
                    accessHash: accessHashStr,
                    fileReferenceHex: fileRefHex,
                    alt: attr.alt || '',
                  }
                  const webpCache = path.join(ctx.mediaDir, `sticker_${docIdStr}.webp`)
                  if (fs.existsSync(webpCache)) {
                    lastMessageThumb = `guidegram-media://${webpCache.replace(/\\/g, '/')}`
                  } else if (!lastMessageThumb && holder?.client) {
                    ctx.getStickerData(accountId, docIdStr, accessHashStr, fileRefHex).catch(() => {})
                  }
                }
                if (attr.alt) {
                  lastMessageText = attr.alt
                }
              } else if (attr._ === 'documentAttributeVideo') {
                lastMessageMediaType = attr.roundMessage ? 'round_video' : 'video'
              } else if (attr._ === 'documentAttributeAudio') {
                lastMessageMediaType = attr.voice ? 'voice' : 'audio'
                if (!attr.voice && attr.title) {
                  lastMessageText = attr.performer ? `${attr.performer} – ${attr.title}` : attr.title
                }
              }
            }
          }
          if (!lastMessageMediaType) {
            lastMessageMediaType = 'document'
            if (docFileName && !lastMessageText) {
              lastMessageText = `📄 ${docFileName}`
            }
          }
        }
      }
    }

    const rawLast = (d.lastMessage as any).raw || d.lastMessage
    const rawEnts = (d.lastMessage as any).entities || rawLast?.entities
    if (rawEnts && Array.isArray(rawEnts)) {
      const parsedEnts = parseMtprotoEntities(rawEnts)
      if (parsedEnts && parsedEnts.length > 0) {
        if (lastMessageMediaType === 'document' && d.lastMessage.text) {
          lastMessageEntities = parsedEnts.map((e) => ({
            ...e,
            offset: e.offset + 3,
          }))
        } else {
          lastMessageEntities = parsedEnts
        }
      }
    }

    if (!lastMessageEntities && d.lastMessage.id) {
      const cachedRaw = ctx.rawMessagesCache.get(`${accountId}_${peerId}_${d.lastMessage.id}`)
      if (cachedRaw?.entities) {
        lastMessageEntities = parseMtprotoEntities(cachedRaw.entities)
      }
    }

    if (d.lastMessage.text) {
      lastMessageText = lastMessageMediaType === 'document' ? `📄 ${d.lastMessage.text}` : d.lastMessage.text
    } else if (!lastMessageText && lastMessageMediaType) {
      if (lastMessageMediaType === 'audio') lastMessageText = '[Audio]'
      else if (lastMessageMediaType === 'photo') lastMessageText = '[Photo]'
      else if (lastMessageMediaType === 'sticker') lastMessageText = '[Sticker]'
      else if (lastMessageMediaType === 'video') lastMessageText = '[Video]'
      else if (lastMessageMediaType === 'voice') lastMessageText = '[Voice message]'
      else if (lastMessageMediaType === 'round_video') lastMessageText = '[Video message]'
      else if (lastMessageMediaType === 'document') lastMessageText = '📄 [File]'
    } else if (!lastMessageText) {
      const rawLastMsg = (d.lastMessage as any).raw || d.lastMessage
      const act = (rawLastMsg as any).action || (d.lastMessage as any).action
      if (act) {
        const parsed = parseMessageAction(
          act,
          (rawLastMsg as any).fromId,
          undefined,
          undefined,
          (d.lastMessage as any).sender?.displayName ||
            (d.lastMessage as any).sender?.title ||
            (d.lastMessage as any).sender?.firstName
        )
        lastMessageText = parsed.text
      }
    }

    if (d.lastMessage.id) {
      ctx.topMessageIds.set(`${accountId}_${peerId}`, d.lastMessage.id)
      ctx.recordDialogLastMessage(accountId, peerId, d.lastMessage)
    }
  }

  return {
    lastMessageText,
    lastMessageEntities,
    lastMessageDate,
    lastMessageId,
    lastMessageIsOutgoing,
    lastMessageRead,
    lastMessageMediaType,
    lastMessageThumb,
    lastMessageSticker,
  }
}
