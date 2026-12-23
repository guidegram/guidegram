import { ManagerContext } from './managerContext'

export const rawServiceFacadesPart1Methods = {
  async addChatUser(accountId: string, chatId: bigint | number, userId: string, fwdLimit = 100): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.addChatUser(holder as any, accountId, chatId, userId, fwdLimit)
  },

  async checkChatInvite(accountId: string, hash: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.checkChatInvite(holder as any, hash)
  },

  async acceptUrlAuth(
    accountId: string,
    options: {
      writeAllowed?: boolean
      sharePhoneNumber?: boolean
      peerId?: string
      msgId?: number
      buttonId?: number
      url?: string
      matchCode?: string
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.acceptUrlAuth(
      holder as any,
      accountId,
      options.writeAllowed,
      options.sharePhoneNumber,
      options.peerId,
      options.msgId,
      options.buttonId,
      options.url,
      options.matchCode
    )
  },

  async checkHistoryImport(accountId: string, importHead: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.checkHistoryImport(holder as any, importHead)
  },

  async appendTodoList(accountId: string, peerId: string, msgId: number, list: any): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.appendTodoList(holder as any, accountId, peerId, msgId, list)
  },

  async addPollAnswer(accountId: string, peerId: string, msgId: number, answer: any): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.addPollAnswer(holder as any, accountId, peerId, msgId, answer)
  },

  async checkHistoryImportPeer(accountId: string, peerId: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.checkHistoryImportPeer(holder as any, accountId, peerId)
  },

  async checkQuickReplyShortcut(accountId: string, shortcut: string): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    const res = await this.messagingService.checkQuickReplyShortcut(holder as any, shortcut)
    return Boolean(res)
  },

  async clearAllDrafts(accountId: string): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    const res = await this.messagingService.clearAllDrafts(holder as any)
    return Boolean(res)
  },

  async clearRecentReactions(accountId: string): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    const res = await this.messagingService.clearRecentReactions(holder as any)
    return Boolean(res)
  },

  async clearRecentStickers(accountId: string, attached = false): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    const res = await this.messagingService.clearRecentStickers(holder as any, attached)
    return Boolean(res)
  },

  async createChat(accountId: string, userIds: string[], title: string, ttlPeriod?: number): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.createChat(holder as any, accountId, userIds as any, title, ttlPeriod)
  },

  async deleteChat(accountId: string, chatId: bigint | number): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    const res = await this.messagingService.deleteChat(holder as any, chatId)
    return Boolean(res)
  },

  async checkUrlAuthMatchCode(accountId: string, url: string, matchCode: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.checkUrlAuthMatchCode(holder as any, url, matchCode)
  },

  async composeMessageWithAI(
    accountId: string,
    options: { proofread?: boolean; emojify?: boolean; text?: any; translateToLang?: string; tone?: any }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.composeMessageWithAI(
      holder as any,
      options.proofread,
      options.emojify,
      options.text,
      options.translateToLang,
      options.tone
    )
  },

  async composeRichMessageWithAI(
    accountId: string,
    options: { proofread?: boolean; emojify?: boolean; text?: any; translateToLang?: string; tone?: any }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.composeRichMessageWithAI(
      holder as any,
      options.proofread,
      options.emojify,
      options.text,
      options.translateToLang,
      options.tone
    )
  },

  async declineUrlAuth(accountId: string, url: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.declineUrlAuth(holder as any, url)
  },

  async deleteChatUser(
    accountId: string,
    chatId: bigint | number,
    userId: string,
    revokeHistory = false
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.deleteChatUser(holder as any, accountId, revokeHistory, chatId, userId)
  },

  async deleteExportedChatInvite(accountId: string, peerId: string, link: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.deleteExportedChatInvite(holder as any, accountId, peerId, link)
  },

  async deleteFactCheck(accountId: string, peerId: string, msgId: number): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.deleteFactCheck(holder as any, accountId, peerId, msgId)
  },

  async deleteParticipantReaction(accountId: string, peerId: string, msgId: number, participantId?: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.deleteParticipantReaction(holder as any, accountId, peerId, msgId, participantId)
  },

  async deleteParticipantReactions(accountId: string, peerId: string, participantId?: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.deleteParticipantReactions(holder as any, accountId, peerId, participantId)
  },

  async deletePhoneCallHistory(accountId: string, revoke = true): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.deletePhoneCallHistory(holder as any, revoke)
  },

  async deletePollAnswer(accountId: string, peerId: string, msgId: number, option?: any): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.deletePollAnswer(holder as any, accountId, peerId, msgId, option)
  },

  async deleteQuickReplyMessages(accountId: string, shortcutId: number, id?: number): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.deleteQuickReplyMessages(holder as any, shortcutId, id)
  },

  async deleteRevokedExportedChatInvites(accountId: string, peerId: string, adminId?: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.deleteRevokedExportedChatInvites(holder as any, accountId, peerId, adminId)
  },

  async deleteSavedHistory(
    accountId: string,
    options: { parentPeerId?: string; peerId?: string; maxId?: number; minDate?: number; maxDate?: number }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.deleteSavedHistory(
      holder as any,
      accountId,
      options.parentPeerId,
      options.peerId,
      options.maxId,
      options.minDate,
      options.maxDate
    )
  },

  async deleteTopicHistory(accountId: string, peerId: string, topMsgId: number): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.deleteTopicHistory(holder as any, accountId, peerId, topMsgId)
  },

  async editChatAbout(accountId: string, peerId: string, about: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.editChatAbout(holder as any, accountId, peerId, about)
  },
} satisfies ThisType<ManagerContext>
