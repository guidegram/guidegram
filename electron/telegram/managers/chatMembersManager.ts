import { tl } from '@mtcute/core'
import {
  getChatMembers as mtcuteGetChatMembers,
  addChatMembers as mtcuteAddChatMembers,
  kickChatMember as mtcuteKickChatMember,
  banChatMember as mtcuteBanChatMember,
  unbanChatMember as mtcuteUnbanChatMember,
  restrictChatMember as mtcuteRestrictChatMember,
  editAdminRights as mtcuteEditAdminRights,
  editChatMemberRank as mtcuteEditChatMemberRank,
  transferChatOwnership as mtcuteTransferChatOwnership,
} from '@mtcute/core/methods.js'
import { Logger } from '../logger'
import { formatEntityName } from '../helpers/peerHelpers'
import {
  AddChatMembersResult,
  ChatAdminRightsPayload,
  ChatMemberFilter,
  ChatMemberPayload,
  ChatMembersQuery,
  ChatMembersResult,
  ChatRestrictionsPayload,
} from '../types'
import { ManagerContext } from './managerContext'

export const chatMembersMethods = {
  serializeChatMember(accountId: string, member: any): ChatMemberPayload {
    const user = member.user
    const id = String(user.id)
    const raw = (user as any).raw || {}

    if (raw.accessHash) {
      this.peerAccessHashes.set(`${accountId}_${id}`, raw.accessHash)
    }

    let avatarUrl: string | undefined = undefined
    try {
      const photo = user.photo
      if (photo?.small) {
        this.peerPhotos.set(`${accountId}_${id}`, photo.small)
      }
      const cacheKey = `${accountId}_${id}`
      if (this.avatarCache.has(cacheKey)) {
        avatarUrl = this.avatarCache.get(cacheKey)
      } else if (photo?.thumb) {
        avatarUrl = `data:image/jpeg;base64,${Buffer.from(photo.thumb).toString('base64')}`
        this.avatarCache.set(cacheKey, avatarUrl)
      }
    } catch (_) {}

    const joinedDate = member.joinedDate
    const subscriptionUntilDate = member.subscriptionUntilDate
    const permissions = member.permissions
    const restrictions = member.restrictions

    return {
      id,
      name: user.displayName || formatEntityName(raw) || id,
      username: user.username || undefined,
      phone: user.phoneNumber || undefined,
      isBot: !!user.isBot,
      isPremium: !!user.isPremium,
      isSelf: !!user.isSelf,
      isContact: !!user.isContact,
      isDeleted: !!user.isDeleted,
      status: (member.status || 'member') as ChatMemberPayload['status'],
      rank: member.title || undefined,
      joinedDate: joinedDate ? Math.floor(new Date(joinedDate).getTime() / 1000) : undefined,
      subscriptionUntilDate: subscriptionUntilDate
        ? Math.floor(new Date(subscriptionUntilDate).getTime() / 1000)
        : undefined,
      adminRights: permissions ? this.mapChatAdminRights(permissions) : undefined,
      restrictions: restrictions ? this.mapChatRestrictions(restrictions.raw) : undefined,
      avatarUrl,
    }
  },

  async getChatMembers(
    accountId: string,
    chatId: string,
    options?: ChatMembersQuery
  ): Promise<ChatMembersResult> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)

    const inputPeer = await this.resolveInputPeer(accountId, chatId)
    const limit = Math.min(200, Math.max(1, Number(options?.limit || 200)))
    const offset = Math.max(0, Number(options?.offset || 0))
    const filter: ChatMemberFilter = options?.filter || 'all'
    const query = (options?.query || '').trim()

    const result: any = await mtcuteGetChatMembers(holder.client, inputPeer, {
      query,
      offset,
      limit,
      type: filter,
    })

    const members: ChatMemberPayload[] = []
    for (const member of result) {
      try {
        members.push(this.serializeChatMember(accountId, member))
      } catch (err: any) {
        Logger.warn(`[AccountManager] Failed to serialize chat member:`, err?.message || err)
      }
    }

    return { members, total: Number(result.total ?? members.length) }
  },

  async addChatMembers(
    accountId: string,
    chatId: string,
    userIds: string[]
  ): Promise<AddChatMembersResult> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)

    const uniqueIds = Array.from(new Set((userIds || []).map((id) => String(id).trim()).filter(Boolean)))
    if (!uniqueIds.length) throw new Error('No users selected.')

    const users: tl.TypeInputPeer[] = []
    for (const userId of uniqueIds) {
      const userPeer = await this.resolveInputPeer(accountId, userId)
      if (userPeer._ !== 'inputPeerUser') throw new Error(`User ${userId} was not found.`)
      users.push(userPeer)
    }

    const chatPeer = await this.resolveInputPeer(accountId, chatId)
    const missing: any[] = await mtcuteAddChatMembers(holder.client, chatPeer, users, { forwardCount: 0 })

    return {
      invitedCount: Math.max(0, users.length - missing.length),
      missing: (missing || []).map((item: any) => ({
        userId: String(item.userId),
        premiumWouldAllowInvite: !!item.premiumWouldAllowInvite,
        premiumRequiredForPm: !!item.premiumRequiredForPm,
      })),
    }
  },

  async resolveParticipantPeer(accountId: string, userId: string): Promise<tl.TypeInputPeer> {
    const peer = await this.resolveInputPeer(accountId, userId)
    if (peer._ !== 'inputPeerUser') throw new Error(`User ${userId} was not found.`)
    return peer
  },

  async kickChatMember(accountId: string, chatId: string, userId: string): Promise<void> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)
    const chatPeer = await this.resolveInputPeer(accountId, chatId)
    const userPeer = await this.resolveParticipantPeer(accountId, userId)
    await mtcuteKickChatMember(holder.client, { chatId: chatPeer, userId: userPeer })
  },

  async banChatMember(accountId: string, chatId: string, userId: string, untilDate?: number): Promise<void> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)
    const chatPeer = await this.resolveInputPeer(accountId, chatId)
    const userPeer = await this.resolveParticipantPeer(accountId, userId)
    const until = untilDate && untilDate > 0 ? new Date(untilDate * 1000) : undefined
    await mtcuteBanChatMember(holder.client, { chatId: chatPeer, participantId: userPeer, untilDate: until })
  },

  async unbanChatMember(accountId: string, chatId: string, userId: string): Promise<void> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)
    const chatPeer = await this.resolveInputPeer(accountId, chatId)
    const userPeer = await this.resolveParticipantPeer(accountId, userId)
    await mtcuteUnbanChatMember(holder.client, { chatId: chatPeer, participantId: userPeer })
  },

  async restrictChatMember(
    accountId: string,
    chatId: string,
    userId: string,
    restrictions: ChatRestrictionsPayload
  ): Promise<void> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)

    const rawRestrictions: Record<string, boolean> = {}
    for (const [key, value] of Object.entries(restrictions || {})) {
      if (key === 'untilDate' || key === '_') continue
      if (value !== undefined) rawRestrictions[key] = !!value
    }

    const chatPeer = await this.resolveInputPeer(accountId, chatId)
    const userPeer = await this.resolveParticipantPeer(accountId, userId)
    const until =
      restrictions?.untilDate && restrictions.untilDate > 0
        ? new Date(restrictions.untilDate * 1000)
        : undefined

    await mtcuteRestrictChatMember(holder.client, {
      chatId: chatPeer,
      userId: userPeer,
      restrictions: rawRestrictions,
      until,
    })
  },

  async promoteChatMember(
    accountId: string,
    chatId: string,
    userId: string,
    rights: ChatAdminRightsPayload,
    rank?: string
  ): Promise<void> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)

    const rawRights: Record<string, boolean> = {}
    for (const [key, value] of Object.entries(rights || {})) {
      if (key === '_') continue
      if (value !== undefined) rawRights[key] = !!value
    }

    const chatPeer = await this.resolveInputPeer(accountId, chatId)
    const userPeer = await this.resolveParticipantPeer(accountId, userId)
    await mtcuteEditAdminRights(holder.client, {
      chatId: chatPeer,
      userId: userPeer,
      rights: rawRights,
      rank: rank?.trim() || undefined,
    })
  },

  async setChatMemberRank(accountId: string, chatId: string, userId: string, rank: string | null): Promise<void> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)
    const chatPeer = await this.resolveInputPeer(accountId, chatId)
    const userPeer = await this.resolveParticipantPeer(accountId, userId)
    await mtcuteEditChatMemberRank(holder.client, {
      chatId: chatPeer,
      participantId: userPeer,
      rank: rank?.trim() || null,
    })
  },

  async demoteChatMember(accountId: string, chatId: string, userId: string): Promise<void> {
    await this.promoteChatMember(accountId, chatId, userId, {}, '')
  },

  async transferChatOwnership(accountId: string, chatId: string, userId: string, password?: string): Promise<void> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)

    const chatPeer = await this.resolveInputPeer(accountId, chatId)
    const userPeer = await this.resolveParticipantPeer(accountId, userId)

    await mtcuteTransferChatOwnership(holder.client, {
      chatId: chatPeer,
      userId: userPeer,
      password: password || '',
    })
  },

  async blockUser(accountId: string, userId: string, blocked: boolean): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)

    const inputPeer = await this.resolveInputPeer(accountId, userId)
    await holder.client.call({
      _: blocked ? 'contacts.block' : 'contacts.unblock',
      id: inputPeer,
    } as any)
    return true
  },
} satisfies ThisType<ManagerContext>
