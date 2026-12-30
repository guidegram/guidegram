import React, { useState, useEffect, useRef, useCallback } from 'react'
import { Search, Pin, ShieldCheck, ShieldOff, X, Clock, Trash2, Globe, MessageSquare, Radio, Users, User, Archive, RefreshCw, Sparkles, Check, CheckCheck, CheckSquare, Plus, Image, Link2, FileText, Music, Mic, Lock, UserCheck, UserX, Calendar, Bot, ExternalLink, Volume2, VolumeX } from 'lucide-react'
import { motion, AnimatePresence } from 'motion/react'
import { DialogItem, AccountInfo, MessageItem, CloudFolderItem, ActiveStoryPeer, MessageEntityItem } from '../types/telegram'
import { TabCategory } from './ChatTabs'
import { Avatar } from './Avatar'
import { GlobalMessageSearchRow } from './GlobalMessageSearchRow'
import { isRTL, formatFileSize, formatDuration } from '../utils/textUtils'
import { CustomEmojiView } from './chat/CustomEmojiView'
import { useI18n } from '../i18n'
import { SmartContextMenu } from './SmartContextMenu'
import { computeShiftRangeIds, DIALOG_ROW_HEIGHT, VirtualDialogList, VirtualDialogListHandle } from './virtual/VirtualDialogList'
import { undoActionQueue } from '../utils/undoActionQueue'

const StoryViewerModal = React.lazy(() => import('./StoryViewerModal').then((m) => ({ default: m.StoryViewerModal })))
const StoryComposerModal = React.lazy(() => import('./StoryComposerModal').then((m) => ({ default: m.StoryComposerModal })))

interface ChatListProps {
  account: AccountInfo | null
  dialogs: DialogItem[]
  activeChatId: string | null
  activeTab: TabCategory
  searchQuery: string
  showChatId?: boolean
  ghostMode?: boolean
  cloudFolders?: CloudFolderItem[]
  isLoadingDialogs?: boolean
  isLoadingMoreDialogs?: boolean
  onSearchChange: (query: string) => void
  onSelectChat: (chatId: string, targetMsgId?: number, provisionalPeer?: Partial<DialogItem>) => void
  onSelectPeer?: (target: string) => void
  onLoadMoreDialogs?: () => void
  onOpenProxyModal?: () => void
  onFoldersUpdated?: (folders: CloudFolderItem[]) => void
  onToggleMute?: (accountId: string, chatId: string, nextMuted: boolean) => void
  onDialogsMutated?: (accountId: string, updater: (dialogs: DialogItem[]) => DialogItem[]) => void
}

/**
 * Resolves whether a dialog is muted according to Telegram MTProto specifications.
 * Broadcast channels default to muted unless explicitly unmuted (isMuted === false).
 */
export const isDialogMuted = (d?: DialogItem | null): boolean => {
  if (!d) return false
  if (typeof d.isMuted === 'boolean') {
    return d.isMuted
  }
  if (d.isChannel) {
    return true
  }
  return false
}

export const peerMatches = (list?: string[], targetId?: string): boolean => {
  if (!list || list.length === 0 || !targetId) return false
  if (list.includes(targetId)) return true
  const cleanTarget = targetId.replace(/^-100/, '').replace(/^-/, '')
  return list.some((id) => id.replace(/^-100/, '').replace(/^-/, '') === cleanTarget)
}

type SearchFilterCategory =
  | 'all'
  | 'media'
  | 'links'
  | 'files'
  | 'audio'
  | 'voice'
  | 'channels'
  | 'groups'
  | 'private'
  | 'archive'

type SearchScopeCategory = 'all' | 'private' | 'groups' | 'channels' | 'bots'

/**
 * Normalizes Persian and Arabic text for consistent, high-recall search matching.
 * Handles Yeh/Kaf variants, Alef diacritics/hamza, Tatweel, and ZWNJ.
 */
export const normalizeSearchText = (text?: string): string => {
  if (!text) return ''
  return text
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '') // Arabic diacritics / tanween
    .replace(/[يى]/g, 'ی') // Arabic Yeh to Persian Ye
    .replace(/[ك]/g, 'ک') // Arabic Kaf to Persian Ke
    .replace(/[آأإ]/g, 'ا') // Alef variations to plain Alef
    .replace(/[ؤ]/g, 'و') // Waw with hamza
    .replace(/[ئ]/g, 'ی') // Yeh with hamza
    .replace(/[\u200c\u200b\u00ad]/g, '') // Zero-width non-joiner & soft hyphens
    .replace(/[ـ]/g, '') // Tatweel
    .trim()
}

/**
 * Builds a flexible regex that matches Persian/Arabic character variations
 * and optional half-spaces (ZWNJ) between characters.
 */
export const buildFlexibleSearchRegex = (q: string): RegExp | null => {
  const trimmed = q.trim()
  if (!trimmed) return null

  let pattern = ''
  for (let i = 0; i < trimmed.length; i++) {
    const char = trimmed[i]
    if (char === 'ی' || char === 'ي' || char === 'ى' || char === 'ئ') {
      pattern += '[یيىئ]'
    } else if (char === 'ک' || char === 'ك') {
      pattern += '[کك]'
    } else if (char === 'ا' || char === 'آ' || char === 'أ' || char === 'إ') {
      pattern += '[اآأإ]'
    } else if (char === 'ه' || char === 'ة') {
      pattern += '[هة]'
    } else if (char === 'و' || char === 'ؤ') {
      pattern += '[وؤ]'
    } else if (/[.*+?^${}()|[\]\\]/.test(char)) {
      pattern += '\\' + char
    } else {
      pattern += char
    }
    if (i < trimmed.length - 1) {
      pattern += '[\\u200c\\u200b]?'
    }
  }

  try {
    return new RegExp(`(${pattern})`, 'gi')
  } catch {
    return null
  }
}

/**
 * Renders a dialog snippet with custom emoji animations (Telegram Premium),
 * handling UTF-16 code unit offsets accurately and seamlessly in chat list previews.
 */
export const renderDialogSnippet = (
  text?: string,
  entities?: MessageEntityItem[],
  accountId?: string
): React.ReactNode => {
  if (!text) return '...'
  const customEmojiEnts = entities?.filter(
    (e) => e.type === 'custom_emoji' && e.documentId && typeof e.offset === 'number' && typeof e.length === 'number'
  )

  if (!customEmojiEnts || customEmojiEnts.length === 0) {
    return text
  }

  const points = new Set<number>([0, text.length])
  for (const ent of customEmojiEnts) {
    const s = Math.max(0, Math.min(text.length, ent.offset))
    const e = Math.max(0, Math.min(text.length, ent.offset + ent.length))
    if (s < text.length) points.add(s)
    if (e < text.length) points.add(e)
  }

  const sortedPoints = Array.from(points).sort((a, b) => a - b)
  const nodes: React.ReactNode[] = []

  for (let i = 0; i < sortedPoints.length - 1; i++) {
    const start = sortedPoints[i]
    const end = sortedPoints[i + 1]
    if (start >= end) continue

    const sub = text.slice(start, end)
    const matchEmoji = customEmojiEnts.find((e) => e.offset <= start && e.offset + e.length >= end)

    if (matchEmoji && matchEmoji.documentId) {
      nodes.push(
        <CustomEmojiView
          key={`dialog-ce-${start}-${matchEmoji.documentId}`}
          accountId={accountId || ''}
          documentId={matchEmoji.documentId}
          fallback={sub}
          compact
          className="inline-block w-4 h-4 align-[-0.15em] object-contain mx-0.5 select-none shrink-0"
        />
      )
    } else {
      nodes.push(sub)
    }
  }

  return nodes
}

export const ChatList = React.memo<ChatListProps>(({
  account,
  dialogs,
  activeChatId,
  activeTab,
  searchQuery,
  showChatId = true,
  ghostMode = false,
  cloudFolders,
  isLoadingDialogs = false,
  isLoadingMoreDialogs = false,
  onSearchChange,
  onSelectChat,
  onSelectPeer,
  onLoadMoreDialogs,
  onOpenProxyModal,
  onFoldersUpdated,
  onToggleMute,
  onDialogsMutated,
}) => {
  const { t, language, isRTL: isAppRtl, formatNumber } = useI18n()
  const isFa = language === 'fa'
  const [isSearchFocused, setIsSearchFocused] = useState(false)
  const [searchFilter, setSearchFilter] = useState<SearchFilterCategory>('all')
  const [searchScope, setSearchScope] = useState<SearchScopeCategory>('all')
  const [globalPeers, setGlobalPeers] = useState<DialogItem[]>([])
  const [serverMyPeers, setServerMyPeers] = useState<DialogItem[]>([])
  const [globalMessages, setGlobalMessages] = useState<MessageItem[]>([])
  const [isSearchingGlobal, setIsSearchingGlobal] = useState(false)
  const [searchDateFilter, setSearchDateFilter] = useState<'all' | 'today' | 'week' | 'month' | 'custom'>('all')
  const [customDate, setCustomDate] = useState('')
  const [isCalendarOpen, setIsCalendarOpen] = useState(false)
  const [viewingStoryPeer, setViewingStoryPeer] = useState<{ id: string; title: string } | null>(null)
  const [isStoryComposerOpen, setIsStoryComposerOpen] = useState(false)
  const [activeStoryPeers, setActiveStoryPeers] = useState<ActiveStoryPeer[]>([])
  const [storyRefreshKey, setStoryRefreshKey] = useState(0)
  const [pvFilter, setPvFilter] = useState<'all' | 'contacts' | 'non_contacts'>('all')
  const [isMultiSelectMode, setIsMultiSelectMode] = useState(false)
  const [selectedChatIds, setSelectedChatIds] = useState<Set<string>>(() => new Set())
  const lastSelectedIndexRef = useRef<number | null>(null)
  const [localHiddenChatIds, setLocalHiddenChatIds] = useState<Set<string>>(() => new Set())

  useEffect(() => {
    setIsMultiSelectMode(false)
    setSelectedChatIds(new Set())
    lastSelectedIndexRef.current = null
    setLocalHiddenChatIds(new Set())
  }, [account?.id])

  useEffect(() => {
    if (!isMultiSelectMode && selectedChatIds.size === 0) return
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        setIsMultiSelectMode(false)
        setSelectedChatIds(new Set())
        lastSelectedIndexRef.current = null
      }
    }
    window.addEventListener('keydown', handleEsc)
    return () => window.removeEventListener('keydown', handleEsc)
  }, [isMultiSelectMode, selectedChatIds.size])

  const isFolderTab = activeTab.startsWith('folder:')
  const currentFolderId = isFolderTab ? Number(activeTab.replace('folder:', '')) : null
  const currentFolder = isFolderTab
    ? cloudFolders?.find((f) => f.id === currentFolderId)
    : activeTab === 'bots'
    ? cloudFolders?.find((f) => f.bots)
    : null

  const isPinnedInActiveView = useCallback((d: DialogItem): boolean => {
    if (currentFolder && currentFolder.pinnedPeerIds && currentFolder.pinnedPeerIds.length > 0) {
      return peerMatches(currentFolder.pinnedPeerIds, d.id)
    }
    return Boolean(d.isPinned)
  }, [currentFolder])

  const [contextMenu, setContextMenu] = useState<{
    x: number
    y: number
    dialog: DialogItem
  } | null>(null)

  useEffect(() => {
    if (!contextMenu) return
    const handleClose = () => setContextMenu(null)
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setContextMenu(null)
    }
    window.addEventListener('click', handleClose)
    window.addEventListener('scroll', handleClose, true)
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('click', handleClose)
      window.removeEventListener('scroll', handleClose, true)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [contextMenu])

  const handleItemContextMenu = useCallback((e: React.MouseEvent, dialog: DialogItem) => {
    e.preventDefault()
    e.stopPropagation()
    setContextMenu({
      x: e.clientX,
      y: e.clientY,
      dialog,
    })
  }, [])

  const handleToggleMute = useCallback(async (dialog: DialogItem) => {
    setContextMenu(null)
    const currentMuted = isDialogMuted(dialog)
    const nextMuted = !currentMuted
    if (onToggleMute) {
      onToggleMute(dialog.accountId, dialog.id, nextMuted)
    } else {
      dialog.isMuted = nextMuted
    }
    if (window.guidegram?.toggleChatNotifications) {
      await window.guidegram.toggleChatNotifications(dialog.accountId, dialog.id, nextMuted)
    }
  }, [onToggleMute])

  const handleTogglePin = useCallback(async (dialog: DialogItem) => {
    setContextMenu(null)
    if (currentFolder && currentFolder.id) {
      const folderId = currentFolder.id
      const isCurrentlyPinned = peerMatches(currentFolder.pinnedPeerIds, dialog.id)
      const nextPinned = !isCurrentlyPinned
      const prevFoldersSnapshot = cloudFolders ? [...cloudFolders] : null

      const applyFolderPinOptimistic = (pinnedState: boolean) => {
        if (!cloudFolders || !onFoldersUpdated) return
        const cleanId = dialog.id.replace(/^-100/, '').replace(/^-/, '')
        const updated = cloudFolders.map((f) => {
          if (f.id !== folderId) return f
          let nextPinnedList = (f.pinnedPeerIds || []).filter((p) => p !== dialog.id && p.replace(/^-100/, '').replace(/^-/, '') !== cleanId)
          let nextIncludeList = (f.includePeerIds || []).filter((p) => p !== dialog.id && p.replace(/^-100/, '').replace(/^-/, '') !== cleanId)

          if (pinnedState) {
            nextPinnedList.unshift(dialog.id)
          } else {
            const hasBroadFlags = f.contacts || f.nonContacts || f.groups || f.broadcasts || f.bots
            if (!hasBroadFlags) {
              nextIncludeList.unshift(dialog.id)
            }
          }

          return {
            ...f,
            pinnedPeerIds: nextPinnedList,
            includePeerIds: nextIncludeList,
          }
        })
        onFoldersUpdated(updated)
      }

      applyFolderPinOptimistic(nextPinned)
      if (!nextPinned) {
        undoActionQueue.enqueue({
          kind: 'unpin',
          accountId: dialog.accountId,
          label: isFa ? `سنجاق «${dialog.title}» برداشته شد` : `Unpinned "${dialog.title}"`,
          onCommit: async () => {
            await window.guidegram?.toggleFolderPin?.(dialog.accountId, folderId, dialog.id, false)
          },
          onRollback: () => {
            if (prevFoldersSnapshot && onFoldersUpdated) {
              onFoldersUpdated(prevFoldersSnapshot)
            }
          },
        })
      } else if (window.guidegram?.toggleFolderPin) {
        await window.guidegram.toggleFolderPin(dialog.accountId, folderId, dialog.id, true)
      }
    } else {
      const nextPinned = !dialog.isPinned
      const applyDialogPin = (pinnedState: boolean) => {
        dialog.isPinned = pinnedState
        onDialogsMutated?.(dialog.accountId, (list) =>
          list.map((d) => (d.id === dialog.id ? { ...d, isPinned: pinnedState } : d))
        )
      }
      applyDialogPin(nextPinned)
      if (!nextPinned) {
        undoActionQueue.enqueue({
          kind: 'unpin',
          accountId: dialog.accountId,
          label: isFa ? `سنجاق «${dialog.title}» برداشته شد` : `Unpinned "${dialog.title}"`,
          onCommit: async () => {
            await window.guidegram?.toggleDialogPin?.(dialog.accountId, dialog.id, false)
          },
          onRollback: () => {
            applyDialogPin(true)
          },
        })
      } else if (window.guidegram?.toggleDialogPin) {
        await window.guidegram.toggleDialogPin(dialog.accountId, dialog.id, true)
      }
    }
  }, [currentFolder, cloudFolders, onFoldersUpdated, onDialogsMutated, isFa])

  const handleToggleRead = useCallback(async (dialog: DialogItem) => {
    setContextMenu(null)
    if (dialog.unreadCount > 0) {
      dialog.unreadCount = 0
      if (window.guidegram?.markAsRead) {
        await window.guidegram.markAsRead(dialog.accountId, dialog.id, dialog.readInboxMaxId || 0)
      }
    } else {
      dialog.unreadCount = 1
      if (window.guidegram?.markDialogUnread) {
        await window.guidegram.markDialogUnread(dialog.accountId, dialog.id, true)
      }
    }
  }, [])

  const handleCopyLinkOrId = useCallback((dialog: DialogItem) => {
    setContextMenu(null)
    const textToCopy = dialog.username ? `https://t.me/${dialog.username}` : dialog.id
    navigator.clipboard?.writeText(textToCopy).catch(() => {})
  }, [])

  const handleOpenInNewWindow = useCallback((dialog: DialogItem) => {
    setContextMenu(null)
    onSelectChat(dialog.id)
    window.guidegram?.openAccountWindow?.(dialog.accountId)
  }, [onSelectChat])

  const handleClearHistory = useCallback(async (dialog: DialogItem) => {
    setContextMenu(null)
    if (window.confirm(t('chat.confirm_clear_history') || `Are you sure you want to clear history with "${dialog.title}"?`)) {
      if (window.guidegram?.deleteChatHistory) {
        await window.guidegram.deleteChatHistory(dialog.accountId, dialog.id, true)
      }
    }
  }, [t])

  const handleDeleteOrLeave = useCallback((dialog: DialogItem) => {
    setContextMenu(null)
    const snapshot = { ...dialog }
    const actionLabel = dialog.isChannel
      ? (isFa ? `خروج از کانال «${dialog.title}»` : `Left "${dialog.title}"`)
      : dialog.isGroup
      ? (isFa ? `خروج از گروه «${dialog.title}»` : `Left "${dialog.title}"`)
      : (isFa ? `حذف گفتگوی «${dialog.title}»` : `Deleted "${dialog.title}"`)

    setLocalHiddenChatIds((prev) => {
      const next = new Set(prev)
      next.add(dialog.id)
      return next
    })
    onDialogsMutated?.(dialog.accountId, (list) => list.filter((d) => d.id !== dialog.id))

    undoActionQueue.enqueue({
      kind: 'delete_chat',
      accountId: dialog.accountId,
      label: actionLabel,
      onCommit: async () => {
        if (dialog.isChannel || dialog.isGroup) {
          await window.guidegram?.leaveChat?.(dialog.accountId, dialog.id)
        } else if (window.guidegram?.deleteChatHistory) {
          await window.guidegram.deleteChatHistory(dialog.accountId, dialog.id, true)
        } else {
          await window.guidegram?.leaveChat?.(dialog.accountId, dialog.id)
        }
      },
      onRollback: () => {
        setLocalHiddenChatIds((prev) => {
          const next = new Set(prev)
          next.delete(dialog.id)
          return next
        })
        onDialogsMutated?.(dialog.accountId, (list) =>
          list.some((d) => d.id === snapshot.id) ? list : [snapshot, ...list]
        )
      },
    })
  }, [onDialogsMutated, isFa])

  const handleToggleArchiveSingle = useCallback((dialog: DialogItem) => {
    setContextMenu(null)
    const wasArchived = dialog.folderId === 1 || Boolean((dialog as any).archived)
    const nextFolderId = wasArchived ? 0 : 1
    const prevFolderId = dialog.folderId ?? 0

    const applyFolder = (folderId: number) => {
      dialog.folderId = folderId
      onDialogsMutated?.(dialog.accountId, (list) =>
        list.map((d) =>
          d.id === dialog.id ? { ...d, folderId, archived: folderId === 1 } as DialogItem : d
        )
      )
    }

    applyFolder(nextFolderId)
    undoActionQueue.enqueue({
      kind: 'archive',
      accountId: dialog.accountId,
      label: wasArchived
        ? isFa ? `«${dialog.title}» از آرشیو خارج شد` : `Unarchived "${dialog.title}"`
        : isFa ? `«${dialog.title}» آرشیو شد` : `Archived "${dialog.title}"`,
      onCommit: async () => {
        await window.guidegram?.foldersEditPeerFoldersRaw?.(dialog.accountId, {
          folderPeers: [{ peer: dialog.id, folderId: nextFolderId }],
        })
      },
      onRollback: () => {
        applyFolder(prevFolderId)
      },
    })
  }, [onDialogsMutated, isFa])

  const dialogsRef = useRef(dialogs)
  useEffect(() => {
    dialogsRef.current = dialogs
  }, [dialogs])

  const [recentSearches, setRecentSearches] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('guidegram_recent_searches')
      return saved ? JSON.parse(saved) : []
    } catch (_) {
      return []
    }
  })

  const saveRecentSearch = (query: string) => {
    const trimmed = query.trim()
    if (!trimmed) return
    const updated = [trimmed, ...recentSearches.filter((s) => s.toLowerCase() !== trimmed.toLowerCase())].slice(0, 8)
    setRecentSearches(updated)
    try {
      localStorage.setItem('guidegram_recent_searches', JSON.stringify(updated))
    } catch (_) {}
  }

  const handleSelectDialog = useCallback(
    (dialogId: string) => {
      if (searchQuery.trim()) saveRecentSearch(searchQuery.trim())
      const found = dialogs.find((d) => d.id === dialogId) || serverMyPeers.find((d) => d.id === dialogId)
      onSelectChat(dialogId, undefined, found)
    },
    [searchQuery, onSelectChat, dialogs, serverMyPeers]
  )

  const clearRecentSearches = () => {
    setRecentSearches([])
    try {
      localStorage.removeItem('guidegram_recent_searches')
    } catch (_) {}
  }

  const handleOpenStory = useCallback((peerId: string, title: string) => {
    setViewingStoryPeer({ id: peerId, title })
  }, [])

  const handleCloseStoryViewer = useCallback(() => {
    const closedPeerId = viewingStoryPeer?.id
    if (closedPeerId && !ghostMode) {
      // Optimistically clear the ring; the refresh below reconciles with the server.
      setActiveStoryPeers((prev) =>
        prev.map((peer) =>
          peer.peerId === closedPeerId ? { ...peer, hasUnread: false } : peer
        )
      )
    }
    setViewingStoryPeer(null)
    window.setTimeout(() => setStoryRefreshKey((key) => key + 1), 700)
  }, [viewingStoryPeer?.id, ghostMode])

  const handleStoryPosted = useCallback(() => {
    setStoryRefreshKey((key) => key + 1)
    // Telegram can take a moment to expose the new story in getAllStories.
    window.setTimeout(() => setStoryRefreshKey((key) => key + 1), 1500)
  }, [])

  // Load active stories for rings and the story strip.
  useEffect(() => {
    let cancelled = false
    setActiveStoryPeers([])

    if (
      !account?.id ||
      account.status !== 'connected' ||
      !window.guidegram?.getAllStories
    ) {
      return
    }

    window.guidegram
      .getAllStories(account.id)
      .then((result) => {
        if (cancelled) return
        setActiveStoryPeers(result?.peers || [])
      })
      .catch((err) => {
        if (cancelled) return
        console.warn('Failed to load active stories:', err)
        setActiveStoryPeers([])
      })

    return () => {
      cancelled = true
    }
  }, [account?.id, account?.status, storyRefreshKey])

  // Filter local dialogs based on active tab & search query (Title/Username only, no message body pollution)
  const cleanQuery = searchQuery.trim().toLowerCase().replace(/^@/, '')
  const normQuery = normalizeSearchText(cleanQuery)
  const filteredDialogs = React.useMemo(() => dialogs.filter((dialog) => {
    if (localHiddenChatIds.has(dialog.id)) {
      return false
    }
    // Suppress proxy sponsor channels & promoted dialogs to keep chat list ad-free
    if (dialog.isSponsored || dialog.isSponsorChannel) {
      return false
    }

    if (normQuery) {
      const normTitle = normalizeSearchText(dialog.title)
      const normUser = normalizeSearchText(dialog.username || '')
      const matchTitle = normTitle.includes(normQuery)
      const matchUser = normUser.includes(normQuery)
      const matchId = dialog.id.includes(cleanQuery)
      if (!matchTitle && !matchUser && !matchId) {
        return false
      }
    }

    const isBroadcast = dialog.isBroadcast ?? (dialog.isChannel && !dialog.isGroup)
    const isGroup = dialog.isGroup || (dialog.isChannel && !isBroadcast)

    if (searchQuery.trim()) {
      // In search mode, apply searchScope / searchFilter category
      if (searchScope === 'channels' && !isBroadcast) return false
      if (searchScope === 'groups' && !isGroup) return false
      if (searchScope === 'private' && (!dialog.isUser || dialog.isBot)) return false
      if (searchScope === 'bots' && !dialog.isBot) return false
      if (searchFilter === 'channels' && !isBroadcast) return false
      if (searchFilter === 'groups' && !isGroup) return false
      if (searchFilter === 'private' && !dialog.isUser) return false
      return true
    }

    const isArchived = dialog.folderId === 1 || (dialog as any).archived === true

    // Archived chats tab filter
    if (activeTab === 'archived') {
      return isArchived
    }

    // Exclude archived chats from regular tabs unless actively searching
    if (!cleanQuery && isArchived) {
      return false
    }

    // Normal tab category match
    if (activeTab === 'users') {
      if (!dialog.isUser || dialog.isBot) return false
      if (pvFilter === 'contacts' && !dialog.isContact) return false
      if (pvFilter === 'non_contacts' && dialog.isContact) return false
    }
    if (activeTab === 'groups' && !isGroup) return false
    if (activeTab === 'channels' && !isBroadcast) return false
    if (activeTab === 'bots' && !dialog.isBot) return false
    if (activeTab === 'unread' && dialog.unreadCount === 0) return false

    // MTProto Cloud Folders match
    if (activeTab.startsWith('folder:')) {
      const folderId = Number(activeTab.replace('folder:', ''))
      const folder = cloudFolders?.find((f) => f.id === folderId)
      if (folder) {
        if (peerMatches(folder.excludePeerIds, dialog.id)) return false
        if (folder.excludeMuted && isDialogMuted(dialog)) return false
        if (folder.excludeRead && dialog.unreadCount === 0) return false
        if (folder.excludeArchived && (dialog.folderId === 1 || (dialog as any).archived)) return false

        const isIncluded = peerMatches(folder.includePeerIds, dialog.id) ||
                           peerMatches(folder.pinnedPeerIds, dialog.id)

        const hasFlags = folder.contacts || folder.nonContacts || folder.groups || folder.broadcasts || folder.bots
        const hasIncludePeers = (folder.includePeerIds && folder.includePeerIds.length > 0) ||
                                (folder.pinnedPeerIds && folder.pinnedPeerIds.length > 0)

        if (hasIncludePeers || hasFlags) {
          let matched = false
          if (isIncluded) {
            matched = true
          }
          if (folder.broadcasts && isBroadcast) {
            matched = true
          }
          if (folder.groups && isGroup) {
            matched = true
          }
          if (folder.bots && dialog.isBot) {
            matched = true
          }
          if (dialog.isUser && !dialog.isBot) {
            if (folder.contacts && folder.nonContacts) {
              matched = true
            } else if (folder.contacts && dialog.isContact) {
              matched = true
            } else if (folder.nonContacts && !dialog.isContact) {
              matched = true
            }
          }
          if (!matched) return false
        }
      }
    }

    return true
  }), [dialogs, localHiddenChatIds, normQuery, cleanQuery, searchQuery, searchScope, searchFilter, activeTab, pvFilter, cloudFolders])

  // Order folder dialogs: pinnedPeerIds in their exact specified order, followed by other dialogs
  const sortedFilteredDialogs = React.useMemo(() => {
    if (!currentFolder || !currentFolder.pinnedPeerIds || currentFolder.pinnedPeerIds.length === 0) {
      return filteredDialogs
    }

    const pinnedMap = new Map<string, number>()
    currentFolder.pinnedPeerIds.forEach((pid, idx) => {
      pinnedMap.set(pid, idx)
      pinnedMap.set(pid.replace(/^-100/, '').replace(/^-/, ''), idx)
    })

    const getPinIndex = (d: DialogItem): number => {
      const clean = d.id.replace(/^-100/, '').replace(/^-/, '')
      return pinnedMap.has(d.id) ? pinnedMap.get(d.id)! : (pinnedMap.has(clean) ? pinnedMap.get(clean)! : -1)
    }

    const pinnedList: { d: DialogItem; idx: number }[] = []
    const unpinnedList: DialogItem[] = []

    for (const d of filteredDialogs) {
      const idx = getPinIndex(d)
      if (idx !== -1) {
        pinnedList.push({ d, idx })
      } else {
        unpinnedList.push(d)
      }
    }

    pinnedList.sort((a, b) => a.idx - b.idx)
    unpinnedList.sort((a, b) => {
      const tsA = (a.lastMessageDate || 0) < 1e11 ? (a.lastMessageDate || 0) * 1000 : (a.lastMessageDate || 0)
      const tsB = (b.lastMessageDate || 0) < 1e11 ? (b.lastMessageDate || 0) * 1000 : (b.lastMessageDate || 0)
      return tsB - tsA
    })
    return [...pinnedList.map((p) => p.d), ...unpinnedList]
  }, [filteredDialogs, currentFolder])

  const virtualDialogListRef = useRef<VirtualDialogListHandle | null>(null)
  useEffect(() => {
    if (activeChatId && !searchQuery.trim()) {
      virtualDialogListRef.current?.scrollToKey(activeChatId, { align: 'auto' })
    }
  }, [activeChatId])

  // Seamlessly merge local matching dialogs with server myPeers with Smart Relevance Ranking
  const chatsAndContacts = React.useMemo(() => {
    const map = new Map<string, DialogItem>()
    for (const d of sortedFilteredDialogs) {
      map.set(d.id, d)
    }
    for (const p of serverMyPeers) {
      if (!map.has(p.id)) {
        if (searchScope === 'channels' && !p.isChannel) continue
        if (searchScope === 'groups' && !p.isGroup) continue
        if (searchScope === 'private' && (!p.isUser || p.isBot)) continue
        if (searchScope === 'bots' && !p.isBot) continue
        map.set(p.id, p)
      }
    }
    const list = Array.from(map.values())
    if (!normQuery) return list

    // Smart Relevance Scoring (Exact Match > Word Boundary > Substring + Activity bonuses)
    const scoreDialog = (d: DialogItem): number => {
      const normTitle = normalizeSearchText(d.title)
      const normUser = normalizeSearchText(d.username || '')
      let score = 0

      // Exact title match gets highest priority
      if (normTitle === normQuery) {
        score += 1000
      } else if (normTitle.startsWith(normQuery)) {
        score += 600
      } else {
        const words = normTitle.split(/\s+/)
        if (words.some((w) => w.startsWith(normQuery))) {
          score += 450
        } else if (normTitle.includes(normQuery)) {
          score += 250
        }
      }

      // Username match
      if (normUser === normQuery) {
        score += 350
      } else if (normUser.startsWith(normQuery)) {
        score += 200
      } else if (normUser.includes(normQuery)) {
        score += 100
      }

      // Small bonuses
      if (d.isPinned) score += 20
      if (d.unreadCount > 0) score += 10
      // Date tie-breaker
      const ts = d.lastMessageDate || 0
      score += Math.min(ts / 1e11, 50)

      return score
    }

    return list.sort((a, b) => scoreDialog(b) - scoreDialog(a))
  }, [filteredDialogs, serverMyPeers, searchScope, normQuery])

  const storyPeerMap = React.useMemo(
    () => new Map(activeStoryPeers.map((peer) => [peer.peerId, peer])),
    [activeStoryPeers]
  )

  // Counts for PV filter toggle (single-pass, skipped when users tab is inactive)
  const pvStats = React.useMemo(() => {
    if (activeTab !== 'users') {
      return { total: 0, contacts: 0, nonContacts: 0, nonContactsUnread: 0 }
    }
    let total = 0
    let contacts = 0
    let nonContacts = 0
    let nonContactsUnread = 0
    for (let i = 0; i < dialogs.length; i++) {
      const d = dialogs[i]
      if (
        !d.isUser ||
        d.isBot ||
        d.isSponsored ||
        d.isSponsorChannel ||
        d.folderId === 1 ||
        (d as any).archived
      ) {
        continue
      }
      total++
      if (d.isContact) {
        contacts++
      } else {
        nonContacts++
        if (d.unreadCount > 0) nonContactsUnread += d.unreadCount
      }
    }
    return { total, contacts, nonContacts, nonContactsUnread }
  }, [dialogs, activeTab])

  // Debounced Telegram MTProto Global Search
  const searchTimeoutRef = useRef<any>(null)
  useEffect(() => {
    if (!searchQuery.trim() || !account?.id) {
      setGlobalPeers([])
      setServerMyPeers([])
      setGlobalMessages([])
      setIsSearchingGlobal(false)
      return
    }

    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current)

    setIsSearchingGlobal(true)
    searchTimeoutRef.current = setTimeout(async () => {
      try {
        const query = searchQuery.trim()
        let minDate = 0
        const nowSec = Math.floor(Date.now() / 1000)
        if (searchDateFilter === 'today') {
          minDate = nowSec - 24 * 3600
        } else if (searchDateFilter === 'week') {
          minDate = nowSec - 7 * 24 * 3600
        } else if (searchDateFilter === 'month') {
          minDate = nowSec - 30 * 24 * 3600
        } else if (searchDateFilter === 'custom' && customDate) {
          minDate = Math.floor(new Date(customDate).getTime() / 1000)
        }

        const [peersRes, msgsRes] = await Promise.all([
          window.guidegram?.searchPublicPeers?.(account.id, query),
          window.guidegram?.searchGlobal?.(
            account.id,
            query,
            searchFilter === 'all' ? undefined : searchFilter,
            40,
            minDate,
            undefined,
            searchScope === 'all' ? undefined : searchScope
          ),
        ])

        const myPeers = (peersRes || []).filter((p) => p.isMyPeer === true)
        const pubPeers = (peersRes || []).filter((p) => p.isMyPeer !== true)

        // Filter out peers already in local dialogs from the public search results
        const localIds = new Set(dialogsRef.current.map((d) => d.id))
        const uniquePubPeers = pubPeers.filter((p) => !localIds.has(p.id))

        setServerMyPeers(myPeers)
        setGlobalPeers(uniquePubPeers)
        setGlobalMessages(msgsRes || [])
      } catch (err) {
        console.warn('Global search error:', err)
      } finally {
        setIsSearchingGlobal(false)
      }
    }, 250)

    return () => {
      if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current)
    }
  }, [searchQuery, searchFilter, searchScope, searchDateFilter, customDate, account?.id])

  // Cached formatters + fast day-boundary check (avoids per-row Intl locale resolution during scroll)
  const timeFmtShort = React.useMemo(
    () => new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit', hour12: false }),
    []
  )
  const dateFmtShort = React.useMemo(
    () => new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }),
    []
  )
  const formatTime = useCallback(
    (timestamp?: number) => {
      if (!timestamp) return ''
      const ms = timestamp < 1e11 ? timestamp * 1000 : timestamp
      const date = new Date(ms)
      const now = new Date()
      if (
        date.getFullYear() === now.getFullYear() &&
        date.getMonth() === now.getMonth() &&
        date.getDate() === now.getDate()
      ) {
        return timeFmtShort.format(date)
      }
      return dateFmtShort.format(date)
    },
    [timeFmtShort, dateFmtShort]
  )

  // Highlight search snippet in global results with flexible Persian normalization
  const highlightSnippet = (text: string, q: string) => {
    if (!q.trim() || !text) return text
    const regex = buildFlexibleSearchRegex(q)
    if (!regex) return text
    const parts = text.split(regex)
    if (parts.length <= 1) return text
    const testRegex = new RegExp(regex.source, 'i')
    return parts.map((part, i) =>
      testRegex.test(part) ? (
        <mark key={i} className="bg-primary-500/30 text-accent-cyan rounded px-0.5 font-bold">
          {part}
        </mark>
      ) : (
        part
      )
    )
  }

  const lastLoadMoreCheckRef = useRef(0)
  const handleDialogListScroll = useCallback(
    (e: React.UIEvent<HTMLDivElement>) => {
      if (isLoadingMoreDialogs || searchQuery.trim()) return
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now()
      if (now - lastLoadMoreCheckRef.current < 120) return
      lastLoadMoreCheckRef.current = now
      const el = e.currentTarget
      if (el.scrollTop + el.clientHeight >= el.scrollHeight - 240) {
        onLoadMoreDialogs?.()
      }
    },
    [isLoadingMoreDialogs, searchQuery, onLoadMoreDialogs]
  )

  const handleToggleChatSelection = useCallback(
    (chatId: string, index: number, shiftKey: boolean) => {
      setIsMultiSelectMode(true)
      setSelectedChatIds((prev) => {
        const next = new Set(prev)
        if (shiftKey && lastSelectedIndexRef.current !== null) {
          const rangeIds = computeShiftRangeIds(
            sortedFilteredDialogs,
            lastSelectedIndexRef.current,
            index
          )
          for (const id of rangeIds) {
            next.add(id)
          }
        } else {
          if (next.has(chatId)) next.delete(chatId)
          else next.add(chatId)
        }
        return next
      })
      if (!shiftKey || lastSelectedIndexRef.current === null) {
        lastSelectedIndexRef.current = index
      }
    },
    [sortedFilteredDialogs]
  )

  const handleExitMultiSelect = useCallback(() => {
    setIsMultiSelectMode(false)
    setSelectedChatIds(new Set())
    lastSelectedIndexRef.current = null
  }, [])

  const handleSelectAllVisible = useCallback(() => {
    setIsMultiSelectMode(true)
    setSelectedChatIds(new Set(sortedFilteredDialogs.map((d) => d.id)))
  }, [sortedFilteredDialogs])

  const selectedDialogs = React.useMemo(() => {
    if (selectedChatIds.size === 0) return []
    return dialogs.filter((d) => selectedChatIds.has(d.id))
  }, [dialogs, selectedChatIds])

  const handleBulkArchive = useCallback(() => {
    if (!account?.id || selectedDialogs.length === 0) return
    const accId = account.id
    const targetDialogs = [...selectedDialogs]
    const prevFolderById = new Map(targetDialogs.map((d) => [d.id, d.folderId ?? 0]))
    const nextFolderId = activeTab === 'archived' ? 0 : 1

    const applyBulkFolder = (idSet: Set<string>, folderId: number) => {
      onDialogsMutated?.(accId, (list) =>
        list.map((d) =>
          idSet.has(d.id) ? { ...d, folderId, archived: folderId === 1 } as DialogItem : d
        )
      )
    }

    const idSet = new Set(targetDialogs.map((d) => d.id))
    for (const d of targetDialogs) {
      d.folderId = nextFolderId
    }
    applyBulkFolder(idSet, nextFolderId)
    handleExitMultiSelect()

    undoActionQueue.enqueue({
      kind: 'archive',
      accountId: accId,
      label:
        nextFolderId === 1
          ? isFa
            ? `${formatNumber(targetDialogs.length)} گفتگو آرشیو شد`
            : `Archived ${targetDialogs.length} chats`
          : isFa
            ? `${formatNumber(targetDialogs.length)} گفتگو از آرشیو خارج شد`
            : `Unarchived ${targetDialogs.length} chats`,
      onCommit: async () => {
        await window.guidegram?.foldersEditPeerFoldersRaw?.(accId, {
          folderPeers: targetDialogs.map((d) => ({ peer: d.id, folderId: nextFolderId })),
        })
      },
      onRollback: () => {
        for (const d of targetDialogs) {
          d.folderId = prevFolderById.get(d.id) ?? 0
        }
        onDialogsMutated?.(accId, (list) =>
          list.map((d) =>
            prevFolderById.has(d.id)
              ? {
                  ...d,
                  folderId: prevFolderById.get(d.id),
                  archived: prevFolderById.get(d.id) === 1,
                } as DialogItem
              : d
          )
        )
      },
    })
  }, [account?.id, selectedDialogs, activeTab, onDialogsMutated, handleExitMultiSelect, isFa, formatNumber])

  const handleBulkToggleMute = useCallback(async () => {
    if (!account?.id || selectedDialogs.length === 0) return
    const accId = account.id
    const targetDialogs = [...selectedDialogs]
    const nextMuted = targetDialogs.some((d) => !isDialogMuted(d))
    handleExitMultiSelect()

    const idSet = new Set(targetDialogs.map((d) => d.id))
    onDialogsMutated?.(accId, (list) =>
      list.map((d) => (idSet.has(d.id) ? { ...d, isMuted: nextMuted } : d))
    )

    await Promise.allSettled(
      targetDialogs.map(async (d) => {
        if (onToggleMute) {
          onToggleMute(accId, d.id, nextMuted)
        } else {
          d.isMuted = nextMuted
          await window.guidegram?.toggleChatNotifications?.(accId, d.id, nextMuted)
        }
      })
    )
  }, [account?.id, selectedDialogs, onDialogsMutated, onToggleMute, handleExitMultiSelect])

  const handleBulkMarkRead = useCallback(async () => {
    if (!account?.id || selectedDialogs.length === 0) return
    const accId = account.id
    const targetDialogs = [...selectedDialogs]
    handleExitMultiSelect()

    const idSet = new Set(targetDialogs.map((d) => d.id))
    onDialogsMutated?.(accId, (list) =>
      list.map((d) => (idSet.has(d.id) ? { ...d, unreadCount: 0 } : d))
    )

    await Promise.allSettled(
      targetDialogs.map(async (d) => {
        d.unreadCount = 0
        await window.guidegram?.markAsRead?.(accId, d.id, d.readInboxMaxId || 0)
      })
    )
  }, [account?.id, selectedDialogs, onDialogsMutated, handleExitMultiSelect])

  const handleBulkDelete = useCallback(() => {
    if (!account?.id || selectedDialogs.length === 0) return
    const accId = account.id
    const targetDialogs = selectedDialogs.map((d) => ({ ...d }))
    const idSet = new Set(targetDialogs.map((d) => d.id))

    setLocalHiddenChatIds((prev) => {
      const next = new Set(prev)
      for (const id of idSet) next.add(id)
      return next
    })
    onDialogsMutated?.(accId, (list) => list.filter((d) => !idSet.has(d.id)))
    handleExitMultiSelect()

    undoActionQueue.enqueue({
      kind: 'delete_chat',
      accountId: accId,
      label: isFa
        ? `${formatNumber(targetDialogs.length)} گفتگو حذف شد`
        : `Deleted ${targetDialogs.length} chats`,
      onCommit: async () => {
        await Promise.allSettled(
          targetDialogs.map(async (d) => {
            if (d.isChannel || d.isGroup) {
              await window.guidegram?.leaveChat?.(accId, d.id)
            } else if (window.guidegram?.deleteChatHistory) {
              await window.guidegram.deleteChatHistory(accId, d.id, true)
            } else {
              await window.guidegram?.leaveChat?.(accId, d.id)
            }
          })
        )
      },
      onRollback: () => {
        setLocalHiddenChatIds((prev) => {
          const next = new Set(prev)
          for (const id of idSet) next.delete(id)
          return next
        })
        onDialogsMutated?.(accId, (list) => {
          const existing = new Set(list.map((d) => d.id))
          const restored = targetDialogs.filter((d) => !existing.has(d.id))
          return [...restored, ...list]
        })
      },
    })
  }, [account?.id, selectedDialogs, onDialogsMutated, handleExitMultiSelect, isFa, formatNumber])

  const renderVirtualDialogItem = useCallback(
    (dialog: DialogItem) => (
      <DialogListItem
        dialog={dialog}
        isPinnedOverride={currentFolder ? isPinnedInActiveView(dialog) : undefined}
        isSelected={activeChatId === dialog.id}
        showChatId={showChatId}
        formatTime={formatTime}
        formatNumber={formatNumber}
        t={t}
        onSelect={handleSelectDialog}
        story={storyPeerMap.get(dialog.id)}
        onOpenStory={handleOpenStory}
        onContextMenu={handleItemContextMenu}
      />
    ),
    [
      currentFolder,
      isPinnedInActiveView,
      activeChatId,
      showChatId,
      formatTime,
      formatNumber,
      t,
      handleSelectDialog,
      storyPeerMap,
      handleOpenStory,
      handleItemContextMenu,
    ]
  )

  return (
    <div className="w-full flex-1 min-h-0 bg-dark-850 flex flex-col select-none titlebar-no-drag">
      {/* Account Info Bar */}
      {account && (
        <div className="px-3.5 py-2.5 gg-header-glass flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <Avatar
              key={account.id}
              accountId={account.id}
              peerId={account.id}
              title={account.firstName || 'User'}
              initials={(account.firstName || 'U').charAt(0)}
              avatarUrl={account.avatarUrl}
              size="sm"
            />
            <div className="truncate">
              <div className="text-xs font-bold text-gray-200 truncate flex items-center gap-1.5">
                <span className="truncate">{account.firstName || 'User'} {account.lastName || ''}</span>
                {account.isBot && (
                  <span className="shrink-0 text-[9px] px-1 py-0.5 rounded bg-primary-500/20 text-primary-300 font-semibold uppercase tracking-wider border border-primary-500/30">
                    BOT
                  </span>
                )}
              </div>
              <div className="text-[11px] text-gray-400 truncate">{account.phone || ''}</div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                if (isMultiSelectMode) {
                  handleExitMultiSelect()
                } else {
                  setIsMultiSelectMode(true)
                }
              }}
              title={isFa ? 'انتخاب چندتایی گفتگوها' : 'Multi-select chats'}
              aria-label={isFa ? 'انتخاب چندتایی گفتگوها' : 'Multi-select chats'}
              aria-pressed={isMultiSelectMode}
              className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                isMultiSelectMode
                  ? 'bg-primary-500/20 text-primary-300 border-primary-400/40'
                  : 'bg-white/5 text-gray-400 border-white/10 hover:bg-white/10 hover:text-gray-200'
              }`}
            >
              <CheckSquare className="w-3.5 h-3.5" />
            </button>

            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              type="button"
              onClick={onOpenProxyModal}
              title={
                account.proxyConfig?.enabled
                  ? (isFa ? `پروکسی ${(account.proxyConfig.type || 'SOCKS5').toUpperCase()} فعال است (${account.proxyConfig.host}:${account.proxyConfig.port}) — کلیک برای تنظیمات` : `Proxy ${(account.proxyConfig.type || 'SOCKS5').toUpperCase()} is active (${account.proxyConfig.host}:${account.proxyConfig.port}) — click to configure`)
                  : (isFa ? 'اتصال مستقیم (بدون پروکسی) — کلیک برای فعال‌سازی پروکسی' : 'Direct connection (no proxy) — click to enable proxy')
              }
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-semibold border shrink-0 transition-all cursor-pointer shadow-sm ${
                account.proxyConfig?.enabled
                  ? 'bg-accent-cyan/15 text-accent-cyan border-accent-cyan/30 hover:bg-accent-cyan/25 shadow-accent-cyan/10'
                  : 'bg-white/5 text-gray-400 border-white/10 hover:bg-white/10 hover:text-gray-200'
              }`}
            >
              {account.proxyConfig?.enabled ? (
                <ShieldCheck className="w-3.5 h-3.5 text-accent-cyan" />
              ) : (
                <ShieldOff className="w-3.5 h-3.5 text-gray-400" />
              )}
              <span>{account.proxyConfig?.enabled ? 'Proxy' : 'Direct'}</span>
            </motion.button>
          </div>
        </div>
      )}

      {/* Search Input with Clear button, Calendar Picker and Recent Searches */}
      <div className="p-2.5 shrink-0 relative">
        <div className="relative flex items-center">
          <Search className="w-4 h-4 text-gray-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            aria-label={t('app.search_placeholder') || 'Search chats, media, and links'}
            placeholder={t('app.search_placeholder')}
            value={searchQuery}
            onFocus={() => setIsSearchFocused(true)}
            onBlur={() => setTimeout(() => setIsSearchFocused(false), 200)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && searchQuery.trim()) {
                saveRecentSearch(searchQuery.trim())
              } else if (e.key === 'Escape') {
                e.stopPropagation()
                onSearchChange('')
              }
            }}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-full gg-composer-capsule rounded-xl pl-9 pr-16 py-2 text-xs text-gray-100 placeholder-gray-500 focus:outline-none"
          />

          <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                title={t('app.cancel')}
                aria-label={t('app.cancel') || 'Clear search query'}
                className="p-1 text-gray-400 hover:text-white rounded-md hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsCalendarOpen(!isCalendarOpen)}
              title={isFa ? "فیلتر بازه زمانی و تاریخ" : "Filter by date range"}
              aria-label="Filter by date"
              className={`p-1.5 rounded-lg transition-colors cursor-pointer relative ${
                searchDateFilter !== 'all'
                  ? 'bg-accent-cyan/20 text-accent-cyan border border-accent-cyan/40 shadow-sm'
                  : 'text-gray-400 hover:text-gray-200 hover:bg-white/10'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              {searchDateFilter !== 'all' && (
                <span className="w-1.5 h-1.5 rounded-full bg-accent-cyan absolute top-1 right-1 animate-pulse shadow-[0_0_6px_rgba(34,211,238,0.8)]" />
              )}
            </button>
          </div>
        </div>

        {/* Calendar / Date Filter Popover */}
        {isCalendarOpen && (
          <div className="absolute left-2.5 right-2.5 top-full z-50 mt-1 bg-dark-900 border border-white/10 rounded-2xl shadow-2xl p-3 space-y-2.5 animate-in fade-in duration-150">
            <div className="flex items-center justify-between text-[11px] font-bold text-gray-300 px-1 border-b border-white/5 pb-2">
              <span className="flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-accent-cyan" />
                <span>{isFa ? "بازه زمانی جستجو" : "Search date range"}</span>
              </span>
              {searchDateFilter !== 'all' && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchDateFilter('all')
                    setCustomDate('')
                    setIsCalendarOpen(false)
                  }}
                  className="text-accent-rose hover:underline text-[10.5px] cursor-pointer"
                >
                  {isFa ? 'پاک کردن فیلتر' : 'Clear filter'}
                </button>
              )}
            </div>

            {/* Quick Date Range Indexing Pills */}
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { key: 'all', label: 'Anytime' },
                  { key: 'today', label: '24h' },
                  { key: 'week', label: '7d' },
                  { key: 'month', label: '30d' },
                ] as const
              ).map((df) => (
                <button
                  key={df.key}
                  type="button"
                  onClick={() => {
                    setSearchDateFilter(df.key)
                    setCustomDate('')
                    setIsCalendarOpen(false)
                  }}
                  className={`px-2.5 py-1.5 rounded-xl text-xs font-medium transition-all text-center cursor-pointer border ${
                    searchDateFilter === df.key && !customDate
                      ? 'bg-accent-cyan/20 text-accent-cyan font-bold border-accent-cyan/40 shadow-sm'
                      : 'bg-dark-800/80 hover:bg-dark-750 text-gray-300 border-white/5'
                  }`}
                >
                  {df.label}
                </button>
              ))}
            </div>

            <div className="pt-1.5 border-t border-white/5">
              <label className="block text-[10.5px] text-gray-400 font-medium mb-1 px-1">
                {isFa ? 'انتخاب تاریخ مشخص:' : 'Select specific date:'}
              </label>
              <input
                type="date"
                value={customDate}
                onChange={(e) => {
                  setCustomDate(e.target.value)
                  if (e.target.value) {
                    setSearchDateFilter('custom')
                  } else {
                    setSearchDateFilter('all')
                  }
                }}
                className="w-full bg-dark-800 border border-white/10 rounded-xl px-2.5 py-1.5 text-xs text-gray-200 focus:outline-none focus:border-accent-cyan/50"
              />
            </div>
          </div>
        )}

        {/* Categorized Filter Controls in Search Mode */}
        {searchQuery.trim().length > 0 && (
          <div className="mt-2 space-y-1.5">
            {/* Row 1: Chat Scope Segmented Control (Front & Center, No Hidden Pills) */}
            <div className="flex items-center gap-1 bg-dark-900/80 p-1 rounded-xl border border-white/5 overflow-x-auto no-scrollbar">
              {(
                [
                  { key: 'all', label: t('search.all_chats') || 'همه' },
                  { key: 'private', label: t('search.private_chats') || 'مخاطبین', icon: UserCheck },
                  { key: 'groups', label: t('search.group_chats') || 'گروه‌ها', icon: Users },
                  { key: 'channels', label: t('search.channels') || 'کانال‌ها', icon: Radio },
                  { key: 'bots', label: isFa ? 'ربات‌ها' : 'Bots', icon: Bot },
                ] as const
              ).map((scope) => {
                const IconComp = (scope as any).icon
                const isActive = searchScope === scope.key
                return (
                  <button
                    key={scope.key}
                    type="button"
                    onClick={() => setSearchScope(scope.key)}
                    className={`flex-1 flex items-center justify-center gap-1 py-1 px-2 rounded-lg text-[11px] font-medium transition-all whitespace-nowrap cursor-pointer ${
                      isActive
                        ? 'bg-primary-600 text-white font-bold shadow-sm'
                        : 'text-gray-400 hover:text-gray-200 hover:bg-white/5'
                    }`}
                  >
                    {IconComp && <IconComp className="w-3 h-3 opacity-90" />}
                    <span>{scope.label}</span>
                  </button>
                )
              })}
            </div>

            {/* Row 2: Media and Content Type Chips */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 text-[11px] font-medium text-gray-400 no-scrollbar">
              {(
                [
                  { key: 'all', label: isFa ? 'همه پیام‌ها' : 'All Messages' },
                  { key: 'media', label: 'Media', icon: Image },
                  { key: 'links', label: 'Links', icon: Link2 },
                  { key: 'files', label: 'Files', icon: FileText },
                  { key: 'audio', label: 'Music', icon: Music },
                  { key: 'voice', label: 'Voice', icon: Mic },
                ] as const
              ).map((filter) => {
                const IconComp = (filter as any).icon
                const isActive = searchFilter === filter.key
                return (
                  <button
                    key={filter.key}
                    type="button"
                    onClick={() => setSearchFilter(filter.key)}
                    className={`flex items-center gap-1 px-2.5 py-0.5 rounded-lg transition-colors whitespace-nowrap cursor-pointer text-[10.5px] ${
                      isActive
                        ? 'bg-teal-500/20 text-teal-300 border border-teal-500/40 font-semibold shadow-sm'
                        : 'bg-white/5 hover:bg-white/10 text-gray-300'
                    }`}
                  >
                    {IconComp && <IconComp className="w-3 h-3 opacity-80" />}
                    <span>{filter.label}</span>
                  </button>
                )
              })}
            </div>

            {/* Active Date Filter Indicator Badge */}
            {searchDateFilter !== 'all' && (
              <div className="flex items-center gap-1.5 pt-0.5">
                <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-accent-cyan/15 text-accent-cyan border border-accent-cyan/30">
                  <Calendar className="w-3 h-3" />
                  <span>
                    {searchDateFilter === 'today'
                      ? (isFa ? '۲۴ ساعت گذشته' : 'Last 24 hours')
                      : searchDateFilter === 'week'
                      ? (isFa ? '۷ روز گذشته' : 'Last 7 days')
                      : searchDateFilter === 'month'
                      ? (isFa ? '۳۰ روز گذشته' : 'Last 30 days')
                      : `${isFa ? 'تاریخ: ' : 'Date: '}${customDate}`}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchDateFilter('all')
                      setCustomDate('')
                    }}
                    className="hover:text-white cursor-pointer ml-1"
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Recent Searches Overlay Popover */}
        {isSearchFocused && !searchQuery && recentSearches.length > 0 && (
          <div className="absolute left-2.5 right-2.5 top-full z-40 mt-1 bg-dark-900 border border-white/10 rounded-2xl shadow-2xl p-2.5 space-y-2 animate-in fade-in duration-150">
            <div className="flex items-center justify-between text-[11px] text-gray-400 font-semibold px-1">
              <span className="flex items-center gap-1.5">
                <Clock className="w-3 h-3 text-primary-400" />
                <span>{t('search.recent')}</span>
              </span>
              <button
                type="button"
                onClick={clearRecentSearches}
                className="text-accent-rose hover:underline text-[10px] cursor-pointer"
              >
                {t('search.clear_all')}
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {recentSearches.map((item, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => onSearchChange(item)}
                  className="px-2.5 py-1 rounded-xl bg-dark-800 hover:bg-dark-750 text-gray-300 text-xs flex items-center gap-1.5 border border-white/5 transition-colors cursor-pointer"
                >
                  <span>{item}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Active Stories Strip */}
      {!searchQuery.trim() && account?.status === 'connected' && (
        <div className="shrink-0 border-b border-white/5 px-2 pt-2 pb-2">
          <div className="flex items-center justify-between px-1 mb-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
              {t('stories.title')}
            </span>
            {activeStoryPeers.length > 0 && (
              <span className="text-[10px] font-mono text-gray-500">
                {formatNumber(activeStoryPeers.length)}
              </span>
            )}
          </div>
          <div className="flex items-start gap-2.5 overflow-x-auto pb-2.5 smooth-scroll-physics">
            <button
              type="button"
              onClick={() => setIsStoryComposerOpen(true)}
              title={t('stories.add')}
              aria-label={t('stories.add')}
              className="w-16 shrink-0 flex flex-col items-center gap-1.5 cursor-pointer group"
            >
              <div className="rounded-full p-[2px] bg-gradient-to-tr from-primary-500/60 via-fuchsia-500/45 to-amber-400/45 transition-transform group-hover:scale-[1.03]">
                <div className="rounded-full bg-dark-850 p-[1.5px]">
                  <div className="w-8 h-8 rounded-full bg-[#0e1621] flex items-center justify-center text-primary-400 group-hover:text-white group-hover:bg-primary-500/20 transition-colors">
                    <Plus className="w-4 h-4" />
                  </div>
                </div>
              </div>
              <span className="text-[10px] leading-4 text-gray-300 truncate w-full text-center">
                {t('stories.add')}
              </span>
            </button>
            {activeStoryPeers.map((peer) => {
              const isChannelOrGroup = peer.peerId.startsWith('-')
              return (
                <button
                  key={peer.peerId}
                  type="button"
                  onClick={() =>
                    handleOpenStory(peer.peerId, peer.isSelf ? t('stories.mine') : peer.title)
                  }
                  title={
                    peer.hasUnread
                      ? t('stories.new_count', { count: formatNumber(peer.storyCount) })
                      : t('stories.count', { count: formatNumber(peer.storyCount) })
                  }
                  className="w-16 shrink-0 flex flex-col items-center gap-1.5 cursor-pointer group"
                >
                  <div
                    className={`${isChannelOrGroup ? 'rounded-[14px]' : 'rounded-full'} p-[2px] transition-transform group-hover:scale-[1.03] ${
                      peer.hasUnread || peer.isSelf
                        ? 'bg-gradient-to-tr from-primary-500 via-fuchsia-500 to-amber-400'
                        : 'bg-white/15'
                    }`}
                  >
                    <div className={`${isChannelOrGroup ? 'rounded-[12px]' : 'rounded-full'} bg-dark-850 p-[1.5px]`}>
                      <Avatar
                        accountId={account?.id}
                        peerId={peer.peerId}
                        title={peer.title}
                        size="sm"
                        shape={isChannelOrGroup ? 'squircle' : 'circle'}
                      />
                    </div>
                  </div>
                  <span className="text-[10px] leading-4 text-gray-300 truncate w-full text-center">
                    {peer.isSelf ? t('stories.mine') : peer.title}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      )}

      {/* PV Filter Toggle (All / Contacts / Non-Contacts) in Users Tab */}
      {activeTab === 'users' && !searchQuery.trim() && (
        <div className="shrink-0 px-2.5 py-1.5 bg-dark-900/95 border-b border-white/5 flex items-center justify-between gap-1 select-none">
          <div className="flex items-center gap-1 p-0.5 bg-dark-800/80 rounded-xl border border-white/5 w-full">
            <button
              type="button"
              onClick={() => setPvFilter('all')}
              className={`flex-1 flex items-center justify-center gap-1.5 py-1 px-2 rounded-lg text-xs font-medium transition-all cursor-pointer relative ${
                pvFilter === 'all'
                  ? 'text-primary-400 bg-primary-500/15 border border-primary-500/30 shadow-sm'
                  : 'text-gray-400 hover:text-gray-200 hover:bg-white/5'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5 shrink-0" />
              <span>{t('pv.all')}</span>
              <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-dark-750/80 text-gray-400">
                {formatNumber(pvStats.total)}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setPvFilter('contacts')}
              className={`flex-1 flex items-center justify-center gap-1.5 py-1 px-2 rounded-lg text-xs font-medium transition-all cursor-pointer relative ${
                pvFilter === 'contacts'
                  ? 'text-teal-400 bg-teal-500/15 border border-teal-500/30 shadow-sm'
                  : 'text-gray-400 hover:text-gray-200 hover:bg-white/5'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5 shrink-0" />
              <span>{t('pv.contacts')}</span>
              <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-dark-750/80 text-gray-400">
                {formatNumber(pvStats.contacts)}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setPvFilter('non_contacts')}
              className={`flex-1 flex items-center justify-center gap-1.5 py-1 px-2 rounded-lg text-xs font-medium transition-all cursor-pointer relative ${
                pvFilter === 'non_contacts'
                  ? 'text-amber-400 bg-amber-500/15 border border-amber-500/30 shadow-sm'
                  : 'text-gray-400 hover:text-gray-200 hover:bg-white/5'
              }`}
            >
              <UserX className="w-3.5 h-3.5 shrink-0" />
              <span>{t('pv.non_contacts')}</span>
              <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-dark-750/80 text-gray-400">
                {formatNumber(pvStats.nonContacts)}
              </span>
              {pvStats.nonContactsUnread > 0 && (
                <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse shadow-[0_0_6px_rgba(251,191,36,0.8)]" />
              )}
            </button>
          </div>
        </div>
      )}

      {/* Chat List Viewport */}
      {searchQuery.trim().length > 0 || (isLoadingDialogs && filteredDialogs.length === 0) || filteredDialogs.length === 0 ? (
        <div
          role="listbox"
          aria-label={t('app.all_chats') || 'Chat Conversations'}
          className="flex-1 overflow-y-auto min-h-0 focus-visible:outline-none smooth-scroll-physics"
        >
          {/* If user is searching and has results */}
          {searchQuery.trim().length > 0 ? (
            <div className="space-y-3 p-1.5">
              {/* 1. Matching Chats & Contacts (Local + Server MyPeers) */}
              {searchFilter === 'all' && chatsAndContacts.length > 0 && (
                <div>
                  <div className="px-3 py-1 text-[11px] font-bold text-gray-400 uppercase tracking-wider flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <Users className="w-3 h-3 text-primary-400" />
                      <span>{t('search.my_chats') || t('search.all_chats')}</span>
                    </span>
                    <span className="text-[10px] font-normal text-gray-400 font-mono">
                      {formatNumber(chatsAndContacts.length)}
                    </span>
                  </div>
                  {chatsAndContacts.slice(0, 40).map((dialog) => (
                    <DialogListItem
                      key={dialog.id}
                      dialog={dialog}
                      isSelected={activeChatId === dialog.id}
                      showChatId={showChatId}
                      formatTime={formatTime}
                      formatNumber={formatNumber}
                      t={t}
                      onSelect={handleSelectDialog}
                      story={storyPeerMap.get(dialog.id)}
                      onOpenStory={handleOpenStory}
                      onContextMenu={handleItemContextMenu}
                    />
                  ))}
                </div>
              )}

              {/* 2. Global Public Channels & Users (Contacts.Search) */}
              {searchFilter === 'all' && globalPeers.length > 0 && (
                <div>
                  <div className="px-3 py-1 text-[11px] font-bold text-accent-cyan uppercase tracking-wider flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <Globe className="w-3 h-3" />
                      <span>{t('search.public_chats')}</span>
                    </span>
                    <span className="text-[10px] font-normal text-gray-400 font-mono">
                      {formatNumber(globalPeers.length)}
                    </span>
                  </div>
                  {globalPeers.slice(0, 30).map((peer) => (
                    <div
                      key={`peer-${peer.id}`}
                      onClick={() => {
                        saveRecentSearch(searchQuery.trim())
                        onSelectChat(peer.id, undefined, peer)
                      }}
                      className="p-2.5 rounded-xl hover:bg-dark-800/80 cursor-pointer flex items-center gap-3 transition-colors"
                    >
                      <Avatar
                        accountId={account?.id || ''}
                        peerId={peer.id}
                        title={peer.title}
                        initials={peer.avatarInitials}
                        avatarUrl={peer.avatarUrl}
                        size="md"
                        isChannel={peer.isChannel}
                        isForum={peer.isForum}
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-gray-100 truncate">{peer.title}</span>
                          <span className="text-[10px] text-accent-cyan font-mono bg-accent-cyan/10 px-1.5 py-0.2 rounded">
                            {peer.isChannel ? 'Channel' : peer.isGroup ? 'Group' : peer.isBot ? 'Bot' : 'User'}
                          </span>
                        </div>
                        {peer.username && (
                          <div className="text-[11px] text-gray-400 font-mono truncate">@{peer.username}</div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* 3. Global Messages (SearchGlobal) */}
              {globalMessages.length > 0 && (
                <div>
                  <div className="px-3 py-1 text-[11px] font-bold text-gray-400 uppercase tracking-wider flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <MessageSquare className="w-3 h-3 text-primary-400" />
                      <span>{t('search.messages_found_title') || t('search.global_results')}</span>
                    </span>
                    <span className="text-[10px] font-normal text-gray-400 font-mono">
                      {t('search.messages_found', { count: formatNumber(globalMessages.length) })}
                    </span>
                  </div>
                  {globalMessages.slice(0, 40).map((msg) => (
                    <GlobalMessageSearchRow
                      key={`gmsg-${msg.chatId}-${msg.id}`}
                      accountId={account?.id || ''}
                      msg={msg}
                      query={searchQuery.trim()}
                      formatTime={formatTime}
                      formatNumber={formatNumber}
                      highlightSnippet={highlightSnippet}
                      onSelect={() => {
                        saveRecentSearch(searchQuery.trim())
                        onSelectChat(msg.chatId, msg.id)
                      }}
                    />
                  ))}
                </div>
              )}

              {/* Empty State when searching */}
              {!isSearchingGlobal && chatsAndContacts.length === 0 && globalPeers.length === 0 && globalMessages.length === 0 && (
                <div className="p-8 text-center text-xs text-gray-400">
                  {t('search.no_results', { query: searchQuery })}
                </div>
              )}

              {isSearchingGlobal && (
                <div className="p-4 text-center text-xs text-gray-400 animate-pulse">
                  {t('app.search_placeholder')}
                </div>
              )}
            </div>
          ) : isLoadingDialogs && filteredDialogs.length === 0 ? (
            <div className="flex flex-col space-y-1 p-2">
              {[1, 2, 3, 4, 5, 6, 7].map((i) => (
                <div key={i} className="flex items-center gap-3 px-3 py-2.5 rounded-2xl animate-pulse">
                  <div className="w-12 h-12 rounded-full bg-white/5 shrink-0" />
                  <div className="flex-1 space-y-2 py-1">
                    <div className="flex justify-between items-center">
                      <div className="h-3.5 bg-white/10 rounded-md w-28" />
                      <div className="h-2.5 bg-white/5 rounded-md w-10" />
                    </div>
                    <div className="h-3 bg-white/5 rounded-md w-44" />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center p-8 text-center text-xs text-gray-400 gap-2 select-none my-auto">
              <div className="w-12 h-12 rounded-2xl bg-dark-800/80 border border-white/5 flex items-center justify-center text-gray-500 mb-1">
                <MessageSquare className="w-6 h-6 text-gray-400" />
              </div>
              <span className="font-medium text-gray-300">{t('app.no_chats')}</span>
            </div>
          )}
        </div>
      ) : (
        <VirtualDialogList
          ref={virtualDialogListRef}
          dialogs={sortedFilteredDialogs}
          activeChatId={activeChatId}
          ariaLabel={t('app.all_chats') || 'Chat Conversations'}
          itemHeight={DIALOG_ROW_HEIGHT}
          overscan={4}
          isSelectionMode={isMultiSelectMode}
          selectedChatIds={selectedChatIds}
          onToggleChatSelection={handleToggleChatSelection}
          onSelectChat={handleSelectDialog}
          onScroll={handleDialogListScroll}
          renderItem={renderVirtualDialogItem}
          footer={
            isLoadingMoreDialogs ? (
              <div className="flex items-center justify-center gap-2 py-3 text-[11px] text-accent-cyan font-medium animate-in fade-in duration-150">
                <RefreshCw className="w-3.5 h-3.5 animate-spin text-accent-cyan" />
                <span>{t('chat.loading_more')}</span>
              </div>
            ) : null
          }
        />
      )}

      {/* CAP-032: Floating Multi-Select Bulk Action Bar */}
      <AnimatePresence>
        {(isMultiSelectMode || selectedChatIds.size > 0) && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ type: 'spring', damping: 26, stiffness: 360 }}
            className="shrink-0 mx-2 mb-2 p-2 rounded-2xl bg-dark-900/95 border border-primary-500/30 shadow-2xl space-y-2"
            role="toolbar"
            aria-label={isFa ? 'عملیات گروهی گفتگوها' : 'Bulk chat actions'}
          >
            <div className="flex items-center justify-between gap-2 px-1">
              <span className="text-[11px] font-bold text-primary-300">
                {isFa
                  ? `${formatNumber(selectedChatIds.size)} گفتگو انتخاب شده`
                  : `${formatNumber(selectedChatIds.size)} selected`}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleSelectAllVisible}
                  className="px-2 py-0.5 rounded-lg text-[10px] font-semibold bg-white/5 hover:bg-white/10 text-gray-300 cursor-pointer"
                >
                  {isFa ? 'همه' : 'All'}
                </button>
                <button
                  type="button"
                  onClick={handleExitMultiSelect}
                  className="px-2 py-0.5 rounded-lg text-[10px] font-semibold bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white cursor-pointer"
                >
                  {t('app.cancel') || 'Cancel'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              <button
                type="button"
                disabled={selectedChatIds.size === 0}
                onClick={handleBulkArchive}
                title={activeTab === 'archived' ? 'Unarchive selected' : 'Archive selected'}
                className="py-1.5 px-1 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 disabled:opacity-40 text-amber-300 text-[10px] font-semibold flex flex-col items-center gap-1 transition-colors cursor-pointer"
              >
                <Archive className="w-3.5 h-3.5" />
                <span className="truncate">{activeTab === 'archived' ? 'Unarchive' : 'Archive'}</span>
              </button>

              <button
                type="button"
                disabled={selectedChatIds.size === 0}
                onClick={() => void handleBulkToggleMute()}
                title="Mute or unmute selected"
                className="py-1.5 px-1 rounded-xl bg-white/5 hover:bg-white/10 disabled:opacity-40 text-gray-200 text-[10px] font-semibold flex flex-col items-center gap-1 transition-colors cursor-pointer"
              >
                {selectedDialogs.some((d) => !isDialogMuted(d)) ? (
                  <>
                    <VolumeX className="w-3.5 h-3.5" />
                    <span className="truncate">Mute</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="truncate">Unmute</span>
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={selectedChatIds.size === 0}
                onClick={() => void handleBulkMarkRead()}
                title="Mark selected as read"
                className="py-1.5 px-1 rounded-xl bg-accent-cyan/15 hover:bg-accent-cyan/25 disabled:opacity-40 text-accent-cyan text-[10px] font-semibold flex flex-col items-center gap-1 transition-colors cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span className="truncate">Read</span>
              </button>

              <button
                type="button"
                disabled={selectedChatIds.size === 0}
                onClick={handleBulkDelete}
                title="Delete or leave selected"
                className="py-1.5 px-1 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 disabled:opacity-40 text-rose-300 text-[10px] font-semibold flex flex-col items-center gap-1 transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span className="truncate">Delete</span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {viewingStoryPeer && account && (
        <React.Suspense fallback={null}>
          <StoryViewerModal
            isOpen={!!viewingStoryPeer}
            onClose={handleCloseStoryViewer}
            accountId={account.id}
            peerId={viewingStoryPeer.id}
            peerTitle={viewingStoryPeer.title}
            ghostMode={ghostMode}
            onDeleted={handleStoryPosted}
          />
        </React.Suspense>
      )}

      {isStoryComposerOpen && account && (
        <React.Suspense fallback={null}>
          <StoryComposerModal
            isOpen={isStoryComposerOpen}
            onClose={() => setIsStoryComposerOpen(false)}
            accountId={account.id}
            isPremium={Boolean(account.isPremium)}
            onPosted={handleStoryPosted}
          />
        </React.Suspense>
      )}

      {contextMenu && (
        <SmartContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          className="w-56 p-1.5 shadow-2xl rounded-2xl bg-dark-900/95 backdrop-blur-xl border border-white/10 text-xs font-medium"
        >
          {/* Header preview of chat */}
          <div className="px-2.5 py-1.5 mb-1 border-b border-white/5 flex items-center justify-between">
            <span className="font-bold text-gray-200 truncate max-w-[140px]">{contextMenu.dialog.title}</span>
            <span className="text-[10px] text-gray-400 font-mono">#{contextMenu.dialog.id.replace(/^-100/, '')}</span>
          </div>

          <button
            type="button"
            onClick={() => handleOpenInNewWindow(contextMenu.dialog)}
            className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-gray-200 hover:bg-white/10 transition-colors text-start"
          >
            <ExternalLink className="w-4 h-4 text-gray-400 shrink-0" />
            <span>{t('chat.open_new_window') || 'Open in new window'}</span>
          </button>

          <button
            type="button"
            onClick={() => handleTogglePin(contextMenu.dialog)}
            className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-gray-200 hover:bg-white/10 transition-colors text-start"
          >
            <Pin className={`w-4 h-4 shrink-0 ${isPinnedInActiveView(contextMenu.dialog) ? 'text-primary-400 fill-current' : 'text-gray-400'}`} />
            <span>{isPinnedInActiveView(contextMenu.dialog) ? (t('chat.unpin') || 'Unpin') : (t('chat.pin') || 'Pin')}</span>
          </button>

          <button
            type="button"
            onClick={() => handleToggleMute(contextMenu.dialog)}
            className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-gray-200 hover:bg-white/10 transition-colors text-start"
          >
            {isDialogMuted(contextMenu.dialog) ? (
              <>
                <Volume2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{t('chat.unmute') || 'Unmute'}</span>
              </>
            ) : (
              <>
                <VolumeX className="w-4 h-4 text-gray-400 shrink-0" />
                <span>{t('chat.mute') || 'Mute'}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => handleToggleRead(contextMenu.dialog)}
            className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-gray-200 hover:bg-white/10 transition-colors text-start"
          >
            {contextMenu.dialog.unreadCount > 0 ? (
              <>
                <CheckCheck className="w-4 h-4 text-accent-cyan shrink-0" />
                <span>{t('chat.mark_read') || 'Mark as read'}</span>
              </>
            ) : (
              <>
                <MessageSquare className="w-4 h-4 text-gray-400 shrink-0" />
                <span>{t('chat.mark_unread') || 'Mark as unread'}</span>
              </>
            )}
          </button>

          <div className="h-px bg-white/5 my-1" />

          <button
            type="button"
            onClick={() => {
              const targetId = contextMenu.dialog.id
              setContextMenu(null)
              setIsMultiSelectMode(true)
              setSelectedChatIds((prev) => {
                const next = new Set(prev)
                next.add(targetId)
                return next
              })
            }}
            className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-gray-200 hover:bg-white/10 transition-colors text-start"
          >
            <CheckSquare className="w-4 h-4 text-primary-400 shrink-0" />
            <span>{isFa ? 'انتخاب چندتایی' : 'Select chats'}</span>
          </button>

          <button
            type="button"
            onClick={() => handleToggleArchiveSingle(contextMenu.dialog)}
            className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-gray-200 hover:bg-white/10 transition-colors text-start"
          >
            <Archive className="w-4 h-4 text-amber-300 shrink-0" />
            <span>
              {contextMenu.dialog.folderId === 1 || (contextMenu.dialog as any).archived
                ? (isFa ? 'خروج از آرشیو' : 'Unarchive')
                : (isFa ? 'آرشیو گفتگو' : 'Archive')}
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleCopyLinkOrId(contextMenu.dialog)}
            className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-gray-200 hover:bg-white/10 transition-colors text-start"
          >
            <Link2 className="w-4 h-4 text-gray-400 shrink-0" />
            <span>{contextMenu.dialog.username ? (t('chat.copy_link') || 'Copy Link') : (t('chat.copy_id') || 'Copy Chat ID')}</span>
          </button>

          <button
            type="button"
            onClick={() => handleClearHistory(contextMenu.dialog)}
            className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-gray-200 hover:bg-white/10 transition-colors text-start"
          >
            <Trash2 className="w-4 h-4 text-gray-400 shrink-0" />
            <span>{t('chat.clear_history') || 'Clear history'}</span>
          </button>

          <div className="h-px bg-white/5 my-1" />

          <button
            type="button"
            onClick={() => handleDeleteOrLeave(contextMenu.dialog)}
            className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-red-400 hover:bg-red-500/15 hover:text-red-300 transition-colors text-start"
          >
            <Trash2 className="w-4 h-4 text-red-400 shrink-0" />
            <span>
              {contextMenu.dialog.isChannel
                ? (t('chat.leave_channel') || 'Leave channel')
                : contextMenu.dialog.isGroup
                ? (t('chat.leave_group') || 'Leave group')
                : (t('chat.delete_chat') || 'Delete chat')}
            </span>
          </button>
        </SmartContextMenu>
      )}
    </div>
  )
})

type StickerThumbEntry = {
  format: 'image' | 'video' | 'lottie'
  url?: string
  data?: Record<string, unknown>
}

type LottieLib = typeof import('lottie-web').default
let cachedLottiePromise: Promise<LottieLib> | null = null
const getLottie = (): Promise<LottieLib> =>
  (cachedLottiePromise ??= import('lottie-web').then(
    (m) => m.default ?? (m as unknown as LottieLib)
  ))

const MAX_STICKER_THUMB_CACHE = 120
const stickerThumbCache = new Map<string, StickerThumbEntry>()

function getStickerThumbCache(key: string): StickerThumbEntry | undefined {
  const hit = stickerThumbCache.get(key)
  if (hit !== undefined) {
    stickerThumbCache.delete(key)
    stickerThumbCache.set(key, hit)
  }
  return hit
}

function setStickerThumbCache(key: string, value: StickerThumbEntry): void {
  if (stickerThumbCache.has(key)) {
    stickerThumbCache.delete(key)
  }
  while (stickerThumbCache.size >= MAX_STICKER_THUMB_CACHE) {
    const oldest = stickerThumbCache.keys().next().value
    if (oldest === undefined) break
    stickerThumbCache.delete(oldest)
  }
  stickerThumbCache.set(key, value)
}

function isValidMiniLottieData(data: unknown): data is Record<string, unknown> {
  return Boolean(
    data &&
      typeof data === 'object' &&
      Array.isArray((data as { layers?: unknown }).layers) &&
      (data as { layers: unknown[] }).layers.length > 0
  )
}

function cloneMiniLottieData(data: Record<string, unknown>): Record<string, unknown> {
  try {
    return typeof structuredClone === 'function' ? structuredClone(data) : JSON.parse(JSON.stringify(data))
  } catch {
    return data
  }
}

if (typeof window !== 'undefined' && (window as any).guidegram?.on) {
  ;(window as any).guidegram.on('system:memory-trim', () => {
    stickerThumbCache.clear()
  })
}

const StickerMiniThumbnail: React.FC<{ dialog: DialogItem }> = React.memo(({ dialog }) => {
  const st = dialog.lastMessageSticker
  const cacheKey = st?.id ? `${dialog.accountId}_${st.id}` : ''
  const initialEntry: StickerThumbEntry | undefined = dialog.lastMessageThumb
    ? { format: 'image', url: dialog.lastMessageThumb }
    : cacheKey
    ? getStickerThumbCache(cacheKey)
    : undefined
  const [entry, setEntry] = useState<StickerThumbEntry | undefined>(initialEntry)
  const [hasError, setHasError] = useState(false)
  const lottieContainerRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    setHasError(false)
    if (dialog.lastMessageThumb) {
      const imgEntry: StickerThumbEntry = { format: 'image', url: dialog.lastMessageThumb }
      setEntry(imgEntry)
      if (cacheKey) {
        setStickerThumbCache(cacheKey, imgEntry)
      }
      return
    }

    if (!st?.id || !window.guidegram?.getStickerData) {
      setEntry(undefined)
      return
    }

    const cached = getStickerThumbCache(cacheKey)
    if (cached) {
      setEntry(cached)
      return
    }

    let isMounted = true
    const rafId = requestAnimationFrame(() => {
      if (!isMounted || !window.guidegram?.getStickerData) return
      window.guidegram
        .getStickerData(dialog.accountId, st.id, st.accessHash, st.fileReferenceHex)
        .then((res: any) => {
          if (!isMounted || !res) return
          if (res.format === 'lottie' && isValidMiniLottieData(res.data)) {
            const lottieEntry: StickerThumbEntry = { format: 'lottie', data: res.data }
            setStickerThumbCache(cacheKey, lottieEntry)
            setEntry(lottieEntry)
            return
          }
          if (res.format === 'video' && res.url) {
            const videoEntry: StickerThumbEntry = { format: 'video', url: res.url }
            setStickerThumbCache(cacheKey, videoEntry)
            setEntry(videoEntry)
            return
          }
          const url = res.url || (res.format === 'image' ? res.data : undefined)
          if (url) {
            const imageEntry: StickerThumbEntry = { format: 'image', url }
            setStickerThumbCache(cacheKey, imageEntry)
            setEntry(imageEntry)
          }
        })
        .catch(() => {
          if (isMounted) setHasError(true)
        })
    })

    return () => {
      isMounted = false
      cancelAnimationFrame(rafId)
    }
  }, [dialog.accountId, dialog.lastMessageThumb, st?.id, st?.accessHash, st?.fileReferenceHex, cacheKey])

  useEffect(() => {
    if (entry?.format !== 'lottie' || !entry.data || hasError || !lottieContainerRef.current) return
    if (!isValidMiniLottieData(entry.data)) {
      setHasError(true)
      return
    }
    const lottieData = entry.data
    const container = lottieContainerRef.current
    container.innerHTML = ''
    let cancelled = false
    let anim: ReturnType<LottieLib['loadAnimation']> | null = null

    const rafId = requestAnimationFrame(() => {
      if (cancelled || !lottieContainerRef.current) return
      getLottie()
        .then((lottie) => {
          if (cancelled || !lottieContainerRef.current) return
          try {
            anim = lottie.loadAnimation({
              container,
              renderer: 'canvas',
              loop: true,
              autoplay: true,
              animationData: cloneMiniLottieData(lottieData),
            })
          } catch {
            if (!cancelled) setHasError(true)
          }
        })
        .catch(() => {
          if (!cancelled) setHasError(true)
        })
    })

    return () => {
      cancelled = true
      cancelAnimationFrame(rafId)
      anim?.destroy()
      anim = null
    }
  }, [entry, hasError])

  if (!hasError && entry?.format === 'lottie' && entry.data) {
    return (
      <div
        ref={lottieContainerRef}
        title={dialog.lastMessageText || 'Sticker'}
        className="w-5 h-5 shrink-0 rounded overflow-hidden"
      />
    )
  }

  if (!hasError && entry?.format === 'video' && entry.url) {
    return (
      <video
        src={entry.url}
        autoPlay
        loop
        muted
        playsInline
        onError={() => setHasError(true)}
        className="w-5 h-5 object-contain shrink-0 rounded"
      />
    )
  }

  if (!hasError && entry?.url) {
    return (
      <img
        src={entry.url}
        alt={dialog.lastMessageText || 'Sticker'}
        decoding="async"
        loading="lazy"
        onError={() => setHasError(true)}
        className="w-5 h-5 object-contain shrink-0 rounded"
      />
    )
  }

  return (
    <span
      className="w-5 h-5 flex items-center justify-center text-xs shrink-0 select-none"
      title={dialog.lastMessageText || 'Sticker'}
    >
      {dialog.lastMessageText && /^\p{Emoji}/u.test(dialog.lastMessageText) ? dialog.lastMessageText : '🎨'}
    </span>
  )
})

interface DialogListItemProps {
  dialog: DialogItem
  isPinnedOverride?: boolean
  isSelected: boolean
  showChatId: boolean
  formatTime: (timestamp?: number) => string
  formatNumber: (n: number | string) => string
  t: (key: string, params?: any) => string
  onSelect: (id: string) => void
  story?: ActiveStoryPeer
  onOpenStory: (peerId: string, title: string) => void
  onContextMenu?: (e: React.MouseEvent, dialog: DialogItem) => void
}

export const DialogListItem = React.memo<DialogListItemProps>(
  ({ dialog, isPinnedOverride, isSelected, showChatId, formatTime, formatNumber, t, onSelect, story, onOpenStory, onContextMenu }) => {
    const isSavedChat = Boolean(
      dialog.isSavedMessages ||
      dialog.id === 'saved_messages' ||
      dialog.id === 'self' ||
      dialog.id === 'me' ||
      (dialog.accountId && (dialog.id === dialog.accountId || dialog.id.replace(/^-100/, '').replace(/^-/, '') === dialog.accountId.replace(/^-100/, '').replace(/^-/, ''))) ||
      dialog.title?.toLowerCase() === 'saved messages' ||
      dialog.title === 'پیام‌های ذخیره‌شده'
    )
    const displayTitle = isSavedChat ? (t('app.saved_messages') || 'Saved Messages') : dialog.title

    return (
      <div
        role="option"
        tabIndex={0}
        aria-selected={isSelected}
        aria-label={`${displayTitle}${dialog.unreadCount ? `, ${dialog.unreadCount} unread` : ''}`}
        onClick={(e) => {
          e.currentTarget.closest('[role="listbox"]')?.removeAttribute('data-keyboard-nav-until')
          onSelect(dialog.id)
        }}
        onContextMenu={(e) => onContextMenu?.(e, dialog)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            onSelect(dialog.id)
          }
        }}
        className={`chat-virtual-item h-[64px] flex flex-col justify-center mx-1.5 my-[2px] px-2.5 py-1.5 rounded-xl cursor-pointer border relative group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-cyan/50 ${
          isSelected
            ? 'bg-primary-500/15 border-primary-500/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]'
            : 'border-transparent hover:bg-white/[0.06] hover:border-white/[0.08]'
        }`}
      >
        {/* Active Selection Accent Bar */}
        {isSelected && (
          <div className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-primary-400 shadow-glow" />
        )}
        <div className="flex items-center gap-3">
          <div className="relative shrink-0">
            {story ? (
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation()
                  onOpenStory(dialog.id, dialog.title)
                }}
                title={
                  story.hasUnread
                    ? t('stories.new_count', { count: formatNumber(story.storyCount) })
                    : t('stories.count', { count: formatNumber(story.storyCount) })
                }
                className={`block rounded-[18px] p-[2px] cursor-pointer transition-transform hover:scale-[1.03] active:scale-95 ${
                  story.hasUnread
                    ? 'bg-gradient-to-tr from-primary-500 via-fuchsia-500 to-amber-400'
                    : 'bg-white/15'
                }`}
              >
                <span className="block rounded-[16px] bg-dark-850 p-[1.5px]">
                  <Avatar
                    accountId={dialog.accountId}
                    peerId={dialog.id}
                    title={displayTitle}
                    initials={isSavedChat ? '🔖' : dialog.avatarInitials}
                    avatarUrl={isSavedChat ? undefined : dialog.avatarUrl}
                    isSavedMessages={isSavedChat}
                    size="md"
                    isChannel={dialog.isChannel}
                    isForum={dialog.isForum}
                  />
                </span>
              </button>
            ) : (
              <Avatar
                accountId={dialog.accountId}
                peerId={dialog.id}
                title={displayTitle}
                initials={isSavedChat ? '🔖' : dialog.avatarInitials}
                avatarUrl={isSavedChat ? undefined : dialog.avatarUrl}
                isSavedMessages={isSavedChat}
                size="md"
                isChannel={dialog.isChannel}
                isForum={dialog.isForum}
              />
            )}
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between mb-1">
              <div className="flex items-center gap-1.5 min-w-0 pr-2">
                {dialog.isSecretChat && (
                  <Lock className="w-3 h-3 text-accent-emerald shrink-0" />
                )}
                <span className={`text-xs font-bold truncate ${dialog.isSecretChat ? 'text-accent-emerald' : 'text-gray-100'}`}>
                  {displayTitle}
                </span>
                {dialog.customEmojiStatusId ? (
                  <CustomEmojiView
                    accountId={dialog.accountId}
                    documentId={dialog.customEmojiStatusId}
                    fallback="⭐"
                    compact
                    className="inline-block w-3.5 h-3.5 object-contain shrink-0"
                  />
                ) : dialog.isPremium ? (
                  <Sparkles className="w-3.5 h-3.5 text-accent-cyan fill-accent-cyan shrink-0" />
                ) : null}
                {(isPinnedOverride !== undefined ? isPinnedOverride : dialog.isPinned) && (
                  <Pin className="w-3 h-3 text-primary-400 fill-current shrink-0" />
                )}
              </div>
              <span className="text-[10px] text-gray-400 shrink-0 font-mono">
                {formatTime(dialog.lastMessageDate)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-1">
              <div className="text-[11px] text-gray-400 truncate flex-1 leading-snug flex items-center gap-1.5 min-w-0">
                {dialog.draft?.text ? (
                  <>
                    <span className="text-red-400 font-semibold mr-1 shrink-0">{t('chat.draft') || 'Draft:'}</span>
                    <span className="text-gray-300 truncate font-persian" dir="auto">
                      {renderDialogSnippet(dialog.draft.text, dialog.draft.entities, dialog.accountId)}
                    </span>
                  </>
                ) : (
                  <>
                    {dialog.lastMessageIsOutgoing && (
                      <span className="inline-flex items-center shrink-0">
                        {dialog.lastMessageRead ? (
                          <span title="Read"><CheckCheck className="w-3.5 h-3.5 text-accent-cyan" /></span>
                        ) : (
                          <span title="Sent"><Check className="w-3.5 h-3.5 text-gray-400" /></span>
                        )}
                      </span>
                    )}

                    {dialog.lastMessageMediaType === 'sticker' ? (
                      <div className="flex items-center gap-1.5 min-w-0">
                        <StickerMiniThumbnail dialog={dialog} />
                        <span className="truncate font-persian text-gray-400" dir="auto">
                          {t('chat.sticker') || 'Sticker'}
                        </span>
                      </div>
                    ) : (
                      <>
                        {dialog.lastMessageThumb && (
                          <img
                            src={dialog.lastMessageThumb}
                            alt=""
                            decoding="async"
                            loading="lazy"
                            className="w-4 h-4 rounded object-cover shrink-0 border border-white/10"
                          />
                        )}

                        <span className="truncate font-persian" dir="auto">
                          {renderDialogSnippet(
                            dialog.lastMessageText === '[File]' && dialog.lastMessageMediaType === 'document'
                              ? '📄 File'
                              : dialog.lastMessageText,
                            dialog.lastMessageEntities,
                            dialog.accountId
                          )}
                        </span>
                      </>
                    )}
                  </>
                )}
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {showChatId && (
                  <span
                    title="Telegram Chat ID"
                    className="pointer-events-none opacity-0 group-hover:opacity-100 absolute top-1 right-12 z-10 text-[9px] text-gray-400 font-mono bg-dark-900/95 px-1 py-0.2 rounded border border-white/10"
                  >
                    #{dialog.id}
                  </span>
                )}
                {dialog.unreadMentionsCount && dialog.unreadMentionsCount > 0 ? (
                  <span
                    title={`${dialog.unreadMentionsCount} unread mentions`}
                    className="text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-accent-cyan text-dark-950 flex items-center justify-center font-mono shadow-sm"
                  >
                    @{dialog.unreadMentionsCount > 1 ? formatNumber(dialog.unreadMentionsCount) : ''}
                  </span>
                ) : null}
                {dialog.unreadCount > 0 && !dialog.lastMessageIsOutgoing && (
                  <span
                    title={
                      isDialogMuted(dialog)
                        ? t('chat.unread_muted', {
                            count: formatNumber(dialog.unreadCount),
                          })
                        : t('chat.unread_messages', {
                            count: formatNumber(dialog.unreadCount),
                          })
                    }
                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full transition-colors flex items-center justify-center min-w-[18px] text-center ${
                      isSelected
                        ? 'bg-white text-dark-900 font-bold'
                        : isDialogMuted(dialog)
                        ? 'bg-white/15 text-gray-300 border border-white/5'
                        : 'bg-primary-600 text-white shadow-sm'
                    }`}
                  >
                    <span>{formatNumber(dialog.unreadCount)}</span>
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  },
  (prev, next) => {
    return (
      prev.isSelected === next.isSelected &&
      prev.showChatId === next.showChatId &&
      prev.t === next.t &&
      prev.formatNumber === next.formatNumber &&
      prev.formatTime === next.formatTime &&
      prev.dialog.id === next.dialog.id &&
      prev.dialog.accountId === next.dialog.accountId &&
      prev.dialog.isSecretChat === next.dialog.isSecretChat &&
      prev.dialog.isSavedMessages === next.dialog.isSavedMessages &&
      prev.dialog.unreadCount === next.dialog.unreadCount &&
      prev.dialog.unreadMentionsCount === next.dialog.unreadMentionsCount &&
      prev.dialog.lastMessageDate === next.dialog.lastMessageDate &&
      prev.dialog.lastMessageText === next.dialog.lastMessageText &&
      prev.dialog.lastMessageRead === next.dialog.lastMessageRead &&
      prev.dialog.lastMessageIsOutgoing === next.dialog.lastMessageIsOutgoing &&
      prev.dialog.lastMessageMediaType === next.dialog.lastMessageMediaType &&
      prev.dialog.lastMessageThumb === next.dialog.lastMessageThumb &&
      prev.dialog.lastMessageEntities === next.dialog.lastMessageEntities &&
      prev.dialog.lastMessageSticker?.id === next.dialog.lastMessageSticker?.id &&
      prev.dialog.draft?.text === next.dialog.draft?.text &&
      prev.dialog.draft?.entities === next.dialog.draft?.entities &&
      prev.dialog.avatarUrl === next.dialog.avatarUrl &&
      prev.dialog.title === next.dialog.title &&
      prev.isPinnedOverride === next.isPinnedOverride &&
      prev.dialog.isPinned === next.dialog.isPinned &&
      isDialogMuted(prev.dialog) === isDialogMuted(next.dialog) &&
      prev.dialog.customEmojiStatusId === next.dialog.customEmojiStatusId &&
      prev.dialog.isPremium === next.dialog.isPremium &&
      prev.onOpenStory === next.onOpenStory &&
      prev.onContextMenu === next.onContextMenu &&
      prev.story?.peerId === next.story?.peerId &&
      prev.story?.maxStoryId === next.story?.maxStoryId &&
      prev.story?.storyCount === next.story?.storyCount &&
      prev.story?.hasUnread === next.story?.hasUnread
    )
  }
)
