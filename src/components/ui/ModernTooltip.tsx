import React, { useState, useRef, useEffect, useId, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'motion/react'

export interface ModernTooltipProps {
  content: React.ReactNode
  shortcut?: string
  side?: 'top' | 'bottom'
  delayMs?: number
  disabled?: boolean
  children: React.ReactNode
  className?: string
}

/**
 * Viewport-aware frosted-glass tooltip replacing native browser `title` attributes.
 * Renders in a portal with spring entrance and automatic vertical/horizontal edge clamping.
 */
export const ModernTooltip: React.FC<ModernTooltipProps> = ({
  content,
  shortcut,
  side = 'bottom',
  delayMs = 220,
  disabled = false,
  children,
  className = 'inline-flex',
}) => {
  const [isOpen, setIsOpen] = useState(false)
  const [coords, setCoords] = useState<{ top: number; left: number; resolvedSide: 'top' | 'bottom' }>({
    top: 0,
    left: 0,
    resolvedSide: side,
  })
  const triggerRef = useRef<HTMLSpanElement>(null)
  const timerRef = useRef<number | null>(null)
  const tooltipId = useId()

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current)
      timerRef.current = null
    }
  }, [])

  const updatePosition = useCallback(() => {
    const el = triggerRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const margin = 10
    const approxHeight = 36
    let resolvedSide = side
    if (side === 'bottom' && rect.bottom + approxHeight + margin > window.innerHeight) {
      resolvedSide = 'top'
    } else if (side === 'top' && rect.top - approxHeight - margin < 0) {
      resolvedSide = 'bottom'
    }

    const top = resolvedSide === 'bottom' ? rect.bottom + 8 : rect.top - 8
    const centerLeft = rect.left + rect.width / 2
    const clampedLeft = Math.max(88, Math.min(window.innerWidth - 88, centerLeft))

    setCoords({ top, left: clampedLeft, resolvedSide })
  }, [side])

  const openWithDelay = useCallback(() => {
    if (disabled || !content) return
    clearTimer()
    timerRef.current = window.setTimeout(() => {
      updatePosition()
      setIsOpen(true)
    }, delayMs)
  }, [disabled, content, delayMs, clearTimer, updatePosition])

  const closeImmediate = useCallback(() => {
    clearTimer()
    setIsOpen(false)
  }, [clearTimer])

  useEffect(() => {
    if (!isOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeImmediate()
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('scroll', closeImmediate, true)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('scroll', closeImmediate, true)
    }
  }, [isOpen, closeImmediate])

  useEffect(() => () => clearTimer(), [clearTimer])

  return (
    <>
      <span
        ref={triggerRef}
        className={className}
        aria-describedby={isOpen ? tooltipId : undefined}
        onMouseEnter={openWithDelay}
        onMouseLeave={closeImmediate}
        onFocus={openWithDelay}
        onBlur={closeImmediate}
        onPointerDown={closeImmediate}
      >
        {children}
      </span>
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {isOpen && content && (
              <motion.div
                id={tooltipId}
                role="tooltip"
                initial={{
                  opacity: 0,
                  scale: 0.92,
                  y: coords.resolvedSide === 'bottom' ? -4 : 4,
                }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{
                  opacity: 0,
                  scale: 0.94,
                  y: coords.resolvedSide === 'bottom' ? -2 : 2,
                }}
                transition={{ type: 'spring', stiffness: 520, damping: 32, mass: 0.6 }}
                style={{
                  position: 'fixed',
                  top: coords.top,
                  left: coords.left,
                  transform:
                    coords.resolvedSide === 'bottom'
                      ? 'translate(-50%, 0)'
                      : 'translate(-50%, -100%)',
                  zIndex: 9999,
                  pointerEvents: 'none',
                }}
                className="gg-tooltip-surface px-2.5 py-1.5 rounded-xl text-[11px] font-medium text-gray-100 whitespace-nowrap flex items-center gap-2 select-none"
              >
                <span>{content}</span>
                {shortcut && (
                  <kbd className="px-1.5 py-0.5 rounded-md bg-white/10 border border-white/15 text-[9.5px] font-mono text-gray-300 leading-none">
                    {shortcut}
                  </kbd>
                )}
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </>
  )
}
