import { session } from 'electron'
import { Logger } from '../../telegram/logger'
import { mainContext } from '../context'
import { registerUniqueIpcHandle } from '../ipcRegistry'

export function registerPaymentsIpcPart2(): void {
  registerUniqueIpcHandle('telegram:get-collectible-info', async (_event, { accountId, query, type }) => {
    try {
      return await mainContext.accountManager.getCollectibleInfo(accountId, query, type)
    } catch (err: any) {
      Logger.warn(`[IPC] getCollectibleInfo error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:perform-ton-api-request', async (_event, { accountId, endpoint, isPost, query, payload }) => {
    try {
      return await mainContext.accountManager.performTonApiRequest(accountId, endpoint, isPost, query, payload)
    } catch (err: any) {
      Logger.warn(`[IPC] performTonApiRequest error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:get-ton-streaming-url', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.getTonStreamingUrl(accountId)
    } catch (err: any) {
      Logger.warn(`[IPC] getTonStreamingUrl error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:get-onramp-providers', async (_event, { accountId, cryptoCurrency }) => {
    try {
      return await mainContext.accountManager.getOnrampProviders(accountId, cryptoCurrency)
    } catch (err: any) {
      Logger.warn(`[IPC] getOnrampProviders error:`, err)
      return []
    }
  })

  registerUniqueIpcHandle('telegram:get-onramp-base-currencies', async (_event, { accountId, provider, cryptoCurrency }) => {
    try {
      return await mainContext.accountManager.getOnrampBaseCurrencies(accountId, provider, cryptoCurrency)
    } catch (err: any) {
      Logger.warn(`[IPC] getOnrampBaseCurrencies error:`, err)
      return []
    }
  })

  registerUniqueIpcHandle('telegram:get-onramp-availability', async (_event, { accountId, provider, cryptoCurrency, baseCurrency }) => {
    try {
      return await mainContext.accountManager.getOnrampAvailability(accountId, provider, cryptoCurrency, baseCurrency)
    } catch (err: any) {
      Logger.warn(`[IPC] getOnrampAvailability error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:get-onramp-limits', async (_event, { accountId, provider, cryptoCurrency, baseCurrency, paymentMethod }) => {
    try {
      return await mainContext.accountManager.getOnrampLimits(accountId, provider, cryptoCurrency, baseCurrency, paymentMethod)
    } catch (err: any) {
      Logger.warn(`[IPC] getOnrampLimits error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:get-onramp-quote', async (_event, { accountId, provider, cryptoCurrency, baseCurrency, baseAmount, cryptoAmount, paymentMethod }) => {
    try {
      return await mainContext.accountManager.getOnrampQuote(accountId, provider, cryptoCurrency, baseCurrency, baseAmount, cryptoAmount, paymentMethod)
    } catch (err: any) {
      Logger.warn(`[IPC] getOnrampQuote error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:create-onramp-session', async (_event, { accountId, provider, cryptoCurrency, address, options }) => {
    try {
      return await mainContext.accountManager.createOnrampSession(accountId, provider, cryptoCurrency, address, options)
    } catch (err: any) {
      Logger.warn(`[IPC] createOnrampSession error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:get-wallet-state', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.getWalletState(accountId)
    } catch (err: any) {
      Logger.warn(`[IPC] getWalletState error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:get-wallet-user-addresses', async (_event, { accountId, userIds, addresses, force }) => {
    try {
      return await mainContext.accountManager.getWalletUserAddresses(accountId, userIds, addresses, force)
    } catch (err: any) {
      Logger.warn(`[IPC] getWalletUserAddresses error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:get-wallet-transactions', async (_event, { accountId, offset, limit, inbound, outbound }) => {
    try {
      return await mainContext.accountManager.getWalletTransactions(accountId, offset, limit, inbound, outbound)
    } catch (err: any) {
      Logger.warn(`[IPC] getWalletTransactions error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:get-wallet-nfts', async (_event, { accountId, offset, limit }) => {
    try {
      return await mainContext.accountManager.getWalletNfts(accountId, offset, limit)
    } catch (err: any) {
      Logger.warn(`[IPC] getWalletNfts error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:get-ton-connect-sessions', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.getTonConnectSessions(accountId)
    } catch (err: any) {
      Logger.warn(`[IPC] getTonConnectSessions error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:create-ton-connect-session', async (_event, { accountId, dappClientId, manifestUrl }) => {
    try {
      return await mainContext.accountManager.createTonConnectSession(accountId, dappClientId, manifestUrl)
    } catch (err: any) {
      Logger.warn(`[IPC] createTonConnectSession error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:close-ton-connect-session', async (_event, { accountId, sessionId, bodyHex }) => {
    try {
      return await mainContext.accountManager.closeTonConnectSession(accountId, sessionId, bodyHex)
    } catch (err: any) {
      Logger.warn(`[IPC] closeTonConnectSession error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:payment-get-payment-form', async (_event, { accountId, invoice, themeParams }) => {
    try {
      return await mainContext.accountManager.paymentGetPaymentForm(accountId, invoice, themeParams)
    } catch (err: any) {
      Logger.warn(`[IPC] paymentGetPaymentForm error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:payment-get-stars-status', async (_event, { accountId, peerId, ton }) => {
    try {
      return await mainContext.accountManager.paymentGetStarsStatus(accountId, peerId, ton)
    } catch (err: any) {
      Logger.warn(`[IPC] paymentGetStarsStatus error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:payment-get-stars-transactions', async (_event, { accountId, peerId, offset, limit, options }) => {
    try {
      return await mainContext.accountManager.paymentGetStarsTransactions(accountId, peerId, offset, limit, options)
    } catch (err: any) {
      Logger.warn(`[IPC] paymentGetStarsTransactions error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:payment-get-stars-topup-options', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.paymentGetStarsTopupOptions(accountId)
    } catch (err: any) {
      Logger.warn(`[IPC] paymentGetStarsTopupOptions error:`, err)
      return []
    }
  })

  registerUniqueIpcHandle('telegram:payment-get-star-gifts', async (_event, { accountId, hash }) => {
    try {
      return await mainContext.accountManager.paymentGetStarGifts(accountId, hash)
    } catch (err: any) {
      Logger.warn(`[IPC] paymentGetStarGifts error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:payment-get-saved-star-gifts', async (_event, { accountId, peerId, options }) => {
    try {
      return await mainContext.accountManager.paymentGetSavedStarGifts(accountId, peerId, options)
    } catch (err: any) {
      Logger.warn(`[IPC] paymentGetSavedStarGifts error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:payment-get-stars-revenue-stats', async (_event, { accountId, peerId, dark, ton }) => {
    try {
      return await mainContext.accountManager.paymentGetStarsRevenueStats(accountId, peerId, dark, ton)
    } catch (err: any) {
      Logger.warn(`[IPC] paymentGetStarsRevenueStats error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:payment-get-connected-star-ref-bots', async (_event, { accountId, peerId, offsetDate, offsetLink, limit }) => {
    try {
      return await mainContext.accountManager.paymentGetConnectedStarRefBots(accountId, peerId, offsetDate, offsetLink, limit)
    } catch (err: any) {
      Logger.warn(`[IPC] paymentGetConnectedStarRefBots error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:payment-connect-star-ref-bot', async (_event, { accountId, peerId, botId }) => {
    try {
      return await mainContext.accountManager.paymentConnectStarRefBot(accountId, peerId, botId)
    } catch (err: any) {
      Logger.warn(`[IPC] paymentConnectStarRefBot error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:payment-send-stars-form', async (_event, { accountId, formId, invoice }) => {
    try {
      return await mainContext.accountManager.paymentSendStarsForm(accountId, formId, invoice)
    } catch (err: any) {
      Logger.warn(`[IPC] paymentSendStarsForm error:`, err)
      return null
    }
  })
}
