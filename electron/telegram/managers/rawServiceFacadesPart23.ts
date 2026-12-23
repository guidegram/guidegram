import { ManagerContext } from './managerContext'

export const rawServiceFacadesPart23Methods = {
  async communitiesToggleParticipantBannedRaw(
    accountId: string,
    params: { unban?: boolean; community?: any; participantId?: string }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.communities_toggleParticipantBanned(
      holder as any,
      accountId,
      params?.unban,
      params?.community,
      params?.participantId
    )
  },

  async communitiesTogglePeerLinkRaw(
    accountId: string,
    params: { visible?: boolean; hidden?: boolean; deleted?: boolean; community?: any; peerId?: string }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.communities_togglePeerLink(
      holder as any,
      accountId,
      params?.visible,
      params?.hidden,
      params?.deleted,
      params?.community,
      params?.peerId
    )
  },

  async communitiesTogglePeerLinkRequestApprovalRaw(
    accountId: string,
    params: { reject?: boolean; community?: any; peerId?: string }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.communities_togglePeerLinkRequestApproval(
      holder as any,
      accountId,
      params?.reject,
      params?.community,
      params?.peerId
    )
  },

  async ephemeralSendMessageRaw(
    accountId: string,
    params: {
      invertMedia?: boolean
      welcome?: boolean
      anchor?: boolean
      noforwards?: boolean
      peerId?: string
      receiverIdId?: string
      queryId?: bigint | number
      message?: string
      entities?: any
      media?: any
      replyMarkup?: any
      richMessage?: any
      randomId?: bigint | number
      replyTo?: any
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.ephemeral_sendMessage(
      holder as any,
      accountId,
      params?.invertMedia,
      params?.welcome,
      params?.anchor,
      params?.noforwards,
      params?.peerId,
      params?.receiverIdId,
      params?.queryId,
      params?.message,
      params?.entities,
      params?.media,
      params?.replyMarkup,
      params?.richMessage,
      params?.randomId,
      params?.replyTo
    )
  },

  async ephemeralDeleteMessageRaw(
    accountId: string,
    params: { peerId?: string; receiverIdId?: string; id?: number }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.ephemeral_deleteMessage(
      holder as any,
      accountId,
      params?.peerId,
      params?.receiverIdId,
      params?.id
    )
  },

  async ephemeralReportMessageRaw(
    accountId: string,
    params: { peerId?: string; id?: number; option?: any; message?: string }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.ephemeral_reportMessage(
      holder as any,
      accountId,
      params?.peerId,
      params?.id,
      params?.option,
      params?.message
    )
  },

  async ephemeralGetCallbackAnswerRaw(
    accountId: string,
    params: { peerId?: string; id?: number; data?: any }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.ephemeral_getCallbackAnswer(
      holder as any,
      accountId,
      params?.peerId,
      params?.id,
      params?.data
    )
  },

  async ephemeralEditMessageRaw(
    accountId: string,
    params: {
      invertMedia?: boolean
      welcome?: boolean
      peerId?: string
      receiverIdId?: string
      id?: number
      message?: string
      media?: any
      entities?: any
      replyMarkup?: any
      richMessage?: any
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.ephemeral_editMessage(
      holder as any,
      accountId,
      params?.invertMedia,
      params?.welcome,
      params?.peerId,
      params?.receiverIdId,
      params?.id,
      params?.message,
      params?.media,
      params?.entities,
      params?.replyMarkup,
      params?.richMessage
    )
  },

  async ephemeralDeleteWelcomeMessageRaw(
    accountId: string,
    params: { peerId?: string; id?: number }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.ephemeral_deleteWelcomeMessage(
      holder as any,
      accountId,
      params?.peerId,
      params?.id
    )
  },

  async ephemeralDeleteAllWelcomeMessagesRaw(
    accountId: string,
    params: { peerId?: string }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.ephemeral_deleteAllWelcomeMessages(
      holder as any,
      accountId,
      params?.peerId
    )
  },

  async ephemeralGetWelcomeMessagesRaw(
    accountId: string,
    params: { peerId?: string; hash?: bigint | number }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.ephemeral_getWelcomeMessages(
      holder as any,
      accountId,
      params?.peerId,
      params?.hash
    )
  },

  async toncenterPerformApiRequestRaw(accountId: string, params: any = {}): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.toncenter_performApiRequest(holder as any, params)
  },

  async toncenterGetStreamingUrlRaw(accountId: string, params: any = {}): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.toncenter_getStreamingUrl(holder as any, params)
  },

  async walletDisableBackupRaw(accountId: string, params: any = {}): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.wallet_disableBackup(holder as any, params)
  },

  async walletEnableBackupRaw(accountId: string, params: any = {}): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.wallet_enableBackup(holder as any, params)
  },

  async walletExportSecretPhraseRaw(accountId: string, params: any = {}): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.wallet_exportSecretPhrase(holder as any, params)
  },
} satisfies ThisType<ManagerContext>
