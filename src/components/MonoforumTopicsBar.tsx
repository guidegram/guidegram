import React from 'react'
import { motion } from 'motion/react'
import { AlertCircle, Layers, MessageSquare, RefreshCw } from 'lucide-react'
import { SavedDialogItem } from '../types/telegram'
import { isRTL } from '../utils/textUtils'
import { useI18n } from '../i18n'

interface MonoforumTopicsBarProps {
  threads: SavedDialogItem[]
  activePeerId: string | null
  onSelectPeer: (peerId: string | null) => void
  loading?: boolean
  error?: string | null
  onRetry?: () => void
}

function getInitials(title: string): string {
  const parts = String(title || '').trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  return parts
    .map((p) => p[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)
}

export const MonoforumTopicsBar: React.FC<MonoforumTopicsBarProps> = ({
  threads,
  activePeerId,
  onSelectPeer,
  loading = false,
  error = null,
  onRetry,
}) => {
  const { t, formatNumber } = useI18n()

  return (
    <motion.div
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', damping: 25, stiffness: 350 }}
      className="h-11 shrink-0 bg-dark-900/90 border-b border-white/5 px-3 flex items-center gap-1.5 overflow-x-auto no-scrollbar select-none z-10 backdrop-blur-md"
    >
      <motion.button
        whileHover={{ scale: 1.04 }}
        whileTap={{ scale: 0.95 }}
        type="button"
        onClick={() => onSelectPeer(null)}
        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold shrink-0 transition-colors cursor-pointer min-h-[30px] ${
          activePeerId === null
            ? 'bg-primary-600 text-white shadow-glow'
            : 'bg-dark-800/80 text-gray-400 hover:text-gray-200 hover:bg-dark-750 border border-white/5'
        }`}
      >
        <Layers className="w-3.5 h-3.5 shrink-0" />
        <span>{t('monoforum.all')}</span>
        {threads.length > 0 && (
          <span
            className={`px-1.5 py-0.2 rounded-full text-[9px] font-bold shrink-0 ${
              activePeerId === null ? 'bg-white/20 text-white' : 'bg-white/10 text-gray-300'
            }`}
          >
            {formatNumber(threads.length)}
          </span>
        )}
      </motion.button>

      {loading && threads.length === 0 && (
        <div className="flex items-center gap-1.5 shrink-0" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-7 w-24 rounded-xl bg-dark-800/80 border border-white/5 animate-pulse shrink-0"
            />
          ))}
        </div>
      )}

      {!loading && error && threads.length === 0 && (
        <div className="flex items-center gap-2 px-2.5 py-1 rounded-xl bg-red-500/10 border border-red-500/20 text-red-300 text-xs shrink-0">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate max-w-[200px]">{error}</span>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-red-200 font-semibold cursor-pointer transition-colors"
            >
              <RefreshCw className="w-3 h-3" />
              <span>{t('monoforum.retry')}</span>
            </button>
          )}
        </div>
      )}

      {!loading && !error && threads.length === 0 && (
        <div className="flex items-center gap-1.5 px-2.5 py-1 text-xs text-gray-500 shrink-0">
          <MessageSquare className="w-3.5 h-3.5 shrink-0" />
          <span>{t('monoforum.empty')}</span>
        </div>
      )}

      {threads.map((thread) => {
        const isActive = activePeerId === thread.id
        const rtl = isRTL(thread.title)
        const unread = thread.unreadCount || (thread.unreadMark ? 1 : 0)

        return (
          <motion.button
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.96 }}
            key={thread.id}
            type="button"
            onClick={() => onSelectPeer(thread.id)}
            dir={rtl ? 'rtl' : 'ltr'}
            title={thread.lastMessageText ? `${thread.title} — ${thread.lastMessageText}` : thread.title}
            className={`flex items-center gap-1.5 ps-1.5 pe-2.5 py-1 rounded-xl text-xs font-medium shrink-0 transition-colors cursor-pointer max-w-[210px] min-h-[30px] ${
              isActive
                ? 'bg-accent-cyan/20 text-accent-cyan border border-accent-cyan/40 shadow-glow'
                : 'bg-dark-800/80 text-gray-300 hover:text-white hover:bg-dark-750 border border-white/5'
            }`}
          >
            {thread.avatarUrl ? (
              <img
                src={thread.avatarUrl}
                alt={thread.title}
                className="w-5 h-5 rounded-full object-cover shrink-0 border border-white/10"
              />
            ) : (
              <span className="w-5 h-5 rounded-full bg-primary-600/30 text-primary-200 text-[9px] font-bold flex items-center justify-center shrink-0">
                {getInitials(thread.title)}
              </span>
            )}

            <span className="truncate">{thread.title}</span>

            {unread > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-primary-500 text-white text-[9px] font-bold shrink-0">
                {formatNumber(unread)}
              </span>
            )}
          </motion.button>
        )
      })}

      {threads.length > 0 && (
        <span className="ms-auto px-2 py-0.5 text-[10px] font-medium text-gray-500 shrink-0">
          {t('monoforum.chats_count', { count: formatNumber(threads.length) })}
        </span>
      )}
    </motion.div>
  )
}
