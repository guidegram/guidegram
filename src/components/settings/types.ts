import {
  AccountInfo,
  ActivityLogRetentionPeriod,
  AppConfig,
  AutoDownloadConfig,
  CloseAction,
  NetworkProfilesConfig,
  PortableLocatorInfo,
  UpdateInfo,
  UpdateProgress,
} from '../../types/telegram'

export type SettingsTab =
  | 'profile'
  | 'features'
  | 'business'
  | 'premium'
  | 'smsjobs'
  | 'aicompose'
  | 'communities'
  | 'general'
  | 'notifications'
  | 'privacy'
  | 'chat'
  | 'mcp'
  | 'advanced'

export interface SettingsModalProps {
  isOpen: boolean
  accounts: AccountInfo[]
  activeAccountId?: string
  initialTab?: SettingsTab
  onClose: () => void
  onLogoutAccount: (accountId: string) => Promise<void>
  onConfigUpdated?: (config: AppConfig) => void
  onUpdateFound?: (info: UpdateInfo) => void
  onOpenSupport?: () => void
  onOpenContactChanges?: () => void
  onOpenProxy?: () => void
}

export type ChatStyleMode = 'bubbles' | 'plain'

export interface SettingsDraft {
  apiId: number
  apiHash: string
  ghostMode: boolean
  closeAction: CloseAction
  showChatId: boolean
  showMessageId: boolean
  showSeconds: boolean
  showSenderAvatar: boolean
  quickForwardToSaved: boolean
  alwaysDeleteBoth: boolean
  keepDeletedMessagesLocally: boolean
  auditTrackDeletedPrivate: boolean
  auditTrackEditedPrivate: boolean
  auditTrackDeletedGroups: boolean
  auditTrackEditedGroups: boolean
  auditTrackDeletedChannels: boolean
  auditTrackEditedChannels: boolean
  auditMaxTrackedGroups: number
  auditMaxTrackedChannels: number
  markAllReadEnabled: boolean
  copyCallbackData: boolean
  disableAnimations: boolean
  composerSendAnimation: boolean
  enableThanosDust: boolean
  suppressLinkWarning: boolean
  antiFingerprinting: boolean
  autoDownload: AutoDownloadConfig
  notificationsEnabled: boolean
  soundEnabled: boolean
  notificationTone: string
  notificationPosition: 'bottom-right' | 'top-right' | 'bottom-left' | 'top-left'
  notificationMaxStack: number
  notificationPrivateChats: boolean
  notificationGroups: boolean
  notificationChannels: boolean
  notificationPrivacyMode: 'full' | 'hide-text' | 'hide-all'
  notificationQuickReply: boolean
  notificationBatching: boolean
  notificationVibrate: boolean
  notificationFlashTaskbar: boolean
  downloadsPath: string
  alwaysAskDownloadPath: boolean
  chatFontSize: number
  bubbleRadius: number
  bubblePadding: number
  chatStyle?: ChatStyleMode
  pauseAnimatedAvatars?: boolean
  activityTrackerEnabled: boolean
  profileChangeAuditorEnabled: boolean
  activityRetentionPeriod: ActivityLogRetentionPeriod
  profileAuditInteractionRange: '24h' | '7d' | '30d' | '90d' | '180d' | 'all'
  profileAuditScanOnOnline: boolean
  profileAuditContactsOnly: boolean
  mcpEnabled: boolean
  mcpPort: number
  mcpAllowedChats: string
  mcpDownloadDir: string
}

export interface MtprotoStatusSummary {
  layer: number
  totalMethods: number
  totalNamespaces: number
  status: string
  services: Array<{ name: string; methods: number; desc: string }>
}

export interface SettingsTabProps {
  accounts: AccountInfo[]
  activeAccountId?: string
  targetAccountId: string
  draft: SettingsDraft
  updateDraft: (patch: Partial<SettingsDraft>) => void
  config: AppConfig | null
  portablePath: string
  portableLocator: PortableLocatorInfo | null
  appVersion: string
  checkingUpdate: boolean
  updateCheckResult: string | null
  availableUpdate: UpdateInfo | null
  isInstallingUpdate: boolean
  updateProgress: UpdateProgress | null
  updateError: string | null
  mtprotoStatus: MtprotoStatusSummary | null
  onCheckUpdates: () => Promise<void>
  onInstallUpdate: () => Promise<void>
  onLogoutAccount: (accountId: string) => Promise<void>
  onOpenSupport?: () => void
  onOpenContactChanges?: () => void
  onOpenProxy?: () => void
  onOpenShortcuts: () => void
  onOpenSystemTools: () => void
  onCloseModal: () => void
}

export const DEFAULT_NETWORK_PROFILES: NetworkProfilesConfig = {
  activeProfile: 'wifi',
  cellular: {
    photos: true,
    maxPhotoSizeMB: 10,
    videos: false,
    maxVideoSizeMB: 5,
    files: false,
    maxFileSizeMB: 1,
    voice: true,
    autoPlayGifs: false,
    autoPlayVideos: false,
    peers: { contacts: true, privateChats: true, groups: false, channels: false },
  },
  wifi: {
    photos: true,
    maxPhotoSizeMB: 10,
    videos: true,
    maxVideoSizeMB: 15,
    files: true,
    maxFileSizeMB: 3,
    voice: true,
    autoPlayGifs: true,
    autoPlayVideos: true,
    peers: { contacts: true, privateChats: true, groups: true, channels: false },
  },
  roaming: {
    photos: false,
    maxPhotoSizeMB: 1,
    videos: false,
    maxVideoSizeMB: 1,
    files: false,
    maxFileSizeMB: 1,
    voice: false,
    autoPlayGifs: false,
    autoPlayVideos: false,
    peers: { contacts: false, privateChats: false, groups: false, channels: false },
  },
}
