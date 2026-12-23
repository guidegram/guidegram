import { ChatDetails, MessageItem } from '../../types/telegram'

export function isPeerSelf(peerId?: string, accountId?: string): boolean {
  if (!peerId || !accountId) return false
  if (peerId === accountId) return true
  const cleanP = peerId.replace(/^-100/, '').replace(/^-/, '')
  const cleanA = accountId.replace(/^-100/, '').replace(/^-/, '')
  return cleanP === cleanA
}

export function classifyDroppedFile(file: File): 'media' | 'document' | 'audio' {
  const mime = file.type?.toLowerCase() || ''
  const ext = (file.name.split('.').pop() || '').toLowerCase()
  if (
    mime.startsWith('image/') ||
    mime.startsWith('video/') ||
    ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'svg', 'mp4', 'mov', 'avi', 'mkv', 'webm'].includes(ext)
  ) {
    return 'media'
  }
  if (mime.startsWith('audio/') || ['mp3', 'm4a', 'ogg', 'opus', 'flac', 'wav', 'aac', 'wma'].includes(ext)) {
    return 'audio'
  }
  return 'document'
}

export function typingStatusLabel(status: string): string {
  switch (status) {
    case 'record_voice': return 'is recording a voice message…'
    case 'upload_voice': return 'is sending a voice message…'
    case 'record_video':
    case 'record_round': return 'is recording a video…'
    case 'upload_video':
    case 'upload_round': return 'is sending a video…'
    case 'upload_photo': return 'is sending a photo…'
    case 'upload_document': return 'is sending a file…'
    case 'sticker': return 'is choosing a sticker…'
    case 'geo': return 'is sharing a location…'
    case 'contact': return 'is sharing a contact…'
    case 'game': return 'is playing a game…'
    case 'speak_call': return 'is speaking…'
    default: return 'is typing…'
  }
}

export function extractFirstUrl(text: string): string | null {
  if (!text) return null
  const mdMatch = text.match(/\[[^\]]+\]\((https?:\/\/[^\s)]+)\)/)
  if (mdMatch) return mdMatch[1]
  const match = text.match(/https?:\/\/[^\s]+/)
  if (!match) return null
  let url = match[0]
  const punctMatch = url.match(/([.,!?;:)>\]]+)$/)
  if (punctMatch) url = url.slice(0, -punctMatch[1].length)
  return url
}

export function formatScheduledRemaining(targetMs: number, currentMs: number): string {
  const diff = targetMs - currentMs
  if (diff <= 0) return '0s'
  const sec = Math.floor(diff / 1000)
  const min = Math.floor(diff / 60000)
  const hr = diff / 3600000
  if (sec < 60) return `${sec}s`
  if (min < 60) return `${min}m`
  return `${hr.toFixed(1)}h`
}

export function isSameDay(ts1?: number, ts2?: number): boolean {
  if (!ts1 || !ts2) return false
  const ms1 = ts1 < 1e11 ? ts1 * 1000 : ts1
  const ms2 = ts2 < 1e11 ? ts2 * 1000 : ts2
  const d1 = new Date(ms1)
  const d2 = new Date(ms2)
  return d1.getFullYear() === d2.getFullYear() && d1.getMonth() === d2.getMonth() && d1.getDate() === d2.getDate()
}

export function formatDayDivider(timestamp: number, t: (k: string) => string, isFa: boolean): string {
  const ms = timestamp < 1e11 ? timestamp * 1000 : timestamp
  const date = new Date(ms)
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const targetDay = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
  const diffDays = Math.round((today - targetDay) / 86400000)
  if (diffDays === 0) return t('date.today') || 'Today'
  if (diffDays === 1) return t('date.yesterday') || 'Yesterday'
  const isCurrentYear = date.getFullYear() === now.getFullYear()
  return date.toLocaleDateString(isFa ? 'fa-IR' : 'en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: isCurrentYear ? undefined : 'numeric',
  })
}

export function formatMessageTime(timestamp: number, showSeconds = true): string {
  const ms = timestamp < 1e11 ? timestamp * 1000 : timestamp
  return new Date(ms).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: showSeconds ? '2-digit' : undefined,
    hour12: false,
  })
}

export function getSenderAdminTitle(msg: MessageItem, chatDetails: ChatDetails | null): string | undefined {
  if (msg.senderRank) return msg.senderRank
  if (!chatDetails?.participants || !msg.senderId) return undefined
  const p = chatDetails.participants.find((part) => part.id === msg.senderId)
  if (!p) return undefined
  if (p.customTitle) return p.customTitle
  if (p.role === 'creator') return 'Owner'
  if (p.role === 'admin') return 'Admin'
  return undefined
}

export function getSenderRole(msg: MessageItem, chatDetails: ChatDetails | null): 'creator' | 'admin' | 'member' | undefined {
  if (!chatDetails?.participants || !msg.senderId) return undefined
  return chatDetails.participants.find((part) => part.id === msg.senderId)?.role
}
