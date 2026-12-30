import React, { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import {
  Archive,
  Ban,
  Check,
  PinOff,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react'
import {
  UndoActionEntry,
  UndoActionKind,
  UndoActionQueue,
  undoActionQueue,
} from '../utils/undoActionQueue'
import { useI18n } from '../i18n'

export interface UndoToastBarProps {
  queue?: UndoActionQueue
}

const KIND_ICON: Record<UndoActionKind, React.ComponentType<{ className?: string }>> = {
  delete_chat: Trash2,
  delete_message: Trash2,
  archive: Archive,
  unpin: PinOff,
  ban: Ban,
}

const KIND_ACCENT: Record<UndoActionKind, string> = {
  delete_chat: 'text-rose-400 bg-rose-500/15 border-rose-500/30',
  delete_message: 'text-rose-400 bg-rose-500/15 border-rose-500/30',
  archive: 'text-amber-300 bg-amber-500/15 border-amber-500/30',
  unpin: 'text-primary-300 bg-primary-500/15 border-primary-500/30',
  ban: 'text-orange-300 bg-orange-500/15 border-orange-500/30',
}

export const UndoToastBar: React.FC<UndoToastBarProps> = ({
  queue = undoActionQueue,
}) => {
  const { language, isRTL, formatNumber } = useI18n()
  const isFa = language === 'fa'
  const [entries, setEntries] = useState<UndoActionEntry[]>(() => queue.getPending())
  const [nowMs, setNowMs] = useState(() => Date.now())

  useEffect(() => {
    setEntries(queue.getPending())
    return queue.subscribe((next) => {
      setEntries(next)
      setNowMs(Date.now())
    })
  }, [queue])

  useEffect(() => {
    if (entries.length === 0) return
    const timer = window.setInterval(() => {
      setNowMs(Date.now())
    }, 100)
    return () => window.clearInterval(timer)
  }, [entries.length])

  if (entries.length === 0) return null

  return (
    <div
      role="region"
      aria-label={isFa ? 'نوار بازگردانی عملیات' : 'Undo pending actions'}
      dir={isRTL ? 'rtl' : 'ltr'}
      className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[9990] flex flex-col gap-2 w-full max-w-md px-3 pointer-events-none"
    >
      <AnimatePresence initial={false}>
        {entries.slice(-3).map((entry) => {
          const Icon = KIND_ICON[entry.kind] || Trash2
          const accent = KIND_ACCENT[entry.kind] || KIND_ACCENT.delete_chat
          const remainingMs = Math.max(0, entry.expiresAt - nowMs)
          const remainingSec = Math.max(1, Math.ceil(remainingMs / 1000))
          const progressPct =
            entry.graceMs > 0
              ? Math.max(0, Math.min(100, (remainingMs / entry.graceMs) * 100))
              : 0

          return (
            <motion.div
              key={entry.id}
              layout
              initial={{ opacity: 0, y: 18, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 14, scale: 0.96 }}
              transition={{ type: 'spring', damping: 26, stiffness: 360 }}
              role="status"
              aria-live="polite"
              className="pointer-events-auto relative overflow-hidden rounded-2xl bg-dark-900/95 backdrop-blur-xl border border-white/15 shadow-2xl px-3.5 py-2.5 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 ${accent}`}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-gray-100 truncate">
                    {entry.label}
                  </div>
                  <div className="text-[11px] text-gray-400 truncate">
                    {entry.detail
                      ? `${entry.detail} · ${formatNumber(remainingSec)}s`
                      : isFa
                        ? `اجرای نهایی تا ${formatNumber(remainingSec)} ثانیه دیگر`
                        : `Committing in ${formatNumber(remainingSec)}s`}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => queue.undo(entry.id)}
                  data-testid={`undo-action-${entry.kind}`}
                  className="min-h-[36px] px-3 py-1.5 rounded-xl bg-primary-500/20 hover:bg-primary-500/30 border border-primary-400/40 text-primary-300 hover:text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{isFa ? 'بازگردانی' : 'Undo'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void queue.commitNow(entry.id)}
                  title={isFa ? 'اجرای فوری' : 'Apply now'}
                  aria-label={isFa ? 'اجرای فوری' : 'Apply now'}
                  className="min-h-[36px] min-w-[36px] p-1.5 rounded-xl text-gray-400 hover:text-emerald-300 hover:bg-white/10 transition-colors cursor-pointer flex items-center justify-center"
                >
                  <Check className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => void queue.commitNow(entry.id)}
                  title={isFa ? 'بستن و اعمال' : 'Dismiss and apply'}
                  aria-label={isFa ? 'بستن و اعمال' : 'Dismiss and apply'}
                  className="min-h-[36px] min-w-[36px] p-1.5 rounded-xl text-gray-500 hover:text-gray-200 hover:bg-white/10 transition-colors cursor-pointer flex items-center justify-center"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div
                aria-hidden="true"
                className="absolute bottom-0 left-0 right-0 h-0.5 bg-white/5"
              >
                <div
                  className="h-full bg-gradient-to-r from-primary-400 to-accent-cyan transition-[width] duration-100 ease-linear"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </motion.div>
          )
        })}
      </AnimatePresence>
    </div>
  )
}

export default UndoToastBar
