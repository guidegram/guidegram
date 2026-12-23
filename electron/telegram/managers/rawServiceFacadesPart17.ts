import { ManagerContext } from './managerContext'

export const rawServiceFacadesPart17Methods = {
  async phoneEditGroupCallTitleRaw(
    accountId: string,
    params: {
      call: any
      title: string
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.phone_editGroupCallTitle(holder as any, params)
  },

  async phoneExportGroupCallInviteRaw(
    accountId: string,
    params: {
      call: any
      canSelfUnmute?: boolean
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.phone_exportGroupCallInvite(holder as any, params)
  },

  async phoneGetCallConfigRaw(
    accountId: string,
    params: any = {}
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.phone_getCallConfig(holder as any, params)
  },

  async phoneGetGroupCallRaw(
    accountId: string,
    params: {
      call: any
      limit?: number
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.phone_getGroupCall(holder as any, params)
  },

  async phoneGetGroupCallChainBlocksRaw(
    accountId: string,
    params: {
      call: any
      subChainId?: number
      offset?: number
      limit?: number
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.phone_getGroupCallChainBlocks(holder as any, params)
  },

  async phoneGetGroupCallJoinAsRaw(
    accountId: string,
    params: {
      peerId?: string
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.phone_getGroupCallJoinAs(holder as any, accountId, params)
  },

  async phoneGetGroupCallStarsRaw(
    accountId: string,
    params: {
      call: any
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.phone_getGroupCallStars(holder as any, params)
  },

  async phoneGetGroupCallStreamChannelsRaw(
    accountId: string,
    params: {
      call: any
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.phone_getGroupCallStreamChannels(holder as any, params)
  },

  async phoneGetGroupCallStreamRtmpUrlRaw(
    accountId: string,
    params: {
      peerId: string
      revoke?: boolean
      liveStory?: boolean
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.phone_getGroupCallStreamRtmpUrl(holder as any, accountId, params)
  },

  async phoneGetGroupParticipantsRaw(
    accountId: string,
    params: {
      call: any
      ids?: any[]
      sources?: number[]
      offset?: string
      limit?: number
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.phone_getGroupParticipants(holder as any, accountId, params)
  },

  async phoneInviteConferenceCallParticipantRaw(
    accountId: string,
    params: {
      call: any
      userId: any
      video?: boolean
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.phone_inviteConferenceCallParticipant(holder as any, accountId, params)
  },

  async phoneInviteToGroupCallRaw(
    accountId: string,
    params: {
      call: any
      users: any[]
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.phone_inviteToGroupCall(holder as any, accountId, params)
  },

  async phoneJoinGroupCallRaw(
    accountId: string,
    params: {
      call: any
      joinAs?: any
      muted?: boolean
      videoStopped?: boolean
      inviteHash?: string
      publicKey?: any
      block?: any
      params?: any
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.phone_joinGroupCall(holder as any, accountId, params)
  },

  async phoneJoinGroupCallPresentationRaw(
    accountId: string,
    params: {
      call: any
      params?: any
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.phone_joinGroupCallPresentation(holder as any, params)
  },

  async phoneLeaveGroupCallRaw(
    accountId: string,
    params: {
      call: any
      source?: number
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.phone_leaveGroupCall(holder as any, params)
  },

  async phoneLeaveGroupCallPresentationRaw(
    accountId: string,
    params: {
      call: any
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.phone_leaveGroupCallPresentation(holder as any, params)
  },

  async phoneReceivedCallRaw(
    accountId: string,
    params: {
      peer: any
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.phone_receivedCall(holder as any, params)
  },

  async phoneRequestCallRaw(
    accountId: string,
    params: {
      video?: boolean
      userId: any
      randomId?: number
      gAHash?: any
      protocol?: any
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.phone_requestCall(holder as any, accountId, params)
  },

  async phoneSaveCallDebugRaw(
    accountId: string,
    params: {
      peer: any
      debug: any
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.phone_saveCallDebug(holder as any, params)
  },
} satisfies ThisType<ManagerContext>
