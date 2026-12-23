import { Long } from '@mtcute/core'
import { Logger } from '../logger'
import { formatEntityName } from '../helpers/peerHelpers'
import { decodeMtprotoWaveform, extractStrippedThumb } from '../helpers/mediaHelpers'
import { parseMtprotoEntities } from '../helpers/entityRichHelpers'
import { extractExtraMediaInfo, parseMessageAction, parsePollFromMedia } from '../helpers/actionPollHelpers'
import { MessageItem, PollItem, ServiceActionData, ServiceActionType } from '../types'
import { ManagerContext } from './managerContext'

export const messageHistoricalMethods = {
  async getHistoricalMessages(
    accountId: string,
    chatId: string,
    limit = 100,
    offsetDate?: number,
    offsetId = 0
  ): Promise<MessageItem[]> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)

    try {
      const inputPeer = await this.resolveInputPeer(accountId, chatId)
      let offsetDateSec = 0
      if (typeof offsetDate === 'number' && offsetDate > 0) {
        offsetDateSec = offsetDate > 1e11 ? Math.floor(offsetDate / 1000) : Math.floor(offsetDate)
      }

      const res: any = await holder.client.call({
        _: 'messages.getHistory',
        peer: inputPeer,
        offsetId: offsetId || 0,
        offsetDate: offsetId > 0 ? 0 : offsetDateSec,
        addOffset: 0,
        limit: Math.min(Math.max(limit, 1), 100),
        maxId: 0,
        minId: 0,
        hash: Long.ZERO,
      })

      const rawMessages = res.messages || []
      const users = new Map<number, any>()
      const chats = new Map<number, any>()
      if (res.users) {
        res.users.forEach((u: any) => {
          users.set(u.id, u)
          if (u.accessHash) this.peerAccessHashes.set(`${accountId}_${u.id}`, u.accessHash)
          const thumb = extractStrippedThumb(u.photo)
          if (thumb) this.thumbCache.set(`${accountId}_${u.id}`, thumb)
        })
      }
      if (res.chats) {
        res.chats.forEach((c: any) => {
          chats.set(c.id, c)
          if (c.accessHash) this.peerAccessHashes.set(`${accountId}_-${c.id}`, c.accessHash)
          const thumb = extractStrippedThumb(c.photo)
          if (thumb) this.thumbCache.set(`${accountId}_-${c.id}`, thumb)
        })
      }

      const items: MessageItem[] = []
      for (const m of rawMessages) {
        if (m._ === 'messageEmpty') continue
        const id = m.id
        const date = m.date ? (m.date < 1e11 ? m.date * 1000 : m.date) : Date.now()
        const isOutgoing = m.out || false
        let text = m.message || ''

        let senderId = ''
        let senderName = ''
        let senderAvatarUrl: string | undefined = undefined
        if (m.fromId) {
          if (m.fromId._ === 'peerUser') {
            senderId = m.fromId.userId.toString()
            const u = users.get(m.fromId.userId)
            if (u) {
              senderName = formatEntityName(u)
              senderAvatarUrl = this.avatarCache.get(`${accountId}_${u.id}`) || this.thumbCache.get(`${accountId}_${u.id}`) || extractStrippedThumb(u.photo)
            }
          } else if (m.fromId._ === 'peerChannel') {
            senderId = `-${m.fromId.channelId}`
            const c = chats.get(m.fromId.channelId)
            if (c) {
              senderName = formatEntityName(c)
              senderAvatarUrl = this.avatarCache.get(`${accountId}_-${c.id}`) || this.thumbCache.get(`${accountId}_-${c.id}`) || extractStrippedThumb(c.photo)
            }
          } else if (m.fromId._ === 'peerChat') {
            senderId = `-${m.fromId.chatId}`
            const c = chats.get(m.fromId.chatId)
            if (c) {
              senderName = formatEntityName(c)
              senderAvatarUrl = this.avatarCache.get(`${accountId}_-${c.id}`) || this.thumbCache.get(`${accountId}_-${c.id}`) || extractStrippedThumb(c.photo)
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

        let mediaType: any = undefined
        let mediaFileName: string | undefined = undefined
        let mediaFileSize: number | undefined = undefined
        let mediaDuration: number | undefined = undefined
        let isVoice = false
        let isRoundVideo = false
        let isSticker = false
        let voiceWaveform: number[] | undefined = undefined
        let strippedThumb: string | undefined = undefined
        let poll: PollItem | undefined = undefined
        let paidMediaStars: number | undefined = undefined
        let paidMediaCount: number | undefined = undefined
        let mediaMeta: Record<string, any> | undefined = undefined

        if (m.media) {
          if (m.media._ === 'messageMediaPhoto') {
            mediaType = 'photo'
            strippedThumb = extractStrippedThumb(m.media.photo)
          } else if (m.media._ === 'messageMediaDocument') {
            const doc = m.media.document
            if (doc && doc._ === 'document') {
              mediaFileSize = Number(doc.size || 0)
              mediaType = 'document'
              strippedThumb = extractStrippedThumb(doc)
              if (doc.attributes) {
                for (const attr of doc.attributes) {
                  if (attr._ === 'documentAttributeFilename') mediaFileName = attr.fileName
                  if (attr._ === 'documentAttributeAudio') {
                    mediaDuration = attr.duration
                    if (attr.waveform) voiceWaveform = decodeMtprotoWaveform(attr.waveform)
                    if (attr.voice) {
                      isVoice = true
                      mediaType = 'voice'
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

        const entities = parseMtprotoEntities(m.entities)

        items.push({
          id,
          chatId,
          accountId,
          senderId,
          senderName,
          senderAvatarUrl,
          text,
          date,
          isOutgoing,
          groupedId: (m as any).groupedId ? String((m as any).groupedId) : undefined,
          views: typeof (m as any).views === 'number' ? (m as any).views : undefined,
          forwards: typeof (m as any).forwards === 'number' ? (m as any).forwards : undefined,
          mediaType,
          mediaMeta,
          mediaFileName,
          mediaFileSize,
          mediaDuration,
          strippedThumb,
          isVoice,
          voiceWaveform,
          isRoundVideo,
          isSticker,
          poll,
          paidMediaStars,
          paidMediaCount,
          entities,
          isService,
          actionType,
          actionData,
        })
      }

      return items
    } catch (err) {
      Logger.error('[AccountManager] getHistoricalMessages error:', err)
      return []
    }
  },
} satisfies ThisType<ManagerContext>
