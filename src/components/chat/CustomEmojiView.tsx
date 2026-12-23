import React, { useEffect, useRef, useState } from 'react'
import lottie from 'lottie-web'
import { CustomEmojiPayload } from '../../types/telegram'

const MAX_CUSTOM_EMOJI_CACHE = 100
export const customEmojiPayloadCache = new Map<string, CustomEmojiPayload>()

function setBoundedCustomEmojiCache(key: string, value: CustomEmojiPayload) {
  if (customEmojiPayloadCache.has(key)) customEmojiPayloadCache.delete(key)
  while (customEmojiPayloadCache.size >= MAX_CUSTOM_EMOJI_CACHE) {
    const oldest = customEmojiPayloadCache.keys().next().value
    if (oldest === undefined) break
    customEmojiPayloadCache.delete(oldest)
  }
  customEmojiPayloadCache.set(key, value)
}

export const CustomEmojiView = React.memo<{
  accountId: string
  documentId: string
  fallback?: string
  className?: string
}>(({ accountId, documentId, fallback, className = 'inline-block w-[1.25em] h-[1.25em] align-[-0.2em] object-contain mx-0.5 select-none' }) => {
  const cacheKey = `${accountId}_${documentId}`
  const [payload, setPayload] = useState<CustomEmojiPayload | null>(() => customEmojiPayloadCache.get(cacheKey) || null)
  const [hasError, setHasError] = useState(false)
  const animContainerRef = useRef<HTMLSpanElement | null>(null)

  useEffect(() => {
    let active = true
    if (!documentId || !accountId) return
    if (customEmojiPayloadCache.has(cacheKey)) {
      const cached = customEmojiPayloadCache.get(cacheKey)
      if (cached && cached !== payload) setPayload(cached)
      return
    }
    if (window.guidegram?.getCustomEmojiData) {
      window.guidegram
        .getCustomEmojiData(accountId, documentId)
        .then((res) => {
          if (active && res) {
            setBoundedCustomEmojiCache(cacheKey, res)
            setPayload(res)
          }
        })
        .catch(() => {})
    } else if (window.guidegram?.getCustomEmojiUrl) {
      window.guidegram
        .getCustomEmojiUrl(accountId, documentId)
        .then((url) => {
          if (active && url) {
            const data: CustomEmojiPayload = { format: 'image', url }
            setBoundedCustomEmojiCache(cacheKey, data)
            setPayload(data)
          }
        })
        .catch(() => {})
    }
    return () => { active = false }
  }, [accountId, documentId, cacheKey, payload])

  useEffect(() => {
    if (payload?.format === 'lottie' && payload.data && animContainerRef.current) {
      const container = animContainerRef.current
      container.innerHTML = ''
      try {
        const anim = lottie.loadAnimation({
          container,
          renderer: 'svg',
          loop: true,
          autoplay: true,
          animationData: payload.data,
        })
        let observer: IntersectionObserver | null = null
        if (typeof IntersectionObserver !== 'undefined') {
          observer = new IntersectionObserver(
            (entries) => {
              if (entries[0]?.isIntersecting) anim.play()
              else anim.pause()
            },
            { threshold: 0.05 }
          )
          observer.observe(container)
        }
        return () => {
          observer?.disconnect()
          anim.destroy()
        }
      } catch (err) {
        console.warn('Lottie render error:', err)
      }
    }
  }, [payload])

  const emojiTitle = fallback ? `${fallback} (ID: ${documentId})` : `Custom Emoji (ID: ${documentId})`

  if (payload?.format === 'lottie') {
    return (
      <span
        ref={animContainerRef}
        className={className}
        title={emojiTitle}
        data-custom-emoji-id={documentId}
        data-custom-emoji-char={fallback || '✨'}
      />
    )
  }

  if (payload?.format === 'video' && payload.url) {
    return (
      <video
        src={payload.url}
        autoPlay
        loop
        muted
        playsInline
        className={className}
        title={emojiTitle}
        data-custom-emoji-id={documentId}
        data-custom-emoji-char={fallback || '✨'}
      />
    )
  }

  if (payload?.url && !hasError) {
    return (
      <img
        src={payload.url}
        alt={fallback || 'emoji'}
        className={className}
        loading="lazy"
        draggable={false}
        title={emojiTitle}
        data-custom-emoji-id={documentId}
        data-custom-emoji-char={fallback || '✨'}
        onError={() => setHasError(true)}
      />
    )
  }

  return (
    <span
      className="inline-block"
      title={emojiTitle}
      data-custom-emoji-id={documentId}
      data-custom-emoji-char={fallback || '⭐'}
    >
      {fallback || '⭐'}
    </span>
  )
})
