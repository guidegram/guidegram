import React, { useMemo, useState } from 'react'
import {
  X,
  Search,
  Crown,
  ShieldCheck,
  Bot,
  Megaphone,
  Users,
  Copy,
  Check,
  ExternalLink,
  Layers,
  Sparkles,
} from 'lucide-react'
import { motion, AnimatePresence } from 'motion/react'
import { AccountInfo, DialogItem } from '../types/telegram'
import { Avatar } from './Avatar'
import { useI18n } from '../i18n'

interface OwnedAssetsModalProps {
  isOpen: boolean
  onClose: () => void
  accounts: AccountInfo[]
  activeAccountId: string | null
  dialogsByAccount: Record<string, DialogItem[]>
  onSelectChat: (accountId: string, chatId: string) => void
}

type AssetCategory = 'all' | 'channels' | 'groups' | 'bots'
type RoleFilter = 'all' | 'owner' | 'admin'
type AccountScope = 'active' | 'all'

interface AssetEntry {
  dialog: DialogItem
  account: AccountInfo | undefined
  kind: 'channel' | 'group' | 'bot'
  role: 'owner' | 'admin' | 'bot'
}

export const OwnedAssetsModal: React.FC<OwnedAssetsModalProps> = ({
  isOpen,
  onClose,
  accounts,
  activeAccountId,
  dialogsByAccount,
  onSelectChat,
}) => {
  const { isRTL, formatNumber } = useI18n()
  const [category, setCategory] = useState<AssetCategory>('all')
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all')
  const [accountScope, setAccountScope] = useState<AccountScope>('active')
  const [searchQuery, setSearchQuery] = useState('')
  const [copiedId, setCopiedId] = useState<string | null>(null)

  const accountMap = useMemo(() => {
    const map = new Map<string, AccountInfo>()
    for (const acc of accounts) {
      map.set(acc.id, acc)
    }
    return map
  }, [accounts])

  const allAssets = useMemo<AssetEntry[]>(() => {
    const targetAccountIds =
      accountScope === 'active' && activeAccountId
        ? [activeAccountId]
        : Object.keys(dialogsByAccount)

    const items: AssetEntry[] = []
    for (const accId of targetAccountIds) {
      const dialogs = dialogsByAccount[accId] || []
      const acc = accountMap.get(accId)
      for (const d of dialogs) {
        if (d.isBot) {
          items.push({ dialog: d, account: acc, kind: 'bot', role: 'bot' })
          continue
        }
        if (d.isCreator || d.isAdmin) {
          const kind = d.isGroup ? 'group' : d.isChannel ? 'channel' : null
          if (!kind) continue
          items.push({
            dialog: d,
            account: acc,
            kind,
            role: d.isCreator ? 'owner' : 'admin',
          })
        }
      }
    }

    const roleWeight: Record<AssetEntry['role'], number> = {
      owner: 0,
      admin: 1,
      bot: 2,
    }
    items.sort((a, b) => {
      const rw = roleWeight[a.role] - roleWeight[b.role]
      if (rw !== 0) return rw
      return a.dialog.title.localeCompare(b.dialog.title)
    })
    return items
  }, [accountScope, activeAccountId, dialogsByAccount, accountMap])

  const stats = useMemo(() => {
    let owners = 0
    let admins = 0
    let channels = 0
    let groups = 0
    let bots = 0
    for (const item of allAssets) {
      if (item.role === 'owner') owners++
      else if (item.role === 'admin') admins++
      if (item.kind === 'channel') channels++
      else if (item.kind === 'group') groups++
      else if (item.kind === 'bot') bots++
    }
    return {
      total: allAssets.length,
      owners,
      admins,
      channels,
      groups,
      bots,
    }
  }, [allAssets])

  const filteredAssets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return allAssets.filter((item) => {
      if (category === 'channels' && item.kind !== 'channel') return false
      if (category === 'groups' && item.kind !== 'group') return false
      if (category === 'bots' && item.kind !== 'bot') return false

      if (roleFilter === 'owner' && item.role !== 'owner') return false
      if (roleFilter === 'admin' && item.role !== 'admin') return false

      if (q) {
        const titleMatch = item.dialog.title.toLowerCase().includes(q)
        const userMatch = (item.dialog.username || '').toLowerCase().includes(q)
        if (!titleMatch && !userMatch) return false
      }
      return true
    })
  }, [allAssets, category, roleFilter, searchQuery])

  const handleCopyUsername = (e: React.MouseEvent, username: string, key: string) => {
    e.stopPropagation()
    navigator.clipboard?.writeText(`@${username}`)
    setCopiedId(key)
    setTimeout(() => setCopiedId((prev) => (prev === key ? null : prev)), 1600)
  }

  if (!isOpen) return null

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-md">
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 12 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
          dir={isRTL ? 'rtl' : 'ltr'}
          className="w-full max-w-3xl max-h-[86vh] flex flex-col rounded-2xl bg-[#131722]/95 border border-white/10 shadow-2xl overflow-hidden text-gray-100"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-white/10 bg-gradient-to-r from-amber-500/10 via-sky-500/5 to-purple-500/10">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center text-amber-300 shadow-inner">
                <Layers className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-white flex items-center gap-2">
                  <span>{isRTL ? 'دارایی‌ها و مدیریت‌های من' : 'My Owned & Admin Assets'}</span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-400/25 font-semibold">
                    {formatNumber(stats.total)}
                  </span>
                </h2>
                <p className="text-[11px] text-gray-400 mt-0.5">
                  {isRTL
                    ? 'تمام کانال‌ها و گروه‌هایی که مالک یا ادمین هستید به همراه ربات‌ها در یک نما'
                    : 'All channels & groups you own or admin, plus your bots in one place'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {accounts.length > 1 && (
                <div className="flex items-center rounded-xl bg-white/5 p-0.5 border border-white/10 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setAccountScope('active')}
                    className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                      accountScope === 'active'
                        ? 'bg-sky-500/25 text-sky-200 font-semibold'
                        : 'text-gray-400 hover:text-white'
                    }`}
                  >
                    {isRTL ? 'اکانت فعلی' : 'Active'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setAccountScope('all')}
                    className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                      accountScope === 'all'
                        ? 'bg-sky-500/25 text-sky-200 font-semibold'
                        : 'text-gray-400 hover:text-white'
                    }`}
                  >
                    {isRTL ? 'همه اکانت‌ها' : 'All Accounts'}
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-xl hover:bg-white/10 text-gray-400 hover:text-white transition-colors cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Stats Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 px-5 py-3 border-b border-white/5 bg-white/[0.02]">
            <div className="rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2 flex items-center justify-between">
              <div>
                <div className="text-[10px] text-gray-400">{isRTL ? 'مالک (Owner)' : 'Owner'}</div>
                <div className="text-base font-bold text-amber-300">{formatNumber(stats.owners)}</div>
              </div>
              <Crown className="w-4 h-4 text-amber-400/80" />
            </div>
            <div className="rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2 flex items-center justify-between">
              <div>
                <div className="text-[10px] text-gray-400">{isRTL ? 'ادمین (Admin)' : 'Admin'}</div>
                <div className="text-base font-bold text-sky-300">{formatNumber(stats.admins)}</div>
              </div>
              <ShieldCheck className="w-4 h-4 text-sky-400/80" />
            </div>
            <div className="rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2 flex items-center justify-between">
              <div>
                <div className="text-[10px] text-gray-400">{isRTL ? 'کانال و گروه' : 'Channels & Groups'}</div>
                <div className="text-base font-bold text-emerald-300">
                  {formatNumber(stats.channels + stats.groups)}
                </div>
              </div>
              <Megaphone className="w-4 h-4 text-emerald-400/80" />
            </div>
            <div className="rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2 flex items-center justify-between">
              <div>
                <div className="text-[10px] text-gray-400">{isRTL ? 'ربات‌ها' : 'Bots'}</div>
                <div className="text-base font-bold text-purple-300">{formatNumber(stats.bots)}</div>
              </div>
              <Bot className="w-4 h-4 text-purple-400/80" />
            </div>
          </div>

          {/* Filter & Search Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 px-5 py-3 border-b border-white/10">
            <div className="flex items-center gap-1 rounded-xl bg-white/5 p-1 border border-white/10 text-xs">
              {(
                [
                  { id: 'all', label: isRTL ? 'همه' : 'All', count: stats.total },
                  { id: 'channels', label: isRTL ? 'کانال‌ها' : 'Channels', count: stats.channels },
                  { id: 'groups', label: isRTL ? 'گروه‌ها' : 'Groups', count: stats.groups },
                  { id: 'bots', label: isRTL ? 'ربات‌ها' : 'Bots', count: stats.bots },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCategory(tab.id)}
                  className={`px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer ${
                    category === tab.id
                      ? 'bg-white/15 text-white font-semibold shadow-sm'
                      : 'text-gray-400 hover:text-white'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className="text-[10px] opacity-70">({formatNumber(tab.count)})</span>
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 flex-1 min-w-[200px] justify-end">
              {category !== 'bots' && (
                <select
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value as RoleFilter)}
                  className="bg-white/5 border border-white/10 rounded-xl px-2.5 py-1.5 text-xs text-gray-200 focus:outline-none focus:border-sky-400/50 cursor-pointer"
                >
                  <option value="all" className="bg-[#131722]">
                    {isRTL ? 'همه نقش‌ها' : 'All Roles'}
                  </option>
                  <option value="owner" className="bg-[#131722]">
                    {isRTL ? 'فقط مالک (Owner)' : 'Owner Only'}
                  </option>
                  <option value="admin" className="bg-[#131722]">
                    {isRTL ? 'فقط ادمین (Admin)' : 'Admin Only'}
                  </option>
                </select>
              )}

              <div className="relative flex-1 max-w-[240px]">
                <Search
                  className={`w-3.5 h-3.5 text-gray-400 absolute top-1/2 -translate-y-1/2 ${
                    isRTL ? 'right-3' : 'left-3'
                  }`}
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={isRTL ? 'جستجو نام یا یوزرنیم...' : 'Search name or @username...'}
                  className={`w-full bg-white/5 border border-white/10 rounded-xl py-1.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-sky-400/50 ${
                    isRTL ? 'pr-8 pl-3' : 'pl-8 pr-3'
                  }`}
                />
              </div>
            </div>
          </div>

          {/* List */}
          <div className="flex-1 overflow-y-auto p-4 space-y-2">
            {filteredAssets.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-14 text-center text-gray-400">
                <Sparkles className="w-8 h-8 text-gray-500 mb-2 opacity-60" />
                <p className="text-sm font-medium text-gray-300">
                  {isRTL ? 'موردی با این فیلتر پیدا نشد' : 'No matching assets found'}
                </p>
                <p className="text-xs text-gray-500 mt-1">
                  {isRTL
                    ? 'فیلترها را تغییر دهید یا جستجو را پاک کنید'
                    : 'Try adjusting your filters or search query'}
                </p>
              </div>
            ) : (
              filteredAssets.map((item) => {
                const { dialog, account, kind, role } = item
                const itemKey = `${dialog.accountId}:${dialog.id}`
                return (
                  <div
                    key={itemKey}
                    onClick={() => {
                      onSelectChat(dialog.accountId, dialog.id)
                      onClose()
                    }}
                    className="group flex items-center justify-between gap-3 p-3 rounded-xl bg-white/[0.03] hover:bg-white/[0.08] border border-white/5 hover:border-white/15 transition-all cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar
                        peerId={dialog.id}
                        accountId={dialog.accountId}
                        title={dialog.title}
                        initials={dialog.avatarInitials}
                        avatarUrl={dialog.avatarUrl}
                        isChannel={dialog.isChannel}
                        isForum={dialog.isForum}
                        size="md"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-white truncate">
                            {dialog.title}
                          </span>
                          {dialog.isForum && (
                            <span className="text-[9px] px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-400/25 font-medium">
                              Forum
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 text-[11px] text-gray-400 mt-0.5">
                          {dialog.username && (
                            <span className="text-sky-400/90 truncate">@{dialog.username}</span>
                          )}
                          {accountScope === 'all' && account && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/5 text-gray-300 truncate">
                              {account.firstName}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {/* Kind badge */}
                      <span className="hidden sm:inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-lg bg-white/5 text-gray-300 border border-white/10">
                        {kind === 'channel' && <Megaphone className="w-3 h-3 text-emerald-400" />}
                        {kind === 'group' && <Users className="w-3 h-3 text-sky-400" />}
                        {kind === 'bot' && <Bot className="w-3 h-3 text-purple-400" />}
                        <span>
                          {kind === 'channel'
                            ? isRTL
                              ? 'کانال'
                              : 'Channel'
                            : kind === 'group'
                              ? isRTL
                                ? 'گروه'
                                : 'Group'
                              : isRTL
                                ? 'ربات'
                                : 'Bot'}
                        </span>
                      </span>

                      {/* Role badge */}
                      {role === 'owner' && (
                        <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-lg bg-amber-500/15 text-amber-300 border border-amber-400/30 font-semibold">
                          <Crown className="w-3 h-3" />
                          <span>{isRTL ? 'مالک' : 'Owner'}</span>
                        </span>
                      )}
                      {role === 'admin' && (
                        <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-lg bg-sky-500/15 text-sky-300 border border-sky-400/30 font-semibold">
                          <ShieldCheck className="w-3 h-3" />
                          <span>{isRTL ? 'ادمین' : 'Admin'}</span>
                        </span>
                      )}
                      {role === 'bot' && (
                        <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-lg bg-purple-500/15 text-purple-300 border border-purple-400/30 font-semibold">
                          <Bot className="w-3 h-3" />
                          <span>{isRTL ? 'ربات' : 'Bot'}</span>
                        </span>
                      )}

                      {dialog.username && (
                        <button
                          type="button"
                          onClick={(e) => handleCopyUsername(e, dialog.username!, itemKey)}
                          className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-gray-400 hover:text-white transition-colors cursor-pointer"
                          title={isRTL ? 'کپی یوزرنیم' : 'Copy @username'}
                        >
                          {copiedId === itemKey ? (
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      )}

                      <ExternalLink className="w-3.5 h-3.5 text-gray-500 group-hover:text-white transition-colors" />
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  )
}
