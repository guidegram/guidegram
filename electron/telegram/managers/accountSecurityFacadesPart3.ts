import { Logger } from '../logger'
import { toLong } from '../helpers/peerHelpers'
import { ManagerContext } from './managerContext'

export const accountSecurityFacadesPart3Methods = {
  async getPaidMessagesRevenue(
    accountId: string,
    userId: string | number,
    parentPeerId?: string
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null

    try {
      const uid = parseInt(String(userId), 10) || 0
      return await holder.client.call({
        _: 'account.getPaidMessagesRevenue',
        userId: { _: 'inputUser', userId: uid, accessHash: 0n },
        ...(parentPeerId ? { parentPeer: { _: 'inputPeerChat', chatId: Math.abs(parseInt(parentPeerId, 10) || 0) } } : {}),
      } as any)
    } catch (err) {
      Logger.warn('[AccountManager] account.getPaidMessagesRevenue error:', err)
      return null
    }
  },

  async getPasskeys(accountId: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return { passkeys: [] }

    try {
      return await holder.client.call({ _: 'account.getPasskeys' })
    } catch (err) {
      Logger.warn('[AccountManager] account.getPasskeys error:', err)
      return { passkeys: [] }
    }
  },

  async getPasswordSettings(accountId: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null

    try {
      return await holder.client.call({
        _: 'account.getPasswordSettings',
        password: { _: 'inputCheckPasswordEmpty' },
      } as any)
    } catch (err) {
      Logger.warn('[AccountManager] account.getPasswordSettings error:', err)
      return null
    }
  },

  async getReactionsNotifySettings(accountId: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null

    try {
      return await holder.client.call({ _: 'account.getReactionsNotifySettings' })
    } catch (err) {
      Logger.warn('[AccountManager] account.getReactionsNotifySettings error:', err)
      return null
    }
  },

  async getRecentEmojiStatuses(accountId: string, hash: number | string = 0): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return { statuses: [] }

    try {
      return await holder.client.call({
        _: 'account.getRecentEmojiStatuses',
        hash: toLong(hash),
      } as any)
    } catch (err) {
      Logger.warn('[AccountManager] account.getRecentEmojiStatuses error:', err)
      return { statuses: [] }
    }
  },

  async getSavedMusicIds(accountId: string, hash: number | string = 0): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return []

    try {
      return await holder.client.call({
        _: 'account.getSavedMusicIds',
        hash: toLong(hash),
      } as any)
    } catch (err) {
      Logger.warn('[AccountManager] account.getSavedMusicIds error:', err)
      return []
    }
  },

  async getTheme(accountId: string, format: string, theme: any): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null

    try {
      let inputTheme: any = theme
      if (typeof theme === 'string') {
        inputTheme = { _: 'inputThemeSlug', slug: theme }
      } else if (typeof theme === 'number' || typeof theme === 'bigint') {
        inputTheme = { _: 'inputTheme', id: toLong(theme), accessHash: 0n }
      }
      return await holder.client.call({
        _: 'account.getTheme',
        format: format || 'desktop',
        theme: inputTheme,
      } as any)
    } catch (err) {
      Logger.warn('[AccountManager] account.getTheme error:', err)
      return null
    }
  },

  async getThemes(accountId: string, format: string = 'desktop', hash: number | string = 0): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return { themes: [] }

    try {
      return await holder.client.call({
        _: 'account.getThemes',
        format: format || 'desktop',
        hash: toLong(hash),
      } as any)
    } catch (err) {
      Logger.warn('[AccountManager] account.getThemes error:', err)
      return { themes: [] }
    }
  },

  async getTmpPassword(accountId: string, passwordSRP?: any, period = 3600): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.securityService.getTmpPassword(holder as any, passwordSRP, period)
  },

  async getUniqueGiftChatThemes(accountId: string, offset = '', limit = 50, hash: number | string = 0): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return { themes: [] }
    return this.securityService.getUniqueGiftChatThemes(holder as any, offset, limit, toLong(hash) as any)
  },

  async getWallPaper(accountId: string, wallpaper: any): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.securityService.getWallPaper(holder as any, wallpaper)
  },

  async getWallPapers(accountId: string, hash: number | string = 0): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return { wallpapers: [] }
    return this.securityService.getWallPapers(holder as any, toLong(hash) as any)
  },

  async getWebAuthorizations(accountId: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return { authorizations: [] }
    return this.securityService.getWebAuthorizations(holder as any)
  },

  async getWebBrowserSettings(accountId: string, hash: number | string = 0): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.securityService.getWebBrowserSettings(holder as any, toLong(hash) as any)
  },

  async initPasskeyRegistration(accountId: string, params: any = {}): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.securityService.initPasskeyRegistration(holder as any, params)
  },

  async initTakeoutSession(accountId: string, options: any = {}): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.securityService.initTakeoutSession(
      holder as any,
      options.contacts,
      options.messageUsers,
      options.messageChats,
      options.messageMegagroups,
      options.messageChannels,
      options.files,
      options.fileMaxSize
    )
  },

  async installTheme(accountId: string, dark?: boolean, theme?: any, format?: string, baseTheme?: any): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.securityService.installTheme(holder as any, dark, theme, format, baseTheme)
  },

  async installWallPaper(accountId: string, wallpaper?: any, settings?: any): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.securityService.installWallPaper(holder as any, wallpaper, settings)
  },

  async invalidateSignInCodes(accountId: string, codes: string[]): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.securityService.invalidateSignInCodes(holder as any, codes as any)
  },

  async registerDevice(accountId: string, options: any = {}): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.securityService.registerDevice(
      holder as any,
      options.noMuted,
      options.tokenType,
      options.token,
      options.appSandbox,
      options.secret,
      options.otherUids
    )
  },

  async registerPasskey(accountId: string, credential?: any): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.securityService.registerPasskey(holder as any, credential)
  },

  async reorderUsernames(accountId: string, order: string[]): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.securityService.reorderUsernames(holder as any, order as any)
  },

  async reportPeer(accountId: string, peerId?: string, reason?: any, message?: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.securityService.reportPeer(holder as any, accountId, peerId, reason, message)
  },
} satisfies ThisType<ManagerContext>
