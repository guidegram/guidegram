import fs from 'fs'
import path from 'path'
import { Long } from '@mtcute/core'
import { Logger } from '../logger'
import { ManagerContext } from './managerContext'
import { downloadAndCacheProfilePhoto } from './mediaPhotoHelpers'

export const mediaPhotoMethods = {
  async downloadPhotoToFile(client: any, destPath: string, photoOrLoc: any, isBig: boolean): Promise<void> {
    if (!photoOrLoc) return
    if (photoOrLoc._ === 'photo' || (Array.isArray(photoOrLoc.sizes) && !photoOrLoc.dcId && photoOrLoc.id)) {
      const sizes: any[] = Array.isArray(photoOrLoc.sizes) ? photoOrLoc.sizes : []
      const usableSizes = sizes.filter((s: any) => s && s._ !== 'photoStrippedSize' && s._ !== 'photoPathSize' && s.type)
      const bestSize = isBig
        ? (usableSizes.find((s: any) => s.type === 'c') ||
           usableSizes.find((s: any) => s.type === 'y') ||
           usableSizes.find((s: any) => s.type === 'x') ||
           usableSizes[usableSizes.length - 1])
        : (usableSizes.find((s: any) => s.type === 'b') ||
           usableSizes.find((s: any) => s.type === 'a') ||
           usableSizes.find((s: any) => s.type === 'm') ||
           usableSizes[0])

      const fileLocation = {
        _: 'inputPhotoFileLocation',
        id: photoOrLoc.id,
        accessHash: photoOrLoc.accessHash,
        fileReference: photoOrLoc.fileReference || Buffer.alloc(0),
        thumbSize: bestSize?.type || (isBig ? 'c' : 'a'),
      }
      await client.downloadToFile(destPath, fileLocation as any, { dcId: photoOrLoc.dcId })
      return
    }
    await client.downloadToFile(destPath, photoOrLoc)
  },

  async getProfilePhoto(accountId: string, peerId: string, isBig = false, forceRefresh = false): Promise<string | null> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null

    const cacheKey = `${accountId}_${peerId}${isBig ? '_big' : ''}`
    if (!forceRefresh && this.avatarCache.has(cacheKey)) {
      const cached = this.avatarCache.get(cacheKey)!
      if (cached && (!cached.startsWith('data:image/jpeg;base64,') || cached.length > 2000)) {
        return cached
      }
    }

    if (!forceRefresh && this.pendingPhotoDownloads.has(cacheKey)) {
      return this.pendingPhotoDownloads.get(cacheKey)!
    }

    const fetchPromise = downloadAndCacheProfilePhoto(this, accountId, peerId, isBig, forceRefresh).finally(() => {
      this.pendingPhotoDownloads.delete(cacheKey)
    })

    this.pendingPhotoDownloads.set(cacheKey, fetchPromise)
    return fetchPromise
  },

  async getUserProfilePhotos(accountId: string, peerId: string): Promise<string[]> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return []
    const client = holder.client
    const results: string[] = []

    const currentPhoto = await this.getProfilePhoto(accountId, peerId, true)
    if (currentPhoto) {
      results.push(currentPhoto)
    }

    if (!holder.info?.isBot) {
      try {
        const isSelf = peerId === accountId || peerId === 'self' || peerId === 'me'
        const inputPeer = await this.resolveInputPeer(accountId, peerId)
        let inputUser: any = null
        if (isSelf) {
          inputUser = { _: 'inputUserSelf' }
        } else if (inputPeer._ === 'inputPeerUser') {
          let accessHash = inputPeer.accessHash || Long.ZERO
          if (accessHash.isZero()) {
            const cachedHash = this.peerAccessHashes.get(`${accountId}_${inputPeer.userId}`)
            if (cachedHash) accessHash = cachedHash
          }
          inputUser = { _: 'inputUser', userId: inputPeer.userId, accessHash }
        }

        if (inputUser) {
          const res: any = await client.call({
            _: 'photos.getUserPhotos',
            userId: inputUser,
            offset: 0,
            maxId: Long.ZERO,
            limit: 20,
          }).catch(() => null)

          if (res?.photos && Array.isArray(res.photos)) {
            const photoItems = res.photos.filter((p: any) => p && (p._ === 'photo' || p.sizes) && p.id)
            const downloadTasks = photoItems.slice(0, 15).map(async (p: any) => {
              const photoFile = path.join(this.avatarsDir, `photo_${accountId}_${peerId}_${p.id}.jpg`)
              if (!fs.existsSync(photoFile)) {
                try {
                  await Promise.race([
                    client.downloadToFile(photoFile, p),
                    new Promise((_, reject) => setTimeout(() => reject(new Error('Photo download timeout')), 3500)),
                  ])
                } catch (_) {}
              }
              if (fs.existsSync(photoFile)) {
                try {
                  const buf = await fs.promises.readFile(photoFile)
                  if (buf.length > 500) {
                    return `data:image/jpeg;base64,${buf.toString('base64')}`
                  }
                } catch (_) {}
              }
              return null
            })

            const downloaded = await Promise.allSettled(downloadTasks)
            for (const item of downloaded) {
              if (item.status === 'fulfilled' && item.value) {
                if (!results.includes(item.value)) {
                  results.push(item.value)
                }
              }
            }
          }
        }
      } catch (err: any) {
        Logger.warn('[AccountManager] getUserProfilePhotos error:', err?.message || err)
      }
    }

    return results
  },

  registerRichPhotosFromMessage(accountId: string, m: any): void {
    if (!m) return
    const collectPhoto = (photo: any) => {
      if (!photo || photo._ === 'photoEmpty') return
      const id = photo.id != null ? String(photo.id) : ''
      if (!id) return
      if (!this.richPhotoCache.has(id)) {
        this.richPhotoCache.set(id, { accountId, photo })
      }
    }

    const richObj = m.richMessage || m.rich_message
    const photoLists = [
      richObj?.photos,
      m.media?.webpage?.cachedPage?.photos,
      m.media?.webpage?.cached_page?.photos,
      m.media?.webPage?.cachedPage?.photos,
      m.cachedPage?.photos,
    ]
    for (const list of photoLists) {
      if (Array.isArray(list)) {
        for (const p of list) collectPhoto(p)
      }
    }
    if (m.media?.photo) {
      collectPhoto(m.media.photo)
    }
    const rawBlocks =
      richObj?.blocks ||
      m.media?.webpage?.cachedPage?.blocks ||
      m.media?.webpage?.cached_page?.blocks ||
      m.media?.webPage?.cachedPage?.blocks ||
      m.cachedPage?.blocks
    if (Array.isArray(rawBlocks)) {
      for (const b of rawBlocks) {
        if (b?.photo) collectPhoto(b.photo)
        if (b?.cover?.photo) collectPhoto(b.cover.photo)
      }
    }
  },

  async resolveRichPhoto(photoId: string): Promise<string | null> {
    if (!photoId) return null
    const safeId = String(photoId).replace(/[^a-zA-Z0-9_-]/g, '')
    if (!safeId) return null

    const exts = ['.jpg', '.png', '.webp']
    for (const ext of exts) {
      const candidatePath = path.join(this.mediaDir, `rich_photo_${safeId}${ext}`)
      if (fs.existsSync(candidatePath)) {
        try {
          if (fs.statSync(candidatePath).size > 0) return candidatePath
        } catch {}
      }
    }

    if (this.inFlightRichPhotos.has(safeId)) {
      return this.inFlightRichPhotos.get(safeId)!
    }

    const downloadPromise = (async (): Promise<string | null> => {
      try {
        const entry = this.richPhotoCache.get(photoId) || this.richPhotoCache.get(safeId)
        if (!entry?.photo) return null
        const holder = this.clients.get(entry.accountId)
        if (!holder?.client) return null

        const photo = entry.photo
        const sizes: any[] = Array.isArray(photo.sizes) ? photo.sizes : []
        const usableSizes = sizes.filter((s: any) => s && s._ !== 'photoStrippedSize' && s._ !== 'photoPathSize' && s.type)
        const bestSize =
          usableSizes.find((s: any) => s.type === 'y') ||
          usableSizes.find((s: any) => s.type === 'x') ||
          usableSizes[usableSizes.length - 1]

        const fileLocation = {
          _: 'inputPhotoFileLocation',
          id: photo.id,
          accessHash: photo.accessHash,
          fileReference: photo.fileReference || Buffer.alloc(0),
          thumbSize: bestSize?.type || 'x',
        }

        const destPath = path.join(this.mediaDir, `rich_photo_${safeId}.jpg`)
        await holder.client.downloadToFile(destPath, fileLocation as any, {
          partSize: 512,
          dcId: photo.dcId,
        })

        if (fs.existsSync(destPath) && fs.statSync(destPath).size > 0) {
          return destPath
        }
        try {
          if (fs.existsSync(destPath)) fs.unlinkSync(destPath)
        } catch {}
        return null
      } catch (err: any) {
        Logger.warn(`[AccountManager] resolveRichPhoto(${safeId}) failed:`, err?.message || err)
        return null
      } finally {
        this.inFlightRichPhotos.delete(safeId)
      }
    })()

    this.inFlightRichPhotos.set(safeId, downloadPromise)
    return downloadPromise
  },
} satisfies ThisType<ManagerContext>
