import React, { useEffect, useRef, useState } from 'react'
import { CustomEmojiPayload } from '../../types/telegram'

type LottieLib = typeof import('lottie-web').default
let cachedLottiePromise: Promise<LottieLib> | null = null
const getLottie = (): Promise<LottieLib> =>
  (cachedLottiePromise ??= import('lottie-web').then(
    (m) => m.default ?? (m as unknown as LottieLib)
  ))

const MAX_CUSTOM_EMOJI_CACHE = 100
export const customEmojiPayloadCache = new Map<string, CustomEmojiPayload>()
const inFlightCustomEmojiRequests = new Map<string, Promise<CustomEmojiPayload | null>>()

if (typeof window !== 'undefined' && (window as any).guidegram?.on) {
  ;(window as any).guidegram.on('system:memory-trim', () => {
    customEmojiPayloadCache.clear()
  })
  ;(window as any).guidegram.on('telegram:account-updated', (ev: any) => {
    const acc = ev?.account
    if (acc?.id && acc.status === 'unauthorized') {
      const prefix = `${acc.id}_`
      for (const key of customEmojiPayloadCache.keys()) {
        if (key.startsWith(prefix)) customEmojiPayloadCache.delete(key)
      }
    }
  })
}

function getBoundedCustomEmojiCache(key: string): CustomEmojiPayload | undefined {
  const existing = customEmojiPayloadCache.get(key)
  if (!existing) return undefined
  customEmojiPayloadCache.delete(key)
  customEmojiPayloadCache.set(key, existing)
  return existing
}

function setBoundedCustomEmojiCache(key: string, value: CustomEmojiPayload) {
  if (customEmojiPayloadCache.has(key)) customEmojiPayloadCache.delete(key)
  while (customEmojiPayloadCache.size >= MAX_CUSTOM_EMOJI_CACHE) {
    const oldest = customEmojiPayloadCache.keys().next().value
    if (oldest === undefined) break
    customEmojiPayloadCache.delete(oldest)
  }
  customEmojiPayloadCache.set(key, value)
}

function isValidLottieData(data: unknown): data is Record<string, unknown> {
  return Boolean(
    data &&
      typeof data === 'object' &&
      Array.isArray((data as { layers?: unknown }).layers) &&
      (data as { layers: unknown[] }).layers.length > 0
  )
}

function cloneLottieData(data: Record<string, unknown>): Record<string, unknown> {
  try {
    return typeof structuredClone === 'function'
      ? structuredClone(data)
      : JSON.parse(JSON.stringify(data))
  } catch {
    return data
  }
}

export const CustomEmojiView = React.memo<{
  accountId: string
  documentId: string
  fallback?: string
  className?: string
  compact?: boolean
  renderer?: 'svg' | 'canvas'
}>(({ accountId, documentId, fallback, className = 'inline-block w-[1.25em] h-[1.25em] align-[-0.2em] object-contain mx-0.5 select-none', compact = false, renderer }) => {
  const effectiveRenderer = renderer ?? (compact ? 'canvas' : 'svg')
  const cacheKey = `${accountId}_${documentId}`
  const [payload, setPayload] = useState<CustomEmojiPayload | null>(() => getBoundedCustomEmojiCache(cacheKey) || null)
  const [hasError, setHasError] = useState(false)
  const animContainerRef = useRef<HTMLSpanElement | null>(null)

  useEffect(() => {
    let active = true
    setHasError(false)
    if (!documentId || !accountId) {
      setPayload(null)
      return
    }
    const cached = getBoundedCustomEmojiCache(cacheKey)
    if (cached) {
      setPayload(cached)
      return
    }

    setPayload(null)
    let req = inFlightCustomEmojiRequests.get(cacheKey)
    if (!req) {
      if (window.guidegram?.getCustomEmojiData) {
        req = window.guidegram
          .getCustomEmojiData(accountId, documentId)
          .then((res) => res || null)
          .catch(() => null)
      } else if (window.guidegram?.getCustomEmojiUrl) {
        req = window.guidegram
          .getCustomEmojiUrl(accountId, documentId)
          .then((url): CustomEmojiPayload | null => (url ? { format: 'image', url } : null))
          .catch(() => null)
      } else {
        setHasError(true)
        return
      }
      inFlightCustomEmojiRequests.set(cacheKey, req)
      req.finally(() => {
        if (inFlightCustomEmojiRequests.get(cacheKey) === req) {
          inFlightCustomEmojiRequests.delete(cacheKey)
        }
      })
    }

    req.then((res) => {
      if (!active) return
      if (res && (res.format === 'lottie' ? isValidLottieData(res.data) : Boolean(res.url))) {
        setBoundedCustomEmojiCache(cacheKey, res)
        setPayload(res)
      } else {
        setHasError(true)
      }
    })

    return () => { active = false }
  }, [accountId, documentId, cacheKey])

  useEffect(() => {
    if (payload?.format === 'lottie' && animContainerRef.current) {
      if (!isValidLottieData(payload.data)) {
        setHasError(true)
        return
      }
      const lottieData = payload.data
      const container = animContainerRef.current
      container.innerHTML = ''
      let cancelled = false
      let anim: ReturnType<LottieLib['loadAnimation']> | null = null
      let observer: IntersectionObserver | null = null

      getLottie()
        .then((lottie) => {
          if (cancelled || !animContainerRef.current) return
          try {
            const loadedAnim = lottie.loadAnimation({
              container,
              renderer: effectiveRenderer,
              loop: true,
              autoplay: true,
              animationData: cloneLottieData(lottieData),
            })
            anim = loadedAnim
            if (typeof IntersectionObserver !== 'undefined') {
              observer = new IntersectionObserver(
                (entries) => {
                  if (entries[0]?.isIntersecting) loadedAnim.play()
                  else loadedAnim.pause()
                },
                { threshold: 0.05 }
              )
              observer.observe(container)
            }
          } catch (err) {
            if (!cancelled) {
              setHasError(true)
              console.warn('Lottie render error:', err)
            }
          }
        })
        .catch((err) => {
          if (!cancelled) {
            setHasError(true)
            console.warn('Lottie load error:', err)
          }
        })

      return () => {
        cancelled = true
        observer?.disconnect()
        observer = null
        anim?.destroy()
        anim = null
      }
    }
  }, [payload, effectiveRenderer])

  const emojiTitle = fallback ? `${fallback} (ID: ${documentId})` : `Custom Emoji (ID: ${documentId})`

  if (payload?.format === 'lottie' && !hasError) {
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

  if (payload?.format === 'video' && payload.url && !hasError) {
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
        onError={() => setHasError(true)}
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
