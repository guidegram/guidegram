import { Logger } from '../logger'
import { dispatchMtprotoRpc, ALL_MTPROTO_METHODS } from '../mtprotoRegistry'
import { ChannelsService } from '../services/channelsService'
import { BotsService } from '../services/botsService'
import { ManagerContext } from './managerContext'

export const serviceFacadesPart1Methods = {
  async invokeMtprotoRpc(accountId: string, method: string, params: any = {}): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)
    try {
      return await dispatchMtprotoRpc(holder.client, method, params)
    } catch (err) {
      Logger.warn(`[AccountManager] invokeMtprotoRpc error (${method}):`, err)
      throw err
    }
  },

  getAllMtprotoMethods(): readonly string[] {
    return ALL_MTPROTO_METHODS
  },

  async getFullUser(accountId: string, userId: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.contactsService.getFullUser(holder as any, accountId, userId)
  },

  async importContacts(accountId: string, contacts: any[]): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.contactsService.importContacts(holder as any, contacts)
  },

  async addContact(
    accountId: string,
    userId: string,
    firstName: string,
    lastName = '',
    phone = '',
    addPhonePrivacyException = false,
    note?: string
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    const fullName = [firstName, lastName].filter(Boolean).join(' ')
    if (fullName) {
      this.activityTrackerService.updateSnapshotNameSilently(accountId, userId, fullName)
    }
    return this.contactsService.addContact(holder as any, accountId, userId, firstName, lastName, phone, addPhonePrivacyException, note)
  },

  async blockPeer(accountId: string, peerId: string, myStoriesFrom = false): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.contactsService.block(holder as any, accountId, peerId, myStoriesFrom)
  },

  async unblockPeer(accountId: string, peerId: string, myStoriesFrom = false): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.contactsService.unblock(holder as any, accountId, peerId, myStoriesFrom)
  },

  async getBlockedPeers(accountId: string, offset = 0, limit = 50, myStoriesFrom = false): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.contactsService.getBlocked(holder as any, offset, limit, myStoriesFrom)
  },

  async getTopPeers(accountId: string, options?: any): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.contactsService.getTopPeers(holder as any, options)
  },

  async getBirthdays(accountId: string): Promise<any[]> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return []
    return this.contactsService.getBirthdays(holder as any)
  },

  async updateContactNote(accountId: string, userId: string, note: string): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.contactsService.updateContactNote(holder as any, accountId, userId, note)
  },

  async getRequirementsToContact(accountId: string, userIds: string[]): Promise<any[]> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return []
    return this.contactsService.getRequirementsToContact(holder as any, accountId, userIds)
  },

  async exportContactCard(accountId: string): Promise<number[]> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return []
    return this.contactsService.exportCard(holder as any)
  },

  getChannelsService(): ChannelsService {
    return this.channelsService
  },

  async channelGetParticipants(accountId: string, channelId: string, filterName = 'recent', offset = 0, limit = 50): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.channelsService.getParticipants(holder as any, accountId, channelId, filterName, offset, limit)
  },

  async channelGetAdminLog(accountId: string, channelId: string, options?: any): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.channelsService.getAdminLog(holder as any, accountId, channelId, options)
  },

  async channelToggleSlowMode(accountId: string, channelId: string, seconds: number): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.channelsService.toggleSlowMode(holder as any, accountId, channelId, seconds)
  },

  async channelToggleJoinRequest(accountId: string, channelId: string, enabled: boolean): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.channelsService.toggleJoinRequest(holder as any, accountId, channelId, enabled)
  },

  async channelToggleAntiSpam(accountId: string, channelId: string, enabled: boolean): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.channelsService.toggleAntiSpam(holder as any, accountId, channelId, enabled)
  },

  async channelToggleForum(accountId: string, channelId: string, enabled: boolean): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.channelsService.toggleForum(holder as any, accountId, channelId, enabled)
  },

  async channelGetRecommendations(accountId: string, channelId?: string): Promise<any[]> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return []
    return this.channelsService.getChannelRecommendations(holder as any, accountId, channelId)
  },

  async channelUpdatePaidMessagesPrice(accountId: string, channelId: string, stars: bigint): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.channelsService.updatePaidMessagesPrice(holder as any, accountId, channelId, stars)
  },

  getBotsService(): BotsService {
    return this.botsService
  },

  async botGetCommands(accountId: string, scope?: any, langCode = ''): Promise<any[]> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return []
    return this.botsService.getBotCommands(holder as any, scope, langCode)
  },

  async botSetCommands(accountId: string, commands: any[], scope?: any, langCode = ''): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.botsService.setBotCommands(holder as any, commands, scope, langCode)
  },

  async botGetInfo(accountId: string, botId?: string, langCode = ''): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.botsService.getBotInfo(holder as any, accountId, botId, langCode)
  },

  async botSetInfo(
    accountId: string,
    botId?: string,
    langCode = '',
    name?: string,
    about?: string,
    description?: string
  ): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.botsService.setBotInfo(holder as any, accountId, botId, langCode, name, about, description)
  },

  async botGetMenuButton(accountId: string, botId: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.botsService.getBotMenuButton(holder as any, accountId, botId)
  },

  async botSetMenuButton(accountId: string, botId: string, button: any): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.botsService.setBotMenuButton(holder as any, accountId, botId, button)
  },

  async botGetAdminedBots(accountId: string): Promise<any[]> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return []
    return this.botsService.getAdminedBots(holder as any)
  },

  async botGetPopularApps(accountId: string, offset = '', limit = 50): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.botsService.getPopularAppBots(holder as any, offset, limit)
  },

  async botGetRecommendations(accountId: string, botId: string): Promise<any[]> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return []
    return this.botsService.getBotRecommendations(holder as any, accountId, botId)
  },

  async botInvokeWebViewCustomMethod(
    accountId: string,
    botId: string,
    customMethod: string,
    params: any
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.botsService.invokeWebViewCustomMethod(holder as any, accountId, botId, customMethod, params)
  },
} satisfies ThisType<ManagerContext>
