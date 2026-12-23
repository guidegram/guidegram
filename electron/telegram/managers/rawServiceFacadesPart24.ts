import { ManagerContext } from './managerContext'

export const rawServiceFacadesPart24Methods = {
  async walletFetchEncryptedSecretPhrasePartRaw(accountId: string, params: any = {}): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.wallet_fetchEncryptedSecretPhrasePart(holder as any, params)
  },

  async walletGetBackupHolderDcsRaw(accountId: string, params: any = {}): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.wallet_getBackupHolderDcs(holder as any, params)
  },

  async walletGetExistingWaltBalanceRaw(accountId: string, params: any = {}): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.wallet_getExistingWaltBalance(holder as any, params)
  },

  async walletGetGaslessInfoRaw(accountId: string, params: any = {}): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.wallet_getGaslessInfo(holder as any, params)
  },

  async walletGetNftsRaw(accountId: string, params: any = {}): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.wallet_getNfts(holder as any, params)
  },

  async walletGetProofChallengeRaw(accountId: string, params: any = {}): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.wallet_getProofChallenge(holder as any, params)
  },

  async walletGetStateRaw(accountId: string, params: any = {}): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.wallet_getState(holder as any, params)
  },

  async walletGetTransactionsRaw(accountId: string, params: any = {}): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.wallet_getTransactions(holder as any, params)
  },

  async walletGetTransactionsByIDsRaw(accountId: string, params: any = {}): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.wallet_getTransactionsByIDs(holder as any, params)
  },

  async walletGetTransactionsByMsgHashRaw(accountId: string, params: any = {}): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.wallet_getTransactionsByMsgHash(holder as any, params)
  },

  async walletGetUserAddressesRaw(accountId: string, params: any = {}): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.wallet_getUserAddresses(holder as any, params)
  },

  async walletReplaceWalletRaw(accountId: string, params: any = {}): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.wallet_replaceWallet(holder as any, params)
  },

  async walletSendTransferRaw(accountId: string, params: any = {}): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.wallet_sendTransfer(holder as any, params)
  },

  async walletSetCardStickersRaw(accountId: string, params: any = {}): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.wallet_setCardStickers(holder as any, params)
  },

  async walletTonConnectClaimRequestRaw(accountId: string, params: any = {}): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.wallet_tonConnectClaimRequest(holder as any, params)
  },

  async walletTonConnectCloseSessionRaw(accountId: string, params: any = {}): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.wallet_tonConnectCloseSession(holder as any, params)
  },

  async walletTonConnectCreateSessionRaw(accountId: string, params: any = {}): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.wallet_tonConnectCreateSession(holder as any, params)
  },

  async walletTonConnectGetPendingRaw(accountId: string, params: any = {}): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.wallet_tonConnectGetPending(holder as any, params)
  },

  async walletTonConnectGetSessionsRaw(accountId: string, params: any = {}): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.wallet_tonConnectGetSessions(holder as any, params)
  },

  async walletTonConnectNextEventIdRaw(accountId: string, params: any = {}): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.wallet_tonConnectNextEventId(holder as any, params)
  },

  async walletTonConnectRegisterKeyRaw(accountId: string, params: any = {}): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.wallet_tonConnectRegisterKey(holder as any, params)
  },

  async walletTonConnectSubmitConnectResultRaw(accountId: string, params: any = {}): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.wallet_tonConnectSubmitConnectResult(holder as any, params)
  },

  async walletTonConnectSubmitResponseRaw(accountId: string, params: any = {}): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.wallet_tonConnectSubmitResponse(holder as any, params)
  },

  async channelsEditChannelNewsRaw(accountId: string, channelId: string, news: boolean): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.channelsService.editChannelNews(holder as any, accountId, channelId, news)
  },

  async botsEditProfileWidgetChatDataRaw(accountId: string, params: { userId: string | any; chatData: string }): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.botsService.editProfileWidgetChatData(holder as any, accountId, params)
  },

  async botsEditProfileWidgetDataRaw(accountId: string, params: { publicData: string; cacheTime?: number }): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.botsService.editProfileWidgetData(holder as any, params)
  },

  async botsGetProfileWidgetPublicDataRaw(accountId: string, params: { botId: string | any; hash?: bigint | number }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.botsService.getProfileWidgetPublicData(holder as any, accountId, params)
  },

  async botsGetProfileWidgetQueryAnswerRaw(accountId: string, params: { botId: string | any; queryType: any; data: Uint8Array | string }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.botsService.getProfileWidgetQueryAnswer(holder as any, accountId, params)
  },

  async botsSetBotSettingsRaw(accountId: string, params: any = {}): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.botsService.setBotSettings(holder as any, accountId, params)
  },

  async accountRequestSimBindRaw(accountId: string, settings?: any): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.securityService.requestSimBind(holder as any, settings)
  },

  async accountConfirmSimBindRaw(accountId: string, phoneCodeHash: string, phoneCode: string, sim?: any): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.securityService.confirmSimBind(holder as any, phoneCodeHash, phoneCode, sim)
  },

  async accountRequestSimBindOutboundRaw(accountId: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.securityService.requestSimBindOutbound(holder as any)
  },

  async accountConfirmSimBindOutboundRaw(accountId: string, token: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.securityService.confirmSimBindOutbound(holder as any, token)
  },

  async accountGetSimBindStateRaw(accountId: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.securityService.getSimBindState(holder as any)
  },

  async accountReportSimStateRaw(accountId: string, params: any = {}): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.securityService.reportSimState(holder as any, params)
  },

  async accountReportSimBindDiagnosticsRaw(accountId: string, events: any[] = []): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.securityService.reportSimBindDiagnostics(holder as any, events)
  },

  async paymentsAcceptStarGiftOnchainOfferRaw(accountId: string, offerMsgId: number): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.acceptStarGiftOnchainOffer(holder as any, offerMsgId)
  },

  async paymentsBuyStarGiftOnchainRaw(accountId: string, params: any): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.buyStarGiftOnchain(holder as any, accountId, params)
  },

  async paymentsCancelStarGiftOnchainOfferRaw(accountId: string, offerMsgId: number): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.cancelStarGiftOnchainOffer(holder as any, offerMsgId)
  },

  async paymentsCancelStarGiftOnchainSaleRaw(accountId: string, slug: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.cancelStarGiftOnchainSale(holder as any, slug)
  },
} satisfies ThisType<ManagerContext>
