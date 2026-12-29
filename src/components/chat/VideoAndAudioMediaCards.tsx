import React from 'react'
import { Check, Download, Music, Pause, Play, X } from 'lucide-react'
import { AutoDownloadConfig, MessageItem } from '../../types/telegram'
import { useI18n } from '../../i18n'
import { computeMediaBoxDimensions } from '../../utils/mediaDimensions'
import { formatDuration, formatFileSize } from '../../utils/textUtils'
import { VideoPlayer } from '../VideoPlayer'
import { toPlatformMediaUrl } from '../../platform/transport'

interface VideoMediaCardProps {
  msg: MessageItem
  downloadedMedia: Record<string, string>
  loadingMediaIds: Record<string, boolean>
  downloadProgress: Record<number, { progress: number; bytesReceived: number; totalBytes?: number }>
  autoDownload?: AutoDownloadConfig
  chat?: { id: string; accountId: string; isChannel?: boolean; isGroup?: boolean }
  activeVideoId: number | null
  setActiveVideoId: (id: number | null) => void
  autoDownloadedIdsRef: React.MutableRefObject<Set<string | number>>
  onRequestMediaDownload: (msg: MessageItem, thumbOnly?: boolean, force?: boolean) => Promise<string | null | void>
  onCancelDownload: (msg: MessageItem) => void
  onSaveMedia: (msg: MessageItem) => Promise<void>
  onShowToast: (msg: string, variant?: 'success' | 'error') => void
}

export const VideoMediaCard: React.FC<VideoMediaCardProps> = ({
  msg, downloadedMedia, loadingMediaIds, downloadProgress, autoDownload, chat,
  activeVideoId, setActiveVideoId, autoDownloadedIdsRef, onRequestMediaDownload, onCancelDownload, onSaveMedia, onShowToast,
}) => {
  const { t } = useI18n()
  const fullVideoUrl =
    (downloadedMedia[`${msg.id}`] ? toPlatformMediaUrl(downloadedMedia[`${msg.id}`]) : null) ||
    (msg.mediaFilePath ? toPlatformMediaUrl(msg.mediaFilePath) : null)
  const targetAccountId = chat?.accountId || msg.accountId
  const targetChatId = chat?.id || msg.chatId
  const streamVideoUrl =
    targetAccountId && targetChatId
      ? toPlatformMediaUrl(`guidegram-media://stream/${encodeURIComponent(targetAccountId)}/${encodeURIComponent(targetChatId)}/${msg.id}`)
      : null
  const activeVideoSrc = fullVideoUrl || streamVideoUrl
  const highResThumb = downloadedMedia[`${msg.id}_thumb`]
  const thumbUrl = highResThumb || msg.mediaUrl || msg.strippedThumb

  const isChannel = !!chat?.isChannel, isGroup = !!chat?.isGroup, isPrivate = !isChannel && !isGroup
  const activeProfileKey = autoDownload?.activeNetworkProfile || autoDownload?.networkProfiles?.activeProfile || 'wifi'
  const activeProfile = autoDownload?.networkProfiles?.[activeProfileKey]
  const peerAllowsThumb = activeProfile
    ? ((isChannel && activeProfile.peers.channels) || (isGroup && activeProfile.peers.groups) || (isPrivate && activeProfile.peers.privateChats))
    : (isChannel ? !!autoDownload?.photosInChannels : isGroup ? !!autoDownload?.photosInGroups : autoDownload?.photosInPrivate !== false)
  const allowThumb = autoDownload?.enabled !== false && (!activeProfile || activeProfile.photos) && peerAllowsThumb
  const allowVideo = (() => {
    if (!autoDownload || autoDownload.enabled === false) return false
    const maxBytes = (activeProfile?.maxVideoSizeMB ?? autoDownload.maxVideoSizeMB ?? 10) * 1024 * 1024
    if (msg.mediaFileSize && maxBytes > 0 && msg.mediaFileSize > maxBytes) return false
    if (activeProfile) {
      if (!activeProfile.videos) return false
      return (isChannel && activeProfile.peers.channels) || (isGroup && activeProfile.peers.groups) || (isPrivate && activeProfile.peers.privateChats)
    }
    return isChannel ? !!autoDownload.videosInChannels : isGroup ? !!autoDownload.videosInGroups : !!autoDownload.videosInPrivate
  })()

  if (!highResThumb && allowThumb && !autoDownloadedIdsRef.current.has(`${msg.id}_thumb`)) {
    autoDownloadedIdsRef.current.add(`${msg.id}_thumb`)
    setTimeout(() => void onRequestMediaDownload(msg, true), 50)
  }
  if (!fullVideoUrl && allowVideo && !autoDownloadedIdsRef.current.has(msg.id)) {
    autoDownloadedIdsRef.current.add(msg.id)
    setTimeout(() => void onRequestMediaDownload(msg, false), 100)
  }

  if (activeVideoId === msg.id && activeVideoSrc) {
    return (
      <div className="mb-2 w-full max-w-[420px]">
        <VideoPlayer src={activeVideoSrc} poster={thumbUrl} fileName={msg.mediaFileName} duration={msg.mediaDuration} onClose={() => setActiveVideoId(null)} onShowToast={onShowToast} onDownload={() => void onSaveMedia(msg)} />
      </div>
    )
  }

  const isLoadingVideo = loadingMediaIds[`${msg.id}`]
  const currentDl = downloadProgress[msg.id]
  const isDownloading = currentDl && currentDl.progress >= 0 && currentDl.progress < 100
  const { clampedAspect, style: videoBoxStyle } = computeMediaBoxDimensions(msg.mediaWidth, msg.mediaHeight, msg.strippedThumb, 420, 380, 0.6, 2.0)

  return (
    <div
      onClick={async () => {
        if (activeVideoSrc) {
          setActiveVideoId(msg.id)
          return
        }
        if (isDownloading) return
        onShowToast(t('chat.buffering_video'))
        const url = await onRequestMediaDownload(msg, false, true)
        if (url) setActiveVideoId(msg.id)
        else onShowToast(t('chat.video_stream_error'), 'error')
      }}
      style={videoBoxStyle}
      className={`relative mb-2 w-full ${!clampedAspect ? 'max-w-[420px] aspect-video min-h-[190px] max-h-[360px]' : ''} rounded-2xl overflow-hidden bg-dark-950/80 border border-white/10 shadow-lg group/video cursor-pointer select-none transition-all duration-200 hover:border-white/20`}
    >
      {thumbUrl ? (
        <img src={thumbUrl} alt={msg.mediaFileName || 'Video'} onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none' }} className={`w-full h-full object-cover transition-transform duration-500 ease-out group-hover/video:scale-105 ${!highResThumb && thumbUrl === msg.strippedThumb ? 'filter blur-[4px] scale-105' : ''}`} />
      ) : (
        <div className="absolute inset-0 bg-gradient-to-br from-dark-900 via-dark-850 to-dark-900 flex items-center justify-center"><Play className="w-12 h-12 text-white/15" /></div>
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/10 to-black/45 pointer-events-none" />
      <div className="absolute top-2.5 start-2.5 z-20 flex items-center gap-2 px-2.5 py-1 rounded-xl bg-black/60 backdrop-blur-md border border-white/15 text-white text-[11px] font-mono pointer-events-none">
        {fullVideoUrl ? <Play className="w-3.5 h-3.5 fill-white" /> : <Download className="w-3.5 h-3.5" />}
        <div className="flex flex-col text-left leading-none gap-0.5">
          <span className="font-bold">{msg.mediaDuration ? formatDuration(msg.mediaDuration) : '00:00'}</span>
          {msg.mediaFileSize && <span className="text-[9px] text-white/75">{formatFileSize(msg.mediaFileSize)}</span>}
        </div>
      </div>
      <button type="button" onClick={(e) => { e.stopPropagation(); void onSaveMedia(msg) }} title={t('chat.download_video')} className="absolute top-2.5 end-2.5 z-20 p-2 rounded-xl bg-black/60 hover:bg-black/85 text-white opacity-0 group-hover/video:opacity-100 transition-opacity backdrop-blur-md border border-white/15 cursor-pointer"><Download className="w-4 h-4" /></button>
      <div className="absolute inset-0 flex items-center justify-center z-15 pointer-events-none">
        {isDownloading ? (
          <div className="relative pointer-events-auto flex flex-col items-center gap-2" onClick={(e) => e.stopPropagation()}>
            <div className="relative w-14 h-14 rounded-full bg-black/70 backdrop-blur-md border border-white/20 flex items-center justify-center shadow-2xl">
              <svg className="absolute inset-0 w-full h-full -rotate-90">
                <circle cx="28" cy="28" r="22" className="stroke-white/20" strokeWidth="3" fill="none" />
                <circle cx="28" cy="28" r="22" className="stroke-primary-400 transition-all duration-150" strokeWidth="3" fill="none" strokeDasharray={2 * Math.PI * 22} strokeDashoffset={2 * Math.PI * 22 * (1 - currentDl.progress / 100)} strokeLinecap="round" />
              </svg>
              <button type="button" onClick={() => onCancelDownload(msg)} title={t('chat.stop_download')} className="z-10 p-1 text-white hover:text-red-400 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <div className="px-2.5 py-0.5 rounded-full bg-black/75 text-[10px] font-mono text-white/90 border border-white/15">
              {Math.round(Number.isFinite(currentDl.progress) ? currentDl.progress : 0)}% • {formatFileSize(currentDl.bytesReceived)} / {formatFileSize((currentDl.totalBytes && Number.isFinite(currentDl.totalBytes) ? currentDl.totalBytes : 0) || msg.mediaFileSize || 0)}
            </div>
          </div>
        ) : (
          <div className="w-14 h-14 rounded-full bg-black/50 text-white flex items-center justify-center backdrop-blur-md border border-white/25 shadow-2xl">
            {isLoadingVideo ? <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Play className="w-6 h-6 fill-white ml-0.5" />}
          </div>
        )}
      </div>
    </div>
  )
}

interface AudioMediaCardProps {
  msg: MessageItem
  mediaUrl?: string
  isLoading: boolean
  isPlaying: boolean
  voiceCurrentTime: number
  audioPlayerRef: React.RefObject<HTMLAudioElement | null>
  onPlayVoice: (msg: MessageItem) => Promise<void>
  onSeekVoice: (t: number) => void
  onSaveMedia: (msg: MessageItem) => Promise<void>
  onRequestDownload: (msg: MessageItem, thumbOnly?: boolean, force?: boolean) => Promise<string | null | void>
}

export const AudioMediaCard: React.FC<AudioMediaCardProps> = ({
  msg, mediaUrl, isLoading, isPlaying, voiceCurrentTime, audioPlayerRef, onPlayVoice, onSeekVoice, onSaveMedia, onRequestDownload,
}) => {
  const isDownloaded = Boolean(mediaUrl)
  const duration = msg.mediaDuration || 0
  const currentPos = isPlaying ? voiceCurrentTime : 0
  const trackTitle = msg.mediaTitle || msg.mediaFileName?.replace(/\.[^/.]+$/, '') || 'Audio Track'
  const trackPerformer = msg.mediaPerformer || msg.senderName || 'Music'
  const thumbSrc = msg.mediaThumbnailUrl || msg.strippedThumb || null

  return (
    <div className="mb-2 rounded-2xl overflow-hidden max-w-sm border border-white/10 bg-dark-850/90 p-3 shadow-md flex items-center gap-3">
      <div className="relative w-12 h-12 rounded-full shrink-0 overflow-hidden bg-primary-600/30 border border-white/15 flex items-center justify-center shadow-inner">
        {thumbSrc ? <img src={thumbSrc} alt="" className="w-full h-full object-cover select-none" /> : <div className="w-full h-full bg-gradient-to-tr from-primary-700 to-accent-cyan/40 flex items-center justify-center"><Music className="w-5 h-5 text-accent-cyan" /></div>}
        <button type="button" onClick={() => void onPlayVoice(msg)} title={isPlaying ? 'Pause' : 'Play Music'} className="absolute inset-0 bg-black/40 hover:bg-black/60 flex items-center justify-center text-white transition-all cursor-pointer backdrop-blur-[1px]">
          {isLoading ? <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" /> : isPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current ml-0.5" />}
        </button>
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-1 mb-0.5">
          <span className="text-xs font-bold text-gray-100 truncate select-text" title={trackTitle}>{trackTitle}</span>
          <span className="text-[10px] text-gray-400 font-mono shrink-0 ml-1">{isPlaying ? formatDuration(Math.round(currentPos)) : (duration > 0 ? formatDuration(duration) : formatFileSize(msg.mediaFileSize))}</span>
        </div>
        <div className="text-[11px] text-gray-400 truncate mb-1.5 select-text" title={trackPerformer}>{trackPerformer}</div>
        <div
          onClick={(e) => {
            e.stopPropagation()
            const rect = e.currentTarget.getBoundingClientRect()
            const newTime = (rect.width > 0 ? Math.max(0, Math.min(rect.width, e.clientX - rect.left)) / rect.width : 0) * duration
            if (isPlaying && audioPlayerRef.current) { audioPlayerRef.current.currentTime = newTime; onSeekVoice(newTime) }
            else void onPlayVoice(msg).then(() => { if (audioPlayerRef.current) { audioPlayerRef.current.currentTime = newTime; onSeekVoice(newTime) } })
          }}
          className="relative w-full h-1.5 bg-white/10 hover:h-2 rounded-full cursor-pointer overflow-hidden transition-all"
        >
          <div style={{ width: `${duration > 0 ? Math.min(100, (currentPos / duration) * 100) : 0}%` }} className="h-full bg-gradient-to-r from-primary-400 to-accent-cyan rounded-full" />
        </div>
      </div>
      <button type="button" onClick={(e) => { e.stopPropagation(); void (isDownloaded ? onSaveMedia(msg) : onRequestDownload(msg, false, true)) }} title={isDownloaded ? 'Save File to Computer' : 'Download Audio'} className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-gray-300 hover:text-white transition-colors cursor-pointer shrink-0">
        {isLoading ? <div className="w-4 h-4 border-2 border-primary-400 border-t-transparent rounded-full animate-spin" /> : isDownloaded ? <Check className="w-4 h-4 text-emerald-400" /> : <Download className="w-4 h-4" />}
      </button>
    </div>
  )
}
