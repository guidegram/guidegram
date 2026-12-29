import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { MessageItem } from '../../types/telegram'
import { StreamingDraftItem } from '../chat/chatTypes'
import { isSameDay } from '../chat/chatDateHelpers'
import { useVirtualList, VirtualScrollToOptions } from './useVirtualList'

export type VirtualRow =
  | { type: 'day-divider'; key: string; date: number; msgId: number }
  | { type: 'unread-separator'; key: string; date: number; msgId: number }
  | { type: 'message'; key: string; date: number; msg: MessageItem }
  | { type: 'streaming-draft'; key: string; date: number; draft: StreamingDraftItem }

export interface VirtualMessageController {
  getTotalSize: () => number
  getRows: () => VirtualRow[]
  getVisibleRange: () => { startIndex: number; endIndex: number }
  getRowAtOffset: (offset: number) => VirtualRow | null
  findIndexAtOffset: (offset: number) => number
  getItemOffset: (index: number) => number
  getItemSize: (index: number) => number
  getKeyOffset: (key: string | number) => number | null
  hasKey: (key: string | number) => boolean
  scrollToIndex: (index: number, opts?: VirtualScrollToOptions) => void
  scrollToKey: (key: string | number, opts?: VirtualScrollToOptions) => boolean
  scrollToBottom: (behavior?: ScrollBehavior) => void
}

const virtualMessageControllerMap = new WeakMap<HTMLElement, VirtualMessageController>()

export function getVirtualMessageController(
  container: HTMLElement | null | undefined
): VirtualMessageController | null {
  if (!container) return null
  return virtualMessageControllerMap.get(container) ?? null
}

export function buildVirtualMessageRows(
  filteredMessages: MessageItem[],
  groupedAlbums: Map<string, MessageItem[]>,
  firstUnreadMessageId: number | null,
  streamingDrafts: StreamingDraftItem[]
): VirtualRow[] {
  const rows: VirtualRow[] = []
  let prevRenderedMsg: MessageItem | null = null
  let emittedUnreadSeparator = false

  for (let i = 0; i < filteredMessages.length; i++) {
    const msg = filteredMessages[i]
    const album = msg.groupedId ? groupedAlbums.get(msg.groupedId) : undefined
    const isTrailingAlbumItem = Boolean(
      album && album.length > 1 && album[0]?.id !== msg.id && !msg.text
    )
    if (isTrailingAlbumItem) continue

    const isNewDay = !prevRenderedMsg || !isSameDay(msg.date, prevRenderedMsg.date)
    if (isNewDay) {
      rows.push({
        type: 'day-divider',
        key: `day:${msg.id}`,
        date: msg.date,
        msgId: msg.id,
      })
    }

    const matchesAlbumUnread =
      firstUnreadMessageId !== null &&
      !emittedUnreadSeparator &&
      Boolean(
        album &&
          album.length > 1 &&
          album[0]?.id === msg.id &&
          album.some((m) => m.id === firstUnreadMessageId && (m.id === msg.id || !m.text))
      )
    if (
      firstUnreadMessageId !== null &&
      !emittedUnreadSeparator &&
      (msg.id === firstUnreadMessageId || matchesAlbumUnread)
    ) {
      emittedUnreadSeparator = true
      rows.push({
        type: 'unread-separator',
        key: `unread:${firstUnreadMessageId}`,
        date: msg.date,
        msgId: firstUnreadMessageId,
      })
    }

    rows.push({
      type: 'message',
      key: `msg:${msg.id}`,
      date: msg.date,
      msg,
    })

    prevRenderedMsg = msg
  }

  for (let i = 0; i < streamingDrafts.length; i++) {
    const draft = streamingDrafts[i]
    rows.push({
      type: 'streaming-draft',
      key: `stream:${draft.draftId}`,
      date: draft.updatedAt || Date.now(),
      draft,
    })
  }

  return rows
}

export function estimateVirtualRowSize(row: VirtualRow): number {
  if (row.type === 'day-divider') return 40
  if (row.type === 'unread-separator') return 44
  if (row.type === 'streaming-draft') return 96

  const msg = row.msg
  if (msg.isSticker || msg.mediaType === 'sticker') return 156

  let height = 46
  if (msg.replyToMsgId) height += 42
  if (msg.forwardInfo || msg.isForwarded || msg.forwardFromName) height += 22
  if (msg.poll) height += 170
  if (msg.webPage) height += 140
  if (msg.reactions && msg.reactions.length > 0) height += 30
  if (msg.replyMarkup?.rows?.length) height += msg.replyMarkup.rows.length * 38

  if (msg.mediaType === 'photo' || msg.mediaType === 'video' || msg.mediaType === 'paid_media') {
    height += 240
  } else if (msg.mediaType === 'voice' || msg.mediaType === 'audio') {
    height += 62
  } else if (msg.mediaType === 'document') {
    height += 72
  }

  const textLen = msg.text?.length ?? 0
  if (textLen > 0) {
    const lineBreaks = (msg.text!.match(/\n/g) || []).length
    const wrappedLines = Math.max(1, Math.ceil(textLen / 46)) + lineBreaks
    height += Math.min(380, wrappedLines * 20)
  }

  if (msg.richMessage?.blocks?.length) {
    height += Math.min(320, msg.richMessage.blocks.length * 52)
  }

  return Math.max(44, Math.min(680, height))
}

interface VirtualMessageListProps {
  chatScopeKey: string
  rows: VirtualRow[]
  scrollElementRef: React.RefObject<HTMLDivElement | null>
  overscan?: number
  renderRow: (row: VirtualRow, index: number) => React.ReactNode
}

export const VirtualMessageList: React.FC<VirtualMessageListProps> = React.memo(
  ({ chatScopeKey, rows, scrollElementRef, overscan = 6, renderRow }) => {
    const estimateSize = React.useCallback(
      (index: number) => {
        const row = rows[index]
        return row ? estimateVirtualRowSize(row) : 64
      },
      [rows]
    )

    const getItemKey = React.useCallback(
      (index: number) => rows[index]?.key ?? index,
      [rows]
    )

    const virtualizer = useVirtualList({
      scopeKey: chatScopeKey,
      count: rows.length,
      scrollElementRef,
      estimateSize,
      overscan,
      getItemKey,
      paddingStart: 16,
      paddingEnd: 16,
      gap: 12,
      anchorToBottomOnResize: true,
    })

    // Snapshot of previous render's message positions for prepended-history scroll anchoring
    const prevSnapshotRef = useRef<{
      chatScopeKey: string
      firstMsgKey: string | null
      anchorMsgKey: string | null
      anchorOldOffset: number | null
      anchorCandidates: Array<{ key: string; oldOffset: number }>
      prevScrollTop: number
    }>({
      chatScopeKey,
      firstMsgKey: null,
      anchorMsgKey: null,
      anchorOldOffset: null,
      anchorCandidates: [],
      prevScrollTop: 0,
    })

    const rowsRef = useRef(rows)
    rowsRef.current = rows
    const chatScopeKeyRef = useRef(chatScopeKey)
    chatScopeKeyRef.current = chatScopeKey
    const virtualizerRef = useRef(virtualizer)
    virtualizerRef.current = virtualizer

    const captureAnchorSnapshot = useCallback((el: HTMLElement) => {
      const curRows = rowsRef.current
      const curVirtualizer = virtualizerRef.current
      const firstMessageRow = curRows.find((r) => r.type === 'message')
      const curFirstMsgKey = firstMessageRow ? firstMessageRow.key : null
      const topScroll = el.scrollTop
      const visStart = curVirtualizer.findIndexAtOffset(topScroll)
      let nextAnchorKey: string | null = null
      let nextAnchorOffset: number | null = null
      const nextAnchorCandidates: Array<{ key: string; oldOffset: number }> = []

      for (let i = Math.max(0, visStart); i < curRows.length; i++) {
        if (curRows[i].type === 'message') {
          const key = curRows[i].key
          const offset = curVirtualizer.getItemOffset(i)
          if (!nextAnchorKey) {
            nextAnchorKey = key
            nextAnchorOffset = offset
          }
          nextAnchorCandidates.push({ key, oldOffset: offset })
          if (nextAnchorCandidates.length >= 12) break
        }
      }

      if (!nextAnchorKey && firstMessageRow) {
        nextAnchorKey = firstMessageRow.key
        nextAnchorOffset = curVirtualizer.getKeyOffset(firstMessageRow.key)
        if (nextAnchorOffset !== null) {
          nextAnchorCandidates.push({ key: firstMessageRow.key, oldOffset: nextAnchorOffset })
        }
      } else if (firstMessageRow && !nextAnchorCandidates.some((c) => c.key === firstMessageRow.key)) {
        const firstOffset = curVirtualizer.getKeyOffset(firstMessageRow.key)
        if (firstOffset !== null) {
          nextAnchorCandidates.push({ key: firstMessageRow.key, oldOffset: firstOffset })
        }
      }

      prevSnapshotRef.current = {
        chatScopeKey: chatScopeKeyRef.current,
        firstMsgKey: curFirstMsgKey,
        anchorMsgKey: nextAnchorKey,
        anchorOldOffset: nextAnchorOffset,
        anchorCandidates: nextAnchorCandidates,
        prevScrollTop: topScroll,
      }
    }, [])

    useEffect(() => {
      const el = scrollElementRef.current
      if (!el) return
      let rafId = 0
      let idleTimerId: ReturnType<typeof setTimeout> | null = null
      const flushSnapshot = () => {
        if (el.scrollTop !== prevSnapshotRef.current.prevScrollTop) {
          captureAnchorSnapshot(el)
        }
      }
      const handleScrollSnapshot = () => {
        if (idleTimerId) clearTimeout(idleTimerId)
        idleTimerId = setTimeout(() => {
          idleTimerId = null
          flushSnapshot()
        }, 64)
        if (el.scrollTop < 250 && !rafId) {
          rafId = requestAnimationFrame(() => {
            rafId = 0
            flushSnapshot()
          })
        }
      }
      el.addEventListener('scroll', handleScrollSnapshot, { passive: true })
      return () => {
        el.removeEventListener('scroll', handleScrollSnapshot)
        if (rafId) cancelAnimationFrame(rafId)
        if (idleTimerId) clearTimeout(idleTimerId)
      }
    }, [scrollElementRef, captureAnchorSnapshot])

    const controller = useMemo<VirtualMessageController>(
      () => ({
        getTotalSize: () => virtualizerRef.current.totalSize,
        getRows: () => rowsRef.current,
        getVisibleRange: () => virtualizerRef.current.getVisibleRange(),
        getRowAtOffset: (offset: number) => {
          const list = rowsRef.current
          if (!list.length) return null
          const idx = virtualizerRef.current.findIndexAtOffset(offset)
          return list[idx] ?? null
        },
        findIndexAtOffset: (offset: number) => virtualizerRef.current.findIndexAtOffset(offset),
        getItemOffset: (index: number) => virtualizerRef.current.getItemOffset(index),
        getItemSize: (index: number) => virtualizerRef.current.getItemSize(index),
        getKeyOffset: (key: string | number) => virtualizerRef.current.getKeyOffset(key),
        hasKey: (key: string | number) => virtualizerRef.current.getKeyOffset(key) !== null,
        scrollToIndex: (index: number, opts?: VirtualScrollToOptions) =>
          virtualizerRef.current.scrollToIndex(index, opts),
        scrollToKey: (key: string | number, opts?: VirtualScrollToOptions) =>
          virtualizerRef.current.scrollToKey(key, opts),
        scrollToBottom: (behavior: ScrollBehavior = 'auto') => {
          const el = scrollElementRef.current
          if (!el) return
          const targetTop = Math.max(0, virtualizerRef.current.totalSize - el.clientHeight)
          el.scrollTo({ top: targetTop, behavior })
          if (behavior === 'auto') {
            virtualizerRef.current.syncScrollPosition()
          }
        },
      }),
      [scrollElementRef]
    )

    if (scrollElementRef.current) {
      virtualMessageControllerMap.set(scrollElementRef.current, controller)
    }

    useLayoutEffect(() => {
      const el = scrollElementRef.current
      if (!el) return
      virtualMessageControllerMap.set(el, controller)

      const prev = prevSnapshotRef.current
      const firstMessageRow = rows.find((r) => r.type === 'message')
      const curFirstMsgKey = firstMessageRow ? firstMessageRow.key : null

      // Detect prepended older history within the same chat and preserve visual anchor
      if (
        prev.chatScopeKey === chatScopeKey &&
        prev.firstMsgKey &&
        curFirstMsgKey &&
        curFirstMsgKey !== prev.firstMsgKey &&
        (prev.anchorCandidates.length > 0 || (prev.anchorMsgKey && prev.anchorOldOffset !== null))
      ) {
        const candidates =
          prev.anchorCandidates.length > 0
            ? prev.anchorCandidates
            : prev.anchorMsgKey && prev.anchorOldOffset !== null
            ? [{ key: prev.anchorMsgKey, oldOffset: prev.anchorOldOffset }]
            : []
        for (const cand of candidates) {
          const newAnchorOffset = virtualizer.getKeyOffset(cand.key)
          if (newAnchorOffset !== null) {
            if (newAnchorOffset > cand.oldOffset) {
              const delta = newAnchorOffset - cand.oldOffset
              el.scrollTop = Math.max(0, el.scrollTop + delta)
              virtualizer.syncScrollPosition()
            }
            break
          }
        }
      }

      // Capture current top-visible message key (+ fallback candidates) for the next render
      captureAnchorSnapshot(el)
      // Run only when chatScopeKey or rows change — NOT on scroll frames
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [chatScopeKey, rows, controller, captureAnchorSnapshot])

    return (
      <div
        style={{
          position: 'relative',
          width: '100%',
          height: `${virtualizer.totalSize}px`,
          contain: 'layout style',
        }}
      >
        {virtualizer.virtualItems.map((vItem) => {
          const row = rows[vItem.index]
          if (!row) return null
          return (
            <div
              key={vItem.key}
              ref={virtualizer.measureElement}
              data-virtual-key={String(vItem.key)}
              data-virtual-index={vItem.index}
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                transform: `translate3d(0, ${vItem.start}px, 0)`,
                contain: 'layout style',
              }}
            >
              {renderRow(row, vItem.index)}
            </div>
          )
        })}
      </div>
    )
  }
)

VirtualMessageList.displayName = 'VirtualMessageList'
