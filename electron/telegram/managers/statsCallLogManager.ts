import { Long } from '@mtcute/core'
import { Logger } from '../logger'
import { formatEntityName } from '../helpers/peerHelpers'
import {
  CallDiscardReason,
  CallLogItem,
  CallLogResult,
  ChatStatsPayload,
  ChatStatsResult,
  ChatStatsTopAdmin,
  ChatStatsTopInviter,
  ChatStatsTopPoster,
  StatsValuePair,
} from '../types'
import { ManagerContext } from './managerContext'

export const statsCallLogMethods = {
  async getCallLog(
    accountId: string,
    limit = 50,
    offsetId = 0,
    missedOnly = false
  ): Promise<CallLogResult> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return { items: [], total: 0 }

    try {
      const res: any = await holder.client.call({
        _: 'messages.search',
        peer: { _: 'inputPeerEmpty' },
        q: '',
        filter: missedOnly
          ? { _: 'inputMessagesFilterPhoneCalls', missed: true }
          : { _: 'inputMessagesFilterPhoneCalls' },
        minDate: 0,
        maxDate: 0,
        offsetId: offsetId || 0,
        addOffset: 0,
        limit: Math.max(1, Math.min(100, limit)),
        maxId: 0,
        minId: 0,
        hash: Long.ZERO,
      })

      const users = new Map<string, any>()
      for (const user of res.users || []) {
        if (user?._ === 'user') users.set(String(user.id), user)
      }

      const reasonFromRaw = (raw?: string): CallDiscardReason => {
        switch (raw) {
          case 'phoneCallDiscardReasonMissed':
            return 'missed'
          case 'phoneCallDiscardReasonBusy':
            return 'busy'
          case 'phoneCallDiscardReasonHangup':
            return 'hangup'
          case 'phoneCallDiscardReasonDisconnect':
            return 'disconnect'
          default:
            return 'unknown'
        }
      }

      const items: CallLogItem[] = []
      for (const message of Array.isArray(res.messages) ? res.messages : []) {
        if (!message || message._ === 'messageEmpty') continue
        if (message.action?._ !== 'messageActionPhoneCall') continue

        const peerRaw = message.peerId
        let peerId = ''
        if (peerRaw?._ === 'peerUser') peerId = String(peerRaw.userId)
        else if (peerRaw?._ === 'peerChat') peerId = `-${peerRaw.chatId}`
        else if (peerRaw?._ === 'peerChannel') peerId = `-100${peerRaw.channelId}`
        else continue

        const user = peerRaw?._ === 'peerUser' ? users.get(String(peerRaw.userId)) : undefined
        const fullName = [user?.firstName, user?.lastName].filter(Boolean).join(' ').trim()
        const title = fullName || (user?.username ? `@${user.username}` : peerId)
        const reason = reasonFromRaw(message.action.reason?._)

        items.push({
          id: message.id,
          peerId,
          title,
          username: user?.username || undefined,
          date: message.date || 0,
          duration: Number(message.action.duration || 0),
          isOutgoing: Boolean(message.out),
          isMissed: !message.out && reason === 'missed',
          isVideo: Boolean(message.action.video),
          reason,
        })
      }

      return { items, total: Number(res.count ?? items.length) }
    } catch (err: any) {
      Logger.warn(`[AccountManager] getCallLog failed for ${accountId}:`, err?.message || err)
      return { items: [], total: 0 }
    }
  },

  async getChatStats(accountId: string, chatId: string): Promise<ChatStatsResult> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) {
      return { ok: false, error: 'unavailable', message: 'Telegram client is not connected.' }
    }

    try {
      const peer = await this.resolveInputPeer(accountId, chatId)
      if (peer._ !== 'inputPeerChannel') {
        return {
          ok: false,
          error: 'not_supergroup',
          message: 'Official statistics are only available for supergroups and channels.',
        }
      }

      const inputChannel: any = {
        _: 'inputChannel',
        channelId: peer.channelId,
        accessHash: peer.accessHash,
      }
      const channelRes: any = await holder.client.call({
        _: 'channels.getChannels',
        id: [inputChannel],
      })
      const channel: any = channelRes?.chats?.[0]
      const kind: 'megagroup' | 'broadcast' = channel?.broadcast ? 'broadcast' : 'megagroup'

      const res: any = await holder.client.call(
        kind === 'broadcast'
          ? { _: 'stats.getBroadcastStats', channel: inputChannel }
          : { _: 'stats.getMegagroupStats', channel: inputChannel }
      )

      const pair = (value: any): StatsValuePair | undefined => {
        if (!value) return undefined
        return {
          current: Number(value.current || 0),
          previous: Number(value.previous || 0),
        }
      }

      const users = new Map<string, any>()
      for (const user of res.users || []) {
        if (user?._ === 'user') users.set(String(user.id), user)
      }
      const displayName = (userId: any) => {
        const user = users.get(String(userId))
        return formatEntityName(user, String(userId))
      }

      const topPosters: ChatStatsTopPoster[] = (res.topPosters || []).map((item: any) => ({
        peerId: String(item.userId),
        title: displayName(item.userId),
        messages: Number(item.messages || 0),
        avgChars: Number(item.avgChars || 0),
      }))
      const topAdmins: ChatStatsTopAdmin[] = (res.topAdmins || []).map((item: any) => ({
        peerId: String(item.userId),
        title: displayName(item.userId),
        deleted: Number(item.deleted || 0),
        kicked: Number(item.kicked || 0),
        banned: Number(item.banned || 0),
        reports: Number(item.reports || 0),
      }))
      const topInviters: ChatStatsTopInviter[] = (res.topInviters || []).map((item: any) => ({
        peerId: String(item.userId),
        title: displayName(item.userId),
        invitations: Number(item.invitations || 0),
      }))

      const stats: ChatStatsPayload = {
        kind,
        period: res.period
          ? {
              minDate: Number(res.period.minDate || 0),
              maxDate: Number(res.period.maxDate || 0),
            }
          : null,
        members: pair(res.members),
        messages: pair(res.messages),
        viewers: pair(res.viewers),
        posters: pair(res.posters),
        followers: pair(res.followers),
        viewsPerPost: pair(res.viewsPerPost),
        sharesPerPost: pair(res.sharesPerPost),
        reactionsPerPost: pair(res.reactionsPerPost),
        viewsPerStory: pair(res.viewsPerStory),
        sharesPerStory: pair(res.sharesPerStory),
        reactionsPerStory: pair(res.reactionsPerStory),
        enabledNotifications: res.enabledNotifications
          ? {
              part: Number(res.enabledNotifications.part || 0),
              total: Number(res.enabledNotifications.total || 0),
            }
          : undefined,
        topPosters,
        topAdmins,
        topInviters,
      }

      return { ok: true, kind, stats }
    } catch (err: any) {
      const msg = String(err?.message || err || '')
      if (msg.includes('CHAT_ADMIN_REQUIRED')) {
        return {
          ok: false,
          error: 'admin_required',
          message:
            'Telegram did not return statistics. This usually happens when the chat is too small or inactive, or your account does not have admin rights.',
        }
      }
      if (msg.includes('MEGAGROUP_REQUIRED')) {
        return { ok: false, error: 'not_supergroup', message: 'This chat is not a supergroup.' }
      }
      if (msg.includes('BROADCAST_REQUIRED')) {
        return { ok: false, error: 'not_channel', message: 'This chat is not a broadcast channel.' }
      }
      if (msg.includes('CHANNEL_INVALID') || msg.includes('CHANNEL_PRIVATE')) {
        return { ok: false, error: 'unavailable', message: 'This chat is not available for statistics.' }
      }
      Logger.warn(`[AccountManager] getChatStats failed for ${accountId}/${chatId}:`, msg)
      return { ok: false, error: 'unknown', message: msg || 'Failed to load Telegram statistics.' }
    }
  },
} satisfies ThisType<ManagerContext>
