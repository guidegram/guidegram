import { ipcContract } from './ipcContract'
import type {
  BotCallbackResult,
} from '../../types/telegramTypes'

export const botsApi = {
  sendBotCallbackQuery: (
    accountId: string,
    chatId: string,
    messageId: number,
    data?: string,
    row?: number,
    col?: number
  ): Promise<BotCallbackResult> =>
    ipcContract.invoke('telegram:send-bot-callback', { accountId, chatId, messageId, data, row, col }),
  requestWebView: (
    accountId: string,
    peerId: string,
    botId: string,
    url?: string,
    startParam?: string,
    fromBotMenu?: boolean
  ): Promise<{ url: string; queryId?: string }> =>
    ipcContract.invoke('telegram:request-web-view', {
      accountId,
      peerId,
      botId,
      url,
      startParam,
      fromBotMenu,
    }),
  openMiniApp: (url: string, title?: string): Promise<boolean> =>
    ipcContract.invoke('telegram:open-mini-app', { url, title }),
  startBot: (
    accountId: string,
    botPeerId: string,
    startParam?: string
  ): Promise<{ success: boolean; messageId?: number; error?: string }> =>
    ipcContract.invoke('telegram:start-bot', { accountId, botPeerId, startParam }),
  getBotInfo: (accountId: string, botPeerId: string): Promise<Record<string, unknown>> =>
    ipcContract.invoke('telegram:get-bot-info', { accountId, botPeerId }),
  getBotMenuButton: (accountId: string, botPeerId: string): Promise<Record<string, unknown>> =>
    ipcContract.invoke('telegram:get-bot-menu-button', { accountId, botPeerId }),
  getPassportConfig: (accountId: string, hash = 0): Promise<Record<string, unknown>> =>
    ipcContract.invoke('telegram:get-passport-config', { accountId, hash }),
  getAllSecureValues: (accountId: string): Promise<Array<Record<string, unknown>>> =>
    ipcContract.invoke('telegram:get-all-secure-values', { accountId }),
  getSecureValue: (accountId: string, types: string[]): Promise<Array<Record<string, unknown>>> =>
    ipcContract.invoke('telegram:get-secure-value', { accountId, types }),
  saveSecureValue: (accountId: string, value: Record<string, unknown>, secureSecretId: string | number): Promise<Record<string, unknown>> =>
    ipcContract.invoke('telegram:save-secure-value', { accountId, value, secureSecretId }),
  deleteSecureValue: (accountId: string, types: string[]): Promise<boolean> =>
    ipcContract.invoke('telegram:delete-secure-value', { accountId, types }),
  botGetCommands: (accountId: string, scope?: Record<string, unknown>, langCode = ''): Promise<Array<Record<string, unknown>>> =>
    ipcContract.invoke('telegram:bot-get-commands', { accountId, scope, langCode }),
  botSetCommands: (accountId: string, commands: Array<Record<string, unknown>>, scope?: Record<string, unknown>, langCode = ''): Promise<boolean> =>
    ipcContract.invoke('telegram:bot-set-commands', { accountId, commands, scope, langCode }),
  botGetInfo: (accountId: string, botId?: string, langCode = ''): Promise<Record<string, unknown>> =>
    ipcContract.invoke('telegram:bot-get-info', { accountId, botId, langCode }),
  botSetInfo: (
    accountId: string,
    botId?: string,
    langCode = '',
    name?: string,
    about?: string,
    description?: string
  ): Promise<boolean> =>
    ipcContract.invoke('telegram:bot-set-info', { accountId, botId, langCode, name, about, description }),
  botGetMenuButton: (accountId: string, botId: string): Promise<Record<string, unknown>> =>
    ipcContract.invoke('telegram:bot-get-menu-button', { accountId, botId }),
  botSetMenuButton: (accountId: string, botId: string, button: Record<string, unknown>): Promise<boolean> =>
    ipcContract.invoke('telegram:bot-set-menu-button', { accountId, botId, button }),
  botGetAdminedBots: (accountId: string): Promise<Array<Record<string, unknown>>> =>
    ipcContract.invoke('telegram:bot-get-admined-bots', { accountId }),
  botGetPopularApps: (accountId: string, offset = '', limit = 50): Promise<Record<string, unknown>> =>
    ipcContract.invoke('telegram:bot-get-popular-apps', { accountId, offset, limit }),
  botGetRecommendations: (accountId: string, botId: string): Promise<Array<Record<string, unknown>>> =>
    ipcContract.invoke('telegram:bot-get-recommendations', { accountId, botId }),
  botInvokeWebViewCustomMethod: (
    accountId: string,
    botId: string,
    customMethod: string,
    params: Record<string, unknown>
  ): Promise<Record<string, unknown>> =>
    ipcContract.invoke('telegram:bot-invoke-webview-custom-method', { accountId, botId, customMethod, params }),
}
