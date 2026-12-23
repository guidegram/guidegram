import { TwoFactorStatus } from '../types'
import { Logger } from '../logger'
import { ManagerContext } from './managerContext'

export const accountSecurityFacadesPart1Methods = {
  async getTwoFactorStatus(accountId: string): Promise<TwoFactorStatus | null> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null

    try {
      const res: any = await holder.client.call({ _: 'account.getPassword' })
      return {
        hasPassword: res.hasPassword || false,
        hasRecovery: res.hasRecovery || false,
        hint: res.hint,
        emailPattern: res.emailUnconfirmedPattern,
      }
    } catch (_) {
      return null
    }
  },

  async accountResetPassword(accountId: string): Promise<{ status: 'ok' | 'wait' | 'failed'; retryDate?: number; untilDate?: number; error?: string }> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)

    try {
      const res: any = await holder.client.call({ _: 'account.resetPassword' })
      if (res?._ === 'account.resetPasswordOk') {
        return { status: 'ok' }
      } else if (res?._ === 'account.resetPasswordRequestedWait') {
        return { status: 'wait', untilDate: res.untilDate }
      } else if (res?._ === 'account.resetPasswordFailedWait') {
        return { status: 'failed', retryDate: res.retryDate }
      }
      return { status: 'ok' }
    } catch (err: any) {
      Logger.warn('[AccountManager] account.resetPassword error:', err)
      return { status: 'failed', error: err?.message || String(err) }
    }
  },

  async accountDeclinePasswordReset(accountId: string): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false

    try {
      const res = await holder.client.call({ _: 'account.declinePasswordReset' })
      return Boolean(res)
    } catch (err) {
      Logger.warn('[AccountManager] account.declinePasswordReset error:', err)
      return false
    }
  },

  async clearRecentEmojiStatuses(accountId: string): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false

    try {
      const res = await holder.client.call({ _: 'account.clearRecentEmojiStatuses' })
      return Boolean(res)
    } catch (err) {
      Logger.warn('[AccountManager] account.clearRecentEmojiStatuses error:', err)
      return false
    }
  },

  async deleteAutoSaveExceptions(accountId: string): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false

    try {
      const res = await holder.client.call({ _: 'account.deleteAutoSaveExceptions' })
      return Boolean(res)
    } catch (err) {
      Logger.warn('[AccountManager] account.deleteAutoSaveExceptions error:', err)
      return false
    }
  },

  async createTheme(accountId: string, params: { slug: string; title: string; settings?: any }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error('Telegram client is not connected.')

    try {
      const res = await holder.client.call({
        _: 'account.createTheme',
        slug: params.slug,
        title: params.title,
        settings: params.settings,
      })
      return res
    } catch (err) {
      Logger.warn('[AccountManager] account.createTheme error:', err)
      throw err
    }
  },

  async deletePasskey(accountId: string, id: string): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false

    try {
      const res = await holder.client.call({
        _: 'account.deletePasskey',
        id,
      })
      return Boolean(res)
    } catch (err) {
      Logger.warn('[AccountManager] account.deletePasskey error:', err)
      return false
    }
  },

  async deleteWebBrowserSettingsExceptions(accountId: string): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false

    try {
      await holder.client.call({
        _: 'account.deleteWebBrowserSettingsExceptions',
      })
      return true
    } catch (err) {
      Logger.warn('[AccountManager] account.deleteWebBrowserSettingsExceptions error:', err)
      return false
    }
  },

  async disablePeerConnectedBot(accountId: string, peerId: string): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false

    try {
      // Resolve peer or construct InputPeer
      const peerInt = parseInt(peerId, 10)
      const inputPeer: any = isNaN(peerInt)
        ? { _: 'inputPeerEmpty' }
        : peerInt > 0
          ? { _: 'inputPeerUser', userId: peerInt, accessHash: 0n }
          : { _: 'inputPeerChat', chatId: -peerInt }

      const res = await holder.client.call({
        _: 'account.disablePeerConnectedBot',
        peer: inputPeer,
      })
      return Boolean(res)
    } catch (err) {
      Logger.warn('[AccountManager] account.disablePeerConnectedBot error:', err)
      return false
    }
  },

  async finishTakeoutSession(accountId: string, success: boolean = true): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false

    try {
      const res = await holder.client.call({
        _: 'account.finishTakeoutSession',
        success: success ? true : undefined,
      } as any)
      return Boolean(res)
    } catch (err) {
      Logger.warn('[AccountManager] account.finishTakeoutSession error:', err)
      return false
    }
  },

  async getAccountTTL(accountId: string): Promise<number> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return 180

    try {
      const res: any = await holder.client.call({ _: 'account.getAccountTTL' })
      return res?.days || 180
    } catch (err) {
      Logger.warn('[AccountManager] account.getAccountTTL error:', err)
      return 180
    }
  },

  async setAccountTTL(accountId: string, days: number): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false

    try {
      const res = await holder.client.call({
        _: 'account.setAccountTTL',
        ttl: {
          _: 'accountDaysTTL',
          days,
        },
      } as any)
      return Boolean(res)
    } catch (err) {
      Logger.warn('[AccountManager] account.setAccountTTL error:', err)
      return false
    }
  },

  async getAutoSaveSettings(accountId: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null

    try {
      return await holder.client.call({ _: 'account.getAutoSaveSettings' })
    } catch (err) {
      Logger.warn('[AccountManager] account.getAutoSaveSettings error:', err)
      return null
    }
  },

  async getAuthorizations(accountId: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return { authorizations: [] }

    try {
      return await holder.client.call({ _: 'account.getAuthorizations' })
    } catch (err) {
      Logger.warn('[AccountManager] account.getAuthorizations error:', err)
      return { authorizations: [] }
    }
  },

  async getAuthorizationForm(accountId: string, botId: string | number, scope: string, publicKey: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null

    try {
      return await holder.client.call({
        _: 'account.getAuthorizationForm',
        botId: BigInt(botId),
        scope,
        publicKey,
      } as any)
    } catch (err) {
      Logger.warn('[AccountManager] account.getAuthorizationForm error:', err)
      return null
    }
  },
} satisfies ThisType<ManagerContext>
