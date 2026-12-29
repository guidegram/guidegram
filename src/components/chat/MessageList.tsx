import React from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Bookmark, CheckCheck, ChevronDown, MessageSquare, RefreshCw, Sparkles, X } from 'lucide-react'
import { ChatDetails, DialogItem, MessageItem } from '../../types/telegram'
import { useI18n } from '../../i18n'
import { detectTextDirection } from '../../utils/textUtils'
import { BotIntroCard } from './BotIntroCard'
import { formatDayDivider, isSameDay } from './chatDateHelpers'
import { StreamingDraftItem } from './chatTypes'
import { OFFICIAL_CHAT_THEMES } from './ChatThemeModal'
import { DateNavigatorPopover } from './DateNavigatorPopover'
import { FormattedText } from './FormattedText'
import { MessageBubble, MessageBubbleProps } from './MessageBubble'
import { RichMessageRenderer } from './RichMessageRenderer'
import { buildVirtualMessageRows, VirtualMessageList, VirtualRow } from '../virtual/VirtualMessageList'

interface MessageListProps extends Omit<MessageBubbleProps, 'msg' | 'isSelected' | 'isPinned' | 'canDelete'> {
  filteredMessages: MessageItem[]
  streamingDrafts: StreamingDraftItem[]
  chatDetails: ChatDetails | null
  ghostMode: boolean
  isFa: boolean
  isSavedSearching: boolean
  savedSearchQuery: string
  savedSourceFilter: string | null
  savedTagFilter: string | null
  savedMediaFilter: 'all' | 'media' | 'files' | 'links' | 'voice'
  onClearSavedFilters: () => void
  botInfoState: any
  isBotStarting: boolean
  onStartBot: (startParam?: string) => void
  isLoadingOlder: boolean
  firstUnreadMessageId: number | null
  lastMarkedReadIdRef: React.MutableRefObject<number>
  onUpdateUnreadCount?: (chatId: string, count: number) => void
  messagesContainerRef: React.RefObject<HTMLDivElement | null>
  messagesEndRef: React.RefObject<HTMLDivElement | null>
  userHasScrolledRef: React.MutableRefObject<boolean>
  onScroll: () => void
  onMouseDown: (e: React.MouseEvent<HTMLDivElement>) => void
  clearSelection: () => void
  showScrollBottom: boolean
  unreadScrollCount: number
  onScrollToBottom: () => void
  floatingScrollDate: number | null
  showFloatingDate: boolean
  setShowFloatingDate: (v: boolean) => void
  isDateNavOpen: boolean
  setIsDateNavOpen: React.Dispatch<React.SetStateAction<boolean>>
  targetJumpDate: string
  setTargetJumpDate: (v: string) => void
  floatingDateTimerRef: React.MutableRefObject<NodeJS.Timeout | null>
  isFloatingDateHoveredRef: React.MutableRefObject<boolean>
  formatFloatingDate: (ts: number) => string
  onJumpToPreset: (preset: 'today' | 'yesterday' | 'week' | 'month' | 'threeMonths' | 'first') => void
  onJumpToTimestamp: (ts: number) => void
  isMessageSelected: (id: number) => boolean
  isMessagePinned: (id: number) => boolean
  canDeleteMessage: (msg: MessageItem) => boolean
}

export const MessageList: React.FC<MessageListProps> = React.memo((p) => {
  const {
    t,
  } = useI18n()
  const {
    chat, chatDetails, filteredMessages, groupedAlbums, isFa,
    streamingDrafts: _sd, isSavedSearching: _iss, savedSourceFilter: _ssf, savedTagFilter: _stf,
    savedMediaFilter: _smf, onClearSavedFilters: _ocsf, botInfoState: _bis, isBotStarting: _ibs,
    onStartBot: _osb, isLoadingOlder: _ilo, firstUnreadMessageId: _fui, lastMarkedReadIdRef: _lmr,
    onUpdateUnreadCount: _ouu, messagesContainerRef: _mcr, messagesEndRef: _mer, userHasScrolledRef: _uhs,
    onScroll: _os, onMouseDown: _omd, clearSelection: _cs, showScrollBottom: _ssb,
    unreadScrollCount: _usc, onScrollToBottom: _ostb, floatingScrollDate: _fsd, showFloatingDate: _sfd,
    setShowFloatingDate: _ssfd, isDateNavOpen: _idn, setIsDateNavOpen: _sidn, targetJumpDate: _tjd,
    setTargetJumpDate: _stjd, floatingDateTimerRef: _fdt, isFloatingDateHoveredRef: _ifdh,
    formatFloatingDate: _ffd, onJumpToPreset: _ojp, onJumpToTimestamp: _ojt,
    isMessageSelected: _ims, isMessagePinned: _imp, canDeleteMessage: _cdm,
    ...rawBubbleBaseProps
  } = p
  const bubblePropsRef = React.useRef(rawBubbleBaseProps)
  bubblePropsRef.current = rawBubbleBaseProps

  const activeThemeObj = React.useMemo(() => {
    const em = chatDetails?.chatTheme || chat?.chatTheme
    return em ? OFFICIAL_CHAT_THEMES.find((x) => x.emoticon === em) || null : null
  }, [chatDetails?.chatTheme, chat?.chatTheme])

  const virtualRows = React.useMemo(
    () =>
      buildVirtualMessageRows(
        filteredMessages,
        groupedAlbums,
        p.firstUnreadMessageId,
        p.streamingDrafts
      ),
    [filteredMessages, groupedAlbums, p.firstUnreadMessageId, p.streamingDrafts]
  )

  const chatScopeKey = `${chat?.accountId || ''}:${chat?.id || ''}`

  const pRef = React.useRef(p)
  pRef.current = p

  const renderVirtualRow = React.useCallback(
    (row: VirtualRow) => {
      const cur = pRef.current
      if (row.type === 'day-divider') {
        return (
          <div className="flex items-center justify-center py-0.5 select-none pointer-events-none">
            <div className="px-3.5 py-1 rounded-full bg-dark-900/95 border border-white/10 text-gray-300 text-[11px] font-semibold shadow-sm pointer-events-auto">
              {formatDayDivider(row.date, t, isFa)}
            </div>
          </div>
        )
      }

      if (row.type === 'unread-separator') {
        return (
          <div id="unread-separator" className="flex items-center justify-center py-0.5 select-none">
            <button
              type="button"
              onClick={() => {
                if (chat && cur.messages.length > 0) {
                  const lastMsg = cur.messages[cur.messages.length - 1]
                  cur.lastMarkedReadIdRef.current = lastMsg.id
                  if (!cur.ghostMode && window.guidegram?.markAsRead) {
                    window.guidegram.markAsRead(chat.accountId, chat.id, lastMsg.id)
                  }
                  cur.onUpdateUnreadCount?.(chat.id, 0)
                }
              }}
              title={
                cur.ghostMode
                  ? t('chat.ghost_mode_notice') || 'Ghost Mode Active (Read receipts not sent)'
                  : t('chat.mark_all_read') || 'Click to mark as read'
              }
              className="px-4 py-1 rounded-full bg-primary-600/35 hover:bg-primary-600/55 text-primary-200 border border-primary-500/40 text-xs font-semibold shadow-sm flex items-center gap-1.5 cursor-pointer group"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-primary-400 animate-pulse" />
              <span>{t('chat.unread_separator')}</span>
              {cur.ghostMode ? (
                <Sparkles className="w-3 h-3 text-accent-violet ml-1 animate-pulse" />
              ) : (
                <CheckCheck className="w-3 h-3 text-primary-300 ml-1 opacity-70 group-hover:opacity-100" />
              )}
            </button>
          </div>
        )
      }

      if (row.type === 'streaming-draft') {
        const draft = row.draft
        const draftDir: 'rtl' | 'ltr' | 'auto' = draft.text
          ? detectTextDirection(draft.text)
          : typeof draft.richMessage?.rtl === 'boolean'
          ? draft.richMessage.rtl
            ? 'rtl'
            : 'ltr'
          : 'auto'
        return (
          <div className="flex w-full justify-start px-1 py-1 animate-in fade-in duration-150">
            <div
              dir={draftDir}
              className={`max-w-[78%] rounded-2xl bg-dark-800/95 border border-primary-500/35 px-3.5 py-2.5 text-sm text-gray-100 shadow-lg ${
                draftDir === 'rtl'
                  ? 'text-right font-persian'
                  : draftDir === 'ltr'
                  ? 'text-left font-latin'
                  : ''
              }`}
            >
              {draft.richMessage && draft.richMessage.blocks?.length > 0 ? (
                <RichMessageRenderer
                  rich={draft.richMessage}
                  accountId={chat?.accountId}
                  isRtl={draftDir === 'auto' ? undefined : draftDir === 'rtl'}
                  onSafeOpenUrl={cur.onSafeOpenUrl}
                  onSelectUserOrChat={cur.onSelectUserOrChat}
                />
              ) : draft.text ? (
                <div
                  dir={draftDir}
                  className={`whitespace-pre-wrap break-words leading-relaxed ${
                    draftDir === 'rtl'
                      ? 'text-right font-persian'
                      : draftDir === 'ltr'
                      ? 'text-left font-latin'
                      : ''
                  }`}
                >
                  <FormattedText
                    text={draft.text}
                    entities={draft.entities}
                    accountId={chat?.accountId || ''}
                    searchQuery={cur.searchQuery}
                    onSafeOpenUrl={cur.onSafeOpenUrl}
                    onSelectUserOrChat={cur.onSelectUserOrChat}
                    onSendCommand={cur.onSendMessage}
                    onShowToast={cur.onShowToast}
                  />
                  <span className="inline-block w-1.5 h-4 ml-1 align-middle bg-primary-400 animate-pulse rounded-xs" />
                </div>
              ) : null}
              <div className="mt-1 flex items-center gap-1.5 text-[10px] text-primary-300/80 font-medium">
                <span className="w-1.5 h-1.5 rounded-full bg-primary-400 animate-ping" />
                <span>Streaming…</span>
              </div>
            </div>
          </div>
        )
      }

      const msg = row.msg
      return (
        <MessageBubble
          {...bubblePropsRef.current}
          chat={chat}
          chatDetails={chatDetails}
          groupedAlbums={groupedAlbums}
          msg={msg}
          isSelected={cur.isMessageSelected(msg.id)}
          isPinned={cur.isMessagePinned(msg.id)}
          canDelete={cur.canDeleteMessage(msg)}
        />
      )
    },
    [
      chat,
      chatDetails,
      groupedAlbums,
      isFa,
      p.messages,
      p.searchQuery,
      p.savedSearchQuery,
      p.translations,
      p.translatingIds,
      p.downloadedMedia,
      p.loadingMediaIds,
      p.downloadProgress,
      p.activeVideoId,
      p.playingVoiceId,
      p.voiceCurrentTime,
      p.voicePlaybackSpeed,
      p.transcriptions,
      p.transcribingIds,
      p.activeReactionPickerMsgId,
      p.showAllReactions,
      p.reactionOverrides,
      p.callingBotBtnId,
      p.isSelectionMode,
      p.activeTopicId,
      p.activeMonoforumPeerId,
      p.isMessageSelected,
      p.isMessagePinned,
      p.showSenderAvatar,
      p.showMessageId,
      p.showSeconds,
      p.chatFontSize,
      p.bubbleRadius,
      p.bubblePadding,
      p.quickForwardToSaved,
      p.alwaysDeleteBoth,
      p.copyCallbackData,
      p.autoDownload,
      p.allowedReactions,
      p.monoforumThreads,
      p.ghostMode,
      p.canDeleteMessage,
      t,
    ]
  )

  return (
    <div className={`flex-1 min-h-0 relative flex flex-col overflow-hidden ${activeThemeObj ? `bg-gradient-to-b ${activeThemeObj.gradient}` : ''}`}>
      <div
        className="absolute inset-0 pointer-events-none z-0"
        style={{
          backgroundImage: chatDetails?.chatWallpaper || chat?.chatWallpaper ? `url(${chatDetails?.chatWallpaper || chat?.chatWallpaper})` : 'var(--chat-wallpaper, none)',
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }}
      />

      <div
        ref={p.messagesContainerRef}
        role="log" aria-label="Messages stream" aria-live="polite"
        onScroll={p.onScroll}
        onMouseDown={p.onMouseDown}
        onWheel={() => { p.userHasScrolledRef.current = true }}
        onTouchMove={() => { p.userHasScrolledRef.current = true }}
        onKeyDown={() => { p.userHasScrolledRef.current = true }}
        style={{ overflowAnchor: 'none' }}
        className="flex-1 min-h-0 overflow-y-auto px-4 relative z-10 overscroll-contain select-none"
        onClick={(e) => {
          if (p.hasMovedPastThresholdRef.current) return
          if (e.target === e.currentTarget && p.isSelectionMode) p.clearSelection()
        }}
      >
        {p.isLoadingOlder && (
          <div className="sticky top-2 z-20 flex items-center justify-center pointer-events-none">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-dark-900/90 border border-white/10 text-[11px] text-accent-cyan font-medium shadow-md">
              <RefreshCw className="w-3.5 h-3.5 animate-spin text-accent-cyan" />
              <span>{t('chat.loading_prev')}</span>
            </div>
          </div>
        )}

        {p.isSavedSearching ? (
          <div className="p-4 flex flex-col items-center justify-center h-full text-xs text-gray-400 gap-3 animate-in fade-in duration-150">
            <div className="w-12 h-12 rounded-2xl bg-primary-500/10 border border-primary-500/20 flex items-center justify-center text-primary-400 mb-1 shadow-glow">
              <RefreshCw className="w-5 h-5 animate-spin" />
            </div>
            <div className="text-sm font-semibold text-gray-200">{t('saved_messages.searching_remote') || (isFa ? 'در حال جستجو در میان تمام پیام‌های ذخیره‌شده تلگرام...' : 'Searching remote Telegram Saved Messages...')}</div>
            <div className="text-[11px] text-gray-500 font-mono">MTProto: messages.search</div>
          </div>
        ) : virtualRows.length === 0 ? (
          <div className="p-4 flex flex-col items-center justify-center h-full text-xs text-gray-400 gap-3">
            {chat?.isSavedMessages && (p.savedSearchQuery || p.savedSourceFilter || p.savedTagFilter || p.savedMediaFilter !== 'all') ? (
              <div className="flex flex-col items-center justify-center p-8 text-center max-w-sm select-none animate-in fade-in zoom-in-95 duration-150">
                <div className="w-14 h-14 rounded-2xl bg-dark-800/90 border border-white/5 flex items-center justify-center text-gray-500 mb-3 shadow-inner"><Bookmark className="w-7 h-7 text-primary-400/80" /></div>
                <div className="text-sm font-bold text-gray-200 mb-1">
                  {p.savedSearchQuery ? (isFa ? `هیچ پیامی با عبارت «${p.savedSearchQuery}» در پیام‌های ذخیره‌شده پیدا نشد` : `No messages matching "${p.savedSearchQuery}" found in Saved Messages`) : (isFa ? 'هیچ پیامی با فیلترهای انتخابی یافت نشد' : 'No messages found matching selected filters')}
                </div>
                <div className="text-xs text-gray-400 mb-4">{isFa ? 'سرچ از سرور تلگرام نتیجه‌ای برنگرداند یا فیلترهای انتخاب‌شده با هیچ پیامی مطابقت ندارند.' : 'Remote Telegram search returned no results, or active filters do not match any messages.'}</div>
                <button type="button" onClick={p.onClearSavedFilters} className="px-4 py-2 rounded-xl bg-primary-500/20 hover:bg-primary-500/30 text-primary-300 border border-primary-500/40 text-xs font-semibold cursor-pointer shadow-xs flex items-center gap-1.5">
                  <X className="w-3.5 h-3.5" /><span>{isFa ? 'پاک کردن فیلترها و نمایش همه پیام‌ها' : 'Clear filters and show all messages'}</span>
                </button>
              </div>
            ) : (chat.isBot || chatDetails?.isBot) && !p.searchQuery ? (
              <BotIntroCard chat={chat} chatDetails={chatDetails} botInfo={chatDetails?.botInfo || p.botInfoState} hasMessages={false} isLoading={p.isBotStarting} onStartBot={p.onStartBot} onSelectCommand={(cmd) => p.onSendMessage(cmd)} onOpenUrl={p.onSafeOpenUrl} />
            ) : (
              <div className="flex flex-col items-center justify-center p-8 text-center max-w-sm select-none">
                <div className="w-12 h-12 rounded-2xl bg-dark-800/90 border border-white/5 flex items-center justify-center text-gray-500 mb-3 shadow-inner"><MessageSquare className="w-6 h-6 text-gray-400" /></div>
                <div className="text-sm font-semibold text-gray-300 mb-1">{p.searchQuery ? t('search.no_results', { query: p.searchQuery }) : t('app.no_messages')}</div>
              </div>
            )}
          </div>
        ) : (
          <VirtualMessageList
            chatScopeKey={chatScopeKey}
            rows={virtualRows}
            scrollElementRef={p.messagesContainerRef}
            overscan={2}
            renderRow={renderVirtualRow}
          />
        )}
        <div ref={p.messagesEndRef} />
      </div>

      <AnimatePresence>
        {p.showScrollBottom && (
          <motion.button
            type="button" initial={{ opacity: 0, scale: 0.6, y: 16 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.7, y: 12 }}
            transition={{ type: 'spring', stiffness: 420, damping: 24, mass: 0.7 }} whileHover={{ scale: 1.08 }} whileTap={{ scale: 0.92 }}
            onClick={p.onScrollToBottom}
            className="absolute bottom-4 right-5 z-30 w-11 h-11 rounded-full bg-dark-800/95 hover:bg-dark-750 text-gray-200 hover:text-white border border-white/10 shadow-xl flex items-center justify-center group cursor-pointer scroll-bottom-bounce select-none"
            title="Scroll to bottom"
          >
            <ChevronDown className="w-5 h-5 group-hover:translate-y-0.5 transition-transform text-gray-300 group-hover:text-white" />
            {p.unreadScrollCount > 0 && (
              <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 20 }} className="absolute -top-1.5 -right-1.5 min-w-5 h-5 px-1 rounded-full bg-primary-500 text-white text-[10px] font-bold flex items-center justify-center shadow-glow border-2 border-dark-900">
                {p.unreadScrollCount > 99 ? '99+' : p.unreadScrollCount}
              </motion.span>
            )}
          </motion.button>
        )}
      </AnimatePresence>

      <DateNavigatorPopover
        isFa={isFa} floatingScrollDate={p.floatingScrollDate} showFloatingDate={p.showFloatingDate} setShowFloatingDate={p.setShowFloatingDate}
        isDateNavOpen={p.isDateNavOpen} setIsDateNavOpen={p.setIsDateNavOpen} targetJumpDate={p.targetJumpDate} setTargetJumpDate={p.setTargetJumpDate}
        floatingDateTimerRef={p.floatingDateTimerRef} isFloatingDateHoveredRef={p.isFloatingDateHoveredRef} formatFloatingDate={p.formatFloatingDate}
        onJumpToPreset={p.onJumpToPreset} onJumpToTimestamp={p.onJumpToTimestamp}
      />
    </div>
  )
})
