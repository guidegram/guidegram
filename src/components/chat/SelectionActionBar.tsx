import React from 'react'
import { Bookmark, Copy, Forward, Trash2, X } from 'lucide-react'
import { useI18n } from '../../i18n'

interface SelectionActionBarProps {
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
}

export const SelectionActionBar: React.FC<SelectionActionBarProps> = ({
  selectedCount, quickForwardToSaved, canDeleteSelected, hasDeleteHandler, hasQuickForwardHandler,
  onClearSelection, onSelectAll, onBatchCopyText, onBatchSaveToSaved, onBatchForward, onBatchDelete,
}) => {
  const { t, formatNumber: formatLocalizedNumber } = useI18n()

  return (
    <div className="p-3 bg-dark-900/98 backdrop-blur-xl border-t border-white/10 shadow-2xl animate-in fade-in slide-in-from-bottom-2 duration-150">
      <div className="flex items-center justify-between gap-3 max-w-4xl mx-auto flex-wrap sm:flex-nowrap">
        <div className="flex items-center gap-2">
          <button type="button" onClick={onClearSelection} title={t('chat.clear_selection') || 'Clear selection (Esc)'} className="p-2 rounded-xl text-gray-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"><X className="w-4 h-4" /></button>
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-primary-400 animate-pulse" />
            <span className="text-sm font-bold text-gray-100">
              {selectedCount === 1
                ? (t('chat.one_message_selected') || '1 message selected')
                : (t('chat.messages_selected', { count: formatLocalizedNumber(selectedCount) }) || `${selectedCount} messages selected`)}
            </span>
          </div>
          <button type="button" onClick={onSelectAll} className="text-xs text-primary-400 hover:text-primary-300 hover:underline cursor-pointer px-2 py-1 rounded-lg hover:bg-primary-500/10 ml-2">{t('chat.select_all') || 'Select All'}</button>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button type="button" onClick={onBatchCopyText} title={t('chat.copy_selected_text') || 'Copy Selected Text'} className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-dark-800 hover:bg-dark-750 text-gray-200 hover:text-white border border-white/10 cursor-pointer text-xs font-semibold shadow-xs">
            <Copy className="w-3.5 h-3.5 text-accent-cyan" /><span className="hidden sm:inline">{t('chat.copy_selected_text') || 'Copy Text'}</span>
          </button>
          {quickForwardToSaved && hasQuickForwardHandler && (
            <button type="button" onClick={onBatchSaveToSaved} title={t('chat.save_selected') || 'Save to Saved Messages'} className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-dark-800 hover:bg-dark-750 text-gray-200 hover:text-white border border-white/10 cursor-pointer text-xs font-semibold shadow-xs">
              <Bookmark className="w-3.5 h-3.5 text-accent-cyan" /><span className="hidden sm:inline">{t('chat.save_selected') || 'Save to Saved'}</span>
            </button>
          )}
          <button type="button" onClick={onBatchForward} title={t('chat.forward_selected') || 'Forward Selected'} className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary-600 hover:bg-primary-500 text-white cursor-pointer text-xs font-semibold shadow-md shadow-primary-600/30">
            <Forward className="w-3.5 h-3.5" /><span>{t('chat.forward_selected') || 'Forward'}</span>
          </button>
          {hasDeleteHandler && canDeleteSelected && (
            <button type="button" onClick={onBatchDelete} title={t('chat.delete_selected') || 'Delete Selected'} className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-accent-rose/15 hover:bg-accent-rose/25 text-accent-rose border border-accent-rose/30 cursor-pointer text-xs font-semibold">
              <Trash2 className="w-3.5 h-3.5" /><span>{t('chat.delete_selected') || 'Delete'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
