import React from 'react'
import { AlertTriangle, FileText, Image, Mic, Music, Pencil, Reply, Split, Wand2, X } from 'lucide-react'
import { DialogItem, MessageItem } from '../../types/telegram'
import { useI18n } from '../../i18n'
import { formatDuration, isRTL } from '../../utils/textUtils'
import { extractFirstUrl } from './chatDateHelpers'
import { StagedAttachment } from './chatTypes'
import { ComposerLinkPreviewBar } from './ComposerLinkPreviewBar'
import { FormattedText } from './FormattedText'

interface ComposerTopBarsProps {
  chat: DialogItem
  inputText: string
  replyMessage: MessageItem | null
  setReplyMessage: (m: MessageItem | null) => void
  editingMessage: MessageItem | null
  onCancelEdit: () => void
  downloadedMedia: Record<string, string>
  dismissedComposerUrl: string | null
  setDismissedComposerUrl: (url: string | null) => void
  stagedAttachments: StagedAttachment[]
  setStagedAttachments: React.Dispatch<React.SetStateAction<StagedAttachment[]>>
  setEditingAttachment: (val: { index: number; attachment: StagedAttachment } | null) => void
  setSendMediaModalState: (val: { items: StagedAttachment[]; initialCaption?: string } | null) => void
  setIsAttachMenuOpen: (v: boolean) => void
  uploadProgress: { isUploading: boolean; percent: number; fileName?: string }
  fileInputRef: React.RefObject<HTMLInputElement | null>
  imageInputRef: React.RefObject<HTMLInputElement | null>
  audioInputRef: React.RefObject<HTMLInputElement | null>
  onRemoveStagedAttachment: (idx: number) => void
  onSendAsFile: () => void
  onSendSplit: () => void
  onSafeOpenUrl: (url: string) => void
  onSelectUserOrChat?: (target: string) => void
  onSendCommand: (cmd: string) => void
  onShowToast: (msg: string) => void
}

export const ComposerTopBars: React.FC<ComposerTopBarsProps> = (p) => {
  const { t } = useI18n()
  const detectedUrl = extractFirstUrl(p.inputText)

  const replyThumb = p.replyMessage
    ? p.downloadedMedia[`${p.replyMessage.id}_thumb`] || p.downloadedMedia[p.replyMessage.id] || p.replyMessage.mediaUrl || p.replyMessage.strippedThumb
    : undefined

  return (
    <>
      {p.replyMessage && (
        <div className="px-4 py-2 bg-dark-800/90 border-b border-white/10 flex items-center justify-between gap-3 animate-in slide-in-from-bottom-2 duration-150 backdrop-blur-md">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className="w-1 self-stretch bg-primary-500 rounded-full shrink-0" />
            {(p.replyMessage.mediaType === 'photo' || p.replyMessage.mediaType === 'video' || p.replyMessage.mediaType === 'sticker' || replyThumb) ? (
              <div className="w-9 h-9 rounded-lg overflow-hidden bg-black/40 border border-white/10 shrink-0 flex items-center justify-center">
                {replyThumb ? <img src={replyThumb} alt="" onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none' }} className="w-full h-full object-cover" /> : <div className="w-3.5 h-3.5 border-2 border-primary-500 border-t-transparent rounded-full animate-spin" />}
              </div>
            ) : (p.replyMessage.isVoice || p.replyMessage.mediaType === 'voice') ? (
              <div className="w-9 h-9 rounded-lg bg-accent-violet/15 text-accent-violet border border-accent-violet/20 shrink-0 flex items-center justify-center"><Mic className="w-4 h-4" /></div>
            ) : p.replyMessage.mediaType === 'document' ? (
              <div className="w-9 h-9 rounded-lg bg-accent-cyan/15 text-accent-cyan border border-accent-cyan/20 shrink-0 flex items-center justify-center"><FileText className="w-4 h-4" /></div>
            ) : null}
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-semibold text-primary-400 truncate flex items-center gap-1.5">
                <Reply className="w-3 h-3 shrink-0" /><span>Reply to {p.replyMessage.senderName || (p.replyMessage.isOutgoing ? 'You' : 'User')}</span>
              </div>
              <div dir={isRTL(p.replyMessage.text) ? 'rtl' : 'ltr'} className="text-xs text-gray-300 truncate font-normal leading-normal">
                {p.replyMessage.text ? (
                  <FormattedText text={p.replyMessage.text} entities={p.replyMessage.entities} accountId={p.chat.accountId} onSafeOpenUrl={p.onSafeOpenUrl} onSelectUserOrChat={p.onSelectUserOrChat} onSendCommand={p.onSendCommand} onShowToast={p.onShowToast} />
                ) : p.replyMessage.mediaType === 'photo' ? 'Photo'
                  : p.replyMessage.mediaType === 'video' ? 'Video'
                  : p.replyMessage.isVoice || p.replyMessage.mediaType === 'voice' ? `Voice message${p.replyMessage.mediaDuration ? ` (${formatDuration(p.replyMessage.mediaDuration)})` : ''}`
                  : p.replyMessage.mediaFileName || 'Media message'}
              </div>
            </div>
          </div>
          <button type="button" onClick={() => p.setReplyMessage(null)} className="p-1.5 text-gray-400 hover:text-white hover:bg-white/10 rounded-xl cursor-pointer shrink-0" title="Cancel reply (Esc)"><X className="w-4 h-4" /></button>
        </div>
      )}

      {p.editingMessage && (
        <div className="px-4 py-2 bg-accent-cyan/10 border-b border-accent-cyan/20 flex items-center justify-between gap-3 animate-in slide-in-from-bottom-2 duration-150 backdrop-blur-md">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className="w-1 self-stretch bg-accent-cyan rounded-full shrink-0" />
            <Pencil className="w-4 h-4 text-accent-cyan shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-semibold text-accent-cyan">
                {!p.editingMessage.text?.trim() && (p.editingMessage.mediaType || p.editingMessage.mediaUrl) ? (t('chat.add_caption') || 'Add caption') : (t('chat.edit_message') || 'Editing message')}
              </div>
              <div dir={isRTL(p.editingMessage.text) ? 'rtl' : 'ltr'} className="text-xs text-gray-300 truncate font-normal leading-normal">
                {p.editingMessage.text || (p.editingMessage.mediaType === 'video' ? 'Video' : p.editingMessage.mediaType === 'photo' ? 'Photo' : 'Media message')}
              </div>
            </div>
          </div>
          <button type="button" onClick={p.onCancelEdit} className="p-1.5 text-gray-400 hover:text-white hover:bg-white/10 rounded-xl cursor-pointer shrink-0" title="Cancel editing (Esc)"><X className="w-4 h-4" /></button>
        </div>
      )}

      {detectedUrl && detectedUrl !== p.dismissedComposerUrl && (
        <ComposerLinkPreviewBar url={detectedUrl} onDismiss={() => p.setDismissedComposerUrl(detectedUrl)} onSafeOpen={p.onSafeOpenUrl} />
      )}

      {p.inputText.length > 4096 && (
        <div className="px-4 py-2 bg-amber-500/10 border-b border-amber-500/20 flex items-center justify-between gap-3 text-xs text-amber-200 animate-in slide-in-from-bottom-2 duration-150">
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            <div className="min-w-0">
              <span className="font-semibold text-amber-300">Message is very large ({p.inputText.length} / 4096 chars)</span>
              <p className="text-[10px] text-amber-200/80">Telegram limits individual text messages to 4096 characters.</p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button type="button" onClick={p.onSendAsFile} className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 hover:text-white font-medium text-[11px] cursor-pointer flex items-center gap-1 border border-amber-500/30"><FileText className="w-3.5 h-3.5" /><span>Send as .txt File</span></button>
            <button type="button" onClick={p.onSendSplit} className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-gray-200 hover:text-white font-medium text-[11px] cursor-pointer flex items-center gap-1 border border-white/10"><Split className="w-3.5 h-3.5" /><span>Split ({Math.ceil(p.inputText.length / 4000)} parts)</span></button>
          </div>
        </div>
      )}

      {p.stagedAttachments.length > 0 && (
        <div className="px-4 py-2 bg-dark-800/90 border-b border-white/5 flex items-center gap-2 overflow-x-auto">
          {p.stagedAttachments.map((item, idx) => (
            <div key={idx} className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-dark-750 border border-white/10 text-xs text-gray-200 shrink-0 animate-in fade-in">
              {item.type === 'media' ? <Image className="w-3.5 h-3.5 text-primary-400 shrink-0" /> : item.type === 'audio' ? <Music className="w-3.5 h-3.5 text-accent-violet shrink-0" /> : <FileText className="w-3.5 h-3.5 text-accent-cyan shrink-0" />}
              <span className="max-w-[140px] truncate font-medium">{item.name}</span>
              {item.type === 'media' && <button type="button" onClick={() => p.setEditingAttachment({ index: idx, attachment: item })} className="p-0.5 text-gray-400 hover:text-primary-400 rounded-lg hover:bg-white/10 cursor-pointer" title="Edit photo (Crop, Rotate, Draw)"><Wand2 className="w-3 h-3" /></button>}
              <button type="button" onClick={() => p.onRemoveStagedAttachment(idx)} className="p-0.5 text-gray-400 hover:text-white rounded-lg hover:bg-white/10 cursor-pointer" title="Remove attachment"><X className="w-3 h-3" /></button>
            </div>
          ))}
        </div>
      )}

      {p.uploadProgress.isUploading && (
        <div className="px-4 py-2 bg-primary-950/40 border-b border-primary-500/20 flex items-center gap-3 animate-in fade-in">
          <div className="w-4 h-4 border-2 border-primary-400 border-t-transparent rounded-full animate-spin shrink-0" />
          <div className="flex-1">
            <div className="flex justify-between text-[11px] text-gray-300 font-medium mb-1"><span>Uploading {p.uploadProgress.fileName || 'file'}...</span><span>{p.uploadProgress.percent}%</span></div>
            <div className="w-full bg-dark-900 rounded-full h-1.5 overflow-hidden"><div className="bg-primary-500 h-full transition-all duration-150 rounded-full shadow-glow" style={{ width: `${Math.min(100, Math.max(5, p.uploadProgress.percent))}%` }} /></div>
          </div>
        </div>
      )}

      <input type="file" ref={p.fileInputRef} className="hidden" multiple onChange={(e) => {
        if (e.target.files?.length) p.setStagedAttachments((prev) => [...prev, ...Array.from(e.target.files!).map((f) => ({ path: (f as any).path || f.name, name: f.name, size: f.size, type: 'document' as const }))])
        p.setIsAttachMenuOpen(false)
      }} />
      <input type="file" ref={p.imageInputRef} accept="image/*,video/*" className="hidden" multiple onChange={(e) => {
        if (e.target.files?.length) p.setSendMediaModalState({ items: Array.from(e.target.files).map((f) => ({ path: (f as any).path || f.name, name: f.name, size: f.size, type: 'media' as const })), initialCaption: p.inputText.trim() })
        p.setIsAttachMenuOpen(false)
      }} />
      <input type="file" ref={p.audioInputRef} accept="audio/*" className="hidden" multiple onChange={(e) => {
        if (e.target.files?.length) p.setStagedAttachments((prev) => [...prev, ...Array.from(e.target.files!).map((f) => ({ path: (f as any).path || f.name, name: f.name, size: f.size, type: 'audio' as const }))])
        p.setIsAttachMenuOpen(false)
      }} />
    </>
  )
}
