import { Long } from '@mtcute/core'
import { ManagerContext } from './managerContext'

export const rawServiceFacadesPart6Methods = {
  async searchStickerSetsRaw(accountId: string, params: { excludeFeatured?: boolean; q?: string; hash?: bigint | number }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.searchStickerSets(holder as any, params.excludeFeatured, params.q, params.hash)
  },

  async searchStickersRaw(accountId: string, params: { emojis?: boolean; q?: string; emoticon?: string; langCode?: string[] | string; offset?: number; limit?: number; hash?: bigint | number }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.searchStickers(holder as any, params.emojis, params.q, params.emoticon, params.langCode, params.offset, params.limit, params.hash)
  },

  async sendBotRequestedPeerRaw(accountId: string, params: { peerId: string; buttonId: number; requestedPeers: string[] | string; msgId?: number; webappReqId?: string }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.sendBotRequestedPeer(holder as any, accountId, params.peerId, params.buttonId, params.requestedPeers, params.msgId, params.webappReqId)
  },

  async sendEncryptedRaw(accountId: string, params: { silent?: boolean; peer?: any; randomId?: bigint | number; data?: Uint8Array | string }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.sendEncrypted(holder as any, params.silent, params.peer, params.randomId, params.data)
  },

  async sendEncryptedFileRaw(accountId: string, params: { silent?: boolean; peer?: any; randomId?: bigint | number; data?: Uint8Array | string; file?: any }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.sendEncryptedFile(holder as any, params.silent, params.peer, params.randomId, params.data, params.file)
  },

  async sendEncryptedServiceRaw(accountId: string, params: { peer?: any; randomId?: bigint | number; data?: Uint8Array | string }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.sendEncryptedService(holder as any, params.peer, params.randomId, params.data)
  },

  async sendInlineBotResultRaw(accountId: string, params: { silent?: boolean; background?: boolean; clearDraft?: boolean; hideVia?: boolean; peerId?: string; replyTo?: any; randomId?: bigint | number; queryId?: bigint | number; id?: string; scheduleDate?: number; sendAsId?: string; quickReplyShortcut?: any; allowPaidStars?: bigint | number }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.sendInlineBotResult(holder as any, accountId, params.silent, params.background, params.clearDraft, params.hideVia, params.peerId, params.replyTo, params.randomId, params.queryId, params.id, params.scheduleDate, params.sendAsId, params.quickReplyShortcut, params.allowPaidStars)
  },

  async sendMediaRaw(accountId: string, params: { silent?: boolean; background?: boolean; clearDraft?: boolean; noforwards?: boolean; updateStickersetsOrder?: boolean; invertMedia?: boolean; allowPaidFloodskip?: boolean; peerId?: string; replyTo?: any; media?: any; message?: string; randomId?: bigint | number; replyMarkup?: any; entities?: any; scheduleDate?: number; scheduleRepeatPeriod?: number; sendAsId?: string; quickReplyShortcut?: any; effect?: bigint | number; allowPaidStars?: bigint | number; suggestedPost?: any }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.sendMedia(holder as any, accountId, params.silent, params.background, params.clearDraft, params.noforwards, params.updateStickersetsOrder, params.invertMedia, params.allowPaidFloodskip, params.peerId, params.replyTo, params.media, params.message, params.randomId, params.replyMarkup, params.entities, params.scheduleDate, params.scheduleRepeatPeriod, params.sendAsId, params.quickReplyShortcut, params.effect, params.allowPaidStars, params.suggestedPost)
  },

  async sendMessageRaw(accountId: string, params: { noWebpage?: boolean; silent?: boolean; background?: boolean; clearDraft?: boolean; noforwards?: boolean; updateStickersetsOrder?: boolean; invertMedia?: boolean; allowPaidFloodskip?: boolean; peerId?: string; replyTo?: any; message?: string; randomId?: bigint | number; replyMarkup?: any; entities?: any; scheduleDate?: number; scheduleRepeatPeriod?: number; sendAsId?: string; quickReplyShortcut?: any; effect?: bigint | number; allowPaidStars?: bigint | number; suggestedPost?: any; richMessage?: any }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.sendMessage(holder as any, accountId, params.noWebpage, params.silent, params.background, params.clearDraft, params.noforwards, params.updateStickersetsOrder, params.invertMedia, params.allowPaidFloodskip, params.peerId, params.replyTo, params.message, params.randomId, params.replyMarkup, params.entities, params.scheduleDate, params.scheduleRepeatPeriod, params.sendAsId, params.quickReplyShortcut, params.effect, params.allowPaidStars, params.suggestedPost, params.richMessage)
  },

  async sendMultiMediaRaw(accountId: string, params: { silent?: boolean; background?: boolean; clearDraft?: boolean; noforwards?: boolean; updateStickersetsOrder?: boolean; invertMedia?: boolean; allowPaidFloodskip?: boolean; peerId?: string; replyTo?: any; multiMedia?: any[]; scheduleDate?: number; sendAsId?: string; quickReplyShortcut?: any; effect?: bigint | number; allowPaidStars?: bigint | number }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.sendMultiMedia(holder as any, accountId, params.silent, params.background, params.clearDraft, params.noforwards, params.updateStickersetsOrder, params.invertMedia, params.allowPaidFloodskip, params.peerId, params.replyTo, params.multiMedia, params.scheduleDate, params.sendAsId, params.quickReplyShortcut, params.effect, params.allowPaidStars)
  },

  async sendPaidReactionRaw(accountId: string, params: { peerId: string; msgId: number; count: number; randomId?: bigint | number; isPrivate?: any }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.sendPaidReaction(holder as any, accountId, params.peerId, params.msgId, params.count, params.randomId, params.isPrivate)
  },

  async sendQuickReplyMessagesRaw(accountId: string, params: { peerId: string; shortcutId: number; id?: number | number[]; randomId?: (bigint | number)[] | bigint | number }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.sendQuickReplyMessages(holder as any, accountId, params.peerId, params.shortcutId, params.id, params.randomId)
  },

  async sendReactionRaw(accountId: string, params: { big?: boolean; addToRecent?: boolean; peerId: string; msgId: number; reaction?: any }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.sendReaction(holder as any, accountId, params.big, params.addToRecent, params.peerId, params.msgId, params.reaction)
  },

  async sendScheduledMessagesRaw(accountId: string, params: { peerId: string; id: number | number[] }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.sendScheduledMessages(holder as any, accountId, params.peerId, params.id)
  },

  async sendScreenshotNotificationRaw(accountId: string, params: { peerId: string; replyTo?: any; randomId?: bigint | number }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.sendScreenshotNotification(holder as any, accountId, params.peerId, params.replyTo, params.randomId)
  },

  async sendVoteRaw(accountId: string, params: { peerId: string; msgId: number; options: (Uint8Array | string)[] | Uint8Array | string }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.sendVote(holder as any, accountId, params.peerId, params.msgId, params.options)
  },

  async sendWebViewDataRaw(accountId: string, params: { botId: string; buttonText: string; data: string; randomId?: bigint | number }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.sendWebViewData(holder as any, accountId, params.botId, params.randomId, params.buttonText, params.data)
  },

  async sendWebViewResultMessageRaw(accountId: string, params: { botQueryId: string; result?: any }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.sendWebViewResultMessage(holder as any, params.botQueryId, params.result)
  },

  async setBotCallbackAnswerRaw(accountId: string, params: { alert?: boolean; queryId: bigint | number | Long | string; message?: string; url?: string; cacheTime?: number }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.setBotCallbackAnswer(holder as any, params.alert, params.queryId, params.message, params.url, params.cacheTime)
  },

  async setBotGuestChatResultRaw(accountId: string, params: { queryId: bigint | number | Long | string; result?: any }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.setBotGuestChatResult(holder as any, params.queryId, params.result)
  },

  async setBotPrecheckoutResultsRaw(accountId: string, params: { success?: boolean; queryId: bigint | number | Long | string; error?: string }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.setBotPrecheckoutResults(holder as any, params.success, params.queryId, params.error)
  },

  async setBotShippingResultsRaw(accountId: string, params: { queryId: bigint | number | Long | string; error?: string; shippingOptions?: any[] }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.setBotShippingResults(holder as any, params.queryId, params.error, params.shippingOptions)
  },

  async setChatAvailableReactionsRaw(accountId: string, params: { peerId: string; availableReactions?: any; reactionsLimit?: number; paidEnabled?: boolean }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.setChatAvailableReactions(holder as any, accountId, params.peerId, params.availableReactions, params.reactionsLimit, params.paidEnabled)
  },

  async setChatThemeRaw(accountId: string, params: { peerId: string; theme?: any }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.setChatTheme(holder as any, accountId, params.peerId, params.theme)
  },

  async setChatWallPaperRaw(accountId: string, params: { forBoth?: boolean; revert?: boolean; peerId: string; wallpaper?: any; settings?: any; id?: number }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.setChatWallPaper(holder as any, accountId, params.forBoth, params.revert, params.peerId, params.wallpaper, params.settings, params.id)
  },

  async setDefaultHistoryTTLRaw(accountId: string, params: { period: number }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.setDefaultHistoryTTL(holder as any, params.period)
  },

  async setDefaultReactionRaw(accountId: string, params: { reaction: any }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.setDefaultReaction(holder as any, params.reaction)
  },

  async setEncryptedTypingRaw(accountId: string, params: { peer: any; typing?: boolean }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.setEncryptedTyping(holder as any, params.peer, params.typing)
  },

  async setGameScoreRaw(accountId: string, params: { editMessage?: boolean; force?: boolean; peerId: string; id: number; userIdId: string; score: number }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.setGameScore(holder as any, accountId, params.editMessage, params.force, params.peerId, params.id, params.userIdId, params.score)
  },

  async setHistoryTTLRaw(accountId: string, params: { peerId: string; period: number }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.setHistoryTTL(holder as any, accountId, params.peerId, params.period)
  },

  async setInlineBotResultsRaw(accountId: string, params: { gallery?: boolean; isPrivate?: boolean; queryId: bigint | number | Long | string; results?: any[]; cacheTime?: number; nextOffset?: string; switchPm?: any; switchWebview?: any }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.setInlineBotResults(holder as any, params.gallery, params.isPrivate, params.queryId, params.results, params.cacheTime, params.nextOffset, params.switchPm, params.switchWebview)
  },

  async setInlineGameScoreRaw(accountId: string, params: { editMessage?: boolean; force?: boolean; id: any; userIdId: string; score: number }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.setInlineGameScore(holder as any, accountId, params.editMessage, params.force, params.id, params.userIdId, params.score)
  },

  async setShareThemeRaw(accountId: string, params: { peerId: string; theme?: any }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.setShareTheme(holder as any, accountId, params.peerId, params.theme)
  },

  async setTypingRaw(accountId: string, params: { peerId: string; topMsgId?: number; action?: any }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.setTyping(holder as any, accountId, params.peerId, params.topMsgId, params.action)
  },

  async startBotRaw(accountId: string, params: { botId: string; peerId?: string; randomId?: bigint | number | Long | string; startParam?: string }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.startBot(holder as any, accountId, params.botId, params.peerId, params.randomId, params.startParam)
  },

  async startHistoryImportRaw(accountId: string, params: { peerId: string; importId: bigint | number | Long | string }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.startHistoryImport(holder as any, accountId, params.peerId, params.importId)
  },

  async summarizeTextRaw(accountId: string, params: { peerId: string; id: number; toLang?: string; tone?: string }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.summarizeText(holder as any, accountId, params.peerId, params.id, params.toLang, params.tone)
  },

  async toggleBotInAttachMenuRaw(accountId: string, params: { writeAllowed?: boolean; botId: string; enabled: boolean }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.toggleBotInAttachMenu(holder as any, accountId, params.writeAllowed, params.botId, params.enabled)
  },

  async toggleDialogFilterTagsRaw(accountId: string, params: { enabled: boolean }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.toggleDialogFilterTags(holder as any, params.enabled)
  },

  async toggleDialogPinRaw(accountId: string, params: { pinned?: boolean; peerId?: string; peer?: any }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.toggleDialogPin(holder as any, accountId, params.pinned, params.peerId, params.peer)
  },
} satisfies ThisType<ManagerContext>
