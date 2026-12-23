import { Logger } from '../../telegram/logger'
import { mainContext } from '../context'
import { registerUniqueIpcHandle } from '../ipcRegistry'

export function registerRawRpcIpcPart21(): void {
  registerUniqueIpcHandle('telegram:payments:edit-connected-star-ref-bot-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsEditConnectedStarRefBotRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsEditConnectedStarRefBotRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:export-invoice-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsExportInvoiceRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsExportInvoiceRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:fulfill-stars-subscription-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsFulfillStarsSubscriptionRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsFulfillStarsSubscriptionRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:get-bank-card-data-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsGetBankCardDataRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsGetBankCardDataRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:get-connected-star-ref-bot-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsGetConnectedStarRefBotRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsGetConnectedStarRefBotRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:get-connected-star-ref-bots-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsGetConnectedStarRefBotsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsGetConnectedStarRefBotsRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:get-craft-star-gifts-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsGetCraftStarGiftsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsGetCraftStarGiftsRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:get-currency-rates-raw', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.paymentsGetCurrencyRatesRaw(accountId)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsGetCurrencyRatesRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:get-giveaway-info-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsGetGiveawayInfoRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsGetGiveawayInfoRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:get-onramp-availability-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsGetOnrampAvailabilityRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsGetOnrampAvailabilityRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:get-onramp-base-currencies-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsGetOnrampBaseCurrenciesRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsGetOnrampBaseCurrenciesRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:get-onramp-limits-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsGetOnrampLimitsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsGetOnrampLimitsRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:get-onramp-providers-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsGetOnrampProvidersRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsGetOnrampProvidersRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:get-onramp-quote-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsGetOnrampQuoteRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsGetOnrampQuoteRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:get-payment-form-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsGetPaymentFormRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsGetPaymentFormRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:get-payment-receipt-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsGetPaymentReceiptRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsGetPaymentReceiptRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:get-premium-gift-code-options-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsGetPremiumGiftCodeOptionsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsGetPremiumGiftCodeOptionsRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:get-resale-star-gifts-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsGetResaleStarGiftsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsGetResaleStarGiftsRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:get-saved-info-raw', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.paymentsGetSavedInfoRaw(accountId)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsGetSavedInfoRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:get-saved-star-gift-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsGetSavedStarGiftRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsGetSavedStarGiftRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:get-saved-star-gifts-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsGetSavedStarGiftsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsGetSavedStarGiftsRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:get-star-gift-active-auctions-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsGetStarGiftActiveAuctionsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsGetStarGiftActiveAuctionsRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:get-star-gift-auction-acquired-gifts-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsGetStarGiftAuctionAcquiredGiftsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsGetStarGiftAuctionAcquiredGiftsRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:get-star-gift-auction-state-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsGetStarGiftAuctionStateRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsGetStarGiftAuctionStateRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:get-star-gift-collections-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsGetStarGiftCollectionsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsGetStarGiftCollectionsRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:get-star-gift-upgrade-attributes-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsGetStarGiftUpgradeAttributesRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsGetStarGiftUpgradeAttributesRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:get-star-gift-upgrade-preview-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsGetStarGiftUpgradePreviewRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsGetStarGiftUpgradePreviewRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:get-star-gift-withdrawal-url-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsGetStarGiftWithdrawalUrlRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsGetStarGiftWithdrawalUrlRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:get-star-gifts-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsGetStarGiftsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsGetStarGiftsRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:get-stars-gift-options-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsGetStarsGiftOptionsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsGetStarsGiftOptionsRaw error:', err)
      throw err
    }
  })
}
