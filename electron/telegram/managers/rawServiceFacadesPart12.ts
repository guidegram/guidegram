import { Long } from '@mtcute/core'
import { ManagerContext } from './managerContext'

export const rawServiceFacadesPart12Methods = {
  async botsUpdateUserEmojiStatusRaw(
    accountId: string,
    params: {
      userId?: string | any
      targetUserId?: string | any
      emojiStatus: any
    }
  ): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.botsService.updateUserEmojiStatus(holder as any, accountId, params)
  },

  async paymentsApplyGiftCodeRaw(
    accountId: string,
    params: { slug: string }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.applyGiftCode(holder as any, params.slug)
  },

  async paymentsAssignAppStoreTransactionRaw(
    accountId: string,
    params: { receipt: any; purpose?: any }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.assignAppStoreTransaction(holder as any, params.receipt, params.purpose)
  },

  async paymentsAssignPlayMarketTransactionRaw(
    accountId: string,
    params: { receipt: any; purpose?: any }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.assignPlayMarketTransaction(holder as any, params.receipt, params.purpose)
  },

  async paymentsBotCancelStarsSubscriptionRaw(
    accountId: string,
    params: { userId: string; chargeId: string; restore?: boolean }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.botCancelStarsSubscription(holder as any, accountId, params)
  },

  async paymentsCanPurchaseStoreRaw(
    accountId: string,
    params: { purpose?: any }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.canPurchaseStore(holder as any, params.purpose)
  },

  async paymentsChangeStarsSubscriptionRaw(
    accountId: string,
    params: { peerId: string; subscriptionId: string; canceled: boolean }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.changeStarsSubscription(
      holder as any,
      accountId,
      params.peerId,
      params.subscriptionId,
      params.canceled
    )
  },

  async paymentsCheckCanSendGiftRaw(
    accountId: string,
    params: { giftId: bigint | Long | string | number }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.checkCanSendGift(holder as any, params.giftId)
  },

  async paymentsCheckGiftCodeRaw(
    accountId: string,
    params: { slug: string }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.checkGiftCode(holder as any, params.slug)
  },

  async paymentsClearSavedInfoRaw(
    accountId: string,
    params?: { credentials?: boolean; info?: boolean }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.clearSavedInfo(holder as any, params)
  },

  async paymentsConnectStarRefBotRaw(
    accountId: string,
    params: { peerId: string; botId: string }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.connectStarRefBot(holder as any, accountId, params)
  },

  async paymentsConvertStarGiftRaw(
    accountId: string,
    params: { stargift: any }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.convertStarGift(holder as any, params.stargift)
  },

  async paymentsCraftStarGiftRaw(
    accountId: string,
    params: { stargift: any }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.craftStarGift(holder as any, params.stargift)
  },

  async paymentsCreateOnrampSessionRaw(
    accountId: string,
    params: {
      provider: string
      cryptoCurrency?: string
      address?: string
      paymentMethod?: string
      baseCurrency?: string
      baseAmount?: string
      memo?: string
      theme?: string
      successReturnUrl?: string
      failReturnUrl?: string
      cryptoAmount?: string
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.createOnrampSession(holder as any, params)
  },

  async paymentsCreateStarGiftCollectionRaw(
    accountId: string,
    params: { peerId: string; title: string; stargift?: any[] }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.createStarGiftCollection(holder as any, accountId, params)
  },

  async paymentsDeleteStarGiftRaw(
    accountId: string,
    params: { stargift: any }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.deleteStarGift(holder as any, params.stargift)
  },

  async paymentsDeleteStarGiftCollectionRaw(
    accountId: string,
    params: { peerId: string; collectionId: number }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.deleteStarGiftCollection(holder as any, accountId, params.peerId, params.collectionId)
  },

  async paymentsDepositStarGiftRaw(
    accountId: string,
    params: { peerId: string; slug: string; hideSender?: boolean }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.depositStarGift(holder as any, accountId, params)
  },

  async paymentsDisplayStarGiftRaw(
    accountId: string,
    params: { slug: string; peerId?: string }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.displayStarGift(holder as any, accountId, params)
  },

  async paymentsEditConnectedStarRefBotRaw(
    accountId: string,
    params: { peerId: string; link: string; revoked?: boolean }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.editConnectedStarRefBot(holder as any, accountId, params.peerId, params.link, params.revoked)
  },

  async paymentsExportInvoiceRaw(
    accountId: string,
    params: { invoiceMedia: any }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.exportInvoice(holder as any, params.invoiceMedia)
  },

  async paymentsFulfillStarsSubscriptionRaw(
    accountId: string,
    params: { peerId: string; subscriptionId: string }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.fulfillStarsSubscription(holder as any, accountId, params.peerId, params.subscriptionId)
  },

  async paymentsGetBankCardDataRaw(
    accountId: string,
    params: { number: string }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.getBankCardData(holder as any, params.number)
  },

  async paymentsGetConnectedStarRefBotRaw(
    accountId: string,
    params: { peerId: string; botId: string }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.getConnectedStarRefBot(holder as any, accountId, params.peerId, params.botId)
  },
} satisfies ThisType<ManagerContext>
