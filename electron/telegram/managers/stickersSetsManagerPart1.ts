import { StickerSetItem, StickerItem, MessageItem } from '../types'
import { Long } from '@mtcute/core'
import { extractStrippedThumb } from '../helpers/mediaHelpers'
import { Logger } from '../logger'
import { toLong } from '../helpers/peerHelpers'
import { ManagerContext } from './managerContext'
import { recordStickerDocMeta } from './stickersEditSendManagerPart2'

export const stickersSetsManagerPart1Methods = {
  async getInstalledStickerSets(accountId: string): Promise<StickerSetItem[]> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return []

    try {
      const res: any = await holder.client.call({
        _: 'messages.getAllStickers',
        hash: Long.ZERO,
      })

      return (res.sets || []).map((s: any) => {
        const setId = s.id?.toString()
        const setAccessHash = s.accessHash?.toString()
        const thumbDocumentId = (s.thumbDocumentId ?? s.thumb_document_id)?.toString()
        const thumbDcId = s.thumbDcId ?? s.thumb_dc_id
        if (thumbDocumentId && (typeof thumbDcId === 'number' || setId)) {
          recordStickerDocMeta(
            this,
            accountId,
            { id: thumbDocumentId, dcId: thumbDcId },
            setId,
            setAccessHash
          )
        }
        return {
          id: setId,
          accessHash: setAccessHash,
          title: s.title,
          shortName: s.shortName,
          count: s.count,
          isEmoji: Boolean(s.emojis),
          thumbnailUrl: extractStrippedThumb(s),
          thumbDocumentId,
          stickers: [],
        }
      })
    } catch (_) {
      return []
    }
  },

  async getInstalledEmojiSets(accountId: string): Promise<StickerSetItem[]> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return []

    try {
      const res: any = await holder.client.call({
        _: 'messages.getEmojiStickers',
        hash: Long.ZERO,
      })

      return (res.sets || []).map((s: any) => {
        const setId = (s.id ?? s._id)?.toString()
        const setAccessHash = (s.accessHash ?? s.access_hash)?.toString()
        const thumbDocumentId = (s.thumbDocumentId ?? s.thumb_document_id)?.toString()
        const thumbDcId = s.thumbDcId ?? s.thumb_dc_id
        if (thumbDocumentId && (typeof thumbDcId === 'number' || setId)) {
          recordStickerDocMeta(
            this,
            accountId,
            { id: thumbDocumentId, dcId: thumbDcId },
            setId,
            setAccessHash
          )
        }
        return {
          id: setId,
          accessHash: setAccessHash,
          title: s.title,
          shortName: s.shortName ?? s.short_name,
          count: s.count,
          isEmoji: true,
          thumbnailUrl: extractStrippedThumb(s),
          thumbDocumentId,
          stickers: [],
        }
      })
    } catch (err: any) {
      Logger.warn(`[AccountManager] getInstalledEmojiSets error:`, err?.message || err)
      return []
    }
  },

  async getRecentStickers(accountId: string): Promise<StickerItem[]> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return []

    try {
      const res: any = await holder.client.call({
        _: 'messages.getRecentStickers',
        hash: Long.ZERO,
      })

      const docs = res.stickers || []
      return docs.map((d: any) => {
        recordStickerDocMeta(this, accountId, d)
        let emoticon = ''
        if (d.attributes) {
          for (const attr of d.attributes) {
            if (attr._ === 'documentAttributeSticker' || attr._ === 'documentAttributeCustomEmoji') {
              emoticon = attr.alt || ''
            }
          }
        }
        return {
          id: d.id?.toString(),
          accessHash: d.accessHash?.toString(),
          fileReferenceHex: Buffer.from(d.fileReference || []).toString('hex'),
          mimeType: d.mimeType,
          dcId: typeof d.dcId === 'number' ? d.dcId : undefined,
          emoticon,
          isAnimated: d.mimeType === 'application/x-tgsticker',
          isVideo: d.mimeType === 'video/webm' || d.mimeType === 'video/mp4',
          thumbnailUrl: extractStrippedThumb(d),
        }
      })
    } catch (err: any) {
      Logger.warn(`[AccountManager] getRecentStickers error:`, err?.message || err)
      return []
    }
  },

  async getSavedGifs(accountId: string): Promise<StickerItem[]> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return []

    try {
      const res: any = await holder.client.call({
        _: 'messages.getSavedGifs',
        hash: Long.ZERO,
      })

      const docs = res.gifs || []
      return docs.map((d: any) => {
        recordStickerDocMeta(this, accountId, d)
        return {
          id: d.id?.toString(),
          accessHash: d.accessHash?.toString(),
          fileReferenceHex: Buffer.from(d.fileReference || []).toString('hex'),
          mimeType: d.mimeType || 'video/mp4',
          dcId: typeof d.dcId === 'number' ? d.dcId : undefined,
          emoticon: 'GIF',
          isAnimated: false,
          isVideo: true,
          thumbnailUrl: extractStrippedThumb(d),
        }
      })
    } catch (err: any) {
      Logger.warn(`[AccountManager] getSavedGifs error:`, err?.message || err)
      return []
    }
  },

  async sendSavedGif(
    accountId: string,
    chatId: string,
    gifId: string,
    accessHash: string,
    fileReferenceHex: string,
    replyToMsgId?: number
  ): Promise<MessageItem> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)

    const inputPeer = await this.resolveInputPeer(accountId, chatId)
    const randomId = toLong(Math.floor(Math.random() * 10000000000))

    const res: any = await holder.client.call({
      _: 'messages.sendMedia',
      peer: inputPeer,
      replyTo: replyToMsgId ? { _: 'inputReplyToMessage', replyToMsgId } : undefined,
      media: {
        _: 'inputMediaDocument',
        id: {
          _: 'inputDocument',
          id: toLong(gifId),
          accessHash: toLong(accessHash),
          fileReference: fileReferenceHex ? Buffer.from(fileReferenceHex, 'hex') : Buffer.alloc(0),
        },
      },
      message: '',
      randomId,
    })

    const msgId = res.id || res.updates?.[0]?.id || Math.floor(Date.now() / 1000)
    return {
      id: msgId,
      chatId,
      accountId,
      text: '',
      date: Math.floor(Date.now() / 1000),
      isOutgoing: true,
      mediaType: 'video',
    }
  },

  async getStickerSet(
    accountId: string,
    setId: string,
    accessHash: string
  ): Promise<StickerSetItem | null> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null

    try {
      const res: any = await holder.client.call({
        _: 'messages.getStickerSet',
        stickerset: {
          _: 'inputStickerSetID',
          id: toLong(setId),
          accessHash: toLong(accessHash),
        },
        hash: 0,
      })

      const set = res.set
      const docs = res.documents || []
      const resolvedSetId = set?.id?.toString() || setId
      const resolvedSetAccessHash = set?.accessHash?.toString() || accessHash

      const stickers: StickerItem[] = docs.map((d: any) => {
        recordStickerDocMeta(this, accountId, d, resolvedSetId, resolvedSetAccessHash)
        let emoticon = ''
        if (d.attributes) {
          for (const attr of d.attributes) {
            if (attr._ === 'documentAttributeSticker' || attr._ === 'documentAttributeCustomEmoji') {
              emoticon = attr.alt || ''
            }
          }
        }
        return {
          id: d.id?.toString(),
          accessHash: d.accessHash?.toString(),
          fileReferenceHex: Buffer.from(d.fileReference || []).toString('hex'),
          mimeType: d.mimeType,
          dcId: typeof d.dcId === 'number' ? d.dcId : undefined,
          emoticon,
          isAnimated: d.mimeType === 'application/x-tgsticker',
          isVideo: d.mimeType === 'video/webm' || d.mimeType === 'video/mp4',
          thumbnailUrl: extractStrippedThumb(d),
        }
      })

      return {
        id: set.id?.toString(),
        accessHash: set.accessHash?.toString(),
        title: set.title,
        shortName: set.shortName,
        count: set.count,
        isEmoji: Boolean(set.emojis),
        thumbnailUrl: extractStrippedThumb(set) || stickers[0]?.thumbnailUrl,
        thumbDocumentId: (set.thumbDocumentId ?? set.thumb_document_id)?.toString(),
        stickers,
      }
    } catch (_) {
      return null
    }
  },
} satisfies ThisType<ManagerContext>
