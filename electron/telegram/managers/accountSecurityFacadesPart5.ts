import { ManagerContext } from './managerContext'

export const accountSecurityFacadesPart5Methods = {
  async updateTheme(
    accountId: string,
    format?: string,
    theme?: any,
    slug?: string,
    title?: string,
    document?: any,
    settings?: any
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.securityService.updateTheme(holder as any, format, theme, slug, title, document, settings)
  },

  async updateAccountUsername(accountId: string, username?: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.securityService.updateUsername(holder as any, username)
  },

  async updateWebBrowserSettings(
    accountId: string,
    openExternalBrowser?: boolean,
    displayCloseButton?: boolean
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.securityService.updateWebBrowserSettings(holder as any, openExternalBrowser, displayCloseButton)
  },

  async uploadTheme(
    accountId: string,
    file?: any,
    thumb?: any,
    fileName?: string,
    mimeType?: string
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.securityService.uploadTheme(holder as any, file, thumb, fileName, mimeType)
  },

  async uploadWallPaper(
    accountId: string,
    forChat?: boolean,
    file?: any,
    mimeType?: string,
    settings?: any
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.securityService.uploadWallPaper(holder as any, forChat, file, mimeType, settings)
  },

  async verifyEmail(accountId: string, purpose?: any, verification?: any): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.securityService.verifyEmail(holder as any, purpose, verification)
  },

  async verifyPhone(accountId: string, phoneNumber?: string, phoneCodeHash?: string, phoneCode?: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.securityService.verifyPhone(holder as any, phoneNumber, phoneCodeHash, phoneCode)
  },

  async getUserSavedMusic(
    accountId: string,
    userId: string,
    offset: number = 0,
    limit: number = 50,
    hash: bigint | number = 0n
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.contactsService.getSavedMusic(holder as any, accountId, userId, offset, limit, hash ? BigInt(hash) : 0n)
  },

  async getUserSavedMusicByID(accountId: string, userId: string, id: any[]): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return []
    return this.contactsService.getSavedMusicByID(holder as any, accountId, userId, id)
  },

  async getUsers(accountId: string, userIds: string[]): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return []
    return this.contactsService.getUsers(holder as any, accountId, userIds)
  },

  async setSecureValueErrors(accountId: string, userId: string, errors: any[]): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.contactsService.setSecureValueErrors(holder as any, accountId, userId, errors)
  },

  async suggestBirthday(
    accountId: string,
    userId: string,
    day: number,
    month: number,
    year?: number
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.contactsService.suggestBirthday(holder as any, accountId, userId, day, month, year)
  },

  async acceptContact(accountId: string, userId: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.contactsService.acceptContact(holder as any, accountId, userId)
  },

  async blockContact(accountId: string, peerId: string, myStoriesFrom = false): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.contactsService.block(holder as any, accountId, peerId, myStoriesFrom)
  },

  async blockFromReplies(
    accountId: string,
    msgId: number,
    deleteMessage = false,
    deleteHistory = false,
    reportSpam = false
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.contactsService.blockFromReplies(
      holder as any,
      msgId,
      deleteMessage,
      deleteHistory,
      reportSpam
    )
  },

  async deleteByPhones(accountId: string, phones: string[]): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.contactsService.deleteByPhones(holder as any, phones)
  },

  async deleteContacts(accountId: string, userIds: string[]): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.contactsService.deleteContacts(holder as any, accountId, userIds)
  },

  async editCloseFriends(accountId: string, userIds: (string | number)[]): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.contactsService.editCloseFriends(holder as any, userIds)
  },

  async exportContactToken(accountId: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.contactsService.exportContactToken(holder as any)
  },

  async exportNoPaidMessagesToken(accountId: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.contactsService.exportNoPaidMessagesToken(holder as any)
  },

  async getContactIDs(accountId: string, hash: bigint | number = 0n): Promise<number[]> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return []
    return this.contactsService.getContactIDs(holder as any, hash ? BigInt(hash) : 0n)
  },

  async getLocated(
    accountId: string,
    lat: number,
    long: number,
    background = false,
    selfExpires?: number
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.contactsService.getLocated(holder as any, lat, long, undefined, background, selfExpires)
  },

  async getSavedContacts(accountId: string): Promise<any[]> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return []
    return this.contactsService.getSaved(holder as any)
  },

  async getSponsoredPeers(accountId: string, query = ''): Promise<any[]> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return []
    return this.contactsService.getSponsoredPeers(holder as any, query)
  },

  async getContactStatuses(accountId: string): Promise<any[]> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return []
    return this.contactsService.getStatuses(holder as any)
  },

  async importContactToken(accountId: string, token: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.contactsService.importContactToken(holder as any, token)
  },

  async importNoPaidMessagesToken(accountId: string, userId: any, token: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.contactsService.importNoPaidMessagesToken(holder as any, accountId, String(userId), token)
  },

  async resetSavedContacts(accountId: string): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.contactsService.resetSaved(holder as any)
  },

  async resetTopPeerRating(accountId: string, category: string, peerId: any): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.contactsService.resetTopPeerRating(holder as any, accountId, category, String(peerId))
  },

  async resolvePhone(accountId: string, phone: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.contactsService.resolvePhone(holder as any, phone)
  },

  async resolveUsername(accountId: string, username: string, referer?: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.contactsService.resolveUsername(holder as any, username, referer)
  },
} satisfies ThisType<ManagerContext>
