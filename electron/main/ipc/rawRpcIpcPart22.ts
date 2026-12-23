import { Logger } from '../../telegram/logger'
import { mainContext } from '../context'
import { registerUniqueIpcHandle } from '../ipcRegistry'

export function registerRawRpcIpcPart22(): void {
  registerUniqueIpcHandle('telegram:payments:get-stars-giveaway-options-raw', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.paymentsGetStarsGiveawayOptionsRaw(accountId)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsGetStarsGiveawayOptionsRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:get-stars-revenue-ads-account-url-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsGetStarsRevenueAdsAccountUrlRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsGetStarsRevenueAdsAccountUrlRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:get-stars-revenue-stats-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsGetStarsRevenueStatsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsGetStarsRevenueStatsRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:get-stars-revenue-withdrawal-url-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsGetStarsRevenueWithdrawalUrlRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsGetStarsRevenueWithdrawalUrlRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:get-stars-status-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsGetStarsStatusRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsGetStarsStatusRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:get-stars-subscriptions-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsGetStarsSubscriptionsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsGetStarsSubscriptionsRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:get-stars-topup-options-raw', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.paymentsGetStarsTopupOptionsRaw(accountId)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsGetStarsTopupOptionsRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:get-stars-transactions-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsGetStarsTransactionsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsGetStarsTransactionsRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:get-stars-transactions-by-id-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsGetStarsTransactionsByIDRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsGetStarsTransactionsByIDRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:get-suggested-star-ref-bots-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsGetSuggestedStarRefBotsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsGetSuggestedStarRefBotsRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:get-unique-star-gift-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsGetUniqueStarGiftRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsGetUniqueStarGiftRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:get-unique-star-gift-value-info-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsGetUniqueStarGiftValueInfoRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsGetUniqueStarGiftValueInfoRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:launch-prepaid-giveaway-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsLaunchPrepaidGiveawayRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsLaunchPrepaidGiveawayRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:refund-stars-charge-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsRefundStarsChargeRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsRefundStarsChargeRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:reorder-star-gift-collections-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsReorderStarGiftCollectionsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsReorderStarGiftCollectionsRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:resolve-star-gift-offer-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsResolveStarGiftOfferRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsResolveStarGiftOfferRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:save-star-gift-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsSaveStarGiftRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsSaveStarGiftRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:send-payment-form-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsSendPaymentFormRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsSendPaymentFormRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:send-star-gift-offer-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsSendStarGiftOfferRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsSendStarGiftOfferRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:send-stars-form-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsSendStarsFormRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsSendStarsFormRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:toggle-chat-star-gift-notifications-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsToggleChatStarGiftNotificationsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsToggleChatStarGiftNotificationsRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:toggle-star-gifts-pinned-to-top-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsToggleStarGiftsPinnedToTopRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsToggleStarGiftsPinnedToTopRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:transfer-star-gift-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsTransferStarGiftRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsTransferStarGiftRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:update-star-gift-collection-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsUpdateStarGiftCollectionRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsUpdateStarGiftCollectionRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:update-star-gift-price-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsUpdateStarGiftPriceRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsUpdateStarGiftPriceRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:upgrade-star-gift-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsUpgradeStarGiftRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsUpgradeStarGiftRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:validate-requested-info-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsValidateRequestedInfoRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsValidateRequestedInfoRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:withdraw-star-gift-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsWithdrawStarGiftRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsWithdrawStarGiftRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:stickers:add-sticker-to-set-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.stickersAddStickerToSetRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] stickersAddStickerToSetRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:stickers:change-sticker-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.stickersChangeStickerRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] stickersChangeStickerRaw error:', err)
      throw err
    }
  })
}
