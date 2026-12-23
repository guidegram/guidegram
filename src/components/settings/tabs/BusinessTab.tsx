import React from 'react'
import { Briefcase, Check, Clock, MapPin, MessageSquare } from 'lucide-react'
import { useI18n } from '../../../i18n'
import { useBusinessSettings } from '../hooks/useBusinessSettings'
import { SettingsTabProps } from '../types'
import { BusinessLinksSection } from './BusinessLinksSection'

const BusinessTab: React.FC<SettingsTabProps> = ({ targetAccountId }) => {
  const { t } = useI18n()
  const b = useBusinessSettings(targetAccountId)

  return (
    <div className="space-y-6 animate-in fade-in duration-100">
      <div className="p-4 rounded-2xl bg-gradient-to-r from-primary-900/30 via-primary-800/10 to-transparent border border-primary-500/20 flex items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="text-sm font-bold text-gray-100 flex items-center gap-2">
            <Briefcase className="w-4 h-4 text-primary-400" />
            <span>{t('business.title')}</span>
            <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-primary-500/20 text-primary-300 border border-primary-500/30">
              PRO
            </span>
          </div>
          <div className="text-xs text-gray-400 max-w-xl">{t('business.subtitle')}</div>
        </div>
        {b.isLoadingBusiness && (
          <div className="w-4 h-4 border-2 border-primary-400 border-t-transparent rounded-full animate-spin shrink-0" />
        )}
      </div>

      {b.businessToast && (
        <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2 animate-in fade-in">
          <Check className="w-4 h-4 shrink-0" />
          <span>{b.businessToast}</span>
        </div>
      )}

      {/* Business Intro */}
      <div className="p-4 rounded-2xl bg-dark-800 border border-white/5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs font-bold text-gray-200">{t('business.intro_title')}</div>
            <div className="text-[11px] text-gray-400">{t('business.intro_desc')}</div>
          </div>
          <MessageSquare className="w-4 h-4 text-primary-400" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-3">
            <div>
              <label className="block text-[11px] font-medium text-gray-400 mb-1">{t('business.intro_heading')}</label>
              <input
                type="text"
                value={b.businessIntroTitle}
                onChange={(e) => b.setBusinessIntroTitle(e.target.value)}
                placeholder={t('business.intro_heading_placeholder')}
                className="w-full px-3 py-2 rounded-xl bg-dark-900 border border-white/10 text-xs text-gray-100 placeholder-gray-500 focus:outline-none focus:border-primary-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-gray-400 mb-1">{t('business.intro_text')}</label>
              <textarea
                rows={3}
                value={b.businessIntroDesc}
                onChange={(e) => b.setBusinessIntroDesc(e.target.value)}
                placeholder={t('business.intro_text_placeholder')}
                className="w-full px-3 py-2 rounded-xl bg-dark-900 border border-white/10 text-xs text-gray-100 placeholder-gray-500 focus:outline-none focus:border-primary-500 resize-none"
              />
            </div>
            <button
              type="button"
              onClick={b.handleSaveBusinessIntro}
              className="px-4 py-2 rounded-xl bg-primary-600 hover:bg-primary-500 text-white text-xs font-semibold shadow-sm transition-all cursor-pointer"
            >
              {t('business.save_changes')}
            </button>
          </div>
          <div className="p-3.5 rounded-xl bg-dark-900/80 border border-white/5 flex flex-col justify-center">
            <div className="text-[10px] uppercase font-bold tracking-wider text-gray-400 mb-2">
              {t('business.preview')}
            </div>
            <div className="p-3 rounded-2xl bg-dark-800 border border-white/10 space-y-1.5 shadow-md">
              <div className="text-xs font-bold text-gray-100">
                {b.businessIntroTitle || t('business.intro_heading_placeholder')}
              </div>
              <div className="text-[11px] text-gray-300 leading-relaxed whitespace-pre-wrap">
                {b.businessIntroDesc || t('business.intro_text_placeholder')}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Opening Hours */}
      <div className="p-4 rounded-2xl bg-dark-800 border border-white/5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs font-bold text-gray-200 flex items-center gap-2">
              <span>{t('business.hours_title')}</span>
              {b.businessProfile?.workHours?.openNow && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                  {t('business.hours_open_now')}
                </span>
              )}
            </div>
            <div className="text-[11px] text-gray-400">{t('business.hours_desc')}</div>
          </div>
          <Clock className="w-4 h-4 text-primary-400" />
        </div>
        <div className="flex items-center gap-3">
          <label className="text-[11px] font-medium text-gray-400">{t('business.hours_timezone')}:</label>
          <select
            value={b.businessTimezone}
            onChange={(e) => b.setBusinessTimezone(e.target.value)}
            className="px-2.5 py-1.5 rounded-xl bg-dark-900 border border-white/10 text-xs text-gray-200 focus:outline-none focus:border-primary-500 cursor-pointer"
          >
            <option value="UTC">UTC</option>
            <option value="Asia/Tehran">Asia/Tehran (GMT+3:30)</option>
            <option value="Europe/London">Europe/London (GMT+0)</option>
            <option value="Europe/Berlin">Europe/Berlin (GMT+1)</option>
            <option value="America/New_York">America/New_York (EST)</option>
            <option value="America/Los_Angeles">America/Los_Angeles (PST)</option>
            <option value="Asia/Dubai">Asia/Dubai (GMT+4)</option>
          </select>
        </div>
        <div className="space-y-2">
          {b.businessWeeklyOpen.map((item, idx) => (
            <div
              key={item.day}
              className="flex items-center justify-between p-2.5 rounded-xl bg-dark-900/60 border border-white/5 text-xs"
            >
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={item.enabled}
                  onChange={(e) => {
                    const updated = [...b.businessWeeklyOpen]
                    updated[idx] = { ...updated[idx], enabled: e.target.checked }
                    b.setBusinessWeeklyOpen(updated)
                  }}
                  className="rounded border-white/10 text-primary-600 focus:ring-0 w-3.5 h-3.5 bg-dark-800"
                />
                <span className={`font-medium ${item.enabled ? 'text-gray-100' : 'text-gray-500'}`}>{item.name}</span>
              </label>
              {item.enabled ? (
                <div className="flex items-center gap-2">
                  <input
                    type="time"
                    value={item.start}
                    onChange={(e) => {
                      const updated = [...b.businessWeeklyOpen]
                      updated[idx] = { ...updated[idx], start: e.target.value }
                      b.setBusinessWeeklyOpen(updated)
                    }}
                    className="px-2 py-1 rounded-lg bg-dark-800 border border-white/10 text-[11px] text-gray-200 focus:outline-none"
                  />
                  <span className="text-gray-500 text-[11px]">-</span>
                  <input
                    type="time"
                    value={item.end}
                    onChange={(e) => {
                      const updated = [...b.businessWeeklyOpen]
                      updated[idx] = { ...updated[idx], end: e.target.value }
                      b.setBusinessWeeklyOpen(updated)
                    }}
                    className="px-2 py-1 rounded-lg bg-dark-800 border border-white/10 text-[11px] text-gray-200 focus:outline-none"
                  />
                </div>
              ) : (
                <span className="text-[11px] text-gray-500">{t('business.hours_closed')}</span>
              )}
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={b.handleSaveBusinessHours}
          className="px-4 py-2 rounded-xl bg-primary-600 hover:bg-primary-500 text-white text-xs font-semibold shadow-sm transition-all cursor-pointer"
        >
          {t('business.save_changes')}
        </button>
      </div>

      {/* Location */}
      <div className="p-4 rounded-2xl bg-dark-800 border border-white/5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs font-bold text-gray-200">{t('business.location_title')}</div>
            <div className="text-[11px] text-gray-400">{t('business.location_desc')}</div>
          </div>
          <MapPin className="w-4 h-4 text-primary-400" />
        </div>
        <div className="space-y-3">
          <div>
            <label className="block text-[11px] font-medium text-gray-400 mb-1">{t('business.location_address')}</label>
            <input
              type="text"
              value={b.businessAddress}
              onChange={(e) => b.setBusinessAddress(e.target.value)}
              placeholder={t('business.location_address_placeholder')}
              className="w-full px-3 py-2 rounded-xl bg-dark-900 border border-white/10 text-xs text-gray-100 placeholder-gray-500 focus:outline-none focus:border-primary-500"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-gray-400 mb-1">{t('business.location_lat')}</label>
              <input
                type="number"
                step="any"
                value={b.businessLat ?? ''}
                onChange={(e) => b.setBusinessLat(e.target.value ? parseFloat(e.target.value) : undefined)}
                placeholder="35.6892"
                className="w-full px-3 py-2 rounded-xl bg-dark-900 border border-white/10 text-xs text-gray-100 placeholder-gray-500 focus:outline-none focus:border-primary-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-gray-400 mb-1">{t('business.location_long')}</label>
              <input
                type="number"
                step="any"
                value={b.businessLong ?? ''}
                onChange={(e) => b.setBusinessLong(e.target.value ? parseFloat(e.target.value) : undefined)}
                placeholder="51.3890"
                className="w-full px-3 py-2 rounded-xl bg-dark-900 border border-white/10 text-xs text-gray-100 placeholder-gray-500 focus:outline-none focus:border-primary-500"
              />
            </div>
          </div>
          <button
            type="button"
            onClick={b.handleSaveBusinessLocation}
            className="px-4 py-2 rounded-xl bg-primary-600 hover:bg-primary-500 text-white text-xs font-semibold shadow-sm transition-all cursor-pointer"
          >
            {t('business.save_changes')}
          </button>
        </div>
      </div>

      {/* Chat Links */}
      <BusinessLinksSection
        businessLinks={b.businessLinks}
        newLinkTitle={b.newLinkTitle}
        setNewLinkTitle={b.setNewLinkTitle}
        newLinkMessage={b.newLinkMessage}
        setNewLinkMessage={b.setNewLinkMessage}
        isCreatingLink={b.isCreatingLink}
        copiedLink={b.copiedLink}
        setCopiedLink={b.setCopiedLink}
        onCreateLink={b.handleCreateBusinessLink}
        onEditLink={b.handleEditBusinessLink}
        onDeleteLink={b.handleDeleteBusinessLink}
      />
    </div>
  )
}

export default BusinessTab
