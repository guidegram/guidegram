import React from 'react'
import { BellOff, Check, CheckCheck, Clock, Eye, Flame, Forward, Hash, History, Pin, Trash2 } from 'lucide-react'
import { DialogItem, MessageItem } from '../../types/telegram'
import { useI18n } from '../../i18n'
import { copyTextToClipboard } from '../../utils/clipboard'
import { formatMessageTime, isSameDay } from './chatDateHelpers'

interface MessageFooterProps {
  msg: MessageItem
  chat: DialogItem
  showMessageId: boolean
  showSeconds: boolean
  isPinned: boolean
  searchQuery: string
  savedSearchQuery: string
  onViewEditHistory: (msg: MessageItem) => void
  onShowToast: (msg: string) => void
}

export const MessageFooter: React.FC<MessageFooterProps> = ({
  msg, chat, showMessageId, showSeconds, isPinned, searchQuery, savedSearchQuery, onViewEditHistory, onShowToast,
}) => {
  const { t } = useI18n()
  const isRead = Boolean(
    chat?.isSavedMessages || chat?.id === 'me' || msg.isRead === true ||
    (chat?.readOutboxMaxId !== undefined && chat.readOutboxMaxId > 0 && msg.id <= chat.readOutboxMaxId)
  )

  return (
    <div className={`text-[10px] flex items-center justify-end gap-1.5 mt-1.5 ${msg.isOutgoing ? 'text-primary-200' : 'text-gray-500'}`}>
      {showMessageId && (
        <button
          type="button"
          onClick={async (e) => { e.stopPropagation(); await copyTextToClipboard(msg.id.toString()); onShowToast(`Copied Message ID #${msg.id}`) }}
          title="Click to copy Message ID"
          className="opacity-60 hover:opacity-100 px-1 py-0.2 rounded bg-black/20 hover:bg-black/40 font-mono transition-opacity flex items-center gap-0.5 cursor-pointer"
        >
          <Hash className="w-2.5 h-2.5" /><span>{msg.id}</span>
        </button>
      )}
      {msg.ttlSeconds && (
        <span title={`Self-destruct timer: ${msg.ttlSeconds}s`} className="flex items-center gap-0.5 text-amber-300 font-mono bg-amber-500/20 px-1 py-0.2 rounded">
          <Flame className="w-2.5 h-2.5" /><span>{msg.ttlSeconds}s</span>
        </span>
      )}
      {msg.isSilent && <span title="Sent without sound" className="opacity-75"><BellOff className="w-2.5 h-2.5" /></span>}
      {msg.isDeletedLocally && (
        <span title={`This message was deleted on Telegram, but preserved locally (${msg.deletedAt ? formatMessageTime(msg.deletedAt, showSeconds) : 'deleted'})`} className="inline-flex items-center gap-1 text-[9px] font-bold text-rose-300 bg-rose-500/25 border border-rose-500/40 px-1.5 py-0.2 rounded select-none animate-in fade-in">
          <Trash2 className="w-2.5 h-2.5" /><span>[Deleted]</span>
        </span>
      )}
      {msg.editHistory && msg.editHistory.length > 0 ? (
        <button type="button" onClick={(e) => { e.stopPropagation(); onViewEditHistory(msg) }} title="Click to view previous versions" className="inline-flex items-center gap-0.5 text-[9px] font-bold text-accent-cyan bg-accent-cyan/15 hover:bg-accent-cyan/25 border border-accent-cyan/30 px-1.5 py-0.2 rounded select-none cursor-pointer">
          <History className="w-2.5 h-2.5" /><span>[Edited]</span>
        </button>
      ) : msg.editDate ? <span className="text-[10px] opacity-75 select-none">edited</span> : null}
      {msg.ttlSeconds ? (
        <span title={`Auto-deletes in ${msg.ttlSeconds}s`} className="inline-flex items-center gap-0.5 text-[10px] text-accent-cyan opacity-90 font-mono">
          <Clock className="w-2.5 h-2.5 inline" /><span>{msg.ttlSeconds}s</span>
        </span>
      ) : null}
      {isPinned && <span title="Pinned message" className="inline-flex items-center text-amber-400"><Pin className="w-2.5 h-2.5 inline" /></span>}
      {typeof msg.views === 'number' && (
        <span title={`${msg.views.toLocaleString()} views`} className="inline-flex items-center gap-0.5 text-gray-400 opacity-80">
          <Eye className="w-2.5 h-2.5 inline" />
          <span className="text-[9px] font-mono">{msg.views >= 1000000 ? `${(msg.views / 1000000).toFixed(1)}M` : msg.views >= 1000 ? `${(msg.views / 1000).toFixed(1)}K` : msg.views}</span>
        </span>
      )}
      {typeof msg.forwards === 'number' && msg.forwards > 0 && (
        <span title={`${msg.forwards.toLocaleString()} shares`} className="inline-flex items-center gap-0.5 text-gray-400 opacity-80">
          <Forward className="w-2.5 h-2.5 inline" />
          <span className="text-[9px] font-mono">{msg.forwards >= 1000 ? `${(msg.forwards / 1000).toFixed(1)}K` : msg.forwards}</span>
        </span>
      )}
      <span title={new Date(msg.date < 1e11 ? msg.date * 1000 : msg.date).toLocaleString([], { dateStyle: 'full', timeStyle: 'medium' })} className="cursor-default">
        {(savedSearchQuery || searchQuery) && !isSameDay(msg.date, Date.now()) && (
          <span className="opacity-75 font-mono text-[9px] mr-1">{new Date(msg.date < 1e11 ? msg.date * 1000 : msg.date).toLocaleDateString([], { month: 'short', day: 'numeric' })} </span>
        )}
        {formatMessageTime(msg.date, showSeconds)}
      </span>
      {msg.isOutgoing && (
        isRead ? <span title={t('chat.message_read') || 'Read'} className="inline-flex items-center"><CheckCheck className="w-3 h-3 inline text-accent-cyan" /></span>
          : <span title={t('chat.message_sent') || 'Sent'} className="inline-flex items-center"><Check className="w-3 h-3 inline text-gray-400 opacity-80" /></span>
      )}
    </div>
  )
}
