import React, { useRef, useState } from 'react'
import { Check, Download, FileText, Folder, Maximize2, Pause, Play, Sparkles, Volume2, VolumeX } from 'lucide-react'
import { AutoDownloadConfig, MessageItem } from '../../types/telegram'
import { useI18n } from '../../i18n'
import { toPlatformMediaUrl } from '../../platform/transport'
import { computeMediaBoxDimensions } from '../../utils/mediaDimensions'
import { formatDuration, formatFileSize } from '../../utils/textUtils'
import { getVideoNoteClipStyle, resolveVideoNoteShape, VIDEO_NOTE_SHAPES } from './hooks/useVoiceRecorder'
import { GroupedMediaAlbum } from './GroupedMediaAlbum'
import { SimpleMediaCards } from './SimpleMediaCards'
import { AudioMediaCard, VideoMediaCard } from './VideoAndAudioMediaCards'
import { VoiceAudioPlayer } from './VoiceAudioPlayer'

export interface MessageMediaRendererProps {
  msg: MessageItem
  groupedAlbums: Map<string, MessageItem[]>
  downloadedMedia: Record<string, string>
  loadingMediaIds: Record<string, boolean>
  downloadProgress: Record<number, { progress: number; bytesReceived: number; totalBytes?: number }>
  autoDownload?: AutoDownloadConfig
  chat?: { id: string; accountId: string; isChannel?: boolean; isGroup?: boolean }
  activeVideoId: number | null
  setActiveVideoId: (id: number | null) => void
  playingVoiceId: number | null
  voiceCurrentTime: number
  voicePlaybackSpeed: number
  transcriptions: Record<number, { text: string; error?: string }>
  transcribingIds: Record<number, boolean>
  audioPlayerRef: React.RefObject<HTMLAudioElement | null>
  autoDownloadedIdsRef: React.MutableRefObject<Set<string | number>>
  failedMediaKeysRef: React.MutableRefObject<Set<string>>
  onOpenMediaViewer: (msg: MessageItem, url?: string) => void
  onRequestMediaDownload: (msg: MessageItem, thumbOnly?: boolean, force?: boolean) => Promise<string | null | void>
  onCancelDownload: (msg: MessageItem) => void
  onSaveMedia: (msg: MessageItem) => Promise<void>
  onPlayVoice: (msg: MessageItem) => Promise<void>
  onSeekVoice: (t: number) => void
  onToggleVoiceSpeed: () => void
  onTranscribeAudio: (msgId: number) => void
  onSafeOpenUrl: (url: string) => void
  onOpenPaidReaction: (msgId: number) => void
  onOpenAlbumContextMenu: (e: React.MouseEvent, msg: MessageItem) => void
  onMergeHistoricalMessages?: (msgs: MessageItem[]) => void
  onShowToast: (msg: string, variant?: 'success' | 'error') => void
}

const RoundVideoNoteCard: React.FC<{
  msg: MessageItem
  downloadedMedia: Record<string, string>
  loadingMediaIds: Record<string, boolean>
  chat?: { id: string; accountId: string; isChannel?: boolean; isGroup?: boolean }
  activeVideoId: number | null
  setActiveVideoId: (id: number | null) => void
  onRequestMediaDownload: (msg: MessageItem, thumbOnly?: boolean, force?: boolean) => Promise<string | null | void>
  onSaveMedia: (msg: MessageItem) => Promise<void>
}> = ({
  msg,
  downloadedMedia,
  loadingMediaIds,
  chat,
  activeVideoId,
  setActiveVideoId,
  onRequestMediaDownload,
  onSaveMedia,
}) => {
  const videoElRef = useRef<HTMLVideoElement | null>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [isMuted, setIsMuted] = useState(false)
  const shape = resolveVideoNoteShape(msg)
  const clipStyle = getVideoNoteClipStyle(shape)
  const shapeInfo = VIDEO_NOTE_SHAPES.find((s) => s.id === shape)

  const fullVideoUrl =
    (downloadedMedia[`${msg.id}`] ? toPlatformMediaUrl(downloadedMedia[`${msg.id}`]) : null) ||
    (msg.mediaFilePath ? toPlatformMediaUrl(msg.mediaFilePath) : null)
  const targetAccountId = chat?.accountId || msg.accountId
  const targetChatId = chat?.id || msg.chatId
  const streamVideoUrl =
    targetAccountId && targetChatId
      ? toPlatformMediaUrl(`guidegram-media://stream/${encodeURIComponent(targetAccountId)}/${encodeURIComponent(targetChatId)}/${msg.id}`)
      : null
  const activeSrc = fullVideoUrl || streamVideoUrl
  const thumbUrl = downloadedMedia[`${msg.id}_thumb`] || msg.mediaUrl || msg.strippedThumb
  const isActive = activeVideoId === msg.id

  const handleTogglePlay = async () => {
    if (!activeSrc) {
      await onRequestMediaDownload(msg, false, true)
      setActiveVideoId(msg.id)
      setIsPlaying(true)
      return
    }
    if (!isActive) {
      setActiveVideoId(msg.id)
      setIsPlaying(true)
      return
    }
    const el = videoElRef.current
    if (!el) return
    if (el.paused) {
      el.play().catch(() => {})
      setIsPlaying(true)
    } else {
      el.pause()
      setIsPlaying(false)
    }
  }

  return (
    <div className="mb-2 flex flex-col items-start gap-1.5 select-none">
      <div className="relative w-52 h-52 sm:w-60 sm:h-60 group/vnote">
        <div
          data-video-note-shape={shape}
          style={clipStyle}
          onClick={() => void handleTogglePlay()}
          className="w-full h-full bg-dark-950/90 border border-white/15 shadow-xl overflow-hidden cursor-pointer relative"
        >
          {isActive && activeSrc ? (
            <video
              ref={videoElRef}
              src={activeSrc}
              poster={thumbUrl}
              autoPlay
              loop
              muted={isMuted}
              playsInline
              onPlay={() => setIsPlaying(true)}
              onPause={() => setIsPlaying(false)}
              className="w-full h-full object-cover"
            />
          ) : thumbUrl ? (
            <img src={thumbUrl} alt="Video message" className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-dark-850 to-dark-950 flex items-center justify-center">
              <Play className="w-10 h-10 text-white/30" />
            </div>
          )}

          {(!isActive || !isPlaying) && (
            <div className="absolute inset-0 bg-black/25 flex items-center justify-center">
              <div className="w-12 h-12 rounded-full bg-black/60 backdrop-blur-md border border-white/25 text-white flex items-center justify-center shadow-lg">
                {loadingMediaIds[msg.id] ? (
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : isActive && isPlaying ? (
                  <Pause className="w-5 h-5 fill-white" />
                ) : (
                  <Play className="w-5 h-5 fill-white ml-0.5" />
                )}
              </div>
            </div>
          )}
        </div>

        <div className="mt-1 flex items-center justify-between gap-2 px-1">
          <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-black/55 border border-white/10 text-[10px] font-mono text-gray-200">
            <span>{msg.mediaDuration ? formatDuration(msg.mediaDuration) : '00:00'}</span>
            {shape !== 'circle' && shapeInfo && (
              <span className="inline-flex items-center gap-0.5 text-amber-300" title={`Premium mask: ${shapeInfo.label}`}>
                <Sparkles className="w-2.5 h-2.5" />
                <span>{shapeInfo.label}</span>
              </span>
            )}
          </div>
          <div className="flex items-center gap-1">
            {isActive && (
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); setIsMuted((m) => !m) }}
                className="p-1 rounded-lg bg-black/50 hover:bg-black/75 text-gray-200 border border-white/10 cursor-pointer"
                title={isMuted ? 'Unmute' : 'Mute'}
              >
                {isMuted ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
              </button>
            )}
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); void onSaveMedia(msg) }}
              className="p-1 rounded-lg bg-black/50 hover:bg-black/75 text-gray-200 border border-white/10 cursor-pointer"
              title="Save video message"
            >
              <Download className="w-3 h-3" />
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

export const MessageMediaRenderer: React.FC<MessageMediaRendererProps> = React.memo((props) => {
  const { t } = useI18n()
  const {
    msg, groupedAlbums, downloadedMedia, loadingMediaIds, downloadProgress, autoDownload, chat,
    activeVideoId, setActiveVideoId, playingVoiceId, voiceCurrentTime, voicePlaybackSpeed,
    transcriptions, transcribingIds, audioPlayerRef, autoDownloadedIdsRef, failedMediaKeysRef,
    onOpenMediaViewer, onRequestMediaDownload, onCancelDownload, onSaveMedia,
    onPlayVoice, onSeekVoice, onToggleVoiceSpeed, onTranscribeAudio,
    onSafeOpenUrl, onOpenPaidReaction, onOpenAlbumContextMenu, onMergeHistoricalMessages, onShowToast,
  } = props

  if (msg.groupedId) {
    const album = groupedAlbums.get(msg.groupedId)
    if (album && album.length > 1) {
      if (album[0].id !== msg.id) return null
      return (
        <GroupedMediaAlbum
          messages={album}
          containerWidth={380}
          downloadedMedia={downloadedMedia}
          onOpenViewer={(m, url) => onOpenMediaViewer(m, url)}
          onRequestDownload={(m) => void onRequestMediaDownload(m, false, true)}
          onContextMenu={onOpenAlbumContextMenu}
        />
      )
    }
  }

  const mediaUrl = downloadedMedia[msg.id] || msg.mediaUrl
  if (['sticker', 'poll', 'dice', 'geo', 'venue', 'contact', 'invoice', 'game', 'giveaway', 'story', 'paid_media'].includes(msg.mediaType || '') || msg.isSticker || msg.poll) {
    return (
      <SimpleMediaCards
        msg={msg}
        mediaUrl={mediaUrl}
        isLoading={Boolean(loadingMediaIds[msg.id])}
        accountId={chat?.accountId || msg.accountId}
        chatId={chat?.id || msg.chatId}
        onRequestDownload={(m, thumb, force) => void onRequestMediaDownload(m, thumb, force)}
        onSafeOpenUrl={onSafeOpenUrl}
        onOpenPaidReaction={onOpenPaidReaction}
        onMergeHistoricalMessages={onMergeHistoricalMessages}
      />
    )
  }

  const isChannel = !!chat?.isChannel, isGroup = !!chat?.isGroup, isPrivate = !isChannel && !isGroup
  const activeProfileKey = autoDownload?.activeNetworkProfile || autoDownload?.networkProfiles?.activeProfile || 'wifi'
  const activeProfile = autoDownload?.networkProfiles?.[activeProfileKey]

  if (msg.mediaType === 'photo') {
    const allowPhoto = (() => {
      if (autoDownload?.enabled === false) return false
      if (activeProfile) {
        if (!activeProfile.photos) return false
        if ((isChannel && !activeProfile.peers.channels) || (isGroup && !activeProfile.peers.groups) || (isPrivate && !activeProfile.peers.privateChats)) return false
        return !(msg.mediaFileSize && activeProfile.maxPhotoSizeMB > 0 && msg.mediaFileSize > activeProfile.maxPhotoSizeMB * 1024 * 1024)
      }
      if (msg.mediaFileSize && (autoDownload?.maxPhotoSizeMB ?? 5) > 0 && msg.mediaFileSize > (autoDownload?.maxPhotoSizeMB ?? 5) * 1024 * 1024) return false
      return isChannel ? !!autoDownload?.photosInChannels : isGroup ? !!autoDownload?.photosInGroups : autoDownload?.photosInPrivate !== false
    })()

    if (!mediaUrl && allowPhoto && !autoDownloadedIdsRef.current.has(msg.id)) {
      autoDownloadedIdsRef.current.add(msg.id)
      setTimeout(() => void onRequestMediaDownload(msg, false), 50)
    }

    const { style: photoBoxStyle } = computeMediaBoxDimensions(msg.mediaWidth, msg.mediaHeight, msg.strippedThumb, 380, 380, 0.6, 2.0)
    return (
      <div
        onClick={() => { if (mediaUrl) onOpenMediaViewer(msg, mediaUrl); else void onRequestMediaDownload(msg, false, true) }}
        style={photoBoxStyle}
        className="relative mb-2 rounded-2xl overflow-hidden border border-white/10 bg-dark-900/50 shadow-md group/photo cursor-pointer select-none transition-all duration-150 hover:border-white/20"
      >
        {msg.strippedThumb && <img src={msg.strippedThumb} alt="" aria-hidden="true" onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none' }} className={`absolute inset-0 w-full h-full object-cover filter blur-[10px] scale-110 pointer-events-none transition-opacity duration-300 ${mediaUrl ? 'opacity-0' : 'opacity-100'}`} />}
        {mediaUrl && <img src={mediaUrl} alt="Telegram Photo" className="absolute inset-0 w-full h-full object-cover rounded-2xl transition-transform duration-200 group-hover/photo:scale-[1.01]" />}
        {mediaUrl ? (
          <div className="absolute inset-0 bg-black/20 opacity-0 group-hover/photo:opacity-100 transition-opacity flex items-center justify-center rounded-2xl pointer-events-none">
            <span className="p-2 bg-dark-900/80 backdrop-blur-md rounded-xl text-white shadow-md"><Maximize2 className="w-4 h-4" /></span>
          </div>
        ) : (
          <div className="absolute inset-0 bg-black/35 flex flex-col items-center justify-center gap-2">
            <div className="w-10 h-10 rounded-full bg-black/60 border border-white/20 text-white flex items-center justify-center">
              {loadingMediaIds[msg.id] ? <div className="w-5 h-5 border-2 border-primary-400 border-t-transparent rounded-full animate-spin" /> : <Download className="w-5 h-5" />}
            </div>
            <span className="text-[10px] font-medium text-white/90 bg-black/50 px-2.5 py-0.5 rounded-full">
              {loadingMediaIds[msg.id] ? 'Loading...' : msg.mediaFileSize ? formatFileSize(msg.mediaFileSize) : failedMediaKeysRef.current.has(String(msg.id)) ? 'Click to retry' : 'Click to load'}
            </span>
          </div>
        )}
      </div>
    )
  }

  const isRoundVideoNote = Boolean(
    msg.isRoundVideo ||
    msg.mediaType === ('video_note' as any) ||
    (msg.mediaMeta as any)?.round_message ||
    (msg.mediaMeta as any)?.roundMessage ||
    (msg.mediaType === 'video' && (msg.mediaMeta?.display_metadata || msg.mediaMeta?.displayMetadata || msg.mediaMeta?.shape))
  )

  if (isRoundVideoNote) {
    return (
      <RoundVideoNoteCard
        msg={msg}
        downloadedMedia={downloadedMedia}
        loadingMediaIds={loadingMediaIds}
        chat={chat}
        activeVideoId={activeVideoId}
        setActiveVideoId={setActiveVideoId}
        onRequestMediaDownload={onRequestMediaDownload}
        onSaveMedia={onSaveMedia}
      />
    )
  }

  if (msg.mediaType === 'video') {
    return (
      <VideoMediaCard
        msg={msg} downloadedMedia={downloadedMedia} loadingMediaIds={loadingMediaIds} downloadProgress={downloadProgress}
        autoDownload={autoDownload} chat={chat} activeVideoId={activeVideoId} setActiveVideoId={setActiveVideoId}
        autoDownloadedIdsRef={autoDownloadedIdsRef} onRequestMediaDownload={onRequestMediaDownload}
        onCancelDownload={onCancelDownload} onSaveMedia={onSaveMedia} onShowToast={onShowToast}
      />
    )
  }

  if (msg.mediaType === 'audio' || (msg.mediaType === 'document' && /\.(mp3|m4a|wav|flac|ogg|aac|opus)$/i.test(msg.mediaFileName || ''))) {
    return (
      <AudioMediaCard
        msg={msg} mediaUrl={mediaUrl} isLoading={Boolean(loadingMediaIds[msg.id])} isPlaying={playingVoiceId === msg.id}
        voiceCurrentTime={voiceCurrentTime} audioPlayerRef={audioPlayerRef} onPlayVoice={onPlayVoice}
        onSeekVoice={onSeekVoice} onSaveMedia={onSaveMedia} onRequestDownload={onRequestMediaDownload}
      />
    )
  }

  if (msg.mediaType === 'document') {
    const isDownloaded = Boolean(mediaUrl)
    return (
      <div className="mb-2 rounded-2xl overflow-hidden max-w-sm border border-white/10 bg-dark-850/80 p-3 flex items-center gap-3">
        <div
          onClick={async () => {
            if (!isDownloaded || !chat) return
            const r = await window.guidegram?.openMediaFile?.(msg.accountId || chat.accountId, msg.chatId || chat.id, msg.id)
            if (!r?.success) onShowToast(r?.error || t('chat.file_open_error') || 'Failed to open file')
          }}
          className={`flex items-center gap-3 flex-1 min-w-0 ${isDownloaded ? 'cursor-pointer group/doc' : ''}`}
        >
          <div className="w-10 h-10 rounded-xl bg-accent-cyan/20 text-accent-cyan flex items-center justify-center shrink-0"><FileText className="w-5 h-5" /></div>
          <div className="flex-1 min-w-0">
            <div className="text-xs font-semibold text-gray-200 truncate group-hover/doc:text-accent-cyan" title={msg.mediaFileName}>{msg.mediaFileName || 'Attached File'}</div>
            <div className="text-[10px] text-gray-400">{formatFileSize(msg.mediaFileSize)}</div>
          </div>
        </div>
        {isDownloaded && chat && (
          <button
            type="button"
            onClick={async (e) => {
              e.stopPropagation()
              onShowToast(t('chat.locating_file') || 'Locating file...')
              const r = await window.guidegram?.showMediaInFolder?.(msg.accountId || chat.accountId, msg.chatId || chat.id, msg.id)
              onShowToast(r?.success ? (t('chat.opened_in_folder') || 'Opened folder in File Explorer') : (r?.error || t('chat.file_not_found') || 'File not found on disk'))
            }}
            title={t('chat.show_in_folder') || 'Show in Folder'}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-accent-cyan cursor-pointer"
          >
            <Folder className="w-4 h-4" />
          </button>
        )}
        <button type="button" onClick={(e) => { e.stopPropagation(); void (isDownloaded ? onSaveMedia(msg) : onRequestMediaDownload(msg, false, true)) }} className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-gray-300 cursor-pointer">
          {loadingMediaIds[msg.id] ? <div className="w-4 h-4 border-2 border-primary-400 border-t-transparent rounded-full animate-spin" /> : isDownloaded ? <Check className="w-4 h-4 text-emerald-400" /> : <Download className="w-4 h-4" />}
        </button>
      </div>
    )
  }

  if (msg.isVoice || msg.mediaType === 'voice') {
    return (
      <VoiceAudioPlayer
        msg={msg} isPlaying={playingVoiceId === msg.id} isLoading={Boolean(loadingMediaIds[msg.id])}
        currentTime={voiceCurrentTime} playbackSpeed={voicePlaybackSpeed} transcription={transcriptions[msg.id]}
        isTranscribing={Boolean(transcribingIds[msg.id])} audioPlayerRef={audioPlayerRef}
        onPlayVoice={onPlayVoice} onSeek={onSeekVoice} onToggleSpeed={onToggleVoiceSpeed}
        onTranscribe={onTranscribeAudio} onShowToast={onShowToast}
      />
    )
  }

  return null
})
