import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Film, Lock, Paperclip, Quote, Send, Smile, Sparkles, Star, Trash2, Video, Volume2, VolumeX, X } from 'lucide-react'
import { ChatDetails, DialogItem, InlineBotResultItem, InlineBotResultsPayload, MessageItem, QuickReplyShortcutItem, ScheduledMessageItem, StickerItem } from '../../types/telegram'
import { useI18n } from '../../i18n'
import { formatDuration, isRTL } from '../../utils/textUtils'
import { safeOpenExternalUrl } from '../../utils/telegramLink'
import { BotMenuButtonType, BotMenuDrawer } from './BotMenuDrawer'
import { formatScheduledRemaining } from './chatDateHelpers'
import { AiTransformMode, transformSelectedText } from './chatTextTransform'
import { FormatBarState, StagedAttachment } from './chatTypes'
import { SendButtonGroup, VoiceRecorderBar } from './ComposerControls'
import { AttachmentPopover, FloatingFormatToolbar, MentionAutocompletePopup } from './ComposerPopovers'
import { ComposerTopBars } from './ComposerTopBars'
import { CustomEmojiView } from './CustomEmojiView'
import {
  EDIT_GIF_STAGED_EVENT,
  getStagedEditGif,
  parseComposerMarkdownBlockquotes,
  setStagedEditGif,
} from './hooks/useChatSendActions'
import {
  getVideoNoteClipStyle,
  useVideoNoteRecorder,
  VIDEO_NOTE_SHAPES,
  VideoNoteShape,
} from './hooks/useVoiceRecorder'
import { InlineBotResultsPanel } from './InlineBotResultsPanel'
import { QuickRepliesPanel } from './QuickRepliesPanel'
import { ReplyKeyboardPanel, ReplyKeyboardToggleButton } from './ReplyKeyboardPanel'
import { ScheduleMessageModal } from './ScheduleMessageModal'
import { SelectionActionBar } from './SelectionActionBar'

export interface ChatComposerProps {
  chat: DialogItem
  chatDetails: ChatDetails | null
  messages: MessageItem[]
  isFa: boolean
  isSelectionMode: boolean
  selectedCount: number
  quickForwardToSaved: boolean
  canDeleteSelected: boolean
  hasDeleteHandler: boolean
  hasQuickForwardHandler: boolean
  onClearSelection: () => void
  onSelectAll: () => void
  onBatchCopyText: () => void
  onBatchSaveToSaved: () => void
  onBatchForward: () => void
  onBatchDelete: () => void
  canSendMessages: boolean
  canSendMedia: boolean
  canSendStickers: boolean
  isMuted: boolean
  onToggleNotifications: () => void
  inputText: string
  setInputText: React.Dispatch<React.SetStateAction<string>>
  isInputDirtyRef: React.MutableRefObject<boolean>
  pendingCustomEmojis: Array<{ id: string; documentId: string; emoticon: string; offset?: number; length?: number }>
  setPendingCustomEmojis: React.Dispatch<React.SetStateAction<Array<{ id: string; documentId: string; emoticon: string; offset?: number; length?: number }>>>
  replyMessage: MessageItem | null
  setReplyMessage: React.Dispatch<React.SetStateAction<MessageItem | null>>
  editingMessage: MessageItem | null
  onCancelEdit: () => void
  downloadedMedia: Record<string, string>
  dismissedComposerUrl: string | null
  setDismissedComposerUrl: (url: string | null) => void
  stagedAttachments: StagedAttachment[]
  setStagedAttachments: React.Dispatch<React.SetStateAction<StagedAttachment[]>>
  setEditingAttachment: (val: { index: number; attachment: StagedAttachment } | null) => void
  setSendMediaModalState: (val: { items: StagedAttachment[]; initialCaption?: string } | null) => void
  uploadProgress: { isUploading: boolean; percent: number; fileName?: string }
  textareaRef: React.RefObject<HTMLTextAreaElement | null>
  fileInputRef: React.RefObject<HTMLInputElement | null>
  imageInputRef: React.RefObject<HTMLInputElement | null>
  audioInputRef: React.RefObject<HTMLInputElement | null>
  isAttachMenuOpen: boolean
  setIsAttachMenuOpen: React.Dispatch<React.SetStateAction<boolean>>
  isStickerDrawerOpen: boolean
  setIsStickerDrawerOpen: React.Dispatch<React.SetStateAction<boolean>>
  isSendMenuOpen: boolean
  setIsSendMenuOpen: React.Dispatch<React.SetStateAction<boolean>>
  isScheduleModalOpen: boolean
  setIsScheduleModalOpen: React.Dispatch<React.SetStateAction<boolean>>
  isMonoforumChat: boolean
  activeMonoforumPeerId: string | null
  slowModeSecondsLeft: number
  isRecordingVoice: boolean
  recordingDuration: number
  recordingWaveform: number[]
  isUploadingVoice: boolean
  onStartRecording: () => void
  onCancelRecording: () => void
  onStopAndSendRecording: () => void
  isRecordingVideoNote?: boolean
  videoNoteDuration?: number
  videoNoteShape?: VideoNoteShape
  setVideoNoteShape?: React.Dispatch<React.SetStateAction<VideoNoteShape>>
  videoNoteStream?: MediaStream | null
  isUploadingVideoNote?: boolean
  onStartVideoNoteRecording?: (shape?: VideoNoteShape) => void
  onCancelVideoNoteRecording?: () => void
  onStopAndSendVideoNoteRecording?: () => void
  botInfoState: any
  botMenuButtonState: BotMenuButtonType | null
  activeReplyMarkup: any
  isReplyKeyboardOpen: boolean
  setIsReplyKeyboardOpen: React.Dispatch<React.SetStateAction<boolean>>
  inlineBotState: { botUsername: string; query: string; payload: InlineBotResultsPayload | null; isLoading: boolean } | null
  setInlineBotState: React.Dispatch<React.SetStateAction<{ botUsername: string; query: string; payload: InlineBotResultsPayload | null; isLoading: boolean } | null>>
  onSelectInlineResult: (queryId: string, result: InlineBotResultItem) => void
  quickReplyQuery: string | null
  setQuickReplyQuery: (q: string | null) => void
  onSelectQuickReply: (shortcut: QuickReplyShortcutItem, sendImmediately: boolean) => void
  chatScheduledMessages: ScheduledMessageItem[]
  nextScheduledItem: ScheduledMessageItem | null
  scheduledTickerNow: number
  onOpenScheduledList: () => void
  onOpenLocationModal: () => void
  onOpenCreatePollModal: () => void
  onRemoveStagedAttachment: (idx: number) => void
  onSend: (e?: React.FormEvent, opts?: { silent?: boolean; scheduleDate?: number }) => void
  onSendAsFile: () => void
  onSendSplit: () => void
  onPaste: (e: React.ClipboardEvent<HTMLTextAreaElement>) => void
  onSendMessage: (text: string) => void
  onSafeOpenUrl: (url: string) => void
  onSelectUserOrChat?: (target: string) => void
  onShowToast: (msg: string) => void
}

export const ChatComposer: React.FC<ChatComposerProps> = (p) => {
  const { t } = useI18n()
  const { chat, chatDetails } = p
  const lastTypingSentRef = useRef(0)
  const [formatBar, setFormatBar] = useState<FormatBarState>({ visible: false, start: 0, end: 0, selectedText: '' })
  const [isFormatAiOpen, setIsFormatAiOpen] = useState(false)
  const [customScheduleTime, setCustomScheduleTime] = useState('')
  const [mentionQuery, setMentionQuery] = useState<{ query: string; startPos: number } | null>(null)
  const [stagedEditGif, setStagedEditGifLocal] = useState<StickerItem | null>(null)
  const videoPreviewRef = useRef<HTMLVideoElement | null>(null)

  const fallbackVideoRecorder = useVideoNoteRecorder({
    chat,
    replyMessage: p.replyMessage,
    setReplyMessage: p.setReplyMessage,
    activeTopicId: null,
    isMonoforumChat: p.isMonoforumChat,
    activeMonoforumPeerId: p.activeMonoforumPeerId,
    showToast: p.onShowToast,
  })

  const isRecordingVideoNote = p.isRecordingVideoNote ?? fallbackVideoRecorder.isRecordingVideoNote
  const videoNoteDuration = p.videoNoteDuration ?? fallbackVideoRecorder.videoNoteDuration
  const videoNoteShape = p.videoNoteShape ?? fallbackVideoRecorder.videoNoteShape
  const setVideoNoteShape = p.setVideoNoteShape ?? fallbackVideoRecorder.setVideoNoteShape
  const videoNoteStream = p.videoNoteStream ?? fallbackVideoRecorder.videoNoteStream
  const isUploadingVideoNote = p.isUploadingVideoNote ?? fallbackVideoRecorder.isUploadingVideoNote
  const onStartVideoNoteRecording = p.onStartVideoNoteRecording ?? fallbackVideoRecorder.handleStartVideoNoteRecording
  const onCancelVideoNoteRecording = p.onCancelVideoNoteRecording ?? fallbackVideoRecorder.handleCancelVideoNoteRecording
  const onStopAndSendVideoNoteRecording = p.onStopAndSendVideoNoteRecording ?? fallbackVideoRecorder.handleStopAndSendVideoNoteRecording

  useEffect(() => {
    if (!videoPreviewRef.current) return
    if (videoNoteStream) {
      videoPreviewRef.current.srcObject = videoNoteStream
      videoPreviewRef.current.play().catch(() => {})
    } else {
      videoPreviewRef.current.srcObject = null
    }
  }, [videoNoteStream, isRecordingVideoNote])

  useEffect(() => {
    if (!p.editingMessage) {
      setStagedEditGifLocal(null)
      return
    }
    const accId = chat?.accountId || p.editingMessage.accountId
    const chatId = chat?.id || p.editingMessage.chatId
    const msgId = p.editingMessage.id
    setStagedEditGifLocal(getStagedEditGif(accId, chatId, msgId))
    const handler = (ev: Event) => {
      const detail = (ev as CustomEvent<{ key?: string; gif?: StickerItem | null }>).detail
      if (detail?.key === `${accId}:${chatId}:${msgId}`) {
        setStagedEditGifLocal(detail.gif || null)
      }
    }
    window.addEventListener(EDIT_GIF_STAGED_EVENT, handler)
    return () => window.removeEventListener(EDIT_GIF_STAGED_EVENT, handler)
  }, [p.editingMessage?.id, chat?.accountId, chat?.id])

  const parsedBlockquotes = useMemo(
    () => parseComposerMarkdownBlockquotes(p.inputText.trim()),
    [p.inputText]
  )

  const mentionCandidates = useMemo(() => {
    if (!mentionQuery || (!chat?.isGroup && !chatDetails?.isGroup)) return []
    const q = mentionQuery.query.toLowerCase()
    const map = new Map<string, { id: string; name: string; username?: string; avatarUrl?: string }>()
    chatDetails?.participants?.forEach((part) => { if (part.name || part.username) map.set(part.id, { id: part.id, name: part.name, username: part.username, avatarUrl: part.avatarUrl }) })
    p.messages.forEach((m) => {
      if (m.senderId && (m.senderName || m.senderUsername)) {
        if (!map.has(m.senderId)) map.set(m.senderId, { id: m.senderId, name: m.senderName || 'User', username: m.senderUsername })
        else if (m.senderUsername && !map.get(m.senderId)!.username) map.get(m.senderId)!.username = m.senderUsername
      }
    })
    const all = Array.from(map.values())
    return (q ? all.filter((c) => c.name.toLowerCase().includes(q) || c.username?.toLowerCase().includes(q)) : all).slice(0, 6)
  }, [mentionQuery, chat, chatDetails, p.messages])

  const applyTextFormat = (wrapper: string | ((text: string) => string)) => {
    const ta = p.textareaRef.current
    if (!ta || formatBar.start === formatBar.end) return
    const before = p.inputText.slice(0, formatBar.start), selected = p.inputText.slice(formatBar.start, formatBar.end), after = p.inputText.slice(formatBar.end)
    const formatted = typeof wrapper === 'function' ? wrapper(selected) : `${wrapper}${selected}${wrapper}`
    p.setInputText(`${before}${formatted}${after}`)
    setFormatBar({ visible: false, start: 0, end: 0, selectedText: '' }); setIsFormatAiOpen(false)
    setTimeout(() => { ta.focus(); ta.setSelectionRange(before.length + formatted.length, before.length + formatted.length) }, 50)
  }

  const handleAiTransform = (mode: AiTransformMode) => {
    setIsFormatAiOpen(false)
    if (!formatBar.selectedText.trim()) return
    applyTextFormat((sel) => { const { text, toast } = transformSelectedText(sel, mode); p.onShowToast(toast); return text })
  }

  const handleTextareaSelect = () => {
    const ta = p.textareaRef.current; if (!ta) return
    if (ta.selectionStart !== ta.selectionEnd) setFormatBar({ visible: true, start: ta.selectionStart, end: ta.selectionEnd, selectedText: ta.value.slice(ta.selectionStart, ta.selectionEnd) })
    else if (formatBar.visible) { setFormatBar({ visible: false, start: 0, end: 0, selectedText: '' }); setIsFormatAiOpen(false) }
  }

  const isInputRtl = p.inputText && p.inputText.trim() ? isRTL(p.inputText) : p.isFa

  return (
    <>
      <div className="shrink-0 bg-dark-900/95 border-t border-white/10 backdrop-blur-xl relative z-30">
        <ComposerTopBars
          chat={chat} inputText={p.inputText} replyMessage={p.replyMessage} setReplyMessage={p.setReplyMessage}
          editingMessage={p.editingMessage} onCancelEdit={p.onCancelEdit} downloadedMedia={p.downloadedMedia}
          dismissedComposerUrl={p.dismissedComposerUrl} setDismissedComposerUrl={p.setDismissedComposerUrl}
          stagedAttachments={p.stagedAttachments} setStagedAttachments={p.setStagedAttachments}
          setEditingAttachment={p.setEditingAttachment} setSendMediaModalState={p.setSendMediaModalState}
          setIsAttachMenuOpen={p.setIsAttachMenuOpen} uploadProgress={p.uploadProgress}
          fileInputRef={p.fileInputRef} imageInputRef={p.imageInputRef} audioInputRef={p.audioInputRef}
          onRemoveStagedAttachment={p.onRemoveStagedAttachment} onSendAsFile={p.onSendAsFile} onSendSplit={p.onSendSplit}
          onSafeOpenUrl={p.onSafeOpenUrl} onSelectUserOrChat={p.onSelectUserOrChat} onSendCommand={p.onSendMessage} onShowToast={p.onShowToast}
        />

        {p.isSelectionMode ? (
          <SelectionActionBar
            selectedCount={p.selectedCount} quickForwardToSaved={p.quickForwardToSaved} canDeleteSelected={p.canDeleteSelected}
            hasDeleteHandler={p.hasDeleteHandler} hasQuickForwardHandler={p.hasQuickForwardHandler}
            onClearSelection={p.onClearSelection} onSelectAll={p.onSelectAll} onBatchCopyText={p.onBatchCopyText}
            onBatchSaveToSaved={p.onBatchSaveToSaved} onBatchForward={p.onBatchForward} onBatchDelete={p.onBatchDelete}
          />
        ) : !p.editingMessage && (chat.isChannel || chatDetails?.isChannel) && !p.canSendMessages ? (
          <div className="p-3 flex items-center justify-center">
            <button type="button" onClick={p.onToggleNotifications} className={`w-full max-w-sm py-2.5 px-4 rounded-xl font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer shadow-sm ${p.isMuted ? 'bg-primary-600 hover:bg-primary-500 text-white shadow-glow' : 'bg-dark-800 hover:bg-dark-750 text-gray-300 hover:text-white border border-white/10'}`}>
              {p.isMuted ? <><Volume2 className="w-4 h-4 text-white" /><span>UNMUTE CHANNEL</span></> : <><VolumeX className="w-4 h-4 text-gray-400" /><span>MUTE CHANNEL</span></>}
            </button>
          </div>
        ) : (
          <div className="p-3 relative z-30">
            {p.editingMessage && (
              <div className="mb-2 flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-accent-cyan/10 border border-accent-cyan/25 text-[11px]">
                <div className="flex items-center gap-2 min-w-0">
                  <Film className="w-3.5 h-3.5 text-accent-cyan shrink-0" />
                  {stagedEditGif ? (
                    <span className="text-emerald-300 font-semibold truncate">
                      Saved GIF #{stagedEditGif.id} staged to replace media
                    </span>
                  ) : (
                    <span className="text-gray-300 truncate">
                      Editing message — attach a saved GIF or type <code className="font-mono text-accent-cyan">&gt;</code> / <code className="font-mono text-accent-cyan">**&gt;</code> for quote
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {stagedEditGif && (
                    <button
                      type="button"
                      onClick={() => {
                        const accId = chat?.accountId || p.editingMessage!.accountId
                        const chatId = chat?.id || p.editingMessage!.chatId
                        setStagedEditGif(accId, chatId, p.editingMessage!.id, null)
                        setStagedEditGifLocal(null)
                      }}
                      className="p-1 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 cursor-pointer"
                      title="Clear replacement GIF"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={!p.canSendMedia}
                    onClick={() => p.canSendMedia && p.setIsStickerDrawerOpen(true)}
                    className="px-2.5 py-1 rounded-lg bg-accent-cyan/20 hover:bg-accent-cyan/30 text-accent-cyan font-semibold cursor-pointer disabled:opacity-40"
                  >
                    {stagedEditGif ? 'Change GIF' : 'Replace with GIF'}
                  </button>
                </div>
              </div>
            )}

            {parsedBlockquotes.entities.length > 0 && (
              <div className="mb-1.5 px-2.5 py-1 rounded-lg bg-primary-500/10 border border-primary-500/20 text-[10.5px] text-primary-300 flex items-center gap-1.5">
                <Quote className="w-3 h-3 shrink-0" />
                <span>
                  {parsedBlockquotes.entities.some((e) => e.type === 'expandable_blockquote')
                    ? 'Expandable Telegram Quote entity ready (**>)'
                    : 'Telegram Quote entity ready (>)'}
                </span>
              </div>
            )}

            {p.isRecordingVoice ? (
              <VoiceRecorderBar recordingDuration={p.recordingDuration} recordingWaveform={p.recordingWaveform} isUploadingVoice={p.isUploadingVoice} onCancel={p.onCancelRecording} onStopAndSend={p.onStopAndSendRecording} />
            ) : isRecordingVideoNote ? (
              <div className="flex flex-col sm:flex-row items-center gap-3 w-full bg-dark-800/95 border border-accent-violet/35 rounded-2xl px-4 py-2.5 shadow-lg animate-in fade-in duration-150">
                <div className="flex items-center gap-3 shrink-0">
                  <div className="w-16 h-16 bg-black/70 border border-white/15 overflow-hidden relative shrink-0" style={getVideoNoteClipStyle(videoNoteShape)}>
                    <video ref={videoPreviewRef} autoPlay muted playsInline className="w-full h-full object-cover scale-x-[-1]" />
                  </div>
                  <div className="flex flex-col">
                    <div className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse" />
                      <span className="font-mono text-xs font-bold text-rose-300">{formatDuration(videoNoteDuration)}</span>
                    </div>
                    <span className="text-[10px] text-gray-400 flex items-center gap-1 mt-0.5">
                      <Sparkles className="w-3 h-3 text-amber-400" />
                      <span>Premium Shape: {VIDEO_NOTE_SHAPES.find((s) => s.id === videoNoteShape)?.label}</span>
                    </span>
                  </div>
                </div>
                <div className="flex-1 flex items-center gap-1.5 flex-wrap justify-center">
                  {VIDEO_NOTE_SHAPES.map((shapeOpt) => (
                    <button
                      key={shapeOpt.id}
                      type="button"
                      onClick={() => setVideoNoteShape(shapeOpt.id)}
                      className={`px-2 py-1 rounded-xl text-[11px] font-medium border transition-colors cursor-pointer flex items-center gap-1 ${
                        videoNoteShape === shapeOpt.id
                          ? 'bg-accent-violet/25 border-accent-violet text-white'
                          : 'bg-dark-900/70 border-white/10 text-gray-300 hover:text-white'
                      }`}
                      title={`Mask shape: ${shapeOpt.label}`}
                    >
                      <span>{shapeOpt.emoji}</span>
                      <span>{shapeOpt.label}</span>
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button type="button" onClick={onCancelVideoNoteRecording} disabled={isUploadingVideoNote} className="p-2 text-gray-400 hover:text-red-400 hover:bg-red-500/10 rounded-xl cursor-pointer" title="Cancel video note">
                    <Trash2 className="w-4 h-4" />
                  </button>
                  <button type="button" onClick={onStopAndSendVideoNoteRecording} disabled={isUploadingVideoNote} className="p-2.5 bg-accent-violet hover:bg-violet-500 text-white rounded-xl shadow-glow flex items-center justify-center cursor-pointer" title="Send video note">
                    {isUploadingVideoNote ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Send className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            ) : (!p.canSendMessages && !p.editingMessage) ? (
              <div className="flex items-center justify-center py-3.5 px-4 bg-dark-850/80 border border-white/5 rounded-2xl text-xs text-gray-400 gap-2">
                <Lock className="w-4 h-4 text-gray-500" /><span>{chat.isChannel ? 'Posting in this channel is restricted' : 'Sending messages is not allowed in this group'}</span>
              </div>
            ) : (
              <form onSubmit={p.onSend} className="flex items-end gap-2">
                {(chat.isBot || chatDetails?.isBot) && (
                  <BotMenuDrawer chat={chat} chatDetails={chatDetails} menuButton={p.botMenuButtonState || (chatDetails?.botInfo?.menuButton as any)} commands={p.botInfoState?.commands?.length ? p.botInfoState.commands : chatDetails?.botInfo?.commands} inputText={p.inputText} cursorPosition={p.textareaRef.current?.selectionEnd ?? undefined} onSendCommand={p.onSendMessage} onInsertCommand={(cmd) => { p.setInputText(cmd + ' '); setTimeout(() => p.textareaRef.current?.focus(), 50) }} onLaunchMiniApp={(url) => p.onSafeOpenUrl(url)} />
                )}

                <div className="relative shrink-0">
                  {p.isAttachMenuOpen && (
                    <AttachmentPopover
                      onClose={() => p.setIsAttachMenuOpen(false)} onPickMedia={() => p.imageInputRef.current?.click()}
                      onPickDocument={() => p.fileInputRef.current?.click()}
                      onInsertChecklist={() => { p.setInputText((prev) => (prev ? prev + '\n[ ] ' : '[ ] Task 1\n[ ] Task 2\n[ ] Task 3')); setTimeout(() => p.textareaRef.current?.focus(), 50); p.onShowToast('Checklist template added') }}
                      onOpenLocation={p.onOpenLocationModal} onOpenPoll={p.onOpenCreatePollModal} onPickAudio={() => p.audioInputRef.current?.click()}
                    />
                  )}
                  <button type="button" disabled={!p.canSendMedia} aria-label="Attach Photo, Video or Document" onClick={() => p.canSendMedia && p.setIsAttachMenuOpen((v) => !v)} className={`w-10 h-10 rounded-2xl border transition-all duration-150 active:scale-95 shrink-0 flex items-center justify-center ${!p.canSendMedia ? 'opacity-30 cursor-not-allowed text-gray-600 border-transparent' : p.isAttachMenuOpen ? 'text-primary-400 bg-primary-500/15 border-primary-500/35 cursor-pointer' : 'text-gray-400 hover:text-gray-100 bg-white/[0.04] hover:bg-white/[0.08] border-white/[0.07] cursor-pointer'}`} title={!p.canSendMedia ? 'Sending media is restricted in this group' : 'Attach Photo, Video or Document'}><Paperclip className="w-4 h-4" /></button>
                </div>

                <button type="button" data-media-picker-toggle="true" disabled={!p.canSendStickers} aria-label="Emojis, Stickers & Animated Packs" onClick={() => p.canSendStickers && p.setIsStickerDrawerOpen((v) => !v)} className={`w-10 h-10 rounded-2xl border transition-all duration-150 active:scale-95 shrink-0 flex items-center justify-center ${!p.canSendStickers ? 'opacity-30 cursor-not-allowed text-gray-600 border-transparent' : p.isStickerDrawerOpen ? 'text-accent-violet bg-accent-violet/15 border-accent-violet/35 cursor-pointer' : 'text-gray-400 hover:text-accent-violet bg-white/[0.04] hover:bg-white/[0.08] border-white/[0.07] cursor-pointer'}`} title={!p.canSendStickers ? 'Sending stickers/emojis is restricted in this group' : 'Emojis, Stickers & Animated Packs'}><Smile className="w-4 h-4" /></button>

                <div className="flex-1 min-h-[42px] gg-composer-capsule rounded-2xl px-3.5 py-2 flex items-center relative">
                  <FloatingFormatToolbar formatBar={formatBar} isFormatAiOpen={isFormatAiOpen} setIsFormatAiOpen={setIsFormatAiOpen} onApplyFormat={applyTextFormat} onAiTransform={handleAiTransform} onClose={() => { setFormatBar({ visible: false, start: 0, end: 0, selectedText: '' }); setIsFormatAiOpen(false) }} />
                  {mentionQuery && <MentionAutocompletePopup accountId={chat?.accountId} query={mentionQuery.query} candidates={mentionCandidates} onSelect={(cand) => {
                    const tag = cand.username ? `@${cand.username} ` : `@${cand.name} `
                    const before = p.inputText.slice(0, mentionQuery.startPos), after = p.inputText.slice(mentionQuery.startPos + mentionQuery.query.length + 1)
                    p.setInputText(before + tag + after); setMentionQuery(null)
                    setTimeout(() => { p.textareaRef.current?.focus(); p.textareaRef.current?.setSelectionRange(before.length + tag.length, before.length + tag.length) }, 20)
                  }} />}
                  {p.inlineBotState && <InlineBotResultsPanel botUsername={p.inlineBotState.botUsername} query={p.inlineBotState.query} resultsPayload={p.inlineBotState.payload} isLoading={p.inlineBotState.isLoading} onSelectResult={p.onSelectInlineResult} onSwitchPm={(sp) => safeOpenExternalUrl(`https://t.me/${p.inlineBotState!.botUsername}?start=${sp}`)} onSwitchWebview={(u) => safeOpenExternalUrl(u)} />}
                  {p.quickReplyQuery !== null && chat && <QuickRepliesPanel accountId={chat.accountId} peerId={chat.id} filterQuery={p.quickReplyQuery} onSelectShortcut={p.onSelectQuickReply} onClose={() => p.setQuickReplyQuery(null)} />}

                  {p.pendingCustomEmojis.length > 0 && chat && (
                    <div className="flex items-center gap-1.5 px-3 py-1.5 bg-dark-800/95 border-b border-amber-500/30 text-xs rounded-t-xl select-none">
                      <div className="flex items-center gap-1 text-[11px] font-bold text-amber-300 shrink-0"><Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" /><span>Premium:</span></div>
                      <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none py-0.5">
                        {p.pendingCustomEmojis.map((ce, idx) => (
                          <span key={ce.id || idx} className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-200 text-xs shrink-0">
                            <CustomEmojiView accountId={chat.accountId} documentId={ce.documentId} fallback={ce.emoticon} className="w-4 h-4 object-contain inline-block pointer-events-none" />
                            <span className="text-[10px] text-gray-300 font-mono">{ce.emoticon}</span>
                            <button type="button" onClick={() => p.setPendingCustomEmojis((prev) => prev.filter((_, i) => i !== idx))} className="text-gray-400 hover:text-white cursor-pointer ml-0.5 p-0.5 rounded hover:bg-white/10" title="Remove emoji"><X className="w-2.5 h-2.5" /></button>
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  <textarea
                    ref={p.textareaRef} aria-label="Write a message" dir={isInputRtl ? 'rtl' : 'ltr'} rows={1}
                    disabled={Boolean(p.isMonoforumChat && !p.activeMonoforumPeerId && !p.replyMessage?.savedPeerId && !p.editingMessage)}
                    placeholder={p.editingMessage ? (p.editingMessage.mediaType || p.editingMessage.mediaUrl ? (t('chat.add_caption') || 'Add a caption...') : (t('chat.edit_message') || 'Edit message...')) : p.isMonoforumChat && !p.activeMonoforumPeerId && !p.replyMessage?.savedPeerId ? t('monoforum.select_thread_placeholder') : (t('chat.write_message') || 'Write a message... (Enter to send, Shift+Enter for newline, Alt+F to forward)')}
                    value={p.inputText}
                    style={{ maxHeight: '160px', direction: isInputRtl ? 'rtl' : 'ltr', textAlign: isInputRtl ? 'right' : 'left', outline: 'none', boxShadow: 'none', border: 'none' }}
                    onPaste={p.onPaste}
                    onChange={(e) => {
                      const prevVal = p.inputText
                      const val = e.target.value; p.isInputDirtyRef.current = true; p.setInputText(val)
                      if (!val) {
                        p.setPendingCustomEmojis([])
                      } else if (p.pendingCustomEmojis.length > 0 && prevVal !== val) {
                        let prefix = 0
                        const minLen = Math.min(prevVal.length, val.length)
                        while (prefix < minLen && prevVal[prefix] === val[prefix]) prefix++
                        let prevSuffix = prevVal.length
                        let nextSuffix = val.length
                        while (prevSuffix > prefix && nextSuffix > prefix && prevVal[prevSuffix - 1] === val[nextSuffix - 1]) {
                          prevSuffix--
                          nextSuffix--
                        }
                        const delta = nextSuffix - prevSuffix
                        p.setPendingCustomEmojis((prev) =>
                          prev.flatMap((ce) => {
                            if (typeof ce.offset !== 'number') return [ce]
                            const len = ce.length ?? ce.emoticon.length
                            const ceEnd = ce.offset + len
                            if (ceEnd <= prefix) {
                              return val.slice(ce.offset, ceEnd) === ce.emoticon ? [ce] : []
                            }
                            if (ce.offset >= prevSuffix) {
                              const nextOffset = ce.offset + delta
                              return nextOffset >= 0 && val.slice(nextOffset, nextOffset + len) === ce.emoticon
                                ? [{ ...ce, offset: nextOffset }]
                                : []
                            }
                            return []
                          })
                        )
                      }
                      if (val.trim() && chat && Date.now() - lastTypingSentRef.current > 3000) { lastTypingSentRef.current = Date.now(); window.guidegram.sendTyping(chat.accountId, chat.id, 'typing').catch(() => {}) }
                      p.setQuickReplyQuery(val.startsWith('/') && !val.includes(' ') && val.length <= 32 ? val : null)
                      const inlineMatch = val.match(/^@([a-zA-Z0-9_]{3,32})\s(.*)$/)
                      if (inlineMatch && chat) p.setInlineBotState((prev) => ({ botUsername: inlineMatch[1], query: inlineMatch[2], payload: prev?.botUsername === inlineMatch[1] ? prev.payload : null, isLoading: true }))
                      else p.setInlineBotState(null)
                      const cursor = e.target.selectionEnd || val.length, m = val.slice(0, cursor).match(/@([a-zA-Z0-9_\u0600-\u06FF]*)$/)
                      setMentionQuery(m && (chat?.isGroup || chatDetails?.isGroup) ? { query: m[1], startPos: cursor - m[0].length } : null)
                    }}
                    onSelect={handleTextareaSelect} onKeyUp={handleTextareaSelect} onMouseUp={handleTextareaSelect}
                    onKeyDown={(e) => {
                      if (e.ctrlKey || e.metaKey) {
                        if (e.key === 'b' || e.key === 'B') { e.preventDefault(); applyTextFormat('**'); return }
                        if (e.key === 'i' || e.key === 'I' || e.key === 'u' || e.key === 'U') { e.preventDefault(); applyTextFormat('__'); return }
                        if (e.shiftKey && (e.key === '.' || e.key === '>')) {
                          e.preventDefault()
                          applyTextFormat((s) => (s.trimStart().startsWith('>') ? `**> ${s.replace(/^\s*>\s?/, '')}||` : `> ${s}`))
                          return
                        }
                      }
                      if (e.key === 'Escape' && p.editingMessage && !p.isScheduleModalOpen && !p.isSendMenuOpen && !p.isStickerDrawerOpen && !p.isAttachMenuOpen) {
                        e.preventDefault(); e.stopPropagation(); p.onCancelEdit(); return
                      }
                      if (e.key === 'Enter' && !e.shiftKey && !(e.nativeEvent as any).isComposing) { e.preventDefault(); p.onSend() }
                    }}
                    className="no-focus-outline w-full bg-transparent text-xs text-gray-100 placeholder-gray-500 resize-none outline-none leading-relaxed"
                  />
                  {Boolean(p.activeReplyMarkup) && <ReplyKeyboardToggleButton hasKeyboard={Boolean(p.activeReplyMarkup)} isOpen={p.isReplyKeyboardOpen} onToggle={() => p.setIsReplyKeyboardOpen((v) => !v)} className="shrink-0 ml-1.5 self-end mb-0.5" />}
                </div>

                {p.chatScheduledMessages.length > 0 && p.nextScheduledItem && (
                  <button type="button" onClick={p.onOpenScheduledList} className={`flex items-center gap-1.5 px-2.5 py-2 rounded-2xl border cursor-pointer shrink-0 min-h-[40px] ${p.nextScheduledItem.scheduledDate - p.scheduledTickerNow < 60000 && !p.nextScheduledItem.isWhenOnline ? 'bg-amber-500/20 text-amber-300 border-amber-500/40' : 'bg-accent-violet/20 text-accent-violet border-accent-violet/40'}`}>
                    <span className="text-xs font-mono font-bold">{p.nextScheduledItem.isWhenOnline ? 'Online' : formatScheduledRemaining(p.nextScheduledItem.scheduledDate, p.scheduledTickerNow)}</span>
                  </button>
                )}

                <SendButtonGroup
                  hasContent={Boolean(p.editingMessage || p.inputText.trim() || p.stagedAttachments.length > 0)}
                  isEditing={Boolean(p.editingMessage)} slowModeSecondsLeft={p.slowModeSecondsLeft} canSendMedia={p.canSendMedia}
                  isSendMenuOpen={p.isSendMenuOpen} setIsSendMenuOpen={p.setIsSendMenuOpen} onSend={p.onSend}
                  onOpenScheduleModal={() => p.setIsScheduleModalOpen(true)} onOpenScheduledList={p.onOpenScheduledList}
                  onStartRecording={p.onStartRecording} onShowToast={p.onShowToast}
                />
                {!p.editingMessage && !p.inputText.trim() && p.stagedAttachments.length === 0 && (
                  <button
                    type="button"
                    disabled={!p.canSendMedia || p.slowModeSecondsLeft > 0}
                    aria-label="Record Video Note"
                    onClick={() => {
                      if (!p.canSendMedia) p.onShowToast('Sending video notes is restricted in this group.')
                      else if (p.slowModeSecondsLeft > 0) p.onShowToast(`Slow mode active. Please wait ${p.slowModeSecondsLeft}s.`)
                      else void onStartVideoNoteRecording(videoNoteShape)
                    }}
                    className={`p-2.5 rounded-2xl shrink-0 min-w-[40px] min-h-[40px] flex items-center justify-center ${
                      !p.canSendMedia || p.slowModeSecondsLeft > 0
                        ? 'opacity-30 cursor-not-allowed text-gray-600'
                        : 'text-gray-400 hover:text-accent-violet hover:bg-dark-800 cursor-pointer'
                    }`}
                    title="Record Round / Multi-Shape Video Note"
                  >
                    <Video className="w-4 h-4" />
                  </button>
                )}
              </form>
            )}

            {p.activeReplyMarkup && <ReplyKeyboardPanel accountId={chat?.accountId} replyMarkup={p.activeReplyMarkup} isOpen={p.isReplyKeyboardOpen} botName={chatDetails?.title || chat.title} botUsername={chatDetails?.username} onToggleOpen={p.setIsReplyKeyboardOpen} onSendMessage={p.onSendMessage} onSendContact={async (phone) => p.onSendMessage(phone ? `Phone: ${phone}` : 'Shared Contact')} onSendLocation={async (c) => p.onSendMessage(`Location: ${c.latitude}, ${c.longitude}`)} onLaunchMiniApp={(u) => p.onSafeOpenUrl(u)} />}
          </div>
        )}
      </div>

      <ScheduleMessageModal isOpen={p.isScheduleModalOpen} customScheduleTime={customScheduleTime} setCustomScheduleTime={setCustomScheduleTime} onClose={() => p.setIsScheduleModalOpen(false)} onSchedule={(ts) => p.onSend(undefined, { scheduleDate: ts })} onShowToast={p.onShowToast} />
    </>
  )
}
