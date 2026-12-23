import { toLong } from '../helpers/peerHelpers'
import { Logger } from '../logger'
import { MessageItem } from '../types'
import path from 'path'
import fs from 'fs'
import { ManagerContext } from './managerContext'

export const stickersEditSendManagerPart1Methods = {
  async renameStickerSet(
    accountId: string,
    setId: string,
    accessHash: string,
    title: string
  ): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    try {
      const res: any = await holder.client.call({
        _: 'stickers.renameStickerSet',
        stickerset: {
          _: 'inputStickerSetID',
          id: toLong(setId),
          accessHash: toLong(accessHash),
        },
        title: title.trim(),
      } as any)
      return Boolean(res)
    } catch (err: any) {
      Logger.warn(`[AccountManager] renameStickerSet error:`, err?.message || err)
      return false
    }
  },

  async deleteStickerSet(
    accountId: string,
    setId: string,
    accessHash: string
  ): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    try {
      const res: any = await holder.client.call({
        _: 'stickers.deleteStickerSet',
        stickerset: {
          _: 'inputStickerSetID',
          id: toLong(setId),
          accessHash: toLong(accessHash),
        },
      } as any)
      return Boolean(res)
    } catch (err: any) {
      Logger.warn(`[AccountManager] deleteStickerSet error:`, err?.message || err)
      return false
    }
  },

  async removeStickerFromSet(
    accountId: string,
    docId: string,
    accessHash: string,
    fileReferenceHex?: string
  ): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    try {
      const fileRef = fileReferenceHex ? Buffer.from(fileReferenceHex, 'hex') : Buffer.alloc(0)
      const res: any = await holder.client.call({
        _: 'stickers.removeStickerFromSet',
        sticker: {
          _: 'inputDocument',
          id: toLong(docId),
          accessHash: toLong(accessHash),
          fileReference: fileRef,
        },
      } as any)
      return Boolean(res)
    } catch (err: any) {
      Logger.warn(`[AccountManager] removeStickerFromSet error:`, err?.message || err)
      return false
    }
  },

  async changeStickerPosition(
    accountId: string,
    docId: string,
    accessHash: string,
    position: number,
    fileReferenceHex?: string
  ): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    try {
      const fileRef = fileReferenceHex ? Buffer.from(fileReferenceHex, 'hex') : Buffer.alloc(0)
      const res: any = await holder.client.call({
        _: 'stickers.changeStickerPosition',
        sticker: {
          _: 'inputDocument',
          id: toLong(docId),
          accessHash: toLong(accessHash),
          fileReference: fileRef,
        },
        position: Math.max(0, position),
      } as any)
      return Boolean(res)
    } catch (err: any) {
      Logger.warn(`[AccountManager] changeStickerPosition error:`, err?.message || err)
      return false
    }
  },

  async sendSticker(
    accountId: string,
    chatId: string,
    stickerId: string,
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
          id: toLong(stickerId),
          accessHash: toLong(accessHash),
          fileReference: Buffer.from(fileReferenceHex, 'hex'),
        },
      },
      message: '',
      randomId,
    })

    const msgId = res.id || res.updates?.[0]?.id || Math.floor(Date.now() / 1000)
    const webpCache = path.join(this.mediaDir, `sticker_${stickerId}.webp`)
    const thumbUrl = fs.existsSync(webpCache) ? `guidegram-media://${webpCache.replace(/\\/g, '/')}` : undefined
    return {
      id: msgId,
      chatId,
      accountId,
      text: '',
      date: Math.floor(Date.now() / 1000),
      isOutgoing: true,
      isSticker: true,
      mediaType: 'sticker',
      mediaThumbnailUrl: thumbUrl,
      strippedThumb: thumbUrl,
    }
  },

  async getStickerData(
    accountId: string,
    stickerId: string,
    accessHash: string,
    fileReferenceHex: string
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null

    const lottieCache = path.join(this.mediaDir, `sticker_${stickerId}.json`)
    const webpCache = path.join(this.mediaDir, `sticker_${stickerId}.webp`)
    const webmCache = path.join(this.mediaDir, `sticker_${stickerId}.webm`)
    const rawFile = path.join(this.mediaDir, `sticker_${stickerId}.bin`)

    if (fs.existsSync(lottieCache)) {
      try {
        const rawJson = fs.readFileSync(lottieCache, 'utf8')
        return { format: 'lottie', data: JSON.parse(rawJson) }
      } catch (_) {}
    }
    if (fs.existsSync(webpCache)) {
      return { format: 'image', url: `guidegram-media://${webpCache.replace(/\\/g, '/')}` }
    }
    if (fs.existsSync(webmCache)) {
      return { format: 'video', url: `guidegram-media://${webmCache.replace(/\\/g, '/')}` }
    }
    if (fs.existsSync(rawFile)) {
      return this.processDownloadedSticker(stickerId, rawFile)
    }

    try {
      await holder.client.downloadToFile(rawFile, {
        _: 'inputDocumentFileLocation',
        id: toLong(stickerId),
        accessHash: toLong(accessHash),
        fileReference: Buffer.from(fileReferenceHex, 'hex'),
        thumbSize: '',
      } as any)

      return this.processDownloadedSticker(stickerId, rawFile)
    } catch (_) {
      return null
    }
  },
} satisfies ThisType<ManagerContext>
