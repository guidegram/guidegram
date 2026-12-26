import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { DialogItem, MessageItem } from '../../../types/telegram'
import { useI18n } from '../../../i18n'

const MAX_MEDIA_LRU_ENTRIES = 80

function getChatPrefix(accountId?: string | null, chatId?: string | null): string {
  return accountId && chatId ? `${accountId}_${chatId}` : ''
}

function buildScopedMediaKey(accountId: string, chatId: string, msgId: number, thumb: boolean): string {
  return thumb ? `${accountId}_${chatId}_${msgId}_thumb` : `${accountId}_${chatId}_${msgId}`
}

function projectChatMediaMap(lru: Map<string, string>, chatPrefix: string): Record<string, string> {
  if (!chatPrefix) return {}
  const prefixWithSep = `${chatPrefix}_`
  const result: Record<string, string> = {}
  for (const [key, value] of lru.entries()) {
    if (key.startsWith(prefixWithSep)) {
      const localKey = key.slice(prefixWithSep.length)
      result[key] = value
      if (localKey) result[localKey] = value
    }
  }
  return result
}

export function useMediaLoader(
  chat: DialogItem | null,
  showToast: (message: string, variant?: 'success' | 'error') => void
) {
  const { t } = useI18n()
  const activeChatPrefix = getChatPrefix(chat?.accountId, chat?.id)
  const activeChatPrefixRef = useRef(activeChatPrefix)
  activeChatPrefixRef.current = activeChatPrefix

  const mediaLruRef = useRef<Map<string, string>>(new Map())
  const [downloadedMedia, setDownloadedMedia] = useState<Record<string, string>>({})
  const [stateChatPrefix, setStateChatPrefix] = useState(activeChatPrefix)
  const [loadingMediaIds, setLoadingMediaIds] = useState<Record<string, boolean>>({})
  const [downloadProgress, setDownloadProgress] = useState<
    Record<number, { progress: number; bytesReceived: number; totalBytes?: number }>
  >({})
  const failedScopedKeysRef = useRef<Set<string>>(new Set())
  const failedMediaKeysRef = useRef<Set<string>>(new Set())
  const syncedFailedPrefixRef = useRef<string>(activeChatPrefix)
  const inFlightMediaPromisesRef = useRef<Record<string, Promise<string | null>>>({})
  const autoDownloadedIdsRef = useRef<Set<string | number>>(new Set())

  const syncFailedMediaKeys = useCallback((chatPrefix: string) => {
    const projected = failedMediaKeysRef.current
    projected.clear()
    if (!chatPrefix) return
    const prefixWithSep = `${chatPrefix}_`
    for (const key of failedScopedKeysRef.current) {
      if (key.startsWith(prefixWithSep)) {
        const localKey = key.slice(prefixWithSep.length)
        projected.add(key)
        if (localKey) projected.add(localKey)
      }
    }
  }, [])

  if (syncedFailedPrefixRef.current !== activeChatPrefix) {
    syncedFailedPrefixRef.current = activeChatPrefix
    syncFailedMediaKeys(activeChatPrefix)
  }

  const setLruEntry = useCallback((scopedKey: string, value: string) => {
    const lru = mediaLruRef.current
    if (lru.has(scopedKey)) lru.delete(scopedKey)
    while (lru.size >= MAX_MEDIA_LRU_ENTRIES) {
      const oldest = lru.keys().next().value
      if (oldest === undefined) break
      lru.delete(oldest)
    }
    lru.set(scopedKey, value)
  }, [])

  const getLruEntry = useCallback((scopedKey: string): string | undefined => {
    const lru = mediaLruRef.current
    const val = lru.get(scopedKey)
    if (val !== undefined) {
      lru.delete(scopedKey)
      lru.set(scopedKey, val)
    }
    return val
  }, [])

  useEffect(() => {
    setStateChatPrefix(activeChatPrefix)
    setDownloadedMedia(projectChatMediaMap(mediaLruRef.current, activeChatPrefix))
    setLoadingMediaIds({})
    setDownloadProgress({})
    autoDownloadedIdsRef.current.clear()
    syncedFailedPrefixRef.current = activeChatPrefix
    syncFailedMediaKeys(activeChatPrefix)
  }, [activeChatPrefix, syncFailedMediaKeys])

  const effectiveDownloadedMedia = useMemo(() => {
    if (stateChatPrefix !== activeChatPrefix) {
      return projectChatMediaMap(mediaLruRef.current, activeChatPrefix)
    }
    return downloadedMedia
  }, [stateChatPrefix, activeChatPrefix, downloadedMedia])

  const effectiveLoadingMediaIds = useMemo(() => {
    return stateChatPrefix !== activeChatPrefix ? {} : loadingMediaIds
  }, [stateChatPrefix, activeChatPrefix, loadingMediaIds])

  const requestMediaDownload = useCallback(
    async (msg: MessageItem, thumb = true, force = false): Promise<string | null> => {
      const targetAccountId = msg.accountId || chat?.accountId
      const targetChatId = msg.chatId || chat?.id
      if (!targetAccountId || !targetChatId) return null

      const msgScopePrefix = getChatPrefix(targetAccountId, targetChatId)
      const scopedKey = buildScopedMediaKey(targetAccountId, targetChatId, msg.id, thumb)
      const scopedFullKey = buildScopedMediaKey(targetAccountId, targetChatId, msg.id, false)
      const localKey = thumb ? `${msg.id}_thumb` : `${msg.id}`

      if (force) {
        failedScopedKeysRef.current.delete(scopedKey)
        if (!thumb) failedScopedKeysRef.current.delete(scopedFullKey)
        if (activeChatPrefixRef.current === msgScopePrefix) {
          syncFailedMediaKeys(msgScopePrefix)
        }
      }

      if (!force) {
        const cachedScoped = getLruEntry(scopedKey)
        if (cachedScoped) {
          if (activeChatPrefixRef.current === msgScopePrefix && !effectiveDownloadedMedia[scopedKey]) {
            setDownloadedMedia(projectChatMediaMap(mediaLruRef.current, msgScopePrefix))
          }
          return cachedScoped
        }
        if (!thumb) {
          const cachedFull = getLruEntry(scopedFullKey)
          if (cachedFull) {
            if (activeChatPrefixRef.current === msgScopePrefix && !effectiveDownloadedMedia[scopedFullKey]) {
              setDownloadedMedia(projectChatMediaMap(mediaLruRef.current, msgScopePrefix))
            }
            return cachedFull
          }
        }
      }

      const existingPromise =
        inFlightMediaPromisesRef.current[scopedKey] ||
        (!thumb ? inFlightMediaPromisesRef.current[scopedFullKey] : undefined)
      if (existingPromise) return existingPromise

      if (
        loadingMediaIds[scopedKey] ||
        (!thumb && loadingMediaIds[scopedFullKey]) ||
        (!force && failedScopedKeysRef.current.has(scopedKey)) ||
        !window.guidegram?.downloadMedia
      ) {
        return !force
          ? getLruEntry(scopedKey) || (!thumb ? getLruEntry(scopedFullKey) : null) || null
          : null
      }

      if (activeChatPrefixRef.current === msgScopePrefix) {
        setLoadingMediaIds((prev) => ({
          ...prev,
          [scopedKey]: true,
          [localKey]: true,
          ...(!thumb ? { [scopedFullKey]: true, [String(msg.id)]: true } : {}),
        }))
      }

      const downloadPromise = (async () => {
        try {
          const dataUrl = await window.guidegram.downloadMedia(targetAccountId, targetChatId, msg.id, thumb)
          if (dataUrl) {
            setLruEntry(scopedKey, dataUrl)
            if (activeChatPrefixRef.current === msgScopePrefix) {
              setDownloadedMedia(projectChatMediaMap(mediaLruRef.current, msgScopePrefix))
            }
            failedScopedKeysRef.current.delete(scopedKey)
            if (!thumb) failedScopedKeysRef.current.delete(scopedFullKey)
            if (activeChatPrefixRef.current === msgScopePrefix) {
              syncFailedMediaKeys(msgScopePrefix)
            }
            return dataUrl
          } else {
            failedScopedKeysRef.current.add(scopedKey)
            if (activeChatPrefixRef.current === msgScopePrefix) {
              syncFailedMediaKeys(msgScopePrefix)
            }
            if (!thumb) showToast('Failed to load media. Click to retry.', 'error')
          }
        } catch (err: any) {
          failedScopedKeysRef.current.add(scopedKey)
          if (activeChatPrefixRef.current === msgScopePrefix) {
            syncFailedMediaKeys(msgScopePrefix)
          }
          if (!thumb) showToast(`Failed to load media: ${err?.message || 'Error'}`, 'error')
        } finally {
          delete inFlightMediaPromisesRef.current[scopedKey]
          if (activeChatPrefixRef.current === msgScopePrefix) {
            setLoadingMediaIds((prev) => {
              const next = { ...prev }
              delete next[scopedKey]
              delete next[localKey]
              if (!thumb) {
                delete next[scopedFullKey]
                delete next[String(msg.id)]
              }
              return next
            })
          }
        }
        return null
      })()

      inFlightMediaPromisesRef.current[scopedKey] = downloadPromise
      return downloadPromise
    },
    [
      chat?.accountId,
      chat?.id,
      effectiveDownloadedMedia,
      getLruEntry,
      loadingMediaIds,
      setLruEntry,
      showToast,
      syncFailedMediaKeys,
    ]
  )

  const handleCancelDownload = useCallback(
    async (msg: MessageItem) => {
      try {
        await window.guidegram?.cancelDownloadMedia?.(msg.accountId, msg.chatId, msg.id)
        setDownloadProgress((prev) => {
          const next = { ...prev }
          delete next[msg.id]
          return next
        })
        showToast(t('chat.download_cancelled'))
      } catch {}
    },
    [showToast, t]
  )

  const handleSaveMedia = useCallback(
    async (msg: MessageItem) => {
      try {
        showToast(t('chat.preparing_save'))
        const res = await window.guidegram?.saveMediaToFile?.(msg.accountId, msg.chatId, msg.id, msg.mediaFileName)
        if (res?.success) {
          showToast(`Saved to downloads: ${res.fileName || msg.mediaFileName || 'file'}`)
        } else if (!res?.canceled) {
          showToast(res?.error || t('chat.file_save_error'))
        }
      } catch (err: any) {
        showToast(t('chat.file_download_error', { error: err?.message || 'unknown' }))
      }
    },
    [showToast, t]
  )

  return {
    downloadedMedia: effectiveDownloadedMedia,
    setDownloadedMedia,
    loadingMediaIds: effectiveLoadingMediaIds,
    setLoadingMediaIds,
    downloadProgress,
    setDownloadProgress,
    failedMediaKeysRef,
    inFlightMediaPromisesRef,
    autoDownloadedIdsRef,
    requestMediaDownload,
    handleCancelDownload,
    handleSaveMedia,
  }
}
