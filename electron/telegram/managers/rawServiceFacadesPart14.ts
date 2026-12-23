import { Long } from '@mtcute/core'
import { ManagerContext } from './managerContext'

export const rawServiceFacadesPart14Methods = {
  async paymentsGetStarsGiveawayOptionsRaw(
    accountId: string
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.getStarsGiveawayOptions(holder as any)
  },

  async paymentsGetStarsRevenueAdsAccountUrlRaw(
    accountId: string,
    params: { peerId: string }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.getStarsRevenueAdsAccountUrl(holder as any, accountId, params?.peerId)
  },

  async paymentsGetStarsRevenueStatsRaw(
    accountId: string,
    params: { peerId: string; dark?: boolean; ton?: boolean }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.getStarsRevenueStats(holder as any, accountId, params?.peerId, params?.dark, params?.ton)
  },

  async paymentsGetStarsRevenueWithdrawalUrlRaw(
    accountId: string,
    params: { peerId: string; amount: bigint | number | string; password?: any; ton?: boolean }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.getStarsRevenueWithdrawalUrl(holder as any, accountId, params?.peerId, params?.amount, params?.password, params?.ton)
  },

  async paymentsGetStarsStatusRaw(
    accountId: string,
    params?: { peerId?: string; ton?: boolean }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.getStarsStatus(holder as any, accountId, params?.peerId, params?.ton)
  },

  async paymentsGetStarsSubscriptionsRaw(
    accountId: string,
    params?: { peerId?: string; offset?: string; missingBalance?: boolean }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.getStarsSubscriptions(holder as any, accountId, params?.peerId, params?.offset, params?.missingBalance)
  },

  async paymentsGetStarsTopupOptionsRaw(
    accountId: string
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.getStarsTopupOptions(holder as any)
  },

  async paymentsGetStarsTransactionsRaw(
    accountId: string,
    params?: {
      peerId?: string
      offset?: string
      limit?: number
      inbound?: boolean
      outbound?: boolean
      ascending?: boolean
      ton?: boolean
      subscriptionId?: string
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.getStarsTransactions(
      holder as any,
      accountId,
      params?.peerId,
      params?.offset,
      params?.limit,
      params?.inbound,
      params?.outbound,
      params?.ascending,
      params?.ton,
      params?.subscriptionId
    )
  },

  async paymentsGetStarsTransactionsByIDRaw(
    accountId: string,
    params: {
      peerId?: string
      ids: Array<string | { id: string; refund?: boolean }>
      ton?: boolean
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.getStarsTransactionsByID(
      holder as any,
      accountId,
      params?.peerId || '',
      params?.ids || [],
      params?.ton
    )
  },

  async paymentsGetSuggestedStarRefBotsRaw(
    accountId: string,
    params?: {
      peerId?: string
      offset?: string
      limit?: number
      orderByRevenue?: boolean
      orderByDate?: boolean
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.getSuggestedStarRefBots(
      holder as any,
      accountId,
      params?.peerId || '',
      params
    )
  },

  async paymentsGetUniqueStarGiftRaw(
    accountId: string,
    params: { slug: string }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.getUniqueStarGift(holder as any, params?.slug)
  },

  async paymentsGetUniqueStarGiftValueInfoRaw(
    accountId: string,
    params: { slug: string }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.getUniqueStarGiftValueInfo(holder as any, params?.slug)
  },

  async paymentsLaunchPrepaidGiveawayRaw(
    accountId: string,
    params: {
      peerId?: string
      giveawayId: bigint | number | any | string
      purpose?: any
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.launchPrepaidGiveaway(
      holder as any,
      accountId,
      params?.peerId || '',
      params?.giveawayId,
      params?.purpose
    )
  },

  async paymentsRefundStarsChargeRaw(
    accountId: string,
    params: {
      userId: string
      chargeId: string
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.refundStarsCharge(
      holder as any,
      accountId,
      params?.userId,
      params?.chargeId
    )
  },

  async paymentsReorderStarGiftCollectionsRaw(
    accountId: string,
    params: {
      peerId?: string
      order: number[]
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.reorderStarGiftCollections(
      holder as any,
      accountId,
      params?.peerId || '',
      params?.order || []
    )
  },

  async paymentsSendPaymentFormRaw(
    accountId: string,
    params: {
      formId: bigint | number | Long | string
      invoice: any
      credentials: any
      requestedInfoId?: string
      shippingOptionId?: string
      tipAmount?: bigint | number | Long | string
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.sendPaymentForm(
      holder as any,
      params?.formId,
      params?.invoice,
      params?.credentials,
      params?.requestedInfoId,
      params?.shippingOptionId,
      params?.tipAmount
    )
  },

  async paymentsSendStarsFormRaw(
    accountId: string,
    params: {
      formId: bigint | number | Long | string
      invoice: any
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.sendStarsForm(
      holder as any,
      params?.formId,
      params?.invoice
    )
  },
} satisfies ThisType<ManagerContext>
