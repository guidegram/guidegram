import { app } from 'electron'
import { Logger } from '../../telegram/logger'
import { mainContext } from '../context'
import { registerUniqueIpcHandle } from '../ipcRegistry'
import { openMiniAppWindow } from '../trayAndWindows'

export function registerBotsIpc(): void {
  registerUniqueIpcHandle('telegram:send-bot-callback', async (_event, { accountId, chatId, messageId, data, row, col }) => {
    try {
      return await mainContext.accountManager.sendBotCallbackQuery(accountId, chatId, messageId, data, row, col)
    } catch (err: any) {
      Logger.warn(`[IPC] sendBotCallbackQuery error:`, err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:request-web-view', async (_event, { accountId, peerId, botId, url, startParam, fromBotMenu }) => {
    try {
      return await mainContext.accountManager.requestWebView(accountId, peerId, botId, url, startParam, fromBotMenu)
    } catch (err: any) {
      Logger.error(`[IPC] requestWebView error:`, err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:open-mini-app', async (_event, { url, title }) => {
    try {
      openMiniAppWindow(url, title)
      return true
    } catch (err: any) {
      Logger.error(`[IPC] openMiniApp error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:start-bot', async (_event, { accountId, botPeerId, startParam }) => {
    try {
      return await mainContext.accountManager.startBot(accountId, botPeerId, startParam)
    } catch (err: any) {
      Logger.error(`[IPC] startBot error:`, err)
      return { success: false, error: err?.message || 'Failed to start bot' }
    }
  })

  registerUniqueIpcHandle('telegram:get-bot-info', async (_event, { accountId, botPeerId }) => {
    try {
      return await mainContext.accountManager.getBotInfo(accountId, botPeerId)
    } catch (err: any) {
      Logger.warn(`[IPC] getBotInfo error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:get-bot-menu-button', async (_event, { accountId, botPeerId }) => {
    try {
      return await mainContext.accountManager.getBotMenuButton(accountId, botPeerId)
    } catch (err: any) {
      Logger.warn(`[IPC] getBotMenuButton error:`, err)
      return { type: 'default' }
    }
  })

  registerUniqueIpcHandle('telegram:get-passport-config', async (_event, { accountId, hash }) => {
    try {
      return await mainContext.accountManager.getPassportConfig(accountId, hash)
    } catch (err: any) {
      Logger.warn(`[IPC] getPassportConfig error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:get-all-secure-values', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.getAllSecureValues(accountId)
    } catch (err: any) {
      Logger.warn(`[IPC] getAllSecureValues error:`, err)
      return []
    }
  })

  registerUniqueIpcHandle('telegram:get-secure-value', async (_event, { accountId, types }) => {
    try {
      return await mainContext.accountManager.getSecureValue(accountId, types)
    } catch (err: any) {
      Logger.warn(`[IPC] getSecureValue error:`, err)
      return []
    }
  })

  registerUniqueIpcHandle('telegram:save-secure-value', async (_event, { accountId, value, secureSecretId }) => {
    try {
      return await mainContext.accountManager.saveSecureValue(accountId, value, secureSecretId)
    } catch (err: any) {
      Logger.warn(`[IPC] saveSecureValue error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:delete-secure-value', async (_event, { accountId, types }) => {
    try {
      return await mainContext.accountManager.deleteSecureValue(accountId, types)
    } catch (err: any) {
      Logger.warn(`[IPC] deleteSecureValue error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:bot-get-commands', async (_event, { accountId, scope, langCode }) => {
    try {
      return await mainContext.accountManager.botGetCommands(accountId, scope, langCode)
    } catch (err: any) {
      Logger.warn(`[IPC] botGetCommands error:`, err)
      return []
    }
  })

  registerUniqueIpcHandle('telegram:bot-set-commands', async (_event, { accountId, commands, scope, langCode }) => {
    try {
      return await mainContext.accountManager.botSetCommands(accountId, commands, scope, langCode)
    } catch (err: any) {
      Logger.warn(`[IPC] botSetCommands error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:bot-get-info', async (_event, { accountId, botId, langCode }) => {
    try {
      return await mainContext.accountManager.botGetInfo(accountId, botId, langCode)
    } catch (err: any) {
      Logger.warn(`[IPC] botGetInfo error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:bot-set-info', async (_event, { accountId, botId, langCode, name, about, description }) => {
    try {
      return await mainContext.accountManager.botSetInfo(accountId, botId, langCode, name, about, description)
    } catch (err: any) {
      Logger.warn(`[IPC] botSetInfo error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:bot-get-menu-button', async (_event, { accountId, botId }) => {
    try {
      return await mainContext.accountManager.botGetMenuButton(accountId, botId)
    } catch (err: any) {
      Logger.warn(`[IPC] botGetMenuButton error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:bot-set-menu-button', async (_event, { accountId, botId, button }) => {
    try {
      return await mainContext.accountManager.botSetMenuButton(accountId, botId, button)
    } catch (err: any) {
      Logger.warn(`[IPC] botSetMenuButton error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:bot-get-admined-bots', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.botGetAdminedBots(accountId)
    } catch (err: any) {
      Logger.warn(`[IPC] botGetAdminedBots error:`, err)
      return []
    }
  })

  registerUniqueIpcHandle('telegram:bot-get-popular-apps', async (_event, { accountId, offset, limit }) => {
    try {
      return await mainContext.accountManager.botGetPopularApps(accountId, offset, limit)
    } catch (err: any) {
      Logger.warn(`[IPC] botGetPopularApps error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:bot-get-recommendations', async (_event, { accountId, botId }) => {
    try {
      return await mainContext.accountManager.botGetRecommendations(accountId, botId)
    } catch (err: any) {
      Logger.warn(`[IPC] botGetRecommendations error:`, err)
      return []
    }
  })

  registerUniqueIpcHandle('telegram:bot-invoke-webview-custom-method', async (_event, { accountId, botId, customMethod, params }) => {
    try {
      return await mainContext.accountManager.botInvokeWebViewCustomMethod(accountId, botId, customMethod, params)
    } catch (err: any) {
      Logger.warn(`[IPC] botInvokeWebViewCustomMethod error:`, err)
      return null
    }
  })
}
