import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react'

export interface VirtualItem {
  index: number
  key: string | number
  start: number
  size: number
}

export interface VirtualScrollToOptions {
  align?: 'start' | 'center' | 'end' | 'auto'
  behavior?: ScrollBehavior
  offset?: number
}

export interface UseVirtualListOptions {
  scopeKey?: string | number
  count: number
  scrollElementRef: React.RefObject<HTMLElement | null>
  estimateSize: (index: number) => number
  overscan?: number
  getItemKey: (index: number) => string | number
  fixedSize?: number
  paddingStart?: number
  paddingEnd?: number
  gap?: number
  anchorToBottomOnResize?: boolean
}

export interface UseVirtualListResult {
  totalSize: number
  virtualItems: VirtualItem[]
  measureElement: (el: HTMLElement | null) => void
  scrollToIndex: (index: number, opts?: VirtualScrollToOptions) => void
  scrollToKey: (key: string | number, opts?: VirtualScrollToOptions) => boolean
  getItemOffset: (index: number) => number
  getItemSize: (index: number) => number
  getKeyOffset: (key: string | number) => number | null
  getVisibleRange: () => { startIndex: number; endIndex: number }
  findIndexAtOffset: (offset: number) => number
  syncScrollPosition: () => void
}

function clampIndex(index: number, count: number): number {
  if (count <= 0) return 0
  if (index < 0) return 0
  if (index >= count) return count - 1
  return index
}

export function useVirtualList(options: UseVirtualListOptions): UseVirtualListResult {
  const {
    scopeKey,
    count,
    scrollElementRef,
    estimateSize,
    overscan = 6,
    getItemKey,
    fixedSize,
    paddingStart = 0,
    paddingEnd = 0,
    gap = 0,
    anchorToBottomOnResize = false,
  } = options

  const isFixed = typeof fixedSize === 'number' && fixedSize > 0
  const [scrollTop, setScrollTop] = useState(0)
  const [viewportHeight, setViewportHeight] = useState(640)
  const [measureVersion, setMeasureVersion] = useState(0)

  const measuredSizesRef = useRef<Map<string | number, number>>(new Map())
  const observedElementsRef = useRef<Map<string, HTMLElement>>(new Map())
  const elementKeyRef = useRef<WeakMap<Element, string | number>>(new WeakMap())
  const stringToRealKeyRef = useRef<Map<string, string | number>>(new Map())
  const sizesBufRef = useRef<Float64Array>(new Float64Array(0))
  const offsetsBufRef = useRef<Float64Array>(new Float64Array(1))
  const prevScopeKeyRef = useRef<string | number | undefined>(scopeKey)
  const scrollTopRef = useRef(0)
  const prevScrollTopForDirRef = useRef(0)
  const scrollDirRef = useRef<'up' | 'down' | 'idle'>('idle')
  const viewportHeightRef = useRef(640)
  const totalSizeRef = useRef(0)
  const lastScrollEventTsRef = useRef(0)
  const renderedWindowRef = useRef<{ start: number; end: number; totalSize: number }>({
    start: 0,
    end: -1,
    totalSize: 0,
  })
  const anchorToBottomRef = useRef(anchorToBottomOnResize)
  anchorToBottomRef.current = anchorToBottomOnResize

  if (prevScopeKeyRef.current !== scopeKey) {
    prevScopeKeyRef.current = scopeKey
    measuredSizesRef.current.clear()
    stringToRealKeyRef.current.clear()
    scrollDirRef.current = 'idle'
    prevScrollTopForDirRef.current = 0
  }

  // Key lookup tables rebuilt ONLY when scopeKey/count/getItemKey change (never on ResizeObserver or scroll)
  const keyMapping = useMemo(() => {
    const keys: Array<string | number> = new Array(count)
    const keyToIndex = new Map<string | number, number>()
    const strToRealKey = new Map<string, string | number>()
    for (let i = 0; i < count; i++) {
      const key = getItemKey(i)
      keys[i] = key
      keyToIndex.set(key, i)
      strToRealKey.set(String(key), key)
    }
    const measured = measuredSizesRef.current
    if (!isFixed && measured.size > Math.max(count * 2, 1600)) {
      for (const cachedKey of measured.keys()) {
        if (!keyToIndex.has(cachedKey)) measured.delete(cachedKey)
      }
    }
    return { keys, keyToIndex, strToRealKey }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scopeKey, count, isFixed, getItemKey])

  // Initial/structural prefix-sum layout geometry using persistent typed arrays
  const structuralTotalSize = useMemo(() => {
    if (count === 0) return 0
    if (isFixed) {
      return paddingStart + count * (fixedSize as number) + Math.max(0, count - 1) * gap + paddingEnd
    }
    if (sizesBufRef.current.length < count) {
      sizesBufRef.current = new Float64Array(Math.max(count, 64))
    }
    if (offsetsBufRef.current.length < count + 1) {
      offsetsBufRef.current = new Float64Array(Math.max(count + 1, 65))
    }
    const sizes = sizesBufRef.current
    const offsets = offsetsBufRef.current
    const measured = measuredSizesRef.current
    offsets[0] = paddingStart
    let cursor = paddingStart
    for (let i = 0; i < count; i++) {
      const known = measured.get(keyMapping.keys[i])
      const rawSize = known !== undefined ? known : estimateSize(i)
      const size = rawSize > 0 ? rawSize : 1
      sizes[i] = size
      offsets[i] = cursor
      cursor += size + (i < count - 1 ? gap : 0)
    }
    offsets[count] = cursor
    return cursor + paddingEnd
  }, [isFixed, count, fixedSize, paddingStart, paddingEnd, gap, estimateSize, keyMapping])

  const totalSize = useMemo(() => {
    if (count === 0) return 0
    if (isFixed) return structuralTotalSize
    return offsetsBufRef.current[count] + paddingEnd
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count, isFixed, structuralTotalSize, paddingEnd, measureVersion])

  const keyMappingRef = useRef(keyMapping)
  keyMappingRef.current = keyMapping
  totalSizeRef.current = totalSize
  stringToRealKeyRef.current = keyMapping.strToRealKey

  const getItemOffset = useCallback(
    (index: number): number => {
      if (count <= 0) return paddingStart
      const clamped = clampIndex(index, count)
      if (isFixed) return paddingStart + clamped * ((fixedSize as number) + gap)
      return offsetsBufRef.current[clamped]
    },
    [count, isFixed, fixedSize, gap, paddingStart]
  )

  const getItemSize = useCallback(
    (index: number): number => {
      if (count <= 0) return 0
      const clamped = clampIndex(index, count)
      if (isFixed) return fixedSize as number
      return sizesBufRef.current[clamped] || estimateSize(clamped)
    },
    [count, isFixed, fixedSize, estimateSize]
  )

  const getKeyOffset = useCallback(
    (key: string | number): number | null => {
      const idx = keyMappingRef.current.keyToIndex.get(key)
      return idx === undefined ? null : getItemOffset(idx)
    },
    [getItemOffset]
  )

  const findIndexAtOffset = useCallback(
    (offset: number): number => {
      const n = keyMappingRef.current.keys.length
      if (n === 0 || offset <= paddingStart) return 0
      if (isFixed) {
        const stride = (fixedSize as number) + gap
        return stride <= 0 ? 0 : clampIndex(Math.floor((offset - paddingStart) / stride), n)
      }
      const offsets = offsetsBufRef.current
      const sizes = sizesBufRef.current
      let low = 0
      let high = n - 1
      let result = n - 1
      while (low <= high) {
        const mid = (low + high) >> 1
        if (offsets[mid] + sizes[mid] > offset) {
          result = mid
          high = mid - 1
        } else {
          low = mid + 1
        }
      }
      return result
    },
    [isFixed, fixedSize, gap, paddingStart]
  )

  useLayoutEffect(() => {
    const el = scrollElementRef.current
    if (!el) return

    const syncMetrics = () => {
      const nextTop = el.scrollTop
      const nextHeight = el.clientHeight > 0 ? el.clientHeight : 640
      scrollTopRef.current = nextTop
      prevScrollTopForDirRef.current = nextTop
      viewportHeightRef.current = nextHeight
      setScrollTop(nextTop)
      setViewportHeight(nextHeight)
    }
    syncMetrics()

    let rafId = 0
    const handleScroll = () => {
      lastScrollEventTsRef.current = performance.now()
      const nextTop = el.scrollTop
      if (nextTop > prevScrollTopForDirRef.current) scrollDirRef.current = 'down'
      else if (nextTop < prevScrollTopForDirRef.current) scrollDirRef.current = 'up'
      prevScrollTopForDirRef.current = nextTop
      scrollTopRef.current = nextTop
      if (rafId) return
      rafId = requestAnimationFrame(() => {
        rafId = 0
        const vh = viewportHeightRef.current
        const maxScroll = Math.max(0, totalSizeRef.current - vh)
        const effTop = Math.max(0, Math.min(scrollTopRef.current, maxScroll))
        const n = keyMappingRef.current.keys.length
        const nextStart = n > 0 ? Math.max(0, findIndexAtOffset(effTop) - overscan) : 0
        const nextEnd = n > 0 ? Math.min(n - 1, findIndexAtOffset(effTop + vh) + overscan) : -1
        const prev = renderedWindowRef.current
        if (
          nextStart !== prev.start ||
          nextEnd !== prev.end ||
          totalSizeRef.current !== prev.totalSize
        ) {
          setScrollTop(scrollTopRef.current)
        }
      })
    }

    el.addEventListener('scroll', handleScroll, { passive: true })

    let ro: ResizeObserver | null = null
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver((entries) => {
        const h = entries[0]?.contentRect?.height ?? el.clientHeight
        if (h > 0 && Math.abs(h - viewportHeightRef.current) >= 1) {
          viewportHeightRef.current = h
          setViewportHeight(h)
        }
      })
      ro.observe(el)
    }

    return () => {
      el.removeEventListener('scroll', handleScroll)
      if (rafId) cancelAnimationFrame(rafId)
      if (ro) ro.disconnect()
    }
  }, [scrollElementRef, count === 0, findIndexAtOffset, overscan])

  const itemResizeObserverRef = useRef<ResizeObserver | null>(null)

  useLayoutEffect(() => {
    if (isFixed || typeof ResizeObserver === 'undefined') return
    let measureRafId = 0
    let measureDebounceId: ReturnType<typeof setTimeout> | null = null

    const flushMeasure = () => {
      setMeasureVersion((v) => v + 1)
    }

    const ro = new ResizeObserver((entries) => {
      const km = keyMappingRef.current
      const measured = measuredSizesRef.current
      const sizes = sizesBufRef.current
      const offsets = offsetsBufRef.current
      const n = km.keys.length
      const scrollEl = scrollElementRef.current
      const curScrollTop = scrollEl ? scrollEl.scrollTop : scrollTopRef.current
      const curClientHeight = scrollEl ? scrollEl.clientHeight : viewportHeightRef.current
      const prevTotal = totalSizeRef.current
      const wasPinnedBottom =
        anchorToBottomRef.current &&
        scrollEl !== null &&
        prevTotal > 0 &&
        prevTotal - curScrollTop - curClientHeight <= 28

      let minDirtyIdx = n
      let scrollAnchorDelta = 0
      let totalDelta = 0

      for (const entry of entries) {
        const el = entry.target as HTMLElement
        const rawKey =
          elementKeyRef.current.get(el) ??
          (el.dataset.virtualKey !== undefined
            ? stringToRealKeyRef.current.get(el.dataset.virtualKey) ?? el.dataset.virtualKey
            : undefined)
        if (rawKey === undefined) continue

        const boxHeight = entry.borderBoxSize?.[0]?.blockSize ?? entry.contentRect.height
        if (boxHeight <= 0) continue
        const nextSize = Math.round(boxHeight * 2) / 2

        const idx = km.keyToIndex.get(rawKey)
        const prevMeasured = measured.get(rawKey)
        const prevSize =
          prevMeasured ??
          (idx !== undefined && idx < sizes.length ? sizes[idx] : undefined) ??
          nextSize

        if (Math.abs(nextSize - prevSize) >= 0.5) {
          measured.set(rawKey, nextSize)
          const delta = nextSize - prevSize
          totalDelta += delta
          if (idx !== undefined && idx < n) {
            sizes[idx] = nextSize
            if (idx < minDirtyIdx) minDirtyIdx = idx
            const itemEnd = offsets[idx] + prevSize
            if (
              itemEnd <= curScrollTop + 2 &&
              (prevMeasured !== undefined || scrollDirRef.current !== 'down')
            ) {
              scrollAnchorDelta += delta
            }
          }
        }
      }

      if (minDirtyIdx < n) {
        // Incremental in-place prefix-sum update from minDirtyIdx..n (zero allocations)
        let cursor = minDirtyIdx === 0 ? paddingStart : offsets[minDirtyIdx]
        for (let i = minDirtyIdx; i < n; i++) {
          offsets[i] = cursor
          cursor += sizes[i] + (i < n - 1 ? gap : 0)
        }
        offsets[n] = cursor
        totalSizeRef.current = cursor + paddingEnd

        if (scrollEl) {
          if (wasPinnedBottom && totalDelta !== 0) {
            const nextTop = Math.max(0, curScrollTop + totalDelta)
            scrollEl.scrollTop = nextTop
            scrollTopRef.current = nextTop
            prevScrollTopForDirRef.current = nextTop
          } else if (scrollAnchorDelta !== 0) {
            const nextTop = Math.max(0, curScrollTop + scrollAnchorDelta)
            scrollEl.scrollTop = nextTop
            scrollTopRef.current = nextTop
            prevScrollTopForDirRef.current = nextTop
          }
        }

        if (measureDebounceId) {
          clearTimeout(measureDebounceId)
          measureDebounceId = null
        }
        const isRapidScroll =
          lastScrollEventTsRef.current > 0 &&
          performance.now() - lastScrollEventTsRef.current < 120
        if (isRapidScroll) {
          if (measureRafId) {
            cancelAnimationFrame(measureRafId)
            measureRafId = 0
          }
          measureDebounceId = setTimeout(() => {
            measureDebounceId = null
            flushMeasure()
          }, 96)
        } else if (!measureRafId) {
          measureRafId = requestAnimationFrame(() => {
            measureRafId = 0
            flushMeasure()
          })
        }
      }
    })

    itemResizeObserverRef.current = ro
    for (const [keyAttr, el] of observedElementsRef.current) {
      if (!el.isConnected) {
        observedElementsRef.current.delete(keyAttr)
        continue
      }
      elementKeyRef.current.set(el, stringToRealKeyRef.current.get(keyAttr) ?? keyAttr)
      ro.observe(el)
    }

    return () => {
      if (measureRafId) cancelAnimationFrame(measureRafId)
      if (measureDebounceId) clearTimeout(measureDebounceId)
      ro.disconnect()
      if (itemResizeObserverRef.current === ro) itemResizeObserverRef.current = null
    }
  }, [isFixed, scopeKey, scrollElementRef, paddingStart, paddingEnd, gap])

  const measureElement = useCallback(
    (el: HTMLElement | null) => {
      if (isFixed || !el) return
      const keyAttr = el.dataset.virtualKey
      if (keyAttr === undefined) return
      elementKeyRef.current.set(el, stringToRealKeyRef.current.get(keyAttr) ?? keyAttr)

      if (observedElementsRef.current.size > 32) {
        for (const [k, node] of observedElementsRef.current) {
          if (!node.isConnected) {
            itemResizeObserverRef.current?.unobserve(node)
            observedElementsRef.current.delete(k)
          }
        }
      }
      const prevEl = observedElementsRef.current.get(keyAttr)
      if (prevEl && prevEl !== el) itemResizeObserverRef.current?.unobserve(prevEl)
      if (prevEl !== el) {
        observedElementsRef.current.set(keyAttr, el)
        itemResizeObserverRef.current?.observe(el)
      }
    },
    [isFixed, count]
  )

  const getVisibleRange = useCallback((): { startIndex: number; endIndex: number } => {
    if (count <= 0) return { startIndex: 0, endIndex: -1 }
    const el = scrollElementRef.current
    const top = el ? el.scrollTop : scrollTopRef.current
    const height = el && el.clientHeight > 0 ? el.clientHeight : viewportHeightRef.current
    return {
      startIndex: clampIndex(findIndexAtOffset(top), count),
      endIndex: clampIndex(findIndexAtOffset(top + height), count),
    }
  }, [count, findIndexAtOffset, scrollElementRef])

  const virtualItems = useMemo<VirtualItem[]>(() => {
    if (count <= 0) {
      renderedWindowRef.current = { start: 0, end: -1, totalSize: 0 }
      return []
    }
    const maxScroll = Math.max(0, totalSize - viewportHeight)
    const effectiveScrollTop = Math.max(0, Math.min(scrollTop, maxScroll))
    const startIndex = Math.max(0, findIndexAtOffset(effectiveScrollTop) - overscan)
    const endIndex = Math.min(count - 1, findIndexAtOffset(effectiveScrollTop + viewportHeight) + overscan)
    renderedWindowRef.current = { start: startIndex, end: endIndex, totalSize }

    const sizes = sizesBufRef.current
    const offsets = offsetsBufRef.current
    const items: VirtualItem[] = new Array(endIndex - startIndex + 1)
    for (let i = startIndex, j = 0; i <= endIndex; i++, j++) {
      items[j] = {
        index: i,
        key: keyMapping.keys[i],
        start: isFixed ? paddingStart + i * ((fixedSize as number) + gap) : offsets[i],
        size: isFixed ? (fixedSize as number) : sizes[i],
      }
    }
    return items
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count, scrollTop, viewportHeight, overscan, findIndexAtOffset, keyMapping, totalSize, isFixed, paddingStart, fixedSize, gap, measureVersion])

  const scrollToIndex = useCallback(
    (index: number, opts?: VirtualScrollToOptions) => {
      const el = scrollElementRef.current
      if (!el || count <= 0) return
      const clamped = clampIndex(index, count)
      const itemStart = getItemOffset(clamped)
      const itemSize = getItemSize(clamped)
      const clientH = el.clientHeight || viewportHeightRef.current
      const curTop = el.scrollTop
      const align = opts?.align ?? 'auto'
      const extraOffset = opts?.offset ?? 0

      let targetTop = curTop
      if (align === 'start') targetTop = itemStart + extraOffset
      else if (align === 'end') targetTop = itemStart + itemSize - clientH + extraOffset
      else if (align === 'center') targetTop = itemStart + itemSize / 2 - clientH / 2 + extraOffset
      else if (itemStart < curTop) targetTop = itemStart + extraOffset
      else if (itemStart + itemSize > curTop + clientH) targetTop = itemStart + itemSize - clientH + extraOffset
      else return

      const maxScroll = Math.max(0, totalSizeRef.current - clientH)
      const clampedTop = Math.max(0, Math.min(maxScroll, targetTop))
      el.scrollTo({ top: clampedTop, behavior: opts?.behavior ?? 'auto' })
      if ((opts?.behavior ?? 'auto') === 'auto') {
        scrollTopRef.current = clampedTop
        prevScrollTopForDirRef.current = clampedTop
        setScrollTop(clampedTop)
      }
    },
    [count, getItemOffset, getItemSize, scrollElementRef]
  )

  const scrollToKey = useCallback(
    (key: string | number, opts?: VirtualScrollToOptions): boolean => {
      const idx = keyMappingRef.current.keyToIndex.get(key)
      if (idx === undefined) return false
      scrollToIndex(idx, opts)
      return true
    },
    [scrollToIndex]
  )

  const syncScrollPosition = useCallback(() => {
    const el = scrollElementRef.current
    if (!el) return
    const nextTop = el.scrollTop
    scrollTopRef.current = nextTop
    prevScrollTopForDirRef.current = nextTop
    setScrollTop(nextTop)
  }, [scrollElementRef])

  return {
    totalSize,
    virtualItems,
    measureElement,
    scrollToIndex,
    scrollToKey,
    getItemOffset,
    getItemSize,
    getKeyOffset,
    getVisibleRange,
    findIndexAtOffset,
    syncScrollPosition,
  }
}
