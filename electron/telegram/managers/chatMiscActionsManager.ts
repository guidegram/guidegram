import { Logger } from '../logger'
import { QuickReplyShortcutItem } from '../types'
import { Long } from '@mtcute/core'
import { ManagerContext } from './managerContext'

export const chatMiscActionsMethods = {
  async setHistoryTTL(
    accountId: string,
    peerId: string,
    period: number
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)
    try {
      const inputPeer = await this.resolveInputPeer(accountId, peerId)
      const res: any = await holder.client.call({
        _: 'messages.setHistoryTTL',
        peer: inputPeer,
        period: Number(period),
      } as any)
      return res
    } catch (err: any) {
      Logger.warn('[AccountManager] setHistoryTTL error:', err?.message || err)
      throw err
    }
  },

  async getDefaultHistoryTTL(accountId: string): Promise<{ period: number } | null> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    try {
      const res: any = await holder.client.call({
        _: 'messages.getDefaultHistoryTTL',
      } as any)
      return { period: res?.period || 0 }
    } catch (err: any) {
      Logger.warn('[AccountManager] getDefaultHistoryTTL error:', err?.message || err)
      return null
    }
  },

  async setDefaultHistoryTTL(accountId: string, period: number): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)
    try {
      const res: any = await holder.client.call({
        _: 'messages.setDefaultHistoryTTL',
        period: Number(period),
      } as any)
      return Boolean(res)
    } catch (err: any) {
      Logger.warn('[AccountManager] setDefaultHistoryTTL error:', err?.message || err)
      throw err
    }
  },

  async transcribeAudio(
    accountId: string,
    chatId: string,
    messageId: number
  ): Promise<{
    text: string
    transcriptionId?: string
    isPending?: boolean
    trialRemainsNum?: number
  } | null> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)
    try {
      const inputPeer = await this.resolveInputPeer(accountId, chatId)
      const res: any = await holder.client.call({
        _: 'messages.transcribeAudio',
        peer: inputPeer,
        msgId: Number(messageId),
      } as any)
      return {
        text: res?.text || '',
        transcriptionId: res?.transcriptionId ? String(res.transcriptionId) : undefined,
        isPending: Boolean(res?.pending),
        trialRemainsNum: res?.trialRemainsNum,
      }
    } catch (err: any) {
      Logger.warn('[AccountManager] transcribeAudio error:', err?.message || err)
      throw err
    }
  },

  async getQuickReplies(accountId: string): Promise<QuickReplyShortcutItem[]> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return []
    try {
      const res: any = await holder.client.call({
        _: 'messages.getQuickReplies',
        hash: Long.ZERO,
      } as any)

      return (res?.quickReplies || []).map((q: any) => ({
        shortcutId: Number(q.shortcutId || q.shortcut_id || 0),
        shortcut: String(q.shortcut || ''),
        topMessageId: q.topMessageId || q.top_message_id,
        count: q.count || 0,
        messages: (res.messages || [])
          .filter((m: any) => m.quickReplyShortcutId === q.shortcutId)
          .map((m: any) => ({
            id: m.id,
            text: m.message || '',
            date: m.date || 0,
            mediaType: m.media ? 'media' : 'text',
          })),
      }))
    } catch (err: any) {
      Logger.warn('[AccountManager] getQuickReplies error:', err?.message || err)
      return []
    }
  },

  async sendQuickReplyMessages(
    accountId: string,
    peerId: string,
    shortcutId: number
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)
    try {
      const inputPeer = await this.resolveInputPeer(accountId, peerId)
      const res: any = await holder.client.call({
        _: 'messages.sendQuickReplyMessages',
        peer: inputPeer,
        shortcutId: Number(shortcutId),
      } as any)
      return res
    } catch (err: any) {
      Logger.warn('[AccountManager] sendQuickReplyMessages error:', err?.message || err)
      throw err
    }
  },

  async editQuickReplyShortcut(
    accountId: string,
    shortcutId: number,
    shortcut: string
  ): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)
    try {
      const res: any = await holder.client.call({
        _: 'messages.editQuickReplyShortcut',
        shortcutId: Number(shortcutId),
        shortcut: String(shortcut),
      } as any)
      return Boolean(res)
    } catch (err: any) {
      Logger.warn('[AccountManager] editQuickReplyShortcut error:', err?.message || err)
      throw err
    }
  },

  async deleteQuickReplyShortcut(
    accountId: string,
    shortcutId: number
  ): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)
    try {
      const res: any = await holder.client.call({
        _: 'messages.deleteQuickReplyShortcut',
        shortcutId: Number(shortcutId),
      } as any)
      return Boolean(res)
    } catch (err: any) {
      Logger.warn('[AccountManager] deleteQuickReplyShortcut error:', err?.message || err)
      throw err
    }
  },

  async setChatTheme(
    accountId: string,
    chatId: string,
    emoticon: string
  ): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)
    try {
      const inputPeer = await this.resolveInputPeer(accountId, chatId)
      await holder.client.call({
        _: 'messages.setChatTheme',
        peer: inputPeer,
        emoticon: String(emoticon || ''),
      } as any)
      return true
    } catch (err: any) {
      Logger.warn('[AccountManager] setChatTheme error:', err?.message || err)
      throw err
    }
  },

  async setChatWallPaper(
    accountId: string,
    chatId: string,
    wallpaperSlug?: string,
    forBoth = false
  ): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)
    try {
      const inputPeer = await this.resolveInputPeer(accountId, chatId)
      await holder.client.call({
        _: 'messages.setChatWallPaper',
        peer: inputPeer,
        forBoth: Boolean(forBoth),
        revert: !wallpaperSlug,
      } as any)
      return true
    } catch (err: any) {
      Logger.warn('[AccountManager] setChatWallPaper error:', err?.message || err)
      throw err
    }
  },
} satisfies ThisType<ManagerContext>
