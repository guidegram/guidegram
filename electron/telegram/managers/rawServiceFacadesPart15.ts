import { Long } from '@mtcute/core'
import { ManagerContext } from './managerContext'

export const rawServiceFacadesPart15Methods = {
  async paymentsSaveStarGiftRaw(
    accountId: string,
    params: {
      stargift: any
      unsave?: boolean
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.saveStarGift(
      holder as any,
      params?.stargift,
      Boolean(params?.unsave)
    )
  },

  async paymentsToggleChatStarGiftNotificationsRaw(
    accountId: string,
    params: {
      peerId: string
      enabled?: boolean
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.toggleChatStarGiftNotifications(
      holder as any,
      accountId,
      params?.peerId || '',
      params?.enabled ?? true
    )
  },

  async paymentsToggleStarGiftsPinnedToTopRaw(
    accountId: string,
    params: {
      peerId: string
      stargift: any
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.toggleStarGiftsPinnedToTop(
      holder as any,
      accountId,
      params?.peerId || '',
      params?.stargift
    )
  },

  async paymentsResolveStarGiftOfferRaw(
    accountId: string,
    params: {
      offerMsgId: number
      decline?: boolean
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.resolveStarGiftOffer(
      holder as any,
      Number(params?.offerMsgId),
      Boolean(params?.decline)
    )
  },

  async paymentsSendStarGiftOfferRaw(
    accountId: string,
    params: {
      peerId: string
      slug: string
      price: any
      duration?: number
      randomId?: bigint | number | Long | string
      allowPaidStars?: bigint | number | Long | string
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.sendStarGiftOffer(
      holder as any,
      accountId,
      params?.peerId || '',
      params?.slug || '',
      params?.price,
      params?.duration || 86400,
      params?.randomId,
      params?.allowPaidStars
    )
  },

  async paymentsCanPurchasePremiumRaw(
    accountId: string,
    params: { purpose: any }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.canPurchasePremium(holder as any, params?.purpose)
  },

  async paymentsUpdateStarGiftCollectionRaw(
    accountId: string,
    params: {
      peerId: string
      collectionId: number
      title?: string
      deleteStargift?: any[]
      addStargift?: any[]
      order?: any[]
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.updateStarGiftCollection(
      holder as any,
      accountId,
      params
    )
  },

  async paymentsWithdrawStarGiftRaw(
    accountId: string,
    params: {
      stargift: any
      keepOnProfile?: boolean
      tmpPassword?: any
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.withdrawStarGift(
      holder as any,
      accountId,
      params
    )
  },

  async paymentsTransferStarGiftRaw(
    accountId: string,
    params: { stargift: any; toPeerId?: string }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.transferStarGift(
      holder as any,
      accountId,
      params?.stargift,
      params?.toPeerId
    )
  },

  async paymentsUpdateStarGiftPriceRaw(
    accountId: string,
    params: { stargift: any; resellAmount?: any }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.updateStarGiftPrice(
      holder as any,
      accountId,
      params?.stargift,
      params?.resellAmount
    )
  },

  async paymentsUpgradeStarGiftRaw(
    accountId: string,
    params: { stargift: any; keepOriginalDetails?: boolean }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.upgradeStarGift(
      holder as any,
      accountId,
      params?.stargift,
      params?.keepOriginalDetails
    )
  },

  async paymentsValidateRequestedInfoRaw(
    accountId: string,
    params: { invoice: any; info?: any; save?: boolean }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.paymentsService.validateRequestedInfo(
      holder as any,
      accountId,
      params?.invoice,
      params?.info,
      params?.save
    )
  },

  async stickersAddStickerToSetRaw(
    accountId: string,
    params: { stickerset: any; sticker: any }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.stickers_addStickerToSet(holder as any, params?.stickerset, params?.sticker)
  },

  async stickersChangeStickerRaw(
    accountId: string,
    params: { sticker: any; emoji?: string; maskCoords?: any; keywords?: string }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.stickers_changeSticker(
      holder as any,
      params?.sticker,
      params?.emoji,
      params?.maskCoords,
      params?.keywords
    )
  },

  async stickersChangeStickerPositionRaw(
    accountId: string,
    params: { sticker: any; position: number }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.stickers_changeStickerPosition(holder as any, params?.sticker, params?.position)
  },

  async stickersCheckShortNameRaw(
    accountId: string,
    params: { shortName: string }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.stickers_checkShortName(holder as any, params?.shortName)
  },
} satisfies ThisType<ManagerContext>
