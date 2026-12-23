import { session } from 'electron'
import { Logger } from '../../telegram/logger'
import { mainContext } from '../context'
import { registerUniqueIpcHandle } from '../ipcRegistry'

export function registerRawRpcIpcPart28(): void {
  registerUniqueIpcHandle('telegram:wallet:enable-backup-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.walletEnableBackupRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] walletEnableBackupRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:wallet:export-secret-phrase-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.walletExportSecretPhraseRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] walletExportSecretPhraseRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:wallet:fetch-encrypted-secret-phrase-part-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.walletFetchEncryptedSecretPhrasePartRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] walletFetchEncryptedSecretPhrasePartRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:wallet:get-backup-holder-dcs-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.walletGetBackupHolderDcsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] walletGetBackupHolderDcsRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:wallet:get-existing-walt-balance-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.walletGetExistingWaltBalanceRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] walletGetExistingWaltBalanceRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:wallet:get-gasless-info-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.walletGetGaslessInfoRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] walletGetGaslessInfoRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:wallet:get-nfts-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.walletGetNftsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] walletGetNftsRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:wallet:get-proof-challenge-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.walletGetProofChallengeRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] walletGetProofChallengeRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:wallet:get-state-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.walletGetStateRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] walletGetStateRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:wallet:get-transactions-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.walletGetTransactionsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] walletGetTransactionsRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:wallet:get-transactions-by-i-ds-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.walletGetTransactionsByIDsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] walletGetTransactionsByIDsRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:wallet:get-transactions-by-msg-hash-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.walletGetTransactionsByMsgHashRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] walletGetTransactionsByMsgHashRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:wallet:get-user-addresses-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.walletGetUserAddressesRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] walletGetUserAddressesRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:wallet:replace-wallet-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.walletReplaceWalletRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] walletReplaceWalletRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:wallet:send-transfer-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.walletSendTransferRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] walletSendTransferRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:wallet:set-card-stickers-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.walletSetCardStickersRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] walletSetCardStickersRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:wallet:ton-connect-claim-request-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.walletTonConnectClaimRequestRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] walletTonConnectClaimRequestRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:wallet:ton-connect-close-session-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.walletTonConnectCloseSessionRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] walletTonConnectCloseSessionRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:wallet:ton-connect-create-session-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.walletTonConnectCreateSessionRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] walletTonConnectCreateSessionRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:wallet:ton-connect-get-pending-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.walletTonConnectGetPendingRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] walletTonConnectGetPendingRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:wallet:ton-connect-get-sessions-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.walletTonConnectGetSessionsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] walletTonConnectGetSessionsRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:wallet:ton-connect-next-event-id-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.walletTonConnectNextEventIdRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] walletTonConnectNextEventIdRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:wallet:ton-connect-register-key-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.walletTonConnectRegisterKeyRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] walletTonConnectRegisterKeyRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:wallet:ton-connect-submit-connect-result-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.walletTonConnectSubmitConnectResultRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] walletTonConnectSubmitConnectResultRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:wallet:ton-connect-submit-response-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.walletTonConnectSubmitResponseRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] walletTonConnectSubmitResponseRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:channels:edit-channel-news-raw', async (_e, { accountId, channelId, news }) => mainContext.accountManager.channelsEditChannelNewsRaw(accountId, channelId, news))

  registerUniqueIpcHandle('telegram:bots:edit-profile-widget-chat-data-raw', async (_e, { accountId, ...p }) => mainContext.accountManager.botsEditProfileWidgetChatDataRaw(accountId, p as any))

  registerUniqueIpcHandle('telegram:bots:edit-profile-widget-data-raw', async (_e, { accountId, ...p }) => mainContext.accountManager.botsEditProfileWidgetDataRaw(accountId, p as any))

  registerUniqueIpcHandle('telegram:bots:get-profile-widget-public-data-raw', async (_e, { accountId, ...p }) => mainContext.accountManager.botsGetProfileWidgetPublicDataRaw(accountId, p as any))

  registerUniqueIpcHandle('telegram:bots:get-profile-widget-query-answer-raw', async (_e, { accountId, ...p }) => mainContext.accountManager.botsGetProfileWidgetQueryAnswerRaw(accountId, p as any))

  registerUniqueIpcHandle('telegram:bots:set-bot-settings-raw', async (_e, { accountId, ...p }) => mainContext.accountManager.botsSetBotSettingsRaw(accountId, p as any))

  registerUniqueIpcHandle('telegram:account:request-sim-bind-raw', async (_e, { accountId, settings }) => mainContext.accountManager.accountRequestSimBindRaw(accountId, settings))

  registerUniqueIpcHandle('telegram:account:confirm-sim-bind-raw', async (_e, { accountId, phoneCodeHash, phoneCode, sim }) => mainContext.accountManager.accountConfirmSimBindRaw(accountId, phoneCodeHash, phoneCode, sim))

  registerUniqueIpcHandle('telegram:account:request-sim-bind-outbound-raw', async (_e, { accountId }) => mainContext.accountManager.accountRequestSimBindOutboundRaw(accountId))

  registerUniqueIpcHandle('telegram:account:confirm-sim-bind-outbound-raw', async (_e, { accountId, token }) => mainContext.accountManager.accountConfirmSimBindOutboundRaw(accountId, token))

  registerUniqueIpcHandle('telegram:account:get-sim-bind-state-raw', async (_e, { accountId }) => mainContext.accountManager.accountGetSimBindStateRaw(accountId))

  registerUniqueIpcHandle('telegram:account:report-sim-state-raw', async (_e, { accountId, ...p }) => mainContext.accountManager.accountReportSimStateRaw(accountId, p))

  registerUniqueIpcHandle('telegram:account:report-sim-bind-diagnostics-raw', async (_e, { accountId, events }) => mainContext.accountManager.accountReportSimBindDiagnosticsRaw(accountId, events))

  registerUniqueIpcHandle('telegram:payments:accept-star-gift-onchain-offer-raw', async (_e, { accountId, offerMsgId }) => mainContext.accountManager.paymentsAcceptStarGiftOnchainOfferRaw(accountId, offerMsgId))

  registerUniqueIpcHandle('telegram:payments:buy-star-gift-onchain-raw', async (_e, { accountId, ...p }) => mainContext.accountManager.paymentsBuyStarGiftOnchainRaw(accountId, p))

  registerUniqueIpcHandle('telegram:payments:cancel-star-gift-onchain-offer-raw', async (_e, { accountId, offerMsgId }) => mainContext.accountManager.paymentsCancelStarGiftOnchainOfferRaw(accountId, offerMsgId))

  registerUniqueIpcHandle('telegram:payments:cancel-star-gift-onchain-sale-raw', async (_e, { accountId, slug }) => mainContext.accountManager.paymentsCancelStarGiftOnchainSaleRaw(accountId, slug))

  registerUniqueIpcHandle('telegram:payments:decline-star-gift-onchain-offer-raw', async (_e, { accountId, offerMsgId }) => mainContext.accountManager.paymentsDeclineStarGiftOnchainOfferRaw(accountId, offerMsgId))

  registerUniqueIpcHandle('telegram:payments:get-resale-star-gifts-merged-raw', async (_e, { accountId, ...p }) => mainContext.accountManager.paymentsGetResaleStarGiftsMergedRaw(accountId, p))

  registerUniqueIpcHandle('telegram:payments:send-star-gift-onchain-offer-raw', async (_e, { accountId, ...p }) => mainContext.accountManager.paymentsSendStarGiftOnchainOfferRaw(accountId, p))

  registerUniqueIpcHandle('telegram:payments:update-star-gift-onchain-price-raw', async (_e, { accountId, slug, amount }) => mainContext.accountManager.paymentsUpdateStarGiftOnchainPriceRaw(accountId, slug, amount))

  registerUniqueIpcHandle('telegram:payments:withdraw-stars-revenue-to-wallet-raw', async (_e, { accountId, ...p }) => mainContext.accountManager.paymentsWithdrawStarsRevenueToWalletRaw(accountId, p))
}
