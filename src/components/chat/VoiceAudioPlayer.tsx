import React from 'react'
import { Languages, Loader2, Pause, Play } from 'lucide-react'
import { MessageItem } from '../../types/telegram'
import { useI18n } from '../../i18n'
import { copyTextToClipboard } from '../../utils/clipboard'
import { formatDuration } from '../../utils/textUtils'
import { wasmResampleWaveform } from '../../wasm'

export interface VoiceAudioPlayerProps {
  msg: MessageItem
  isPlaying: boolean
  isLoading: boolean
  currentTime: number
  playbackSpeed: number
  transcription?: { text: string; error?: string }
  isTranscribing: boolean
  audioPlayerRef: React.RefObject<HTMLAudioElement | null>
  onPlayVoice: (msg: MessageItem) => Promise<void>
  onSeek: (newTime: number) => void
  onToggleSpeed: () => void
  onTranscribe: (msgId: number) => void
  onShowToast: (msg: string) => void
}

const DEFAULT_WAVEFORM = [40, 70, 30, 90, 60, 45, 80, 55, 35, 65, 85, 40, 60, 30, 80, 50]

export const VoiceAudioPlayer: React.FC<VoiceAudioPlayerProps> = React.memo(({
  msg,
  isPlaying,
  isLoading,
  currentTime,
  playbackSpeed,
  transcription,
  isTranscribing,
  audioPlayerRef,
  onPlayVoice,
  onSeek,
  onToggleSpeed,
  onTranscribe,
  onShowToast,
}) => {
  const { t } = useI18n()
  const duration = msg.mediaDuration || 0
  const currentPos = isPlaying ? currentTime : 0
  const progressRatio = duration > 0 ? Math.min(1, currentPos / duration) : 0

  const rawWaveform = msg.voiceWaveform?.length ? msg.voiceWaveform : DEFAULT_WAVEFORM
  const bars = wasmResampleWaveform(rawWaveform, 36)

  return (
    <div className="mb-2 rounded-2xl overflow-hidden max-w-sm border border-white/10 bg-dark-850/90 p-3 shadow-sm">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => void onPlayVoice(msg)}
          className="w-10 h-10 rounded-xl bg-accent-emerald/25 hover:bg-accent-emerald text-accent-emerald hover:text-white flex items-center justify-center shrink-0 transition-all cursor-pointer shadow-sm"
          title={isPlaying ? 'Pause' : 'Play Voice Message'}
        >
          {isLoading ? (
            <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
          ) : isPlaying ? (
            <Pause className="w-5 h-5 fill-current" />
          ) : (
            <Play className="w-5 h-5 fill-current ml-0.5" />
          )}
        </button>

        <div className="flex-1 min-w-0">
          <div
            onClick={(e) => {
              e.stopPropagation()
              const rect = e.currentTarget.getBoundingClientRect()
              const clickX = Math.max(0, Math.min(rect.width, e.clientX - rect.left))
              const seekRatio = rect.width > 0 ? clickX / rect.width : 0
              const newTime = seekRatio * duration
              if (isPlaying && audioPlayerRef.current) {
                audioPlayerRef.current.currentTime = newTime
                onSeek(newTime)
              } else {
                void onPlayVoice(msg).then(() => {
                  if (audioPlayerRef.current) {
                    audioPlayerRef.current.currentTime = newTime
                    onSeek(newTime)
                  }
                })
              }
            }}
            title={t('voice.seek') || 'Click to seek'}
            className="relative flex items-center gap-0.5 h-6 cursor-pointer py-1 group/waveform select-none"
          >
            <div
              className="absolute bottom-0 left-0 h-[2px] rounded-full bg-accent-emerald/40 waveform-track-elastic pointer-events-none"
              style={{ width: `${progressRatio * 100}%` }}
            />

            {bars.map((val, i) => {
              const barProgress = i / bars.length
              const isPassed = barProgress <= progressRatio
              const heightPercent = Math.max(18, Math.min(100, Math.round(val * 100)))
              return (
                <div
                  key={i}
                  style={{ height: `${heightPercent}%` }}
                  className={`w-1 rounded-full waveform-bar-elastic group-hover/waveform:scale-y-110 ${
                    isPassed
                      ? 'bg-accent-emerald shadow-[0_0_4px_rgba(16,185,129,0.35)]'
                      : 'bg-white/20 hover:bg-white/40'
                  }`}
                />
              )
            })}
          </div>

          <div className="flex items-center justify-between text-[10px] text-gray-400 mt-1">
            <span>
              {isPlaying
                ? `${formatDuration(Math.round(currentTime))} / ${formatDuration(duration)}`
                : `Voice • ${formatDuration(duration)}`}
            </span>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onToggleSpeed}
                title="Toggle playback speed"
                className="px-1.5 py-0.5 rounded bg-white/10 hover:bg-white/20 text-gray-300 hover:text-white font-mono text-[9px] transition-colors cursor-pointer"
              >
                {playbackSpeed}x
              </button>

              <button
                type="button"
                onClick={() => onTranscribe(msg.id)}
                title={transcription?.text ? 'Hide transcription' : 'Transcribe voice to text (Speech-to-Text)'}
                className={`px-1.5 py-0.5 rounded font-medium text-[9px] transition-colors flex items-center gap-1 cursor-pointer ${
                  transcription?.text
                    ? 'bg-accent-cyan/25 text-accent-cyan border border-accent-cyan/40'
                    : isTranscribing
                    ? 'bg-accent-cyan/15 text-accent-cyan animate-pulse'
                    : 'bg-white/10 hover:bg-white/20 text-gray-300 hover:text-white'
                }`}
              >
                {isTranscribing ? <Loader2 className="w-2.5 h-2.5 animate-spin inline" /> : <Languages className="w-2.5 h-2.5 inline" />}
                <span>{isTranscribing ? 'Transcribing...' : 'A➔文'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {transcription?.text && (
        <div className="mt-2.5 pt-2 border-t border-white/5 text-xs text-gray-200 leading-relaxed font-sans animate-in fade-in duration-150">
          <div className="flex items-center justify-between text-[10px] text-accent-cyan font-semibold mb-1">
            <span className="flex items-center gap-1"><Languages className="w-3 h-3" /><span>Transcription</span></span>
            <button
              type="button"
              onClick={() => {
                void copyTextToClipboard(transcription.text)
                onShowToast('Transcription copied!')
              }}
              className="hover:underline text-gray-400 hover:text-white cursor-pointer"
            >
              Copy
            </button>
          </div>
          <p className="select-text whitespace-pre-wrap">{transcription.text}</p>
        </div>
      )}
      {transcription?.error && (
        <div className="mt-2 text-[10px] text-accent-rose opacity-80">{transcription.error}</div>
      )}
    </div>
  )
})
