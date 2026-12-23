import fs from 'fs'
import path from 'path'
import { Long } from '@mtcute/core'
import { Logger } from '../logger'
import { ManagerContext } from './managerContext'

export async function downloadAndCacheProfilePhoto(
  ctx: ManagerContext,
  accountId: string,
  peerId: string,
  isBig: boolean,
  forceRefresh: boolean
): Promise<string | null> {
  const holder = ctx.clients.get(accountId)
  const client = holder?.client
  if (!client) return null

  const cacheKey = `${accountId}_${peerId}${isBig ? '_big' : ''}`
  try {
    const isSelf = peerId === accountId || peerId === 'self' || peerId === 'me'
    const baseName = `${accountId}_${peerId}${isBig ? '_big' : ''}.jpg`
    const cleanPeerId = peerId.replace(/^-100/, '').replace(/^-/, '')
    const markedPeerId = `-100${cleanPeerId}`
    const candidateFiles = isBig
      ? [
          path.join(ctx.avatarsDir, `avatar_${baseName}`),
          path.join(ctx.avatarsDir, baseName),
          path.join(ctx.avatarsDir, `avatar_${accountId}_${markedPeerId}_big.jpg`),
          path.join(ctx.avatarsDir, `avatar_${accountId}_${cleanPeerId}_big.jpg`),
        ]
      : [
          path.join(ctx.avatarsDir, `avatar_${baseName}`),
          path.join(ctx.avatarsDir, baseName),
          path.join(ctx.avatarsDir, `avatar_${accountId}_${peerId}.jpg`),
          path.join(ctx.avatarsDir, `avatar_${accountId}_${markedPeerId}.jpg`),
          path.join(ctx.avatarsDir, `avatar_${accountId}_${cleanPeerId}.jpg`),
          path.join(ctx.avatarsDir, `${accountId}_${peerId}.jpg`),
        ]

    if (forceRefresh) {
      ctx.avatarCache.delete(cacheKey)
      if (isSelf) {
        ctx.peerPhotos.delete(`${accountId}_${peerId}`)
        ctx.peerBigPhotos.delete(`${accountId}_${peerId}`)
      }
      for (const p of candidateFiles) {
        try {
          if (fs.existsSync(p)) fs.unlinkSync(p)
        } catch {}
      }
    } else {
      for (const p of candidateFiles) {
        if (fs.existsSync(p)) {
          try {
            const stat = fs.statSync(p)
            if (stat.size === 0) {
              fs.unlinkSync(p)
            } else if (stat.size > 500) {
              const data = await fs.promises.readFile(p)
              if (data.length > 0) {
                const dataUrl = `data:image/jpeg;base64,${data.toString('base64')}`
                ctx.avatarCache.set(cacheKey, dataUrl)
                ctx.onEventCallback?.('telegram:user-avatar-updated', {
                  accountId,
                  userId: peerId,
                  peerId,
                  avatarUrl: dataUrl,
                })
                return dataUrl
              }
            }
          } catch {}
        }
      }
    }

    const avatarFile = candidateFiles[0]

    const photoLoc = isBig
      ? ctx.peerBigPhotos.get(`${accountId}_${peerId}`) ||
        ctx.peerBigPhotos.get(`${accountId}_${markedPeerId}`)
      : ctx.peerPhotos.get(`${accountId}_${peerId}`) ||
        ctx.peerPhotos.get(`${accountId}_${markedPeerId}`) ||
        ctx.peerBigPhotos.get(`${accountId}_${peerId}`) ||
        ctx.peerBigPhotos.get(`${accountId}_${markedPeerId}`)

    if (photoLoc) {
      await client.downloadToFile(avatarFile, photoLoc).catch(() => {})
    }

    if (!fs.existsSync(avatarFile) && isSelf) {
      const me: any = await client.getMe().catch(() => null)
      if (me?.photo) {
        if (me.photo.small) ctx.peerPhotos.set(`${accountId}_${peerId}`, me.photo.small)
        if (me.photo.big) ctx.peerBigPhotos.set(`${accountId}_${peerId}`, me.photo.big)
        const targetLoc = isBig ? (me.photo.big || me.photo.small) : (me.photo.small || me.photo.big)
        if (targetLoc) {
          await client.downloadToFile(avatarFile, targetLoc).catch(() => {})
        }
      }

      if (!fs.existsSync(avatarFile) && !holder.info.isBot) {
        const userPhotos: any = await client.call({
          _: 'photos.getUserPhotos',
          userId: { _: 'inputUserSelf' },
          offset: 0,
          maxId: Long.ZERO,
          limit: 1,
        }).catch(() => null)
        const firstPhoto = userPhotos?.photos?.[0]
        if (firstPhoto && firstPhoto._ === 'photo') {
          await ctx.downloadPhotoToFile(client, avatarFile, firstPhoto, isBig).catch(() => {})
        }
      }

      if (!fs.existsSync(avatarFile)) {
        const fullRes: any = await client.call({
          _: 'users.getFullUser',
          id: { _: 'inputUserSelf' },
        }).catch(() => null)
        const photo = fullRes?.fullUser?.profilePhoto || fullRes?.fullUser?.profile_photo || fullRes?.fullUser?.fallbackPhoto
        if (photo && (photo._ === 'photo' || (photo as any).sizes)) {
          await ctx.downloadPhotoToFile(client, avatarFile, photo, isBig).catch(() => {})
        }
      }
    } else if (!fs.existsSync(avatarFile) && !isSelf) {
      const inputPeer = await ctx.resolveInputPeer(accountId, peerId)
      if (inputPeer._ === 'inputPeerUser') {
        let accessHash = inputPeer.accessHash || Long.ZERO
        if (accessHash.isZero()) {
          const cachedHash = ctx.peerAccessHashes.get(`${accountId}_${inputPeer.userId}`)
          if (cachedHash) accessHash = cachedHash
        }
        const userPhotos: any = await client.call({
          _: 'photos.getUserPhotos',
          userId: { _: 'inputUser', userId: inputPeer.userId, accessHash },
          offset: 0,
          maxId: Long.ZERO,
          limit: 1,
        }).catch(() => null)
        const firstPhoto = userPhotos?.photos?.[0]
        if (firstPhoto && firstPhoto._ === 'photo') {
          await ctx.downloadPhotoToFile(client, avatarFile, firstPhoto, isBig).catch(() => {})
        }
        if (!fs.existsSync(avatarFile)) {
          const fullRes: any = await client.call({
            _: 'users.getFullUser',
            id: { _: 'inputUser', userId: inputPeer.userId, accessHash },
          }).catch(() => null)
          const photo = fullRes?.fullUser?.profilePhoto || fullRes?.fullUser?.profile_photo || fullRes?.fullUser?.fallbackPhoto
          if (photo && (photo._ === 'photo' || (photo as any).sizes)) {
            await ctx.downloadPhotoToFile(client, avatarFile, photo, isBig).catch(() => {})
          }
        }
      } else if (inputPeer._ === 'inputPeerChannel') {
        let accessHash = inputPeer.accessHash || Long.ZERO
        if (accessHash.isZero()) {
          const cachedHash = ctx.peerAccessHashes.get(`${accountId}_${inputPeer.channelId}`)
          if (cachedHash) accessHash = cachedHash
        }
        const res: any = await client.call({
          _: 'channels.getFullChannel',
          channel: { _: 'inputChannel', channelId: inputPeer.channelId, accessHash },
        }).catch(() => null)
        const photo = res?.fullChat?.chatPhoto
        if (photo && photo._ === 'photo') {
          await ctx.downloadPhotoToFile(client, avatarFile, photo, isBig).catch(() => {})
        }
      } else if (inputPeer._ === 'inputPeerChat') {
        const res: any = await client.call({
          _: 'messages.getFullChat',
          chatId: inputPeer.chatId,
        }).catch(() => null)
        const photo = res?.fullChat?.chatPhoto
        if (photo && photo._ === 'photo') {
          await ctx.downloadPhotoToFile(client, avatarFile, photo, isBig).catch(() => {})
        }
      }
    }

    if (!fs.existsSync(avatarFile) && client) {
      try {
        const peerNum = Number(peerId)
        const targetPeer = !isNaN(peerNum) ? peerNum : peerId
        let peerObj: any = null
        if (typeof (client as any).getPeer === 'function') {
          peerObj = await (client as any).getPeer(targetPeer).catch(() => null)
        }
        if (!peerObj) {
          peerObj = await (peerId.startsWith('-')
            ? client.getChat(targetPeer as any).catch(() => null)
            : client.getUser(targetPeer as any).catch(() => null))
        }
        if (peerObj?.photo) {
          const targetLoc = isBig
            ? (peerObj.photo.big || peerObj.photo.small)
            : (peerObj.photo.small || peerObj.photo.big)
          if (targetLoc) {
            await client.downloadToFile(avatarFile, targetLoc).catch(() => {})
          }
        }
      } catch (_) {}
    }

    if (fs.existsSync(avatarFile)) {
      const stat = fs.statSync(avatarFile)
      if (stat.size === 0) {
        try { fs.unlinkSync(avatarFile) } catch {}
        return null
      }
      const data = await fs.promises.readFile(avatarFile)
      if (data.length > 0) {
        const dataUrl = `data:image/jpeg;base64,${data.toString('base64')}`
        ctx.avatarCache.set(cacheKey, dataUrl)
        ctx.onEventCallback?.('telegram:user-avatar-updated', {
          accountId,
          userId: peerId,
          peerId,
          avatarUrl: dataUrl,
        })
        return dataUrl
      }
    }

    if (isBig && !fs.existsSync(avatarFile)) {
      const smallAvatarFile = path.join(ctx.avatarsDir, `avatar_${accountId}_${peerId}.jpg`)
      if (fs.existsSync(smallAvatarFile)) {
        try {
          const data = await fs.promises.readFile(smallAvatarFile)
          if (data.length > 0) {
            return `data:image/jpeg;base64,${data.toString('base64')}`
          }
        } catch {}
      }
    }
  } catch (err: any) {
    Logger.warn(`[AccountManager] getProfilePhoto error for ${peerId}:`, err?.message || err)
  }
  return null
}
