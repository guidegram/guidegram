import React from 'react'
import {
  Image,
  Video,
  FileText,
  Music,
  Mic,
  Link2,
  BarChart2,
  MapPin,
  User,
  Smile,
  Gift,
  Gamepad2,
  Receipt,
  Dices,
  Sparkles,
  Forward,
  Eye,
} from 'lucide-react'
import { MessageItem } from '../types/telegram'
import { Avatar } from './Avatar'
import { formatFileSize, formatDuration, isRTL } from '../utils/textUtils'

interface GlobalMessageSearchRowProps {
  accountId: string
  msg: MessageItem
  query: string
  formatTime: (timestamp?: number) => string
  formatNumber: (num: number) => string
  highlightSnippet: (text: string, q: string) => React.ReactNode
  onSelect: () => void
}

/**
 * Centers a long message around the first query match so the user immediately
 * sees the matched keyword instead of unrelated leading lines.
 */
function buildCenteredSnippet(text: string, query: string, maxLen = 140): string {
  const normalized = text.replace(/\s+/g, ' ').trim()
  if (!normalized || normalized.length <= maxLen) return normalized

  const q = query.trim().toLowerCase()
  if (!q) return normalized.slice(0, maxLen) + '…'

  const idx = normalized.toLowerCase().indexOf(q)
  if (idx === -1 || idx < 48) {
    return normalized.slice(0, maxLen) + '…'
  }

  const start = Math.max(0, idx - 40)
  const end = Math.min(normalized.length, start + maxLen)
  const prefix = start > 0 ? '…' : ''
  const suffix = end < normalized.length ? '…' : ''
  return `${prefix}${normalized.slice(start, end)}${suffix}`
}

function renderMediaMeta(msg: MessageItem): {
  icon: React.ReactNode
  label: string
  pillClass: string
} | null {
  if (!msg.mediaType) return null

  switch (msg.mediaType) {
    case 'photo':
      return {
        icon: <Image className="w-3 h-3 shrink-0" />,
        label: 'Photo',
        pillClass: 'bg-cyan-500/10 text-cyan-300 border-cyan-500/20',
      }
    case 'video':
      return {
        icon: <Video className="w-3 h-3 shrink-0" />,
        label: msg.isRoundVideo
          ? `Video note${msg.mediaDuration ? ` (${formatDuration(msg.mediaDuration)})` : ''}`
          : `Video${msg.mediaDuration ? ` (${formatDuration(msg.mediaDuration)})` : ''}`,
        pillClass: 'bg-purple-500/10 text-purple-300 border-purple-500/20',
      }
    case 'document':
      return {
        icon: <FileText className="w-3 h-3 shrink-0" />,
        label: `${msg.mediaFileName || 'File'}${msg.mediaFileSize ? ` (${formatFileSize(msg.mediaFileSize)})` : ''}`,
        pillClass: 'bg-blue-500/10 text-blue-300 border-blue-500/20',
      }
    case 'audio':
      return {
        icon: <Music className="w-3 h-3 shrink-0" />,
        label: `${msg.mediaTitle || msg.mediaFileName || 'Music'}${msg.mediaPerformer ? ` • ${msg.mediaPerformer}` : msg.mediaDuration ? ` • ${formatDuration(msg.mediaDuration)}` : ''}`,
        pillClass: 'bg-amber-500/10 text-amber-300 border-amber-500/20',
      }
    case 'voice':
      return {
        icon: <Mic className="w-3 h-3 shrink-0" />,
        label: `Voice${msg.mediaDuration ? ` (${formatDuration(msg.mediaDuration)})` : ''}`,
        pillClass: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/20',
      }
    case 'webpage':
      return {
        icon: <Link2 className="w-3 h-3 shrink-0" />,
        label: msg.mediaTitle || msg.mediaUrl || 'Link',
        pillClass: 'bg-sky-500/10 text-sky-300 border-sky-500/20',
      }
    case 'poll':
      return {
        icon: <BarChart2 className="w-3 h-3 shrink-0" />,
        label: msg.mediaTitle || 'Poll',
        pillClass: 'bg-indigo-500/10 text-indigo-300 border-indigo-500/20',
      }
    case 'sticker':
      return {
        icon: <Smile className="w-3 h-3 shrink-0" />,
        label: msg.mediaTitle ? `Sticker ${msg.mediaTitle}` : 'Sticker',
        pillClass: 'bg-pink-500/10 text-pink-300 border-pink-500/20',
      }
    case 'geo':
    case 'venue':
      return {
        icon: <MapPin className="w-3 h-3 shrink-0" />,
        label: msg.mediaTitle || 'Location',
        pillClass: 'bg-rose-500/10 text-rose-300 border-rose-500/20',
      }
    case 'contact':
      return {
        icon: <User className="w-3 h-3 shrink-0" />,
        label: msg.mediaTitle || 'Contact',
        pillClass: 'bg-teal-500/10 text-teal-300 border-teal-500/20',
      }
    case 'giveaway':
      return {
        icon: <Gift className="w-3 h-3 shrink-0" />,
        label: msg.mediaTitle || 'Giveaway',
        pillClass: 'bg-fuchsia-500/10 text-fuchsia-300 border-fuchsia-500/20',
      }
    case 'game':
      return {
        icon: <Gamepad2 className="w-3 h-3 shrink-0" />,
        label: msg.mediaTitle || 'Game',
        pillClass: 'bg-violet-500/10 text-violet-300 border-violet-500/20',
      }
    case 'invoice':
      return {
        icon: <Receipt className="w-3 h-3 shrink-0" />,
        label: msg.mediaTitle || 'Invoice',
        pillClass: 'bg-lime-500/10 text-lime-300 border-lime-500/20',
      }
    case 'dice':
      return {
        icon: <Dices className="w-3 h-3 shrink-0" />,
        label: msg.mediaTitle || 'Dice',
        pillClass: 'bg-orange-500/10 text-orange-300 border-orange-500/20',
      }
    case 'paid_media':
    case 'story':
      return {
        icon: <Sparkles className="w-3 h-3 shrink-0" />,
        label: msg.mediaTitle || (msg.mediaType === 'story' ? 'Story' : 'Paid Media'),
        pillClass: 'bg-yellow-500/10 text-yellow-300 border-yellow-500/20',
      }
    default:
      return null
  }
}

export const GlobalMessageSearchRow: React.FC<GlobalMessageSearchRowProps> = ({
  accountId,
  msg,
  query,
  formatTime,
  formatNumber,
  highlightSnippet,
  onSelect,
}) => {
  const primaryTitle = msg.chatTitle || msg.senderName || 'Telegram'
  const showSenderSub = Boolean(msg.chatTitle && msg.senderName && msg.senderName !== msg.chatTitle)
  const mediaMeta = renderMediaMeta(msg)
  const transcriptText = msg.transcription?.trim() || ''
  const snippetSource = msg.text || transcriptText
  const snippet = snippetSource ? buildCenteredSnippet(snippetSource, query) : ''
  const transcriptSnippet =
    transcriptText && msg.text ? buildCenteredSnippet(transcriptText, query, 120) : ''
  const rtlSnippet = snippet ? isRTL(snippet) : false
  const rtlTranscript = transcriptSnippet ? isRTL(transcriptSnippet) : false

  return (
    <div
      onClick={onSelect}
      className="group p-2.5 rounded-xl hover:bg-dark-800/85 border border-transparent hover:border-white/5 cursor-pointer transition-all flex items-start gap-2.5"
    >
      <div className="pt-0.5 shrink-0">
        <Avatar
          accountId={accountId}
          peerId={msg.chatId}
          title={primaryTitle}
          initials={primaryTitle.charAt(0)}
          size="md"
          isChannel={msg.chatId.startsWith('-100')}
        />
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-2 mb-0.5">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-xs font-bold text-gray-100 group-hover:text-accent-cyan transition-colors truncate">
              {primaryTitle}
            </span>
            {msg.isForwarded && (
              <Forward className="w-3 h-3 text-gray-400 shrink-0" />
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {typeof msg.views === 'number' && msg.views > 0 && (
              <span className="hidden sm:inline-flex items-center gap-0.5 text-[10px] text-gray-500 font-mono">
                <Eye className="w-2.5 h-2.5" />
                {formatNumber(msg.views)}
              </span>
            )}
            <span className="text-[10px] text-gray-400 font-mono">{formatTime(msg.date)}</span>
          </div>
        </div>

        {showSenderSub && (
          <div className="text-[10px] text-accent-cyan/80 font-medium truncate mb-1">
            {msg.senderName}
          </div>
        )}

        {mediaMeta && (
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            {msg.strippedThumb && (
              <img
                src={msg.strippedThumb}
                alt=""
                className="w-7 h-7 rounded-md object-cover shrink-0 border border-white/10"
              />
            )}
            <span
              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-[10px] font-medium max-w-full ${mediaMeta.pillClass}`}
            >
              {mediaMeta.icon}
              <span className="truncate">{mediaMeta.label}</span>
            </span>
            {transcriptText && (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 text-[10px] font-semibold">
                <Mic className="w-2.5 h-2.5 shrink-0" />
                <span>Voice Transcript Match</span>
              </span>
            )}
          </div>
        )}

        {snippet && (
          <div
            dir={rtlSnippet ? 'rtl' : 'ltr'}
            className="text-[11px] text-gray-300 line-clamp-2 leading-relaxed break-words"
          >
            {highlightSnippet(snippet, query)}
          </div>
        )}

        {transcriptSnippet && (
          <div
            dir={rtlTranscript ? 'rtl' : 'ltr'}
            className="mt-1 px-2 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-[10px] text-emerald-200 line-clamp-2 leading-relaxed break-words"
          >
            {highlightSnippet(transcriptSnippet, query)}
          </div>
        )}
      </div>
    </div>
  )
}
