import React, { useCallback, useImperativeHandle, useRef } from 'react'
import { Check } from 'lucide-react'
import { DialogItem } from '../../types/telegram'
import { useVirtualList, VirtualScrollToOptions } from './useVirtualList'

export const DIALOG_ROW_HEIGHT = 68

export function computeShiftRangeIds<T extends { id: string }>(
  items: readonly T[],
  anchorIndex: number,
  targetIndex: number
): string[] {
  if (!items.length) return []
  const clampedTarget = Math.max(0, Math.min(items.length - 1, targetIndex))
  const clampedAnchor =
    anchorIndex >= 0 && anchorIndex < items.length ? anchorIndex : clampedTarget
  const start = Math.min(clampedAnchor, clampedTarget)
  const end = Math.max(clampedAnchor, clampedTarget)
  const ids: string[] = []
  for (let i = start; i <= end; i++) {
    const item = items[i]
    if (item) ids.push(item.id)
  }
  return ids
}

export interface VirtualDialogListHandle {
  scrollToIndex: (index: number, opts?: VirtualScrollToOptions) => void
  scrollToKey: (key: string | number, opts?: VirtualScrollToOptions) => boolean
}

interface VirtualDialogListProps {
  dialogs: DialogItem[]
  activeChatId: string | null
  ariaLabel?: string
  itemHeight?: number
  overscan?: number
  isSelectionMode?: boolean
  selectedChatIds?: Set<string>
  onToggleChatSelection?: (chatId: string, index: number, shiftKey: boolean) => void
  onScroll?: (e: React.UIEvent<HTMLDivElement>) => void
  onSelectChat?: (chatId: string) => void
  renderItem: (dialog: DialogItem, index: number) => React.ReactNode
  footer?: React.ReactNode
}

export const VirtualDialogList = React.forwardRef<VirtualDialogListHandle, VirtualDialogListProps>(
  (
    {
      dialogs,
      activeChatId,
      ariaLabel,
      itemHeight = DIALOG_ROW_HEIGHT,
      overscan = 5,
      isSelectionMode = false,
      selectedChatIds,
      onToggleChatSelection,
      onScroll,
      onSelectChat,
      renderItem,
      footer,
    },
    ref
  ) => {
    const scrollContainerRef = useRef<HTMLDivElement | null>(null)
    const estimateSize = useCallback(() => itemHeight, [itemHeight])
    const getItemKey = useCallback((index: number) => dialogs[index]?.id ?? index, [dialogs])

    const virtualizer = useVirtualList({
      count: dialogs.length,
      scrollElementRef: scrollContainerRef,
      estimateSize,
      fixedSize: itemHeight,
      overscan,
      getItemKey,
    })

    useImperativeHandle(
      ref,
      () => ({
        scrollToIndex: virtualizer.scrollToIndex,
        scrollToKey: virtualizer.scrollToKey,
      }),
      [virtualizer.scrollToIndex, virtualizer.scrollToKey]
    )

    const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (!dialogs.length) return
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp' && e.key !== 'Home' && e.key !== 'End') {
        return
      }
      const target = e.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return

      e.preventDefault()
      const currentIdx = activeChatId ? dialogs.findIndex((d) => d.id === activeChatId) : -1
      let nextIdx = 0
      if (e.key === 'ArrowDown') {
        nextIdx = currentIdx >= 0 && currentIdx < dialogs.length - 1 ? currentIdx + 1 : 0
      } else if (e.key === 'ArrowUp') {
        nextIdx = currentIdx > 0 ? currentIdx - 1 : dialogs.length - 1
      } else if (e.key === 'Home') {
        nextIdx = 0
      } else if (e.key === 'End') {
        nextIdx = dialogs.length - 1
      }

      const nextDialog = dialogs[nextIdx]
      if (!nextDialog) return
      virtualizer.scrollToIndex(nextIdx, { align: 'auto' })
      if (scrollContainerRef.current) {
        scrollContainerRef.current.dataset.keyboardNavUntil = String(Date.now() + 300)
      }
      onSelectChat?.(nextDialog.id)
      requestAnimationFrame(() => {
        const optionEl = scrollContainerRef.current?.querySelector<HTMLElement>(
          `[data-dialog-index="${nextIdx}"] [role="option"]`
        )
        optionEl?.focus({ preventScroll: true })
      })
    }

    return (
      <div
        ref={scrollContainerRef}
        role="listbox"
        aria-label={ariaLabel}
        aria-multiselectable={isSelectionMode || undefined}
        onScroll={onScroll}
        onKeyDown={handleKeyDown}
        className="flex-1 overflow-y-auto min-h-0 focus-visible:outline-none smooth-scroll-physics"
      >
        <div
          style={{
            position: 'relative',
            width: '100%',
            height: `${virtualizer.totalSize}px`,
            contain: 'layout style',
          }}
        >
          {virtualizer.virtualItems.map((vItem) => {
            const dialog = dialogs[vItem.index]
            if (!dialog) return null
            const isRowSelected = Boolean(selectedChatIds?.has(dialog.id))
            return (
              <div
                key={vItem.key}
                data-dialog-index={vItem.index}
                onClickCapture={(e) => {
                  if (!onToggleChatSelection) return
                  if (isSelectionMode || e.shiftKey) {
                    e.preventDefault()
                    e.stopPropagation()
                    onToggleChatSelection(dialog.id, vItem.index, e.shiftKey)
                  }
                }}
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  right: 0,
                  height: `${vItem.size}px`,
                  transform: `translate3d(0, ${vItem.start}px, 0)`,
                  contain: 'layout style paint',
                }}
                className={`flex items-center ${
                  isRowSelected ? 'bg-primary-500/10' : ''
                }`}
              >
                {isSelectionMode && (
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={isRowSelected}
                    aria-label={`Select ${dialog.title}`}
                    onClick={(e) => {
                      e.preventDefault()
                      e.stopPropagation()
                      onToggleChatSelection?.(dialog.id, vItem.index, e.shiftKey)
                    }}
                    className="ms-2 shrink-0 w-7 h-11 flex items-center justify-center cursor-pointer focus-visible:outline-none"
                  >
                    <span
                      className={`w-5 h-5 rounded-md border flex items-center justify-center transition-colors ${
                        isRowSelected
                          ? 'bg-primary-500 border-primary-400 text-white shadow-sm'
                          : 'bg-dark-800 border-white/25 text-transparent hover:border-primary-400/60'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                    </span>
                  </button>
                )}
                <div className="flex-1 min-w-0">
                  {renderItem(dialog, vItem.index)}
                </div>
              </div>
            )
          })}
        </div>
        {footer}
      </div>
    )
  }
)

VirtualDialogList.displayName = 'VirtualDialogList'
