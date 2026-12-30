import React from 'react'
import { Check, ChevronRight, Forward, Languages, ShieldCheck, X } from 'lucide-react'
import { AutoDownloadConfig, ChatDetails, DialogItem, MessageItem, MessageReactionItem, SavedDialogItem, WebPagePreview } from '../../types/telegram'
import { useI18n } from '../../i18n'
import { copyTextToClipboard } from '../../utils/clipboard'
import { Avatar } from '../Avatar'
import type { ChatStyleMode } from '../settings/types'
import { buildMessageContextMenuState } from './chatContextMenuBuilder'
import { extractFirstUrl, getSenderAdminTitle, getSenderRole } from './chatDateHelpers'
import { ChatContextMenuState } from './chatTypes'
import { CustomEmojiView } from './CustomEmojiView'
import { FormattedText } from './FormattedText'
import { InlineKeyboardMarkup } from './InlineKeyboardMarkup'
import { LinkPreviewCard } from './LinkPreviewCard'
import { MessageActionBar } from './MessageActionBar'
import { MessageFooter } from './MessageFooter'
import { MessageMediaRenderer } from './MessageMediaRenderer'
import { MessageReplyQuote } from './MessageReplyQuote'
import { getTelegramPeerColorClass } from './peerColors'
import { RichMessageRenderer } from './RichMessageRenderer'

const chatStyleSubscribers = new Set<(mode: ChatStyleMode) => void>()
let chatStyleListenerAttached = false

function readStoredChatStyle(): ChatStyleMode {
  if (typeof window === 'undefined') return 'bubbles'
  try {
    return window.localStorage.getItem('guidegram_chat_style') === 'plain' ? 'plain' : 'bubbles'
  } catch {
    return 'bubbles'
  }
}

function subscribeChatStyle(cb: (mode: ChatStyleMode) => void): () => void {
  if (!chatStyleListenerAttached && typeof window !== 'undefined') {
    chatStyleListenerAttached = true
    window.addEventListener('guidegram:chat-style-changed', (ev: Event) => {
      const detail = (ev as CustomEvent<ChatStyleMode>).detail
      const nextMode: ChatStyleMode = detail === 'plain' ? 'plain' : 'bubbles'
      for (const fn of chatStyleSubscribers) fn(nextMode)
    })
    window.addEventListener('storage', (ev: StorageEvent) => {
      if (ev.key === 'guidegram_chat_style') {
        const nextMode: ChatStyleMode = ev.newValue === 'plain' ? 'plain' : 'bubbles'
        for (const fn of chatStyleSubscribers) fn(nextMode)
      }
    })
  }
  chatStyleSubscribers.add(cb)
  return () => {
    chatStyleSubscribers.delete(cb)
  }
}

export interface MessageBubbleProps {
  msg: MessageItem
  messages: MessageItem[]
  chat: DialogItem
  chatDetails: ChatDetails | null
  isSelected: boolean
  isSelectionMode: boolean
  showSenderAvatar: boolean
  showMessageId: boolean
  showSeconds: boolean
  quickForwardToSaved: boolean
  alwaysDeleteBoth: boolean
  copyCallbackData: boolean
  chatFontSize: number
  bubbleRadius: number
  bubblePadding: number
  chatStyle?: ChatStyleMode
  searchQuery: string
  savedSearchQuery: string
  activeTopicId: number | null
  isMonoforumChat: boolean
  activeMonoforumPeerId: string | null
  monoforumThreads: SavedDialogItem[]
  setActiveMonoforumPeerId: (id: string | null) => void
  allowedReactions: string[]
  reactionOverrides: Record<number, MessageReactionItem[]>
  activeReactionPickerMsgId: number | null
  setActiveReactionPickerMsgId: React.Dispatch<React.SetStateAction<number | null>>
  showAllReactions: boolean
  setShowAllReactions: React.Dispatch<React.SetStateAction<boolean>>
  translations: Record<number, string>
  setTranslations: React.Dispatch<React.SetStateAction<Record<number, string>>>
  translatingIds: Record<number, boolean>
  callingBotBtnId: string | null
  setCallingBotBtnId: (id: string | null) => void
  groupedAlbums: Map<string, MessageItem[]>
  downloadedMedia: Record<string, string>
  loadingMediaIds: Record<string, boolean>
  downloadProgress: Record<number, { progress: number; bytesReceived: number; totalBytes?: number }>
  autoDownload?: AutoDownloadConfig
  activeVideoId: number | null
  setActiveVideoId: (id: number | null) => void
  playingVoiceId: number | null
  voiceCurrentTime: number
  voicePlaybackSpeed: number
  transcriptions: Record<number, { text: string; error?: string }>
  transcribingIds: Record<number, boolean>
  audioPlayerRef: React.RefObject<HTMLAudioElement | null>
  autoDownloadedIdsRef: React.MutableRefObject<Set<string | number>>
  failedMediaKeysRef: React.MutableRefObject<Set<string>>
  hasMovedPastThresholdRef: React.MutableRefObject<boolean>
  hoveredMessageRef: React.MutableRefObject<MessageItem | null>
  isPinned: boolean
  canDelete: boolean
  setContextMenu: (ctx: ChatContextMenuState | null) => void
  onToggleSelect: (msgId: number) => void
  onQuickForwardToSaved?: (msg: MessageItem) => Promise<boolean> | void
  onOpenDirectForward: (msg: MessageItem) => void
  onReply: (msg: MessageItem) => void
  onStartEdit: (msg: MessageItem) => void
  onDelete?: (msg: MessageItem, e?: React.MouseEvent) => Promise<boolean | void>
  onToggleReaction: (msg: MessageItem, emoji: string) => void
  onOpenPaidReaction: (msgId: number) => void
  onTranslate: (msgId: number) => void
  onViewEditHistory: (msg: MessageItem) => void
  onOpenUserProfile: (peerId?: string, name?: string) => void
  onSearchFromUser: (senderId?: string, senderName?: string) => void
  onScrollToReply: (msgId: number) => void
  onSelectUserOrChat?: (target: string, targetMsgId?: number) => void
  onSafeOpenUrl: (url: string) => void
  onOpenInstantView: (url: string, preview?: WebPagePreview) => void
  onLaunchMiniApp: (url?: string, title?: string) => void
  onOpenGameScore: (msgId: number, title: string) => void
  onSendMessage: (text: string) => void
  setInputText: (val: string) => void
  onOpenMediaViewer: (msg: MessageItem, url?: string) => void
  onRequestMediaDownload: (msg: MessageItem, thumbOnly?: boolean, force?: boolean) => Promise<string | null | void>
  onCancelDownload: (msg: MessageItem) => void
  onSaveMedia: (msg: MessageItem) => Promise<void>
  onPlayVoice: (msg: MessageItem) => Promise<void>
  onSeekVoice: (t: number) => void
  onToggleVoiceSpeed: () => void
  onTranscribeAudio: (msgId: number) => void
  onMergeHistoricalMessages?: (msgs: MessageItem[]) => void
  onShowToast: (msg: string, variant?: 'success' | 'error') => void
}

export const MessageBubble: React.FC<MessageBubbleProps> = React.memo((p) => {
  const { t } = useI18n()
  const { msg, chat, isSelected, isSelectionMode } = p
  const [isHovered, setIsHovered] = React.useState(false)
  const [storedChatStyle, setStoredChatStyle] = React.useState<ChatStyleMode>(() => readStoredChatStyle())

  React.useEffect(() => {
    if (p.chatStyle) return
    return subscribeChatStyle(setStoredChatStyle)
  }, [p.chatStyle])

  const effectiveChatStyle: ChatStyleMode = p.chatStyle ?? storedChatStyle
  const isPlainStyle = effectiveChatStyle === 'plain'

  const adminTitle = getSenderAdminTitle(msg, p.chatDetails)
  const effectiveRx = p.reactionOverrides[msg.id] ?? msg.reactions ?? []
  const previewUrl = msg.webPage?.url || (msg.text ? extractFirstUrl(msg.text) : null)
  const showInteractiveChrome =
    isHovered ||
    isSelectionMode ||
    isSelected ||
    p.activeReactionPickerMsgId === msg.id

  const SelectionCheckbox = showInteractiveChrome ? (
    <button
      type="button"
      onClick={(e) => { e.stopPropagation(); p.onToggleSelect(msg.id) }}
      title={isSelected ? t('chat.deselect') || 'Deselect' : t('chat.select') || 'Select'}
      className={`self-end mb-1.5 shrink-0 p-0.5 rounded-lg transition-all duration-150 cursor-pointer ${isSelectionMode ? 'opacity-100 scale-100' : 'opacity-0 group-hover:opacity-100 scale-90 group-hover:scale-100'}`}
    >
      <div className={`w-5 h-5 rounded-md flex items-center justify-center transition-all ${isSelected ? 'bg-primary-500 border border-primary-400 text-white shadow-xs shadow-primary-500/30' : 'border-2 border-gray-400/60 hover:border-primary-400 bg-dark-850/80 text-transparent hover:bg-primary-500/15'}`}>
        <Check className={`w-3.5 h-3.5 stroke-[2.5] transition-transform ${isSelected ? 'scale-100 text-white' : 'scale-75 opacity-0'}`} />
      </div>
    </button>
  ) : null

  const ActionBar = showInteractiveChrome ? (
    <MessageActionBar
      msg={msg} chat={chat} isOutgoing={Boolean(msg.isOutgoing)} isSelected={isSelected} isSelectionMode={isSelectionMode}
      allowedReactions={p.allowedReactions} reactionOverrides={p.reactionOverrides}
      activeReactionPickerMsgId={p.activeReactionPickerMsgId} setActiveReactionPickerMsgId={p.setActiveReactionPickerMsgId}
      showAllReactions={p.showAllReactions} setShowAllReactions={p.setShowAllReactions}
      quickForwardToSaved={p.quickForwardToSaved} alwaysDeleteBoth={p.alwaysDeleteBoth}
      translations={p.translations} translatingIds={p.translatingIds} canDelete={p.canDelete}
      onToggleReaction={p.onToggleReaction} onOpenPaidReaction={p.onOpenPaidReaction} onReply={p.onReply}
      onQuickForwardToSaved={p.onQuickForwardToSaved} onOpenDirectForward={p.onOpenDirectForward}
      onStartEdit={p.onStartEdit} onTranslate={p.onTranslate} onDelete={p.onDelete}
      onToggleSelect={p.onToggleSelect} onShowToast={p.onShowToast}
    />
  ) : null

  return (
    <div
      id={`msg-${msg.id}`} data-message-id={msg.id}
      onMouseEnter={() => {
        p.hoveredMessageRef.current = msg
        if (!isHovered) setIsHovered(true)
      }}
      onMouseLeave={() => {
        if (p.hoveredMessageRef.current?.id === msg.id) p.hoveredMessageRef.current = null
        if (isHovered) setIsHovered(false)
      }}
      onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); p.setContextMenu(buildMessageContextMenuState(e, msg)) }}
      onClick={async (e) => {
        if (p.hasMovedPastThresholdRef.current) return
        if (isSelectionMode) { e.preventDefault(); e.stopPropagation(); p.onToggleSelect(msg.id); return }
        if ((e.ctrlKey || e.metaKey) && p.onQuickForwardToSaved) {
          e.preventDefault(); e.stopPropagation()
          const ok = await p.onQuickForwardToSaved(msg)
          p.onShowToast(ok !== false ? `Forwarded message #${msg.id} to Saved Messages!` : 'Failed to forward to Saved Messages')
        }
      }}
      onDoubleClick={(e) => {
        if (isSelectionMode) return
        const target = e.target as HTMLElement | null
        if (target?.closest('.message-bubble-text, pre, code, blockquote, button, a, input, textarea, [role="button"]') || (window.getSelection()?.toString().trim().length ?? 0) > 0) return
        e.stopPropagation(); p.onReply(msg)
      }}
      data-chat-style={effectiveChatStyle}
      className={`flex flex-col group transition-colors select-text message-bubble-container ${chat.isChannel && !chat.isGroup ? 'items-center' : msg.isOutgoing ? 'items-end' : 'items-start'} ${isPlainStyle && isSelected ? 'bg-primary-500/10 rounded-xl' : ''}`}
    >
      <div
        className={`relative flex items-end gap-1.5 ${
          chat.isChannel && !chat.isGroup
            ? 'w-full max-w-2xl lg:max-w-3xl'
            : msg.richMessage?.blocks?.length
            ? 'w-fit max-w-[95%]'
            : (!chat.isGroup && !chat.isChannel)
            ? 'w-fit max-w-[88%] sm:max-w-[75%] md:max-w-[61.8%]'
            : 'w-fit max-w-[90%] sm:max-w-[80%] md:max-w-[75%]'
        }`}
        style={
          msg.richMessage?.blocks?.some((b) => b.type === 'table')
            ? { maxWidth: 'min(95%, 900px)' }
            : msg.richMessage?.blocks?.length
            ? { maxWidth: 'min(92%, 780px)' }
            : !chat.isGroup && !chat.isChannel
            ? { maxWidth: 'min(88%, clamp(260px, 61.8%, 640px))' }
            : chat.isGroup
            ? { maxWidth: 'min(92%, 720px)' }
            : undefined
        }
      >
        {msg.isOutgoing && SelectionCheckbox}
        {msg.isOutgoing && ActionBar}
        {!msg.isOutgoing && p.showSenderAvatar && chat.isGroup && (
          <Avatar accountId={msg.accountId || chat.accountId} peerId={msg.senderId} avatarUrl={msg.senderAvatarUrl} title={msg.senderName || 'Sender'} initials={(msg.senderName || 'U').substring(0, 2).toUpperCase()} size="sm" className="shrink-0 self-end mb-1" onClick={(e) => { e.stopPropagation(); if (msg.senderId) p.onOpenUserProfile(msg.senderId, msg.senderName) }} />
        )}

        <div className="flex flex-col min-w-0 max-w-full w-fit">
          <div
            className={`transition-colors bubble-haptic-spring ${
              msg.isSticker || msg.mediaType === 'sticker'
                ? 'bg-transparent p-0'
                : isPlainStyle
                ? `text-xs min-w-[76px] sm:min-w-[84px] break-words bg-transparent border-0 shadow-none rounded-none ${msg.isOutgoing ? 'text-gray-100' : 'text-gray-200'} ${msg.isDeletedLocally ? 'ring-1 ring-rose-500/50 rounded-xl' : ''}`
                : `text-xs shadow-sm min-w-[76px] sm:min-w-[84px] break-words ${msg.isOutgoing ? 'bg-primary-600 text-white rounded-br-sm' : 'bg-dark-800 text-gray-200 border border-white/5 rounded-bl-sm'} ${msg.isDeletedLocally ? 'ring-1 ring-rose-500/50 border-rose-500/30' : ''}`
            } ${isSelected ? (isPlainStyle ? 'ring-1 ring-primary-400/70 rounded-xl' : 'ring-2 ring-primary-400') : ''}`}
            style={
              msg.isSticker || msg.mediaType === 'sticker'
                ? undefined
                : isPlainStyle
                ? { fontSize: `${p.chatFontSize}px`, padding: '2px 6px' }
                : { fontSize: `${p.chatFontSize}px`, borderRadius: `${p.bubbleRadius}px`, padding: `${p.bubblePadding}px ${Math.round(p.bubblePadding * 1.4)}px` }
            }
          >
            {!msg.isOutgoing && chat.isGroup && msg.senderName && (
              <div className="flex items-center gap-1.5 mb-1 flex-wrap">
                <span onClick={(e) => { e.stopPropagation(); if (msg.senderId) p.onOpenUserProfile(msg.senderId, msg.senderName); else p.onSearchFromUser(msg.senderId, msg.senderName) }} title={`Click to view profile of ${msg.senderName}`} className={`text-[11px] font-bold hover:underline cursor-pointer ${getTelegramPeerColorClass(msg.senderId, msg.senderColor)}`}>{msg.senderName}</span>
                {msg.senderUsername && <span onClick={(e) => { e.stopPropagation(); if (msg.senderId) p.onOpenUserProfile(msg.senderId, msg.senderName) }} className="text-[10px] text-gray-400/90 font-mono hover:underline cursor-pointer">@{msg.senderUsername}</span>}
                {msg.senderEmojiStatusId && <CustomEmojiView accountId={msg.accountId} documentId={msg.senderEmojiStatusId} fallback="⭐" className="inline-block w-3.5 h-3.5 align-middle select-none shrink-0" />}
                {adminTitle && <span className={`text-[9px] font-semibold px-1.5 py-0.2 rounded-md border flex items-center gap-0.5 select-none ${getSenderRole(msg, p.chatDetails) === 'creator' ? 'bg-amber-500/15 text-amber-300 border-amber-500/30' : 'bg-accent-cyan/15 text-accent-cyan border-accent-cyan/30'}`}><ShieldCheck className="w-2.5 h-2.5 shrink-0" /><span>{adminTitle}</span></span>}
              </div>
            )}

            {p.isMonoforumChat && p.activeMonoforumPeerId === null && msg.savedPeerId && (
              <button type="button" onClick={(e) => { e.stopPropagation(); p.setActiveMonoforumPeerId(msg.savedPeerId!) }} className="mb-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 text-[10px] font-semibold cursor-pointer">
                <span className="px-1 rounded bg-amber-500/20 text-[9px] font-bold">DM</span>
                <span className="truncate max-w-[160px]">{msg.savedPeerName || p.monoforumThreads.find((th) => th.id === msg.savedPeerId)?.title || msg.savedPeerId}</span>
                <ChevronRight className="w-3 h-3 shrink-0" />
              </button>
            )}

            {Boolean(msg.isForwarded || msg.forwardFromName || msg.forwardInfo) && (
              <div className="text-[11px] text-primary-300 font-medium mb-1.5 flex items-center gap-1.5 flex-wrap">
                <Forward className="w-3.5 h-3.5 inline text-primary-400 shrink-0" /><span className="text-gray-400 text-[10px]">{t('chat.forwarded_from') || 'Forwarded from'}</span>
                <span onClick={(e) => { e.stopPropagation(); if (msg.forwardFromId) p.onSelectUserOrChat?.(msg.forwardFromId) }} className={`font-semibold hover:underline cursor-pointer ${msg.forwardFromId ? getTelegramPeerColorClass(msg.forwardFromId) : 'text-primary-200'}`}>{msg.forwardFromName || msg.forwardInfo?.fromTitle || 'Channel / Chat'}</span>
                {msg.forwardInfo?.date && <span className="text-[10px] text-gray-500 font-mono">• {new Date(msg.forwardInfo.date < 1e11 ? msg.forwardInfo.date * 1000 : msg.forwardInfo.date).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}</span>}
                {msg.postAuthor && <span className="text-[10px] text-gray-400 italic">({msg.postAuthor})</span>}
              </div>
            )}

            {msg.replyToMsgId && msg.replyToMsgId !== p.activeTopicId && (
              <MessageReplyQuote msg={msg} messages={p.messages} accountId={chat.accountId} searchQuery={p.searchQuery} downloadedMedia={p.downloadedMedia} onScrollToReply={p.onScrollToReply} onSafeOpenUrl={p.onSafeOpenUrl} onSelectUserOrChat={p.onSelectUserOrChat} onSendCommand={p.onSendMessage} onShowToast={p.onShowToast} />
            )}

            <MessageMediaRenderer
              msg={msg} groupedAlbums={p.groupedAlbums} downloadedMedia={p.downloadedMedia} loadingMediaIds={p.loadingMediaIds}
              downloadProgress={p.downloadProgress} autoDownload={p.autoDownload} chat={chat} activeVideoId={p.activeVideoId}
              setActiveVideoId={p.setActiveVideoId} playingVoiceId={p.playingVoiceId} voiceCurrentTime={p.voiceCurrentTime}
              voicePlaybackSpeed={p.voicePlaybackSpeed} transcriptions={p.transcriptions} transcribingIds={p.transcribingIds}
              audioPlayerRef={p.audioPlayerRef} autoDownloadedIdsRef={p.autoDownloadedIdsRef} failedMediaKeysRef={p.failedMediaKeysRef}
              onOpenMediaViewer={p.onOpenMediaViewer} onRequestMediaDownload={p.onRequestMediaDownload} onCancelDownload={p.onCancelDownload}
              onSaveMedia={p.onSaveMedia} onPlayVoice={p.onPlayVoice} onSeekVoice={p.onSeekVoice} onToggleVoiceSpeed={p.onToggleVoiceSpeed}
              onTranscribeAudio={p.onTranscribeAudio} onSafeOpenUrl={p.onSafeOpenUrl} onOpenPaidReaction={p.onOpenPaidReaction}
              onOpenAlbumContextMenu={(e, itemMsg) => p.setContextMenu({ x: e.clientX, y: e.clientY, message: itemMsg })}
              onMergeHistoricalMessages={p.onMergeHistoricalMessages} onShowToast={p.onShowToast}
            />

            {msg.text && <FormattedText text={msg.text} entities={msg.entities} accountId={msg.accountId || chat.accountId} searchQuery={p.searchQuery} onSafeOpenUrl={p.onSafeOpenUrl} onSelectUserOrChat={p.onSelectUserOrChat} onSendCommand={p.onSendMessage} onShowToast={p.onShowToast} />}

            {msg.richMessage && msg.richMessage.blocks?.length > 0 && (
              <RichMessageRenderer
                message={msg} rich={msg.richMessage} accountId={msg.accountId || chat?.accountId} searchQuery={p.searchQuery}
                onSafeOpenUrl={p.onSafeOpenUrl} onSelectUserOrChat={p.onSelectUserOrChat}
                onButtonClick={async (btn) => {
                  if (btn.url) {
                    if (btn.url.startsWith('tg://user?id=')) {
                      const uid = btn.url.slice('tg://user?id='.length)
                      if (uid) p.onOpenUserProfile(uid, btn.text)
                      return
                    }
                    if (btn.webAppUrl || btn.isMiniApp || btn.url.includes('#tgWebAppData') || btn.url.includes('tgWebApp')) { p.onLaunchMiniApp(btn.webAppUrl || btn.url, btn.text); return }
                    p.onSafeOpenUrl(btn.url); return
                  }
                  if (btn.type === 'copy' || btn.copyText !== undefined) { p.onShowToast(t('common.copied') || 'Copied to clipboard'); return }
                  if (btn.type === 'switch_inline' || btn.switchInlineQuery !== undefined) {
                    const q = `${chat?.username ? `@${chat.username}` : (msg.senderName ? `@${msg.senderName}` : '@bot')} ${btn.switchInlineQuery || ''}`.trim() + ' '
                    if (btn.switchInlineQueryCurrentChat) { p.setInputText(q); p.onShowToast(`Inline query: ${q}`) } else { await copyTextToClipboard(q); p.onShowToast(`Copied inline query: ${q}`) }
                    return
                  }
                  if (btn.type === 'buy') { p.onShowToast('In-chat payments are not supported yet'); return }
                  if (btn.data !== undefined && window.guidegram?.sendBotCallbackQuery) {
                    try {
                      const r = await window.guidegram.sendBotCallbackQuery(msg.accountId, msg.chatId, msg.id, btn.data || '', undefined, undefined)
                      if (r?.alert && r.message) alert(r.message); else if (r?.message) p.onShowToast(r.message); else if (r?.url) p.onSafeOpenUrl(r.url)
                    } catch (err: any) { p.onShowToast(err?.message || 'Callback failed') }
                  }
                }}
              />
            )}

            {previewUrl && <LinkPreviewCard url={previewUrl} existingPreview={msg.webPage} accountId={chat.accountId} onSafeOpen={p.onSafeOpenUrl} onOpenInstantView={p.onOpenInstantView} />}

            {p.translations[msg.id] && (
              <div className="mt-2 pt-2 border-t border-white/10 bg-dark-900/60 rounded-xl p-3 border border-accent-cyan/25 flex flex-col gap-1.5 animate-in fade-in duration-200">
                <div className="flex items-center justify-between text-[11px] font-semibold text-accent-cyan">
                  <div className="flex items-center gap-1.5"><Languages className="w-3.5 h-3.5" /><span>{t('chat.live_translation')}</span></div>
                  <button type="button" onClick={(e) => { e.stopPropagation(); p.setTranslations((prev) => { const n = { ...prev }; delete n[msg.id]; return n }) }} className="text-gray-400 hover:text-white p-0.5"><X className="w-3 h-3" /></button>
                </div>
                <div dir="rtl" className="message-bubble-text text-gray-100 text-xs leading-relaxed select-text font-sans whitespace-pre-wrap">{p.translations[msg.id]}</div>
              </div>
            )}

            {effectiveRx.length > 0 && (
              <div className="flex items-center gap-1 flex-wrap mt-2 pt-1">
                {effectiveRx.map((rx, rIdx) => (
                  <button key={rIdx} type="button" onClick={(e) => { e.stopPropagation(); if (rx.isPaid || rx.emoji === '⭐️') p.onOpenPaidReaction(msg.id); else p.onToggleReaction(msg, rx.emoji) }} className={`flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border transition-transform duration-150 hover:scale-110 active:scale-90 select-none cursor-pointer reaction-pill-spring ${rx.isPaid || rx.emoji === '⭐️' ? 'bg-amber-500/20 border-amber-400/50 text-amber-300 shadow-glow' : rx.chosen ? 'bg-primary-500/25 border-primary-400 text-primary-200 reaction-burst-pop' : 'bg-black/30 border-white/10 text-gray-200 hover:bg-black/40'}`} title={`${rx.chosen ? 'Remove reaction' : 'React with'} ${rx.emoji}`}>
                    <span>{rx.emoji}</span><span className="text-[10px] opacity-80">{rx.count}</span>
                  </button>
                ))}
              </div>
            )}

            <MessageFooter msg={msg} chat={chat} showMessageId={p.showMessageId} showSeconds={p.showSeconds} isPinned={p.isPinned} searchQuery={p.searchQuery} savedSearchQuery={p.savedSearchQuery} onViewEditHistory={p.onViewEditHistory} onShowToast={p.onShowToast} />
          </div>

          <InlineKeyboardMarkup msg={msg} chat={chat} callingBotBtnId={p.callingBotBtnId} setCallingBotBtnId={p.setCallingBotBtnId} copyCallbackData={p.copyCallbackData} setInputText={p.setInputText} onLaunchMiniApp={p.onLaunchMiniApp} onSafeOpenUrl={p.onSafeOpenUrl} onOpenGameScore={p.onOpenGameScore} onShowToast={p.onShowToast} />
        </div>

        {!msg.isOutgoing && ActionBar}
        {!msg.isOutgoing && SelectionCheckbox}
      </div>
    </div>
  )
}, (prev, next) => {
  const id = next.msg.id
  const basicEqual =
    prev.msg === next.msg &&
    prev.messages === next.messages &&
    prev.chat?.id === next.chat?.id &&
    prev.chat?.accountId === next.chat?.accountId &&
    prev.chat?.readOutboxMaxId === next.chat?.readOutboxMaxId &&
    prev.chatDetails === next.chatDetails &&
    prev.isSelected === next.isSelected &&
    prev.isSelectionMode === next.isSelectionMode &&
    prev.isPinned === next.isPinned &&
    prev.canDelete === next.canDelete &&
    prev.showSenderAvatar === next.showSenderAvatar &&
    prev.showMessageId === next.showMessageId &&
    prev.showSeconds === next.showSeconds &&
    prev.quickForwardToSaved === next.quickForwardToSaved &&
    prev.alwaysDeleteBoth === next.alwaysDeleteBoth &&
    prev.copyCallbackData === next.copyCallbackData &&
    prev.autoDownload === next.autoDownload &&
    prev.allowedReactions === next.allowedReactions &&
    prev.monoforumThreads === next.monoforumThreads &&
    prev.chatFontSize === next.chatFontSize &&
    prev.bubbleRadius === next.bubbleRadius &&
    prev.bubblePadding === next.bubblePadding &&
    prev.chatStyle === next.chatStyle &&
    prev.searchQuery === next.searchQuery &&
    prev.savedSearchQuery === next.savedSearchQuery &&
    prev.activeTopicId === next.activeTopicId &&
    prev.activeMonoforumPeerId === next.activeMonoforumPeerId &&
    prev.reactionOverrides[id] === next.reactionOverrides[id] &&
    (prev.activeReactionPickerMsgId === id) === (next.activeReactionPickerMsgId === id) &&
    prev.showAllReactions === next.showAllReactions &&
    prev.translations[id] === next.translations[id] &&
    prev.translatingIds[id] === next.translatingIds[id] &&
    prev.downloadedMedia[id] === next.downloadedMedia[id] &&
    prev.downloadedMedia[`${id}_thumb`] === next.downloadedMedia[`${id}_thumb`] &&
    prev.loadingMediaIds[id] === next.loadingMediaIds[id] &&
    prev.downloadProgress[id] === next.downloadProgress[id] &&
    (prev.activeVideoId === id) === (next.activeVideoId === id) &&
    (prev.playingVoiceId === id) === (next.playingVoiceId === id) &&
    (next.playingVoiceId !== id || prev.voiceCurrentTime === next.voiceCurrentTime) &&
    prev.voicePlaybackSpeed === next.voicePlaybackSpeed &&
    prev.transcriptions[id] === next.transcriptions[id] &&
    prev.transcribingIds[id] === next.transcribingIds[id] &&
    prev.callingBotBtnId === next.callingBotBtnId &&
    prev.groupedAlbums === next.groupedAlbums
  if (!basicEqual) return false

  if (next.msg.groupedId) {
    const album = next.groupedAlbums.get(next.msg.groupedId)
    if (album && album.length > 1) {
      for (let i = 0; i < album.length; i++) {
        const itemId = album[i].id
        if (
          prev.downloadedMedia[itemId] !== next.downloadedMedia[itemId] ||
          prev.downloadedMedia[`${itemId}_thumb`] !== next.downloadedMedia[`${itemId}_thumb`] ||
          prev.loadingMediaIds[itemId] !== next.loadingMediaIds[itemId] ||
          prev.downloadProgress[itemId] !== next.downloadProgress[itemId]
        ) {
          return false
        }
      }
    }
  }
  return true
})
