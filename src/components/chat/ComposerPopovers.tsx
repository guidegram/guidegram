import React from 'react'
import {
  BarChart2, Bold, BookOpen, CheckSquare, Code as CodeIcon, Eye, FileText, Image, Italic, Link as LinkIcon,
  List, MapPin, Music, Quote, ShieldCheck, Smile, Sparkles, Strikethrough, Wand2, X,
} from 'lucide-react'
import { useI18n } from '../../i18n'
import { safeOpenExternalUrl } from '../../utils/telegramLink'
import { Avatar } from '../Avatar'
import { AiTransformMode } from './chatTextTransform'
import { FormatBarState } from './chatTypes'

export const AttachmentPopover: React.FC<{
  onClose: () => void
  onPickMedia: () => void
  onPickDocument: () => void
  onInsertChecklist: () => void
  onOpenLocation: () => void
  onOpenPoll: () => void
  onPickAudio: () => void
}> = (p) => {
  const { t } = useI18n()
  const items = [
    { label: 'Photo or video', icon: <Image className="w-3.5 h-3.5" />, cls: 'bg-emerald-500/15 text-emerald-400 group-hover:bg-emerald-500/25', onClick: p.onPickMedia },
    { label: 'Document', icon: <FileText className="w-3.5 h-3.5" />, cls: 'bg-accent-cyan/15 text-accent-cyan group-hover:bg-accent-cyan/25', onClick: p.onPickDocument },
    { label: 'Checklist', icon: <CheckSquare className="w-3.5 h-3.5" />, cls: 'bg-blue-500/15 text-blue-400 group-hover:bg-blue-500/25', onClick: p.onInsertChecklist },
    { label: 'Article', icon: <BookOpen className="w-3.5 h-3.5" />, cls: 'bg-teal-500/15 text-teal-400 group-hover:bg-teal-500/25', onClick: () => { p.onClose(); safeOpenExternalUrl('https://telegra.ph') } },
    { label: 'Location', icon: <MapPin className="w-3.5 h-3.5" />, cls: 'bg-rose-500/15 text-rose-400 group-hover:bg-rose-500/25', onClick: p.onOpenLocation },
    { label: t('poll.title') || 'Poll & Quiz', icon: <BarChart2 className="w-3.5 h-3.5" />, cls: 'bg-amber-500/15 text-amber-400 group-hover:bg-amber-500/25', onClick: p.onOpenPoll },
    { label: 'Music', icon: <Music className="w-3.5 h-3.5" />, cls: 'bg-accent-violet/15 text-accent-violet group-hover:bg-accent-violet/25', onClick: p.onPickAudio },
  ]
  return (
    <div onClick={(e) => e.stopPropagation()} className="absolute bottom-full start-0 mb-2 w-52 bg-dark-850/98 border border-white/10 rounded-2xl shadow-2xl backdrop-blur-xl p-1.5 flex flex-col gap-0.5 z-50 text-xs select-none animate-in fade-in zoom-in-95 duration-100">
      {items.map((it) => (
        <button key={it.label} type="button" onClick={() => { p.onClose(); it.onClick() }} className="flex items-center gap-3 px-3 py-2 rounded-xl text-gray-200 hover:text-white hover:bg-white/10 text-left cursor-pointer group">
          <div className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 transition-colors ${it.cls}`}>{it.icon}</div>
          <span className="font-medium text-gray-100">{it.label}</span>
        </button>
      ))}
    </div>
  )
}

export const FloatingFormatToolbar: React.FC<{
  formatBar: FormatBarState
  isFormatAiOpen: boolean
  setIsFormatAiOpen: React.Dispatch<React.SetStateAction<boolean>>
  onApplyFormat: (w: string | ((s: string) => string)) => void
  onAiTransform: (mode: AiTransformMode) => void
  onClose: () => void
}> = ({ formatBar, isFormatAiOpen, setIsFormatAiOpen, onApplyFormat, onAiTransform, onClose }) => {
  if (!formatBar.visible) return null
  return (
    <div onClick={(e) => e.stopPropagation()} className="absolute bottom-full left-0 mb-2 bg-dark-850/95 border border-white/10 rounded-2xl shadow-2xl backdrop-blur-md px-2 py-1 flex items-center gap-1 z-40 animate-in fade-in zoom-in-95 duration-100 select-none text-xs">
      <button type="button" onClick={() => onApplyFormat('**')} className="p-1.5 rounded-lg text-gray-300 hover:text-white hover:bg-white/10" title="Bold (Ctrl+B)"><Bold className="w-3.5 h-3.5" /></button>
      <button type="button" onClick={() => onApplyFormat('__')} className="p-1.5 rounded-lg text-gray-300 hover:text-white hover:bg-white/10" title="Italic (Ctrl+I)"><Italic className="w-3.5 h-3.5" /></button>
      <button type="button" onClick={() => onApplyFormat('`')} className="p-1.5 rounded-lg text-gray-300 hover:text-accent-cyan hover:bg-white/10" title="Monospace Code"><CodeIcon className="w-3.5 h-3.5" /></button>
      <button type="button" onClick={() => onApplyFormat('~~')} className="p-1.5 rounded-lg text-gray-300 hover:text-white hover:bg-white/10" title="Strikethrough"><Strikethrough className="w-3.5 h-3.5" /></button>
      <button type="button" onClick={() => onApplyFormat('||')} className="p-1.5 rounded-lg text-gray-300 hover:text-amber-300 hover:bg-white/10" title="Spoiler"><Eye className="w-3.5 h-3.5" /></button>
      <button type="button" onClick={() => onApplyFormat((s) => `> ${s}\n`)} className="p-1.5 rounded-lg text-gray-300 hover:text-primary-400 hover:bg-white/10" title="Quote"><Quote className="w-3.5 h-3.5" /></button>
      <button type="button" onClick={() => { const u = window.prompt('Enter link URL (https://...):'); if (u?.trim()) onApplyFormat((s) => `[${s}](${u.trim()})`) }} className="p-1.5 rounded-lg text-gray-300 hover:text-accent-cyan hover:bg-white/10" title="Insert Link"><LinkIcon className="w-3.5 h-3.5" /></button>
      <div className="w-px h-4 bg-white/10 mx-0.5" />
      <div className="relative">
        <button type="button" onClick={() => setIsFormatAiOpen((p) => !p)} className={`p-1.5 rounded-lg flex items-center gap-1 cursor-pointer ${isFormatAiOpen ? 'bg-primary-500/25 text-primary-300 ring-1 ring-primary-500/40' : 'text-gray-300 hover:text-primary-400 hover:bg-white/10'}`} title="AI Smart Text Transformations">
          <Wand2 className="w-3.5 h-3.5" /><span className="text-[10px] font-semibold">AI</span>
        </button>
        {isFormatAiOpen && (
          <div onClick={(e) => e.stopPropagation()} className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-52 bg-dark-850/98 border border-white/10 rounded-2xl shadow-2xl backdrop-blur-xl p-1.5 flex flex-col gap-1 z-50 text-xs">
            <div className="px-2 py-1 text-[10px] font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1.5 border-b border-white/5 pb-1 mb-0.5"><Sparkles className="w-3 h-3 text-primary-400" /><span>AI Text Assistant</span></div>
            <button type="button" onClick={() => onAiTransform('professional')} className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-gray-200 hover:text-white hover:bg-white/10 text-left cursor-pointer"><ShieldCheck className="w-3.5 h-3.5 text-primary-400" /><span>Make Professional</span></button>
            <button type="button" onClick={() => onAiTransform('typography')} className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-gray-200 hover:text-white hover:bg-white/10 text-left cursor-pointer"><Wand2 className="w-3.5 h-3.5 text-accent-cyan" /><span>Fix Typography &amp; Spacing</span></button>
            <button type="button" onClick={() => onAiTransform('summarize')} className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-gray-200 hover:text-white hover:bg-white/10 text-left cursor-pointer"><Quote className="w-3.5 h-3.5 text-amber-400" /><span>Summarize Selection</span></button>
            <button type="button" onClick={() => onAiTransform('emojify')} className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-gray-200 hover:text-white hover:bg-white/10 text-left cursor-pointer"><Smile className="w-3.5 h-3.5 text-accent-violet" /><span>Add Expressive Emojis</span></button>
            <button type="button" onClick={() => onAiTransform('bulletize')} className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-gray-200 hover:text-white hover:bg-white/10 text-left cursor-pointer"><List className="w-3.5 h-3.5 text-emerald-400" /><span>Convert to Bullet List</span></button>
          </div>
        )}
      </div>
      <button type="button" onClick={onClose} className="p-1 text-gray-400 hover:text-white rounded-lg" title="Close"><X className="w-3 h-3" /></button>
    </div>
  )
}

export const MentionAutocompletePopup: React.FC<{
  accountId?: string
  query: string
  candidates: Array<{ id: string; name: string; username?: string; avatarUrl?: string }>
  onSelect: (c: { id: string; name: string; username?: string }) => void
}> = ({ accountId, query, candidates, onSelect }) => {
  if (!candidates.length) return null
  return (
    <div onClick={(e) => e.stopPropagation()} className="absolute bottom-full left-0 mb-2 w-64 max-h-56 overflow-y-auto bg-dark-850/95 border border-white/10 rounded-2xl shadow-2xl backdrop-blur-md p-1.5 flex flex-col gap-0.5 z-50 text-xs">
      <div className="px-2.5 py-1 text-[10px] font-bold text-gray-400 uppercase tracking-wider border-b border-white/5 flex items-center justify-between">
        <span>Tag Member</span><span className="text-accent-cyan font-mono">@{query}</span>
      </div>
      {candidates.map((cand) => (
        <button key={cand.id} type="button" onClick={() => onSelect(cand)} className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl hover:bg-white/10 text-gray-200 hover:text-white cursor-pointer text-left w-full">
          <Avatar accountId={accountId} peerId={cand.id} title={cand.name} avatarUrl={cand.avatarUrl} size="xs" className="shrink-0" />
          <div className="min-w-0 flex-1 flex flex-col">
            <span className="font-semibold text-xs text-white truncate">{cand.name}</span>
            {cand.username && <span className="text-[10px] text-accent-cyan font-mono truncate">@{cand.username}</span>}
          </div>
        </button>
      ))}
    </div>
  )
}
