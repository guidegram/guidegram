import fs from 'fs'
import zlib from 'zlib'
import path from 'path'
import type { StickerDocMeta } from '../types'
import type { ManagerContext } from './managerContext'

export type DetectedStickerMedia =
  | { kind: 'lottie'; ext: '.json'; data: any; jsonStr: string }
  | { kind: 'video'; ext: '.webm' | '.mp4' }
  | { kind: 'image'; ext: '.webp' | '.png' | '.jpg' | '.gif' }

export function isValidLottieJson(data: any): boolean {
  return Boolean(data && typeof data === 'object' && Array.isArray(data.layers) && data.layers.length > 0)
}

export function detectStickerMediaFromBuffer(buffer: Buffer): DetectedStickerMedia | null {
  if (!buffer || buffer.length < 3) return null

  // Check if gzipped Lottie (.tgs): magic bytes 0x1f, 0x8b
  if (buffer[0] === 0x1f && buffer[1] === 0x8b) {
    try {
      const unzipped = zlib.gunzipSync(buffer)
      const jsonStr = unzipped.toString('utf8')
      const jsonData = JSON.parse(jsonStr)
      if (!isValidLottieJson(jsonData)) return null
      return { kind: 'lottie', ext: '.json', data: jsonData, jsonStr }
    } catch {
      return null
    }
  }

  // Binary media formats require at least 12 bytes
  if (buffer.length < 12) return null

  // WebM video: 0x1A 0x45 0xDF 0xA3
  if (buffer[0] === 0x1a && buffer[1] === 0x45 && buffer[2] === 0xdf && buffer[3] === 0xa3) {
    return { kind: 'video', ext: '.webm' }
  }

  // MP4 video: 'ftyp' at offset 4..8
  if (buffer.subarray(4, 8).toString('ascii') === 'ftyp') {
    return { kind: 'video', ext: '.mp4' }
  }

  // GIF image: 'GIF87a' or 'GIF89a'
  const gifSig = buffer.subarray(0, 6).toString('ascii')
  if (gifSig === 'GIF87a' || gifSig === 'GIF89a') {
    return { kind: 'image', ext: '.gif' }
  }

  // WebP image: 'RIFF' at 0..4 and 'WEBP' at 8..12
  if (buffer.subarray(0, 4).toString('ascii') === 'RIFF' && buffer.subarray(8, 12).toString('ascii') === 'WEBP') {
    return { kind: 'image', ext: '.webp' }
  }

  // PNG image: 0x89 0x50 0x4E 0x47
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
    return { kind: 'image', ext: '.png' }
  }

  // JPEG image: 0xFF 0xD8 0xFF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { kind: 'image', ext: '.jpg' }
  }

  return null
}

export function validateCachedStickerFile(
  filePath: string,
  expectedExt: string
): { valid: true; format: 'lottie' | 'video' | 'image'; data?: any } | { valid: false } {
  try {
    if (!fs.existsSync(filePath)) return { valid: false }
    const stat = fs.statSync(filePath)
    if (!stat.isFile() || stat.size === 0) {
      try { fs.unlinkSync(filePath) } catch {}
      return { valid: false }
    }

    if (expectedExt === '.json') {
      const rawJson = fs.readFileSync(filePath, 'utf8')
      const parsed = JSON.parse(rawJson)
      if (!isValidLottieJson(parsed)) {
        try { fs.unlinkSync(filePath) } catch {}
        return { valid: false }
      }
      return { valid: true, format: 'lottie', data: parsed }
    }

    if (expectedExt === '.tgs') {
      const buf = fs.readFileSync(filePath)
      const detected = detectStickerMediaFromBuffer(buf)
      if (!detected || detected.kind !== 'lottie') {
        try { fs.unlinkSync(filePath) } catch {}
        return { valid: false }
      }
      return { valid: true, format: 'lottie', data: detected.data }
    }

    if (stat.size < 12) {
      try { fs.unlinkSync(filePath) } catch {}
      return { valid: false }
    }

    const header = Buffer.alloc(16)
    const fd = fs.openSync(filePath, 'r')
    try {
      const bytesRead = fs.readSync(fd, header, 0, 16, 0)
      if (bytesRead < 12) {
        try { fs.unlinkSync(filePath) } catch {}
        return { valid: false }
      }
    } finally {
      try { fs.closeSync(fd) } catch {}
    }

    const detected = detectStickerMediaFromBuffer(header)
    if (!detected || detected.ext !== expectedExt) {
      try { fs.unlinkSync(filePath) } catch {}
      return { valid: false }
    }

    return { valid: true, format: detected.kind }
  } catch {
    try {
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath)
    } catch {}
    return { valid: false }
  }
}

export function recordStickerDocMeta(
  ctx: ManagerContext,
  accountId: string,
  doc: any,
  setId?: string,
  setAccessHash?: string
): void {
  const docId = doc?.id?.toString?.()
  if (!docId) return

  const keyAccount = `${accountId}_${docId}`
  const prev = ctx.stickerDocMetaCache.get(keyAccount) || ctx.stickerDocMetaCache.get(docId)
  const fileRefHex = doc.fileReference
    ? Buffer.isBuffer(doc.fileReference)
      ? doc.fileReference.toString('hex')
      : Buffer.from(doc.fileReference).toString('hex')
    : prev?.fileReferenceHex

  const nextMeta: StickerDocMeta = {
    accountId,
    dcId: typeof doc.dcId === 'number' && doc.dcId > 0 ? doc.dcId : prev?.dcId,
    mimeType: typeof doc.mimeType === 'string' && doc.mimeType ? doc.mimeType : prev?.mimeType,
    accessHash: doc.accessHash !== undefined && doc.accessHash !== null ? doc.accessHash.toString() : prev?.accessHash,
    fileReferenceHex: fileRefHex,
    setId: setId || prev?.setId,
    setAccessHash: setAccessHash || prev?.setAccessHash,
  }

  ctx.stickerDocMetaCache.delete(keyAccount)
  ctx.stickerDocMetaCache.set(keyAccount, nextMeta)
  ctx.stickerDocMetaCache.delete(docId)
  ctx.stickerDocMetaCache.set(docId, nextMeta)
  if (ctx.stickerDocMetaCache.size > 3000) {
    ctx.trimMapToLimit(ctx.stickerDocMetaCache, 3000, 2000)
  }
}

export const stickersEditSendManagerPart2Methods = {
  processDownloadedSticker(stickerId: string, rawFile: string): any {
    try {
      if (!fs.existsSync(rawFile)) return null
      const stat = fs.statSync(rawFile)
      if (!stat.isFile() || stat.size === 0) {
        try { fs.unlinkSync(rawFile) } catch {}
        return null
      }

      const buffer = fs.readFileSync(rawFile)
      const detected = detectStickerMediaFromBuffer(buffer)
      if (!detected) {
        try { fs.unlinkSync(rawFile) } catch {}
        return null
      }

      if (detected.kind === 'lottie') {
        const lottieCache = path.join(this.mediaDir, `sticker_${stickerId}.json`)
        const tmpJson = `${lottieCache}.${process.pid}.${Date.now()}.tmp`
        fs.writeFileSync(tmpJson, detected.jsonStr, 'utf8')
        fs.renameSync(tmpJson, lottieCache)
        if (rawFile !== lottieCache) {
          try { fs.unlinkSync(rawFile) } catch {}
        }
        return { format: 'lottie', data: detected.data }
      }

      const targetCache = path.join(this.mediaDir, `sticker_${stickerId}${detected.ext}`)
      const existingCheck = fs.existsSync(targetCache)
        ? validateCachedStickerFile(targetCache, detected.ext)
        : { valid: false as const }

      if (!existingCheck.valid) {
        const tmpTarget = `${targetCache}.${process.pid}.${Date.now()}.tmp`
        fs.copyFileSync(rawFile, tmpTarget)
        fs.renameSync(tmpTarget, targetCache)
      }

      if (rawFile !== targetCache) {
        try { fs.unlinkSync(rawFile) } catch {}
      }

      return { format: detected.kind, url: `guidegram-media://${targetCache.replace(/\\/g, '/')}` }
    } catch {
      try {
        if (fs.existsSync(rawFile)) fs.unlinkSync(rawFile)
      } catch {}
      return null
    }
  },
} satisfies ThisType<ManagerContext>
