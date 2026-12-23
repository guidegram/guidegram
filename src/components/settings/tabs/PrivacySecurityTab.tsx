import React, { useState } from 'react'
import { Bell, Clock, Eye, EyeOff, FolderLock, Globe, Key, Laptop, Lock, Monitor, RefreshCw, ShieldCheck, Sparkles, Trash2, Users } from 'lucide-react'
import { useI18n } from '../../../i18n'
import { PrivacySecuritySettings } from '../../../types/telegram'
import { ActiveSessionsModal } from '../../ActiveSessionsModal'
import { SettingsSection, SettingsToggleRow } from '../SettingsPrimitives'
import { usePrivacySecurity } from '../hooks/usePrivacySecurity'
import { SettingsTabProps } from '../types'
import { PrivacySubModals } from './PrivacySubModals'

const PrivacySecurityTab: React.FC<SettingsTabProps> = ({ targetAccountId, draft, updateDraft }) => {
  const { t, language } = useI18n()
  const isPersian = language === 'fa'
  const [activeSubModal, setActiveSubModal] = useState<string | null>(null)
  const [selectedPrivacyRule, setSelectedPrivacyRule] = useState<{ key: keyof PrivacySecuritySettings; title: string; subtitle: string; currentValue: string } | null>(null)
  const [twoFactorPassword, setTwoFactorPassword] = useState('')
  const [twoFactorHint, setTwoFactorHint] = useState('')
  const [twoFactorEmail, setTwoFactorEmail] = useState('')
  const [localPasscodeEnabled, setLocalPasscodeEnabled] = useState(() => Boolean(localStorage.getItem('guidegram_local_passcode')))
  const [localPasscodeVal, setLocalPasscodeVal] = useState('')
  const [passcodeTimeout, setPasscodeTimeout] = useState(() => localStorage.getItem('guidegram_passcode_timeout') || '1hour')
  const [isRegisteringPasskey, setIsRegisteringPasskey] = useState(false)
  const [blockedSearchQuery, setBlockedSearchQuery] = useState('')

  const p = usePrivacySecurity(targetAccountId, activeSubModal)

  const openPrivacyRule = (key: keyof PrivacySecuritySettings, title: string, subtitle: string, currentValue: string) => {
    setSelectedPrivacyRule({ key, title, subtitle, currentValue })
    setActiveSubModal('privacyRule')
  }

  const handleUpdatePrivacyRule = (val: string) => {
    if (!selectedPrivacyRule) return
    p.setPrivacyData((prev) => (prev ? { ...prev, [selectedPrivacyRule.key]: val } : null))
    p.showToast(`${selectedPrivacyRule.title} set to ${val}`)
  }

  const privacyRows: Array<{ key: keyof PrivacySecuritySettings; label: string; question: string; fallback: string; sparkle?: boolean }> = [
    { key: 'phoneNumberPrivacy', label: 'Phone number', question: 'Who can see my phone number?', fallback: 'Nobody' },
    { key: 'lastSeenPrivacy', label: 'Last seen & online', question: 'Who can see your Last Seen time?', fallback: 'Nobody' },
    { key: 'profilePhotosPrivacy', label: 'Profile photos', question: 'Who can see your profile photos and videos?', fallback: 'Everybody' },
    { key: 'forwardedMessagesPrivacy', label: 'Forwarded messages', question: 'Who can add a link to your account when forwarding your messages?', fallback: 'Everybody' },
    { key: 'callsPrivacy', label: 'Calls', question: 'Who can call you?', fallback: 'My contacts' },
    { key: 'voiceMessagesPrivacy', label: 'Voice messages', question: 'Who can send you voice and video messages?', fallback: 'Everybody', sparkle: true },
    { key: 'messagesPrivacy', label: 'Messages', question: 'Who can send you direct messages?', fallback: 'Everybody', sparkle: true },
    { key: 'birthdayPrivacy', label: 'Birthday', question: 'Who can see your date of birth?', fallback: 'My contacts' },
    { key: 'giftsPrivacy', label: 'Gifts', question: 'Who can see gifts on your profile?', fallback: 'Everybody' },
    { key: 'bioPrivacy', label: 'Bio', question: 'Who can see the Bio on your profile?', fallback: 'Everybody' },
    { key: 'savedMusicPrivacy', label: 'Saved Music', question: 'Who can see the music you have saved?', fallback: 'Everybody' },
    { key: 'invitesPrivacy', label: 'Invites', question: 'Who can add you to groups and channels?', fallback: 'Everybody' },
  ]

  return (
    <div className="space-y-5 animate-in fade-in duration-100">
      <div className="flex items-center justify-between pb-1 border-b border-white/5">
        <div className="text-xs font-bold text-gray-200 flex items-center gap-2"><ShieldCheck className="w-4 h-4 text-accent-cyan" /><span>Privacy and Security</span></div>
        <button type="button" onClick={() => void p.loadPrivacySettings()} disabled={p.isLoadingPrivacy} className="text-[11px] text-gray-400 hover:text-white flex items-center gap-1.5 px-2 py-0.5 rounded-lg hover:bg-white/5 cursor-pointer disabled:opacity-50">
          <RefreshCw className={`w-3 h-3 ${p.isLoadingPrivacy ? 'animate-spin text-primary-400' : 'text-gray-400'}`} />
          <span>{p.isLoadingPrivacy ? 'Syncing...' : 'Sync'}</span>
        </button>
      </div>

      {p.toast && <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs">{p.toast}</div>}

      <div className="space-y-1">
        <div className="text-xs font-bold text-accent-cyan px-1 py-1">Security</div>
        {[
          { modal: 'twoFactor', icon: ShieldCheck, label: 'Two-Step Verification', val: p.privacyData?.twoStepVerification ? 'On' : 'Off' },
          { modal: 'autoDelete', icon: Clock, label: 'Auto-Delete Messages', val: p.privacyData?.autoDeleteMessages || 'Off' },
          { modal: 'localPasscode', icon: Lock, label: 'Local passcode', val: (p.privacyData?.localPasscode ?? localPasscodeEnabled) ? 'On' : 'Off' },
          { modal: 'passkeys', icon: Key, label: 'Passkeys', val: p.privacyData?.passkeys ? 'On' : 'Off' },
          { modal: 'blockedUsers', icon: Users, label: 'Blocked users', val: String(p.privacyData?.blockedUsersCount ?? 0) },
          { modal: 'connectedWebsites', icon: Globe, label: 'Connected websites', val: String(p.privacyData?.connectedWebsitesCount ?? 0) },
          { modal: 'activeSessions', icon: Monitor, label: 'Active sessions', sub: 'Manage your sessions on all your devices.', val: String(p.privacyData?.activeSessionsCount ?? 1) },
        ].map(({ modal, icon: Icon, label, sub, val }: { modal: string; icon: React.ComponentType<{ className?: string }>; label: string; sub?: string; val: string }) => (
          <div key={modal} onClick={() => setActiveSubModal(modal)} className="p-2.5 px-3 rounded-xl hover:bg-white/5 flex items-center justify-between cursor-pointer transition-colors">
            <div className="flex items-center gap-3">
              <Icon className="w-4 h-4 text-gray-400" />
              <div>
                <div className="text-xs text-gray-200">{label}</div>
                {sub && <div className="text-[11px] text-gray-500">{sub}</div>}
              </div>
            </div>
            <span className="text-xs font-medium text-[#50a2e9] capitalize font-mono">{val}</span>
          </div>
        ))}
      </div>

      <div className="space-y-1 pt-2 border-t border-white/5">
        <div className="text-xs font-bold text-accent-cyan px-1 py-1">Privacy</div>
        {privacyRows.map((row) => (
          <div key={row.key} onClick={() => openPrivacyRule(row.key, row.label, row.question, String(p.privacyData?.[row.key] || row.fallback))} className="p-2.5 px-3 rounded-xl hover:bg-white/5 flex items-center justify-between cursor-pointer transition-colors">
            <div className="flex items-center gap-1.5"><span className="text-xs text-gray-200">{row.label}</span>{row.sparkle && <Sparkles className="w-3 h-3 text-purple-400" />}</div>
            <span className="text-xs font-medium text-[#50a2e9]">{String(p.privacyData?.[row.key] || row.fallback)}</span>
          </div>
        ))}
      </div>

      <div className="space-y-2 pt-3 border-t border-white/5">
        <div className="text-xs font-bold text-accent-cyan px-1">{isPersian ? 'حذف خودکار حساب در صورت عدم فعالیت' : 'Delete my account if away for'}</div>
        {p.ttlToast && <div className="p-2 rounded-xl bg-primary-500/10 border border-primary-500/20 text-[11px] text-primary-300">{p.ttlToast}</div>}
        <div className="p-3 rounded-2xl bg-dark-800 border border-white/5 space-y-2.5">
          <div className="flex items-center justify-between text-xs"><span className="text-gray-300">{isPersian ? 'مدت زمان عدم حضور:' : 'If you do not log in within:'}</span><span className="font-semibold text-primary-400 font-mono">{p.accountTTL} days</span></div>
          <div className="grid grid-cols-4 gap-1.5">
            {[{ label: '1 mo', days: 30 }, { label: '3 mos', days: 90 }, { label: '6 mos', days: 180 }, { label: '1 yr', days: 365 }].map((item) => (
              <button key={item.days} type="button" disabled={p.isUpdatingTTL} onClick={() => void p.handleUpdateAccountTTL(item.days)} className={`py-1.5 px-2 rounded-xl text-xs font-medium cursor-pointer ${Math.abs(p.accountTTL - item.days) <= 5 ? 'bg-primary-600 text-white' : 'bg-dark-900 text-gray-400 border border-white/5'}`}>{item.label}</button>
            ))}
          </div>
        </div>
      </div>

      <SettingsSection title={isPersian ? 'حریم خصوصی پیشرفته' : 'Extended Privacy'}>
        <SettingsToggleRow title={t('app.ghost_mode')} subtitle="Read messages without sending read receipts or online status" icon={<EyeOff className="w-3.5 h-3.5 text-accent-cyan" />} checked={draft.ghostMode} onChange={(v) => updateDraft({ ghostMode: v })} />
        <SettingsToggleRow title="Always Delete for Both" subtitle="Default revoke/delete messages for all participants" icon={<Trash2 className="w-3.5 h-3.5 text-accent-rose" />} checked={draft.alwaysDeleteBoth} onChange={(v) => updateDraft({ alwaysDeleteBoth: v })} />
        <SettingsToggleRow title="Randomize Hardware Fingerprint per Account" subtitle="Generate authentic PC models and OS builds per account" icon={<Laptop className="w-3.5 h-3.5 text-emerald-400" />} checked={draft.antiFingerprinting} onChange={(v) => updateDraft({ antiFingerprinting: v })} />
      </SettingsSection>

      <SettingsSection title={isPersian ? 'محتوای حساس و قوانین سراسری' : 'Sensitive Content & Global Rules'}>
        <SettingsToggleRow title={isPersian ? 'نمایش محتوای حساس' : 'Disable filtering'} subtitle={isPersian ? 'نمایش رسانه‌های حساس در کانال‌های عمومی' : 'Display sensitive media in public channels'} icon={<Eye className="w-3.5 h-3.5 text-accent-rose" />} checked={p.sensitiveContentEnabled} onChange={p.setSensitiveContentEnabled} />
        <SettingsToggleRow title={isPersian ? 'بایگانی و بی‌صدا کردن افراد ناشناس' : 'Archive and Mute Non-Contacts'} subtitle={isPersian ? 'انتقال خودکار چت‌های جدید از افراد ناشناس به آرشیو' : 'Automatically archive and mute new chats from unknown users'} icon={<FolderLock className="w-3.5 h-3.5 text-amber-400" />} checked={p.archiveAndMuteNonContacts} onChange={p.setArchiveAndMuteNonContacts} />
      </SettingsSection>

      <div className="flex items-center justify-between pt-2 border-t border-white/5 text-xs">
        <span className="text-gray-300 flex items-center gap-2"><Bell className="w-3.5 h-3.5 text-amber-400" /><span>{isPersian ? 'استثنائات اعلان‌ها' : 'Notification Exceptions'} ({p.notifyExceptionsCount ?? '—'})</span></span>
        {p.notifyExceptionsCount !== null && p.notifyExceptionsCount > 0 && (
          <button type="button" onClick={() => void p.handleResetNotifySettings()} disabled={p.isResettingNotifySettings} className="text-[11px] px-2 py-0.5 rounded bg-rose-500/10 text-rose-400 border border-rose-500/20 cursor-pointer">Reset</button>
        )}
      </div>

      {activeSubModal === 'activeSessions' && <ActiveSessionsModal isOpen={true} onClose={() => setActiveSubModal(null)} accountId={targetAccountId} />}
      {activeSubModal !== 'activeSessions' && (
        <PrivacySubModals
          activeSubModal={activeSubModal}
          onClose={() => setActiveSubModal(null)}
          targetAccountId={targetAccountId}
          privacyData={p.privacyData}
          setPrivacyData={p.setPrivacyData}
          showToast={p.showToast}
          twoFactorPassword={twoFactorPassword}
          setTwoFactorPassword={setTwoFactorPassword}
          twoFactorHint={twoFactorHint}
          setTwoFactorHint={setTwoFactorHint}
          twoFactorEmail={twoFactorEmail}
          setTwoFactorEmail={setTwoFactorEmail}
          twoFactorResetStatus={p.twoFactorResetStatus}
          isResettingTwoFactor={p.isResettingTwoFactor}
          onResetTwoFactor={() => void p.handleResetTwoFactor()}
          onDeclineResetTwoFactor={() => void p.handleDeclineResetTwoFactor()}
          localPasscodeEnabled={localPasscodeEnabled}
          setLocalPasscodeEnabled={setLocalPasscodeEnabled}
          localPasscodeVal={localPasscodeVal}
          setLocalPasscodeVal={setLocalPasscodeVal}
          passcodeTimeout={passcodeTimeout}
          setPasscodeTimeout={setPasscodeTimeout}
          isRegisteringPasskey={isRegisteringPasskey}
          setIsRegisteringPasskey={setIsRegisteringPasskey}
          blockedSearchQuery={blockedSearchQuery}
          setBlockedSearchQuery={setBlockedSearchQuery}
          webAuthorizationsList={p.webAuthorizationsList}
          isLoadingWebAuths={p.isLoadingWebAuths}
          isResettingWebAuths={p.isResettingWebAuths}
          onResetWebAuthorization={(hash) => void p.handleResetWebAuthorization(hash)}
          onResetAllWebAuthorizations={() => void p.handleResetAllWebAuthorizations()}
          connectedBotsList={p.connectedBotsList}
          setConnectedBotsList={p.setConnectedBotsList}
          isLoadingConnectedBots={p.isLoadingConnectedBots}
          selectedPrivacyRule={selectedPrivacyRule}
          onUpdatePrivacyRule={handleUpdatePrivacyRule}
          isPersian={isPersian}
        />
      )}
    </div>
  )
}

export default PrivacySecurityTab
