import fs from 'fs'
import zlib from 'zlib'
import path from 'path'
import { ManagerContext } from './managerContext'

export const stickersEditSendManagerPart2Methods = {
  processDownloadedSticker(stickerId: string, rawFile: string): any {
    try {
      const buffer = fs.readFileSync(rawFile)
      // Check if gzipped Lottie (.tgs): magic bytes 0x1f, 0x8b
      if (buffer.length > 2 && buffer[0] === 0x1f && buffer[1] === 0x8b) {
        try {
          const unzipped = zlib.gunzipSync(buffer)
          const jsonStr = unzipped.toString('utf8')
          const jsonData = JSON.parse(jsonStr)
          const lottieCache = path.join(this.mediaDir, `sticker_${stickerId}.json`)
          fs.writeFileSync(lottieCache, jsonStr, 'utf8')
          return { format: 'lottie', data: jsonData }
        } catch (_) {}
      }

      // Check if WebM video: magic bytes 0x1A 0x45 0xDF 0xA3
      if (buffer.length > 4 && buffer[0] === 0x1a && buffer[1] === 0x45 && buffer[2] === 0xdf && buffer[3] === 0xa3) {
        const webmCache = path.join(this.mediaDir, `sticker_${stickerId}.webm`)
        if (!fs.existsSync(webmCache)) {
          fs.copyFileSync(rawFile, webmCache)
        }
        return { format: 'video', url: `guidegram-media://${webmCache.replace(/\\/g, '/')}` }
      }

      // Check if MP4 video (Telegram saved GIFs): magic bytes 'ftyp' at offset 4
      if (buffer.length > 8 && buffer.subarray(4, 8).toString('ascii') === 'ftyp') {
        const mp4Cache = path.join(this.mediaDir, `sticker_${stickerId}.mp4`)
        if (!fs.existsSync(mp4Cache)) {
          fs.copyFileSync(rawFile, mp4Cache)
        }
        return { format: 'video', url: `guidegram-media://${mp4Cache.replace(/\\/g, '/')}` }
      }

      // Check if GIF image: magic bytes 'GIF'
      if (buffer.length > 3 && buffer.subarray(0, 3).toString('ascii') === 'GIF') {
        const gifCache = path.join(this.mediaDir, `sticker_${stickerId}.gif`)
        if (!fs.existsSync(gifCache)) {
          fs.copyFileSync(rawFile, gifCache)
        }
        return { format: 'image', url: `guidegram-media://${gifCache.replace(/\\/g, '/')}` }
      }

      // Default to WebP image
      const webpCache = path.join(this.mediaDir, `sticker_${stickerId}.webp`)
      if (!fs.existsSync(webpCache)) {
        fs.copyFileSync(rawFile, webpCache)
      }
      return { format: 'image', url: `guidegram-media://${webpCache.replace(/\\/g, '/')}` }
    } catch (_) {
      return `guidegram-media://${rawFile.replace(/\\/g, '/')}`
    }
  },
} satisfies ThisType<ManagerContext>
