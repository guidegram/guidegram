import { toLong } from '../helpers/peerHelpers'
import { ManagerContext } from './managerContext'

export const accountSecurityFacadesPart4Methods = {
  async reportProfilePhoto(accountId: string, peerId?: string, photoId?: any, reason?: any, message?: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.securityService.reportProfilePhoto(holder as any, accountId, peerId, photoId, reason, message)
  },

  async resendPasswordEmail(accountId: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.securityService.resendPasswordEmail(holder as any)
  },

  async resetAuthorization(accountId: string, hash: string | bigint | number): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.securityService.resetAuthorization(holder as any, toLong(hash) as any)
  },

  async resetNotifySettings(accountId: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.securityService.resetNotifySettings(holder as any)
  },

  async resetPassword(accountId: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.securityService.resetPassword(holder as any)
  },

  async resetWallPapers(accountId: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.securityService.resetWallPapers(holder as any)
  },

  async resetWebAuthorization(accountId: string, hash: string | bigint | number): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.securityService.resetWebAuthorization(holder as any, toLong(hash) as any)
  },

  async resetWebAuthorizations(accountId: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.securityService.resetWebAuthorizations(holder as any)
  },

  async resolveBusinessChatLink(accountId: string, slug?: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.securityService.resolveBusinessChatLink(holder as any, slug)
  },

  async saveAutoSaveSettings(
    accountId: string,
    users?: boolean,
    chats?: boolean,
    broadcasts?: boolean,
    peerId?: string,
    settings?: any
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.securityService.saveAutoSaveSettings(holder as any, accountId, users, chats, broadcasts, peerId, settings)
  },

  async saveMusic(accountId: string, unsave?: boolean, id?: any, afterId?: any): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.securityService.saveMusic(holder as any, unsave, id, afterId)
  },

  async saveTheme(accountId: string, theme?: any, unsave?: boolean): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.securityService.saveTheme(holder as any, theme, unsave)
  },

  async saveWallPaper(accountId: string, wallpaper?: any, unsave?: boolean, settings?: any): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.securityService.saveWallPaper(holder as any, wallpaper, unsave, settings)
  },

  async sendChangePhoneCode(accountId: string, phoneNumber?: string, settings?: any): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.securityService.sendChangePhoneCode(holder as any, phoneNumber, settings)
  },

  async sendConfirmPhoneCode(accountId: string, hash?: string, settings?: any): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.securityService.sendConfirmPhoneCode(holder as any, hash, settings)
  },

  async sendVerifyEmailCode(accountId: string, purpose?: any, email?: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.securityService.sendVerifyEmailCode(holder as any, purpose, email)
  },

  async sendVerifyPhoneCode(accountId: string, phoneNumber?: string, settings?: any): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.securityService.sendVerifyPhoneCode(holder as any, phoneNumber, settings)
  },

  async setAuthorizationTTL(accountId: string, authorizationTtlDays?: number): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.securityService.setAuthorizationTTL(holder as any, authorizationTtlDays)
  },

  async setContactSignUpNotification(accountId: string, silent?: boolean): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.securityService.setContactSignUpNotification(holder as any, silent)
  },

  async setContentSettings(accountId: string, sensitiveEnabled?: boolean): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.securityService.setContentSettings(holder as any, sensitiveEnabled)
  },

  async setGlobalPrivacySettings(accountId: string, settings?: any): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.securityService.setGlobalPrivacySettings(holder as any, settings)
  },

  async setMainProfileTab(accountId: string, tab?: any): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.securityService.setMainProfileTab(holder as any, tab)
  },

  async setPrivacy(accountId: string, key?: any, rules?: any): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.securityService.setPrivacy(holder as any, key, rules)
  },

  async setReactionsNotifySettings(accountId: string, settings?: any): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.securityService.setReactionsNotifySettings(holder as any, settings)
  },

  async toggleConnectedBotPaused(accountId: string, peerId?: string, paused?: boolean): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.securityService.toggleConnectedBotPaused(holder as any, accountId, peerId, paused)
  },

  async toggleNoPaidMessagesException(
    accountId: string,
    refundCharged?: boolean,
    requirePayment?: boolean,
    parentPeerId?: string,
    userIdId?: string
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.securityService.toggleNoPaidMessagesException(holder as any, accountId, refundCharged, requirePayment, parentPeerId, userIdId)
  },

  async toggleAccountUsername(accountId: string, username?: string, active?: boolean): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.securityService.toggleUsername(holder as any, username, active)
  },

  async toggleWebBrowserSettingsException(
    accountId: string,
    deleteException?: boolean,
    openExternalBrowser?: boolean,
    url?: string
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.securityService.toggleWebBrowserSettingsException(holder as any, deleteException, openExternalBrowser, url)
  },

  async unregisterDevice(accountId: string, tokenType?: number, token?: string, otherUids?: bigint | number): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.securityService.unregisterDevice(holder as any, tokenType, token, otherUids)
  },

  async updateBirthday(accountId: string, birthday?: any): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.securityService.updateBirthday(holder as any, birthday)
  },

  async updateAccountColor(accountId: string, forProfile?: boolean, color?: any): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.securityService.updateColor(holder as any, forProfile, color)
  },

  async updateConnectedBot(
    accountId: string,
    deleted?: boolean,
    rights?: any,
    botId?: string,
    recipients?: any
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.securityService.updateConnectedBot(holder as any, accountId, deleted, rights, botId, recipients)
  },

  async updateDeviceLocked(accountId: string, period?: number): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.securityService.updateDeviceLocked(holder as any, period)
  },

  async updatePasswordSettings(accountId: string, password?: any, newSettings?: any): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.securityService.updatePasswordSettings(holder as any, password, newSettings)
  },

  async updateProfile(accountId: string, firstName?: string, lastName?: string, about?: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.securityService.updateProfile(holder as any, firstName, lastName, about)
  },

  async updateStatus(accountId: string, offline?: boolean): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.securityService.updateStatus(holder as any, offline)
  },
} satisfies ThisType<ManagerContext>
