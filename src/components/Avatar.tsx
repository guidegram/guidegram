import React, { useState, useEffect, useRef } from 'react'
import { Bookmark } from 'lucide-react'

export interface AvatarProps {
  peerId?: string
  accountId?: string
  title?: string
  initials?: string
  avatarUrl?: string
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl'
  isChannel?: boolean
  isForum?: boolean
  isSavedMessages?: boolean
  shape?: 'circle' | 'squircle' | 'droplet'
  pauseAnimated?: boolean
  className?: string
  onClick?: (e: React.MouseEvent<HTMLDivElement | HTMLImageElement | HTMLVideoElement | HTMLCanvasElement>) => void
}

const pauseAnimatedSubscribers = new Set<(paused: boolean) => void>()
let pauseAnimatedListenerAttached = false

function readPauseAnimatedAvatars(): boolean {
  if (typeof window === 'undefined') return false
  try {
    return window.localStorage.getItem('guidegram_pause_animated_avatars') === '1'
  } catch {
    return false
  }
}

function subscribePauseAnimatedAvatars(cb: (paused: boolean) => void): () => void {
  if (!pauseAnimatedListenerAttached && typeof window !== 'undefined') {
    pauseAnimatedListenerAttached = true
    window.addEventListener('guidegram:power-usage-changed', (ev: Event) => {
      const detail = (ev as CustomEvent<{ pauseAnimatedAvatars?: boolean }>).detail
      const next = typeof detail?.pauseAnimatedAvatars === 'boolean' ? detail.pauseAnimatedAvatars : readPauseAnimatedAvatars()
      for (const fn of pauseAnimatedSubscribers) fn(next)
    })
    window.addEventListener('storage', (ev: StorageEvent) => {
      if (ev.key === 'guidegram_pause_animated_avatars') {
        const next = ev.newValue === '1'
        for (const fn of pauseAnimatedSubscribers) fn(next)
      }
    })
  }
  pauseAnimatedSubscribers.add(cb)
  return () => {
    pauseAnimatedSubscribers.delete(cb)
  }
}

function isVideoAvatarUrl(url: string | null): boolean {
  if (!url) return false
  return /^data:video\//i.test(url) || /\.(mp4|webm)(?:[?#]|$)/i.test(url)
}

function isAnimatedGifUrl(url: string | null): boolean {
  if (!url) return false
  return /^data:image\/gif/i.test(url) || /\.gif(?:[?#]|$)/i.test(url)
}

// In-memory module cache to avoid refetching avatars across renders (only holds crystal-clear HD photos)
const avatarMemoryCache = new Map<string, string>()
// Module-level deduplicator for in-flight photo requests
const pendingAvatarRequests = new Map<string, Promise<string | null>>()
// Bounded concurrency queue + scroll-idle deferral for all getProfilePhoto IPC calls
const MAX_CONCURRENT_AVATAR_FETCHES = 3
const AVATAR_SCROLL_IDLE_MS = 120

interface QueuedAvatarEntry {
  accountId: string
  peerId: string
  listeners: Set<(url: string | null) => void>
}

const queuedAvatarFetches = new Map<string, QueuedAvatarEntry>()
let activeAvatarFetchCount = 0
let lastAvatarScrollTs = 0
let avatarDrainTimer: ReturnType<typeof setTimeout> | null = null
let scrollTrackerAttached = false

function ensureAvatarScrollTracker() {
  if (scrollTrackerAttached || typeof window === 'undefined') return
  scrollTrackerAttached = true
  window.addEventListener(
    'scroll',
    () => {
      lastAvatarScrollTs = typeof performance !== 'undefined' ? performance.now() : Date.now()
    },
    { passive: true, capture: true }
  )
}

function getElapsedSinceLastScroll(): number {
  if (lastAvatarScrollTs <= 0) return AVATAR_SCROLL_IDLE_MS
  const now = typeof performance !== 'undefined' ? performance.now() : Date.now()
  return now - lastAvatarScrollTs
}

function scheduleAvatarQueueDrain() {
  if (avatarDrainTimer !== null || queuedAvatarFetches.size === 0) return
  const elapsed = getElapsedSinceLastScroll()
  const delay = elapsed < AVATAR_SCROLL_IDLE_MS ? Math.ceil(AVATAR_SCROLL_IDLE_MS - elapsed) : 0
  avatarDrainTimer = setTimeout(() => {
    avatarDrainTimer = null
    drainAvatarQueue()
  }, delay)
}

function drainAvatarQueue() {
  if (typeof window === 'undefined' || !window.guidegram?.getProfilePhoto) return
  if (queuedAvatarFetches.size === 0) return
  if (getElapsedSinceLastScroll() < AVATAR_SCROLL_IDLE_MS) {
    scheduleAvatarQueueDrain()
    return
  }

  while (
    activeAvatarFetchCount < MAX_CONCURRENT_AVATAR_FETCHES &&
    queuedAvatarFetches.size > 0
  ) {
    const nextIter = queuedAvatarFetches.entries().next()
    if (nextIter.done) break
    const [reqKey, entry] = nextIter.value
    queuedAvatarFetches.delete(reqKey)
    if (entry.listeners.size === 0) continue

    activeAvatarFetchCount += 1
    let fetchPromise = pendingAvatarRequests.get(reqKey)
    if (!fetchPromise) {
      fetchPromise = window.guidegram
        .getProfilePhoto(entry.accountId, entry.peerId)
        .catch(() => null)
        .finally(() => {
          pendingAvatarRequests.delete(reqKey)
        })
      pendingAvatarRequests.set(reqKey, fetchPromise)
    }

    fetchPromise
      .then((result) => {
        for (const listener of entry.listeners) {
          listener(result)
        }
      })
      .finally(() => {
        activeAvatarFetchCount = Math.max(0, activeAvatarFetchCount - 1)
        scheduleAvatarQueueDrain()
      })
  }
}

function enqueueAvatarFetch(
  reqKey: string,
  accountId: string,
  peerId: string,
  onResult: (url: string | null) => void
): () => void {
  ensureAvatarScrollTracker()
  const inFlight = pendingAvatarRequests.get(reqKey)
  if (inFlight) {
    let active = true
    inFlight.then((res) => {
      if (active) onResult(res)
    })
    return () => {
      active = false
    }
  }

  let entry = queuedAvatarFetches.get(reqKey)
  if (!entry) {
    entry = { accountId, peerId, listeners: new Set() }
    queuedAvatarFetches.set(reqKey, entry)
  }
  entry.listeners.add(onResult)
  scheduleAvatarQueueDrain()

  return () => {
    const current = queuedAvatarFetches.get(reqKey)
    if (current) {
      current.listeners.delete(onResult)
      if (current.listeners.size === 0) {
        queuedAvatarFetches.delete(reqKey)
      }
    }
  }
}
// Singleton IPC event dispatcher so 50+ mounted avatars share one listener instead of leaking
const avatarUpdateSubscribers = new Map<string, Set<(url: string | null) => void>>()
let avatarGlobalUnsub: (() => void) | null = null

const isHdPhoto = (url?: string | null): boolean => {
  if (!url || typeof url !== 'string') return false
  if (url.endsWith('base64,')) return false
  if (!url.startsWith('data:image/')) return url.length > 20
  return url.length >= 2000
}

function subscribeAvatarUpdate(key: string, cb: (url: string | null) => void): () => void {
  if (!avatarGlobalUnsub && typeof window !== 'undefined' && window.guidegram?.on) {
    avatarGlobalUnsub = window.guidegram.on(
      'telegram:user-avatar-updated',
      (payload: { accountId: string; userId?: string; peerId?: string; avatarUrl?: string }) => {
        if (!payload?.accountId) return
        const targetKeys = new Set<string>()
        if (payload.userId) targetKeys.add(`${payload.accountId}_${payload.userId}`)
        if (payload.peerId) targetKeys.add(`${payload.accountId}_${payload.peerId}`)
        if (targetKeys.size === 0) return

        const nextUrl = payload.avatarUrl || null
        for (const k of targetKeys) {
          if (nextUrl) {
            if (isHdPhoto(nextUrl)) avatarMemoryCache.set(k, nextUrl)
          } else {
            avatarMemoryCache.delete(k)
          }
          const subs = avatarUpdateSubscribers.get(k)
          if (subs) {
            for (const fn of subs) fn(nextUrl)
          }
        }
      }
    )
  }

  let subs = avatarUpdateSubscribers.get(key)
  if (!subs) {
    subs = new Set()
    avatarUpdateSubscribers.set(key, subs)
  }
  subs.add(cb)

  return () => {
    const current = avatarUpdateSubscribers.get(key)
    if (current) {
      current.delete(cb)
      if (current.size === 0) avatarUpdateSubscribers.delete(key)
    }
    if (avatarUpdateSubscribers.size === 0 && avatarGlobalUnsub) {
      avatarGlobalUnsub()
      avatarGlobalUnsub = null
    }
  }
}

export const Avatar: React.FC<AvatarProps> = ({
  peerId,
  accountId,
  title = 'Chat',
  initials,
  avatarUrl,
  size = 'md',
  isChannel,
  isForum,
  isSavedMessages,
  shape,
  pauseAnimated,
  className = '',
  onClick,
}) => {
  const isSaved = Boolean(
    isSavedMessages ||
    title === 'Saved Messages' ||
    title === 'پیام‌های ذخیره‌شده' ||
    peerId === 'self' ||
    peerId === 'me'
  )

  const cacheKey = accountId && peerId ? `${accountId}_${peerId}` : null
  const cachedUrl = cacheKey ? avatarMemoryCache.get(cacheKey) || null : null

  const isPropValid = Boolean(
    avatarUrl &&
      typeof avatarUrl === 'string' &&
      avatarUrl.trim().length > 30 &&
      !avatarUrl.endsWith('base64,')
  )

  // Derived effective avatar URL with negative caching support
  const effectiveUrl = React.useMemo(() => {
    if (cachedUrl && cachedUrl !== 'NO_PHOTO') return cachedUrl
    if (isPropValid) return avatarUrl!
    if (cachedUrl === 'NO_PHOTO') return null
    return null
  }, [cachedUrl, isPropValid, avatarUrl])

  const [currentUrl, setCurrentUrl] = useState<string | null>(effectiveUrl)
  const [hasError, setHasError] = useState(false)
  const [storedPauseAnimated, setStoredPauseAnimated] = useState<boolean>(() => readPauseAnimatedAvatars())
  const [frozenGifReady, setFrozenGifReady] = useState(false)
  const videoAvatarRef = useRef<HTMLVideoElement | null>(null)
  const gifCanvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    if (typeof pauseAnimated === 'boolean') return
    return subscribePauseAnimatedAvatars(setStoredPauseAnimated)
  }, [pauseAnimated])

  const isAnimatedPaused = typeof pauseAnimated === 'boolean' ? pauseAnimated : storedPauseAnimated

  // React state synchronization for prop updates
  const [prevAvatarUrlProp, setPrevAvatarUrlProp] = useState<string | undefined>(avatarUrl)
  if (avatarUrl !== prevAvatarUrlProp) {
    setPrevAvatarUrlProp(avatarUrl)
    if (cacheKey && (!avatarUrl || avatarUrl === '')) {
      avatarMemoryCache.delete(cacheKey)
    }
  }

  // Real-time avatar update listener via module-level singleton dispatcher
  useEffect(() => {
    if (!cacheKey || !window.guidegram?.on) return
    return subscribeAvatarUpdate(cacheKey, (nextUrl) => {
      if (nextUrl) {
        setCurrentUrl(nextUrl)
        setHasError(false)
      } else {
        setCurrentUrl(null)
      }
    })
  }, [cacheKey])

  // Synchronize state when effective URL changes (without setState during render)
  useEffect(() => {
    setCurrentUrl(effectiveUrl)
    setHasError(false)
    setFrozenGifReady(false)
  }, [effectiveUrl])

  useEffect(() => {
    const vid = videoAvatarRef.current
    if (!vid) return
    if (isAnimatedPaused) {
      try {
        vid.pause()
      } catch {}
    } else {
      vid.play().catch(() => {})
    }
  }, [isAnimatedPaused, currentUrl])

  // Lazy fetch full photo through bounded concurrency queue + scroll-idle deferral
  useEffect(() => {
    if (!accountId || !peerId || !cacheKey || !window.guidegram?.getProfilePhoto) return
    // If already cached (including negative result), skip IPC fetch
    if (avatarMemoryCache.has(cacheKey)) return
    // For regular list sizes, skip IPC fetch when a valid avatarUrl/strippedThumb is already provided
    if (size !== 'lg' && size !== 'xl' && (isPropValid || isHdPhoto(avatarUrl))) return
    // For large avatar views (lg, xl), skip only if already HD
    if ((size === 'lg' || size === 'xl') && isHdPhoto(avatarUrl)) return

    let isMounted = true
    const reqKey = `${accountId}_${peerId}`
    const cancelQueued = enqueueAvatarFetch(reqKey, accountId, peerId, (photoDataUrl) => {
      if (!isMounted) return
      if (isHdPhoto(photoDataUrl)) {
        avatarMemoryCache.set(cacheKey, photoDataUrl!)
        setCurrentUrl(photoDataUrl!)
        setHasError(false)
      } else if (photoDataUrl && photoDataUrl.length > 30) {
        if (!isPropValid) {
          setCurrentUrl(photoDataUrl)
          setHasError(false)
        }
      } else if (!isPropValid) {
        // Negative caching only when peer has no photo/thumb at all; keep retryable if a strippedThumb exists
        avatarMemoryCache.set(cacheKey, 'NO_PHOTO')
        setCurrentUrl(null)
      }
    })

    return () => {
      isMounted = false
      cancelQueued()
    }
  }, [accountId, peerId, cacheKey, isPropValid, avatarUrl, size])

  const safeInitials =
    initials ||
    (title.trim().length > 0 ? title.trim().substring(0, 2).toUpperCase() : 'C')

  const resolvedShape: 'circle' | 'squircle' | 'droplet' =
    shape || (isChannel ? 'droplet' : isForum ? 'squircle' : 'circle')

  const dimensionClasses = {
    xs: 'w-6 h-6 text-[10px]',
    sm: 'w-8 h-8 text-xs',
    md: 'w-11 h-11 text-xs',
    lg: 'w-12 h-12 text-sm font-bold',
    xl: 'w-24 h-24 text-2xl font-black shadow-glow',
  }[size]

  let shapeClasses = 'rounded-full border border-white/10'
  if (resolvedShape === 'squircle') {
    const squircleRadius = {
      xs: 'rounded-md',
      sm: 'rounded-lg',
      md: 'rounded-2xl',
      lg: 'rounded-2xl',
      xl: 'rounded-3xl',
    }[size]
    shapeClasses = `${squircleRadius} border border-white/10`
  } else if (resolvedShape === 'droplet') {
    shapeClasses = 'rounded-[44%_56%_52%_48%/46%_46%_54%_54%] border border-white/15'
  }

  const cursorClass = onClick ? 'cursor-pointer hover:opacity-90 transition-opacity' : ''

  if (isSaved) {
    const iconSizeClasses = {
      xs: 'w-3 h-3',
      sm: 'w-4 h-4',
      md: 'w-5 h-5',
      lg: 'w-6 h-6',
      xl: 'w-10 h-10',
    }[size]
    return (
      <div
        onClick={onClick}
        title="Saved Messages"
        className={`${dimensionClasses} ${shapeClasses} bg-gradient-to-tr from-primary-600 via-primary-500 to-accent-cyan text-white flex items-center justify-center shrink-0 select-none shadow-sm ${cursorClass} ${className}`}
      >
        <Bookmark className={`${iconSizeClasses} fill-current text-white`} />
      </div>
    )
  }

  const isValidUrl =
    Boolean(currentUrl) &&
    typeof currentUrl === 'string' &&
    currentUrl.trim().length > 30 &&
    !currentUrl.endsWith('base64,')

  if (isValidUrl && !hasError) {
    if (isVideoAvatarUrl(currentUrl)) {
      return (
        <video
          ref={videoAvatarRef}
          src={currentUrl!}
          autoPlay={!isAnimatedPaused}
          loop={!isAnimatedPaused}
          muted
          playsInline
          preload="metadata"
          data-animated-paused={isAnimatedPaused ? 'true' : 'false'}
          onLoadedData={(e) => {
            if (isAnimatedPaused) {
              try {
                e.currentTarget.pause()
              } catch {}
            }
          }}
          onClick={onClick}
          onError={() => setHasError(true)}
          className={`${dimensionClasses} ${shapeClasses} object-cover shrink-0 select-none ${isAnimatedPaused ? 'animate-none' : ''} ${cursorClass} ${className}`}
        />
      )
    }

    if (isAnimatedPaused && isAnimatedGifUrl(currentUrl)) {
      return (
        <>
          <canvas
            ref={gifCanvasRef}
            data-animated-paused="true"
            onClick={onClick}
            className={`${dimensionClasses} ${shapeClasses} object-cover shrink-0 select-none ${frozenGifReady ? '' : 'hidden'} ${cursorClass} ${className}`}
          />
          <img
            src={currentUrl!}
            alt=""
            decoding="async"
            loading="lazy"
            data-animated-paused="true"
            onClick={onClick}
            onError={() => setHasError(true)}
            onLoad={(e) => {
              const img = e.currentTarget
              const canvas = gifCanvasRef.current
              if (!canvas) return
              try {
                canvas.width = img.naturalWidth || 64
                canvas.height = img.naturalHeight || 64
                const ctx = canvas.getContext('2d')
                if (ctx) {
                  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
                  setFrozenGifReady(true)
                }
              } catch {
                // Keep static fallback if canvas cannot read cross-origin pixels
              }
            }}
            className={`${dimensionClasses} ${shapeClasses} object-cover shrink-0 select-none animate-none ${frozenGifReady ? 'hidden' : ''} ${cursorClass} ${className}`}
          />
        </>
      )
    }

    return (
      <img
        src={currentUrl!}
        alt=""
        decoding="async"
        loading="lazy"
        data-animated-paused={isAnimatedPaused ? 'true' : 'false'}
        onClick={onClick}
        onError={() => setHasError(true)}
        className={`${dimensionClasses} ${shapeClasses} object-cover shrink-0 select-none ${isAnimatedPaused ? 'animate-none' : ''} ${cursorClass} ${className}`}
      />
    )
  }

  return (
    <div
      onClick={onClick}
      className={`${dimensionClasses} ${shapeClasses} bg-gradient-to-tr from-primary-600 via-primary-500 to-accent-cyan text-white font-bold flex items-center justify-center shrink-0 select-none shadow-sm ${cursorClass} ${className}`}
    >
      <span>{safeInitials}</span>
    </div>
  )
}
