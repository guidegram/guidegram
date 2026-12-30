import React, { useEffect, useState, useCallback, useMemo, useRef } from 'react'
import { useModalStack } from '../utils/modalStack'
import type { CloudFolderItem } from '../types/telegram'
import {
  X,
  Compass,
  Sparkles,
  ThumbsUp,
  ThumbsDown,
  Languages,
  EyeOff,
  CheckCheck,
  RefreshCw,
  SlidersHorizontal,
  Maximize2,
  Minimize2,
  Loader2,
  Tag,
  ExternalLink,
  Folder,
} from 'lucide-react'

interface FeedModalProps {
  isOpen: boolean
  accountId: string
  onClose: () => void
  isRtl?: boolean
  standalone?: boolean
}

function extractPeerChannelId(item: any): string {
  const raw =
    item?.peerId?.channelId ??
    item?.peerId?.channel_id ??
    item?.chatId ??
    item?.channelId ??
    item?.peer?.channelId ??
    ''
  if (!raw) return ''
  return String(raw).replace(/^-100/, '').trim()
}

function matchesFolderFilter(item: any, folder: CloudFolderItem | undefined): boolean {
  if (!folder) return true
  const rawChan = extractPeerChannelId(item)
  if (!rawChan) return true
  const candidates = new Set([rawChan, `-100${rawChan}`])
  if (folder.excludePeerIds.some((id) => candidates.has(String(id)))) {
    return false
  }
  if (folder.includePeerIds.length > 0) {
    return folder.includePeerIds.some((id) => candidates.has(String(id)))
  }
  return true
}

export const FeedModal: React.FC<FeedModalProps> = ({
  isOpen,
  accountId,
  onClose,
  isRtl = true,
  standalone = false,
}) => {
  const [activeTab, setActiveTab] = useState<'feed' | 'foryou' | 'hidden' | 'settings'>('foryou')
  const [loading, setLoading] = useState(false)
  const [feedItems, setFeedItems] = useState<any[]>([])
  const [forYouItems, setForYouItems] = useState<any[]>([])
  const [sponsored, setSponsored] = useState<any[]>([])
  const [hiddenChannels, setHiddenChannels] = useState<any[]>([])
  const [categories, setCategories] = useState<any[]>([])
  const [selectedCategories, setSelectedCategories] = useState<number[]>([])
  const [feedSettings, setFeedSettings] = useState<any>(null)
  const [expandedView, setExpandedView] = useState(false)
  const [query, setQuery] = useState('')
  const [cloudFolders, setCloudFolders] = useState<CloudFolderItem[]>([])
  const [selectedFolderId, setSelectedFolderId] = useState<number>(0)
  const [translateLang, setTranslateLang] = useState('fa')
  const [autoTranslate, setAutoTranslate] = useState<boolean>(() => {
    try {
      return localStorage.getItem('guidegram_feed_auto_translate') === 'true'
    } catch {
      return false
    }
  })
  const [translatedMap, setTranslatedMap] = useState<Record<string, string>>({})
  const [statusMsg, setStatusMsg] = useState<string | null>(null)
  const translatedInFlightRef = useRef<Set<string>>(new Set())

  useModalStack(isOpen && !standalone, onClose)

  const api = typeof window !== 'undefined' ? (window as any).guidegram : undefined

  const loadCloudFolders = useCallback(async () => {
    if (!api?.getCloudFolders || !accountId) return
    try {
      const folders = await api.getCloudFolders(accountId)
      if (Array.isArray(folders)) {
        setCloudFolders(folders.filter((f: CloudFolderItem) => f && f.id > 0))
      }
    } catch {
      // Keep graceful empty folder list if offline
    }
  }, [accountId, api])

  const loadTab = useCallback(
    async (tab: 'feed' | 'foryou' | 'hidden' | 'settings', refresh = false) => {
      if (!api || !accountId) return
      setLoading(true)
      setStatusMsg(null)
      try {
        if (tab === 'feed') {
          const [res, sp] = await Promise.all([
            api.feedGetFeedRaw?.(accountId, {
              limit: 30,
              offsetToMaxRead: true,
              filterId: selectedFolderId,
            }),
            api.feedGetSponsoredMessagesRaw?.(accountId, false),
          ])
          setFeedItems(Array.isArray(res?.messages) ? res.messages : Array.isArray(res) ? res : [])
          setSponsored(Array.isArray(sp?.messages) ? sp.messages : [])
          await api.feedSetSelectedTabRaw?.(accountId, true)
        } else if (tab === 'foryou') {
          const [res, sp] = await Promise.all([
            api.feedGetForYouRaw?.(accountId, {
              refresh,
              query: query.trim() || undefined,
              limit: 30,
            }),
            api.feedGetSponsoredMessagesRaw?.(accountId, true),
          ])
          setForYouItems(Array.isArray(res?.messages) ? res.messages : Array.isArray(res) ? res : [])
          setSponsored(Array.isArray(sp?.messages) ? sp.messages : [])
          await api.feedSetSelectedTabRaw?.(accountId, false)
        } else if (tab === 'hidden') {
          const res = await api.feedGetHiddenChannelsRaw?.(accountId, { limit: 50 })
          setHiddenChannels(Array.isArray(res?.chats) ? res.chats : Array.isArray(res) ? res : [])
        } else if (tab === 'settings') {
          const [settingsRes, catRes] = await Promise.all([
            api.feedGetSettingsRaw?.(accountId),
            api.feedGetInterestCategoriesRaw?.(accountId, 0),
          ])
          setFeedSettings(settingsRes || null)
          if (settingsRes?.expandedView !== undefined) setExpandedView(Boolean(settingsRes.expandedView))
          if (settingsRes?.translateToLang) setTranslateLang(settingsRes.translateToLang)
          const cats = Array.isArray(catRes?.categories) ? catRes.categories : []
          setCategories(cats)
          setSelectedCategories(cats.filter((c: any) => c.selected).map((c: any) => Number(c.id)))
        }
      } catch (err: any) {
        setStatusMsg(err?.message || 'Error loading feed')
      } finally {
        setLoading(false)
      }
    },
    [accountId, api, query, selectedFolderId]
  )

  useEffect(() => {
    if (isOpen && accountId) {
      void loadCloudFolders()
    }
  }, [isOpen, accountId, loadCloudFolders])

  useEffect(() => {
    if (isOpen && accountId) {
      void loadTab(activeTab)
    }
  }, [isOpen, accountId, activeTab, loadTab])

  const activeFolder = useMemo(
    () => cloudFolders.find((f) => f.id === selectedFolderId),
    [cloudFolders, selectedFolderId]
  )

  const currentItems = useMemo(() => {
    const base = activeTab === 'feed' ? feedItems : forYouItems
    if (selectedFolderId > 0 && activeFolder) {
      return base.filter((item) => matchesFolderFilter(item, activeFolder))
    }
    return base
  }, [activeTab, feedItems, forYouItems, selectedFolderId, activeFolder])

  const handleTranslate = useCallback(
    async (item: any) => {
      const msgId = Number(item?.id || 0)
      if (!msgId || !api?.feedTranslatePostsRaw || !accountId) return
      const key = String(msgId)
      if (translatedInFlightRef.current.has(key)) return
      translatedInFlightRef.current.add(key)
      try {
        const res = await api.feedTranslatePostsRaw(
          accountId,
          [{ _: 'inputFeedPost', peer: item.peerId, msgId }],
          translateLang || 'fa'
        )
        const text = res?.result?.[0]?.text || res?.text
        if (text) {
          setTranslatedMap((prev) => ({ ...prev, [key]: text }))
        }
      } catch {
        // Ignore single-post translate failure in auto-translate batch
      } finally {
        translatedInFlightRef.current.delete(key)
      }
    },
    [accountId, api, translateLang]
  )

  useEffect(() => {
    if (!isOpen || !autoTranslate || (activeTab !== 'feed' && activeTab !== 'foryou')) return
    for (const item of currentItems) {
      const msgId = Number(item?.id || 0)
      if (!msgId) continue
      const key = String(msgId)
      if (!translatedMap[key] && (item?.message || item?.text)) {
        void handleTranslate(item)
      }
    }
  }, [isOpen, autoTranslate, activeTab, currentItems, translatedMap, handleTranslate])

  if (!isOpen) return null

  const handleLike = async (item: any) => {
    const peerId = extractPeerChannelId(item) || String(item?.peerId?.userId || '')
    const msgId = Number(item?.id || 0)
    if (!peerId || !msgId) return
    await api?.feedLikePostRaw?.(accountId, peerId, msgId)
    await api?.messagesReportFeedEventsRaw?.(accountId, [
      { _: 'inputFeedEvent', peer: item.peerId, msgId, event: 'like' },
    ])
    setStatusMsg(isRtl ? 'پسند ثبت شد' : 'Post liked')
  }

  const handleDislike = async (item: any) => {
    const peerId = extractPeerChannelId(item) || String(item?.peerId?.userId || '')
    const msgId = Number(item?.id || 0)
    if (!peerId || !msgId) return
    await api?.feedDislikePostRaw?.(accountId, peerId, msgId)
    await api?.messagesReportFeedEventsRaw?.(accountId, [
      { _: 'inputFeedEvent', peer: item.peerId, msgId, event: 'dislike' },
    ])
    setStatusMsg(isRtl ? 'عدم علاقه ثبت شد' : 'Post disliked')
  }

  const handleHideChannel = async (channelId: string, hidden: boolean) => {
    if (!channelId) return
    await api?.feedSetChannelHiddenRaw?.(accountId, channelId, hidden)
    setStatusMsg(
      hidden
        ? isRtl
          ? 'کانال از فید مخفی شد'
          : 'Channel hidden from feed'
        : isRtl
        ? 'کانال بازگردانده شد'
        : 'Channel unhidden'
    )
    void loadTab(activeTab)
  }

  const handleToggleExpanded = async () => {
    const next = !expandedView
    setExpandedView(next)
    await api?.feedSetExpandedViewRaw?.(accountId, next)
  }

  const handleToggleAutoTranslate = async () => {
    const next = !autoTranslate
    setAutoTranslate(next)
    try {
      localStorage.setItem('guidegram_feed_auto_translate', String(next))
    } catch {
      // ignore storage errors
    }
    if (accountId && api?.feedSetForYouSettingsRaw) {
      await api.feedSetForYouSettingsRaw(accountId, {
        translateToLang: next ? translateLang || 'fa' : undefined,
      })
    }
  }

  const handleMarkFeedRead = async () => {
    const last = feedItems[0]
    await api?.feedReadFeedRaw?.(
      accountId,
      selectedFolderId,
      last?.position || {
        _: 'feedPosition',
        date: Math.floor(Date.now() / 1000),
        msgId: last?.id || 0,
      }
    )
    setStatusMsg(isRtl ? 'فید خوانده‌شده علامت خورد' : 'Feed marked as read')
  }

  const handleSaveSettings = async () => {
    await api?.feedSetForYouSettingsRaw?.(accountId, {
      translateToLang: autoTranslate ? translateLang || 'fa' : undefined,
    })
    if (selectedCategories.length > 0) {
      await api?.feedSetInterestCategoriesRaw?.(accountId, selectedCategories)
    }
    setStatusMsg(isRtl ? 'تنظیمات فید ذخیره شد' : 'Feed settings saved')
  }

  const handleOpenSeparateWindow = async () => {
    try {
      const res = await api?.openNewsWindow?.(accountId)
      if (res?.success) {
        onClose()
      } else if (res?.error) {
        setStatusMsg(res.error)
      }
    } catch (err: any) {
      setStatusMsg(err?.message || 'Failed opening news window')
    }
  }

  const shellClass = standalone
    ? 'w-screen h-screen flex flex-col bg-[var(--tg-surface-elevated,#111822)] text-[var(--tg-text-primary,#f5f5f5)] overflow-hidden'
    : 'w-full max-w-3xl max-h-[86vh] flex flex-col rounded-2xl bg-[var(--tg-surface-elevated)] border border-[var(--tg-border)] shadow-2xl overflow-hidden text-[var(--tg-text-primary)]'

  const content = (
    <div className={shellClass} dir={isRtl ? 'rtl' : 'ltr'}>
      <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--tg-border)]">
        <div className="flex items-center gap-2.5">
          <Compass className="w-5 h-5 text-[var(--tg-accent)]" />
          <h2 className="text-base font-semibold">
            {isRtl ? 'فید تلگرام و پیشنهادی‌ها (For You)' : 'Telegram News, Feed & For You'}
          </h2>
        </div>
        <div className="flex items-center gap-1.5">
          {!standalone && (
            <button
              type="button"
              onClick={() => void handleOpenSeparateWindow()}
              title={isRtl ? 'باز کردن در پنجره جداگانه' : 'Open in Separate Window'}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[var(--tg-hover)] hover:opacity-90 text-[var(--tg-text-secondary)] cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[var(--tg-accent)]" />
              <span className="hidden sm:inline">
                {isRtl ? 'پنجره جداگانه' : 'Open in Separate Window'}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void handleToggleAutoTranslate()}
            title={isRtl ? 'ترجمه خودکار' : 'Auto-Translate'}
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
              autoTranslate
                ? 'bg-[var(--tg-accent)]/20 text-[var(--tg-accent)] border border-[var(--tg-accent)]/40'
                : 'hover:bg-[var(--tg-hover)] text-[var(--tg-text-secondary)]'
            }`}
          >
            <Languages className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">
              {isRtl ? 'ترجمه خودکار' : 'Auto-Translate'}
            </span>
          </button>
          <button
            type="button"
            onClick={handleToggleExpanded}
            title="Toggle Expanded View"
            className="p-2 rounded-lg hover:bg-[var(--tg-hover)] text-[var(--tg-text-secondary)] cursor-pointer"
          >
            {expandedView ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => void loadTab(activeTab, true)}
            title="Refresh"
            className="p-2 rounded-lg hover:bg-[var(--tg-hover)] text-[var(--tg-text-secondary)] cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-[var(--tg-hover)] text-[var(--tg-text-secondary)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex items-center gap-1.5 px-5 py-2.5 border-b border-[var(--tg-border)] bg-[var(--tg-surface)]/40 overflow-x-auto">
        {[
          { id: 'foryou', label: isRtl ? 'برای شما' : 'For You', icon: Sparkles },
          { id: 'feed', label: isRtl ? 'فید کانال‌ها' : 'Channel Feed', icon: Compass },
          { id: 'hidden', label: isRtl ? 'کانال‌های مخفی' : 'Hidden Channels', icon: EyeOff },
          { id: 'settings', label: isRtl ? 'علاقه‌مندی‌ها و ترجمه' : 'Interests & Settings', icon: SlidersHorizontal },
        ].map((t) => {
          const Icon = t.icon
          const active = activeTab === t.id
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id as any)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                active
                  ? 'bg-[var(--tg-accent)] text-white'
                  : 'hover:bg-[var(--tg-hover)] text-[var(--tg-text-secondary)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          )
        })}
        {activeTab === 'feed' && (
          <button
            type="button"
            onClick={handleMarkFeedRead}
            className="ms-auto flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs bg-[var(--tg-hover)] hover:opacity-90 cursor-pointer"
          >
            <CheckCheck className="w-3.5 h-3.5 text-[var(--tg-accent)]" />
            <span>{isRtl ? 'علامت خوانده‌شده' : 'Mark Read'}</span>
          </button>
        )}
      </div>

      {(activeTab === 'feed' || activeTab === 'foryou') && cloudFolders.length > 0 && (
        <div className="flex items-center gap-1.5 px-5 py-2 border-b border-[var(--tg-border)] bg-[var(--tg-surface)]/25 overflow-x-auto text-xs">
          <Folder className="w-3.5 h-3.5 text-[var(--tg-accent)] shrink-0" />
          <button
            type="button"
            onClick={() => setSelectedFolderId(0)}
            className={`px-2.5 py-1 rounded-full border transition whitespace-nowrap cursor-pointer ${
              selectedFolderId === 0
                ? 'bg-[var(--tg-accent)] text-white border-[var(--tg-accent)]'
                : 'border-[var(--tg-border)] text-[var(--tg-text-secondary)] hover:bg-[var(--tg-hover)]'
            }`}
          >
            {isRtl ? 'همه کانال‌ها' : 'All Channels'}
          </button>
          {cloudFolders.map((folder) => {
            const active = selectedFolderId === folder.id
            return (
              <button
                key={folder.id}
                type="button"
                onClick={() => setSelectedFolderId(folder.id)}
                className={`px-2.5 py-1 rounded-full border transition whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[var(--tg-accent)] text-white border-[var(--tg-accent)]'
                    : 'border-[var(--tg-border)] text-[var(--tg-text-secondary)] hover:bg-[var(--tg-hover)]'
                }`}
              >
                {folder.emoticon ? `${folder.emoticon} ` : ''}
                {folder.title}
              </button>
            )
          })}
        </div>
      )}

      {activeTab === 'foryou' && (
        <div className="px-5 py-2.5 border-b border-[var(--tg-border)] flex gap-2">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={isRtl ? 'جستجو در فید پیشنهادی...' : 'Search For You feed...'}
            className="flex-1 px-3 py-1.5 rounded-lg text-sm bg-[var(--tg-surface)] border border-[var(--tg-border)] outline-none"
          />
          <button
            type="button"
            onClick={() => void loadTab('foryou', true)}
            className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--tg-accent)] text-white cursor-pointer"
          >
            {isRtl ? 'جستجو' : 'Search'}
          </button>
        </div>
      )}

      {statusMsg && (
        <div className="mx-5 mt-3 px-3 py-2 rounded-lg text-xs bg-[var(--tg-accent)]/15 text-[var(--tg-accent)] border border-[var(--tg-accent)]/30">
          {statusMsg}
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-5 space-y-3">
        {loading && (
          <div className="flex items-center justify-center py-10 text-[var(--tg-text-secondary)] gap-2 text-sm">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>{isRtl ? 'در حال بارگذاری...' : 'Loading...'}</span>
          </div>
        )}

        {!loading && (activeTab === 'feed' || activeTab === 'foryou') && (
          <>
            {sponsored.length > 0 && (
              <div className="p-3 rounded-xl border border-amber-500/30 bg-amber-500/10 text-xs">
                <div className="font-semibold text-amber-400 mb-1">
                  {isRtl ? 'پیام‌های اسپانسر فید' : 'Feed Sponsored'}
                </div>
                {sponsored.map((s, idx) => (
                  <div key={idx} className="opacity-90">
                    {s.message || s.title || JSON.stringify(s)}
                  </div>
                ))}
              </div>
            )}
            {currentItems.length === 0 ? (
              <div className="text-center py-10 text-sm text-[var(--tg-text-secondary)]">
                {isRtl ? 'موردی در فید یافت نشد.' : 'No feed posts available.'}
              </div>
            ) : (
              currentItems.map((item, idx) => {
                const msgId = String(item?.id || idx)
                const chId = extractPeerChannelId(item)
                const chLabel = item?.chatTitle || item?.channelTitle || (chId ? `Channel ${chId}` : '')
                return (
                  <div
                    key={msgId}
                    className="p-3.5 rounded-xl bg-[var(--tg-surface)] border border-[var(--tg-border)] space-y-2"
                  >
                    <div className="flex items-center justify-between text-xs text-[var(--tg-text-secondary)]">
                      <div className="flex items-center gap-2 min-w-0">
                        <span>#{msgId}</span>
                        {chLabel && <span className="truncate font-medium text-[var(--tg-text-primary)]">{chLabel}</span>}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => void handleLike(item)}
                          className="p-1.5 rounded hover:bg-[var(--tg-hover)] cursor-pointer"
                          title="Like"
                        >
                          <ThumbsUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDislike(item)}
                          className="p-1.5 rounded hover:bg-[var(--tg-hover)] cursor-pointer"
                          title="Dislike"
                        >
                          <ThumbsDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleTranslate(item)}
                          className="p-1.5 rounded hover:bg-[var(--tg-hover)] cursor-pointer"
                          title="Translate"
                        >
                          <Languages className="w-3.5 h-3.5" />
                        </button>
                        {chId && (
                          <button
                            type="button"
                            onClick={() => void handleHideChannel(chId, true)}
                            className="p-1.5 rounded hover:bg-[var(--tg-hover)] cursor-pointer"
                            title={isRtl ? 'مخفی کردن کانال' : 'Hide channel'}
                          >
                            <EyeOff className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                    <p className={`text-sm whitespace-pre-wrap ${expandedView ? '' : 'line-clamp-4'}`}>
                      {item?.message || item?.text || (isRtl ? '[پیام رسانه‌ای]' : '[Media post]')}
                    </p>
                    {translatedMap[msgId] && (
                      <div className="p-2 rounded-lg bg-[var(--tg-accent)]/10 text-xs border border-[var(--tg-accent)]/20">
                        {translatedMap[msgId]}
                      </div>
                    )}
                  </div>
                )
              })
            )}
          </>
        )}

        {!loading && activeTab === 'hidden' && (
          <div className="space-y-2">
            {hiddenChannels.length === 0 ? (
              <div className="text-center py-10 text-sm text-[var(--tg-text-secondary)]">
                {isRtl ? 'کانال مخفی‌شده‌ای وجود ندارد.' : 'No hidden channels.'}
              </div>
            ) : (
              hiddenChannels.map((ch, idx) => (
                <div
                  key={ch.id || idx}
                  className="flex items-center justify-between p-3 rounded-xl bg-[var(--tg-surface)] border border-[var(--tg-border)]"
                >
                  <span className="text-sm font-medium">
                    {ch.title || ch.username || String(ch.id)}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleHideChannel(String(ch.id), false)}
                    className="px-3 py-1 rounded-lg text-xs bg-[var(--tg-accent)] text-white cursor-pointer"
                  >
                    {isRtl ? 'نمایش مجدد' : 'Unhide'}
                  </button>
                </div>
              ))
            )}
          </div>
        )}

        {!loading && activeTab === 'settings' && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-xl bg-[var(--tg-surface)] border border-[var(--tg-border)] space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-semibold">
                    {isRtl ? 'ترجمه خودکار پست‌های فید (For You)' : 'Auto-Translate For You Posts'}
                  </div>
                  <div className="text-[11px] text-[var(--tg-text-secondary)]">
                    {isRtl
                      ? 'پست‌های جدید در فید به‌طور خودکار ترجمه می‌شوند'
                      : 'Automatically translate feed posts to your chosen language'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleToggleAutoTranslate()}
                  className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer ${
                    autoTranslate
                      ? 'bg-[var(--tg-accent)] text-white'
                      : 'bg-[var(--tg-hover)] text-[var(--tg-text-secondary)]'
                  }`}
                >
                  {autoTranslate ? (isRtl ? 'فعال' : 'ON') : isRtl ? 'غیرفعال' : 'OFF'}
                </button>
              </div>
              <label className="text-xs font-medium text-[var(--tg-text-secondary)] block">
                {isRtl ? 'زبان ترجمه خودکار فید' : 'Feed Translation Language'}
              </label>
              <input
                value={translateLang}
                onChange={(e) => setTranslateLang(e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg text-sm bg-[var(--tg-surface-elevated)] border border-[var(--tg-border)]"
              />
              {feedSettings && (
                <div className="text-[11px] text-[var(--tg-text-secondary)]">
                  {isRtl ? 'نمایش باز:' : 'Expanded:'} {String(Boolean(feedSettings.expandedView))}
                </div>
              )}
            </div>

            <div className="p-3.5 rounded-xl bg-[var(--tg-surface)] border border-[var(--tg-border)] space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--tg-text-secondary)]">
                <Tag className="w-3.5 h-3.5" />
                <span>{isRtl ? 'دسته‌بندی‌های علاقه‌مندی' : 'Interest Categories'}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {categories.map((cat: any) => {
                  const id = Number(cat.id)
                  const active = selectedCategories.includes(id)
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() =>
                        setSelectedCategories((prev) =>
                          active ? prev.filter((x) => x !== id) : [...prev, id]
                        )
                      }
                      className={`px-2.5 py-1 rounded-full text-xs border transition cursor-pointer ${
                        active
                          ? 'bg-[var(--tg-accent)] text-white border-[var(--tg-accent)]'
                          : 'border-[var(--tg-border)] text-[var(--tg-text-secondary)]'
                      }`}
                    >
                      {cat.title || cat.name || `#${id}`}
                    </button>
                  )
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={handleSaveSettings}
              className="w-full py-2 rounded-xl text-sm font-medium bg-[var(--tg-accent)] text-white cursor-pointer"
            >
              {isRtl ? 'ذخیره تنظیمات فید' : 'Save Feed Settings'}
            </button>
          </div>
        )}
      </div>
    </div>
  )

  if (standalone) {
    return content
  }

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      {content}
    </div>
  )
}
