import { Logger } from '../logger'
import { toLong } from '../helpers/peerHelpers'
import { ManagerContext } from './managerContext'

export const accountSecurityFacadesPart2Methods = {
  async getBotBusinessConnection(accountId: string, connectionId: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null

    try {
      return await holder.client.call({
        _: 'account.getBotBusinessConnection',
        connectionId,
      } as any)
    } catch (err) {
      Logger.warn('[AccountManager] account.getBotBusinessConnection error:', err)
      return null
    }
  },

  async getContactSignUpNotification(accountId: string): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false

    try {
      const res = await holder.client.call({ _: 'account.getContactSignUpNotification' })
      return Boolean(res)
    } catch (err) {
      Logger.warn('[AccountManager] account.getContactSignUpNotification error:', err)
      return false
    }
  },

  async getChatThemes(accountId: string, hash: number | string = 0): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return { themes: [] }

    try {
      return await holder.client.call({
        _: 'account.getChatThemes',
        hash: toLong(hash),
      } as any)
    } catch (err) {
      Logger.warn('[AccountManager] account.getChatThemes error:', err)
      return { themes: [] }
    }
  },

  async getChannelDefaultEmojiStatuses(accountId: string, hash: number | string = 0): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return { statuses: [] }

    try {
      return await holder.client.call({
        _: 'account.getChannelDefaultEmojiStatuses',
        hash: toLong(hash),
      } as any)
    } catch (err) {
      Logger.warn('[AccountManager] account.getChannelDefaultEmojiStatuses error:', err)
      return { statuses: [] }
    }
  },

  async getChannelRestrictedStatusEmojis(accountId: string, hash: number | string = 0): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return { documentIds: [] }

    try {
      return await holder.client.call({
        _: 'account.getChannelRestrictedStatusEmojis',
        hash: toLong(hash),
      } as any)
    } catch (err) {
      Logger.warn('[AccountManager] account.getChannelRestrictedStatusEmojis error:', err)
      return { documentIds: [] }
    }
  },

  async getConnectedBots(accountId: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return { connectedBots: [] }

    try {
      return await holder.client.call({ _: 'account.getConnectedBots' })
    } catch (err) {
      Logger.warn('[AccountManager] account.getConnectedBots error:', err)
      return { connectedBots: [] }
    }
  },

  async getContentSettings(accountId: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return { sensitiveEnabled: false, sensitiveCanChange: false }

    try {
      return await holder.client.call({ _: 'account.getContentSettings' })
    } catch (err) {
      Logger.warn('[AccountManager] account.getContentSettings error:', err)
      return { sensitiveEnabled: false, sensitiveCanChange: false }
    }
  },

  async getGlobalPrivacySettings(accountId: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null

    try {
      return await holder.client.call({ _: 'account.getGlobalPrivacySettings' })
    } catch (err) {
      Logger.warn('[AccountManager] account.getGlobalPrivacySettings error:', err)
      return null
    }
  },

  async getMultiWallPapers(accountId: string, wallpapers: any[] = []): Promise<any[]> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return []

    try {
      const res: any = await holder.client.call({
        _: 'account.getMultiWallPapers',
        wallpapers: wallpapers as any,
      } as any)
      return Array.isArray(res) ? res : []
    } catch (err) {
      Logger.warn('[AccountManager] account.getMultiWallPapers error:', err)
      return []
    }
  },

  async getDefaultBackgroundEmojis(accountId: string, hash: number | string = 0): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return { documentIds: [] }

    try {
      return await holder.client.call({
        _: 'account.getDefaultBackgroundEmojis',
        hash: toLong(hash),
      } as any)
    } catch (err) {
      Logger.warn('[AccountManager] account.getDefaultBackgroundEmojis error:', err)
      return { documentIds: [] }
    }
  },

  async getDefaultProfilePhotoEmojis(accountId: string, hash: number | string = 0): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return { documentIds: [] }

    try {
      return await holder.client.call({
        _: 'account.getDefaultProfilePhotoEmojis',
        hash: toLong(hash),
      } as any)
    } catch (err) {
      Logger.warn('[AccountManager] account.getDefaultProfilePhotoEmojis error:', err)
      return { documentIds: [] }
    }
  },

  async getDefaultGroupPhotoEmojis(accountId: string, hash: number | string = 0): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return { documentIds: [] }

    try {
      return await holder.client.call({
        _: 'account.getDefaultGroupPhotoEmojis',
        hash: toLong(hash),
      } as any)
    } catch (err) {
      Logger.warn('[AccountManager] account.getDefaultGroupPhotoEmojis error:', err)
      return { documentIds: [] }
    }
  },

  async getNotifySettings(accountId: string, scope: 'users' | 'chats' | 'broadcasts' | string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null

    try {
      let peer: any
      if (scope === 'users') {
        peer = { _: 'inputNotifyUsers' }
      } else if (scope === 'chats') {
        peer = { _: 'inputNotifyChats' }
      } else if (scope === 'broadcasts') {
        peer = { _: 'inputNotifyBroadcasts' }
      } else {
        const id = parseInt(scope, 10)
        peer = {
          _: 'inputNotifyPeer',
          peer: isNaN(id)
            ? { _: 'inputPeerEmpty' }
            : id > 0
              ? { _: 'inputPeerUser', userId: id, accessHash: 0n }
              : { _: 'inputPeerChat', chatId: -id },
        }
      }
      return await holder.client.call({ _: 'account.getNotifySettings', peer })
    } catch (err) {
      Logger.warn('[AccountManager] account.getNotifySettings error:', err)
      return null
    }
  },

  async getNotifyExceptions(
    accountId: string,
    compareSound?: boolean,
    compareStories?: boolean
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null

    try {
      return await holder.client.call({
        _: 'account.getNotifyExceptions',
        compareSound: Boolean(compareSound),
        compareStories: Boolean(compareStories),
      } as any)
    } catch (err) {
      Logger.warn('[AccountManager] account.getNotifyExceptions error:', err)
      return null
    }
  },
} satisfies ThisType<ManagerContext>
