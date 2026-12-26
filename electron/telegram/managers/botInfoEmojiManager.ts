import fs from 'fs'
import path from 'path'
import zlib from 'zlib'
import { tl, Long } from '@mtcute/core'
import { Logger } from '../logger'
import { toLong } from '../helpers/peerHelpers'
import { extractStrippedThumb } from '../helpers/mediaHelpers'
import { CustomEmojiPayload } from '../types'
import { ManagerContext } from './managerContext'
import {
  detectStickerMediaFromBuffer,
  isValidLottieJson,
  recordStickerDocMeta,
  validateCachedStickerFile,
} from './stickersEditSendManagerPart2'

export const botInfoEmojiMethods = {
  async startBot(
    accountId: string,
    botPeerId: string,
    startParam?: string
  ): Promise<{ success: boolean; messageId?: number; error?: string }> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)

    try {
      const inputPeer = await this.resolveInputPeer(accountId, botPeerId)
      let inputUser: any
      if (inputPeer._ === 'inputPeerUser') {
        inputUser = { _: 'inputUser', userId: inputPeer.userId, accessHash: inputPeer.accessHash || Long.ZERO }
      } else {
        const cleanId = botPeerId.replace(/^-/, '')
        const cachedHash = this.peerAccessHashes.get(`${accountId}_${cleanId}`) || Long.ZERO
        inputUser = { _: 'inputUser', userId: toLong(cleanId), accessHash: cachedHash }
      }

      const randomId = toLong(Math.floor(Math.random() * 10000000000))
      const res: any = await holder.client.call({
        _: 'messages.startBot',
        bot: inputUser,
        peer: inputPeer,
        randomId,
        startParam: (startParam || '').trim(),
      })

      let msgId: number | undefined = undefined
      if (res && Array.isArray(res.updates)) {
        for (const u of res.updates) {
          if (u?.message?.id) {
            msgId = u.message.id
            break
          } else if (u?.id && typeof u.id === 'number') {
            msgId = u.id
          }
        }
      }

      return { success: true, messageId: msgId }
    } catch (err: any) {
      Logger.warn(`[AccountManager] messages.startBot failed for ${botPeerId}, trying fallback:`, err?.message || err)
      try {
        const fallbackText = startParam ? `/start ${startParam}` : '/start'
        const sent = await this.sendMessage(accountId, botPeerId, fallbackText)
        return { success: true, messageId: sent.id }
      } catch (fallbackErr: any) {
        return { success: false, error: err?.message || fallbackErr?.message || 'Failed to start bot' }
      }
    }
  },

  async getBotInfo(accountId: string, botPeerId: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null

    try {
      const inputPeer = await this.resolveInputPeer(accountId, botPeerId)
      let inputUser: any
      if (inputPeer._ === 'inputPeerUser') {
        inputUser = { _: 'inputUser', userId: inputPeer.userId, accessHash: inputPeer.accessHash || Long.ZERO }
      } else {
        const cleanId = botPeerId.replace(/^-/, '')
        const cachedHash = this.peerAccessHashes.get(`${accountId}_${cleanId}`) || Long.ZERO
        inputUser = { _: 'inputUser', userId: toLong(cleanId), accessHash: cachedHash }
      }

      return await holder.client.call({
        _: 'bots.getBotInfo',
        bot: inputUser,
        langCode: '',
      })
    } catch (err) {
      Logger.warn(`[AccountManager] getBotInfo failed for ${botPeerId}:`, err)
      return null
    }
  },

  async getBotMenuButton(accountId: string, botPeerId: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return { type: 'default' }

    try {
      const inputPeer = await this.resolveInputPeer(accountId, botPeerId)
      let inputUser: any
      if (inputPeer._ === 'inputPeerUser') {
        inputUser = { _: 'inputUser', userId: inputPeer.userId, accessHash: inputPeer.accessHash || Long.ZERO }
      } else {
        const cleanId = botPeerId.replace(/^-/, '')
        const cachedHash = this.peerAccessHashes.get(`${accountId}_${cleanId}`) || Long.ZERO
        inputUser = { _: 'inputUser', userId: toLong(cleanId), accessHash: cachedHash }
      }

      const res: any = await holder.client.call({
        _: 'bots.getBotMenuButton',
        userId: inputUser,
      })

      if (res?._ === 'botMenuButtonCommands') {
        return { type: 'commands', text: 'Commands' }
      } else if (res?._ === 'botMenuButton' && res.text) {
        return { type: 'web_app', text: res.text, url: res.url }
      } else {
        return { type: 'default' }
      }
    } catch (err) {
      Logger.warn(`[AccountManager] getBotMenuButton failed for ${botPeerId}:`, err)
      return { type: 'default' }
    }
  },

  async getCustomEmojiUrl(accountId: string, documentId: string): Promise<string | null> {
    const data = await this.getCustomEmojiData(accountId, documentId)
    return data?.url || null
  },

  async getCustomEmojiData(
    accountId: string,
    documentId: string
  ): Promise<CustomEmojiPayload | null> {
    const holder = this.clients.get(accountId)
    const client = holder?.client
    if (!client || !documentId) return null

    const cached = this.customEmojiCache.get(documentId)
    if (cached) {
      let cacheValid = true
      if (cached.format === 'lottie' && !isValidLottieJson(cached.data)) {
        cacheValid = false
      }
      if (cacheValid && typeof cached.url === 'string' && cached.url.startsWith('guidegram-media://')) {
        const localPath = decodeURIComponent(cached.url.replace(/^guidegram-media:\/\//, ''))
        try {
          const exists = fs.existsSync(localPath) && fs.statSync(localPath).size > 0
          if (!exists) {
            cacheValid = false
          } else if (localPath.endsWith('.tgs') && cached.format !== 'lottie') {
            try { fs.unlinkSync(localPath) } catch {}
            cacheValid = false
          }
        } catch {
          cacheValid = false
        }
      }
      if (cacheValid) {
        this.customEmojiCache.delete(documentId)
        this.customEmojiCache.set(documentId, cached)
        return cached
      }
      this.customEmojiCache.delete(documentId)
    }

    const existingInFlight = this.inFlightCustomEmojiDownloads.get(documentId)
    if (existingInFlight) {
      return existingInFlight
    }

    const cacheAndReturn = (payload: CustomEmojiPayload): CustomEmojiPayload => {
      this.customEmojiCache.delete(documentId)
      this.customEmojiCache.set(documentId, payload)
      if (this.customEmojiCache.size > 300) {
        this.trimMapToLimit(this.customEmojiCache, 300, 200)
      }
      return payload
    }

    const downloadPromise = (async (): Promise<CustomEmojiPayload | null> => {
      const tempFiles: string[] = []
      const makeTempPath = (suffix: string) => {
        const p = path.join(this.mediaDir, `emoji_${documentId}.${process.pid}.${Date.now()}_${suffix}.tmp`)
        tempFiles.push(p)
        return p
      }

      try {
        const emojiDocId = toLong(documentId)
        const res: any = await client.call({
          _: 'messages.getCustomEmojiDocuments',
          documentId: [emojiDocId],
        })

        const doc = res?.[0]
        if (!doc || doc._ !== 'document') return null
        recordStickerDocMeta(this, accountId, doc)

        const isLottie = doc.mimeType === 'application/x-tgsticker'
        const isVideo = doc.mimeType === 'video/webm' || doc.mimeType === 'video/mp4'
        const expectedExt = isLottie
          ? '.tgs'
          : (doc.mimeType === 'video/mp4' ? '.mp4' : (isVideo ? '.webm' : '.webp'))
        const filePath = path.join(this.mediaDir, `emoji_${documentId}${expectedExt}`)

        // Fast-path check existing cached file on disk with strict validation (unlinks corrupt files)
        if (fs.existsSync(filePath)) {
          const check = validateCachedStickerFile(filePath, expectedExt)
          if (check.valid) {
            const streamUrl = `guidegram-media://${filePath.replace(/\\/g, '/')}`
            if (check.format === 'lottie') {
              return cacheAndReturn({ format: 'lottie', data: check.data, url: streamUrl })
            }
            return cacheAndReturn({ format: check.format, url: streamUrl })
          }
        }

        // Download primary document to isolated temp path so concurrent readers never see partial files
        const tempFilePath = makeTempPath('main')
        let downloadedMain = false
        try {
          const docLoc: tl.TypeInputFileLocation = {
            _: 'inputDocumentFileLocation',
            id: doc.id,
            accessHash: doc.accessHash,
            fileReference: doc.fileReference || Buffer.alloc(0),
            thumbSize: '',
          }
          await client.downloadToFile(tempFilePath, docLoc as any, { dcId: (doc as any).dcId })
          downloadedMain = fs.existsSync(tempFilePath) && fs.statSync(tempFilePath).size > 0
        } catch {
          try {
            await client.downloadToFile(tempFilePath, doc as any)
            downloadedMain = fs.existsSync(tempFilePath) && fs.statSync(tempFilePath).size > 0
          } catch {
            downloadedMain = false
          }
        }

        if (downloadedMain) {
          const raw = await fs.promises.readFile(tempFilePath)
          if (isLottie) {
            try {
              const decompressed = zlib.gunzipSync(raw)
              const parsedJson = JSON.parse(decompressed.toString('utf-8'))
              if (isValidLottieJson(parsedJson)) {
                fs.renameSync(tempFilePath, filePath)
                const streamUrl = `guidegram-media://${filePath.replace(/\\/g, '/')}`
                return cacheAndReturn({ format: 'lottie', data: parsedJson, url: streamUrl })
              }
            } catch {
              // Corrupt .tgs payload — purge any corrupt .tgs on disk and fall through to thumb fallback
            }
            try { if (fs.existsSync(filePath)) fs.unlinkSync(filePath) } catch {}
          } else {
            const detected = detectStickerMediaFromBuffer(raw)
            if (detected && detected.kind !== 'lottie') {
              const actualPath = path.join(this.mediaDir, `emoji_${documentId}${detected.ext}`)
              fs.renameSync(tempFilePath, actualPath)
              const streamUrl = `guidegram-media://${actualPath.replace(/\\/g, '/')}`
              return cacheAndReturn({ format: detected.kind, url: streamUrl })
            }
            try { if (fs.existsSync(filePath)) fs.unlinkSync(filePath) } catch {}
          }
        }

        // Thumb fallback (saved under _thumb.<ext>, never as a fake .tgs)
        if (doc.thumbs && doc.thumbs.length > 0) {
          const thumb = doc.thumbs[doc.thumbs.length - 1]
          if (thumb && (thumb as any).type) {
            const tempThumbPath = makeTempPath('thumb')
            const thumbLoc: tl.TypeInputFileLocation = {
              _: 'inputDocumentFileLocation',
              id: doc.id,
              accessHash: doc.accessHash,
              fileReference: doc.fileReference || Buffer.alloc(0),
              thumbSize: (thumb as any).type,
            }
            await client.downloadToFile(tempThumbPath, thumbLoc as any, { dcId: (doc as any).dcId }).catch(() => {})
            if (fs.existsSync(tempThumbPath) && fs.statSync(tempThumbPath).size > 0) {
              const thumbBuf = await fs.promises.readFile(tempThumbPath)
              const detectedThumb = detectStickerMediaFromBuffer(thumbBuf)
              if (detectedThumb && detectedThumb.kind === 'image') {
                const thumbFinalPath = path.join(this.mediaDir, `emoji_${documentId}_thumb${detectedThumb.ext}`)
                fs.renameSync(tempThumbPath, thumbFinalPath)
                return cacheAndReturn({
                  format: 'image',
                  url: `guidegram-media://${thumbFinalPath.replace(/\\/g, '/')}`,
                })
              }
            }
          }
        }

        const stripped = extractStrippedThumb(doc)
        if (stripped) {
          return cacheAndReturn({ format: 'image', url: stripped })
        }
        return null
      } catch {
        return null
      } finally {
        for (const p of tempFiles) {
          try { if (fs.existsSync(p)) fs.unlinkSync(p) } catch {}
        }
      }
    })().finally(() => {
      this.inFlightCustomEmojiDownloads.delete(documentId)
    })

    this.inFlightCustomEmojiDownloads.set(documentId, downloadPromise)
    return downloadPromise
  },
} satisfies ThisType<ManagerContext>
