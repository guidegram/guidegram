import React from 'react'
import { BellOff, Calendar, Check, ChevronDown, Clock, Mic, Send, Trash2 } from 'lucide-react'
import { useI18n } from '../../i18n'
import { formatDuration } from '../../utils/textUtils'

export const VoiceRecorderBar: React.FC<{
  recordingDuration: number
  recordingWaveform: number[]
  isUploadingVoice: boolean
  onCancel: () => void
  onStopAndSend: () => void
}> = ({ recordingDuration, recordingWaveform, isUploadingVoice, onCancel, onStopAndSend }) => (
  <div className="flex items-center gap-3 w-full bg-dark-800/95 border border-red-500/30 rounded-2xl px-4 py-2 shadow-lg animate-in fade-in slide-in-from-bottom-1 duration-150">
    <div className="flex items-center gap-2 shrink-0">
      <span className="relative flex h-3 w-3">
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75" />
        <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500" />
      </span>
      <span className="font-mono text-xs font-semibold text-red-400 tracking-wider">{formatDuration(recordingDuration)}</span>
    </div>
    <div className="flex-1 flex items-center gap-1 h-6 px-3 overflow-hidden justify-center">
      {recordingWaveform.map((lvl, idx) => (
        <div key={idx} style={{ height: `${Math.max(15, Math.min(100, lvl))}%` }} className="w-1 bg-red-400/80 rounded-full transition-all duration-75" />
      ))}
    </div>
    <button type="button" onClick={onCancel} disabled={isUploadingVoice} className="p-2 text-gray-400 hover:text-red-400 hover:bg-red-500/10 rounded-xl cursor-pointer shrink-0" title="Cancel recording"><Trash2 className="w-4 h-4" /></button>
    <button type="button" onClick={onStopAndSend} disabled={isUploadingVoice} className="p-2.5 bg-primary-600 hover:bg-primary-500 text-white rounded-xl shadow-glow flex items-center justify-center cursor-pointer shrink-0" title="Send voice message">
      {isUploadingVoice ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Send className="w-4 h-4" />}
    </button>
  </div>
)

export const SendButtonGroup: React.FC<{
  hasContent: boolean
  isEditing: boolean
  slowModeSecondsLeft: number
  canSendMedia: boolean
  isSendMenuOpen: boolean
  setIsSendMenuOpen: React.Dispatch<React.SetStateAction<boolean>>
  onSend: (e?: React.FormEvent, opts?: { silent?: boolean; scheduleDate?: number }) => void
  onOpenScheduleModal: () => void
  onOpenScheduledList: () => void
  onStartRecording: () => void
  onShowToast: (msg: string) => void
}> = ({
  hasContent, isEditing, slowModeSecondsLeft, canSendMedia, isSendMenuOpen, setIsSendMenuOpen,
  onSend, onOpenScheduleModal, onOpenScheduledList, onStartRecording, onShowToast,
}) => {
  const { t } = useI18n()

  if (!hasContent) {
    return (
      <button
        type="button" disabled={!canSendMedia || slowModeSecondsLeft > 0}
        aria-label={!canSendMedia ? 'Voice messages restricted in this group' : 'Record Voice Message'}
        onClick={() => {
          if (!canSendMedia) onShowToast('Sending voice/media is restricted in this group.')
          else if (slowModeSecondsLeft > 0) onShowToast(`Slow mode active. Please wait ${slowModeSecondsLeft}s.`)
          else onStartRecording()
        }}
        className={`p-2.5 rounded-2xl shrink-0 touch-hit-slop min-w-[40px] min-h-[40px] flex items-center justify-center ${!canSendMedia || slowModeSecondsLeft > 0 ? 'opacity-30 cursor-not-allowed text-gray-600' : 'text-gray-400 hover:text-white hover:bg-dark-800 cursor-pointer'}`}
        title={!canSendMedia ? 'Voice messages restricted in this group' : slowModeSecondsLeft > 0 ? `Slow mode: wait ${slowModeSecondsLeft}s` : 'Record Voice Message'}
      >
        <Mic className="w-4 h-4" />
      </button>
    )
  }

  return (
    <div className="relative flex items-center shrink-0">
      {!isEditing && isSendMenuOpen && (
        <div onClick={(e) => e.stopPropagation()} className="absolute bottom-full end-0 mb-2 w-56 bg-dark-800/95 border border-white/10 rounded-2xl shadow-2xl backdrop-blur-md p-1.5 flex flex-col gap-1 z-50 text-xs select-none">
          <button type="button" onClick={() => { setIsSendMenuOpen(false); onSend(undefined, { silent: true }) }} className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-gray-200 hover:text-white hover:bg-white/10 text-start cursor-pointer">
            <div className="w-7 h-7 rounded-lg bg-accent-cyan/15 text-accent-cyan flex items-center justify-center shrink-0"><BellOff className="w-4 h-4" /></div>
            <div className="flex flex-col text-start"><span className="font-semibold text-gray-100">{t('chat.send_without_sound')}</span><span className="text-[10px] text-gray-400">{t('chat.silent_notification')}</span></div>
          </button>
          <button type="button" onClick={() => { setIsSendMenuOpen(false); onOpenScheduleModal() }} className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-gray-200 hover:text-white hover:bg-white/10 text-start cursor-pointer">
            <div className="w-7 h-7 rounded-lg bg-accent-violet/15 text-accent-violet flex items-center justify-center shrink-0"><Clock className="w-4 h-4" /></div>
            <div className="flex flex-col text-start"><span className="font-semibold text-gray-100">{t('chat.schedule_message')}</span><span className="text-[10px] text-gray-400">{t('chat.send_at_specific_time')}</span></div>
          </button>
          <button type="button" onClick={() => { setIsSendMenuOpen(false); onOpenScheduledList() }} className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-gray-200 hover:text-white hover:bg-white/10 text-start cursor-pointer">
            <div className="w-7 h-7 rounded-lg bg-primary-500/15 text-primary-400 flex items-center justify-center shrink-0"><Calendar className="w-4 h-4" /></div>
            <div className="flex flex-col text-start"><span className="font-semibold text-gray-100">{t('chat.scheduled_queue')}</span><span className="text-[10px] text-gray-400">{t('chat.view_manage_pending')}</span></div>
          </button>
        </div>
      )}
      <button
        type="submit" disabled={slowModeSecondsLeft > 0}
        aria-label={isEditing ? 'Save edited message' : slowModeSecondsLeft > 0 ? `Slow mode active: wait ${slowModeSecondsLeft}s` : 'Send message'}
        title={isEditing ? 'Save edited message' : slowModeSecondsLeft > 0 ? `Slow mode: wait ${slowModeSecondsLeft}s` : 'Send message (Right-click for Silent / Schedule)'}
        onContextMenu={(e) => { e.preventDefault(); if (!isEditing && slowModeSecondsLeft <= 0) setIsSendMenuOpen((v) => !v) }}
        className={`p-2.5 text-white ${isEditing ? 'rounded-2xl' : 'rounded-s-2xl'} shadow-glow flex items-center justify-center min-w-[40px] min-h-[40px] ${slowModeSecondsLeft > 0 ? 'bg-dark-700 text-gray-400 cursor-not-allowed gap-1.5 px-3' : isEditing ? 'bg-accent-cyan cursor-pointer' : 'bg-primary-600 hover:bg-primary-500 cursor-pointer'}`}
      >
        {isEditing ? <Check className="w-4 h-4" /> : slowModeSecondsLeft > 0 ? <><Clock className="w-3.5 h-3.5 text-amber-400" /><span className="text-xs font-mono font-bold text-amber-300">{slowModeSecondsLeft}s</span></> : <Send className="w-4 h-4" />}
      </button>
      {!isEditing && (
        <button type="button" disabled={slowModeSecondsLeft > 0} onClick={(e) => { e.stopPropagation(); if (slowModeSecondsLeft <= 0) setIsSendMenuOpen((v) => !v) }} className={`p-2.5 text-primary-200 hover:text-white rounded-e-2xl border-s border-white/10 min-w-[32px] min-h-[40px] ${slowModeSecondsLeft > 0 ? 'bg-dark-750 cursor-not-allowed opacity-50' : 'bg-primary-700 hover:bg-primary-600 cursor-pointer'}`}>
          <ChevronDown className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  )
}
