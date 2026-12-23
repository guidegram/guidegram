import { Long } from '@mtcute/core'
import { ManagerContext } from './managerContext'

export const rawServiceFacadesPart11Methods = {
  async botsGetRequestedWebViewButtonRaw(
    accountId: string,
    params: {
      botId: string | any
      webappReqId: string
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.botsService.getRequestedWebViewButton(holder as any, accountId, params)
  },

  async botsInvokeWebViewCustomMethodRaw(
    accountId: string,
    params: {
      botId: string | any
      customMethod: string
      params: any
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.botsService.invokeWebViewCustomMethod(holder as any, accountId, params)
  },

  async botsRemoveUsernameRaw(
    accountId: string,
    params: {
      botId: string | any
      username: string
    }
  ): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.botsService.removeUsername(holder as any, accountId, params)
  },

  async botsReorderPreviewMediasRaw(
    accountId: string,
    params: {
      botId: string | any
      order: any[]
      langCode?: string
    }
  ): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.botsService.reorderPreviewMedias(holder as any, accountId, params)
  },

  async botsReorderUsernamesRaw(
    accountId: string,
    params: {
      botId: string | any
      order: string[]
    }
  ): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.botsService.reorderUsernames(holder as any, accountId, params)
  },

  async botsRequestWebViewButtonRaw(
    accountId: string,
    params: {
      botId: string | any
      button: any
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.botsService.requestWebViewButton(holder as any, accountId, params)
  },

  async botsResetBotCommandsRaw(
    accountId: string,
    params?: {
      scope?: any
      langCode?: string
    }
  ): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.botsService.resetBotCommands(holder as any, params)
  },

  async botsSendCustomRequestRaw(
    accountId: string,
    params: {
      customMethod: string
      params?: any
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.botsService.sendCustomRequest(holder as any, params)
  },

  async botsSetBotBroadcastDefaultAdminRightsRaw(
    accountId: string,
    params: {
      adminRights?: any
    }
  ): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.botsService.setBotBroadcastDefaultAdminRights(holder as any, params)
  },

  async botsSetBotCommandsRaw(
    accountId: string,
    params: {
      commands: any[]
      scope?: any
      langCode?: string
    }
  ): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.botsService.setBotCommands(holder as any, params)
  },

  async botsSetBotGroupDefaultAdminRightsRaw(
    accountId: string,
    params: {
      adminRights?: any
    }
  ): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.botsService.setBotGroupDefaultAdminRights(holder as any, params)
  },

  async botsSetBotInfoRaw(
    accountId: string,
    params: {
      bot?: string | any
      botId?: string | any
      langCode?: string
      name?: string
      about?: string
      description?: string
    }
  ): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.botsService.setBotInfo(holder as any, accountId, params)
  },

  async botsSetBotMenuButtonRaw(
    accountId: string,
    params: {
      userId?: string | any
      botId?: string | any
      button?: any
    }
  ): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.botsService.setBotMenuButton(holder as any, accountId, params)
  },

  async botsSetCustomVerificationRaw(
    accountId: string,
    params: {
      botId?: string | any
      bot?: string | any
      peerId: string
      customDescription?: string
      enabled?: boolean
    }
  ): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.botsService.setCustomVerification(holder as any, accountId, params)
  },

  async botsSetJoinChatResultsRaw(
    accountId: string,
    params: {
      queryId: bigint | number | Long | string
      result: any
    }
  ): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.botsService.setJoinChatResults(holder as any, params)
  },

  async botsToggleUserEmojiStatusPermissionRaw(
    accountId: string,
    params: {
      bot?: string | any
      botId?: string | any
      enabled: boolean
    }
  ): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.botsService.toggleUserEmojiStatusPermission(holder as any, accountId, params)
  },

  async botsToggleUsernameRaw(
    accountId: string,
    params: {
      bot?: string | any
      botId?: string | any
      username: string
      active: boolean
    }
  ): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.botsService.toggleUsername(holder as any, accountId, params)
  },

  async botsUpdateStarRefProgramRaw(
    accountId: string,
    params: {
      bot?: string | any
      botId?: string | any
      commissionPermille: number
      durationMonths?: number
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.botsService.updateStarRefProgram(holder as any, accountId, params)
  },
} satisfies ThisType<ManagerContext>
