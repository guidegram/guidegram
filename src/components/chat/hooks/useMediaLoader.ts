import { useCallback, useRef, useState } from 'react'
import { DialogItem, MessageItem } from '../../../types/telegram'
import { useI18n } from '../../../i18n'

export function useMediaLoader(
  chat: DialogItem | null,
  showToast: (message: string, variant?: 'success' | 'error') => void
) {
  const { t } = useI18n()
  const [downloadedMedia, setDownloadedMedia] = useState<Record<string, string>>({})
  const [loadingMediaIds, setLoadingMediaIds] = useState<Record<string, boolean>>({})
  const [downloadProgress, setDownloadProgress] = useState<
    Record<number, { progress: number; bytesReceived: number; totalBytes?: number }>
  >({})
  const failedMediaKeysRef = useRef<Set<string>>(new Set())
  const inFlightMediaPromisesRef = useRef<Record<string, Promise<string | null>>>({})
  const autoDownloadedIdsRef = useRef<Set<string | number>>(new Set())

  const requestMediaDownload = useCallback(
    async (msg: MessageItem, thumb = true, force = false): Promise<string | null> => {
      const cacheKey = thumb ? `${msg.id}_thumb` : `${msg.id}`
      if (force) {
        failedMediaKeysRef.current.delete(cacheKey)
        if (!thumb) failedMediaKeysRef.current.delete(`${msg.id}`)
      }
      if (downloadedMedia[cacheKey]) return downloadedMedia[cacheKey]
      if (!thumb && downloadedMedia[msg.id]) return downloadedMedia[msg.id]

      const existingPromise =
        inFlightMediaPromisesRef.current[cacheKey] ||
        (!thumb ? inFlightMediaPromisesRef.current[String(msg.id)] : undefined)
      if (existingPromise) return existingPromise

      if (
        loadingMediaIds[cacheKey] ||
        (!thumb && loadingMediaIds[msg.id]) ||
        failedMediaKeysRef.current.has(cacheKey) ||
        !window.guidegram?.downloadMedia
      ) {
        return downloadedMedia[cacheKey] || (!thumb ? downloadedMedia[msg.id] : null) || null
      }

      setLoadingMediaIds((prev) => ({
        ...prev,
        [cacheKey]: true,
        ...(!thumb ? { [msg.id]: true } : {}),
      }))

      const downloadPromise = (async () => {
        try {
          const targetAccountId = msg.accountId || chat?.accountId
          const targetChatId = msg.chatId || chat?.id
          if (!targetAccountId || !targetChatId) throw new Error('Missing accountId or chatId')
          const dataUrl = await window.guidegram.downloadMedia(targetAccountId, targetChatId, msg.id, thumb)
          if (dataUrl) {
            setDownloadedMedia((prev) => {
              const next: Record<string, string> = {
                ...prev,
                [cacheKey]: dataUrl,
                ...(!thumb ? { [msg.id]: dataUrl } : {}),
              }
              const keys = Object.keys(next)
              if (keys.length > 80) {
                for (const k of keys.slice(0, keys.length - 80)) delete next[k]
              }
              return next
            })
            failedMediaKeysRef.current.delete(cacheKey)
            if (!thumb) failedMediaKeysRef.current.delete(`${msg.id}`)
            return dataUrl
          } else {
            if (thumb) failedMediaKeysRef.current.add(cacheKey)
            if (!thumb) showToast('Failed to load media. Click to retry.', 'error')
          }
        } catch (err: any) {
          if (thumb) failedMediaKeysRef.current.add(cacheKey)
          if (!thumb) showToast(`Failed to load media: ${err?.message || 'Error'}`, 'error')
        } finally {
          delete inFlightMediaPromisesRef.current[cacheKey]
          setLoadingMediaIds((prev) => {
            const next = { ...prev }
            delete next[cacheKey]
            if (!thumb) delete next[msg.id]
            return next
          })
        }
        return null
      })()

      inFlightMediaPromisesRef.current[cacheKey] = downloadPromise
      return downloadPromise
    },
    [chat, downloadedMedia, loadingMediaIds, showToast]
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
    downloadedMedia,
    setDownloadedMedia,
    loadingMediaIds,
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
