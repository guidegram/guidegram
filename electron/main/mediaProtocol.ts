import { protocol, net, type Session } from 'electron'
import path from 'path'
import fs from 'fs'
import { pathToFileURL } from 'url'
import { Logger } from '../telegram/logger'
import { StorageGuardrails } from '../storageGuardrails'
import { MediaStreamValidator } from '../mediaStreamValidator'
import { mainContext } from './context'

let defaultProtocolRegistered = false
const registeredPartitionSessions = new WeakSet<Session>()

async function handleGuidegramMediaRequest(request: Request): Promise<Response> {
  try {
    const url = new URL(request.url)
    let decodedPath = ''
    if (url.searchParams.has('path')) {
      decodedPath = url.searchParams.get('path')!
    } else if (/^[a-zA-Z]$/.test(url.host)) {
      decodedPath = `${url.host}:${decodeURIComponent(url.pathname)}`
    } else if (/^[a-zA-Z]:/.test(url.host)) {
      decodedPath = `${url.host}${decodeURIComponent(url.pathname)}`
    } else {
      const raw = url.pathname.replace(/^\/+/, '')
      decodedPath = decodeURIComponent(raw)
    }

    if (process.platform === 'win32') {
      if (/^\/?[a-zA-Z]:/.test(decodedPath)) {
        decodedPath = decodedPath.replace(/^\/+/, '')
      } else if (/^[a-zA-Z]\//.test(decodedPath)) {
        decodedPath = decodedPath.charAt(0) + ':/' + decodedPath.slice(2)
      }
    }

    decodedPath = path.normalize(decodedPath)

    if (!StorageGuardrails.isPathWithinAuthorizedBounds(decodedPath)) {
      Logger.warn(`[Protocol] Access denied: "${decodedPath}" is outside authorized storage bounds.`)
      return new Response('Access Denied: Path outside authorized storage bounds', { status: 403 })
    }

    if (!fs.existsSync(decodedPath)) {
      Logger.warn(`[Protocol] File not found: "${decodedPath}" from request "${request.url}"`)
      return new Response('Media file not found', { status: 404 })
    }

    const rangeHeader = request.headers.get('Range') || request.headers.get('range')
    try {
      const fileUrl = pathToFileURL(decodedPath).toString()
      return await net.fetch(fileUrl, {
        headers: rangeHeader ? { Range: rangeHeader } : undefined,
      })
    } catch (_) {
      return await MediaStreamValidator.createMediaResponse(decodedPath, rangeHeader)
    }
  } catch (err) {
    Logger.error('[Protocol] Failed to serve guidegram-media request:', err)
    return new Response('Media error', { status: 500 })
  }
}

async function handleTelegramPhotoRequest(request: Request): Promise<Response> {
  try {
    const url = new URL(request.url)
    const rawId = url.hostname || url.pathname.replace(/^\/+/, '')
    const photoId = decodeURIComponent(rawId).trim()
    const accountManager = mainContext.accountManager
    if (!photoId || !accountManager) {
      return new Response('Photo not found', { status: 404 })
    }
    const filePath = await accountManager.resolveRichPhoto(photoId)
    if (!filePath || !fs.existsSync(filePath)) {
      return new Response('Photo not found', { status: 404 })
    }
    try {
      return await net.fetch(pathToFileURL(filePath).toString())
    } catch (_) {
      return await MediaStreamValidator.createMediaResponse(filePath, null)
    }
  } catch (err) {
    Logger.error('[Protocol] Failed to serve telegram-photo request:', err)
    return new Response('Photo error', { status: 500 })
  }
}

export function registerMediaProtocols(targetSession?: Session): void {
  if (targetSession) {
    if (registeredPartitionSessions.has(targetSession)) return
    registeredPartitionSessions.add(targetSession)
    targetSession.protocol.handle('guidegram-media', handleGuidegramMediaRequest)
    targetSession.protocol.handle('telegram-photo', handleTelegramPhotoRequest)
    return
  }

  if (defaultProtocolRegistered) return
  defaultProtocolRegistered = true
  protocol.handle('guidegram-media', handleGuidegramMediaRequest)
  protocol.handle('telegram-photo', handleTelegramPhotoRequest)
}
