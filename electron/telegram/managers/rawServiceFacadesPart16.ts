import { ManagerContext } from './managerContext'

export const rawServiceFacadesPart16Methods = {
  async stickersCreateStickerSetRaw(
    accountId: string,
    params: {
      masks?: boolean
      emojis?: boolean
      textColor?: boolean
      userId?: string
      title: string
      shortName: string
      thumb?: any
      stickers: any[]
      software?: string
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.stickers_createStickerSet(holder as any, accountId, params)
  },

  async stickersDeleteStickerSetRaw(
    accountId: string,
    params: { stickerset: any }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.stickers_deleteStickerSet(holder as any, params?.stickerset)
  },

  async stickersRemoveStickerFromSetRaw(
    accountId: string,
    params: { sticker: any }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.stickers_removeStickerFromSet(holder as any, params?.sticker)
  },

  async stickersRenameStickerSetRaw(
    accountId: string,
    params: { stickerset: any; title: string }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.stickers_renameStickerSet(holder as any, params?.stickerset, params?.title)
  },

  async stickersReplaceStickerRaw(
    accountId: string,
    params: { sticker: any; newSticker: any }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.stickers_replaceSticker(holder as any, params?.sticker, params?.newSticker)
  },

  async stickersSetStickerSetThumbRaw(
    accountId: string,
    params: { stickerset: any; thumb?: any; thumbDocumentId?: bigint | number }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.stickers_setStickerSetThumb(
      holder as any,
      params?.stickerset,
      params?.thumb,
      params?.thumbDocumentId
    )
  },

  async stickersSuggestShortNameRaw(
    accountId: string,
    params: { title: string }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.stickers_suggestShortName(holder as any, params?.title)
  },

  async phoneAcceptCallRaw(
    accountId: string,
    params: { peer: any; gB?: any; protocol?: any }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.phone_acceptCall(holder as any, params?.peer, params?.gB, params?.protocol)
  },

  async phoneCheckGroupCallRaw(
    accountId: string,
    params: { call: any; sources: number[] }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.phone_checkGroupCall(holder as any, params?.call, params?.sources)
  },

  async phoneConfirmCallRaw(
    accountId: string,
    params: { peer: any; gA?: any; keyFingerprint?: bigint | number; protocol?: any }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.phone_confirmCall(
      holder as any,
      params?.peer,
      params?.gA,
      params?.keyFingerprint,
      params?.protocol
    )
  },

  async phoneCreateConferenceCallRaw(
    accountId: string,
    params: {
      muted?: boolean
      videoStopped?: boolean
      join?: boolean
      randomId?: number
      publicKey?: any
      block?: any
      params?: any
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.phone_createConferenceCall(holder as any, params)
  },

  async phoneCreateGroupCallRaw(
    accountId: string,
    params: {
      rtmpStream?: boolean
      peerId?: string
      randomId?: number
      title?: string
      scheduleDate?: number
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.phone_createGroupCall(holder as any, accountId, params)
  },

  async phoneDeclineConferenceCallInviteRaw(
    accountId: string,
    params: { msgId: number }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.phone_declineConferenceCallInvite(holder as any, params?.msgId)
  },

  async phoneDeleteConferenceCallParticipantsRaw(
    accountId: string,
    params: {
      onlyLeft?: boolean
      kick?: boolean
      call: any
      ids: (bigint | number)[]
      block?: any
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.phone_deleteConferenceCallParticipants(holder as any, params)
  },

  async phoneDeleteGroupCallMessagesRaw(
    accountId: string,
    params: {
      call: any
      messages: number[]
      reportSpam?: boolean
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.phone_deleteGroupCallMessages(holder as any, params)
  },

  async phoneDeleteGroupCallParticipantMessagesRaw(
    accountId: string,
    params: {
      call: any
      participant: any
      reportSpam?: boolean
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.phone_deleteGroupCallParticipantMessages(holder as any, accountId, params)
  },

  async phoneDiscardCallRaw(
    accountId: string,
    params: {
      peer: any
      duration?: number
      reason?: any
      connectionId?: bigint | number
      video?: boolean
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.phone_discardCall(holder as any, params)
  },

  async phoneDiscardGroupCallRaw(
    accountId: string,
    params: {
      call: any
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.phone_discardGroupCall(holder as any, params)
  },

  async phoneEditGroupCallParticipantRaw(
    accountId: string,
    params: {
      call: any
      participant: any
      muted?: boolean
      volume?: number
      raiseHand?: boolean
      videoStopped?: boolean
      videoPaused?: boolean
      presentationPaused?: boolean
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.phone_editGroupCallParticipant(holder as any, accountId, params)
  },
} satisfies ThisType<ManagerContext>
