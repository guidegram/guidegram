import { ManagerContext } from './managerContext'

export const rawServiceFacadesPart20Methods = {
  async chatlistsLeaveChatlistRaw(
    accountId: string,
    params: { chatlist: any; peers: string[] | string }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.chatlists_leaveChatlist(holder as any, accountId, params)
  },

  async storiesActivateStealthModeRaw(
    accountId: string,
    params: { past?: boolean; future?: boolean }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.stories_activateStealthMode(holder as any, params?.past, params?.future)
  },

  async storiesCanSendStoryRaw(
    accountId: string,
    params: { peerId?: string }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.stories_canSendStory(holder as any, accountId, params?.peerId)
  },

  async storiesCreateAlbumRaw(
    accountId: string,
    params: { peerId?: string; title?: string; stories?: any }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.stories_createAlbum(holder as any, accountId, params?.peerId, params?.title, params?.stories)
  },

  async storiesDeleteAlbumRaw(
    accountId: string,
    params: { peerId?: string; albumId?: number }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.stories_deleteAlbum(holder as any, accountId, params?.peerId, params?.albumId)
  },

  async storiesDeleteStoriesRaw(
    accountId: string,
    params: { peerId?: string; id?: any }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.stories_deleteStories(holder as any, accountId, params?.peerId, params?.id)
  },

  async storiesEditStoryRaw(
    accountId: string,
    params: {
      peerId?: string
      id?: number
      media?: any
      mediaAreas?: any
      caption?: string
      entities?: any
      privacyRules?: any
      music?: any
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.stories_editStory(
      holder as any,
      accountId,
      params?.peerId,
      params?.id,
      params?.media,
      params?.mediaAreas,
      params?.caption,
      params?.entities,
      params?.privacyRules,
      params?.music
    )
  },

  async storiesExportStoryLinkRaw(
    accountId: string,
    params: { peerId?: string; id?: number }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.stories_exportStoryLink(holder as any, accountId, params?.peerId, params?.id)
  },

  async storiesGetAlbumStoriesRaw(
    accountId: string,
    params: { peerId?: string; albumId?: number; offset?: number; limit?: number }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.stories_getAlbumStories(holder as any, accountId, params?.peerId, params?.albumId, params?.offset, params?.limit)
  },

  async storiesGetAlbumsRaw(
    accountId: string,
    params: { peerId?: string; hash?: bigint | number }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.stories_getAlbums(holder as any, accountId, params?.peerId, params?.hash)
  },

  async storiesGetAllReadPeerStoriesRaw(
    accountId: string,
    params: any = {}
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.stories_getAllReadPeerStories(holder as any, params)
  },

  async storiesGetAllStoriesRaw(
    accountId: string,
    params: { next?: boolean; hidden?: boolean; state?: string }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.stories_getAllStories(holder as any, params?.next, params?.hidden, params?.state)
  },

  async storiesGetChatsToSendRaw(
    accountId: string,
    params: any = {}
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.stories_getChatsToSend(holder as any, params)
  },

  async storiesGetPeerMaxIDsRaw(
    accountId: string,
    params: { idId?: string }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.stories_getPeerMaxIDs(holder as any, accountId, params?.idId)
  },

  async storiesGetPeerStoriesRaw(
    accountId: string,
    params: { peerId?: string }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.stories_getPeerStories(holder as any, accountId, params?.peerId)
  },

  async storiesGetPinnedStoriesRaw(
    accountId: string,
    params: { peerId?: string; offsetId?: number; limit?: number }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.stories_getPinnedStories(holder as any, accountId, params?.peerId, params?.offsetId, params?.limit)
  },

  async storiesGetStoriesArchiveRaw(
    accountId: string,
    params: { peerId?: string; offsetId?: number; limit?: number }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.stories_getStoriesArchive(holder as any, accountId, params?.peerId, params?.offsetId, params?.limit)
  },

  async storiesGetStoriesByIDRaw(
    accountId: string,
    params: { peerId?: string; id?: any }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.stories_getStoriesByID(holder as any, accountId, params?.peerId, params?.id)
  },

  async storiesGetStoriesViewsRaw(
    accountId: string,
    params: { peerId?: string; id?: any }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.stories_getStoriesViews(holder as any, accountId, params?.peerId, params?.id)
  },

  async storiesGetStoryReactionsListRaw(
    accountId: string,
    params: { forwardsFirst?: boolean; peerId?: string; id?: number; reaction?: any; offset?: string; limit?: number }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.stories_getStoryReactionsList(
      holder as any,
      accountId,
      params?.forwardsFirst,
      params?.peerId,
      params?.id,
      params?.reaction,
      params?.offset,
      params?.limit
    )
  },

  async storiesGetStoryViewsListRaw(
    accountId: string,
    params: {
      justContacts?: boolean
      reactionsFirst?: boolean
      forwardsFirst?: boolean
      peerId?: string
      q?: string
      id?: number
      offset?: string
      limit?: number
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.stories_getStoryViewsList(
      holder as any,
      accountId,
      params?.justContacts,
      params?.reactionsFirst,
      params?.forwardsFirst,
      params?.peerId,
      params?.q,
      params?.id,
      params?.offset,
      params?.limit
    )
  },
} satisfies ThisType<ManagerContext>
