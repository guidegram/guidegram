import { ipcContract } from './ipcContract'

export const paymentsApiPart2 = {
  createTonConnectSession: (accountId: string, dappClientId: string, manifestUrl: string): Promise<Record<string, unknown>> =>
    ipcContract.invoke('telegram:create-ton-connect-session', { accountId, dappClientId, manifestUrl }),
  closeTonConnectSession: (accountId: string, sessionId: string | number, bodyHex?: string): Promise<boolean> =>
    ipcContract.invoke('telegram:close-ton-connect-session', { accountId, sessionId, bodyHex }),
  paymentGetPaymentForm: (accountId: string, invoice: Record<string, unknown>, themeParams?: Record<string, unknown>): Promise<Record<string, unknown>> =>
    ipcContract.invoke('telegram:payment-get-payment-form', { accountId, invoice, themeParams }),
  paymentGetStarsStatus: (accountId: string, peerId?: string, ton = false): Promise<Record<string, unknown>> =>
    ipcContract.invoke('telegram:payment-get-stars-status', { accountId, peerId, ton }),
  paymentGetStarsTransactions: (accountId: string, peerId?: string, offset = '', limit = 50, options: Record<string, unknown> = {}): Promise<Record<string, unknown>> =>
    ipcContract.invoke('telegram:payment-get-stars-transactions', { accountId, peerId, offset, limit, options }),
  paymentGetStarsTopupOptions: (accountId: string): Promise<Array<Record<string, unknown>>> =>
    ipcContract.invoke('telegram:payment-get-stars-topup-options', { accountId }),
  paymentGetStarGifts: (accountId: string, hash = 0): Promise<Record<string, unknown>> =>
    ipcContract.invoke('telegram:payment-get-star-gifts', { accountId, hash }),
  paymentGetSavedStarGifts: (accountId: string, peerId: string, options: Record<string, unknown> = {}): Promise<Record<string, unknown>> =>
    ipcContract.invoke('telegram:payment-get-saved-star-gifts', { accountId, peerId, options }),
  paymentGetStarsRevenueStats: (accountId: string, peerId: string, dark = false, ton = false): Promise<Record<string, unknown>> =>
    ipcContract.invoke('telegram:payment-get-stars-revenue-stats', { accountId, peerId, dark, ton }),
  paymentGetConnectedStarRefBots: (accountId: string, peerId: string, offsetDate = 0, offsetLink = '', limit = 50): Promise<Record<string, unknown>> =>
    ipcContract.invoke('telegram:payment-get-connected-star-ref-bots', { accountId, peerId, offsetDate, offsetLink, limit }),
  paymentConnectStarRefBot: (accountId: string, peerId: string, botId: string): Promise<Record<string, unknown>> =>
    ipcContract.invoke('telegram:payment-connect-star-ref-bot', { accountId, peerId, botId }),
  paymentSendStarsForm: (accountId: string, formId: bigint, invoice: Record<string, unknown>): Promise<Record<string, unknown>> =>
    ipcContract.invoke('telegram:payment-send-stars-form', { accountId, formId, invoice }),
}
