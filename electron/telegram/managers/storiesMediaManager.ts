import { StoryMediaResult } from '../types'
import path from 'path'
import fs from 'fs'
import { Logger } from '../logger'
import { ManagerContext } from './managerContext'

export const storiesMediaMethods = {
  async getStoryMedia(
    accountId: string,
    peerId: string,
    storyId: number
  ): Promise<StoryMediaResult> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return { error: 'Account is not connected.' }

    try {
      const inputPeer = await this.resolveInputPeer(accountId, peerId)
      const res: any = await holder.client.call({
        _: 'stories.getStoriesByID',
        peer: inputPeer,
        id: [storyId],
      })

      const story = (res?.stories || []).find(
        (s: any) => s?._ === 'storyItem' && Number(s.id) === Number(storyId)
      )
      const media = story?.media
      if (!media || media._ === 'messageMediaEmpty') {
        return { error: 'This story has no downloadable media.' }
      }

      let mediaLocation: any = null
      let mediaDcId: number | undefined
      let mediaFileSize: number | undefined
      let mimeType = ''
      let ext = '.bin'
      let isVideo = false

      if (media._ === 'messageMediaPhoto' && media.photo) {
        const photo = media.photo
        const photoSizes = Array.isArray(photo.sizes) ? photo.sizes : []
        let bestSize: any = null
        let bestArea = -1

        for (const size of photoSizes) {
          if (size?._ === 'photoStrippedSize' || size?._ === 'photoCachedSize') continue
          const area = Number(size?.w || 0) * Number(size?.h || 0)
          if (area > bestArea) {
            bestArea = area
            bestSize = size
          }
        }

        if (!photo.id || !photo.accessHash) {
          return { error: 'This story photo has no download location.' }
        }

        const progressiveSizes = Array.isArray(bestSize?.sizes) ? bestSize.sizes : []
        mediaFileSize = Number(
          progressiveSizes.length > 0
            ? progressiveSizes[progressiveSizes.length - 1]
            : bestSize?.size || 0
        ) || undefined
        mediaDcId = photo.dcId ? Number(photo.dcId) : undefined

        mediaLocation = {
          _: 'inputPhotoFileLocation',
          id: photo.id,
          accessHash: photo.accessHash,
          fileReference: photo.fileReference || Buffer.alloc(0),
          thumbSize: bestSize?.type || 'y',
        }
        mimeType = 'image/jpeg'
        ext = '.jpg'
      } else if (media._ === 'messageMediaDocument' && media.document) {
        const doc = media.document
        const hasVideoAttribute =
          Array.isArray(doc.attributes) &&
          doc.attributes.some(
            (a: any) =>
              a?._ === 'documentAttributeVideo' || a?._ === 'documentAttributeAnimated'
          )
        isVideo = hasVideoAttribute || /^video\//i.test(doc.mimeType || '')
        mimeType = doc.mimeType || ''

        if (!doc.id || !doc.accessHash) {
          return { error: 'This story document has no download location.' }
        }

        mediaLocation = {
          _: 'inputDocumentFileLocation',
          id: doc.id,
          accessHash: doc.accessHash,
          fileReference: doc.fileReference || Buffer.alloc(0),
          thumbSize: '',
        }
        mediaDcId = doc.dcId ? Number(doc.dcId) : undefined
        mediaFileSize = Number(doc.size || 0) || undefined

        if (/^video\/mp4/i.test(mimeType)) ext = '.mp4'
        else if (/^video\/webm/i.test(mimeType)) ext = '.webm'
        else if (/^video\//i.test(mimeType)) ext = '.video'
        else if (/^image\/jpe?g/i.test(mimeType)) ext = '.jpg'
        else if (/^image\/png/i.test(mimeType)) ext = '.png'
        else if (/^image\/webp/i.test(mimeType)) ext = '.webp'
        else if (/^image\/gif/i.test(mimeType)) ext = '.gif'
        else if (/^image\//i.test(mimeType)) ext = '.img'
        else ext = '.bin'
      } else {
        return { error: 'Unsupported story media type.' }
      }

      const safePeer = String(peerId).replace(/[^a-zA-Z0-9_-]/g, '_')
      const cachePrefix = `story_${accountId}_${safePeer}_${Number(storyId)}`
      let cachedFile: string | null = null

      try {
        const candidateExts = ['.mp4', '.jpg', '.webp', '.png', '.bin']
        for (const ext of candidateExts) {
          const existingPath = path.join(this.mediaDir, `${cachePrefix}${ext}`)
          if (fs.existsSync(existingPath)) {
            if (fs.statSync(existingPath).size > 0) {
              cachedFile = existingPath
              break
            } else {
              try { fs.unlinkSync(existingPath) } catch (_) {}
            }
          }
        }
      } catch (_) {
        // media dir may not exist yet
      }

      if (!cachedFile) {
        cachedFile = path.join(this.mediaDir, `${cachePrefix}${ext}`)
        await holder.client.downloadToFile(cachedFile, mediaLocation, {
          partSize: 512,
          dcId: mediaDcId,
          fileSize: mediaFileSize,
        } as any)
      }

      if (!fs.existsSync(cachedFile) || fs.statSync(cachedFile).size === 0) {
        return { error: 'Story media download failed.' }
      }

      return {
        mediaUrl: `guidegram-media://${cachedFile.replace(/\\/g, '/')}`,
        isVideo,
        mimeType: mimeType || undefined,
      }
    } catch (err: any) {
      Logger.warn(
        `[AccountManager] getStoryMedia error for ${peerId}/${storyId}:`,
        err?.message || err
      )
      return { error: err?.message || 'Failed to load story media.' }
    }
  },
} satisfies ThisType<ManagerContext>
