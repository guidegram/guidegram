import React, { useCallback, useMemo, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import {
  Archive,
  ArrowUpRight,
  Check,
  CheckCheck,
  CheckSquare,
  Inbox,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { DialogItem, AccountInfo } from '../types/telegram'
import { Avatar } from './Avatar'
import { undoActionQueue } from '../utils/undoActionQueue'
import { isDialogMuted } from './ChatList'

interface UnifiedInboxProps {
  accounts: AccountInfo[]
  allDialogs: Record<string, DialogItem[]> // accountId -> dialogs
  onSelectAccountAndChat: (accountId: string, chatId: string) => void
  onDialogsMutated?: (
    accountId: string,
    updater: (dialogs: DialogItem[]) => DialogItem[]
  ) => void
}

const makeItemKey = (accountId: string, chatId: string): string =>
  `${accountId}::${chatId}`

export const UnifiedInbox: React.FC<UnifiedInboxProps> = ({
  accounts,
  allDialogs,
  onSelectAccountAndChat,
  onDialogsMutated,
}) => {
  const [accountFilter, setAccountFilter] = useState<string>('all')
  const [isSelectionMode, setIsSelectionMode] = useState(false)
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(() => new Set())
  const lastSelectedIdxRef = useRef<number | null>(null)
  const [localHiddenKeys, setLocalHiddenKeys] = useState<Set<string>>(() => new Set())
  const [localReadKeys, setLocalReadKeys] = useState<Set<string>>(() => new Set())

  const unreadItems = useMemo(() => {
    const items: { key: string; dialog: DialogItem; account: AccountInfo }[] = []
    accounts.forEach((acc) => {
      if (accountFilter !== 'all' && acc.id !== accountFilter) return
      const dialogs = allDialogs[acc.id] || []
      dialogs.forEach((d) => {
        const key = makeItemKey(acc.id, d.id)
        const isArchived = d.folderId === 1 || Boolean((d as any).archived)
        if (
          d.unreadCount > 0 &&
          !isArchived &&
          !localHiddenKeys.has(key) &&
          !localReadKeys.has(key)
        ) {
          items.push({ key, dialog: d, account: acc })
        }
      })
    })
    return items
  }, [accounts, allDialogs, accountFilter, localHiddenKeys, localReadKeys])

  const selectedItems = useMemo(
    () => unreadItems.filter((item) => selectedKeys.has(item.key)),
    [unreadItems, selectedKeys]
  )

  const handleToggleItemSelection = useCallback(
    (key: string, index: number, shiftKey: boolean) => {
      setIsSelectionMode(true)
      setSelectedKeys((prev) => {
        const next = new Set(prev)
        if (shiftKey && lastSelectedIdxRef.current !== null) {
          const start = Math.max(0, Math.min(lastSelectedIdxRef.current, index))
          const end = Math.min(
            unreadItems.length - 1,
            Math.max(lastSelectedIdxRef.current, index)
          )
          for (let i = start; i <= end; i++) {
            const item = unreadItems[i]
            if (item) next.add(item.key)
          }
        } else {
          if (next.has(key)) next.delete(key)
          else next.add(key)
        }
        return next
      })
      if (!shiftKey || lastSelectedIdxRef.current === null) {
        lastSelectedIdxRef.current = index
      }
    },
    [unreadItems]
  )

  const clearSelection = useCallback(() => {
    setIsSelectionMode(false)
    setSelectedKeys(new Set())
    lastSelectedIdxRef.current = null
  }, [])

  const selectAllVisible = useCallback(() => {
    setIsSelectionMode(true)
    setSelectedKeys(new Set(unreadItems.map((i) => i.key)))
  }, [unreadItems])

  const handleBulkMarkRead = useCallback(async () => {
    if (selectedItems.length === 0) return
    const snapshot = [...selectedItems]
    clearSelection()

    const keysByAccount = new Map<string, Set<string>>()
    setLocalReadKeys((prev) => {
      const next = new Set(prev)
      for (const item of snapshot) {
        next.add(item.key)
        if (!keysByAccount.has(item.account.id)) {
          keysByAccount.set(item.account.id, new Set())
        }
        keysByAccount.get(item.account.id)!.add(item.dialog.id)
      }
      return next
    })

    for (const [accId, chatSet] of keysByAccount.entries()) {
      onDialogsMutated?.(accId, (list) =>
        list.map((d) => (chatSet.has(d.id) ? { ...d, unreadCount: 0 } : d))
      )
    }

    await Promise.allSettled(
      snapshot.map(async ({ account, dialog }) => {
        dialog.unreadCount = 0
        await window.guidegram?.markAsRead?.(
          account.id,
          dialog.id,
          dialog.readInboxMaxId || 0
        )
      })
    )
  }, [selectedItems, clearSelection, onDialogsMutated])

  const handleBulkToggleMute = useCallback(async () => {
    if (selectedItems.length === 0) return
    const snapshot = [...selectedItems]
    const nextMuted = snapshot.some(({ dialog }) => !isDialogMuted(dialog))
    clearSelection()

    const chatsByAccount = new Map<string, Set<string>>()
    for (const item of snapshot) {
      if (!chatsByAccount.has(item.account.id)) {
        chatsByAccount.set(item.account.id, new Set())
      }
      chatsByAccount.get(item.account.id)!.add(item.dialog.id)
    }

    for (const [accId, chatSet] of chatsByAccount.entries()) {
      onDialogsMutated?.(accId, (list) =>
        list.map((d) => (chatSet.has(d.id) ? { ...d, isMuted: nextMuted } : d))
      )
    }

    await Promise.allSettled(
      snapshot.map(async ({ account, dialog }) => {
        dialog.isMuted = nextMuted
        await window.guidegram?.toggleChatNotifications?.(
          account.id,
          dialog.id,
          nextMuted
        )
      })
    )
  }, [selectedItems, clearSelection, onDialogsMutated])

  const handleBulkArchive = useCallback(() => {
    if (selectedItems.length === 0) return
    const snapshot = selectedItems.map((item) => ({
      ...item,
      prevFolderId: item.dialog.folderId ?? 0,
    }))
    clearSelection()

    const byAccount = new Map<string, typeof snapshot>()
    setLocalHiddenKeys((prev) => {
      const next = new Set(prev)
      for (const item of snapshot) {
        next.add(item.key)
        if (!byAccount.has(item.account.id)) {
          byAccount.set(item.account.id, [])
        }
        byAccount.get(item.account.id)!.push(item)
      }
      return next
    })

    for (const [accId, items] of byAccount.entries()) {
      const idSet = new Set(items.map((i) => i.dialog.id))
      onDialogsMutated?.(accId, (list) =>
        list.map((d) =>
          idSet.has(d.id)
            ? ({ ...d, folderId: 1, archived: true } as DialogItem)
            : d
        )
      )
    }

    undoActionQueue.enqueue({
      kind: 'archive',
      accountId: byAccount.size === 1 ? Array.from(byAccount.keys())[0] : undefined,
      label: `Archived ${snapshot.length} unread chat${snapshot.length > 1 ? 's' : ''}`,
      detail: `${byAccount.size} account${byAccount.size > 1 ? 's' : ''}`,
      onCommit: async () => {
        await Promise.allSettled(
          Array.from(byAccount.entries()).map(async ([accId, items]) => {
            await window.guidegram?.foldersEditPeerFoldersRaw?.(accId, {
              folderPeers: items.map((i) => ({ peer: i.dialog.id, folderId: 1 })),
            })
          })
        )
      },
      onRollback: () => {
        setLocalHiddenKeys((prev) => {
          const next = new Set(prev)
          for (const item of snapshot) next.delete(item.key)
          return next
        })
        for (const [accId, items] of byAccount.entries()) {
          const prevMap = new Map(items.map((i) => [i.dialog.id, i.prevFolderId]))
          onDialogsMutated?.(accId, (list) =>
            list.map((d) =>
              prevMap.has(d.id)
                ? ({
                    ...d,
                    folderId: prevMap.get(d.id),
                    archived: prevMap.get(d.id) === 1,
                  } as DialogItem)
                : d
            )
          )
        }
      },
    })
  }, [selectedItems, clearSelection, onDialogsMutated])

  const handleBulkDelete = useCallback(() => {
    if (selectedItems.length === 0) return
    const snapshot = selectedItems.map((item) => ({
      ...item,
      dialogCopy: { ...item.dialog },
    }))
    clearSelection()

    const byAccount = new Map<string, typeof snapshot>()
    setLocalHiddenKeys((prev) => {
      const next = new Set(prev)
      for (const item of snapshot) {
        next.add(item.key)
        if (!byAccount.has(item.account.id)) {
          byAccount.set(item.account.id, [])
        }
        byAccount.get(item.account.id)!.push(item)
      }
      return next
    })

    for (const [accId, items] of byAccount.entries()) {
      const idSet = new Set(items.map((i) => i.dialog.id))
      onDialogsMutated?.(accId, (list) => list.filter((d) => !idSet.has(d.id)))
    }

    undoActionQueue.enqueue({
      kind: 'delete_chat',
      accountId: byAccount.size === 1 ? Array.from(byAccount.keys())[0] : undefined,
      label: `Deleted ${snapshot.length} chat${snapshot.length > 1 ? 's' : ''}`,
      detail: `${byAccount.size} account${byAccount.size > 1 ? 's' : ''}`,
      onCommit: async () => {
        await Promise.allSettled(
          snapshot.map(async ({ account, dialogCopy }) => {
            if (dialogCopy.isChannel || dialogCopy.isGroup) {
              await window.guidegram?.leaveChat?.(account.id, dialogCopy.id)
            } else if (window.guidegram?.deleteChatHistory) {
              await window.guidegram.deleteChatHistory(account.id, dialogCopy.id, true)
            } else {
              await window.guidegram?.leaveChat?.(account.id, dialogCopy.id)
            }
          })
        )
      },
      onRollback: () => {
        setLocalHiddenKeys((prev) => {
          const next = new Set(prev)
          for (const item of snapshot) next.delete(item.key)
          return next
        })
        for (const [accId, items] of byAccount.entries()) {
          onDialogsMutated?.(accId, (list) => {
            const existing = new Set(list.map((d) => d.id))
            const restored = items
              .map((i) => i.dialogCopy)
              .filter((d) => !existing.has(d.id))
            return [...restored, ...list]
          })
        }
      },
    })
  }, [selectedItems, clearSelection, onDialogsMutated])

  return (
    <div className="flex-1 bg-dark-900 flex flex-col h-full overflow-hidden select-none titlebar-no-drag relative">
      {/* Header */}
      <div className="h-14 bg-dark-850 border-b border-white/5 px-6 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-primary-600/20 text-primary-400 flex items-center justify-center border border-primary-500/20 shrink-0">
            <Inbox className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-gray-100">Unified Inbox</div>
            <div className="text-[10px] text-gray-400 truncate">
              Viewing unread messages across all {accounts.length} active accounts
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              if (isSelectionMode) clearSelection()
              else setIsSelectionMode(true)
            }}
            aria-pressed={isSelectionMode}
            className={`px-2.5 py-1 rounded-xl text-xs font-semibold border flex items-center gap-1.5 transition-colors cursor-pointer ${
              isSelectionMode
                ? 'bg-primary-500/20 text-primary-300 border-primary-400/40'
                : 'bg-white/5 text-gray-300 border-white/10 hover:bg-white/10'
            }`}
          >
            <CheckSquare className="w-3.5 h-3.5" />
            <span>{isSelectionMode ? 'Done' : 'Bulk Triage'}</span>
          </button>

          <div className="text-xs font-semibold px-2.5 py-1 bg-accent-rose/10 text-accent-rose border border-accent-rose/20 rounded-xl flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-accent-rose animate-pulse" />
            <span>{unreadItems.length} Unread Chats</span>
          </div>
        </div>
      </div>

      {/* Account Filter Strip */}
      {accounts.length > 1 && (
        <div className="px-6 py-2 bg-dark-900/90 border-b border-white/5 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
          <button
            type="button"
            onClick={() => setAccountFilter('all')}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
              accountFilter === 'all'
                ? 'bg-primary-500/20 text-primary-300 border border-primary-500/30'
                : 'bg-white/5 text-gray-400 hover:text-gray-200 border border-transparent'
            }`}
          >
            All Accounts
          </button>
          {accounts.map((acc) => (
            <button
              key={acc.id}
              type="button"
              onClick={() => setAccountFilter(acc.id)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                accountFilter === acc.id
                  ? 'bg-primary-500/20 text-primary-300 border border-primary-500/30'
                  : 'bg-white/5 text-gray-400 hover:text-gray-200 border border-transparent'
              }`}
            >
              {acc.firstName} ({acc.phone})
            </button>
          ))}
        </div>
      )}

      {/* Unread Feed */}
      <div className="flex-1 overflow-y-auto p-6 max-w-4xl mx-auto w-full space-y-2.5 pb-24">
        <AnimatePresence mode="wait">
          {unreadItems.length === 0 ? (
            <motion.div
              key="empty"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ type: 'spring', damping: 25, stiffness: 350 }}
              className="flex flex-col items-center justify-center h-80 text-gray-500 gap-3"
            >
              <motion.div
                animate={{ y: [0, -8, 0] }}
                transition={{ repeat: Infinity, duration: 2.4, ease: 'easeInOut' }}
                className="w-16 h-16 rounded-3xl bg-dark-800 flex items-center justify-center text-accent-emerald shadow-glow border border-accent-emerald/20"
              >
                <CheckCheck className="w-8 h-8" />
              </motion.div>
              <div className="text-sm font-semibold text-gray-300">All caught up!</div>
              <div className="text-xs text-gray-500">
                No unread messages across any of your accounts.
              </div>
            </motion.div>
          ) : (
            <div className="space-y-2">
              {unreadItems.map(({ key, dialog, account }, idx) => {
                const isSelected = selectedKeys.has(key)
                return (
                  <motion.div
                    key={key}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      delay: Math.min(idx * 0.03, 0.3),
                      type: 'spring',
                      damping: 24,
                      stiffness: 350,
                    }}
                    whileHover={{ scale: 1.012, x: 3 }}
                    whileTap={{ scale: 0.985 }}
                    onClick={(e) => {
                      if (isSelectionMode || e.shiftKey) {
                        e.preventDefault()
                        handleToggleItemSelection(key, idx, e.shiftKey)
                      } else {
                        onSelectAccountAndChat(account.id, dialog.id)
                      }
                    }}
                    className={`p-4 border rounded-2xl cursor-pointer transition-colors flex items-center justify-between group shadow-sm ${
                      isSelected
                        ? 'bg-primary-500/15 border-primary-500/40'
                        : 'bg-dark-800/80 hover:bg-dark-750 border-white/5 hover:border-primary-500/30'
                    }`}
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      {isSelectionMode && (
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={isSelected}
                          aria-label={`Select ${dialog.title}`}
                          onClick={(e) => {
                            e.stopPropagation()
                            handleToggleItemSelection(key, idx, e.shiftKey)
                          }}
                          className="w-7 h-7 flex items-center justify-center shrink-0 cursor-pointer"
                        >
                          <span
                            className={`w-5 h-5 rounded-md border flex items-center justify-center transition-colors ${
                              isSelected
                                ? 'bg-primary-500 border-primary-400 text-white'
                                : 'bg-dark-900 border-white/25 text-transparent hover:border-primary-400/60'
                            }`}
                          >
                            <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                          </span>
                        </button>
                      )}

                      <Avatar
                        accountId={account.id}
                        peerId={dialog.id}
                        title={dialog.title}
                        initials={dialog.avatarInitials}
                        avatarUrl={dialog.avatarUrl}
                        size="md"
                        isChannel={dialog.isChannel}
                        isForum={dialog.isForum}
                      />

                      <div className="min-w-0">
                        <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                          <span className="text-xs font-bold text-gray-100 group-hover:text-primary-300 transition-colors truncate">
                            {dialog.title}
                          </span>
                          {/* Account Badge Indicator */}
                          <span className="text-[10px] font-semibold px-2 py-0.2 bg-dark-700 text-gray-300 rounded-full border border-white/5">
                            {account.firstName} ({account.phone})
                          </span>
                        </div>

                        <div className="text-xs text-gray-400 line-clamp-1 max-w-md">
                          {dialog.lastMessageText || 'New messages'}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span className="bg-primary-600 text-white text-[11px] font-bold px-2 py-0.5 rounded-full shadow-glow">
                        {dialog.unreadCount}
                      </span>
                      <ArrowUpRight className="w-4 h-4 text-gray-500 group-hover:text-primary-400 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
                    </div>
                  </motion.div>
                )
              })}
            </div>
          )}
        </AnimatePresence>
      </div>

      {/* L3: Cross-Account Bulk Triage Floating Bar */}
      <AnimatePresence>
        {(isSelectionMode || selectedItems.length > 0) && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            transition={{ type: 'spring', damping: 26, stiffness: 360 }}
            role="toolbar"
            aria-label="Cross-account bulk triage"
            className="absolute bottom-5 left-1/2 -translate-x-1/2 z-30 w-[calc(100%-2rem)] max-w-2xl rounded-2xl bg-dark-900/95 backdrop-blur-xl border border-primary-500/35 shadow-2xl px-4 py-2.5 flex items-center justify-between gap-3 flex-wrap"
          >
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-primary-300">
                {selectedItems.length} selected
              </span>
              <button
                type="button"
                onClick={selectAllVisible}
                className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-[11px] text-gray-300 font-semibold cursor-pointer"
              >
                Select All
              </button>
              <button
                type="button"
                onClick={clearSelection}
                className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-[11px] text-gray-400 hover:text-white font-semibold cursor-pointer"
              >
                Cancel
              </button>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                disabled={selectedItems.length === 0}
                onClick={() => void handleBulkMarkRead()}
                className="px-3 py-1.5 rounded-xl bg-accent-cyan/15 hover:bg-accent-cyan/25 disabled:opacity-40 text-accent-cyan text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>Mark Read</span>
              </button>
              <button
                type="button"
                disabled={selectedItems.length === 0}
                onClick={() => void handleBulkToggleMute()}
                className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 disabled:opacity-40 text-gray-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                {selectedItems.some((i) => !isDialogMuted(i.dialog)) ? (
                  <>
                    <VolumeX className="w-3.5 h-3.5" />
                    <span>Mute</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Unmute</span>
                  </>
                )}
              </button>
              <button
                type="button"
                disabled={selectedItems.length === 0}
                onClick={handleBulkArchive}
                className="px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 disabled:opacity-40 text-amber-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Archive className="w-3.5 h-3.5" />
                <span>Archive</span>
              </button>
              <button
                type="button"
                disabled={selectedItems.length === 0}
                onClick={handleBulkDelete}
                className="px-3 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 disabled:opacity-40 text-rose-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete</span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
export default UnifiedInbox
