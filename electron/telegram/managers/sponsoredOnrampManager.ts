import { Logger } from '../logger'
import { ManagerContext } from './managerContext'

export const sponsoredOnrampMethods = {
  async getSponsoredMessages(accountId: string, peerId: string, msgId?: number): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    try {
      const inputPeer = await this.resolveInputPeer(accountId, peerId)
      return await holder.client.call({
        _: 'messages.getSponsoredMessages',
        peer: inputPeer,
        msgId: msgId ? Number(msgId) : undefined,
      } as any)
    } catch (err) {
      Logger.warn('[AccountManager] getSponsoredMessages error:', err)
      return null
    }
  },

  async viewSponsoredMessage(accountId: string, randomIdHex: string): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    try {
      const randomId = Buffer.from(randomIdHex, 'hex')
      const res: any = await holder.client.call({
        _: 'messages.viewSponsoredMessage',
        randomId,
      } as any)
      return Boolean(res)
    } catch (err) {
      Logger.warn('[AccountManager] viewSponsoredMessage error:', err)
      return false
    }
  },

  async clickSponsoredMessage(
    accountId: string,
    randomIdHex: string,
    media = false,
    fullscreen = false
  ): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    try {
      const randomId = Buffer.from(randomIdHex, 'hex')
      const res: any = await holder.client.call({
        _: 'messages.clickSponsoredMessage',
        randomId,
        media: Boolean(media),
        fullscreen: Boolean(fullscreen),
      } as any)
      return Boolean(res)
    } catch (err) {
      Logger.warn('[AccountManager] clickSponsoredMessage error:', err)
      return false
    }
  },

  async reportSponsoredMessage(accountId: string, randomIdHex: string, optionHex: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    try {
      const randomId = Buffer.from(randomIdHex, 'hex')
      const option = Buffer.from(optionHex, 'hex')
      return await holder.client.call({
        _: 'messages.reportSponsoredMessage',
        randomId,
        option,
      } as any)
    } catch (err) {
      Logger.warn('[AccountManager] reportSponsoredMessage error:', err)
      return null
    }
  },

  async toggleSponsoredMessages(accountId: string, enabled: boolean): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    try {
      const res: any = await holder.client.call({
        _: 'account.toggleSponsoredMessages',
        enabled: Boolean(enabled),
      } as any)
      return Boolean(res)
    } catch (err) {
      Logger.warn('[AccountManager] toggleSponsoredMessages error:', err)
      return false
    }
  },

  async restrictSponsoredMessages(accountId: string, channelId: string, restricted: boolean): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    try {
      const targetChannel: any = await this.resolveInputPeer(accountId, channelId)
      const inputChannel =
        targetChannel._ === 'inputPeerChannel'
          ? { _: 'inputChannel', channelId: targetChannel.channelId, accessHash: targetChannel.accessHash }
          : { _: 'inputChannelEmpty' }
      const res: any = await holder.client.call({
        _: 'channels.restrictSponsoredMessages',
        channel: inputChannel,
        restricted: Boolean(restricted),
      } as any)
      return Boolean(res)
    } catch (err) {
      Logger.warn('[AccountManager] restrictSponsoredMessages error:', err)
      return false
    }
  },

  async getCollectibleInfo(
    accountId: string,
    query: string,
    type: 'username' | 'phone' = 'username'
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    try {
      const collectible =
        type === 'phone'
          ? { _: 'inputCollectiblePhone', phone: query }
          : { _: 'inputCollectibleUsername', username: query.replace(/^@/, '') }
      return await holder.client.call({
        _: 'fragment.getCollectibleInfo',
        collectible,
      } as any)
    } catch (err) {
      Logger.warn('[AccountManager] getCollectibleInfo error:', err)
      return null
    }
  },

  async performTonApiRequest(
    accountId: string,
    endpoint: string,
    isPost = false,
    query?: string,
    payload?: string
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    try {
      return await holder.client.call({
        _: 'toncenter.performApiRequest',
        endpoint,
        post: Boolean(isPost),
        query: query || undefined,
        payload: payload || undefined,
      } as any)
    } catch (err) {
      Logger.warn('[AccountManager] performTonApiRequest error:', err)
      return null
    }
  },

  async getTonStreamingUrl(accountId: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    try {
      return await holder.client.call({
        _: 'toncenter.getStreamingUrl',
      } as any)
    } catch (err) {
      Logger.warn('[AccountManager] getTonStreamingUrl error:', err)
      return null
    }
  },
} satisfies ThisType<ManagerContext>
