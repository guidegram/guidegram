import { TelegramClient } from '@mtcute/node'
import { ProgressThrottler } from './peerHelpers'
import {
  decodeMtprotoWaveform as rustDecodeMtprotoWaveform,
  encodeMtprotoWaveform as rustEncodeMtprotoWaveform,
  normalizeWaveformSamples as rustNormalizeWaveformSamples,
} from '../../native/rustCore.ts'

export interface ParallelDownloadOptions {
  workers?: number
  partSizeKB?: number
  onProgress?: (percent: number, received: number, total: number) => void
  isCancelled?: () => boolean
  abortSignal?: AbortSignal
}

export async function parallelDownloadDocument(
  client: TelegramClient,
  doc: any,
  destinationPath: string,
  options?: ParallelDownloadOptions
): Promise<void> {
  const throttler = new ProgressThrottler((percent, extra) => {
    options?.onProgress?.(percent, extra?.downloadedBytes ?? 0, extra?.fileSize ?? 0)
  })
  throttler.update(0, { downloadedBytes: 0, fileSize: Number(doc.size || 0) })
  const abortController = new AbortController()
  if (options?.abortSignal) options.abortSignal.addEventListener('abort', () => abortController.abort())
  if (options?.isCancelled) {
    const checkInterval = setInterval(() => {
      if (options.isCancelled?.()) {
        clearInterval(checkInterval)
        abortController.abort()
      }
    }, 200)
    abortController.signal.addEventListener('abort', () => clearInterval(checkInterval))
  }

  const targetLocation =
    doc && doc._ === 'document' && doc.id && doc.accessHash
      ? {
          _: 'inputDocumentFileLocation',
          id: doc.id,
          accessHash: doc.accessHash,
          fileReference: doc.fileReference || Buffer.alloc(0),
          thumbSize: '',
        }
      : doc

  await client.downloadToFile(destinationPath, targetLocation as any, {
    partSize: options?.partSizeKB ? Math.min(512, Math.max(64, Math.floor(options.partSizeKB / 4) * 4)) : 512,
    fileSize: Number(doc.size || 0),
    abortSignal: abortController.signal,
    progressCallback: (downloaded, total) => {
      const percent = total > 0 ? Math.min(100, Math.round((downloaded / total) * 100)) : 0
      throttler.update(percent, { downloadedBytes: downloaded, fileSize: total })
    },
  })
}

const JPEG_HEADER = Buffer.from(
  'ffd8ffe000104a46494600010100000100010000ffdb004300281c1e231e19282321232d2b28303c64413c37373c7b585d4964918099968f808c8aa0b4e6c3a0aad8ad8a8cc8ffcbdaeef5ffffff9bc1fffffffafee6fdfff8ffdb0043012b2d2d3c353c76414176f8a58ca5f8f8f8f8f8f8f8f8f8f8f8f8f8f8f8f8f8f8f8f8f8f8f8f8f8f8f8f8f8f8f8f8f8f8f8f8f8f8f8f8f8f8f8f8f8f8f8f8f8f8ffc00011080000000003012200021101031101ffc4001f0000010501010101010100000000000000000102030405060708090a0bffc400b5100002010303020403050504040000017d01020300041105122131410613516107227114328191a1082342b1c11552d1f02433627282090a161718191a25262728292a3435363738393a434445464748494a535455565758595a636465666768696a737475767778797a838485868788898a92939495969798999aa2a3a4a5a6a7a8a9aab2b3b4b5b6b7b8b9bac2c3c4c5c6c7c8c9cad2d3d4d5d6d7d8d9dae1e2e3e4e5e6e7e8e9eaf1f2f3f4f5f6f7f8f9faffc4001f0100030101010101010101010000000000000102030405060708090a0bffc400b51100020102040403040705040400010277000102031104052131061241510761711322328108144291a1b1c109233352f0156272d10a162434e125f11718191a262728292a35363738393a434445464748494a535455565758595a62636465666768696a72737475767778797a82838485868788898a92939495969798999aa2a3a4a5a6a7a8a9aab2b3b4b5b6b7b8b9bac2c3c4c5c6c7c8c9cad2d3d4d5d6d7d8d9dae2e3e4e5e6e7e8e9eaf2f3f4f5f6f7f8f9faffda000c03010002110311003f00',
  'hex'
)
const JPEG_FOOTER = Buffer.from([0xff, 0xd9])

export function strippedThumbToDataUrl(bytes: Uint8Array | Buffer): string | null {
  if (!bytes || bytes.length < 3) return null
  try {
    const b = Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes)
    if (b[0] === 0x01) {
      const header = Buffer.from(JPEG_HEADER)
      header[164] = b[1]
      header[166] = b[2]
      return `data:image/jpeg;base64,${Buffer.concat([header, b.subarray(3), JPEG_FOOTER]).toString('base64')}`
    } else if (b[0] === 0xff && b[1] === 0xd8) {
      return `data:image/jpeg;base64,${b.toString('base64')}`
    } else if (b.length > 12 && b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') {
      return `data:image/webp;base64,${b.toString('base64')}`
    } else if (b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) {
      return `data:image/png;base64,${b.toString('base64')}`
    }
    return null
  } catch (_) {
    return null
  }
}

export function extractStrippedThumb(mediaObj: any): string | undefined {
  if (!mediaObj) return undefined
  if (mediaObj.strippedThumb) return strippedThumbToDataUrl(mediaObj.strippedThumb) || undefined
  if (mediaObj.stripped_thumb) return strippedThumbToDataUrl(mediaObj.stripped_thumb) || undefined
  if (Array.isArray(mediaObj.sizes)) {
    for (const s of mediaObj.sizes) {
      if ((s._ === 'photoStrippedSize' || s._ === 'photoCachedSize') && s.bytes) {
        const u = strippedThumbToDataUrl(s.bytes)
        if (u) return u
      }
    }
  }
  if (Array.isArray(mediaObj.thumbs)) {
    for (const t of mediaObj.thumbs) {
      if ((t._ === 'photoStrippedSize' || t._ === 'photoCachedSize') && t.bytes) {
        const u = strippedThumbToDataUrl(t.bytes)
        if (u) return u
      }
    }
  }
  if (Array.isArray(mediaObj.videoThumbs)) {
    for (const t of mediaObj.videoThumbs) {
      if ((t._ === 'photoStrippedSize' || t._ === 'photoCachedSize') && t.bytes) {
        const u = strippedThumbToDataUrl(t.bytes)
        if (u) return u
      }
    }
  }
  if ((mediaObj._ === 'photoStrippedSize' || mediaObj._ === 'photoCachedSize') && mediaObj.bytes) {
    return strippedThumbToDataUrl(mediaObj.bytes) || undefined
  }
  return undefined
}

export function extractMediaDimensions(mediaObj: any): { mediaWidth?: number; mediaHeight?: number } {
  if (!mediaObj) return {}
  let mediaWidth: number | undefined
  let mediaHeight: number | undefined

  if (Array.isArray(mediaObj.sizes)) {
    let maxArea = 0
    for (const s of mediaObj.sizes) {
      if (typeof s?.w === 'number' && typeof s?.h === 'number' && s.w > 0 && s.h > 0) {
        const area = s.w * s.h
        if (area > maxArea) {
          maxArea = area
          mediaWidth = s.w
          mediaHeight = s.h
        }
      }
    }
  }

  if (Array.isArray(mediaObj.attributes)) {
    for (const attr of mediaObj.attributes) {
      if ((attr._ === 'documentAttributeVideo' || attr._ === 'documentAttributeImageSize') && attr.w && attr.h) {
        mediaWidth = attr.w
        mediaHeight = attr.h
        break
      }
    }
  }

  if (!mediaWidth && Array.isArray(mediaObj.thumbs)) {
    for (const t of mediaObj.thumbs) {
      if (typeof t?.w === 'number' && typeof t?.h === 'number' && t.w > 0 && t.h > 0) {
        mediaWidth = t.w
        mediaHeight = t.h
        break
      }
    }
  }

  if (!mediaWidth) {
    const rawBytes = mediaObj.strippedThumb || mediaObj.stripped_thumb
    if (rawBytes) {
      const b = Buffer.isBuffer(rawBytes) ? rawBytes : Buffer.from(rawBytes)
      if (b && b[0] === 0x01 && b.length > 2 && b[1] > 0 && b[2] > 0) {
        mediaHeight = b[1]
        mediaWidth = b[2]
      }
    }
  }

  if (!mediaWidth && Array.isArray(mediaObj.sizes)) {
    for (const s of mediaObj.sizes) {
      if ((s._ === 'photoStrippedSize' || s._ === 'photoCachedSize') && s.bytes) {
        const b = Buffer.isBuffer(s.bytes) ? s.bytes : Buffer.from(s.bytes)
        if (b && b[0] === 0x01 && b.length > 2 && b[1] > 0 && b[2] > 0) {
          mediaHeight = b[1]
          mediaWidth = b[2]
          break
        }
      }
    }
  }

  return { mediaWidth, mediaHeight }
}

export function decodeMtprotoWaveform(waveformBuffer?: any): number[] | undefined {
  if (!waveformBuffer || waveformBuffer.length === 0) return undefined
  try {
    const buf = Buffer.isBuffer(waveformBuffer) ? waveformBuffer : Buffer.from(waveformBuffer)
    if (Math.floor((buf.length * 8) / 5) <= 0) return undefined
    const result = rustDecodeMtprotoWaveform(buf)
    return result.length > 0 ? result : undefined
  } catch {
    return undefined
  }
}

export function encodeMtprotoWaveform(samples?: number[]): Buffer {
  if (!samples || samples.length === 0) return Buffer.alloc(0)
  return rustEncodeMtprotoWaveform(samples)
}

export function normalizeWaveformSamples(samples: number[], targetBars = 32): number[] {
  if (!samples || samples.length === 0) return Array(targetBars).fill(0)
  return rustNormalizeWaveformSamples(samples, targetBars)
}
