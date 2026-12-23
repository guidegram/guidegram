import { Logger } from '../logger'
import { ChannelBoostStatus } from '../types'
import { ManagerContext } from './managerContext'

export const storiesArchiveBoostsManagerPart1Methods = {
  async toggleStoryPinned(
    accountId: string,
    storyIds: number[],
    pinned: boolean,
    peerId?: string
  ): Promise<number[]> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return []
    try {
      const targetPeer =
        !peerId || peerId === 'self' || peerId === accountId
          ? { _: 'inputPeerSelf' }
          : await this.resolveInputPeer(accountId, peerId)
      const res: any = await holder.client.call({
        _: 'stories.togglePinned',
        peer: targetPeer,
        id: storyIds.map(Number),
        pinned: Boolean(pinned),
      } as any)
      return Array.isArray(res) ? res.map(Number) : []
    } catch (err: any) {
      Logger.warn(`[AccountManager] toggleStoryPinned error:`, err?.message || err)
      return []
    }
  },

  async getStoriesArchive(
    accountId: string,
    peerId?: string,
    offsetId: number = 0,
    limit: number = 50
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return { count: 0, stories: [] }
    try {
      const targetPeer =
        !peerId || peerId === 'self' || peerId === accountId
          ? { _: 'inputPeerSelf' }
          : await this.resolveInputPeer(accountId, peerId)
      const res: any = await holder.client.call({
        _: 'stories.getStoriesArchive',
        peer: targetPeer,
        offset_id: Number(offsetId) || 0,
        limit: Math.min(Number(limit) || 50, 100),
      } as any)
      const rawStories = (res?.stories || []).filter((s: any) => s?._ === 'storyItem')
      const stories = rawStories.map((s: any) => this.mapRawStoryItem(s))
      return {
        count: res?.count ?? stories.length,
        stories,
        peerId: peerId || accountId,
      }
    } catch (err: any) {
      Logger.warn(`[AccountManager] getStoriesArchive error:`, err?.message || err)
      return { count: 0, stories: [] }
    }
  },

  async getPinnedStories(
    accountId: string,
    peerId?: string,
    offsetId: number = 0,
    limit: number = 50
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return { count: 0, stories: [] }
    try {
      const targetPeer =
        !peerId || peerId === 'self' || peerId === accountId
          ? { _: 'inputPeerSelf' }
          : await this.resolveInputPeer(accountId, peerId)
      const res: any = await holder.client.call({
        _: 'stories.getPinnedStories',
        peer: targetPeer,
        offset_id: Number(offsetId) || 0,
        limit: Math.min(Number(limit) || 50, 100),
      } as any)
      const rawStories = (res?.stories || []).filter((s: any) => s?._ === 'storyItem')
      const stories = rawStories.map((s: any) => this.mapRawStoryItem(s))
      return {
        count: res?.count ?? stories.length,
        stories,
        peerId: peerId || accountId,
      }
    } catch (err: any) {
      Logger.warn(`[AccountManager] getPinnedStories error:`, err?.message || err)
      return { count: 0, stories: [] }
    }
  },

  async getStoryViewsList(
    accountId: string,
    storyId: number,
    options?: { offset?: string; limit?: number; peerId?: string }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    try {
      const targetPeer =
        !options?.peerId || options.peerId === 'self' || options.peerId === accountId
          ? { _: 'inputPeerSelf' }
          : await this.resolveInputPeer(accountId, options.peerId)
      const res: any = await holder.client.call({
        _: 'stories.getStoryViewsList',
        peer: targetPeer,
        id: Number(storyId),
        offset: options?.offset || '',
        limit: options?.limit || 50,
      } as any)
      return res
    } catch (err: any) {
      Logger.warn(`[AccountManager] getStoryViewsList error:`, err?.message || err)
      return null
    }
  },

  async activateStoryStealthMode(
    accountId: string,
    options?: { past?: boolean; future?: boolean }
  ): Promise<{ success: boolean; result?: any; error?: string }> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return { success: false, error: 'Account is not connected.' }
    try {
      const res: any = await holder.client.call({
        _: 'stories.activateStealthMode',
        past: options?.past !== false,
        future: options?.future !== false,
      } as any)
      return { success: true, result: res }
    } catch (err: any) {
      Logger.warn(`[AccountManager] activateStoryStealthMode error:`, err?.message || err)
      return { success: false, error: err?.message || String(err) }
    }
  },

  async sendStoryReaction(
    accountId: string,
    peerId: string,
    storyId: number,
    reaction: string
  ): Promise<{ success: boolean; result?: any; error?: string }> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return { success: false, error: 'Account is not connected.' }
    try {
      const targetPeer =
        !peerId || peerId === 'self' || peerId === accountId
          ? { _: 'inputPeerSelf' }
          : await this.resolveInputPeer(accountId, peerId)
      const res: any = await holder.client.call({
        _: 'stories.sendReaction',
        peer: targetPeer,
        storyId: Number(storyId),
        reaction: { _: 'reactionEmoji', emoticon: reaction },
        addToRecent: true,
      } as any)
      return { success: true, result: res }
    } catch (err: any) {
      Logger.warn(`[AccountManager] sendStoryReaction error:`, err?.message || err)
      return { success: false, error: err?.message || String(err) }
    }
  },

  async checkChatlistInvite(accountId: string, slug: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    try {
      const cleanSlug = slug.replace(/^https?:\/\/t\.me\/addlist\//, '').trim()
      const res: any = await holder.client.call({
        _: 'chatlists.checkChatlistInvite',
        slug: cleanSlug,
      } as any)
      return res
    } catch (err: any) {
      Logger.warn(`[AccountManager] checkChatlistInvite error:`, err?.message || err)
      return null
    }
  },

  async joinChatlistInvite(
    accountId: string,
    slug: string,
    peerIds: string[]
  ): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    try {
      const cleanSlug = slug.replace(/^https?:\/\/t\.me\/addlist\//, '').trim()
      const peers = await Promise.all(peerIds.map((id) => this.resolveInputPeer(accountId, id)))
      const res: any = await holder.client.call({
        _: 'chatlists.joinChatlistInvite',
        slug: cleanSlug,
        peers,
      } as any)
      return Boolean(res)
    } catch (err: any) {
      Logger.warn(`[AccountManager] joinChatlistInvite error:`, err?.message || err)
      return false
    }
  },

  async getChannelBoostStatus(
    accountId: string,
    channelId: string
  ): Promise<ChannelBoostStatus | null> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null

    try {
      const inputPeer = await this.resolveInputPeer(accountId, channelId)
      if (!inputPeer || (inputPeer._ !== 'inputPeerChannel' && inputPeer._ !== 'inputPeerChat')) return null

      const res: any = await holder.client.call({
        _: 'premium.getBoostsStatus',
        peer: inputPeer,
      })

      return {
        level: res.level || 0,
        boosts: res.boosts || 0,
        currentLevelBoosts: res.currentLevelBoosts || 0,
        nextLevelBoosts: res.nextLevelBoosts,
        boostUrl: res.boostUrl || `https://t.me/boost?c=${channelId.replace(/^-100/, '')}`,
        myBoost: res.myBoost,
      }
    } catch (err: any) {
      Logger.warn('[AccountManager] getChannelBoostStatus error:', err?.message || err)
      return null
    }
  },
} satisfies ThisType<ManagerContext>
