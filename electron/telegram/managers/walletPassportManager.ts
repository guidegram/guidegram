import { Logger } from '../logger'
import { ManagerContext } from './managerContext'

export const walletPassportMethods = {
  async getWalletState(accountId: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    try {
      return await holder.client.call({ _: 'wallet.getState' } as any)
    } catch (err) {
      Logger.warn('[AccountManager] getWalletState error:', err)
      return null
    }
  },

  async getWalletUserAddresses(
    accountId: string,
    userIds: string[],
    addresses: string[],
    force = false
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    try {
      const inputUsers: any[] = []
      for (const uid of userIds) {
        const p: any = await this.resolveInputPeer(accountId, uid)
        if (p._ === 'inputPeerUser') {
          inputUsers.push({ _: 'inputUser', userId: p.userId, accessHash: p.accessHash })
        }
      }
      return await holder.client.call({
        _: 'wallet.getUserAddresses',
        force: Boolean(force),
        id: inputUsers,
        addresses,
      } as any)
    } catch (err) {
      Logger.warn('[AccountManager] getWalletUserAddresses error:', err)
      return null
    }
  },

  async getWalletTransactions(
    accountId: string,
    offset = '',
    limit = 50,
    inbound = true,
    outbound = true
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    try {
      return await holder.client.call({
        _: 'wallet.getTransactions',
        offset,
        limit,
        inbound: Boolean(inbound),
        outbound: Boolean(outbound),
      } as any)
    } catch (err) {
      Logger.warn('[AccountManager] getWalletTransactions error:', err)
      return null
    }
  },

  async getWalletNfts(accountId: string, offset = '', limit = 50): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    try {
      return await holder.client.call({
        _: 'wallet.getNfts',
        offset,
        limit,
      } as any)
    } catch (err) {
      Logger.warn('[AccountManager] getWalletNfts error:', err)
      return null
    }
  },

  async getTonConnectSessions(accountId: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    try {
      return await holder.client.call({ _: 'wallet.tonConnectGetSessions' } as any)
    } catch (err) {
      Logger.warn('[AccountManager] getTonConnectSessions error:', err)
      return null
    }
  },

  async createTonConnectSession(accountId: string, dappClientId: string, manifestUrl: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    try {
      return await holder.client.call({
        _: 'wallet.tonConnectCreateSession',
        dappClientId,
        manifestUrl,
      } as any)
    } catch (err) {
      Logger.warn('[AccountManager] createTonConnectSession error:', err)
      return null
    }
  },

  async closeTonConnectSession(accountId: string, sessionId: string | number, bodyHex?: string): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    try {
      const res: any = await holder.client.call({
        _: 'wallet.tonConnectCloseSession',
        sessionId: BigInt(sessionId),
        body: bodyHex ? Buffer.from(bodyHex, 'hex') : undefined,
      } as any)
      return Boolean(res)
    } catch (err) {
      Logger.warn('[AccountManager] closeTonConnectSession error:', err)
      return false
    }
  },

  async getPassportConfig(accountId: string, hash = 0): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    try {
      return await holder.client.call({ _: 'help.getPassportConfig', hash } as any)
    } catch (err) {
      Logger.warn('[AccountManager] getPassportConfig error:', err)
      return null
    }
  },

  async getAllSecureValues(accountId: string): Promise<any[]> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return []
    try {
      const res: any = await holder.client.call({ _: 'account.getAllSecureValues' } as any)
      return Array.isArray(res) ? res : []
    } catch (err) {
      Logger.warn('[AccountManager] getAllSecureValues error:', err)
      return []
    }
  },

  async getSecureValue(accountId: string, types: any[]): Promise<any[]> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return []
    try {
      const res: any = await holder.client.call({ _: 'account.getSecureValue', types } as any)
      return Array.isArray(res) ? res : []
    } catch (err) {
      Logger.warn('[AccountManager] getSecureValue error:', err)
      return []
    }
  },

  async saveSecureValue(accountId: string, value: any, secureSecretId: string | number): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    try {
      return await holder.client.call({
        _: 'account.saveSecureValue',
        value,
        secureSecretId: BigInt(secureSecretId),
      } as any)
    } catch (err) {
      Logger.warn('[AccountManager] saveSecureValue error:', err)
      return null
    }
  },

  async deleteSecureValue(accountId: string, types: any[]): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    try {
      const res: any = await holder.client.call({ _: 'account.deleteSecureValue', types } as any)
      return Boolean(res)
    } catch (err) {
      Logger.warn('[AccountManager] deleteSecureValue error:', err)
      return false
    }
  },

  async createStickerSet(
    accountId: string,
    title: string,
    shortName: string,
    stickers: any[],
    options?: {
      masks?: boolean
      emojis?: boolean
      textColor?: boolean
      thumb?: any
      software?: string
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    try {
      const self = await holder.client.getMe()
      const userId: any = {
        _: 'inputUser',
        userId: self.raw.id,
        accessHash: self.raw.accessHash || 0n,
      }
      return await holder.client.call({
        _: 'stickers.createStickerSet',
        masks: Boolean(options?.masks),
        emojis: Boolean(options?.emojis),
        textColor: Boolean(options?.textColor),
        userId,
        title,
        shortName,
        thumb: options?.thumb || undefined,
        stickers,
        software: options?.software || 'Guidegram Studio',
      } as any)
    } catch (err) {
      Logger.warn('[AccountManager] createStickerSet error:', err)
      return null
    }
  },

  async addStickerToSet(accountId: string, stickerset: any, sticker: any): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    try {
      return await holder.client.call({
        _: 'stickers.addStickerToSet',
        stickerset,
        sticker,
      } as any)
    } catch (err) {
      Logger.warn('[AccountManager] addStickerToSet error:', err)
      return null
    }
  },

  pruneExpiredCache(maxAgeDays = 14): { removedFiles: number; freedBytes: number } {
    return this.store.pruneExpiredCache(maxAgeDays)
  },
} satisfies ThisType<ManagerContext>
