import React from 'react'
import {
  Calendar, ChevronDown, ChevronRight, ChevronUp, CornerUpLeft, Layers, List, Mic, Music, Pause, Pin, Play, RefreshCw, Search, User, X,
} from 'lucide-react'
import { ChatDetails, DialogItem, MessageItem } from '../../types/telegram'
import { useI18n } from '../../i18n'
import { formatDuration, isRTL } from '../../utils/textUtils'

interface SearchAndBannersProps {
  chat: DialogItem
  chatDetails: ChatDetails | null
  messages: MessageItem[]
  isSearchOpen: boolean
  setIsSearchOpen: (v: boolean) => void
  searchQuery: string
  setSearchQuery: (v: string) => void
  searchSenderFilter: { id?: string; name?: string } | null
  setSearchSenderFilter: (v: { id?: string; name?: string } | null) => void
  searchInputRef: React.RefObject<HTMLInputElement | null>
  isChatSearching: boolean
  activeSearchMatches: MessageItem[]
  searchMatchIndex: number
  totalSearchCount: number
  isSearchResultsDrawerOpen: boolean
  setIsSearchResultsDrawerOpen: React.Dispatch<React.SetStateAction<boolean>>
  setChatSearchResults: (v: MessageItem[] | null) => void
  onPrevSearchMatch: () => void
  onNextSearchMatch: () => void
  onScrollToReply: (msgId: number) => void
  onShowToast: (msg: string) => void
  playingVoiceId: number | null
  playingVoiceMsg: MessageItem | null
  voiceCurrentTime: number
  voicePlaybackSpeed: number
  audioPlayerRef: React.RefObject<HTMLAudioElement | null>
  onPlayVoice: (msg: MessageItem) => void
  onSeekVoice: (t: number) => void
  onToggleVoiceSpeed: (e?: React.MouseEvent) => void
  onStopVoice: () => void
  activePinnedIdx: number
  setActivePinnedIdx: React.Dispatch<React.SetStateAction<number>>
  onOpenPinnedDrawer: () => void
}

export const SearchAndBanners: React.FC<SearchAndBannersProps> = (p) => {
  const { t } = useI18n()
  const pinnedList = p.chatDetails?.pinnedMessages?.length ? p.chatDetails.pinnedMessages : p.chatDetails?.pinnedMessage ? [p.chatDetails.pinnedMessage] : []
  const currentPinned = pinnedList.length > 0 ? (pinnedList[p.activePinnedIdx % pinnedList.length] || pinnedList[0]) : null
  const snippetText = currentPinned ? (currentPinned.text?.replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim() || `Message #${currentPinned.id}`) : ''
  const isPlayingAudio = p.playingVoiceMsg && (p.playingVoiceMsg.mediaType === 'audio' || /\.(mp3|m4a|wav|flac|ogg|aac|opus)$/i.test(p.playingVoiceMsg.mediaFileName || ''))

  return (
    <>
      {p.isSearchOpen && !p.chat?.isSavedMessages && (
        <div className="shrink-0 px-4 py-2 gg-header-glass flex items-center gap-2 z-20 shadow-md animate-in slide-in-from-top duration-150">
          <Search className="w-4 h-4 text-primary-400 shrink-0" />
          {p.searchSenderFilter && (
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-accent-cyan/15 text-accent-cyan border border-accent-cyan/30 text-xs font-semibold shrink-0">
              <User className="w-3 h-3" />
              <span>From: {p.searchSenderFilter.name || p.searchSenderFilter.id}</span>
              <button type="button" onClick={() => p.setSearchSenderFilter(null)} className="p-0.5 hover:bg-accent-cyan/20 rounded-md cursor-pointer" title="Clear sender filter"><X className="w-3 h-3" /></button>
            </div>
          )}
          <input
            ref={p.searchInputRef} type="text" dir={isRTL(p.searchQuery) ? 'rtl' : 'ltr'}
            placeholder={p.searchSenderFilter ? "Search in this user's messages..." : 'Search messages in this conversation... (Esc to close)'}
            value={p.searchQuery} onChange={(e) => p.setSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') { e.preventDefault(); if (e.shiftKey) p.onPrevSearchMatch(); else p.onNextSearchMatch() }
              else if (e.key === 'Escape') { p.setIsSearchOpen(false); p.setSearchQuery(''); p.setChatSearchResults(null); p.setIsSearchResultsDrawerOpen(false) }
            }}
            className="flex-1 bg-dark-750 border border-white/10 rounded-xl px-3 py-1.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-primary-500/50"
          />
          {p.searchQuery && (
            <div className="flex items-center gap-1.5 text-[11px] text-gray-300 font-mono shrink-0 bg-dark-750 px-2 py-0.5 rounded-lg border border-white/5">
              {p.isChatSearching && <RefreshCw className="w-3 h-3 animate-spin text-primary-400 shrink-0" />}
              <span>{p.activeSearchMatches.length > 0 ? `${p.searchMatchIndex + 1} of ${p.totalSearchCount}` : p.isChatSearching ? '...' : '0 of 0'}</span>
              <button type="button" onClick={p.onPrevSearchMatch} disabled={p.activeSearchMatches.length === 0} title="Previous match (Shift+Enter)" className="p-0.5 rounded hover:bg-white/10 text-gray-400 hover:text-white disabled:opacity-30 cursor-pointer"><ChevronUp className="w-3.5 h-3.5" /></button>
              <button type="button" onClick={p.onNextSearchMatch} disabled={p.activeSearchMatches.length === 0} title="Next match (Enter)" className="p-0.5 rounded hover:bg-white/10 text-gray-400 hover:text-white disabled:opacity-30 cursor-pointer"><ChevronDown className="w-3.5 h-3.5" /></button>
              <button type="button" onClick={() => p.setIsSearchResultsDrawerOpen((v) => !v)} className={`p-1 rounded hover:bg-white/10 cursor-pointer ml-0.5 ${p.isSearchResultsDrawerOpen ? 'text-primary-400 bg-white/10' : 'text-gray-400 hover:text-white'}`} title="Open results list (Telegram style)"><List className="w-3.5 h-3.5" /></button>
            </div>
          )}
          <div className="relative flex items-center shrink-0">
            <input
              type="date" id="search-jump-to-date"
              onChange={(e) => {
                if (!e.target.value) return
                const target = new Date(e.target.value).getTime()
                let closest: MessageItem | null = null, minDiff = Infinity
                for (const m of p.messages) {
                  const diff = Math.abs((m.date < 1e11 ? m.date * 1000 : m.date) - target)
                  if (diff < minDiff) { minDiff = diff; closest = m }
                }
                if (closest) {
                  p.onScrollToReply(closest.id)
                  p.onShowToast(`Jumped to ${new Date(closest.date < 1e11 ? closest.date * 1000 : closest.date).toLocaleDateString()}`)
                } else p.onShowToast('No messages found around that date')
              }}
              className="absolute inset-0 opacity-0 cursor-pointer w-full h-full z-10" title="Jump to date"
            />
            <button type="button" className="p-1.5 text-gray-400 hover:text-white rounded-lg hover:bg-white/10 pointer-events-none" title="Jump to date"><Calendar className="w-4 h-4 text-accent-cyan" /></button>
          </div>
          <button type="button" onClick={() => { p.setIsSearchOpen(false); p.setSearchQuery(''); p.setChatSearchResults(null); p.setIsSearchResultsDrawerOpen(false) }} className="p-1 text-gray-400 hover:text-white rounded-lg hover:bg-white/5 cursor-pointer" title="Close Search (Esc)"><X className="w-4 h-4" /></button>
        </div>
      )}

      {p.playingVoiceId !== null && p.playingVoiceMsg && (
        <div className="shrink-0 px-4 py-2.5 bg-dark-850/98 backdrop-blur-xl border-b border-white/10 flex items-center justify-between gap-3 z-20 select-none shadow-md animate-in slide-in-from-top-2 duration-150">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <button type="button" onClick={() => p.onPlayVoice(p.playingVoiceMsg!)} className={`w-8 h-8 rounded-full ${isPlayingAudio ? 'bg-primary-500 hover:bg-primary-400' : 'bg-accent-emerald hover:bg-accent-emerald/80'} text-white flex items-center justify-center shrink-0 shadow-sm cursor-pointer`} title={p.audioPlayerRef.current && !p.audioPlayerRef.current.paused ? 'Pause' : 'Play'}>
              {p.audioPlayerRef.current && !p.audioPlayerRef.current.paused ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
            </button>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between text-[11px] mb-1">
                <div className="flex items-center gap-1.5 truncate">
                  {isPlayingAudio ? <Music className="w-3.5 h-3.5 text-accent-cyan shrink-0" /> : <Mic className="w-3 h-3 text-accent-emerald shrink-0" />}
                  <span className="font-semibold text-white truncate">
                    {p.playingVoiceMsg.mediaTitle ? `${p.playingVoiceMsg.mediaPerformer ? p.playingVoiceMsg.mediaPerformer + ' – ' : ''}${p.playingVoiceMsg.mediaTitle}` : (p.playingVoiceMsg.mediaFileName || p.playingVoiceMsg.senderName || t('voice.voice_message') || 'Voice Message')}
                  </span>
                </div>
                <div className="text-[10px] text-gray-400 font-mono shrink-0 ml-2">
                  <span>{formatDuration(Math.round(p.voiceCurrentTime))}</span><span className="mx-1">/</span><span>{formatDuration(p.playingVoiceMsg.mediaDuration || 0)}</span>
                </div>
              </div>
              <div onClick={(e) => { e.stopPropagation(); const rect = e.currentTarget.getBoundingClientRect(); p.onSeekVoice((rect.width > 0 ? Math.max(0, Math.min(rect.width, e.clientX - rect.left)) / rect.width : 0) * (p.playingVoiceMsg!.mediaDuration || 0)) }} className="relative w-full h-1.5 bg-white/10 hover:h-2 rounded-full cursor-pointer overflow-hidden transition-all">
                <div style={{ width: `${p.playingVoiceMsg.mediaDuration && p.playingVoiceMsg.mediaDuration > 0 ? Math.min(100, (p.voiceCurrentTime / p.playingVoiceMsg.mediaDuration) * 100) : 0}%` }} className="h-full bg-accent-emerald rounded-full" />
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button type="button" onClick={p.onToggleVoiceSpeed} title={t('voice.speed') || 'Playback speed'} className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-gray-300 hover:text-white font-mono text-[10px] font-bold cursor-pointer">{p.voicePlaybackSpeed}x</button>
            <button type="button" onClick={() => p.onScrollToReply(p.playingVoiceMsg!.id)} title="Jump to message" className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 cursor-pointer"><CornerUpLeft className="w-3.5 h-3.5" /></button>
            <button type="button" onClick={p.onStopVoice} title="Stop playback" className="p-1.5 rounded-lg text-gray-400 hover:text-accent-rose hover:bg-white/10 cursor-pointer"><X className="w-3.5 h-3.5" /></button>
          </div>
        </div>
      )}

      {currentPinned && (
        <div
          onClick={() => { p.onScrollToReply(currentPinned.id); if (pinnedList.length > 1) p.setActivePinnedIdx((v) => (v + 1) % pinnedList.length) }}
          className="shrink-0 h-[44px] px-3.5 bg-dark-850/95 border-b border-white/5 flex items-center justify-between gap-3 z-10 select-none hover:bg-dark-800/90 transition-colors cursor-pointer group"
        >
          <div className="flex items-center gap-2.5 min-w-0 flex-1 overflow-hidden">
            <div className="w-[3px] h-6 rounded-full bg-accent-cyan shrink-0 group-hover:scale-y-110 transition-transform" />
            <div className="w-6 h-6 rounded-md bg-accent-cyan/15 text-accent-cyan flex items-center justify-center shrink-0"><Pin className="w-3.5 h-3.5" /></div>
            <div className="min-w-0 flex-1 flex flex-col justify-center overflow-hidden">
              <div className="text-[11px] font-semibold text-accent-cyan flex items-center gap-1.5 leading-tight truncate">
                <span>Pinned Message</span>
                {currentPinned.senderName && <span className="text-[10px] text-gray-400 font-normal truncate">from {currentPinned.senderName}</span>}
                {pinnedList.length > 1 && <span className="text-[9px] font-mono font-medium text-accent-cyan/90 bg-accent-cyan/10 px-1.5 py-0.2 rounded shrink-0">{(p.activePinnedIdx % pinnedList.length) + 1} / {pinnedList.length}</span>}
              </div>
              <div dir={isRTL(snippetText) ? 'rtl' : 'ltr'} className={`text-[11px] text-gray-300/85 truncate leading-tight ${isRTL(snippetText) ? 'font-persian text-right' : 'font-latin text-left'}`} title={snippetText}>{snippetText}</div>
            </div>
          </div>
          {pinnedList.length > 1 && (
            <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
              <button type="button" onClick={p.onOpenPinnedDrawer} className="px-2 py-1 text-[10px] font-medium text-accent-cyan hover:bg-accent-cyan/15 rounded-md flex items-center gap-1 border border-accent-cyan/20 cursor-pointer" title="View all pinned messages"><Layers className="w-3 h-3" /><span>All ({pinnedList.length})</span></button>
              <button type="button" onClick={() => { const nextIdx = (p.activePinnedIdx + 1) % pinnedList.length; p.setActivePinnedIdx(nextIdx); if (pinnedList[nextIdx]) p.onScrollToReply(pinnedList[nextIdx].id) }} className="p-1 rounded text-gray-400 hover:text-white hover:bg-white/10 cursor-pointer" title="Next pinned message"><ChevronRight className="w-3.5 h-3.5" /></button>
            </div>
          )}
        </div>
      )}
    </>
  )
}
