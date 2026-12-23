import React from 'react'
import { Check, Folder, Image as ImageIcon, Moon, Paintbrush, Type, X } from 'lucide-react'

interface ChatAppearanceSubModalsProps {
  activeSubModal: string | null
  onClose: () => void
  firstName: string
  selectedNameColor: number
  onSelectNameColor: (id: number, name: string) => void
  autoNightMode: string
  onSelectAutoNight: (id: string, label: string) => void
  fontFamily: string
  onSelectFont: (name: string, css: string) => void
  customWallpaper: string
  onSelectWallpaper: (bg: string, name: string) => void
  onPickWallpaperFile: () => void
  chatListQuickAction: string
  onSelectQuickAction: (label: string) => void
}

export const ChatAppearanceSubModals: React.FC<ChatAppearanceSubModalsProps> = ({
  activeSubModal,
  onClose,
  firstName,
  selectedNameColor,
  onSelectNameColor,
  autoNightMode,
  onSelectAutoNight,
  fontFamily,
  onSelectFont,
  customWallpaper,
  onSelectWallpaper,
  onPickWallpaperFile,
  chatListQuickAction,
  onSelectQuickAction,
}) => {
  if (!activeSubModal) return null

  return (
    <div className="fixed inset-0 z-[60] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      {activeSubModal === 'nameColor' && (
        <div className="w-full max-w-sm bg-dark-850 rounded-2xl border border-white/10 shadow-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-gray-100"><Paintbrush className="w-4 h-4 text-accent-cyan" /><span>Your Name Color</span></div>
            <button type="button" onClick={onClose} className="p-1 rounded-lg text-gray-400 hover:text-white cursor-pointer"><X className="w-4 h-4" /></button>
          </div>
          <div className="p-3.5 rounded-2xl bg-dark-900 border border-white/10 space-y-2">
            <div className="text-[11px] text-gray-400 font-medium">Preview</div>
            <div className="p-3 rounded-2xl bg-dark-800 border border-white/5 space-y-1">
              <div className={`text-xs font-bold ${(['text-red-400', 'text-orange-400', 'text-purple-400', 'text-emerald-400', 'text-cyan-400', 'text-blue-400', 'text-pink-400'])[selectedNameColor] || 'text-cyan-400'}`}>{firstName || 'Your Name'}</div>
              <div className="text-xs text-gray-300">This is how your name appears in group replies and quotes.</div>
            </div>
          </div>
          <div className="grid grid-cols-7 gap-2">
            {[
              { id: 0, bg: 'bg-red-500', name: 'Red' },
              { id: 1, bg: 'bg-orange-500', name: 'Orange' },
              { id: 2, bg: 'bg-purple-500', name: 'Violet' },
              { id: 3, bg: 'bg-emerald-500', name: 'Green' },
              { id: 4, bg: 'bg-cyan-500', name: 'Cyan' },
              { id: 5, bg: 'bg-blue-500', name: 'Blue' },
              { id: 6, bg: 'bg-pink-500', name: 'Pink' },
            ].map((c) => (
              <button key={c.id} type="button" onClick={() => onSelectNameColor(c.id, c.name)} className={`h-9 rounded-xl ${c.bg} flex items-center justify-center cursor-pointer ${selectedNameColor === c.id ? 'ring-2 ring-white scale-110' : ''}`}>
                {selectedNameColor === c.id && <Check className="w-3.5 h-3.5 text-white" />}
              </button>
            ))}
          </div>
          <div className="flex justify-end"><button type="button" onClick={onClose} className="px-4 py-1.5 rounded-xl text-xs font-semibold bg-primary-600 text-white cursor-pointer">Apply</button></div>
        </div>
      )}

      {activeSubModal === 'autoNight' && (
        <div className="w-full max-w-sm bg-dark-850 rounded-2xl border border-white/10 shadow-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-gray-100"><Moon className="w-4 h-4 text-accent-cyan" /><span>Auto-Night Mode</span></div>
            <button type="button" onClick={onClose} className="p-1 rounded-lg text-gray-400 hover:text-white cursor-pointer"><X className="w-4 h-4" /></button>
          </div>
          <div className="space-y-1.5">
            {[
              { id: 'Off', label: 'Disabled (Off)', desc: 'Keep current theme at all times' },
              { id: 'System', label: 'Match System', desc: 'Sync with Windows dark/light mode' },
              { id: 'Scheduled', label: 'Scheduled', desc: 'Switch at sunset and sunrise' },
              { id: 'Adaptive', label: 'Adaptive', desc: 'Switch based on screen brightness' },
            ].map((opt) => (
              <div key={opt.id} onClick={() => { onSelectAutoNight(opt.id, opt.label); onClose() }} className={`p-3 rounded-xl border flex items-center justify-between cursor-pointer ${autoNightMode === opt.id ? 'bg-primary-600/15 border-primary-500/30 text-white' : 'bg-dark-900 border-white/5 text-gray-300'}`}>
                <div><div className="text-xs font-semibold">{opt.label}</div><div className="text-[11px] text-gray-400">{opt.desc}</div></div>
                {autoNightMode === opt.id && <Check className="w-4 h-4 text-primary-400" />}
              </div>
            ))}
          </div>
        </div>
      )}

      {activeSubModal === 'fontFamily' && (
        <div className="w-full max-w-sm bg-dark-850 rounded-2xl border border-white/10 shadow-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-gray-100"><Type className="w-4 h-4 text-accent-cyan" /><span>Font Family</span></div>
            <button type="button" onClick={onClose} className="p-1 rounded-lg text-gray-400 hover:text-white cursor-pointer"><X className="w-4 h-4" /></button>
          </div>
          <div className="space-y-1.5 max-h-56 overflow-y-auto">
            {[
              { name: 'Default', css: '', desc: 'Open Sans & Vazirmatn System' },
              { name: 'Vazirmatn', css: "'Vazirmatn', sans-serif", desc: 'Optimized for Persian & Multilingual typography' },
              { name: 'Inter', css: "'Inter', sans-serif", desc: 'Modern Minimalist Sans' },
              { name: 'Roboto', css: "'Roboto', sans-serif", desc: 'Google Clean & Crisp' },
              { name: 'Segoe UI', css: "'Segoe UI', sans-serif", desc: 'Windows Fluent Native' },
              { name: 'Fira Code', css: "'Fira Code', monospace", desc: 'Monospace Developer Font' },
            ].map((f) => (
              <div key={f.name} onClick={() => { onSelectFont(f.name, f.css); onClose() }} className={`p-3 rounded-xl border flex items-center justify-between cursor-pointer ${fontFamily === f.name ? 'bg-primary-600/15 border-primary-500/30 text-white' : 'bg-dark-900 border-white/5 text-gray-300'}`}>
                <div><div className="text-xs font-semibold">{f.name}</div><div className="text-[11px] text-gray-400">{f.desc}</div></div>
                {fontFamily === f.name && <Check className="w-4 h-4 text-primary-400" />}
              </div>
            ))}
          </div>
        </div>
      )}

      {activeSubModal === 'wallpaperGallery' && (
        <div className="w-full max-w-lg bg-dark-850 rounded-2xl border border-white/10 shadow-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-gray-100"><ImageIcon className="w-4 h-4 text-accent-cyan" /><span>Chat Wallpaper Gallery</span></div>
            <button type="button" onClick={onClose} className="p-1 rounded-lg text-gray-400 hover:text-white cursor-pointer"><X className="w-4 h-4" /></button>
          </div>
          <div className="grid grid-cols-4 gap-2.5">
            {[
              { id: 'default', name: 'Default Dark', bg: 'radial-gradient(ellipse at top, #182533, #0f141c)' },
              { id: 'space', name: 'Cosmic Nebula', bg: 'radial-gradient(circle at 20% 20%, #201a3c 0%, #0c0d18 50%, #05050a 100%)' },
              { id: 'emerald', name: 'Emerald Matrix', bg: 'linear-gradient(135deg, #092019 0%, #04100c 100%)' },
              { id: 'midnight', name: 'Midnight Navy', bg: 'linear-gradient(to bottom, #111e33, #0a0f1d)' },
              { id: 'sunset', name: 'Deep Sunset', bg: 'linear-gradient(135deg, #2b1322 0%, #150918 100%)' },
              { id: 'obsidian', name: 'Obsidian Minimal', bg: 'linear-gradient(to bottom, #18191d, #0d0e10)' },
              { id: 'amoled', name: 'AMOLED Pitch', bg: '#000000' },
              { id: 'cyber', name: 'Cyber Teal', bg: 'radial-gradient(circle at 80% 80%, #082d33 0%, #041216 100%)' },
            ].map((wp) => (
              <div key={wp.id} onClick={() => onSelectWallpaper(wp.id === 'default' ? '' : wp.bg, wp.name)} className={`h-24 rounded-2xl border flex items-end p-2 cursor-pointer ${customWallpaper === wp.bg || (!customWallpaper && wp.id === 'default') ? 'border-primary-400 ring-2 ring-primary-500/40' : 'border-white/10'}`} style={{ background: wp.bg }}>
                <span className="text-[10px] font-semibold text-white/90 bg-black/40 px-1.5 py-0.5 rounded-md truncate w-full text-center">{wp.name}</span>
              </div>
            ))}
          </div>
          <div className="flex justify-between items-center pt-2 border-t border-white/5">
            <button type="button" onClick={onPickWallpaperFile} className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-white/5 text-primary-400 cursor-pointer">Choose from PC...</button>
            <button type="button" onClick={onClose} className="px-4 py-1.5 rounded-xl text-xs font-semibold bg-primary-600 text-white cursor-pointer">Done</button>
          </div>
        </div>
      )}

      {activeSubModal === 'quickAction' && (
        <div className="w-full max-w-sm bg-dark-850 rounded-2xl border border-white/10 shadow-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-gray-100"><Folder className="w-4 h-4 text-accent-cyan" /><span>Chat List Quick Action</span></div>
            <button type="button" onClick={onClose} className="p-1 rounded-lg text-gray-400 hover:text-white cursor-pointer"><X className="w-4 h-4" /></button>
          </div>
          <div className="space-y-1.5">
            {['Change folder', 'Mark as read / unread', 'Pin / Unpin chat', 'Mute / Unmute notifications', 'Archive chat'].map((label) => (
              <div key={label} onClick={() => { onSelectQuickAction(label); onClose() }} className={`p-3 rounded-xl border flex items-center justify-between cursor-pointer ${chatListQuickAction === label ? 'bg-primary-600/15 border-primary-500/30 text-white' : 'bg-dark-900 border-white/5 text-gray-300'}`}>
                <span className="text-xs font-semibold">{label}</span>
                {chatListQuickAction === label && <Check className="w-4 h-4 text-primary-400" />}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
