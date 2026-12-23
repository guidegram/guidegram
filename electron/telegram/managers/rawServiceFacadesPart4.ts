import { ManagerContext } from './managerContext'

export const rawServiceFacadesPart4Methods = {
  async getQuickRepliesRaw(accountId: string, hash?: bigint | number): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getQuickReplies(holder as any, hash)
  },

  async getQuickReplyMessages(accountId: string, shortcutId?: number, id?: number | number[], hash?: bigint | number): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getQuickReplyMessages(holder as any, shortcutId, id, hash)
  },

  async getRecentLocationsRaw(accountId: string, peerId?: string, limit?: number, hash?: bigint | number): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getRecentLocations(holder as any, accountId, peerId, limit, hash)
  },

  async getRecentReactions(accountId: string, limit?: number, hash?: bigint | number): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getRecentReactions(holder as any, limit, hash)
  },

  async getRecentStickersRaw(accountId: string, attached?: boolean, hash?: bigint | number): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getRecentStickers(holder as any, attached, hash)
  },

  async getReplies(accountId: string, peerId?: string, msgId?: number, offsetId?: number, offsetDate?: number, addOffset?: number, limit?: number, maxId?: number, minId?: number, hash?: bigint | number): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getReplies(holder as any, accountId, peerId, msgId, offsetId, offsetDate, addOffset, limit, maxId, minId, hash)
  },

  async getRichMessage(accountId: string, peerId?: string, id?: number): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getRichMessage(holder as any, accountId, peerId, id)
  },

  async getSavedDialogsRaw(accountId: string, excludePinned?: boolean, parentPeerId?: string, offsetDate?: number, offsetId?: number, offsetPeerId?: string, limit?: number, hash?: bigint | number): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getSavedDialogs(holder as any, accountId, excludePinned, parentPeerId, offsetDate, offsetId, offsetPeerId, limit, hash)
  },

  async getSavedDialogsByID(accountId: string, parentPeerId?: string, ids?: string | string[]): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getSavedDialogsByID(holder as any, accountId, parentPeerId, ids)
  },

  async getSavedGifsRaw(accountId: string, hash?: bigint | number): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getSavedGifs(holder as any, hash)
  },

  async getSavedHistory(accountId: string, parentPeerId?: string, peerId?: string, offsetId?: number, offsetDate?: number, addOffset?: number, limit?: number, maxId?: number, minId?: number, hash?: bigint | number): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getSavedHistory(holder as any, accountId, parentPeerId, peerId, offsetId, offsetDate, addOffset, limit, maxId, minId, hash)
  },

  async getSavedReactionTagsRaw(accountId: string, peerId?: string, hash?: bigint | number): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getSavedReactionTags(holder as any, accountId, peerId, hash)
  },

  async getScheduledHistory(accountId: string, peerId?: string, hash?: bigint | number): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getScheduledHistory(holder as any, accountId, peerId, hash)
  },

  async getScheduledMessagesRaw(accountId: string, peerId?: string, id?: number | number[]): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getScheduledMessages(holder as any, accountId, peerId, id)
  },

  async getSearchCounters(accountId: string, peerId?: string, savedPeerIdId?: string, topMsgId?: number, filters?: any): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getSearchCounters(holder as any, accountId, peerId, savedPeerIdId, topMsgId, filters)
  },

  async getSearchResultsCalendar(accountId: string, peerId?: string, savedPeerIdId?: string, filter?: any, offsetId?: number, offsetDate?: number): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getSearchResultsCalendar(holder as any, accountId, peerId, savedPeerIdId, filter, offsetId, offsetDate)
  },

  async getSearchResultsPositions(accountId: string, peerId?: string, savedPeerIdId?: string, filter?: any, offsetId?: number, limit?: number): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getSearchResultsPositions(holder as any, accountId, peerId, savedPeerIdId, filter, offsetId, limit)
  },

  async getShareThemeBackdrops(accountId: string, params?: any): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getShareThemeBackdrops(holder as any, params)
  },

  async getSplitRanges(accountId: string, params?: any): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getSplitRanges(holder as any, params)
  },

  async getSponsoredMessagesRaw(accountId: string, peerId: string, msgId?: number): Promise<any> {
    return this.getSponsoredMessages(accountId, peerId, msgId)
  },

  async getStickersRaw(accountId: string, emoticon?: string, hash?: bigint | number): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getStickers(holder as any, emoticon, hash)
  },

  async getStickerSetRaw(accountId: string, stickerset: any, hash?: number): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getStickerSet(holder as any, stickerset, hash)
  },

  async getSuggestedDialogFiltersRaw(accountId: string, params?: any): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getSuggestedDialogFilters(holder as any, params)
  },

  async getTopReactions(accountId: string, limit?: number, hash?: bigint | number): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getTopReactions(holder as any, limit, hash)
  },

  async getUnreadMentions(accountId: string, peerId?: string, topMsgId?: number, offsetId?: number, addOffset?: number, limit?: number, maxId?: number, minId?: number): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getUnreadMentions(holder as any, accountId, peerId, topMsgId, offsetId, addOffset, limit, maxId, minId)
  },

  async getUnreadPollVotes(accountId: string, peerId?: string, topMsgId?: number, offsetId?: number, addOffset?: number, limit?: number, maxId?: number, minId?: number): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getUnreadPollVotes(holder as any, accountId, peerId, topMsgId, offsetId, addOffset, limit, maxId, minId)
  },

  async getUnreadReactions(accountId: string, peerId?: string, topMsgId?: number, savedPeerIdId?: string, offsetId?: number, addOffset?: number, limit?: number, maxId?: number, minId?: number): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getUnreadReactions(holder as any, accountId, peerId, topMsgId, savedPeerIdId, offsetId, addOffset, limit, maxId, minId)
  },

  async getWebPageRaw(accountId: string, url?: string, hash?: number): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getWebPage(holder as any, url, hash)
  },

  async getWebPagePreviewRaw(accountId: string, message?: string, entities?: any): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getWebPagePreview(holder as any, message, entities)
  },

  async hideAllChatJoinRequestsRaw(accountId: string, approved?: boolean, peerId?: string, link?: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.hideAllChatJoinRequests(holder as any, accountId, approved, peerId, link)
  },

  async hideChatJoinRequestRaw(accountId: string, approved?: boolean, peerId?: string, userIdId?: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.hideChatJoinRequest(holder as any, accountId, approved, peerId, userIdId)
  },

  async importChatInvite(accountId: string, hash: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.importChatInvite(holder as any, hash)
  },

  async initHistoryImport(accountId: string, peerId: string, file: any, mediaCount: number): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.initHistoryImport(holder as any, accountId, peerId, file, mediaCount)
  },

  async installStickerSetRaw(accountId: string, stickerset: any, archived?: boolean): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.installStickerSet(holder as any, stickerset, archived)
  },

  async hidePeerSettingsBar(accountId: string, peerId: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.hidePeerSettingsBar(holder as any, accountId, peerId)
  },

  async markDialogUnreadRaw(accountId: string, params: { unread?: boolean; parentPeerId?: string; peer?: any }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.markDialogUnread(holder as any, accountId, params.unread, params.parentPeerId, params.peer)
  },

  async migrateChatRaw(accountId: string, chatId: bigint | number): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.migrateChat(holder as any, chatId)
  },

  async prolongWebViewRaw(accountId: string, params: { silent?: boolean; peerId?: string; botId?: string; queryId?: any; replyTo?: any; sendAsId?: string }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.prolongWebView(holder as any, accountId, params.silent, params.peerId, params.botId, params.queryId, params.replyTo, params.sendAsId)
  },

  async rateTranscribedAudioRaw(accountId: string, params: { peerId?: string; msgId?: number; transcriptionId?: any; good?: boolean }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.rateTranscribedAudio(holder as any, accountId, params.peerId, params.msgId, params.transcriptionId, params.good)
  },

  async readDiscussionRaw(accountId: string, params: { peerId?: string; msgId?: number; readMaxId?: number }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.readDiscussion(holder as any, accountId, params.peerId, params.msgId, params.readMaxId)
  },
} satisfies ThisType<ManagerContext>
