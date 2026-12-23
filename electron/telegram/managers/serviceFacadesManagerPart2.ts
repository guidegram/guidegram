import { PaymentsService } from '../services/paymentsService'
import { AccountSecurityService } from '../services/accountSecurityService'
import { MessagingService } from '../services/messagingService'
import { SystemService } from '../services/systemService'
import { ManagerContext } from './managerContext'

export const serviceFacadesPart2Methods = {
  getPaymentsService(): PaymentsService {
    return this.paymentsService
  },

  async paymentGetPaymentForm(accountId: string, invoice: any, themeParams?: any): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.getPaymentForm(holder as any, invoice, themeParams)
  },

  async paymentGetStarsStatus(accountId: string, peerId?: string, ton = false): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.getStarsStatus(holder as any, accountId, peerId, ton)
  },

  async paymentGetStarsTransactions(accountId: string, peerId?: string, offset = '', limit = 50, options: any = {}): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.getStarsTransactions(
      holder as any,
      accountId,
      peerId,
      offset,
      limit,
      options.inbound,
      options.outbound,
      options.ascending,
      options.ton,
      options.subscriptionId
    )
  },

  async paymentGetStarsTopupOptions(accountId: string): Promise<any[]> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return []
    const res = await this.paymentsService.getStarsTopupOptions(holder as any)
    return Array.isArray(res) ? res : []
  },

  async paymentGetStarGifts(accountId: string, hash = 0): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.getStarGifts(holder as any, hash)
  },

  async paymentGetSavedStarGifts(accountId: string, peerId: string, options: any = {}): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.getSavedStarGifts(holder as any, accountId, peerId, options)
  },

  async paymentGetStarsRevenueStats(accountId: string, peerId: string, dark = false, ton = false): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.getStarsRevenueStats(holder as any, accountId, peerId, dark, ton)
  },

  async paymentGetConnectedStarRefBots(accountId: string, peerId: string, offsetDate = 0, offsetLink = '', limit = 50): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.getConnectedStarRefBots(holder as any, accountId, peerId, offsetDate, offsetLink, limit)
  },

  async paymentConnectStarRefBot(accountId: string, peerId: string, botId: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.connectStarRefBot(holder as any, accountId, peerId, botId)
  },

  async paymentSendStarsForm(accountId: string, formId: bigint, invoice: any): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.sendStarsForm(holder as any, formId, invoice)
  },

  getSecurityService(): AccountSecurityService {
    return this.securityService
  },

  async securityGetNotifySettings(accountId: string, peerId?: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    const peer = peerId ? await this.resolveInputPeer(accountId, peerId) : undefined
    return this.securityService.getNotifySettings(holder as any, peer)
  },

  async securityUpdateNotifySettings(accountId: string, peerId: string, settings: any): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    const peer = await this.resolveInputPeer(accountId, peerId)
    const res = await this.securityService.updateNotifySettings(holder as any, peer, settings)
    return Boolean(res)
  },

  async securityResetNotifySettings(accountId: string): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    const res = await this.securityService.resetNotifySettings(holder as any)
    return Boolean(res)
  },

  async securityGetAuthorizations(accountId: string): Promise<any[]> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return []
    const res = await this.securityService.getAuthorizations(holder as any)
    if (res && Array.isArray(res.authorizations)) return res.authorizations
    return Array.isArray(res) ? res : []
  },

  async securityResetAuthorizations(accountId: string): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    const res = await this.securityService.auth_resetAuthorizations(holder as any)
    return Boolean(res)
  },

  async securityGetPassword(accountId: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.securityService.getPassword(holder as any)
  },

  async securityGetPrivacy(accountId: string, key: any): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.securityService.getPrivacy(holder as any, key)
  },

  async securitySetPrivacy(accountId: string, key: any, rules: any[]): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.securityService.setPrivacy(holder as any, key, rules)
  },

  async securityGetWallpapers(accountId: string, hash = 0n): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.securityService.getWallPapers(holder as any, hash)
  },

  async securityUpdatePersonalChannel(accountId: string, channelId: string): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    const channel = await this.resolveInputPeer(accountId, channelId)
    const res = await this.securityService.updatePersonalChannel(holder as any, channel)
    return Boolean(res)
  },

  async securityUpdateColor(accountId: string, color?: number, backgroundEmojiId?: bigint, forProfile = false): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    const res = await this.securityService.updateColor(holder as any, forProfile, color)
    return Boolean(res)
  },

  getMessagingService(): MessagingService {
    return this.messagingService
  },

  async messagingGetHistory(accountId: string, peerId: string, offsetId = 0, offsetDate = 0, addOffset = 0, limit = 50, maxId = 0, minId = 0, hash = 0n): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getHistory(holder as any, accountId, peerId, offsetId, offsetDate, addOffset, limit, maxId, minId, hash)
  },

  async messagingSearchGlobal(accountId: string, q = '', filter: any = { _: 'inputMessagesFilterEmpty' }, minDate = 0, maxDate = 0, offsetRate = 0, offsetId = 0, limit = 50): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.searchGlobal(holder as any, accountId, undefined, undefined, undefined, undefined, undefined, q, filter, minDate, maxDate, offsetRate, undefined, offsetId, limit)
  },

  async messagingSendReaction(accountId: string, peerId: string, msgId: number, reaction?: any, big = false, addToRecent = true): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.sendReaction(holder as any, accountId, big, addToRecent, peerId, msgId, reaction)
  },

  async messagingStoriesGetPeerStories(accountId: string, peerId: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.stories_getPeerStories(holder as any, accountId, peerId)
  },

  async messagingStoriesSendStory(accountId: string, peerId: string, media: any, privacyRules: any[] = [{ _: 'inputPrivacyValueAllowAll' }], caption = ''): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.stories_sendStory(holder as any, accountId, undefined, undefined, undefined, peerId, media, undefined, caption, undefined, privacyRules)
  },

  getSystemService(): SystemService {
    return this.systemService
  },

  async systemGetConfig(accountId: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.help_getConfig(holder as any)
  },

  async systemGetAppConfig(accountId: string, hash = 0): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.help_getAppConfig(holder as any, hash)
  },

  async systemGetNearestDc(accountId: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.help_getNearestDc(holder as any)
  },

  async systemPhoneGetCallConfig(accountId: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.phone_getCallConfig(holder as any)
  },

  async systemStatsGetBroadcastStats(accountId: string, channelId: string, dark = false): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    const channel = await this.resolveInputPeer(accountId, channelId)
    return this.systemService.stats_getBroadcastStats(holder as any, dark, channel)
  },

  async systemChatlistsGetExportedInvites(accountId: string, chatlistId: string): Promise<any[]> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return []
    const chatlist = { _: 'inputChatlistDialogFilter', filterId: Number(chatlistId) || 0 }
    const res = await this.systemService.chatlists_getExportedInvites(holder as any, chatlist)
    if (res && Array.isArray(res.invites)) return res.invites
    return Array.isArray(res) ? res : []
  },

  async systemStickersGetStickerSet(accountId: string, stickerset: any, hash = 0): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.stickers_renameStickerSet(holder as any, stickerset, '')
  },
} satisfies ThisType<ManagerContext>
