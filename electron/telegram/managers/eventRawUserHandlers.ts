import fs from 'fs'
import path from 'path'
import { strippedThumbToDataUrl } from '../helpers/mediaHelpers'
import { ManagerContext } from './managerContext'

export function handleUserRawUpdate(ctx: ManagerContext, accountId: string, update: any): boolean {
  if (update._ === 'updateUserName') {
    const uId = String(update.userId ?? update.user_id)
    if (uId && uId === accountId) {
      const holder = ctx.clients.get(accountId)
      if (holder) {
        const first = update.firstName ?? update.first_name
        const last = update.lastName ?? update.last_name
        const uname = Array.isArray(update.usernames) ? update.usernames[0]?.username : update.username || holder.info.username
        if (first !== undefined || last !== undefined || uname !== undefined) {
          if (first !== undefined) holder.info.firstName = first
          if (last !== undefined) holder.info.lastName = last
          if (uname !== undefined) holder.info.username = uname
          const accs = ctx.store
            .getConfig()
            .accounts.map((a) =>
              a.id === accountId
                ? { ...a, firstName: holder.info.firstName, lastName: holder.info.lastName, username: holder.info.username }
                : a
            )
          ctx.store.updateConfig({ accounts: accs })
          ctx.onEventCallback?.('telegram:account-updated', { account: ctx.sanitizeAccountInfo(holder.info) })
        }
      }
    } else if (uId && uId !== accountId) {
      ctx.activityTrackerService.inspectUserSnapshot(accountId, {
        id: uId,
        firstName: update.firstName ?? update.first_name,
        lastName: update.lastName ?? update.last_name,
        username: Array.isArray(update.usernames) ? update.usernames[0]?.username : undefined,
      })
    }
    return true
  }

  if (update._ === 'updateUserPhoto') {
    const uId = String(update.userId ?? update.user_id)
    if (uId && uId === accountId) {
      const holder = ctx.clients.get(accountId)
      if (holder) {
        ctx.avatarCache.delete(`${accountId}_${accountId}`)
        ctx.avatarCache.delete(`${accountId}_${accountId}_big`)
        ctx.avatarCache.delete(`${accountId}_self`)
        ctx.avatarCache.delete(`${accountId}_me`)
        const isPhotoEmpty = !update.photo || update.photo._ === 'userProfilePhotoEmpty'
        if (isPhotoEmpty) {
          holder.info.avatarUrl = undefined
          holder.info.photoId = ''
          const accs = ctx.store
            .getConfig()
            .accounts.map((a) => (a.id === accountId ? { ...a, avatarUrl: undefined, photoId: '' } : a))
          ctx.store.updateConfig({ accounts: accs })
          ctx.onEventCallback?.('telegram:account-updated', { account: ctx.sanitizeAccountInfo(holder.info) })
          ctx.onEventCallback?.('telegram:user-avatar-updated', { accountId, userId: accountId, avatarUrl: '' })
        } else {
          const currentPhotoId = update.photo.photoId
            ? update.photo.photoId.toString()
            : update.photo.id
              ? update.photo.id.toString()
              : ''
          if (update.photo?.small) ctx.peerPhotos.set(`${accountId}_${accountId}`, update.photo.small)
          if (update.photo?.big) ctx.peerBigPhotos.set(`${accountId}_${accountId}`, update.photo.big)
          if (update.photo.strippedThumb) {
            const fastThumb = strippedThumbToDataUrl(update.photo.strippedThumb)
            if (fastThumb) {
              holder.info.avatarUrl = fastThumb
              ctx.onEventCallback?.('telegram:account-updated', { account: ctx.sanitizeAccountInfo(holder.info) })
              ctx.onEventCallback?.('telegram:user-avatar-updated', { accountId, userId: accountId, avatarUrl: fastThumb })
            }
          }
          ctx
            .getProfilePhoto(accountId, accountId, false, true)
            .then((hdAvatarUrl) => {
              if (hdAvatarUrl) {
                holder.info.avatarUrl = hdAvatarUrl
                holder.info.photoId = currentPhotoId
                const accs = ctx.store
                  .getConfig()
                  .accounts.map((a) => (a.id === accountId ? { ...a, avatarUrl: hdAvatarUrl, photoId: currentPhotoId } : a))
                ctx.store.updateConfig({ accounts: accs })
                ctx.onEventCallback?.('telegram:account-updated', { account: ctx.sanitizeAccountInfo(holder.info) })
                ctx.onEventCallback?.('telegram:user-avatar-updated', { accountId, userId: accountId, avatarUrl: hdAvatarUrl })
              }
            })
            .catch(() => {})
        }
      }
    } else if (uId && uId !== accountId) {
      const cacheKey = `${accountId}_${uId}`
      ctx.avatarCache.delete(cacheKey)
      ctx.avatarCache.delete(`${cacheKey}_big`)
      const cleanUId = uId.replace(/^-100/, '').replace(/^-/, '')
      const diskFiles = [
        path.join(ctx.avatarsDir, `avatar_${accountId}_${uId}.jpg`),
        path.join(ctx.avatarsDir, `avatar_${accountId}_${uId}_big.jpg`),
        path.join(ctx.avatarsDir, `avatar_${accountId}_-100${cleanUId}.jpg`),
        path.join(ctx.avatarsDir, `avatar_${accountId}_-100${cleanUId}_big.jpg`),
        path.join(ctx.avatarsDir, `avatar_${accountId}_${cleanUId}.jpg`),
        path.join(ctx.avatarsDir, `avatar_${accountId}_${cleanUId}_big.jpg`),
      ]
      for (const f of diskFiles) {
        try {
          if (fs.existsSync(f)) fs.unlinkSync(f)
        } catch (_) {}
      }
      const isPhotoEmpty = !update.photo || update.photo._ === 'userProfilePhotoEmpty'
      if (isPhotoEmpty) {
        ctx.peerPhotoIds.delete(cacheKey)
        ctx.savePhotoIdsDebounced()
        ctx.onEventCallback?.('telegram:user-avatar-updated', { accountId, userId: uId, avatarUrl: '' })
      } else {
        const currentPhotoId = update.photo.photoId
          ? update.photo.photoId.toString()
          : update.photo.id
            ? update.photo.id.toString()
            : ''
        if (currentPhotoId) {
          ctx.peerPhotoIds.set(cacheKey, currentPhotoId)
          ctx.savePhotoIdsDebounced()
        }
        if (update.photo?.small) ctx.peerPhotos.set(cacheKey, update.photo.small)
        if (update.photo?.big) ctx.peerBigPhotos.set(cacheKey, update.photo.big)
        if (update.photo.strippedThumb) {
          const fastThumb = strippedThumbToDataUrl(update.photo.strippedThumb)
          if (fastThumb) {
            ctx.onEventCallback?.('telegram:user-avatar-updated', { accountId, userId: uId, avatarUrl: fastThumb })
          }
        }
        ctx.activityTrackerService.inspectUserSnapshot(accountId, { id: uId, photo: update.photo })
        ctx
          .getProfilePhoto(accountId, uId, false, true)
          .then((normAvatarUrl) => {
            if (normAvatarUrl) {
              ctx.onEventCallback?.('telegram:user-avatar-updated', { accountId, userId: uId, avatarUrl: normAvatarUrl })
            }
          })
          .catch(() => {})
        ctx
          .getProfilePhoto(accountId, uId, true, true)
          .then((hdAvatarUrl) => {
            if (hdAvatarUrl) {
              ctx.activityTrackerService.updateLatestPhotoChangeUrl(accountId, uId, hdAvatarUrl)
              ctx.onEventCallback?.('telegram:user-avatar-updated', { accountId, userId: uId, avatarUrl: hdAvatarUrl })
            }
          })
          .catch(() => {})
      }
    }
    return true
  }

  if (update._ === 'updateUser') {
    const u = update.user
    if (u && (String(u.id) === accountId || u.self)) {
      const holder = ctx.clients.get(accountId)
      if (holder) {
        let changed = false
        const first = u.firstName ?? u.first_name
        const last = u.lastName ?? u.last_name
        const uname = u.username || (Array.isArray(u.usernames) ? u.usernames[0]?.username : undefined)
        if (first !== undefined && first !== holder.info.firstName) { holder.info.firstName = first; changed = true }
        if (last !== undefined && last !== holder.info.lastName) { holder.info.lastName = last; changed = true }
        if (uname !== undefined && uname !== holder.info.username) { holder.info.username = uname; changed = true }
        if (typeof u.isPremium === 'boolean' && u.isPremium !== holder.info.isPremium) {
          holder.info.isPremium = u.isPremium
          changed = true
        }
        const currentPhotoId = (u.raw?.photo as any)?.photoId
          ? (u.raw.photo as any).photoId.toString()
          : u.photo?.raw?.photoId
            ? u.photo.raw.photoId.toString()
            : u.photo?.id
              ? u.photo.id.toString()
              : ''
        const photoChanged = Boolean(
          (currentPhotoId && currentPhotoId !== holder.info.photoId) || (!u.photo && !!holder.info.avatarUrl)
        )
        if (photoChanged) {
          changed = true
          if (!u.photo || u.photo._ === 'userProfilePhotoEmpty') {
            holder.info.avatarUrl = undefined
            holder.info.photoId = ''
            ctx.avatarCache.delete(`${accountId}_${accountId}`)
            ctx.avatarCache.delete(`${accountId}_${accountId}_big`)
            ctx.onEventCallback?.('telegram:user-avatar-updated', { accountId, userId: accountId, avatarUrl: '' })
          } else {
            ctx.avatarCache.delete(`${accountId}_${accountId}`)
            ctx.avatarCache.delete(`${accountId}_${accountId}_big`)
            if (u.photo?.small) ctx.peerPhotos.set(`${accountId}_${accountId}`, u.photo.small)
            if (u.photo?.big) ctx.peerBigPhotos.set(`${accountId}_${accountId}`, u.photo.big)
            ctx
              .getProfilePhoto(accountId, accountId, false, true)
              .then((full) => {
                if (full) {
                  holder.info.avatarUrl = full
                  holder.info.photoId = currentPhotoId
                  const accs = ctx.store
                    .getConfig()
                    .accounts.map((a) => (a.id === accountId ? { ...a, avatarUrl: full, photoId: currentPhotoId } : a))
                  ctx.store.updateConfig({ accounts: accs })
                  ctx.onEventCallback?.('telegram:account-updated', { account: ctx.sanitizeAccountInfo(holder.info) })
                  ctx.onEventCallback?.('telegram:user-avatar-updated', { accountId, userId: accountId, avatarUrl: full })
                }
              })
              .catch(() => {})
          }
        }
        if (changed) {
          const accs = ctx.store
            .getConfig()
            .accounts.map((a) =>
              a.id === accountId
                ? {
                    ...a,
                    firstName: holder.info.firstName,
                    lastName: holder.info.lastName,
                    username: holder.info.username,
                    avatarUrl: holder.info.avatarUrl,
                    photoId: holder.info.photoId,
                  }
                : a
            )
          ctx.store.updateConfig({ accounts: accs })
          ctx.onEventCallback?.('telegram:account-updated', { account: ctx.sanitizeAccountInfo(holder.info) })
        }
      }
    } else if (u && String(u.id) !== accountId && !u.self) {
      const uId = String(u.id)
      if (u.status) {
        ctx.activityTrackerService.recordUserStatus(accountId, uId, u.status)
        const parsed = ctx.activityTrackerService.parseUserStatusType(u.status)
        if (parsed.status === 'online' && ctx.store.getConfig().profileAuditScanOnOnline !== false) {
          ctx.enqueueUserForAudit(accountId, uId)
        }
      }
      ctx.activityTrackerService.inspectUserSnapshot(accountId, u)
    }
    return true
  }

  return false
}
