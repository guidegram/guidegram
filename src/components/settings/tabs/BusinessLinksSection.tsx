import React from 'react'
import { Copy, Edit3, Link2, Plus, Trash2 } from 'lucide-react'
import { useI18n } from '../../../i18n'
import { copyTextToClipboard } from '../../../utils/clipboard'
import { BusinessChatLink } from '../../../types/telegram'

interface BusinessLinksSectionProps {
  businessLinks: BusinessChatLink[]
  newLinkTitle: string
  setNewLinkTitle: (v: string) => void
  newLinkMessage: string
  setNewLinkMessage: (v: string) => void
  isCreatingLink: boolean
  copiedLink: string | null
  setCopiedLink: (v: string | null) => void
  onCreateLink: () => void
  onEditLink: (slug: string) => void
  onDeleteLink: (slug: string) => void
}

export const BusinessLinksSection: React.FC<BusinessLinksSectionProps> = ({
  businessLinks,
  newLinkTitle,
  setNewLinkTitle,
  newLinkMessage,
  setNewLinkMessage,
  isCreatingLink,
  copiedLink,
  setCopiedLink,
  onCreateLink,
  onEditLink,
  onDeleteLink,
}) => {
  const { t } = useI18n()

  return (
    <div className="p-4 rounded-2xl bg-dark-800 border border-white/5 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-xs font-bold text-gray-200">{t('business.links_title')}</div>
          <div className="text-[11px] text-gray-400">{t('business.links_desc')}</div>
        </div>
        <Link2 className="w-4 h-4 text-primary-400" />
      </div>
      <div className="p-3.5 rounded-xl bg-dark-900/60 border border-white/5 space-y-3">
        <div className="text-xs font-semibold text-gray-300 flex items-center gap-1.5">
          <Plus className="w-3.5 h-3.5 text-primary-400" />
          <span>{t('business.create_link')}</span>
        </div>
        <div className="space-y-2">
          <input
            type="text"
            value={newLinkTitle}
            onChange={(e) => setNewLinkTitle(e.target.value)}
            placeholder={t('business.link_title_placeholder')}
            className="w-full px-3 py-1.5 rounded-xl bg-dark-800 border border-white/10 text-xs text-gray-100 placeholder-gray-500 focus:outline-none focus:border-primary-500"
          />
          <textarea
            rows={2}
            value={newLinkMessage}
            onChange={(e) => setNewLinkMessage(e.target.value)}
            placeholder={t('business.link_msg_placeholder')}
            className="w-full px-3 py-1.5 rounded-xl bg-dark-800 border border-white/10 text-xs text-gray-100 placeholder-gray-500 focus:outline-none focus:border-primary-500 resize-none"
          />
        </div>
        <button
          type="button"
          disabled={isCreatingLink || !newLinkMessage.trim()}
          onClick={onCreateLink}
          className="px-3.5 py-1.5 rounded-xl bg-primary-600 hover:bg-primary-500 disabled:opacity-50 text-white text-xs font-semibold shadow-sm transition-all cursor-pointer flex items-center gap-1.5"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{t('business.create_link')}</span>
        </button>
      </div>
      <div className="space-y-2.5">
        {businessLinks.length === 0 ? (
          <div className="p-4 text-center text-xs text-gray-500 font-medium">{t('business.no_links')}</div>
        ) : (
          businessLinks.map((bl, idx) => (
            <div key={bl.slug || idx} className="p-3 rounded-xl bg-dark-900 border border-white/5 flex items-center justify-between gap-3 text-xs">
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-gray-100 truncate">{bl.title || bl.link}</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] bg-white/5 text-gray-400 font-mono">
                    {bl.views} {t('business.views')}
                  </span>
                </div>
                <div className="text-[11px] text-primary-400 font-mono select-all">{bl.link}</div>
                {bl.message && <div className="text-[11px] text-gray-400 line-clamp-1 italic">"{bl.message}"</div>}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    copyTextToClipboard(bl.link)
                    setCopiedLink(bl.slug || bl.link)
                    setTimeout(() => setCopiedLink(null), 2000)
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-dark-800 hover:bg-dark-750 text-gray-300 hover:text-white border border-white/10 transition-colors cursor-pointer flex items-center gap-1 text-[11px]"
                >
                  <Copy className="w-3 h-3" />
                  <span>{copiedLink === (bl.slug || bl.link) ? t('business.copied') : t('business.copy_link')}</span>
                </button>
                {bl.slug && (
                  <>
                    <button
                      type="button"
                      onClick={() => onEditLink(bl.slug!)}
                      className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-primary-400 transition-colors cursor-pointer"
                      title="Edit Link Message & Title"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteLink(bl.slug!)}
                      className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 transition-colors cursor-pointer"
                      title={t('business.delete_link')}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
