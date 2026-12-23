import { Logger } from '../logger'
import {
  ChatInviteLink,
  ChatInviteLinkInput,
  ChatInviteLinkMutationResult,
  ChatInviteLinksQuery,
  ChatInviteLinksResult,
} from '../types'
import { ManagerContext } from './managerContext'

export const chatInvitesMethods = {
  async exportChatInvite(accountId: string, chatId: string): Promise<string | null> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)

    const inputPeer = await this.resolveInputPeer(accountId, chatId)
    try {
      const link = await holder.client.exportInviteLink(inputPeer as any)
      return link.link || null
    } catch (err: any) {
      Logger.warn(`[AccountManager] exportChatInvite high-level failed for ${chatId}, using raw TL:`, err?.message || err)
      const res: any = await holder.client.call({
        _: 'messages.exportChatInvite',
        peer: inputPeer,
      } as any)
      return res?.link || null
    }
  },

  mapExportedInvite(raw: any): ChatInviteLink {
    return {
      link: raw.link,
      title: raw.title || undefined,
      adminId: raw.adminId != null ? String(raw.adminId) : undefined,
      date: Number(raw.date || 0),
      startDate: raw.startDate != null ? Number(raw.startDate) : undefined,
      expireDate: raw.expireDate != null ? Number(raw.expireDate) : undefined,
      usageLimit: raw.usageLimit != null ? Number(raw.usageLimit) : undefined,
      usage: raw.usage != null ? Number(raw.usage) : undefined,
      requested: raw.requested != null ? Number(raw.requested) : undefined,
      revoked: Boolean(raw.revoked),
      permanent: Boolean(raw.permanent),
      requestNeeded: Boolean(raw.requestNeeded),
    }
  },

  async getChatInviteLinks(
    accountId: string,
    chatId: string,
    query?: ChatInviteLinksQuery
  ): Promise<ChatInviteLinksResult> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)

    const inputPeer = await this.resolveInputPeer(accountId, chatId)
    const limit = Math.min(Math.max(Number(query?.limit || 100), 1), 100)
    const res: any = await holder.client.call({
      _: 'messages.getExportedChatInvites',
      peer: inputPeer,
      adminId: { _: 'inputUserSelf' },
      limit,
      revoked: query?.revokedOnly ? true : undefined,
    } as any)

    const links = (res?.invites || [])
      .filter((invite: any) => invite?._ === 'chatInviteExported')
      .map((invite: any) => this.mapExportedInvite(invite))

    return { links, total: Number(res?.count ?? links.length) }
  },

  async createChatInviteLink(
    accountId: string,
    chatId: string,
    input: ChatInviteLinkInput
  ): Promise<ChatInviteLink> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)

    const title = input.title?.trim() || undefined
    if (title && title.length > 32) throw new Error('Invite link title is too long (max 32 characters).')
    if (input.usageLimit != null && (!Number.isFinite(Number(input.usageLimit)) || Number(input.usageLimit) < 0)) {
      throw new Error('Usage limit must be a non-negative number.')
    }
    if (input.expireDate != null && Number(input.expireDate) <= Math.floor(Date.now() / 1000)) {
      throw new Error('Expiry date must be in the future.')
    }

    const inputPeer = await this.resolveInputPeer(accountId, chatId)
    const usageLimit = Number(input.usageLimit)
    const res: any = await holder.client.call({
      _: 'messages.exportChatInvite',
      peer: inputPeer,
      title,
      expireDate: input.expireDate ? Number(input.expireDate) : undefined,
      usageLimit: usageLimit > 0 ? usageLimit : undefined,
      requestNeeded: input.requestNeeded ? true : undefined,
    } as any)

    if (res?._ !== 'chatInviteExported') throw new Error('Telegram returned an unexpected invite link response.')
    return this.mapExportedInvite(res)
  },

  async editChatInviteLink(
    accountId: string,
    chatId: string,
    link: string,
    input: ChatInviteLinkInput
  ): Promise<ChatInviteLinkMutationResult> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)

    if (input.title !== undefined && input.title.trim().length > 32) {
      throw new Error('Invite link title is too long (max 32 characters).')
    }
    if (input.usageLimit != null && (!Number.isFinite(Number(input.usageLimit)) || Number(input.usageLimit) < 0)) {
      throw new Error('Usage limit must be a non-negative number.')
    }
    if (input.expireDate != null && Number(input.expireDate) <= Math.floor(Date.now() / 1000)) {
      throw new Error('Expiry date must be in the future.')
    }

    const inputPeer = await this.resolveInputPeer(accountId, chatId)
    const res: any = await holder.client.call({
      _: 'messages.editExportedChatInvite',
      peer: inputPeer,
      link,
      title: input.title !== undefined ? input.title.trim() : undefined,
      expireDate: input.expireDate !== undefined ? Number(input.expireDate) || 0 : undefined,
      usageLimit: input.usageLimit !== undefined ? Number(input.usageLimit) || 0 : undefined,
      requestNeeded: input.requestNeeded !== undefined ? Boolean(input.requestNeeded) : undefined,
    } as any)

    if (res?._ === 'messages.exportedChatInviteReplaced') {
      return {
        link: res.invite ? this.mapExportedInvite(res.invite) : undefined,
        replacement: res.newInvite ? this.mapExportedInvite(res.newInvite) : undefined,
      }
    }
    if (res?._ === 'messages.exportedChatInvite') {
      return { link: res.invite ? this.mapExportedInvite(res.invite) : undefined }
    }
    if (res?._ === 'chatInviteExported') {
      return { link: this.mapExportedInvite(res) }
    }
    throw new Error('Telegram returned an unexpected invite link response.')
  },

  async revokeChatInviteLink(
    accountId: string,
    chatId: string,
    link: string
  ): Promise<ChatInviteLinkMutationResult> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)

    const inputPeer = await this.resolveInputPeer(accountId, chatId)
    const res: any = await holder.client.call({
      _: 'messages.editExportedChatInvite',
      peer: inputPeer,
      link,
      revoked: true,
    } as any)

    if (res?._ === 'messages.exportedChatInviteReplaced') {
      return {
        link: res.invite ? this.mapExportedInvite(res.invite) : undefined,
        replacement: res.newInvite ? this.mapExportedInvite(res.newInvite) : undefined,
      }
    }
    if (res?._ === 'messages.exportedChatInvite') {
      return { link: res.invite ? this.mapExportedInvite(res.invite) : undefined }
    }
    if (res?._ === 'chatInviteExported') {
      return { link: this.mapExportedInvite(res) }
    }
    return {}
  },

  async deleteChatInviteLink(accountId: string, chatId: string, link: string): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)

    const inputPeer = await this.resolveInputPeer(accountId, chatId)
    const res: any = await holder.client.call({
      _: 'messages.deleteExportedChatInvite',
      peer: inputPeer,
      link,
    } as any)
    return Boolean(res)
  },
} satisfies ThisType<ManagerContext>
