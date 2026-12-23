import React, { useEffect, useState } from 'react'
import { Bell, Check, CheckCheck, CornerDownLeft, Laptop, Lock, Megaphone, Music, Plus, RefreshCw, Smartphone, Sparkles, Trash2, User, UserPlus, Users, Volume2 } from 'lucide-react'
import { useI18n } from '../../../i18n'
import { AVAILABLE_NOTIFICATION_TONES, playNotificationSound } from '../../../utils/soundEffects'
import { SavedRingtoneItem } from '../../../types/telegram'
import { SettingsSection, SettingsToggleRow } from '../SettingsPrimitives'
import { SettingsTabProps } from '../types'

const NotificationsTab: React.FC<SettingsTabProps> = ({ accounts, targetAccountId, draft, updateDraft }) => {
  const { t, language } = useI18n()
  const isPersian = language === 'fa'

  const [savedRingtones, setSavedRingtones] = useState<SavedRingtoneItem[]>([])
  const [isLoadingRingtones, setIsLoadingRingtones] = useState(false)
  const [isUploadingRingtone, setIsUploadingRingtone] = useState(false)
  const [contactSignUpNotif, setContactSignUpNotif] = useState(true)
  const [reactionsNotifySettings, setReactionsNotifySettings] = useState<any>(null)
  const [isLoadingReactionsNotify, setIsLoadingReactionsNotify] = useState(false)
  const [savedMusicCount, setSavedMusicCount] = useState<number | null>(null)

  useEffect(() => {
    if (!targetAccountId) return
    if (window.guidegram?.getReactionsNotifySettings) {
      setIsLoadingReactionsNotify(true)
      window.guidegram.getReactionsNotifySettings(targetAccountId)
        .then((res: any) => { if (res) setReactionsNotifySettings(res) })
        .catch(() => {})
        .finally(() => setIsLoadingReactionsNotify(false))
    }
    if (window.guidegram?.getSavedMusicIds) {
      window.guidegram.getSavedMusicIds(targetAccountId)
        .then((ids: any) => { if (Array.isArray(ids)) setSavedMusicCount(ids.length) })
        .catch(() => {})
    }
  }, [targetAccountId])

  const syncRingtones = async () => {
    const accId = accounts[0]?.id || targetAccountId
    if (!accId || !window.guidegram?.getSavedRingtones) return
    try {
      setIsLoadingRingtones(true)
      const res = await window.guidegram.getSavedRingtones(accId)
      if (Array.isArray(res?.ringtones)) setSavedRingtones(res.ringtones)
    } catch {}
    finally { setIsLoadingRingtones(false) }
  }

  const uploadRingtone = async () => {
    const accId = accounts[0]?.id || targetAccountId
    if (!accId || !window.guidegram?.openFileDialog || !window.guidegram?.uploadRingtone) return
    try {
      setIsUploadingRingtone(true)
      const fileRes = await window.guidegram.openFileDialog({ type: 'audio', title: 'Select Notification Sound Tone', filters: [{ name: 'Audio Files', extensions: ['mp3', 'ogg', 'wav', 'm4a'] }] })
      if (!fileRes?.canceled && fileRes?.filePaths?.[0]) {
        await window.guidegram.uploadRingtone(accId, fileRes.filePaths[0])
        await syncRingtones()
      }
    } catch {}
    finally { setIsUploadingRingtone(false) }
  }

  return (
    <div className="space-y-4 animate-in fade-in duration-100">
      <div className="text-xs font-bold text-gray-200 flex items-center gap-2">
        <Bell className="w-4 h-4 text-primary-400" /><span>{t('settings.notifications')}</span>
      </div>

      <div className="p-3.5 rounded-2xl bg-gradient-to-r from-primary-950/40 via-dark-800 to-accent-cyan/10 border border-primary-500/20 flex items-center justify-between gap-3 shadow-sm">
        <div>
          <div className="text-xs font-bold text-gray-100 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-primary-400" />
            <span>{t('settings.hud_engine_title') || 'Guidegram Native Notification Engine (Pro HUD)'}</span>
          </div>
          <div className="text-[11px] text-gray-400 mt-0.5">{t('settings.hud_engine_desc') || 'Live floating notification preview with inline quick reply and Android gestures'}</div>
        </div>
        <button type="button" onClick={() => window.dispatchEvent(new CustomEvent('guidegram:test-notification'))} className="px-3 py-1.5 rounded-xl bg-primary-600 hover:bg-primary-500 text-white text-xs font-semibold shadow-md transition-all flex items-center gap-1.5 shrink-0 cursor-pointer">
          <Bell className="w-3.5 h-3.5" /><span>{t('settings.hud_test_btn') || 'Test Notification'}</span>
        </button>
      </div>

      <SettingsSection title={isPersian ? 'تنظیمات اعلان' : 'Notifications'}>
        <SettingsToggleRow title={t('settings.hud_enable_title') || 'Floating Notifications (HUD)'} subtitle={t('settings.hud_enable_desc') || 'Display smooth floating notification cards in screen corner'} icon={<Bell className="w-3.5 h-3.5 text-primary-400" />} checked={draft.notificationsEnabled} onChange={(v) => updateDraft({ notificationsEnabled: v })} />
        <SettingsToggleRow title={t('settings.hud_sound_title') || 'Sound Effects'} subtitle={t('settings.hud_sound_desc') || 'Play audio tone for incoming messages via WebAudio'} icon={<Volume2 className="w-3.5 h-3.5 text-accent-cyan" />} checked={draft.soundEnabled} onChange={(v) => updateDraft({ soundEnabled: v })} />
        <SettingsToggleRow title={t('settings.hud_haptic_title') || 'Haptic Feedback & Vibration'} subtitle={t('settings.hud_haptic_desc') || 'Tactile vibration pattern for touchscreens and mobile'} icon={<Smartphone className="w-3.5 h-3.5 text-emerald-400" />} checked={draft.notificationVibrate} onChange={(v) => updateDraft({ notificationVibrate: v })} />
        <SettingsToggleRow title={t('settings.hud_taskbar_title') || 'Taskbar Flash'} subtitle={t('settings.hud_taskbar_desc') || 'Flash app icon in taskbar when message is received'} icon={<Laptop className="w-3.5 h-3.5 text-amber-400" />} checked={draft.notificationFlashTaskbar} onChange={(v) => updateDraft({ notificationFlashTaskbar: v })} />
      </SettingsSection>

      <div className="p-3.5 rounded-2xl bg-dark-800 border border-white/5 space-y-3">
        <div className="text-xs font-bold text-gray-200">{t('settings.hud_scopes_title') || 'Notification Scopes'}</div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {([
            { key: 'notificationPrivateChats' as const, label: t('settings.hud_scope_private') || 'Private Chats', Icon: User },
            { key: 'notificationGroups' as const, label: t('settings.hud_scope_groups') || 'Groups', Icon: Users },
            { key: 'notificationChannels' as const, label: t('settings.hud_scope_channels') || 'Channels', Icon: Megaphone },
          ]).map(({ key, label, Icon }) => (
            <button key={key} type="button" onClick={() => updateDraft({ [key]: !draft[key] })} className={`p-2.5 rounded-xl text-left transition-all border flex items-center justify-between cursor-pointer ${draft[key] ? 'bg-primary-600/20 text-primary-300 border-primary-500/40 shadow-sm' : 'bg-dark-900/60 text-gray-400 border-white/5 hover:border-white/10'}`}>
              <div className="flex items-center gap-2"><Icon className="w-3.5 h-3.5" /><span className="text-xs font-semibold">{label}</span></div>
              {draft[key] && <Check className="w-3.5 h-3.5 text-primary-400" />}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <SettingsToggleRow title={t('settings.hud_inline_reply_title') || 'Inline Quick Reply'} subtitle={t('settings.hud_inline_reply_desc') || 'Send reply directly from the notification card'} icon={<CornerDownLeft className="w-3.5 h-3.5 text-primary-400" />} checked={draft.notificationQuickReply} onChange={(v) => updateDraft({ notificationQuickReply: v })} />
        <SettingsToggleRow title={t('settings.hud_digest_title') || 'Anti-Spam Digest'} subtitle={t('settings.hud_digest_desc') || 'Group consecutive messages from same chat into one card'} icon={<CheckCheck className="w-3.5 h-3.5 text-cyan-400" />} checked={draft.notificationBatching} onChange={(v) => updateDraft({ notificationBatching: v })} />
      </div>

      <div className="p-3.5 rounded-2xl bg-dark-800 border border-white/5 space-y-3">
        <div className="text-xs font-bold text-gray-200">{t('settings.hud_position_title') || 'Screen Position'}</div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {([
            { id: 'bottom-right' as const, label: t('settings.hud_pos_br') || 'Bottom-Right' },
            { id: 'top-right' as const, label: t('settings.hud_pos_tr') || 'Top-Right' },
            { id: 'bottom-left' as const, label: t('settings.hud_pos_bl') || 'Bottom-Left' },
            { id: 'top-left' as const, label: t('settings.hud_pos_tl') || 'Top-Left' },
          ]).map((pos) => (
            <button key={pos.id} type="button" onClick={() => updateDraft({ notificationPosition: pos.id })} className={`p-2 rounded-xl text-center text-xs font-medium transition-all border cursor-pointer ${draft.notificationPosition === pos.id ? 'bg-primary-600/20 text-primary-300 border-primary-500/40 shadow-sm' : 'bg-dark-900/60 text-gray-400 hover:text-gray-200 border-white/5'}`}>
              {pos.label}
            </button>
          ))}
        </div>
        <div className="pt-2 border-t border-white/5 flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-gray-200">{t('settings.hud_max_cards') || 'Maximum Concurrent Cards'}</div>
            <div className="text-[11px] text-gray-400">{t('settings.notif_stack_desc')}</div>
          </div>
          <div className="flex items-center gap-1.5">
            {[1, 2, 3, 4, 5].map((num) => (
              <button key={num} type="button" onClick={() => updateDraft({ notificationMaxStack: num })} className={`w-7 h-7 rounded-xl text-xs font-bold transition-all border flex items-center justify-center cursor-pointer ${draft.notificationMaxStack === num ? 'bg-primary-600 text-white border-primary-500 shadow-md' : 'bg-dark-900 text-gray-400 border-white/5'}`}>
                {num}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="p-3.5 rounded-2xl bg-dark-800 border border-white/5 space-y-3">
        <div className="text-xs font-bold text-gray-200 flex items-center gap-1.5"><Lock className="w-3.5 h-3.5 text-accent-cyan" /><span>{t('settings.notif_privacy_title')}</span></div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {([
            { id: 'full' as const, label: t('settings.notif_privacy_full'), desc: t('settings.notif_privacy_full_desc') },
            { id: 'hide-text' as const, label: t('settings.notif_privacy_hidetext'), desc: t('settings.notif_privacy_hidetext_desc') },
            { id: 'hide-all' as const, label: t('settings.notif_privacy_hideall'), desc: t('settings.notif_privacy_hideall_desc') },
          ]).map((mode) => (
            <button key={mode.id} type="button" onClick={() => updateDraft({ notificationPrivacyMode: mode.id })} className={`p-2.5 rounded-xl text-left transition-all border flex flex-col gap-0.5 cursor-pointer ${draft.notificationPrivacyMode === mode.id ? 'bg-primary-600/20 text-primary-300 border-primary-500/40 shadow-sm' : 'bg-dark-900/60 text-gray-400 border-white/5'}`}>
              <div className="text-xs font-semibold flex items-center justify-between"><span>{mode.label}</span>{draft.notificationPrivacyMode === mode.id && <Check className="w-3 h-3 text-primary-400" />}</div>
              <div className="text-[10px] text-gray-400">{mode.desc}</div>
            </button>
          ))}
        </div>
      </div>

      <div className="p-3.5 rounded-2xl bg-dark-800 border border-white/5 space-y-3">
        <div className="flex items-center justify-between">
          <div><div className="text-xs font-semibold text-gray-200">Notification Tone</div><div className="text-[11px] text-gray-400">Choose a notification sound or upload custom ringtones</div></div>
          <button type="button" onClick={() => playNotificationSound(draft.notificationTone)} className="px-3 py-1.5 rounded-xl bg-dark-900 text-xs font-semibold text-primary-400 border border-primary-500/20 flex items-center gap-1.5 cursor-pointer">
            <Volume2 className="w-3.5 h-3.5" /><span>Preview</span>
          </button>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
          {AVAILABLE_NOTIFICATION_TONES.map((tone) => (
            <button key={tone.id} type="button" onClick={() => { updateDraft({ notificationTone: tone.id }); playNotificationSound(tone.id) }} className={`p-2 rounded-xl text-left text-xs font-medium transition-all flex items-center justify-between border cursor-pointer ${draft.notificationTone === tone.id ? 'bg-primary-600/20 text-primary-300 border-primary-500/40 shadow-sm' : 'bg-dark-900/60 text-gray-400 border-white/5'}`}>
              <span className="truncate">{tone.label}</span>{draft.notificationTone === tone.id && <Check className="w-3.5 h-3.5 text-primary-400 shrink-0" />}
            </button>
          ))}
        </div>
        <div className="pt-2 border-t border-white/5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider">Telegram Cloud Tones</span>
            <div className="flex items-center gap-2">
              <button type="button" disabled={isLoadingRingtones} onClick={() => void syncRingtones()} className="text-[11px] text-primary-400 flex items-center gap-1 cursor-pointer">
                <RefreshCw className={`w-3 h-3 ${isLoadingRingtones ? 'animate-spin' : ''}`} /><span>Sync Cloud</span>
              </button>
              <button type="button" disabled={isUploadingRingtone} onClick={() => void uploadRingtone()} className="text-[11px] text-accent-cyan hover:underline flex items-center gap-1 cursor-pointer">
                <Plus className="w-3 h-3" /><span>Upload Tone</span>
              </button>
            </div>
          </div>
          {savedRingtones.length > 0 && savedRingtones.map((r) => (
            <div key={r.id} onClick={() => updateDraft({ notificationTone: r.id })} className={`p-2 rounded-xl text-xs flex items-center justify-between cursor-pointer border ${draft.notificationTone === r.id ? 'bg-primary-600/20 text-primary-300 border-primary-500/40' : 'bg-dark-900/60 text-gray-300 border-white/5'}`}>
              <div className="flex items-center gap-2 min-w-0"><Music className="w-3.5 h-3.5 text-accent-cyan shrink-0" /><span className="truncate">{r.title || 'Custom Tone'}</span></div>
              <button type="button" onClick={async (e) => { e.stopPropagation(); const accId = accounts[0]?.id || targetAccountId; if (accId && window.guidegram?.saveRingtone) { await window.guidegram.saveRingtone(accId, r.id, true); setSavedRingtones((p) => p.filter((x) => x.id !== r.id)) } }} className="text-gray-500 hover:text-red-400 p-1"><Trash2 className="w-3 h-3" /></button>
            </div>
          ))}
        </div>
      </div>

      <div className="p-3.5 rounded-2xl bg-dark-800 border border-white/5 space-y-3">
        <SettingsToggleRow title={isPersian ? 'عضویت مخاطب در تلگرام' : 'Contact joined Telegram'} subtitle={isPersian ? 'نمایش اعلان هنگامی که یکی از مخاطبین شما به تلگرام می‌پیوندد' : 'Receive push notifications when one of your phone contacts signs up'} icon={<UserPlus className="w-3.5 h-3.5 text-accent-cyan" />} checked={contactSignUpNotif} onChange={setContactSignUpNotif} />
        <div className="flex items-center justify-between p-2.5 rounded-xl bg-dark-900 border border-white/5 text-xs">
          <span className="text-gray-200 font-medium">{isPersian ? 'اعلان واکنش‌ها به پیام‌های من' : 'Reactions on my messages'}</span>
          <span className="text-xs font-semibold text-primary-400">{isLoadingReactionsNotify ? <RefreshCw className="w-3 h-3 animate-spin inline" /> : reactionsNotifySettings?.messagesNotify ? (isPersian ? 'فعال' : 'Enabled') : (isPersian ? 'پیش‌فرض' : 'Default')}</span>
        </div>
        <div className="flex items-center justify-between p-2.5 rounded-xl bg-dark-900 border border-white/5 text-xs">
          <span className="text-gray-200 font-medium">{isPersian ? 'تعداد موسیقی‌های ذخیره‌شده در ابر' : 'Saved Cloud Music Track IDs'}</span>
          <span className="text-xs font-mono font-medium text-gray-300">{savedMusicCount !== null ? `${savedMusicCount} ${isPersian ? 'ترک' : 'tracks'}` : '—'}</span>
        </div>
      </div>
    </div>
  )
}

export default NotificationsTab
