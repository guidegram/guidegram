import { EmojiStatusesResult, EmojiStatusSource, EmojiStatusItem, SetEmojiStatusOptions, MyFullProfile } from '../types'
import { toLong } from '../helpers/peerHelpers'
import { Logger } from '../logger'
import { ManagerContext } from './managerContext'

export const accountProfileExtrasManagerPart1Methods = {
  async getEmojiStatuses(accountId: string): Promise<EmojiStatusesResult> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) {
      throw new Error('Telegram client is not connected.')
    }

    const mapStatuses = (res: any, source: EmojiStatusSource): EmojiStatusItem[] => {
      if (res?._ !== 'account.emojiStatuses' || !Array.isArray(res.statuses)) return []
      const items: EmojiStatusItem[] = []
      for (const status of res.statuses) {
        if (status?._ === 'emojiStatusCollectible') {
          if (!status.documentId) continue
          items.push({
            documentId: String(status.documentId),
            source,
            collectibleId: status.collectibleId ? String(status.collectibleId) : undefined,
            title: status.title || undefined,
            slug: status.slug || undefined,
            until: status.until || undefined,
          })
        } else if (status?._ === 'emojiStatus' && status.documentId) {
          items.push({
            documentId: String(status.documentId),
            source,
            until: status.until || undefined,
          })
        }
      }
      return items
    }

    const [defaults, recent, collectible, fullUser] = await Promise.all([
      holder.client.call({
        _: 'account.getDefaultEmojiStatuses',
        hash: toLong(0),
      }),
      holder.client.call({
        _: 'account.getRecentEmojiStatuses',
        hash: toLong(0),
      }),
      holder.client.call({
        _: 'account.getCollectibleEmojiStatuses',
        hash: toLong(0),
      }),
      holder.client.call({
        _: 'users.getFullUser',
        id: { _: 'inputUserSelf' },
      }).catch(() => null),
    ])

    const current: any =
      (fullUser as any)?.users?.[0]?.emojiStatus || null
    const isCollectible = current?._ === 'emojiStatusCollectible'

    return {
      currentDocumentId: current?.documentId ? String(current.documentId) : undefined,
      currentCollectibleId: isCollectible && current?.collectibleId
        ? String(current.collectibleId)
        : undefined,
      currentUntil: current?.until || undefined,
      default: mapStatuses(defaults, 'default'),
      recent: mapStatuses(recent, 'recent'),
      collectible: mapStatuses(collectible, 'collectible'),
    }
  },

  async setEmojiStatus(
    accountId: string,
    options: SetEmojiStatusOptions
  ): Promise<void> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) {
      throw new Error('Telegram client is not connected.')
    }

    let emojiStatus: any = { _: 'emojiStatusEmpty' }
    if (options.documentId) {
      if (options.collectibleId) {
        emojiStatus = {
          _: 'inputEmojiStatusCollectible',
          collectibleId: toLong(options.collectibleId),
          ...(options.until ? { until: options.until } : {}),
        }
      } else {
        emojiStatus = {
          _: 'emojiStatus',
          documentId: toLong(options.documentId),
          ...(options.until ? { until: options.until } : {}),
        }
      }
    }

    await holder.client.call({
      _: 'account.updateEmojiStatus',
      emojiStatus,
    })
  },

  async getMyFullProfile(accountId: string): Promise<MyFullProfile | null> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null

    try {
      const me: any = await holder.client.getMe()
      const res: any = await holder.client.call({
        _: 'users.getFullUser',
        id: { _: 'inputUserSelf' },
      })

      const u = res.users?.[0] || me
      const full = res.fullUser

      let personalChannelTitle: string | undefined
      let personalChannelUsername: string | undefined
      if (full?.personalChannelId && Array.isArray(res.chats)) {
        const chan = res.chats.find((c: any) => c.id?.toString() === full.personalChannelId?.toString())
        if (chan) {
          personalChannelTitle = chan.title
          personalChannelUsername = chan.username
        }
      }

      let chatAutomationBot: string | undefined
      if (full?.botManagerId && Array.isArray(res.users)) {
        const bot = res.users.find((user: any) => user.id?.toString() === full.botManagerId?.toString())
        if (bot?.username) {
          chatAutomationBot = `@${bot.username}`
        }
      }

      let birthdayStr: string | undefined
      if (full?.birthday) {
        const { day, month, year } = full.birthday
        birthdayStr = year ? `${day}.${month}.${year}` : `${day}.${month}`
      }

      let changed = false
      if (u.firstName && u.firstName !== holder.info.firstName) {
        holder.info.firstName = u.firstName
        changed = true
      }
      if (u.lastName !== holder.info.lastName) {
        holder.info.lastName = u.lastName
        changed = true
      }
      if (u.username !== holder.info.username) {
        holder.info.username = u.username
        changed = true
      }
      if (changed) {
        const accs = this.store.getConfig().accounts.map((a) => (a.id === accountId ? { ...a, firstName: holder.info.firstName, lastName: holder.info.lastName, username: holder.info.username } : a))
        this.store.updateConfig({ accounts: accs })
        this.onEventCallback?.('telegram:account-updated', { account: this.sanitizeAccountInfo(holder.info) })
      }

      return {
        id: me.id.toString(),
        firstName: u.firstName || '',
        lastName: u.lastName,
        username: u.username,
        phone: u.phone || u.phoneNumber,
        bio: full?.about,
        isPremium: u.premium || u.isPremium,
        customEmojiStatusId: u.emojiStatus?.documentId?.toString(),
        hasTwoStepAuth: Boolean(full?.hasScheduled),
        personalChannelId: full?.personalChannelId?.toString(),
        personalChannelTitle,
        personalChannelUsername,
        chatAutomationBot,
        stargiftsCount: full?.stargiftsCount || full?.starGiftsCount || 0,
        birthday: birthdayStr,
        nameColor: u.color?.color ?? u.color,
      }
    } catch (err: any) {
      Logger.warn('[AccountManager] getMyFullProfile error:', err?.message || err)
      return null
    }
  },

  async getAutoDownloadSettings(accountId: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder || !holder.client) throw new Error(`Account ${accountId} not connected`)
    return await this.securityService.getAutoDownloadSettings(holder as any)
  },

  async saveAutoDownloadSettings(accountId: string, low?: boolean, high?: boolean, settings?: any): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder || !holder.client) throw new Error(`Account ${accountId} not connected`)
    return await this.securityService.saveAutoDownloadSettings(holder as any, low, high, settings)
  },

  async getSavedRingtones(accountId: string, hash?: bigint | number): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder || !holder.client) throw new Error(`Account ${accountId} not connected`)
    return await this.securityService.getSavedRingtones(holder as any, hash)
  },

  async saveRingtone(accountId: string, id: any, unsave?: boolean): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder || !holder.client) throw new Error(`Account ${accountId} not connected`)
    return await this.securityService.saveRingtone(holder as any, id, unsave)
  },

  async uploadRingtone(accountId: string, file: any, fileName?: string, mimeType?: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder || !holder.client) throw new Error(`Account ${accountId} not connected`)
    return await this.securityService.uploadRingtone(holder as any, file, fileName, mimeType)
  },
} satisfies ThisType<ManagerContext>
