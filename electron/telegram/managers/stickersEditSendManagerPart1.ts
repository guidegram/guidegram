import { toLong } from '../helpers/peerHelpers'
import { extractStrippedThumb } from '../helpers/mediaHelpers'
import { Logger } from '../logger'
import { MessageItem } from '../types'
import path from 'path'
import fs from 'fs'
import { ManagerContext } from './managerContext'
import { isValidLottieJson, recordStickerDocMeta, validateCachedStickerFile } from './stickersEditSendManagerPart2'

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
          fileReference: fileReferenceHex ? Buffer.from(fileReferenceHex, 'hex') : Buffer.alloc(0),
        },
      },
      message: '',
      randomId,
    })

    const msgId = res.id || res.updates?.[0]?.id || Math.floor(Date.now() / 1000)
    const webpCache = path.join(this.mediaDir, `sticker_${stickerId}.webp`)
    const hasValidWebp = validateCachedStickerFile(webpCache, '.webp').valid
    const thumbUrl = hasValidWebp ? `guidegram-media://${webpCache.replace(/\\/g, '/')}` : undefined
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
    fileReferenceHex?: string
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    const client = holder?.client
    if (!client || !stickerId) return null

    const cacheAndReturn = (payload: any) => {
      if (!payload) return null
      this.stickerDataCache.delete(stickerId)
      this.stickerDataCache.set(stickerId, payload)
      if (this.stickerDataCache.size > 300) {
        this.trimMapToLimit(this.stickerDataCache, 300, 200)
      }
      return payload
    }

    const memCached = this.stickerDataCache.get(stickerId)
    if (memCached) {
      if (memCached.format === 'lottie' && isValidLottieJson(memCached.data)) {
        this.stickerDataCache.delete(stickerId)
        this.stickerDataCache.set(stickerId, memCached)
        return memCached
      }
      if (typeof memCached.url === 'string') {
        if (memCached.url.startsWith('data:')) {
          this.stickerDataCache.delete(stickerId)
          this.stickerDataCache.set(stickerId, memCached)
          return memCached
        }
        if (memCached.url.startsWith('guidegram-media://')) {
          const localPath = decodeURIComponent(memCached.url.replace(/^guidegram-media:\/\//, ''))
          try {
            if (fs.existsSync(localPath) && fs.statSync(localPath).size > 0) {
              this.stickerDataCache.delete(stickerId)
              this.stickerDataCache.set(stickerId, memCached)
              return memCached
            }
          } catch {}
        }
      }
      this.stickerDataCache.delete(stickerId)
    }

    const existingInFlight = this.inFlightStickerDownloads.get(stickerId)
    if (existingInFlight) {
      return existingInFlight
    }

    const downloadPromise = (async (): Promise<any> => {
      const diskCandidates: Array<{ ext: string; filePath: string }> = [
        { ext: '.json', filePath: path.join(this.mediaDir, `sticker_${stickerId}.json`) },
        { ext: '.webp', filePath: path.join(this.mediaDir, `sticker_${stickerId}.webp`) },
        { ext: '.webm', filePath: path.join(this.mediaDir, `sticker_${stickerId}.webm`) },
        { ext: '.mp4', filePath: path.join(this.mediaDir, `sticker_${stickerId}.mp4`) },
        { ext: '.gif', filePath: path.join(this.mediaDir, `sticker_${stickerId}.gif`) },
        { ext: '.png', filePath: path.join(this.mediaDir, `sticker_${stickerId}.png`) },
        { ext: '.jpg', filePath: path.join(this.mediaDir, `sticker_${stickerId}.jpg`) },
      ]

      for (const candidate of diskCandidates) {
        if (fs.existsSync(candidate.filePath)) {
          const check = validateCachedStickerFile(candidate.filePath, candidate.ext)
          if (check.valid) {
            if (check.format === 'lottie') {
              return cacheAndReturn({ format: 'lottie', data: check.data })
            }
            return cacheAndReturn({
              format: check.format,
              url: `guidegram-media://${candidate.filePath.replace(/\\/g, '/')}`,
            })
          }
        }
      }

      const legacyRawFile = path.join(this.mediaDir, `sticker_${stickerId}.bin`)
      if (fs.existsSync(legacyRawFile)) {
        const processed = this.processDownloadedSticker(stickerId, legacyRawFile)
        if (processed) {
          return cacheAndReturn(processed)
        }
      }

      const parseHexRef = (hex?: string): Buffer => {
        if (!hex) return Buffer.alloc(0)
        try {
          return Buffer.from(hex, 'hex')
        } catch {
          return Buffer.alloc(0)
        }
      }

      const meta = this.stickerDocMetaCache.get(`${accountId}_${stickerId}`) || this.stickerDocMetaCache.get(stickerId)
      let curAccessHash = (accessHash && accessHash !== '0' ? accessHash : meta?.accessHash) || accessHash || ''
      let curFileRefBuf = parseHexRef(fileReferenceHex || meta?.fileReferenceHex)
      let curDcId = meta?.dcId
      let refreshedDoc: any = null
      let didRefreshMeta = false

      const refreshDocMetadata = async (): Promise<any> => {
        if (didRefreshMeta) return refreshedDoc
        didRefreshMeta = true

        if (meta?.setId && meta?.setAccessHash) {
          try {
            const setRes: any = await client.call({
              _: 'messages.getStickerSet',
              stickerset: {
                _: 'inputStickerSetID',
                id: toLong(meta.setId),
                accessHash: toLong(meta.setAccessHash),
              },
              hash: 0,
            })
            const docs = Array.isArray(setRes?.documents) ? setRes.documents : []
            for (const d of docs) {
              recordStickerDocMeta(this, accountId, d, meta.setId, meta.setAccessHash)
              if (d?.id?.toString?.() === stickerId) {
                refreshedDoc = d
              }
            }
            if (refreshedDoc) return refreshedDoc
          } catch {}
        }

        try {
          const docRes: any = await client.call({
            _: 'messages.getCustomEmojiDocuments',
            documentId: [toLong(stickerId)],
          })
          const doc = Array.isArray(docRes) ? docRes[0] : null
          if (doc && doc._ === 'document') {
            recordStickerDocMeta(this, accountId, doc, meta?.setId, meta?.setAccessHash)
            refreshedDoc = doc
            return refreshedDoc
          }
        } catch {}

        return null
      }

      const tempRawFile = path.join(
        this.mediaDir,
        `sticker_${stickerId}.${process.pid}.${Date.now()}_${Math.random().toString(36).slice(2, 8)}.bin`
      )

      const cleanupTemp = () => {
        try {
          if (fs.existsSync(tempRawFile)) fs.unlinkSync(tempRawFile)
        } catch {}
      }

      const downloadWithParams = async (ah: string, refBuf: Buffer, dcId?: number): Promise<void> => {
        const dlParams = typeof dcId === 'number' && dcId > 0 ? { dcId } : undefined
        await client.downloadToFile(
          tempRawFile,
          {
            _: 'inputDocumentFileLocation',
            id: toLong(stickerId),
            accessHash: toLong(ah || '0'),
            fileReference: refBuf,
            thumbSize: '',
          } as any,
          dlParams
        )
      }

      try {
        if (!curAccessHash || curAccessHash === '0') {
          const doc = await refreshDocMetadata()
          if (doc) {
            curAccessHash = doc.accessHash?.toString?.() || curAccessHash
            curFileRefBuf = doc.fileReference ? Buffer.from(doc.fileReference) : curFileRefBuf
            if (typeof doc.dcId === 'number' && doc.dcId > 0) curDcId = doc.dcId
          }
        }

        try {
          await downloadWithParams(curAccessHash, curFileRefBuf, curDcId)
        } catch (dlErr: any) {
          cleanupTemp()
          const errMsg = String(dlErr?.message || dlErr?.text || dlErr?.errorMessage || dlErr || '')
          const shouldRetryWithRefresh =
            errMsg.includes('FILE_REFERENCE') ||
            errMsg.includes('FILE_MIGRATE') ||
            errMsg.includes('LOCATION_INVALID') ||
            !curDcId

          if (shouldRetryWithRefresh) {
            const doc = await refreshDocMetadata()
            if (doc) {
              curAccessHash = doc.accessHash?.toString?.() || curAccessHash
              curFileRefBuf = doc.fileReference ? Buffer.from(doc.fileReference) : curFileRefBuf
              if (typeof doc.dcId === 'number' && doc.dcId > 0) curDcId = doc.dcId
              await downloadWithParams(curAccessHash, curFileRefBuf, curDcId)
            } else {
              throw dlErr
            }
          } else {
            throw dlErr
          }
        }

        let processed = this.processDownloadedSticker(stickerId, tempRawFile)
        if (!processed && !didRefreshMeta) {
          const doc = await refreshDocMetadata()
          if (doc) {
            curAccessHash = doc.accessHash?.toString?.() || curAccessHash
            curFileRefBuf = doc.fileReference ? Buffer.from(doc.fileReference) : curFileRefBuf
            if (typeof doc.dcId === 'number' && doc.dcId > 0) curDcId = doc.dcId
            await downloadWithParams(curAccessHash, curFileRefBuf, curDcId).catch(() => {})
            processed = this.processDownloadedSticker(stickerId, tempRawFile)
          }
        }

        if (processed) {
          return cacheAndReturn(processed)
        }

        if (refreshedDoc) {
          const stripped = extractStrippedThumb(refreshedDoc)
          if (stripped) {
            return { format: 'image', url: stripped }
          }
        }
        return null
      } catch (err: any) {
        Logger.warn(`[AccountManager] getStickerData(${stickerId}) failed:`, err?.message || err)
        if (refreshedDoc) {
          const stripped = extractStrippedThumb(refreshedDoc)
          if (stripped) {
            return { format: 'image', url: stripped }
          }
        }
        return null
      } finally {
        cleanupTemp()
      }
    })().finally(() => {
      this.inFlightStickerDownloads.delete(stickerId)
    })

    this.inFlightStickerDownloads.set(stickerId, downloadPromise)
    return downloadPromise
  },
} satisfies ThisType<ManagerContext>
