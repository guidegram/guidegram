import React from 'react'
import { AnimatePresence, motion } from 'motion/react'
import {
  BarChart2, Bot, Briefcase, Check, ChevronLeft, ChevronRight, Clock, Copy, EyeOff, FolderDown,
  Hash, Image as ImageIcon, Info, Lock, MessageSquare, MoreVertical, Palette, Phone, Radio, Search, Sparkles, Trash2,
} from 'lucide-react'
import { ChatDetails, DialogItem, ScheduledMessageItem } from '../../types/telegram'
import { useI18n } from '../../i18n'
import { formatUserStatus, isRTL } from '../../utils/textUtils'
import { Avatar } from '../Avatar'
import { ModernTooltip } from '../ui/ModernTooltip'
import { CustomEmojiView } from './CustomEmojiView'

export interface ChatHeaderProps {
  chat: DialogItem
  chatDetails: ChatDetails | null
  ghostMode: boolean
  showChatId: boolean
  copiedChatId: boolean
  isSavedChat: boolean
  isFa: boolean
  typingUsers: Array<{ name: string; status: string }>
  localDeletedCount: number
  isLaunchingMiniApp: boolean
  isCallJoined: boolean
  isSearchOpen: boolean
  savedSearchQuery: string
  chatScheduledMessages: ScheduledMessageItem[]
  nextScheduledItem: ScheduledMessageItem | null
  scheduledTickerNow: number
  isHeaderMoreMenuOpen: boolean
  setIsHeaderMoreMenuOpen: React.Dispatch<React.SetStateAction<boolean>>
  headerMoreMenuRef: React.RefObject<HTMLDivElement | null>
  onBack?: () => void
  onOpenInfo: () => void
  onOpenSecretFingerprint: () => void
  onOpenAutoDelete: () => void
  onCopyChatId: () => void
  onToggleGhostMode: () => void
  onLaunchMiniApp: () => void
  onPurgeChatDeleted: () => void
  onOpenGroupCall: () => void
  onSelectUserOrChat?: (target: string) => void
  onToggleSearch: () => void
  onOpenScheduledList: () => void
  onOpenSharedMedia: () => void
  onOpenStatsModal: () => void
  onOpenExportChat: () => void
  onOpenChatTheme: () => void
  onOpenBusinessModal: () => void
  formatScheduledRemaining: (ts: number, now: number) => string
  typingStatusLabel: (status: string) => string
}

export const ChatHeader: React.FC<ChatHeaderProps> = React.memo((props) => {
  const { t } = useI18n()
  const {
    chat, chatDetails, ghostMode, showChatId, copiedChatId, isSavedChat, isFa, typingUsers,
    localDeletedCount, isLaunchingMiniApp, isCallJoined, isSearchOpen, savedSearchQuery,
    chatScheduledMessages, nextScheduledItem, scheduledTickerNow, isHeaderMoreMenuOpen,
    setIsHeaderMoreMenuOpen, headerMoreMenuRef, onBack, onOpenInfo, onOpenSecretFingerprint,
    onOpenAutoDelete, onCopyChatId, onToggleGhostMode, onLaunchMiniApp, onPurgeChatDeleted,
    onOpenGroupCall, onSelectUserOrChat, onToggleSearch, onOpenScheduledList, onOpenSharedMedia,
    onOpenStatsModal, onOpenExportChat, onOpenChatTheme, onOpenBusinessModal,
    formatScheduledRemaining, typingStatusLabel,
  } = props

  const title = isSavedChat ? (t('app.saved_messages') || 'Saved Messages') : chat.title
  const presence = formatUserStatus(chatDetails?.userStatus || chat.userStatus, t, {
    isBot: chat.isBot,
    isGroup: chat.isGroup,
    isChannel: chat.isChannel,
  })

  return (
    <div className="h-16 shrink-0 gg-header-glass px-3 sm:px-4 flex items-center justify-between z-20">
      <div className="flex items-center gap-1.5 min-w-0">
        {onBack && (
          <motion.button whileTap={{ scale: 0.92 }} type="button" onClick={onBack} title="Back" className="p-2 -ml-1 mr-1 rounded-xl text-gray-300 hover:text-white bg-white/5 hover:bg-white/10 cursor-pointer shrink-0">
            <ChevronLeft className="w-5 h-5" />
          </motion.button>
        )}
        <div onClick={onOpenInfo} title="View chat details" className="chat-header-fluid flex items-center gap-3 hover:bg-white/5 p-1.5 -ml-1.5 rounded-2xl transition-colors cursor-pointer group max-w-lg min-w-0">
          <motion.div
            key={`header-avatar-${chat.id}`}
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ type: 'spring', stiffness: 500, damping: 28 }}
            className="shrink-0"
          >
            <Avatar accountId={chat.accountId} peerId={chat.id} title={title} initials={isSavedChat ? '🔖' : chat.avatarInitials} avatarUrl={isSavedChat ? undefined : chat.avatarUrl} size="md" isSavedMessages={isSavedChat} isChannel={chat.isChannel} isForum={Boolean(chatDetails?.isForum ?? chat.isForum)} />
          </motion.div>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={`header-meta-${chat.id}`}
              initial={{ opacity: 0, y: 3 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -3 }}
              transition={{ type: 'spring', stiffness: 450, damping: 30, mass: 0.6 }}
              className="min-w-0"
            >
              <div className="flex items-center gap-1.5">
                <span dir={isRTL(title) ? 'rtl' : 'ltr'} className="text-xs font-bold text-gray-100 group-hover:text-primary-300 truncate">{title}</span>
                {(chat.isSecretChat || chatDetails?.isSecretChat) && (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-accent-emerald/15 border border-accent-emerald/30 text-accent-emerald text-[10px] font-semibold"><Lock className="w-2.5 h-2.5" /><span>E2EE</span></span>
                )}
                {(chatDetails?.customEmojiStatusId || chat.customEmojiStatusId) ? (
                  <CustomEmojiView accountId={chat.accountId} documentId={chatDetails?.customEmojiStatusId || chat.customEmojiStatusId!} fallback="⭐" className="inline-block w-4 h-4 shrink-0" />
                ) : (chatDetails?.isPremium || chat.isPremium) ? (
                  <Sparkles className="w-3.5 h-3.5 text-accent-cyan fill-accent-cyan shrink-0" />
                ) : null}
                <ChevronRight className="w-3.5 h-3.5 text-gray-500 group-hover:text-primary-400 shrink-0" />
              </div>
              <div className="text-[11px] text-gray-400 truncate">
                {isSavedChat ? (isFa ? 'فضای ابری اختصاصی و یادداشت‌ها' : 'Cloud storage & notes')
                  : typingUsers.length > 0 ? (
                    <span className="inline-flex items-center gap-1 text-accent-cyan">
                      <span className="inline-flex items-center gap-0.5">
                        <span className="typing-pulse-dot w-1 h-1 rounded-full bg-accent-cyan" />
                        <span className="typing-pulse-dot w-1 h-1 rounded-full bg-accent-cyan" style={{ animationDelay: '0.18s' }} />
                        <span className="typing-pulse-dot w-1 h-1 rounded-full bg-accent-cyan" style={{ animationDelay: '0.36s' }} />
                      </span>
                      <span>{typingUsers.length === 1 ? `${typingUsers[0].name} ${typingStatusLabel(typingUsers[0].status)}` : 'Several people are typing…'}</span>
                    </span>
                  )
                  : (chat.isSecretChat || chatDetails?.isSecretChat) ? <span className="text-accent-emerald">Secret Chat (E2EE)</span>
                  : chat.isChannel ? 'Broadcast Channel' : chat.isGroup ? 'Group Chat' : chat.isBot ? 'Bot'
                  : <span className={presence.isOnline ? 'text-emerald-400 font-medium' : 'text-gray-400'}>{presence.text}</span>}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      <div role="toolbar" aria-label="Chat actions" className="flex items-center gap-2 shrink-0">
        {(chat.isSecretChat || chatDetails?.isSecretChat) && (
          <ModernTooltip content="E2EE Key Fingerprint">
            <button type="button" onClick={onOpenSecretFingerprint} className="gg-pill-btn bg-accent-emerald/15 text-accent-emerald border-accent-emerald/30 text-xs font-semibold cursor-pointer">
              <Lock className="w-3.5 h-3.5" /><span>{chat.secretChatVisualEmojis ? chat.secretChatVisualEmojis.join(' ') : 'E2EE'}</span>
            </button>
          </ModernTooltip>
        )}
        <ModernTooltip content="Auto-Delete Timer (TTL)">
          <button type="button" onClick={onOpenAutoDelete} className={`gg-pill-btn text-xs font-semibold cursor-pointer ${(chatDetails?.historyTtlPeriod || chat.historyTtlPeriod) ? '!bg-accent-cyan/15 text-accent-cyan' : 'text-gray-400 hover:text-white'}`}>
            <Clock className="w-3.5 h-3.5" /><span>{(chatDetails?.historyTtlPeriod || chat.historyTtlPeriod) ? `${Math.round((chatDetails?.historyTtlPeriod || chat.historyTtlPeriod!) / 86400)}d` : 'TTL'}</span>
          </button>
        </ModernTooltip>
        {showChatId && (
          <ModernTooltip content={copiedChatId ? 'Copied!' : 'Copy Chat ID'}>
            <button type="button" onClick={onCopyChatId} className="gg-pill-btn text-gray-300 text-xs font-mono cursor-pointer">
              <Hash className="w-3.5 h-3.5 text-primary-400" /><span>ID: {chat.id}</span>{copiedChatId ? <Check className="w-3 h-3 text-accent-emerald" /> : <Copy className="w-3 h-3 text-gray-500" />}
            </button>
          </ModernTooltip>
        )}
        <ModernTooltip content={ghostMode ? 'Ghost Mode Active' : 'Enable Ghost Mode'}>
          <button type="button" aria-pressed={ghostMode} onClick={onToggleGhostMode} className={`gg-pill-btn text-xs font-medium cursor-pointer ${ghostMode ? '!bg-accent-violet/20 text-accent-violet' : 'text-gray-400 hover:text-white'}`}>
            <EyeOff className="w-3.5 h-3.5" /><span className="hidden sm:inline">Ghost: {ghostMode ? 'ON' : 'OFF'}</span>
          </button>
        </ModernTooltip>
        {chat.isBot && (
          <button type="button" onClick={onLaunchMiniApp} disabled={isLaunchingMiniApp} className="px-3 py-1.5 rounded-full bg-primary-600/35 text-primary-200 border border-primary-400/40 flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
            <Bot className={`w-4 h-4 ${isLaunchingMiniApp ? 'animate-spin' : ''}`} /><span className="hidden sm:inline">{t('miniapp.launch')}</span>
          </button>
        )}
        {localDeletedCount > 0 && (
          <button type="button" onClick={onPurgeChatDeleted} className="gg-pill-btn !bg-rose-500/15 text-rose-400 !border-rose-500/30 cursor-pointer">
            <Trash2 className="w-3.5 h-3.5" /><span className="text-[11px] font-bold font-mono">{localDeletedCount}</span>
          </button>
        )}
        <div role="group" className="gg-toolbar-cluster">
          {(chat.isGroup || chat.isChannel) && (chatDetails?.hasGroupCall || isCallJoined || chatDetails?.canManageCalls || chatDetails?.isCreator || chatDetails?.isAdmin) && (
            <button type="button" onClick={onOpenGroupCall} className="gg-icon-btn hover:text-emerald-400 cursor-pointer"><Radio className="w-4 h-4" /></button>
          )}
          {(chatDetails?.linkedChatId || chatDetails?.hasDiscussionGroup) && onSelectUserOrChat && (
            <button type="button" onClick={() => onSelectUserOrChat(chatDetails.linkedChatId!)} className="gg-icon-btn !px-2.5 gap-1.5 text-cyan-300 text-xs cursor-pointer"><MessageSquare className="w-4 h-4" /><span className="hidden md:inline">Discussion</span></button>
          )}
          {!chat.isGroup && !chat.isChannel && !chat.isBot && !chat.isSavedMessages && !isSavedChat && (
            <button type="button" onClick={onOpenGroupCall} className="gg-icon-btn hover:text-emerald-400 cursor-pointer"><Phone className="w-4 h-4 text-emerald-400" /></button>
          )}
          <button type="button" onClick={onToggleSearch} aria-pressed={chat.isSavedMessages ? Boolean(savedSearchQuery.trim()) : isSearchOpen} className="gg-icon-btn cursor-pointer"><Search className="w-4 h-4" /></button>
          <button type="button" onClick={onOpenScheduledList} title={nextScheduledItem ? formatScheduledRemaining(nextScheduledItem.scheduledDate, scheduledTickerNow) : t('chat.scheduled_messages')} className="gg-icon-btn relative cursor-pointer">
            <Clock className="w-4 h-4 text-accent-violet" />
            {chatScheduledMessages.length > 0 && <span className="absolute -top-1 -end-1 px-1 min-w-[16px] h-4 rounded-full bg-accent-violet text-[9px] font-bold text-white flex items-center justify-center">{chatScheduledMessages.length}</span>}
          </button>
          <button type="button" onClick={onOpenSharedMedia} className="gg-icon-btn hover:text-primary-400 cursor-pointer"><ImageIcon className="w-4 h-4 text-primary-400" /></button>
          <button type="button" onClick={onOpenInfo} className="gg-icon-btn hover:text-white cursor-pointer"><Info className="w-4 h-4" /></button>
          <div ref={headerMoreMenuRef} className="relative">
            <button type="button" onClick={() => setIsHeaderMoreMenuOpen((p) => !p)} className="gg-icon-btn cursor-pointer"><MoreVertical className="w-4 h-4" /></button>
            {isHeaderMoreMenuOpen && (
              <div className="absolute right-0 top-full mt-2 w-60 p-1.5 rounded-2xl gg-popover-surface z-50 flex flex-col gap-0.5 select-none">
                {chat.isGroup && (chatDetails?.isCreator || chatDetails?.isAdmin) && (
                  <button type="button" onClick={() => { setIsHeaderMoreMenuOpen(false); onOpenStatsModal() }} className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-gray-200 hover:bg-white/[0.08] cursor-pointer text-start"><BarChart2 className="w-4 h-4 text-accent-cyan" /><span>{t('chat.group_stats')}</span></button>
                )}
                <button type="button" onClick={() => { setIsHeaderMoreMenuOpen(false); onOpenExportChat() }} className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-gray-200 hover:bg-white/[0.08] cursor-pointer text-start"><FolderDown className="w-4 h-4 text-accent-cyan" /><span>Export Chat History (HTML/JSON)</span></button>
                <button type="button" onClick={() => { setIsHeaderMoreMenuOpen(false); onOpenChatTheme() }} className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-gray-200 hover:bg-white/[0.08] cursor-pointer text-start"><Palette className="w-4 h-4 text-accent-violet" /><span>Chat Theme &amp; Wallpaper</span></button>
                <button type="button" onClick={() => { setIsHeaderMoreMenuOpen(false); onOpenBusinessModal() }} className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-gray-200 hover:bg-white/[0.08] cursor-pointer text-start"><Briefcase className="w-4 h-4 text-accent-cyan" /><span>Business Hours &amp; Auto-Replies</span></button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
})
