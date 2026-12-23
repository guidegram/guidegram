import React from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Calendar, ChevronDown, ChevronUp, Clock, X } from 'lucide-react'

interface DateNavigatorPopoverProps {
  isFa: boolean
  floatingScrollDate: number | null
  showFloatingDate: boolean
  setShowFloatingDate: (v: boolean) => void
  isDateNavOpen: boolean
  setIsDateNavOpen: React.Dispatch<React.SetStateAction<boolean>>
  targetJumpDate: string
  setTargetJumpDate: (v: string) => void
  floatingDateTimerRef: React.MutableRefObject<NodeJS.Timeout | null>
  isFloatingDateHoveredRef: React.MutableRefObject<boolean>
  formatFloatingDate: (ts: number) => string
  onJumpToPreset: (preset: 'today' | 'yesterday' | 'week' | 'month' | 'threeMonths' | 'first') => void
  onJumpToTimestamp: (ts: number) => void
}

export const DateNavigatorPopover: React.FC<DateNavigatorPopoverProps> = ({
  isFa, floatingScrollDate, showFloatingDate, setShowFloatingDate,
  isDateNavOpen, setIsDateNavOpen, targetJumpDate, setTargetJumpDate,
  floatingDateTimerRef, isFloatingDateHoveredRef, formatFloatingDate,
  onJumpToPreset, onJumpToTimestamp,
}) => (
  <>
    <AnimatePresence>
      {(showFloatingDate || isDateNavOpen) && floatingScrollDate && (
        <motion.div
          initial={{ opacity: 0, y: -20, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -16, scale: 0.95 }}
          transition={{ type: 'spring', stiffness: 450, damping: 25 }}
          onMouseEnter={() => { isFloatingDateHoveredRef.current = true; if (floatingDateTimerRef.current) clearTimeout(floatingDateTimerRef.current) }}
          onMouseLeave={() => { isFloatingDateHoveredRef.current = false; floatingDateTimerRef.current = setTimeout(() => { if (!isDateNavOpen) setShowFloatingDate(false) }, 1800) }}
          className="absolute top-3 left-1/2 -translate-x-1/2 z-30 flex items-center justify-center select-none"
        >
          <button type="button" onClick={() => setIsDateNavOpen((p) => !p)} className="px-3.5 py-1.5 rounded-full bg-dark-900/90 hover:bg-dark-800 text-gray-200 hover:text-white border border-white/10 hover:border-accent-cyan/40 shadow-2xl backdrop-blur-md flex items-center gap-2 cursor-pointer transition-all hover:scale-105 active:scale-95 group" title="Click to jump to a specific date">
            <Calendar className="w-3.5 h-3.5 text-accent-cyan group-hover:rotate-6 transition-transform" />
            <span className="text-xs font-semibold tracking-wide">{formatFloatingDate(floatingScrollDate)}</span>
            <ChevronDown className={`w-3 h-3 text-gray-400 group-hover:text-cyan-400 transition-transform ${isDateNavOpen ? 'rotate-180' : ''}`} />
          </button>
        </motion.div>
      )}
    </AnimatePresence>

    <AnimatePresence>
      {isDateNavOpen && (
        <>
          <div className="fixed inset-0 z-35 bg-black/20 backdrop-blur-[1px]" onClick={() => setIsDateNavOpen(false)} />
          <motion.div
            initial={{ opacity: 0, y: -12, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -10, scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 420, damping: 25 }}
            className="absolute top-14 left-1/2 -translate-x-1/2 z-40 w-84 p-4 rounded-2xl bg-dark-900/95 border border-white/10 shadow-2xl backdrop-blur-xl flex flex-col gap-3"
          >
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <div className="flex items-center gap-2"><Calendar className="w-4 h-4 text-accent-cyan" /><span className="text-xs font-bold text-white">{isFa ? 'پرش به تاریخ' : 'Jump to Date'}</span></div>
              <button type="button" onClick={() => setIsDateNavOpen(false)} className="p-1 rounded-lg hover:bg-white/10 text-gray-400 hover:text-white cursor-pointer"><X className="w-3.5 h-3.5" /></button>
            </div>

            {floatingScrollDate && (
              <div className="p-2.5 rounded-xl bg-white/5 border border-white/5 flex flex-col gap-0.5">
                <span className="text-[10px] text-gray-400 font-medium">{isFa ? 'تاریخ پیام فعلی در کادر:' : 'Current visible date:'}</span>
                <span className="text-xs font-bold text-accent-cyan">{new Intl.DateTimeFormat('fa-IR-u-ca-persian', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }).format(floatingScrollDate)}</span>
                <span className="text-[10px] text-gray-400 font-mono">{new Intl.DateTimeFormat('en-US', { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' }).format(floatingScrollDate)}</span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-1.5">
              {[
                { key: 'today', label: isFa ? 'امروز (Today)' : 'Today', icon: <Clock className="w-3 h-3 text-accent-cyan" /> },
                { key: 'yesterday', label: isFa ? 'دیروز (Yesterday)' : 'Yesterday', icon: <Clock className="w-3 h-3 text-amber-400" /> },
                { key: 'week', label: isFa ? '۱ هفته پیش' : '1 Week Ago', icon: <Calendar className="w-3 h-3 text-emerald-400" /> },
                { key: 'month', label: isFa ? '۱ ماه پیش' : '1 Month Ago', icon: <Calendar className="w-3 h-3 text-indigo-400" /> },
                { key: 'threeMonths', label: isFa ? '۳ ماه پیش' : '3 Months Ago', icon: <Calendar className="w-3 h-3 text-violet-400" /> },
                { key: 'first', label: isFa ? 'اولین پیام چت' : 'First Message', icon: <ChevronUp className="w-3 h-3 text-pink-400" /> },
              ].map((item) => (
                <button key={item.key} type="button" onClick={() => onJumpToPreset(item.key as any)} className="px-2.5 py-1.5 rounded-lg bg-dark-800 hover:bg-dark-750 text-gray-300 hover:text-white text-[11px] font-medium border border-white/5 flex items-center gap-1.5 cursor-pointer">
                  {item.icon}<span>{item.label}</span>
                </button>
              ))}
            </div>

            <div className="pt-2 border-t border-white/10 flex flex-col gap-1.5">
              <label className="text-[10px] text-gray-400 font-medium">{isFa ? 'انتخاب تاریخ تقویم (Calendar Date):' : 'Select Calendar Date:'}</label>
              <div className="flex items-center gap-2">
                <input type="date" value={targetJumpDate} onChange={(e) => setTargetJumpDate(e.target.value)} className="flex-1 bg-black/50 border border-white/10 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-accent-cyan" />
                <button type="button" onClick={() => { if (targetJumpDate) onJumpToTimestamp(new Date(targetJumpDate).getTime()) }} disabled={!targetJumpDate} className="px-3 py-1.5 rounded-xl bg-accent-cyan hover:bg-cyan-400 disabled:opacity-50 text-dark-950 font-bold text-xs cursor-pointer">{isFa ? 'برو' : 'Go'}</button>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  </>
)
