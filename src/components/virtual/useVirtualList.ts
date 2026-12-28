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
  const prevScopeKeyRef = useRef<string | number | undefined>(scopeKey)
  const scrollTopRef = useRef(0)
  const viewportHeightRef = useRef(640)
  const totalSizeRef = useRef(0)
  const anchorToBottomRef = useRef(anchorToBottomOnResize)
  anchorToBottomRef.current = anchorToBottomOnResize

  if (prevScopeKeyRef.current !== scopeKey) {
    prevScopeKeyRef.current = scopeKey
    measuredSizesRef.current.clear()
    stringToRealKeyRef.current.clear()
  }

  // Compute prefix-sum layout geometry (O(1) for fixedSize, O(N) prefix-sum for variableSize)
  const layout = useMemo(() => {
    const keys: Array<string | number> = new Array(count)
    const keyToIndex = new Map<string | number, number>()
    const strToRealKey = new Map<string, string | number>()

    if (isFixed) {
      const stride = (fixedSize as number) + gap
      for (let i = 0; i < count; i++) {
        const key = getItemKey(i)
        keys[i] = key
        keyToIndex.set(key, i)
        strToRealKey.set(String(key), key)
      }
      const totalSize =
        count === 0
          ? 0
          : paddingStart + count * (fixedSize as number) + Math.max(0, count - 1) * gap + paddingEnd
      return {
        keys,
        keyToIndex,
        strToRealKey,
        sizes: null as Float64Array | null,
        offsets: null as Float64Array | null,
        totalSize,
      }
    }

    const sizes = new Float64Array(count)
    const offsets = new Float64Array(count + 1)
    offsets[0] = paddingStart
    let cursor = paddingStart
    const measured = measuredSizesRef.current

    for (let i = 0; i < count; i++) {
      const key = getItemKey(i)
      keys[i] = key
      keyToIndex.set(key, i)
      strToRealKey.set(String(key), key)
      const known = measured.get(key)
      const rawSize = known !== undefined ? known : estimateSize(i)
      const size = rawSize > 0 ? rawSize : 1
      sizes[i] = size
      offsets[i] = cursor
      cursor += size + (i < count - 1 ? gap : 0)
    }
    offsets[count] = cursor
    const totalSize = count === 0 ? 0 : cursor + paddingEnd

    // Evict stale keys if cache grows beyond 2x active list size
    if (measured.size > Math.max(count * 2, 1600)) {
      for (const cachedKey of Array.from(measured.keys())) {
        if (!keyToIndex.has(cachedKey)) {
          measured.delete(cachedKey)
        }
      }
    }

    return {
      keys,
      keyToIndex,
      strToRealKey,
      sizes,
      offsets,
      totalSize,
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scopeKey, count, isFixed, fixedSize, paddingStart, paddingEnd, gap, estimateSize, getItemKey, measureVersion])

  const layoutRef = useRef(layout)
  layoutRef.current = layout
  totalSizeRef.current = layout.totalSize
  stringToRealKeyRef.current = layout.strToRealKey

  const getItemOffset = useCallback(
    (index: number): number => {
      const l = layoutRef.current
      if (count <= 0) return paddingStart
      const clamped = clampIndex(index, count)
      if (isFixed) {
        return paddingStart + clamped * ((fixedSize as number) + gap)
      }
      return l.offsets ? l.offsets[clamped] : paddingStart
    },
    [count, isFixed, fixedSize, gap, paddingStart]
  )

  const getItemSize = useCallback(
    (index: number): number => {
      const l = layoutRef.current
      if (count <= 0) return 0
      const clamped = clampIndex(index, count)
      if (isFixed) return fixedSize as number
      return l.sizes ? l.sizes[clamped] : estimateSize(clamped)
    },
    [count, isFixed, fixedSize, estimateSize]
  )

  const getKeyOffset = useCallback(
    (key: string | number): number | null => {
      const idx = layoutRef.current.keyToIndex.get(key)
      if (idx === undefined) return null
      return getItemOffset(idx)
    },
    [getItemOffset]
  )

  const findIndexAtOffset = useCallback(
    (offset: number): number => {
      const l = layoutRef.current
      const n = l.keys.length
      if (n === 0) return 0
      if (offset <= paddingStart) return 0

      if (isFixed) {
        const stride = (fixedSize as number) + gap
        if (stride <= 0) return 0
        const idx = Math.floor((offset - paddingStart) / stride)
        return clampIndex(idx, n)
      }

      const offsets = l.offsets
      const sizes = l.sizes
      if (!offsets || !sizes) return 0

      let low = 0
      let high = n - 1
      let result = n - 1
      while (low <= high) {
        const mid = (low + high) >> 1
        const itemEnd = offsets[mid] + sizes[mid]
        if (itemEnd > offset) {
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

  // Track scroll position and container height via passive scroll listener + ResizeObserver
  useLayoutEffect(() => {
    const el = scrollElementRef.current
    if (!el) return

    const syncMetrics = () => {
      const nextTop = el.scrollTop
      const nextHeight = el.clientHeight > 0 ? el.clientHeight : 640
      scrollTopRef.current = nextTop
      viewportHeightRef.current = nextHeight
      setScrollTop(nextTop)
      setViewportHeight(nextHeight)
    }

    syncMetrics()

    let rafId = 0
    const handleScroll = () => {
      const nextTop = el.scrollTop
      scrollTopRef.current = nextTop
      if (rafId) return
      rafId = requestAnimationFrame(() => {
        rafId = 0
        setScrollTop(scrollTopRef.current)
      })
    }

    el.addEventListener('scroll', handleScroll, { passive: true })

    let ro: ResizeObserver | null = null
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver((entries) => {
        const entry = entries[0]
        const h = entry?.contentRect?.height ?? el.clientHeight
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
  }, [scrollElementRef, count === 0])

  // Single shared ResizeObserver for variable-height rows + scroll anchoring
  // Created inside useLayoutEffect (not render) so React.StrictMode double-invocation cleanly re-creates and re-observes.
  const itemResizeObserverRef = useRef<ResizeObserver | null>(null)

  useLayoutEffect(() => {
    if (isFixed || typeof ResizeObserver === 'undefined') return

    const ro = new ResizeObserver((entries) => {
      const l = layoutRef.current
      const measured = measuredSizesRef.current
      const scrollEl = scrollElementRef.current
      const curScrollTop = scrollEl ? scrollEl.scrollTop : scrollTopRef.current
      const curClientHeight = scrollEl ? scrollEl.clientHeight : viewportHeightRef.current
      const prevTotal = totalSizeRef.current
      const wasPinnedBottom =
        anchorToBottomRef.current &&
        scrollEl !== null &&
        prevTotal > 0 &&
        prevTotal - curScrollTop - curClientHeight <= 28

      let didChange = false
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

        const idx = l.keyToIndex.get(rawKey)
        const prevSize =
          measured.get(rawKey) ??
          (idx !== undefined && l.sizes ? l.sizes[idx] : undefined) ??
          nextSize

        if (Math.abs(nextSize - prevSize) >= 0.5) {
          measured.set(rawKey, nextSize)
          const delta = nextSize - prevSize
          totalDelta += delta
          didChange = true

          if (idx !== undefined && l.offsets) {
            const itemStart = l.offsets[idx]
            const itemEnd = itemStart + prevSize
            if (itemEnd <= curScrollTop + 2) {
              scrollAnchorDelta += delta
            }
          }
        }
      }

      if (didChange) {
        if (scrollEl) {
          if (wasPinnedBottom && totalDelta !== 0) {
            const nextTop = Math.max(0, curScrollTop + totalDelta)
            scrollEl.scrollTop = nextTop
            scrollTopRef.current = nextTop
          } else if (scrollAnchorDelta !== 0) {
            const nextTop = Math.max(0, curScrollTop + scrollAnchorDelta)
            scrollEl.scrollTop = nextTop
            scrollTopRef.current = nextTop
          }
        }
        setMeasureVersion((v) => v + 1)
      }
    })

    itemResizeObserverRef.current = ro
    for (const [keyAttr, el] of Array.from(observedElementsRef.current.entries())) {
      if (!el.isConnected) {
        observedElementsRef.current.delete(keyAttr)
        continue
      }
      const realKey = stringToRealKeyRef.current.get(keyAttr) ?? keyAttr
      elementKeyRef.current.set(el, realKey)
      ro.observe(el)
    }

    return () => {
      ro.disconnect()
      if (itemResizeObserverRef.current === ro) {
        itemResizeObserverRef.current = null
      }
    }
  }, [isFixed, scopeKey, scrollElementRef])

  const measureElement = useCallback(
    (el: HTMLElement | null) => {
      if (isFixed || !el) return
      const keyAttr = el.dataset.virtualKey
      if (keyAttr === undefined) return
      const realKey = stringToRealKeyRef.current.get(keyAttr) ?? keyAttr
      elementKeyRef.current.set(el, realKey)

      if (observedElementsRef.current.size > Math.max(count * 2, 128)) {
        for (const [k, node] of Array.from(observedElementsRef.current.entries())) {
          if (!node.isConnected) observedElementsRef.current.delete(k)
        }
      }

      const prevEl = observedElementsRef.current.get(keyAttr)
      if (prevEl && prevEl !== el) {
        itemResizeObserverRef.current?.unobserve(prevEl)
      }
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
    const startIndex = findIndexAtOffset(top)
    const endIndex = findIndexAtOffset(top + height)
    return {
      startIndex: clampIndex(startIndex, count),
      endIndex: clampIndex(endIndex, count),
    }
  }, [count, findIndexAtOffset, scrollElementRef])

  const virtualItems = useMemo<VirtualItem[]>(() => {
    if (count <= 0) return []
    const maxScroll = Math.max(0, layout.totalSize - viewportHeight)
    const effectiveScrollTop = Math.max(0, Math.min(scrollTop, maxScroll))
    const visibleStart = findIndexAtOffset(effectiveScrollTop)
    const visibleEnd = findIndexAtOffset(effectiveScrollTop + viewportHeight)
    const startIndex = Math.max(0, visibleStart - overscan)
    const endIndex = Math.min(count - 1, visibleEnd + overscan)

    const items: VirtualItem[] = []
    for (let i = startIndex; i <= endIndex; i++) {
      items.push({
        index: i,
        key: layout.keys[i],
        start: isFixed
          ? paddingStart + i * ((fixedSize as number) + gap)
          : layout.offsets
          ? layout.offsets[i]
          : 0,
        size: isFixed
          ? (fixedSize as number)
          : layout.sizes
          ? layout.sizes[i]
          : estimateSize(i),
      })
    }
    return items
  }, [
    count,
    scrollTop,
    viewportHeight,
    overscan,
    findIndexAtOffset,
    layout,
    isFixed,
    paddingStart,
    fixedSize,
    gap,
    estimateSize,
  ])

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
      if (align === 'start') {
        targetTop = itemStart + extraOffset
      } else if (align === 'end') {
        targetTop = itemStart + itemSize - clientH + extraOffset
      } else if (align === 'center') {
        targetTop = itemStart + itemSize / 2 - clientH / 2 + extraOffset
      } else {
        if (itemStart < curTop) {
          targetTop = itemStart + extraOffset
        } else if (itemStart + itemSize > curTop + clientH) {
          targetTop = itemStart + itemSize - clientH + extraOffset
        } else {
          return
        }
      }

      const maxScroll = Math.max(0, totalSizeRef.current - clientH)
      const clampedTop = Math.max(0, Math.min(maxScroll, targetTop))
      el.scrollTo({
        top: clampedTop,
        behavior: opts?.behavior ?? 'auto',
      })
      if ((opts?.behavior ?? 'auto') === 'auto') {
        scrollTopRef.current = clampedTop
        setScrollTop(clampedTop)
      }
    },
    [count, getItemOffset, getItemSize, scrollElementRef]
  )

  const scrollToKey = useCallback(
    (key: string | number, opts?: VirtualScrollToOptions): boolean => {
      const idx = layoutRef.current.keyToIndex.get(key)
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
    setScrollTop(nextTop)
  }, [scrollElementRef])

  return {
    totalSize: layout.totalSize,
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
