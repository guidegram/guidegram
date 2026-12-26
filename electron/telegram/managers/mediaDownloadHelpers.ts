import path from 'path'
import { tl } from '@mtcute/core'
import { TelegramClient } from '@mtcute/node'
import { parallelDownloadDocument } from '../helpers/mediaHelpers'
import { ManagerContext } from './managerContext'

export interface MediaDownloadTarget {
  ext: string
  fileLocation: tl.TypeInputFileLocation
  mediaFileSize: number
  isDocOrVideo: boolean
  docObj: any
}

export function resolveDownloadTargetFromMsg(targetMsg: any, thumb: boolean): MediaDownloadTarget | null {
  let ext = '.bin'
  let fileLocation: tl.TypeInputFileLocation | null = null
  let mediaFileSize = 0
  let isDocOrVideo = false
  let docObj: any = null

  if (targetMsg.media._ === 'messageMediaPhoto' && targetMsg.media.photo && (targetMsg.media.photo as any)._ === 'photo') {
    const photo = targetMsg.media.photo as any
    ext = '.jpg'
    let targetThumbSize = ''
    let targetFullSize = 'y'
    if (Array.isArray(photo.sizes) && photo.sizes.length > 0) {
      const downloadableSizes = photo.sizes.filter(
        (s: any) => s && s._ !== 'photoStrippedSize' && s._ !== 'photoPathSize' && s.type && s.type !== 'i' && s.type !== 'j'
      )
      if (thumb) {
        if (downloadableSizes.length === 0) return null
        const thumbCandidate =
          downloadableSizes.find((s: any) => s.type === 'm') ||
          downloadableSizes.find((s: any) => s.type === 's') ||
          downloadableSizes[0]
        targetThumbSize = thumbCandidate.type
      } else {
        const progressive = downloadableSizes.filter(
          (s: any) => s._ === 'photoSize' || s._ === 'photoSizeProgressive'
        )
        if (progressive.length > 0) {
          const largest = progressive.reduce(
            (max: any, cur: any) =>
              ((cur.size || (cur.w * cur.h) || 0) > (max.size || (max.w * max.h) || 0) ? cur : max),
            progressive[0]
          )
          if (largest?.type) targetFullSize = largest.type
        } else if (downloadableSizes.length > 0) {
          const lastSize = downloadableSizes[downloadableSizes.length - 1]
          if (lastSize?.type) targetFullSize = lastSize.type
        }
      }
    } else if (thumb) {
      return null
    }

    fileLocation = {
      _: 'inputPhotoFileLocation',
      id: photo.id,
      accessHash: photo.accessHash,
      fileReference: photo.fileReference || Buffer.alloc(0),
      thumbSize: thumb ? targetThumbSize : targetFullSize,
    }
  } else if (targetMsg.media._ === 'messageMediaDocument' && targetMsg.media.document && (targetMsg.media.document as any)._ === 'document') {
    const doc = targetMsg.media.document as any
    docObj = doc
    mediaFileSize = Number(doc.size || 0)
    isDocOrVideo = true
    const mime = doc.mimeType || ''
    if (mime === 'application/x-tgsticker' || mime.includes('tgsticker')) ext = '.tgs'
    else if (mime.includes('video/mp4') || mime.includes('mp4')) ext = '.mp4'
    else if (mime.includes('webm')) ext = '.webm'
    else if (mime.includes('webp')) ext = '.webp'
    else if (mime.includes('image/gif')) ext = '.gif'
    else if (mime.includes('audio/ogg') || mime.includes('ogg')) ext = '.ogg'
    else if (mime.includes('audio/mpeg') || mime.includes('mp3')) ext = '.mp3'
    else if (mime.includes('image/jpeg')) ext = '.jpg'
    else if (mime.includes('image/png')) ext = '.png'
    else if (mime.includes('pdf')) ext = '.pdf'
    else {
      const fnAttr = doc.attributes?.find((a: any) => a._ === 'documentAttributeFilename')
      if (fnAttr?.fileName) {
        const parsedExt = path.extname(fnAttr.fileName)
        if (parsedExt) ext = parsedExt
      }
    }

    let docThumbSize = ''
    if (thumb) {
      const downloadableThumbs = Array.isArray(doc.thumbs)
        ? doc.thumbs.filter(
            (x: any) =>
              x &&
              x._ !== 'photoStrippedSize' &&
              x._ !== 'photoPathSize' &&
              x.type &&
              x.type !== 'i' &&
              x.type !== 'j'
          )
        : []
      if (downloadableThumbs.length === 0) return null
      const t = downloadableThumbs.find((x: any) => x.type === 'm') || downloadableThumbs[0]
      docThumbSize = t.type
    }

    fileLocation = {
      _: 'inputDocumentFileLocation',
      id: doc.id,
      accessHash: doc.accessHash,
      fileReference: doc.fileReference || Buffer.alloc(0),
      thumbSize: docThumbSize,
    }
  }

  if (!fileLocation) {
    const rawLoc = targetMsg.media.photo || targetMsg.media.document
    if (!rawLoc) return null
    fileLocation = rawLoc as tl.TypeInputFileLocation
  }

  return { ext, fileLocation: fileLocation as tl.TypeInputFileLocation, mediaFileSize, isDocOrVideo, docObj }
}

export async function executeMediaDownloadToPath(
  ctx: ManagerContext,
  client: TelegramClient,
  accountId: string,
  chatId: string,
  messageId: number,
  thumb: boolean,
  cacheKey: string,
  cachedPath: string,
  msg: any,
  dlTarget: MediaDownloadTarget
): Promise<void> {
  const abortController = new AbortController()
  ctx.activeMediaDownloads.set(cacheKey, {
    abort: () => abortController.abort(),
    isCancelled: () => abortController.signal.aborted,
  })

  const isTurboParallel = !thumb && dlTarget.isDocOrVideo && dlTarget.mediaFileSize > 10 * 1024 * 1024

  if (isTurboParallel && dlTarget.docObj) {
    await parallelDownloadDocument(client, dlTarget.docObj, cachedPath, {
      partSizeKB: 512,
      workers: 24,
      abortSignal: abortController.signal,
      isCancelled: () => abortController.signal.aborted,
      onProgress: (progress, received, total) => {
        const safeTotal = Number.isFinite(total) && total > 0 ? total : 0
        const safeProgress = Number.isFinite(progress) ? progress : 0
        ctx.onEventCallback?.('telegram:download-progress', {
          accountId,
          chatId,
          messageId,
          isThumb: false,
          progress: safeProgress,
          bytesReceived: Number.isFinite(received) && received > 0 ? received : 0,
          totalBytes: safeTotal,
        })
      },
    })
  } else {
    const dcId = (dlTarget.fileLocation as any).dcId || (msg.media?.photo as any)?.dcId || dlTarget.docObj?.dcId
    await client.downloadToFile(cachedPath, dlTarget.fileLocation as any, {
      partSize: 512,
      dcId,
      abortSignal: abortController.signal,
      progressCallback: (received, total) => {
        const safeTotal = Number.isFinite(total) && total > 0 ? total : 0
        const safeReceived = Number.isFinite(received) && received > 0 ? received : 0
        const progress = safeTotal > 0 ? Math.min(100, Math.round((safeReceived / safeTotal) * 100)) : 0
        ctx.onEventCallback?.('telegram:download-progress', {
          accountId,
          chatId,
          messageId,
          isThumb: Boolean(thumb),
          progress,
          bytesReceived: safeReceived,
          totalBytes: safeTotal,
        })
      },
    })
  }
  ctx.activeMediaDownloads.delete(cacheKey)
}
