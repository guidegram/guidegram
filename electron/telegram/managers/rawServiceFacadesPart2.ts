import { ManagerContext } from './managerContext'

export const rawServiceFacadesPart2Methods = {
  async editChatAdmin(accountId: string, chatId: bigint | number | string, userId: string, isAdmin: boolean): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.editChatAdmin(holder as any, accountId, typeof chatId === 'string' ? BigInt(chatId) : chatId, userId, isAdmin)
  },

  async editChatCreator(accountId: string, peerId: string, userId: string, password?: any): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.editChatCreator(holder as any, accountId, peerId, userId, password)
  },

  async editChatDefaultBannedRights(accountId: string, peerId: string, bannedRights: any): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.editChatDefaultBannedRights(holder as any, accountId, peerId, bannedRights)
  },

  async editChatParticipantRank(accountId: string, peerId: string, participantId: string, rank: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.editChatParticipantRank(holder as any, accountId, peerId, participantId, rank)
  },

  async editChatPhoto(accountId: string, chatId: bigint | number | string, photo?: any): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    const finalPhoto = photo || { _: 'inputChatPhotoEmpty' }
    return this.messagingService.editChatPhoto(holder as any, typeof chatId === 'string' ? BigInt(chatId) : chatId, finalPhoto)
  },

  async editChatTitle(accountId: string, chatId: bigint | number | string, title: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.editChatTitle(holder as any, typeof chatId === 'string' ? BigInt(chatId) : chatId, title)
  },

  async editExportedChatInvite(accountId: string, peerId: string, link: string, options?: any): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.editExportedChatInvite(
      holder as any,
      accountId,
      options?.revoked,
      peerId,
      link,
      options?.expireDate,
      options?.usageLimit,
      options?.requestNeeded,
      options?.title
    )
  },

  async editFactCheck(accountId: string, peerId: string, msgId: number, text: any): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    const payload = typeof text === 'string' ? { _: 'textWithEntities', text, entities: [] } : text
    return this.messagingService.editFactCheck(holder as any, accountId, peerId, msgId, payload)
  },

  async editInlineBotMessage(accountId: string, options: any): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.editInlineBotMessage(
      holder as any,
      options?.noWebpage,
      options?.invertMedia,
      options?.id,
      options?.message,
      options?.media,
      options?.replyMarkup,
      options?.entities,
      options?.richMessage
    )
  },

  async faveSticker(accountId: string, id: any, unfave?: boolean): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.faveSticker(holder as any, id, unfave)
  },

  async getAdminsWithInvites(accountId: string, peerId: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getAdminsWithInvites(holder as any, accountId, peerId)
  },

  async getArchivedStickers(accountId: string, options?: any): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getArchivedStickers(
      holder as any,
      options?.masks,
      options?.emojis,
      options?.offsetId,
      options?.limit
    )
  },

  async getAllStickersRaw(accountId: string, hash?: any): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getAllStickers(holder as any, hash)
  },

  async getAttachMenuBot(accountId: string, botId?: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getAttachMenuBot(holder as any, accountId, botId)
  },

  async getAttachMenuBots(accountId: string, hash?: any): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getAttachMenuBots(holder as any, hash)
  },

  async getAttachedStickers(accountId: string, media?: any): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getAttachedStickers(holder as any, media)
  },

  async getAvailableEffects(accountId: string, hash?: number): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getAvailableEffects(holder as any, hash)
  },

  async getBotApp(accountId: string, app?: any, hash?: any): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getBotApp(holder as any, app, hash)
  },

  async getBotCallbackAnswerDirect(
    accountId: string,
    options: { game?: boolean; peerId?: string; msgId?: number; data?: any; password?: any }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getBotCallbackAnswer(
      holder as any,
      accountId,
      options?.game,
      options?.peerId,
      options?.msgId,
      options?.data,
      options?.password
    )
  },

  async getChatInviteImporters(
    accountId: string,
    options?: { requested?: boolean; subscriptionExpired?: boolean; peerId?: string; link?: string; q?: string; offsetDate?: number; offsetUserId?: string; limit?: number }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getChatInviteImporters(
      holder as any,
      accountId,
      options?.requested,
      options?.subscriptionExpired,
      options?.peerId,
      options?.link,
      options?.q,
      options?.offsetDate,
      options?.offsetUserId,
      options?.limit
    )
  },

  async getChatsRaw(accountId: string, id?: any): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getChats(holder as any, id)
  },

  async getDefaultTagReactions(accountId: string, hash?: any): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getDefaultTagReactions(holder as any, hash)
  },

  async getCustomEmojiDocumentsRaw(accountId: string, documentId: any): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getCustomEmojiDocuments(holder as any, documentId)
  },

  async getDialogFiltersRaw(accountId: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getDialogFilters(holder as any)
  },

  async getDialogUnreadMarks(accountId: string, parentPeerId?: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getDialogUnreadMarks(holder as any, accountId, parentPeerId)
  },

  async getDocumentByHash(accountId: string, sha256?: any, size?: bigint | number, mimeType?: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getDocumentByHash(holder as any, sha256, size, mimeType)
  },

  async getEmojiGameInfo(accountId: string, params: any = {}): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getEmojiGameInfo(holder as any, params)
  },

  async getEmojiGroups(accountId: string, hash?: number): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getEmojiGroups(holder as any, hash)
  },

  async getEmojiKeywords(accountId: string, langCode?: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getEmojiKeywords(holder as any, langCode)
  },

  async getEmojiKeywordsDifference(accountId: string, langCode?: string, fromVersion?: number): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getEmojiKeywordsDifference(holder as any, langCode, fromVersion)
  },

  async getEmojiKeywordsLanguages(accountId: string, langCodes?: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.getEmojiKeywordsLanguages(holder as any, langCodes)
  },
} satisfies ThisType<ManagerContext>
