import { TelegramClient } from '@mtcute/node'
import { tl, Long, User } from '@mtcute/core'
import { AccountInfo, ProxyConfig, UserStatusInfo } from '../types'

export function extractUserStatus(rawStatus: any, isBot: boolean = false): UserStatusInfo {
  if (isBot) {
    return { status: 'bot' }
  }
  if (!rawStatus) {
    return { status: 'long_time_ago' }
  }
  try {
    const parsed = User.parseStatus(rawStatus, false)
    return {
      status: parsed.status as any,
      lastOnline: parsed.lastOnline ? parsed.lastOnline.getTime() : undefined,
      nextOffline: parsed.nextOffline ? parsed.nextOffline.getTime() : undefined,
      byMe: parsed.byMe,
    }
  } catch (_) {
    return { status: 'long_time_ago' }
  }
}

export interface ClientHolder {
  client?: TelegramClient
  session?: any
  info: AccountInfo
}

export interface PendingQrAuth {
  client: TelegramClient
  proxy?: ProxyConfig
  cancelled: boolean
  abortController: AbortController
  wakeUp?: () => void
  profile?: any
}

export class ProgressThrottler {
  private lastEmittedPercent = -1
  private lastEmittedTime = 0
  private minIntervalMs: number
  private minDeltaPercent: number

  constructor(
    private callback: (percent: number, extra?: any) => void,
    options?: { minIntervalMs?: number; minDeltaPercent?: number }
  ) {
    this.minIntervalMs = options?.minIntervalMs ?? 100
    this.minDeltaPercent = options?.minDeltaPercent ?? 1
  }

  public update(percent: number, extra?: any): void {
    const now = Date.now()
    const isComplete = percent >= 100
    const isFirst = this.lastEmittedPercent === -1

    if (
      isFirst ||
      isComplete ||
      (now - this.lastEmittedTime >= this.minIntervalMs &&
        Math.abs(percent - this.lastEmittedPercent) >= this.minDeltaPercent)
    ) {
      this.lastEmittedPercent = percent
      this.lastEmittedTime = now
      this.callback(percent, extra)
    }
  }
}

export function isPeerMatch(a?: string | null, b?: string | null): boolean {
  if (!a || !b) return false
  if (a === b) return true
  const aIsNeg = a.startsWith('-')
  const bIsNeg = b.startsWith('-')
  if (aIsNeg !== bIsNeg) return false
  const cleanA = a.replace(/^-100/, '').replace(/^-/, '')
  const cleanB = b.replace(/^-100/, '').replace(/^-/, '')
  return cleanA === cleanB
}

export function extractMessagePeerId(peer: any): string | null {
  if (!peer || typeof peer !== 'object') return null
  if (peer._ === 'peerUser' && peer.userId != null) {
    return peer.userId.toString()
  }
  if (peer._ === 'peerChat' && peer.chatId != null) {
    return `-${peer.chatId.toString()}`
  }
  if (peer._ === 'peerChannel' && peer.channelId != null) {
    return `-100${peer.channelId.toString()}`
  }
  return null
}

export function formatEntityName(entity: any, fallback = 'Unknown'): string {
  if (!entity) return fallback
  if (entity.title) return entity.title
  if (entity.displayName) return entity.displayName
  const parts = [entity.firstName, entity.lastName]
    .filter(Boolean)
    .map((s: any) => String(s).trim())
    .filter((s: string) => s.length > 0)
  if (parts.length > 0) return parts.join(' ')
  if (entity.username) return '@' + entity.username.replace(/^@/, '')
  if (entity.phone || entity.phoneNumber) return entity.phone || entity.phoneNumber
  return fallback
}

export function toLong(val: any): Long {
  if (!val) return Long.ZERO
  if (Long.isLong(val)) return val
  if (typeof val === 'bigint') return Long.fromString(val.toString())
  if (typeof val === 'number') return Long.fromNumber(val)
  if (typeof val === 'string') return Long.fromString(val)
  return Long.ZERO
}

export function toRawPeer(peerId: string | number): tl.TypeInputPeer {
  const s = String(peerId).trim()
  if (s === 'self' || s === 'me') return { _: 'inputPeerSelf' }
  const num = parseInt(s, 10)
  if (isNaN(num)) return { _: 'inputPeerSelf' }
  if (s.startsWith('-100')) {
    const channelId = parseInt(s.slice(4), 10)
    return { _: 'inputPeerChannel', channelId, accessHash: Long.ZERO }
  } else if (s.startsWith('-')) {
    const chatId = Math.abs(num)
    if (chatId > 2000000000) {
      return { _: 'inputPeerChannel', channelId: chatId, accessHash: Long.ZERO }
    }
    return { _: 'inputPeerChat', chatId }
  } else {
    return { _: 'inputPeerUser', userId: num, accessHash: Long.ZERO }
  }
}
