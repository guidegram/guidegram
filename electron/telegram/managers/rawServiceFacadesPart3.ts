import { ManagerContext } from './managerContext'

export const rawServiceFacadesPart3Methods = {
  async getEmojiProfilePhotoGroups(accountId: string, hash?: number): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getEmojiProfilePhotoGroups(holder as any, hash)
  },

  async getEmojiStatusGroups(accountId: string, hash?: number): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getEmojiStatusGroups(holder as any, hash)
  },

  async getEmojiStickerGroups(accountId: string, hash?: number): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getEmojiStickerGroups(holder as any, hash)
  },

  async getEmojiStickersRaw(accountId: string, hash?: bigint | number): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getEmojiStickers(holder as any, hash)
  },

  async getEmojiURL(accountId: string, langCode?: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getEmojiURL(holder as any, langCode)
  },

  async getExportedChatInvite(accountId: string, peerId?: string, link?: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getExportedChatInvite(holder as any, accountId, peerId, link)
  },

  async getExportedChatInvitesRaw(accountId: string, revoked?: boolean, peerId?: string, adminIdId?: string, offsetDate?: number, offsetLink?: string, limit?: number): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getExportedChatInvites(holder as any, accountId, revoked, peerId, adminIdId, offsetDate, offsetLink, limit)
  },

  async getExtendedMedia(accountId: string, peerId?: string, id?: number | number[]): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getExtendedMedia(holder as any, accountId, peerId, id)
  },

  async getFactCheck(accountId: string, peerId?: string, msgId?: number | number[]): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getFactCheck(holder as any, accountId, peerId, msgId)
  },

  async getFavedStickers(accountId: string, hash?: bigint | number): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getFavedStickers(holder as any, hash)
  },

  async getFeaturedEmojiStickers(accountId: string, hash?: bigint | number): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getFeaturedEmojiStickers(holder as any, hash)
  },

  async getFeaturedStickers(accountId: string, hash?: bigint | number): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getFeaturedStickers(holder as any, hash)
  },

  async getForumTopicsRaw(accountId: string, peerId?: string, q?: string, offsetDate?: number, offsetId?: number, offsetTopic?: number, limit?: number): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getForumTopics(holder as any, accountId, peerId, q, offsetDate, offsetId, offsetTopic, limit)
  },

  async getForumTopicsByID(accountId: string, peerId?: string, topics?: number | number[]): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getForumTopicsByID(holder as any, accountId, peerId, topics)
  },

  async getFullChat(accountId: string, chatId?: bigint | number): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getFullChat(holder as any, chatId)
  },

  async getFutureChatCreatorAfterLeave(accountId: string, peerId?: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getFutureChatCreatorAfterLeave(holder as any, accountId, peerId)
  },

  async getGameHighScoresRaw(accountId: string, peerId?: string, id?: number, userIdId?: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getGameHighScores(holder as any, accountId, peerId, id, userIdId)
  },

  async getHistoryRaw(accountId: string, peerId?: string, offsetId?: number, offsetDate?: number, addOffset?: number, limit?: number, maxId?: number, minId?: number, hash?: bigint | number): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getHistory(holder as any, accountId, peerId, offsetId, offsetDate, addOffset, limit, maxId, minId, hash)
  },

  async getInlineBotResultsRaw(accountId: string, botId?: string, peerId?: string, geoPoint?: any, query?: string, offset?: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getInlineBotResults(holder as any, accountId, botId, peerId, geoPoint, query, offset)
  },

  async getInlineGameHighScores(accountId: string, id?: any, userIdId?: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getInlineGameHighScores(holder as any, accountId, id, userIdId)
  },

  async getMaskStickers(accountId: string, hash?: bigint | number): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getMaskStickers(holder as any, hash)
  },

  async getMessageEditData(accountId: string, peerId?: string, id?: number): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getMessageEditData(holder as any, accountId, peerId, id)
  },

  async getMessageReactionsListRaw(accountId: string, peerId?: string, id?: number, reaction?: any, offset?: string, limit?: number): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getMessageReactionsList(holder as any, accountId, peerId, id, reaction, offset, limit)
  },

  async getMessageReadParticipants(accountId: string, peerId?: string, msgId?: number): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getMessageReadParticipants(holder as any, accountId, peerId, msgId)
  },

  async getMessagesRaw(accountId: string, id?: any): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getMessages(holder as any, id)
  },

  async getMessagesReactions(accountId: string, peerId?: string, id?: number | number[]): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getMessagesReactions(holder as any, accountId, peerId, id)
  },

  async getMessagesViews(accountId: string, peerId?: string, id?: number | number[], increment?: boolean): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getMessagesViews(holder as any, accountId, peerId, id, increment)
  },

  async getMyStickers(accountId: string, offsetId?: bigint | number, limit?: number): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getMyStickers(holder as any, offsetId, limit)
  },

  async getOldFeaturedStickers(accountId: string, offset?: number, limit?: number, hash?: bigint | number): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getOldFeaturedStickers(holder as any, offset, limit, hash)
  },

  async getOnlines(accountId: string, peerId?: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getOnlines(holder as any, accountId, peerId)
  },

  async getOutboxReadDate(accountId: string, peerId?: string, msgId?: number): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getOutboxReadDate(holder as any, accountId, peerId, msgId)
  },

  async getPaidReactionPrivacy(accountId: string, params: any = {}): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getPaidReactionPrivacy(holder as any, params)
  },

  async getPeerDialogs(accountId: string, peers?: any): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getPeerDialogs(holder as any, accountId, peers)
  },

  async getPeerSettings(accountId: string, peerId?: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getPeerSettings(holder as any, accountId, peerId)
  },

  async getPersonalChannelHistory(accountId: string, userIdId?: string, limit?: number, maxId?: number, minId?: number, hash?: bigint | number): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getPersonalChannelHistory(holder as any, accountId, userIdId, limit, maxId, minId, hash)
  },

  async getPinnedDialogs(accountId: string, folderId?: number): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getPinnedDialogs(holder as any, folderId)
  },

  async getPinnedSavedDialogs(accountId: string, params: any = {}): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getPinnedSavedDialogs(holder as any, params)
  },

  async getPollResults(accountId: string, peerId?: string, msgId?: number, pollHash?: bigint | number): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getPollResults(holder as any, accountId, peerId, msgId, pollHash)
  },

  async getPollVotes(accountId: string, peerId?: string, id?: number, option?: any, offset?: string, limit?: number): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getPollVotes(holder as any, accountId, peerId, id, option, offset, limit)
  },

  async getPreparedInlineMessage(accountId: string, botId?: string, id?: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getPreparedInlineMessage(holder as any, accountId, botId, id)
  },
} satisfies ThisType<ManagerContext>
