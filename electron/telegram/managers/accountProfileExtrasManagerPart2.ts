import { AccountInfo } from '../types'
import { Logger } from '../logger'
import { ManagerContext } from './managerContext'

export const accountProfileExtrasManagerPart2Methods = {
  async syncAccountProfile(accountId: string, forceAvatarRefresh = false): Promise<AccountInfo | null> {
    const holder = this.clients.get(accountId)
    if (!holder?.client || holder.info.status !== 'connected') return null

    try {
      const me: any = await holder.client.getMe().catch(() => null)
      if (!me || !me.id) return null

      let changed = false
      const first = me.firstName || (holder.info.isBot ? 'Bot' : 'User')
      const last = me.lastName
      const uname = me.username

      if (first !== holder.info.firstName) {
        holder.info.firstName = first
        changed = true
      }
      if (last !== holder.info.lastName) {
        holder.info.lastName = last
        changed = true
      }
      if (uname !== holder.info.username) {
        holder.info.username = uname
        changed = true
      }
      if (typeof me.isPremium === 'boolean' && me.isPremium !== holder.info.isPremium) {
        holder.info.isPremium = me.isPremium
        changed = true
      }

      const currentPhotoId = (me.raw?.photo as any)?.photoId
        ? (me.raw.photo as any).photoId.toString()
        : (me.photo?.raw?.photoId ? me.photo.raw.photoId.toString() : (me.photo?.id ? me.photo.id.toString() : ''))

      const photoChanged = Boolean(
        forceAvatarRefresh ||
        (currentPhotoId && currentPhotoId !== holder.info.photoId) ||
        (currentPhotoId && !holder.info.photoId) ||
        (!me.photo && !!holder.info.avatarUrl)
      )

      if (photoChanged) {
        changed = true
        if (!me.photo || me.photo._ === 'userProfilePhotoEmpty') {
          holder.info.avatarUrl = undefined
          holder.info.photoId = ''
          this.avatarCache.delete(`${accountId}_${accountId}`)
          this.avatarCache.delete(`${accountId}_${accountId}_big`)
          this.onEventCallback?.('telegram:user-avatar-updated', { accountId, userId: accountId, avatarUrl: '' })
        } else {
          this.avatarCache.delete(`${accountId}_${accountId}`)
          this.avatarCache.delete(`${accountId}_${accountId}_big`)
          if (me.photo.small) this.peerPhotos.set(`${accountId}_${accountId}`, me.photo.small)
          if (me.photo.big) this.peerBigPhotos.set(`${accountId}_${accountId}`, me.photo.big)

          const freshAvatar = await this.getProfilePhoto(accountId, accountId, false, true).catch(() => null)
          if (freshAvatar) {
            holder.info.avatarUrl = freshAvatar
            holder.info.photoId = currentPhotoId
            this.onEventCallback?.('telegram:user-avatar-updated', { accountId, userId: accountId, avatarUrl: freshAvatar })
          }
        }
      }

      if (changed) {
        const accs = this.store.getConfig().accounts.map((a) =>
          a.id === accountId
            ? {
                ...a,
                firstName: holder.info.firstName,
                lastName: holder.info.lastName,
                username: holder.info.username,
                isPremium: holder.info.isPremium,
                avatarUrl: holder.info.avatarUrl,
                photoId: holder.info.photoId,
              }
            : a
        )
        this.store.updateConfig({ accounts: accs })
        this.onEventCallback?.('telegram:account-updated', { account: this.sanitizeAccountInfo(holder.info) })
      }

      return this.sanitizeAccountInfo(holder.info)
    } catch (err: any) {
      Logger.warn(`[AccountManager] syncAccountProfile error for ${accountId}:`, err?.message || err)
      return null
    }
  },

  async syncAllActiveAccountsProfile(forceAvatarRefresh = false): Promise<void> {
    for (const [accId, holder] of this.clients.entries()) {
      if (holder?.info?.status === 'connected' && !holder?.info?.isBot) {
        await this.syncAccountProfile(accId, forceAvatarRefresh).catch(() => {})
      }
    }
  },
} satisfies ThisType<ManagerContext>
