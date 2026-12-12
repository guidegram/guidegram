import React, { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Trash2,
  X,
  HardDrive,
  Cpu,
  User,
  Users,
  Megaphone,
  Bot,
  MessageSquare,
  AlertTriangle,
  RefreshCw,
  CheckCircle2,
  Search
} from 'lucide-react'
import type { DialogItem } from '../types/telegram'

interface VaultDeletedMessage {
  id: number
  text: string
  date: number
  deletedAt?: number
  senderName?: string
  mediaType?: string
}

interface VaultChatSummary {
  chatId: string
  deletedCount: number
  editedCount: number
  estimatedBytes: number
  deletedMessages: VaultDeletedMessage[]
}

interface VaultSummary {
  totalDeletedCount: number
  totalEditedCount: number
  estimatedDiskBytes: number
  estimatedRamBytes: number
  chats: VaultChatSummary[]
}

interface GlobalTrashVaultModalProps {
  isOpen: boolean
  accountId: string | null
  dialogs: DialogItem[]
  isFa?: boolean
  onClose: () => void
  onOpenChat?: (chatId: string) => void
  onPurgedChat?: (chatId: string) => void
  onPurgedAll?: () => void
}

type CategoryTab = 'all' | 'private' | 'group' | 'channel' | 'bot'

function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB']
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1)
  const val = bytes / Math.pow(1024, i)
  return `${val >= 10 || i === 0 ? val.toFixed(0) : val.toFixed(1)} ${units[i]}`
}

export const GlobalTrashVaultModal: React.FC<GlobalTrashVaultModalProps> = ({
  isOpen,
  accountId,
  dialogs,
  isFa = false,
  onClose,
  onOpenChat,
  onPurgedChat,
  onPurgedAll
}) => {
  const [summary, setSummary] = useState<VaultSummary | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [activeTab, setActiveTab] = useState<CategoryTab>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [expandedChatId, setExpandedChatId] = useState<string | null>(null)
  const [purgingChatId, setPurgingChatId] = useState<string | null>(null)
  const [isPurgingAll, setIsPurgingAll] = useState(false)
  const [confirmPurgeAll, setConfirmPurgeAll] = useState(false)
  const [toast, setToast] = useState<string | null>(null)

  const dialogMap = useMemo(() => {
    const map = new Map<string, DialogItem>()
    for (const d of dialogs) {
      map.set(d.id, d)
    }
    return map
  }, [dialogs])

  const loadSummary = useCallback(async () => {
    if (!accountId || !window.guidegram?.getShieldVaultSummary) return
    setIsLoading(true)
    try {
      const res = await window.guidegram.getShieldVaultSummary(accountId)
      setSummary(res)
    } catch {
      setSummary({ totalDeletedCount: 0, totalEditedCount: 0, estimatedDiskBytes: 0, estimatedRamBytes: 0, chats: [] })
    } finally {
      setIsLoading(false)
    }
  }, [accountId])

  useEffect(() => {
    if (isOpen) {
      setConfirmPurgeAll(false)
      setToast(null)
      void loadSummary()
    }
  }, [isOpen, loadSummary])

  const categorizedChats = useMemo(() => {
    if (!summary) return []
    return summary.chats.map((c) => {
      const dialog = dialogMap.get(c.chatId)
      let category: Exclude<CategoryTab, 'all'> = 'private'
      if (dialog?.type === 'channel') category = 'channel'
      else if (dialog?.type === 'group' || dialog?.type === 'supergroup') category = 'group'
      else if (dialog?.type === 'bot' || dialog?.isBot) category = 'bot'
      else if (c.chatId.startsWith('-100')) category = 'channel'
      else if (c.chatId.startsWith('-')) category = 'group'

      return {
        ...c,
        title: dialog?.title || (c.chatId === 'self' ? (isFa ? 'پیام‌های ذخیره‌شده' : 'Saved Messages') : `Chat ${c.chatId}`),
        category
      }
    })
  }, [summary, dialogMap, isFa])

  const tabCounts = useMemo(() => {
    const counts = { all: 0, private: 0, group: 0, channel: 0, bot: 0 }
    for (const c of categorizedChats) {
      counts.all += c.deletedCount
      counts[c.category] += c.deletedCount
    }
    return counts
  }, [categorizedChats])

  const filteredChats = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return categorizedChats.filter((c) => {
      if (activeTab !== 'all' && c.category !== activeTab) return false
      if (!q) return true
      return (
        c.title.toLowerCase().includes(q) ||
        c.chatId.toLowerCase().includes(q) ||
        c.deletedMessages.some((m) => m.text.toLowerCase().includes(q))
      )
    })
  }, [categorizedChats, activeTab, searchQuery])

  const handlePurgeChat = async (chatId: string) => {
    if (!accountId || !window.guidegram?.purgeChatDeletedMessages) return
    setPurgingChatId(chatId)
    try {
      await window.guidegram.purgeChatDeletedMessages(accountId, chatId)
      onPurgedChat?.(chatId)
      setToast(isFa ? 'پیام‌های حذف‌شده این چت پاکسازی شد' : 'Chat deleted messages purged')
      await loadSummary()
    } finally {
      setPurgingChatId(null)
    }
  }

  const handlePurgeAll = async () => {
    if (!accountId || !window.guidegram?.purgeAllShieldVault) return
    setIsPurgingAll(true)
    try {
      await window.guidegram.purgeAllShieldVault(accountId)
      setConfirmPurgeAll(false)
      onPurgedAll?.()
      setToast(isFa ? 'کل صندوقچه سطل اشغال پاکسازی شد' : 'Entire trash vault purged')
      await loadSummary()
    } finally {
      setIsPurgingAll(false)
    }
  }

  if (!isOpen) return null

  const tabs: Array<{ id: CategoryTab; label: string; icon: React.ReactNode }> = [
    { id: 'all', label: isFa ? 'همه' : 'All', icon: <MessageSquare className="w-3.5 h-3.5" /> },
    { id: 'private', label: isFa ? 'شخصی' : 'Private', icon: <User className="w-3.5 h-3.5" /> },
    { id: 'group', label: isFa ? 'گروه‌ها' : 'Groups', icon: <Users className="w-3.5 h-3.5" /> },
    { id: 'channel', label: isFa ? 'کانال‌ها' : 'Channels', icon: <Megaphone className="w-3.5 h-3.5" /> },
    { id: 'bot', label: isFa ? 'ربات‌ها' : 'Bots', icon: <Bot className="w-3.5 h-3.5" /> }
  ]

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[85vh] flex flex-col rounded-2xl bg-[#0f131c]/95 border border-white/10 shadow-2xl text-gray-100 overflow-hidden"
        dir={isFa ? 'rtl' : 'ltr'}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10 bg-white/[0.02]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400">
              <Trash2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">
                {isFa ? 'مدیریت سطل اشغال و حافظه پیام‌های حذف‌شده' : 'Global Trash & Deleted Vault Manager'}
              </h2>
              <p className="text-[11px] text-gray-400 mt-0.5">
                {isFa
                  ? 'مشاهده، دسته‌بندی و پاکسازی پیام‌های حذف‌شده نگهداری‌شده در حافظه محلی'
                  : 'Inspect, categorize, and purge locally retained deleted messages across all chats'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void loadSummary()}
              className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-gray-300 transition-colors cursor-pointer"
              title={isFa ? 'بروزرسانی' : 'Refresh'}
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-gray-300 transition-colors cursor-pointer"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Storage & RAM Telemetry Bar */}
        <div className="grid grid-cols-3 gap-3 px-5 py-3 bg-white/[0.015] border-b border-white/10">
          <div className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-white/[0.03] border border-white/5">
            <Trash2 className="w-4 h-4 text-rose-400 shrink-0" />
            <div className="min-w-0">
              <div className="text-[10px] text-gray-400">{isFa ? 'کل پیام‌های حذف‌شده' : 'Deleted Messages'}</div>
              <div className="text-xs font-bold text-white">{summary?.totalDeletedCount ?? 0}</div>
            </div>
          </div>
          <div className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-white/[0.03] border border-white/5">
            <HardDrive className="w-4 h-4 text-cyan-400 shrink-0" />
            <div className="min-w-0">
              <div className="text-[10px] text-gray-400">{isFa ? 'فضای دیسک اشغال‌شده' : 'Disk Footprint'}</div>
              <div className="text-xs font-bold text-white">{formatBytes(summary?.estimatedDiskBytes ?? 0)}</div>
            </div>
          </div>
          <div className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-white/[0.03] border border-white/5">
            <Cpu className="w-4 h-4 text-amber-400 shrink-0" />
            <div className="min-w-0">
              <div className="text-[10px] text-gray-400">{isFa ? 'حافظه رم درگیر (تخمینی)' : 'Estimated RAM'}</div>
              <div className="text-xs font-bold text-white">{formatBytes(summary?.estimatedRamBytes ?? 0)}</div>
            </div>
          </div>
        </div>

        {/* Tabs & Search */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 border-b border-white/10">
          <div className="flex items-center gap-1.5 overflow-x-auto">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === tab.id
                    ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                    : 'bg-white/5 text-gray-400 hover:text-gray-200 border border-transparent'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
                <span className="px-1.5 py-0.5 rounded-md bg-black/30 text-[10px]">{tabCounts[tab.id]}</span>
              </button>
            ))}
          </div>

          <div className="relative w-48">
            <Search className="w-3.5 h-3.5 text-gray-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={isFa ? 'جستجو در چت‌ها...' : 'Search chats...'}
              className="w-full ps-8 pe-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-xs text-gray-100 placeholder:text-gray-500 focus:outline-none focus:border-rose-500/40"
            />
          </div>
        </div>

        {/* Toast */}
        {toast && (
          <div className="mx-5 mt-3 px-3 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{toast}</span>
          </div>
        )}

        {/* Chat List */}
        <div className="flex-1 overflow-y-auto p-5 space-y-2.5">
          {isLoading ? (
            <div className="py-12 text-center text-xs text-gray-400">
              {isFa ? 'در حال بارگذاری اطلاعات سطل اشغال...' : 'Loading trash vault...'}
            </div>
          ) : filteredChats.length === 0 ? (
            <div className="py-12 text-center text-xs text-gray-500">
              {isFa ? 'هیچ پیام حذف‌شده‌ای در این دسته‌بندی وجود ندارد.' : 'No deleted messages in this category.'}
            </div>
          ) : (
            filteredChats.map((chat) => {
              const isExpanded = expandedChatId === chat.chatId
              return (
                <div
                  key={chat.chatId}
                  className="rounded-xl bg-white/[0.03] border border-white/10 overflow-hidden"
                >
                  <div className="flex items-center justify-between px-4 py-3 gap-3">
                    <button
                      type="button"
                      onClick={() => setExpandedChatId(isExpanded ? null : chat.chatId)}
                      className="flex-1 min-w-0 text-start cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-white truncate">{chat.title}</span>
                        <span className="px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-300 text-[10px] font-semibold">
                          {chat.deletedCount} {isFa ? 'حذف‌شده' : 'deleted'}
                        </span>
                        <span className="text-[10px] text-gray-500">{formatBytes(chat.estimatedBytes)}</span>
                      </div>
                    </button>

                    <div className="flex items-center gap-2 shrink-0">
                      {onOpenChat && (
                        <button
                          type="button"
                          onClick={() => {
                            onOpenChat(chat.chatId)
                            onClose()
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-[11px] text-gray-300 cursor-pointer"
                        >
                          {isFa ? 'باز کردن چت' : 'Open'}
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={purgingChatId === chat.chatId}
                        onClick={() => void handlePurgeChat(chat.chatId)}
                        className="px-2.5 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/25 text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                      >
                        {purgingChatId === chat.chatId
                          ? isFa
                            ? 'در حال پاکسازی...'
                            : 'Purging...'
                          : isFa
                            ? 'پاکسازی چت'
                            : 'Purge Chat'}
                      </button>
                    </div>
                  </div>

                  {isExpanded && chat.deletedMessages.length > 0 && (
                    <div className="border-t border-white/5 bg-black/25 px-4 py-2.5 space-y-1.5 max-h-48 overflow-y-auto">
                      {chat.deletedMessages.map((m) => (
                        <div key={m.id} className="flex items-start justify-between gap-2 text-[11px] py-1 border-b border-white/5 last:border-0">
                          <div className="min-w-0 flex-1">
                            {m.senderName && <span className="text-cyan-400 font-semibold me-1.5">{m.senderName}:</span>}
                            <span className="text-gray-300 break-words">
                              {m.text || (m.mediaType ? `[${m.mediaType}]` : isFa ? '[پیام بدون متن]' : '[Empty message]')}
                            </span>
                          </div>
                          <span className="text-[10px] text-gray-500 shrink-0">
                            {new Date((m.deletedAt || m.date) * 1000).toLocaleDateString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )
            })
          )}
        </div>

        {/* Footer with Purge All */}
        <div className="flex items-center justify-between px-5 py-3.5 border-t border-white/10 bg-white/[0.02]">
          <div className="text-[11px] text-gray-400">
            {isFa
              ? 'پاکسازی باعث آزاد شدن فضای دیسک و رم پیام‌های حذف‌شده می‌شود.'
              : 'Purging permanently frees disk and RAM used by retained deleted messages.'}
          </div>

          {!confirmPurgeAll ? (
            <button
              type="button"
              disabled={!summary || (summary.totalDeletedCount === 0 && summary.totalEditedCount === 0)}
              onClick={() => setConfirmPurgeAll(true)}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold shadow-lg shadow-rose-600/20 transition-all cursor-pointer flex items-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{isFa ? 'پاکسازی کل (Purge All)' : 'Purge All'}</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-xs text-rose-300 flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5" />
                {isFa ? 'مطمئنید؟' : 'Confirm?'}
              </span>
              <button
                type="button"
                onClick={() => setConfirmPurgeAll(false)}
                className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs text-gray-300 cursor-pointer"
              >
                {isFa ? 'لغو' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={isPurgingAll}
                onClick={() => void handlePurgeAll()}
                className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-bold text-white cursor-pointer disabled:opacity-50"
              >
                {isPurgingAll ? (isFa ? 'در حال پاکسازی...' : 'Purging...') : isFa ? 'بله، همه را پاک کن' : 'Yes, Purge All'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
