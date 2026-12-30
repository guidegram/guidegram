import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react'
import { TitleBar } from './components/TitleBar'
import { WelcomeScreen } from './components/WelcomeScreen'
import { AccountDock } from './components/AccountDock'
import { ChatTabs, TabCategory } from './components/ChatTabs'
import { ChatList } from './components/ChatList'
import type { DirectForwardPayload } from './components/DirectForwardModal'
import { UpdateBanner } from './components/UpdateBanner'
import { useIsMobile } from './utils/useIsMobile'
import { handleGlobalModalKeyDown } from './utils/modalStack'

// Performance: Code-split heavy viewports & modals with React.lazy to reduce initial bundle and startup V8 parse time
const ChatViewport = React.lazy(() => import('./components/ChatViewport').then((m) => ({ default: m.ChatViewport })))
const GlobalTrashVaultModal = React.lazy(() => import('./components/GlobalTrashVaultModal').then((m) => ({ default: m.GlobalTrashVaultModal })))
const PasscodeLockOverlay = React.lazy(() => import('./components/PasscodeLockOverlay').then((m) => ({ default: m.PasscodeLockOverlay })))
const DirectForwardModal = React.lazy(() => import('./components/DirectForwardModal').then((m) => ({ default: m.DirectForwardModal })))
const AddAccountModal = React.lazy(() => import('./components/AddAccountModal').then((m) => ({ default: m.AddAccountModal })))
const ProxySettingsModal = React.lazy(() => import('./components/ProxySettingsModal').then((m) => ({ default: m.ProxySettingsModal })))
const SettingsModal = React.lazy(() => import('./components/SettingsModal').then((m) => ({ default: m.SettingsModal })))
const AccountExportModal = React.lazy(() => import('./components/AccountExportModal').then((m) => ({ default: m.AccountExportModal })))
const AccountImportModal = React.lazy(() => import('./components/AccountImportModal').then((m) => ({ default: m.AccountImportModal })))
const UnifiedInbox = React.lazy(() => import('./components/UnifiedInbox').then((m) => ({ default: m.UnifiedInbox })))
const MainMenuDrawer = React.lazy(() => import('./components/MainMenuDrawer').then((m) => ({ default: m.MainMenuDrawer })))
const MyProfileDrawer = React.lazy(() => import('./components/MyProfileDrawer').then((m) => ({ default: m.MyProfileDrawer })))
const ContactsModal = React.lazy(() => import('./components/ContactsModal').then((m) => ({ default: m.ContactsModal })))
const CallsModal = React.lazy(() => import('./components/CallsModal').then((m) => ({ default: m.CallsModal })))
const CreateChatModal = React.lazy(() => import('./components/CreateChatModal').then((m) => ({ default: m.CreateChatModal })))
const CloseConfirmModal = React.lazy(() => import('./components/CloseConfirmModal').then((m) => ({ default: m.CloseConfirmModal })))
const WhatsNewModal = React.lazy(() => import('./components/WhatsNewModal').then((m) => ({ default: m.WhatsNewModal })))
const SupportModal = React.lazy(() => import('./components/SupportModal').then((m) => ({ default: m.SupportModal })))
const McpHubModal = React.lazy(() => import('./components/McpHubModal').then((m) => ({ default: m.McpHubModal })))
const OwnedAssetsModal = React.lazy(() => import('./components/OwnedAssetsModal').then((m) => ({ default: m.OwnedAssetsModal })))
const KeyboardShortcutsModal = React.lazy(() => import('./components/KeyboardShortcutsModal').then((m) => ({ default: m.KeyboardShortcutsModal })))
const ContactChangesModal = React.lazy(() => import('./components/ContactChangesModal').then((m) => ({ default: m.ContactChangesModal })))
const FolderManagerModal = React.lazy(() => import('./components/FolderManagerModal').then((m) => ({ default: m.FolderManagerModal })))
const UserProfileDrawer = React.lazy(() => import('./components/UserProfileDrawer').then((m) => ({ default: m.UserProfileDrawer })))
const TonWalletModal = React.lazy(() => import('./components/TonWalletModal').then((m) => ({ default: m.TonWalletModal })))
import {
  AccountInfo,
  DialogItem,
  MessageItem,
  ChatDetails,
  AppConfig,
  ProxyConfig,
  UpdateInfo,
  SendMessageOptions,
  SendMediaOptions,
  CloudFolderItem,
  DraftItem,
} from './types/telegram'
import { playNotificationSound } from './utils/soundEffects'
import { NotificationHUD, ActiveNotificationItem } from './components/NotificationHUD'
import { NotificationHistoryDrawer, NotificationHistoryItem } from './components/NotificationHistoryDrawer'
import { UndoToastBar } from './components/UndoToastBar'
import { undoActionQueue } from './utils/undoActionQueue'
import logoImg from './assets/logo.png'
import { useI18n } from './i18n'
import { splitTelegramMessage } from './utils/telegramMessageSplitter'
import { invokeRust, isTauriRuntime } from './platform/transport'

interface BootstrapPayload {
  accounts?: AccountInfo[]
  config?: AppConfig | null
  activeAccountId?: string | null
  cachedDialogs?: DialogItem[]
  passcodeStatus?: { isPasscodeSet?: boolean; isLocked?: boolean } | null
}

export const isPeerMatch = (a?: string | null, b?: string | null): boolean => {
  if (!a || !b) return false
  if (a === b) return true
  const aIsNeg = a.startsWith('-')
  const bIsNeg = b.startsWith('-')
  if (aIsNeg !== bIsNeg) return false
  const cleanA = a.replace(/^-100/, '').replace(/^-/, '')
  const cleanB = b.replace(/^-100/, '').replace(/^-/, '')
  return cleanA === cleanB
}

export function mergeDialogPair(oldItem: DialogItem, newItem: DialogItem): DialogItem {
  const oldDate = (oldItem.lastMessageDate || 0) < 1e11 ? (oldItem.lastMessageDate || 0) * 1000 : (oldItem.lastMessageDate || 0)
  const newDate = (newItem.lastMessageDate || 0) < 1e11 ? (newItem.lastMessageDate || 0) * 1000 : (newItem.lastMessageDate || 0)
  const isOldNewer = oldDate > newDate || ((oldItem.lastMessageId || 0) > (newItem.lastMessageId || 0))

  const isOldTitlePlaceholder = !oldItem.title || oldItem.title.startsWith('User ') || oldItem.title.startsWith('کاربر ') || oldItem.title.startsWith('Chat ')
  const isNewTitlePlaceholder = !newItem.title || newItem.title.startsWith('User ') || newItem.title.startsWith('کاربر ') || newItem.title.startsWith('Chat ')
  const resolvedTitle = (!isNewTitlePlaceholder && newItem.title) ? newItem.title : ((!isOldTitlePlaceholder && oldItem.title) ? oldItem.title : (newItem.title || oldItem.title))

  return {
    ...oldItem,
    ...newItem,
    title: resolvedTitle,
    isContact: Boolean(newItem.isContact || oldItem.isContact),
    unreadCount: typeof newItem.unreadCount === 'number' ? newItem.unreadCount : oldItem.unreadCount,
    lastMessageDate: Math.max(oldDate, newDate),
    lastMessageText: isOldNewer ? (oldItem.lastMessageText || newItem.lastMessageText) : (newItem.lastMessageText || oldItem.lastMessageText),
    lastMessageEntities: isOldNewer ? (oldItem.lastMessageEntities || newItem.lastMessageEntities) : (newItem.lastMessageEntities || oldItem.lastMessageEntities),
    lastMessageId: isOldNewer ? (oldItem.lastMessageId || newItem.lastMessageId) : (newItem.lastMessageId || oldItem.lastMessageId),
    lastMessageIsOutgoing: isOldNewer ? oldItem.lastMessageIsOutgoing : newItem.lastMessageIsOutgoing,
    lastMessageRead: isOldNewer ? oldItem.lastMessageRead : newItem.lastMessageRead,
    lastMessageMediaType: isOldNewer ? (oldItem.lastMessageMediaType || newItem.lastMessageMediaType) : (newItem.lastMessageMediaType || oldItem.lastMessageMediaType),
    lastMessageThumb: isOldNewer ? (oldItem.lastMessageThumb || newItem.lastMessageThumb) : (newItem.lastMessageThumb || oldItem.lastMessageThumb),
    lastMessageSticker: isOldNewer ? (oldItem.lastMessageSticker || newItem.lastMessageSticker) : (newItem.lastMessageSticker || oldItem.lastMessageSticker),
    avatarUrl: newItem.avatarUrl || oldItem.avatarUrl,
  }
}

export function sortDialogList(list: DialogItem[]): DialogItem[] {
  const pinned = list.filter((d) => d.isPinned)
  const unpinned = list.filter((d) => !d.isPinned)
  unpinned.sort((a, b) => {
    const tsA = (a.lastMessageDate || 0) < 1e11 ? (a.lastMessageDate || 0) * 1000 : (a.lastMessageDate || 0)
    const tsB = (b.lastMessageDate || 0) < 1e11 ? (b.lastMessageDate || 0) * 1000 : (b.lastMessageDate || 0)
    return tsB - tsA
  })
  return [...pinned, ...unpinned]
}

export const App: React.FC = () => {
  const { isRTL } = useI18n()
  const isMobile = useIsMobile(768)
  const [isLoaded, setIsLoaded] = useState(false)
  const [accounts, setAccounts] = useState<AccountInfo[]>([])
  const accountsRef = useRef<AccountInfo[]>([])
  useEffect(() => {
    accountsRef.current = accounts
  }, [accounts])
  const [activeAccountId, setActiveAccountId] = useState<string | null>(null)
  const activeAccountIdRef = useRef<string | null>(null)
  useEffect(() => {
    activeAccountIdRef.current = activeAccountId
  }, [activeAccountId])
  const [dialogsByAccount, setDialogsByAccount] = useState<Record<string, DialogItem[]>>({})
  const dialogsByAccountRef = useRef<Record<string, DialogItem[]>>({})
  useEffect(() => {
    dialogsByAccountRef.current = dialogsByAccount
  }, [dialogsByAccount])
  const [activeChatId, setActiveChatId] = useState<string | null>(null)
  const activeChatIdRef = useRef<string | null>(null)
  useEffect(() => {
    activeChatIdRef.current = activeChatId
  }, [activeChatId])
  const [activeNotifications, setActiveNotifications] = useState<ActiveNotificationItem[]>([])
  const readInboxMaxIdRef = useRef<Map<string, number>>(new Map())
  const [notificationHistory, setNotificationHistory] = useState<NotificationHistoryItem[]>(() => {
    try {
      const stored = localStorage.getItem('guidegram_notif_history')
      return stored ? JSON.parse(stored) : []
    } catch {
      return []
    }
  })
  const [isNotificationHistoryOpen, setIsNotificationHistoryOpen] = useState(false)
  const [isGlobalTrashVaultOpen, setIsGlobalTrashVaultOpen] = useState(false)
  const [initialScrollMsgId, setInitialScrollMsgId] = useState<number | null>(null)
  const [messagesByChat, setMessagesByChat] = useState<Record<string, MessageItem[]>>({})
  const messagesByChatRef = useRef<Record<string, MessageItem[]>>({})
  const recentChatOrderRef = useRef<string[]>([])
  const MAX_RECENT_CHATS_IN_MEMORY = 6
  const NON_ACTIVE_CHAT_TAIL_LIMIT = 40
  const ACTIVE_CHAT_REALTIME_TAIL_LIMIT = 500
  const chatMessagesKey = (accountId: string, chatId: string): string => `${accountId}:${chatId}`
  const touchRecentChatOrder = useCallback((msgKey: string): string[] => {
    const nextOrder = [msgKey, ...recentChatOrderRef.current.filter((k) => k !== msgKey)].slice(0, MAX_RECENT_CHATS_IN_MEMORY)
    recentChatOrderRef.current = nextOrder
    return nextOrder
  }, [])
  const pruneMessagesByChat = useCallback((
    map: Record<string, MessageItem[]>,
    activeKey: string
  ): Record<string, MessageItem[]> => {
    const keepOrder = touchRecentChatOrder(activeKey)
    const keepSet = new Set(keepOrder)
    let changed = false
    const next: Record<string, MessageItem[]> = {}
    for (const k of Object.keys(map)) {
      if (k === activeKey || keepSet.has(k)) {
        const list = map[k] || []
        if (k !== activeKey && list.length > NON_ACTIVE_CHAT_TAIL_LIMIT) {
          next[k] = list.slice(-NON_ACTIVE_CHAT_TAIL_LIMIT)
          changed = true
        } else {
          next[k] = list
        }
      } else {
        changed = true
      }
    }
    return changed ? next : map
  }, [touchRecentChatOrder])
  const findAccountMessageKeys = (keys: string[], accountId: string, chatId?: string): string[] => {
    const prefix = `${accountId}:`
    return keys.filter((k) => {
      if (!k.startsWith(prefix)) return false
      if (!chatId) return true
      const keyChatId = k.slice(prefix.length)
      return keyChatId === chatId || isPeerMatch(keyChatId, chatId)
    })
  }
  useEffect(() => {
    messagesByChatRef.current = messagesByChat
  }, [messagesByChat])

  const [activeTab, setActiveTab] = useState<TabCategory>('all')
  const [cloudFolders, setCloudFolders] = useState<CloudFolderItem[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [ghostMode, setGhostMode] = useState(false)
  const ghostModeRef = useRef(false)
  useEffect(() => {
    ghostModeRef.current = ghostMode
  }, [ghostMode])
  const [config, setConfig] = useState<AppConfig | null>(null)
  const [a11yAnnouncement, setA11yAnnouncement] = useState<string>('')

  // Modals state
  const [isAddAccountOpen, setIsAddAccountOpen] = useState(false)
  const [isProxyModalOpen, setIsProxyModalOpen] = useState(false)
  const [proxyToImport, setProxyToImport] = useState<string | undefined>(undefined)
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const [settingsInitialTab, setSettingsInitialTab] = useState<'general' | 'mcp' | 'business' | 'profile' | 'notifications' | 'privacy' | 'chat' | 'advanced' | 'features'>('general')
  const [isContactChangesOpen, setIsContactChangesOpen] = useState(false)
  const [isMcpHubOpen, setIsMcpHubOpen] = useState(false)
  const [isOwnedAssetsOpen, setIsOwnedAssetsOpen] = useState(false)
  const [isUnifiedInboxOpen, setIsUnifiedInboxOpen] = useState(false)
  const [isCloseConfirmOpen, setIsCloseConfirmOpen] = useState(false)
  const [isMainMenuOpen, setIsMainMenuOpen] = useState(false)
  const [isMyProfileOpen, setIsMyProfileOpen] = useState(false)
  const [isAccountExportOpen, setIsAccountExportOpen] = useState(false)
  const [isAccountImportOpen, setIsAccountImportOpen] = useState(false)
  const [isTonWalletOpen, setIsTonWalletOpen] = useState(false)
  const [isContactsOpen, setIsContactsOpen] = useState(false)
  const [isCallsOpen, setIsCallsOpen] = useState(false)
  const [isSupportModalOpen, setIsSupportModalOpen] = useState(false)
  const [isShortcutsModalOpen, setIsShortcutsModalOpen] = useState(false)
  const [isFolderManagerOpen, setIsFolderManagerOpen] = useState(false)
  // Master Passcode Lock & Security Shield
  const [isAppLocked, setIsAppLocked] = useState(false)
  const [isPasscodeConfigured, setIsPasscodeConfigured] = useState(false)
  const [vpnDropPrompt, setVpnDropPrompt] = useState<{
    accountId: string
    autoConnected: boolean
    proxy: ProxyConfig & { pingMs?: number }
  } | null>(null)

  useEffect(() => {
    const checkPasscode = async () => {
      try {
        if (window.guidegram?.passcode?.getStatus) {
          const st = await window.guidegram.passcode.getStatus()
          setIsPasscodeConfigured(Boolean(st.isPasscodeSet))
          if (st.isPasscodeSet && st.isLocked) {
            setIsAppLocked(true)
          }
        } else {
          const local = localStorage.getItem('guidegram_local_passcode')
          if (local) {
            setIsPasscodeConfigured(true)
            setIsAppLocked(true)
          }
        }
      } catch (err) {
        console.warn('[App] Passcode check error:', err)
      }
    }
    checkPasscode()
  }, [])

  useEffect(() => {
    if (!isSettingsOpen) {
      if (window.guidegram?.passcode?.getStatus) {
        window.guidegram.passcode.getStatus().then((st) => {
          setIsPasscodeConfigured(Boolean(st.isPasscodeSet))
        }).catch(() => {})
      } else {
        setIsPasscodeConfigured(!!localStorage.getItem('guidegram_local_passcode'))
      }
    }
  }, [isSettingsOpen])

  // Freeze heavy animation loops and CSS painters when app is hidden / minimized in background
  useEffect(() => {
    const handleVisibility = () => {
      if (document.hidden) {
        document.documentElement.classList.add('app-hidden')
      } else {
        document.documentElement.classList.remove('app-hidden')
      }
    }
    handleVisibility()
    document.addEventListener('visibilitychange', handleVisibility)
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility)
    }
  }, [])

  // CAP-022: Flush any pending deferred-commit undo actions before window unload
  useEffect(() => {
    const handleBeforeUnload = () => {
      if (undoActionQueue.hasPending()) {
        void undoActionQueue.flushAll()
      }
    }
    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload)
    }
  }, [])

  const handleManualLockApp = async () => {
    try {
      if (window.guidegram?.passcode?.lock) {
        await window.guidegram.passcode.lock()
      }
    } catch {}
    setIsAppLocked(true)
  }
  const [createChatState, setCreateChatState] = useState<{ isOpen: boolean; mode: 'group' | 'channel' }>({
    isOpen: false,
    mode: 'group',
  })
  const [forwardMessage, setForwardMessage] = useState<MessageItem | null>(null)
  const [forwardMessagesList, setForwardMessagesList] = useState<MessageItem[] | null>(null)
  const [viewingUserProfile, setViewingUserProfile] = useState<{
    peerId: string
    initialDetails?: Partial<ChatDetails>
  } | null>(null)
  const [isLoadingDialogs, setIsLoadingDialogs] = useState(false)
  const [isLoadingMoreDialogs, setIsLoadingMoreDialogs] = useState(false)
  const isLoadingMoreDialogsRef = useRef(false)
  const isBackgroundSyncingDialogsRef = useRef(false)
  const backgroundSyncTimerRef = useRef<any>(null)
  const hasMoreDialogsRef = useRef(true)

  // Resizable Sidebar Splitter State (default 320px, min 240px, max 550px)
  const [sidebarWidth, setSidebarWidth] = useState<number>(() => {
    const saved = localStorage.getItem('guidegram_sidebar_width')
    return saved ? Math.min(550, Math.max(240, parseInt(saved, 10))) : 320
  })
  const [isResizingSidebar, setIsResizingSidebar] = useState(false)

  // Mouse move and mouse up listeners for sidebar dragging
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isResizingSidebar) return
      // The AccountDock width is 64px (w-16)
      const newWidth = Math.min(550, Math.max(240, e.clientX - 64))
      setSidebarWidth(newWidth)
    }

    const handleMouseUp = () => {
      if (isResizingSidebar) {
        setIsResizingSidebar(false)
        localStorage.setItem('guidegram_sidebar_width', sidebarWidth.toString())
      }
    }

    if (isResizingSidebar) {
      window.addEventListener('mousemove', handleMouseMove)
      window.addEventListener('mouseup', handleMouseUp)
    }
    return () => {
      window.removeEventListener('mousemove', handleMouseMove)
      window.removeEventListener('mouseup', handleMouseUp)
    }
  }, [isResizingSidebar, sidebarWidth])

  // Auto-Update & What's New State
  const [updateInfo, setUpdateInfo] = useState<UpdateInfo | null>(null)
  const [whatsNewVersion, setWhatsNewVersion] = useState<string | null>(null)
  const [isCheckingUpdate, setIsCheckingUpdate] = useState(false)
  const [appToast, setAppToast] = useState<string | null>(null)
  const appToastTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const triggerAppToast = useCallback((msg: string, duration = 2800) => {
    if (appToastTimeoutRef.current) clearTimeout(appToastTimeoutRef.current)
    setAppToast(msg)
    appToastTimeoutRef.current = setTimeout(() => {
      setAppToast(null)
    }, duration)
  }, [])
  const lastUpdateCheckRef = useRef<number>(0)
  const isAutoConnectingVpnRef = useRef<boolean>(false)

  // Periodic 60-Minute Background Update Scanner (Zero-Data-Loss Invariant)
  useEffect(() => {
    const checkBgUpdate = async () => {
      try {
        if (window.guidegram?.checkForUpdates) {
          const res = await window.guidegram.checkForUpdates()
          if (res?.hasUpdate) {
            setUpdateInfo(res)
          }
        }
      } catch (err) {
        console.warn('[App] Periodic 60m update check error:', err)
      }
    }

    const initialTimer = setTimeout(checkBgUpdate, 15000)
    const intervalTimer = setInterval(checkBgUpdate, 60 * 60 * 1000)

    return () => {
      clearTimeout(initialTimer)
      clearInterval(intervalTimer)
    }
  }, [])

  // Persist notification history to localStorage
  useEffect(() => {
    try {
      localStorage.setItem('guidegram_notif_history', JSON.stringify(notificationHistory.slice(0, 150)))
    } catch (_) {}
  }, [notificationHistory])

  // Sync active notifications with desktop monitor corner window
  useEffect(() => {
    if (window.guidegram?.syncDesktopNotifications) {
      window.guidegram.syncDesktopNotifications({
        notifications: activeNotifications,
        position: config?.notificationPosition || 'bottom-right',
        privacyMode: config?.notificationPrivacyMode || 'full',
        quickReplyEnabled: config?.notificationQuickReply !== false,
      }).catch(() => {})
    }
  }, [activeNotifications, config?.notificationPosition, config?.notificationPrivacyMode, config?.notificationQuickReply])

  const handleManualCheckUpdate = async () => {
    const now = Date.now()
    if (now - lastUpdateCheckRef.current < 20000) {
      setAppToast('Please wait a moment before checking updates again.')
      setTimeout(() => setAppToast(null), 3000)
      return
    }
    lastUpdateCheckRef.current = now
    setIsCheckingUpdate(true)
    setAppToast('Checking for Guidegram updates...')
    try {
      if (window.guidegram?.checkForUpdates) {
        const res = await window.guidegram.checkForUpdates()
        if (res?.hasUpdate) {
          setUpdateInfo(res)
          setAppToast(`New version v${res.latestVersion} found!`)
        } else {
          setAppToast(`Guidegram is up to date (v${res?.currentVersion || '2.1.0'}).`)
        }
      } else {
        setAppToast('Update check service is offline.')
      }
    } catch {
      setAppToast('Unable to check for updates. Please verify your network/proxy.')
    } finally {
      setIsCheckingUpdate(false)
      setTimeout(() => setAppToast(null), 4000)
    }
  }

  const handleToggleGhostMode = async () => {
    const nextMode = !ghostMode
    ghostModeRef.current = nextMode
    setGhostMode(nextMode)
    setAppToast(nextMode ? 'Ghost Mode ON: Invisible typing & reading enabled' : 'Ghost Mode OFF')
    setTimeout(() => setAppToast(null), 3000)
    try {
      if (window.guidegram?.updateConfig) {
        await window.guidegram.updateConfig({ ghostMode: nextMode })
      }
    } catch (err) {
      console.warn('[App] Failed to save ghostMode to config:', err)
    }
  }

  // Defer ChatViewport chunk prefetch past startup + initial ChatList scroll window
  useEffect(() => {
    let cancelled = false
    let idleId: number | null = null
    const timerId = window.setTimeout(() => {
      if (cancelled) return
      const ric = (window as unknown as { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number }).requestIdleCallback
      if (typeof ric === 'function') {
        idleId = ric(() => {
          if (!cancelled) void import('./components/ChatViewport')
        }, { timeout: 2000 })
      } else {
        void import('./components/ChatViewport')
      }
    }, 5500)
    return () => {
      cancelled = true
      window.clearTimeout(timerId)
      const cic = (window as unknown as { cancelIdleCallback?: (id: number) => void }).cancelIdleCallback
      if (idleId !== null && typeof cic === 'function') cic(idleId)
    }
  }, [])

  // Initial Data Load
  useEffect(() => {
    const compareSemver = (a: string, b: string): number => {
      const pa = a.split('.').map((n) => parseInt(n, 10) || 0)
      const pb = b.split('.').map((n) => parseInt(n, 10) || 0)
      for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
        const na = pa[i] || 0
        const nb = pb[i] || 0
        if (na > nb) return 1
        if (na < nb) return -1
      }
      return 0
    }

    const restoreAppearancePreferences = () => {
      try {
        const savedWp = localStorage.getItem('guidegram_chat_wallpaper')
        if (savedWp) {
          document.documentElement.style.setProperty('--chat-wallpaper', savedWp)
        }
        const savedTheme = localStorage.getItem('guidegram_theme_mode')
        if (savedTheme) {
          document.documentElement.setAttribute('data-chat-theme', savedTheme)
        }
        const savedFont = localStorage.getItem('guidegram_font_family')
        if (savedFont && savedFont !== 'Default') {
          const fontMap: Record<string, string> = {
            Vazirmatn: "'Vazirmatn', sans-serif",
            Inter: "'Inter', sans-serif",
            Roboto: "'Roboto', sans-serif",
            'Segoe UI': "'Segoe UI', sans-serif",
            'Fira Code': "'Fira Code', monospace",
          }
          if (fontMap[savedFont]) {
            document.body.style.fontFamily = fontMap[savedFont]
          }
        }
      } catch (_) {}
    }

    const warmSecondaryCachedDialogs = (allAccounts: AccountInfo[], primaryId: string) => {
      if (!window.guidegram?.getCachedDialogs) return
      const otherAccounts = allAccounts.filter((a) => a.id !== primaryId)
      if (otherAccounts.length === 0) return
      setTimeout(async () => {
        const warmedMap: Record<string, DialogItem[]> = {}
        const BATCH = 4
        for (let i = 0; i < otherAccounts.length; i += BATCH) {
          const chunk = otherAccounts.slice(i, i + BATCH)
          await Promise.all(
            chunk.map(async (acc) => {
              try {
                const cached = await window.guidegram.getCachedDialogs(acc.id)
                if (cached && cached.length > 0) {
                  warmedMap[acc.id] = cached
                }
              } catch (_) {}
            })
          )
        }
        if (Object.keys(warmedMap).length > 0) {
          setDialogsByAccount((prev) => ({ ...prev, ...warmedMap }))
        }
      }, 600)
    }

    const checkWhatsNewVersion = () => {
      if (!window.guidegram?.getAppVersion) return
      window.guidegram
        .getAppVersion()
        .then((ver) => {
          const currentVer = ver || '1.8.0'
          const lastSeenKey = 'guidegram_last_seen_version'
          const lastSeenVer = localStorage.getItem(lastSeenKey)
          if (lastSeenVer && compareSemver(currentVer, lastSeenVer) > 0) {
            setWhatsNewVersion(currentVer)
          }
          localStorage.setItem(lastSeenKey, currentVer)
        })
        .catch(() => {})
    }

    const initApp = async () => {
      restoreAppearancePreferences()
      try {
        if (!window.guidegram) {
          return
        }

        let queryAccountId: string | null = null
        try {
          const urlParams = new URLSearchParams(window.location.search)
          queryAccountId = urlParams.get('accountId')
        } catch (_) {}

        let accs: AccountInfo[] = []
        let cfg: AppConfig | null = null
        let bootstrapDialogs: DialogItem[] | null = null
        let bootstrapActiveId: string | null = null

        // Fast-path single IPC roundtrip in Tauri v2 runtime (<10ms from SQLite)
        let usedBootstrap = false
        if (isTauriRuntime()) {
          try {
            const payload = await invokeRust<BootstrapPayload>('bootstrap_state')
            if (payload && Array.isArray(payload.accounts)) {
              usedBootstrap = true
              accs = payload.accounts
              cfg = payload.config ?? null
              bootstrapActiveId = payload.activeAccountId ?? null
              if (Array.isArray(payload.cachedDialogs) && payload.cachedDialogs.length > 0) {
                bootstrapDialogs = payload.cachedDialogs
              }
              if (payload.passcodeStatus) {
                setIsPasscodeConfigured(Boolean(payload.passcodeStatus.isPasscodeSet))
                if (payload.passcodeStatus.isPasscodeSet && payload.passcodeStatus.isLocked) {
                  setIsAppLocked(true)
                }
              }
            }
          } catch (_) {
            // Graceful fallback when bootstrap_state isn't registered yet during parallel builds
          }
        }

        if (!usedBootstrap) {
          const [accsRes, cfgRes] = await Promise.allSettled([
            window.guidegram.getAccounts(),
            window.guidegram.getConfig(),
          ])
          accs = accsRes.status === 'fulfilled' && Array.isArray(accsRes.value) ? accsRes.value : []
          cfg = cfgRes.status === 'fulfilled' ? cfgRes.value ?? null : null
        }

        setAccounts(accs)
        if (cfg) {
          setConfig(cfg)
          const initialGhost = cfg.ghostMode || false
          ghostModeRef.current = initialGhost
          setGhostMode(initialGhost)
        }

        let primaryAccount: AccountInfo | undefined
        if (accs.length > 0) {
          const targetByQuery = queryAccountId ? accs.find((a) => a.id === queryAccountId) : undefined
          const targetByBootstrap = bootstrapActiveId ? accs.find((a) => a.id === bootstrapActiveId) : undefined
          primaryAccount =
            targetByQuery ||
            targetByBootstrap ||
            accs.find((a) => a.status === 'connected') ||
            accs[0]
          setActiveAccountId(primaryAccount.id)

          if (
            bootstrapDialogs &&
            bootstrapDialogs.length > 0 &&
            (!bootstrapActiveId || primaryAccount.id === bootstrapActiveId)
          ) {
            setDialogsByAccount((prev) => ({ [primaryAccount!.id]: bootstrapDialogs!, ...prev }))
          } else if (window.guidegram?.getCachedDialogs) {
            try {
              const activeCached = await window.guidegram.getCachedDialogs(primaryAccount.id)
              if (activeCached && activeCached.length > 0) {
                setDialogsByAccount((prev) => ({ [primaryAccount!.id]: activeCached, ...prev }))
              }
            } catch (_) {}
          }
        }

        // Unblock interactive UI immediately — never wait on remote MTProto sync or secondary accounts
        setIsLoaded(true)

        if (primaryAccount) {
          const hasHydratedPrimary = Boolean(bootstrapDialogs && bootstrapDialogs.length > 0)
          const runPostPaintSync = () => {
            warmSecondaryCachedDialogs(accs, primaryAccount!.id)
            if (primaryAccount!.status === 'connected') {
              void loadDialogsForAccount(primaryAccount!.id)
            }
          }
          if (hasHydratedPrimary) {
            // Let initial virtualized list paint first frame before background MTProto dialog refresh & sort
            requestAnimationFrame(() => {
              setTimeout(runPostPaintSync, 350)
            })
          } else {
            runPostPaintSync()
          }
        }
        checkWhatsNewVersion()
      } catch (err) {
        console.error('App init error:', err)
      } finally {
        setIsLoaded(true)
      }
    }

    initApp()

    // Dynamically toggle performance optimization class (64Gram)
    if (config?.disableAnimations) {
      document.documentElement.classList.add('disable-animations')
    } else {
      document.documentElement.classList.remove('disable-animations')
    }

    // Realtime listeners
    let unsubscribeMsg: (() => void) | undefined
    let unsubscribeUpdate: (() => void) | undefined
    let unsubscribeAccountUpdated: (() => void) | undefined
    let unsubscribeAccountsLoaded: (() => void) | undefined
    let unsubscribeDialogMute: (() => void) | undefined
    let unsubscribeMute: (() => void) | undefined
    let unsubscribeReadHistory: (() => void) | undefined
    let unsubscribeUnreadCount: (() => void) | undefined
    let unsubscribeMsgDeleted: (() => void) | undefined
    let unsubscribeMsgEdited: (() => void) | undefined
    let unsubscribeReadOutbox: (() => void) | undefined
    let unsubscribeAvatarUpdated: (() => void) | undefined
    let unsubscribeDialogsUpdated: (() => void) | undefined
    let unsubscribeMediaDownloaded: (() => void) | undefined
    let unsubscribeDraftUpdated: (() => void) | undefined

    if (window.guidegram?.on) {
      unsubscribeMsg = window.guidegram.on('telegram:new-message', (payload: any) => {
        const { accountId, chatId, message } = payload
        const isCurrentActive = Boolean(
          accountId &&
          activeAccountIdRef.current &&
          accountId === activeAccountIdRef.current &&
          activeChatIdRef.current && (
            chatId === activeChatIdRef.current ||
            isPeerMatch(String(chatId), String(activeChatIdRef.current))
          )
        )

        // Telegram Desktop Resource Optimization:
        // Only load and allocate messages in React state if the user is currently viewing this chat!
        // Unopened chats only receive unreadCount and topMessage updates in dialogsByAccount,
        // preventing thousands of background group/channel messages from filling up RAM.
        if (isCurrentActive) {
          const msgKey = chatMessagesKey(accountId, String(activeChatIdRef.current || chatId))
          setMessagesByChat((prev) => {
            const list = prev[msgKey] || []
            const existingIdx = list.findIndex((m) => m.id === message?.id)
            let nextList: MessageItem[]
            if (existingIdx !== -1) {
              nextList = [...list]
              nextList[existingIdx] = { ...nextList[existingIdx], ...message }
            } else {
              nextList = [...list, message]
            }
            nextList.sort((a, b) => (a.date - b.date) || (a.id - b.id))
            if (nextList.length > ACTIVE_CHAT_REALTIME_TAIL_LIMIT) {
              nextList = nextList.slice(-ACTIVE_CHAT_REALTIME_TAIL_LIMIT)
            }
            return pruneMessagesByChat({ ...prev, [msgKey]: nextList }, msgKey)
          })
        }
        const targetDialog = dialogsByAccountRef.current[accountId]?.find(
          (d) => d.id === String(chatId) || isPeerMatch(d.id, String(chatId))
        )
        const isChannel = Boolean(targetDialog?.isChannel || (payload as any)?.chatInfo?.isChannel)
        const isGroup = Boolean(targetDialog?.isGroup || (payload as any)?.chatInfo?.isGroup)

        const currentAcc = accountsRef.current.find((a) => a.id === accountId)
        const isBotAccount = Boolean(currentAcc?.isBot)

        // MTProto Chat Mute Status (Official Telegram Specification):
        // 1. If user explicitly muted/unmuted in their dialog list, respect that decision first.
        // 2. Otherwise respect payload's MTProto notify settings.
        // 3. Channels and bot accounts are muted by default.
        // 4. Private chats (PV) and groups are unmuted by default.
        const isLeftChat = Boolean((payload as any)?.chatInfo?.isLeft)
        const payloadMuted = (payload as any)?.chatInfo?.isMuted
        let isChatMuted = false

        if (isLeftChat) {
          isChatMuted = true
        } else if (targetDialog?.isMuted !== undefined) {
          isChatMuted = Boolean(targetDialog.isMuted)
        } else if (payloadMuted !== undefined) {
          isChatMuted = Boolean(payloadMuted)
        } else if (isChannel || isBotAccount) {
          isChatMuted = true
        } else {
          isChatMuted = false
        }

        const currentCfg = configRef.current
        const notifsAllowed = currentCfg?.notificationsEnabled !== false
        const typeAllowed = isChannel
          ? Boolean(currentCfg?.notificationChannels)
          : isGroup
          ? currentCfg?.notificationGroups !== false
          : currentCfg?.notificationPrivateChats !== false

        const isUserLookingAtChat =
          accountId === activeAccountIdRef.current &&
          Boolean(activeChatIdRef.current && (chatId === activeChatIdRef.current || isPeerMatch(String(chatId), String(activeChatIdRef.current)))) &&
          document.hasFocus()

        // -------------------------------------------------------------
        // Telegram Official Client Specification Notification Gate:
        // -------------------------------------------------------------
        // 1. Never notify for outgoing messages (sent by self on any session)
        // 2. Never notify for Telegram service messages (messageService: joins, leaves, pins, call status)
        // 3. Never notify for silent messages (MTProto silent flag)
        // 4. Never notify if user is currently looking at this chat and window is focused
        // 5. In muted chats (groups, channels, or private chats with muteUntil > now):
        //    ONLY notify if the message is an authentic mention (msg.isMention) or reply to me
        // 6. In unmuted chats: notify if chat category is allowed, or if mentioned
        // -------------------------------------------------------------
        const isOutgoing = Boolean(message?.isOutgoing)
        const isService = Boolean(message?.isService || message?.actionType)
        const isSilent = Boolean(message?.isSilent)

        // Authentic Telegram mention: MTProto server-calculated isMention flag,
        // or entity mention matching current account username/id
        const myUsername = currentAcc?.username?.toLowerCase().replace(/^@/, '')
        const myId = currentAcc?.id
        const rawText = message?.text || ''

        const isMention = Boolean(
          message?.isMention ||
          (myUsername && rawText.toLowerCase().includes(`@${myUsername}`)) ||
          (message?.entities || []).some(
            (e: any) =>
              (e.type === 'mention' && myUsername && rawText.substring(e.offset, e.offset + e.length).toLowerCase() === `@${myUsername}`) ||
              (e.type === 'text_mention' && myId && String(e.userId) === String(myId))
          ) ||
          (myId && message?.replyTo?.senderId && String(message.replyTo.senderId) === String(myId))
        )

        const isCatchUp = Boolean((payload as any)?.isCatchUp)
        const msgTimestampMs = message?.date ? (message.date < 1e11 ? message.date * 1000 : message.date) : Date.now()
        const isStaleMessage = (Date.now() - msgTimestampMs) > 90_000
        const getLatestReadMaxId = () => {
          const dialogMax = targetDialog?.readInboxMaxId || 0
          const refKey = `${accountId}_${chatId}`
          let refMax = readInboxMaxIdRef.current.get(refKey) || 0
          if (!refMax && String(chatId).startsWith('-')) {
            const bare = String(chatId).replace(/^-100/, '').replace(/^-/, '')
            refMax = Math.max(
              readInboxMaxIdRef.current.get(`${accountId}_-100${bare}`) || 0,
              readInboxMaxIdRef.current.get(`${accountId}_-${bare}`) || 0
            )
          }
          const latestDialog = dialogsByAccountRef.current[accountId]?.find(
            (d) => d.id === String(chatId) || isPeerMatch(d.id, String(chatId))
          )
          return Math.max(dialogMax, refMax, latestDialog?.readInboxMaxId || 0)
        }
        const isAlreadyRead = Boolean(
          message?.id && Number(message.id) <= getLatestReadMaxId()
        )

        let shouldNotify = false
        if (!isLeftChat && !isCatchUp && !isStaleMessage && !isAlreadyRead && !isOutgoing && !isService && !isSilent && !isUserLookingAtChat && notifsAllowed) {
          if (isChatMuted) {
            // Muted chats in Telegram ONLY notify on direct mentions/replies
            // For bot accounts, incoming bot traffic never notifies unless explicitly unmuted
            shouldNotify = isBotAccount ? false : isMention
          } else {
            // Unmuted chats notify if the category is allowed, or if mentioned
            shouldNotify = typeAllowed || isMention
          }
        }

        if (shouldNotify) {
          if (currentCfg?.soundEnabled !== false) {
            playNotificationSound(currentCfg?.notificationTone || 'classic') // playNotificationSound()
          }
          if (currentCfg?.notificationFlashTaskbar !== false && !document.hasFocus()) {
            window.guidegram?.flashWindow?.(true)
          }

          const sender = message?.senderName || targetDialog?.title || 'Someone'
          const summaryText = message?.text || (message?.mediaType ? `[${message.mediaType}]` : '')

          // Record in Notification History
          setNotificationHistory((prev) => {
            const histItem: NotificationHistoryItem = {
              id: `hist_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
              accountId,
              chatId,
              messageId: message?.id,
              senderName: sender,
              chatTitle: targetDialog?.title,
              avatarUrl: targetDialog?.avatarUrl,
              text: summaryText,
              mediaType: message?.mediaType,
              date: msgTimestampMs,
              isRead: false,
              isGroup,
              isChannel,
              thumbUrl: message?.strippedThumb || message?.mediaThumbnailUrl,
              photoUrl: message?.mediaUrl,
            }
            return [histItem, ...prev].slice(0, 150)
          })

          // Ultra-fast auto-download for incoming photos in private chats so they are cached locally immediately
          if (message?.mediaType === 'photo' && !isGroup && !isChannel && message?.id && !isOutgoing) {
            window.guidegram?.downloadMedia?.(accountId, chatId, message.id, false)
              .then((dlUrl) => {
                if (dlUrl) {
                  setNotificationHistory((prev) =>
                    prev.map((h) =>
                      h.accountId === accountId && h.chatId === chatId && h.messageId === message.id
                        ? { ...h, photoUrl: dlUrl }
                        : h
                    )
                  )
                }
              })
              .catch(() => {})
          }

          setActiveNotifications((prev) => {
            const maxStack = currentCfg?.notificationMaxStack || 3
            const existingIdx = prev.findIndex((n) => n.chatId === chatId && n.accountId === accountId)

            if (existingIdx !== -1 && currentCfg?.notificationBatching !== false) {
              const updated = [...prev]
              const old = updated[existingIdx]
              updated[existingIdx] = {
                ...old,
                text: summaryText,
                messageId: message?.id,
                date: msgTimestampMs,
                batchCount: (old.batchCount || 1) + 1,
              }
              return updated
            } else {
              const newItem: ActiveNotificationItem = {
                id: `notif_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
                accountId,
                chatId,
                messageId: message?.id,
                senderName: sender,
                chatTitle: targetDialog?.title,
                avatarUrl: targetDialog?.avatarUrl,
                text: summaryText,
                mediaType: message?.mediaType,
                date: msgTimestampMs,
                isGroup,
                isChannel,
                batchCount: 1,
              }
              const next = [newItem, ...prev.filter((n) => n.chatId !== chatId)]
              return next.slice(0, maxStack)
            }
          })
        }
        if (!message?.isOutgoing) {
          const sender = message?.senderName || 'Someone'
          const summary = message?.text || (message?.mediaType ? `sent a ${message.mediaType}` : 'sent a message')
          setA11yAnnouncement(`New message from ${sender}: ${summary}`)
        }
        setDialogsByAccount((prev) => {
          const list = prev[accountId] || []
          if ((!prev[accountId] || prev[accountId].length === 0) && window.guidegram?.getCachedDialogs) {
            window.guidegram.getCachedDialogs(accountId).then((cached) => {
              if (cached && cached.length > 0) {
                setDialogsByAccount((latest) => {
                  const currentList = latest[accountId] || []
                  const mergedMap = new Map<string, DialogItem>()
                  for (const d of cached) mergedMap.set(d.id, d)
                  for (const d of currentList) {
                    const existing = mergedMap.get(d.id)
                    mergedMap.set(d.id, existing ? mergeDialogPair(existing, d) : d)
                  }
                  return { ...latest, [accountId]: sortDialogList(Array.from(mergedMap.values())) }
                })
              }
            }).catch(() => {})
          }
          const msgDate = message?.date ? (message.date < 1e11 ? message.date * 1000 : message.date) : Date.now()
          const mediaFileName = (message as any)?.mediaFileName || (message as any)?.fileName || ''
          let fallbackText = ''
          if (message?.mediaType === 'document') {
            fallbackText = mediaFileName ? `📄 ${mediaFileName}` : '📄 [File]'
          } else if (message?.mediaType === 'audio') {
            fallbackText = (message as any)?.mediaTitle ? `🎵 ${(message as any).mediaTitle}` : (mediaFileName ? `🎵 ${mediaFileName}` : '[Audio]')
          } else if (message?.mediaType === 'photo') {
            fallbackText = '[Photo]'
          } else if (message?.mediaType === 'video') {
            fallbackText = '[Video]'
          } else if (message?.mediaType === 'voice') {
            fallbackText = '[Voice message]'
          } else if (message?.mediaType === 'round_video') {
            fallbackText = '[Video message]'
          } else if (message?.mediaType) {
            fallbackText = `[${message.mediaType}]`
          }

          const msgText = message?.text
            ? (message.mediaType === 'document' ? `📄 ${message.text}` : message.text)
            : fallbackText
          const isOutgoing = Boolean(message?.isOutgoing)
          const currentAcc = accountsRef.current.find((a) => a.id === accountId)
          const isSavedChatId =
            chatId === accountId ||
            (currentAcc?.id && isPeerMatch(chatId, currentAcc.id))
          const isCurrentActiveChat = Boolean(
            accountId &&
            activeAccountIdRef.current &&
            accountId === activeAccountIdRef.current &&
            activeChatIdRef.current &&
            (chatId === activeChatIdRef.current || isPeerMatch(String(chatId), String(activeChatIdRef.current)))
          )

          const exists = list.some((d) => d.id === chatId || isPeerMatch(d.id, chatId))

          if (isLeftChat) {
            if (!exists) return prev
            return {
              ...prev,
              [accountId]: list.filter((d) => d.id !== chatId && !isPeerMatch(d.id, chatId)),
            }
          }

          let updatedList: DialogItem[]
          if (!exists) {
            const chatInfo = (payload as any)?.chatInfo
            const isSaved =
              Boolean(isSavedChatId) ||
              chatInfo?.title?.toLowerCase() === 'saved messages' ||
              chatInfo?.title === 'پیام‌های ذخیره‌شده'

            const cachedDialog = (dialogsByAccountRef.current[accountId] || []).find(
              (d) => d.id === chatId || isPeerMatch(d.id, chatId)
            )
            const wasContact = Boolean(cachedDialog?.isContact)
            const isContactCalculated = Boolean(
              chatInfo?.isContact ||
              (payload as any)?.message?.sender?.isContact ||
              wasContact
            )

            let dialogTitle = isSaved
              ? 'Saved Messages'
              : (chatInfo?.title && !chatInfo.title.startsWith('کاربر ') && !chatInfo.title.startsWith('User '))
                ? chatInfo.title
                : cachedDialog?.title

            if (!dialogTitle || dialogTitle === 'Chat' || dialogTitle.startsWith('کاربر ') || dialogTitle.startsWith('User ')) {
              if (message && !message.isOutgoing && (chatInfo?.isUser || !chatId.startsWith('-'))) {
                dialogTitle = message.senderName || `کاربر ${chatId}`
              } else if (cachedDialog?.title) {
                dialogTitle = cachedDialog.title
              } else {
                dialogTitle = chatId.startsWith('-') ? `گروه ${chatId}` : `کاربر ${chatId}`
              }
            }

            let dialogAvatar = chatInfo?.avatarUrl || cachedDialog?.avatarUrl
            if (!dialogAvatar && message && !message.isOutgoing && (chatInfo?.isUser || !chatId.startsWith('-'))) {
              dialogAvatar = message.senderAvatarUrl
            }

            const newDialog: DialogItem = {
              id: chatId,
              accountId,
              title: dialogTitle,
              unreadCount: isSaved ? 0 : (!isCurrentActiveChat && !message?.isOutgoing ? 1 : 0),
              unreadMentionsCount: 0,
              isMuted: isChatMuted,
              isUser: chatInfo?.isUser ?? cachedDialog?.isUser ?? true,
              isGroup: chatInfo?.isGroup ?? cachedDialog?.isGroup ?? false,
              isChannel: chatInfo?.isChannel ?? cachedDialog?.isChannel ?? false,
              isBroadcast: chatInfo?.isBroadcast ?? cachedDialog?.isBroadcast ?? false,
              isBot: chatInfo?.isBot ?? cachedDialog?.isBot ?? false,
              isContact: isContactCalculated,
              isPinned: cachedDialog?.isPinned || false,
              isSavedMessages: isSaved,
              avatarUrl: dialogAvatar,
              lastMessageText: msgText,
              lastMessageEntities: message?.entities,
              lastMessageDate: msgDate,
              lastMessageId: message?.id,
              lastMessageIsOutgoing: isOutgoing,
              lastMessageRead: isOutgoing ? false : true,
              lastMessageMediaType: message?.mediaType,
              lastMessageThumb: message?.mediaThumbnailUrl || message?.strippedThumb,
              lastMessageSticker: message?.mediaType === 'sticker' && (message as any)?.stickerId ? {
                id: (message as any).stickerId,
                accessHash: (message as any).stickerAccessHash || '',
                fileReferenceHex: (message as any).stickerFileReferenceHex || '',
                alt: message.text || '',
              } : undefined,
              avatarInitials: (dialogTitle || 'C').slice(0, 2).toUpperCase(),
            }
            updatedList = [newDialog, ...list]
          } else {
            updatedList = list.map((d) => {
              if (d.id === chatId || isPeerMatch(d.id, chatId)) {
                const isSaved =
                  Boolean(d.isSavedMessages) ||
                  Boolean(isSavedChatId) ||
                  d.title.toLowerCase() === 'saved messages' ||
                  d.title === 'پیام‌های ذخیره‌شده'

                const shouldIncrement = !isSaved && !isCurrentActiveChat && !message?.isOutgoing
                return {
                  ...d,
                  isMuted: d.isMuted !== undefined ? (d.isMuted || Boolean((payload as any)?.chatInfo?.isMuted)) : (payload as any)?.chatInfo?.isMuted,
                  isSavedMessages: d.isSavedMessages || isSaved,
                  isContact: Boolean(d.isContact || (payload as any)?.chatInfo?.isContact || (payload as any)?.message?.sender?.isContact),
                  avatarUrl: d.avatarUrl || (payload as any)?.chatInfo?.avatarUrl || (!message?.isOutgoing ? (payload as any)?.message?.senderAvatarUrl : undefined) || d.avatarUrl,
                  unreadCount: isSaved
                    ? 0
                    : shouldIncrement
                    ? d.unreadCount + 1
                    : (isOutgoing || isCurrentActiveChat ? 0 : d.unreadCount),
                  lastMessageText: msgText || d.lastMessageText,
                  lastMessageEntities: message?.entities !== undefined ? message.entities : d.lastMessageEntities,
                  lastMessageDate: msgDate,
                  lastMessageId: message?.id ?? d.lastMessageId,
                  lastMessageIsOutgoing: isOutgoing,
                  lastMessageRead: isOutgoing ? false : true,
                  lastMessageMediaType: message ? message.mediaType : d.lastMessageMediaType,
                  lastMessageThumb: message ? (message.mediaThumbnailUrl || message.strippedThumb || d.lastMessageThumb) : d.lastMessageThumb,
                  lastMessageSticker: message?.mediaType === 'sticker' && (message as any)?.stickerId ? {
                    id: (message as any).stickerId,
                    accessHash: (message as any).stickerAccessHash || '',
                    fileReferenceHex: (message as any).stickerFileReferenceHex || '',
                    alt: message.text || '',
                  } : d.lastMessageSticker,
                }
              }
              return d
            })
          }

          const seen = new Set<string>()
          const sortedDeduplicated: DialogItem[] = []
          for (const d of updatedList) {
            if (!seen.has(d.id)) {
              seen.add(d.id)
              sortedDeduplicated.push(d)
            }
          }

          return {
            ...prev,
            [accountId]: sortDialogList(sortedDeduplicated),
          }
        })
      })

      // Real-time Account Status and Hydration Listener
      const unsubscribeVpnDrop = window.guidegram.on('telegram:vpn-drop-detected', (payload: { accountId: string; autoConnected: boolean; proxy: ProxyConfig & { pingMs?: number } }) => {
        if (!payload?.proxy) return
        setVpnDropPrompt(payload)
        if (payload.autoConnected) {
          setTimeout(() => {
            setVpnDropPrompt((curr) => (curr?.accountId === payload.accountId ? null : curr))
          }, 6000)
        }
      })

      unsubscribeAccountUpdated = window.guidegram.on('telegram:account-updated', (payload: { account: AccountInfo }) => {
        const updated = payload.account
        if (!updated) return
        setAccounts((prev) => {
          const exists = prev.some((a) => a.id === updated.id)
          if (exists) {
            return prev.map((a) => (a.id === updated.id ? { ...a, ...updated } : a))
          }
          return [...prev, updated]
        })

        // Synchronize matching self / Saved Messages dialogs with new name / avatar
        setDialogsByAccount((prev) => {
          const list = prev[updated.id]
          if (!list) return prev
          let changed = false
          const next = list.map((d) => {
            if (d.id === updated.id || isPeerMatch(d.id, updated.id) || d.isSavedMessages) {
              changed = true
              return {
                ...d,
                avatarUrl: updated.avatarUrl !== undefined ? updated.avatarUrl : d.avatarUrl,
                title: d.isSavedMessages ? d.title : (updated.firstName || d.title),
              }
            }
            return d
          })
          return changed ? { ...prev, [updated.id]: next } : prev
        })

        setActiveAccountId((currentActive) => {
          if (!currentActive || currentActive === updated.id) {
            if (updated.status === 'connected') {
              loadDialogsForAccount(updated.id)
            }
            return updated.id
          }
          return currentActive
        })

        // Account status updated: logging only (accountManager handles per-account resilience)
        if (updated.status === 'disconnected') {
          console.log(`[App] Account ${updated.id} (${updated.firstName || ''}) status is disconnected`)
        }
      })

      // Real-time peer & account avatar updates
      unsubscribeAvatarUpdated = window.guidegram.on(
        'telegram:user-avatar-updated',
        (payload: { accountId: string; userId: string; avatarUrl?: string }) => {
          if (!payload) return
          const { accountId, userId, avatarUrl } = payload

          if (userId === accountId) {
            setAccounts((prev) => {
              const current = prev.find((a) => a.id === accountId)
              if (current && current.avatarUrl === avatarUrl) return prev
              return prev.map((acc) => (acc.id === accountId ? { ...acc, avatarUrl } : acc))
            })
          }

          setDialogsByAccount((prev) => {
            const list = prev[accountId]
            if (!list) return prev
            let changed = false
            const next = list.map((d) => {
              if (d.id === userId || isPeerMatch(d.id, userId) || (userId === accountId && d.isSavedMessages)) {
                if (d.avatarUrl === avatarUrl) return d
                changed = true
                return { ...d, avatarUrl }
              }
              return d
            })
            return changed ? { ...prev, [accountId]: next } : prev
          })
        }
      )

      // Accounts loaded initial batch
      unsubscribeAccountsLoaded = window.guidegram.on('telegram:accounts-loaded', (payload: { accounts: AccountInfo[] }) => {
        if (payload?.accounts && payload.accounts.length > 0) {
          setAccounts(payload.accounts)
          const firstConnected = payload.accounts.find((a) => a.status === 'connected')
          if (firstConnected) {
            setActiveAccountId((currentActive) => {
              if (!currentActive) {
                loadDialogsForAccount(firstConnected.id)
                return firstConnected.id
              }
              return currentActive
            })
          }
        }
      })

      // Real-time Dialog Mute Synchronization (Official Telegram Desktop parity)
      unsubscribeDialogMute = window.guidegram.on('telegram:dialog-mute-updated', (payload: any) => {
        const { accountId, chatId, isMuted } = payload || {}
        if (!accountId || !chatId) return
        setDialogsByAccount((prev) => {
          const list = prev[accountId] || []
          return {
            ...prev,
            [accountId]: list.map((d) => (d.id === chatId || isPeerMatch(d.id, chatId) ? { ...d, isMuted: Boolean(isMuted) } : d)),
          }
        })
      })

      // Real-time Dialog Rehydration (e.g. contact sync, offline catchup)
      unsubscribeDialogsUpdated = window.guidegram.on('telegram:dialogs-updated', (payload: { accountId: string; dialogs: DialogItem[] }) => {
        if (!payload?.accountId || !Array.isArray(payload.dialogs)) return
        setDialogsByAccount((prev) => {
          const existing = prev[payload.accountId] || []
          const map = new Map<string, DialogItem>()
          for (const d of existing) map.set(d.id, d)
          for (const d of payload.dialogs) {
            const old = map.get(d.id)
            map.set(d.id, old ? mergeDialogPair(old, d) : d)
          }
          return { ...prev, [payload.accountId]: sortDialogList(Array.from(map.values())) }
        })
      })

      // Hourly Auto-Update listener
      unsubscribeUpdate = window.guidegram.on('app:update-available', (info: UpdateInfo) => {
        setUpdateInfo(info)
      })

      // Deep-Link & Telegram URL handler (e.g. tg://proxy?..., tg://socks?...)
      const unsubscribeDeepLink = window.guidegram.on('protocol:deep-link', (payload: any) => {
        if (!payload) return
        if (
          payload.action === 'proxy' ||
          payload.action === 'socks' ||
          payload.rawUrl?.includes('proxy') ||
          payload.rawUrl?.includes('socks')
        ) {
          if (payload.rawUrl) {
            setProxyToImport(payload.rawUrl)
            setIsProxyModalOpen(true)
          }
        }
      })

      // Update completion celebration listener
      const unsubscribeUpdateInstalled = window.guidegram.on(
        'app:update-installed',
        (marker: { version: string }) => {
          setWhatsNewVersion(marker?.version || '1.8.0')
        }
      )

      // Real-time chat mute/unmute sync listener
      unsubscribeMute = window.guidegram.on(
        'telegram:chat-mute-toggled',
        (payload: { accountId: string; chatId: string; isMuted: boolean }) => {
          const { accountId, chatId, isMuted } = payload
          setDialogsByAccount((prev) => {
            const list = prev[accountId] || []
            return {
              ...prev,
              [accountId]: list.map((d) => (d.id === chatId || isPeerMatch(d.id, chatId) ? { ...d, isMuted } : d)),
            }
          })
        }
      )

      const handleInboxReadSync = (payload: {
        accountId: string
        chatId: string
        maxId?: number
        stillUnreadCount?: number
        unreadCount?: number
      }) => {
        const { accountId, chatId, maxId } = payload
        const resolvedUnread =
          typeof payload.stillUnreadCount === 'number'
            ? payload.stillUnreadCount
            : payload.unreadCount
        if (maxId && maxId > 0) {
          const prevMax = readInboxMaxIdRef.current.get(`${accountId}_${chatId}`) || 0
          const nextMax = Math.max(prevMax, maxId)
          readInboxMaxIdRef.current.set(`${accountId}_${chatId}`, nextMax)
          if (String(chatId).startsWith('-')) {
            const bare = String(chatId).replace(/^-100/, '').replace(/^-/, '')
            readInboxMaxIdRef.current.set(`${accountId}_-100${bare}`, nextMax)
            readInboxMaxIdRef.current.set(`${accountId}_-${bare}`, nextMax)
          }
        }

        // Dismiss any already-shown active notifications for messages read on another client
        setActiveNotifications((prev) =>
          prev.filter((n) => {
            if (n.accountId !== accountId || (n.chatId !== chatId && !isPeerMatch(n.chatId, chatId))) return true
            if (maxId && n.messageId) return Number(n.messageId) > Number(maxId)
            return typeof resolvedUnread === 'number' && resolvedUnread > 0
          })
        )
        setNotificationHistory((prev) =>
          prev.map((h) => {
            if (h.accountId !== accountId || (h.chatId !== chatId && !isPeerMatch(h.chatId, chatId)) || h.isRead) return h
            if ((maxId && h.messageId && Number(h.messageId) <= Number(maxId)) || (!maxId && resolvedUnread === 0)) {
              return { ...h, isRead: true }
            }
            return h
          })
        )

        setDialogsByAccount((prev) => {
          const list = prev[accountId] || []
          const nextCount = typeof resolvedUnread === 'number' ? resolvedUnread : 0
          return {
            ...prev,
            [accountId]: list.map((d) =>
              d.id === chatId || isPeerMatch(d.id, chatId)
                ? {
                    ...d,
                    unreadCount: d.isSavedMessages ? 0 : nextCount,
                    readInboxMaxId: maxId ? Math.max(d.readInboxMaxId || 0, maxId) : d.readInboxMaxId,
                  }
                : d
            ),
          }
        })
      }

      // Real-time read-history sync
      unsubscribeReadHistory = window.guidegram.on('telegram:read-history', handleInboxReadSync)
      unsubscribeUnreadCount = window.guidegram.on('telegram:unread-count', handleInboxReadSync)

      // Real-time read-outbox sync (ticks turn to double-check in real-time when peer reads)
      unsubscribeReadOutbox = window.guidegram.on(
        'telegram:read-outbox',
        (payload: { accountId: string; chatId: string; maxId: number }) => {
          const { accountId, chatId, maxId } = payload
          setDialogsByAccount((prev) => {
            const list = prev[accountId] || []
            return {
              ...prev,
              [accountId]: list.map((d) =>
                d.id === chatId || isPeerMatch(d.id, chatId)
                  ? {
                      ...d,
                      readOutboxMaxId: Math.max(d.readOutboxMaxId || 0, maxId),
                      lastMessageRead: d.lastMessageId ? d.lastMessageId <= maxId : true,
                    }
                  : d
              ),
            }
          })
          setMessagesByChat((prev) => {
            if (!accountId) return prev
            const matchingKeys = findAccountMessageKeys(Object.keys(prev), accountId, chatId)
            if (matchingKeys.length === 0) return prev
            const next = { ...prev }
            for (const k of matchingKeys) {
              next[k] = (prev[k] || []).map((m) =>
                m.isOutgoing && m.id <= maxId && !m.isRead
                  ? { ...m, isRead: true }
                  : m
              )
            }
            return next
          })
        }
      )

      // Real-time Anti-Delete Trapper
      unsubscribeMsgDeleted = window.guidegram.on(
        'telegram:message-deleted',
        (payload: { accountId: string; chatId: string; messageIds: number[]; isDeletedLocally?: boolean; deletedAt?: number }) => {
          const { accountId, chatId, messageIds, isDeletedLocally, deletedAt } = payload
          if (!accountId || !messageIds || messageIds.length === 0) return
          const idSet = new Set<number>(messageIds)
          const keepLocally = isDeletedLocally ?? (configRef.current?.keepDeletedMessagesLocally !== false)

          setMessagesByChat((prev) => {
            const targetChatKeys = findAccountMessageKeys(Object.keys(prev), accountId, chatId || undefined)
            let changed = false
            const next = { ...prev }

            for (const cKey of targetChatKeys) {
              const list = prev[cKey]
              if (!list) continue
              const hasMatch = list.some((m) => idSet.has(m.id))
              if (!hasMatch) continue

              changed = true
              if (keepLocally) {
                next[cKey] = list.map((m) =>
                  idSet.has(m.id)
                    ? {
                        ...m,
                        isDeletedLocally: true,
                        deletedAt: m.deletedAt || deletedAt || Math.floor(Date.now() / 1000),
                      }
                    : m
                )
              } else {
                next[cKey] = list.filter((m) => !idSet.has(m.id))
              }
            }

            return changed ? next : prev
          })

          // Mark deleted status in notification history so preserved photos display anti-delete badge
          setNotificationHistory((prev) =>
            prev.map((h) =>
              h.accountId === accountId && (h.chatId === chatId || !chatId) && h.messageId && idSet.has(h.messageId)
                ? { ...h, isDeletedLocally: true }
                : h
            )
          )
        }
      )

      // Real-time Media Downloaded Event (syncs downloaded local image URLs to notification history)
      unsubscribeMediaDownloaded = window.guidegram.on(
        'telegram:media-downloaded',
        (payload: { accountId: string; chatId: string; messageId: number; mediaUrl: string }) => {
          const { accountId, chatId, messageId, mediaUrl } = payload
          if (!mediaUrl) return
          setNotificationHistory((prev) =>
            prev.map((h) =>
              h.accountId === accountId && h.chatId === chatId && h.messageId === messageId
                ? { ...h, photoUrl: mediaUrl }
                : h
            )
          )
        }
      )

      // Real-time Edit History Tracker
      unsubscribeMsgEdited = window.guidegram.on(
        'telegram:message-edited',
        (payload: { accountId: string; chatId: string; message: MessageItem }) => {
          const { accountId, chatId, message } = payload
          if (!accountId || !message?.id) return

          setMessagesByChat((prev) => {
            const exactKey = chatId ? chatMessagesKey(accountId, chatId) : ''
            const targetChatKeys = findAccountMessageKeys(Object.keys(prev), accountId, chatId || undefined)
            let changed = false
            const next = { ...prev }

            for (const cKey of targetChatKeys) {
              const list = prev[cKey]
              if (!list) continue
              const idx = list.findIndex((m) => m.id === message.id)
              if (idx === -1) {
                if (exactKey && cKey === exactKey) {
                  changed = true
                  next[cKey] = [...list, message].sort((a, b) => (a.date - b.date) || (a.id - b.id))
                }
                continue
              }

              changed = true
              const existing = list[idx]
              const existingHistory = existing.editHistory || []
              const historyToAdd =
                existing.text &&
                existing.text !== message.text &&
                !existingHistory.some((h) => h.text === existing.text)
                  ? [
                      {
                        text: existing.text,
                        date: existing.editDate || existing.date,
                        entities: existing.entities,
                        mediaType: existing.mediaType,
                        mediaThumbnailUrl: existing.mediaThumbnailUrl,
                        strippedThumb: existing.strippedThumb,
                      },
                    ]
                  : []
              const mergedHistory =
                message.editHistory && message.editHistory.length > 0
                  ? message.editHistory
                  : [...existingHistory, ...historyToAdd]

              const updatedMsg: MessageItem = {
                ...existing,
                ...message,
                editHistory: mergedHistory,
                editDate: message.editDate || Math.floor(Date.now() / 1000),
              }

              const nextList = [...list]
              nextList[idx] = updatedMsg
              next[cKey] = nextList
            }

            return changed ? next : prev
          })
        }
      )

      // Real-time Cloud Drafts Synchronizer (Telegram MTProto Layer 180+)
      unsubscribeDraftUpdated = window.guidegram.on(
        'telegram:draft-updated',
        (payload: { accountId: string; chatId: string; draft?: DraftItem }) => {
          if (!payload) return
          const { accountId, chatId, draft } = payload

          setDialogsByAccount((prev) => {
            const list = prev[accountId]
            if (!list) return prev
            let changed = false
            const next = list.map((d) => {
              if (d.id === chatId || isPeerMatch(d.id, chatId)) {
                changed = true
                return { ...d, draft }
              }
              return d
            })
            return changed ? { ...prev, [accountId]: next } : prev
          })
        }
      )

      const unsubscribeMemoryTrim = window.guidegram.on('system:memory-trim', () => {
        const currentKey =
          activeAccountIdRef.current && activeChatIdRef.current
            ? chatMessagesKey(activeAccountIdRef.current, activeChatIdRef.current)
            : null
        recentChatOrderRef.current = currentKey ? [currentKey] : []
        setMessagesByChat((prev) => {
          const keys = Object.keys(prev)
          if (keys.length === 0) return prev
          if (!currentKey) return {}
          const activeMsgs = prev[currentKey]
          if (keys.length === 1 && (!activeMsgs || activeMsgs.length <= 80)) return prev
          return activeMsgs ? { [currentKey]: activeMsgs.slice(-80) } : {}
        })
      })

      return () => {
        unsubscribeMsg?.()
        unsubscribeMsgDeleted?.()
        unsubscribeMsgEdited?.()
        unsubscribeMediaDownloaded?.()
        unsubscribeUpdate?.()
        unsubscribeAccountUpdated?.()
        unsubscribeAccountsLoaded?.()
        unsubscribeDialogMute?.()
        unsubscribeMute?.()
        unsubscribeVpnDrop?.()
        unsubscribeUpdateInstalled?.()
        unsubscribeReadHistory?.()
        unsubscribeUnreadCount?.()
        unsubscribeReadOutbox?.()
        unsubscribeAvatarUpdated?.()
        unsubscribeDialogsUpdated?.()
        unsubscribeDraftUpdated?.()
        unsubscribeDeepLink?.()
        unsubscribeMemoryTrim?.()
      }
    }
  }, [])

  // Reactive toggle for 64Gram performance optimizations
  useEffect(() => {
    if (config?.disableAnimations) {
      document.documentElement.classList.add('disable-animations')
    } else {
      document.documentElement.classList.remove('disable-animations')
    }
  }, [config?.disableAnimations])

  // Reactive toggle for Light / Dark Mode & Theme Invariant
  useEffect(() => {
    const isLight = config?.theme === 'light'
    if (isLight) {
      document.documentElement.classList.remove('dark')
      document.documentElement.classList.add('light')
      document.documentElement.setAttribute('data-theme', 'light')
    } else {
      document.documentElement.classList.remove('light')
      document.documentElement.classList.add('dark')
      document.documentElement.setAttribute('data-theme', 'dark')
    }
  }, [config?.theme])

  const configRef = useRef<AppConfig | null>(null)
  useEffect(() => {
    configRef.current = config
  }, [config])

  // Global Keyboard Shortcuts (Telegram Desktop & 64Gram Parity)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // 1. Ctrl + 1..9 -> Instant Account Switching
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey) {
        const keyNum = parseInt(e.key, 10)
        if (!isNaN(keyNum) && keyNum >= 1 && keyNum <= 9) {
          const targetAcc = accounts[keyNum - 1]
          if (targetAcc) {
            e.preventDefault()
            handleSelectAccount(targetAcc.id)
          }
        }
      }

      // 2. Ctrl + K / Ctrl + F -> Focus search input
      if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'k' || e.key.toLowerCase() === 'f')) {
        const searchInput = document.querySelector('input[placeholder*="Search"], input[placeholder*="جستجو"]') as HTMLInputElement
        if (searchInput) {
          e.preventDefault()
          searchInput.focus()
          searchInput.select()
        }
      }

      // 3. F1 / Ctrl + / -> Toggle Keyboard Shortcuts Cheat Sheet
      if (e.key === 'F1' || ((e.ctrlKey || e.metaKey) && e.key === '/')) {
        e.preventDefault()
        setIsShortcutsModalOpen((prev) => !prev)
        return
      }

      // 4. Alt + Up / Alt + Down -> Power Chat Navigation (Telegram Desktop Parity)
      if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
        const currentDialogs = activeAccountId ? dialogsByAccount[activeAccountId] || [] : []
        if (currentDialogs.length > 0) {
          e.preventDefault()
          const currentIdx = currentDialogs.findIndex((d) => d.id === activeChatId)
          let targetIdx = 0
          if (e.key === 'ArrowUp') {
            targetIdx = currentIdx > 0 ? currentIdx - 1 : currentDialogs.length - 1
          } else {
            targetIdx = currentIdx >= 0 && currentIdx < currentDialogs.length - 1 ? currentIdx + 1 : 0
          }
          const nextChat = currentDialogs[targetIdx]
          if (nextChat) {
            handleSelectChat(nextChat.id)
            setA11yAnnouncement(`Navigated to chat ${nextChat.title}`)
          }
        }
      }

      // 5. Alt + Left / Alt + Right -> Folder Tab Navigation
      if (e.altKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
        const folderIds = ['all', 'users', 'groups', 'channels', 'bots', 'unread', ...cloudFolders.map((f) => `folder:${f.id}`)]
        const currFolderIdx = folderIds.indexOf(activeTab)
        if (currFolderIdx !== -1) {
          e.preventDefault()
          let nextFolderIdx = 0
          if (e.key === 'ArrowLeft') {
            nextFolderIdx = currFolderIdx > 0 ? currFolderIdx - 1 : folderIds.length - 1
          } else {
            nextFolderIdx = currFolderIdx < folderIds.length - 1 ? currFolderIdx + 1 : 0
          }
          setActiveTab(folderIds[nextFolderIdx])
        }
      }

      // 6. Esc -> Close open modals
      if (e.key === 'Escape') {
        if (isShortcutsModalOpen) setIsShortcutsModalOpen(false)
        if (isSettingsOpen) setIsSettingsOpen(false)
        if (isProxyModalOpen) setIsProxyModalOpen(false)
        if (isAddAccountOpen) setIsAddAccountOpen(false)
        if (isUnifiedInboxOpen) setIsUnifiedInboxOpen(false)
        if (isMainMenuOpen) setIsMainMenuOpen(false)
        if (isCloseConfirmOpen) setIsCloseConfirmOpen(false)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [
    accounts,
    isSettingsOpen,
    isProxyModalOpen,
    isAddAccountOpen,
    isUnifiedInboxOpen,
    isMainMenuOpen,
    isCloseConfirmOpen,
    isShortcutsModalOpen,
    activeAccountId,
    dialogsByAccount,
    activeChatId,
    activeTab,
    cloudFolders,
  ])

  const loadCloudFoldersForAccount = async (accountId: string) => {
    if (!window.guidegram?.getCloudFolders) return
    try {
      const folders = await window.guidegram.getCloudFolders(accountId)
      if (Array.isArray(folders)) {
        setCloudFolders(folders)
      } else {
        setCloudFolders([])
      }
    } catch (err) {
      console.error('Failed to load cloud folders:', err)
      setCloudFolders([])
    }
  }

  const hydratedFolderPeersRef = useRef<Set<string>>(new Set())

  // Automatically hydrate missing pinned and included peers for the selected folder or bots tab
  useEffect(() => {
    if (!activeAccountId || !window.guidegram?.getFolderPeerDialogs) return

    let targetFolder: CloudFolderItem | undefined = undefined
    if (activeTab.startsWith('folder:')) {
      const folderId = Number(activeTab.replace('folder:', ''))
      targetFolder = cloudFolders.find((f) => f.id === folderId)
    } else if (activeTab === 'bots') {
      targetFolder = cloudFolders.find((f) => f.bots)
    }

    if (!targetFolder) return

    const peerIdsToEnsure = [
      ...(targetFolder.pinnedPeerIds || []),
      ...(targetFolder.includePeerIds || []),
    ]

    if (peerIdsToEnsure.length === 0) return

    const currentList = dialogsByAccount[activeAccountId] || []
    const existingIds = new Set(
      currentList.flatMap((d) => [d.id, d.id.replace(/^-100/, '').replace(/^-/, '')])
    )

    const missingIds = peerIdsToEnsure.filter((pid) => {
      const clean = pid.replace(/^-100/, '').replace(/^-/, '')
      const accountKey = `${activeAccountId}_${pid}`
      return !existingIds.has(pid) && !existingIds.has(clean) && !hydratedFolderPeersRef.current.has(accountKey)
    })

    if (missingIds.length === 0) return

    for (const pid of missingIds) {
      hydratedFolderPeersRef.current.add(`${activeAccountId}_${pid}`)
    }

    window.guidegram
      .getFolderPeerDialogs(activeAccountId, missingIds)
      .then((fetched) => {
        if (!fetched || fetched.length === 0) return
        setDialogsByAccount((prev) => {
          const list = prev[activeAccountId] || []
          const map = new Map<string, DialogItem>()
          for (const d of fetched) map.set(d.id, d)
          for (const d of list) map.set(d.id, d)
          return { ...prev, [activeAccountId]: Array.from(map.values()) }
        })
      })
      .catch((err) => {
        console.warn('Failed to hydrate missing folder peer dialogs:', err)
      })
  }, [activeTab, cloudFolders, activeAccountId, dialogsByAccount])

  const loadDialogsForAccount = async (accountId: string) => {
    if (!window.guidegram?.getDialogs) return
    try {
      hasMoreDialogsRef.current = true
      loadCloudFoldersForAccount(accountId)
      if (window.guidegram.getContacts) {
        window.guidegram.getContacts(accountId).catch(() => {})
      }

      let hasCached = Boolean(dialogsByAccountRef.current[accountId] && dialogsByAccountRef.current[accountId].length > 0)
      // Instant cache load (<10ms) from local disk when not already hydrated via bootstrap_state
      if (!hasCached && window.guidegram.getCachedDialogs) {
        try {
          const cached = await window.guidegram.getCachedDialogs(accountId)
          if (cached && cached.length > 0) {
            hasCached = true
            setDialogsByAccount((prev) => {
              const currentList = prev[accountId] || []
              const mergedMap = new Map<string, DialogItem>()
              for (const d of cached) mergedMap.set(d.id, d)
              for (const d of currentList) {
                const existing = mergedMap.get(d.id)
                mergedMap.set(d.id, existing ? mergeDialogPair(existing, d) : d)
              }
              return { ...prev, [accountId]: sortDialogList(Array.from(mergedMap.values())) }
            })
          }
        } catch (cacheErr) {
          console.warn('Failed to read cached dialogs:', cacheErr)
        }
      }

      if (!hasCached) {
        setIsLoadingDialogs(true)
      }

      // Snappy initial fetch (80 dialogs = 1 network chunk, <400ms)
      const initialLimit = 80
      const dialogs = await window.guidegram.getDialogs(accountId, initialLimit)
      
      setDialogsByAccount((prev) => {
        const existing = prev[accountId] || []
        const mergedMap = new Map<string, DialogItem>()
        // Preserve all previously cached dialogs so older PVs/contacts are not evicted
        for (const d of existing) {
          mergedMap.set(d.id, d)
        }
        for (const d of dialogs) {
          const old = mergedMap.get(d.id)
          mergedMap.set(d.id, old ? mergeDialogPair(old, d) : d)
        }
        return { ...prev, [accountId]: sortDialogList(Array.from(mergedMap.values())) }
      })

      // Progressive Background Dialog Hydration (Official Telegram UX parity: silently feeds chats in the background)
      if (dialogs.length >= 20) {
        scheduleBackgroundDialogSync(accountId)
      } else {
        hasMoreDialogsRef.current = false
      }
    } catch (err) {
      console.error('Failed to load dialogs:', err)
    } finally {
      setIsLoadingDialogs(false)
    }
  }

  const scheduleBackgroundDialogSync = (accountId: string) => {
    if (backgroundSyncTimerRef.current) {
      clearTimeout(backgroundSyncTimerRef.current)
    }
    backgroundSyncTimerRef.current = setTimeout(() => {
      runBackgroundDialogSync(accountId)
    }, 1200)
  }

  const runBackgroundDialogSync = async (accountId: string) => {
    if (
      !accountId ||
      accountId !== activeAccountIdRef.current ||
      isBackgroundSyncingDialogsRef.current ||
      isLoadingMoreDialogsRef.current ||
      !hasMoreDialogsRef.current ||
      !window.guidegram?.getDialogs
    ) {
      return
    }

    const currentList = dialogsByAccountRef.current[accountId] || []
    if (currentList.length === 0 || currentList.length >= 2500) {
      return
    }

    const nonPinned = currentList.filter((d) => !d.isPinned && (d.lastMessageDate || 0) > 0)
    const lastDialog = nonPinned.length > 0 ? nonPinned[nonPinned.length - 1] : currentList[currentList.length - 1]
    if (!lastDialog) return

    const rawOffsetDate = lastDialog?.lastMessageDate || 0
    const offsetDate = rawOffsetDate > 0 ? Math.floor(rawOffsetDate > 1e11 ? rawOffsetDate / 1000 : rawOffsetDate) : undefined
    const offsetId = lastDialog?.lastMessageId || 0
    const offsetPeerId = lastDialog?.id

    isBackgroundSyncingDialogsRef.current = true
    try {
      const nextBatch = await window.guidegram.getDialogs(accountId, 150, offsetDate, offsetId, offsetPeerId)
      if (!nextBatch || nextBatch.length === 0) {
        hasMoreDialogsRef.current = false
      } else {
        setDialogsByAccount((prev) => {
          const existing = prev[accountId] || []
          const existingMap = new Map<string, DialogItem>()
          for (const d of existing) {
            existingMap.set(d.id, d)
          }
          for (const d of nextBatch) {
            const old = existingMap.get(d.id)
            existingMap.set(d.id, old ? mergeDialogPair(old, d) : d)
          }
          return { ...prev, [accountId]: sortDialogList(Array.from(existingMap.values())) }
        })

        // Continue background sync as long as Telegram returned a full or sizable batch (>= 20)
        // without killing hydration prematurely if items overlapped with local cache
        if (nextBatch.length >= 20 && hasMoreDialogsRef.current) {
          scheduleBackgroundDialogSync(accountId)
        } else {
          hasMoreDialogsRef.current = false
        }
      }
    } catch (err) {
      console.warn('[BackgroundDialogSync] Progressive sync paused:', err)
    } finally {
      isBackgroundSyncingDialogsRef.current = false
    }
  }

  const handleLoadMoreDialogs = useCallback(async () => {
    if (
      !activeAccountId ||
      !window.guidegram?.getDialogs ||
      isLoadingMoreDialogsRef.current ||
      !hasMoreDialogsRef.current
    ) {
      return
    }
    const currentList = dialogsByAccountRef.current[activeAccountId] || []
    if (currentList.length === 0) return

    isLoadingMoreDialogsRef.current = true
    setIsLoadingMoreDialogs(true)
    try {
      const nonPinned = currentList.filter((d) => !d.isPinned && (d.lastMessageDate || 0) > 0)
      const lastDialog = nonPinned.length > 0 ? nonPinned[nonPinned.length - 1] : currentList[currentList.length - 1]
      const rawOffsetDate = lastDialog?.lastMessageDate || 0
      const offsetDate = rawOffsetDate > 0 ? Math.floor(rawOffsetDate > 1e11 ? rawOffsetDate / 1000 : rawOffsetDate) : undefined
      const offsetId = lastDialog?.lastMessageId || 0
      const offsetPeerId = lastDialog?.id
      const nextBatch = await window.guidegram.getDialogs(activeAccountId, 150, offsetDate, offsetId, offsetPeerId)

      if (!nextBatch || nextBatch.length === 0) {
        hasMoreDialogsRef.current = false
      } else {
        setDialogsByAccount((prev) => {
          const existing = prev[activeAccountId] || []
          const existingMap = new Map<string, DialogItem>()
          for (const d of existing) {
            existingMap.set(d.id, d)
          }
          for (const d of nextBatch) {
            const old = existingMap.get(d.id)
            existingMap.set(d.id, old ? mergeDialogPair(old, d) : d)
          }
          return { ...prev, [activeAccountId]: sortDialogList(Array.from(existingMap.values())) }
        })
        if (nextBatch.length < 20) {
          hasMoreDialogsRef.current = false
        }
      }
    } catch (err) {
      console.warn('Failed to load more dialogs:', err)
    } finally {
      isLoadingMoreDialogsRef.current = false
      setIsLoadingMoreDialogs(false)
    }
  }, [activeAccountId])

  const handleUpdateUnreadCount = (chatId: string, unreadCount: number) => {
    if (!activeAccountId) return
    setDialogsByAccount((prev) => {
      const list = prev[activeAccountId] || []
      const current = list.find((d) => d.id === chatId || isPeerMatch(d.id, chatId))
      if (!current || current.unreadCount === unreadCount) return prev
      return {
        ...prev,
        [activeAccountId]: list.map((d) => (d.id === chatId || isPeerMatch(d.id, chatId) ? { ...d, unreadCount } : d)),
      }
    })
  }

  const loadMessages = useCallback(async (accountId: string, chatId: string) => {
    if (!window.guidegram?.getMessages) return
    try {
      const dialog = (dialogsByAccountRef.current[accountId] || []).find((d) => d.id === chatId || isPeerMatch(d.id, chatId))
      const unreadCount = dialog?.unreadCount || 0
      let msgs: MessageItem[] = []
      const fetchLimit = Math.min(100, Math.max(60, unreadCount + 20))
      const readInboxMaxId = dialog?.readInboxMaxId
      const lastMessageId = dialog?.lastMessageId
      const canAnchor =
        unreadCount > 50 &&
        typeof readInboxMaxId === 'number' &&
        readInboxMaxId > 0 &&
        (!lastMessageId || readInboxMaxId < lastMessageId)

      if (canAnchor && readInboxMaxId) {
        // Official Telegram pattern: when unread count is high and read position is behind latest message, anchor fetch around readInboxMaxId
        msgs = await window.guidegram.getMessages(accountId, chatId, 60, readInboxMaxId, -20)
      }
      if (!msgs || msgs.length === 0) {
        msgs = await window.guidegram.getMessages(accountId, chatId, fetchLimit)
      }
      const sortedMsgs = Array.isArray(msgs)
        ? [...msgs].sort((a, b) => (a.date - b.date) || (a.id - b.id))
        : []
      const msgKey = chatMessagesKey(accountId, chatId)
      setMessagesByChat((prev) => {
        const existing = prev[msgKey] || []
        const mergedMap = new Map<number, MessageItem>()
        for (const m of existing) mergedMap.set(m.id, m)
        for (const m of sortedMsgs) mergedMap.set(m.id, m)
        const merged = Array.from(mergedMap.values()).sort((a, b) => (a.date - b.date) || (a.id - b.id))

        return pruneMessagesByChat({ ...prev, [msgKey]: merged }, msgKey)
      })

      if (!ghostModeRef.current && unreadCount === 0 && msgs.length > 0) {
        const lastMsgId = Math.max(...msgs.map((m) => m.id))
        window.guidegram.markAsRead(accountId, chatId, lastMsgId)
      }

      if (sortedMsgs.length > 0) {
        const topMsg = sortedMsgs[sortedMsgs.length - 1]
        const topDateMs = topMsg.date < 1e11 ? topMsg.date * 1000 : topMsg.date
        setDialogsByAccount((prev) => {
          const list = prev[accountId] || []
          let updated = false
          const next = list.map((d) => {
            if (d.id === chatId || isPeerMatch(d.id, chatId)) {
              const currentMsgDate = (d.lastMessageDate || 0) < 1e11 ? (d.lastMessageDate || 0) * 1000 : (d.lastMessageDate || 0)
              if (topDateMs >= currentMsgDate || (topMsg.id && (!d.lastMessageId || topMsg.id >= d.lastMessageId))) {
                updated = true
                return {
                  ...d,
                  lastMessageText: topMsg.text || (topMsg.mediaType ? `[${topMsg.mediaType}]` : d.lastMessageText),
                  lastMessageDate: topDateMs,
                  lastMessageId: topMsg.id,
                  lastMessageIsOutgoing: Boolean(topMsg.isOutgoing),
                  lastMessageMediaType: (topMsg.mediaType && ['photo', 'video', 'document', 'voice', 'sticker', 'round_video', 'audio'].includes(topMsg.mediaType) ? (topMsg.mediaType as any) : undefined) || d.lastMessageMediaType,
                }
              }
            }
            return d
          })
          if (!updated) return prev
          return { ...prev, [accountId]: sortDialogList(next) }
        })
      }
    } catch (err) {
      console.error('Failed to load messages:', err)
    }
  }, [pruneMessagesByChat])


  const handleMergeHistoricalMessages = (newMsgs: MessageItem[]) => {
    if (!activeAccountId || !activeChatId || !newMsgs || newMsgs.length === 0) return
    const msgKey = chatMessagesKey(activeAccountId, activeChatId)
    setMessagesByChat((prev) => {
      const existing = prev[msgKey] || []
      const existingMap = new Map<number, MessageItem>()
      for (const m of existing) {
        existingMap.set(m.id, m)
      }
      for (const m of newMsgs) {
        existingMap.set(m.id, m)
      }
      const merged = Array.from(existingMap.values()).sort((a, b) => (a.date - b.date) || (a.id - b.id))
      return { ...prev, [msgKey]: merged }
    })
  }

  const handlePurgeLocalDeletedMessages = (chatId: string, messageId?: number) => {
    if (!activeAccountId) return
    const msgKey = chatMessagesKey(activeAccountId, chatId)
    setMessagesByChat((prev) => {
      const existing = prev[msgKey]
      if (!existing) return prev
      const updated = existing
        .filter((m) => {
          if (messageId !== undefined) return m.id !== messageId
          if (m.isDeletedLocally) {
            return Boolean(m.editHistory && m.editHistory.length > 0)
          }
          return true
        })
        .map((m) => {
          if (messageId === undefined && m.isDeletedLocally && m.editHistory && m.editHistory.length > 0) {
            const { isDeletedLocally, deletedAt, ...rest } = m
            return rest as MessageItem
          }
          return m
        })
      return { ...prev, [msgKey]: updated }
    })
  }

  const handleSelectAccount = async (accountId: string) => {
    const prevAccountId = activeAccountIdRef.current
    if (prevAccountId && prevAccountId !== accountId && undoActionQueue.hasPending()) {
      void undoActionQueue.flushAccount(prevAccountId)
    }
    setActiveAccountId(accountId)
    setIsUnifiedInboxOpen(false)
    setActiveChatId(null)
    setActiveTab('all')
    setSearchQuery('')
    setCloudFolders([])

    loadDialogsForAccount(accountId)
  }

  const handleSelectChat = useCallback((
    chatId: string,
    targetMsgId?: number,
    provisionalPeer?: Partial<DialogItem>,
    explicitAccountId?: string
  ) => {
    const accId = explicitAccountId || activeAccountId
    if (accId && provisionalPeer) {
      setDialogsByAccount((prev) => {
        const list = prev[accId] || []
        const exists = list.some((d) => d.id === chatId)
        if (exists) {
          if (provisionalPeer.isSavedMessages) {
            return {
              ...prev,
              [accId]: list.map((d) =>
                d.id === chatId
                  ? { ...d, title: 'Saved Messages', isSavedMessages: true, isContact: false }
                  : d
              ),
            }
          }
          return prev
        }
        const newPeer: DialogItem = {
          id: chatId,
          accountId: accId,
          title: provisionalPeer.title || 'Chat',
          unreadCount: provisionalPeer.unreadCount || 0,
          isUser: Boolean(provisionalPeer.isUser),
          isGroup: Boolean(provisionalPeer.isGroup),
          isChannel: Boolean(provisionalPeer.isChannel),
          isBot: Boolean(provisionalPeer.isBot),
          isPinned: false,
          username: provisionalPeer.username,
          avatarUrl: provisionalPeer.avatarUrl,
          accessHash: provisionalPeer.accessHash,
          ...provisionalPeer,
        }
        return { ...prev, [accId]: [newPeer, ...list] }
      })
    }
    setActiveChatId(chatId)
    setInitialScrollMsgId(targetMsgId ?? null)
    // Unified LRU prune: retain active + up to 5 recent non-active chats (latest 40 msgs each)
    const msgKey = accId ? chatMessagesKey(accId, chatId) : chatId
    setMessagesByChat((prev) => pruneMessagesByChat(prev, msgKey))
    if (accId) {
      loadMessages(accId, chatId)
    }
  }, [activeAccountId, loadMessages, pruneMessagesByChat])

  const navigateToChat = (accountId: string, chatId: string, messageId?: number) => {
    window.guidegram?.focusWindow?.()
    const isDifferentAccount = activeAccountIdRef.current !== accountId
    if (isDifferentAccount) {
      if (activeAccountIdRef.current && undoActionQueue.hasPending()) {
        void undoActionQueue.flushAccount(activeAccountIdRef.current)
      }
      setActiveAccountId(accountId)
      setIsUnifiedInboxOpen(false)
      setActiveTab('all')
      setSearchQuery('')
      setCloudFolders([])
      loadDialogsForAccount(accountId)
    } else if (!dialogsByAccountRef.current[accountId] || dialogsByAccountRef.current[accountId].length <= 3) {
      loadDialogsForAccount(accountId)
    }
    handleSelectChat(chatId, messageId, undefined, accountId)
  }

  const handleJoinedChat = async (chatId: string) => {
    if (!activeAccountId) return
    setIsMainMenuOpen(false)
    await loadDialogsForAccount(activeAccountId)
    handleSelectChat(chatId)
  }

  const handleSendMessage = async (
    text: string,
    replyToMsgId?: number,
    options?: SendMessageOptions
  ) => {
    if (!activeAccountId || !activeChatId || !window.guidegram) return

    // If message exceeds Telegram's 4096-character limit, safely partition across natural semantic boundaries
    const chunks = splitTelegramMessage(text, { maxChunkLength: 4096, parseMode: 'markdown' })
    if (chunks.length > 1) {
      for (let i = 0; i < chunks.length; i++) {
        const chunkText = chunks[i]
        const isFirst = i === 0
        const chunkReplyTo = isFirst ? replyToMsgId : undefined
        const chunkOptions = isFirst ? options : { ...options, replyToMsgId: undefined }
        await handleSendMessage(chunkText, chunkReplyTo, chunkOptions)
        if (i < chunks.length - 1) {
          await new Promise((r) => setTimeout(r, 60))
        }
      }
      return
    }

    try {
      const sent = await window.guidegram.sendMessage(
        activeAccountId,
        activeChatId,
        text,
        replyToMsgId,
        options
      )
      const msgKey = chatMessagesKey(activeAccountId, activeChatId)
      const actualReplyTo = options?.replyToMsgId ?? replyToMsgId
      const repliedMsg = actualReplyTo
        ? (messagesByChat[msgKey] || []).find((m) => m.id === actualReplyTo)
        : undefined

      const enrichedSent: MessageItem = {
        ...sent,
        isOutgoing: true,
        isRead: false,
        replyToMsgId: actualReplyTo,
        savedPeerId: sent?.savedPeerId || options?.monoforumPeerId,
        isSilent: options?.silent,
        entities: sent?.entities || options?.entities,
        replyTo: actualReplyTo
          ? {
              replyToMsgId: actualReplyTo,
              senderName: repliedMsg?.senderName || (repliedMsg?.isOutgoing ? 'You' : 'User'),
              text: repliedMsg?.text || (repliedMsg?.mediaType ? `[${repliedMsg.mediaType}]` : undefined),
            }
          : undefined,
      }

      setMessagesByChat((prev) => {
        const list = prev[msgKey] || []
        const existingIdx = list.findIndex((m) => m.id === enrichedSent.id)
        let nextList: MessageItem[]
        if (existingIdx !== -1) {
          nextList = [...list]
          nextList[existingIdx] = { ...nextList[existingIdx], ...enrichedSent }
        } else {
          nextList = [...list, enrichedSent]
        }
        nextList.sort((a, b) => (a.date - b.date) || (a.id - b.id))
        if (nextList.length > ACTIVE_CHAT_REALTIME_TAIL_LIMIT) {
          nextList = nextList.slice(-ACTIVE_CHAT_REALTIME_TAIL_LIMIT)
        }
        return pruneMessagesByChat({ ...prev, [msgKey]: nextList }, msgKey)
      })

      setDialogsByAccount((prev) => {
        const list = prev[activeAccountId] || []
        const next = list.map((d) =>
          d.id === activeChatId || isPeerMatch(d.id, activeChatId)
            ? {
                ...d,
                lastMessageText: text,
                lastMessageDate: Date.now(),
                lastMessageId: sent.id,
                lastMessageIsOutgoing: true,
                lastMessageRead: false,
                unreadCount: 0,
              }
            : d
        )
        return {
          ...prev,
          [activeAccountId]: sortDialogList(next),
        }
      })
    } catch (err) {
      console.error('Failed to send message:', err)
      throw err
    }
  }

  const handleEditMessage = async (message: MessageItem, newText: string) => {
    if (!activeAccountId) return
    try {
      const updated = await window.guidegram.editMessage(
        activeAccountId,
        message.chatId,
        message.id,
        newText
      )
      const msgKey = chatMessagesKey(activeAccountId, message.chatId)
      setMessagesByChat((prev) => {
        const list = prev[msgKey] || []
        return {
          ...prev,
          [msgKey]: list.map((m) =>
            m.id === message.id
              ? {
                  ...m,
                  text: updated?.text ?? newText,
                  editDate: updated?.editDate || Math.floor(Date.now() / 1000),
                }
              : m
          ),
        }
      })
    } catch (err) {
      console.error('Failed to edit message:', err)
      throw err
    }
  }

  const handleSendMedia = async (
    filePath: string,
    options?: SendMediaOptions
  ) => {
    if (!activeAccountId || !activeChatId || !window.guidegram) return
    try {
      const sent = await window.guidegram.sendMedia(activeAccountId, activeChatId, filePath, options)
      const msgKey = chatMessagesKey(activeAccountId, activeChatId)
      const repliedMsg = options?.replyToMsgId
        ? (messagesByChat[msgKey] || []).find((m) => m.id === options.replyToMsgId)
        : undefined

      const enrichedSent: MessageItem = {
        ...sent,
        isOutgoing: true,
        isRead: false,
        replyToMsgId: options?.replyToMsgId,
        savedPeerId: sent?.savedPeerId || options?.monoforumPeerId,
        isSilent: options?.silent,
        groupedId: options?.groupedId || sent.groupedId,
        replyTo: options?.replyToMsgId
          ? {
              replyToMsgId: options.replyToMsgId,
              senderName: repliedMsg?.senderName || (repliedMsg?.isOutgoing ? 'You' : 'User'),
              text: repliedMsg?.text || (repliedMsg?.mediaType ? `[${repliedMsg.mediaType}]` : undefined),
            }
          : undefined,
      }

      setMessagesByChat((prev) => {
        const list = prev[msgKey] || []
        const existingIdx = list.findIndex((m) => m.id === enrichedSent.id)
        let nextList: MessageItem[]
        if (existingIdx !== -1) {
          nextList = [...list]
          nextList[existingIdx] = { ...nextList[existingIdx], ...enrichedSent }
        } else {
          nextList = [...list, enrichedSent]
        }
        nextList.sort((a, b) => (a.date - b.date) || (a.id - b.id))
        if (nextList.length > ACTIVE_CHAT_REALTIME_TAIL_LIMIT) {
          nextList = nextList.slice(-ACTIVE_CHAT_REALTIME_TAIL_LIMIT)
        }
        return pruneMessagesByChat({ ...prev, [msgKey]: nextList }, msgKey)
      })

      const fileName = (options as any)?.fileName || (filePath ? filePath.split(/[\/\\]/).pop() : '')
      const isVoice = Boolean(options?.isVoice)
      const isDoc = sent.mediaType === 'document' || (!isVoice && sent.mediaType !== 'photo' && sent.mediaType !== 'video')
      const mediaLabel = options?.caption
        ? (isDoc ? `📄 ${options.caption}` : options.caption)
        : (isDoc && fileName ? `📄 ${fileName}` : (isVoice ? '[Voice message]' : (sent.mediaType === 'photo' ? '[Photo]' : (sent.mediaType === 'video' ? '[Video]' : (fileName ? `📄 ${fileName}` : '📄 [File]')))))

      const validMediaType: DialogItem['lastMessageMediaType'] =
        sent.mediaType === 'photo' || sent.mediaType === 'video' || sent.mediaType === 'document' ||
        sent.mediaType === 'voice' || sent.mediaType === 'sticker' || sent.mediaType === 'audio'
          ? sent.mediaType
          : (isVoice ? 'voice' : (isDoc ? 'document' : 'photo'))

      setDialogsByAccount((prev) => {
        const list = prev[activeAccountId] || []
        return {
          ...prev,
          [activeAccountId]: sortDialogList(list.map((d: DialogItem): DialogItem =>
            d.id === activeChatId || isPeerMatch(d.id, activeChatId)
              ? {
                  ...d,
                  lastMessageText: mediaLabel,
                  lastMessageDate: Date.now(),
                  lastMessageId: sent.id,
                  lastMessageIsOutgoing: true,
                  lastMessageRead: false,
                  lastMessageMediaType: validMediaType,
                  unreadCount: 0,
                }
              : d
          )),
        }
      })
    } catch (err) {
      console.error('Failed to send media:', err)
      throw err
    }
  }

  const handleSendMediaGroup = async (
    items: Array<{ filePath: string; caption?: string; forceDocument?: boolean; isSpoiler?: boolean }>,
    options?: SendMediaOptions
  ): Promise<MessageItem[] | undefined> => {
    if (!activeAccountId || !activeChatId || !window.guidegram?.sendMediaGroup) return
    try {
      const sentList = await window.guidegram.sendMediaGroup(activeAccountId, activeChatId, items, options)
      if (!sentList || sentList.length === 0) return sentList

      const msgKey = chatMessagesKey(activeAccountId, activeChatId)
      const repliedMsg = options?.replyToMsgId
        ? (messagesByChat[msgKey] || []).find((m) => m.id === options.replyToMsgId)
        : undefined

      const enrichedList: MessageItem[] = sentList.map((sent, idx) => ({
        ...sent,
        isOutgoing: true,
        isRead: false,
        replyToMsgId: options?.replyToMsgId,
        savedPeerId: sent?.savedPeerId || options?.monoforumPeerId,
        isSilent: options?.silent,
        groupedId: sent.groupedId || options?.groupedId,
        replyTo: idx === 0 && options?.replyToMsgId
          ? {
              replyToMsgId: options.replyToMsgId,
              senderName: repliedMsg?.senderName || (repliedMsg?.isOutgoing ? 'You' : 'User'),
              text: repliedMsg?.text || (repliedMsg?.mediaType ? `[${repliedMsg.mediaType}]` : undefined),
            }
          : undefined,
      }))

      setMessagesByChat((prev) => {
        const list = prev[msgKey] || []
        const listMap = new Map<number, MessageItem>(list.map((m) => [m.id, m]))
        for (const item of enrichedList) {
          listMap.set(item.id, item)
        }
        let nextList = Array.from(listMap.values())
        nextList.sort((a, b) => (a.date - b.date) || (a.id - b.id))
        if (nextList.length > ACTIVE_CHAT_REALTIME_TAIL_LIMIT) {
          nextList = nextList.slice(-ACTIVE_CHAT_REALTIME_TAIL_LIMIT)
        }
        return pruneMessagesByChat({ ...prev, [msgKey]: nextList }, msgKey)
      })

      const lastSent = enrichedList[enrichedList.length - 1]
      const mediaLabel = options?.caption || `[Album: ${enrichedList.length} items]`
      const validMediaType: DialogItem['lastMessageMediaType'] = lastSent.mediaType as any

      setDialogsByAccount((prev) => {
        const list = prev[activeAccountId] || []
        return {
          ...prev,
          [activeAccountId]: sortDialogList(list.map((d: DialogItem): DialogItem =>
            d.id === activeChatId || isPeerMatch(d.id, activeChatId)
              ? {
                  ...d,
                  lastMessageText: mediaLabel,
                  lastMessageDate: Date.now(),
                  lastMessageId: lastSent.id,
                  lastMessageIsOutgoing: true,
                  lastMessageRead: false,
                  lastMessageMediaType: validMediaType,
                  unreadCount: 0,
                }
              : d
          )),
        }
      })

      return enrichedList
    } catch (err) {
      console.error('Failed to send media group:', err)
      throw err
    }
  }

  const handleDirectForward = async (
    targetChatIdsOrPayload: string[] | DirectForwardPayload,
    withoutQuoteArg?: boolean,
    silentArg?: boolean,
    extraOptions?: { dropMediaCaptions?: boolean; newCaption?: string }
  ) => {
    const msgs = forwardMessagesList && forwardMessagesList.length > 0 ? forwardMessagesList : (forwardMessage ? [forwardMessage] : [])
    if (!activeAccountId || msgs.length === 0 || !window.guidegram) return
    const isPayload = !Array.isArray(targetChatIdsOrPayload) && typeof targetChatIdsOrPayload === 'object' && targetChatIdsOrPayload !== null
    const targetChatIds = isPayload
      ? (targetChatIdsOrPayload as DirectForwardPayload).toChatIds
      : (targetChatIdsOrPayload as string[])
    const withoutQuote = isPayload
      ? (targetChatIdsOrPayload as DirectForwardPayload).withoutQuote
      : (withoutQuoteArg ?? false)
    const silent = isPayload
      ? (targetChatIdsOrPayload as DirectForwardPayload).silent
      : (silentArg ?? false)
    const dropMediaCaptions = isPayload
      ? (targetChatIdsOrPayload as DirectForwardPayload).dropMediaCaptions
      : extraOptions?.dropMediaCaptions
    const newCaption = isPayload
      ? (targetChatIdsOrPayload as DirectForwardPayload).newCaption
      : extraOptions?.newCaption

    const fromChatId = msgs[0].chatId
    const msgIds = msgs.map((m) => m.id)

    await window.guidegram.forwardMessages(
      activeAccountId,
      targetChatIds,
      fromChatId,
      msgIds,
      {
        withoutQuote,
        silent,
        dropMediaCaptions,
        newCaption,
        caption: newCaption,
      }
    )
  }

  // 64Gram Feature: Quick Forward to Saved Messages
  const handleQuickForwardToSaved = async (message: MessageItem): Promise<boolean> => {
    if (!activeAccountId || !window.guidegram) return false
    try {
      await window.guidegram.forwardMessages(
        activeAccountId,
        'me', // Saved Messages
        message.chatId,
        [message.id],
        { withoutQuote: false, silent: false }
      )
      return true
    } catch (err) {
      console.error('Failed to quick forward to Saved Messages:', err)
      return false
    }
  }

  // 64Gram Feature: Delete message with alwaysDeleteBoth setting + CAP-022 Undo Queue
  const handleDeleteMessage = async (message: MessageItem): Promise<boolean> => {
    if (!activeAccountId || !activeChatId || !window.guidegram) return false
    const accId = activeAccountId
    const targetChatId = activeChatId
    const revoke = config?.alwaysDeleteBoth ?? true
    const msgKey = chatMessagesKey(accId, targetChatId)
    const snapshot = { ...message }

    setMessagesByChat((prev) => ({
      ...prev,
      [msgKey]: (prev[msgKey] || []).filter((m) => m.id !== message.id),
    }))

    undoActionQueue.enqueue({
      kind: 'delete_message',
      accountId: accId,
      label: 'Message deleted',
      detail: message.text ? message.text.slice(0, 36) : undefined,
      onCommit: async () => {
        await window.guidegram.deleteMessages(accId, targetChatId, [message.id], revoke)
      },
      onRollback: () => {
        setMessagesByChat((prev) => {
          const list = prev[msgKey] || []
          if (list.some((m) => m.id === snapshot.id)) return prev
          const restored = [...list, snapshot].sort((a, b) => (a.date - b.date) || (a.id - b.id))
          return { ...prev, [msgKey]: restored }
        })
      },
    })
    return true
  }

  // Batch delete messages + CAP-022 Undo Queue
  const handleDeleteMessages = async (messagesToDelete: MessageItem[]): Promise<boolean> => {
    if (!activeAccountId || !activeChatId || !window.guidegram || messagesToDelete.length === 0) return false
    const accId = activeAccountId
    const targetChatId = activeChatId
    const revoke = config?.alwaysDeleteBoth ?? true
    const ids = messagesToDelete.map((m) => m.id)
    const idSet = new Set(ids)
    const msgKey = chatMessagesKey(accId, targetChatId)
    const snapshots = messagesToDelete.map((m) => ({ ...m }))

    setMessagesByChat((prev) => ({
      ...prev,
      [msgKey]: (prev[msgKey] || []).filter((m) => !idSet.has(m.id)),
    }))

    undoActionQueue.enqueue({
      kind: 'delete_message',
      accountId: accId,
      label: `Deleted ${snapshots.length} message${snapshots.length > 1 ? 's' : ''}`,
      onCommit: async () => {
        await window.guidegram.deleteMessages(accId, targetChatId, ids, revoke)
      },
      onRollback: () => {
        setMessagesByChat((prev) => {
          const list = prev[msgKey] || []
          const existingIds = new Set(list.map((m) => m.id))
          const missing = snapshots.filter((m) => !existingIds.has(m.id))
          if (missing.length === 0) return prev
          const restored = [...list, ...missing].sort((a, b) => (a.date - b.date) || (a.id - b.id))
          return { ...prev, [msgKey]: restored }
        })
      },
    })
    return true
  }

  // 64Gram Feature: Mark all chats as read (supports tab category filtering)
  const handleMarkAllAsRead = async (category?: TabCategory): Promise<boolean> => {
    if (!activeAccountId || !window.guidegram) return false
    try {
      if (!category || category === 'all') {
        await window.guidegram.markAllAsRead(activeAccountId)
        setDialogsByAccount((prev) => {
          const list = prev[activeAccountId] || []
          return {
            ...prev,
            [activeAccountId]: list.map((d) => ({ ...d, unreadCount: 0 })),
          }
        })
      } else {
        const dialogs = dialogsByAccount[activeAccountId] || []
        const toMark = dialogs.filter((d) => {
          if (d.unreadCount <= 0) return false
          if (category === 'users') return d.isUser && !d.isBot
          if (category === 'groups') return d.isGroup
          if (category === 'channels') return d.isChannel
          if (category === 'bots') return d.isBot
          if (category === 'unread') return true
          return false
        })

        for (const d of toMark) {
          try {
            await window.guidegram.markAsRead(activeAccountId, d.id)
          } catch (err) {
            console.warn(`Failed to mark dialog ${d.id} as read:`, err)
          }
        }

        setDialogsByAccount((prev) => {
          const list = prev[activeAccountId] || []
          const toMarkIds = new Set(toMark.map((d) => d.id))
          return {
            ...prev,
            [activeAccountId]: list.map((d) =>
              toMarkIds.has(d.id) ? { ...d, unreadCount: 0 } : d
            ),
          }
        })
      }
      return true
    } catch (err) {
      console.error('Failed to mark all as read:', err)
      return false
    }
  }

  const handleOpenUserProfile = (
    peerId: string,
    initialDetailsOrTitle?: Partial<ChatDetails> | string
  ) => {
    const initialDetails =
      typeof initialDetailsOrTitle === 'string'
        ? { title: initialDetailsOrTitle }
        : initialDetailsOrTitle
    setViewingUserProfile({ peerId, initialDetails })
  }

  const handleSelectUserOrChat = useCallback(async (
    target: string,
    targetMsgId?: number,
    initialMeta?: Partial<DialogItem>
  ) => {
    if (!activeAccountId) return
    const dialogs = dialogsByAccountRef.current[activeAccountId] || []
    const cleanTarget = target.replace(/^@/, '').trim()
    const targetDigits = cleanTarget.replace(/^-100/, '').replace(/^-/, '')
    const isTargetNumeric = /^\d+$/.test(targetDigits)
    const found = dialogs.find(
      (d) =>
        d.id === cleanTarget ||
        d.id === target ||
        (d.username && d.username.toLowerCase() === cleanTarget.toLowerCase()) ||
        (isTargetNumeric && d.id.replace(/^-100/, '').replace(/^-/, '') === targetDigits) ||
        d.title.toLowerCase() === cleanTarget.toLowerCase() ||
        d.title.toLowerCase() === target.toLowerCase()
    )
    if (found) {
      handleSelectChat(found.id, targetMsgId)
      return
    }

    // If initialMeta exists, use it immediately with zero network latency
    if (initialMeta) {
      const peerId = initialMeta.id || cleanTarget
      const provisional: DialogItem = {
        id: peerId,
        accountId: activeAccountId,
        title: initialMeta.title || `Chat ${cleanTarget}`,
        username: initialMeta.username,
        avatarUrl: initialMeta.avatarUrl,
        unreadCount: initialMeta.unreadCount || 0,
        isUser: initialMeta.isUser ?? true,
        isGroup: initialMeta.isGroup ?? false,
        isChannel: initialMeta.isChannel ?? false,
        isBot: initialMeta.isBot ?? false,
        isPinned: false,
        accessHash: initialMeta.accessHash,
        ...initialMeta,
      }
      setDialogsByAccount((prev) => {
        const list = prev[activeAccountId] || []
        const exists = list.some((d) => d.id === peerId)
        return exists ? prev : { ...prev, [activeAccountId]: [provisional, ...list] }
      })
      handleSelectChat(peerId, targetMsgId)
      return
    }

    // Attempt peer resolution via MTProto if window.guidegram.resolvePeer exists
    if (window.guidegram?.resolvePeer) {
      try {
        const resolved = await window.guidegram.resolvePeer(activeAccountId, cleanTarget)
        if (resolved) {
          setDialogsByAccount((prev) => {
            const list = prev[activeAccountId] || []
            const exists = list.some((d) => d.id === resolved.id)
            return exists ? prev : { ...prev, [activeAccountId]: [resolved, ...list] }
          })
          handleSelectChat(resolved.id, targetMsgId)
          return
        }
      } catch (err) {
        console.warn('resolvePeer failed, falling back to provisional dialog or search query:', err)
      }
    }

    // If cleanTarget is numeric user ID, create a provisional dialog item
    if (isTargetNumeric) {
      const provisional: DialogItem = {
        id: cleanTarget,
        accountId: activeAccountId,
        title: `User ${cleanTarget}`,
        unreadCount: 0,
        isUser: true,
        isGroup: false,
        isChannel: false,
        isBot: false,
        isPinned: false,
      }
      setDialogsByAccount((prev) => {
        const list = prev[activeAccountId] || []
        const exists = list.some((d) => d.id === provisional.id)
        return exists ? prev : { ...prev, [activeAccountId]: [provisional, ...list] }
      })
      handleSelectChat(provisional.id, targetMsgId)
      return
    }

    setSearchQuery(cleanTarget)
  }, [activeAccountId, handleSelectChat])

  // Open Saved Messages for current active account
  const handleOpenSavedMessages = () => {
    if (isUnifiedInboxOpen) {
      setIsUnifiedInboxOpen(false)
    }
    const accId = activeAccountId || accounts[0]?.id
    if (!accId) return
    if (!activeAccountId && accounts.length > 0) {
      setActiveAccountId(accounts[0].id)
    }
    const currentAcc = accounts.find((a) => a.id === accId)
    const dialogs = dialogsByAccount[accId] || []
    // Look for Saved Messages dialog or self peer
    const savedChat = dialogs.find(
      (d) =>
        d.isSavedMessages ||
        d.title.toLowerCase() === 'saved messages' ||
        d.title === 'پیام‌های ذخیره‌شده' ||
        (currentAcc?.id && (d.id === currentAcc.id || isPeerMatch(d.id, currentAcc.id))) ||
        (currentAcc?.username && d.username?.toLowerCase() === currentAcc.username.toLowerCase()) ||
        (currentAcc?.phone && d.id === currentAcc.phone)
    )
    if (savedChat) {
      savedChat.title = 'Saved Messages'
      savedChat.isSavedMessages = true
      savedChat.isContact = false
      handleSelectChat(savedChat.id, undefined, savedChat)
    } else if (currentAcc?.id) {
      const provisional: Partial<DialogItem> = {
        title: 'Saved Messages',
        isSavedMessages: true,
        isUser: true,
        isContact: false,
      }
      handleSelectChat(currentAcc.id, undefined, provisional)
    } else if (currentAcc?.username) {
      handleSelectUserOrChat(currentAcc.username)
    } else {
      const provisional: Partial<DialogItem> = {
        title: 'Saved Messages',
        isSavedMessages: true,
        isUser: true,
        isContact: false,
      }
      handleSelectChat('me', undefined, provisional)
    }
  }


  const handleToggleNightMode = async () => {
    const isNight = config?.theme !== 'light'
    const nextTheme = isNight ? 'light' : 'dark'
    if (config) {
      setConfig({ ...config, theme: nextTheme })
    }
    await window.guidegram?.updateConfig({ theme: nextTheme })
  }

  // Pro Notification HUD Interactions
  const handleSelectFromNotification = (accountId: string, chatId: string, messageId?: number) => {
    navigateToChat(accountId, chatId, messageId)
    setActiveNotifications((prev) => prev.filter((n) => !(n.chatId === chatId && n.accountId === accountId)))
  }

  const handleQuickReplyFromNotification = async (
    accountId: string,
    chatId: string,
    text: string,
    replyToMsgId?: number
  ) => {
    if (!window.guidegram?.sendMessage) return
    const sent = await window.guidegram.sendMessage(
      accountId,
      chatId,
      text,
      replyToMsgId
    )
    if (sent) {
      const msgKey = chatMessagesKey(accountId, chatId)
      setMessagesByChat((prev) => {
        const list = prev[msgKey] || []
        let nextList = [...list, sent].sort((a, b) => (a.date - b.date) || (a.id - b.id))
        if (nextList.length > ACTIVE_CHAT_REALTIME_TAIL_LIMIT) {
          nextList = nextList.slice(-ACTIVE_CHAT_REALTIME_TAIL_LIMIT)
        }
        return pruneMessagesByChat({ ...prev, [msgKey]: nextList }, msgKey)
      })
      setDialogsByAccount((prev) => {
        const list = prev[accountId] || []
        return {
          ...prev,
          [accountId]: sortDialogList(list.map((d) =>
            d.id === chatId || isPeerMatch(d.id, chatId)
              ? {
                  ...d,
                  lastMessageText: text,
                  lastMessageDate: Date.now(),
                  lastMessageId: sent.id,
                  lastMessageIsOutgoing: true,
                  unreadCount: 0,
                }
              : d
          )),
        }
      })
    }
  }

  const handleMarkAsReadFromNotification = (accountId: string, chatId: string, messageId?: number) => {
    window.guidegram?.markAsRead?.(accountId, chatId, messageId || 0)
    setDialogsByAccount((prev) => {
      const list = prev[accountId] || []
      return {
        ...prev,
        [accountId]: list.map((d) => (d.id === chatId || isPeerMatch(d.id, chatId) ? { ...d, unreadCount: 0 } : d)),
      }
    })
    setActiveNotifications((prev) => prev.filter((n) => !(n.chatId === chatId && n.accountId === accountId)))
  }

  const handleMuteChatFromNotification = (accountId: string, chatId: string) => {
    window.guidegram?.toggleChatNotifications?.(accountId, chatId, true)
    setDialogsByAccount((prev) => {
      const list = prev[accountId] || []
      return {
        ...prev,
        [accountId]: list.map((d) => (d.id === chatId || isPeerMatch(d.id, chatId) ? { ...d, isMuted: true } : d)),
      }
    })
    setActiveNotifications((prev) => prev.filter((n) => !(n.chatId === chatId && n.accountId === accountId)))
  }

  const handleOpenProxyModal = useCallback(() => {
    setIsProxyModalOpen(true)
  }, [])

  const handleFoldersUpdated = useCallback((updated: CloudFolderItem[]) => {
    setCloudFolders(updated)
  }, [])

  const handleDialogsMutated = useCallback(
    (accountId: string, updater: (dialogs: DialogItem[]) => DialogItem[]) => {
      setDialogsByAccount((prev) => ({
        ...prev,
        [accountId]: updater(prev[accountId] || []),
      }))
    },
    []
  )

  const handleToggleMuteChat = useCallback((accountId: string, chatId: string, nextMuted: boolean) => {
    // 1. Immediately invoke MTProto backend to sync with Telegram server & update local session cache
    window.guidegram?.toggleChatNotifications?.(accountId, chatId, nextMuted)

    // 2. Optimistically update local dialogs state
    setDialogsByAccount((prev) => {
      const list = prev[accountId] || []
      return {
        ...prev,
        [accountId]: list.map((d) => (d.id === chatId || isPeerMatch(d.id, chatId) ? { ...d, isMuted: nextMuted } : d)),
      }
    })
  }, [])

  const handleDismissNotification = (id: string) => {
    setActiveNotifications((prev) => prev.filter((n) => n.id !== id))
  }

  // Listen to actions originating from the floating desktop notification window
  useEffect(() => {
    if (window.guidegram?.on) {
      const unsubDismiss = window.guidegram.on('notification:action:dismiss', (payload: any) => {
        if (payload?.id) {
          handleDismissNotification(payload.id)
        }
      })
      const unsubSelect = window.guidegram.on('notification:action:select', (payload: any) => {
        if (payload?.accountId && payload?.chatId) {
          navigateToChat(payload.accountId, payload.chatId, payload.messageId)
          if (payload.id) {
            handleDismissNotification(payload.id)
          }
        }
      })
      const unsubRead = window.guidegram.on('notification:action:read', (payload: any) => {
        if (payload?.accountId && payload?.chatId) {
          handleMarkAsReadFromNotification(payload.accountId, payload.chatId, payload.messageId)
        }
      })
      const unsubReply = window.guidegram.on('notification:action:reply', (payload: any) => {
        if (payload?.id) {
          handleDismissNotification(payload.id)
        }
      })
      const unsubMute = window.guidegram.on('notification:action:mute', (payload: any) => {
        if (payload?.accountId && payload?.chatId) {
          handleMuteChatFromNotification(payload.accountId, payload.chatId)
        }
      })

      return () => {
        unsubDismiss()
        unsubSelect()
        unsubRead()
        unsubReply()
        unsubMute()
      }
    }
  }, [])

  // Notification History Management Handlers
  const handleSelectFromHistory = (item: NotificationHistoryItem) => {
    navigateToChat(item.accountId, item.chatId, item.messageId)
    setNotificationHistory((prev) =>
      prev.map((h) => (h.id === item.id ? { ...h, isRead: true } : h))
    )
  }

  const handleMarkAllHistoryRead = () => {
    setNotificationHistory((prev) => prev.map((h) => ({ ...h, isRead: true })))
  }

  const handleClearHistory = () => {
    setNotificationHistory([])
    try {
      localStorage.removeItem('guidegram_notif_history')
    } catch (_) {}
  }

  const handleDeleteHistoryItem = (id: string) => {
    setNotificationHistory((prev) => prev.filter((h) => h.id !== id))
  }

  const handleMarkHistoryItemRead = (id: string) => {
    setNotificationHistory((prev) =>
      prev.map((h) => (h.id === id ? { ...h, isRead: true } : h))
    )
  }

  useEffect(() => {
    const handleTestNotification = () => {
      const testItem: ActiveNotificationItem = {
        id: `test_${Date.now()}`,
        accountId: activeAccountId || accounts[0]?.id || 'acc_test',
        chatId: activeChatId || 'chat_test',
        messageId: 9999,
        senderName: (document.documentElement.dir === 'rtl' ? 'پاول دورف (Telegram)' : 'Pavel Durov (Telegram)'),
        chatTitle: (document.documentElement.dir === 'rtl' ? 'راهنمای گایدگرام' : 'Guidegram Guide'),
        text: (document.documentElement.dir === 'rtl' ? 'این یک اعلان آزمایشی از موتور اعلان فوق‌پیشرفته گایدگرامه! می‌تونی همین الان رپلای بزنی یا دکمه خوانده شد رو کلیک کنی 🚀' : 'This is a test notification from Guidegram ultra-advanced notification engine! You can reply or mark as read 🚀'),
        date: Date.now(),
        isGroup: false,
      }
      if (configRef.current?.soundEnabled !== false) {
        playNotificationSound(configRef.current?.notificationTone || 'classic')
      }
      if (configRef.current?.notificationFlashTaskbar !== false) {
        window.guidegram?.flashWindow?.(true)
      }
      setNotificationHistory((prev) => {
        const histItem: NotificationHistoryItem = {
          id: testItem.id,
          accountId: testItem.accountId,
          chatId: testItem.chatId,
          messageId: testItem.messageId,
          senderName: testItem.senderName,
          chatTitle: testItem.chatTitle,
          text: testItem.text,
          date: testItem.date,
          isRead: false,
          isGroup: false,
        }
        return [histItem, ...prev].slice(0, 150)
      })
      setActiveNotifications((prev) => [testItem, ...prev.slice(0, 2)])
    }
    window.addEventListener('guidegram:test-notification', handleTestNotification)
    return () => window.removeEventListener('guidegram:test-notification', handleTestNotification)
  }, [activeAccountId, activeChatId, accounts])

  const handleAccountAdded = (newAccount: AccountInfo) => {
    setAccounts((prev) => {
      const exists = prev.some((a) => a.id === newAccount.id)
      if (exists) {
        return prev.map((a) => (a.id === newAccount.id ? newAccount : a))
      }
      return [...prev, newAccount]
    })
    setActiveAccountId(newAccount.id)
    loadDialogsForAccount(newAccount.id)
  }

  const handleUpdateAccountProxy = async (accountId: string, proxy?: ProxyConfig) => {
    if (!window.guidegram) return
    try {
      const updatedAccount = await window.guidegram.setAccountProxy(accountId, proxy)
      setAccounts((prev) =>
        prev.map((acc) => (acc.id === accountId ? { ...acc, ...updatedAccount } : acc))
      )
    } catch (err: any) {
      console.error('Failed to set account proxy:', err)
      setAppToast(document.documentElement.dir === 'rtl' ? ('خطا در اعمال پروکسی: ' + (err?.message || 'نامشخص')) : ('Failed to apply proxy: ' + (err?.message || 'Unknown error')))
    }
  }

  const handleLogoutAccount = async (accountId: string) => {
    if (!window.guidegram) return
    await window.guidegram.logoutAccount(accountId)
    setAccounts((prev) => prev.filter((a) => a.id !== accountId))
    if (activeAccountId === accountId) {
      setActiveAccountId(null)
      setActiveChatId(null)
    }
  }

  const currentAccount = accounts.find((a) => a.id === activeAccountId) || null
  const currentDialogs = (activeAccountId && dialogsByAccount[activeAccountId]) || []
  const currentChat = currentDialogs.find((d) => d.id === activeChatId || isPeerMatch(d.id, activeChatId)) || null
  const activeMessagesKey = activeAccountId && activeChatId ? chatMessagesKey(activeAccountId, activeChatId) : null
  const currentMessages = (activeMessagesKey && messagesByChat[activeMessagesKey]) || []

  const isSavedMessagesActive = useMemo(() => {
    if (isUnifiedInboxOpen || !activeChatId) return false
    if (activeChatId === 'me') return true
    if (currentChat?.isSavedMessages) return true
    if (currentChat?.title?.toLowerCase() === 'saved messages' || currentChat?.title === 'پیام‌های ذخیره‌شده') return true
    if (currentAccount?.id && (currentChat?.id === currentAccount.id || isPeerMatch(currentChat?.id, currentAccount.id))) return true
    if (currentAccount?.id && (activeChatId === currentAccount.id || isPeerMatch(activeChatId, currentAccount.id))) return true
    if (currentAccount?.phone && (activeChatId === currentAccount.phone || currentChat?.id === currentAccount.phone)) return true
    if (currentAccount?.username && currentChat?.username && currentChat.username.toLowerCase() === currentAccount.username.toLowerCase()) return true
    return false
  }, [isUnifiedInboxOpen, activeChatId, currentChat, currentAccount])

  // Compute archived + tab unread counts in a single pass over currentDialogs
  const { archivedUnreadCount, unreadCounts } = useMemo<{
    archivedUnreadCount: number
    unreadCounts: Record<TabCategory, number>
  }>(() => {
    let archived = 0
    let all = 0
    let users = 0
    let groups = 0
    let channels = 0
    let bots = 0
    let unread = 0

    const folderCount = cloudFolders.length
    const folderTotals = folderCount > 0 ? new Array<number>(folderCount).fill(0) : []
    const peerMatches = (list?: string[], targetId?: string): boolean => {
      if (!list || list.length === 0 || !targetId) return false
      if (list.includes(targetId)) return true
      const cleanTarget = targetId.replace(/^-100/, '').replace(/^-/, '')
      for (let k = 0; k < list.length; k++) {
        if (list[k].replace(/^-100/, '').replace(/^-/, '') === cleanTarget) return true
      }
      return false
    }

    for (let i = 0; i < currentDialogs.length; i++) {
      const d = currentDialogs[i]
      const u = d.unreadCount || 0
      const isArchived = d.folderId === 1 || Boolean((d as any).archived)
      const isBroadcast = d.isBroadcast ?? (d.isChannel && !d.isGroup)
      const isGroup = d.isGroup || (d.isChannel && !isBroadcast)

      if (isArchived) {
        archived += u
      } else {
        all += u
        if (u > 0) unread += 1
        if (d.isUser && !d.isBot) users += u
        if (isGroup) groups += u
        if (isBroadcast) channels += u
        if (d.isBot) bots += u
      }

      if (folderCount > 0 && u > 0) {
        for (let fi = 0; fi < folderCount; fi++) {
          const f = cloudFolders[fi]
          if (peerMatches(f.excludePeerIds, d.id)) continue
          if (f.excludeMuted && d.isMuted) continue
          if (f.excludeArchived && isArchived) continue
          const isIncluded = peerMatches(f.includePeerIds, d.id) || peerMatches(f.pinnedPeerIds, d.id)
          if (
            isIncluded ||
            (f.broadcasts && isBroadcast) ||
            (f.groups && isGroup) ||
            (f.bots && d.isBot) ||
            ((f.contacts || f.nonContacts) && d.isUser && !d.isBot)
          ) {
            folderTotals[fi] += u
          }
        }
      }
    }

    const counts: Record<TabCategory, number> = {
      all,
      users,
      groups,
      channels,
      bots,
      unread,
      archived,
    }
    for (let fi = 0; fi < folderCount; fi++) {
      counts[`folder:${cloudFolders[fi].id}`] = folderTotals[fi]
    }
    return { archivedUnreadCount: archived, unreadCounts: counts }
  }, [currentDialogs, cloudFolders])

  // Compute unread counts per account for multi-account switcher (excluding muted chats)
  const unreadCountsByAccount = useMemo(() => {
    const map: Record<string, number> = {}
    for (const acc of accounts) {
      const dList = dialogsByAccount[acc.id] || []
      let sum = 0
      for (let i = 0; i < dList.length; i++) {
        const d = dList[i]
        if (!d.isMuted && !d.isSavedMessages && d.folderId !== 1 && !(d as any).archived) {
          sum += d.unreadCount || 0
        }
      }
      map[acc.id] = sum
    }
    return map
  }, [accounts, dialogsByAccount])

  // Global keyboard shortcut handler (Escape key)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (handleGlobalModalKeyDown(e)) {
        return
      }

      if (e.key === 'Backspace') {
        const target = e.target as HTMLElement | null
        const isEditable =
          target &&
          (target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.tagName === 'SELECT' ||
            target.isContentEditable ||
            Boolean(target.closest('[contenteditable="true"]')))
        if (!isEditable) {
          if (isUnifiedInboxOpen) {
            e.preventDefault()
            setIsUnifiedInboxOpen(false)
            return
          }
          if (activeChatId) {
            e.preventDefault()
            setActiveChatId(null)
            return
          }
        }
      }

      if (e.key === 'Escape') {
        // Priority 1: Close topmost modals / overlays
        if (forwardMessage) {
          setForwardMessage(null)
          return
        }
        if (isCloseConfirmOpen) {
          setIsCloseConfirmOpen(false)
          return
        }
        if (isAddAccountOpen) {
          setIsAddAccountOpen(false)
          return
        }
        if (isProxyModalOpen) {
          setIsProxyModalOpen(false)
          return
        }
        if (isSettingsOpen) {
          setIsSettingsOpen(false)
          return
        }
        if (isMainMenuOpen) {
          setIsMainMenuOpen(false)
          return
        }
        // Priority 2: Clear search query if active
        if (searchQuery.trim().length > 0) {
          setSearchQuery('')
          return
        }
        // Priority 3: Close Unified Inbox
        if (isUnifiedInboxOpen) {
          setIsUnifiedInboxOpen(false)
          return
        }
        // Priority 4: Deselect active chat (Telegram Desktop ESC behavior)
        if (activeChatId) {
          setActiveChatId(null)
          return
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [
    forwardMessage,
    isCloseConfirmOpen,
    isAddAccountOpen,
    isProxyModalOpen,
    isSettingsOpen,
    isMainMenuOpen,
    searchQuery,
    isUnifiedInboxOpen,
    activeChatId,
  ])

  // Listen for close-confirm request triggered by main process (e.g. Alt+F4 / native close)
  useEffect(() => {
    const unsub = window.guidegram?.on?.('app:request-close-confirm', () => {
      setIsCloseConfirmOpen(true)
    })
    return () => {
      unsub?.()
    }
  }, [])

  // Smooth Loading Splash
  if (!isLoaded) {
    return (
      <div className="h-screen w-screen bg-dark-950 flex flex-col items-center justify-center text-white select-none">
        <div className="w-20 h-20 rounded-3xl overflow-hidden shadow-glow mb-4 animate-pulse border border-accent-cyan/30">
          <img src={logoImg} alt="Guidegram Logo" className="w-full h-full object-cover" />
        </div>
        <div className="text-xs font-semibold text-gray-400">Loading Guidegram...</div>
      </div>
    )
  }

  // Handle window close request
  const handleRequestClose = async () => {
    if (window.guidegram?.requestClose) {
      const res = await window.guidegram.requestClose()
      if (res.action === 'ask') {
        setIsCloseConfirmOpen(true)
      }
    } else {
      window.guidegram?.closeWindow?.()
    }
  }

  const handleConfirmClose = async (action: 'minimize' | 'quit', remember: boolean) => {
    setIsCloseConfirmOpen(false)
    if (window.guidegram?.confirmClose) {
      await window.guidegram.confirmClose(action, remember)
      if (remember && config) {
        setConfig({ ...config, closeAction: action, rememberCloseAction: true })
      }
    }
  }

  return (
    <div className="flex flex-col h-[100dvh] w-full max-w-[100vw] overflow-hidden bg-dark-950 font-sans">
      {/* Accessible Screen-Reader Polite Live Region (WCAG 4.1.3 Status Messages) */}
      <div
        id="a11y-live-announcer"
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      >
        {a11yAnnouncement}
      </div>

      {/* 1. Integrated Custom TitleBar */}
      <TitleBar
        activeAccount={currentAccount}
        ghostMode={ghostMode}
        isPasscodeSet={isPasscodeConfigured}
        onLockApp={handleManualLockApp}
        onToggleGhostMode={handleToggleGhostMode}
        onRequestClose={handleRequestClose}
        onToggleMainMenu={() => setIsMainMenuOpen(true)}
        onOpenSavedMessages={handleOpenSavedMessages}
        onOpenMcpHub={() => setIsMcpHubOpen(true)}
        onCheckUpdate={handleManualCheckUpdate}
        isCheckingUpdate={isCheckingUpdate}
        onOpenProxyModal={() => setIsProxyModalOpen(true)}
        onOpenNotificationHistory={() => setIsNotificationHistoryOpen(true)}
        onOpenGlobalTrashVault={() => setIsGlobalTrashVaultOpen(true)}
        unreadNotificationsCount={notificationHistory.filter((i) => !i.isRead).length}
      />

      {/* Floating System Notification Toast */}
      {appToast && (
        <div
          onClick={() => {
            if (appToastTimeoutRef.current) clearTimeout(appToastTimeoutRef.current)
            setAppToast(null)
          }}
          className="fixed top-12 left-1/2 -translate-x-1/2 z-[100] px-4 py-2 bg-dark-900/95 border border-primary-500/40 text-gray-100 text-xs font-semibold rounded-2xl shadow-2xl backdrop-blur-md animate-in fade-in slide-in-from-top-2 duration-200 flex items-center gap-2 cursor-pointer hover:bg-dark-850 select-none"
          title="Dismiss"
        >
          <span className="w-2 h-2 rounded-full bg-accent-cyan animate-pulse" />
          <span>{appToast}</span>
        </div>
      )}

      {/* 2. Main Content: Welcome Screen OR Active Multi-Account Workspace */}
      {accounts.length === 0 ? (
        <WelcomeScreen
          onOpenAddAccount={() => setIsAddAccountOpen(true)}
          onOpenAccountImport={() => setIsAccountImportOpen(true)}
          onOpenProxyModal={() => setIsProxyModalOpen(true)}
          onOpenSettings={() => setIsSettingsOpen(true)}
        />
      ) : isUnifiedInboxOpen ? (
        <div className="flex flex-1 min-h-0 overflow-hidden">
          <nav role="navigation" aria-label="Accounts and services">
            <AccountDock
              accounts={accounts}
              activeAccountId={activeAccountId}
              unreadCountsByAccount={unreadCountsByAccount}
              isUnifiedInboxOpen={isUnifiedInboxOpen}
              onSelectAccount={handleSelectAccount}
              onOpenAddAccount={() => setIsAddAccountOpen(true)}
              onToggleUnifiedInbox={() => setIsUnifiedInboxOpen(!isUnifiedInboxOpen)}
              onOpenProxyModal={() => setIsProxyModalOpen(true)}
              onOpenSettings={() => setIsSettingsOpen(true)}
              onOpenMcpHub={() => setIsMcpHubOpen(true)}
              onOpenSavedMessages={handleOpenSavedMessages}
              isSavedMessagesActive={isSavedMessagesActive}
              onOpenAccountExport={() => setIsAccountExportOpen(true)}
              onOpenTonWallet={() => setIsTonWalletOpen(true)}
            />
          </nav>
          <React.Suspense fallback={<div className="flex-1 flex items-center justify-center bg-dark-900 text-gray-400 text-sm">Loading Unified Inbox...</div>}>
            <UnifiedInbox
              accounts={accounts}
              allDialogs={dialogsByAccount}
              onSelectAccountAndChat={(accId, chatId) => {
                navigateToChat(accId, chatId)
              }}
              onDialogsMutated={handleDialogsMutated}
            />
          </React.Suspense>
        </div>
      ) : isMobile ? (
        /* Mobile Single-Column Responsive View (Master-Detail) */
        <div className="flex flex-1 min-h-0 overflow-hidden w-full relative">
          <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden w-full">
            {/* Show ChatTabs only if conversation is not open */}
            {!activeChatId && (
              <ChatTabs
                accountId={currentAccount?.id}
                activeTab={activeTab}
                onTabChange={setActiveTab}
                unreadCounts={unreadCounts}
                markAllReadEnabled={config?.markAllReadEnabled ?? true}
                onMarkAllAsRead={handleMarkAllAsRead}
                onCloudFoldersLoaded={setCloudFolders}
                cloudFolders={cloudFolders}
                onOpenFolderManager={() => setIsFolderManagerOpen(true)}
              />
            )}

            {/* Conversation List Column */}
            {!activeChatId ? (
              <div className="flex-1 flex flex-col h-full bg-dark-850 overflow-hidden w-full">
                <ChatList
                  account={currentAccount}
                  dialogs={currentDialogs}
                  activeChatId={activeChatId}
                  activeTab={activeTab}
                  searchQuery={searchQuery}
                  showChatId={config?.showChatId ?? true}
                  ghostMode={ghostMode}
                  cloudFolders={cloudFolders}
                  isLoadingDialogs={isLoadingDialogs}
                  onSearchChange={setSearchQuery}
                  onSelectChat={handleSelectChat}
                  onSelectPeer={handleSelectUserOrChat}
                  isLoadingMoreDialogs={isLoadingMoreDialogs}
                  onLoadMoreDialogs={handleLoadMoreDialogs}
                  onOpenProxyModal={handleOpenProxyModal}
                  onFoldersUpdated={handleFoldersUpdated}
                  onToggleMute={handleToggleMuteChat}
                  onDialogsMutated={handleDialogsMutated}
                />
              </div>
            ) : (
              /* Active Conversation Viewport with Back button to return to chat list */
              <main role="main" aria-label="Active conversation" className="flex-1 flex flex-col h-full min-w-0 overflow-hidden relative w-full">
                <React.Suspense fallback={<div className="flex-1 bg-[var(--bg-primary)]" />}>
                  <ChatViewport
                    chat={currentChat}
                    messages={currentMessages}
                    isBotAccount={Boolean(accounts.find((a) => a.id === activeAccountId)?.isBot)}
                    ghostMode={ghostMode}
                    onBack={() => setActiveChatId(null)}
                    showChatId={config?.showChatId ?? true}
                    showMessageId={config?.showMessageId ?? true}
                    showSeconds={config?.showSeconds ?? true}
                    showSenderAvatar={config?.showSenderAvatar ?? true}
                    quickForwardToSaved={config?.quickForwardToSaved ?? true}
                    alwaysDeleteBoth={config?.alwaysDeleteBoth ?? true}
                    copyCallbackData={config?.copyCallbackData ?? true}
                    disableAnimations={config?.disableAnimations ?? false}
                    enableThanosDust={config?.enableThanosDust ?? true}
                    suppressLinkWarning={config?.suppressLinkWarning ?? false}
                    autoDownload={config?.autoDownload}
                    chatFontSize={config?.chatFontSize || 14}
                    bubbleRadius={config?.bubbleRadius ?? 16}
                    bubblePadding={config?.bubblePadding ?? 10}
                    onSendMessage={handleSendMessage}
                    onSendMedia={handleSendMedia}
                    onSendMediaGroup={handleSendMediaGroup}
                    onOpenDirectForward={(msg) => {
                      setForwardMessage(msg)
                      setForwardMessagesList(null)
                    }}
                    onOpenBatchDirectForward={(msgs) => {
                      setForwardMessagesList(msgs)
                      setForwardMessage(msgs[0] || null)
                    }}
                    onQuickForwardToSaved={handleQuickForwardToSaved}
                    onDeleteMessage={handleDeleteMessage}
                    onDeleteMessages={handleDeleteMessages}
                    onEditMessage={handleEditMessage}
                    onToggleGhostMode={handleToggleGhostMode}
                    onSelectUserOrChat={handleSelectUserOrChat}
                    onOpenUserProfile={handleOpenUserProfile}
                    initialScrollMsgId={initialScrollMsgId}
                    onClearInitialScroll={() => setInitialScrollMsgId(null)}
                    onMergeHistoricalMessages={handleMergeHistoricalMessages}
                    onPurgeLocalDeletedMessages={handlePurgeLocalDeletedMessages}
                    onUpdateUnreadCount={handleUpdateUnreadCount}
                    onOpenProxyModal={(url) => {
                      if (url) setProxyToImport(url)
                      setIsProxyModalOpen(true)
                    }}
                  />
                </React.Suspense>
              </main>
            )}
          </div>
        </div>
      ) : (
        <div className={`flex flex-1 min-h-0 overflow-hidden ${isResizingSidebar ? 'select-none' : ''}`}>
          {/* Vertical Multi-Account Dock */}
          <nav role="navigation" aria-label="Accounts and services">
            <AccountDock
              accounts={accounts}
              activeAccountId={activeAccountId}
              unreadCountsByAccount={unreadCountsByAccount}
              isUnifiedInboxOpen={isUnifiedInboxOpen}
              onSelectAccount={handleSelectAccount}
              onOpenAddAccount={() => setIsAddAccountOpen(true)}
              onToggleUnifiedInbox={() => setIsUnifiedInboxOpen(!isUnifiedInboxOpen)}
              onOpenProxyModal={() => setIsProxyModalOpen(true)}
              onOpenSettings={() => setIsSettingsOpen(true)}
              onOpenMcpHub={() => setIsMcpHubOpen(true)}
              onOpenSavedMessages={handleOpenSavedMessages}
              isSavedMessagesActive={isSavedMessagesActive}
              onOpenAccountExport={() => setIsAccountExportOpen(true)}
              onOpenTonWallet={() => setIsTonWalletOpen(true)}
            />
          </nav>

          {/* Active Account Workspace with Full-Width Folder Tabs Header */}
          <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
            {/* Full-width Folder Tabs Header spanning across the entire window */}
            <ChatTabs
              accountId={currentAccount?.id}
              activeTab={activeTab}
              onTabChange={setActiveTab}
              unreadCounts={unreadCounts}
              markAllReadEnabled={config?.markAllReadEnabled ?? true}
              onMarkAllAsRead={handleMarkAllAsRead}
              onCloudFoldersLoaded={setCloudFolders}
              cloudFolders={cloudFolders}
              onOpenFolderManager={() => setIsFolderManagerOpen(true)}
            />

            {/* Split View: Chat List Sidebar & Active Conversation */}
            <div className="flex flex-1 min-h-0 overflow-hidden">
              {/* Resizable Chat List Column */}
              <aside
                role="complementary"
                aria-label="Conversations sidebar"
                style={{ width: `${sidebarWidth}px` }}
                className="shrink-0 flex flex-col h-full bg-dark-850 overflow-hidden"
              >
                <ChatList
                  account={currentAccount}
                  dialogs={currentDialogs}
                  activeChatId={activeChatId}
                  activeTab={activeTab}
                  searchQuery={searchQuery}
                  showChatId={config?.showChatId ?? true}
                  ghostMode={ghostMode}
                  cloudFolders={cloudFolders}
                  isLoadingDialogs={isLoadingDialogs}
                  onSearchChange={setSearchQuery}
                  onSelectChat={handleSelectChat}
                  onSelectPeer={handleSelectUserOrChat}
                  isLoadingMoreDialogs={isLoadingMoreDialogs}
                  onLoadMoreDialogs={handleLoadMoreDialogs}
                  onOpenProxyModal={handleOpenProxyModal}
                  onFoldersUpdated={handleFoldersUpdated}
                  onToggleMute={handleToggleMuteChat}
                  onDialogsMutated={handleDialogsMutated}
                />
              </aside>

              {/* Draggable Divider / Splitter between ChatList and ChatViewport */}
              <div
                role="separator"
                aria-orientation="vertical"
                aria-label="Resize sidebar"
                tabIndex={0}
                onMouseDown={() => setIsResizingSidebar(true)}
                title="Drag to resize sidebar"
                className="w-1.5 hover:w-2 bg-white/5 hover:bg-primary-500/50 active:bg-primary-500 cursor-col-resize shrink-0 transition-all z-20 group relative flex items-center justify-center"
              >
                <div className="w-0.5 h-6 bg-white/20 group-hover:bg-white rounded-full transition-colors" />
              </div>

              {/* Active Conversation Viewport with 64Gram Fork Enhancements */}
              <main role="main" aria-label="Active conversation" className="flex-1 flex flex-col h-full min-w-0 overflow-hidden relative">
                <React.Suspense fallback={<div className="flex-1 bg-[var(--bg-primary)]" />}>
                  <ChatViewport
                    chat={currentChat}
                    messages={currentMessages}
                    isBotAccount={Boolean(accounts.find((a) => a.id === activeAccountId)?.isBot)}
                    ghostMode={ghostMode}
                    showChatId={config?.showChatId ?? true}
                    showMessageId={config?.showMessageId ?? true}
                    showSeconds={config?.showSeconds ?? true}
                    showSenderAvatar={config?.showSenderAvatar ?? true}
                    quickForwardToSaved={config?.quickForwardToSaved ?? true}
                    alwaysDeleteBoth={config?.alwaysDeleteBoth ?? true}
                    copyCallbackData={config?.copyCallbackData ?? true}
                    disableAnimations={config?.disableAnimations ?? false}
                    enableThanosDust={config?.enableThanosDust ?? true}
                    suppressLinkWarning={config?.suppressLinkWarning ?? false}
                    autoDownload={config?.autoDownload}
                    chatFontSize={config?.chatFontSize || 14}
                    bubbleRadius={config?.bubbleRadius ?? 16}
                    bubblePadding={config?.bubblePadding ?? 10}
                    onSendMessage={handleSendMessage}
                    onSendMedia={handleSendMedia}
                    onSendMediaGroup={handleSendMediaGroup}
                    onOpenDirectForward={(msg) => {
                      setForwardMessage(msg)
                      setForwardMessagesList(null)
                    }}
                    onOpenBatchDirectForward={(msgs) => {
                      setForwardMessagesList(msgs)
                      setForwardMessage(msgs[0] || null)
                    }}
                    onQuickForwardToSaved={handleQuickForwardToSaved}
                    onDeleteMessage={handleDeleteMessage}
                    onDeleteMessages={handleDeleteMessages}
                    onEditMessage={handleEditMessage}
                    onToggleGhostMode={handleToggleGhostMode}
                    onSelectUserOrChat={handleSelectUserOrChat}
                    onOpenUserProfile={handleOpenUserProfile}
                    initialScrollMsgId={initialScrollMsgId}
                    onClearInitialScroll={() => setInitialScrollMsgId(null)}
                    onMergeHistoricalMessages={handleMergeHistoricalMessages}
                    onPurgeLocalDeletedMessages={handlePurgeLocalDeletedMessages}
                    onUpdateUnreadCount={handleUpdateUnreadCount}
                    onOpenProxyModal={(url) => {
                      if (url) setProxyToImport(url)
                      setIsProxyModalOpen(true)
                    }}
                  />
                </React.Suspense>
              </main>
            </div>
          </div>
        </div>
      )}

      {/* Main Telegram Desktop Drawer & Modals (Code-Split via Suspense) */}
      <React.Suspense fallback={null}>
        {isMainMenuOpen && (
          <MainMenuDrawer
            isOpen={isMainMenuOpen}
            onClose={() => setIsMainMenuOpen(false)}
            accounts={accounts}
            activeAccount={currentAccount}
            onSelectAccount={handleSelectAccount}
            onOpenAddAccount={() => {
              setIsMainMenuOpen(false)
              setIsAddAccountOpen(true)
            }}
            onOpenSettings={() => {
              setIsMainMenuOpen(false)
              setSettingsInitialTab('general')
              setIsSettingsOpen(true)
            }}
            onOpenMcpHub={() => {
              setIsMainMenuOpen(false)
              setIsMcpHubOpen(true)
            }}
            onOpenOwnedAssets={() => {
              setIsMainMenuOpen(false)
              setIsOwnedAssetsOpen(true)
            }}
            onOpenProxyModal={() => {
              setIsMainMenuOpen(false)
              setIsProxyModalOpen(true)
            }}
            onOpenSavedMessages={() => {
              setIsMainMenuOpen(false)
              handleOpenSavedMessages()
            }}
            ghostMode={ghostMode}
            onToggleGhostMode={handleToggleGhostMode}
            onOpenProfile={() => {
              setIsMainMenuOpen(false)
              setIsMyProfileOpen(true)
            }}
            onOpenNewGroup={() => {
              setIsMainMenuOpen(false)
              setCreateChatState({ isOpen: true, mode: 'group' })
            }}
            onOpenNewChannel={() => {
              setIsMainMenuOpen(false)
              setCreateChatState({ isOpen: true, mode: 'channel' })
            }}
            onOpenContacts={() => {
              setIsMainMenuOpen(false)
              setIsContactsOpen(true)
            }}
            onOpenContactChanges={() => {
              setIsMainMenuOpen(false)
              setIsContactChangesOpen(true)
            }}
            onOpenCalls={() => {
              setIsMainMenuOpen(false)
              setIsCallsOpen(true)
            }}
            onJoinedChat={handleJoinedChat}
            onOpenArchivedChats={() => {
              setIsMainMenuOpen(false)
              setActiveTab('archived' as any)
            }}
            onOpenSupport={() => {
              setIsMainMenuOpen(false)
              setIsSupportModalOpen(true)
            }}
            archivedUnreadCount={archivedUnreadCount}
            unreadCountsByAccount={unreadCountsByAccount}
            isNightMode={config?.theme !== 'light'}
            onToggleNightMode={handleToggleNightMode}
            onOpenAccountExport={() => setIsAccountExportOpen(true)}
            onOpenTonWallet={() => setIsTonWalletOpen(true)}
          />
        )}

        {isMyProfileOpen && (
          <MyProfileDrawer
            isOpen={isMyProfileOpen}
            onClose={() => setIsMyProfileOpen(false)}
            account={currentAccount}
          />
        )}

        {isAccountExportOpen && (
          <React.Suspense fallback={null}>
            <AccountExportModal
              isOpen={isAccountExportOpen}
              onClose={() => setIsAccountExportOpen(false)}
              accounts={accounts}
            />
          </React.Suspense>
        )}

        {isAccountImportOpen && (
          <React.Suspense fallback={null}>
            <AccountImportModal
              isOpen={isAccountImportOpen}
              onClose={() => setIsAccountImportOpen(false)}
              onAccountsImported={(importedAccs) => {
                setAccounts((prev) => {
                  const merged = [...prev]
                  for (const acc of importedAccs) {
                    const idx = merged.findIndex((a) => a.id === acc.id)
                    if (idx >= 0) merged[idx] = { ...merged[idx], ...acc }
                    else merged.push(acc)
                  }
                  return merged
                })
                if (importedAccs[0]?.id) {
                  setActiveAccountId(importedAccs[0].id)
                  loadDialogsForAccount(importedAccs[0].id)
                }
              }}
            />
          </React.Suspense>
        )}

        {isTonWalletOpen && (
          <React.Suspense fallback={null}>
            <TonWalletModal
              isOpen={isTonWalletOpen}
              accountId={activeAccountId || accounts[0]?.id || 'default'}
              accountName={
                accounts.find((a) => a.id === activeAccountId)?.firstName ||
                accounts[0]?.firstName ||
                'My Account'
              }
              onClose={() => setIsTonWalletOpen(false)}
            />
          </React.Suspense>
        )}

        {isContactsOpen && (
          <ContactsModal
            isOpen={isContactsOpen}
            accountId={currentAccount?.id}
            onClose={() => setIsContactsOpen(false)}
            onSelectContact={(contactId) => {
              setIsContactsOpen(false)
              handleSelectUserOrChat(contactId)
            }}
          />
        )}

        {isCallsOpen && (
          <CallsModal
            isOpen={isCallsOpen}
            accountId={currentAccount?.id}
            onClose={() => setIsCallsOpen(false)}
            onSelectPeer={(peerId) => {
              setIsCallsOpen(false)
              handleSelectUserOrChat(peerId)
            }}
          />
        )}

        {createChatState.isOpen && (
          <CreateChatModal
            isOpen={createChatState.isOpen}
            mode={createChatState.mode}
            accountId={currentAccount?.id}
            onClose={() => setCreateChatState((prev) => ({ ...prev, isOpen: false }))}
            onChatCreated={(chat) => {
              if (currentAccount) {
                loadDialogsForAccount(currentAccount.id)
              }
              if (chat?.id) {
                handleSelectChat(chat.id)
              }
            }}
          />
        )}

        {isAddAccountOpen && (
          <AddAccountModal
            isOpen={isAddAccountOpen}
            onClose={() => setIsAddAccountOpen(false)}
            onAccountAdded={handleAccountAdded}
            onOpenAccountImport={() => setIsAccountImportOpen(true)}
          />
        )}

        {(Boolean(forwardMessage) || (Boolean(forwardMessagesList) && forwardMessagesList!.length > 0)) && (
          <DirectForwardModal
            isOpen={!!forwardMessage || (!!forwardMessagesList && forwardMessagesList.length > 0)}
            message={forwardMessage || (forwardMessagesList ? forwardMessagesList[0] : null)}
            messages={forwardMessagesList || (forwardMessage ? [forwardMessage] : undefined)}
            dialogs={currentDialogs}
            accountId={activeAccountId || undefined}
            onClose={() => {
              setForwardMessage(null)
              setForwardMessagesList(null)
            }}
            onForward={handleDirectForward}
          />
        )}

        {isProxyModalOpen && (
          <ProxySettingsModal
            isOpen={isProxyModalOpen}
            accounts={accounts}
            activeAccountId={activeAccountId}
            initialProxyToImport={proxyToImport}
            onClose={() => {
              setIsProxyModalOpen(false)
              setProxyToImport(undefined)
            }}
            onUpdateAccountProxy={handleUpdateAccountProxy}
          />
        )}

        {isSettingsOpen && (
          <SettingsModal
            isOpen={isSettingsOpen}
            accounts={accounts}
            activeAccountId={activeAccountId || accounts[0]?.id || ''}
            initialTab={settingsInitialTab}
            onClose={() => setIsSettingsOpen(false)}
            onLogoutAccount={handleLogoutAccount}
            onConfigUpdated={(newCfg) => setConfig(newCfg)}
            onUpdateFound={(info) => setUpdateInfo(info)}
            onOpenSupport={() => setIsSupportModalOpen(true)}
            onOpenContactChanges={() => {
              setIsSettingsOpen(false)
              setIsContactChangesOpen(true)
            }}
            onOpenProxy={() => {
              setIsSettingsOpen(false)
              setIsProxyModalOpen(true)
            }}
          />
        )}

        {isContactChangesOpen && (
          <ContactChangesModal
            isOpen={isContactChangesOpen}
            accountId={currentAccount?.id || ''}
            onClose={() => setIsContactChangesOpen(false)}
            onOpenChat={(chatId, initialMeta) => {
              setIsContactChangesOpen(false)
              handleSelectUserOrChat(chatId, undefined, initialMeta)
            }}
            onOpenUserProfile={(peerId, initialDetails) => {
              setIsContactChangesOpen(false)
              handleOpenUserProfile(peerId, initialDetails)
            }}
          />
        )}

        {viewingUserProfile && (
          <UserProfileDrawer
            isOpen={Boolean(viewingUserProfile)}
            accountId={activeAccountId || accounts[0]?.id || ''}
            peerId={viewingUserProfile.peerId}
            initialDetails={viewingUserProfile.initialDetails}
            currentChatId={activeChatId}
            onClose={() => setViewingUserProfile(null)}
            onSelectUserOrChat={(target, targetMsgId) => {
              setViewingUserProfile(null)
              handleSelectUserOrChat(target, targetMsgId, viewingUserProfile.initialDetails)
            }}
            onSearchFromUser={(peerId) => {
              setViewingUserProfile(null)
              handleSelectUserOrChat(peerId, undefined, viewingUserProfile.initialDetails)
            }}
            onMentionUser={() => {
              setViewingUserProfile(null)
            }}
            onShowToast={triggerAppToast}
          />
        )}

        {isMcpHubOpen && (
          <McpHubModal
            isOpen={isMcpHubOpen}
            onClose={() => setIsMcpHubOpen(false)}
            onOpenSettings={(tab) => {
              setIsMcpHubOpen(false)
              setSettingsInitialTab(tab || 'mcp')
              setIsSettingsOpen(true)
            }}
          />
        )}

        {isOwnedAssetsOpen && (
          <OwnedAssetsModal
            isOpen={isOwnedAssetsOpen}
            onClose={() => setIsOwnedAssetsOpen(false)}
            accounts={accounts}
            activeAccountId={activeAccountId}
            dialogsByAccount={dialogsByAccount}
            onSelectChat={(accountId, chatId) => {
              if (accountId && accountId !== activeAccountId) {
                handleSelectAccount(accountId)
              }
              setActiveChatId(chatId)
            }}
          />
        )}

        {isSupportModalOpen && (
          <SupportModal
            isOpen={isSupportModalOpen}
            onClose={() => setIsSupportModalOpen(false)}
          />
        )}

        {isCloseConfirmOpen && (
          <CloseConfirmModal
            isOpen={isCloseConfirmOpen}
            onClose={() => setIsCloseConfirmOpen(false)}
            onConfirm={handleConfirmClose}
          />
        )}

        {Boolean(whatsNewVersion) && (
          <WhatsNewModal
            isOpen={!!whatsNewVersion}
            version={whatsNewVersion || '1.8.0'}
            onClose={() => setWhatsNewVersion(null)}
          />
        )}

        {isShortcutsModalOpen && (
          <KeyboardShortcutsModal
            isOpen={isShortcutsModalOpen}
            onClose={() => setIsShortcutsModalOpen(false)}
          />
        )}

        {isFolderManagerOpen && (
          <FolderManagerModal
            isOpen={isFolderManagerOpen}
            accountId={currentAccount?.id}
            folders={cloudFolders}
            onClose={() => setIsFolderManagerOpen(false)}
            onFoldersUpdated={handleFoldersUpdated}
          />
        )}
      </React.Suspense>

      {updateInfo && updateInfo.hasUpdate && (
        <UpdateBanner
          updateInfo={updateInfo}
          onDismiss={() => {
            if (!updateInfo.isMandatory) {
              setUpdateInfo(null)
            }
          }}
        />
      )}

      {isGlobalTrashVaultOpen && (
        <React.Suspense fallback={null}>
          <GlobalTrashVaultModal
            isOpen={isGlobalTrashVaultOpen}
            accountId={activeAccountId}
            dialogs={dialogsByAccount[activeAccountId || ''] || []}
            isFa={false}
            onClose={() => setIsGlobalTrashVaultOpen(false)}
            onOpenChat={(chatId) => handleSelectChat(chatId)}
            onPurgedChat={(chatId) => handlePurgeLocalDeletedMessages(chatId)}
            onPurgedAll={() => {
              setMessagesByChat((prev) => {
                const next: Record<string, MessageItem[]> = {}
                for (const [cid, list] of Object.entries(prev)) {
                  next[cid] = list.filter((m) => !m.isDeletedLocally)
                }
                return next
              })
            }}
          />
        </React.Suspense>
      )}

      {/* Notification History Drawer */}
      <NotificationHistoryDrawer
        isOpen={isNotificationHistoryOpen}
        onClose={() => setIsNotificationHistoryOpen(false)}
        history={notificationHistory}
        onSelectNotification={handleSelectFromHistory}
        onMarkAllAsRead={handleMarkAllHistoryRead}
        onClearHistory={handleClearHistory}
        onDeleteItem={handleDeleteHistoryItem}
        onMarkItemAsRead={handleMarkHistoryItemRead}
      />

      {/* In-App Notification HUD (Fallback for Mobile/Web where dedicated desktop corner window is unavailable) */}
      {!window.guidegram?.syncDesktopNotifications && (
        <NotificationHUD
          notifications={activeNotifications}
          onDismiss={handleDismissNotification}
          onSelectChat={handleSelectFromNotification}
          onQuickReply={handleQuickReplyFromNotification}
          onMarkAsRead={handleMarkAsReadFromNotification}
          onMuteChat={handleMuteChatFromNotification}
          position={config?.notificationPosition || 'bottom-right'}
          privacyMode={config?.notificationPrivacyMode || 'full'}
          quickReplyEnabled={config?.notificationQuickReply !== false}
          vibrateEnabled={config?.notificationVibrate !== false}
          isMobile={isMobile}
        />
      )}

      {/* Bottom-Corner VPN Drop & Live Proxy Prompt */}
      {vpnDropPrompt && (
        <div className="fixed bottom-4 right-4 z-[9998] max-w-sm w-[340px] rounded-2xl bg-dark-900/95 backdrop-blur-xl border border-amber-500/30 shadow-2xl p-4 text-right animate-in fade-in slide-in-from-bottom-4 duration-200" dir="rtl">
          <div className="flex items-start justify-between gap-2">
            <div className="text-xs font-bold text-amber-400">
              {vpnDropPrompt.autoConnected ? 'اتصال خودکار به پروکسی زنده' : 'به نظر می‌رسه VPN قطع شده'}
            </div>
            <button
              type="button"
              onClick={() => setVpnDropPrompt(null)}
              className="text-gray-400 hover:text-white text-xs px-1.5 py-0.5 rounded-lg hover:bg-white/10 cursor-pointer"
            >
              ✕
            </button>
          </div>
          <p className="mt-1.5 text-[11px] text-gray-300 leading-relaxed">
            {vpnDropPrompt.autoConnected
              ? `اینترنت برقراره ولی دسترسی مستقیم به تلگرام قطع شد؛ اکانت به پروکسی زنده ${vpnDropPrompt.proxy.host}:${vpnDropPrompt.proxy.port} (${vpnDropPrompt.proxy.pingMs ?? '?'}ms) وصل شد.`
              : `اینترنت وصله ولی تلگرام در دسترس نیست. پروکسی زنده با پینگ ${vpnDropPrompt.proxy.pingMs ?? '?'}ms آماده است؛ وصلت کنم؟`}
          </p>
          {!vpnDropPrompt.autoConnected && (
            <div className="mt-3 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setVpnDropPrompt(null)}
                className="px-3 py-1.5 rounded-xl text-[11px] font-medium bg-white/5 hover:bg-white/10 text-gray-300 cursor-pointer"
              >
                فعلاً نه
              </button>
              <button
                type="button"
                onClick={() => {
                  const { accountId, proxy } = vpnDropPrompt
                  setVpnDropPrompt(null)
                  handleUpdateAccountProxy(accountId, proxy)
                }}
                className="px-3 py-1.5 rounded-xl text-[11px] font-bold bg-emerald-500 hover:bg-emerald-400 text-dark-950 shadow-md shadow-emerald-500/20 cursor-pointer"
              >
                اتصال به پروکسی
              </button>
            </div>
          )}
        </div>
      )}

      {/* CAP-022: Deferred-Commit Undo Toast Bar */}
      <UndoToastBar />

      {/* Full-Screen Master Passcode Lock Guard */}
      {isAppLocked && (
        <React.Suspense fallback={null}>
          <PasscodeLockOverlay
            onUnlockSuccess={() => setIsAppLocked(false)}
          />
        </React.Suspense>
      )}
    </div>
  )
}
