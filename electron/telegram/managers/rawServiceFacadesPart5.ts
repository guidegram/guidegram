import { Long } from '@mtcute/core'
import { ManagerContext } from './managerContext'

export const rawServiceFacadesPart5Methods = {
  async readEncryptedHistoryRaw(accountId: string, params: { peer?: any; maxDate?: number }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.readEncryptedHistory(holder as any, params.peer, params.maxDate)
  },

  async readFeaturedStickersRaw(accountId: string, id: any): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.readFeaturedStickers(holder as any, id)
  },

  async readHistoryRaw(accountId: string, params: { peerId: string; maxId?: number }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.readHistory(holder as any, accountId, params.peerId, params.maxId)
  },

  async readMentionsRaw(accountId: string, params: { peerId: string; topMsgId?: number }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.readMentions(holder as any, accountId, params.peerId, params.topMsgId)
  },

  async readMessageContentsRaw(accountId: string, id: number[] | number): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.readMessageContents(holder as any, id)
  },

  async readPollVotesRaw(accountId: string, params: { peerId: string; topMsgId?: number }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.readPollVotes(holder as any, accountId, params.peerId, params.topMsgId)
  },

  async readReactionsRaw(accountId: string, params: { peerId: string; topMsgId?: number; savedPeerIdId?: string }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.readReactions(holder as any, accountId, params.peerId, params.topMsgId, params.savedPeerIdId)
  },

  async readSavedHistoryRaw(accountId: string, params: { parentPeerId: string; peerId: string; maxId?: number }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.readSavedHistory(holder as any, accountId, params.parentPeerId, params.peerId, params.maxId)
  },

  async receivedMessagesRaw(accountId: string, maxId?: number): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.receivedMessages(holder as any, maxId)
  },

  async receivedQueueRaw(accountId: string, maxQts?: number): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.receivedQueue(holder as any, maxQts)
  },

  async reorderPinnedDialogsRaw(accountId: string, params: { force?: boolean; folderId?: number; order?: string[] | any[] }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.reorderPinnedDialogs(holder as any, accountId, params.force, params.folderId, params.order)
  },

  async reorderPinnedForumTopicsRaw(accountId: string, params: { force?: boolean; peerId: string; order?: number[] | number }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.reorderPinnedForumTopics(holder as any, accountId, params.force, params.peerId, params.order)
  },

  async reorderPinnedSavedDialogsRaw(accountId: string, params: { force?: boolean; order?: string[] | any[] }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.reorderPinnedSavedDialogs(holder as any, accountId, params.force, params.order)
  },

  async reorderQuickRepliesRaw(accountId: string, order?: number[] | number): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.reorderQuickReplies(holder as any, order)
  },

  async reorderStickerSetsRaw(accountId: string, params: { masks?: boolean; emojis?: boolean; order?: any }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.reorderStickerSets(holder as any, params.masks, params.emojis, params.order)
  },

  async reportRaw(accountId: string, params: { peerId: string; id: number[] | number; option?: any; message?: string }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.report(holder as any, accountId, params.peerId, params.id, params.option, params.message)
  },

  async reportEncryptedSpamRaw(accountId: string, peer: any): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.reportEncryptedSpam(holder as any, peer)
  },

  async reportMessagesDeliveryRaw(accountId: string, params: { push?: boolean; peerId?: string; id?: number[] | number }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.reportMessagesDelivery(holder as any, accountId, params.push, params.peerId, params.id)
  },

  async reportMusicListenRaw(accountId: string, params: { id: any; listenedDuration?: number }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.reportMusicListen(holder as any, params.id, params.listenedDuration)
  },

  async reportReactionRaw(accountId: string, params: { peerId: string; id: number; reactionPeerId: string }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.reportReaction(holder as any, accountId, params.peerId, params.id, params.reactionPeerId)
  },

  async reportReadMetricsRaw(accountId: string, params: { peerId: string; metrics?: any[] }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.reportReadMetrics(holder as any, accountId, params.peerId, params.metrics)
  },

  async reportSpamRaw(accountId: string, peerId: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.reportSpam(holder as any, accountId, peerId)
  },

  async reportSponsoredMessageRaw(accountId: string, params: { randomId: any; option?: any }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.reportSponsoredMessage(holder as any, params.randomId, params.option)
  },

  async requestAppWebViewRaw(accountId: string, params: { writeAllowed?: boolean; compact?: boolean; fullscreen?: boolean; peerId?: string; app?: any; startParam?: string; themeParams?: any; platform?: string }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.requestAppWebView(holder as any, accountId, params.writeAllowed, params.compact, params.fullscreen, params.peerId, params.app, params.startParam, params.themeParams, params.platform)
  },

  async requestChatJoinWebViewRaw(accountId: string, params: { queryId: bigint | number | Long | string; themeParams?: any; platform?: string }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.requestChatJoinWebView(holder as any, params.queryId, params.themeParams, params.platform)
  },

  async requestEncryptionRaw(accountId: string, params: { userId: string; randomId?: number; gA?: any }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.requestEncryption(holder as any, accountId, params.userId, params.randomId, params.gA)
  },

  async requestMainWebViewRaw(accountId: string, params: { compact?: boolean; fullscreen?: boolean; peerId?: string; botId?: string; startParam?: string; themeParams?: any; platform?: string }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.requestMainWebView(holder as any, accountId, params.compact, params.fullscreen, params.peerId, params.botId, params.startParam, params.themeParams, params.platform)
  },

  async requestSimpleWebViewRaw(accountId: string, params: { fromSwitchWebview?: boolean; fromSideMenu?: boolean; compact?: boolean; fullscreen?: boolean; botId?: string; url?: string; startParam?: string; themeParams?: any; platform?: string }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.requestSimpleWebView(holder as any, accountId, params.fromSwitchWebview, params.fromSideMenu, params.compact, params.fullscreen, params.botId, params.url, params.startParam, params.themeParams, params.platform)
  },

  async requestUrlAuthRaw(accountId: string, params: { peerId?: string; msgId?: number; buttonId?: number; url?: string; inAppOrigin?: string }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.requestUrlAuth(holder as any, accountId, params.peerId, params.msgId, params.buttonId, params.url, params.inAppOrigin)
  },

  async requestWebViewRaw(accountId: string, params: { fromBotMenu?: boolean; silent?: boolean; compact?: boolean; fullscreen?: boolean; peerId?: string; botId?: string; url?: string; startParam?: string; themeParams?: any; platform?: string; replyTo?: any; sendAsId?: string }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.requestWebView(holder as any, accountId, params.fromBotMenu, params.silent, params.compact, params.fullscreen, params.peerId, params.botId, params.url, params.startParam, params.themeParams, params.platform, params.replyTo, params.sendAsId)
  },

  async saveDefaultSendAsRaw(accountId: string, params: { peerId: string; sendAsId: string }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.saveDefaultSendAs(holder as any, accountId, params.peerId, params.sendAsId)
  },

  async saveDraftRaw(accountId: string, params: { noWebpage?: boolean; invertMedia?: boolean; replyTo?: any; peerId?: string; message?: string; entities?: any; media?: any; effect?: bigint | number | Long }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.saveDraft(holder as any, accountId, params.noWebpage, params.invertMedia, params.replyTo, params.peerId, params.message, params.entities, params.media, params.effect)
  },

  async saveGifRaw(accountId: string, params: { id: any; unsave?: boolean }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.saveGif(holder as any, params.id, params.unsave)
  },

  async savePreparedInlineMessageRaw(accountId: string, params: { result: any; userId: string; peerTypes?: any[] }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.savePreparedInlineMessage(holder as any, accountId, params.result, params.userId, params.peerTypes)
  },

  async saveRecentStickerRaw(accountId: string, params: { attached?: boolean; id?: any; unsave?: boolean }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.saveRecentSticker(holder as any, params.attached, params.id, params.unsave)
  },

  async searchMessagesRaw(accountId: string, params: { peerId?: string; q?: string; fromId?: string; savedPeerId?: string; savedReaction?: any; topMsgId?: number; filter?: any; minDate?: number; maxDate?: number; offsetId?: number; addOffset?: number; limit?: number; maxId?: number; minId?: number; hash?: bigint | number }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.search(holder as any, accountId, params.peerId, params.q, params.fromId, params.savedPeerId, params.savedReaction, params.topMsgId, params.filter, params.minDate, params.maxDate, params.offsetId, params.addOffset, params.limit, params.maxId, params.minId, params.hash)
  },

  async searchCustomEmojiRaw(accountId: string, params: { emoticon: string; hash?: bigint | number }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.searchCustomEmoji(holder as any, params.emoticon, params.hash)
  },

  async searchEmojiStickerSetsRaw(accountId: string, params: { excludeFeatured?: boolean; q?: string; hash?: bigint | number }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.searchEmojiStickerSets(holder as any, params.excludeFeatured, params.q, params.hash)
  },

  async searchGlobalRaw(accountId: string, params: { broadcastsOnly?: boolean; groupsOnly?: boolean; usersOnly?: boolean; folderId?: number; community?: any; q?: string; filter?: any; minDate?: number; maxDate?: number; offsetRate?: number; offsetPeerId?: string; offsetId?: number; limit?: number }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.searchGlobal(holder as any, accountId, params.broadcastsOnly, params.groupsOnly, params.usersOnly, params.folderId, params.community, params.q, params.filter, params.minDate, params.maxDate, params.offsetRate, params.offsetPeerId, params.offsetId, params.limit)
  },

  async searchSentMediaRaw(accountId: string, params: { q?: string; filter?: any; limit?: number }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.searchSentMedia(holder as any, params.q, params.filter, params.limit)
  },
} satisfies ThisType<ManagerContext>
