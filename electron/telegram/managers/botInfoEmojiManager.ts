import fs from 'fs'
import path from 'path'
import zlib from 'zlib'
import { tl, Long } from '@mtcute/core'
import { Logger } from '../logger'
import { toLong } from '../helpers/peerHelpers'
import { extractStrippedThumb } from '../helpers/mediaHelpers'
import { CustomEmojiPayload } from '../types'
import { ManagerContext } from './managerContext'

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
    if (!holder?.client) return null

    if (this.customEmojiCache.has(documentId)) {
      return this.customEmojiCache.get(documentId)!
    }

    try {
      const emojiDocId = toLong(documentId)
      const res: any = await holder.client.call({
        _: 'messages.getCustomEmojiDocuments',
        documentId: [emojiDocId],
      })

      const doc = res?.[0]
      if (!doc || doc._ !== 'document') return null

      const isLottie = doc.mimeType === 'application/x-tgsticker'
      const isVideo = doc.mimeType === 'video/webm' || doc.mimeType === 'video/mp4'
      const ext = isLottie ? '.tgs' : (isVideo ? '.webm' : '.webp')
      const filePath = path.join(this.mediaDir, `emoji_${documentId}${ext}`)

      if (!fs.existsSync(filePath) || fs.statSync(filePath).size === 0) {
        try {
          if (fs.existsSync(filePath) && fs.statSync(filePath).size === 0) {
            fs.unlinkSync(filePath)
          }
        } catch (_) {}

        try {
          const docLoc: tl.TypeInputFileLocation = {
            _: 'inputDocumentFileLocation',
            id: doc.id,
            accessHash: doc.accessHash,
            fileReference: doc.fileReference || Buffer.alloc(0),
            thumbSize: '',
          }
          await holder.client.downloadToFile(filePath, docLoc as any, { dcId: (doc as any).dcId })
        } catch (_) {
          try {
            await holder.client.downloadToFile(filePath, doc as any)
          } catch (_downloadErr) {
            if (doc.thumbs && doc.thumbs.length > 0) {
              const thumb = doc.thumbs[doc.thumbs.length - 1]
              if (thumb && (thumb as any).type) {
                const thumbLoc: tl.TypeInputFileLocation = {
                  _: 'inputDocumentFileLocation',
                  id: doc.id,
                  accessHash: doc.accessHash,
                  fileReference: doc.fileReference || Buffer.alloc(0),
                  thumbSize: (thumb as any).type,
                }
                if (holder?.client) {
                  await holder.client.downloadToFile(filePath, thumbLoc as any, { dcId: (doc as any).dcId }).catch(() => {})
                }
              }
            }
          }
        }
      }

      if (fs.existsSync(filePath) && fs.statSync(filePath).size === 0) {
        try {
          fs.unlinkSync(filePath)
        } catch (_) {}
      }

      const fileValid = fs.existsSync(filePath) && fs.statSync(filePath).size > 0
      const streamUrl = fileValid ? `guidegram-media://${filePath.replace(/\\/g, '/')}` : ''

      let payload: CustomEmojiPayload
      if (isLottie && fileValid) {
        try {
          const raw = await fs.promises.readFile(filePath)
          const decompressed = zlib.gunzipSync(raw)
          const parsedJson = JSON.parse(decompressed.toString('utf-8'))
          payload = { format: 'lottie', data: parsedJson, url: streamUrl }
        } catch (_) {
          payload = { format: 'image', url: streamUrl }
        }
      } else if (isVideo && fileValid) {
        payload = { format: 'video', url: streamUrl }
      } else if (streamUrl) {
        payload = { format: 'image', url: streamUrl }
      } else {
        const stripped = extractStrippedThumb(doc)
        if (stripped) {
          payload = { format: 'image', url: stripped }
        } else {
          return null
        }
      }

      this.customEmojiCache.set(documentId, payload)
      return payload
    } catch (_) {
      return null
    }
  },
} satisfies ThisType<ManagerContext>
