import { ManagerContext } from './managerContext'

export const rawServiceFacadesPart22Methods = {
  async smsjobsIsEligibleToJoinRaw(
    accountId: string,
    params: any = {}
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.smsjobs_isEligibleToJoin(holder as any, params)
  },

  async smsjobsJoinRaw(
    accountId: string,
    params: any = {}
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.smsjobs_join(holder as any, params)
  },

  async smsjobsLeaveRaw(
    accountId: string,
    params: any = {}
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.smsjobs_leave(holder as any, params)
  },

  async smsjobsUpdateSettingsRaw(
    accountId: string,
    params: { allowInternational?: boolean }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.smsjobs_updateSettings(holder as any, params?.allowInternational)
  },

  async smsjobsGetStatusRaw(
    accountId: string,
    params: any = {}
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.smsjobs_getStatus(holder as any, params)
  },

  async smsjobsGetSmsJobRaw(
    accountId: string,
    params: { jobId?: string }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.smsjobs_getSmsJob(holder as any, params?.jobId)
  },

  async smsjobsFinishJobRaw(
    accountId: string,
    params: { jobId?: string; error?: string }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.smsjobs_finishJob(holder as any, params?.jobId, params?.error)
  },

  async fragmentGetCollectibleInfoRaw(
    accountId: string,
    params: { collectible?: any; query?: string; type?: 'username' | 'phone' }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    let collectible = params?.collectible
    if (!collectible && params?.query) {
      collectible =
        params.type === 'phone'
          ? { _: 'inputCollectiblePhone', phone: params.query }
          : { _: 'inputCollectibleUsername', username: params.query.replace(/^@/, '') }
    }
    return this.systemService.fragment_getCollectibleInfo(holder as any, collectible)
  },

  async aicomposeCreateToneRaw(
    accountId: string,
    params: { displayAuthor?: boolean; emojiId?: bigint | number; title?: string; prompt?: string }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.aicompose_createTone(
      holder as any,
      params?.displayAuthor,
      params?.emojiId,
      params?.title,
      params?.prompt
    )
  },

  async aicomposeUpdateToneRaw(
    accountId: string,
    params: { tone?: any; displayAuthor?: boolean; emojiId?: bigint | number; title?: string; prompt?: string }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.aicompose_updateTone(
      holder as any,
      params?.tone,
      params?.displayAuthor,
      params?.emojiId,
      params?.title,
      params?.prompt
    )
  },

  async aicomposeSaveToneRaw(
    accountId: string,
    params: { tone?: any; unsave?: boolean }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.aicompose_saveTone(holder as any, params?.tone, params?.unsave)
  },

  async aicomposeDeleteToneRaw(
    accountId: string,
    params: { tone?: any }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.aicompose_deleteTone(holder as any, params?.tone)
  },

  async aicomposeGetToneRaw(
    accountId: string,
    params: { tone?: any }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.aicompose_getTone(holder as any, params?.tone)
  },

  async aicomposeGetTonesRaw(
    accountId: string,
    params: { hash?: bigint | number } = {}
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.aicompose_getTones(holder as any, params?.hash)
  },

  async aicomposeGetToneExampleRaw(
    accountId: string,
    params: { tone?: any; num?: number }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.aicompose_getToneExample(holder as any, params?.tone, params?.num)
  },

  async communitiesCreateRaw(
    accountId: string,
    params: { hidden?: boolean; title?: string; about?: string; peerId?: string }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.communities_create(
      holder as any,
      accountId,
      params?.hidden,
      params?.title,
      params?.about,
      params?.peerId
    )
  },

  async communitiesGetJoinedCommunitiesRaw(
    accountId: string,
    params: any = {}
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.communities_getJoinedCommunities(holder as any, params)
  },

  async communitiesGetParticipantJoinedChatsRaw(
    accountId: string,
    params: { community?: any; participantId?: string }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.communities_getParticipantJoinedChats(
      holder as any,
      accountId,
      params?.community,
      params?.participantId
    )
  },

  async communitiesGetPeerLinkRequestsRaw(
    accountId: string,
    params: { community?: any; offset?: string; limit?: number }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.communities_getPeerLinkRequests(
      holder as any,
      params?.community,
      params?.offset,
      params?.limit
    )
  },

  async communitiesToggleAllPeerLinkRequestApprovalRaw(
    accountId: string,
    params: { reject?: boolean; community?: any }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.communities_toggleAllPeerLinkRequestApproval(
      holder as any,
      params?.reject,
      params?.community
    )
  },

  async communitiesToggleCommunityCollapsedInDialogsRaw(
    accountId: string,
    params: { collapsed?: boolean; community?: any }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.communities_toggleCommunityCollapsedInDialogs(
      holder as any,
      params?.collapsed,
      params?.community
    )
  },
} satisfies ThisType<ManagerContext>
