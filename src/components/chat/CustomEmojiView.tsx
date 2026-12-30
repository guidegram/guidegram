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

type WorkerResultMsg = {
  type: 'ready' | 'unsupported' | 'error' | 'decompressed'
  id: string
}

let sharedLottieWorker: Worker | null = null
let workerDisabled = false
let nextWorkerAnimId = 1
const workerCallbacks = new Map<string, (msg: WorkerResultMsg) => void>()

function supportsOffscreenLottieWorker(): boolean {
  if (workerDisabled) return false
  return (
    typeof window !== 'undefined' &&
    typeof Worker !== 'undefined' &&
    typeof OffscreenCanvas !== 'undefined' &&
    typeof HTMLCanvasElement !== 'undefined' &&
    typeof HTMLCanvasElement.prototype.transferControlToOffscreen === 'function'
  )
}

function getSharedLottieWorker(): Worker | null {
  if (!supportsOffscreenLottieWorker()) return null
  if (sharedLottieWorker) return sharedLottieWorker
  try {
    const worker = new Worker(new URL('../../workers/lottieWorker.ts', import.meta.url), {
      type: 'module',
    })
    worker.addEventListener('message', (event: MessageEvent<WorkerResultMsg>) => {
      const msg = event.data
      if (!msg?.id) return
      const cb = workerCallbacks.get(msg.id)
      if (cb) cb(msg)
    })
    worker.addEventListener('error', () => {
      workerDisabled = true
      for (const cb of workerCallbacks.values()) {
        cb({ type: 'unsupported', id: '' })
      }
      workerCallbacks.clear()
      try {
        worker.terminate()
      } catch {}
      sharedLottieWorker = null
    })
    sharedLottieWorker = worker
    return worker
  } catch {
    workerDisabled = true
    return null
  }
}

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
  const [useMainThreadFallback, setUseMainThreadFallback] = useState(
    () => !supportsOffscreenLottieWorker() || renderer === 'svg'
  )
  const animContainerRef = useRef<HTMLSpanElement | null>(null)
  const offscreenCanvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    let active = true
    setHasError(false)
    setUseMainThreadFallback(!supportsOffscreenLottieWorker() || renderer === 'svg')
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
  }, [accountId, documentId, cacheKey, renderer])

  // OffscreenCanvas WebWorker Lottie path (CAP-017)
  useEffect(() => {
    if (
      payload?.format !== 'lottie' ||
      useMainThreadFallback ||
      !offscreenCanvasRef.current
    ) {
      return
    }
    if (!isValidLottieData(payload.data)) {
      setHasError(true)
      return
    }

    const worker = getSharedLottieWorker()
    if (!worker) {
      setUseMainThreadFallback(true)
      return
    }

    const canvas = offscreenCanvasRef.current
    let offscreen: OffscreenCanvas
    try {
      const rect = canvas.getBoundingClientRect()
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      const sizeW = Math.max(24, Math.round((rect.width || 24) * dpr))
      const sizeH = Math.max(24, Math.round((rect.height || 24) * dpr))
      canvas.width = sizeW
      canvas.height = sizeH
      offscreen = canvas.transferControlToOffscreen()
    } catch {
      setUseMainThreadFallback(true)
      return
    }

    const animId = `ce-${nextWorkerAnimId++}`
    let cancelled = false
    let observer: IntersectionObserver | null = null

    workerCallbacks.set(animId, (msg) => {
      if (cancelled) return
      if (msg.type === 'unsupported' || msg.type === 'error') {
        workerCallbacks.delete(animId)
        setUseMainThreadFallback(true)
      }
    })

    try {
      worker.postMessage(
        {
          type: 'mount',
          id: animId,
          canvas: offscreen,
          animationData: cloneLottieData(payload.data),
          dpr: Math.min(2, window.devicePixelRatio || 1),
          loop: true,
          autoplay: true,
        },
        [offscreen]
      )
    } catch {
      workerCallbacks.delete(animId)
      setUseMainThreadFallback(true)
      return
    }

    if (typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        (entries) => {
          worker.postMessage({
            type: entries[0]?.isIntersecting ? 'play' : 'pause',
            id: animId,
          })
        },
        { threshold: 0.05 }
      )
      observer.observe(canvas)
    }

    return () => {
      cancelled = true
      observer?.disconnect()
      observer = null
      workerCallbacks.delete(animId)
      try {
        worker.postMessage({ type: 'destroy', id: animId })
      } catch {}
    }
  }, [payload, useMainThreadFallback])

  // Main-thread lottie-web graceful fallback
  useEffect(() => {
    if (
      payload?.format === 'lottie' &&
      useMainThreadFallback &&
      animContainerRef.current
    ) {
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
  }, [payload, effectiveRenderer, useMainThreadFallback])

  const emojiTitle = fallback ? `${fallback} (ID: ${documentId})` : `Custom Emoji (ID: ${documentId})`

  if (payload?.format === 'lottie' && !hasError) {
    if (!useMainThreadFallback) {
      return (
        <canvas
          key={`oc-${cacheKey}`}
          ref={offscreenCanvasRef}
          className={className}
          title={emojiTitle}
          data-custom-emoji-id={documentId}
          data-custom-emoji-char={fallback || '✨'}
        />
      )
    }
    return (
      <span
        key={`mt-${cacheKey}`}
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
