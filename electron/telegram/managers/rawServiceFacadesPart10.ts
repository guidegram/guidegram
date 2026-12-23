import { Long } from '@mtcute/core'
import { ManagerContext } from './managerContext'

export const rawServiceFacadesPart10Methods = {
  async channelsUpdateColorRaw(accountId: string, params: { channelId: string; color: number; forProfile?: boolean; backgroundEmojiId?: bigint }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.channelsService.updateColor(holder as any, accountId, params.channelId, params.color, params.forProfile, params.backgroundEmojiId)
  },

  async channelsUpdateEmojiStatusRaw(accountId: string, params: { channelId: string; emojiStatus: any }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.channelsService.updateEmojiStatus(holder as any, accountId, params.channelId, params.emojiStatus)
  },

  async channelsUpdatePaidMessagesPriceRaw(accountId: string, params: { channelId: string; stars: bigint | number | string; broadcastAllowed?: boolean }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.channelsService.updatePaidMessagesPrice(holder as any, accountId, params.channelId, params.stars, params.broadcastAllowed ?? true)
  },

  async channelsUpdateUsernameRaw(accountId: string, params: { channelId: string; username: string }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.channelsService.updateUsername(holder as any, accountId, params.channelId, params.username)
  },

  async botsAddPreviewMediaRaw(accountId: string, params: { botId: string; media: any; langCode?: string }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.botsService.addPreviewMedia(holder as any, accountId, params.botId, params.media, params.langCode || '')
  },

  async botsAddUsernameRaw(accountId: string, params: { botId: string; username: string }): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.botsService.addUsername(holder as any, accountId, params.botId, params.username)
  },

  async botsAllowSendMessageRaw(accountId: string, params: { botId: string }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.botsService.allowSendMessage(holder as any, accountId, params.botId)
  },

  async botsAnswerWebhookJSONQueryRaw(accountId: string, params: { queryId: bigint | number | Long | string; data: any }): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.botsService.answerWebhookJSONQuery(holder as any, params.queryId as any, params.data)
  },

  async botsCanSendMessageRaw(accountId: string, params: { botId: string }): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.botsService.canSendMessage(holder as any, accountId, params.botId)
  },

  async botsCheckDownloadFileParamsRaw(accountId: string, params: { botId: string; fileName: string; url: string }): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.botsService.checkDownloadFileParams(holder as any, accountId, params.botId, params.fileName, params.url)
  },

  async botsCheckUsernameRaw(accountId: string, params: { username: string; additional?: boolean }): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.botsService.checkUsername(holder as any, params.username, params.additional)
  },

  async botsCreateBotRaw(
    accountId: string,
    params: {
      viaDeeplink?: boolean
      name: string
      username: string
      managerId?: string | any
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.botsService.createBot(holder as any, accountId, params)
  },

  async botsDeletePreviewMediaRaw(
    accountId: string,
    params: {
      botId: string | any
      langCode?: string
      media: any[]
    }
  ): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.botsService.deletePreviewMedia(holder as any, accountId, params)
  },

  async botsEditAccessSettingsRaw(
    accountId: string,
    params: {
      botId: string | any
      restricted?: boolean
      addUsers?: (string | any)[]
    }
  ): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.botsService.editAccessSettings(holder as any, accountId, params)
  },

  async botsEditPreviewMediaRaw(
    accountId: string,
    params: {
      botId: string | any
      langCode?: string
      media: any
      newMedia: any
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.botsService.editPreviewMedia(holder as any, accountId, params)
  },

  async botsExportBotTokenRaw(
    accountId: string,
    params: {
      botId: string | any
      revoke?: boolean
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.botsService.exportBotToken(holder as any, accountId, params)
  },

  async botsGetAccessSettingsRaw(
    accountId: string,
    params: {
      botId: string | any
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.botsService.getAccessSettings(holder as any, accountId, params)
  },

  async botsGetAdminedBotsRaw(
    accountId: string
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.botsService.getAdminedBots(holder as any)
  },

  async botsGetBotCommandsRaw(
    accountId: string,
    params?: {
      scope?: any
      langCode?: string
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return []
    return this.botsService.getBotCommands(holder as any, params)
  },

  async botsGetBotInfoRaw(
    accountId: string,
    params?: {
      bot?: string | any
      langCode?: string
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.botsService.getBotInfo(holder as any, accountId, params)
  },

  async botsGetBotMenuButtonRaw(
    accountId: string,
    params: {
      userId: string | any
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.botsService.getBotMenuButton(holder as any, accountId, params)
  },

  async botsGetBotRecommendationsRaw(
    accountId: string,
    params: {
      botId: string | any
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return []
    return this.botsService.getBotRecommendations(holder as any, accountId, params)
  },

  async botsGetPopularAppBotsRaw(
    accountId: string,
    params?: {
      offset?: string
      limit?: number
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.botsService.getPopularAppBots(holder as any, params)
  },

  async botsGetPreviewInfoRaw(
    accountId: string,
    params: {
      botId: string | any
      langCode?: string
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.botsService.getPreviewInfo(holder as any, accountId, params)
  },

  async botsGetPreviewMediasRaw(
    accountId: string,
    params: {
      botId: string | any
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return []
    return this.botsService.getPreviewMedias(holder as any, accountId, params)
  },
} satisfies ThisType<ManagerContext>
