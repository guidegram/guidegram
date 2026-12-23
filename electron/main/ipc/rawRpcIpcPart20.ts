import { app, session } from 'electron'
import { Logger } from '../../telegram/logger'
import { mainContext } from '../context'
import { registerUniqueIpcHandle } from '../ipcRegistry'

export function registerRawRpcIpcPart20(): void {
  registerUniqueIpcHandle('telegram:bots:send-custom-request-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.botsSendCustomRequestRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] botsSendCustomRequestRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:bots:set-bot-broadcast-default-admin-rights-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.botsSetBotBroadcastDefaultAdminRightsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] botsSetBotBroadcastDefaultAdminRightsRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:bots:set-bot-commands-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.botsSetBotCommandsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] botsSetBotCommandsRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:bots:set-bot-group-default-admin-rights-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.botsSetBotGroupDefaultAdminRightsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] botsSetBotGroupDefaultAdminRightsRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:bots:set-bot-info-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.botsSetBotInfoRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] botsSetBotInfoRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:bots:set-bot-menu-button-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.botsSetBotMenuButtonRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] botsSetBotMenuButtonRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:bots:set-custom-verification-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.botsSetCustomVerificationRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] botsSetCustomVerificationRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:bots:set-join-chat-results-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.botsSetJoinChatResultsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] botsSetJoinChatResultsRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:bots:toggle-user-emoji-status-permission-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.botsToggleUserEmojiStatusPermissionRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] botsToggleUserEmojiStatusPermissionRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:bots:toggle-username-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.botsToggleUsernameRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] botsToggleUsernameRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:bots:update-star-ref-program-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.botsUpdateStarRefProgramRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] botsUpdateStarRefProgramRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:bots:update-user-emoji-status-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.botsUpdateUserEmojiStatusRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] botsUpdateUserEmojiStatusRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:apply-gift-code-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsApplyGiftCodeRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsApplyGiftCodeRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:assign-app-store-transaction-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsAssignAppStoreTransactionRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsAssignAppStoreTransactionRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:assign-play-market-transaction-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsAssignPlayMarketTransactionRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsAssignPlayMarketTransactionRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:bot-cancel-stars-subscription-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsBotCancelStarsSubscriptionRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsBotCancelStarsSubscriptionRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:can-purchase-store-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsCanPurchaseStoreRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsCanPurchaseStoreRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:change-stars-subscription-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsChangeStarsSubscriptionRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsChangeStarsSubscriptionRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:check-can-send-gift-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsCheckCanSendGiftRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsCheckCanSendGiftRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:check-gift-code-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsCheckGiftCodeRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsCheckGiftCodeRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:clear-saved-info-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsClearSavedInfoRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsClearSavedInfoRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:connect-star-ref-bot-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsConnectStarRefBotRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsConnectStarRefBotRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:convert-star-gift-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsConvertStarGiftRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsConvertStarGiftRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:craft-star-gift-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsCraftStarGiftRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsCraftStarGiftRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:create-onramp-session-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsCreateOnrampSessionRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsCreateOnrampSessionRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:create-star-gift-collection-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsCreateStarGiftCollectionRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsCreateStarGiftCollectionRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:delete-star-gift-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsDeleteStarGiftRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsDeleteStarGiftRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:delete-star-gift-collection-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsDeleteStarGiftCollectionRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsDeleteStarGiftCollectionRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:deposit-star-gift-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsDepositStarGiftRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsDepositStarGiftRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:payments:display-star-gift-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.paymentsDisplayStarGiftRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] paymentsDisplayStarGiftRaw error:', err)
      throw err
    }
  })
}
