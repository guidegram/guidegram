import React, { Suspense, useEffect, useState } from 'react'
import { motion } from 'motion/react'
import {
  Bell,
  Briefcase,
  Edit3,
  Globe,
  HardDrive,
  MessageSquare,
  Radio,
  Save,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Star,
  User,
  Users,
  X,
  Zap,
  Check,
} from 'lucide-react'
import { useI18n } from '../i18n'
import { useIsMobile } from '../utils/useIsMobile'
import { useModalStack } from '../utils/modalStack'
import { SystemToolsModal } from './SystemToolsModal'
import { SettingsShortcutsModal } from './settings/SettingsShortcutsModal'
import { SettingsModalProps, SettingsTab, SettingsTabProps } from './settings/types'
import { useSettingsConfig } from './settings/useSettingsConfig'

const ProfileTab = React.lazy(() => import('./settings/tabs/ProfileTab'))
const BusinessTab = React.lazy(() => import('./settings/tabs/BusinessTab'))
const PremiumTab = React.lazy(() => import('./settings/tabs/PremiumTab'))
const SmsJobsTab = React.lazy(() => import('./settings/tabs/SmsJobsTab'))
const AiComposeTab = React.lazy(() => import('./settings/tabs/AiComposeTab'))
const CommunitiesTab = React.lazy(() => import('./settings/tabs/CommunitiesTab'))
const McpAgentsTab = React.lazy(() => import('./settings/tabs/McpAgentsTab'))
const GeneralTab = React.lazy(() => import('./settings/tabs/GeneralTab'))
const NotificationsTab = React.lazy(() => import('./settings/tabs/NotificationsTab'))
const PrivacySecurityTab = React.lazy(() => import('./settings/tabs/PrivacySecurityTab'))
const ChatAppearanceTab = React.lazy(() => import('./settings/tabs/ChatAppearanceTab'))
const AdvancedTab = React.lazy(() => import('./settings/tabs/AdvancedTab'))
const FeaturesTab = React.lazy(() => import('./settings/tabs/FeaturesTab'))

const TAB_MAP: Record<SettingsTab, React.LazyExoticComponent<React.FC<SettingsTabProps>>> = {
  profile: ProfileTab,
  business: BusinessTab,
  premium: PremiumTab,
  smsjobs: SmsJobsTab,
  aicompose: AiComposeTab,
  communities: CommunitiesTab,
  mcp: McpAgentsTab,
  general: GeneralTab,
  notifications: NotificationsTab,
  privacy: PrivacySecurityTab,
  chat: ChatAppearanceTab,
  advanced: AdvancedTab,
  features: FeaturesTab,
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  accounts,
  activeAccountId,
  initialTab,
  onClose,
  onLogoutAccount,
  onConfigUpdated,
  onUpdateFound,
  onOpenSupport,
  onOpenContactChanges,
  onOpenProxy,
}) => {
  const { t, language } = useI18n()
  const isPersian = language === 'fa'
  const isMobile = useIsMobile(768)
  const [activeTab, setActiveTab] = useState<SettingsTab>(initialTab || 'features')
  const [settingsSearch, setSettingsSearch] = useState('')
  const [showShortcutsModal, setShowShortcutsModal] = useState(false)
  const [isSystemToolsOpen, setIsSystemToolsOpen] = useState(false)

  useEffect(() => {
    if (isOpen && initialTab) setActiveTab(initialTab)
  }, [isOpen, initialTab])

  useModalStack(isOpen, () => {
    if (showShortcutsModal) {
      setShowShortcutsModal(false)
      return
    }
    onClose()
  })

  const cfg = useSettingsConfig(isOpen, accounts, onConfigUpdated, onUpdateFound)
  if (!isOpen) return null

  const targetAccountId = activeAccountId || accounts[0]?.id || ''
  const q = settingsSearch.trim().toLowerCase()

  const navGroups: Array<{
    group: string
    items: Array<{ id: SettingsTab; label: string; keywords: string; icon: React.ReactNode }>
  }> = [
    {
      group: isPersian ? 'حساب کاربری' : 'Account',
      items: [
        { id: 'profile', label: t('app.my_profile') || 'My Profile', keywords: 'profile account user phone logout', icon: <User className="w-4 h-4" /> },
        { id: 'business', label: t('settings.telegram_business') || 'Telegram Business', keywords: 'business hours location intro links', icon: <Briefcase className="w-4 h-4" /> },
        { id: 'premium', label: isPersian ? 'پرمیوم و بوست‌ها' : 'Premium & Boosts', keywords: 'premium stars boosts gifts', icon: <Star className="w-4 h-4" /> },
      ],
    },
    {
      group: isPersian ? 'تنظیمات اصلی' : 'Preferences',
      items: [
        { id: 'general', label: t('settings.general') || 'General', keywords: 'general language translation startup tray', icon: <Globe className="w-4 h-4" /> },
        { id: 'notifications', label: t('settings.notifications') || 'Notifications & Sounds', keywords: 'notifications sounds badge mute', icon: <Bell className="w-4 h-4" /> },
        { id: 'privacy', label: t('settings.privacy') || 'Privacy & Security', keywords: 'privacy security passcode 2fa sessions passkey', icon: <ShieldCheck className="w-4 h-4" /> },
        { id: 'chat', label: t('settings.chat_settings') || 'Chat Settings', keywords: 'chat theme wallpaper font bubble animation', icon: <MessageSquare className="w-4 h-4" /> },
      ],
    },
    {
      group: isPersian ? 'هوش مصنوعی و ابزارها' : 'Guidegram & AI',
      items: [
        { id: 'features', label: isPersian ? 'قابلیت‌های گایدگرام' : 'Guidegram Features', keywords: 'guidegram ghost stealth radar shield deleted', icon: <Sparkles className="w-4 h-4" /> },
        { id: 'aicompose', label: isPersian ? 'نگارش هوشمند' : 'AI Compose & Tones', keywords: 'ai compose tone rewrite', icon: <Edit3 className="w-4 h-4" /> },
        { id: 'mcp', label: isPersian ? 'ایجنت‌های MCP' : 'AI & MCP Agents', keywords: 'mcp ai agent server bridge', icon: <Zap className="w-4 h-4" /> },
        { id: 'communities', label: isPersian ? 'جامعه‌ها و هاب‌ها' : 'Communities & Hubs', keywords: 'communities hubs groups', icon: <Users className="w-4 h-4" /> },
        { id: 'smsjobs', label: isPersian ? 'رله پیامک' : 'SMS Relay Jobs', keywords: 'sms relay jobs', icon: <Radio className="w-4 h-4" /> },
      ],
    },
    {
      group: isPersian ? 'سیستم' : 'System',
      items: [
        { id: 'advanced', label: t('settings.advanced') || 'Advanced & Data', keywords: 'advanced storage cache proxy network download', icon: <HardDrive className="w-4 h-4" /> },
      ],
    },
  ]

  const ActiveTabComponent = TAB_MAP[activeTab]
  const tabProps: SettingsTabProps = {
    accounts,
    activeAccountId,
    targetAccountId,
    draft: cfg.draft,
    updateDraft: cfg.updateDraft,
    config: cfg.config,
    portablePath: cfg.portablePath,
    portableLocator: cfg.portableLocator,
    appVersion: cfg.appVersion,
    checkingUpdate: cfg.checkingUpdate,
    updateCheckResult: cfg.updateCheckResult,
    availableUpdate: cfg.availableUpdate,
    isInstallingUpdate: cfg.isInstallingUpdate,
    updateProgress: cfg.updateProgress,
    updateError: cfg.updateError,
    mtprotoStatus: cfg.mtprotoStatus,
    onCheckUpdates: cfg.handleManualCheckUpdates,
    onInstallUpdate: cfg.handleInstallUpdate,
    onLogoutAccount,
    onOpenSupport,
    onOpenContactChanges,
    onOpenProxy,
    onOpenShortcuts: () => setShowShortcutsModal(true),
    onOpenSystemTools: () => setIsSystemToolsOpen(true),
    onCloseModal: onClose,
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'spring', damping: 28, stiffness: 380 }}
        className="glass-modal w-full max-w-3xl rounded-t-2xl sm:rounded-2xl overflow-hidden shadow-2xl flex flex-col h-[92dvh] sm:h-[85vh] max-h-[760px] border border-white/10"
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        <div className="sm:hidden w-10 h-1 bg-white/20 rounded-full mx-auto mt-2 -mb-1" />
        <div className="px-4 py-3 border-b border-white/[0.06] flex items-center justify-between bg-dark-900/80">
          <div className="flex items-center gap-2.5 min-w-0">
            <Settings className="w-4 h-4 text-primary-400 shrink-0" />
            <h2 className="text-[14px] font-semibold text-gray-100 truncate">{t('settings.title')}</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close settings" className="p-1.5 text-gray-400 hover:text-white rounded-lg hover:bg-white/[0.06] transition-colors cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-col sm:flex-row flex-1 min-h-0 overflow-hidden">
          <div className="w-full sm:w-52 bg-dark-900/50 border-b sm:border-b-0 sm:border-r border-white/[0.06] p-2 flex sm:flex-col gap-1 overflow-x-auto sm:overflow-y-auto shrink-0 select-none settings-minimal-viewport">
            <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 mb-1 rounded-lg bg-dark-950/70 border border-white/[0.06]">
              <Search className="w-3.5 h-3.5 text-gray-500 shrink-0" />
              <input type="text" value={settingsSearch} onChange={(e) => setSettingsSearch(e.target.value)} placeholder={isPersian ? 'جستجو در تنظیمات...' : 'Search settings...'} className="w-full bg-transparent text-[12px] text-gray-200 placeholder:text-gray-500 focus:outline-none" />
              {settingsSearch && (
                <button type="button" onClick={() => setSettingsSearch('')} className="text-gray-500 hover:text-gray-300 cursor-pointer"><X className="w-3 h-3" /></button>
              )}
            </div>
            {navGroups.map((grp, grpIdx) => {
              const filtered = q ? grp.items.filter((i) => i.label.toLowerCase().includes(q) || i.keywords.includes(q) || i.id.includes(q)) : grp.items
              if (filtered.length === 0) return null
              return (
                <React.Fragment key={grp.group}>
                  {grpIdx > 0 && <div className="hidden sm:block my-1 border-t border-white/[0.05]" />}
                  {filtered.map((tab) => {
                    const isActive = activeTab === tab.id
                    return (
                      <button key={tab.id} type="button" onClick={() => setActiveTab(tab.id)} className={`shrink-0 relative flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[12.5px] cursor-pointer transition-colors whitespace-nowrap ${isActive ? 'bg-primary-500/15 text-primary-300 font-semibold' : 'text-gray-300 hover:text-white hover:bg-white/[0.04] font-medium'}`}>
                        {isActive && <span className="hidden sm:block absolute left-0 top-1.5 bottom-1.5 w-[2.5px] rounded-r-full bg-primary-400" />}
                        <span className={`shrink-0 ${isActive ? 'text-primary-400' : 'text-gray-400'}`}>{tab.icon}</span>
                        <span className="truncate">{tab.label}</span>
                      </button>
                    )
                  })}
                </React.Fragment>
              )
            })}
            <button type="button" onClick={() => void cfg.handleManualCheckUpdates()} className="hidden sm:flex items-center justify-between mt-auto pt-2.5 border-t border-white/[0.05] px-2 py-1.5 rounded-lg hover:bg-white/[0.04] transition-colors cursor-pointer text-left">
              <span className="text-[11px] font-mono text-gray-400 flex items-center gap-1.5">
                <span className={`w-1.5 h-1.5 rounded-full ${cfg.checkingUpdate ? 'bg-primary-400 animate-ping' : 'bg-emerald-400'}`} />
                <span>v{cfg.appVersion}</span>
              </span>
              <span className="text-[10px] text-gray-500 truncate max-w-[90px]">{cfg.checkingUpdate ? 'Checking...' : cfg.updateCheckResult || 'Layer 232'}</span>
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 settings-minimal-viewport">
            <Suspense fallback={<div className="p-6 text-xs text-gray-400 animate-pulse">Loading settings module...</div>}>
              <ActiveTabComponent {...tabProps} />
            </Suspense>
          </div>
        </div>

        <div className="px-4 py-2.5 border-t border-white/[0.06] bg-dark-900/80 flex items-center justify-between">
          <div className="text-[11px] text-gray-500">{isMobile ? 'Guidegram Mobile' : 'Guidegram Desktop'}</div>
          <button type="button" onClick={() => void cfg.handleSave()} className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-primary-600 hover:bg-primary-500 text-white transition-colors flex items-center gap-1.5 cursor-pointer">
            {cfg.saved ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
            <span>{cfg.saved ? t('app.copied') : t('app.save')}</span>
          </button>
        </div>
      </motion.div>

      {showShortcutsModal && <SettingsShortcutsModal onClose={() => setShowShortcutsModal(false)} />}
      <SystemToolsModal isOpen={isSystemToolsOpen} accountId={targetAccountId} onClose={() => setIsSystemToolsOpen(false)} isRtl={isPersian} />
    </div>
  )
}
