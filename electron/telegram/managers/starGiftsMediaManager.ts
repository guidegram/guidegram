import path from 'path'
import fs from 'fs'
import { toLong } from '../helpers/peerHelpers'
import zlib from 'zlib'
import { Logger } from '../logger'
import { StarGiftItem } from '../types'
import { ManagerContext } from './managerContext'

export const starGiftsMediaMethods = {
  intToHexColor(colorInt?: number): string | undefined {
    if (colorInt === undefined || colorInt === null) return undefined
    const hex = (colorInt >>> 0).toString(16).padStart(6, '0')
    return '#' + hex.slice(-6)
  },

  async getStarGiftMedia(
    accountId: string,
    documentId: string,
    rawDoc?: any
  ): Promise<{ format: 'lottie' | 'video' | 'image'; data?: any; url?: string } | null> {
    const holder = this.clients.get(accountId)
    if (!holder?.client || !documentId) return null

    const lottieCache = path.join(this.mediaDir, `gift_${documentId}.json`)
    const webmCache = path.join(this.mediaDir, `gift_${documentId}.webm`)
    const webpCache = path.join(this.mediaDir, `gift_${documentId}.webp`)
    const rawCache = path.join(this.mediaDir, `gift_${documentId}.bin`)

    // 1. Check existing disk cache
    if (fs.existsSync(lottieCache)) {
      try {
        const rawJson = fs.readFileSync(lottieCache, 'utf8')
        return { format: 'lottie', data: JSON.parse(rawJson) }
      } catch (_) {}
    }
    if (fs.existsSync(webmCache) && fs.statSync(webmCache).size > 0) {
      return { format: 'video', url: `guidegram-media://${webmCache.replace(/\\/g, '/')}` }
    }
    if (fs.existsSync(webpCache) && fs.statSync(webpCache).size > 0) {
      return { format: 'image', url: `guidegram-media://${webpCache.replace(/\\/g, '/')}` }
    }

    // 2. Fetch or reuse document
    let doc = rawDoc
    if (!doc || doc._ !== 'document') {
      try {
        const res: any = await holder.client.call({
          _: 'messages.getCustomEmojiDocuments',
          documentId: [toLong(documentId)],
        })
        doc = res?.[0]
      } catch (_) {}
    }

    if (!doc || doc._ !== 'document') return null

    const isLottie = doc.mimeType === 'application/x-tgsticker'
    const isVideo = doc.mimeType === 'video/webm' || doc.mimeType === 'video/mp4'
    const targetPath = isLottie ? rawCache : (isVideo ? webmCache : webpCache)

    try {
      if (!fs.existsSync(targetPath) || fs.statSync(targetPath).size === 0) {
        if (doc.accessHash && doc.fileReference) {
          const fileLoc = {
            _: 'inputDocumentFileLocation',
            id: toLong(doc.id),
            accessHash: toLong(doc.accessHash),
            fileReference: Buffer.isBuffer(doc.fileReference) ? doc.fileReference : Buffer.from(doc.fileReference, 'hex'),
            thumbSize: '',
          }
          await holder.client.downloadToFile(targetPath, fileLoc as any)
        } else {
          await holder.client.downloadToFile(targetPath, doc as any)
        }
      }
    } catch (err) {
      if (doc.thumbs && doc.thumbs.length > 0) {
        const thumb = doc.thumbs[doc.thumbs.length - 1]
        if (thumb && (thumb as any).type) {
          const thumbLoc = {
            _: 'inputDocumentFileLocation',
            id: toLong(doc.id),
            accessHash: toLong(doc.accessHash),
            fileReference: Buffer.isBuffer(doc.fileReference) ? doc.fileReference : (doc.fileReference ? Buffer.from(doc.fileReference, 'hex') : Buffer.alloc(0)),
            thumbSize: (thumb as any).type,
          }
          await holder.client.downloadToFile(webpCache, thumbLoc as any).catch(() => {})
        }
      }
    }

    // 3. Process downloaded payload
    if (isLottie && fs.existsSync(rawCache) && fs.statSync(rawCache).size > 0) {
      try {
        const buffer = fs.readFileSync(rawCache)
        let jsonStr = ''
        if (buffer.length > 2 && buffer[0] === 0x1f && buffer[1] === 0x8b) {
          const unzipped = zlib.gunzipSync(buffer)
          jsonStr = unzipped.toString('utf8')
        } else {
          jsonStr = buffer.toString('utf8')
        }
        const parsed = JSON.parse(jsonStr)
        fs.writeFileSync(lottieCache, jsonStr, 'utf8')
        return { format: 'lottie', data: parsed }
      } catch (err) {
        Logger.warn('[AccountManager] Failed to parse Lottie for gift:', err)
      }
    }

    if (fs.existsSync(webmCache) && fs.statSync(webmCache).size > 0) {
      return { format: 'video', url: `guidegram-media://${webmCache.replace(/\\/g, '/')}` }
    }
    if (fs.existsSync(webpCache) && fs.statSync(webpCache).size > 0) {
      return { format: 'image', url: `guidegram-media://${webpCache.replace(/\\/g, '/')}` }
    }

    return null
  },

  async getStarGifts(accountId: string): Promise<StarGiftItem[]> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return []

    try {
      const res: any = await holder.client.call({
        _: 'payments.getStarGifts',
        hash: 0,
      })

      const catalogList: StarGiftItem[] = []

      for (let idx = 0; idx < (res.gifts || []).length; idx++) {
        const g = res.gifts[idx]
        const doc = g.sticker?._ === 'document' ? g.sticker : null
        const docId = doc?.id?.toString()

        let backdrop: any = undefined
        if (g.background) {
          backdrop = {
            centerColor: this.intToHexColor(g.background.centerColor ?? g.background.center_color),
            edgeColor: this.intToHexColor(g.background.edgeColor ?? g.background.edge_color),
            textColor: this.intToHexColor(g.background.textColor ?? g.background.text_color),
          }
        }

        let lottieData: any = undefined
        let mediaUrl: string | undefined = undefined
        let mediaFormat: 'lottie' | 'video' | 'image' | undefined = undefined

        if (docId) {
          const lottieCache = path.join(this.mediaDir, `gift_${docId}.json`)
          const webmCache = path.join(this.mediaDir, `gift_${docId}.webm`)
          const webpCache = path.join(this.mediaDir, `gift_${docId}.webp`)

          if (fs.existsSync(lottieCache)) {
            try {
              lottieData = JSON.parse(fs.readFileSync(lottieCache, 'utf8'))
              mediaFormat = 'lottie'
            } catch (_) {}
          } else if (fs.existsSync(webmCache) && fs.statSync(webmCache).size > 0) {
            mediaUrl = `guidegram-media://${webmCache.replace(/\\/g, '/')}`
            mediaFormat = 'video'
          } else if (fs.existsSync(webpCache) && fs.statSync(webpCache).size > 0) {
            mediaUrl = `guidegram-media://${webpCache.replace(/\\/g, '/')}`
            mediaFormat = 'image'
          }
        }

        catalogList.push({
          id: g.id?.toString() || `catalog_gift_${idx}`,
          stars: Number(g.stars || 0),
          convertStars: Number(g.convertStars || 0),
          title: g.title,
          date: 0,
          isLimited: Boolean(g.limited),
          isSoldOut: Boolean(g.soldOut),
          availabilityRemains: g.availabilityRemains,
          availabilityTotal: g.availabilityTotal,
          documentId: docId,
          documentAccessHash: doc?.accessHash?.toString(),
          fileReferenceHex: doc?.fileReference ? Buffer.from(doc.fileReference).toString('hex') : undefined,
          mimeType: doc?.mimeType,
          backdrop,
          lottieData,
          mediaUrl,
          mediaFormat,
          rawDocument: doc,
        })
      }

      // Pre-download first 3 catalog items in background
      for (const item of catalogList.slice(0, 3)) {
        if (item.documentId && !item.lottieData && !item.mediaUrl && item.rawDocument) {
          this.getStarGiftMedia(accountId, item.documentId, item.rawDocument).catch(() => {})
        }
      }

      return catalogList
    } catch (err: any) {
      Logger.warn('[AccountManager] getStarGifts error:', err?.message || err)
      return []
    }
  },

  async convertStarGift(
    accountId: string,
    stargiftMsgId: number
  ): Promise<{ success: boolean; result?: any; error?: string }> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return { success: false, error: 'Account is not connected.' }
    try {
      const res: any = await holder.client.call({
        _: 'payments.convertStarGift',
        stargift: {
          _: 'inputSavedStarGiftUser',
          msgId: Number(stargiftMsgId),
        },
      } as any)
      return { success: true, result: res }
    } catch (err: any) {
      Logger.warn('[AccountManager] convertStarGift error:', err?.message || err)
      return { success: false, error: err?.message || String(err) }
    }
  },

  async toggleSaveStarGift(
    accountId: string,
    stargiftMsgId: number,
    unsave: boolean
  ): Promise<{ success: boolean; error?: string }> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return { success: false, error: 'Account is not connected.' }
    try {
      await holder.client.call({
        _: 'payments.saveStarGift',
        stargift: {
          _: 'inputSavedStarGiftUser',
          msgId: Number(stargiftMsgId),
        },
        unsave: Boolean(unsave),
      } as any)
      return { success: true }
    } catch (err: any) {
      Logger.warn('[AccountManager] toggleSaveStarGift error:', err?.message || err)
      return { success: false, error: err?.message || String(err) }
    }
  },
} satisfies ThisType<ManagerContext>
