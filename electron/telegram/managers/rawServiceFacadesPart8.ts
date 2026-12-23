import path from 'path'
import { ManagerContext } from './managerContext'

export const rawServiceFacadesPart8Methods = {
  async helpGetAppConfigRaw(accountId: string, params: { hash?: number }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.help_getAppConfig(holder as any, params?.hash)
  },

  async helpGetAppUpdateRaw(accountId: string, params: { source?: string }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.help_getAppUpdate(holder as any, params?.source)
  },

  async helpGetCdnConfigRaw(accountId: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.help_getCdnConfig(holder as any)
  },

  async helpGetConfigRaw(accountId: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.help_getConfig(holder as any)
  },

  async helpGetCountriesListRaw(accountId: string, params: { langCode?: string; hash?: number }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.help_getCountriesList(holder as any, params?.langCode, params?.hash)
  },

  async helpGetDeepLinkInfoRaw(accountId: string, params: { path?: string }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.help_getDeepLinkInfo(holder as any, params?.path)
  },

  async helpGetInviteTextRaw(accountId: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.help_getInviteText(holder as any)
  },

  async helpGetNearestDcRaw(accountId: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.help_getNearestDc(holder as any)
  },

  async helpGetPassportConfigRaw(accountId: string, params: { hash?: number }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.help_getPassportConfig(holder as any, params?.hash)
  },

  async helpGetPeerColorsRaw(accountId: string, params: { hash?: number }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.help_getPeerColors(holder as any, params?.hash)
  },

  async helpGetPeerProfileColorsRaw(accountId: string, params: { hash?: number }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.help_getPeerProfileColors(holder as any, params?.hash)
  },

  async helpGetPremiumPromoRaw(accountId: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.help_getPremiumPromo(holder as any)
  },

  async helpGetPromoDataRaw(accountId: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.help_getPromoData(holder as any)
  },

  async helpGetRecentMeUrlsRaw(accountId: string, params: { referer?: string }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.help_getRecentMeUrls(holder as any, params?.referer)
  },

  async helpGetSupportRaw(accountId: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.help_getSupport(holder as any)
  },

  async helpGetSupportNameRaw(accountId: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.help_getSupportName(holder as any)
  },

  async helpGetTermsOfServiceUpdateRaw(accountId: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.help_getTermsOfServiceUpdate(holder as any)
  },

  async helpGetTimezonesListRaw(accountId: string, params: { hash?: number }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.help_getTimezonesList(holder as any, params?.hash)
  },

  async helpGetUserInfoRaw(accountId: string, params: { userId?: string }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.help_getUserInfo(holder as any, accountId, params?.userId)
  },

  async helpHidePromoDataRaw(accountId: string, params: { peerId?: string }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.help_hidePromoData(holder as any, accountId, params?.peerId)
  },

  async helpSaveAppLogRaw(accountId: string, params: { events?: any[] }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.help_saveAppLog(holder as any, params?.events)
  },

  async helpSetBotUpdatesStatusRaw(accountId: string, params: { pendingUpdatesCount?: number; message?: string }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.help_setBotUpdatesStatus(holder as any, params?.pendingUpdatesCount, params?.message)
  },

  async channelsCheckSearchPostsFloodRaw(accountId: string, params: { query?: string }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.channelsService.checkSearchPostsFlood(holder as any, params?.query)
  },

  async channelsCheckUsernameRaw(accountId: string, params: { channelId: string; username: string }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.channelsService.checkUsername(holder as any, accountId, params.channelId, params.username)
  },

  async channelsConvertToGigagroupRaw(accountId: string, params: { channelId: string }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.channelsService.convertToGigagroup(holder as any, accountId, params.channelId)
  },

  async channelsCreateChannelRaw(accountId: string, params: {
    title: string
    about?: string
    broadcast?: boolean
    megagroup?: boolean
    forImport?: boolean
    forum?: boolean
    ttlPeriod?: number
    address?: string
    geoPoint?: any
  }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.channelsService.createChannel(holder as any, params.title, params.about || '', {
      broadcast: params.broadcast,
      megagroup: params.megagroup,
      forImport: params.forImport,
      forum: params.forum,
      ttlPeriod: params.ttlPeriod,
      address: params.address,
      geoPoint: params.geoPoint,
    })
  },

  async channelsDeactivateAllUsernamesRaw(accountId: string, params: { channelId: string }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.channelsService.deactivateAllUsernames(holder as any, accountId, params.channelId)
  },

  async channelsDeleteChannelRaw(accountId: string, params: { channelId: string }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.channelsService.deleteChannel(holder as any, accountId, params.channelId)
  },

  async channelsDeleteHistoryRaw(accountId: string, params: { channelId: string; maxId: number; forEveryone?: boolean }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.channelsService.deleteHistory(holder as any, accountId, params.channelId, params.maxId, params.forEveryone)
  },

  async channelsDeleteMessagesRaw(accountId: string, params: { channelId: string; id: number[] }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.channelsService.deleteMessages(holder as any, accountId, params.channelId, params.id)
  },

  async channelsDeleteParticipantHistoryRaw(accountId: string, params: { channelId: string; participantId: string }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.channelsService.deleteParticipantHistory(holder as any, accountId, params.channelId, params.participantId)
  },

  async channelsEditAdminRaw(accountId: string, params: { channelId: string; userId: string; adminRights: any; rank?: string }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.channelsService.editAdmin(holder as any, accountId, params.channelId, params.userId, params.adminRights, params.rank)
  },

  async channelsEditBannedRaw(accountId: string, params: { channelId: string; participantId: string; bannedRights: any }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.channelsService.editBanned(holder as any, accountId, params.channelId, params.participantId, params.bannedRights)
  },

  async channelsEditLocationRaw(accountId: string, params: { channelId: string; lat: number; long: number; address: string }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.channelsService.editLocation(holder as any, accountId, params.channelId, params.lat, params.long, params.address)
  },

  async channelsEditPhotoRaw(accountId: string, params: { channelId: string; photo: any }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.channelsService.editPhoto(holder as any, accountId, params.channelId, params.photo)
  },

  async channelsEditTitleRaw(accountId: string, params: { channelId: string; title: string }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.channelsService.editTitle(holder as any, accountId, params.channelId, params.title)
  },

  async channelsExportMessageLinkRaw(accountId: string, params: { channelId: string; messageId: number; grouped?: boolean; thread?: boolean }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.channelsService.exportMessageLink(holder as any, accountId, params.channelId, params.messageId, params.grouped, params.thread)
  },
} satisfies ThisType<ManagerContext>
