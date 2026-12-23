import React from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Bookmark, CheckSquare, Copy, Forward, Languages, Pencil, Reply, Smile, Trash2 } from 'lucide-react'
import { DialogItem, MessageItem, MessageReactionItem } from '../../types/telegram'
import { useI18n } from '../../i18n'
import { copyTextToClipboard } from '../../utils/clipboard'
import { triggerReactionBurst } from '../../utils/triggerReactionBurst'
import { extractRichMessageText } from './RichMessageRenderer'

interface MessageActionBarProps {
  msg: MessageItem
  chat: DialogItem
  isOutgoing: boolean
  isSelected: boolean
  isSelectionMode: boolean
  allowedReactions: string[]
  reactionOverrides: Record<number, MessageReactionItem[]>
  activeReactionPickerMsgId: number | null
  setActiveReactionPickerMsgId: React.Dispatch<React.SetStateAction<number | null>>
  showAllReactions: boolean
  setShowAllReactions: React.Dispatch<React.SetStateAction<boolean>>
  quickForwardToSaved: boolean
  alwaysDeleteBoth: boolean
  translations: Record<number, string>
  translatingIds: Record<number, boolean>
  canDelete: boolean
  onToggleReaction: (msg: MessageItem, emoji: string) => void
  onOpenPaidReaction: (msgId: number) => void
  onReply: (msg: MessageItem) => void
  onQuickForwardToSaved?: (msg: MessageItem) => Promise<boolean> | void
  onOpenDirectForward: (msg: MessageItem) => void
  onStartEdit: (msg: MessageItem) => void
  onTranslate: (msgId: number) => void
  onDelete?: (msg: MessageItem, e: React.MouseEvent) => Promise<boolean | void>
  onToggleSelect: (msgId: number) => void
  onShowToast: (msg: string) => void
}

export const MessageActionBar: React.FC<MessageActionBarProps> = ({
  msg, chat, isOutgoing, isSelected, isSelectionMode, allowedReactions, reactionOverrides,
  activeReactionPickerMsgId, setActiveReactionPickerMsgId, showAllReactions, setShowAllReactions,
  quickForwardToSaved, alwaysDeleteBoth, translations, translatingIds, canDelete,
  onToggleReaction, onOpenPaidReaction, onReply, onQuickForwardToSaved, onOpenDirectForward,
  onStartEdit, onTranslate, onDelete, onToggleSelect, onShowToast,
}) => {
  const { t } = useI18n()
  const posClass = isOutgoing ? 'right-full mr-2 origin-top-right' : 'left-full ml-2 origin-top-left'
  const pickerPosClass = isOutgoing ? 'right-0' : 'left-0'
  const canEdit = !msg.isService && (msg.isOutgoing || chat?.isSavedMessages || chat?.id === 'saved_messages') && (Boolean(msg.text?.trim()) || Boolean(msg.mediaType || msg.mediaUrl))

  return (
    <div className={`opacity-0 translate-y-1.5 scale-95 group-hover:opacity-100 group-hover:translate-y-0 group-hover:scale-100 ${activeReactionPickerMsgId === msg.id ? '!opacity-100 !pointer-events-auto !translate-y-0 !scale-100' : ''} absolute top-0 ${posClass} z-30 transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] pointer-events-none group-hover:pointer-events-auto flex flex-col items-center gap-0.5 bg-dark-850/95 p-1 rounded-2xl border border-white/15 group-hover:backdrop-blur-xl group-hover:shadow-2xl ${isSelectionMode ? '!hidden' : ''}`}>
      {allowedReactions.length > 0 && (
        <div className="relative">
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); setActiveReactionPickerMsgId((p) => (p === msg.id ? null : msg.id)); setShowAllReactions(false) }}
            title="Add reaction"
            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${activeReactionPickerMsgId === msg.id ? 'text-amber-400 bg-dark-750' : 'text-gray-400 hover:text-amber-400 hover:bg-dark-750'}`}
          >
            <Smile className="w-3.5 h-3.5" />
          </button>
          <AnimatePresence>
            {activeReactionPickerMsgId === msg.id && (
              <motion.div
                initial={{ opacity: 0, scale: 0.85, y: 8 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.88, y: 6 }}
                transition={{ type: 'spring', stiffness: 460, damping: 26, mass: 0.6 }}
                onClick={(e) => e.stopPropagation()}
                className={`absolute bottom-full mb-2 ${pickerPosClass} z-50 p-2 rounded-2xl bg-dark-850/98 backdrop-blur-xl border border-white/15 shadow-2xl reaction-picker-spring`}
              >
                <div className="flex items-center gap-1 flex-wrap max-w-[220px]">
                  {allowedReactions.slice(0, showAllReactions ? 36 : 6).map((emoji) => {
                    const isChosen = (reactionOverrides[msg.id] ?? msg.reactions ?? []).some((r) => r.emoji === emoji && r.chosen)
                    return (
                      <motion.button
                        key={emoji} type="button" whileHover={{ scale: 1.3 }} whileTap={{ scale: 0.85 }} transition={{ type: 'spring', stiffness: 500, damping: 20 }}
                        onClick={(e) => { triggerReactionBurst(e.clientX, e.clientY, emoji); onToggleReaction(msg, emoji); setActiveReactionPickerMsgId(null) }}
                        className={`transition-all text-sm cursor-pointer p-1 rounded-xl ${isChosen ? 'bg-primary-500/30 ring-1 ring-primary-400 reaction-burst-pop' : 'hover:bg-white/10'}`}
                        title={`${isChosen ? 'Remove' : 'React with'} ${emoji}`}
                      >
                        {emoji}
                      </motion.button>
                    )
                  })}
                  {allowedReactions.length > 6 && !showAllReactions && (
                    <button type="button" onClick={() => setShowAllReactions(true)} className="p-1 rounded-xl text-gray-400 hover:text-white hover:bg-white/10 text-xs font-bold cursor-pointer" title="Show all reactions">+{allowedReactions.length - 6}</button>
                  )}
                  {!isOutgoing && (
                    <motion.button type="button" whileHover={{ scale: 1.25 }} whileTap={{ scale: 0.88 }} transition={{ type: 'spring', stiffness: 500, damping: 20 }} onClick={() => { setActiveReactionPickerMsgId(null); onOpenPaidReaction(msg.id) }} className="p-1 rounded-xl text-amber-400 hover:text-amber-300 hover:bg-amber-500/20 text-xs font-bold cursor-pointer flex items-center justify-center shadow-xs" title={t('stars.send_star_reaction')}>⭐️</motion.button>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      <button type="button" onClick={(e) => { e.stopPropagation(); onReply(msg) }} title="Reply to message" className="p-1.5 rounded-lg text-gray-400 hover:text-primary-400 hover:bg-dark-750 cursor-pointer"><Reply className="w-3.5 h-3.5" /></button>

      {quickForwardToSaved && onQuickForwardToSaved && (
        <button type="button" onClick={async (e) => { e.stopPropagation(); const ok = await onQuickForwardToSaved(msg); onShowToast(ok !== false ? 'Forwarded to Saved Messages!' : 'Failed to forward to Saved Messages') }} title="Quick Forward to Saved Messages (Ctrl+Click on message)" className="p-1.5 rounded-lg text-gray-400 hover:text-accent-cyan hover:bg-dark-750 cursor-pointer"><Bookmark className="w-3.5 h-3.5" /></button>
      )}

      <button type="button" onClick={(e) => { e.stopPropagation(); onOpenDirectForward(msg) }} title="Direct Forward without Quote (Alt+F)" className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-dark-750 cursor-pointer"><Forward className="w-3.5 h-3.5" /></button>

      <button
        type="button"
        onClick={async (e) => {
          e.stopPropagation()
          const richText = msg.richMessage ? extractRichMessageText(msg.richMessage) : '', plainText = msg.text?.trim() || ''
          const textToCopy = plainText && richText && !richText.includes(plainText) ? `${plainText}\n\n${richText}` : (plainText || richText)
          if (!textToCopy) { onShowToast(`Message #${msg.id} has no text to copy`); return }
          onShowToast((await copyTextToClipboard(textToCopy)) ? `Copied message #${msg.id} text` : 'Failed to copy text')
        }}
        title="Copy Text (Alt+C)" className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-dark-750 cursor-pointer"
      >
        <Copy className="w-3.5 h-3.5" />
      </button>

      {canEdit && (
        <button type="button" onClick={(e) => { e.stopPropagation(); onStartEdit(msg) }} title={!msg.text?.trim() && (msg.mediaType || msg.mediaUrl) ? (t('chat.add_caption') || 'Add Caption') : (t('chat.edit_message') || 'Edit Message')} className="p-1.5 rounded-lg text-gray-400 hover:text-accent-cyan hover:bg-dark-750 cursor-pointer"><Pencil className="w-3.5 h-3.5" /></button>
      )}

      {msg.text && (
        <button type="button" onClick={(e) => { e.stopPropagation(); onTranslate(msg.id) }} disabled={translatingIds[msg.id]} title="Translate to Persian (Alt+T)" className={`p-1.5 rounded-lg cursor-pointer ${translations[msg.id] ? 'text-accent-cyan bg-accent-cyan/15' : 'text-gray-400 hover:text-accent-cyan hover:bg-dark-750'}`}>
          <Languages className={`w-3.5 h-3.5 ${translatingIds[msg.id] ? 'animate-spin text-accent-cyan' : ''}`} />
        </button>
      )}

      {onDelete && canDelete && (
        <button
          type="button"
          onClick={async (e) => {
            e.stopPropagation()
            if (window.confirm(alwaysDeleteBoth ? `Delete message #${msg.id} for both sides?` : `Delete message #${msg.id}?`)) {
              const ok = await onDelete(msg, e)
              onShowToast(ok !== false ? `Deleted message #${msg.id}` : 'Failed to delete message')
            }
          }}
          title={alwaysDeleteBoth ? 'Delete for everyone' : 'Delete message'}
          className="p-1.5 rounded-lg text-gray-400 hover:text-accent-rose hover:bg-dark-750 cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      )}

      <button type="button" onClick={(e) => { e.stopPropagation(); onToggleSelect(msg.id) }} title={isSelected ? t('chat.deselect') || 'Deselect' : t('chat.select') || 'Select'} className={`p-1.5 rounded-lg cursor-pointer ${isSelected ? 'text-primary-400 bg-primary-500/20' : 'text-gray-400 hover:text-primary-400 hover:bg-dark-750'}`}><CheckSquare className="w-3.5 h-3.5" /></button>
    </div>
  )
}
