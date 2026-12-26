import fs from 'fs'
import path from 'path'
import { Logger } from '../logger'
import { isPeerMatch } from '../helpers/peerHelpers'
import { formatMtprotoEntities, parseMtprotoEntities } from '../helpers/entityRichHelpers'
import { MessageEntityItem, MessageItem, SendMediaOptions } from '../types'
import { ManagerContext } from './managerContext'

export const messageMediaSendMethods = {
  async sendMedia(
    accountId: string,
    chatId: string,
    filePath: string,
    options?: SendMediaOptions
  ): Promise<MessageItem> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)

    const targetPeer = await this.resolveInputPeer(accountId, chatId)

    if (options?.isVoice) {
      const cacheKey = `voice_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
      const destPath = path.join(this.mediaDir, `${cacheKey}.ogg`)
      try {
        await fs.promises.copyFile(filePath, destPath)
      } catch (e) {
        Logger.warn('[AccountManager] Failed to cache voice note to mediaDir:', e)
      }
    }

    const ext = path.extname(filePath).toLowerCase().replace('.', '')
    const isImage = ['jpg', 'jpeg', 'png', 'webp', 'bmp', 'heic', 'heif'].includes(ext)
    const isVideo = ['mp4', 'mov', 'avi', 'mkv', 'webm'].includes(ext)
    const isAudio = ['mp3', 'm4a', 'ogg', 'opus', 'flac', 'wav', 'aac'].includes(ext)

    const mediaFile = /^(file:|https?:\/\/)/.test(filePath) ? filePath : `file:${filePath}`
    const mediaType = options?.isVoice
      ? 'voice'
      : options?.forceDocument
        ? 'document'
        : isImage
          ? 'photo'
          : isVideo
            ? 'video'
            : isAudio
              ? 'audio'
              : 'document'

    const media: any = {
      type: mediaType,
      file: mediaFile,
    }
    if (options?.isVoice) {
      media.duration = options.duration ?? 0
      media.fileMime = 'audio/ogg'
      media.fileName = path.basename(filePath)
    }
    if (options?.isSpoiler) {
      media.spoiler = true
    }

    const monoforumTopicPeer = options?.monoforumPeerId
      ? await this.resolveInputPeer(accountId, options.monoforumPeerId)
      : undefined
    const rawEntities = (options as (SendMediaOptions & { entities?: MessageEntityItem[] }) | undefined)?.entities
    const tlEntities = formatMtprotoEntities(rawEntities)
    const captionPayload = options?.caption && tlEntities
      ? { text: options.caption, entities: tlEntities }
      : options?.caption
    const uploaded = await holder.client.sendMedia(targetPeer as any, media, {
      caption: captionPayload,
      replyTo: options?.replyToMsgId,
      toMonoforumPeer: monoforumTopicPeer,
      silent: options?.silent,
      schedule: options?.scheduleDate ? Math.floor(options.scheduleDate / 1000) : undefined,
      workers: 4,
    } as any)

    let mediaFileSize: number | undefined
    try {
      mediaFileSize = (await fs.promises.stat(filePath)).size
    } catch {
      mediaFileSize = undefined
    }

    const item: MessageItem = {
      id: uploaded.id,
      chatId,
      accountId,
      text: options?.caption || '',
      date: Math.floor(Date.now() / 1000),
      isOutgoing: true,
      savedPeerId: options?.monoforumPeerId,
      entities: rawEntities,
      mediaType: mediaType === 'voice' ? 'voice' : options?.forceDocument ? 'document' : (isImage ? 'photo' : isVideo ? 'video' : isAudio ? 'audio' : 'document'),
      isVoice: options?.isVoice,
      mediaFileName: path.basename(filePath),
      mediaFileSize,
      mediaDuration: options?.duration,
    }

    const currTop = this.topMessageIds.get(`${accountId}_${chatId}`) || 0
    if (uploaded.id > currTop) this.topMessageIds.set(`${accountId}_${chatId}`, uploaded.id)
    this.store.recordMessage(accountId, chatId, item)

    if (holder.info?.isBot) {
      this.store.recordBotMessage(accountId, chatId, item)
    }

    try {
      const cached = this.store.loadDialogsCache(accountId) || []
      const idx = cached.findIndex((d) => d.id === chatId || isPeerMatch(d.id, chatId))
      if (idx >= 0) {
        const lastMessageText = options?.caption || (options?.isVoice ? '[Voice message]' : isImage ? '[Photo]' : isVideo ? '[Video]' : '[File]')
        cached[idx] = {
          ...cached[idx],
          lastMessageText,
          lastMessageEntities: rawEntities ? (parseMtprotoEntities(tlEntities) || rawEntities) : undefined,
          lastMessageDate: Date.now(),
          lastMessageId: uploaded.id,
          lastMessageIsOutgoing: true,
          lastMessageRead: true,
        }
        this.store.saveDialogsCache(accountId, cached)
      }
    } catch (_) {}

    return item
  },

  async sendMediaGroup(
    accountId: string,
    chatId: string,
    items: Array<{
      filePath: string
      caption?: string
      forceDocument?: boolean
      isSpoiler?: boolean
    }>,
    options?: SendMediaOptions
  ): Promise<MessageItem[]> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)

    const targetPeer = await this.resolveInputPeer(accountId, chatId)

    const rawEntities = (options as (SendMediaOptions & { entities?: MessageEntityItem[] }) | undefined)?.entities
    const medias: any[] = items.map((it, idx) => {
      const ext = path.extname(it.filePath).toLowerCase().replace('.', '')
      const isImage = ['jpg', 'jpeg', 'png', 'webp', 'bmp', 'heic', 'heif'].includes(ext)
      const isVideo = ['mp4', 'mov', 'avi', 'mkv', 'webm'].includes(ext)
      const isAudio = ['mp3', 'm4a', 'ogg', 'opus', 'flac', 'wav', 'aac'].includes(ext)

      const mediaFile = /^(file:|https?:\/\/)/.test(it.filePath) ? it.filePath : `file:${it.filePath}`
      const isDoc = it.forceDocument ?? options?.forceDocument

      const type = isDoc
        ? 'document'
        : isImage
          ? 'photo'
          : isVideo
            ? 'video'
            : isAudio
              ? 'audio'
              : 'document'

      const itemEntities = (it as { entities?: MessageEntityItem[] }).entities ?? (idx === 0 ? rawEntities : undefined)
      const itemTlEntities = formatMtprotoEntities(itemEntities)
      const itemCaption = it.caption && itemTlEntities ? { text: it.caption, entities: itemTlEntities } : it.caption

      return {
        type,
        file: mediaFile,
        caption: itemCaption,
        spoiler: Boolean(it.isSpoiler ?? options?.isSpoiler),
      }
    })

    const uploaded = await holder.client.sendMediaGroup(targetPeer as any, medias, {
      replyTo: options?.replyToMsgId,
      silent: options?.silent,
      schedule: options?.scheduleDate ? Math.floor(options.scheduleDate / 1000) : undefined,
    } as any)

    const results: MessageItem[] = []
    const msgs = Array.isArray(uploaded) ? uploaded : [uploaded]

    for (let i = 0; i < msgs.length; i++) {
      const msg = msgs[i]
      const source = items[i] || items[0]
      let mediaFileSize: number | undefined
      try {
        if (source?.filePath) {
          mediaFileSize = (await fs.promises.stat(source.filePath)).size
        }
      } catch {
        mediaFileSize = undefined
      }

      const ext = source?.filePath ? path.extname(source.filePath).toLowerCase().replace('.', '') : ''
      const isImage = ['jpg', 'jpeg', 'png', 'webp', 'bmp', 'heic', 'heif'].includes(ext)
      const isVideo = ['mp4', 'mov', 'avi', 'mkv', 'webm'].includes(ext)
      const isDoc = source?.forceDocument ?? options?.forceDocument

      const resultItem: MessageItem = {
        id: msg.id,
        chatId,
        accountId,
        text: source?.caption || (i === 0 ? options?.caption || '' : ''),
        date: Math.floor(Date.now() / 1000),
        isOutgoing: true,
        entities: (source as { entities?: MessageEntityItem[] } | undefined)?.entities ?? (i === 0 ? rawEntities : undefined),
        mediaType: isDoc ? 'document' : (isImage ? 'photo' : isVideo ? 'video' : 'document'),
        mediaFileName: source?.filePath ? path.basename(source.filePath) : '',
        mediaFileSize,
        groupedId: msg.groupedId ? String(msg.groupedId) : undefined,
      }
      results.push(resultItem)
    }

    if (results.length > 0) {
      for (const item of results) {
        const currTop = this.topMessageIds.get(`${accountId}_${chatId}`) || 0
        if (item.id > currTop) this.topMessageIds.set(`${accountId}_${chatId}`, item.id)
        this.store.recordMessage(accountId, chatId, item)
        if (holder.info?.isBot) {
          this.store.recordBotMessage(accountId, chatId, item)
        }
      }
      try {
        const cached = this.store.loadDialogsCache(accountId) || []
        const idx = cached.findIndex((d) => d.id === chatId || isPeerMatch(d.id, chatId))
        if (idx >= 0) {
          const lastItem = results[results.length - 1]
          const tlEntities = formatMtprotoEntities(rawEntities)
          cached[idx] = {
            ...cached[idx],
            lastMessageText: options?.caption || '[Media Album]',
            lastMessageEntities: rawEntities ? (parseMtprotoEntities(tlEntities) || rawEntities) : undefined,
            lastMessageDate: Date.now(),
            lastMessageId: lastItem.id,
            lastMessageIsOutgoing: true,
            lastMessageRead: true,
          }
          this.store.saveDialogsCache(accountId, cached)
        }
      } catch (_) {}
    }

    return results
  },
} satisfies ThisType<ManagerContext>
