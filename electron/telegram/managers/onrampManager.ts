import { Logger } from '../logger'
import { ManagerContext } from './managerContext'

export const onrampMethods = {
  async getOnrampProviders(accountId: string, cryptoCurrency?: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return []
    try {
      return await holder.client.call({
        _: 'payments.getOnrampProviders',
        cryptoCurrency: cryptoCurrency || undefined,
      } as any)
    } catch (err) {
      Logger.warn('[AccountManager] getOnrampProviders error:', err)
      return []
    }
  },

  async getOnrampBaseCurrencies(accountId: string, provider: string, cryptoCurrency: string): Promise<string[]> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return []
    try {
      const res: any = await holder.client.call({
        _: 'payments.getOnrampBaseCurrencies',
        provider,
        cryptoCurrency,
      } as any)
      return Array.isArray(res) ? res : []
    } catch (err) {
      Logger.warn('[AccountManager] getOnrampBaseCurrencies error:', err)
      return []
    }
  },

  async getOnrampAvailability(
    accountId: string,
    provider: string,
    cryptoCurrency: string,
    baseCurrency?: string
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    try {
      return await holder.client.call({
        _: 'payments.getOnrampAvailability',
        provider,
        cryptoCurrency,
        baseCurrency: baseCurrency || undefined,
      } as any)
    } catch (err) {
      Logger.warn('[AccountManager] getOnrampAvailability error:', err)
      return null
    }
  },

  async getOnrampLimits(
    accountId: string,
    provider: string,
    cryptoCurrency: string,
    baseCurrency: string,
    paymentMethod?: string
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    try {
      return await holder.client.call({
        _: 'payments.getOnrampLimits',
        provider,
        cryptoCurrency,
        baseCurrency,
        paymentMethod: paymentMethod || undefined,
      } as any)
    } catch (err) {
      Logger.warn('[AccountManager] getOnrampLimits error:', err)
      return null
    }
  },

  async getOnrampQuote(
    accountId: string,
    provider: string,
    cryptoCurrency: string,
    baseCurrency: string,
    baseAmount?: string,
    cryptoAmount?: string,
    paymentMethod?: string
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    try {
      return await holder.client.call({
        _: 'payments.getOnrampQuote',
        provider,
        cryptoCurrency,
        baseCurrency,
        baseAmount: baseAmount || undefined,
        cryptoAmount: cryptoAmount || undefined,
        paymentMethod: paymentMethod || undefined,
      } as any)
    } catch (err) {
      Logger.warn('[AccountManager] getOnrampQuote error:', err)
      return null
    }
  },

  async createOnrampSession(
    accountId: string,
    provider: string,
    cryptoCurrency: string,
    address: string,
    options?: {
      paymentMethod?: string
      baseCurrency?: string
      baseAmount?: string
      cryptoAmount?: string
      memo?: string
      theme?: string
      successReturnUrl?: string
      failReturnUrl?: string
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    try {
      return await holder.client.call({
        _: 'payments.createOnrampSession',
        provider,
        cryptoCurrency,
        address,
        paymentMethod: options?.paymentMethod || undefined,
        baseCurrency: options?.baseCurrency || undefined,
        baseAmount: options?.baseAmount || undefined,
        cryptoAmount: options?.cryptoAmount || undefined,
        memo: options?.memo || undefined,
        theme: options?.theme || undefined,
        successReturnUrl: options?.successReturnUrl || undefined,
        failReturnUrl: options?.failReturnUrl || undefined,
      } as any)
    } catch (err) {
      Logger.warn('[AccountManager] createOnrampSession error:', err)
      return null
    }
  },
} satisfies ThisType<ManagerContext>
