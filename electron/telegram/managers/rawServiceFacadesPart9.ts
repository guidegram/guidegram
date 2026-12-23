import { ManagerContext } from './managerContext'

export const rawServiceFacadesPart9Methods = {
  async channelsGetAdminLogRaw(accountId: string, params: { channelId: string; options?: any }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.channelsService.getAdminLog(holder as any, accountId, params.channelId, params.options)
  },

  async channelsGetAdminedPublicChannelsRaw(accountId: string, options?: any): Promise<any[]> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return []
    return this.channelsService.getAdminedPublicChannels(holder as any, options)
  },

  async channelsGetChannelRecommendationsRaw(accountId: string, params?: { channelId?: string }): Promise<any[]> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return []
    return this.channelsService.getChannelRecommendations(holder as any, accountId, params?.channelId)
  },

  async channelsGetChannelsRaw(accountId: string, params: { channelIds: string[] }): Promise<any[]> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return []
    return this.channelsService.getChannels(holder as any, accountId, params.channelIds)
  },

  async channelsGetFullChannelRaw(accountId: string, params: { channelId: string }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.channelsService.getFullChannel(holder as any, accountId, params.channelId)
  },

  async channelsGetGroupsForDiscussionRaw(accountId: string): Promise<any[]> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return []
    return this.channelsService.getGroupsForDiscussion(holder as any)
  },

  async channelsGetInactiveChannelsRaw(accountId: string): Promise<any[]> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return []
    return this.channelsService.getInactiveChannels(holder as any)
  },

  async channelsGetLeftChannelsRaw(accountId: string, params?: { offset?: number }): Promise<any[]> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return []
    return this.channelsService.getLeftChannels(holder as any, params?.offset || 0)
  },

  async channelsGetMessageAuthorRaw(accountId: string, params: { channelId: string; id: number }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.channelsService.getMessageAuthor(holder as any, accountId, params.channelId, params.id)
  },

  async channelsGetMessagesRaw(accountId: string, params: { channelId: string; id: any[] }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.channelsService.getMessages(holder as any, accountId, params.channelId, params.id)
  },

  async channelsGetParticipantRaw(accountId: string, params: { channelId: string; participantId: string }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.channelsService.getParticipant(holder as any, accountId, params.channelId, params.participantId)
  },

  async channelsGetParticipantsRaw(accountId: string, params: { channelId: string; filterName?: string; offset?: number; limit?: number; hash?: bigint }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.channelsService.getParticipants(holder as any, accountId, params.channelId, params.filterName, params.offset, params.limit, params.hash)
  },

  async channelsGetSendAsRaw(accountId: string, params: { peerId: string }): Promise<any[]> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return []
    return this.channelsService.getSendAs(holder as any, accountId, params.peerId)
  },

  async channelsInviteToChannelRaw(accountId: string, params: { channelId: string; userIds: string[] }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.channelsService.inviteToChannel(holder as any, accountId, params.channelId, params.userIds)
  },

  async channelsJoinChannelRaw(accountId: string, params: { channelId: string }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.channelsService.joinChannel(holder as any, accountId, params.channelId)
  },

  async channelsLeaveChannelRaw(accountId: string, params: { channelId: string }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.channelsService.leaveChannel(holder as any, accountId, params.channelId)
  },

  async channelsReadHistoryRaw(accountId: string, params: { channelId: string; maxId: number }): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.channelsService.readHistory(holder as any, accountId, params.channelId, params.maxId)
  },

  async channelsReadMessageContentsRaw(accountId: string, params: { channelId: string; id: number[] }): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.channelsService.readMessageContents(holder as any, accountId, params.channelId, params.id)
  },

  async channelsReorderUsernamesRaw(accountId: string, params: { channelId: string; order: string[] }): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.channelsService.reorderUsernames(holder as any, accountId, params.channelId, params.order)
  },

  async channelsReportAntiSpamFalsePositiveRaw(accountId: string, params: { channelId: string; msgId: number }): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.channelsService.reportAntiSpamFalsePositive(holder as any, accountId, params.channelId, params.msgId)
  },

  async channelsReportSpamRaw(accountId: string, params: { channelId: string; participantId: string; id: number[] }): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.channelsService.reportSpam(holder as any, accountId, params.channelId, params.participantId, params.id)
  },

  async channelsRestrictSponsoredMessagesRaw(accountId: string, params: { channelId: string; restricted: boolean }): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.channelsService.restrictSponsoredMessages(holder as any, accountId, params.channelId, params.restricted)
  },

  async channelsSearchPostsRaw(accountId: string, params: { query: string; hashtag?: string; offsetId?: number; limit?: number }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.channelsService.searchPosts(holder as any, accountId, params.query, params.hashtag, params.offsetId, params.limit)
  },

  async channelsSetBoostsToUnblockRestrictionsRaw(accountId: string, params: { channelId: string; boosts: number }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.channelsService.setBoostsToUnblockRestrictions(holder as any, accountId, params.channelId, params.boosts)
  },

  async channelsSetDiscussionGroupRaw(accountId: string, params: { broadcastId: string; groupId: string }): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.channelsService.setDiscussionGroup(holder as any, accountId, params.broadcastId, params.groupId)
  },

  async channelsSetEmojiStickersRaw(accountId: string, params: { channelId: string; stickerset?: any }): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    const stickerset = params.stickerset || { _: 'inputStickerSetEmpty' }
    return this.channelsService.setEmojiStickers(holder as any, accountId, params.channelId, stickerset)
  },

  async channelsSetMainProfileTabRaw(accountId: string, params: { channelId: string; tabName?: string }): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.channelsService.setMainProfileTab(holder as any, accountId, params.channelId, params.tabName)
  },

  async channelsSetStickersRaw(accountId: string, params: { channelId: string; stickerset?: any }): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    const stickerset = params.stickerset || { _: 'inputStickerSetEmpty' }
    return this.channelsService.setStickers(holder as any, accountId, params.channelId, stickerset)
  },

  async channelsToggleAntiSpamRaw(accountId: string, params: { channelId: string; enabled: boolean }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.channelsService.toggleAntiSpam(holder as any, accountId, params.channelId, params.enabled)
  },

  async channelsToggleAutotranslationRaw(accountId: string, params: { channelId: string; enabled: boolean }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.channelsService.toggleAutotranslation(holder as any, accountId, params.channelId, params.enabled)
  },

  async channelsToggleForumRaw(accountId: string, params: { channelId: string; enabled: boolean; tabs?: boolean }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.channelsService.toggleForum(holder as any, accountId, params.channelId, params.enabled, params.tabs)
  },

  async channelsToggleJoinRequestRaw(accountId: string, params: { channelId: string; enabled: boolean; applyToInvites?: boolean }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.channelsService.toggleJoinRequest(holder as any, accountId, params.channelId, params.enabled, params.applyToInvites)
  },

  async channelsToggleJoinToSendRaw(accountId: string, params: { channelId: string; enabled: boolean }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.channelsService.toggleJoinToSend(holder as any, accountId, params.channelId, params.enabled)
  },

  async channelsToggleParticipantsHiddenRaw(accountId: string, params: { channelId: string; enabled: boolean }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.channelsService.toggleParticipantsHidden(holder as any, accountId, params.channelId, params.enabled)
  },

  async channelsTogglePreHistoryHiddenRaw(accountId: string, params: { channelId: string; enabled: boolean }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.channelsService.togglePreHistoryHidden(holder as any, accountId, params.channelId, params.enabled)
  },

  async channelsToggleSignaturesRaw(accountId: string, params: { channelId: string; signaturesEnabled?: boolean; profilesEnabled?: boolean }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.channelsService.toggleSignatures(holder as any, accountId, params.channelId, params.signaturesEnabled ?? true, params.profilesEnabled ?? false)
  },

  async channelsToggleSlowModeRaw(accountId: string, params: { channelId: string; seconds: number }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.channelsService.toggleSlowMode(holder as any, accountId, params.channelId, params.seconds)
  },

  async channelsToggleUsernameRaw(accountId: string, params: { channelId: string; username: string; active: boolean }): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.channelsService.toggleUsername(holder as any, accountId, params.channelId, params.username, params.active)
  },

  async channelsToggleViewForumAsMessagesRaw(accountId: string, params: { channelId: string; enabled: boolean }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.channelsService.toggleViewForumAsMessages(holder as any, accountId, params.channelId, params.enabled)
  },
} satisfies ThisType<ManagerContext>
