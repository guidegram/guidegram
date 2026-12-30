import React, { useRef, useState } from 'react'
import { Bookmark, CheckCheck, ChevronRight, Clock, Code, ExternalLink, Folder, Hash, Image as ImageIcon, Keyboard, LayoutList, MessageSquare, Moon, Paintbrush, Send, Sparkles, Trash2, Type, Users, Zap } from 'lucide-react'
import { useI18n } from '../../../i18n'
import { SettingsCollapsibleGroup, SettingsRow, SettingsSection, SettingsToggleRow } from '../SettingsPrimitives'
import { MicrophaseRpcPanel } from '../microphase/MicrophaseRpcPanel'
import { CHAT_CORE_SPECS } from '../microphase/specs'
import { ChatStyleMode, SettingsTabProps } from '../types'
import { ChatAppearanceSubModals } from './ChatAppearanceSubModals'

const ChatAppearanceTab: React.FC<SettingsTabProps> = ({ accounts, targetAccountId, draft, updateDraft, onOpenShortcuts }) => {
  const { language } = useI18n()
  const isPersian = language === 'fa'
  const wallpaperInputRef = useRef<HTMLInputElement>(null)

  const [activeTheme, setActiveTheme] = useState<'classic' | 'day' | 'tinted' | 'night'>(() => (localStorage.getItem('guidegram_theme') as any) || 'tinted')
  const [chatStyle, setChatStyle] = useState<ChatStyleMode>(() => draft.chatStyle || (localStorage.getItem('guidegram_chat_style') === 'plain' ? 'plain' : 'bubbles'))
  const [selectedAccentColor, setSelectedAccentColor] = useState<number>(() => Number(localStorage.getItem('guidegram_accent_id') || 8))
  const [selectedNameColor, setSelectedNameColor] = useState<number>(() => Number(localStorage.getItem('guidegram_name_color') || 4))
  const [autoNightMode, setAutoNightMode] = useState('Off')
  const [fontFamily, setFontFamily] = useState(() => localStorage.getItem('guidegram_font_name') || 'Default')
  const [customWallpaper, setCustomWallpaper] = useState(() => localStorage.getItem('guidegram_chat_wallpaper') || '')
  const [adaptiveLayoutWide, setAdaptiveLayoutWide] = useState(true)
  const [chatListQuickAction, setChatListQuickAction] = useState(() => localStorage.getItem('guidegram_quick_action') || 'Change folder')
  const [activeSubModal, setActiveSubModal] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  const showToast = (msg: string) => {
    setToast(msg)
    setTimeout(() => setToast(null), 2400)
  }

  const handleSelectTheme = (theme: 'classic' | 'day' | 'tinted' | 'night') => {
    setActiveTheme(theme)
    localStorage.setItem('guidegram_theme', theme)
    document.documentElement.setAttribute('data-theme', theme)
    showToast(`Theme changed to ${theme}`)
  }

  const handleSelectChatStyle = (mode: ChatStyleMode) => {
    setChatStyle(mode)
    localStorage.setItem('guidegram_chat_style', mode)
    document.documentElement.setAttribute('data-chat-style', mode)
    window.dispatchEvent(new CustomEvent('guidegram:chat-style-changed', { detail: mode }))
    updateDraft({ chatStyle: mode })
    showToast(mode === 'plain' ? (isPersian ? 'نمای ساده (بدون حباب) فعال شد' : 'Plain (bubble-less) chat style enabled') : (isPersian ? 'نمای حبابی فعال شد' : 'Bubble chat style enabled'))
  }

  const handleSelectAccentColor = (id: number, hex: string) => {
    setSelectedAccentColor(id)
    localStorage.setItem('guidegram_accent_id', String(id))
    document.documentElement.style.setProperty('--accent-color', hex)
    showToast('Accent color updated')
  }

  const handleSelectWallpaper = (val: string, name: string) => {
    setCustomWallpaper(val)
    if (val) localStorage.setItem('guidegram_chat_wallpaper', val)
    else localStorage.removeItem('guidegram_chat_wallpaper')
    window.dispatchEvent(new CustomEvent('guidegram:wallpaper-changed', { detail: val }))
    showToast(`Wallpaper set to ${name}`)
  }

  const handleSelectFont = (name: string, css: string) => {
    setFontFamily(name)
    localStorage.setItem('guidegram_font_name', name)
    document.documentElement.style.fontFamily = css || ''
    showToast(`Font changed to ${name}`)
  }

  const handleWallpaperFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') handleSelectWallpaper(reader.result, file.name)
    }
    reader.readAsDataURL(file)
  }

  return (
    <div className="space-y-5 animate-in fade-in duration-100">
      {toast && <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs">{toast}</div>}

      <div className="grid grid-cols-4 gap-2.5">
        {([
          { id: 'classic' as const, label: 'Classic', bg: 'from-[#a2d8a0] to-[#88c586]' },
          { id: 'day' as const, label: 'Day', bg: 'from-[#7ec5f0] to-[#55a7db]' },
          { id: 'tinted' as const, label: 'Tinted', bg: 'from-[#0f2420] to-[#193d35]' },
          { id: 'night' as const, label: 'Night', bg: 'from-[#1c242c] to-[#273441]' },
        ]).map((th) => (
          <button key={th.id} type="button" onClick={() => handleSelectTheme(th.id)} className={`rounded-2xl p-2.5 border transition-all flex flex-col items-center gap-2 cursor-pointer ${activeTheme === th.id ? 'border-[#50a2e9] bg-[#50a2e9]/10 ring-2 ring-[#50a2e9]/40' : 'border-white/5 bg-dark-850 hover:bg-dark-800'}`}>
            <div className={`w-full h-14 rounded-xl bg-gradient-to-b ${th.bg}`} />
            <span className="text-xs font-medium text-gray-300">{th.label}</span>
          </button>
        ))}
      </div>

      <div className="flex items-center justify-between px-2 py-1">
        {[
          { id: 0, bg: 'bg-[#50a2e9]', hex: '#50a2e9' }, { id: 1, bg: 'bg-[#29b6f6]', hex: '#29b6f6' },
          { id: 2, bg: 'bg-[#4caf50]', hex: '#4caf50' }, { id: 3, bg: 'bg-[#e91e63]', hex: '#e91e63' },
          { id: 4, bg: 'bg-[#ff9800]', hex: '#ff9800' }, { id: 5, bg: 'bg-[#9c27b0]', hex: '#9c27b0' },
          { id: 6, bg: 'bg-[#f44336]', hex: '#f44336' }, { id: 7, bg: 'bg-[#607d8b]', hex: '#607d8b' },
          { id: 8, bg: 'bg-[#009688]', hex: '#009688' }, { id: 9, bg: 'bg-gradient-to-tr from-pink-500 via-amber-400 to-cyan-400', hex: '#ec4899' },
        ].map((item) => (
          <button key={item.id} type="button" onClick={() => handleSelectAccentColor(item.id, item.hex)} className={`w-6 h-6 rounded-full ${item.bg} cursor-pointer ${selectedAccentColor === item.id ? 'ring-2 ring-white scale-110' : ''}`} />
        ))}
      </div>

      <div className="space-y-1 pt-2 border-t border-white/5">
        <div className="text-xs font-bold text-accent-cyan px-1 py-1">Theme settings</div>
        <div onClick={() => setActiveSubModal('nameColor')} className="p-2.5 px-3 rounded-xl hover:bg-white/5 flex items-center justify-between cursor-pointer">
          <div className="flex items-center gap-3"><Paintbrush className="w-4 h-4 text-gray-400" /><span className="text-xs text-gray-200">Your name color</span></div>
          <span className="w-3.5 h-3.5 rounded-full bg-cyan-400" />
        </div>
        <div onClick={() => setActiveSubModal('autoNight')} className="p-2.5 px-3 rounded-xl hover:bg-white/5 flex items-center justify-between cursor-pointer">
          <div className="flex items-center gap-3"><Moon className="w-4 h-4 text-gray-400" /><span className="text-xs text-gray-200">Auto-night mode</span></div>
          <span className="text-xs font-medium text-[#50a2e9]">{autoNightMode}</span>
        </div>
        <div onClick={() => setActiveSubModal('fontFamily')} className="p-2.5 px-3 rounded-xl hover:bg-white/5 flex items-center justify-between cursor-pointer">
          <div className="flex items-center gap-3"><Type className="w-4 h-4 text-gray-400" /><span className="text-xs text-gray-200">Font family</span></div>
          <span className="text-xs font-medium text-[#50a2e9]">{fontFamily}</span>
        </div>
      </div>

      <div className="space-y-2 pt-2 border-t border-white/5">
        <div className="text-xs font-bold text-accent-cyan px-1 py-1">Custom themes</div>
        <div className="flex items-center gap-3">
          <div onClick={() => handleSelectTheme('night')} className="w-20 h-20 rounded-2xl bg-dark-850 border border-white/10 flex flex-col items-center justify-center gap-1.5 p-2 text-gray-400 hover:text-white hover:border-white/20 transition-all cursor-pointer group">
            <Paintbrush className="w-5 h-5 text-accent-cyan group-hover:scale-110 transition-transform" />
            <span className="text-[11px] font-medium">Night Dark</span>
          </div>
          <div onClick={() => handleSelectTheme('tinted')} className="w-20 h-20 rounded-2xl bg-dark-850 border border-white/10 flex flex-col items-center justify-center gap-1.5 p-2 text-gray-400 hover:text-white hover:border-white/20 transition-all cursor-pointer group">
            <Paintbrush className="w-5 h-5 text-emerald-400 group-hover:scale-110 transition-transform" />
            <span className="text-[11px] font-medium">Emerald Teal</span>
          </div>
        </div>
      </div>

      <div className="space-y-2 pt-2 border-t border-white/5">
        <div className="text-xs font-bold text-accent-cyan px-1">Chat wallpaper</div>
        <div className="flex items-center gap-4 text-xs">
          <div className="w-14 h-14 rounded-2xl border border-white/10 bg-dark-900 flex items-center justify-center overflow-hidden" style={customWallpaper ? { background: customWallpaper, backgroundSize: 'cover' } : undefined}><ImageIcon className="w-5 h-5 text-white/40" /></div>
          <div className="space-y-1">
            <button type="button" onClick={() => setActiveSubModal('wallpaperGallery')} className="text-[#50a2e9] hover:underline block cursor-pointer">Choose from gallery</button>
            <button type="button" onClick={() => wallpaperInputRef.current?.click()} className="text-[#50a2e9] hover:underline block cursor-pointer">Choose from file</button>
            <input type="file" ref={wallpaperInputRef} onChange={handleWallpaperFile} accept="image/*" className="hidden" />
          </div>
        </div>
        <label className="flex items-center gap-2.5 px-1 py-1 cursor-pointer text-xs text-gray-200">
          <input type="checkbox" checked={adaptiveLayoutWide} onChange={(e) => setAdaptiveLayoutWide(e.target.checked)} className="rounded bg-dark-900 border-white/10 text-primary-500" />
          <span>Adaptive layout for wide screens</span>
        </label>
        <div className="space-y-1 pt-2 border-t border-white/5">
          <div className="text-xs font-bold text-accent-cyan px-1 py-1">Chat list quick action</div>
          <div onClick={() => setActiveSubModal('quickAction')} className="p-2.5 px-3 rounded-xl hover:bg-white/5 flex items-center justify-between cursor-pointer">
            <div className="flex items-center gap-3"><Folder className="w-4 h-4 text-gray-400" /><span className="text-xs text-gray-200">{chatListQuickAction}</span></div>
            <ChevronRight className="w-4 h-4 text-gray-500" />
          </div>
          <div className="px-1 text-[11px] text-gray-500 leading-snug">
            Choose the action you want to perform when you middle-click or swipe on the chat list.
          </div>
        </div>
      </div>

      <SettingsSection title={isPersian ? 'بهینه‌سازی گفتگو' : 'Chat Enhancements'}>
        <SettingsToggleRow title="Show Chat ID" subtitle="Display Chat ID badge in header & list" icon={<Hash className="w-3.5 h-3.5" />} checked={draft.showChatId} onChange={(v) => updateDraft({ showChatId: v })} />
        <SettingsToggleRow title="Show Message ID" subtitle="Show #msgId pill badge on hover" icon={<Code className="w-3.5 h-3.5" />} checked={draft.showMessageId} onChange={(v) => updateDraft({ showMessageId: v })} />
        <SettingsToggleRow title="Message Seconds" subtitle="Format timestamps with seconds (HH:mm:ss)" icon={<Clock className="w-3.5 h-3.5" />} checked={draft.showSeconds} onChange={(v) => updateDraft({ showSeconds: v })} />
        <SettingsToggleRow title="Sender Avatar in Groups" subtitle="Render sender avatar next to group messages" icon={<Users className="w-3.5 h-3.5" />} checked={draft.showSenderAvatar} onChange={(v) => updateDraft({ showSenderAvatar: v })} />
        <SettingsToggleRow title="Quick Forward to Saved" subtitle="1-click direct forward to Saved Messages" icon={<Bookmark className="w-3.5 h-3.5" />} checked={draft.quickForwardToSaved} onChange={(v) => updateDraft({ quickForwardToSaved: v })} />
        <SettingsToggleRow title="Mark All As Read Button" subtitle="Quick action button in tab bar" icon={<CheckCheck className="w-3.5 h-3.5" />} checked={draft.markAllReadEnabled} onChange={(v) => updateDraft({ markAllReadEnabled: v })} />
        <SettingsToggleRow title="Inspect Callback Data" subtitle="Copy callback_data from inline buttons" icon={<Zap className="w-3.5 h-3.5 text-accent-amber" />} checked={draft.copyCallbackData} onChange={(v) => updateDraft({ copyCallbackData: v })} />
        <SettingsToggleRow title="Suppress Link Warning" subtitle="Open external web URLs directly" icon={<ExternalLink className="w-3.5 h-3.5 text-accent-cyan" />} checked={draft.suppressLinkWarning} onChange={(v) => updateDraft({ suppressLinkWarning: v })} />
        <SettingsToggleRow title="Keep Deleted Messages Locally" subtitle="Preserve deleted messages locally" icon={<Trash2 className="w-3.5 h-3.5 text-rose-400" />} checked={draft.keepDeletedMessagesLocally} onChange={(v) => updateDraft({ keepDeletedMessagesLocally: v })} />
        <SettingsToggleRow title="Thanos Dust Particle Deletion" subtitle="Disintegrate deleted messages into dust" icon={<Sparkles className="w-3.5 h-3.5 text-purple-400" />} checked={draft.enableThanosDust} onChange={(v) => updateDraft({ enableThanosDust: v })} />
        <SettingsToggleRow title="Disable Animations" subtitle="Turn off transitions for maximum performance" icon={<Zap className="w-3.5 h-3.5 text-amber-400" />} checked={draft.disableAnimations} onChange={(v) => updateDraft({ disableAnimations: v })} />
        <SettingsToggleRow title="Composer Send Animation" subtitle="Flight micro-animation when sending" icon={<Send className="w-3.5 h-3.5 text-accent-cyan" />} checked={draft.composerSendAnimation} onChange={(v) => updateDraft({ composerSendAnimation: v })} />
      </SettingsSection>

      <SettingsSection title={isPersian ? 'ظاهر پیام‌ها و میانبرها' : 'Appearance & Shortcuts'}>
        <div className="px-3.5 py-2.5 flex items-center justify-between gap-3 border-b border-white/5">
          <div className="flex items-center gap-3 min-w-0">
            <LayoutList className="w-4 h-4 text-accent-cyan shrink-0" />
            <div className="min-w-0">
              <div className="text-[13px] font-medium text-gray-100">{isPersian ? 'سبک نمایش پیام‌ها' : 'Chat Layout Style'}</div>
              <div className="text-[11px] text-gray-400">{isPersian ? 'حبابی استاندارد یا ساده بدون حباب (Plain)' : 'Standard message bubbles or bubble-less Plain view'}</div>
            </div>
          </div>
          <div className="flex items-center gap-1 bg-dark-900/90 p-1 rounded-xl border border-white/10 shrink-0">
            <button
              type="button"
              onClick={() => handleSelectChatStyle('bubbles')}
              className={`px-2.5 py-1 rounded-lg text-[11.5px] font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${chatStyle === 'bubbles' ? 'bg-primary-600 text-white shadow-xs' : 'text-gray-400 hover:text-white'}`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>{isPersian ? 'حبابی' : 'Bubbles'}</span>
            </button>
            <button
              type="button"
              onClick={() => handleSelectChatStyle('plain')}
              className={`px-2.5 py-1 rounded-lg text-[11.5px] font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${chatStyle === 'plain' ? 'bg-primary-600 text-white shadow-xs' : 'text-gray-400 hover:text-white'}`}
            >
              <LayoutList className="w-3.5 h-3.5" />
              <span>{isPersian ? 'ساده (Plain)' : 'Plain'}</span>
            </button>
          </div>
        </div>
        <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3"><Type className="w-4 h-4 text-gray-400" /><span className="text-[13px] font-medium text-gray-100">Message Font Size</span></div>
          <div className="flex items-center gap-1">
            {[12, 13, 14, 15, 16, 18].map((size) => (
              <button key={size} type="button" onClick={() => updateDraft({ chatFontSize: size })} className={`px-2 py-1 rounded-md text-[11.5px] font-medium cursor-pointer ${draft.chatFontSize === size ? 'bg-primary-600 text-white' : 'text-gray-400 hover:text-white'}`}>{size}</button>
            ))}
          </div>
        </div>
        <div className="px-3.5 py-2.5 space-y-1.5">
          <div className="flex items-center justify-between text-[13px]"><span className="font-medium text-gray-100">Bubble Corner Radius</span><span className="font-mono text-[12px] text-primary-400">{draft.bubbleRadius}px</span></div>
          <input type="range" min={4} max={28} step={2} value={draft.bubbleRadius} onChange={(e) => updateDraft({ bubbleRadius: Number(e.target.value) })} className="w-full accent-primary-500 cursor-pointer h-1 bg-dark-900 rounded-lg appearance-none" />
        </div>
        <div className="px-3.5 py-2.5 space-y-1.5">
          <div className="flex items-center justify-between text-[13px]"><span className="font-medium text-gray-100">Bubble Padding</span><span className="font-mono text-[12px] text-primary-400">{draft.bubblePadding}px</span></div>
          <input type="range" min={6} max={20} step={2} value={draft.bubblePadding} onChange={(e) => updateDraft({ bubblePadding: Number(e.target.value) })} className="w-full accent-primary-500 cursor-pointer h-1 bg-dark-900 rounded-lg appearance-none" />
        </div>
        <SettingsRow icon={<Keyboard className="w-4 h-4" />} title="Keyboard Shortcuts" value="View" chevron onClick={onOpenShortcuts} />
      </SettingsSection>

      <SettingsCollapsibleGroup title="Messaging Core Suite (MTProto Layer 232)" subtitle="Invite links, history import, web auth & forum topics" badge="Layer 232" icon={<Sparkles className="w-4 h-4" />}>
        <div className="space-y-3 p-2">
          {CHAT_CORE_SPECS.map((spec) => (
            <MicrophaseRpcPanel key={spec.id} spec={spec} targetAccountId={targetAccountId} />
          ))}
        </div>
      </SettingsCollapsibleGroup>

      <ChatAppearanceSubModals
        activeSubModal={activeSubModal}
        onClose={() => setActiveSubModal(null)}
        firstName={accounts[0]?.firstName || 'Your Name'}
        selectedNameColor={selectedNameColor}
        onSelectNameColor={(id, name) => { setSelectedNameColor(id); localStorage.setItem('guidegram_name_color', String(id)); showToast(`Name color changed to ${name}`) }}
        autoNightMode={autoNightMode}
        onSelectAutoNight={(id, label) => { setAutoNightMode(id); showToast(`Auto-night mode set to ${label}`) }}
        fontFamily={fontFamily}
        onSelectFont={handleSelectFont}
        customWallpaper={customWallpaper}
        onSelectWallpaper={handleSelectWallpaper}
        onPickWallpaperFile={() => wallpaperInputRef.current?.click()}
        chatListQuickAction={chatListQuickAction}
        onSelectQuickAction={(label) => { setChatListQuickAction(label); localStorage.setItem('guidegram_quick_action', label); showToast(`Quick action set to "${label}"`) }}
      />
    </div>
  )
}

export default ChatAppearanceTab
