import { ManagerContext } from './managerContext'

export const rawServiceFacadesPart13Methods = {
  async paymentsGetConnectedStarRefBotsRaw(
    accountId: string,
    params: { peerId: string; offsetDate?: number; offsetLink?: string; limit?: number }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.getConnectedStarRefBots(
      holder as any,
      accountId,
      params.peerId,
      params.offsetDate,
      params.offsetLink,
      params.limit
    )
  },

  async paymentsGetCraftStarGiftsRaw(
    accountId: string,
    params: { giftId: bigint | number | string; offset?: string; limit?: number }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.getCraftStarGifts(holder as any, params.giftId, params.offset, params.limit)
  },

  async paymentsGetCurrencyRatesRaw(
    accountId: string
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.getCurrencyRates(holder as any)
  },

  async paymentsGetGiveawayInfoRaw(
    accountId: string,
    params: { peerId: string; msgId: number }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.getGiveawayInfo(holder as any, accountId, params.peerId, params.msgId)
  },

  async paymentsGetOnrampAvailabilityRaw(
    accountId: string,
    params: { provider: string; cryptoCurrency: string; baseCurrency?: string }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.getOnrampAvailability(holder as any, params.provider, params.cryptoCurrency, params.baseCurrency)
  },

  async paymentsGetOnrampBaseCurrenciesRaw(
    accountId: string,
    params: { provider: string; cryptoCurrency: string }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.getOnrampBaseCurrencies(holder as any, params?.provider, params?.cryptoCurrency)
  },

  async paymentsGetOnrampLimitsRaw(
    accountId: string,
    params: { provider: string; cryptoCurrency: string; baseCurrency: string; paymentMethod?: string }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.getOnrampLimits(holder as any, params?.provider, params?.cryptoCurrency, params?.baseCurrency, params?.paymentMethod)
  },

  async paymentsGetOnrampProvidersRaw(
    accountId: string,
    params?: { cryptoCurrency?: string }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.getOnrampProviders(holder as any, params?.cryptoCurrency)
  },

  async paymentsGetOnrampQuoteRaw(
    accountId: string,
    params: { provider: string; cryptoCurrency: string; baseCurrency: string; baseAmount?: string; cryptoAmount?: string; paymentMethod?: string }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.getOnrampQuote(
      holder as any,
      params?.provider,
      params?.cryptoCurrency,
      params?.baseCurrency,
      params?.baseAmount,
      params?.cryptoAmount,
      params?.paymentMethod
    )
  },

  async paymentsGetPaymentFormRaw(
    accountId: string,
    params: { invoice: any; themeParams?: any }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.getPaymentForm(holder as any, accountId, params?.invoice, params?.themeParams)
  },

  async paymentsGetPaymentReceiptRaw(
    accountId: string,
    params: { peerId: string; msgId: number }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.getPaymentReceipt(holder as any, accountId, params?.peerId, params?.msgId)
  },

  async paymentsGetPremiumGiftCodeOptionsRaw(
    accountId: string,
    params?: { boostPeerId?: string }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.getPremiumGiftCodeOptions(holder as any, accountId, params?.boostPeerId)
  },

  async paymentsGetResaleStarGiftsRaw(
    accountId: string,
    params: { giftId: bigint | number | string; offset?: string; limit?: number; [key: string]: any }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    const { giftId, ...rest } = params || {}
    return this.paymentsService.getResaleStarGifts(holder as any, giftId, rest)
  },

  async paymentsGetSavedInfoRaw(accountId: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.getSavedInfo(holder as any)
  },

  async paymentsGetSavedStarGiftRaw(
    accountId: string,
    params: { stargift: any }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.getSavedStarGift(holder as any, params?.stargift)
  },

  async paymentsGetSavedStarGiftsRaw(
    accountId: string,
    params?: { peerId?: string; [key: string]: any }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    const { peerId, ...options } = params || {}
    return this.paymentsService.getSavedStarGifts(holder as any, accountId, peerId, options)
  },

  async paymentsGetStarGiftActiveAuctionsRaw(
    accountId: string,
    params?: { hash?: bigint | number | string }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.getStarGiftActiveAuctions(holder as any, params?.hash || 0n)
  },

  async paymentsGetStarGiftAuctionAcquiredGiftsRaw(
    accountId: string,
    params: { giftId: bigint | number | string }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.getStarGiftAuctionAcquiredGifts(holder as any, params?.giftId)
  },

  async paymentsGetStarGiftAuctionStateRaw(
    accountId: string,
    params: { auction: any; version?: number }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.getStarGiftAuctionState(holder as any, params?.auction, params?.version || 0)
  },

  async paymentsGetStarGiftCollectionsRaw(
    accountId: string,
    params?: { peerId?: string; hash?: bigint | number | string }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.getStarGiftCollections(holder as any, accountId, params?.peerId, params?.hash || 0n)
  },

  async paymentsGetStarGiftUpgradeAttributesRaw(
    accountId: string,
    params: { giftId: bigint | number | string }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.getStarGiftUpgradeAttributes(holder as any, params?.giftId)
  },

  async paymentsGetStarGiftUpgradePreviewRaw(
    accountId: string,
    params: { giftId: bigint | number | string }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.getStarGiftUpgradePreview(holder as any, params?.giftId)
  },

  async paymentsGetStarGiftWithdrawalUrlRaw(
    accountId: string,
    params: { stargift: any; password?: any }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.getStarGiftWithdrawalUrl(holder as any, params?.stargift, params?.password)
  },

  async paymentsGetStarGiftsRaw(
    accountId: string,
    params?: { hash?: number }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.getStarGifts(holder as any, params?.hash || 0)
  },

  async paymentsGetStarsGiftOptionsRaw(
    accountId: string,
    params?: { userId?: string }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.getStarsGiftOptions(holder as any, accountId, params?.userId)
  },
} satisfies ThisType<ManagerContext>
