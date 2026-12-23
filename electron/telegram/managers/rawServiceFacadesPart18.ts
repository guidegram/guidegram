import { ManagerContext } from './managerContext'

export const rawServiceFacadesPart18Methods = {
  async phoneSaveCallLogRaw(
    accountId: string,
    params: {
      peer: any
      file: any
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.phone_saveCallLog(holder as any, params)
  },

  async phoneSaveDefaultGroupCallJoinAsRaw(
    accountId: string,
    params: {
      peer: any
      joinAs: any
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.phone_saveDefaultGroupCallJoinAs(holder as any, accountId, params)
  },

  async phoneSaveDefaultSendAsRaw(
    accountId: string,
    params: {
      call: any
      sendAs: any
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.phone_saveDefaultSendAs(holder as any, accountId, params)
  },

  async phoneSendConferenceCallBroadcastRaw(
    accountId: string,
    params: {
      call: any
      block?: any
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.phone_sendConferenceCallBroadcast(holder as any, params)
  },

  async phoneSendGroupCallEncryptedMessageRaw(
    accountId: string,
    params: {
      call: any
      encryptedMessage: any
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.phone_sendGroupCallEncryptedMessage(holder as any, params)
  },

  async phoneSendGroupCallMessageRaw(
    accountId: string,
    params: {
      call: any
      randomId?: any
      message: any
      allowPaidStars?: any
      sendAs?: any
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.phone_sendGroupCallMessage(holder as any, accountId, params)
  },

  async phoneSendSignalingDataRaw(
    accountId: string,
    params: {
      peer: any
      data: any
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.phone_sendSignalingData(holder as any, params)
  },

  async phoneSetCallRatingRaw(
    accountId: string,
    params: {
      peer: any
      rating: number
      comment?: string
      userInitiative?: boolean
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.phone_setCallRating(holder as any, params)
  },

  async phoneStartScheduledGroupCallRaw(
    accountId: string,
    params: {
      call: any
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.phone_startScheduledGroupCall(holder as any, params)
  },

  async phoneToggleGroupCallRecordRaw(
    accountId: string,
    params: {
      call: any
      start?: boolean
      video?: boolean
      title?: string
      videoPortrait?: boolean
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.phone_toggleGroupCallRecord(holder as any, params)
  },

  async phoneToggleGroupCallSettingsRaw(
    accountId: string,
    params: {
      call: any
      resetInviteHash?: boolean
      joinMuted?: boolean
      messagesEnabled?: boolean
      sendPaidMessagesStars?: any
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.phone_toggleGroupCallSettings(holder as any, params)
  },

  async phoneToggleGroupCallStartSubscriptionRaw(
    accountId: string,
    params: {
      call: any
      subscribed: boolean
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.phone_toggleGroupCallStartSubscription(holder as any, params)
  },

  async langpackGetDifferenceRaw(
    accountId: string,
    params: {
      langPack?: string
      langCode?: string
      fromVersion?: number
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.langpack_getDifference(holder as any, params)
  },

  async langpackGetLangPackRaw(
    accountId: string,
    params: {
      langPack?: string
      langCode?: string
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.langpack_getLangPack(holder as any, params)
  },

  async langpackGetLanguageRaw(
    accountId: string,
    params: {
      langPack?: string
      langCode?: string
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.langpack_getLanguage(holder as any, params)
  },

  async langpackGetLanguagesRaw(
    accountId: string,
    params: {
      langPack?: string
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.langpack_getLanguages(holder as any, params)
  },

  async langpackGetStringsRaw(
    accountId: string,
    params: {
      langPack?: string
      langCode?: string
      keys: string[]
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.langpack_getStrings(holder as any, params)
  },

  async foldersEditPeerFoldersRaw(
    accountId: string,
    params: {
      folderPeers?: any[]
    } | any[]
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.folders_editPeerFolders(holder as any, params)
  },
} satisfies ThisType<ManagerContext>
