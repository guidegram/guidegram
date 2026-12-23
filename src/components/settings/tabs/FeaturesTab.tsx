import React, { useEffect, useState } from 'react'
import { Activity, Bot, Clock, Database, EyeOff, History, Megaphone, MessageSquare, ShieldCheck, Sparkles, Trash2, Zap } from 'lucide-react'
import { useI18n } from '../../../i18n'
import { ActivityLogRetentionPeriod } from '../../../types/telegram'
import { SettingsCollapsibleGroup, SettingsSection } from '../SettingsPrimitives'
import { MicrophaseRpcPanel } from '../microphase/MicrophaseRpcPanel'
import {
  BOTS_PAYMENTS_SUITES_SPECS,
  CHANNELS_SUITES_SPECS,
  MESSAGES_SUITES_SPECS,
  UPDATES_HELP_SUITES_SPECS,
} from '../microphase/specs'
import { SettingsTabProps } from '../types'

const FeaturesTab: React.FC<SettingsTabProps> = ({
  targetAccountId,
  draft,
  updateDraft,
  onOpenContactChanges,
  onCloseModal,
}) => {
  const { t, language } = useI18n()
  const isPersian = language === 'fa'
  const [activityStats, setActivityStats] = useState<any>(null)
  const [shieldAuditStats, setShieldAuditStats] = useState<any>(null)
  const [isPurgingData, setIsPurgingData] = useState(false)
  const [purgeToast, setPurgeToast] = useState<string | null>(null)
  const [isPurgingShieldVault, setIsPurgingShieldVault] = useState(false)
  const [shieldVaultToast, setShieldVaultToast] = useState<string | null>(null)

  useEffect(() => {
    if (!targetAccountId) return
    window.guidegram?.getActivityStats?.(targetAccountId).then((st) => { if (st) setActivityStats(st) }).catch(() => {})
    window.guidegram?.getShieldAuditStats?.(targetAccountId).then((st) => { if (st) setShieldAuditStats(st) }).catch(() => {})
  }, [targetAccountId])

  const handlePurgeActivityData = async () => {
    if (!targetAccountId || !window.guidegram?.clearActivityData) return
    setIsPurgingData(true)
    setPurgeToast(null)
    try {
      await window.guidegram.clearActivityData(targetAccountId, 'all')
      setPurgeToast(t('settings.auto_migrated_1'))
      const refreshed = await window.guidegram.getActivityStats?.(targetAccountId)
      if (refreshed) setActivityStats(refreshed)
    } catch { setPurgeToast(t('settings.purge_failed') || 'Failed to purge data') }
    finally { setIsPurgingData(false); setTimeout(() => setPurgeToast(null), 3000) }
  }

  const handlePurgeAllShieldVault = async () => {
    if (!targetAccountId || !window.guidegram?.purgeAllShieldVault) return
    const confirmMsg = isPersian
      ? 'آیا از پاکسازی تمام پیام‌های دیلیت‌شده و تاریخچه‌های ادیت در کل اکانت اطمینان دارید؟'
      : 'Purge all deleted messages and edit histories in the local vault?'
    if (!window.confirm(confirmMsg)) return
    setIsPurgingShieldVault(true)
    try {
      await window.guidegram.purgeAllShieldVault(targetAccountId)
      setShieldVaultToast(isPersian ? 'صندوقچه سپر پاکسازی شد' : 'Shield vault purged')
      const refreshed = await window.guidegram.getShieldAuditStats?.(targetAccountId)
      if (refreshed) setShieldAuditStats(refreshed)
    } finally { setIsPurgingShieldVault(false); setTimeout(() => setShieldVaultToast(null), 3000) }
  }

  const retentionOpts: Array<{ id: ActivityLogRetentionPeriod; label: string }> = [
    { id: '1d', label: t('settings.auto_migrated_8') }, { id: '7d', label: t('settings.auto_migrated_9') },
    { id: '30d', label: t('settings.auto_migrated_10') }, { id: '90d', label: t('settings.auto_migrated_11') },
    { id: '180d', label: t('settings.auto_migrated_12') }, { id: '365d', label: t('settings.auto_migrated_13') },
    { id: 'forever', label: t('settings.auto_migrated_14') },
  ]

  return (
    <div className="space-y-6 animate-in fade-in duration-100">
      <div className="p-4 rounded-2xl bg-gradient-to-r from-accent-cyan/15 via-primary-600/10 to-transparent border border-accent-cyan/25 flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-accent-cyan/20 text-accent-cyan flex items-center justify-center border border-accent-cyan/30"><Sparkles className="w-5 h-5" /></div>
        <div>
          <div className="text-xs font-bold text-gray-100 flex items-center gap-2"><span>{t('settings.features_banner_title')}</span><span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-accent-cyan/20 text-accent-cyan border border-accent-cyan/30">PRO</span></div>
          <p className="text-[11px] text-gray-400 mt-0.5">{t('settings.auto_migrated_3')}</p>
        </div>
      </div>

      {/* GROUP 1: Activity Radar */}
      <div className="p-4 rounded-2xl bg-dark-800 border border-white/5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-bold text-accent-cyan"><Activity className="w-4 h-4" /><span>{t('settings.features_radar_enable')}</span></div>
          <input type="checkbox" checked={draft.activityTrackerEnabled} onChange={(e) => updateDraft({ activityTrackerEnabled: e.target.checked })} className="rounded bg-dark-700 border-white/10 text-accent-cyan cursor-pointer" />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
          {retentionOpts.map((opt) => (
            <button key={opt.id} type="button" onClick={() => updateDraft({ activityRetentionPeriod: opt.id })} className={`px-2.5 py-1.5 rounded-xl text-xs border cursor-pointer ${draft.activityRetentionPeriod === opt.id ? 'bg-accent-cyan/15 border-accent-cyan/40 text-accent-cyan font-bold' : 'bg-dark-900/60 border-white/5 text-gray-300'}`}>{opt.label}</button>
          ))}
        </div>
        <div className="flex items-center justify-between pt-2 border-t border-white/5">
          <span className="text-xs font-semibold text-gray-200 flex items-center gap-1.5"><Database className="w-3.5 h-3.5 text-gray-400" /><span>{t('settings.features_radar_telemetry_title')}</span></span>
          <button type="button" disabled={isPurgingData} onClick={() => void handlePurgeActivityData()} className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-rose-500/10 text-rose-400 border border-rose-500/30 flex items-center gap-1.5 cursor-pointer">
            <Trash2 className="w-3 h-3" /><span>{isPurgingData ? t('settings.auto_migrated_15') : t('settings.auto_migrated_16')}</span>
          </button>
        </div>
        {purgeToast && <div className="p-2 rounded-xl bg-accent-cyan/15 text-accent-cyan text-xs text-center">{purgeToast}</div>}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
          <div className="p-2.5 rounded-xl bg-dark-900/80 border border-white/5"><div className="text-[10px] text-gray-400">{t('settings.features_radar_stat_events')}</div><div className="text-xs font-bold text-accent-cyan font-mono">{activityStats?.totalEvents?.toLocaleString() ?? '0'}</div></div>
          <div className="p-2.5 rounded-xl bg-dark-900/80 border border-white/5"><div className="text-[10px] text-gray-400">{t('settings.features_radar_stat_sessions')}</div><div className="text-xs font-bold text-emerald-400 font-mono">{activityStats?.totalSessions?.toLocaleString() ?? '0'}</div></div>
          <div className="p-2.5 rounded-xl bg-dark-900/80 border border-white/5"><div className="text-[10px] text-gray-400">{t('settings.features_radar_stat_users')}</div><div className="text-xs font-bold text-amber-400 font-mono">{activityStats?.totalUsersTracked?.toLocaleString() ?? '0'}</div></div>
          <div className="p-2.5 rounded-xl bg-dark-900/80 border border-white/5"><div className="text-[10px] text-gray-400">{t('settings.features_radar_stat_disk')}</div><div className="text-xs font-bold text-purple-400 font-mono">{activityStats ? `${(activityStats.dataSizeBytes / 1024).toFixed(1)} KB` : '0 KB'}</div></div>
        </div>
      </div>

      {/* GROUP 2: Contact Changes Auditor */}
      <div className="p-4 rounded-2xl bg-dark-800 border border-white/5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-bold text-primary-400"><History className="w-4 h-4" /><span>{t('settings.features_auditor_header')}</span></div>
          <input type="checkbox" checked={draft.profileChangeAuditorEnabled} onChange={(e) => updateDraft({ profileChangeAuditorEnabled: e.target.checked })} className="rounded bg-dark-700 border-white/10 cursor-pointer" />
        </div>
        <div className="flex items-center justify-between text-xs"><span className="text-gray-300">{t('settings.auto_migrated_18')}</span><input type="checkbox" checked={draft.profileAuditScanOnOnline} onChange={(e) => updateDraft({ profileAuditScanOnOnline: e.target.checked })} /></div>
        <div className="flex items-center justify-between text-xs"><span className="text-gray-300">{t('settings.auditor_only_contacts') || 'Only Audit Saved Phonebook Contacts'}</span><input type="checkbox" checked={draft.profileAuditContactsOnly} onChange={(e) => updateDraft({ profileAuditContactsOnly: e.target.checked })} /></div>
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
          {(['24h', '7d', '30d', '90d', '180d', 'all'] as const).map((r) => (
            <button key={r} type="button" onClick={() => updateDraft({ profileAuditInteractionRange: r })} className={`px-2 py-1 rounded-xl text-xs border cursor-pointer ${draft.profileAuditInteractionRange === r ? 'bg-primary-600/20 border-primary-500/40 text-primary-300 font-bold' : 'bg-dark-900/60 border-white/5 text-gray-300'}`}>{r}</button>
          ))}
        </div>
        <button type="button" onClick={() => { onCloseModal(); onOpenContactChanges?.() }} className="w-full py-2 rounded-xl text-xs font-semibold bg-primary-600/20 text-primary-300 border border-primary-500/30 cursor-pointer">{t('settings.features_auditor_open_btn')}</button>
      </div>

      {/* GROUP 3 & 4: Ghost Mode, Message Shield & Power Toggles */}
      <div className="p-4 rounded-2xl bg-dark-800 border border-white/5 space-y-2.5 text-xs">
        {[
          { k: 'ghostMode' as const, label: t('settings.features_ghost_enable') },
          { k: 'antiFingerprinting' as const, label: t('settings.features_antiban_enable') },
          { k: 'keepDeletedMessagesLocally' as const, label: t('settings.features_shield_keep_deleted') },
          { k: 'enableThanosDust' as const, label: t('settings.features_shield_thanos') },
          { k: 'alwaysDeleteBoth' as const, label: t('settings.features_shield_both_default') },
          { k: 'showChatId' as const, label: t('settings.features_power_chat_id') },
          { k: 'showMessageId' as const, label: t('settings.features_power_msg_id') },
          { k: 'showSeconds' as const, label: t('settings.features_power_seconds') },
        ].map((item) => (
          <label key={item.k} className="flex items-center justify-between py-1 border-b border-white/5 last:border-0 cursor-pointer">
            <span className="text-gray-200 flex items-center gap-2"><EyeOff className="w-3.5 h-3.5 text-amber-400" />{item.label}</span>
            <input type="checkbox" checked={Boolean(draft[item.k])} onChange={(e) => updateDraft({ [item.k]: e.target.checked })} />
          </label>
        ))}
        <div className="pt-2 flex items-center justify-between">
          <span className="text-gray-300 flex items-center gap-1.5"><ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />Shield Vault: {shieldAuditStats?.totalDeleted ?? 0} deleted • {shieldAuditStats?.totalEdits ?? 0} edits</span>
          <button type="button" disabled={isPurgingShieldVault} onClick={() => void handlePurgeAllShieldVault()} className="px-2.5 py-1 rounded-lg bg-rose-500/10 text-rose-400 border border-rose-500/30 cursor-pointer">{isPurgingShieldVault ? 'Purging...' : 'Purge Vault'}</button>
        </div>
        {shieldVaultToast && <div className="p-2 rounded-xl bg-accent-cyan/15 text-accent-cyan text-center">{shieldVaultToast}</div>}
      </div>

      {/* MTProto Layer 232 Power Suites (Microphase 039–097 Declarative Spec Panels) */}
      <SettingsSection title={isPersian ? 'ابزارهای پیشرفته MTProto لایه ۲۳۲' : 'MTProto Layer 232 Power Suites'}>
        <div className="p-2 space-y-2 bg-dark-900/30">
          <SettingsCollapsibleGroup title={isPersian ? 'پیام‌ها، استیکرها و محتوا (فاز ۳۹ تا ۷۰)' : 'Messages, Stickers & Content (32 Suites)'} subtitle={isPersian ? 'مدیریت پیام‌ها، واکنش‌ها، استیکرها، اینوایت‌ها و فکت‌چک' : 'Message editing, reactions, stickers, invites & fact-checks'} badge="32" icon={<MessageSquare className="w-4 h-4" />}>
            <div className="space-y-3">{MESSAGES_SUITES_SPECS.map((s) => <MicrophaseRpcPanel key={s.id} spec={s} targetAccountId={targetAccountId} />)}</div>
          </SettingsCollapsibleGroup>
          <SettingsCollapsibleGroup title={isPersian ? 'آپدیت‌ها، تصاویر، آپلود و راهنما (فاز ۷۱ تا ۷۸)' : 'Updates, Media, Upload & Help (8 Suites)'} subtitle={isPersian ? 'استعلام وضعیت آپدیت، آپلود فایل، تصاویر پروفایل و پیکربندی سرور' : 'Updates state, file uploads, photos & server config'} badge="8" icon={<Clock className="w-4 h-4" />}>
            <div className="space-y-3">{UPDATES_HELP_SUITES_SPECS.map((s) => <MicrophaseRpcPanel key={s.id} spec={s} targetAccountId={targetAccountId} />)}</div>
          </SettingsCollapsibleGroup>
          <SettingsCollapsibleGroup title={isPersian ? 'مدیریت کانال‌ها و سوپرگروه‌ها (فاز ۷۹ تا ۸۷)' : 'Channels & Supergroups Management (9 Suites)'} subtitle={isPersian ? 'ادمین‌ها، محدودیت‌ها، لینک‌های دعوت، آمار و بوست کانال' : 'Admins, bans, invite links, stats & channel boosts'} badge="9" icon={<Megaphone className="w-4 h-4" />}>
            <div className="space-y-3">{CHANNELS_SUITES_SPECS.map((s) => <MicrophaseRpcPanel key={s.id} spec={s} targetAccountId={targetAccountId} />)}</div>
          </SettingsCollapsibleGroup>
          <SettingsCollapsibleGroup title={isPersian ? 'ربات‌ها، پرداخت‌ها و ستاره‌ها (فاز ۸۸ تا ۹۷)' : 'Bots, Payments & Telegram Stars (10 Suites)'} subtitle={isPersian ? 'مدیریت ربات‌ها، مینی‌اپ‌ها، استارز، گیفت‌ها و فاکتورها' : 'Bots, mini apps, stars, gifts & invoices'} badge="10" icon={<Bot className="w-4 h-4" />}>
            <div className="space-y-3">{BOTS_PAYMENTS_SUITES_SPECS.map((s) => <MicrophaseRpcPanel key={s.id} spec={s} targetAccountId={targetAccountId} />)}</div>
          </SettingsCollapsibleGroup>
        </div>
      </SettingsSection>
    </div>
  )
}

export default FeaturesTab
