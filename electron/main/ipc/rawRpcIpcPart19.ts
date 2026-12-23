import { app } from 'electron'
import { Logger } from '../../telegram/logger'
import { mainContext } from '../context'
import { registerUniqueIpcHandle } from '../ipcRegistry'

export function registerRawRpcIpcPart19(): void {
  registerUniqueIpcHandle('telegram:channels:update-paid-messages-price-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.channelsUpdatePaidMessagesPriceRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] channelsUpdatePaidMessagesPriceRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:channels:update-username-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.channelsUpdateUsernameRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] channelsUpdateUsernameRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:bots:add-preview-media-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.botsAddPreviewMediaRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] botsAddPreviewMediaRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:bots:add-username-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.botsAddUsernameRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] botsAddUsernameRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:bots:allow-send-message-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.botsAllowSendMessageRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] botsAllowSendMessageRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:bots:answer-webhook-json-query-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.botsAnswerWebhookJSONQueryRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] botsAnswerWebhookJSONQueryRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:bots:can-send-message-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.botsCanSendMessageRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] botsCanSendMessageRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:bots:check-download-file-params-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.botsCheckDownloadFileParamsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] botsCheckDownloadFileParamsRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:bots:check-username-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.botsCheckUsernameRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] botsCheckUsernameRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:bots:create-bot-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.botsCreateBotRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] botsCreateBotRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:bots:delete-preview-media-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.botsDeletePreviewMediaRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] botsDeletePreviewMediaRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:bots:edit-access-settings-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.botsEditAccessSettingsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] botsEditAccessSettingsRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:bots:edit-preview-media-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.botsEditPreviewMediaRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] botsEditPreviewMediaRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:bots:export-bot-token-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.botsExportBotTokenRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] botsExportBotTokenRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:bots:get-access-settings-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.botsGetAccessSettingsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] botsGetAccessSettingsRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:bots:get-admined-bots-raw', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.botsGetAdminedBotsRaw(accountId)
    } catch (err: any) {
      Logger.warn('[IPC] botsGetAdminedBotsRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:bots:get-bot-commands-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.botsGetBotCommandsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] botsGetBotCommandsRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:bots:get-bot-info-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.botsGetBotInfoRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] botsGetBotInfoRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:bots:get-bot-menu-button-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.botsGetBotMenuButtonRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] botsGetBotMenuButtonRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:bots:get-bot-recommendations-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.botsGetBotRecommendationsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] botsGetBotRecommendationsRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:bots:get-popular-app-bots-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.botsGetPopularAppBotsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] botsGetPopularAppBotsRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:bots:get-preview-info-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.botsGetPreviewInfoRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] botsGetPreviewInfoRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:bots:get-preview-medias-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.botsGetPreviewMediasRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] botsGetPreviewMediasRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:bots:get-requested-web-view-button-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.botsGetRequestedWebViewButtonRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] botsGetRequestedWebViewButtonRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:bots:invoke-web-view-custom-method-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.botsInvokeWebViewCustomMethodRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] botsInvokeWebViewCustomMethodRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:bots:remove-username-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.botsRemoveUsernameRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] botsRemoveUsernameRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:bots:reorder-preview-medias-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.botsReorderPreviewMediasRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] botsReorderPreviewMediasRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:bots:reorder-usernames-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.botsReorderUsernamesRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] botsReorderUsernamesRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:bots:request-web-view-button-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.botsRequestWebViewButtonRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] botsRequestWebViewButtonRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:bots:reset-bot-commands-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.botsResetBotCommandsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] botsResetBotCommandsRaw error:', err)
      throw err
    }
  })
}
