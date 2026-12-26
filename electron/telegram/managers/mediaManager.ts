import fs from 'fs'
import path from 'path'
import { Long } from '@mtcute/core'
import { Logger } from '../logger'
import { ManagerContext } from './managerContext'
import { executeMediaDownloadToPath, resolveDownloadTargetFromMsg } from './mediaDownloadHelpers'

export const mediaManagerMethods = {
  async downloadMedia(
    accountId: string,
    chatId: string,
    messageId: number,
    thumb = false
  ): Promise<string | null> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    const client = holder.client

    const baseKey = `${accountId}_${chatId}_${messageId}`
    const cacheKey = `${baseKey}${thumb ? '_thumb' : ''}`
    if (thumb && this.failedMediaKeys.has(cacheKey)) return null
    if (this.mediaCache.has(cacheKey)) {
      const cachedUrl = this.mediaCache.get(cacheKey)!
      if (cachedUrl.startsWith('guidegram-media://')) {
        const localPath = decodeURIComponent(cachedUrl.replace(/^guidegram-media:\/\//, ''))
        try {
          if (fs.existsSync(localPath) && fs.statSync(localPath).size > 0) {
            return cachedUrl
          }
        } catch {}
        this.mediaCache.delete(cacheKey)
      } else {
        return cachedUrl
      }
    }

    if (this.inFlightDownloads.has(cacheKey)) {
      return this.inFlightDownloads.get(cacheKey)!
    }

    const downloadPromise = (async () => {
      try {
        const candidatePrefixes = [
          `media_${accountId}_${chatId}_${messageId}${thumb ? '_thumb' : ''}`,
          `${accountId}_${chatId}_${messageId}${thumb ? '_thumb' : ''}`,
        ]
        const candidateExts = ['.jpg', '.png', '.webp', '.tgs', '.mp4', '.mp3', '.ogg', '.pdf', '.webm', '.gif', '']
        for (const prefix of candidatePrefixes) {
          for (const ext of candidateExts) {
            const candidatePath = path.join(this.mediaDir, `${prefix}${ext}`)
            if (fs.existsSync(candidatePath)) {
              try {
                if (fs.statSync(candidatePath).size > 0) {
                  const dataUrl = `guidegram-media://${candidatePath.replace(/\\/g, '/')}`
                  this.mediaCache.set(cacheKey, dataUrl)
                  return dataUrl
                }
              } catch (_) {}
            }
          }
        }

        const cleanChatId = String(chatId).trim()
        const bareId = cleanChatId.replace(/^-100/, '').replace(/^-/, '')
        const cachedRawMsg =
          this.rawMessagesCache.get(`${accountId}_${cleanChatId}_${messageId}`) ||
          this.rawMessagesCache.get(`${accountId}_${bareId}_${messageId}`) ||
          this.rawMessagesCache.get(`${accountId}_-100${bareId}_${messageId}`) ||
          this.rawMessagesCache.get(`${accountId}_-${bareId}_${messageId}`)

        const fetchFreshMessage = async (): Promise<any> => {
          const inputPeer = await this.resolveInputPeer(accountId, chatId)
          let res: any
          if (inputPeer._ === 'inputPeerChannel') {
            let accessHash = (inputPeer as any).accessHash || Long.ZERO
            if (accessHash.isZero()) {
              const cachedHash =
                this.peerAccessHashes.get(`${accountId}_${inputPeer.channelId}`) ||
                this.peerAccessHashes.get(`${accountId}_${chatId}`) ||
                this.peerAccessHashes.get(`${accountId}_${bareId}`)
              if (cachedHash) accessHash = cachedHash
            }
            try {
              res = await client.call({
                _: 'channels.getMessages',
                channel: {
                  _: 'inputChannel',
                  channelId: inputPeer.channelId,
                  accessHash,
                },
                id: [{ _: 'inputMessageID', id: messageId }],
              })
            } catch (err: any) {
              if (String(err?.message || '').includes('CHANNEL_INVALID')) {
                const cachedDialogs = this.store.loadDialogsCache(accountId)
                const found = cachedDialogs.find((d) => d.id === chatId || d.id.endsWith(bareId))
                if (found?.username) {
                  const resolved: any = await client.call({
                    _: 'contacts.resolveUsername',
                    username: found.username.replace(/^@/, '').trim(),
                  }).catch(() => null)
                  const ch = resolved?.chats?.[0]
                  if (ch?.accessHash) {
                    this.setPeerAccessHash(accountId, chatId, ch.accessHash)
                    res = await client.call({
                      _: 'channels.getMessages',
                      channel: {
                        _: 'inputChannel',
                        channelId: ch.id,
                        accessHash: ch.accessHash,
                      },
                      id: [{ _: 'inputMessageID', id: messageId }],
                    })
                  }
                }
              }
              if (!res) throw err
            }
          } else {
            res = await client.call({
              _: 'messages.getMessages',
              id: [{ _: 'inputMessageID', id: messageId }],
            })
          }
          const freshMsg = res?.messages?.[0]
          if (freshMsg) {
            this.rawMessagesCache.set(`${accountId}_${cleanChatId}_${messageId}`, freshMsg)
          }
          return freshMsg
        }

        let usedCachedMsg = Boolean(cachedRawMsg)
        let msg = cachedRawMsg
        if (!msg) {
          msg = await fetchFreshMessage()
        }

        if (!msg || !msg.media) return null

        let target = resolveDownloadTargetFromMsg(msg, thumb)
        if (!target) return null

        const finalExt = thumb ? '.jpg' : target.ext
        const cachedPath = path.join(this.mediaDir, `media_${accountId}_${chatId}_${messageId}${thumb ? '_thumb' : ''}${finalExt}`)

        if (!fs.existsSync(cachedPath) || fs.statSync(cachedPath).size === 0) {
          try {
            if (fs.existsSync(cachedPath)) fs.unlinkSync(cachedPath)
          } catch {}

          try {
            await executeMediaDownloadToPath(this, client, accountId, chatId, messageId, thumb, cacheKey, cachedPath, msg, target)
          } catch (dlErr: any) {
            this.activeMediaDownloads.delete(cacheKey)
            const dlErrMsg = String(dlErr?.message || dlErr?.text || dlErr?.errorMessage || dlErr)
            if (usedCachedMsg && dlErrMsg.includes('FILE_REFERENCE_')) {
              usedCachedMsg = false
              this.rawMessagesCache.delete(`${accountId}_${cleanChatId}_${messageId}`)
              this.rawMessagesCache.delete(`${accountId}_${bareId}_${messageId}`)
              this.rawMessagesCache.delete(`${accountId}_-100${bareId}_${messageId}`)
              this.rawMessagesCache.delete(`${accountId}_-${bareId}_${messageId}`)
              const freshMsg = await fetchFreshMessage()
              if (!freshMsg || !freshMsg.media) return null
              msg = freshMsg
              const freshTarget = resolveDownloadTargetFromMsg(freshMsg, thumb)
              if (!freshTarget) return null
              target = freshTarget
              await executeMediaDownloadToPath(this, client, accountId, chatId, messageId, thumb, cacheKey, cachedPath, msg, target)
            } else {
              throw dlErr
            }
          }
        }

        if (fs.existsSync(cachedPath)) {
          if (fs.statSync(cachedPath).size === 0) {
            try { fs.unlinkSync(cachedPath) } catch {}
            return null
          }
          const dataUrl = `guidegram-media://${cachedPath.replace(/\\/g, '/')}`
          this.mediaCache.set(cacheKey, dataUrl)
          return dataUrl
        }
        return null
      } catch (err: any) {
        this.activeMediaDownloads.delete(cacheKey)
        const errMsg = String(err?.message || err?.text || err?.errorMessage || err)
        const isExpiredOrInvalid =
          errMsg.includes('FILE_REFERENCE_EXPIRED') ||
          errMsg.includes('FILE_REFERENCE_') ||
          errMsg.includes('400') ||
          errMsg.includes('CHANNEL_INVALID') ||
          errMsg.includes('MEDIA_EMPTY') ||
          errMsg.includes('BOT_METHOD_INVALID')

        if (thumb && isExpiredOrInvalid) {
          this.failedMediaKeys.add(cacheKey)
          if (this.failedMediaKeys.size > 3000) {
            const first = this.failedMediaKeys.values().next().value
            if (first) this.failedMediaKeys.delete(first)
          }
          Logger.warn(`[AccountManager] Media ${cacheKey} thumb expired/invalid (${errMsg.slice(0, 80)}): suppressed auto-retry`)
        } else {
          Logger.warn(`[AccountManager] downloadMedia failure for ${cacheKey}:`, errMsg.slice(0, 120))
        }
        return null
      } finally {
        this.inFlightDownloads.delete(cacheKey)
      }
    })()

    this.inFlightDownloads.set(cacheKey, downloadPromise)
    return downloadPromise
  },

  async cancelDownloadMedia(accountId: string, chatId: string, messageId: number): Promise<boolean> {
    const cacheKey = `${accountId}_${chatId}_${messageId}`
    const active = this.activeMediaDownloads.get(cacheKey)
    if (active) {
      active.abort()
      this.activeMediaDownloads.delete(cacheKey)
      return true
    }
    return false
  },
} satisfies ThisType<ManagerContext>
