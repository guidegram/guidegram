import {
  getInviteLinkMembers as mtcuteGetInviteLinkMembers,
  hideJoinRequest as mtcuteHideJoinRequest,
  hideAllJoinRequests as mtcuteHideAllJoinRequests,
} from '@mtcute/core/methods.js'
import { Logger } from '../logger'
import {
  ChatJoinRequestAction,
  ChatJoinRequestBulkResolveResult,
  ChatJoinRequestItem,
  ChatJoinRequestResolveResult,
  ChatJoinRequestsResult,
} from '../types'
import { ManagerContext } from './managerContext'

export const chatJoinRequestMethods = {
  serializeJoinRequestItem(accountId: string, member: any): ChatJoinRequestItem {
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

    const dateUnix =
      member.date instanceof Date
        ? Math.floor(member.date.getTime() / 1000)
        : Number(member.date) || Math.floor(Date.now() / 1000)

    return {
      userId: id,
      name: user.displayName || (typeof user.firstName === 'string' ? `${user.firstName} ${user.lastName || ''}`.trim() : id),
      username: user.username || undefined,
      bio: member.bio || undefined,
      date: dateUnix,
      isBot: Boolean(user.isBot),
      isPremium: Boolean(user.isPremium),
      avatarUrl,
    }
  },

  async getChatJoinRequests(
    accountId: string,
    chatId: string,
    link?: string,
    query?: { query?: string; limit?: number; offsetDate?: number }
  ): Promise<ChatJoinRequestsResult> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)

    const inputPeer = await this.resolveInputPeer(accountId, chatId)
    const limit = Math.min(Math.max(Number(query?.limit || 50), 1), 100)

    const result: any = await mtcuteGetInviteLinkMembers(holder.client, inputPeer, {
      link: link || undefined,
      requested: true,
      limit,
      requestedSearch: query?.query?.trim() || undefined,
      offsetDate: query?.offsetDate ? new Date(query.offsetDate * 1000) : undefined,
    })

    const requests: ChatJoinRequestItem[] = []
    for (const member of result) {
      try {
        requests.push(this.serializeJoinRequestItem(accountId, member))
      } catch (err: any) {
        Logger.warn('[AccountManager] Failed to serialize join request:', err?.message || err)
      }
    }

    return { requests, total: Number(result.total ?? requests.length) }
  },

  async hideChatJoinRequest(
    accountId: string,
    chatId: string,
    userId: string,
    action: ChatJoinRequestAction
  ): Promise<ChatJoinRequestResolveResult> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)

    const chatPeer = await this.resolveInputPeer(accountId, chatId)
    const userPeer = await this.resolveInputPeer(accountId, userId)

    await mtcuteHideJoinRequest(holder.client, { chatId: chatPeer, user: userPeer, action })
    return { userId, action }
  },

  async hideAllChatJoinRequests(
    accountId: string,
    chatId: string,
    action: ChatJoinRequestAction,
    link?: string
  ): Promise<ChatJoinRequestBulkResolveResult> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)

    const chatPeer = await this.resolveInputPeer(accountId, chatId)
    const res: any = await mtcuteHideAllJoinRequests(holder.client, {
      chatId: chatPeer,
      action,
      link: link || undefined,
    })

    return { action, count: Number(res?.count ?? 0) }
  },

  async joinChatInvite(
    accountId: string,
    inviteLink: string
  ): Promise<{ status: 'ok' | 'request_sent' | 'webview'; chatId?: string; title?: string }> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)

    const normalizedLink = inviteLink.trim()
    const inviteMatch = normalizedLink.match(
      /^(?:https?:\/\/)?(?:www\.)?t(?:elegram)?\.(?:org|me|dog)\/(?:joinchat\/|\+)([\w-]+)/i
    )
    const inviteHash = inviteMatch?.[1]
    const canonicalLink = inviteHash ? `https://t.me/+${inviteHash}` : normalizedLink

    const toResult = (chat: any) => ({
      status: 'ok' as const,
      chatId: chat?.id != null ? String(chat.id) : undefined,
      title: chat?.title || chat?.displayName || chat?.name,
    })

    if (inviteHash) {
      try {
        const invite: any = await holder.client.call({
          _: 'messages.checkChatInvite',
          hash: inviteHash,
        } as any)
        if (invite?._ === 'chatInviteAlready') {
          try {
            const chat: any = await holder.client.getChat(canonicalLink as any)
            return toResult(chat)
          } catch {
            return toResult(invite.chat)
          }
        }
      } catch (err: any) {
        Logger.warn(`[AccountManager] checkChatInvite failed for ${inviteHash}:`, err?.message || err)
      }
    }

    try {
      const result = await holder.client.joinChat(canonicalLink as any)
      if (result.status === 'ok') return toResult((result as any).chat)
      if (result.status === 'request_sent') return { status: 'request_sent' }
      return { status: 'webview' }
    } catch (err: any) {
      if (inviteHash && /USER_ALREADY_PARTICIPANT/.test(String(err?.message || ''))) {
        try {
          const chat: any = await holder.client.getChat(canonicalLink as any)
          return toResult(chat)
        } catch (resolveErr: any) {
          Logger.warn(
            `[AccountManager] failed to resolve already-joined invite ${inviteHash}:`,
            resolveErr?.message || resolveErr
          )
        }
      }
      throw err
    }
  },
} satisfies ThisType<ManagerContext>
