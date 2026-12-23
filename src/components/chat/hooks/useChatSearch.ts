import { useEffect, useMemo, useRef, useState } from 'react'
import { DialogItem, MessageItem } from '../../../types/telegram'
import { isAnimationMedia } from '../../../utils/telegramMediaGroupEngine'

interface UseChatSearchParams {
  chat: DialogItem | null
  messages: MessageItem[]
  activeTopicId: number | null
  isMonoforumChat: boolean
  activeMonoforumPeerId: string | null
  monoforumMessages: MessageItem[] | null
  handleScrollToReply: (msgId: number) => void
  showToast: (msg: string, variant?: 'success' | 'error') => void
}

export function useChatSearch({
  chat,
  messages,
  activeTopicId,
  isMonoforumChat,
  activeMonoforumPeerId,
  monoforumMessages,
  handleScrollToReply,
  showToast,
}: UseChatSearchParams) {
  const [isSearchOpen, setIsSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchSenderFilter, setSearchSenderFilter] = useState<{ id?: string; name?: string } | null>(null)
  const [chatSearchResults, setChatSearchResults] = useState<MessageItem[] | null>(null)
  const [isChatSearching, setIsChatSearching] = useState(false)
  const [isSearchResultsDrawerOpen, setIsSearchResultsDrawerOpen] = useState(false)
  const [searchMatchIndex, setSearchMatchIndex] = useState(0)
  const searchInputRef = useRef<HTMLInputElement>(null)

  const [savedSourceFilter, setSavedSourceFilter] = useState<string | null>(null)
  const [savedTagFilter, setSavedTagFilter] = useState<string | null>(null)
  const [savedSearchQuery, setSavedSearchQuery] = useState('')
  const [savedMediaFilter, setSavedMediaFilter] = useState<'all' | 'media' | 'files' | 'links' | 'voice'>('all')
  const [savedSearchResults, setSavedSearchResults] = useState<MessageItem[] | null>(null)
  const [isSavedSearching, setIsSavedSearching] = useState(false)
  const savedSearchInputRef = useRef<HTMLInputElement>(null)

  const resetSearchState = () => {
    setIsSearchOpen(false); setSearchQuery(''); setSearchSenderFilter(null)
    setSavedSourceFilter(null); setSavedTagFilter(null); setSavedSearchQuery('')
    setSavedMediaFilter('all'); setSavedSearchResults(null); setIsSavedSearching(false)
  }

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault()
        if (chat?.isSavedMessages) savedSearchInputRef.current?.focus()
        else setIsSearchOpen((prev) => !prev)
      } else if (e.key === 'Escape') {
        if (chat?.isSavedMessages) {
          if (savedSearchQuery) setSavedSearchQuery('')
          savedSearchInputRef.current?.blur()
        } else if (isSearchOpen) setIsSearchOpen(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isSearchOpen, chat?.isSavedMessages, savedSearchQuery])

  useEffect(() => { if (isSearchOpen) setTimeout(() => searchInputRef.current?.focus(), 50) }, [isSearchOpen])

  const filteredMessages = useMemo(() => {
    let result = messages.filter((m) => !(m.isDeletedLocally && (!m.text || m.text === '[Message deleted]') && !m.mediaType))
    const seenIds = new Set<number>()
    result = result.filter((m) => (seenIds.has(m.id) ? false : (seenIds.add(m.id), true)))

    if (searchSenderFilter) {
      result = result.filter((m) =>
        searchSenderFilter.id && m.senderId ? m.senderId === searchSenderFilter.id
          : searchSenderFilter.name && m.senderName ? m.senderName.toLowerCase() === searchSenderFilter.name.toLowerCase()
          : false
      )
    }
    if (activeTopicId !== null) {
      result = result.filter((m) => m.id === activeTopicId || m.replyToMsgId === activeTopicId || m.replyTo?.replyToMsgId === activeTopicId)
    }
    if (isMonoforumChat && activeMonoforumPeerId !== null) {
      const mergedMap = new Map<number, MessageItem>()
      for (const m of monoforumMessages || []) mergedMap.set(m.id, m)
      for (const m of result) if (m.savedPeerId === activeMonoforumPeerId) mergedMap.set(m.id, m)
      result = Array.from(mergedMap.values()).sort((a, b) => (a.date - b.date) || (a.id - b.id))
    }
    if (chat?.isSavedMessages) {
      const hasSaved = Boolean(savedSourceFilter || savedTagFilter || savedSearchQuery.trim() || savedMediaFilter !== 'all')
      if (hasSaved) {
        if (savedSearchResults !== null) return savedSearchResults
        if (savedSourceFilter) result = result.filter((m) => m.forwardInfo?.fromId === savedSourceFilter)
        if (savedTagFilter) result = result.filter((m) => m.reactions?.some((r) => r.emoji === savedTagFilter))
        if (savedSearchQuery.trim()) {
          const sq = savedSearchQuery.toLowerCase()
          result = result.filter((m) => m.text?.toLowerCase().includes(sq) || m.mediaFileName?.toLowerCase().includes(sq) || m.forwardInfo?.fromTitle?.toLowerCase().includes(sq))
        }
        if (savedMediaFilter !== 'all') {
          result = result.filter((m) =>
            savedMediaFilter === 'media' ? m.mediaType === 'photo' || m.mediaType === 'video'
              : savedMediaFilter === 'files' ? m.mediaType === 'document'
              : savedMediaFilter === 'links' ? Boolean(m.webPage || m.text?.includes('http'))
              : m.mediaType === 'voice' || Boolean(m.isVoice)
          )
        }
        return result
      }
    }
    return result
  }, [messages, searchSenderFilter, activeTopicId, isMonoforumChat, activeMonoforumPeerId, monoforumMessages, chat?.isSavedMessages, savedSourceFilter, savedTagFilter, savedSearchQuery, savedMediaFilter, savedSearchResults])

  const groupedAlbums = useMemo(() => {
    const map = new Map<string, MessageItem[]>()
    for (const m of filteredMessages) {
      if (m.groupedId && (m.mediaType === 'photo' || m.mediaType === 'video') && !isAnimationMedia(m)) {
        const list = map.get(m.groupedId) || []; list.push(m); map.set(m.groupedId, list)
      }
    }
    return map
  }, [filteredMessages])

  useEffect(() => {
    if (!chat?.isSavedMessages) { setSavedSearchResults(null); setIsSavedSearching(false); return }
    if (!savedSearchQuery.trim() && !savedSourceFilter && !savedTagFilter && savedMediaFilter === 'all') {
      setSavedSearchResults(null); setIsSavedSearching(false); return
    }
    let cancelled = false; setIsSavedSearching(true)
    const timer = setTimeout(() => {
      if (cancelled || !window.guidegram?.searchMessages) { setIsSavedSearching(false); return }
      window.guidegram.searchMessages(chat.accountId, chat.id, savedSearchQuery.trim(), {
        filterType: savedMediaFilter, savedSourceId: savedSourceFilter || undefined, savedTag: savedTagFilter || undefined, limit: 100,
      }).then((res) => { if (!cancelled) setSavedSearchResults(res || []) })
        .catch(() => { if (!cancelled) setSavedSearchResults([]) })
        .finally(() => { if (!cancelled) setIsSavedSearching(false) })
    }, savedSearchQuery.trim() ? 300 : 50)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [chat?.accountId, chat?.id, chat?.isSavedMessages, savedSearchQuery, savedSourceFilter, savedTagFilter, savedMediaFilter])

  useEffect(() => {
    if (!isSearchOpen || chat?.isSavedMessages) { setChatSearchResults(null); setIsChatSearching(false); return }
    const query = searchQuery.trim()
    if (!query && !searchSenderFilter) { setChatSearchResults(null); setIsChatSearching(false); return }
    let cancelled = false; setIsChatSearching(true)
    const timer = setTimeout(() => {
      if (cancelled || !window.guidegram?.searchMessages || !chat) { setIsChatSearching(false); return }
      window.guidegram.searchMessages(chat.accountId, chat.id, query, { fromId: searchSenderFilter?.id, limit: 100 })
        .then((res) => {
          if (!cancelled) {
            setChatSearchResults(res || []); setSearchMatchIndex(0)
            if (res?.length) handleScrollToReply(res[0].id)
          }
        })
        .catch(() => { if (!cancelled) setChatSearchResults([]) })
        .finally(() => { if (!cancelled) setIsChatSearching(false) })
    }, 280)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [isSearchOpen, chat?.accountId, chat?.id, chat?.isSavedMessages, searchQuery, searchSenderFilter])

  const activeSearchMatches = useMemo(() => {
    if (chatSearchResults !== null) return chatSearchResults
    if (!searchQuery.trim()) return []
    const q = searchQuery.toLowerCase()
    return messages.filter((m) => m.text?.toLowerCase().includes(q) || m.senderName?.toLowerCase().includes(q) || m.mediaFileName?.toLowerCase().includes(q))
  }, [chatSearchResults, searchQuery, messages])

  const totalSearchCount = chatSearchResults !== null ? ((chatSearchResults as any).totalCount || chatSearchResults.length) : activeSearchMatches.length
  useEffect(() => { setSearchMatchIndex(0) }, [searchQuery, searchSenderFilter])

  const handleNextSearchMatch = () => {
    if (!activeSearchMatches.length) return
    const nextIdx = (searchMatchIndex + 1) % activeSearchMatches.length
    setSearchMatchIndex(nextIdx)
    if (activeSearchMatches[nextIdx]) handleScrollToReply(activeSearchMatches[nextIdx].id)
  }

  const handlePrevSearchMatch = () => {
    if (!activeSearchMatches.length) return
    const prevIdx = (searchMatchIndex - 1 + activeSearchMatches.length) % activeSearchMatches.length
    setSearchMatchIndex(prevIdx)
    if (activeSearchMatches[prevIdx]) handleScrollToReply(activeSearchMatches[prevIdx].id)
  }

  const handleSearchFromUser = (senderId?: string, senderName?: string) => {
    setSearchSenderFilter({ id: senderId, name: senderName }); setIsSearchOpen(true)
    showToast(`Filtering messages from ${senderName || 'user'}`)
  }

  return {
    isSearchOpen, setIsSearchOpen, searchQuery, setSearchQuery, searchSenderFilter, setSearchSenderFilter,
    chatSearchResults, setChatSearchResults, isChatSearching, isSearchResultsDrawerOpen, setIsSearchResultsDrawerOpen,
    searchMatchIndex, setSearchMatchIndex, searchInputRef,
    savedSourceFilter, setSavedSourceFilter, savedTagFilter, setSavedTagFilter,
    savedSearchQuery, setSavedSearchQuery, savedMediaFilter, setSavedMediaFilter,
    isSavedSearching, savedSearchInputRef, filteredMessages, groupedAlbums,
    activeSearchMatches, totalSearchCount, handleNextSearchMatch, handlePrevSearchMatch, handleSearchFromUser, resetSearchState,
  }
}
