import { ManagerContext } from './managerContext'

export const rawServiceFacadesPart21Methods = {
  async storiesIncrementStoryViewsRaw(
    accountId: string,
    params: { peerId?: string; id?: any }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.stories_incrementStoryViews(holder as any, accountId, params?.peerId, params?.id)
  },

  async storiesReadStoriesRaw(
    accountId: string,
    params: { peerId?: string; maxId?: number }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.stories_readStories(holder as any, accountId, params?.peerId, params?.maxId)
  },

  async storiesReorderAlbumsRaw(
    accountId: string,
    params: { peerId?: string; order?: any }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.stories_reorderAlbums(holder as any, accountId, params?.peerId, params?.order)
  },

  async storiesReportRaw(
    accountId: string,
    params: { peerId?: string; id?: any; option?: any; message?: string }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.stories_report(holder as any, accountId, params?.peerId, params?.id, params?.option, params?.message)
  },

  async storiesSearchPostsRaw(
    accountId: string,
    params: { hashtag?: string; area?: any; peerId?: string; offset?: string; limit?: number }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.stories_searchPosts(holder as any, accountId, params?.hashtag, params?.area, params?.peerId, params?.offset, params?.limit)
  },

  async storiesSendReactionRaw(
    accountId: string,
    params: { addToRecent?: boolean; peerId?: string; storyId?: number; reaction?: any }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.stories_sendReaction(holder as any, accountId, params?.addToRecent, params?.peerId, params?.storyId, params?.reaction)
  },

  async storiesSendStoryRaw(
    accountId: string,
    params: {
      pinned?: boolean
      noforwards?: boolean
      fwdModified?: boolean
      peerId?: string
      media?: any
      mediaAreas?: any
      caption?: string
      entities?: any
      privacyRules?: any
      randomId?: bigint | number
      period?: number
      fwdFromIdId?: string
      fwdFromStory?: number
      albums?: any
      music?: any
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.stories_sendStory(
      holder as any,
      accountId,
      params?.pinned,
      params?.noforwards,
      params?.fwdModified,
      params?.peerId,
      params?.media,
      params?.mediaAreas,
      params?.caption,
      params?.entities,
      params?.privacyRules,
      params?.randomId,
      params?.period,
      params?.fwdFromIdId,
      params?.fwdFromStory,
      params?.albums,
      params?.music
    )
  },

  async storiesStartLiveRaw(
    accountId: string,
    params: {
      pinned?: boolean
      noforwards?: boolean
      rtmpStream?: boolean
      peerId?: string
      caption?: string
      entities?: any
      privacyRules?: any
      randomId?: bigint | number
      messagesEnabled?: boolean
      sendPaidMessagesStars?: bigint | number
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.stories_startLive(
      holder as any,
      accountId,
      params?.pinned,
      params?.noforwards,
      params?.rtmpStream,
      params?.peerId,
      params?.caption,
      params?.entities,
      params?.privacyRules,
      params?.randomId,
      params?.messagesEnabled,
      params?.sendPaidMessagesStars
    )
  },

  async storiesToggleAllStoriesHiddenRaw(
    accountId: string,
    params: { hidden?: boolean }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.stories_toggleAllStoriesHidden(holder as any, params?.hidden)
  },

  async storiesTogglePeerStoriesHiddenRaw(
    accountId: string,
    params: { peerId?: string; hidden?: boolean }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.stories_togglePeerStoriesHidden(holder as any, accountId, params?.peerId, params?.hidden)
  },

  async storiesTogglePinnedRaw(
    accountId: string,
    params: { peerId?: string; id?: any; pinned?: boolean }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.stories_togglePinned(holder as any, accountId, params?.peerId, params?.id, params?.pinned)
  },

  async storiesTogglePinnedToTopRaw(
    accountId: string,
    params: { peerId?: string; id?: any }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.stories_togglePinnedToTop(holder as any, accountId, params?.peerId, params?.id)
  },

  async storiesUpdateAlbumRaw(
    accountId: string,
    params: {
      peerId?: string
      albumId?: number
      title?: string
      deleteStories?: any
      addStories?: any
      order?: number
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.stories_updateAlbum(
      holder as any,
      accountId,
      params?.peerId,
      params?.albumId,
      params?.title,
      params?.deleteStories,
      params?.addStories,
      params?.order
    )
  },

  async premiumApplyBoostRaw(
    accountId: string,
    params: { slots?: number; peerId?: string }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.premium_applyBoost(holder as any, accountId, params?.slots, params?.peerId)
  },

  async premiumGetBoostsListRaw(
    accountId: string,
    params: { gifts?: boolean; peerId?: string; offset?: string; limit?: number }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.premium_getBoostsList(holder as any, accountId, params?.gifts, params?.peerId, params?.offset, params?.limit)
  },

  async premiumGetBoostsStatusRaw(
    accountId: string,
    params: { peerId?: string }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.premium_getBoostsStatus(holder as any, accountId, params?.peerId)
  },

  async premiumGetMyBoostsRaw(
    accountId: string,
    params: any = {}
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.premium_getMyBoosts(holder as any, params)
  },

  async premiumGetUserBoostsRaw(
    accountId: string,
    params: { peerId?: string; userIdId?: string }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.premium_getUserBoosts(holder as any, accountId, params?.peerId, params?.userIdId)
  },
} satisfies ThisType<ManagerContext>
