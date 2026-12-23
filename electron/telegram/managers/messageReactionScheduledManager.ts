import { Long } from '@mtcute/core'
import { Logger } from '../logger'
import { toLong } from '../helpers/peerHelpers'
import { ScheduledMessageItem } from '../types'
import { ManagerContext } from './managerContext'

export const messageReactionScheduledMethods = {
  async getScheduledMessages(accountId: string, chatId: string): Promise<ScheduledMessageItem[]> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)

    try {
      const inputPeer = await this.resolveInputPeer(accountId, chatId)
      const res: any = await holder.client.call({
        _: 'messages.getScheduledHistory',
        peer: inputPeer,
        hash: Long.ZERO,
      })

      return (res.messages || []).map((m: any) => ({
        id: m.id,
        text: m.message,
        date: m.date,
        scheduledDate: m.date === 0x7ffffffe ? 0x7ffffffe * 1000 : m.date * 1000,
        isOutgoing: Boolean(m.out),
        isWhenOnline: m.date === 0x7ffffffe,
        replyToMsgId: m.replyTo?.replyToMsgId,
      }))
    } catch (err: any) {
      Logger.warn(`[AccountManager] getScheduledMessages error for chat ${chatId}:`, err?.message || err)
      return []
    }
  },

  async sendScheduledMessageNow(accountId: string, chatId: string, messageId: number): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)

    try {
      const inputPeer = await this.resolveInputPeer(accountId, chatId)
      await holder.client.call({
        _: 'messages.sendScheduledMessages',
        peer: inputPeer,
        id: [messageId],
      })
      return true
    } catch (err: any) {
      Logger.warn(`[AccountManager] sendScheduledMessageNow error for chat ${chatId}, msg ${messageId}:`, err?.message || err)
      return false
    }
  },

  async deleteScheduledMessages(accountId: string, chatId: string, messageIds: number[]): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)

    try {
      const inputPeer = await this.resolveInputPeer(accountId, chatId)
      await holder.client.call({
        _: 'messages.deleteScheduledMessages',
        peer: inputPeer,
        id: messageIds,
      })
      return true
    } catch (err: any) {
      Logger.warn(`[AccountManager] deleteScheduledMessages error for chat ${chatId}:`, err?.message || err)
      return false
    }
  },

  async sendReaction(
    accountId: string,
    chatId: string,
    messageId: number,
    reaction?: string | { emoji?: string; customEmojiId?: string } | Array<string | { emoji?: string; customEmojiId?: string }>,
    options?: { big?: boolean; addToRecent?: boolean }
  ): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)

    try {
      const inputPeer = await this.resolveInputPeer(accountId, chatId)
      const reactionItems: any[] = []

      const rawList = Array.isArray(reaction) ? reaction : reaction ? [reaction] : []
      for (const item of rawList) {
        if (typeof item === 'string') {
          if (item.trim()) reactionItems.push({ _: 'reactionEmoji', emoticon: item.trim() })
        } else if (item && typeof item === 'object') {
          if (item.customEmojiId) {
            reactionItems.push({ _: 'reactionCustomEmoji', documentId: toLong(item.customEmojiId) })
          } else if (item.emoji) {
            reactionItems.push({ _: 'reactionEmoji', emoticon: item.emoji.trim() })
          }
        }
      }

      await holder.client.call({
        _: 'messages.sendReaction',
        peer: inputPeer,
        msgId: messageId,
        reaction: reactionItems,
        big: Boolean(options?.big),
        addToRecent: options?.addToRecent !== undefined ? Boolean(options.addToRecent) : true,
      } as any)
      return true
    } catch (err: any) {
      Logger.warn('[AccountManager] sendReaction error:', err?.message || err)
      return false
    }
  },

  async getMessageReactionsList(
    accountId: string,
    chatId: string,
    messageId: number,
    options?: { reaction?: string | { emoji?: string; customEmojiId?: string }; offset?: string; limit?: number }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)

    try {
      const inputPeer = await this.resolveInputPeer(accountId, chatId)
      let reactionObj: any = undefined
      if (typeof options?.reaction === 'string' && options.reaction.trim()) {
        reactionObj = { _: 'reactionEmoji', emoticon: options.reaction.trim() }
      } else if (options?.reaction && typeof options.reaction === 'object') {
        if (options.reaction.customEmojiId) {
          reactionObj = { _: 'reactionCustomEmoji', documentId: toLong(options.reaction.customEmojiId) }
        } else if (options.reaction.emoji) {
          reactionObj = { _: 'reactionEmoji', emoticon: options.reaction.emoji.trim() }
        }
      }

      return await holder.client.call({
        _: 'messages.getMessageReactionsList',
        peer: inputPeer,
        id: messageId,
        reaction: reactionObj,
        offset: options?.offset || '',
        limit: options?.limit || 50,
      } as any)
    } catch (err: any) {
      Logger.warn('[AccountManager] getMessageReactionsList error:', err?.message || err)
      return { _: 'messages.messageReactionsList', count: 0, reactions: [], users: [] }
    }
  },

  async getAvailableReactions(accountId: string, hash = 0): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)

    try {
      return await holder.client.call({
        _: 'messages.getAvailableReactions',
        hash: hash || 0,
      } as any)
    } catch (err: any) {
      Logger.warn('[AccountManager] getAvailableReactions error:', err?.message || err)
      return { _: 'messages.availableReactionsNotModified' }
    }
  },

  async sendPaidReaction(
    accountId: string,
    chatId: string,
    messageId: number,
    count = 1,
    isPrivate?: boolean
  ): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)

    try {
      const inputPeer = await this.resolveInputPeer(accountId, chatId)
      await holder.client.call({
        _: 'messages.sendPaidReaction',
        peer: inputPeer,
        msgId: messageId,
        count: Math.max(1, count),
        randomId: toLong(Math.floor(Math.random() * 10000000000)),
        private: isPrivate ? { _: 'paidReactionPrivacyAnonymous' } : { _: 'paidReactionPrivacyDefault' },
      })
      return true
    } catch (err: any) {
      Logger.warn('[AccountManager] sendPaidReaction error:', err)
      return false
    }
  },

  async togglePaidReactionPrivacy(
    accountId: string,
    chatId: string,
    messageId: number,
    isPrivate = false
  ): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    try {
      const inputPeer = await this.resolveInputPeer(accountId, chatId)
      const priv = isPrivate ? { _: 'paidReactionPrivacyAnonymous' } : { _: 'paidReactionPrivacyDefault' }
      await holder.client.call({
        _: 'messages.togglePaidReactionPrivacy',
        peer: inputPeer,
        msgId: messageId,
        private: priv,
      } as any)
      return true
    } catch (err) {
      Logger.warn('[AccountManager] togglePaidReactionPrivacy error:', err)
      return false
    }
  },

  async sendPaidMedia(
    accountId: string,
    chatId: string,
    starsAmount: number,
    media: any[] = [],
    caption = '',
    payload = ''
  ): Promise<{ success: boolean; result?: any; error?: string }> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)

    try {
      const inputPeer = await this.resolveInputPeer(accountId, chatId)
      const inputPaidMedia: any = {
        _: 'inputMediaPaidMedia',
        starsAmount: toLong(starsAmount),
        extendedMedia: media || [],
        payload: payload || undefined,
      }

      const randomId = toLong(Math.floor(Math.random() * 10000000000))
      const res: any = await holder.client.call({
        _: 'messages.sendMedia',
        peer: inputPeer,
        media: inputPaidMedia,
        message: caption || '',
        randomId,
      } as any)

      return { success: true, result: res }
    } catch (err: any) {
      Logger.error('[AccountManager] sendPaidMedia error:', err?.message || err)
      return { success: false, error: err?.message || String(err) }
    }
  },
} satisfies ThisType<ManagerContext>
