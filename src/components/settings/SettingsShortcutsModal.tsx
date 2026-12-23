import React from 'react'
import { Keyboard, X } from 'lucide-react'

interface SettingsShortcutsModalProps {
  onClose: () => void
}

export const SettingsShortcutsModal: React.FC<SettingsShortcutsModalProps> = ({ onClose }) => (
  <div className="fixed inset-0 z-[70] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
    <div className="glass-modal w-full max-w-md rounded-2xl border border-white/10 overflow-hidden shadow-2xl p-5 space-y-4">
      <div className="flex items-center justify-between border-b border-white/10 pb-3">
        <div className="flex items-center gap-2 text-sm font-bold text-gray-100">
          <Keyboard className="w-4 h-4 text-primary-400" />
          <span>Keyboard Shortcuts</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 text-gray-400 hover:text-white rounded-lg hover:bg-white/10 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="space-y-2.5 text-xs">
        <div className="flex items-center justify-between p-2 rounded-lg bg-dark-900 border border-white/5">
          <span className="text-gray-300">Search Dialogs &amp; Messages</span>
          <kbd className="px-2 py-0.5 rounded bg-dark-800 border border-white/10 font-mono text-gray-200">Ctrl + K</kbd>
        </div>
        <div className="flex items-center justify-between p-2 rounded-lg bg-dark-900 border border-white/5">
          <span className="text-gray-300">Open Settings</span>
          <kbd className="px-2 py-0.5 rounded bg-dark-800 border border-white/10 font-mono text-gray-200">Ctrl + ,</kbd>
        </div>
        <div className="flex items-center justify-between p-2 rounded-lg bg-dark-900 border border-white/5">
          <span className="text-gray-300">Previous / Next Chat</span>
          <kbd className="px-2 py-0.5 rounded bg-dark-800 border border-white/10 font-mono text-gray-200">Ctrl + ↑ / ↓</kbd>
        </div>
        <div className="flex items-center justify-between p-2 rounded-lg bg-dark-900 border border-white/5">
          <span className="text-gray-300">Escape Active Modal / Clear Input</span>
          <kbd className="px-2 py-0.5 rounded bg-dark-800 border border-white/10 font-mono text-gray-200">Esc</kbd>
        </div>
      </div>
      <div className="pt-2 flex justify-end">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-1.5 rounded-lg text-xs font-bold bg-primary-600 hover:bg-primary-500 text-white cursor-pointer"
        >
          Done
        </button>
      </div>
    </div>
  </div>
)
