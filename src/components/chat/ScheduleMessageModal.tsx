import React from 'react'
import { Clock, X } from 'lucide-react'

interface ScheduleMessageModalProps {
  isOpen: boolean
  customScheduleTime: string
  setCustomScheduleTime: (v: string) => void
  onClose: () => void
  onSchedule: (timestampMs: number) => void
  onShowToast: (msg: string) => void
}

export const ScheduleMessageModal: React.FC<ScheduleMessageModalProps> = ({
  isOpen, customScheduleTime, setCustomScheduleTime, onClose, onSchedule, onShowToast,
}) => {
  if (!isOpen) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-150 select-none">
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-sm bg-dark-850 border border-white/10 rounded-3xl shadow-2xl p-5 flex flex-col gap-4 animate-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-accent-violet/20 text-accent-violet flex items-center justify-center"><Clock className="w-4 h-4" /></div>
            <h3 className="text-sm font-bold text-white">Schedule Message</h3>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 cursor-pointer"><X className="w-4 h-4" /></button>
        </div>
        <p className="text-xs text-gray-400">Select when you would like this message to be sent automatically:</p>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={() => { onClose(); onSchedule(Date.now() + 30 * 60000) }} className="p-2.5 rounded-xl bg-dark-800 hover:bg-dark-750 border border-white/5 hover:border-accent-violet/40 text-left cursor-pointer group">
            <div className="text-xs font-semibold text-gray-200 group-hover:text-accent-violet">In 30 minutes</div>
            <div className="text-[10px] text-gray-400 font-mono">{new Date(Date.now() + 30 * 60000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
          </button>
          <button type="button" onClick={() => { onClose(); onSchedule(Date.now() + 2 * 3600000) }} className="p-2.5 rounded-xl bg-dark-800 hover:bg-dark-750 border border-white/5 hover:border-accent-violet/40 text-left cursor-pointer group">
            <div className="text-xs font-semibold text-gray-200 group-hover:text-accent-violet">In 2 hours</div>
            <div className="text-[10px] text-gray-400 font-mono">{new Date(Date.now() + 2 * 3600000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
          </button>
          <button
            type="button"
            onClick={() => {
              const tmr = new Date(); tmr.setDate(tmr.getDate() + 1); tmr.setHours(9, 0, 0, 0)
              onClose(); onSchedule(tmr.getTime())
            }}
            className="p-2.5 rounded-xl bg-dark-800 hover:bg-dark-750 border border-white/5 hover:border-accent-violet/40 text-left cursor-pointer group col-span-2"
          >
            <div className="text-xs font-semibold text-gray-200 group-hover:text-accent-violet">Tomorrow at 09:00 AM</div>
            <div className="text-[10px] text-gray-400 font-mono">{new Date(Date.now() + 86400000).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })} • 09:00</div>
          </button>
        </div>
        <div className="space-y-1.5 pt-1 border-t border-white/5">
          <label className="text-[11px] font-medium text-gray-300">Or choose custom date &amp; time:</label>
          <input type="datetime-local" value={customScheduleTime} onChange={(e) => setCustomScheduleTime(e.target.value)} min={new Date(Date.now() + 60000).toISOString().slice(0, 16)} className="w-full bg-dark-750 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-accent-violet/50 font-mono" />
        </div>
        <div className="flex items-center justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl text-xs text-gray-400 hover:text-white hover:bg-white/5 cursor-pointer">Cancel</button>
          <button
            type="button" disabled={!customScheduleTime}
            onClick={() => {
              const t = new Date(customScheduleTime).getTime()
              if (isNaN(t) || t <= Date.now()) { onShowToast('Please select a future time'); return }
              onClose(); onSchedule(t)
            }}
            className="px-4 py-2 rounded-xl bg-accent-violet hover:bg-violet-600 disabled:opacity-40 text-xs font-semibold text-white shadow-glow cursor-pointer"
          >
            Schedule Message
          </button>
        </div>
      </div>
    </div>
  )
}
