import { Logger } from '../logger'
import { BusinessChatLink } from '../types'
import { ManagerContext } from './managerContext'

export const businessMessagesLinksMethods = {
  async updateBusinessGreetingMessage(
    accountId: string,
    greeting: { shortcutId: number; noActivityDays?: number } | null
  ): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false

    try {
      await holder.client.call({
        _: 'account.updateBusinessGreetingMessage',
        message: greeting
          ? {
              _: 'inputBusinessGreetingMessage',
              shortcutId: Number(greeting.shortcutId),
              noActivityDays: greeting.noActivityDays || 7,
              recipients: {
                _: 'inputBusinessRecipients',
                existingChats: false,
                newChats: true,
                contacts: false,
                nonContacts: true,
              },
            }
          : undefined,
      } as any)
      return true
    } catch (err) {
      Logger.error('[AccountManager] updateBusinessGreetingMessage error:', err)
      return false
    }
  },

  async updateBusinessAwayMessage(
    accountId: string,
    away: { shortcutId: number; offlineOnly?: boolean; schedule?: string } | null
  ): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false

    try {
      await holder.client.call({
        _: 'account.updateBusinessAwayMessage',
        message: away
          ? {
              _: 'inputBusinessAwayMessage',
              shortcutId: Number(away.shortcutId),
              offlineOnly: Boolean(away.offlineOnly),
              schedule: {
                _: away.schedule === 'outsideHours' ? 'businessAwayMessageScheduleOutsideWorkHours' : 'businessAwayMessageScheduleAlways',
              },
              recipients: {
                _: 'inputBusinessRecipients',
                existingChats: true,
                newChats: true,
                contacts: true,
                nonContacts: true,
              },
            }
          : undefined,
      } as any)
      return true
    } catch (err) {
      Logger.error('[AccountManager] updateBusinessAwayMessage error:', err)
      return false
    }
  },

  async createBusinessChatLink(
    accountId: string,
    link: { message: string; title?: string }
  ): Promise<BusinessChatLink> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)

    try {
      const res: any = await holder.client.call({
        _: 'account.createBusinessChatLink',
        link: {
          _: 'inputBusinessChatLink',
          message: link.message,
          title: link.title || undefined,
        },
      })

      let slug = ''
      if (typeof res.link === 'string') {
        const parts = res.link.split('/')
        slug = parts[parts.length - 1] || ''
      }

      return {
        link: res.link,
        message: res.message || '',
        title: res.title,
        views: res.views || 0,
        slug,
      }
    } catch (err) {
      Logger.error('[AccountManager] createBusinessChatLink error:', err)
      throw err
    }
  },

  async deleteBusinessChatLink(accountId: string, slug: string): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false

    try {
      await holder.client.call({
        _: 'account.deleteBusinessChatLink',
        slug,
      })
      return true
    } catch (err) {
      Logger.error('[AccountManager] deleteBusinessChatLink error:', err)
      return false
    }
  },

  async editBusinessChatLink(
    accountId: string,
    slug: string,
    link: { message: string; title?: string }
  ): Promise<BusinessChatLink> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)

    try {
      const res: any = await holder.client.call({
        _: 'account.editBusinessChatLink',
        slug,
        link: {
          _: 'inputBusinessChatLink',
          message: link.message,
          title: link.title || undefined,
        },
      })

      return {
        link: res.link,
        message: res.message || '',
        title: res.title,
        views: res.views || 0,
        slug,
      }
    } catch (err) {
      Logger.error('[AccountManager] editBusinessChatLink error:', err)
      throw err
    }
  },
} satisfies ThisType<ManagerContext>
