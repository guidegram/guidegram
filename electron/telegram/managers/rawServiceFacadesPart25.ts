import { ManagerContext } from './managerContext'

export const rawServiceFacadesPart25Methods = {
  async paymentsDeclineStarGiftOnchainOfferRaw(accountId: string, offerMsgId: number): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.declineStarGiftOnchainOffer(holder as any, offerMsgId)
  },

  async paymentsGetResaleStarGiftsMergedRaw(accountId: string, params: any = {}): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.getResaleStarGiftsMerged(holder as any, params)
  },

  async paymentsSendStarGiftOnchainOfferRaw(accountId: string, params: any): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.sendStarGiftOnchainOffer(holder as any, params)
  },

  async paymentsUpdateStarGiftOnchainPriceRaw(accountId: string, slug: string, amount: bigint | number): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.updateStarGiftOnchainPrice(holder as any, slug, amount)
  },

  async paymentsWithdrawStarsRevenueToWalletRaw(accountId: string, params: any = {}): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.paymentsService.withdrawStarsRevenueToWallet(holder as any, accountId, params)
  },

  async messagesEditInlineBotMessageWidgetDataRaw(accountId: string, params: any): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.messagingService.editInlineBotMessageWidgetData(holder as any, params)
  },

  async messagesEditMessageWidgetDataRaw(accountId: string, params: any): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.editMessageWidgetData(holder as any, accountId, params)
  },

  async messagesEditWidgetDataRaw(accountId: string, params: any): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.messagingService.editWidgetData(holder as any, params)
  },

  async messagesGetBotWidgetQueryAnswerRaw(accountId: string, params: any): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getBotWidgetQueryAnswer(holder as any, accountId, params)
  },

  async messagesSetBotWidgetQueryAnswerRaw(accountId: string, params: any): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.messagingService.setBotWidgetQueryAnswer(holder as any, params)
  },

  async messagesGetWidgetPublicDataRaw(accountId: string, params: any): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getWidgetPublicData(holder as any, accountId, params)
  },

  async messagesInviteUsersToBotRaw(accountId: string, params: { botId: string; userIds: string[] }): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.messagingService.inviteUsersToBot(holder as any, accountId, params)
  },

  async messagesGetTranscriptionLangsRaw(accountId: string, peerId?: string): Promise<string[]> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return []
    return this.messagingService.getTranscriptionLangs(holder as any, accountId, peerId)
  },

  async messagesGetTranscriptionModelsRaw(accountId: string, version = 0): Promise<any[]> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return []
    return this.messagingService.getTranscriptionModels(holder as any, version)
  },

  async messagesTranscribeAudioFileRaw(accountId: string, file: any): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.transcribeAudioFile(holder as any, file)
  },

  async messagesGetVoipModelsRaw(accountId: string, version = 0): Promise<any[]> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return []
    return this.messagingService.getVoipModels(holder as any, version)
  },

  async messagesReportFeedEventsRaw(accountId: string, events: any[] = []): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.messagingService.reportFeedEvents(holder as any, events)
  },

  async messagesReportNotSpamRaw(accountId: string, peerId: string): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.messagingService.reportNotSpam(holder as any, accountId, peerId)
  },

  async walletGetStakingInfoRaw(accountId: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.wallet_getStakingInfo(holder as any)
  },

  async walletStakeRaw(accountId: string, params: any = {}): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.wallet_stake(holder as any, params)
  },

  async walletUnstakeRaw(accountId: string, params: any = {}): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.wallet_unstake(holder as any, params)
  },

  async aicomposeSetChatStyleRaw(accountId: string, peerId: string, style?: any): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.systemService.aicompose_setChatStyle(holder as any, accountId, peerId, style)
  },

  async feedGetFeedRaw(accountId: string, params: any = {}): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.feed_getFeed(holder as any, params)
  },

  async feedGetForYouRaw(accountId: string, params: any = {}): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.feed_getForYou(holder as any, params)
  },

  async feedGetHiddenChannelsRaw(accountId: string, params: any = {}): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.feed_getHiddenChannels(holder as any, params)
  },

  async feedGetInterestCategoriesRaw(accountId: string, hash: bigint | number = 0n): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.feed_getInterestCategories(holder as any, hash)
  },

  async feedGetSettingsRaw(accountId: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.feed_getSettings(holder as any)
  },

  async feedGetSponsoredMessagesRaw(accountId: string, forYou?: boolean): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.feed_getSponsoredMessages(holder as any, forYou)
  },

  async feedLikePostRaw(accountId: string, peerId: string, msgId: number): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.systemService.feed_likePost(holder as any, accountId, peerId, msgId)
  },

  async feedDislikePostRaw(accountId: string, peerId: string, msgId: number): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.systemService.feed_dislikePost(holder as any, accountId, peerId, msgId)
  },

  async feedReadFeedRaw(accountId: string, filterId: number, maxPosition: any): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.feed_readFeed(holder as any, filterId, maxPosition)
  },

  async feedSetChannelHiddenRaw(accountId: string, channelId: string, hidden: boolean): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.systemService.feed_setChannelHidden(holder as any, accountId, channelId, hidden)
  },

  async feedSetExpandedViewRaw(accountId: string, expandedView: boolean): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.feed_setExpandedView(holder as any, expandedView)
  },

  async feedSetForYouSettingsRaw(accountId: string, params: any = {}): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.feed_setForYouSettings(holder as any, params)
  },

  async feedSetInterestCategoriesRaw(accountId: string, categoryIds: number[]): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.systemService.feed_setInterestCategories(holder as any, categoryIds)
  },

  async feedSetSelectedTabRaw(accountId: string, openAdded: boolean): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.feed_setSelectedTab(holder as any, openAdded)
  },

  async feedTranslatePostsRaw(accountId: string, posts: any[], toLang: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.feed_translatePosts(holder as any, posts, toLang)
  },
} satisfies ThisType<ManagerContext>
