import { Long } from '@mtcute/core'
import {
  ChatDetails,
  ForumTopicCreateResult,
  ForumTopicInput,
  ForumTopicItem,
  ForumTopicMutationResult,
} from '../types'
import { ManagerContext } from './managerContext'

export const forumTopicMethods = {
  async getForumTopics(accountId: string, chatId: string): Promise<ForumTopicItem[]> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)

    try {
      const inputPeer = await this.resolveInputPeer(accountId, chatId)
      if (inputPeer._ !== 'inputPeerChannel') return []

      const res: any = await holder.client.call({
        _: 'messages.getForumTopics',
        peer: inputPeer,
        offsetDate: 0,
        offsetId: 0,
        offsetTopic: 0,
        limit: 100,
      })

      return (res.topics || [])
        .filter((t: any) => t && t._ !== 'forumTopicDeleted')
        .map((t: any) => ({
          id: Number(t.id),
          title: t.title || (Number(t.id) === 1 ? 'General' : `Topic ${t.id}`),
          iconColor: t.iconColor ?? undefined,
          iconEmojiId: t.iconEmojiId && !t.iconEmojiId.isZero?.() ? String(t.iconEmojiId) : undefined,
          topMessageId: Number(t.topMessage || t.id) || undefined,
          readInboxMaxId: t.readInboxMaxId ? Number(t.readInboxMaxId) : undefined,
          unreadCount: Number(t.unreadCount || 0),
          isClosed: !!t.closed,
          isHidden: !!t.hidden,
          isPinned: !!t.pinned,
          date: t.date,
        }))
    } catch (_) {
      return []
    }
  },

  async setChatForumEnabled(accountId: string, chatId: string, enabled: boolean): Promise<ChatDetails> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)

    const inputPeer = await this.resolveInputPeer(accountId, chatId)
    if (inputPeer._ !== 'inputPeerChannel') {
      throw new Error('Forum mode is only available in supergroups.')
    }

    await holder.client.call({
      _: 'channels.toggleForum',
      channel: {
        _: 'inputChannel',
        channelId: inputPeer.channelId,
        accessHash: inputPeer.accessHash,
      },
      enabled,
      tabs: false,
    })

    return this.getChatDetails(accountId, chatId)
  },

  async resolveForumPeer(accountId: string, chatId: string) {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)

    const inputPeer = await this.resolveInputPeer(accountId, chatId)
    if (inputPeer._ !== 'inputPeerChannel') {
      throw new Error('Forum topics are only available in supergroups.')
    }

    return { holder, inputPeer }
  },

  async getForumTopicsUntil(
    accountId: string,
    chatId: string,
    predicate: (topics: ForumTopicItem[]) => boolean,
    attempts = 6,
    delayMs = 250
  ): Promise<ForumTopicItem[]> {
    let topics = await this.getForumTopics(accountId, chatId)
    for (let attempt = 0; attempt < attempts; attempt++) {
      if (predicate(topics)) return topics
      await new Promise((resolve) => setTimeout(resolve, delayMs))
      topics = await this.getForumTopics(accountId, chatId)
    }
    return topics
  },

  normalizeForumTopicTitle(title: string): string {
    const trimmed = title.trim()
    if (!trimmed) throw new Error('Topic title cannot be empty.')
    if (Buffer.byteLength(trimmed, 'utf8') > 128) {
      throw new Error('Topic title is too long (max 128 UTF-8 bytes).')
    }
    return trimmed
  },

  async createForumTopic(
    accountId: string,
    chatId: string,
    title: string,
    options?: { iconColor?: number; iconEmojiId?: string }
  ): Promise<ForumTopicCreateResult> {
    const { holder, inputPeer } = await this.resolveForumPeer(accountId, chatId)
    const normalizedTitle = this.normalizeForumTopicTitle(title)

    const request: any = {
      _: 'messages.createForumTopic',
      peer: inputPeer,
      title: normalizedTitle,
      iconColor: typeof options?.iconColor === 'number' ? options.iconColor : 0x6fb9f0,
      randomId: Long.fromString(
        `${Date.now()}${String(Math.floor(Math.random() * 1_000_000)).padStart(6, '0')}`
      ),
    }

    if (options?.iconEmojiId) {
      request.iconEmojiId = Long.fromString(options.iconEmojiId)
    }

    const res: any = await holder.client!.call(request)

    let topicId: number | undefined
    for (const update of res.updates || []) {
      const msg = update?.message
      if (msg?.action?._ === 'messageActionTopicCreate') {
        topicId = Number(msg.id)
      }
    }

    const topics = await this.getForumTopics(accountId, chatId)
    if (!topicId) {
      const match = topics
        .filter((topic) => topic.title === normalizedTitle)
        .sort((a, b) => (b.date || 0) - (a.date || 0))[0]
      topicId = match?.id
    }

    if (!topicId) {
      throw new Error('Topic was created but its ID could not be resolved.')
    }

    return { topicId, topics }
  },

  async editForumTopic(
    accountId: string,
    chatId: string,
    topicId: number,
    input: ForumTopicInput
  ): Promise<ForumTopicMutationResult> {
    const { holder, inputPeer } = await this.resolveForumPeer(accountId, chatId)
    if (!Number.isInteger(topicId) || topicId <= 0) {
      throw new Error('Invalid topic ID.')
    }

    const hasTitle = input.title !== undefined
    const hasClosed = input.closed !== undefined
    const hasHidden = input.hidden !== undefined
    const hasIcon = input.iconEmojiId !== undefined

    if (!hasTitle && !hasClosed && !hasHidden && !hasIcon) {
      throw new Error('No changes to save.')
    }
    if (hasClosed && (hasTitle || hasHidden || hasIcon)) {
      throw new Error('Close/reopen must be saved separately from other topic changes.')
    }

    const request: any = {
      _: 'messages.editForumTopic',
      peer: inputPeer,
      topicId,
    }

    if (hasTitle) request.title = this.normalizeForumTopicTitle(input.title || '')
    if (hasClosed) request.closed = Boolean(input.closed)
    if (hasHidden) request.hidden = Boolean(input.hidden)
    if (hasIcon) {
      request.iconEmojiId = input.iconEmojiId ? Long.fromString(input.iconEmojiId) : Long.ZERO
    }

    await holder.client!.call(request)

    const topics = await this.getForumTopicsUntil(accountId, chatId, (list) => {
      const topic = list.find((item) => item.id === topicId)
      if (!topic) return false
      if (hasTitle && topic.title !== request.title) return false
      if (hasClosed && topic.isClosed !== Boolean(input.closed)) return false
      if (hasHidden && topic.isHidden !== Boolean(input.hidden)) return false
      if (hasIcon) {
        const expected = input.iconEmojiId ? String(input.iconEmojiId) : undefined
        if ((topic.iconEmojiId || undefined) !== expected) return false
      }
      return true
    })

    return { topicId, topics }
  },

  async setForumTopicPinned(
    accountId: string,
    chatId: string,
    topicId: number,
    pinned: boolean
  ): Promise<ForumTopicMutationResult> {
    const { holder, inputPeer } = await this.resolveForumPeer(accountId, chatId)
    if (!Number.isInteger(topicId) || topicId <= 0) {
      throw new Error('Invalid topic ID.')
    }

    await holder.client!.call({
      _: 'messages.updatePinnedForumTopic',
      peer: inputPeer,
      topicId,
      pinned,
    })

    const topics = await this.getForumTopicsUntil(accountId, chatId, (list) => {
      const topic = list.find((item) => item.id === topicId)
      return Boolean(topic && topic.isPinned === pinned)
    })

    return { topicId, topics }
  },

  async deleteForumTopic(accountId: string, chatId: string, topicId: number): Promise<ForumTopicMutationResult> {
    const { holder, inputPeer } = await this.resolveForumPeer(accountId, chatId)
    if (!Number.isInteger(topicId) || topicId <= 0) {
      throw new Error('Invalid topic ID.')
    }
    if (topicId === 1) {
      throw new Error('The General topic cannot be deleted.')
    }

    await holder.client!.call({
      _: 'messages.deleteTopicHistory',
      peer: inputPeer,
      topMsgId: topicId,
    })

    const topics = await this.getForumTopicsUntil(accountId, chatId, (list) =>
      list.every((topic) => topic.id !== topicId)
    )

    return { topicId, topics }
  },
} satisfies ThisType<ManagerContext>
