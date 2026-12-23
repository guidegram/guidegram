import { ManagerContext } from './managerContext'

export const rawServiceFacadesPart19Methods = {
  async statsGetBroadcastStatsRaw(
    accountId: string,
    params: {
      channel: string
      dark?: boolean
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    const peer = await this.resolveInputPeer(accountId, String(params.channel))
    const inputChannel = (peer as any)._ === 'inputPeerChannel'
      ? { _: 'inputChannel' as const, channelId: (peer as any).channelId, accessHash: (peer as any).accessHash }
      : peer
    return this.systemService.stats_getBroadcastStats(holder as any, inputChannel, params.dark)
  },

  async statsGetMegagroupStatsRaw(
    accountId: string,
    params: {
      channel: string
      dark?: boolean
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    const peer = await this.resolveInputPeer(accountId, String(params.channel))
    const inputChannel = (peer as any)._ === 'inputPeerChannel'
      ? { _: 'inputChannel' as const, channelId: (peer as any).channelId, accessHash: (peer as any).accessHash }
      : peer
    return this.systemService.stats_getMegagroupStats(holder as any, inputChannel, params.dark)
  },

  async statsGetMessagePublicForwardsRaw(
    accountId: string,
    params: {
      channel: string
      msgId: number
      offset?: string
      limit?: number
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    const peer = await this.resolveInputPeer(accountId, String(params.channel))
    const inputChannel = (peer as any)._ === 'inputPeerChannel'
      ? { _: 'inputChannel' as const, channelId: (peer as any).channelId, accessHash: (peer as any).accessHash }
      : peer
    return this.systemService.stats_getMessagePublicForwards(
      holder as any,
      inputChannel,
      params.msgId,
      params.offset,
      params.limit
    )
  },

  async statsGetMessageStatsRaw(
    accountId: string,
    params: {
      channel: string
      msgId: number
      dark?: boolean
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    const peer = await this.resolveInputPeer(accountId, String(params.channel))
    const inputChannel = (peer as any)._ === 'inputPeerChannel'
      ? { _: 'inputChannel' as const, channelId: (peer as any).channelId, accessHash: (peer as any).accessHash }
      : peer
    return this.systemService.stats_getMessageStats(holder as any, inputChannel, params.msgId, params.dark)
  },

  async statsGetPollStatsRaw(
    accountId: string,
    params: {
      peer: string
      msgId: number
      dark?: boolean
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.stats_getPollStats(
      holder as any,
      accountId,
      params.peer,
      params.msgId,
      params.dark
    )
  },

  async statsGetStoryPublicForwardsRaw(
    accountId: string,
    params: {
      peer: string
      id: number
      offset?: string
      limit?: number
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.stats_getStoryPublicForwards(
      holder as any,
      accountId,
      params.peer,
      params.id,
      params.offset,
      params.limit
    )
  },

  async statsGetStoryStatsRaw(
    accountId: string,
    params: {
      peer: string
      id: number
      dark?: boolean
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.stats_getStoryStats(
      holder as any,
      accountId,
      params.peer,
      params.id,
      params.dark
    )
  },

  async statsLoadAsyncGraphRaw(
    accountId: string,
    params: {
      token: string
      x?: bigint | number | string
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.stats_loadAsyncGraph(holder as any, params)
  },

  async chatlistsCheckChatlistInviteRaw(
    accountId: string,
    params: { slug: string }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.chatlists_checkChatlistInvite(holder as any, params)
  },

  async chatlistsDeleteExportedInviteRaw(
    accountId: string,
    params: { chatlist: any; slug: string }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.chatlists_deleteExportedInvite(holder as any, params)
  },

  async chatlistsEditExportedInviteRaw(
    accountId: string,
    params: { chatlist: any; slug: string; title?: string; peers?: string[] | string }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.chatlists_editExportedInvite(holder as any, accountId, params)
  },

  async chatlistsExportChatlistInviteRaw(
    accountId: string,
    params: { chatlist: any; title: string; peers: string[] | string }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.chatlists_exportChatlistInvite(holder as any, accountId, params)
  },

  async chatlistsGetChatlistUpdatesRaw(
    accountId: string,
    params: { chatlist: any }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.chatlists_getChatlistUpdates(holder as any, params)
  },

  async chatlistsGetExportedInvitesRaw(
    accountId: string,
    params: { chatlist: any }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.chatlists_getExportedInvites(holder as any, params)
  },

  async chatlistsGetLeaveChatlistSuggestionsRaw(
    accountId: string,
    params: { chatlist: any }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.chatlists_getLeaveChatlistSuggestions(holder as any, params)
  },

  async chatlistsHideChatlistUpdatesRaw(
    accountId: string,
    params: { chatlist: any }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.chatlists_hideChatlistUpdates(holder as any, params)
  },

  async chatlistsJoinChatlistInviteRaw(
    accountId: string,
    params: { slug: string; peers: string[] | string }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.chatlists_joinChatlistInvite(holder as any, accountId, params)
  },

  async chatlistsJoinChatlistUpdatesRaw(
    accountId: string,
    params: { chatlist: any; peers: string[] | string }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.chatlists_joinChatlistUpdates(holder as any, accountId, params)
  },
} satisfies ThisType<ManagerContext>
