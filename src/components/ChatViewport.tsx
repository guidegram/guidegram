import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import {
  Send,
  Forward,
  EyeOff,
  Paperclip,
  Check,
  CheckCheck,
  Hash,
  Copy,
  Bookmark,
  Trash2,
  ExternalLink,
  Info,
  X,
  Radio,
  Users,
  Bot,
  User,
  Volume2,
  VolumeX,
  Play,
  Pause,
  FileText,
  Music,
  Download,
  Maximize2,
  ChevronRight,
  Search,
  Pin,
  PinOff,
  MapPin,
  CheckSquare,
  BookOpen,
  Pencil,
  Camera,
  Sparkles,
  CornerUpLeft,
  Quote,
  Reply,
  Shield,
  ShieldCheck,
  AlertTriangle,
  MessageSquare,
  ChevronDown,
  Smile,
  Mic,
  Image,
  FileUp,
  Bold,
  Italic,
  Code as CodeIcon,
  Strikethrough,
  Link as LinkIcon,
  Eye,
  Calendar,
  BellOff,
  Clock,
  ChevronUp,
  Flame,
  Layers,
  Split,
  Wand2,
  BarChart2,
  Gift,
  List,
  Cake,
  Tv,
  Languages,
  Loader2,
  Zap,
  AtSign,
  Phone,
  ChevronLeft,
  RefreshCw,
  History,
  Image as ImageIcon,
  Star,
  Lock,
  PhoneCall,
  Ban,
  UserCheck,
  Settings,
  Folder,
  FolderDown,
  Palette,
  Briefcase,
  Rocket,
  ZoomIn,
  ZoomOut,
  MoreVertical,
} from 'lucide-react'
import { ModernTooltip } from './ui/ModernTooltip'
import { DialogItem, MessageItem, ChatDetails, MessageEntityItem, WebPagePreview, InstantViewArticle, CustomEmojiPayload, ForumTopicItem, SavedDialogItem, ScheduledMessageItem, MessageReactionItem, StickerItem, ChannelBoostStatus, AutoDownloadConfig, InlineBotResultsPayload, InlineBotResultItem, QuickReplyShortcutItem, StarGiftItem, SendMediaOptions, RichMessagePayload } from '../types/telegram'
import lottie from 'lottie-web'
import { Avatar } from './Avatar'
import { VideoPlayer } from './VideoPlayer'
const InstantViewModal = React.lazy(() => import('./InstantViewModal').then((m) => ({ default: m.InstantViewModal })))
const ExportChatModal = React.lazy(() => import('./ExportChatModal').then((m) => ({ default: m.ExportChatModal })))
const GroupStatsModal = React.lazy(() => import('./GroupStatsModal').then((m) => ({ default: m.GroupStatsModal })))
import { ForumTopicsBar } from './ForumTopicsBar'
import { MonoforumTopicsBar } from './MonoforumTopicsBar'
const ForumTopicsModal = React.lazy(() => import('./ForumTopicsModal').then((m) => ({ default: m.ForumTopicsModal })))
const ScheduledMessagesModal = React.lazy(() => import('./ScheduledMessagesModal').then((m) => ({ default: m.ScheduledMessagesModal })))
import { StickerPickerDrawer } from './StickerPickerDrawer'
import { MediaPickerDrawer } from './MediaPickerDrawer'
import { SharedMediaDrawer } from './SharedMediaDrawer'
import { ChatSearchResultsDrawer } from './ChatSearchResultsDrawer'
import { PollWidget } from './PollWidget'
const CreatePollModal = React.lazy(() => import('./CreatePollModal').then((m) => ({ default: m.CreatePollModal })))
const MiniAppModal = React.lazy(() => import('./MiniAppModal').then((m) => ({ default: m.MiniAppModal })))
const AdminLogModal = React.lazy(() => import('./AdminLogModal').then((m) => ({ default: m.AdminLogModal })))
const ChatMembersModal = React.lazy(() => import('./ChatMembersModal').then((m) => ({ default: m.ChatMembersModal })))
const ChatSettingsModal = React.lazy(() => import('./ChatSettingsModal').then((m) => ({ default: m.ChatSettingsModal })))
const ChatInviteLinksModal = React.lazy(() => import('./ChatInviteLinksModal').then((m) => ({ default: m.ChatInviteLinksModal })))
const PaidReactionModal = React.lazy(() => import('./PaidReactionModal').then((m) => ({ default: m.PaidReactionModal })))
const StarGiftsModal = React.lazy(() => import('./StarGiftsModal').then((m) => ({ default: m.StarGiftsModal })))
import { LiquidGiftOrbit } from './effects/LiquidGiftOrbit'
const SecretChatFingerprintModal = React.lazy(() => import('./SecretChatFingerprintModal').then((m) => ({ default: m.SecretChatFingerprintModal })))
const GameScoreModal = React.lazy(() => import('./GameScoreModal').then((m) => ({ default: m.GameScoreModal })))
const AutoDeleteModal = React.lazy(() => import('./AutoDeleteModal').then((m) => ({ default: m.AutoDeleteModal })))
import { ChatThemeModal, OFFICIAL_CHAT_THEMES } from './chat/ChatThemeModal'
import { BusinessSettingsModal } from './chat/BusinessSettingsModal'
import { ChannelBoostModal } from './chat/ChannelBoostModal'
import { LiveLocationModal } from './chat/LiveLocationModal'
import { StarSubscriptionsModal } from './chat/StarSubscriptionsModal'
import { BotMenuButtonConfigModal } from './chat/BotMenuButtonConfigModal'
import { UserActivityRadar } from './UserActivityRadar'
import { PaidMediaComposerModal } from './chat/PaidMediaComposerModal'
import { InlineBotResultsPanel } from './chat/InlineBotResultsPanel'
import { QuickRepliesPanel } from './chat/QuickRepliesPanel'
import { InteractiveSpoiler } from './chat/InteractiveSpoiler'
import { SavedMessagesBar } from './SavedMessagesBar'
import { GroupCallBar } from './GroupCallBar'
const GroupCallModal = React.lazy(() => import('./GroupCallModal').then((m) => ({ default: m.GroupCallModal })))
import { AudioResourceManager, VoiceVisualizerSession } from '../utils/audioResourceManager'
import { audioLifecycleGuard } from '../utils/audioLifecycleGuard'
import { BotIntroCard } from './chat/BotIntroCard'
import { BotMenuDrawer, BotMenuButtonType } from './chat/BotMenuDrawer'
import { ReplyKeyboardPanel, ReplyKeyboardToggleButton } from './chat/ReplyKeyboardPanel'
import { RichMessageRenderer, extractRichMessageText } from './chat/RichMessageRenderer'
import { FlagText } from './common/FlagText'
import { getBotButtonStyleClass } from '../utils/botButtonStyles'
import { useI18n } from '../i18n'
import { copyTextToClipboard, copyImageToClipboard } from '../utils/clipboard'
import { isRTL, detectTextDirection, formatFileSize, formatDuration, formatUserStatus } from '../utils/textUtils'
import { parseTelegramUrl, normalizeExternalUrl, safeOpenExternalUrl } from '../utils/telegramLink'
import { remuxWebmOpusToOgg, isWebmBuffer } from '../utils/webmOpusToOgg'
import { ThanosDisintegrationOverlay } from './effects/ThanosDisintegrationOverlay'
import { GroupedMediaAlbum } from './chat/GroupedMediaAlbum'
import { computeMediaBoxDimensions } from '../utils/mediaDimensions'
import { isAnimationMedia, partitionMediaIntoTelegramAlbums } from '../utils/telegramMediaGroupEngine'
import { triggerReactionBurst } from '../utils/triggerReactionBurst'
import { TelegramReactionEngine } from '../services/telegramReactionEngine'
const MediaViewerModal = React.lazy(() => import('./MediaViewerModal').then((m) => ({ default: m.MediaViewerModal })))
const ImageEditorModal = React.lazy(() => import('./media/ImageEditorModal').then((m) => ({ default: m.ImageEditorModal })))
const SendMediaPreviewModal = React.lazy(() => import('./media/SendMediaPreviewModal').then((m) => ({ default: m.SendMediaPreviewModal })))
import { SmartContextMenu } from './SmartContextMenu'

interface ChatViewportProps {
  chat: DialogItem | null
  messages: MessageItem[]
  isBotAccount?: boolean
  ghostMode: boolean
  onBack?: () => void
  // 64Gram Fork Power Preferences
  showChatId?: boolean
  showMessageId?: boolean
  showSeconds?: boolean
  showSenderAvatar?: boolean
  quickForwardToSaved?: boolean
  alwaysDeleteBoth?: boolean
  copyCallbackData?: boolean
  disableAnimations?: boolean
  enableThanosDust?: boolean
  suppressLinkWarning?: boolean
  autoDownload?: AutoDownloadConfig
  chatFontSize?: number
  bubbleRadius?: number
  bubblePadding?: number
  onSendMessage: (
    text: string,
    replyToMsgId?: number,
    options?: { silent?: boolean; scheduleDate?: number; entities?: MessageEntityItem[]; monoforumPeerId?: string }
  ) => void
  onSendMedia?: (
    filePath: string,
    options?: {
      caption?: string
      replyToMsgId?: number
      monoforumPeerId?: string
      isVoice?: boolean
      duration?: number
      forceDocument?: boolean
      silent?: boolean
      scheduleDate?: number
    }
  ) => Promise<void> | void
  onSendMediaGroup?: (
    items: Array<{ filePath: string; caption?: string; forceDocument?: boolean; isSpoiler?: boolean }>,
    options?: SendMediaOptions
  ) => Promise<MessageItem[] | undefined | void>
  onOpenDirectForward: (message: MessageItem) => void
  onOpenBatchDirectForward?: (messages: MessageItem[]) => void
  onQuickForwardToSaved?: (message: MessageItem) => Promise<boolean> | void
  onDeleteMessage?: (message: MessageItem) => Promise<boolean> | void
  onDeleteMessages?: (messages: MessageItem[]) => Promise<boolean> | void
  onEditMessage?: (message: MessageItem, newText: string) => Promise<void> | void
  onToggleGhostMode: () => void
  onSelectUserOrChat?: (target: string, targetMsgId?: number) => void
  onOpenUserProfile?: (peerId: string, fallbackTitle?: string) => void
  initialScrollMsgId?: number | null
  onClearInitialScroll?: () => void
  onMergeHistoricalMessages?: (newMessages: MessageItem[]) => void
  onPurgeLocalDeletedMessages?: (chatId: string, messageId?: number) => void
  onUpdateUnreadCount?: (chatId: string, unreadCount: number) => void
  onOpenProxyModal?: (url?: string) => void
}

interface StagedAttachment {
  path: string
  name: string
  size?: number
  type: 'media' | 'document' | 'audio'
}

function classifyDroppedFile(file: File): 'media' | 'document' | 'audio' {
  const mime = file.type?.toLowerCase() || ''
  const ext = (file.name.split('.').pop() || '').toLowerCase()
  if (
    mime.startsWith('image/') ||
    mime.startsWith('video/') ||
    ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'svg', 'mp4', 'mov', 'avi', 'mkv', 'webm'].includes(ext)
  ) {
    return 'media'
  }
  if (
    mime.startsWith('audio/') ||
    ['mp3', 'm4a', 'ogg', 'opus', 'flac', 'wav', 'aac', 'wma'].includes(ext)
  ) {
    return 'audio'
  }
  return 'document'
}

function typingStatusLabel(status: string): string {
  switch (status) {
    case 'record_voice':
      return 'is recording a voice message…'
    case 'upload_voice':
      return 'is sending a voice message…'
    case 'record_video':
    case 'record_round':
      return 'is recording a video…'
    case 'upload_video':
    case 'upload_round':
      return 'is sending a video…'
    case 'upload_photo':
      return 'is sending a photo…'
    case 'upload_document':
      return 'is sending a file…'
    case 'sticker':
      return 'is choosing a sticker…'
    case 'geo':
      return 'is sharing a location…'
    case 'contact':
      return 'is sharing a contact…'
    case 'game':
      return 'is playing a game…'
    case 'speak_call':
      return 'is speaking…'
    default:
      return 'is typing…'
  }
}

function extractFirstUrl(text: string): string | null {
  if (!text) return null
  const mdMatch = text.match(/\[[^\]]+\]\((https?:\/\/[^\s)]+)\)/)
  if (mdMatch) return mdMatch[1]

  const match = text.match(/https?:\/\/[^\s]+/)
  if (!match) return null

  let url = match[0]
  const punctMatch = url.match(/([.,!?;:)>\]]+)$/)
  if (punctMatch) {
    url = url.slice(0, -punctMatch[1].length)
  }
  return url
}

const MAX_RENDERER_PREVIEW_CACHE = 80
const rendererPreviewCache = new Map<string, WebPagePreview | null>()
function setBoundedRendererPreviewCache(key: string, value: WebPagePreview | null) {
  if (rendererPreviewCache.has(key)) rendererPreviewCache.delete(key)
  while (rendererPreviewCache.size >= MAX_RENDERER_PREVIEW_CACHE) {
    const oldest = rendererPreviewCache.keys().next().value
    if (oldest === undefined) break
    rendererPreviewCache.delete(oldest)
  }
  rendererPreviewCache.set(key, value)
}

if (typeof window !== 'undefined' && (window as any).guidegram?.on) {
  ;(window as any).guidegram.on('system:memory-trim', () => {
    rendererPreviewCache.clear()
    customEmojiPayloadCache.clear()
  })
}

interface LinkPreviewCardProps {
  url: string
  existingPreview?: WebPagePreview
  accountId?: string
  onSafeOpen: (url: string) => void
  onOpenInstantView?: (url: string, preview?: WebPagePreview) => void
}

const LinkPreviewCard: React.FC<LinkPreviewCardProps> = React.memo(({ url, existingPreview, accountId, onSafeOpen, onOpenInstantView }) => {
  const [preview, setPreview] = useState<WebPagePreview | null>(
    existingPreview || rendererPreviewCache.get(url) || null
  )
  const [imageFailed, setImageFailed] = useState(false)

  useEffect(() => {
    if (preview && (preview.image || preview.photoUrl || preview.description || preview.title)) return
    if (rendererPreviewCache.has(url)) {
      setPreview(rendererPreviewCache.get(url) || null)
      return
    }

    let isMounted = true
    if (window.guidegram?.getLinkPreview) {
      window.guidegram
        .getLinkPreview(url, accountId)
        .then((res) => {
          if (!isMounted) return
          setBoundedRendererPreviewCache(url, res)
          if (res) setPreview(res)
        })
        .catch(() => {
          if (isMounted) setBoundedRendererPreviewCache(url, null)
        })
    }
    return () => {
      isMounted = false
    }
  }, [url])

  if (!preview || (!preview.title && !preview.description && !preview.image && !preview.photoUrl)) {
    return null
  }

  const displayImg = !imageFailed ? (preview.image || preview.photoUrl) : undefined
  let siteName = preview.siteName || preview.domain
  if (!siteName) {
    try {
      siteName = new URL(url).hostname.replace(/^www\./i, '')
    } catch {
      siteName = url
    }
  }

  return (
    <div
      data-url={preview.url || url}
      onClick={(e) => {
        e.stopPropagation()
        onSafeOpen(preview.url || url)
      }}
      dir={isRTL(preview.title || preview.description) ? 'rtl' : 'ltr'}
      className="mt-2.5 p-3 rounded-2xl bg-black/35 hover:bg-black/50 border-l-[3px] border-accent-cyan/90 border-t border-r border-b border-white/5 transition-all duration-150 cursor-pointer text-left group max-w-lg shadow-sm backdrop-blur-sm"
      title={`Open ${preview.url || url}`}
    >
      {/* Site Badge */}
      <div className="flex items-center gap-1.5 text-[10px] font-bold text-accent-cyan tracking-wider uppercase mb-1">
        {preview.favicon ? (
          <img
            src={preview.favicon}
            alt=""
            className="w-3.5 h-3.5 rounded-sm shrink-0 object-contain"
            onError={(e) => {
              ;(e.currentTarget as HTMLElement).style.display = 'none'
            }}
          />
        ) : (
          <ExternalLink className="w-3 h-3 shrink-0 opacity-70" />
        )}
        <span className="truncate max-w-[200px]">{siteName}</span>
      </div>

      {/* Title */}
      {preview.title && (
        <h4 className="text-xs md:text-sm font-bold text-gray-100 group-hover:text-cyan-200 transition-colors line-clamp-2 leading-snug mb-1">
          {preview.title}
        </h4>
      )}

      {/* Description */}
      {preview.description && (
        <p className="text-[11px] text-gray-300 line-clamp-3 leading-relaxed mb-2">
          {preview.description}
        </p>
      )}

      {/* Cover Image */}
      {displayImg && (
        <div className="rounded-xl overflow-hidden mt-2 border border-white/10 max-h-56 bg-dark-900/60">
          <img
            src={displayImg}
            alt={preview.title || 'Link preview'}
            className="w-full max-h-56 object-cover group-hover:scale-[1.01] transition-transform duration-200"
            onError={() => setImageFailed(true)}
            loading="lazy"
          />
        </div>
      )}

      {/* Instant View / Telegram Message Action Button (Official Telegram Desktop Parity) */}
      {(() => {
        const targetUrl = preview.url || url
        const tgLink = parseTelegramUrl(targetUrl)
        if (tgLink.isTelegram && tgLink.messageId) {
          return (
            <div className="mt-2.5 pt-2 border-t border-white/5 flex items-center justify-between">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  onSafeOpen(targetUrl)
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 text-xs font-semibold tracking-wide transition-all duration-150 border border-cyan-500/30 shadow-sm"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>{document.documentElement.dir === 'rtl' ? 'مشاهده پیام' : 'View Message'}</span>
              </button>
              <span className="text-[10px] text-gray-400 opacity-60">Telegram Message</span>
            </div>
          )
        }

        if (preview.hasInstantView || (!tgLink.isTelegram && ((preview.title && preview.description) || url.includes('telegra.ph') || url.includes('/iv?')))) {
          return (
            <div className="mt-2.5 pt-2 border-t border-white/5 flex items-center justify-between">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  onOpenInstantView?.(targetUrl, preview)
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 text-xs font-semibold tracking-wide transition-all duration-150 border border-cyan-500/30 shadow-sm"
              >
                <span>⚡ Instant View</span>
              </button>
              <span className="text-[10px] text-gray-400 opacity-60">Clean reader</span>
            </div>
          )
        }

        return null
      })()}
    </div>
  )
})

interface ComposerLinkPreviewBarProps {
  url: string
  onDismiss: () => void
  onSafeOpen: (url: string) => void
}

const ComposerLinkPreviewBar: React.FC<ComposerLinkPreviewBarProps> = ({ url, onDismiss, onSafeOpen }) => {
  const [preview, setPreview] = useState<WebPagePreview | null>(rendererPreviewCache.get(url) || null)
  const [loading, setLoading] = useState(!rendererPreviewCache.has(url))

  useEffect(() => {
    if (rendererPreviewCache.has(url)) {
      setPreview(rendererPreviewCache.get(url) || null)
      setLoading(false)
      return
    }

    let isMounted = true
    setLoading(true)
    if (window.guidegram?.getLinkPreview) {
      window.guidegram
        .getLinkPreview(url)
        .then((res) => {
          if (!isMounted) return
          setBoundedRendererPreviewCache(url, res)
          setPreview(res)
          setLoading(false)
        })
        .catch(() => {
          if (isMounted) {
            setBoundedRendererPreviewCache(url, null)
            setLoading(false)
          }
        })
    } else {
      setLoading(false)
    }
    return () => {
      isMounted = false
    }
  }, [url])

  if (!loading && (!preview || (!preview.title && !preview.description && !preview.image && !preview.photoUrl))) {
    return null
  }

  let domain = preview?.siteName || preview?.domain
  if (!domain) {
    try {
      domain = new URL(url).hostname.replace(/^www\./i, '')
    } catch {
      domain = url
    }
  }

  const thumb = preview?.image || preview?.photoUrl

  return (
    <div className="px-4 py-2 bg-dark-850/95 border-b border-white/5 flex items-center justify-between gap-3 animate-in fade-in slide-in-from-bottom-1 duration-150 backdrop-blur-md">
      <div
        onClick={() => onSafeOpen(url)}
        className="flex items-center gap-3 min-w-0 flex-1 cursor-pointer group"
      >
        {thumb ? (
          <img
            src={thumb}
            alt=""
            className="w-9 h-9 rounded-xl object-cover shrink-0 border border-white/10"
            onError={(e) => {
              ;(e.currentTarget as HTMLElement).style.display = 'none'
            }}
          />
        ) : (
          <div className="w-9 h-9 rounded-xl bg-accent-cyan/15 text-accent-cyan flex items-center justify-center shrink-0 border border-accent-cyan/20">
            <ExternalLink className="w-4 h-4" />
          </div>
        )}

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-[10px] font-bold text-accent-cyan uppercase tracking-wider">
            <span>Link Preview</span>
            <span className="text-gray-500">•</span>
            <span className="truncate font-semibold text-gray-400 lowercase">{domain}</span>
          </div>
          <div className="text-xs text-gray-200 group-hover:text-cyan-200 transition-colors font-medium truncate">
            {loading ? 'Generating preview...' : preview?.title || url}
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={onDismiss}
        className="p-1.5 text-gray-400 hover:text-white hover:bg-white/10 rounded-xl transition-colors cursor-pointer shrink-0"
        title="Remove link preview"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  )
}

const MAX_CUSTOM_EMOJI_CACHE = 100
const customEmojiPayloadCache = new Map<string, CustomEmojiPayload>()
function setBoundedCustomEmojiCache(key: string, value: CustomEmojiPayload) {
  if (customEmojiPayloadCache.has(key)) customEmojiPayloadCache.delete(key)
  while (customEmojiPayloadCache.size >= MAX_CUSTOM_EMOJI_CACHE) {
    const oldest = customEmojiPayloadCache.keys().next().value
    if (oldest === undefined) break
    customEmojiPayloadCache.delete(oldest)
  }
  customEmojiPayloadCache.set(key, value)
}

export const CustomEmojiView = React.memo<{
  accountId: string
  documentId: string
  fallback?: string
  className?: string
}>(({ accountId, documentId, fallback, className = "inline-block w-[1.25em] h-[1.25em] align-[-0.2em] object-contain mx-0.5 select-none" }) => {
  const cacheKey = `${accountId}_${documentId}`
  const [payload, setPayload] = useState<CustomEmojiPayload | null>(() => customEmojiPayloadCache.get(cacheKey) || null)
  const [hasError, setHasError] = useState(false)
  const animContainerRef = useRef<HTMLSpanElement | null>(null)

  useEffect(() => {
    let active = true
    if (!documentId || !accountId) return
    if (customEmojiPayloadCache.has(cacheKey)) {
      const cached = customEmojiPayloadCache.get(cacheKey)
      if (cached && cached !== payload) {
        setPayload(cached)
      }
      return
    }

    if (window.guidegram?.getCustomEmojiData) {
      window.guidegram
        .getCustomEmojiData(accountId, documentId)
        .then((res) => {
          if (active && res) {
            setBoundedCustomEmojiCache(cacheKey, res)
            setPayload(res)
          }
        })
        .catch(() => {})
    } else if (window.guidegram?.getCustomEmojiUrl) {
      window.guidegram
        .getCustomEmojiUrl(accountId, documentId)
        .then((url) => {
          if (active && url) {
            const data: CustomEmojiPayload = { format: 'image', url }
            setBoundedCustomEmojiCache(cacheKey, data)
            setPayload(data)
          }
        })
        .catch(() => {})
    }

    return () => {
      active = false
    }
  }, [accountId, documentId, cacheKey, payload])

  // Mount animated Lottie instance when payload is lottie
  useEffect(() => {
    if (payload?.format === 'lottie' && payload.data && animContainerRef.current) {
      const container = animContainerRef.current
      container.innerHTML = ''
      try {
        const anim = lottie.loadAnimation({
          container,
          renderer: 'svg',
          loop: true,
          autoplay: true,
          animationData: payload.data,
        })
        let observer: IntersectionObserver | null = null
        if (typeof IntersectionObserver !== 'undefined') {
          observer = new IntersectionObserver(
            (entries) => {
              if (entries[0]?.isIntersecting) anim.play()
              else anim.pause()
            },
            { threshold: 0.05 }
          )
          observer.observe(container)
        }
        return () => {
          observer?.disconnect()
          anim.destroy()
        }
      } catch (err) {
        console.warn('Lottie render error:', err)
      }
    }
  }, [payload])

  const emojiTitle = fallback
    ? `${fallback} (ID: ${documentId})`
    : `Custom Emoji (ID: ${documentId})`

  if (payload?.format === 'lottie') {
    return (
      <span
        ref={animContainerRef}
        className={className}
        title={emojiTitle}
        data-custom-emoji-id={documentId}
        data-custom-emoji-char={fallback || '✨'}
      />
    )
  }

  if (payload?.format === 'video' && payload.url) {
    return (
      <video
        src={payload.url}
        autoPlay
        loop
        muted
        playsInline
        className={className}
        title={emojiTitle}
        data-custom-emoji-id={documentId}
        data-custom-emoji-char={fallback || '✨'}
      />
    )
  }

  if (payload?.url && !hasError) {
    return (
      <img
        src={payload.url}
        alt={fallback || 'emoji'}
        className={className}
        loading="lazy"
        draggable={false}
        title={emojiTitle}
        data-custom-emoji-id={documentId}
        data-custom-emoji-char={fallback || '✨'}
        onError={() => setHasError(true)}
      />
    )
  }

  return (
    <span
      className="inline-block"
      title={emojiTitle}
      data-custom-emoji-id={documentId}
      data-custom-emoji-char={fallback || '⭐'}
    >
      {fallback || '⭐'}
    </span>
  )
})

export const TelegramBlockquote: React.FC<{
  children: React.ReactNode
  isRtl: boolean
  isExpandable?: boolean
}> = ({ children, isRtl, isExpandable }) => {
  const [collapsed, setCollapsed] = useState(false)

  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      className={`my-1.5 p-2.5 rounded-lg bg-accent-cyan/[0.08] text-gray-200 relative group/quote transition-all ${
        isRtl
          ? 'border-r-[3px] border-accent-cyan rounded-r-xs rounded-l-lg pr-3 pl-2.5 text-right font-persian'
          : 'border-l-[3px] border-accent-cyan rounded-l-xs rounded-r-lg pl-3 pr-2.5 text-left font-latin'
      } ${collapsed ? 'max-h-24 overflow-hidden' : ''}`}
    >
      <div className="text-xs leading-relaxed break-words whitespace-pre-wrap select-text">
        {children}
      </div>

      {isExpandable && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            setCollapsed(!collapsed)
          }}
          className={`mt-1.5 flex items-center gap-1 text-[11px] font-semibold text-accent-cyan hover:text-cyan-300 cursor-pointer select-none ${
            isRtl ? 'mr-auto' : 'ml-auto'
          }`}
        >
          <span>{collapsed ? 'Show more' : 'Show less'}</span>
          {collapsed ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
        </button>
      )}
    </div>
  )
}

export const TELEGRAM_PEER_COLORS = [
  'text-[#e17076]', // 0: red / coral
  'text-[#faa774]', // 1: orange / gold
  'text-[#a695e7]', // 2: violet / purple
  'text-[#7bc862]', // 3: green
  'text-[#6ec9cb]', // 4: cyan
  'text-[#65aadd]', // 5: blue
  'text-[#ee7aae]', // 6: pink
]

export function getTelegramPeerColorClass(peerId?: string, colorIndex?: number): string {
  if (colorIndex !== undefined && colorIndex >= 0 && colorIndex < TELEGRAM_PEER_COLORS.length) {
    return TELEGRAM_PEER_COLORS[colorIndex]
  }
  if (!peerId) return 'text-accent-cyan'
  let num = 0
  for (let i = 0; i < peerId.length; i++) {
    num = (num * 31 + peerId.charCodeAt(i)) >>> 0
  }
  return TELEGRAM_PEER_COLORS[num % TELEGRAM_PEER_COLORS.length]
}

export const TELEGRAM_PEER_BORDER_COLORS = [
  'border-[#e17076]', // 0: red / coral
  'border-[#faa774]', // 1: orange / gold
  'border-[#a695e7]', // 2: violet / purple
  'border-[#7bc862]', // 3: green
  'border-[#6ec9cb]', // 4: cyan
  'border-[#65aadd]', // 5: blue
  'border-[#ee7aae]', // 6: pink
]

export function getTelegramPeerBorderClass(peerId?: string, colorIndex?: number): string {
  if (colorIndex !== undefined && colorIndex >= 0 && colorIndex < TELEGRAM_PEER_BORDER_COLORS.length) {
    return TELEGRAM_PEER_BORDER_COLORS[colorIndex]
  }
  if (!peerId) return 'border-accent-cyan'
  let num = 0
  for (let i = 0; i < peerId.length; i++) {
    num = (num * 31 + peerId.charCodeAt(i)) >>> 0
  }
  return TELEGRAM_PEER_BORDER_COLORS[num % TELEGRAM_PEER_BORDER_COLORS.length]
}

export const ChatViewport: React.FC<ChatViewportProps> = ({
  chat,
  messages,
  isBotAccount = false,
  ghostMode,
  onBack,
  showChatId = true,
  showMessageId = true,
  showSeconds = true,
  showSenderAvatar = true,
  quickForwardToSaved = true,
  alwaysDeleteBoth = true,
  copyCallbackData = true,
  suppressLinkWarning = false,
  disableAnimations = false,
  enableThanosDust = true,
  autoDownload,
  chatFontSize = 14,
  bubbleRadius = 16,
  bubblePadding = 10,
  onSendMessage,
  onSendMedia,
  onSendMediaGroup,
  onOpenDirectForward,
  onOpenBatchDirectForward,
  onQuickForwardToSaved,
  onDeleteMessage,
  onDeleteMessages,
  onEditMessage,
  onToggleGhostMode,
  onSelectUserOrChat,
  onOpenUserProfile,
  initialScrollMsgId,
  onClearInitialScroll,
  onMergeHistoricalMessages,
  onPurgeLocalDeletedMessages,
  onUpdateUnreadCount,
  onOpenProxyModal,
}) => {
  const [inputText, setInputText] = useState('')
  const [pendingCustomEmojis, setPendingCustomEmojis] = useState<Array<{ id: string; documentId: string; emoticon: string }>>([])
  const [copiedChatId, setCopiedChatId] = useState(false)
  const [selectedMessageIds, setSelectedMessageIds] = useState<Set<number>>(new Set())
  const isSelectionMode = selectedMessageIds.size > 0
  const hoveredMessageRef = useRef<MessageItem | null>(null)
  // Telegram Desktop Mouse Drag Multi-Select State & Refs
  const isDragSelectingRef = useRef(false)
  const dragStartYRef = useRef<number | null>(null)
  const dragStartSelectionRef = useRef<Set<number>>(new Set())
  const hasMovedPastThresholdRef = useRef(false)
  const { t, language, formatNumber: formatLocalizedNumber } = useI18n()
  const isFa = language === 'fa'

  const isPeerSelf = (peerId?: string, accountId?: string) => {
    if (!peerId || !accountId) return false
    if (peerId === accountId) return true
    const cleanP = peerId.replace(/^-100/, '').replace(/^-/, '')
    const cleanA = accountId.replace(/^-100/, '').replace(/^-/, '')
    return cleanP === cleanA
  }

  const isSavedChat = Boolean(
    chat?.isSavedMessages ||
    chat?.id === 'saved_messages' ||
    chat?.id === 'self' ||
    chat?.id === 'me' ||
    (chat?.accountId && (chat.id === chat.accountId || isPeerSelf(chat.id, chat.accountId))) ||
    chat?.title?.toLowerCase() === 'saved messages' ||
    chat?.title === 'پیام‌های ذخیره‌شده'
  )
  const [toast, setToast] = useState<{ message: string; variant?: 'success' | 'error' } | null>(null)
  const [viewingEditHistoryMsg, setViewingEditHistoryMsg] = useState<MessageItem | null>(null)
  const [thanosTarget, setThanosTarget] = useState<{ id: number; rect: DOMRect } | null>(null)

  const handleDeleteWithThanos = async (msg: MessageItem, e?: React.MouseEvent) => {
    if (enableThanosDust && !disableAnimations) {
      try {
        const el = document.getElementById(`msg-${msg.id}`) || document.getElementById(`message-bubble-${msg.id}`) || (e?.currentTarget as HTMLElement)?.closest('.message-bubble-container')
        if (el) {
          const rect = el.getBoundingClientRect()
          setThanosTarget({ id: msg.id, rect })
        }
      } catch (err) {
        console.error('Error measuring bubble for Thanos effect:', err)
      }
    }
    if (onDeleteMessage) {
      return await onDeleteMessage(msg)
    }
    return false
  }

  // Media cache in component state (cacheKey -> dataUrl or guidegram-media url)
  const [downloadedMedia, setDownloadedMedia] = useState<Record<string, string>>({})
  const [loadingMediaIds, setLoadingMediaIds] = useState<Record<string, boolean>>({})

  // Fullscreen image lightbox & media viewer
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null)
  const [lightboxScale, setLightboxScale] = useState(1)
  const [activeViewerMessage, setActiveViewerMessage] = useState<MessageItem | null>(null)
  const [activeCustomGallery, setActiveCustomGallery] = useState<string[]>([])

  // Filter all photo messages in current chat for gallery navigation
  const allPhotoMessages = useMemo(() => {
    return messages.filter(
      (m) =>
        m.mediaType === 'photo' ||
        (m.mediaType as string) === 'image' ||
        (m.mediaUrl &&
          !m.mediaType?.includes('audio') &&
          !m.mediaType?.includes('video') &&
          !m.mediaType?.includes('voice') &&
          !m.isSticker &&
          m.mediaType !== 'sticker')
    )
  }, [messages])

  const handleOpenMediaViewer = (msg: MessageItem, url?: string) => {
    setActiveViewerMessage(msg)
    const resolved = url || downloadedMedia[msg.id] || msg.mediaUrl
    if (resolved) {
      setLightboxUrl(resolved)
    } else {
      requestMediaDownload(msg, false)
    }
  }

  const handleNavigatePhoto = (targetMsg: MessageItem, targetUrl?: string) => {
    setActiveViewerMessage(targetMsg)
    const resolved = targetUrl || downloadedMedia[targetMsg.id] || targetMsg.mediaUrl
    if (resolved) {
      setLightboxUrl(resolved)
    } else {
      requestMediaDownload(targetMsg, false)
    }
  }

  // Channel / User Info Drawer
  const [isInfoOpen, setIsInfoOpen] = useState(false)
  const [chatDetails, setChatDetails] = useState<ChatDetails | null>(null)
  const [isLoadingDetails, setIsLoadingDetails] = useState(false)
  const [isMuted, setIsMuted] = useState(false)
  const failedMediaKeysRef = useRef<Set<string>>(new Set())
  const inFlightMediaPromisesRef = useRef<Record<string, Promise<string | null>>>({})

  // Dedicated User Profile Drawer (for clicking sender avatar or member)
  const [userProfilePeerId, setUserProfilePeerId] = useState<string | null>(null)
  const [userProfileDetails, setUserProfileDetails] = useState<ChatDetails | null>(null)
  const [isLoadingUserProfile, setIsLoadingUserProfile] = useState(false)
  const [inviteLink, setInviteLink] = useState<string | null>(null)
  const [isExportingInvite, setIsExportingInvite] = useState(false)
  const [isExportChatOpen, setIsExportChatOpen] = useState(false)
  const [isSecretFingerprintOpen, setIsSecretFingerprintOpen] = useState(false)
  const [isAutoDeleteModalOpen, setIsAutoDeleteModalOpen] = useState(false)
  const [isChatThemeModalOpen, setIsChatThemeModalOpen] = useState(false)
  const [isBusinessModalOpen, setIsBusinessModalOpen] = useState(false)
  const [isChannelBoostModalOpen, setIsChannelBoostModalOpen] = useState(false)
  const [isLiveLocationModalOpen, setIsLiveLocationModalOpen] = useState(false)
  const [isStarSubscriptionsModalOpen, setIsStarSubscriptionsModalOpen] = useState(false)
  const [isBotMenuConfigModalOpen, setIsBotMenuConfigModalOpen] = useState(false)
  const [isPaidMediaComposerModalOpen, setIsPaidMediaComposerModalOpen] = useState(false)
  const [isStarGiftsModalOpen, setIsStarGiftsModalOpen] = useState(false)
  const [selectedStarGift, setSelectedStarGift] = useState<StarGiftItem | null>(null)
  const [peerStarGifts, setPeerStarGifts] = useState<StarGiftItem[]>([])
  const [isHeaderMoreMenuOpen, setIsHeaderMoreMenuOpen] = useState(false)
  const headerMoreMenuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!isHeaderMoreMenuOpen) return
    const handleOutsideClick = (e: MouseEvent) => {
      if (headerMoreMenuRef.current && !headerMoreMenuRef.current.contains(e.target as Node)) {
        setIsHeaderMoreMenuOpen(false)
      }
    }
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsHeaderMoreMenuOpen(false)
    }
    document.addEventListener('mousedown', handleOutsideClick)
    window.addEventListener('keydown', handleEsc)
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick)
      window.removeEventListener('keydown', handleEsc)
    }
  }, [isHeaderMoreMenuOpen])

  useEffect(() => {
    if (!isInfoOpen || !chat?.accountId || !chat?.id || (chatDetails?.stargiftsCount ?? 0) <= 0) {
      setPeerStarGifts([])
      return
    }
    let isMounted = true
    if (window.guidegram?.getSavedStarGifts) {
      window.guidegram
        .getSavedStarGifts(chat.accountId, chat.id)
        .then((res) => {
          if (isMounted) setPeerStarGifts(res || [])
        })
        .catch(() => {})
    }
    return () => {
      isMounted = false
    }
  }, [isInfoOpen, chat?.accountId, chat?.id, chatDetails?.stargiftsCount])

  const handleSetChatTheme = async (emoticon: string, _forBoth: boolean) => {
    if (!chat) return
    try {
      if (window.guidegram?.setChatTheme) {
        await window.guidegram.setChatTheme(chat.accountId, chat.id, emoticon)
        showToast(`Theme updated: ${emoticon || 'Default'}`)
        if (chatDetails) {
          setChatDetails({ ...chatDetails, chatTheme: emoticon })
        }
      }
    } catch (err: any) {
      console.warn('Failed to set chat theme:', err)
      showToast(err?.message || 'Failed to set chat theme')
    }
  }

  const activeThemeObj = useMemo(() => {
    const themeEmoticon = chatDetails?.chatTheme || chat?.chatTheme
    if (!themeEmoticon) return null
    return OFFICIAL_CHAT_THEMES.find((t) => t.emoticon === themeEmoticon) || null
  }, [chatDetails?.chatTheme, chat?.chatTheme])

  const handleSetSecretChatTtl = async (ttlSeconds: number) => {
    if (!chat || !chat.accessHash) return
    try {
      if (window.guidegram?.sendEncryptedService) {
        const servicePayload = JSON.stringify({ action: 'setMessageTTL', ttl: ttlSeconds })
        const hex = Buffer.from(servicePayload).toString('hex')
        await window.guidegram.sendEncryptedService(chat.accountId, Number(chat.id), chat.accessHash, hex)
        setToast({ message: `TTL: ${ttlSeconds}s`, variant: 'success' })
      }
    } catch (err) {
      console.warn('Failed to set secret chat TTL:', err)
    }
  }

  // Bot Subsystem State (MTProto Layer 180+)
  const [isReplyKeyboardOpen, setIsReplyKeyboardOpen] = useState(true)
  const [isBotStarting, setIsBotStarting] = useState(false)
  const [botInfoState, setBotInfoState] = useState<any>(null)
  const [botMenuButtonState, setBotMenuButtonState] = useState<BotMenuButtonType | null>(null)

  // Inline Bot Queries & Game Protocol (MTProto Layer 180+)
  const [inlineBotState, setInlineBotState] = useState<{
    botUsername: string
    query: string
    payload: InlineBotResultsPayload | null
    isLoading: boolean
  } | null>(null)
  const [gameScoreModalState, setGameScoreModalState] = useState<{
    isOpen: boolean
    messageId: number
    gameTitle?: string
  }>({ isOpen: false, messageId: 0 })

  const handleSelectInlineResult = async (queryId: string, result: InlineBotResultItem) => {
    if (!chat) return
    try {
      if (window.guidegram?.sendInlineBotResult) {
        await window.guidegram.sendInlineBotResult(
          chat.accountId,
          chat.id,
          queryId,
          result.id,
          { replyToMsgId: replyMessage?.id }
        )
        setInputText('')
        setInlineBotState(null)
        setReplyMessage(null)
      }
    } catch (err) {
      console.warn('Failed to send inline bot result:', err)
    }
  }

  // Quick Replies State (Telegram Business & Shortcuts Layer 178+)
  const [quickReplyQuery, setQuickReplyQuery] = useState<string | null>(null)

  const handleSelectQuickReply = async (shortcut: QuickReplyShortcutItem, sendImmediately: boolean) => {
    if (!chat) return
    setQuickReplyQuery(null)
    if (sendImmediately) {
      try {
        if (window.guidegram?.sendQuickReplyMessages) {
          await window.guidegram.sendQuickReplyMessages(chat.accountId, chat.id, shortcut.shortcutId)
          showToast(`Sent shortcut /${shortcut.shortcut}`)
          setInputText('')
        }
      } catch (err: any) {
        console.warn('Failed to send quick reply:', err)
        showToast(err?.message || 'Failed to send quick reply')
      }
    } else {
      const msgText = shortcut.messages?.[0]?.text || `/${shortcut.shortcut}`
      setInputText(msgText)
    }
  }

  useEffect(() => {
    if (!inlineBotState?.botUsername || !chat) return
    const timer = setTimeout(async () => {
      try {
        if (window.guidegram?.getInlineBotResults) {
          const res: any = await window.guidegram.getInlineBotResults(
            chat.accountId,
            inlineBotState.botUsername,
            inlineBotState.query,
            '',
            chat.id
          )
          if (res) {
            setInlineBotState((prev) =>
              prev
                ? {
                    ...prev,
                    payload: {
                      queryId: String(res.queryId || res.query_id || ''),
                      nextOffset: res.nextOffset || res.next_offset,
                      switchPm: res.switchPm || res.switch_pm,
                      switchWebview: res.switchWebview || res.switch_webview,
                      results: res.results || [],
                      gallery: Boolean(res.gallery),
                    },
                    isLoading: false,
                  }
                : null
            )
          }
        }
      } catch (err) {
        console.warn('Failed to get inline bot results:', err)
        setInlineBotState((prev) => (prev ? { ...prev, isLoading: false } : null))
      }
    }, 250)
    return () => clearTimeout(timer)
  }, [inlineBotState?.botUsername, inlineBotState?.query, chat?.accountId, chat?.id])

  // Sync isMuted state whenever selected chat changes or updates
  useEffect(() => {
    setIsMuted(!!chat?.isMuted || !!chatDetails?.isMuted)
  }, [chat?.id, chat?.isMuted, chatDetails?.isMuted])

  // Slow Mode & Countdown Timer State (MTProto Layer 180+)
  const [slowModeSecondsLeft, setSlowModeSecondsLeft] = useState<number>(0)

  // Reset or initialize slowModeSecondsLeft when chat changes or chatDetails updates
  useEffect(() => {
    if (chatDetails?.slowmodeNextSendDate) {
      const now = Math.floor(Date.now() / 1000)
      const diff = chatDetails.slowmodeNextSendDate - now
      if (diff > 0) {
        setSlowModeSecondsLeft(diff)
        return
      }
    }
    setSlowModeSecondsLeft(0)
  }, [chat?.id, chat?.accountId, chatDetails?.slowmodeNextSendDate])

  // Countdown timer ticker
  useEffect(() => {
    if (slowModeSecondsLeft <= 0) return
    const timer = setInterval(() => {
      setSlowModeSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer)
          return 0
        }
        return prev - 1
      })
    }, 1000)
    return () => clearInterval(timer)
  }, [slowModeSecondsLeft])

  // Granular Chat Permissions helpers
  const isUserAdminOrCreator = Boolean(
    chatDetails?.isAdmin ||
    chatDetails?.isCreator ||
    chat?.isCreator ||
    chat?.isAdmin
  )
  const canSendMessages = Boolean(
    isSavedChat ||
    chat?.isSavedMessages ||
    isUserAdminOrCreator ||
    (chatDetails?.permissionsMatrix?.sendMessages !== false &&
      (chat?.isChannel ? (chatDetails?.canSendMessages ?? chat?.canSendMessages ?? false) : true))
  )
  const canSendMedia = isUserAdminOrCreator || chatDetails?.permissionsMatrix?.sendMedia !== false
  const canSendStickers = isUserAdminOrCreator || chatDetails?.permissionsMatrix?.sendStickers !== false

  // Auto-focus message input whenever switching to a writable chat
  useEffect(() => {
    if (chat?.id && canSendMessages) {
      const timer = setTimeout(() => {
        textareaRef.current?.focus()
      }, 60)
      return () => clearTimeout(timer)
    }
  }, [chat?.id, canSendMessages])

  // Type-to-message parity (Official Telegram Desktop):
  // When viewing a writable chat, typing any printable character automatically focuses the input
  useEffect(() => {
    if (!chat?.id || !canSendMessages) return

    const handleWindowKeyDown = (e: KeyboardEvent) => {
      const activeEl = document.activeElement
      if (
        activeEl &&
        (activeEl.tagName === 'INPUT' ||
          activeEl.tagName === 'TEXTAREA' ||
          (activeEl as HTMLElement).isContentEditable)
      ) {
        return
      }

      if (e.ctrlKey || e.altKey || e.metaKey) return
      if (e.key.length > 1) return // Skip special keys like Enter, Escape, ArrowUp, F1-F12

      if (textareaRef.current) {
        textareaRef.current.focus()
      }
    }

    window.addEventListener('keydown', handleWindowKeyDown)
    return () => window.removeEventListener('keydown', handleWindowKeyDown)
  }, [chat?.id, canSendMessages])

  // Forum Topics (MTProto channels.getForumTopics)
  const [forumTopics, setForumTopics] = useState<ForumTopicItem[]>([])
  const [activeTopicId, setActiveTopicId] = useState<number | null>(null)
  const [isForumTopicsModalOpen, setIsForumTopicsModalOpen] = useState(false)

  // Channel Direct Messages / Monoforum (MTProto messages.getSavedDialogs + messages.getSavedHistory)
  const [monoforumThreads, setMonoforumThreads] = useState<SavedDialogItem[]>([])
  const [monoforumLoading, setMonoforumLoading] = useState(false)
  const [monoforumError, setMonoforumError] = useState<string | null>(null)
  const [activeMonoforumPeerId, setActiveMonoforumPeerId] = useState<string | null>(null)
  const [monoforumMessages, setMonoforumMessages] = useState<MessageItem[] | null>(null)
  const isMonoforumChat = Boolean(chat?.isMonoforum || chatDetails?.isMonoforum)

  // Infinite Scroll & Message History Pagination
  const [isLoadingOlder, setIsLoadingOlder] = useState(false)
  const isLoadingOlderRef = useRef(false)
  const hasMoreOlderRef = useRef(true)

  // Scheduled Messages Modal (MTProto messages.getScheduledHistory)
  const [isScheduledListOpen, setIsScheduledListOpen] = useState(false)
  const [chatScheduledMessages, setChatScheduledMessages] = useState<ScheduledMessageItem[]>([])
  const [scheduledTickerNow, setScheduledTickerNow] = useState<number>(Date.now())

  const refreshScheduledMessages = useCallback(async () => {
    if (!chat?.accountId || !chat?.id || !window.guidegram?.getScheduledMessages) {
      setChatScheduledMessages([])
      return
    }
    try {
      const res = await window.guidegram.getScheduledMessages(chat.accountId, chat.id)
      setChatScheduledMessages(res || [])
    } catch (err) {
      console.warn('Failed to fetch chat scheduled messages:', err)
      setChatScheduledMessages([])
    }
  }, [chat?.accountId, chat?.id])

  useEffect(() => {
    refreshScheduledMessages()
    const syncTimer = setInterval(() => {
      if (!document.hidden) {
        refreshScheduledMessages()
      }
    }, 30000)
    return () => clearInterval(syncTimer)
  }, [refreshScheduledMessages])

  // Live 1-second countdown ticker active only when scheduled messages exist and window is visible
  useEffect(() => {
    if (chatScheduledMessages.length === 0) return
    const ticker = setInterval(() => {
      if (!document.hidden) {
        setScheduledTickerNow(Date.now())
      }
    }, 1000)
    return () => clearInterval(ticker)
  }, [chatScheduledMessages.length])

  const formatScheduledRemaining = (targetMs: number, currentMs: number): string => {
    const diff = targetMs - currentMs
    if (diff <= 0) return '0s'
    const sec = Math.floor(diff / 1000)
    const min = Math.floor(diff / 60000)
    const hr = diff / 3600000

    if (sec < 60) return `${sec}s`
    if (min < 60) return `${min}m`
    return `${hr.toFixed(1)}h`
  }

  const nextScheduledItem = useMemo(() => {
    if (!chatScheduledMessages || chatScheduledMessages.length === 0) return null
    const future = chatScheduledMessages.filter(
      (m) => m.scheduledDate && !m.isWhenOnline && m.scheduledDate > scheduledTickerNow
    )
    if (future.length > 0) {
      return future.sort((a, b) => a.scheduledDate - b.scheduledDate)[0]
    }
    const online = chatScheduledMessages.find((m) => m.isWhenOnline)
    return online || chatScheduledMessages[0] || null
  }, [chatScheduledMessages, scheduledTickerNow])

  // Optimistic Message Reactions (MTProto messages.sendReaction)
  const [reactionOverrides, setReactionOverrides] = useState<Record<number, MessageReactionItem[]>>({})
  const [activeReactionPickerMsgId, setActiveReactionPickerMsgId] = useState<number | null>(null)
  const [showAllReactions, setShowAllReactions] = useState(false)

  // Allowed reactions list respecting channel/group settings
  const allowedReactions = useMemo(() => {
    if (chatDetails?.availableReactions !== undefined) {
      if (chatDetails.availableReactions.length === 0) return []
      const list = [...chatDetails.availableReactions]
      if (chatDetails.canReactWithStars !== false && !list.includes('⭐')) {
        list.push('⭐')
      }
      return list
    }
    return ['👍', '❤️', '🔥', '🎉', '👏', '😂', '😮', '😢', '😍', '🤔', '🤝', '⚡', '⭐']
  }, [chatDetails?.availableReactions, chatDetails?.canReactWithStars])

  useEffect(() => {
    const handleCloseReactionMenu = () => {
      setActiveReactionPickerMsgId(null)
      setShowAllReactions(false)
    }
    window.addEventListener('click', handleCloseReactionMenu)
    return () => window.removeEventListener('click', handleCloseReactionMenu)
  }, [])

  // MTProto Native Stickers Drawer
  const [isStickerDrawerOpen, setIsStickerDrawerOpen] = useState(false)

  // MTProto Channel Boost Status (premium.getBoostsStatus)
  const [boostStatus, setBoostStatus] = useState<ChannelBoostStatus | null>(null)

  // Fetch Channel Boost Status
  useEffect(() => {
    setBoostStatus(null)
    if (!chat?.accountId || !chat?.id || (!chat.isChannel && !chatDetails?.isChannel)) return

    window.guidegram?.getChannelBoostStatus?.(chat.accountId, chat.id)
      .then((status) => {
        if (status) setBoostStatus(status)
      })
      .catch(() => {})
  }, [chat?.accountId, chat?.id, chat?.isChannel, chatDetails?.isChannel, isInfoOpen])

  // MTProto Native Message Translation (messages.translateText)
  const [translations, setTranslations] = useState<Record<number, string>>({})
  const [translatingIds, setTranslatingIds] = useState<Record<number, boolean>>({})

  // Fetch Forum Topics when a forum/group chat is opened
  useEffect(() => {
    setActiveTopicId(null)
    setForumTopics([])
    setReactionOverrides({})
    if (!chat?.accountId || !chat?.id) return

    if (chat.isGroup || chat.isForum || chatDetails?.isForum) {
      window.guidegram?.getForumTopics?.(chat.accountId, chat.id)
        .then((topics) => {
          if (topics && topics.length > 0) {
            setForumTopics(topics)
          }
        })
        .catch(() => {})
    }
  }, [chat?.accountId, chat?.id, chat?.isGroup, chat?.isForum, chatDetails?.isForum])

  // Fetch Monoforum (Channel Direct Messages) threads when a monoforum chat is opened
  const loadMonoforumThreads = useCallback(async () => {
    if (!chat?.accountId || !chat?.id || !isMonoforumChat || !window.guidegram?.getSavedDialogs) {
      setMonoforumThreads([])
      setMonoforumError(null)
      return
    }
    setMonoforumLoading(true)
    setMonoforumError(null)
    try {
      const threads = await window.guidegram.getSavedDialogs(chat.accountId, 100, chat.id)
      setMonoforumThreads(Array.isArray(threads) ? threads : [])
    } catch (err: any) {
      setMonoforumError(err?.message || 'Failed to load direct conversations')
    } finally {
      setMonoforumLoading(false)
    }
  }, [chat?.accountId, chat?.id, isMonoforumChat])

  useEffect(() => {
    setActiveMonoforumPeerId(null)
    setMonoforumMessages(null)
    setMonoforumThreads([])
    setMonoforumError(null)
    if (isMonoforumChat) {
      loadMonoforumThreads()
    }
  }, [chat?.accountId, chat?.id, isMonoforumChat, loadMonoforumThreads])

  // Fetch messages for the selected Monoforum user thread and mark it read
  useEffect(() => {
    let cancelled = false
    if (!isMonoforumChat || !activeMonoforumPeerId || !chat?.accountId || !chat?.id || !window.guidegram?.getMessages) {
      setMonoforumMessages(null)
      return
    }
    setMonoforumMessages([])
    window.guidegram
      .getMessages(chat.accountId, chat.id, 60, 0, 0, activeMonoforumPeerId)
      .then((msgs) => {
        if (cancelled) return
        const sorted = Array.isArray(msgs)
          ? [...msgs].sort((a, b) => (a.date - b.date) || (a.id - b.id))
          : []
        setMonoforumMessages(sorted)
        if (sorted.length > 0 && window.guidegram?.markAsRead) {
          const maxId = Math.max(...sorted.map((m) => m.id))
          window.guidegram.markAsRead(chat.accountId, chat.id, maxId, activeMonoforumPeerId).catch(() => {})
          setMonoforumThreads((prev) =>
            prev.map((th) => (th.id === activeMonoforumPeerId ? { ...th, unreadCount: 0, unreadMark: false } : th))
          )
        }
      })
      .catch(() => {
        if (!cancelled) setMonoforumMessages([])
      })
    return () => {
      cancelled = true
    }
  }, [isMonoforumChat, activeMonoforumPeerId, chat?.accountId, chat?.id])

  const [isStatsModalOpen, setIsStatsModalOpen] = useState(false)
  const [isSharedMediaOpen, setIsSharedMediaOpen] = useState(false)
  const [isBotMenuOpen, setIsBotMenuOpen] = useState(false)
  const [callingBotBtnId, setCallingBotBtnId] = useState<string | null>(null)
  const [downloadProgress, setDownloadProgress] = useState<
    Record<number, { progress: number; bytesReceived: number; totalBytes: number }>
  >({})

  // In-chat search state (Ctrl+F)
  const [isSearchOpen, setIsSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchSenderFilter, setSearchSenderFilter] = useState<{
    id?: string
    name?: string
  } | null>(null)
  const [pendingExternalUrl, setPendingExternalUrl] = useState<string | null>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const [chatSearchResults, setChatSearchResults] = useState<MessageItem[] | null>(null)
  const [isChatSearching, setIsChatSearching] = useState(false)
  const [isSearchResultsDrawerOpen, setIsSearchResultsDrawerOpen] = useState(false)

  // Voice playback state
  const [playingVoiceId, setPlayingVoiceId] = useState<number | null>(null)
  const [playingVoiceMsg, setPlayingVoiceMsg] = useState<MessageItem | null>(null)
  const [voicePlaybackSpeed, setVoicePlaybackSpeed] = useState<number>(1)
  const [voiceCurrentTime, setVoiceCurrentTime] = useState<number>(0)
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null)

  // Voice Transcription State (Speech-to-Text)
  const [transcriptions, setTranscriptions] = useState<
    Record<number, { text: string; isPending?: boolean; error?: string }>
  >({})
  const [transcribingIds, setTranscribingIds] = useState<Record<number, boolean>>({})

  const handleTranscribeAudio = async (msgId: number) => {
    if (!chat) return
    if (transcriptions[msgId]?.text) {
      setTranscriptions((prev) => {
        const copy = { ...prev }
        delete copy[msgId]
        return copy
      })
      return
    }

    setTranscribingIds((prev) => ({ ...prev, [msgId]: true }))
    try {
      if (window.guidegram?.transcribeAudio) {
        const res = await window.guidegram.transcribeAudio(chat.accountId, chat.id, msgId)
        if (res && res.text) {
          setTranscriptions((prev) => ({
            ...prev,
            [msgId]: { text: res.text, isPending: res.isPending },
          }))
        } else {
          setTranscriptions((prev) => ({
            ...prev,
            [msgId]: { text: '', error: 'No transcription available' },
          }))
        }
      }
    } catch (err: any) {
      console.warn('Voice transcription failed:', err)
      setTranscriptions((prev) => ({
        ...prev,
        [msgId]: { text: '', error: err?.message || 'Transcription unavailable' },
      }))
    } finally {
      setTranscribingIds((prev) => ({ ...prev, [msgId]: false }))
    }
  }

  const messagesEndRef = useRef<HTMLDivElement>(null)
  const messagesContainerRef = useRef<HTMLDivElement>(null)
  const toastTimeoutRef = useRef<NodeJS.Timeout | null>(null)

  // Reply bar state
  const [replyMessage, setReplyMessage] = useState<MessageItem | null>(null)
  const [editingMessage, setEditingMessage] = useState<MessageItem | null>(null)
  const [typingUsers, setTypingUsers] = useState<
    Array<{ userId: string; name: string; status: string }>
  >([])
  const typingExpiryRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map())
  const [streamingDrafts, setStreamingDrafts] = useState<
    Array<{
      draftId: string
      userId: string
      text?: string
      entities?: MessageEntityItem[]
      richMessage?: RichMessagePayload
      updatedAt: number
    }>
  >([])
  const streamingDraftExpiryRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map())
  const lastTypingSentRef = useRef(0)
  const editingDraftBackupRef = useRef('')
  const messagesRef = useRef(messages)

  // Cloud Drafts Synchronization State (Telegram MTProto Layer 180+ Parity)
  const activeChatKeyRef = useRef<string>('')
  const lastCloudDraftRef = useRef<string>('')
  const isInputDirtyRef = useRef<boolean>(false)
  const currentInputTextRef = useRef<string>('')
  const currentReplyRef = useRef<MessageItem | null>(null)
  const draftDebounceRef = useRef<NodeJS.Timeout | null>(null)

  currentInputTextRef.current = inputText
  currentReplyRef.current = replyMessage

  // 1. Chat switch handling & immediate flush of previous chat dirty draft
  useEffect(() => {
    if (!chat?.id || !chat?.accountId) return
    const newChatKey = `${chat.accountId}_${chat.id}`

    // If switching from another chat and there was an unpersisted dirty draft, flush it immediately!
    if (activeChatKeyRef.current && activeChatKeyRef.current !== newChatKey && isInputDirtyRef.current) {
      const prevParts = activeChatKeyRef.current.split('_')
      const prevAccId = prevParts[0]
      const prevChatId = prevParts.slice(1).join('_')
      if (prevAccId && prevChatId && window.guidegram?.saveDraft) {
        window.guidegram.saveDraft(prevAccId, prevChatId, currentInputTextRef.current, currentReplyRef.current?.id).catch(() => {})
      }
    }

    if (draftDebounceRef.current) {
      clearTimeout(draftDebounceRef.current)
      draftDebounceRef.current = null
    }

    activeChatKeyRef.current = newChatKey
    const initialDraft = chat?.draft?.text || ''
    lastCloudDraftRef.current = initialDraft
    isInputDirtyRef.current = false
    setInputText(initialDraft)
  }, [chat?.id, chat?.accountId])

  // 2. Incoming remote cloud draft update (e.g. from mobile or another desktop instance)
  useEffect(() => {
    if (!chat?.id || !chat?.accountId) return
    const cloudText = chat.draft?.text || ''
    // If the local user has not typed dirty changes, or if local text matches the old cloud draft,
    // seamlessly sync the incoming cloud text in real-time!
    if (!isInputDirtyRef.current || currentInputTextRef.current === lastCloudDraftRef.current) {
      if (currentInputTextRef.current !== cloudText) {
        setInputText(cloudText)
        lastCloudDraftRef.current = cloudText
        isInputDirtyRef.current = false
      }
    }
  }, [chat?.draft?.text, chat?.draft?.date])

  // 3. User edits -> debounced cloud draft sync (750ms)
  useEffect(() => {
    if (!chat?.id || !chat?.accountId) return
    if (chat.isChannel && !canSendMessages) return

    // Never auto-save if input is clean (was populated by initial load or remote sync)
    if (!isInputDirtyRef.current) return
    // Don't spam save if text hasn't changed compared to cloud
    if (inputText === lastCloudDraftRef.current) return

    if (draftDebounceRef.current) clearTimeout(draftDebounceRef.current)

    draftDebounceRef.current = setTimeout(() => {
      if (window.guidegram?.saveDraft) {
        window.guidegram.saveDraft(
          chat.accountId,
          chat.id,
          inputText,
          replyMessage?.id
        ).then(() => {
          lastCloudDraftRef.current = inputText
        }).catch(() => {})
      }
    }, 750)

    return () => {
      if (draftDebounceRef.current) clearTimeout(draftDebounceRef.current)
    }
  }, [inputText, chat?.id, chat?.accountId, chat?.isChannel, canSendMessages, replyMessage?.id])

  // 4. On component unmount / window unload, flush any dirty draft
  useEffect(() => {
    const handleBeforeUnload = () => {
      if (chat && isInputDirtyRef.current && currentInputTextRef.current !== lastCloudDraftRef.current) {
        window.guidegram?.saveDraft?.(chat.accountId, chat.id, currentInputTextRef.current, currentReplyRef.current?.id)
      }
    }
    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload)
      if (chat && isInputDirtyRef.current && currentInputTextRef.current !== lastCloudDraftRef.current) {
        window.guidegram?.saveDraft?.(chat.accountId, chat.id, currentInputTextRef.current, currentReplyRef.current?.id)
      }
    }
  }, [chat?.id, chat?.accountId])

  // Attachment popover menu & staging state
  const [isAttachMenuOpen, setIsAttachMenuOpen] = useState(false)
  const [isCreatePollOpen, setIsCreatePollOpen] = useState(false)
  const [isAdminLogOpen, setIsAdminLogOpen] = useState(false)
  const [isMembersModalOpen, setIsMembersModalOpen] = useState(false)
  const [isChatSettingsModalOpen, setIsChatSettingsModalOpen] = useState(false)
  const [isInviteLinksModalOpen, setIsInviteLinksModalOpen] = useState(false)
  const [paidReactionModalState, setPaidReactionModalState] = useState<{
    isOpen: boolean
    messageId: number | null
  }>({ isOpen: false, messageId: null })
  // Saved Messages 2.0 filter states
  const [savedSourceFilter, setSavedSourceFilter] = useState<string | null>(null)
  const [savedTagFilter, setSavedTagFilter] = useState<string | null>(null)
  const [savedSearchQuery, setSavedSearchQuery] = useState('')
  const [savedMediaFilter, setSavedMediaFilter] = useState<'all' | 'media' | 'files' | 'links' | 'voice'>('all')
  const [savedSearchResults, setSavedSearchResults] = useState<MessageItem[] | null>(null)
  const [isSavedSearching, setIsSavedSearching] = useState(false)
  const savedSearchInputRef = useRef<HTMLInputElement>(null)

  // Telegram Instant View (IV) article reader state
  const [instantViewArticle, setInstantViewArticle] = useState<InstantViewArticle | null>(null)
  const [isInstantViewOpen, setIsInstantViewOpen] = useState(false)
  const [isInstantViewLoading, setIsInstantViewLoading] = useState(false)

  const handleOpenInstantView = async (url: string, preview?: WebPagePreview) => {
    const parsedTg = parseTelegramUrl(url)
    if (parsedTg.isTelegram && parsedTg.messageId) {
      handleSafeOpenUrl(url)
      return
    }

    setIsInstantViewOpen(true)
    setIsInstantViewLoading(true)
    try {
      if (preview?.instantViewArticle && preview.instantViewArticle.blocks && preview.instantViewArticle.blocks.length > 0) {
        setInstantViewArticle(preview.instantViewArticle)
        setIsInstantViewLoading(false)
        return
      }
      if (window.guidegram?.getInstantView && chat?.accountId) {
        const res = await window.guidegram.getInstantView(chat.accountId, url)
        if (
          res &&
          res.blocks &&
          res.blocks.some(
            (b) => b.type === 'paragraph' || b.type === 'photo' || (b.type === 'title' && b.text !== url)
          )
        ) {
          setInstantViewArticle(res)
          setIsInstantViewLoading(false)
          return
        }
      }
      // Fallback reader article
      let articleTitle = preview?.title
      if (!articleTitle) {
        try {
          articleTitle = new URL(url).hostname.replace(/^www\./i, '')
        } catch (_) {
          articleTitle = url
        }
      }
      const articleDesc = preview?.description || ''
      const descParagraphs = articleDesc
        ? articleDesc.split('\n\n').map((p) => p.trim()).filter(Boolean)
        : []
      setInstantViewArticle({
        url,
        title: articleTitle,
        description: preview?.description,
        siteName: preview?.siteName || preview?.domain,
        blocks: [
          { type: 'title', text: articleTitle },
          ...(preview?.image ? [{ type: 'photo' as const, url: preview.image }] : []),
          ...(descParagraphs.length > 0
            ? descParagraphs.map((p) => ({ type: 'paragraph' as const, text: p }))
            : (preview?.description ? [{ type: 'paragraph' as const, text: preview.description }] : [])),
        ],
      })
    } catch (err) {
      console.warn('[ChatViewport] Failed to fetch Instant View:', err)
    } finally {
      setIsInstantViewLoading(false)
    }
  }

  // Group Voice & Video Call states
  const [isGroupCallModalOpen, setIsGroupCallModalOpen] = useState(false)
  const [isCallJoined, setIsCallJoined] = useState(false)
  const [isCallMuted, setIsCallMuted] = useState(false)
  const [activeMiniApp, setActiveMiniApp] = useState<{
    url: string
    title: string
    botName?: string
    botUsername?: string
  } | null>(null)
  const [isLaunchingMiniApp, setIsLaunchingMiniApp] = useState(false)

  const handleLaunchMiniApp = async (appUrl?: string, appTitle?: string) => {
    if (!chat) return
    setIsLaunchingMiniApp(true)
    try {
      if (window.guidegram?.requestWebView) {
        const res = await window.guidegram.requestWebView(
          chat.accountId,
          chat.id,
          chat.id,
          appUrl,
          undefined,
          !appUrl
        )
        if (res && res.url) {
          setActiveMiniApp({
            url: res.url,
            title: appTitle || chat.title || 'Telegram Mini App',
            botName: chat.title,
            botUsername: chat.username,
          })
          return
        }
      }
      if (appUrl) {
        setActiveMiniApp({
          url: appUrl,
          title: appTitle || chat.title || 'Telegram Mini App',
          botName: chat.title,
          botUsername: chat.username,
        })
      } else {
        showToast(t('miniapp.loading') || 'Could not launch Mini App')
      }
    } catch (err: any) {
      console.warn('[MiniApp] Launch failed:', err)
      showToast(err?.message || 'Failed to launch Mini App')
    } finally {
      setIsLaunchingMiniApp(false)
    }
  }
  const [stagedAttachments, setStagedAttachments] = useState<StagedAttachment[]>([])
  const [editingAttachment, setEditingAttachment] = useState<{ index: number; attachment: StagedAttachment } | null>(null)
  const [sendMediaModalState, setSendMediaModalState] = useState<{
    items: StagedAttachment[]
    initialCaption?: string
  } | null>(null)
  const [uploadProgress, setUploadProgress] = useState<{
    isUploading: boolean
    percent: number
    fileName?: string
  }>({ isUploading: false, percent: 0 })
  const fileInputRef = useRef<HTMLInputElement>(null)
  const imageInputRef = useRef<HTMLInputElement>(null)
  const audioInputRef = useRef<HTMLInputElement>(null)

  // Voice message recording state
  const [isRecordingVoice, setIsRecordingVoice] = useState(false)
  const [recordingDuration, setRecordingDuration] = useState(0)
  const [recordingWaveform, setRecordingWaveform] = useState<number[]>([30, 45, 60, 40, 70, 55, 80, 50, 40, 60, 45, 30])
  const [isUploadingVoice, setIsUploadingVoice] = useState(false)

  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const mediaStreamRef = useRef<MediaStream | null>(null)
  const visualizerSessionRef = useRef<VoiceVisualizerSession | null>(null)
  const recordingTimerRef = useRef<NodeJS.Timeout | null>(null)
  const recordingChunksRef = useRef<Blob[]>([])

  // Floating "Scroll to Bottom" state
  const [showScrollBottom, setShowScrollBottom] = useState(false)
  const [unreadScrollCount, setUnreadScrollCount] = useState(0)
  const isScrollingRef = useRef(false)

  // Telegram Desktop Floating Sticky Date Badge & Advanced Date Navigator
  const [floatingScrollDate, setFloatingScrollDate] = useState<number | null>(null)
  const [showFloatingDate, setShowFloatingDate] = useState(false)
  const [isDateNavOpen, setIsDateNavOpen] = useState(false)
  const [targetJumpDate, setTargetJumpDate] = useState<string>('')
  const floatingDateTimerRef = useRef<NodeJS.Timeout | null>(null)
  const isFloatingDateHoveredRef = useRef(false)
  const previousChatIdRef = useRef<string | null>(null)
  const initialPositionDoneRef = useRef<string | null>(null)
  const userHasScrolledRef = useRef(false)
  const isInitialPositioningRef = useRef(false)
  const prevLastMessageIdRef = useRef<number | null>(null)
  const prevMessagesLengthRef = useRef<number>(0)
  const autoDownloadedIdsRef = useRef<Set<string | number>>(new Set())

  // Multi-line input ref
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  // Group mention autocomplete state
  const [mentionQuery, setMentionQuery] = useState<{ query: string; startPos: number } | null>(null)

  const mentionCandidates = useMemo(() => {
    if (!mentionQuery || (!chat?.isGroup && !chatDetails?.isGroup)) return []
    const q = mentionQuery.query.toLowerCase()
    const map = new Map<string, { id: string; name: string; username?: string; avatarUrl?: string }>()

    if (chatDetails?.participants) {
      for (const p of chatDetails.participants) {
        if (p.name || p.username) {
          map.set(p.id, { id: p.id, name: p.name, username: p.username, avatarUrl: p.avatarUrl })
        }
      }
    }

    for (const m of messages) {
      if (m.senderId && (m.senderName || m.senderUsername)) {
        if (!map.has(m.senderId)) {
          map.set(m.senderId, { id: m.senderId, name: m.senderName || 'User', username: m.senderUsername })
        } else if (m.senderUsername && !map.get(m.senderId)!.username) {
          map.get(m.senderId)!.username = m.senderUsername
        }
      }
    }

    const all = Array.from(map.values())
    if (!q) return all.slice(0, 6)
    return all
      .filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          (c.username && c.username.toLowerCase().includes(q))
      )
      .slice(0, 6)
  }, [mentionQuery, chat, chatDetails, messages])

  const handleInsertMention = (candidate: { id: string; name: string; username?: string }) => {
    if (!mentionQuery) return
    const tagText = candidate.username ? `@${candidate.username} ` : `@${candidate.name} `
    const before = inputText.slice(0, mentionQuery.startPos)
    const after = inputText.slice(mentionQuery.startPos + mentionQuery.query.length + 1)
    const newText = before + tagText + after
    setInputText(newText)
    setMentionQuery(null)
    setTimeout(() => {
      textareaRef.current?.focus()
      const newPos = before.length + tagText.length
      textareaRef.current?.setSelectionRange(newPos, newPos)
    }, 20)
  }

  // Floating Contextual Text Formatting Toolbar State (Telegram Desktop v7.0+)
  const [formatBar, setFormatBar] = useState<{
    visible: boolean
    start: number
    end: number
    selectedText: string
  }>({ visible: false, start: 0, end: 0, selectedText: '' })

  // Drag and Drop Overlay State (Telegram Desktop v7.2.6 & v6.8.4)
  const dragDepthRef = useRef(0)
  const [isDraggingOver, setIsDraggingOver] = useState(false)
  const [dismissedComposerUrl, setDismissedComposerUrl] = useState<string | null>(null)

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (e.dataTransfer?.types?.includes('Files')) {
      dragDepthRef.current += 1
      if (dragDepthRef.current === 1) {
        setIsDraggingOver(true)
      }
    }
  }

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (e.dataTransfer) {
      e.dataTransfer.dropEffect = 'copy'
    }
  }

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1)
    if (dragDepthRef.current === 0) {
      setIsDraggingOver(false)
    }
  }

  const handleDrop = async (e: React.DragEvent, forceType?: 'media' | 'document') => {
    e.preventDefault()
    e.stopPropagation()
    dragDepthRef.current = 0
    setIsDraggingOver(false)

    const droppedFiles = Array.from(e.dataTransfer.files)
    if (droppedFiles.length === 0) return

    const newAttachments: StagedAttachment[] = []
    for (const file of droppedFiles) {
      let filePath = ''
      if (window.guidegram?.getPathForFile) {
        try {
          filePath = window.guidegram.getPathForFile(file)
        } catch {}
      }
      if (!filePath && (file as any).path) {
        filePath = (file as any).path
      }

      // Fallback for virtual / in-memory files
      if (!filePath && window.guidegram?.saveTempFile) {
        try {
          const buf = await file.arrayBuffer()
          filePath = await window.guidegram.saveTempFile({
            buffer: buf,
            filename: file.name,
          })
        } catch {}
      }

      newAttachments.push({
        path: filePath || file.name,
        name: file.name,
        size: file.size,
        type: forceType || classifyDroppedFile(file),
      })
    }

    if (newAttachments.length > 0) {
      const hasMedia = newAttachments.some((a) => a.type === 'media')
      if (hasMedia) {
        setSendMediaModalState({
          items: newAttachments,
          initialCaption: inputText.trim(),
        })
      } else {
        setStagedAttachments((prev) => [...prev, ...newAttachments])
        showToast(`Added ${newAttachments.length} file(s) to send tray`)
        setTimeout(() => textareaRef.current?.focus(), 50)
      }
    }
  }

  // In-Chat Search match navigation index (Telegram Desktop v7.1.3)
  const [searchMatchIndex, setSearchMatchIndex] = useState(0)

  // Pinned Messages Multi-Cycle & Drawer State (Telegram Desktop v6.7.8)
  const [activePinnedIdx, setActivePinnedIdx] = useState(0)
  const [isPinnedDrawerOpen, setIsPinnedDrawerOpen] = useState(false)
  const [pinnedSearchQuery, setPinnedSearchQuery] = useState('')

  // Contextual AI Smart Transform Toolbar State (Format Bar)
  const [isFormatAiOpen, setIsFormatAiOpen] = useState(false)

  // Send Options Popover & Scheduled Message Modal (Telegram Desktop v7.0.4 & v6.8.5)
  const [isSendMenuOpen, setIsSendMenuOpen] = useState(false)
  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false)
  const [customScheduleTime, setCustomScheduleTime] = useState<string>('')

  // Contextual Text Formatter (Bold, Italic, Code, Strike, Spoiler, Quote)
  const applyTextFormat = (wrapper: string | ((text: string) => string)) => {
    const textarea = textareaRef.current
    if (!textarea || formatBar.start === formatBar.end) return
    const text = inputText
    const before = text.slice(0, formatBar.start)
    const selected = text.slice(formatBar.start, formatBar.end)
    const after = text.slice(formatBar.end)

    let formatted = ''
    if (typeof wrapper === 'function') {
      formatted = wrapper(selected)
    } else if (wrapper === '`' || wrapper === '```') {
      formatted = `${wrapper}${selected}${wrapper}`
    } else {
      formatted = `${wrapper}${selected}${wrapper}`
    }

    const newText = `${before}${formatted}${after}`
    setInputText(newText)
    setFormatBar({ visible: false, start: 0, end: 0, selectedText: '' })
    setIsFormatAiOpen(false)
    setTimeout(() => {
      textarea.focus()
      const newCursor = before.length + formatted.length
      textarea.setSelectionRange(newCursor, newCursor)
    }, 50)
  }

  const handleTextareaSelect = () => {
    const textarea = textareaRef.current
    if (!textarea) return
    const start = textarea.selectionStart
    const end = textarea.selectionEnd
    if (start !== end && end - start > 0) {
      const selected = textarea.value.slice(start, end)
      setFormatBar({
        visible: true,
        start,
        end,
        selectedText: selected,
      })
    } else {
      if (formatBar.visible) {
        setFormatBar({ visible: false, start: 0, end: 0, selectedText: '' })
        setIsFormatAiOpen(false)
      }
    }
  }

  // Auto-expanding textarea height adjustment (Feature 16)
  const adjustTextareaHeight = useCallback(() => {
    const el = textareaRef.current
    if (!el) return
    el.style.height = 'auto'
    const minHeight = 24
    const maxHeight = 160
    const targetHeight = Math.min(Math.max(el.scrollHeight, minHeight), maxHeight)
    el.style.height = `${targetHeight}px`
    el.style.overflowY = el.scrollHeight > maxHeight ? 'auto' : 'hidden'
  }, [])

  useEffect(() => {
    adjustTextareaHeight()
  }, [inputText, adjustTextareaHeight])

  const lastMarkedReadIdRef = useRef<number>(0)
  const markAsReadTimerRef = useRef<any>(null)

  useEffect(() => {
    lastMarkedReadIdRef.current = chat?.readInboxMaxId || 0
  }, [chat?.id])

  const firstUnreadMessageId = useMemo(() => {
    if (!chat || !chat.unreadCount || chat.unreadCount <= 0 || messages.length === 0) return null
    if (chat.readInboxMaxId && chat.readInboxMaxId > 0) {
      const found = messages.find((m) => m.id > chat.readInboxMaxId! && !m.isOutgoing)
      if (found) return found.id
    }
    const incoming = messages.filter((m) => !m.isOutgoing)
    const target = incoming[Math.max(0, incoming.length - chat.unreadCount)]
    return target?.id || null
  }, [chat?.id, chat?.unreadCount, chat?.readInboxMaxId, messages])


  // Throttled scroll listener detecting > 300px from bottom (Feature 19) & Infinite scroll to top
  const handleScroll = useCallback(() => {
    if (isScrollingRef.current) return
    isScrollingRef.current = true
    requestAnimationFrame(() => {
      const el = messagesContainerRef.current
      if (el) {
        const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight
        const isScrolledUp = distanceFromBottom > 300
        setShowScrollBottom(isScrolledUp)
        // Telegram Desktop: Floating Sticky Date Badge calculation (only when scrolling up in history)
        if (messages.length > 0 && el.scrollTop > 60 && distanceFromBottom > 150) {
          const targetTop = el.scrollTop + 60
          let low = 0
          let high = messages.length - 1
          let foundMsg: MessageItem | null = null
          while (low <= high) {
            const mid = (low + high) >> 1
            const m = messages[mid]
            const elMsg = document.getElementById(`msg-${m.id}`)
            if (!elMsg) {
              low = mid + 1
              continue
            }
            if (elMsg.offsetTop + elMsg.offsetHeight >= targetTop) {
              foundMsg = m
              high = mid - 1
            } else {
              low = mid + 1
            }
          }
          if (foundMsg) {
            const msgTime = foundMsg.date < 1e11 ? foundMsg.date * 1000 : foundMsg.date
            setFloatingScrollDate(msgTime)
            setShowFloatingDate(true)
            if (floatingDateTimerRef.current) clearTimeout(floatingDateTimerRef.current)
            floatingDateTimerRef.current = setTimeout(() => {
              if (!isFloatingDateHoveredRef.current) {
                setShowFloatingDate(false)
              }
            }, 2000)
          }
        } else {
          if (!isFloatingDateHoveredRef.current) {
            setShowFloatingDate(false)
          }
        }

        // Lightweight & Non-blocking Read Tracking: avoid querying full DOM on every scroll tick
        if (distanceFromBottom <= 50 && messages.length > 0) {
          const lastMsg = messages[messages.length - 1]
          if (lastMsg && lastMsg.id > lastMarkedReadIdRef.current) {
            lastMarkedReadIdRef.current = lastMsg.id
            if (!ghostMode && chat && window.guidegram?.markAsRead) {
              if (markAsReadTimerRef.current) clearTimeout(markAsReadTimerRef.current)
              markAsReadTimerRef.current = setTimeout(() => {
                window.guidegram.markAsRead(chat.accountId, chat.id, lastMsg.id)
                onUpdateUnreadCount?.(chat.id, 0)
              }, 350)
            }
          }
        } else if (unreadScrollCount > 0 || (chat?.unreadCount && chat.unreadCount > 0)) {
          // Debounced check for visible messages while scrolled up without DOM layout thrashing
          if (markAsReadTimerRef.current) clearTimeout(markAsReadTimerRef.current)
          markAsReadTimerRef.current = setTimeout(() => {
            if (!messagesContainerRef.current) return
            const container = messagesContainerRef.current
            const containerBottom = container.scrollTop + container.clientHeight
            // Check elements from bottom upwards to find max visible message without iterating all nodes
            const children = container.children
            let maxVisibleId = 0
            for (let i = children.length - 1; i >= 0; i--) {
              const child = children[i] as HTMLElement
              if (child.id && child.id.startsWith('msg-')) {
                if (child.offsetTop <= containerBottom + 40) {
                  const rawId = parseInt(child.id.replace('msg-', ''), 10)
                  if (!isNaN(rawId)) {
                    maxVisibleId = rawId
                    break // Found the bottom-most visible message!
                  }
                }
              }
            }

            if (maxVisibleId > lastMarkedReadIdRef.current) {
              lastMarkedReadIdRef.current = maxVisibleId
              if (!ghostMode && chat && window.guidegram?.markAsRead) {
                window.guidegram.markAsRead(chat.accountId, chat.id, maxVisibleId)
              }
              const remainingUnread = messages.filter((m) => !m.isOutgoing && m.id > maxVisibleId).length
              if (chat && onUpdateUnreadCount) {
                onUpdateUnreadCount(chat.id, remainingUnread)
              }
            }
          }, 350)
        }

        // Infinite Scroll: Fetch older messages when near top (< 120px) ONLY after initial positioning has settled AND user has scrolled up
        if (
          chat &&
          initialPositionDoneRef.current === chat.id &&
          userHasScrolledRef.current &&
          el.scrollTop < 120 &&
          !isLoadingOlderRef.current &&
          hasMoreOlderRef.current &&
          messages.length > 0 &&
          window.guidegram?.getMessages
        ) {
          const liveMessages = messages.filter((m) => !m.isDeletedLocally)
          const oldestMsg = liveMessages.length > 0 ? liveMessages[0] : messages[0]
          if (oldestMsg && oldestMsg.id > 1) {
            isLoadingOlderRef.current = true
            setIsLoadingOlder(true)
            const prevScrollHeight = el.scrollHeight
            const prevScrollTop = el.scrollTop

            window.guidegram
              .getMessages(chat.accountId, chat.id, 50, oldestMsg.id)
              .then((olderChunk) => {
                if (!olderChunk || olderChunk.length === 0) {
                  hasMoreOlderRef.current = false
                } else {
                  if (onMergeHistoricalMessages) {
                    onMergeHistoricalMessages(olderChunk)
                  }
                  requestAnimationFrame(() => {
                    if (messagesContainerRef.current) {
                      const newScrollHeight = messagesContainerRef.current.scrollHeight
                      messagesContainerRef.current.scrollTop =
                        newScrollHeight - prevScrollHeight + prevScrollTop
                    }
                  })
                }
              })
              .catch((err) => {
                console.warn('[ChatViewport] Failed to fetch older messages:', err)
              })
              .finally(() => {
                isLoadingOlderRef.current = false
                setIsLoadingOlder(false)
              })
          }
        }
      }
      isScrollingRef.current = false
    })
  }, [messages, chat, onMergeHistoricalMessages, ghostMode, onUpdateUnreadCount, unreadScrollCount])


  const handleScrollToBottom = async () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    setShowScrollBottom(false)
    setUnreadScrollCount(0)

    let latestMsgId = messages.length > 0 ? messages[messages.length - 1].id : 0

    if (chat && window.guidegram?.getMessages) {
      try {
        const latestChunk = await window.guidegram.getMessages(chat.accountId, chat.id, 50)
        if (latestChunk && latestChunk.length > 0) {
          const maxFetchedId = Math.max(...latestChunk.map((m) => m.id))
          if (maxFetchedId > latestMsgId) {
            latestMsgId = maxFetchedId
            onMergeHistoricalMessages?.(latestChunk)
            requestAnimationFrame(() => {
              requestAnimationFrame(() => {
                messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
              })
            })
          }
        }
      } catch (err) {
        console.warn('[ChatViewport] Failed to fetch latest messages on scroll to bottom:', err)
      }
    }

    if (!ghostMode && chat && window.guidegram?.markAsRead && latestMsgId > 0) {
      lastMarkedReadIdRef.current = latestMsgId
      window.guidegram.markAsRead(chat.accountId, chat.id, latestMsgId)
      onUpdateUnreadCount?.(chat.id, 0)
    }
  }

  // 1. Reset tracking state when switching chats
  useEffect(() => {
    if (chat?.id !== previousChatIdRef.current) {
      previousChatIdRef.current = chat?.id || null
      initialPositionDoneRef.current = null
      userHasScrolledRef.current = false
      isInitialPositioningRef.current = false
      hasMoreOlderRef.current = true
      isLoadingOlderRef.current = false
      setIsLoadingOlder(false)
      setShowScrollBottom(false)
      setUnreadScrollCount(0)
      setReplyMessage(null)
      setStagedAttachments([])
      setDismissedComposerUrl(null)
      autoDownloadedIdsRef.current.clear()

      // Immediately reset container to avoid flash of random middle position from previous chat
      if (messagesContainerRef.current) {
        if (chat?.unreadCount && chat.unreadCount > 0) {
          messagesContainerRef.current.scrollTop = 0
        } else {
          messagesContainerRef.current.scrollTop = messagesContainerRef.current.scrollHeight
        }
      }
    }
  }, [chat?.id])

  // 2. Initial positioning & Real-time message streaming (Telegram Desktop parity)
  useEffect(() => {
    if (!chat || messages.length === 0) return

    // INITIAL POSITIONING FOR THIS CHAT
    if (initialPositionDoneRef.current !== chat.id) {
      isInitialPositioningRef.current = true
      prevLastMessageIdRef.current = messages[messages.length - 1].id
      prevMessagesLengthRef.current = messages.length

      // Case A: Targeted message jump (reply, search result, notification link)
      if (initialScrollMsgId) {
        const timer = setTimeout(() => {
          handleScrollToReply(initialScrollMsgId)
          onClearInitialScroll?.()
          initialPositionDoneRef.current = chat.id
          isInitialPositioningRef.current = false
        }, 100)
        return () => clearTimeout(timer)
      }

      // Case B: Chat has UNREAD messages -> Scroll directly to first unread message / separator
      const unreadCount = chat.unreadCount || 0
      if (unreadCount > 0) {
        const incoming = messages.filter((m) => !m.isOutgoing)
        const firstUnread = (chat.readInboxMaxId && chat.readInboxMaxId > 0)
          ? messages.find((m) => m.id > chat.readInboxMaxId! && !m.isOutgoing)
          : (incoming.length > 0 ? incoming[Math.max(0, incoming.length - unreadCount)] : null)

        const timer = setTimeout(() => {
          const container = messagesContainerRef.current
          if (!container) return

          const unreadSeparator = document.getElementById('unread-separator')
          const firstUnreadEl = firstUnread ? document.getElementById(`msg-${firstUnread.id}`) : null
          const targetEl = unreadSeparator || firstUnreadEl

          if (targetEl) {
            const containerRect = container.getBoundingClientRect()
            const targetRect = targetEl.getBoundingClientRect()
            // Position unread separator / first unread message cleanly near top (50px header clearance)
            container.scrollTop += (targetRect.top - containerRect.top - 50)
            setShowScrollBottom(true)
            setUnreadScrollCount(unreadCount)
            initialPositionDoneRef.current = chat.id
            isInitialPositioningRef.current = false
          } else {
            // First unread message is older than loaded chunk -> start at top of loaded history
            container.scrollTop = 0
            setShowScrollBottom(true)
            setUnreadScrollCount(unreadCount)
            initialPositionDoneRef.current = chat.id
            isInitialPositioningRef.current = false
          }
        }, 60)
        return () => clearTimeout(timer)
      }

      // Case C: No unread messages (read chat, private chat, outgoing messages only)
      // Official Telegram Desktop: ALWAYS scroll directly to the VERY BOTTOM (latest message)
      const scrollToBottomImmediate = () => {
        const container = messagesContainerRef.current
        if (container) {
          container.scrollTop = container.scrollHeight
        }
        messagesEndRef.current?.scrollIntoView({ behavior: 'auto' })
        setShowScrollBottom(false)
        setUnreadScrollCount(0)
      }

      scrollToBottomImmediate()
      initialPositionDoneRef.current = chat.id

      // Layout stabilization: In Electron/DOM, media/images/stickers finish sizing in the next 100-300ms.
      // If user hasn't scrolled manually, maintain bottom pin so viewport never slips into the middle!
      const stabilizeTimers = [
        setTimeout(() => {
          if (!userHasScrolledRef.current && initialPositionDoneRef.current === chat.id) {
            scrollToBottomImmediate()
          }
        }, 80),
        setTimeout(() => {
          if (!userHasScrolledRef.current && initialPositionDoneRef.current === chat.id) {
            scrollToBottomImmediate()
            isInitialPositioningRef.current = false
          }
        }, 220),
      ]

      return () => {
        stabilizeTimers.forEach(clearTimeout)
      }
    }

    // SUBSEQUENT MESSAGE UPDATES (Incoming/Outgoing while chat is active)
    const lastMsg = messages[messages.length - 1]
    const prevLastId = prevLastMessageIdRef.current
    const prevLen = prevMessagesLengthRef.current

    prevLastMessageIdRef.current = lastMsg ? lastMsg.id : null
    prevMessagesLengthRef.current = messages.length

    const isNewAppendedMessage = Boolean(
      lastMsg &&
      prevLastId !== null &&
      lastMsg.id > prevLastId &&
      messages.length > prevLen
    )

    if (!isNewAppendedMessage) return

    // Outgoing Message sent by user: smooth scroll to bottom
    if (lastMsg?.isOutgoing) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
      setShowScrollBottom(false)
      setUnreadScrollCount(0)
      return
    }

    // Incoming Message received from peer
    const el = messagesContainerRef.current
    if (!el) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
      return
    }

    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight
    if (distanceFromBottom <= 300) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
      setShowScrollBottom(false)
      setUnreadScrollCount(0)
    } else {
      setUnreadScrollCount((prev) => prev + 1)
      setShowScrollBottom(true)
    }
  }, [chat?.id, messages, initialScrollMsgId, onClearInitialScroll])

  // Listen for real-time Telegram upload progress events
  useEffect(() => {
    if (!window.guidegram?.on) return
    const cleanup = window.guidegram.on('telegram:upload-progress', (data: any) => {
      if (data && (!chat || data.chatId === chat.id)) {
        setUploadProgress({
          isUploading: data.progress < 100,
          percent: data.progress,
          fileName: data.filePath ? data.filePath.split(/[\\/]/).pop() : undefined,
        })
        if (data.progress >= 100) {
          setTimeout(() => {
            setUploadProgress({ isUploading: false, percent: 0 })
          }, 600)
        }
      }
    })
    return () => {
      if (typeof cleanup === 'function') cleanup()
    }
  }, [chat?.id])

  // Track active media download progress from backend
  useEffect(() => {
    if (!window.guidegram?.on) return
    const unsub = window.guidegram.on('telegram:download-progress', (payload: any) => {
      if (!payload || !payload.messageId || payload.isThumb) return
      if (payload.progress === -1 || payload.progress >= 100) {
        setDownloadProgress((prev) => {
          const next = { ...prev }
          delete next[payload.messageId]
          return next
        })
      } else {
        setDownloadProgress((prev) => ({
          ...prev,
          [payload.messageId]: {
            progress: Number.isFinite(payload.progress) ? payload.progress : 0,
            bytesReceived: Number.isFinite(payload.bytesReceived) ? payload.bytesReceived : 0,
            totalBytes: Number.isFinite(payload.totalBytes) ? payload.totalBytes : 0,
          },
        }))
      }
    })
    return () => {
      if (typeof unsub === 'function') unsub()
    }
  }, [])

  // Active video message playing in-app
  const [activeVideoId, setActiveVideoId] = useState<number | null>(null)

  // Right-click context menu state
  const [contextMenu, setContextMenu] = useState<{
    x: number
    y: number
    message: MessageItem
    selectedText?: string
    linkUrl?: string
    clickedCustomEmoji?: { emoji: string; documentId: string }
    selectedCustomEmojis?: Array<{ emoji: string; documentId: string }>
    messageCustomEmojis?: Array<{ emoji: string; documentId: string }>
  } | null>(null)

  // Close context menu & send menu on global click or Escape
  useEffect(() => {
    const handleGlobalClick = () => {
      if (contextMenu) setContextMenu(null)
      if (isSendMenuOpen) setIsSendMenuOpen(false)
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (contextMenu) setContextMenu(null)
        if (isSendMenuOpen) setIsSendMenuOpen(false)
        if (isScheduleModalOpen) setIsScheduleModalOpen(false)
      }
    }
    window.addEventListener('click', handleGlobalClick)
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('click', handleGlobalClick)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [contextMenu, isSendMenuOpen, isScheduleModalOpen])

  // Reset drawer state & auto-fetch chat details for header banner & mute button
  useEffect(() => {
    setIsInfoOpen(false)
    setChatDetails(null)
    setActivePinnedIdx(0)
    setIsPinnedDrawerOpen(false)
    setPinnedSearchQuery('')
    setIsSearchOpen(false)
    setSearchQuery('')
    setSearchSenderFilter(null)
    setIsMembersModalOpen(false)
    setIsChatSettingsModalOpen(false)
    setIsInviteLinksModalOpen(false)
    setPendingExternalUrl(null)
    setReplyMessage(null)
    setEditingMessage(null)
    setInviteLink(null)
    setIsExportingInvite(false)
    setTypingUsers([])
    typingExpiryRef.current.forEach((timer) => clearTimeout(timer))
    typingExpiryRef.current.clear()
    setStreamingDrafts([])
    streamingDraftExpiryRef.current.forEach((timer) => clearTimeout(timer))
    streamingDraftExpiryRef.current.clear()
    setStagedAttachments([])
    setIsAttachMenuOpen(false)
    setSavedSourceFilter(null)
    setSavedTagFilter(null)
    setSavedSearchQuery('')
    setSavedMediaFilter('all')
    setSavedSearchResults(null)
    setIsSavedSearching(false)
    audioLifecycleGuard.stopCurrentVoice()
    audioPlayerRef.current = null
    setPlayingVoiceId(null)
    setPlayingVoiceMsg(null)

    if (chat && window.guidegram?.getChatDetails) {
      window.guidegram.getChatDetails(chat.accountId, chat.id).then((details) => {
        if (details) setChatDetails(details)
      }).catch(() => {})
    }

    if (chat && (chat.isBot || chatDetails?.isBot)) {
      if (window.guidegram?.getBotInfo) {
        window.guidegram.getBotInfo(chat.accountId, chat.id).then((info) => {
          if (info) setBotInfoState(info)
        }).catch(() => {})
      }
      if (window.guidegram?.getBotMenuButton) {
        window.guidegram.getBotMenuButton(chat.accountId, chat.id).then((btn) => {
          if (btn) setBotMenuButtonState(btn)
        }).catch(() => {})
      }
    } else {
      setBotInfoState(null)
      setBotMenuButtonState(null)
    }

    return () => {
      audioLifecycleGuard.stopCurrentVoice()
    }
  }, [chat?.id, chat?.accountId])

  // Real-time synchronization for pinned messages
  useEffect(() => {
    if (!chat || !window.guidegram?.on) return
    const unsubscribe = window.guidegram.on('telegram:pinned-messages-updated', async (payload: any) => {
      if (
        payload &&
        String(payload.accountId) === String(chat.accountId) &&
        String(payload.chatId) === String(chat.id)
      ) {
        try {
          const details = await window.guidegram.getChatDetails(chat.accountId, chat.id)
          if (details) setChatDetails(details)
        } catch (_) {}
      }
    })
    return () => {
      unsubscribe?.()
    }
  }, [chat?.id, chat?.accountId])

  useEffect(() => {
    messagesRef.current = messages
  }, [messages])

  // Live typing indicators from other participants
  useEffect(() => {
    if (!chat || !window.guidegram?.on) return
    const unsubscribe = window.guidegram.on('telegram:user-typing', (payload: any) => {
      if (!payload) return
      if (String(payload.accountId) !== String(chat.accountId)) return
      if (String(payload.chatId) !== String(chat.id)) return
      if (
        activeTopicId !== null &&
        payload.threadId != null &&
        Number(payload.threadId) !== Number(activeTopicId)
      ) {
        return
      }

      const userId = String(payload.userId)
      const status = String(payload.status || '')

      if (!status || status === 'cancel') {
        setTypingUsers((prev) => prev.filter((u) => u.userId !== userId))
        const timer = typingExpiryRef.current.get(userId)
        if (timer) clearTimeout(timer)
        typingExpiryRef.current.delete(userId)
        return
      }

      const known = messagesRef.current.find((m) => String(m.senderId) === userId)
      const name = chat.isUser ? chat.title : known?.senderName || 'Someone'
      setTypingUsers((prev) => [
        ...prev.filter((u) => u.userId !== userId),
        { userId, name, status },
      ])

      const existing = typingExpiryRef.current.get(userId)
      if (existing) clearTimeout(existing)
      const timer = setTimeout(() => {
        setTypingUsers((prev) => prev.filter((u) => u.userId !== userId))
        typingExpiryRef.current.delete(userId)
      }, 6500)
      typingExpiryRef.current.set(userId, timer)
    })

    return () => {
      unsubscribe()
      typingExpiryRef.current.forEach((timer) => clearTimeout(timer))
      typingExpiryRef.current.clear()
    }
  }, [chat?.id, chat?.accountId, chat?.isUser, chat?.title, activeTopicId])

  // Live streaming draft bubbles (Telegram Bot API sendMessageDraft / MTProto sendMessageTextDraftAction)
  useEffect(() => {
    if (!chat || !window.guidegram?.on) return
    const unsubscribe = window.guidegram.on('telegram:streaming-draft', (payload: any) => {
      if (!payload) return
      if (String(payload.accountId) !== String(chat.accountId)) return
      if (String(payload.chatId) !== String(chat.id)) return
      if (
        activeTopicId !== null &&
        payload.threadId != null &&
        Number(payload.threadId) !== Number(activeTopicId)
      ) {
        return
      }

      const draftId = String(payload.draftId || payload.userId || '0')
      const userId = String(payload.userId || '')

      if (payload.stopped) {
        const timer = streamingDraftExpiryRef.current.get(draftId)
        if (timer) clearTimeout(timer)
        streamingDraftExpiryRef.current.delete(draftId)
        if (!payload.keepOnStop) {
          setStreamingDrafts((prev) => prev.filter((d) => d.draftId !== draftId))
        }
        return
      }

      setStreamingDrafts((prev) => {
        const nextItem = {
          draftId,
          userId,
          text: payload.text,
          entities: payload.entities,
          richMessage: payload.richMessage,
          updatedAt: Date.now(),
        }
        const idx = prev.findIndex((d) => d.draftId === draftId)
        if (idx >= 0) {
          const copy = [...prev]
          copy[idx] = nextItem
          return copy
        }
        return [...prev, nextItem]
      })

      const existing = streamingDraftExpiryRef.current.get(draftId)
      if (existing) clearTimeout(existing)
      const timer = setTimeout(() => {
        setStreamingDrafts((prev) => prev.filter((d) => d.draftId !== draftId))
        streamingDraftExpiryRef.current.delete(draftId)
      }, 15000)
      streamingDraftExpiryRef.current.set(draftId, timer)
    })

    return () => {
      unsubscribe()
      streamingDraftExpiryRef.current.forEach((timer) => clearTimeout(timer))
      streamingDraftExpiryRef.current.clear()
    }
  }, [chat?.id, chat?.accountId, activeTopicId])

  // Clear active streaming drafts once the finalized message arrives in the chat
  useEffect(() => {
    if (streamingDrafts.length === 0 || messages.length === 0) return
    const latestMsg = messages[messages.length - 1]
    if (!latestMsg || latestMsg.isOutgoing) return
    const latestSender = String(latestMsg.senderId || '')
    setStreamingDrafts((prev) => {
      const remaining = prev.filter((d) => {
        const ageMs = Date.now() - d.updatedAt
        const sameSender = latestSender && d.userId && latestSender === d.userId
        return !(sameSender || ageMs > 12000)
      })
      return remaining.length === prev.length ? prev : remaining
    })
  }, [messages.length])

  // Active persistent ReplyKeyboardMarkup from bot messages (Layer 180+)
  // Supports both regular users chatting with a bot AND bot-token sessions viewing their own sent keyboards
  const activeReplyMarkup = useMemo(() => {
    if (!chat?.isBot && !chatDetails?.isBot && !isBotAccount) return null
    for (let i = messages.length - 1; i >= 0; i--) {
      const m = messages[i]
      if (m.replyMarkup?._ === 'replyKeyboardHide') {
        return null
      }
      const isExpectedSender = isBotAccount ? Boolean(m.isOutgoing) : !m.isOutgoing
      if (
        isExpectedSender &&
        m.replyMarkup &&
        (m.replyMarkup._ === 'replyKeyboardMarkup' || (!m.replyMarkup._ && m.replyMarkup.rows.length > 0)) &&
        Array.isArray(m.replyMarkup.rows) &&
        m.replyMarkup.rows.length > 0
      ) {
        return {
          rows: m.replyMarkup.rows,
          resize: m.replyMarkup.resize ?? true,
          resize_keyboard: m.replyMarkup.resize ?? true,
          single_use: m.replyMarkup.singleUse,
          one_time_keyboard: m.replyMarkup.singleUse,
          selective: m.replyMarkup.selective,
          persistent: m.replyMarkup.persistent,
          placeholder: m.replyMarkup.placeholder,
        }
      }
    }
    return null
  }, [messages, chat?.isBot, chatDetails?.isBot, isBotAccount])

  // Dedicated Start Bot Action Handler (messages.startBot)
  const handleStartBot = useCallback(async (startParam?: string) => {
    if (!chat) return
    setIsBotStarting(true)
    try {
      if (window.guidegram?.startBot) {
        const res = await window.guidegram.startBot(chat.accountId, chat.id, startParam)
        if (!res.success && res.error) {
          showToast(res.error)
        } else {
          showToast('Bot started!')
        }
      } else {
        onSendMessage(startParam ? `/start ${startParam}` : '/start')
      }
    } catch (err: any) {
      showToast(err?.message || 'Failed to start bot')
    } finally {
      setIsBotStarting(false)
    }
  }, [chat, onSendMessage])

  // Ctrl+F hotkey listener for in-chat search
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault()
        if (chat?.isSavedMessages) {
          savedSearchInputRef.current?.focus()
        } else {
          setIsSearchOpen((prev) => !prev)
        }
      } else if (e.key === 'Escape') {
        if (chat?.isSavedMessages) {
          if (savedSearchQuery) {
            setSavedSearchQuery('')
          }
          savedSearchInputRef.current?.blur()
        } else if (isSearchOpen) {
          setIsSearchOpen(false)
        }
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isSearchOpen, chat?.isSavedMessages, savedSearchQuery])

  useEffect(() => {
    if (isSearchOpen) {
      setTimeout(() => searchInputRef.current?.focus(), 50)
    }
  }, [isSearchOpen])

  // Filter messages based on search sender filter and search query (64Gram)
  const filteredMessages = React.useMemo(() => {
    // 0. Filter out ghost phantom deleted message placeholders (no real text or media)
    let result = messages.filter(
      (m) => !(m.isDeletedLocally && (!m.text || m.text === '[Message deleted]') && !m.mediaType)
    )

    // Defensive Deduplication: Guarantee uniqueness by message ID (prevents duplicate bubbles / key collisions)
    const seenIds = new Set<number>()
    result = result.filter((m) => {
      if (seenIds.has(m.id)) return false
      seenIds.add(m.id)
      return true
    })

    // 1. Filter by specific user if sender filter is active
    if (searchSenderFilter) {
      result = result.filter((m) => {
        if (searchSenderFilter.id && m.senderId) {
          return m.senderId === searchSenderFilter.id
        }
        if (searchSenderFilter.name && m.senderName) {
          return m.senderName.toLowerCase() === searchSenderFilter.name.toLowerCase()
        }
        return false
      })
    }

    // 2. Note: In Telegram Desktop, searching within a chat does NOT destroy or hide surrounding messages;
    // instead, it highlights matching words in-place, jumps via handleScrollToReply across full server history,
    // and displays the comprehensive results list in the Search Drawer.
    // (Saved Messages 2.0 still applies its own dedicated filters below).

    // 3. Filter by active Forum Topic
    if (activeTopicId !== null) {
      result = result.filter(
        (m) =>
          m.id === activeTopicId ||
          m.replyToMsgId === activeTopicId ||
          (m.replyTo && m.replyTo.replyToMsgId === activeTopicId)
      )
    }

    // 3b. Channel Direct Messages (Monoforum) active thread view
    if (isMonoforumChat && activeMonoforumPeerId !== null) {
      const mergedMap = new Map<number, MessageItem>()
      for (const m of monoforumMessages || []) {
        mergedMap.set(m.id, m)
      }
      for (const m of result) {
        if (m.savedPeerId === activeMonoforumPeerId) {
          mergedMap.set(m.id, m)
        }
      }
      result = Array.from(mergedMap.values()).sort((a, b) => (a.date - b.date) || (a.id - b.id))
    }

    // 4. Saved Messages 2.0 Filters (Source Chat, Reaction Tags, Search Query, Media Type)
    if (chat?.isSavedMessages) {
      const hasSavedFilters = Boolean(
        savedSourceFilter ||
        savedTagFilter ||
        savedSearchQuery.trim() ||
        savedMediaFilter !== 'all'
      )

      if (hasSavedFilters) {
        if (savedSearchResults !== null) {
          return savedSearchResults
        }
        if (savedSourceFilter) {
          result = result.filter(
            (m) => m.forwardInfo?.fromId === savedSourceFilter
          )
        }
        if (savedTagFilter) {
          result = result.filter(
            (m) => m.reactions && m.reactions.some((r) => r.emoji === savedTagFilter)
          )
        }
        if (savedSearchQuery.trim()) {
          const sq = savedSearchQuery.toLowerCase()
          result = result.filter(
            (m) =>
              (m.text && m.text.toLowerCase().includes(sq)) ||
              (m.mediaFileName && m.mediaFileName.toLowerCase().includes(sq)) ||
              (m.forwardInfo?.fromTitle && m.forwardInfo.fromTitle.toLowerCase().includes(sq))
          )
        }
        if (savedMediaFilter !== 'all') {
          result = result.filter((m) => {
            if (savedMediaFilter === 'media') return m.mediaType === 'photo' || m.mediaType === 'video'
            if (savedMediaFilter === 'files') return m.mediaType === 'document'
            if (savedMediaFilter === 'links') return Boolean(m.webPage || m.text?.includes('http'))
            if (savedMediaFilter === 'voice') return m.mediaType === 'voice' || Boolean(m.isVoice)
            return true
          })
        }
        return result
      }
    }

    return result
  }, [
    messages,
    searchQuery,
    searchSenderFilter,
    activeTopicId,
    isMonoforumChat,
    activeMonoforumPeerId,
    monoforumMessages,
    chat?.isSavedMessages,
    savedSourceFilter,
    savedTagFilter,
    savedSearchQuery,
    savedMediaFilter,
    savedSearchResults,
  ])

  // Telegram Desktop Grouped Media Album grouping (0px delta layout parity)
  const groupedAlbums = React.useMemo(() => {
    const map = new Map<string, MessageItem[]>()
    for (const m of filteredMessages) {
      if (m.groupedId && (m.mediaType === 'photo' || m.mediaType === 'video') && !isAnimationMedia(m)) {
        const existing = map.get(m.groupedId) || []
        existing.push(m)
        map.set(m.groupedId, existing)
      }
    }
    return map
  }, [filteredMessages])

  // Remote Telegram MTProto search for Saved Messages across entire server history
  useEffect(() => {
    if (!chat?.isSavedMessages) {
      setSavedSearchResults(null)
      setIsSavedSearching(false)
      return
    }

    const hasFilters = Boolean(
      savedSearchQuery.trim() ||
      savedSourceFilter ||
      savedTagFilter ||
      savedMediaFilter !== 'all'
    )

    if (!hasFilters) {
      setSavedSearchResults(null)
      setIsSavedSearching(false)
      return
    }

    let cancelled = false
    setIsSavedSearching(true)

    const timer = setTimeout(() => {
      if (cancelled) return

      if (window.guidegram?.searchMessages) {
        window.guidegram.searchMessages(chat.accountId, chat.id, savedSearchQuery.trim(), {
          filterType: savedMediaFilter,
          savedSourceId: savedSourceFilter || undefined,
          savedTag: savedTagFilter || undefined,
          limit: 100,
        }).then((results) => {
          if (!cancelled) {
            setSavedSearchResults(results || [])
          }
        }).catch((err) => {
          if (!cancelled) {
            console.warn('[ChatViewport] searchMessages error:', err)
            setSavedSearchResults([])
          }
        }).finally(() => {
          if (!cancelled) {
            setIsSavedSearching(false)
          }
        })
      } else {
        setIsSavedSearching(false)
      }
    }, savedSearchQuery.trim() ? 300 : 50)

    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [
    chat?.accountId,
    chat?.id,
    chat?.isSavedMessages,
    savedSearchQuery,
    savedSourceFilter,
    savedTagFilter,
    savedMediaFilter,
  ])

  // Remote Telegram MTProto search for Chat messages across entire server history
  useEffect(() => {
    if (!isSearchOpen || chat?.isSavedMessages) {
      setChatSearchResults(null)
      setIsChatSearching(false)
      return
    }

    const query = searchQuery.trim()
    if (!query && !searchSenderFilter) {
      setChatSearchResults(null)
      setIsChatSearching(false)
      return
    }

    let cancelled = false
    setIsChatSearching(true)

    const timer = setTimeout(() => {
      if (cancelled) return
      if (window.guidegram?.searchMessages && chat) {
        window.guidegram.searchMessages(chat.accountId, chat.id, query, {
          fromId: searchSenderFilter?.id,
          limit: 100,
        }).then((results) => {
          if (!cancelled) {
            setChatSearchResults(results || [])
            setSearchMatchIndex(0)
            if (results && results.length > 0) {
              handleScrollToReply(results[0].id)
            }
          }
        }).catch((err) => {
          if (!cancelled) {
            console.warn('[ChatViewport] in-chat searchMessages error:', err)
            setChatSearchResults([])
          }
        }).finally(() => {
          if (!cancelled) {
            setIsChatSearching(false)
          }
        })
      } else {
        setIsChatSearching(false)
      }
    }, 280)

    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [isSearchOpen, chat?.accountId, chat?.id, chat?.isSavedMessages, searchQuery, searchSenderFilter])

  // Active search matches: prioritize server results, fallback to in-memory matches
  const activeSearchMatches = React.useMemo(() => {
    if (chatSearchResults !== null) return chatSearchResults
    if (!searchQuery.trim()) return []
    const q = searchQuery.toLowerCase()
    return messages.filter(
      (m) =>
        (m.text && m.text.toLowerCase().includes(q)) ||
        (m.senderName && m.senderName.toLowerCase().includes(q)) ||
        (m.mediaFileName && m.mediaFileName.toLowerCase().includes(q))
    )
  }, [chatSearchResults, searchQuery, messages])

  const totalSearchCount = chatSearchResults !== null
    ? ((chatSearchResults as any).totalCount || chatSearchResults.length)
    : activeSearchMatches.length

  useEffect(() => {
    setSearchMatchIndex(0)
  }, [searchQuery, searchSenderFilter])

  const handleNextSearchMatch = () => {
    if (activeSearchMatches.length === 0) return
    const nextIdx = (searchMatchIndex + 1) % activeSearchMatches.length
    setSearchMatchIndex(nextIdx)
    const targetMsg = activeSearchMatches[nextIdx]
    if (targetMsg) {
      handleScrollToReply(targetMsg.id)
    }
  }

  const handlePrevSearchMatch = () => {
    if (activeSearchMatches.length === 0) return
    const prevIdx = (searchMatchIndex - 1 + activeSearchMatches.length) % activeSearchMatches.length
    setSearchMatchIndex(prevIdx)
    const targetMsg = activeSearchMatches[prevIdx]
    if (targetMsg) {
      handleScrollToReply(targetMsg.id)
    }
  }

  const handleSearchFromUser = (senderId?: string, senderName?: string) => {
    setSearchSenderFilter({ id: senderId, name: senderName })
    setIsSearchOpen(true)
    showToast(`Filtering messages from ${senderName || 'user'}`)
  }

  const getSenderAdminTitle = (msg: MessageItem): string | undefined => {
    if (msg.senderRank) return msg.senderRank
    if (!chatDetails?.participants || !msg.senderId) return undefined
    const p = chatDetails.participants.find((part) => part.id === msg.senderId)
    if (!p) return undefined
    if (p.customTitle) return p.customTitle
    if (p.role === 'creator') return 'Owner'
    if (p.role === 'admin') return 'Admin'
    return undefined
  }

  const getSenderRole = (msg: MessageItem): 'creator' | 'admin' | 'member' | undefined => {
    if (!chatDetails?.participants || !msg.senderId) return undefined
    const p = chatDetails.participants.find((part) => part.id === msg.senderId)
    return p?.role
  }

  const showToast = (msg: string, variant: 'success' | 'error' = 'success') => {
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current)
    setToast({ message: msg, variant })
    toastTimeoutRef.current = setTimeout(() => {
      setToast(null)
    }, 2200)
  }

  // Telegram Desktop: Sticky Floating Date Formatting
  const formatFloatingDate = useCallback((timestamp: number) => {
    const ms = timestamp < 1e11 ? timestamp * 1000 : timestamp
    const d = new Date(ms)
    const now = new Date()
    const isToday = isSameDay(d.getTime(), now.getTime())
    if (isToday) return t('date.today') || 'Today'
    const isYesterday = isSameDay(d.getTime(), now.getTime() - 86400000)
    if (isYesterday) return t('date.yesterday') || 'Yesterday'

    const isCurrentYear = d.getFullYear() === now.getFullYear()
    const pStr = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
      month: 'short',
      day: 'numeric',
      ...(isCurrentYear ? {} : { year: 'numeric' }),
    }).format(d)

    const gStr = d.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      ...(isCurrentYear ? {} : { year: 'numeric' }),
    })

    if (!isFa) return gStr
    return pStr
  }, [t, isFa])

  // Advanced Date Navigator Jump Handler
  const handleJumpToTimestamp = useCallback(
    (targetTimestamp: number) => {
      if (messages.length === 0) return
      let closestMsg: MessageItem = messages[0]
      let minDiff = Math.abs(
        (closestMsg.date < 1e11 ? closestMsg.date * 1000 : closestMsg.date) - targetTimestamp
      )
      for (let i = 1; i < messages.length; i++) {
        const m = messages[i]
        const mTime = m.date < 1e11 ? m.date * 1000 : m.date
        const diff = Math.abs(mTime - targetTimestamp)
        if (diff < minDiff) {
          minDiff = diff
          closestMsg = m
        }
      }
      handleScrollToReply(closestMsg.id)
      const displayTime = closestMsg.date < 1e11 ? closestMsg.date * 1000 : closestMsg.date
      const pDate = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      }).format(displayTime)
      const gDate = new Intl.DateTimeFormat('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      }).format(displayTime)
      showToast(isFa ? `📅 پرش به پیام‌های ${pDate} (${gDate})` : `📅 Jumped to messages of ${gDate}`)
      setIsDateNavOpen(false)
    },
    [messages]
  )

  const handleJumpToPreset = useCallback(
    (preset: 'today' | 'yesterday' | 'week' | 'month' | 'threeMonths' | 'first') => {
      if (messages.length === 0) return
      if (preset === 'today') {
        handleScrollToBottom()
        setIsDateNavOpen(false)
        return
      }
      if (preset === 'first') {
        const firstMsg = messages[0]
        handleScrollToReply(firstMsg.id)
        setIsDateNavOpen(false)
        showToast(isFa ? '⏮ پرش به اولین پیام چت' : '⏮ Jumped to first chat message')
        return
      }
      const now = Date.now()
      let target = now
      if (preset === 'yesterday') target = now - 86400000
      else if (preset === 'week') target = now - 7 * 86400000
      else if (preset === 'month') target = now - 30 * 86400000
      else if (preset === 'threeMonths') target = now - 90 * 86400000
      handleJumpToTimestamp(target)
    },
    [messages, handleScrollToBottom, handleJumpToTimestamp]
  )

  const handlePaste = useCallback(async (e: React.ClipboardEvent<HTMLTextAreaElement> | ClipboardEvent) => {
    const clipboardData = (e as any).clipboardData
    if (!clipboardData) return

    const items = clipboardData.items
    const files = clipboardData.files
    const newAttachments: StagedAttachment[] = []

    if (files && files.length > 0) {
      for (let i = 0; i < files.length; i++) {
        const file = files[i]
        const type = classifyDroppedFile(file)
        let filePath = ''
        if (window.guidegram?.getPathForFile) {
          try {
            filePath = window.guidegram.getPathForFile(file)
          } catch {}
        }
        if (!filePath) {
          filePath = (file as any).path || ''
        }

        if (!filePath && window.guidegram?.saveTempFile) {
          try {
            const buffer = await file.arrayBuffer()
            const ext = file.type.split('/')[1] || 'png'
            filePath = await window.guidegram.saveTempFile({
              buffer,
              filename: file.name || `Pasted_Image_${Date.now()}_${i + 1}.${ext}`,
            })
          } catch (err) {
            console.warn('[Paste] Failed to save temp file:', err)
          }
        }
        if (!filePath && file.type?.startsWith('image/')) {
          filePath = URL.createObjectURL(file)
        }

        if (filePath) {
          newAttachments.push({
            path: filePath,
            name: file.name || `Pasted_Image_${Date.now()}_${i + 1}.png`,
            size: file.size,
            type,
          })
        }
      }
    } else if (items && items.length > 0) {
      for (let i = 0; i < items.length; i++) {
        const item = items[i]
        if (item.kind === 'file') {
          const file = item.getAsFile()
          if (file) {
            let filePath = ''
            if (window.guidegram?.saveTempFile) {
              try {
                const buffer = await file.arrayBuffer()
                const ext = file.type.split('/')[1] || 'png'
                filePath = await window.guidegram.saveTempFile({
                  buffer,
                  filename: `Pasted_Image_${Date.now()}_${i + 1}.${ext}`,
                })
              } catch (err) {
                console.warn('[Paste] Failed to save in-memory clipboard image:', err)
              }
            }
            if (!filePath) {
              filePath = URL.createObjectURL(file)
            }
            if (filePath) {
              newAttachments.push({
                path: filePath,
                name: `Pasted_Image_${Date.now()}_${i + 1}.png`,
                size: file.size,
                type: 'media',
              })
            }
          }
        }
      }
    }

    if (newAttachments.length > 0) {
      e.preventDefault()
      const hasMedia = newAttachments.some((a) => a.type === 'media')
      if (hasMedia) {
        setSendMediaModalState((prev) => {
          if (!prev) {
            return {
              items: newAttachments.slice(0, 10),
              initialCaption: inputText.trim(),
            }
          }
          const existing = new Set(prev.items.map((it) => it.path))
          const fresh = newAttachments.filter((it) => !existing.has(it.path))
          return {
            ...prev,
            items: [...prev.items, ...fresh].slice(0, 10),
          }
        })
      } else {
        setStagedAttachments((prev) => [...prev, ...newAttachments])
        showToast(`Attached ${newAttachments.length} item(s) from clipboard!`)
      }
    }
  }, [inputText])

  // Global Ctrl+V Image Paste listener (Telegram Desktop Parity)
  useEffect(() => {
    const handleGlobalPaste = (e: ClipboardEvent) => {
      if (document.activeElement === textareaRef.current) return
      const target = e.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return
      }

      const clipboardData = e.clipboardData
      if (!clipboardData) return
      const items = clipboardData.items
      const files = clipboardData.files

      const hasMedia =
        (files && files.length > 0 && Array.from(files).some((f) => classifyDroppedFile(f) === 'media')) ||
        (items &&
          items.length > 0 &&
          Array.from(items).some((it) => it.kind === 'file' && it.type.startsWith('image/')))

      if (hasMedia) {
        handlePaste(e as any)
      }
    }

    window.addEventListener('paste', handleGlobalPaste)
    return () => window.removeEventListener('paste', handleGlobalPaste)
  }, [handlePaste])

  // Handler for sending media directly from the SendMediaPreviewModal
  const handleSendFromPreviewModal = async (
    mediaItems: StagedAttachment[],
    options: {
      caption: string
      compress: boolean
      isSpoiler?: boolean
      groupInAlbum?: boolean
    }
  ) => {
    setSendMediaModalState(null)
    const replyId = replyMessage?.id ?? (activeTopicId !== null ? activeTopicId : undefined)

    setInputText('')
    setReplyMessage(null)
    isInputDirtyRef.current = false
    lastCloudDraftRef.current = ''
    if (chat && window.guidegram?.saveDraft) {
      window.guidegram.saveDraft(chat.accountId, chat.id, '').catch(() => {})
    }

    setUploadProgress({
      isUploading: true,
      percent: 5,
      fileName: mediaItems[0]?.name,
    })

    try {
      const chunks = partitionMediaIntoTelegramAlbums(mediaItems)
      let overallIndex = 0

      for (const chunk of chunks) {
        const canGroup = options.groupInAlbum !== false && chunk.isGroup && chunk.items.length >= 2
        if (canGroup && (onSendMediaGroup || window.guidegram?.sendMediaGroup)) {
          if (chat?.accountId && chat?.id && window.guidegram?.sendTyping) {
            const typingAction = options.compress ? 'upload_photo' : 'upload_document'
            window.guidegram.sendTyping(chat.accountId, chat.id, typingAction).catch(() => {})
          }

          setUploadProgress({
            isUploading: true,
            percent: Math.round(((overallIndex + chunk.items.length) / mediaItems.length) * 100),
            fileName: `Album (${chunk.items.length} items)`,
          })

          const albumItems = chunk.items.map((item, idx) => ({
            filePath: item.path,
            caption: overallIndex === 0 && idx === 0 ? options.caption : undefined,
            forceDocument: !options.compress,
            isSpoiler: options.isSpoiler,
          }))
          overallIndex += chunk.items.length

          const groupOptions: SendMediaOptions = {
            replyToMsgId: replyId,
            forceDocument: !options.compress,
            isSpoiler: options.isSpoiler,
          }

          if (onSendMediaGroup) {
            await onSendMediaGroup(albumItems, groupOptions)
          } else if (chat?.accountId && chat?.id && window.guidegram?.sendMediaGroup) {
            await window.guidegram.sendMediaGroup(chat.accountId, chat.id, albumItems, groupOptions)
          }
        } else {
          for (let i = 0; i < chunk.items.length; i++) {
            const item = chunk.items[i]
            // Master caption invariant: only the first item in the whole sending batch receives the caption
            const fileCaption = overallIndex === 0 ? options.caption : undefined
            overallIndex++

            setUploadProgress({
              isUploading: true,
              percent: Math.round((overallIndex / mediaItems.length) * 100),
              fileName:
                mediaItems.length > 1
                  ? `[${overallIndex}/${mediaItems.length}] ${item.name}`
                  : item.name,
            })

            if (chat?.accountId && chat?.id && window.guidegram?.sendTyping) {
              const typingAction = options.compress ? 'upload_photo' : 'upload_document'
              window.guidegram.sendTyping(chat.accountId, chat.id, typingAction).catch(() => {})
            }

            const targetMonoforumPeerId = isMonoforumChat
              ? (activeMonoforumPeerId || replyMessage?.savedPeerId || undefined)
              : undefined
            const sendOptions: SendMediaOptions = {
              caption: fileCaption,
              replyToMsgId: replyId,
              monoforumPeerId: targetMonoforumPeerId,
              // When compress is true (DEFAULT): forceDocument is false -> sent as photo!
              // When compress is false: forceDocument is true -> sent as uncompressed document!
              forceDocument: !options.compress,
              isSpoiler: options.isSpoiler,
              groupedId: chunk.isGroup ? chunk.groupedId : undefined,
            }

            if (onSendMedia) {
              await onSendMedia(item.path, sendOptions)
            } else if (chat?.accountId && chat?.id && window.guidegram?.sendMedia) {
              await window.guidegram.sendMedia(chat.accountId, chat.id, item.path, sendOptions)
            }
          }
        }
      }

      if (chatDetails?.slowModeSeconds && !chatDetails.isAdmin && !chatDetails.isCreator) {
        setSlowModeSecondsLeft(chatDetails.slowModeSeconds)
      }
    } catch (err: any) {
      console.error('Failed to send media from preview modal:', err)
      showToast(`Failed to send attachment: ${err?.message || err}`)
    } finally {
      setUploadProgress({ isUploading: false, percent: 0 })
    }
  }

  // Scroll to replied message and highlight it, fetching historical context if not loaded
  const handleScrollToReply = async (replyId: number) => {
    const el = document.getElementById(`msg-${replyId}`)
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' })
      el.classList.add('reply-highlight')
      setTimeout(() => el.classList.remove('reply-highlight'), 1800)
      return
    }

    if (chat && window.guidegram?.getMessages) {
      showToast(`Loading original message #${replyId}...`)
      try {
        const chunk = await window.guidegram.getMessages(chat.accountId, chat.id, 50, replyId, -25)
        if (chunk && chunk.length > 0) {
          if (onMergeHistoricalMessages) {
            onMergeHistoricalMessages(chunk)
          }
          let attempts = 0
          const checkTarget = () => {
            const targetEl = document.getElementById(`msg-${replyId}`)
            if (targetEl) {
              targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' })
              targetEl.classList.add('reply-highlight')
              setTimeout(() => targetEl.classList.remove('reply-highlight'), 1800)
            } else if (attempts < 8) {
              attempts++
              setTimeout(checkTarget, 80)
            } else {
              showToast(`Original message #${replyId} not in loaded history`)
            }
          }
          setTimeout(checkTarget, 60)
          return
        }
      } catch (err) {
        console.warn('Failed to load message context:', err)
      }
    }

    showToast(`Original message #${replyId} not in loaded history`)
  }

  // Auto-scroll to targeted message if requested via external link or selection (runs if already positioned)
  useEffect(() => {
    if (initialScrollMsgId && messages.length > 0 && initialPositionDoneRef.current === chat?.id) {
      const timer = setTimeout(() => {
        handleScrollToReply(initialScrollMsgId)
        onClearInitialScroll?.()
      }, 150)
      return () => clearTimeout(timer)
    }
  }, [initialScrollMsgId, messages.length, chat?.id])

  // Safe link opener respecting internal Telegram routing & suppressLinkWarning (64Gram)
  const handleSafeOpenUrl = (url: string) => {
    if (!url) return
    const normalized = normalizeExternalUrl(url)
    const parsed = parseTelegramUrl(normalized)

    // Intercept Telegram Proxy links (tg://proxy, tg://socks, t.me/proxy, t.me/socks)
    if (
      parsed.type === 'proxy' ||
      url.startsWith('tg://proxy') ||
      url.startsWith('tg://socks') ||
      url.includes('/proxy?') ||
      url.includes('/socks?') ||
      normalized.includes('/proxy?') ||
      normalized.includes('/socks?')
    ) {
      if (onOpenProxyModal) {
        onOpenProxyModal(url)
        return
      }
    }
    if (parsed.isTelegram && (parsed.type === 'peer' || parsed.type === 'private_channel') && parsed.target) {
      const isCurrentChat =
        Boolean(chat) &&
        (chat?.id === parsed.target ||
         chat?.id.replace(/^-100/, '') === parsed.target.replace(/^-100/, '') ||
         (chat?.username && chat.username.toLowerCase() === parsed.target.toLowerCase()))

      if (isCurrentChat) {
        if (parsed.messageId) {
          handleScrollToReply(parsed.messageId)
        } else {
          showToast(`Already viewing ${chat?.username ? `@${chat.username}` : chat?.title || parsed.target}`)
        }
        return
      }

      if (onSelectUserOrChat) {
        onSelectUserOrChat(parsed.target, parsed.messageId)
        return
      }
    }

    if (suppressLinkWarning || url.startsWith('tg://') || normalized.includes('t.me/')) {
      safeOpenExternalUrl(normalized)
    } else {
      setPendingExternalUrl(normalized)
    }
  }

  // Load chat details when drawer opens
  const handleOpenInfo = async () => {
    if (!chat) return
    setIsInfoOpen(true)
    setIsLoadingDetails(true)
    try {
      if (window.guidegram?.getChatDetails) {
        const details = await window.guidegram.getChatDetails(chat.accountId, chat.id)
        setChatDetails(details)
      }
    } catch (err) {
      console.warn('Failed to fetch chat details:', err)
    } finally {
      setIsLoadingDetails(false)
    }
  }

  // Open dedicated User Profile Drawer for a user
  const handleOpenUserProfile = (peerId?: string, fallbackTitle?: string) => {
    if (!peerId) return
    if (onOpenUserProfile) {
      onOpenUserProfile(peerId, fallbackTitle)
      return
    }
    if (!chat) return
    setUserProfilePeerId(peerId)
    setUserProfileDetails({
      id: peerId,
      title: fallbackTitle || 'User',
      isChannel: false,
      isGroup: false,
      isUser: true,
      isBot: false,
    })
    setIsLoadingUserProfile(true)
    if (window.guidegram?.getChatDetails) {
      window.guidegram
        .getChatDetails(chat.accountId, peerId)
        .then((details) => {
          if (details) setUserProfileDetails(details)
          setIsLoadingUserProfile(false)
        })
        .catch(() => {
          setIsLoadingUserProfile(false)
        })
    } else {
      setIsLoadingUserProfile(false)
    }
  }

  // Open profile photo with multi-photo gallery support
  const handleOpenProfileAvatar = async (peerId?: string, currentPhotoUrl?: string) => {
    if (!chat || !peerId) return
    try {
      if (window.guidegram?.getUserProfilePhotos) {
        showToast('Loading profile photos...')
        const photos = await window.guidegram.getUserProfilePhotos(chat.accountId, peerId)
        if (photos && photos.length > 0) {
          setActiveCustomGallery(photos)
          setLightboxUrl(photos[0])
          setActiveViewerMessage(null)
          return
        }
      }
      if (currentPhotoUrl) {
        setActiveCustomGallery([currentPhotoUrl])
        setLightboxUrl(currentPhotoUrl)
        setActiveViewerMessage(null)
      } else if (window.guidegram?.getProfilePhoto) {
        showToast('Loading full profile photo...')
        const big = await window.guidegram.getProfilePhoto(chat.accountId, peerId, true)
        if (big) {
          setActiveCustomGallery([big])
          setLightboxUrl(big)
          setActiveViewerMessage(null)
        } else {
          showToast('No profile photo available')
        }
      }
    } catch {
      showToast('Could not load profile photo')
    }
  }

  // Toggle notifications (Mute / Unmute)
  const handleToggleNotifications = async () => {
    if (!chat || !window.guidegram?.toggleChatNotifications) return
    const nextMuted = !isMuted
    const ok = await window.guidegram.toggleChatNotifications(chat.accountId, chat.id, nextMuted)
    if (ok) {
      setIsMuted(nextMuted)
      if (chat) {
        chat.isMuted = nextMuted
      }
      showToast(nextMuted ? 'Notifications muted' : 'Notifications unmuted')
    }
  }

  // Check whether current user can delete a message
  const canDeleteMessage = useCallback(
    (msg: MessageItem) => {
      // In Saved Messages -> always allow delete
      if (chat?.isSavedMessages || chat?.id === 'saved_messages') return true
      // Outgoing message (sent by me) -> always allow delete
      if (msg.isOutgoing) return true
      // In 1-on-1 private chat (not channel, not group) -> allow delete
      if (!chat?.isChannel && !chat?.isGroup) return true
      // In supergroup/group/channel -> only allow if user is creator or has canDeleteMessages right
      if (chatDetails?.isCreator || chatDetails?.canDeleteMessages) return true
      return false
    },
    [chat, chatDetails]
  )

  // Message Shield & Local Vault: Count and purge deleted messages for current chat
  const localDeletedCount = useMemo(() => messages.filter((m) => m.isDeletedLocally).length, [messages])
  const [isPurgeModalOpen, setIsPurgeModalOpen] = useState(false)
  const [isPurgingChat, setIsPurgingChat] = useState(false)

  const handlePurgeChatDeleted = useCallback(() => {
    if (!chat?.accountId || !chat?.id) return
    const count = messages.filter((m) => m.isDeletedLocally).length
    if (count === 0) return
    setIsPurgeModalOpen(true)
  }, [chat?.accountId, chat?.id, messages])

  const executePurgeChatDeleted = useCallback(async () => {
    if (!chat?.accountId || !chat?.id) return
    const count = messages.filter((m) => m.isDeletedLocally).length
    if (count === 0) {
      setIsPurgeModalOpen(false)
      return
    }
    setIsPurgingChat(true)
    try {
      if (window.guidegram?.purgeChatDeletedMessages) {
        await window.guidegram.purgeChatDeletedMessages(chat.accountId, chat.id)
      }
      if (onPurgeLocalDeletedMessages) {
        onPurgeLocalDeletedMessages(chat.id)
      } else if (onMergeHistoricalMessages) {
        onMergeHistoricalMessages(messages.filter((m) => !m.isDeletedLocally))
      }
      setIsPurgeModalOpen(false)
      showToast(isFa ? `${count} پیام دیلیت‌شده از این چت پاکسازی شد` : `Purged ${count} deleted messages from local view`)
    } catch {
      showToast('Failed to purge deleted messages')
    } finally {
      setIsPurgingChat(false)
    }
  }, [chat?.accountId, chat?.id, messages, isFa, onPurgeLocalDeletedMessages, onMergeHistoricalMessages])

  // Message Multi-Selection Handlers (Telegram Desktop Pattern)
  const toggleSelectMessage = useCallback((msgId: number) => {
    setSelectedMessageIds((prev) => {
      const next = new Set(prev)
      if (next.has(msgId)) {
        next.delete(msgId)
      } else {
        next.add(msgId)
      }
      return next
    })
  }, [])

  const clearSelection = useCallback(() => {
    setSelectedMessageIds(new Set())
  }, [])

  const selectAllMessages = useCallback(() => {
    const allIds = new Set(filteredMessages.map((m) => m.id))
    setSelectedMessageIds(allIds)
  }, [filteredMessages])

  const isMessageSelected = useCallback(
    (msgId: number) => selectedMessageIds.has(msgId),
    [selectedMessageIds]
  )

  // Telegram Desktop Drag to Select Messages Handler
  const handleMessagesMouseDown = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      // Only trigger on primary left click
      if (e.button !== 0) return

      const target = e.target as HTMLElement
      // Ignore clicks on buttons, links, interactive widgets, avatars, or reaction popups
      if (
        target.closest('button') ||
        target.closest('a') ||
        target.closest('input') ||
        target.closest('textarea') ||
        target.closest('[role="button"]') ||
        target.closest('.reaction-picker-spring') ||
        target.closest('.avatar-element')
      ) {
        return
      }

      // Allow native text highlighting if clicking inside bubble text
      const isBubbleText = Boolean(
        target.closest('.message-bubble-text') ||
        target.closest('pre') ||
        target.closest('code') ||
        target.closest('blockquote')
      )
      if (isBubbleText) return

      isDragSelectingRef.current = true
      dragStartYRef.current = e.clientY
      hasMovedPastThresholdRef.current = false
      dragStartSelectionRef.current = new Set(selectedMessageIds)
    },
    [selectedMessageIds]
  )

  useEffect(() => {
    const handleGlobalMouseMove = (e: MouseEvent) => {
      if (!isDragSelectingRef.current || dragStartYRef.current === null) return

      const deltaY = Math.abs(e.clientY - dragStartYRef.current)
      if (!hasMovedPastThresholdRef.current && deltaY > 8) {
        hasMovedPastThresholdRef.current = true
        // Prevent accidental text selection while dragging messages
        window.getSelection()?.removeAllRanges()
      }

      if (hasMovedPastThresholdRef.current) {
        const topY = Math.min(dragStartYRef.current, e.clientY)
        const bottomY = Math.max(dragStartYRef.current, e.clientY)

        const container = messagesContainerRef.current
        if (!container) return

        const messageEls = container.querySelectorAll<HTMLElement>('.message-bubble-container')
        const newlySelected = new Set(dragStartSelectionRef.current)

        messageEls.forEach((el) => {
          const rect = el.getBoundingClientRect()
          const msgIdStr = el.dataset.messageId || el.id?.replace(/^msg-/, '')
          const msgId = Number(msgIdStr)
          if (!msgId || isNaN(msgId)) return

          // Message intersects the drag vertical range
          if (rect.bottom >= topY && rect.top <= bottomY) {
            newlySelected.add(msgId)
          }
        })

        setSelectedMessageIds(newlySelected)
      }
    }

    const handleGlobalMouseUp = () => {
      if (!isDragSelectingRef.current) return
      isDragSelectingRef.current = false
      dragStartYRef.current = null
      hasMovedPastThresholdRef.current = false
    }

    window.addEventListener('mousemove', handleGlobalMouseMove)
    window.addEventListener('mouseup', handleGlobalMouseUp)
    return () => {
      window.removeEventListener('mousemove', handleGlobalMouseMove)
      window.removeEventListener('mouseup', handleGlobalMouseUp)
    }
  }, [messagesContainerRef])

  const getSelectedMessages = useCallback(() => {
    return messages.filter((m) => selectedMessageIds.has(m.id))
  }, [messages, selectedMessageIds])

  const canDeleteSelected = useCallback(() => {
    const selected = getSelectedMessages()
    if (selected.length === 0) return false
    return selected.every((m) => canDeleteMessage(m))
  }, [getSelectedMessages, canDeleteMessage])

  const handleBatchCopyText = useCallback(async () => {
    const selected = getSelectedMessages()
    if (selected.length === 0) return
    const texts = selected
      .map((m) => m.text?.trim())
      .filter(Boolean)
    if (texts.length === 0) {
      showToast('Selected messages have no text to copy')
      return
    }
    const combined = texts.join('\n\n')
    const ok = await copyTextToClipboard(combined)
    if (ok) {
      showToast(`Copied text from ${texts.length} messages`)
    } else {
      showToast('Failed to copy text')
    }
  }, [getSelectedMessages])

  const handleBatchSaveToSaved = useCallback(async () => {
    const selected = getSelectedMessages()
    if (selected.length === 0 || !onQuickForwardToSaved) return
    let successCount = 0
    for (const m of selected) {
      const res = await onQuickForwardToSaved(m)
      if (res !== false) successCount++
    }
    if (successCount > 0) {
      showToast(`Saved ${successCount} message${successCount > 1 ? 's' : ''} to Saved Messages!`)
      clearSelection()
    } else {
      showToast('Failed to save selected messages')
    }
  }, [getSelectedMessages, onQuickForwardToSaved, clearSelection])

  const handleBatchForward = useCallback(() => {
    const selected = getSelectedMessages()
    if (selected.length === 0) return
    if (onOpenBatchDirectForward) {
      onOpenBatchDirectForward(selected)
    } else {
      onOpenDirectForward(selected[0])
    }
    clearSelection()
  }, [getSelectedMessages, onOpenBatchDirectForward, onOpenDirectForward, clearSelection])

  const handleBatchDelete = useCallback(async () => {
    const selected = getSelectedMessages()
    if (selected.length === 0) return
    const count = selected.length
    const confirmMsg =
      t('chat.delete_selected_confirm', { count: formatLocalizedNumber(count) }) ||
      `Delete ${count} selected messages?`
    if (!window.confirm(confirmMsg)) return

    if (onDeleteMessages) {
      const ok = await onDeleteMessages(selected)
      if (ok !== false) {
        showToast(`Deleted ${count} messages`)
        clearSelection()
      } else {
        showToast('Failed to delete messages')
      }
    } else if (onDeleteMessage) {
      let successCount = 0
      for (const m of selected) {
        const ok = await onDeleteMessage(m)
        if (ok !== false) successCount++
      }
      if (successCount > 0) {
        showToast(`Deleted ${successCount} messages`)
        clearSelection()
      } else {
        showToast('Failed to delete messages')
      }
    }
  }, [getSelectedMessages, t, formatLocalizedNumber, onDeleteMessages, onDeleteMessage, clearSelection])

  // Check whether current user can pin messages in this chat
  const canPinMessage = useCallback(() => {
    if (!chat) return false
    if (!chat.isGroup && !chat.isChannel) return true
    return chatDetails?.permissionsMatrix?.pinMessages !== false
  }, [chat, chatDetails])

  // Whether a given message is currently pinned
  const isMessagePinned = useCallback(
    (messageId: number) => {
      const pinned = chatDetails?.pinnedMessages?.length
        ? chatDetails.pinnedMessages
        : chatDetails?.pinnedMessage
        ? [chatDetails.pinnedMessage]
        : []
      return pinned.some((item) => item.id === messageId)
    },
    [chatDetails]
  )

  // Pin or unpin a message via MTProto and refresh local chat details
  const handleTogglePinMessage = useCallback(
    async (message: MessageItem) => {
      if (!chat) return
      const pinned = isMessagePinned(message.id)
      try {
        if (pinned) {
          await window.guidegram.unpinMessage(chat.accountId, chat.id, message.id)
        } else {
          await window.guidegram.pinMessage(chat.accountId, chat.id, message.id, true)
        }
        const details = await window.guidegram.getChatDetails(chat.accountId, chat.id)
        if (details) setChatDetails(details)
        showToast(pinned ? 'Message unpinned' : 'Message pinned')
      } catch (err: any) {
        showToast(
          `Failed to ${pinned ? 'unpin' : 'pin'} message: ${err?.message || err}`
        )
      }
    },
    [chat, isMessagePinned]
  )

  // Lazy download media (photo thumbnail or full media)
  const requestMediaDownload = useCallback(
    async (msg: MessageItem, thumb = true, force = false) => {
      const cacheKey = thumb ? `${msg.id}_thumb` : `${msg.id}`
      if (force) {
        failedMediaKeysRef.current.delete(cacheKey)
        if (!thumb) failedMediaKeysRef.current.delete(`${msg.id}`)
      }
      if (downloadedMedia[cacheKey]) {
        return downloadedMedia[cacheKey]
      }
      if (!thumb && downloadedMedia[msg.id]) {
        return downloadedMedia[msg.id]
      }
      const existingPromise =
        inFlightMediaPromisesRef.current[cacheKey] ||
        (!thumb ? inFlightMediaPromisesRef.current[String(msg.id)] : undefined)
      if (existingPromise) {
        return existingPromise
      }
      if (
        loadingMediaIds[cacheKey] ||
        (!thumb && loadingMediaIds[msg.id]) ||
        failedMediaKeysRef.current.has(cacheKey) ||
        !window.guidegram?.downloadMedia
      ) {
        return downloadedMedia[cacheKey] || (!thumb ? downloadedMedia[msg.id] : null) || null
      }

      setLoadingMediaIds((prev) => ({
        ...prev,
        [cacheKey]: true,
        ...(!thumb ? { [msg.id]: true } : {}),
      }))
      const downloadPromise = (async () => {
        try {
          const targetAccountId = msg.accountId || chat?.accountId
          const targetChatId = msg.chatId || chat?.id
          if (!targetAccountId || !targetChatId) {
            throw new Error('Missing accountId or chatId')
          }
          const dataUrl = await window.guidegram.downloadMedia(
            targetAccountId,
            targetChatId,
            msg.id,
            thumb
          )
          if (dataUrl) {
            setDownloadedMedia((prev) => {
              const next = {
                ...prev,
                [cacheKey]: dataUrl,
                ...(!thumb ? { [msg.id]: dataUrl } : {}),
              }
              const keys = Object.keys(next)
              if (keys.length > 80) {
                const toRemove = keys.slice(0, keys.length - 80)
                for (const k of toRemove) delete (next as Record<string, any>)[k]
              }
              return next
            })
            failedMediaKeysRef.current.delete(cacheKey)
            if (!thumb) failedMediaKeysRef.current.delete(`${msg.id}`)
            return dataUrl
          } else {
            if (thumb) failedMediaKeysRef.current.add(cacheKey)
            if (!thumb) {
              showToast('Failed to load media. Click to retry.', 'error')
            }
          }
        } catch (err: any) {
          if (thumb) failedMediaKeysRef.current.add(cacheKey)
          console.warn(`Failed to download media for ${msg.id}:`, err)
          if (!thumb) {
            showToast(`Failed to load media: ${err?.message || 'Error'}`, 'error')
          }
        } finally {
          delete inFlightMediaPromisesRef.current[cacheKey]
          setLoadingMediaIds((prev) => {
            const next = { ...prev }
            delete next[cacheKey]
            if (!thumb) delete next[msg.id]
            return next
          })
        }
        return null
      })()
      inFlightMediaPromisesRef.current[cacheKey] = downloadPromise
      return downloadPromise
    },
    [chat, downloadedMedia, loadingMediaIds, showToast]
  )

  // Cancel in-flight download of media
  const handleCancelDownload = async (msg: MessageItem) => {
    try {
      await window.guidegram?.cancelDownloadMedia?.(msg.accountId, msg.chatId, msg.id)
      setDownloadProgress((prev) => {
        const next = { ...prev }
        delete next[msg.id]
        return next
      })
      showToast(t('chat.download_cancelled'))
    } catch (e) {
      console.error(e)
    }
  }

  // Save media directly to Guidegram downloads folder
  const handleSaveMedia = async (msg: MessageItem) => {
    try {
      showToast(t('chat.preparing_save'))
      const res = await window.guidegram?.saveMediaToFile?.(
        msg.accountId,
        msg.chatId,
        msg.id,
        msg.mediaFileName
      )
      if (res?.success) {
        const name = res.fileName || msg.mediaFileName || 'file'
        showToast(`Saved to downloads: ${name}`)
      } else if (res?.canceled) {
        // user canceled dialog
      } else {
        showToast(res?.error || t('chat.file_save_error'))
      }
    } catch (err: any) {
      showToast(t('chat.file_download_error', { error: err?.message || 'unknown' }))
    }
  }

  // Audio Playback Controller
  const handlePlayVoice = async (msg: MessageItem) => {
    // If clicking on already playing voice, toggle pause/play
    if (playingVoiceId === msg.id && audioPlayerRef.current) {
      if (audioPlayerRef.current.paused) {
        audioPlayerRef.current.play().catch(() => {})
      } else {
        audioPlayerRef.current.pause()
        setPlayingVoiceId(null)
      }
      return
    }

    // Stop current playing audio if any
    audioLifecycleGuard.stopCurrentVoice()
    audioPlayerRef.current = null

    let audioSrc = downloadedMedia[msg.id] || msg.mediaUrl
    if (!audioSrc && window.guidegram?.downloadMedia) {
      setLoadingMediaIds((prev) => ({ ...prev, [msg.id]: true }))
      try {
        const dl = await window.guidegram.downloadMedia(msg.accountId, msg.chatId, msg.id, false)
        if (dl) {
          audioSrc = dl
          setDownloadedMedia((prev) => {
            const next: Record<string, string> = { ...prev, [msg.id]: dl }
            const keys = Object.keys(next)
            if (keys.length > 60) {
              const toRemove = keys.slice(0, keys.length - 60)
              for (const k of toRemove) delete next[k]
            }
            return next
          })
        }
      } catch (err) {
        console.warn('Failed to load voice audio:', err)
      } finally {
        setLoadingMediaIds((prev) => {
          const next = { ...prev }
          delete next[msg.id]
          return next
        })
      }
    }

    if (!audioSrc) {
      showToast('Could not load voice audio')
      return
    }

    const session = audioLifecycleGuard.playVoice({
      id: msg.id,
      src: audioSrc,
      playbackRate: voicePlaybackSpeed,
      onTimeUpdate: (currentTime) => {
        setVoiceCurrentTime(currentTime)
      },
      onEnded: () => {
        setPlayingVoiceId(null)
        setPlayingVoiceMsg(null)
        setVoiceCurrentTime(0)
        audioPlayerRef.current = null
      },
      onError: () => {
        setPlayingVoiceId(null)
        setPlayingVoiceMsg(null)
        audioPlayerRef.current = null
        showToast('Error playing audio format')
      },
    })

    audioPlayerRef.current = session.audio
    setPlayingVoiceId(msg.id)
    setPlayingVoiceMsg(msg)
    setVoiceCurrentTime(0)
  }

  const handleStopVoice = () => {
    audioLifecycleGuard.stopCurrentVoice()
    audioPlayerRef.current = null
    setPlayingVoiceId(null)
    setPlayingVoiceMsg(null)
    setVoiceCurrentTime(0)
  }

  const handleSeekVoice = (seekSeconds: number) => {
    if (audioPlayerRef.current) {
      audioPlayerRef.current.currentTime = seekSeconds
      setVoiceCurrentTime(seekSeconds)
    }
  }

  const handleToggleVoiceSpeed = (e: React.MouseEvent) => {
    e.stopPropagation()
    const speeds = [1, 1.5, 2]
    const nextIdx = (speeds.indexOf(voicePlaybackSpeed) + 1) % speeds.length
    const nextSpeed = speeds[nextIdx]
    setVoicePlaybackSpeed(nextSpeed)
    if (audioPlayerRef.current) {
      audioPlayerRef.current.playbackRate = nextSpeed
    }
  }

  // 64Gram Keyboard Shortcuts: Alt+F and Alt+C
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (lightboxUrl) {
          setLightboxUrl(null)
          return
        }
        if (isInfoOpen) {
          setIsInfoOpen(false)
          return
        }
        if (isSelectionMode) {
          clearSelection()
          return
        }
        if (isAttachMenuOpen) {
          setIsAttachMenuOpen(false)
          return
        }
        if (replyMessage) {
          setReplyMessage(null)
          return
        }
        clearSelection()
        return
      }

      const activeEl = document.activeElement
      const isInputFocused =
        activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA')

      if ((e.ctrlKey || e.metaKey) && (e.key === 'a' || e.key === 'A') && !isInputFocused) {
        if (filteredMessages.length > 0) {
          e.preventDefault()
          selectAllMessages()
          return
        }
      }

      if (e.altKey && (e.key === 'f' || e.key === 'F')) {
        const firstSelected = selectedMessageIds.size > 0 ? messages.find((m) => selectedMessageIds.has(m.id)) : null
        const target =
          firstSelected ||
          hoveredMessageRef.current ||
          (messages.length > 0 ? messages[messages.length - 1] : null)
        if (!target) return
        e.preventDefault()
        onOpenDirectForward(target)
      } else if (e.altKey && (e.key === 'c' || e.key === 'C')) {
        if (isInputFocused && window.getSelection()?.toString()) return

        const firstSelected = selectedMessageIds.size > 0 ? messages.find((m) => selectedMessageIds.has(m.id)) : null
        const target =
          firstSelected ||
          hoveredMessageRef.current ||
          (messages.length > 0 ? messages[messages.length - 1] : null)
        if (!target) return
        e.preventDefault()

        if (!target.text || !target.text.trim()) {
          showToast(`Message #${target.id} has no text to copy`)
          return
        }

        navigator.clipboard
          .writeText(target.text)
          .then(() => {
            showToast(`Copied text of message #${target.id}`)
          })
          .catch(() => {
            showToast('Failed to copy to clipboard')
          })
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [selectedMessageIds, messages, onOpenDirectForward, lightboxUrl, isInfoOpen, replyMessage, isAttachMenuOpen, isSelectionMode, clearSelection, selectAllMessages, filteredMessages])

  // Attachment picking handlers (Feature 17)
  const handlePickAttachment = async (category: 'media' | 'document' | 'audio') => {
    setIsAttachMenuOpen(false)
    try {
      if (window.guidegram?.openFileDialog) {
        const res = await window.guidegram.openFileDialog({ type: category, allowMultiple: true })
        if (!res.canceled && res.filePaths.length > 0) {
          const newItems: StagedAttachment[] = res.filePaths.map((p) => ({
            path: p,
            name: p.split(/[\\/]/).pop() || 'file',
            type: category,
          }))
          if (category === 'media') {
            setSendMediaModalState({
              items: newItems,
              initialCaption: inputText.trim(),
            })
          } else {
            setStagedAttachments((prev) => [...prev, ...newItems])
            setTimeout(() => textareaRef.current?.focus(), 50)
          }
        }
      } else {
        if (category === 'media') imageInputRef.current?.click()
        else if (category === 'audio') audioInputRef.current?.click()
        else fileInputRef.current?.click()
      }
    } catch (err: any) {
      showToast(`File picker failed: ${err.message}`)
    }
  }

  const handleRemoveStagedAttachment = (index: number) => {
    setStagedAttachments((prev) => prev.filter((_, i) => i !== index))
  }

  const handleSaveEditedImage = (editedPath: string, newName: string) => {
    if (editingAttachment === null) return
    setStagedAttachments((prev) =>
      prev.map((att, i) =>
        i === editingAttachment.index
          ? { ...att, path: editedPath, name: newName }
          : att
      )
    )
    setEditingAttachment(null)
    showToast('Photo edited and updated')
  }

  // Voice message recording handlers (Feature 18)
  const handleStartRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      mediaStreamRef.current = stream

      let mimeType = 'audio/webm;codecs=opus'
      if (MediaRecorder.isTypeSupported('audio/ogg;codecs=opus')) {
        mimeType = 'audio/ogg;codecs=opus'
      } else if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) {
        mimeType = 'audio/webm;codecs=opus'
      }

      const recorder = new MediaRecorder(stream, { mimeType })
      mediaRecorderRef.current = recorder
      recordingChunksRef.current = []

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          recordingChunksRef.current.push(e.data)
        }
      }

      // Live Web Audio visualizer via AudioResourceManager (MM-211)
      visualizerSessionRef.current = AudioResourceManager.createVoiceVisualizer(stream, (sampled) => {
        setRecordingWaveform(sampled)
      })

      recorder.start(100)
      setIsRecordingVoice(true)
      setRecordingDuration(0)

      if (chat?.accountId && chat?.id && window.guidegram?.sendTyping) {
        window.guidegram.sendTyping(chat.accountId, chat.id, 'record_voice').catch(() => {})
      }

      recordingTimerRef.current = setInterval(() => {
        setRecordingDuration((prev) => {
          const next = prev + 1
          if (next % 4 === 0 && chat?.accountId && chat?.id && window.guidegram?.sendTyping) {
            window.guidegram.sendTyping(chat.accountId, chat.id, 'record_voice').catch(() => {})
          }
          return next
        })
      }, 1000)
    } catch (err: any) {
      console.error('Microphone access error:', err)
      showToast('Microphone access denied or audio device not found')
    }
  }

  const handleCancelRecording = () => {
    if (chat?.accountId && chat?.id && window.guidegram?.sendTyping) {
      window.guidegram.sendTyping(chat.accountId, chat.id, 'cancel').catch(() => {})
    }
    if (recordingTimerRef.current) {
      clearInterval(recordingTimerRef.current)
      recordingTimerRef.current = null
    }
    if (visualizerSessionRef.current) {
      visualizerSessionRef.current.stop()
      visualizerSessionRef.current = null
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.onstop = null
      mediaRecorderRef.current.stop()
    }
    if (mediaStreamRef.current) {
      AudioResourceManager.stopMediaStream(mediaStreamRef.current)
      mediaStreamRef.current = null
    }
    recordingChunksRef.current = []
    setIsRecordingVoice(false)
    setRecordingDuration(0)
    showToast('Recording cancelled')
  }

  const handleStopAndSendRecording = () => {
    if (!mediaRecorderRef.current || mediaRecorderRef.current.state === 'inactive') return
    if (recordingDuration < 1) {
      showToast('Voice message too short')
      handleCancelRecording()
      return
    }

    if (recordingTimerRef.current) {
      clearInterval(recordingTimerRef.current)
      recordingTimerRef.current = null
    }
    if (visualizerSessionRef.current) {
      visualizerSessionRef.current.stop()
      visualizerSessionRef.current = null
    }
    setIsUploadingVoice(true)
    if (chat?.accountId && chat?.id && window.guidegram?.sendTyping) {
      window.guidegram.sendTyping(chat.accountId, chat.id, 'upload_voice').catch(() => {})
    }

    const recorder = mediaRecorderRef.current
    const duration = recordingDuration

    recorder.onstop = async () => {
      try {
        const blob = new Blob(recordingChunksRef.current, { type: recorder.mimeType })
        let buffer: ArrayBuffer | Uint8Array = await blob.arrayBuffer()

        // Chromium records Opus inside WebM, but Telegram only keeps voice notes
        // when the upload is OGG/Opus. Repackage without re-encoding.
        if (isWebmBuffer(buffer)) {
          try {
            buffer = remuxWebmOpusToOgg(buffer)
          } catch (remuxError) {
            console.error('Failed to convert WebM recording to OGG/Opus:', remuxError)
          }
        }

        const tempPath = await window.guidegram.saveTempFile({
          buffer,
          filename: `voice_${Date.now()}.ogg`,
        })

        const voiceMonoforumPeerId = isMonoforumChat
          ? (activeMonoforumPeerId || replyMessage?.savedPeerId || undefined)
          : undefined
        if (onSendMedia) {
          await onSendMedia(tempPath, {
            isVoice: true,
            duration,
            replyToMsgId: replyMessage?.id ?? activeTopicId ?? undefined,
            monoforumPeerId: voiceMonoforumPeerId,
          })
        } else if (chat?.accountId && chat?.id && window.guidegram?.sendMedia) {
          await window.guidegram.sendMedia(chat.accountId, chat.id, tempPath, {
            isVoice: true,
            duration,
            replyToMsgId: replyMessage?.id ?? activeTopicId ?? undefined,
            monoforumPeerId: voiceMonoforumPeerId,
          })
        }
        setReplyMessage(null)
        showToast('Voice message sent')
      } catch (err) {
        console.error('Failed to send voice message:', err)
        showToast('Failed to send voice message')
      } finally {
        if (visualizerSessionRef.current) {
          visualizerSessionRef.current.stop()
          visualizerSessionRef.current = null
        }
        if (mediaStreamRef.current) {
          AudioResourceManager.stopMediaStream(mediaStreamRef.current)
          mediaStreamRef.current = null
        }
        setIsUploadingVoice(false)
        setIsRecordingVoice(false)
        setRecordingDuration(0)
        recordingChunksRef.current = []
      }
    }

    recorder.stop()
  }

  // Cleanup voice recording on unmount
  useEffect(() => {
    return () => {
      if (recordingTimerRef.current) clearInterval(recordingTimerRef.current)
      if (visualizerSessionRef.current) {
        visualizerSessionRef.current.stop()
        visualizerSessionRef.current = null
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.onstop = null
        mediaRecorderRef.current.stop()
      }
      if (mediaStreamRef.current) {
        AudioResourceManager.stopMediaStream(mediaStreamRef.current)
        mediaStreamRef.current = null
      }
    }
  }, [])

  const handleSend = async (
    e?: React.FormEvent,
    options?: { silent?: boolean; scheduleDate?: number }
  ) => {
    if (e) e.preventDefault()
    if (isRecordingVoice) return
    setIsSendMenuOpen(false)

    // Enforce slow mode lock
    if (slowModeSecondsLeft > 0) {
      showToast(`Slow mode is active. Please wait ${slowModeSecondsLeft}s before sending.`)
      return
    }

    // Editing an existing message takes precedence over sending
    if (editingMessage) {
      const newText = inputText.trim()
      if (!newText && !editingMessage.mediaType && !editingMessage.mediaUrl) return
      try {
        await onEditMessage?.(editingMessage, newText)
        setEditingMessage(null)
        setInputText('')
        setDismissedComposerUrl(null)
        isInputDirtyRef.current = false
        lastCloudDraftRef.current = ''
        if (chat && window.guidegram?.saveDraft) {
          window.guidegram.saveDraft(chat.accountId, chat.id, '').catch(() => {})
        }
        showToast(editingMessage.mediaType || editingMessage.mediaUrl ? 'Caption updated' : 'Message edited')
      } catch (err: any) {
        console.error('Failed to edit message:', err)
        showToast(`Failed to edit message: ${err?.message || err}`)
      }
      return
    }

    // Handle sending staged attachments (Feature 17)
    if (stagedAttachments.length > 0) {
      const itemsToSend = [...stagedAttachments]
      const caption = inputText.trim()
      const replyId = replyMessage?.id ?? activeTopicId ?? undefined

      setStagedAttachments([])
      setInputText('')
      setReplyMessage(null)
      isInputDirtyRef.current = false
      lastCloudDraftRef.current = ''
      if (chat && window.guidegram?.saveDraft) {
        window.guidegram.saveDraft(chat.accountId, chat.id, '').catch(() => {})
      }

      setUploadProgress({
        isUploading: true,
        percent: 5,
        fileName: itemsToSend[0].name,
      })

      try {
        for (let i = 0; i < itemsToSend.length; i++) {
          const item = itemsToSend[i]
          const fileCaption = i === 0 ? caption : undefined
          setUploadProgress({
            isUploading: true,
            percent: Math.round((i / itemsToSend.length) * 100),
            fileName: itemsToSend.length > 1 ? `[${i + 1}/${itemsToSend.length}] ${item.name}` : item.name,
          })
          if (chat?.accountId && chat?.id && window.guidegram?.sendTyping) {
            const typingAction = item.type === 'media' ? 'upload_photo' : 'upload_document'
            window.guidegram.sendTyping(chat.accountId, chat.id, typingAction).catch(() => {})
          }
          const attachMonoforumPeerId = isMonoforumChat
            ? (activeMonoforumPeerId || replyMessage?.savedPeerId || undefined)
            : undefined
          if (onSendMedia) {
            await onSendMedia(item.path, {
              caption: fileCaption,
              replyToMsgId: replyId,
              monoforumPeerId: attachMonoforumPeerId,
              forceDocument: item.type === 'document',
              silent: options?.silent,
              scheduleDate: options?.scheduleDate,
            })
          } else if (chat?.accountId && chat?.id && window.guidegram?.sendMedia) {
            await window.guidegram.sendMedia(chat.accountId, chat.id, item.path, {
              caption: fileCaption,
              replyToMsgId: replyId,
              monoforumPeerId: attachMonoforumPeerId,
              forceDocument: item.type === 'document',
              silent: options?.silent,
              scheduleDate: options?.scheduleDate,
            })
          }
        }
        if (options?.silent) showToast('Attachment sent without sound')
        else if (options?.scheduleDate) {
          showToast('Attachment scheduled')
          setTimeout(() => refreshScheduledMessages(), 500)
        }
        if (chatDetails?.slowModeSeconds && !chatDetails.isAdmin && !chatDetails.isCreator) {
          setSlowModeSecondsLeft(chatDetails.slowModeSeconds)
        }
      } catch (err: any) {
        console.error('Failed to send attachments:', err)
        showToast(`Failed to send attachment: ${err.message || err}`)
      } finally {
        setUploadProgress({ isUploading: false, percent: 0 })
      }
      return
    }

    // Handle standard text message (Feature 15 & 16)
    if (!inputText.trim()) return
    const targetMonoforumPeerId = isMonoforumChat
      ? (activeMonoforumPeerId || replyMessage?.savedPeerId || undefined)
      : undefined
    if (isMonoforumChat && !targetMonoforumPeerId) {
      showToast(t('monoforum.select_thread_placeholder'))
      return
    }
    const textToSend = inputText.trim()
    const targetReplyId = replyMessage?.id ?? (activeTopicId !== null ? activeTopicId : undefined)

    // Build custom_emoji message entities if any custom emojis are attached
    let finalOptions: any = targetMonoforumPeerId
      ? { ...(options || {}), monoforumPeerId: targetMonoforumPeerId }
      : options
    if (pendingCustomEmojis.length > 0) {
      const entities: MessageEntityItem[] = []
      let searchPos = 0
      for (const p of pendingCustomEmojis) {
        const idx = textToSend.indexOf(p.emoticon, searchPos)
        if (idx !== -1) {
          entities.push({
            type: 'custom_emoji',
            offset: idx,
            length: p.emoticon.length,
            documentId: p.documentId,
          })
          searchPos = idx + p.emoticon.length
        }
      }
      if (entities.length > 0) {
        finalOptions = { ...(options || {}), entities }
      }
    }

    onSendMessage(textToSend, targetReplyId, finalOptions)
    setPendingCustomEmojis([])
    if (options?.silent) {
      showToast('Message sent without sound')
    } else if (options?.scheduleDate) {
      showToast(`Message scheduled for ${new Date(options.scheduleDate).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`)
      setTimeout(() => refreshScheduledMessages(), 500)
    }
    if (chatDetails?.slowModeSeconds && !chatDetails.isAdmin && !chatDetails.isCreator) {
      setSlowModeSecondsLeft(chatDetails.slowModeSeconds)
    }
    setInputText('')
    setPendingCustomEmojis([])
    setReplyMessage(null)
    setDismissedComposerUrl(null)
    isInputDirtyRef.current = false
    lastCloudDraftRef.current = ''
    if (chat && window.guidegram?.saveDraft) {
      window.guidegram.saveDraft(chat.accountId, chat.id, '').catch(() => {})
    }
  }

  // MTProto Native Send Sticker
  const handleSendSticker = async (sticker: StickerItem) => {
    if (!chat?.accountId || !chat?.id) return
    if (!canSendStickers) {
      showToast('Sending stickers is not allowed in this group.')
      return
    }
    if (slowModeSecondsLeft > 0) {
      showToast(`Slow mode is active. Please wait ${slowModeSecondsLeft}s before sending.`)
      return
    }
    try {
      const targetReplyId = replyMessage?.id ?? (activeTopicId !== null ? activeTopicId : undefined)
      await window.guidegram?.sendSticker?.(
        chat.accountId,
        chat.id,
        sticker.id,
        sticker.accessHash,
        sticker.fileReferenceHex,
        targetReplyId
      )
      if (chatDetails?.slowModeSeconds && !chatDetails.isAdmin && !chatDetails.isCreator) {
        setSlowModeSecondsLeft(chatDetails.slowModeSeconds)
      }
      setIsStickerDrawerOpen(false)
      setReplyMessage(null)
      showToast('Sticker sent!')
    } catch (err: any) {
      console.error('Failed to send sticker:', err)
      showToast(`Failed to send sticker: ${err.message || err}`)
    }
  }

  const handleSendGif = async (gif: StickerItem) => {
    if (!chat?.accountId || !chat?.id) return
    if (!canSendMedia) {
      showToast('Sending media is not allowed in this group.')
      return
    }
    if (slowModeSecondsLeft > 0) {
      showToast(`Slow mode is active. Please wait ${slowModeSecondsLeft}s before sending.`)
      return
    }
    try {
      const targetReplyId = replyMessage?.id ?? (activeTopicId !== null ? activeTopicId : undefined)
      await window.guidegram?.sendSavedGif?.(
        chat.accountId,
        chat.id,
        gif.id,
        gif.accessHash,
        gif.fileReferenceHex,
        targetReplyId
      )
      if (chatDetails?.slowModeSeconds && !chatDetails.isAdmin && !chatDetails.isCreator) {
        setSlowModeSecondsLeft(chatDetails.slowModeSeconds)
      }
      setIsStickerDrawerOpen(false)
      setReplyMessage(null)
      showToast('GIF sent!')
    } catch (err: any) {
      console.error('Failed to send GIF:', err)
      showToast(`Failed to send GIF: ${err.message || err}`)
    }
  }

  const handleInsertEmoji = (emoji: string, customEmojiDocId?: string) => {
    const el = textareaRef.current
    if (!el) {
      setInputText((prev) => prev + emoji)
      if (customEmojiDocId) {
        setPendingCustomEmojis((prev) => [
          ...prev,
          { id: `${Date.now()}_${Math.random()}`, documentId: customEmojiDocId, emoticon: emoji },
        ])
      }
      return
    }
    const start = el.selectionStart ?? inputText.length
    const end = el.selectionEnd ?? inputText.length
    const nextText = inputText.slice(0, start) + emoji + inputText.slice(end)
    setInputText(nextText)
    if (customEmojiDocId) {
      setPendingCustomEmojis((prev) => [
        ...prev,
        { id: `${Date.now()}_${Math.random()}`, documentId: customEmojiDocId, emoticon: emoji },
      ])
    }
    setTimeout(() => {
      el.focus()
      const newPos = start + emoji.length
      el.setSelectionRange(newPos, newPos)
    }, 10)
  }

  // Message Reactions Toggle (MTProto messages.sendReaction with reversible rollback)
  const handleToggleReaction = async (msg: MessageItem, emoji: string) => {
    if (!chat?.accountId || !chat?.id) return
    const currentRx = reactionOverrides[msg.id] ?? msg.reactions ?? []
    const existingReaction = currentRx.find((r) => r.emoji === emoji)
    const isAlreadyChosen = !!existingReaction?.chosen
    const emojiToSend = isAlreadyChosen ? '' : emoji

    // Optimistic local state update using TelegramReactionEngine
    const toggleResult = TelegramReactionEngine.getInstance().toggleReaction(currentRx, emoji, {
      id: chat.accountId,
      isAnonymousAdmin: Boolean((chatDetails as any)?.adminRights?.anonymous),
    })

    setReactionOverrides((prev) => ({ ...prev, [msg.id]: toggleResult.nextReactions }))

    try {
      if (window.guidegram?.sendReaction) {
        const success = await window.guidegram.sendReaction(chat.accountId, chat.id, msg.id, emojiToSend)
        if (success === false) {
          throw new Error('Server rejected reaction')
        }
      }
    } catch (err: any) {
      console.warn('Failed to send reaction:', err)
      // Rollback optimistic state to prevent phantom disappearing reactions (tdesktop #27419)
      setReactionOverrides((prev) => ({ ...prev, [msg.id]: toggleResult.previousReactions }))
      showToast(err?.message ? `Failed to react: ${err.message}` : 'Failed to send reaction')
    }
  }

  // MTProto Native Message Translation (messages.translateText)
  const handleTranslateMessage = async (msgId: number) => {
    if (translations[msgId]) {
      setTranslations((prev) => {
        const next = { ...prev }
        delete next[msgId]
        return next
      })
      return
    }
    if (!chat?.accountId || !chat?.id) return
    setTranslatingIds((prev) => ({ ...prev, [msgId]: true }))
    try {
      if (window.guidegram?.translateMessage) {
        const res = await window.guidegram.translateMessage(chat.accountId, chat.id, msgId, 'fa')
        if (res?.text) {
          setTranslations((prev) => ({ ...prev, [msgId]: res.text }))
          showToast('Message translated (Persian)')
        } else {
          showToast('No translation returned')
        }
      }
    } catch (err: any) {
      showToast('Translation error: ' + (err?.message || 'Failed'))
    } finally {
      setTranslatingIds((prev) => ({ ...prev, [msgId]: false }))
    }
  }

  // Handle Send as .txt File (Telegram Desktop v6.7.8)
  const handleSendAsFile = async () => {
    if (!inputText.trim()) return
    const textToSend = inputText
    const replyId = replyMessage?.id ?? activeTopicId ?? undefined
    try {
      showToast('Creating text document...')
      const encoder = new TextEncoder()
      const buf = encoder.encode(textToSend)
      const filename = `message_${Date.now()}.txt`
      let tempPath = ''
      if (window.guidegram?.saveTempFile) {
        tempPath = await window.guidegram.saveTempFile({
          buffer: buf.buffer,
          filename,
        })
      }
      if (tempPath) {
        const fileMonoforumPeerId = isMonoforumChat
          ? (activeMonoforumPeerId || replyMessage?.savedPeerId || undefined)
          : undefined
        if (onSendMedia) {
          await onSendMedia(tempPath, {
            caption: 'Sent as text file',
            replyToMsgId: replyId,
            monoforumPeerId: fileMonoforumPeerId,
            forceDocument: true,
          })
        } else if (chat?.accountId && chat?.id && window.guidegram?.sendMedia) {
          await window.guidegram.sendMedia(chat.accountId, chat.id, tempPath, {
            caption: 'Sent as text file',
            replyToMsgId: replyId,
            monoforumPeerId: fileMonoforumPeerId,
            forceDocument: true,
          })
        }
        setInputText('')
        setReplyMessage(null)
        showToast('Text sent as file')
      } else {
        showToast('Failed to create temporary file')
      }
    } catch (err: any) {
      console.error('Failed to send text as file:', err)
      showToast(`Error sending as file: ${err.message || err}`)
    }
  }

  // Handle Split into Multiple Messages (Telegram Desktop v6.7.8)
  const handleSendSplit = async () => {
    if (!inputText.trim()) return
    const text = inputText
    const maxLen = 4000
    const chunks: string[] = []
    let i = 0
    while (i < text.length) {
      chunks.push(text.slice(i, i + maxLen))
      i += maxLen
    }
    setInputText('')
    const replyId = replyMessage?.id
    setReplyMessage(null)

    showToast(`Sending ${chunks.length} message parts...`)
    for (let c = 0; c < chunks.length; c++) {
      await onSendMessage(chunks[c], c === 0 ? replyId : undefined)
    }
  }

  // AI Smart Text Transformations on Selection (Telegram Desktop contextual formatting)
  const handleFormatAiTransform = (mode: 'professional' | 'typography' | 'summarize' | 'emojify' | 'bulletize') => {
    setIsFormatAiOpen(false)
    if (!formatBar.selectedText || !formatBar.selectedText.trim()) return

    applyTextFormat((selected) => {
      let result = selected
      switch (mode) {
        case 'professional': {
          // Persian colloquial to formal replacements
          result = result
            .replace(/\bمیخوام\b/g, 'می‌خواهم')
            .replace(/\bمیخوای\b/g, 'می‌خواهی')
            .replace(/\bمیخواد\b/g, 'می‌خواهد')
            .replace(/\bمیخوایم\b/g, 'می‌خواهیم')
            .replace(/\bمیخوان\b/g, 'می‌خواهند')
            .replace(/\bنمیدونم\b/g, 'اطلاعی ندارم')
            .replace(/\bمیشه\b/g, 'می‌شود')
            .replace(/\bنمیشه\b/g, 'امکان‌پذیر نیست')
            .replace(/\bباشه\b/g, 'بسیار خوب')
            .replace(/\bاوکی\b/g, 'مورد تأیید است')
            .replace(/\bمرسی|ممنون\b/g, 'سپاسگزارم')
            .replace(/\bدمت گرم\b/g, 'از لطف شما بسیار سپاسگزارم')
            .replace(/\bدستت درد نکنه\b/g, 'از زحمات ارزشمند شما متشکرم')
            .replace(/\bسلام\b/g, 'با سلام و احترام')
            .replace(/\bخوبی\b/g, 'امیدوارم حال شما عالی باشد')
            // English common slang to professional
            .replace(/\bgonna\b/gi, 'going to')
            .replace(/\bwanna\b/gi, 'want to')
            .replace(/\bgotta\b/gi, 'must')
            .replace(/\bhey|yo\b/gi, 'Dear Sir/Madam,')
            .replace(/\bthx|thanks\b/gi, 'Thank you very much')
            .replace(/\bplz|pls\b/gi, 'Please')
            .replace(/\basap\b/gi, 'as soon as possible')
            .replace(/\bi think\b/gi, 'In my professional assessment')
          showToast('Converted selection to professional tone')
          break
        }
        case 'typography': {
          // Fix Persian/Arabic chars, commas, dots, half-spaces
          result = result
            .replace(/ي/g, 'ی')
            .replace(/ك/g, 'ک')
            // Remove multiple spaces
            .replace(/[ \t]+/g, ' ')
            // Punctuation spacing: no space before, one space after
            .replace(/\s+([.,!?;:،؛؟])/g, '$1')
            .replace(/([.,!?;:،؛؟])(?=[^\s.,!?;:،؛؟\n])/g, '$1 ')
            // Common Persian half-spaces (ZWNJ \u200c)
            .replace(/\bمی\s+/g, 'می\u200c')
            .replace(/\bنمی\s+/g, 'نمی\u200c')
            .replace(/\s+تر\b/g, '\u200cتر')
            .replace(/\s+ترین\b/g, '\u200cترین')
            .replace(/\s+ها\b/g, '\u200cها')
            .replace(/\s+های\b/g, '\u200cهای')
            .replace(/\s+هایی\b/g, '\u200cهایی')
          // English: capitalize first letter of sentences
          result = result.replace(/(^\s*\w|[.!?]\s*\w)/g, (c) => c.toUpperCase())
          showToast('Typography & punctuation polished')
          break
        }
        case 'summarize': {
          const sentences = result.split(/([.!?؟\n]+)/).filter((s) => s.trim().length > 0)
          if (sentences.length > 2) {
            result = `📌 خلاصه: ${sentences[0].trim()}... ${sentences[sentences.length - 1].trim()}`
          } else {
            result = `📌 خلاصه: ${result.trim()}`
          }
          showToast('Summarized selection')
          break
        }
        case 'emojify': {
          result = result
            .replace(/\b(سلام|درود)\b/g, '$1 👋')
            .replace(/\b(عالی|خوب|فوق‌العاده|perfect|great|awesome)\b/gi, '$1 ✨')
            .replace(/\b(بله|اوکی|تأیید|موافقم|yes|done|ok)\b/gi, '$1 ✅')
            .replace(/\b(ممنون|تشکر|سپاس|thanks|thank you)\b/gi, '$1 🙏')
            .replace(/\b(مهم|توجه|نکته|important|note)\b/gi, '$1 📌')
            .replace(/\b(سریع|فوری|زود|fast|urgent|quick)\b/gi, '$1 ⚡')
            .replace(/\b(عشق|دوست|love|heart)\b/gi, '$1 ❤️')
            .replace(/\b(هشدار|خطا|warning|error)\b/gi, '$1 ⚠️')
          showToast('Added expressive emojis to selection')
          break
        }
        case 'bulletize': {
          const lines = result.split(/\r?\n/).filter((l) => l.trim().length > 0)
          result = lines.map((l) => (l.trim().startsWith('•') || l.trim().startsWith('-') ? l : `• ${l.trim()}`)).join('\n')
          showToast('Converted selection to bullet list')
          break
        }
      }
      return result
    })
  }

  const handleCopyChatId = async () => {
    if (!chat) return
    await copyTextToClipboard(chat.id)
    setCopiedChatId(true)
    showToast(`Copied Chat ID: ${chat.id}`)
    setTimeout(() => setCopiedChatId(false), 2000)
  }

  const isSameDay = (ts1?: number, ts2?: number) => {
    if (!ts1 || !ts2) return false
    const ms1 = ts1 < 1e11 ? ts1 * 1000 : ts1
    const ms2 = ts2 < 1e11 ? ts2 * 1000 : ts2
    const d1 = new Date(ms1)
    const d2 = new Date(ms2)
    return (
      d1.getFullYear() === d2.getFullYear() &&
      d1.getMonth() === d2.getMonth() &&
      d1.getDate() === d2.getDate()
    )
  }

  const formatDayDivider = (timestamp: number) => {
    const ms = timestamp < 1e11 ? timestamp * 1000 : timestamp
    const date = new Date(ms)
    const now = new Date()
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
    const targetDay = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
    const diffDays = Math.round((today - targetDay) / (1000 * 60 * 60 * 24))

    if (diffDays === 0) {
      return t('date.today') || 'Today'
    }
    if (diffDays === 1) {
      return t('date.yesterday') || 'Yesterday'
    }

    const isCurrentYear = date.getFullYear() === now.getFullYear()
    return date.toLocaleDateString(isFa ? 'fa-IR' : 'en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: isCurrentYear ? undefined : 'numeric',
    })
  }

  const formatMessageTime = (timestamp: number) => {
    const ms = timestamp < 1e11 ? timestamp * 1000 : timestamp
    return new Date(ms).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: showSeconds ? '2-digit' : undefined,
      hour12: false,
    })
  }

  /**
   * Rich text renderer supporting:
   * 1. Telegram DC Entities (bold, italic, code, pre, text_url, etc.)
   * 2. Raw Markdown syntax (**bold**, __italic__, `code`, ```code blocks```, [links](url))
   * 3. Clickable URLs, tg:// deep links, t.me links, @mentions
   * 4. BiDi / RTL text direction
   */
  const renderFormattedText = (text: string, entities?: MessageEntityItem[], msgAccountId?: string) => {
    if (!text) return null
    const effectiveAccountId = msgAccountId || chat?.accountId || ''

    const handleCopyMonospace = async (rawText: string, e: React.MouseEvent) => {
      const selectedText = window.getSelection()?.toString()
      if (selectedText && selectedText.length > 0) return
      e.preventDefault()
      e.stopPropagation()
      const ok = await copyTextToClipboard(rawText)
      if (ok) {
        showToast(t('common.copied') || 'Copied to clipboard')
      }
    }

    // Helper to highlight active search query in plain text
    const highlightQuery = (val: string, keyBase: string): React.ReactNode => {
      if (!searchQuery.trim() || !val) return val
      const escaped = searchQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      const regex = new RegExp(`(${escaped})`, 'gi')
      const segments = val.split(regex)
      if (segments.length <= 1) return val
      return segments.map((seg, sIdx) =>
        seg.toLowerCase() === searchQuery.toLowerCase() ? (
          <mark
            key={`${keyBase}-hl-${sIdx}`}
            className="bg-amber-400/40 text-amber-100 rounded px-0.5 font-bold shadow-sm"
          >
            {seg}
          </mark>
        ) : (
          seg
        )
      )
    }

    // Helper to render basic inline entities inside a sub-range [startRange, endRange]
    const renderBasicInlineRange = (
      startRange: number,
      endRange: number,
      inlineEnts: MessageEntityItem[],
      keyPrefix: string
    ): React.ReactNode[] => {
      const points = new Set<number>([startRange, endRange])
      for (const ent of inlineEnts) {
        if (typeof ent.offset === 'number' && typeof ent.length === 'number') {
          const eStart = Math.max(startRange, Math.min(endRange, ent.offset))
          const eEnd = Math.max(startRange, Math.min(endRange, ent.offset + ent.length))
          if (eStart < endRange && eStart > startRange) points.add(eStart)
          if (eEnd < endRange && eEnd > startRange) points.add(eEnd)
        }
      }

      const sortedPoints = Array.from(points).sort((a, b) => a - b)
      const segments: React.ReactNode[] = []

      for (let i = 0; i < sortedPoints.length - 1; i++) {
        const start = sortedPoints[i]
        const end = sortedPoints[i + 1]
        if (start >= end) continue

        const subText = text.slice(start, end)
        const activeEnts = inlineEnts.filter(
          (e) => e.offset <= start && e.offset + e.length >= end
        )

        let node: React.ReactNode = highlightQuery(subText, `${keyPrefix}-${start}-${end}`)

        const customEmojiEnt = activeEnts.find((e) => e.type === 'custom_emoji' && e.documentId)
        if (customEmojiEnt) {
          node = (
            <CustomEmojiView
              key={`ce-${start}`}
              accountId={effectiveAccountId}
              documentId={customEmojiEnt.documentId!}
              fallback={subText}
            />
          )
        } else {
          for (const ent of activeEnts) {
            const key = `${keyPrefix}-${ent.type}-${start}`
            if (ent.type === 'bold') {
              node = <strong key={key} className="font-bold text-white">{node}</strong>
            } else if (ent.type === 'italic') {
              node = <em key={key} className="italic text-gray-200">{node}</em>
            } else if (ent.type === 'underline') {
              node = <u key={key} className="underline text-gray-200">{node}</u>
            } else if (ent.type === 'strike') {
              node = <span key={key} className="line-through text-gray-400">{node}</span>
            } else if (ent.type === 'spoiler') {
              node = (
                <InteractiveSpoiler key={key} title="Click to reveal spoiler">
                  {node}
                </InteractiveSpoiler>
              )
            } else if (ent.type === 'code') {
              const rawCode = text.slice(ent.offset, ent.offset + ent.length) || subText
              node = (
                <code
                  key={key}
                  onClick={(e) => void handleCopyMonospace(rawCode, e)}
                  title="Click to copy"
                  className="px-1.5 py-0.5 rounded-md bg-black/40 hover:bg-black/60 text-accent-cyan font-mono text-[11px] border border-white/10 hover:border-accent-cyan/40 transition-colors cursor-pointer"
                  dir="ltr"
                >
                  {node}
                </code>
              )
            } else if (ent.type === 'text_url' || ent.type === 'url') {
              const url = ent.url || subText
              node = (
                <a
                  key={key}
                  href={url}
                  data-url={url}
                  onClick={(e) => {
                    e.preventDefault()
                    e.stopPropagation()
                    handleSafeOpenUrl(url)
                  }}
                  className="text-accent-cyan underline hover:text-cyan-300 font-medium cursor-pointer"
                  title={`Open ${url}`}
                >
                  {node}
                </a>
              )
            } else if (ent.type === 'hashtag') {
              node = (
                <span
                  key={key}
                  onClick={(e) => {
                    e.stopPropagation()
                    if (onSelectUserOrChat) onSelectUserOrChat(subText)
                  }}
                  className="text-accent-cyan font-semibold hover:underline cursor-pointer"
                  title={`Hashtag: ${subText}`}
                >
                  {node}
                </span>
              )
            } else if (ent.type === 'mention') {
              const username = subText.replace(/^@/, '')
              const tMeUrl = `https://t.me/${username}`
              node = (
                <button
                  key={key}
                  type="button"
                  data-url={tMeUrl}
                  onClick={(e) => {
                    e.stopPropagation()
                    if (onSelectUserOrChat) onSelectUserOrChat(username)
                    else handleSafeOpenUrl(tMeUrl)
                  }}
                  className="text-accent-cyan font-semibold hover:underline inline cursor-pointer"
                  title={`Open @${username}`}
                >
                  {node}
                </button>
              )
            } else if (ent.type === 'botcommand') {
              node = (
                <button
                  key={key}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    onSendMessage(subText)
                  }}
                  className="text-accent-cyan font-medium hover:underline inline cursor-pointer"
                  title={`Run ${subText}`}
                >
                  {node}
                </button>
              )
            } else if (ent.type === 'email') {
              node = (
                <a
                  key={key}
                  href={`mailto:${subText}`}
                  onClick={(e) => e.stopPropagation()}
                  className="text-accent-cyan underline hover:text-cyan-300 cursor-pointer"
                >
                  {node}
                </a>
              )
            } else if (ent.type === 'phone') {
              node = (
                <a
                  key={key}
                  href={`tel:${subText}`}
                  onClick={(e) => e.stopPropagation()}
                  className="text-accent-cyan underline hover:text-cyan-300 cursor-pointer"
                >
                  {node}
                </a>
              )
            } else if (ent.type === 'bank_card' || ent.type === 'bankcard') {
              node = (
                <span
                  key={key}
                  className="font-mono text-amber-300 bg-amber-500/10 px-1 rounded"
                  dir="ltr"
                >
                  {node}
                </span>
              )
            } else if (ent.type === 'formatteddate') {
              const titleDate = ent.unixTime
                ? new Date(ent.unixTime * 1000).toLocaleString()
                : undefined
              node = (
                <span
                  key={key}
                  title={titleDate}
                  className="underline decoration-dotted decoration-accent-cyan/70 underline-offset-2"
                >
                  {node}
                </span>
              )
            }
          }
        }

        segments.push(<React.Fragment key={`seg-${start}-${end}`}>{node}</React.Fragment>)
      }
      return segments
    }

    // Helper to render inline entities with cohesive, unified Spoiler boundary preservation
    const renderInlineRange = (
      startRange: number,
      endRange: number,
      inlineEnts: MessageEntityItem[],
      keyPrefix: string
    ): React.ReactNode[] => {
      // Find spoiler entities that intersect with [startRange, endRange]
      const spoilerEnts = inlineEnts
        .filter(
          (e) =>
            e.type === 'spoiler' &&
            typeof e.offset === 'number' &&
            typeof e.length === 'number' &&
            e.offset < endRange &&
            e.offset + e.length > startRange
        )
        .sort((a, b) => a.offset - b.offset)

      if (spoilerEnts.length > 0) {
        const nonSpoilerEnts = inlineEnts.filter((e) => e.type !== 'spoiler')
        const result: React.ReactNode[] = []
        let cursor = startRange

        for (let sIdx = 0; sIdx < spoilerEnts.length; sIdx++) {
          const sp = spoilerEnts[sIdx]
          const spStart = Math.max(startRange, Math.min(endRange, sp.offset))
          const spEnd = Math.max(startRange, Math.min(endRange, sp.offset + sp.length))

          if (spStart > cursor) {
            result.push(
              ...renderBasicInlineRange(cursor, spStart, nonSpoilerEnts, `${keyPrefix}-pre-${cursor}`)
            )
          }

          if (spEnd > spStart) {
            const innerNodes = renderBasicInlineRange(
              spStart,
              spEnd,
              nonSpoilerEnts,
              `${keyPrefix}-sp-${spStart}`
            )
            result.push(
              <InteractiveSpoiler key={`${keyPrefix}-spoiler-${spStart}-${spEnd}`}>
                {innerNodes}
              </InteractiveSpoiler>
            )
          }

          cursor = spEnd
        }

        if (cursor < endRange) {
          result.push(
            ...renderBasicInlineRange(cursor, endRange, nonSpoilerEnts, `${keyPrefix}-post-${cursor}`)
          )
        }

        return result
      }

      return renderBasicInlineRange(startRange, endRange, inlineEnts, keyPrefix)
    }

    // 1. If official Telegram entities are present, build rich element tree with unified block containers
    if (entities && entities.length > 0) {
      const textIsRtl = isRTL(text)

      const rawBlockEntities = entities
        .filter(
          (e) =>
            typeof e.offset === 'number' &&
            typeof e.length === 'number' &&
            (e.type === 'blockquote' || e.type === 'expandable_blockquote' || e.type === 'pre')
        )
        .sort((a, b) => a.offset - b.offset)

      // Merge adjacent or contiguous blockquotes into a single unified block
      const blockEntities: typeof rawBlockEntities = []
      for (const ent of rawBlockEntities) {
        if (blockEntities.length > 0) {
          const prev = blockEntities[blockEntities.length - 1]
          const isBothQuotes =
            (prev.type === 'blockquote' || prev.type === 'expandable_blockquote') &&
            (ent.type === 'blockquote' || ent.type === 'expandable_blockquote')
          const gap = text.slice(prev.offset + prev.length, ent.offset)
          if (isBothQuotes && (!gap || gap.trim() === '')) {
            const newEnd = ent.offset + ent.length
            prev.length = newEnd - prev.offset
            if (ent.type === 'expandable_blockquote') {
              prev.type = 'expandable_blockquote'
            }
            continue
          }
        }
        blockEntities.push({ ...ent })
      }

      const inlineEntities = entities.filter(
        (e) => e.type !== 'blockquote' && e.type !== 'expandable_blockquote' && e.type !== 'pre'
      )

      const topBlocks: React.ReactNode[] = []
      let cursor = 0

      for (let bIdx = 0; bIdx < blockEntities.length; bIdx++) {
        const bEnt = blockEntities[bIdx]
        const bStart = Math.max(0, Math.min(text.length, bEnt.offset))
        const bEnd = Math.max(0, Math.min(text.length, bEnt.offset + bEnt.length))
        if (bStart < cursor) continue

        if (bStart > cursor) {
          topBlocks.push(
            <React.Fragment key={`top-norm-${cursor}-${bStart}`}>
              {renderInlineRange(cursor, bStart, inlineEntities, `norm-${cursor}`)}
            </React.Fragment>
          )
        }

        if (bEnd > bStart) {
          if (bEnt.type === 'blockquote' || bEnt.type === 'expandable_blockquote') {
            const blockContent = renderInlineRange(bStart, bEnd, inlineEntities, `bq-${bStart}`)
            const isExpandable = bEnt.type === 'expandable_blockquote' || bEnt.length > 280
            topBlocks.push(
              <TelegramBlockquote
                key={`top-bq-${bStart}-${bEnd}`}
                isRtl={textIsRtl}
                isExpandable={isExpandable}
              >
                {blockContent}
              </TelegramBlockquote>
            )
          } else if (bEnt.type === 'pre') {
            const preContent = text.slice(bStart, bEnd)
            topBlocks.push(
              <pre
                key={`top-pre-${bStart}-${bEnd}`}
                onClick={(e) => void handleCopyMonospace(preContent, e)}
                title="Click to copy"
                className="my-1.5 p-3 rounded-xl bg-black/50 hover:bg-black/65 text-accent-cyan font-mono text-xs overflow-x-auto border border-white/10 hover:border-accent-cyan/40 transition-colors cursor-pointer select-text"
                dir="ltr"
              >
                <code>{preContent}</code>
              </pre>
            )
          }
        }

        cursor = bEnd
      }

      if (cursor < text.length) {
        topBlocks.push(
          <React.Fragment key={`top-norm-${cursor}-${text.length}`}>
            {renderInlineRange(cursor, text.length, inlineEntities, `norm-${cursor}`)}
          </React.Fragment>
        )
      }

      return (
        <div
          dir={textIsRtl ? 'rtl' : 'ltr'}
          className={`message-bubble-text whitespace-pre-wrap leading-relaxed break-words select-text ${
            textIsRtl ? 'text-right font-persian' : 'text-left font-latin'
          }`}
        >
          {topBlocks}
        </div>
      )
    }

    // 2. Fallback: Parse markdown tokens if no entities provided
    const tokenRegex =
      /(```[\s\S]*?```|`[^`\n]+`|\*\*[^*]+\*\*|__[^_]+__|~~[^~]+~~|\|\|[^|]+\|\||\[[^\]]+\]\(https?:\/\/[^\s)]+\)|https?:\/\/[^\s]+|tg:\/\/[^\s]+|\bt\.me\/[a-zA-Z0-9_]+(?:\/[0-9]+)?|@[a-zA-Z0-9_]{3,32}|#[a-zA-Z0-9_\u0600-\u06FF]+)/g

    const renderInlineTokens = (str: string, keyPrefix: string) => {
      const parts = str.split(tokenRegex)

      return parts.map((part, index) => {
        if (!part) return null
        const partKey = `${keyPrefix}-${index}`

        if (part.startsWith('```') && part.endsWith('```')) {
          const content = part.slice(3, -3).replace(/^\n/, '')
          return (
            <pre
              key={partKey}
              onClick={(e) => void handleCopyMonospace(content, e)}
              title="Click to copy"
              className="my-1.5 p-3 rounded-xl bg-black/50 hover:bg-black/65 text-accent-cyan font-mono text-xs overflow-x-auto border border-white/10 hover:border-accent-cyan/40 transition-colors cursor-pointer select-text"
              dir="ltr"
            >
              <code>{content}</code>
            </pre>
          )
        }

        if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
          const inlineCode = part.slice(1, -1)
          return (
            <code
              key={partKey}
              onClick={(e) => void handleCopyMonospace(inlineCode, e)}
              title="Click to copy"
              className="px-1.5 py-0.5 rounded-md bg-black/40 hover:bg-black/60 text-accent-cyan font-mono text-[11px] border border-white/10 hover:border-accent-cyan/40 transition-colors cursor-pointer"
              dir="ltr"
            >
              {inlineCode}
            </code>
          )
        }

        if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
          return (
            <strong key={partKey} className="font-bold text-white">
              {highlightQuery(part.slice(2, -2), partKey)}
            </strong>
          )
        }

        if (part.startsWith('__') && part.endsWith('__') && part.length > 4) {
          return (
            <em key={partKey} className="italic text-gray-200">
              {highlightQuery(part.slice(2, -2), partKey)}
            </em>
          )
        }

        if (part.startsWith('~~') && part.endsWith('~~') && part.length > 4) {
          return (
            <span key={partKey} className="line-through text-gray-400">
              {highlightQuery(part.slice(2, -2), partKey)}
            </span>
          )
        }

        if (part.startsWith('||') && part.endsWith('||') && part.length > 4) {
          const inner = part.slice(2, -2)
          return (
            <InteractiveSpoiler key={partKey} title="Click to reveal spoiler">
              {renderInlineTokens(inner, `${partKey}-sp`)}
            </InteractiveSpoiler>
          )
        }

        const mdLinkMatch = part.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/)
        if (mdLinkMatch) {
          const [, title, url] = mdLinkMatch
          return (
            <a
              key={partKey}
              href={url}
              data-url={url}
              onClick={(e) => {
                e.preventDefault()
                e.stopPropagation()
                handleSafeOpenUrl(url)
              }}
              className="text-accent-cyan underline hover:text-cyan-300 transition-colors font-medium cursor-pointer"
              title={`Open ${url}`}
            >
              {title}
            </a>
          )
        }

        if (part.startsWith('#')) {
          return (
            <span
              key={partKey}
              onClick={(e) => {
                e.stopPropagation()
                if (onSelectUserOrChat) onSelectUserOrChat(part)
              }}
              className="text-accent-cyan font-semibold hover:underline cursor-pointer"
              title={`Hashtag: ${part}`}
            >
              {part}
            </span>
          )
        }

        let cleanPart = part
        let trailingPunct = ''
        if (
          cleanPart.startsWith('http://') ||
          cleanPart.startsWith('https://') ||
          cleanPart.startsWith('tg://')
        ) {
          const match = cleanPart.match(/([.,!?;:)>\]]+)$/)
          if (match) {
            trailingPunct = match[1]
            cleanPart = cleanPart.slice(0, -trailingPunct.length)
          }
        }

        if (cleanPart.startsWith('tg://')) {
          return (
            <React.Fragment key={partKey}>
              <button
                type="button"
                data-url={cleanPart}
                onClick={(e) => {
                  e.stopPropagation()
                  handleSafeOpenUrl(cleanPart)
                }}
                className="text-primary-300 font-mono hover:underline inline-flex items-center gap-0.5 cursor-pointer bg-white/5 px-1 rounded"
                title={`Telegram Deep Link: ${cleanPart}`}
              >
                {cleanPart}
              </button>
              {trailingPunct}
            </React.Fragment>
          )
        }

        // Private channel link: t.me/c/1234567890/123
        const tMePrivateMatch = cleanPart.match(/^(?:https?:\/\/)?t\.me\/c\/([0-9]+)(?:\/([0-9]+))?$/)
        if (tMePrivateMatch) {
          const channelBareId = tMePrivateMatch[1]
          const targetMsgId = tMePrivateMatch[2]
          const targetUrl = cleanPart.startsWith('http') ? cleanPart : `https://${cleanPart}`
          return (
            <React.Fragment key={partKey}>
              <button
                type="button"
                data-url={targetUrl}
                onClick={(e) => {
                  e.stopPropagation()
                  handleSafeOpenUrl(targetUrl)
                }}
                className="text-accent-cyan underline hover:text-cyan-300 transition-colors font-medium inline cursor-pointer"
                title={`Open Channel ${channelBareId}${targetMsgId ? ` message #${targetMsgId}` : ''}`}
              >
                {cleanPart}
              </button>
              {trailingPunct}
            </React.Fragment>
          )
        }

        const tMeMatch = cleanPart.match(/^(?:https?:\/\/)?t\.me\/([a-zA-Z0-9_]{3,32})(?:\/([0-9]+))?$/)
        if (tMeMatch) {
          const username = tMeMatch[1]
          const targetMsgId = tMeMatch[2]
          const targetUrl = cleanPart.startsWith('http') ? cleanPart : `https://${cleanPart}`
          return (
            <React.Fragment key={partKey}>
              <button
                type="button"
                data-url={targetUrl}
                onClick={(e) => {
                  e.stopPropagation()
                  handleSafeOpenUrl(targetUrl)
                }}
                className="text-accent-cyan underline hover:text-cyan-300 transition-colors font-medium inline cursor-pointer"
                title={`Open @${username}${targetMsgId ? ` message #${targetMsgId}` : ''}`}
              >
                {cleanPart}
              </button>
              {trailingPunct}
            </React.Fragment>
          )
        }

        if (cleanPart.startsWith('http://') || cleanPart.startsWith('https://')) {
          return (
            <React.Fragment key={partKey}>
              <a
                href={cleanPart}
                data-url={cleanPart}
                onClick={(e) => {
                  e.preventDefault()
                  e.stopPropagation()
                  handleSafeOpenUrl(cleanPart)
                }}
                className="text-accent-cyan underline hover:text-cyan-300 transition-colors break-all inline cursor-pointer"
                title={`Open ${cleanPart}`}
              >
                {cleanPart}
              </a>
              {trailingPunct}
            </React.Fragment>
          )
        }

        if (cleanPart.startsWith('@')) {
          const username = cleanPart.slice(1)
          const targetUrl = `https://t.me/${username}`
          return (
            <button
              key={partKey}
              type="button"
              data-url={targetUrl}
              onClick={(e) => {
                e.stopPropagation()
                if (onSelectUserOrChat) {
                  onSelectUserOrChat(username)
                } else {
                  handleSafeOpenUrl(targetUrl)
                }
              }}
              className="text-accent-cyan font-semibold hover:underline inline cursor-pointer"
              title={`Open @${username}`}
            >
              {cleanPart}
            </button>
          )
        }

        return <span key={partKey}>{highlightQuery(part, partKey)}</span>
      })
    }

    const lines = text.split('\n')
    const groupedParagraphs: { isQuote: boolean; lines: string[] }[] = []
    let currentGroup: { isQuote: boolean; lines: string[] } | null = null

    for (const line of lines) {
      const isQuoteLine = line.trimStart().startsWith('>')
      if (!currentGroup || currentGroup.isQuote !== isQuoteLine) {
        currentGroup = { isQuote: isQuoteLine, lines: [line] }
        groupedParagraphs.push(currentGroup)
      } else {
        currentGroup.lines.push(line)
      }
    }

    return (
      <div className="message-bubble-text space-y-1 select-text">
        {groupedParagraphs.map((grp, gIdx) => {
          if (grp.isQuote) {
            const quoteContent = grp.lines.map((l) => l.replace(/^\s*>\s?/, '')).join('\n')
            const quoteIsRtl = isRTL(quoteContent)
            return (
              <TelegramBlockquote key={`gq-${gIdx}`} isRtl={quoteIsRtl}>
                {renderInlineTokens(quoteContent, `q-${gIdx}`)}
              </TelegramBlockquote>
            )
          }

          return grp.lines.map((para, pIdx) => {
            if (!para) return <div key={`p-${gIdx}-${pIdx}`} className="h-2" />
            const paraDir = detectTextDirection(para)
            const paraIsRtl = paraDir === 'rtl'
            return (
              <div
                key={`p-${gIdx}-${pIdx}`}
                dir={paraDir}
                className={`leading-relaxed break-words ${
                  paraDir === 'rtl' ? 'text-right font-persian' : paraDir === 'ltr' ? 'text-left font-latin' : ''
                }`}
              >
                {renderInlineTokens(para, `p-${gIdx}-${pIdx}`)}
              </div>
            )
          })
        })}
      </div>
    )
  }

  // Render media cards (Photo, Video, Document, Voice, Web Preview)
  const renderMediaCard = (msg: MessageItem) => {
    // 0. Telegram Desktop Grouped Media Album (0px delta layout parity)
    if (msg.groupedId) {
      const album = groupedAlbums.get(msg.groupedId)
      if (album && album.length > 1) {
        if (album[0].id === msg.id) {
          return (
            <GroupedMediaAlbum
              messages={album}
              containerWidth={380}
              downloadedMedia={downloadedMedia}
              onOpenViewer={(m, url) => handleOpenMediaViewer(m, url)}
              onRequestDownload={(m) => requestMediaDownload(m, false, true)}
              onContextMenu={(e, itemMsg) => {
                setContextMenu({
                  x: e.clientX,
                  y: e.clientY,
                  message: itemMsg,
                })
              }}
            />
          )
        } else {
          return null
        }
      }
    }

    const mediaUrl = downloadedMedia[msg.id] || msg.mediaUrl

    // 1. Photo Card
    // 1. Sticker (Transparent, bubbleless image)
    if (msg.isSticker || msg.mediaType === 'sticker') {
      return (
        <div className="my-1 max-w-[200px] max-h-[200px] flex items-center justify-center">
          {mediaUrl ? (
            <img
              src={mediaUrl}
              alt="Telegram Sticker"
              className="w-44 h-44 object-contain transition-transform duration-150 hover:scale-105 select-none"
            />
          ) : (
            <div
              onClick={() => requestMediaDownload(msg, false)}
              className="relative w-36 h-36 rounded-2xl bg-white/5 border border-white/10 flex flex-col items-center justify-center text-gray-400 gap-2 cursor-pointer hover:bg-white/10 transition-colors overflow-hidden group"
            >
              {msg.strippedThumb && (
                <img
                  src={msg.strippedThumb}
                  alt="Sticker preview"
                  className="absolute inset-0 w-full h-full object-contain filter blur-[6px] opacity-60 scale-95"
                />
              )}
              <div className="relative z-10 flex flex-col items-center gap-1.5">
                {loadingMediaIds[msg.id] ? (
                  <div className="w-6 h-6 border-2 border-primary-500 border-t-transparent rounded-full animate-spin" />
                ) : (
                  <Download className="w-6 h-6 text-primary-400 group-hover:scale-110 transition-transform" />
                )}
                <span className="text-[10px] font-medium text-white/90 bg-black/40 px-2 py-0.5 rounded-full backdrop-blur-xs">
                  {loadingMediaIds[msg.id] ? 'Loading sticker...' : 'Load sticker'}
                </span>
              </div>
            </div>
          )}
        </div>
      )
    }

    // 2. Poll or Quiz Card
    if (msg.mediaType === 'poll' || msg.poll) {
      return (
        <div className="my-1">
          <PollWidget
            message={msg}
            accountId={chat?.accountId || msg.accountId}
            chatId={chat?.id || msg.chatId}
            onVoteSuccess={() => {
              if (chat) {
                window.guidegram?.getMessages(chat.accountId, chat.id, 20).then((msgs) => {
                  if (msgs && onMergeHistoricalMessages) {
                    onMergeHistoricalMessages(msgs)
                  }
                }).catch(() => {})
              }
            }}
          />
        </div>
      )
    }

    // 2.5 Paid Media Card (Telegram Stars)
    if (msg.mediaType === 'dice') {
      const emoticon = msg.mediaMeta?.emoticon || '🎲'
      const val = msg.mediaMeta?.value
      return (
        <div className="my-1.5 inline-flex items-center gap-3 px-3.5 py-2.5 rounded-2xl bg-black/25 border border-white/10 select-none">
          <span className="text-4xl leading-none">{emoticon}</span>
          {val != null && (
            <div className="flex flex-col">
              <span className="text-[10px] uppercase tracking-wider text-gray-400 font-semibold">Result</span>
              <span className="text-base font-bold text-white font-mono">#{val}</span>
            </div>
          )}
        </div>
      )
    }

    if (msg.mediaType === 'geo' || msg.mediaType === 'venue') {
      const lat = msg.mediaMeta?.lat
      const lng = msg.mediaMeta?.lng
      const title = msg.mediaMeta?.title || 'Shared Location'
      const address = msg.mediaMeta?.address
      const mapsUrl = lat != null && lng != null ? `https://maps.google.com/?q=${lat},${lng}` : undefined
      return (
        <div
          onClick={() => mapsUrl && handleSafeOpenUrl(mapsUrl)}
          className={`my-1.5 p-3 rounded-2xl bg-black/25 border border-white/10 max-w-xs flex items-start gap-2.5 ${mapsUrl ? 'cursor-pointer hover:bg-black/35 transition-colors' : ''}`}
        >
          <div className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
            <MapPin className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-white truncate">{title}</div>
            {address && <div className="text-[11px] text-gray-300 line-clamp-2 mt-0.5">{address}</div>}
            {lat != null && lng != null && (
              <div className="text-[10px] text-gray-400 font-mono mt-1">
                {Number(lat).toFixed(5)}, {Number(lng).toFixed(5)}
              </div>
            )}
          </div>
        </div>
      )
    }

    if (msg.mediaType === 'contact') {
      const fullName = `${msg.mediaMeta?.firstName || ''} ${msg.mediaMeta?.lastName || ''}`.trim() || 'Contact'
      const phone = msg.mediaMeta?.phoneNumber || ''
      return (
        <div className="my-1.5 p-3 rounded-2xl bg-black/25 border border-white/10 max-w-xs flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-primary-500/20 text-primary-300 flex items-center justify-center shrink-0">
            <User className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-white truncate">{fullName}</div>
            {phone && <div className="text-[11px] text-accent-cyan font-mono mt-0.5" dir="ltr">{phone}</div>}
          </div>
        </div>
      )
    }

    if (msg.mediaType === 'invoice') {
      const title = msg.mediaMeta?.title || 'Invoice'
      const desc = msg.mediaMeta?.description
      const amount = msg.mediaMeta?.totalAmount
      const currency = msg.mediaMeta?.currency || ''
      return (
        <div className="my-1.5 p-3.5 rounded-2xl bg-gradient-to-br from-emerald-500/10 to-primary-500/10 border border-emerald-400/25 max-w-sm">
          <div className="flex items-center justify-between gap-2 mb-1">
            <span className="text-xs font-bold text-white">{title}</span>
            {amount != null && (
              <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300">
                {amount} {currency}
              </span>
            )}
          </div>
          {desc && <p className="text-[11px] text-gray-300 leading-relaxed">{desc}</p>}
        </div>
      )
    }

    if (msg.mediaType === 'game') {
      return (
        <div className="my-1.5 p-3.5 rounded-2xl bg-gradient-to-br from-purple-500/15 to-primary-500/10 border border-purple-400/25 max-w-sm">
          <div className="text-xs font-bold text-white flex items-center gap-1.5">
            <span>🎮</span>
            <span>{msg.mediaMeta?.title || 'Game'}</span>
          </div>
          {msg.mediaMeta?.description && (
            <p className="text-[11px] text-gray-300 mt-1 leading-relaxed">{msg.mediaMeta.description}</p>
          )}
        </div>
      )
    }

    if (msg.mediaType === 'giveaway') {
      return (
        <div className="my-1.5 p-3.5 rounded-2xl bg-gradient-to-br from-amber-500/15 to-rose-500/10 border border-amber-400/30 max-w-sm">
          <div className="text-xs font-bold text-amber-200 flex items-center gap-1.5">
            <span>🎁</span>
            <span>
              Giveaway{msg.mediaMeta?.quantity ? ` • ${msg.mediaMeta.quantity}x` : ''}
              {msg.mediaMeta?.months ? ` (${msg.mediaMeta.months}m)` : ''}
              {msg.mediaMeta?.stars ? ` (${msg.mediaMeta.stars} ⭐️)` : ''}
            </span>
          </div>
          {msg.mediaMeta?.prizeDescription && (
            <p className="text-[11px] text-gray-200 mt-1">{msg.mediaMeta.prizeDescription}</p>
          )}
        </div>
      )
    }

    if (msg.mediaType === 'story') {
      return (
        <div className="my-1.5 px-3 py-2 rounded-xl bg-black/25 border border-white/10 text-xs text-gray-200 inline-flex items-center gap-2">
          <span>📖</span>
          <span>Story #{msg.mediaMeta?.id || ''}</span>
        </div>
      )
    }

    if (msg.mediaType === 'paid_media') {
      const stars = msg.paidMediaStars || 1
      const count = msg.paidMediaCount || 1
      return (
        <div className="my-1.5 p-3.5 rounded-2xl bg-gradient-to-br from-amber-500/10 via-dark-800 to-amber-600/10 border border-amber-500/30 max-w-sm select-none shadow-lg">
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center shadow-glow">
                <Star className="w-4 h-4 fill-current" />
              </div>
              <div>
                <div className="text-xs font-bold text-white flex items-center gap-1.5">
                  <span>{t('paid_media.title')}</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-mono">
                    {count} {t('paid_media.items')}
                  </span>
                </div>
                <div className="text-[10px] text-gray-400">{t('paid_media.locked')}</div>
              </div>
            </div>
            <Lock className="w-4 h-4 text-amber-400/80" />
          </div>

          <button
            type="button"
            onClick={() => setPaidReactionModalState({ isOpen: true, messageId: msg.id })}
            className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-dark-950 font-bold text-xs shadow-glow transition-all flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Star className="w-3.5 h-3.5 fill-current" />
            <span>{t('paid_media.unlock_for')} {stars} ⭐️</span>
          </button>
        </div>
      )
    }

    if (msg.mediaType === 'photo') {
      const isChannel = !!chat?.isChannel
      const isGroup = !!chat?.isGroup
      const isPrivate = !isChannel && !isGroup

      // Check auto-download policy
      const shouldAutoDownloadPhoto = (() => {
        const cfg: AutoDownloadConfig = autoDownload || {
          enabled: true,
          photosInPrivate: true,
          photosInGroups: true,
          photosInChannels: false,
          videosInPrivate: false,
          videosInGroups: false,
          videosInChannels: false,
          filesInPrivate: false,
          filesInGroups: false,
          filesInChannels: false,
          maxPhotoSizeMB: 5,
          maxVideoSizeMB: 10,
          maxFileSizeMB: 5,
        }
        if (cfg.enabled === false) return false

        // Check active network profile if available (Phase 71 Telegram Parity)
        if (cfg.networkProfiles) {
          const profileKey = cfg.activeNetworkProfile || cfg.networkProfiles.activeProfile || 'wifi'
          const profile = cfg.networkProfiles[profileKey]
          if (profile) {
            if (!profile.photos) return false
            if (isChannel && !profile.peers.channels) return false
            if (isGroup && !profile.peers.groups) return false
            if (isPrivate && !profile.peers.privateChats) return false
            if (msg.mediaFileSize && profile.maxPhotoSizeMB > 0 && msg.mediaFileSize > profile.maxPhotoSizeMB * 1024 * 1024) {
              return false
            }
            return true
          }
        }

        if (msg.mediaFileSize && cfg.maxPhotoSizeMB > 0 && msg.mediaFileSize > cfg.maxPhotoSizeMB * 1024 * 1024) {
          return false
        }
        if (isChannel) return !!cfg.photosInChannels
        if (isGroup) return !!cfg.photosInGroups
        if (isPrivate) return !!cfg.photosInPrivate
        return false
      })()

      // Trigger lazy download safely outside render cycle, deduplicated per message ID
      if (!mediaUrl && shouldAutoDownloadPhoto && !autoDownloadedIdsRef.current.has(msg.id)) {
        autoDownloadedIdsRef.current.add(msg.id)
        setTimeout(() => {
          requestMediaDownload(msg, false)
        }, 50)
      }

      const { style: photoBoxStyle } = computeMediaBoxDimensions(
        msg.mediaWidth,
        msg.mediaHeight,
        msg.strippedThumb,
        380,
        380,
        0.6,
        2.0
      )

      return (
        <div
          onClick={() => {
            if (mediaUrl) {
              handleOpenMediaViewer(msg, mediaUrl)
            } else {
              requestMediaDownload(msg, false, true)
            }
          }}
          style={photoBoxStyle}
          className="relative mb-2 rounded-2xl overflow-hidden border border-white/10 bg-dark-900/50 shadow-md group/photo cursor-pointer select-none transition-all duration-150 hover:border-white/20"
        >
          {/* Base Blurred Preview (matches full media dimensions exactly, eliminating layout shift) */}
          {msg.strippedThumb && (
            <img
              src={msg.strippedThumb}
              alt=""
              aria-hidden="true"
              onError={(e) => {
                ;(e.currentTarget as HTMLElement).style.display = 'none'
              }}
              className={`absolute inset-0 w-full h-full object-cover filter blur-[10px] scale-110 pointer-events-none transition-opacity duration-300 ${
                mediaUrl ? 'opacity-0' : 'opacity-100'
              }`}
            />
          )}

          {/* Full Media Image (fades in cleanly over placeholder) */}
          {mediaUrl && (
            <img
              src={mediaUrl}
              alt="Telegram Photo"
              className="absolute inset-0 w-full h-full object-cover rounded-2xl transition-transform duration-200 group-hover/photo:scale-[1.01]"
            />
          )}

          {/* Fullscreen Viewer Zoom Icon (when loaded) */}
          {mediaUrl && (
            <div className="absolute inset-0 bg-black/20 opacity-0 group-hover/photo:opacity-100 transition-opacity flex items-center justify-center rounded-2xl pointer-events-none">
              <span className="p-2 bg-dark-900/80 backdrop-blur-md rounded-xl text-white shadow-md">
                <Maximize2 className="w-4 h-4" />
              </span>
            </div>
          )}

          {/* Download Overlay (when not loaded) */}
          {!mediaUrl && (
            <div className="absolute inset-0 bg-black/35 group-hover/photo:bg-black/45 transition-colors flex flex-col items-center justify-center gap-2">
              {loadingMediaIds[msg.id] ? (
                <div className="w-10 h-10 rounded-full bg-black/60 backdrop-blur-md border border-white/20 flex items-center justify-center">
                  <div className="w-5 h-5 border-2 border-primary-400 border-t-transparent rounded-full animate-spin" />
                </div>
              ) : (
                <div className="w-10 h-10 rounded-full bg-black/60 backdrop-blur-md border border-white/20 text-white flex items-center justify-center shadow-lg group-hover/photo:scale-105 transition-transform">
                  <Download className="w-5 h-5" />
                </div>
              )}
              {msg.mediaFileSize ? (
                <span className="text-[10px] font-medium text-white/90 bg-black/50 px-2.5 py-0.5 rounded-full backdrop-blur-sm">
                  {loadingMediaIds[msg.id] ? 'Loading...' : formatFileSize(msg.mediaFileSize)}
                </span>
              ) : (
                <span className="text-[11px] font-medium text-white/90">
                  {loadingMediaIds[msg.id]
                    ? 'Loading image...'
                    : failedMediaKeysRef.current.has(String(msg.id))
                    ? 'Click to retry'
                    : 'Click to load image'}
                </span>
              )}
            </div>
          )}
        </div>
      )
    }

    // 2. Video Card (Modern Telegram Parity & Premium UI)
    if (msg.mediaType === 'video') {
      const fullVideoUrl =
        downloadedMedia[`${msg.id}`] ||
        (msg.mediaFilePath ? `guidegram-media://local/${encodeURIComponent(msg.mediaFilePath)}` : null)
      const highResThumb = downloadedMedia[`${msg.id}_thumb`]
      const thumbUrl = highResThumb || msg.mediaUrl || msg.strippedThumb
      const isThisVideoPlaying = activeVideoId === msg.id

      // Respect auto-download policy for video thumbnails & full video auto-download
      const isChannel = !!chat?.isChannel
      const isGroup = !!chat?.isGroup
      const isPrivate = !isChannel && !isGroup
      const activeProfileKey = autoDownload?.activeNetworkProfile || autoDownload?.networkProfiles?.activeProfile || 'wifi'
      const activeProfile = autoDownload?.networkProfiles?.[activeProfileKey]
      const peerAllowsThumb = activeProfile
        ? ((isChannel && activeProfile.peers.channels) || (isGroup && activeProfile.peers.groups) || (isPrivate && activeProfile.peers.privateChats))
        : (isChannel ? !!autoDownload?.photosInChannels : isGroup ? !!autoDownload?.photosInGroups : autoDownload?.photosInPrivate !== false)
      const shouldAutoDownloadThumb = autoDownload?.enabled !== false && (!activeProfile || activeProfile.photos) && peerAllowsThumb
      const shouldAutoDownloadVideo = (() => {
        if (!autoDownload || autoDownload.enabled === false) return false
        const maxVideoBytes = (activeProfile?.maxVideoSizeMB ?? autoDownload.maxVideoSizeMB ?? 10) * 1024 * 1024
        if (msg.mediaFileSize && maxVideoBytes > 0 && msg.mediaFileSize > maxVideoBytes) return false
        if (activeProfile) {
          if (!activeProfile.videos) return false
          if (isChannel && !activeProfile.peers.channels) return false
          if (isGroup && !activeProfile.peers.groups) return false
          if (isPrivate && !activeProfile.peers.privateChats) return false
          return true
        }
        if (isChannel) return !!autoDownload.videosInChannels
        if (isGroup) return !!autoDownload.videosInGroups
        if (isPrivate) return !!autoDownload.videosInPrivate
        return false
      })()

      // Automatically trigger background download of high-resolution video thumbnail only when auto-download permits
      if (!highResThumb && shouldAutoDownloadThumb && !autoDownloadedIdsRef.current.has(`${msg.id}_thumb`)) {
        autoDownloadedIdsRef.current.add(`${msg.id}_thumb`)
        setTimeout(() => {
          requestMediaDownload(msg, true)
        }, 50)
      }
      if (!fullVideoUrl && shouldAutoDownloadVideo && !autoDownloadedIdsRef.current.has(msg.id)) {
        autoDownloadedIdsRef.current.add(msg.id)
        setTimeout(() => {
          requestMediaDownload(msg, false)
        }, 100)
      }

      // If active video is playing and we have the video URL
      if (isThisVideoPlaying && fullVideoUrl) {
        return (
          <div className="mb-2 w-full max-w-[420px]">
            <VideoPlayer
              src={fullVideoUrl}
              poster={thumbUrl}
              fileName={msg.mediaFileName}
              duration={msg.mediaDuration}
              onClose={() => setActiveVideoId(null)}
              onShowToast={showToast}
              onDownload={() => handleSaveMedia(msg)}
            />
          </div>
        )
      }

      const isLoadingVideo = loadingMediaIds[`${msg.id}`]
      const currentDl = downloadProgress[msg.id]
      const isDownloading = currentDl && currentDl.progress >= 0 && currentDl.progress < 100

      // Compute natural Telegram aspect ratio constraints with stripped thumbnail fallback
      const { clampedAspect, style: videoBoxStyle } = computeMediaBoxDimensions(
        msg.mediaWidth,
        msg.mediaHeight,
        msg.strippedThumb,
        420,
        380,
        0.6,
        2.0
      )

      return (
        <div
          onClick={async () => {
            if (isDownloading) return
            if (fullVideoUrl) {
              setActiveVideoId(msg.id)
            } else {
              showToast(t('chat.buffering_video'))
              const videoDataUrl = await requestMediaDownload(msg, false, true)
              if (videoDataUrl) {
                setActiveVideoId(msg.id)
              } else {
                showToast(t('chat.video_stream_error'), 'error')
              }
            }
          }}
          style={videoBoxStyle}
          className={`relative mb-2 w-full ${
            !clampedAspect ? 'max-w-[420px] aspect-video min-h-[190px] max-h-[360px]' : ''
          } rounded-2xl overflow-hidden bg-dark-950/80 border border-white/10 shadow-lg group/video cursor-pointer select-none transition-all duration-200 hover:border-white/20`}
        >
          {/* Video Poster Thumbnail */}
          {thumbUrl ? (
            <img
              src={thumbUrl}
              alt={msg.mediaFileName || 'Video'}
              onError={(e) => {
                ;(e.currentTarget as HTMLElement).style.display = 'none'
              }}
              className={`w-full h-full object-cover transition-transform duration-500 ease-out group-hover/video:scale-105 ${
                !highResThumb && thumbUrl === msg.strippedThumb ? 'filter blur-[4px] scale-105' : ''
              }`}
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-dark-900 via-dark-850 to-dark-900 flex items-center justify-center">
              <Play className="w-12 h-12 text-white/15" />
            </div>
          )}

          {/* Cinematic Vignette Overlay for Top Badge and Bottom Contrast */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/10 to-black/45 pointer-events-none transition-opacity duration-200 group-hover/video:from-black/75 group-hover/video:to-black/55" />

          {/* Telegram-Parity Top-Left Frosted Pill Badge (Duration & File Size) */}
          <div className="absolute top-2.5 start-2.5 z-20 flex items-center gap-2 px-2.5 py-1 rounded-xl bg-black/60 hover:bg-black/75 backdrop-blur-md border border-white/15 text-white shadow-md pointer-events-none transition-all">
            <div className="shrink-0 text-white/90">
              {fullVideoUrl ? (
                <Play className="w-3.5 h-3.5 fill-white text-white" />
              ) : (
                <Download className="w-3.5 h-3.5 text-white/90" />
              )}
            </div>
            <div className="flex flex-col text-left leading-none gap-0.5">
              <span className="text-[11px] font-mono font-bold text-white tracking-tight">
                {msg.mediaDuration ? formatDuration(msg.mediaDuration) : '00:00'}
              </span>
              {msg.mediaFileSize && (
                <span className="text-[9px] font-mono text-white/75">
                  {formatFileSize(msg.mediaFileSize)}
                </span>
              )}
            </div>
          </div>

          {/* Floating Quick Action: Save to Disk (Top-End on Hover) */}
          <div className="absolute top-2.5 end-2.5 z-20 flex items-center gap-1.5 opacity-0 group-hover/video:opacity-100 transition-opacity duration-200">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                handleSaveMedia(msg)
              }}
              title={t('chat.download_video')}
              className="p-2 rounded-xl bg-black/60 hover:bg-black/85 text-white/90 hover:text-white backdrop-blur-md border border-white/15 transition-all shadow-md cursor-pointer hover:scale-105 active:scale-95"
            >
              <Download className="w-4 h-4" />
            </button>
          </div>

          {/* Center Play Button or Download Progress Ring (Telegram Style) */}
          <div className="absolute inset-0 flex items-center justify-center z-15 pointer-events-none">
            {isDownloading ? (
              <div
                className="relative pointer-events-auto flex flex-col items-center gap-2"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="relative w-14 h-14 rounded-full bg-black/70 backdrop-blur-md border border-white/20 flex items-center justify-center shadow-2xl group/dl">
                  <svg className="absolute inset-0 w-full h-full -rotate-90">
                    <circle
                      cx="28"
                      cy="28"
                      r="22"
                      className="stroke-white/20"
                      strokeWidth="3"
                      fill="none"
                    />
                    <circle
                      cx="28"
                      cy="28"
                      r="22"
                      className="stroke-primary-400 transition-all duration-150"
                      strokeWidth="3"
                      fill="none"
                      strokeDasharray={2 * Math.PI * 22}
                      strokeDashoffset={2 * Math.PI * 22 * (1 - currentDl.progress / 100)}
                      strokeLinecap="round"
                    />
                  </svg>
                  <button
                    type="button"
                    onClick={() => handleCancelDownload(msg)}
                    title={t('chat.stop_download')}
                    className="z-10 p-1 text-white hover:text-red-400 transition-colors cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <div className="px-2.5 py-0.5 rounded-full bg-black/75 backdrop-blur-md text-[10px] font-mono text-white/90 border border-white/15 shadow-md whitespace-nowrap">
                  {Math.round(Number.isFinite(currentDl.progress) ? currentDl.progress : 0)}% • {formatFileSize(currentDl.bytesReceived)} / {formatFileSize((currentDl.totalBytes && Number.isFinite(currentDl.totalBytes) ? currentDl.totalBytes : 0) || msg.mediaFileSize || 0)}
                </div>
              </div>
            ) : (
              <div className="w-14 h-14 rounded-full bg-black/50 hover:bg-black/70 active:scale-95 text-white flex items-center justify-center backdrop-blur-md border border-white/25 shadow-2xl transition-all duration-200 group-hover/video:scale-110">
                {isLoadingVideo ? (
                  <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <Play className="w-6 h-6 fill-white text-white ml-0.5" />
                )}
              </div>
            )}
          </div>
        </div>
      )
    }

    // 3. Audio / Music Track Card (Telegram Parity)
    const isAudioFile = msg.mediaType === 'audio' || (msg.mediaType === 'document' && /\.(mp3|m4a|wav|flac|ogg|aac|opus)$/i.test(msg.mediaFileName || ''))
    if (isAudioFile) {
      const isPlaying = playingVoiceId === msg.id
      const isLoading = Boolean(loadingMediaIds[msg.id])
      const isDownloaded = Boolean(mediaUrl)
      const duration = msg.mediaDuration || 0
      const currentPos = isPlaying ? voiceCurrentTime : 0
      const trackTitle = msg.mediaTitle || msg.mediaFileName?.replace(/\.[^/.]+$/, '') || 'Audio Track'
      const trackPerformer = msg.mediaPerformer || msg.senderName || 'Music'
      const thumbSrc = msg.mediaThumbnailUrl || msg.strippedThumb || null

      return (
        <div className="mb-2 rounded-2xl overflow-hidden max-w-sm border border-white/10 bg-dark-850/90 p-3 shadow-md">
          <div className="flex items-center gap-3">
            {/* Circular Album Thumbnail with Play/Pause button */}
            <div className="relative w-12 h-12 rounded-full shrink-0 overflow-hidden bg-primary-600/30 border border-white/15 flex items-center justify-center group/album shadow-inner">
              {thumbSrc ? (
                <img
                  src={thumbSrc}
                  alt=""
                  className="w-full h-full object-cover select-none"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-tr from-primary-700 to-accent-cyan/40 flex items-center justify-center">
                  <Music className="w-5 h-5 text-accent-cyan" />
                </div>
              )}

              {/* Play / Pause overlay */}
              <button
                type="button"
                onClick={() => handlePlayVoice(msg)}
                title={isPlaying ? 'Pause' : 'Play Music'}
                className="absolute inset-0 bg-black/40 hover:bg-black/60 flex items-center justify-center text-white transition-all cursor-pointer backdrop-blur-[1px]"
              >
                {isLoading ? (
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : isPlaying ? (
                  <Pause className="w-5 h-5 fill-current" />
                ) : (
                  <Play className="w-5 h-5 fill-current ml-0.5" />
                )}
              </button>
            </div>

            {/* Title, Performer & Scrubber */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-1 mb-0.5">
                <span className="text-xs font-bold text-gray-100 truncate select-text" title={trackTitle}>
                  {trackTitle}
                </span>
                <span className="text-[10px] text-gray-400 font-mono shrink-0 ml-1">
                  {isPlaying ? formatDuration(Math.round(currentPos)) : (duration > 0 ? formatDuration(duration) : formatFileSize(msg.mediaFileSize))}
                </span>
              </div>

              <div className="text-[11px] text-gray-400 truncate mb-1.5 select-text" title={trackPerformer}>
                {trackPerformer}
              </div>

              {/* Interactive Scrubber */}
              <div
                onClick={(e) => {
                  e.stopPropagation()
                  const rect = e.currentTarget.getBoundingClientRect()
                  const clickX = Math.max(0, Math.min(rect.width, e.clientX - rect.left))
                  const ratio = rect.width > 0 ? clickX / rect.width : 0
                  const newTime = ratio * duration
                  if (isPlaying && audioPlayerRef.current) {
                    audioPlayerRef.current.currentTime = newTime
                    setVoiceCurrentTime(newTime)
                  } else {
                    handlePlayVoice(msg).then(() => {
                      if (audioPlayerRef.current) {
                        audioPlayerRef.current.currentTime = newTime
                        setVoiceCurrentTime(newTime)
                      }
                    })
                  }
                }}
                className="relative w-full h-1.5 bg-white/10 hover:h-2 rounded-full cursor-pointer overflow-hidden transition-all group/scrubber"
              >
                <div
                  style={{
                    width: `${duration > 0 ? Math.min(100, (currentPos / duration) * 100) : 0}%`,
                  }}
                  className="h-full bg-gradient-to-r from-primary-400 to-accent-cyan rounded-full transition-all"
                />
              </div>
            </div>

            {/* Download / Save Button */}
            <button
              type="button"
              onClick={async (e) => {
                e.stopPropagation()
                if (isDownloaded) {
                  await handleSaveMedia(msg)
                } else {
                  await requestMediaDownload(msg, false, true)
                }
              }}
              title={isDownloaded ? 'Save File to Computer' : 'Download Audio'}
              className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-gray-300 hover:text-white transition-colors cursor-pointer shrink-0"
            >
              {isLoading ? (
                <div className="w-4 h-4 border-2 border-primary-400 border-t-transparent rounded-full animate-spin" />
              ) : isDownloaded ? (
                <Check className="w-4 h-4 text-emerald-400" />
              ) : (
                <Download className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>
      )
    }

    // 4. Document / File Card
    if (msg.mediaType === 'document') {
      const isDownloaded = Boolean(mediaUrl)
      const isLoading = Boolean(loadingMediaIds[msg.id])

      return (
        <div className="mb-2 rounded-2xl overflow-hidden max-w-sm border border-white/10 bg-dark-850/80 p-3">
          <div className="flex items-center gap-3">
            <div
              className={`flex items-center gap-3 flex-1 min-w-0 ${isDownloaded ? 'cursor-pointer group/doc' : ''}`}
              onClick={async () => {
                if (isDownloaded) {
                  const targetAccountId = msg.accountId || chat?.accountId
                  const targetChatId = msg.chatId || chat?.id
                  if (targetAccountId && targetChatId) {
                    const res = await window.guidegram?.openMediaFile?.(targetAccountId, targetChatId, msg.id)
                    if (!res?.success) {
                      showToast(res?.error || t('chat.file_open_error') || 'Failed to open file')
                    }
                  }
                }
              }}
              title={isDownloaded ? (t('chat.open_file') || 'Click to open file') : undefined}
            >
              <div className="w-10 h-10 rounded-xl bg-accent-cyan/20 text-accent-cyan flex items-center justify-center shrink-0 group-hover/doc:bg-accent-cyan/30 transition-colors">
                <FileText className="w-5 h-5" />
              </div>

              <div className="flex-1 min-w-0">
                <div className="text-xs font-semibold text-gray-200 truncate group-hover/doc:text-accent-cyan transition-colors" title={msg.mediaFileName}>
                  {msg.mediaFileName || 'Attached File'}
                </div>
                <div className="text-[10px] text-gray-400">
                  {formatFileSize(msg.mediaFileSize)}
                </div>
              </div>
            </div>

            {isDownloaded && (
              <button
                type="button"
                onClick={async (e) => {
                  e.stopPropagation()
                  const targetAccountId = msg.accountId || chat?.accountId
                  const targetChatId = msg.chatId || chat?.id
                  if (targetAccountId && targetChatId) {
                    showToast(t('chat.locating_file') || 'Locating file...')
                    const res = await window.guidegram?.showMediaInFolder?.(targetAccountId, targetChatId, msg.id)
                    if (res?.success) {
                      showToast(t('chat.opened_in_folder') || 'Opened folder in File Explorer')
                    } else {
                      showToast(res?.error || t('chat.file_not_found') || 'File not found on disk')
                    }
                  }
                }}
                title={t('chat.show_in_folder') || 'Show in Folder'}
                className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-accent-cyan hover:text-white transition-colors cursor-pointer"
              >
                <Folder className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={async (e) => {
                e.stopPropagation()
                if (isDownloaded) {
                  await handleSaveMedia(msg)
                } else {
                  await requestMediaDownload(msg, false, true)
                }
              }}
              title={isDownloaded ? (t('chat.save_file_as') || 'Save File As...') : 'Download File'}
              className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-gray-300 hover:text-white transition-colors cursor-pointer"
            >
              {isLoading ? (
                <div className="w-4 h-4 border-2 border-primary-400 border-t-transparent rounded-full animate-spin" />
              ) : isDownloaded ? (
                <Check className="w-4 h-4 text-emerald-400" />
              ) : (
                <Download className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>
      )
    }

    // 4. Voice / Audio Card with Waveform & Speed Switcher
    if (msg.isVoice || msg.mediaType === 'voice') {
      const isPlaying = playingVoiceId === msg.id
      const isLoading = loadingMediaIds[msg.id]
      const duration = msg.mediaDuration || 0
      const currentPos = isPlaying ? voiceCurrentTime : 0
      const progressRatio = duration > 0 ? Math.min(1, currentPos / duration) : 0

      // Normalize waveform bars (up to 32 bars)
      const rawWaveform = msg.voiceWaveform || [40, 70, 30, 90, 60, 45, 80, 55, 35, 65, 85, 40, 60, 30, 80, 50]
      const bars = rawWaveform.slice(0, 36)

      return (
        <div className="mb-2 rounded-2xl overflow-hidden max-w-sm border border-white/10 bg-dark-850/90 p-3 shadow-sm">
          <div className="flex items-center gap-3">
            {/* Play / Pause button */}
            <button
              type="button"
              onClick={() => handlePlayVoice(msg)}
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

            {/* Waveform and scrubber */}
            <div className="flex-1 min-w-0">
              {/* Interactive waveform with seeking */}
              <div
                onClick={(e) => {
                  e.stopPropagation()
                  const rect = e.currentTarget.getBoundingClientRect()
                  const clickX = Math.max(0, Math.min(rect.width, e.clientX - rect.left))
                  const seekRatio = rect.width > 0 ? clickX / rect.width : 0
                  const newTime = seekRatio * duration
                  if (isPlaying && audioPlayerRef.current) {
                    audioPlayerRef.current.currentTime = newTime
                    setVoiceCurrentTime(newTime)
                  } else {
                    handlePlayVoice(msg).then(() => {
                      if (audioPlayerRef.current) {
                        audioPlayerRef.current.currentTime = newTime
                        setVoiceCurrentTime(newTime)
                      }
                    })
                  }
                }}
                title={t('voice.seek') || 'Click to seek'}
                className="relative flex items-center gap-0.5 h-6 cursor-pointer py-1 group/waveform select-none"
              >
                {/* Continuous Elastic Progress Glow Track */}
                <div
                  className="absolute bottom-0 left-0 h-[2px] rounded-full bg-accent-emerald/40 waveform-track-elastic pointer-events-none"
                  style={{ width: `${progressRatio * 100}%` }}
                />

                {bars.map((val, i) => {
                  const barProgress = i / bars.length
                  const isPassed = barProgress <= progressRatio
                  const maxVal = Math.max(...bars, 31)
                  const heightPercent = Math.max(18, Math.min(100, Math.round((val / maxVal) * 100)))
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
                    ? `${formatDuration(Math.round(voiceCurrentTime))} / ${formatDuration(duration)}`
                    : `Voice • ${formatDuration(duration)}`}
                </span>

                <div className="flex items-center gap-1.5">
                  {/* 1x / 1.5x / 2x Speed Controller */}
                  <button
                    type="button"
                    onClick={handleToggleVoiceSpeed}
                    title="Toggle playback speed"
                    className="px-1.5 py-0.5 rounded bg-white/10 hover:bg-white/20 text-gray-300 hover:text-white font-mono text-[9px] transition-colors cursor-pointer"
                  >
                    {voicePlaybackSpeed}x
                  </button>

                  {/* Speech-to-Text Voice Transcription Button */}
                  <button
                    type="button"
                    onClick={() => handleTranscribeAudio(msg.id)}
                    title={transcriptions[msg.id]?.text ? 'Hide transcription' : 'Transcribe voice to text (Speech-to-Text)'}
                    className={`px-1.5 py-0.5 rounded font-medium text-[9px] transition-colors flex items-center gap-1 cursor-pointer ${
                      transcriptions[msg.id]?.text
                        ? 'bg-accent-cyan/25 text-accent-cyan border border-accent-cyan/40'
                        : transcribingIds[msg.id]
                        ? 'bg-accent-cyan/15 text-accent-cyan animate-pulse'
                        : 'bg-white/10 hover:bg-white/20 text-gray-300 hover:text-white'
                    }`}
                  >
                    {transcribingIds[msg.id] ? (
                      <Loader2 className="w-2.5 h-2.5 animate-spin inline" />
                    ) : (
                      <Languages className="w-2.5 h-2.5 inline" />
                    )}
                    <span>{transcribingIds[msg.id] ? 'Transcribing...' : 'A➔文'}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Transcribed Text Bubble */}
          {transcriptions[msg.id]?.text && (
            <div className="mt-2.5 pt-2 border-t border-white/5 text-xs text-gray-200 leading-relaxed font-sans animate-in fade-in duration-150">
              <div className="flex items-center justify-between text-[10px] text-accent-cyan font-semibold mb-1">
                <span className="flex items-center gap-1">
                  <Languages className="w-3 h-3" />
                  <span>Transcription</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    copyTextToClipboard(transcriptions[msg.id].text)
                    showToast('Transcription copied!')
                  }}
                  className="hover:underline text-gray-400 hover:text-white cursor-pointer"
                >
                  Copy
                </button>
              </div>
              <p className="select-text whitespace-pre-wrap">{transcriptions[msg.id].text}</p>
            </div>
          )}
          {transcriptions[msg.id]?.error && (
            <div className="mt-2 text-[10px] text-accent-rose opacity-80">
              {transcriptions[msg.id].error}
            </div>
          )}
        </div>
      )
    }

    return null
  }

  if (!chat) {
    return (
      <div className="flex-1 min-w-0 bg-dark-900 flex flex-col items-center justify-center text-gray-500 gap-3 select-none">
        <div className="w-16 h-16 rounded-3xl bg-dark-800/80 border border-white/5 flex items-center justify-center text-gray-400 shadow-glow">
          <Forward className="w-8 h-8" />
        </div>
        <div className="text-sm font-semibold text-gray-300">Select a conversation to start chatting</div>
        <div className="text-xs text-gray-600">
          Guidegram • Multi-Account • Fast Direct Forward (Alt+F)
        </div>
      </div>
    )
  }

  const isChannel = chat.isChannel
  const isGroup = chat.isGroup
  const isBot = chat.isBot

  return (
    <div
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={(e) => handleDrop(e)}
      className="relative flex-1 min-w-0 bg-dark-900 flex flex-col h-full overflow-hidden titlebar-no-drag"
    >
      {/* Feature 20: Agency-Grade Drag & Drop Overlay with Dual Zones */}
      {isDraggingOver && (
        <div className="absolute inset-0 z-50 bg-dark-950/80 backdrop-blur-xl flex flex-col p-6 animate-in fade-in zoom-in-95 duration-200">
          <div className="flex-1 border-2 border-dashed border-accent-cyan/60 rounded-3xl p-6 flex flex-col items-center justify-center relative shadow-[0_0_60px_rgba(6,182,212,0.15)] pointer-events-none">
            {/* Center Pulse Icon */}
            <div className="w-20 h-20 rounded-3xl bg-accent-cyan/15 text-accent-cyan flex items-center justify-center mb-4 shadow-[0_0_30px_rgba(6,182,212,0.3)] ring-1 ring-accent-cyan/30">
              <FileUp className="w-10 h-10 animate-bounce" />
            </div>

            <h3 className="text-lg font-bold text-white mb-1">
              Drop files to send to <span className="text-accent-cyan">{chat.title}</span>
            </h3>
            <p className="text-xs text-gray-400 text-center max-w-sm mb-6">
              Images, videos, and documents will be added to attachments with automatic media detection.
            </p>

            {/* Dual Target Drop Zones (Telegram Desktop Parity) */}
            <div className="grid grid-cols-2 gap-4 w-full max-w-lg pointer-events-auto">
              <div
                onDragOver={(e) => {
                  e.preventDefault()
                  e.stopPropagation()
                }}
                onDrop={(e) => handleDrop(e, 'media')}
                className="p-4 rounded-2xl bg-dark-850/80 hover:bg-accent-cyan/10 border border-white/10 hover:border-accent-cyan/50 transition-all flex flex-col items-center justify-center text-center cursor-pointer group"
              >
                <Image className="w-6 h-6 text-primary-400 group-hover:scale-110 transition-transform mb-2" />
                <span className="text-xs font-semibold text-gray-200 group-hover:text-white">Quick Media</span>
                <span className="text-[10px] text-gray-400 mt-0.5">Photos & Videos with preview</span>
              </div>

              <div
                onDragOver={(e) => {
                  e.preventDefault()
                  e.stopPropagation()
                }}
                onDrop={(e) => handleDrop(e, 'document')}
                className="p-4 rounded-2xl bg-dark-850/80 hover:bg-accent-emerald/10 border border-white/10 hover:border-accent-emerald/50 transition-all flex flex-col items-center justify-center text-center cursor-pointer group"
              >
                <FileText className="w-6 h-6 text-accent-emerald group-hover:scale-110 transition-transform mb-2" />
                <span className="text-xs font-semibold text-gray-200 group-hover:text-white">Without Compression</span>
                <span className="text-[10px] text-gray-400 mt-0.5">Original documents & files</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          className={`absolute top-16 right-6 z-50 px-4 py-2.5 rounded-2xl bg-dark-800/95 border text-xs font-semibold text-white shadow-glow flex items-center gap-2 animate-in fade-in slide-in-from-top-2 duration-150 backdrop-blur-md ${
            toast.variant === 'error' ? 'border-red-500/40' : 'border-primary-500/30'
          }`}
        >
          {toast.variant === 'error' ? (
            <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
          ) : (
            <Check className="w-4 h-4 text-accent-emerald shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {/* 1. Chat Header with Generous Spacing & Clickable Channel Info */}
      <div className="h-16 shrink-0 gg-header-glass px-3 sm:px-4 flex items-center justify-between z-20">
        {/* Left: Mobile Back Button & Clickable Header Profile Button */}
        <div className="flex items-center gap-1.5 min-w-0">
          {onBack && (
            <motion.button
              whileTap={{ scale: 0.92 }}
              type="button"
              onClick={onBack}
              title="Back to conversation list"
              className="p-2 -ml-1 mr-1 rounded-xl text-gray-300 hover:text-white bg-white/5 hover:bg-white/10 active:bg-white/15 transition-colors cursor-pointer shrink-0"
            >
              <ChevronLeft className="w-5 h-5" />
            </motion.button>
          )}

          <div
            onClick={handleOpenInfo}
            title="Click to view channel/chat details"
            className="flex items-center gap-3 hover:bg-white/5 p-1.5 -ml-1.5 rounded-2xl transition-colors cursor-pointer group max-w-lg chat-header-fluid min-w-0"
          >
          <motion.div
            key={`header-avatar-${chat.id}`}
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ type: 'spring', stiffness: 500, damping: 28 }}
          >
            <Avatar
              accountId={chat.accountId}
              peerId={chat.id}
              title={isSavedChat ? (t('app.saved_messages') || 'Saved Messages') : chat.title}
              initials={isSavedChat ? '🔖' : chat.avatarInitials}
              avatarUrl={isSavedChat ? undefined : chat.avatarUrl}
              size="md"
              isSavedMessages={isSavedChat}
              isChannel={chat.isChannel}
              isForum={Boolean(chatDetails?.isForum ?? chat?.isForum)}
              className="ring-2 ring-transparent group-hover:ring-primary-500/50 transition-all"
            />
          </motion.div>

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={`header-meta-${chat.id}`}
              initial={{ opacity: 0, y: 3 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -3 }}
              transition={{ type: 'spring', stiffness: 450, damping: 30, mass: 0.6 }}
              className="min-w-0"
            >
              <div className="flex items-center gap-1.5">
                <span
                  dir={isRTL(isSavedChat ? (t('app.saved_messages') || 'Saved Messages') : chat.title) ? 'rtl' : 'ltr'}
                  className="text-xs font-bold text-gray-100 group-hover:text-primary-300 transition-colors truncate"
                >
                  {isSavedChat ? (t('app.saved_messages') || 'Saved Messages') : chat.title}
                </span>
                {(chat.isSecretChat || chatDetails?.isSecretChat) && (
                  <span
                    title="End-to-End Encrypted Secret Chat"
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-accent-emerald/15 border border-accent-emerald/30 text-accent-emerald text-[10px] font-semibold tracking-wide"
                  >
                    <Lock className="w-2.5 h-2.5" />
                    <span>E2EE</span>
                  </span>
                )}
                {(chatDetails?.customEmojiStatusId || chat.customEmojiStatusId) ? (
                  <CustomEmojiView
                    accountId={chat.accountId}
                    documentId={chatDetails?.customEmojiStatusId || chat.customEmojiStatusId!}
                    fallback="⭐"
                    className="inline-block w-4 h-4 align-middle shrink-0"
                  />
                ) : (chatDetails?.isPremium || chat.isPremium) ? (
                  <Sparkles className="w-3.5 h-3.5 text-accent-cyan fill-accent-cyan shrink-0" />
                ) : null}
                <ChevronRight className="w-3.5 h-3.5 text-gray-500 group-hover:text-primary-400 group-hover:translate-x-0.5 transition-all shrink-0" />
              </div>

              <div className="text-[11px] text-gray-400 truncate">
                {isSavedChat ? (
                  <span className="text-gray-400 font-normal">
                    {isFa ? 'فضای ابری اختصاصی و یادداشت‌ها' : 'Cloud storage & notes'}
                  </span>
                ) : typingUsers.length > 0 ? (
                  <span className="text-accent-cyan flex items-center gap-1.5">
                    <span className="flex items-end gap-0.5 shrink-0">
                      <span className="w-1 h-1 rounded-full bg-accent-cyan typing-pulse-dot" />
                      <span className="w-1 h-1 rounded-full bg-accent-cyan typing-pulse-dot [animation-delay:180ms]" />
                      <span className="w-1 h-1 rounded-full bg-accent-cyan typing-pulse-dot [animation-delay:360ms]" />
                    </span>
                    <span className="truncate">
                      {typingUsers.length === 1
                        ? `${typingUsers[0].name} ${typingStatusLabel(typingUsers[0].status)}`
                        : typingUsers.length === 2
                        ? `${typingUsers[0].name} and ${typingUsers[1].name} are typing…`
                        : 'Several people are typing…'}
                    </span>
                  </span>
                ) : (chat.isSecretChat || chatDetails?.isSecretChat) ? (
                  <span className="text-accent-emerald flex items-center gap-1 font-medium">
                    <Lock className="w-2.5 h-2.5 inline" />
                    <span>Secret Chat (End-to-End Encrypted)</span>
                  </span>
                ) : isChannel ? (
                  'Broadcast Channel'
                ) : isGroup ? (
                  'Group Chat'
                ) : isBot ? (
                  'Bot'
                ) : (() => {
                  const presence = formatUserStatus(
                    chatDetails?.userStatus || chat?.userStatus,
                    t,
                    { isBot, isGroup, isChannel }
                  )
                  return presence.isOnline ? (
                    <span className="flex items-center gap-1.5 text-emerald-400 font-medium">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 online-badge-pulse" />
                      <span>{presence.text}</span>
                    </span>
                  ) : (
                    <span className="text-gray-400 font-normal">
                      {presence.text}
                    </span>
                  )
                })()}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

        {/* Quick Action Tools — Grouped Toolbar + Frosted Overflow Menu */}
        <div
          role="toolbar"
          aria-label="Chat actions"
          className="flex items-center gap-2 shrink-0"
        >
          {/* Secret Chat Key Fingerprint & TTL Button */}
          {(chat.isSecretChat || chatDetails?.isSecretChat) && (
            <ModernTooltip content="E2EE Key Fingerprint & Self-Destruct Timer">
              <button
                type="button"
                onClick={() => setIsSecretFingerprintOpen(true)}
                aria-label="View End-to-End Encryption Key Fingerprint"
                className="gg-pill-btn bg-accent-emerald/15 hover:bg-accent-emerald/25 text-accent-emerald border-accent-emerald/30 text-xs font-semibold"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>{chat.secretChatVisualEmojis ? chat.secretChatVisualEmojis.join(' ') : 'E2EE Key'}</span>
              </button>
            </ModernTooltip>
          )}

          {/* Auto-Delete History TTL Button */}
          {chat && (
            <ModernTooltip
              content={
                chatDetails?.historyTtlPeriod || chat.historyTtlPeriod
                  ? `Auto-Delete active: ${Math.round((chatDetails?.historyTtlPeriod || chat.historyTtlPeriod!) / 86400)}d`
                  : 'Configure Auto-Delete Timer (TTL)'
              }
            >
              <button
                type="button"
                onClick={() => setIsAutoDeleteModalOpen(true)}
                aria-label="Configure Auto-Delete Timer"
                className={`gg-pill-btn text-xs font-semibold ${
                  chatDetails?.historyTtlPeriod || chat.historyTtlPeriod
                    ? '!bg-accent-cyan/15 hover:!bg-accent-cyan/25 text-accent-cyan !border-accent-cyan/35 shadow-[0_0_14px_-4px_rgba(6,182,212,0.45)]'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>
                  {chatDetails?.historyTtlPeriod || chat.historyTtlPeriod
                    ? `${Math.round((chatDetails?.historyTtlPeriod || chat.historyTtlPeriod!) / 86400)}d`
                    : 'TTL'}
                </span>
              </button>
            </ModernTooltip>
          )}

          {/* Chat ID Badge with 1-Click Copy */}
          {showChatId && (
            <ModernTooltip content={copiedChatId ? 'Copied!' : 'Click to copy numeric Chat ID'}>
              <button
                type="button"
                onClick={handleCopyChatId}
                aria-label="Copy numeric Chat ID"
                className="gg-pill-btn text-gray-300 hover:text-white text-xs font-mono"
              >
                <Hash className="w-3.5 h-3.5 text-primary-400" />
                <span>ID: {chat.id}</span>
                {copiedChatId ? (
                  <Check className="w-3 h-3 text-accent-emerald" />
                ) : (
                  <Copy className="w-3 h-3 text-gray-500" />
                )}
              </button>
            </ModernTooltip>
          )}

          {/* Ghost Mode Quick Toggle */}
          <ModernTooltip content={ghostMode ? 'Ghost Mode Active (No read receipt sent)' : 'Enable Ghost Mode'}>
            <button
              type="button"
              aria-pressed={ghostMode}
              onClick={onToggleGhostMode}
              aria-label="Toggle Ghost Mode"
              className={`gg-pill-btn text-xs font-medium ${
                ghostMode
                  ? '!bg-accent-violet/20 text-accent-violet !border-accent-violet/40 shadow-[0_0_14px_-4px_rgba(139,92,246,0.45)]'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              <EyeOff className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Ghost: {ghostMode ? 'ON' : 'OFF'}</span>
            </button>
          </ModernTooltip>

          {/* Bot Mini App Trigger */}
          {chat.isBot && (
            <ModernTooltip content={t('miniapp.launch')}>
              <motion.button
                type="button"
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.95 }}
                transition={{ type: 'spring', stiffness: 500, damping: 25 }}
                onClick={() => handleLaunchMiniApp()}
                disabled={isLaunchingMiniApp}
                aria-label={t('miniapp.launch')}
                className="px-3 py-1.5 rounded-full bg-gradient-to-r from-primary-600/35 to-accent-emerald/25 hover:from-primary-500/45 hover:to-accent-emerald/35 text-primary-200 border border-primary-400/40 shadow-[0_0_18px_-4px_rgba(32,179,145,0.45)] transition-all flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
              >
                <Bot className={`w-4 h-4 text-primary-300 ${isLaunchingMiniApp ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">{t('miniapp.launch')}</span>
              </motion.button>
            </ModernTooltip>
          )}

          {/* Purge Local Deleted Messages in this Chat Button */}
          {localDeletedCount > 0 && (
            <ModernTooltip
              content={
                isFa
                  ? `پاکسازی ${localDeletedCount} پیام دیلیت‌شده از حافظه این چت`
                  : `Purge ${localDeletedCount} deleted message${localDeletedCount > 1 ? 's' : ''} from local vault`
              }
            >
              <button
                type="button"
                onClick={handlePurgeChatDeleted}
                aria-label="Purge deleted messages from local vault"
                className="gg-pill-btn !bg-rose-500/15 hover:!bg-rose-500/25 text-rose-400 !border-rose-500/30 group"
              >
                <Trash2 className="w-3.5 h-3.5 text-rose-400 group-hover:scale-110 transition-transform shrink-0" />
                <span className="text-[11px] font-bold font-mono text-rose-300">
                  {localDeletedCount}
                </span>
              </button>
            </ModernTooltip>
          )}

          {/* Unified Primary Actions Cluster */}
          <div role="group" aria-label="Primary conversation tools" className="gg-toolbar-cluster">
            {/* Voice Chat / Live Stream Trigger */}
            {(chat.isGroup || chat.isChannel) &&
              (chatDetails?.hasGroupCall ||
                isCallJoined ||
                chatDetails?.canManageCalls ||
                chatDetails?.isCreator ||
                chatDetails?.isAdmin) && (
              <ModernTooltip content={chatDetails?.isBroadcast ? t('group_call.live_stream') : t('group_call.title')}>
                <button
                  type="button"
                  onClick={() => setIsGroupCallModalOpen(true)}
                  aria-label={chatDetails?.isBroadcast ? t('group_call.live_stream') : t('group_call.title')}
                  className={`gg-icon-btn ${
                    (chatDetails?.hasGroupCall && (chatDetails.groupCallParticipantsCount ?? 0) > 0) || isCallJoined
                      ? '!bg-emerald-500/20 text-emerald-300 !border-emerald-500/40 shadow-glow-emerald'
                      : 'hover:text-emerald-400'
                  }`}
                >
                  <Radio className={`w-4 h-4 ${(chatDetails?.hasGroupCall && (chatDetails.groupCallParticipantsCount ?? 0) > 0) || isCallJoined ? 'text-emerald-400 animate-pulse' : ''}`} />
                </button>
              </ModernTooltip>
            )}

            {/* Linked Discussion Group Navigator */}
            {(chatDetails?.linkedChatId || chatDetails?.hasDiscussionGroup) && onSelectUserOrChat && (
              <ModernTooltip content={chatDetails.linkedChatTitle ? `Discussion: ${chatDetails.linkedChatTitle}` : 'Go to Discussion Group'}>
                <button
                  type="button"
                  onClick={() => onSelectUserOrChat(chatDetails.linkedChatId!)}
                  aria-label="Go to Discussion Group"
                  className="gg-icon-btn !px-2.5 gap-1.5 !bg-cyan-500/15 hover:!bg-cyan-500/25 text-cyan-300 !border-cyan-500/30 text-xs"
                >
                  <MessageSquare className="w-4 h-4 text-cyan-400" />
                  <span className="hidden md:inline font-medium">Discussion</span>
                </button>
              </ModernTooltip>
            )}

            {/* 1-on-1 Direct Voice Call Trigger */}
            {!chat.isGroup && !chat.isChannel && !chat.isBot && !chat.isSavedMessages && !isSavedChat && (
              <ModernTooltip content="Voice Call">
                <button
                  type="button"
                  onClick={() => {
                    setIsGroupCallModalOpen(true)
                    showToast(`Connecting direct call with ${chat.title}...`)
                  }}
                  aria-label="Voice Call"
                  className="gg-icon-btn hover:text-emerald-400"
                >
                  <Phone className="w-4 h-4 text-emerald-400" />
                </button>
              </ModernTooltip>
            )}

            {/* In-Chat Search Toggle (Ctrl+F) */}
            <ModernTooltip
              content={chat?.isSavedMessages ? (t('saved_messages.search') || 'Search Saved Messages') : 'Search in Chat'}
              shortcut="Ctrl+F"
            >
              <button
                type="button"
                aria-pressed={chat?.isSavedMessages ? Boolean(savedSearchQuery.trim()) : isSearchOpen}
                onClick={() => {
                  if (chat?.isSavedMessages) {
                    if (savedSearchQuery) {
                      setSavedSearchQuery('')
                    } else {
                      savedSearchInputRef.current?.focus()
                    }
                  } else {
                    setIsSearchOpen((prev) => !prev)
                  }
                }}
                aria-label="Search in Chat"
                className={`gg-icon-btn ${
                  (chat?.isSavedMessages ? Boolean(savedSearchQuery.trim()) : isSearchOpen)
                    ? '!bg-primary-500/20 text-primary-300 !border-primary-500/40'
                    : ''
                }`}
              >
                <Search className="w-4 h-4" />
              </button>
            </ModernTooltip>

            {/* Scheduled Messages Modal Trigger */}
            {(!chat.isChannel || chat.isGroup || chatDetails?.isGroup || chat.isSavedMessages || chat.canSendMessages || chatDetails?.canSendMessages || chatDetails?.isCreator) && (
              <ModernTooltip
                content={
                  chatScheduledMessages.length > 0 && nextScheduledItem
                    ? `${t('chat.scheduled_messages')} (${chatScheduledMessages.length} pending • Next in ${formatScheduledRemaining(nextScheduledItem.scheduledDate, scheduledTickerNow)})`
                    : t('chat.scheduled_messages')
                }
              >
                <button
                  type="button"
                  onClick={() => setIsScheduledListOpen(true)}
                  aria-label={t('chat.scheduled_messages')}
                  className={`gg-icon-btn relative ${
                    chatScheduledMessages.length > 0
                      ? '!bg-accent-violet/20 hover:!bg-accent-violet/30 text-accent-violet !border-accent-violet/40'
                      : 'hover:text-accent-violet'
                  }`}
                >
                  <Clock className="w-4 h-4 text-accent-violet" />
                  {chatScheduledMessages.length > 0 && (
                    <span className="absolute -top-1 -end-1 px-1 min-w-[16px] h-4 rounded-full bg-accent-violet text-[9px] font-bold text-white flex items-center justify-center shadow-sm">
                      {chatScheduledMessages.length}
                    </span>
                  )}
                </button>
              </ModernTooltip>
            )}

            {/* Shared Media Gallery Button */}
            <ModernTooltip content={t('shared_media.title')}>
              <button
                type="button"
                onClick={() => setIsSharedMediaOpen(true)}
                aria-label={t('shared_media.title')}
                className="gg-icon-btn hover:text-primary-400"
              >
                <ImageIcon className="w-4 h-4 text-primary-400" />
              </button>
            </ModernTooltip>

            {/* Chat Info Drawer Button */}
            <ModernTooltip content="Channel / Chat Info">
              <button
                type="button"
                onClick={handleOpenInfo}
                aria-label="Channel / Chat Info"
                className="gg-icon-btn hover:text-white"
              >
                <Info className="w-4 h-4" />
              </button>
            </ModernTooltip>

            <span role="separator" aria-orientation="vertical" className="gg-toolbar-divider" />

            {/* Overflow More Actions Menu */}
            <div ref={headerMoreMenuRef} className="relative">
              <ModernTooltip content={isFa ? 'ابزارهای بیشتر' : 'More actions'} disabled={isHeaderMoreMenuOpen}>
                <button
                  type="button"
                  aria-label="More actions"
                  aria-haspopup="menu"
                  aria-expanded={isHeaderMoreMenuOpen}
                  onClick={() => setIsHeaderMoreMenuOpen((prev) => !prev)}
                  className={`gg-icon-btn ${
                    isHeaderMoreMenuOpen ? '!bg-white/10 text-white !border-white/15' : ''
                  }`}
                >
                  <MoreVertical className="w-4 h-4" />
                </button>
              </ModernTooltip>

              <AnimatePresence>
                {isHeaderMoreMenuOpen && (
                  <motion.div
                    role="menu"
                    aria-label="More chat actions"
                    initial={{ opacity: 0, scale: 0.92, y: -6 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.94, y: -4 }}
                    transition={{ type: 'spring', stiffness: 480, damping: 30, mass: 0.7 }}
                    style={{ transformOrigin: 'top right' }}
                    className="absolute right-0 top-full mt-2 w-60 p-1.5 rounded-2xl gg-popover-surface z-50 flex flex-col gap-0.5 select-none"
                  >
                    {chat.isGroup && (chatDetails?.isCreator || chatDetails?.isAdmin) && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setIsHeaderMoreMenuOpen(false)
                          setIsStatsModalOpen(true)
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-gray-200 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer text-start"
                      >
                        <BarChart2 className="w-4 h-4 text-accent-cyan shrink-0" />
                        <span>{t('chat.group_stats')}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setIsHeaderMoreMenuOpen(false)
                        setIsExportChatOpen(true)
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-gray-200 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer text-start"
                    >
                      <FolderDown className="w-4 h-4 text-accent-cyan shrink-0" />
                      <span>Export Chat History (HTML/JSON)</span>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setIsHeaderMoreMenuOpen(false)
                        setIsChatThemeModalOpen(true)
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-gray-200 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer text-start"
                    >
                      <Palette className="w-4 h-4 text-accent-violet shrink-0" />
                      <span>Chat Theme & Wallpaper</span>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setIsHeaderMoreMenuOpen(false)
                        setIsBusinessModalOpen(true)
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-gray-200 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer text-start"
                    >
                      <Briefcase className="w-4 h-4 text-accent-cyan shrink-0" />
                      <span>Business Hours & Auto-Replies</span>
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>

      {/* Floating In-Chat Search Bar (Ctrl+F) */}
      {isSearchOpen && !chat?.isSavedMessages && (
        <div className="shrink-0 px-4 py-2 gg-header-glass flex items-center gap-2 z-20 shadow-md animate-in slide-in-from-top duration-150">
          <Search className="w-4 h-4 text-primary-400 shrink-0" />
          {searchSenderFilter && (
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-accent-cyan/15 text-accent-cyan border border-accent-cyan/30 text-xs font-semibold shrink-0">
              <User className="w-3 h-3" />
              <span>From: {searchSenderFilter.name || searchSenderFilter.id}</span>
              <button
                type="button"
                onClick={() => setSearchSenderFilter(null)}
                className="p-0.5 hover:bg-accent-cyan/20 rounded-md transition-colors cursor-pointer"
                title="Clear sender filter"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          )}
          <input
            ref={searchInputRef}
            type="text"
            dir={isRTL(searchQuery) ? 'rtl' : 'ltr'}
            placeholder={
              searchSenderFilter
                ? "Search in this user's messages..."
                : "Search messages in this conversation... (Esc to close)"
            }
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                if (e.shiftKey) {
                  handlePrevSearchMatch()
                } else {
                  handleNextSearchMatch()
                }
              } else if (e.key === 'Escape') {
                setIsSearchOpen(false)
                setSearchQuery('')
                setChatSearchResults(null)
                setIsSearchResultsDrawerOpen(false)
              }
            }}
            className="flex-1 bg-dark-750 border border-white/10 rounded-xl px-3 py-1.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-primary-500/50"
          />
          {searchQuery && (
            <div className="flex items-center gap-1.5 text-[11px] text-gray-300 font-mono shrink-0 bg-dark-750 px-2 py-0.5 rounded-lg border border-white/5">
              {isChatSearching && <RefreshCw className="w-3 h-3 animate-spin text-primary-400 shrink-0" />}
              <span>
                {activeSearchMatches.length > 0
                  ? `${searchMatchIndex + 1} of ${totalSearchCount}`
                  : isChatSearching
                  ? '...'
                  : '0 of 0'}
              </span>
              <button
                type="button"
                onClick={handlePrevSearchMatch}
                disabled={activeSearchMatches.length === 0}
                title="Previous match (Shift+Enter)"
                className="p-0.5 rounded hover:bg-white/10 text-gray-400 hover:text-white disabled:opacity-30 cursor-pointer"
              >
                <ChevronUp className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleNextSearchMatch}
                disabled={activeSearchMatches.length === 0}
                title="Next match (Enter)"
                className="p-0.5 rounded hover:bg-white/10 text-gray-400 hover:text-white disabled:opacity-30 cursor-pointer"
              >
                <ChevronDown className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setIsSearchResultsDrawerOpen((prev) => !prev)}
                className={`p-1 rounded hover:bg-white/10 transition-colors cursor-pointer ml-0.5 ${
                  isSearchResultsDrawerOpen ? 'text-primary-400 bg-white/10' : 'text-gray-400 hover:text-white'
                }`}
                title="Open results list (Telegram style)"
              >
                <List className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
          {/* Jump to Date (Calendar Picker - tdesktop history_search.cpp parity) */}
          <div className="relative flex items-center shrink-0">
            <input
              type="date"
              id="search-jump-to-date"
              onChange={(e) => {
                if (!e.target.value) return
                const selectedTimestamp = new Date(e.target.value).getTime()
                let closestMsg: MessageItem | null = null
                let minDiff = Infinity
                for (const m of messages) {
                  const mTime = m.date < 1e11 ? m.date * 1000 : m.date
                  const diff = Math.abs(mTime - selectedTimestamp)
                  if (diff < minDiff) {
                    minDiff = diff
                    closestMsg = m
                  }
                }
                if (closestMsg) {
                  handleScrollToReply(closestMsg.id)
                  const displayTime = closestMsg.date < 1e11 ? closestMsg.date * 1000 : closestMsg.date
                  showToast(`Jumped to ${new Date(displayTime).toLocaleDateString()}`)
                } else {
                  showToast('No messages found around that date')
                }
              }}
              className="absolute inset-0 opacity-0 cursor-pointer w-full h-full z-10"
              title="Jump to date"
            />
            <button
              type="button"
              className="p-1.5 text-gray-400 hover:text-white rounded-lg hover:bg-white/10 transition-colors pointer-events-none"
              title="Jump to date"
            >
              <Calendar className="w-4 h-4 text-accent-cyan" />
            </button>
          </div>
          <button
            onClick={() => {
              setIsSearchOpen(false)
              setSearchQuery('')
              setChatSearchResults(null)
              setIsSearchResultsDrawerOpen(false)
            }}
            className="p-1 text-gray-400 hover:text-white rounded-lg hover:bg-white/5 cursor-pointer"
            title="Close Search (Esc)"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Telegram Floating Voice & Audio Player Banner */}
      {playingVoiceId !== null && playingVoiceMsg && (
        <div className="shrink-0 px-4 py-2.5 bg-dark-850/98 backdrop-blur-xl border-b border-white/10 flex items-center justify-between gap-3 z-20 select-none shadow-md animate-in slide-in-from-top-2 duration-150">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            {/* Play/Pause Button */}
            <button
              type="button"
              onClick={() => handlePlayVoice(playingVoiceMsg)}
              className={`w-8 h-8 rounded-full ${
                playingVoiceMsg.mediaType === 'audio' || /\.(mp3|m4a|wav|flac|ogg|aac|opus)$/i.test(playingVoiceMsg.mediaFileName || '')
                  ? 'bg-primary-500 hover:bg-primary-400'
                  : 'bg-accent-emerald hover:bg-accent-emerald/80'
              } text-white flex items-center justify-center shrink-0 shadow-sm hover:scale-105 active:scale-95 transition-all cursor-pointer`}
              title={audioPlayerRef.current && !audioPlayerRef.current.paused ? 'Pause' : 'Play'}
            >
              {audioPlayerRef.current && !audioPlayerRef.current.paused ? (
                <Pause className="w-4 h-4 fill-current" />
              ) : (
                <Play className="w-4 h-4 fill-current ml-0.5" />
              )}
            </button>

            {/* Info & Scrubber */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between text-[11px] mb-1">
                <div className="flex items-center gap-1.5 truncate">
                  {playingVoiceMsg.mediaType === 'audio' || /\.(mp3|m4a|wav|flac|ogg|aac|opus)$/i.test(playingVoiceMsg.mediaFileName || '') ? (
                    <Music className="w-3.5 h-3.5 text-accent-cyan shrink-0" />
                  ) : (
                    <Mic className="w-3 h-3 text-accent-emerald shrink-0" />
                  )}
                  <span className="font-semibold text-white truncate">
                    {playingVoiceMsg.mediaTitle
                      ? `${playingVoiceMsg.mediaPerformer ? playingVoiceMsg.mediaPerformer + ' – ' : ''}${playingVoiceMsg.mediaTitle}`
                      : (playingVoiceMsg.mediaFileName || playingVoiceMsg.senderName || t('voice.voice_message') || 'Voice Message')}
                  </span>
                </div>
                <div className="text-[10px] text-gray-400 font-mono shrink-0 ml-2">
                  <span>{formatDuration(Math.round(voiceCurrentTime))}</span>
                  <span className="mx-1">/</span>
                  <span>{formatDuration(playingVoiceMsg.mediaDuration || 0)}</span>
                </div>
              </div>

              {/* Mini Scrubber Bar */}
              <div
                onClick={(e) => {
                  e.stopPropagation()
                  const rect = e.currentTarget.getBoundingClientRect()
                  const clickX = Math.max(0, Math.min(rect.width, e.clientX - rect.left))
                  const ratio = rect.width > 0 ? clickX / rect.width : 0
                  const newTime = ratio * (playingVoiceMsg.mediaDuration || 0)
                  handleSeekVoice(newTime)
                }}
                className="relative w-full h-1.5 bg-white/10 hover:h-2 rounded-full cursor-pointer overflow-hidden transition-all group/bar"
              >
                <div
                  style={{
                    width: `${
                      playingVoiceMsg.mediaDuration && playingVoiceMsg.mediaDuration > 0
                        ? Math.min(100, (voiceCurrentTime / playingVoiceMsg.mediaDuration) * 100)
                        : 0
                    }%`,
                  }}
                  className="h-full bg-accent-emerald rounded-full transition-all"
                />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Playback speed toggle */}
            <button
              type="button"
              onClick={handleToggleVoiceSpeed}
              title={t('voice.speed') || 'Playback speed'}
              className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-gray-300 hover:text-white font-mono text-[10px] font-bold transition-colors cursor-pointer"
            >
              {voicePlaybackSpeed}x
            </button>

            {/* Jump to Message */}
            <button
              type="button"
              onClick={() => handleScrollToReply(playingVoiceMsg.id)}
              title="Jump to message"
              className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <CornerUpLeft className="w-3.5 h-3.5" />
            </button>

            {/* Stop & Close */}
            <button
              type="button"
              onClick={handleStopVoice}
              title="Stop playback"
              className="p-1.5 rounded-lg text-gray-400 hover:text-accent-rose hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Pinned Messages Multi-Cycle Banner (Telegram Desktop v6.7.8) */}
      {(() => {
        const pinnedList = chatDetails?.pinnedMessages && chatDetails.pinnedMessages.length > 0
          ? chatDetails.pinnedMessages
          : chatDetails?.pinnedMessage
          ? [chatDetails.pinnedMessage]
          : []

        if (pinnedList.length === 0) return null

        const currentPinned = pinnedList[activePinnedIdx % pinnedList.length] || pinnedList[0]
        const totalPinned = pinnedList.length

        const snippetText = (() => {
          if (!currentPinned.text) return `Message #${currentPinned.id}`
          const singleLine = currentPinned.text.replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim()
          return singleLine || `Message #${currentPinned.id}`
        })()
        const isSnippetRtl = isRTL(snippetText)

        return (
          <div
            onClick={() => {
              handleScrollToReply(currentPinned.id)
              if (totalPinned > 1) {
                setActivePinnedIdx((prev) => (prev + 1) % totalPinned)
              }
            }}
            className="shrink-0 h-[44px] px-3.5 bg-dark-850/95 border-b border-white/5 flex items-center justify-between gap-3 z-10 select-none hover:bg-dark-800/90 transition-colors cursor-pointer group"
          >
            <div className="flex items-center gap-2.5 min-w-0 flex-1 overflow-hidden">
              <div className="w-[3px] h-6 rounded-full bg-accent-cyan shrink-0 group-hover:scale-y-110 transition-transform" />
              <div className="w-6 h-6 rounded-md bg-accent-cyan/15 text-accent-cyan flex items-center justify-center shrink-0">
                <Pin className="w-3.5 h-3.5" />
              </div>
              <div className="min-w-0 flex-1 flex flex-col justify-center overflow-hidden">
                <div className="text-[11px] font-semibold text-accent-cyan flex items-center gap-1.5 leading-tight truncate">
                  <span>Pinned Message</span>
                  {currentPinned.senderName && (
                    <span className="text-[10px] text-gray-400 font-normal truncate">
                      from {currentPinned.senderName}
                    </span>
                  )}
                  {totalPinned > 1 && (
                    <span className="text-[9px] font-mono font-medium text-accent-cyan/90 bg-accent-cyan/10 px-1.5 py-0.2 rounded shrink-0">
                      {(activePinnedIdx % totalPinned) + 1} / {totalPinned}
                    </span>
                  )}
                </div>
                <div
                  dir={isSnippetRtl ? 'rtl' : 'ltr'}
                  className={`text-[11px] text-gray-300/85 truncate block whitespace-nowrap overflow-hidden text-ellipsis leading-tight ${
                    isSnippetRtl ? 'font-persian text-right' : 'font-latin text-left'
                  }`}
                  title={snippetText}
                >
                  {snippetText}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
              {totalPinned > 1 && (
                <button
                  type="button"
                  onClick={() => setIsPinnedDrawerOpen(true)}
                  className="px-2 py-1 text-[10px] font-medium text-accent-cyan hover:bg-accent-cyan/15 rounded-md transition-colors cursor-pointer flex items-center gap-1 border border-accent-cyan/20"
                  title="View all pinned messages"
                >
                  <Layers className="w-3 h-3" />
                  <span>All ({totalPinned})</span>
                </button>
              )}
              {totalPinned > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    const nextIdx = (activePinnedIdx + 1) % totalPinned
                    setActivePinnedIdx(nextIdx)
                    const nextPinned = pinnedList[nextIdx]
                    if (nextPinned) {
                      handleScrollToReply(nextPinned.id)
                    }
                  }}
                  className="p-1 rounded text-gray-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                  title="Next pinned message"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        )
      })()}

      {/* Forum Topics Bar for Supergroups */}
      {Boolean(chatDetails?.isForum ?? chat?.isForum) &&
        (forumTopics.length > 0 || Boolean(chatDetails?.canManageTopics)) && (
          <ForumTopicsBar
            topics={forumTopics}
            activeTopicId={activeTopicId}
            onSelectTopic={(topicId) => setActiveTopicId(topicId)}
            canManage={Boolean(chatDetails?.canManageTopics)}
            onManage={() => setIsForumTopicsModalOpen(true)}
          />
        )}

      {/* Channel Direct Messages (Monoforum) Conversations Bar */}
      {isMonoforumChat && (
        <MonoforumTopicsBar
          threads={monoforumThreads}
          activePeerId={activeMonoforumPeerId}
          onSelectPeer={(peerId) => setActiveMonoforumPeerId(peerId)}
          loading={monoforumLoading}
          error={monoforumError}
          onRetry={loadMonoforumThreads}
        />
      )}

      {/* Saved Messages 2.0 Dual-Pane Filter & Tags Bar */}
      {(chat?.isSavedMessages || isSavedChat) && (
        <SavedMessagesBar
          accountId={chat.accountId}
          messages={messages}
          selectedSourceId={savedSourceFilter}
          onSelectSource={setSavedSourceFilter}
          selectedTag={savedTagFilter}
          onSelectTag={setSavedTagFilter}
          searchQuery={savedSearchQuery}
          onSearchChange={setSavedSearchQuery}
          mediaFilter={savedMediaFilter}
          onMediaFilterChange={setSavedMediaFilter}
          totalCount={messages.length}
          filteredCount={filteredMessages.length}
          isSearching={isSavedSearching}
          inputRef={savedSearchInputRef}
        />
      )}

      {/* Telegram Group Voice & Video Call Active Banner */}
      {(Boolean(chatDetails?.hasGroupCall && (chatDetails.groupCallParticipantsCount ?? 0) > 0) || isCallJoined) && (
        <GroupCallBar
          chatTitle={chat.title}
          isBroadcast={chatDetails?.isBroadcast}
          participantsCount={chatDetails?.groupCallParticipantsCount || 0}
          isJoined={isCallJoined}
          isMuted={isCallMuted}
          onJoin={() => {
            setIsCallJoined(true)
            setIsGroupCallModalOpen(true)
          }}
          onOpen={() => setIsGroupCallModalOpen(true)}
          onLeave={() => setIsCallJoined(false)}
          onToggleMute={() => setIsCallMuted(!isCallMuted)}
        />
      )}

      {/* 2. Messages Feed Outer Relative Wrapper */}
      <div
        className={`flex-1 min-h-0 relative flex flex-col overflow-hidden ${activeThemeObj ? `bg-gradient-to-b ${activeThemeObj.gradient}` : ''}`}
      >
        {/* Hardware-Accelerated Static Wallpaper Layer (Zero scroll repaint overhead) */}
        <div
          className="absolute inset-0 pointer-events-none z-0"
          style={{
            backgroundImage: chatDetails?.chatWallpaper || chat?.chatWallpaper ? `url(${chatDetails?.chatWallpaper || chat?.chatWallpaper})` : 'var(--chat-wallpaper, none)',
            backgroundSize: 'cover',
            backgroundPosition: 'center',
          }}
        />

        <div
          ref={messagesContainerRef}
          role="log"
          aria-label="Messages stream"
          aria-live="polite"
          onScroll={handleScroll}
          onMouseDown={handleMessagesMouseDown}
          onWheel={() => { userHasScrolledRef.current = true }}
          onTouchMove={() => { userHasScrolledRef.current = true }}
          onKeyDown={() => { userHasScrolledRef.current = true }}
          className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3 relative z-10 overscroll-contain select-none"
          style={{ willChange: 'scroll-position' }}
          onClick={(e) => {
            if (hasMovedPastThresholdRef.current) return
            if (e.target === e.currentTarget && isSelectionMode) {
              clearSelection()
            }
          }}
        >
        {isLoadingOlder && (
          <div className="flex items-center justify-center gap-2 py-2 text-[11px] text-accent-cyan font-medium animate-in fade-in duration-150">
            <RefreshCw className="w-3.5 h-3.5 animate-spin text-accent-cyan" />
            <span>{t('chat.loading_prev')}</span>
          </div>
        )}
        {isSavedSearching ? (
          <div className="flex flex-col items-center justify-center h-full text-xs text-gray-400 gap-3 animate-in fade-in duration-150">
            <div className="w-12 h-12 rounded-2xl bg-primary-500/10 border border-primary-500/20 flex items-center justify-center text-primary-400 mb-1 shadow-glow">
              <RefreshCw className="w-5 h-5 animate-spin" />
            </div>
            <div className="text-sm font-semibold text-gray-200">
              {t('saved_messages.searching_remote') || (isFa ? 'در حال جستجو در میان تمام پیام‌های ذخیره‌شده تلگرام...' : 'Searching remote Telegram Saved Messages...')}
            </div>
            <div className="text-[11px] text-gray-500 font-mono">
              MTProto: messages.search
            </div>
          </div>
        ) : filteredMessages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-xs text-gray-400 gap-3">
            {chat?.isSavedMessages && (savedSearchQuery || savedSourceFilter || savedTagFilter || savedMediaFilter !== 'all') ? (
              <div className="flex flex-col items-center justify-center p-8 text-center max-w-sm select-none animate-in fade-in zoom-in-95 duration-150">
                <div className="w-14 h-14 rounded-2xl bg-dark-800/90 border border-white/5 flex items-center justify-center text-gray-500 mb-3 shadow-inner">
                  <Bookmark className="w-7 h-7 text-primary-400/80" />
                </div>
                <div className="text-sm font-bold text-gray-200 mb-1">
                  {savedSearchQuery
                    ? (isFa ? `هیچ پیامی با عبارت «${savedSearchQuery}» در پیام‌های ذخیره‌شده پیدا نشد` : `No messages matching "${savedSearchQuery}" found in Saved Messages`)
                    : (isFa ? 'هیچ پیامی با فیلترهای انتخابی یافت نشد' : 'No messages found matching selected filters')}
                </div>
                <div className="text-xs text-gray-400 mb-4">
                  {isFa ? 'سرچ از سرور تلگرام نتیجه‌ای برنگرداند یا فیلترهای انتخاب‌شده با هیچ پیامی مطابقت ندارند.' : 'Remote Telegram search returned no results, or active filters do not match any messages.'}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSavedSearchQuery('')
                    setSavedSourceFilter(null)
                    setSavedTagFilter(null)
                    setSavedMediaFilter('all')
                  }}
                  className="px-4 py-2 rounded-xl bg-primary-500/20 hover:bg-primary-500/30 text-primary-300 border border-primary-500/40 text-xs font-semibold transition-all cursor-pointer shadow-xs flex items-center gap-1.5"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>{isFa ? 'پاک کردن فیلترها و نمایش همه پیام‌ها' : 'Clear filters and show all messages'}</span>
                </button>
              </div>
            ) : (chat.isBot || chatDetails?.isBot) && !searchQuery ? (
              <BotIntroCard
                chat={chat}
                chatDetails={chatDetails}
                botInfo={chatDetails?.botInfo || botInfoState}
                hasMessages={filteredMessages.length > 0}
                isLoading={isBotStarting}
                onStartBot={handleStartBot}
                onSelectCommand={(cmd: string) => onSendMessage(cmd)}
                onOpenUrl={handleSafeOpenUrl}
              />
            ) : (
              <div className="flex flex-col items-center justify-center p-8 text-center max-w-sm select-none">
                <div className="w-12 h-12 rounded-2xl bg-dark-800/90 border border-white/5 flex items-center justify-center text-gray-500 mb-3 shadow-inner">
                  <MessageSquare className="w-6 h-6 text-gray-400" />
                </div>
                <div className="text-sm font-semibold text-gray-300 mb-1">
                  {searchQuery ? t('search.no_results', { query: searchQuery }) : t('app.no_messages')}
                </div>
              </div>
            )}
          </div>
        ) : (
          filteredMessages.map((msg, index) => {
            // Grouped album trailing items without separate text are rendered inside the album grid
            const isTrailingAlbumItem = Boolean(
              msg.groupedId &&
              (groupedAlbums.get(msg.groupedId)?.length ?? 0) > 1 &&
              groupedAlbums.get(msg.groupedId)?.[0]?.id !== msg.id &&
              !msg.text
            )
            if (isTrailingAlbumItem) {
              return null
            }

            const isSelected = selectedMessageIds.has(msg.id)
            const isFirstUnread = msg.id === firstUnreadMessageId
            const prevMsg = index > 0 ? filteredMessages[index - 1] : null
            const isNewDay = !prevMsg || !isSameDay(msg.date, prevMsg.date)

            return (
              <React.Fragment key={msg.id}>
                {isNewDay && (
                  <div className="flex items-center justify-center my-3 select-none pointer-events-none">
                    <div className="px-3.5 py-1 rounded-full bg-dark-900/85 backdrop-blur-md border border-white/10 text-gray-300 text-[11px] font-semibold shadow-md pointer-events-auto">
                      {formatDayDivider(msg.date)}
                    </div>
                  </div>
                )}
                {isFirstUnread && (
                  <div id="unread-separator" className="flex items-center justify-center my-3 select-none">
                    <button
                      type="button"
                      onClick={() => {
                        if (chat && messages.length > 0) {
                          const lastMsg = messages[messages.length - 1]
                          lastMarkedReadIdRef.current = lastMsg.id
                          if (!ghostMode && window.guidegram?.markAsRead) {
                            window.guidegram.markAsRead(chat.accountId, chat.id, lastMsg.id)
                          }
                          onUpdateUnreadCount?.(chat.id, 0)
                        }
                      }}
                      title={
                        ghostMode
                          ? t('chat.ghost_mode_notice') || 'Ghost Mode Active (Read receipts not sent)'
                          : t('chat.mark_all_read') || 'Click to mark as read'
                      }
                      className="px-4 py-1 rounded-full bg-primary-600/30 hover:bg-primary-600/50 text-primary-300 border border-primary-500/40 text-xs font-semibold shadow-md backdrop-blur-md flex items-center gap-1.5 transition-all cursor-pointer animate-in fade-in zoom-in-95 duration-200 group"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-primary-400 animate-pulse" />
                      <span>{t('chat.unread_separator')}</span>
                      {ghostMode ? (
                        <Sparkles className="w-3 h-3 text-accent-violet ml-1 animate-pulse" />
                      ) : (
                        <CheckCheck className="w-3 h-3 text-primary-300 ml-1 opacity-70 group-hover:opacity-100" />
                      )}
                    </button>
                  </div>
                )}
                <div
                  id={`msg-${msg.id}`}
                  data-message-id={msg.id}
                  onMouseEnter={() => {
                    hoveredMessageRef.current = msg
                  }}
                  onMouseLeave={() => {
                    if (hoveredMessageRef.current?.id === msg.id) {
                      hoveredMessageRef.current = null
                    }
                  }}
                onContextMenu={(e) => {
                  e.preventDefault()
                  e.stopPropagation()
                  const selection = window.getSelection()
                  const selectionStr = selection?.toString()

                  // Detect clicked link
                  const targetEl = e.target as HTMLElement | null
                  const anchor = targetEl?.closest('a')
                  let clickedLinkUrl: string | undefined =
                    anchor?.getAttribute('href') || (anchor as any)?.dataset?.url

                  if (!clickedLinkUrl) {
                    const elWithUrl = targetEl?.closest('[data-url]') as HTMLElement | null
                    if (elWithUrl?.dataset?.url) {
                      clickedLinkUrl = elWithUrl.dataset.url
                    }
                  }

                  if (!clickedLinkUrl && selectionStr && (selectionStr.trim().startsWith('http://') || selectionStr.trim().startsWith('https://') || selectionStr.trim().startsWith('t.me/'))) {
                    clickedLinkUrl = selectionStr.trim().startsWith('t.me/') ? `https://${selectionStr.trim()}` : selectionStr.trim()
                  }

                  // 1. Detect directly clicked custom emoji
                  const emojiEl = targetEl?.closest('[data-custom-emoji-id]') as HTMLElement | null
                  const clickedCustomEmoji = emojiEl?.dataset?.customEmojiId
                    ? {
                        documentId: emojiEl.dataset.customEmojiId,
                        emoji: emojiEl.dataset.customEmojiChar || '✨',
                      }
                    : undefined

                  // 2. Detect all custom emojis belonging to this message
                  const currentBubble = e.currentTarget as HTMLElement
                  const messageCustomEmojis: Array<{ emoji: string; documentId: string }> = []
                  const seenMsgDocIds = new Set<string>()

                  // Source of truth: message entities
                  if (Array.isArray(msg.entities) && msg.text) {
                    for (const ent of msg.entities) {
                      if (ent.type === 'custom_emoji' && ent.documentId) {
                        const char = msg.text.slice(ent.offset, ent.offset + ent.length).trim() || '✨'
                        if (!seenMsgDocIds.has(ent.documentId)) {
                          seenMsgDocIds.add(ent.documentId)
                          messageCustomEmojis.push({ emoji: char, documentId: ent.documentId })
                        }
                      }
                    }
                  }

                  // DOM fallback/addition (e.g. sender custom emoji status, custom media captions, etc.)
                  if (currentBubble) {
                    currentBubble.querySelectorAll<HTMLElement>('[data-custom-emoji-id]').forEach((node) => {
                      const docId = node.dataset.customEmojiId
                      const char = node.dataset.customEmojiChar || '✨'
                      if (docId && !seenMsgDocIds.has(docId)) {
                        seenMsgDocIds.add(docId)
                        messageCustomEmojis.push({ emoji: char, documentId: docId })
                      }
                    })
                  }

                  // 3. Detect selected custom emojis (if user highlighted text/emojis)
                  const selectedCustomEmojis: Array<{ emoji: string; documentId: string }> = []
                  const seenSelDocIds = new Set<string>()
                  if (selection && !selection.isCollapsed && selection.rangeCount > 0 && currentBubble) {
                    try {
                      const range = selection.getRangeAt(0)
                      currentBubble.querySelectorAll<HTMLElement>('[data-custom-emoji-id]').forEach((node) => {
                        if (range.intersectsNode(node)) {
                          const docId = node.dataset.customEmojiId
                          const char = node.dataset.customEmojiChar || '✨'
                          if (docId && !seenSelDocIds.has(docId)) {
                            seenSelDocIds.add(docId)
                            selectedCustomEmojis.push({ emoji: char, documentId: docId })
                          }
                        }
                      })
                    } catch {
                      // ignore range intersection error
                    }
                  }

                  setContextMenu({
                    x: e.clientX,
                    y: e.clientY,
                    message: msg,
                    selectedText: selectionStr && selectionStr.trim() ? selectionStr.trim() : undefined,
                    linkUrl: clickedLinkUrl,
                    clickedCustomEmoji,
                    selectedCustomEmojis: selectedCustomEmojis.length > 0 ? selectedCustomEmojis : undefined,
                    messageCustomEmojis: messageCustomEmojis.length > 0 ? messageCustomEmojis : undefined,
                  })
                }}
                onClick={async (e) => {
                  if (hasMovedPastThresholdRef.current) return
                  if (isSelectionMode) {
                    e.preventDefault()
                    e.stopPropagation()
                    toggleSelectMessage(msg.id)
                    return
                  }
                  // 64Gram Feature: Quick forward when pressed ctrl
                  if (e.ctrlKey || e.metaKey) {
                    e.preventDefault()
                    e.stopPropagation()
                    if (onQuickForwardToSaved) {
                      const ok = await onQuickForwardToSaved(msg)
                      if (ok !== false) {
                        showToast(`Forwarded message #${msg.id} to Saved Messages!`)
                      } else {
                        showToast('Failed to forward to Saved Messages')
                      }
                    }
                    return
                  }
                  // Plain click on message container does not trigger selection (Telegram Desktop parity)
                }}
                onDoubleClick={(e) => {
                  if (isSelectionMode) return
                  const target = e.target as HTMLElement | null
                  if (
                    target?.closest(
                      '.message-bubble-text, pre, code, blockquote, button, a, input, textarea, [role="button"]'
                    ) ||
                    (window.getSelection()?.toString().trim().length ?? 0) > 0
                  ) {
                    return
                  }
                  e.stopPropagation()
                  setReplyMessage(msg)
                  setTimeout(() => textareaRef.current?.focus(), 50)
                }}
                className={`flex flex-col group transition-all select-text message-bubble-container ${
                  chat.isChannel && !chat.isGroup
                    ? 'items-center'
                    : msg.isOutgoing
                    ? 'items-end'
                    : 'items-start'
                }`}
              >
                <div
                  className={`relative flex items-end gap-1.5 w-fit ${
                    chat.isChannel && !chat.isGroup
                      ? 'w-full max-w-2xl lg:max-w-3xl'
                      : (!chat.isGroup && !chat.isChannel)
                      ? 'max-w-[88%] sm:max-w-[75%] md:max-w-[61.8%]'
                      : 'max-w-[90%] sm:max-w-[80%] md:max-w-[75%]'
                  }`}
                  style={
                    !chat.isGroup && !chat.isChannel
                      ? { maxWidth: 'min(88%, clamp(260px, 61.8%, 640px))' }
                      : chat.isGroup
                      ? { maxWidth: 'min(92%, 720px)' }
                      : undefined
                  }
                >
                  {/* Outgoing Selection Checkbox */}
                  {msg.isOutgoing && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        toggleSelectMessage(msg.id)
                      }}
                      title={isSelected ? t('chat.deselect') || 'Deselect' : t('chat.select') || 'Select'}
                      className={`self-end mb-1.5 shrink-0 p-0.5 rounded-lg transition-all duration-150 cursor-pointer ${
                        isSelectionMode
                          ? 'opacity-100 scale-100'
                          : 'opacity-0 group-hover:opacity-100 scale-90 group-hover:scale-100'
                      }`}
                    >
                      <div
                        className={`w-5 h-5 rounded-md flex items-center justify-center transition-all ${
                          isSelected
                            ? 'bg-primary-500 border border-primary-400 text-white shadow-xs shadow-primary-500/30'
                            : 'border-2 border-gray-400/60 hover:border-primary-400 bg-dark-850/80 backdrop-blur-xs text-transparent hover:bg-primary-500/15'
                        }`}
                      >
                        <Check className={`w-3.5 h-3.5 stroke-[2.5] transition-transform ${isSelected ? 'scale-100 text-white' : 'scale-75 opacity-0'}`} />
                      </div>
                    </button>
                  )}

                  {/* Outgoing Message Action Bar - Vertical Floating Glassmorphic Menu */}
                  {msg.isOutgoing && (
                    <div className={`opacity-0 translate-y-1.5 scale-95 group-hover:opacity-100 group-hover:translate-y-0 group-hover:scale-100 ${activeReactionPickerMsgId === msg.id ? '!opacity-100 !pointer-events-auto !translate-y-0 !scale-100' : ''} absolute top-0 right-full mr-2 z-30 transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] pointer-events-none group-hover:pointer-events-auto flex flex-col items-center gap-0.5 bg-dark-850/95 p-1 rounded-2xl border border-white/15 group-hover:backdrop-blur-xl group-hover:shadow-2xl origin-top-right ${isSelectionMode ? '!hidden' : ''}`}>
                      {/* Reaction Picker Button */}
                      {allowedReactions.length > 0 && (
                        <div className="relative">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              setActiveReactionPickerMsgId((prev) => (prev === msg.id ? null : msg.id))
                              setShowAllReactions(false)
                            }}
                            title="Add reaction"
                            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                              activeReactionPickerMsgId === msg.id
                                ? 'text-amber-400 bg-dark-750'
                                : 'text-gray-400 hover:text-amber-400 hover:bg-dark-750'
                            }`}
                          >
                            <Smile className="w-3.5 h-3.5" />
                          </button>
                          <AnimatePresence>
                            {activeReactionPickerMsgId === msg.id && (
                              <motion.div
                                initial={{ opacity: 0, scale: 0.85, y: 8 }}
                                animate={{ opacity: 1, scale: 1, y: 0 }}
                                exit={{ opacity: 0, scale: 0.88, y: 6 }}
                                transition={{ type: 'spring', stiffness: 460, damping: 26, mass: 0.6 }}
                                onClick={(e) => e.stopPropagation()}
                                className="absolute bottom-full mb-2 right-0 z-50 p-2 rounded-2xl bg-dark-850/98 backdrop-blur-xl border border-white/15 shadow-2xl reaction-picker-spring"
                              >
                                <div className="flex items-center gap-1 flex-wrap max-w-[220px]">
                                  {allowedReactions.slice(0, showAllReactions ? 36 : 6).map((emoji: string) => {
                                    const isChosen = (reactionOverrides[msg.id] ?? msg.reactions ?? []).some(
                                      (r) => r.emoji === emoji && r.chosen
                                    )
                                    return (
                                      <motion.button
                                        key={emoji}
                                        type="button"
                                        whileHover={{ scale: 1.3 }}
                                        whileTap={{ scale: 0.85 }}
                                        transition={{ type: 'spring', stiffness: 500, damping: 20 }}
                                        onClick={(e) => {
                                          triggerReactionBurst(e.clientX, e.clientY, emoji)
                                          handleToggleReaction(msg, emoji)
                                          setActiveReactionPickerMsgId(null)
                                        }}
                                        className={`transition-all text-sm cursor-pointer p-1 rounded-xl ${
                                          isChosen ? 'bg-primary-500/30 ring-1 ring-primary-400 reaction-burst-pop' : 'hover:bg-white/10'
                                        }`}
                                        title={`${isChosen ? 'Remove' : 'React with'} ${emoji}`}
                                      >
                                        {emoji}
                                      </motion.button>
                                    )
                                  })}
                                  {allowedReactions.length > 6 && !showAllReactions && (
                                    <button
                                      type="button"
                                      onClick={() => setShowAllReactions(true)}
                                      className="p-1 rounded-xl text-gray-400 hover:text-white hover:bg-white/10 text-xs font-bold transition-colors cursor-pointer"
                                      title="Show all reactions"
                                    >
                                      +{allowedReactions.length - 6}
                                    </button>
                                  )}
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      )}

                      {/* Reply Button */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          setReplyMessage(msg)
                          setTimeout(() => textareaRef.current?.focus(), 50)
                        }}
                        title="Reply to message"
                        className="p-1.5 rounded-lg text-gray-400 hover:text-primary-400 hover:bg-dark-750 transition-colors cursor-pointer"
                      >
                        <Reply className="w-3.5 h-3.5" />
                      </button>
                      {quickForwardToSaved && onQuickForwardToSaved && (
                        <button
                          type="button"
                          onClick={async (e) => {
                            e.stopPropagation()
                            const ok = await onQuickForwardToSaved(msg)
                            if (ok !== false) {
                              showToast('Forwarded to Saved Messages!')
                            } else {
                              showToast('Failed to forward to Saved Messages')
                            }
                          }}
                          title="Quick Forward to Saved Messages (Ctrl+Click on message)"
                          className="p-1.5 rounded-lg text-gray-400 hover:text-accent-cyan hover:bg-dark-750 transition-colors cursor-pointer"
                        >
                          <Bookmark className="w-3.5 h-3.5" />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          onOpenDirectForward(msg)
                        }}
                        title="Direct Forward without Quote (Alt+F)"
                        className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-dark-750 transition-colors cursor-pointer"
                      >
                        <Forward className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={async (e) => {
                          e.stopPropagation()
                          const richText = msg.richMessage ? extractRichMessageText(msg.richMessage) : ''
                          const plainText = msg.text?.trim() || ''
                          const textToCopy = plainText && richText && !richText.includes(plainText)
                            ? `${plainText}\n\n${richText}`
                            : (plainText || richText)
                          if (!textToCopy) {
                            showToast(`Message #${msg.id} has no text to copy`)
                            return
                          }
                          const ok = await copyTextToClipboard(textToCopy)
                          if (ok) {
                            showToast(`Copied message #${msg.id} text`)
                          } else {
                            showToast('Failed to copy text')
                          }
                        }}
                        title="Copy Text (Alt+C)"
                        className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-dark-750 transition-colors cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>

                      {/* Edit Own Message Button */}
                      {!msg.isService &&
                        (msg.isOutgoing || chat?.isSavedMessages || chat?.id === 'saved_messages') &&
                        (Boolean(msg.text?.trim()) || Boolean(msg.mediaType || msg.mediaUrl)) && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              editingDraftBackupRef.current = inputText
                              setEditingMessage(msg)
                              setReplyMessage(null)
                              setInputText(msg.text || '')
                              setTimeout(() => textareaRef.current?.focus(), 50)
                            }}
                            title={!msg.text?.trim() && (msg.mediaType || msg.mediaUrl) ? (t('chat.add_caption') || 'Add Caption') : (t('chat.edit_message') || 'Edit Message')}
                            className="p-1.5 rounded-lg text-gray-400 hover:text-accent-cyan hover:bg-dark-750 transition-colors cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        )}

                      {/* Translate Button (MTProto messages.translateText) */}
                      {msg.text && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            handleTranslateMessage(msg.id)
                          }}
                          disabled={translatingIds[msg.id]}
                          title="Translate to Persian (Alt+T)"
                          className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                            translations[msg.id]
                              ? 'text-accent-cyan bg-accent-cyan/15'
                              : 'text-gray-400 hover:text-accent-cyan hover:bg-dark-750'
                          }`}
                        >
                          <Languages className={`w-3.5 h-3.5 ${translatingIds[msg.id] ? 'animate-spin text-accent-cyan' : ''}`} />
                        </button>
                      )}

                      {onDeleteMessage && canDeleteMessage(msg) && (
                        <button
                          type="button"
                          onClick={async (e) => {
                            e.stopPropagation()
                            const confirmMsg = alwaysDeleteBoth
                              ? `Delete message #${msg.id} for both sides?`
                              : `Delete message #${msg.id}?`
                            if (window.confirm(confirmMsg)) {
                              const ok = await handleDeleteWithThanos(msg, e)
                              if (ok !== false) {
                                showToast(`Deleted message #${msg.id}`)
                              } else {
                                showToast('Failed to delete message')
                              }
                            }
                          }}
                          title={alwaysDeleteBoth ? 'Delete for everyone' : 'Delete message'}
                          className="p-1.5 rounded-lg text-gray-400 hover:text-accent-rose hover:bg-dark-750 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}

                      {/* Select Message Button */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          toggleSelectMessage(msg.id)
                        }}
                        title={isSelected ? t('chat.deselect') || 'Deselect' : t('chat.select') || 'Select'}
                        className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                          isSelected
                            ? 'text-primary-400 bg-primary-500/20'
                            : 'text-gray-400 hover:text-primary-400 hover:bg-dark-750'
                        }`}
                      >
                        <CheckSquare className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  {/* Group Sender Avatar */}
                  {!msg.isOutgoing && showSenderAvatar && chat.isGroup && (
                    <Avatar
                      accountId={msg.accountId || chat.accountId}
                      peerId={msg.senderId}
                      avatarUrl={msg.senderAvatarUrl}
                      title={msg.senderName || 'Sender'}
                      initials={(msg.senderName || 'U').substring(0, 2).toUpperCase()}
                      size="sm"
                      className="shrink-0 self-end mb-1"
                      onClick={(e) => {
                        e.stopPropagation()
                        if (msg.senderId) {
                          handleOpenUserProfile(msg.senderId, msg.senderName)
                        }
                      }}
                    />
                  )}

                  <div className="flex flex-col min-w-0 max-w-full w-fit">
                    {/* Message Bubble (Stickers render transparently without bubble frame) */}
                    <div
                      className={`transition-colors bubble-haptic-spring ${
                      msg.isSticker || msg.mediaType === 'sticker'
                        ? 'bg-transparent p-0'
                        : `text-xs shadow-sm min-w-[76px] sm:min-w-[84px] break-words ${
                            msg.isOutgoing
                              ? 'bg-primary-600 text-white rounded-br-sm'
                              : 'bg-dark-800 text-gray-200 border border-white/5 rounded-bl-sm'
                          } ${msg.isDeletedLocally ? 'ring-1 ring-rose-500/50 border-rose-500/30' : ''}`
                    } ${isSelected ? 'ring-2 ring-primary-400' : ''}`}
                      style={{
                        fontSize: msg.isSticker || msg.mediaType === 'sticker' ? undefined : `${chatFontSize}px`,
                        borderRadius: msg.isSticker || msg.mediaType === 'sticker' ? undefined : `${bubbleRadius}px`,
                        padding: msg.isSticker || msg.mediaType === 'sticker' ? undefined : `${bubblePadding}px ${Math.round(bubblePadding * 1.4)}px`,
                      }}
                    >
                    {/* Group Sender Name with 64Gram Admin Badges */}
                    {!msg.isOutgoing && chat.isGroup && msg.senderName && (
                      <div className="flex items-center gap-1.5 mb-1 flex-wrap">
                        <span
                          onClick={(e) => {
                            e.stopPropagation()
                            if (msg.senderId) {
                              handleOpenUserProfile(msg.senderId, msg.senderName)
                            } else {
                              handleSearchFromUser(msg.senderId, msg.senderName)
                            }
                          }}
                          title={`Click to view profile of ${msg.senderName}`}
                          className={`text-[11px] font-bold hover:underline cursor-pointer ${getTelegramPeerColorClass(
                            msg.senderId,
                            msg.senderColor
                          )}`}
                        >
                          {msg.senderName}
                        </span>
                        {msg.senderUsername && (
                          <span
                            onClick={(e) => {
                              e.stopPropagation()
                              if (msg.senderId) {
                                handleOpenUserProfile(msg.senderId, msg.senderName)
                              }
                            }}
                            className="text-[10px] text-gray-400/90 font-mono hover:underline cursor-pointer"
                            title={`@${msg.senderUsername}`}
                          >
                            @{msg.senderUsername}
                          </span>
                        )}
                        {msg.senderEmojiStatusId && (
                          <CustomEmojiView
                            accountId={msg.accountId}
                            documentId={msg.senderEmojiStatusId}
                            fallback="⭐"
                            className="inline-block w-3.5 h-3.5 align-middle select-none shrink-0"
                          />
                        )}
                        {getSenderAdminTitle(msg) && (
                          <span
                            className={`text-[9px] font-semibold px-1.5 py-0.2 rounded-md border flex items-center gap-0.5 select-none ${
                              getSenderRole(msg) === 'creator'
                                ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                                : 'bg-accent-cyan/15 text-accent-cyan border-accent-cyan/30'
                            }`}
                          >
                            <ShieldCheck className="w-2.5 h-2.5 shrink-0" />
                            <span>{getSenderAdminTitle(msg)}</span>
                          </span>
                        )}
                      </div>
                    )}

                    {/* Monoforum Thread Badge (All view) */}
                    {isMonoforumChat && activeMonoforumPeerId === null && msg.savedPeerId && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          setActiveMonoforumPeerId(msg.savedPeerId!)
                        }}
                        className="mb-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 text-[10px] font-semibold cursor-pointer transition-colors"
                      >
                        <span className="px-1 rounded bg-amber-500/20 text-[9px] font-bold">DM</span>
                        <span className="truncate max-w-[160px]">
                          {msg.savedPeerName ||
                            monoforumThreads.find((th) => th.id === msg.savedPeerId)?.title ||
                            msg.savedPeerId}
                        </span>
                        <ChevronRight className="w-3 h-3 shrink-0" />
                      </button>
                    )}

                    {/* Forwarded Header */}
                    {Boolean(msg.isForwarded || msg.forwardFromName || msg.forwardInfo) && (
                      <div className="text-[11px] text-primary-300 font-medium mb-1.5 flex items-center gap-1.5 flex-wrap">
                        <Forward className="w-3.5 h-3.5 inline text-primary-400 shrink-0" />
                        <span className="text-gray-400 text-[10px]">{t('chat.forwarded_from') || 'Forwarded from'}</span>
                        <span
                          className={`font-semibold hover:underline cursor-pointer ${
                            msg.forwardFromId ? getTelegramPeerColorClass(msg.forwardFromId) : 'text-primary-200'
                          }`}
                          onClick={(e) => {
                            e.stopPropagation()
                            if (msg.forwardFromId) {
                              onSelectUserOrChat?.(msg.forwardFromId)
                            }
                          }}
                          title={msg.forwardFromId ? `Click to view ${msg.forwardFromName || msg.forwardInfo?.fromTitle}` : undefined}
                        >
                          {msg.forwardFromName || msg.forwardInfo?.fromTitle || 'Channel / Chat'}
                        </span>
                        {msg.forwardInfo?.date && (
                          <span className="text-[10px] text-gray-500 font-mono">
                            • {new Date(msg.forwardInfo.date < 1e11 ? msg.forwardInfo.date * 1000 : msg.forwardInfo.date).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}
                          </span>
                        )}
                        {msg.postAuthor && (
                          <span className="text-[10px] text-gray-400 italic">
                            ({msg.postAuthor})
                          </span>
                        )}
                      </div>
                    )}

                    {/* Reply Quote Banner (hidden for the topic root itself) */}
                    {msg.replyToMsgId && msg.replyToMsgId !== activeTopicId && (() => {
                      const repliedMsg = messages.find((m) => m.id === msg.replyToMsgId)
                      const rName = msg.replyTo?.senderName || repliedMsg?.senderName || 'Reply'
                      const rSenderId = msg.replyTo?.senderId || repliedMsg?.senderId
                      const rText = msg.replyTo?.text || repliedMsg?.text
                      const rMediaType = msg.replyTo?.mediaType || repliedMsg?.mediaType
                      const rIsVoice = msg.replyTo?.isVoice || repliedMsg?.isVoice || rMediaType === 'voice'
                      const rIsSticker = msg.replyTo?.isSticker || repliedMsg?.isSticker || rMediaType === 'sticker'
                      const rThumb =
                        msg.replyTo?.strippedThumb ||
                        repliedMsg?.strippedThumb ||
                        msg.replyTo?.mediaThumbnailUrl ||
                        (repliedMsg ? downloadedMedia[`${repliedMsg.id}_thumb`] || downloadedMedia[repliedMsg.id] || repliedMsg.mediaUrl : undefined)

                      const hasMediaThumb = Boolean(rThumb || rMediaType === 'photo' || rMediaType === 'video' || rIsSticker)
                      const peerColorClass = getTelegramPeerColorClass(rSenderId)
                      const peerBorderClass = getTelegramPeerBorderClass(rSenderId)

                      return (
                        <div
                          onClick={(e) => {
                            e.stopPropagation()
                            handleScrollToReply(msg.replyToMsgId!)
                          }}
                          dir={isRTL(rText || '') ? 'rtl' : 'ltr'}
                          className={`mb-2 p-1.5 px-2.5 rounded-xl bg-black/25 hover:bg-black/35 border-l-2 ${peerBorderClass} cursor-pointer transition-colors flex items-center gap-2.5 text-left w-full`}
                        >
                          {/* Mini thumbnail if media exists */}
                          {hasMediaThumb && (
                            <div className="w-8 h-8 rounded-lg overflow-hidden bg-black/40 border border-white/10 shrink-0 flex items-center justify-center">
                              {rThumb ? (
                                <img
                                  src={rThumb}
                                  alt=""
                                  onError={(e) => {
                                    ;(e.currentTarget as HTMLElement).style.display = 'none'
                                  }}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <div className="w-3 h-3 border border-primary-400 border-t-transparent rounded-full animate-spin" />
                              )}
                            </div>
                          )}

                          <div className="min-w-0 flex-1 flex flex-col justify-center">
                            <div className={`text-[10px] font-bold ${peerColorClass} flex items-center gap-1 truncate`}>
                              <CornerUpLeft className="w-2.5 h-2.5 shrink-0" />
                              <span>{rName}</span>
                            </div>
                            <div className="text-[11px] text-gray-300 truncate font-normal">
                              {rText ? (
                                renderFormattedText(rText, msg.replyTo?.entities || repliedMsg?.entities, chat?.accountId)
                              ) : rIsVoice ? (
                                <span className="inline-flex items-center gap-1 text-accent-cyan font-medium">
                                  <span className="w-1.5 h-1.5 rounded-full bg-accent-cyan inline-block"></span>
                                  <span>Voice message</span>
                                </span>
                              ) : rMediaType === 'photo' ? (
                                <span className="text-gray-300">Photo</span>
                              ) : rMediaType === 'video' ? (
                                <span className="text-gray-300">Video</span>
                              ) : rIsSticker ? (
                                <span className="text-gray-300">Sticker</span>
                              ) : rMediaType === 'document' ? (
                                <span className="text-gray-300">Document</span>
                              ) : (
                                <span className="text-gray-400">Message</span>
                              )}
                            </div>
                          </div>
                        </div>
                      )
                    })()}

                    {/* Media Card (Photo, Video, Document, etc.) */}
                    {renderMediaCard(msg)}

                    {/* Formatted Message Body with Markdown & Entities & RTL */}
                    {msg.text && renderFormattedText(msg.text, msg.entities, msg.accountId)}

                    {/* Native Telegram RichMessage (Bot API 10.x sendRichMessage / PageBlocks) */}
                    {msg.richMessage && msg.richMessage.blocks && msg.richMessage.blocks.length > 0 && (
                      <RichMessageRenderer
                        message={msg}
                        rich={msg.richMessage}
                        accountId={msg.accountId || chat?.accountId}
                        searchQuery={searchQuery}
                        onSafeOpenUrl={handleSafeOpenUrl}
                        onSelectUserOrChat={onSelectUserOrChat}
                        onButtonClick={async (btn) => {
                          if (btn.url) {
                            if (btn.webAppUrl || btn.isMiniApp || btn.url.includes('#tgWebAppData') || btn.url.includes('tgWebApp')) {
                              handleLaunchMiniApp(btn.webAppUrl || btn.url, btn.text)
                              return
                            }
                            handleSafeOpenUrl(btn.url)
                            return
                          }
                          if (btn.type === 'copy' || btn.copyText !== undefined) {
                            await copyTextToClipboard(btn.copyText || btn.text)
                            showToast(t('common.copied') || 'Copied to clipboard')
                            return
                          }
                          if (btn.type === 'switch_inline' || btn.switchInlineQuery !== undefined) {
                            const botHandle = chat?.username ? `@${chat.username}` : (msg.senderName ? `@${msg.senderName}` : '@bot')
                            const queryText = `${botHandle} ${btn.switchInlineQuery || ''}`.trim() + ' '
                            if (btn.switchInlineQueryCurrentChat) {
                              setInputText(queryText)
                              showToast(`Inline query: ${queryText}`)
                            } else {
                              await copyTextToClipboard(queryText)
                              showToast(`Copied inline query: ${queryText}`)
                            }
                            return
                          }
                          if (btn.data !== undefined && chat && window.guidegram?.sendBotCallbackQuery) {
                            try {
                              const res = await window.guidegram.sendBotCallbackQuery(
                                msg.accountId,
                                msg.chatId,
                                msg.id,
                                btn.data || '',
                                undefined,
                                undefined
                              )
                              if (res?.alert && res.message) alert(res.message)
                              else if (res?.message) showToast(res.message)
                              else if (res?.url) handleSafeOpenUrl(res.url)
                            } catch (err: any) {
                              showToast(err?.message || 'Callback failed')
                            }
                          }
                        }}
                      />
                    )}

                    {/* Feature 22: Rich Web Link Preview Card */}
                    {(() => {
                      const url = msg.webPage?.url || (msg.text ? extractFirstUrl(msg.text) : null)
                      if (!url) return null
                      return (
                        <LinkPreviewCard
                          url={url}
                          existingPreview={msg.webPage}
                          accountId={chat?.accountId}
                          onSafeOpen={handleSafeOpenUrl}
                          onOpenInstantView={handleOpenInstantView}
                        />
                      )
                    })()}

                    {/* MTProto Live Translation Banner */}
                    {translations[msg.id] && (
                      <div className="mt-2 pt-2 border-t border-white/10 bg-dark-900/60 rounded-xl p-3 border border-accent-cyan/25 flex flex-col gap-1.5 animate-in fade-in duration-200">
                        <div className="flex items-center justify-between text-[11px] font-semibold text-accent-cyan">
                          <div className="flex items-center gap-1.5">
                            <Languages className="w-3.5 h-3.5" />
                            <span>{t('chat.live_translation')}</span>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              setTranslations((prev) => {
                                const next = { ...prev }
                                delete next[msg.id]
                                return next
                              })
                            }}
                            className="text-gray-400 hover:text-white p-0.5"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                        <div
                          dir="rtl"
                          className="message-bubble-text text-gray-100 text-xs leading-relaxed select-text font-sans whitespace-pre-wrap"
                        >
                          {translations[msg.id]}
                        </div>
                      </div>
                    )}


                    {/* Telegram Reactions Pills (❤️ 12, 🔥 5) */}
                    {(() => {
                      const effectiveRx = reactionOverrides[msg.id] ?? msg.reactions ?? []
                      if (effectiveRx.length === 0) return null
                      return (
                        <div className="flex items-center gap-1 flex-wrap mt-2 pt-1">
                          {effectiveRx.map((rx, rIdx) => (
                            <motion.button
                              key={rIdx}
                              type="button"
                              whileHover={{ scale: 1.14 }}
                              whileTap={{ scale: 0.86 }}
                              transition={{ type: 'spring', stiffness: 500, damping: 22 }}
                              onClick={(e) => {
                                e.stopPropagation()
                                if (rx.isPaid || rx.emoji === '⭐️') {
                                  setPaidReactionModalState({ isOpen: true, messageId: msg.id })
                                } else {
                                  handleToggleReaction(msg, rx.emoji)
                                }
                              }}
                              className={`flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border transition-colors select-none cursor-pointer reaction-pill-spring ${
                                rx.isPaid || rx.emoji === '⭐️'
                                  ? 'bg-amber-500/20 border-amber-400/50 text-amber-300 shadow-glow'
                                  : rx.chosen
                                  ? 'bg-primary-500/25 border-primary-400 text-primary-200 reaction-burst-pop'
                                  : 'bg-black/30 border-white/10 text-gray-200 hover:bg-black/40'
                              }`}
                              title={`${rx.chosen ? 'Remove reaction' : 'React with'} ${rx.emoji}`}
                            >
                              <span>{rx.emoji}</span>
                              <span className="text-[10px] opacity-80">{rx.count}</span>
                            </motion.button>
                          ))}
                        </div>
                      )
                    })()}

                    {/* Message Footer: ID + Seconds Timestamp + Status */}
                    <div
                      className={`text-[10px] flex items-center justify-end gap-1.5 mt-1.5 ${
                        msg.isOutgoing ? 'text-primary-200' : 'text-gray-500'
                      }`}
                    >
                      {showMessageId && (
                        <button
                          type="button"
                          onClick={async (e) => {
                            e.stopPropagation()
                            await copyTextToClipboard(msg.id.toString())
                            showToast(`Copied Message ID #${msg.id}`)
                          }}
                          title="Click to copy Message ID"
                          className="opacity-60 hover:opacity-100 px-1 py-0.2 rounded bg-black/20 hover:bg-black/40 font-mono transition-opacity flex items-center gap-0.5 cursor-pointer"
                        >
                          <Hash className="w-2.5 h-2.5" />
                          <span>{msg.id}</span>
                        </button>
                      )}

                      {/* Ephemeral / Self-Destruct Timer Badge (TDesktop v7.1) */}
                      {msg.ttlSeconds && (
                        <span
                          title={`Self-destruct timer: ${msg.ttlSeconds}s`}
                          className="flex items-center gap-0.5 text-amber-300 font-mono bg-amber-500/20 px-1 py-0.2 rounded"
                        >
                          <Flame className="w-2.5 h-2.5" />
                          <span>{msg.ttlSeconds}s</span>
                        </span>
                      )}

                      {/* Silent Message Icon (TDesktop v6.8.5) */}
                      {msg.isSilent && (
                        <span title="Sent without sound" className="opacity-75">
                          <BellOff className="w-2.5 h-2.5" />
                        </span>
                      )}

                      {/* 64Gram Local Anti-Delete Badge */}
                      {msg.isDeletedLocally && (
                        <span
                          title={`This message was deleted on Telegram, but preserved locally (${
                            msg.deletedAt ? formatMessageTime(msg.deletedAt) : 'deleted'
                          })`}
                          className="inline-flex items-center gap-1 text-[9px] font-bold text-rose-300 bg-rose-500/25 border border-rose-500/40 px-1.5 py-0.2 rounded select-none animate-in fade-in"
                        >
                          <Trash2 className="w-2.5 h-2.5" />
                          <span>[Deleted]</span>
                        </span>
                      )}

                      {/* 64Gram Edit History Tracker Pill */}
                      {msg.editHistory && msg.editHistory.length > 0 ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            setViewingEditHistoryMsg(msg)
                          }}
                          title="Click to view previous versions"
                          className="inline-flex items-center gap-0.5 text-[9px] font-bold text-accent-cyan bg-accent-cyan/15 hover:bg-accent-cyan/25 border border-accent-cyan/30 px-1.5 py-0.2 rounded select-none cursor-pointer transition-colors"
                        >
                          <History className="w-2.5 h-2.5" />
                          <span>[Edited]</span>
                        </button>
                      ) : msg.editDate ? (
                        <span className="text-[10px] opacity-75 select-none">
                          edited
                        </span>
                      ) : null}

                      {msg.ttlSeconds ? (
                        <span
                          title={`Auto-deletes in ${msg.ttlSeconds}s`}
                          className="inline-flex items-center gap-0.5 text-[10px] text-accent-cyan opacity-90 font-mono"
                        >
                          <Clock className="w-2.5 h-2.5 inline" />
                          <span>{msg.ttlSeconds}s</span>
                        </span>
                      ) : null}

                      {isMessagePinned(msg.id) && (
                        <span title="Pinned message" className="inline-flex items-center text-amber-400">
                          <Pin className="w-2.5 h-2.5 inline" />
                        </span>
                      )}

                      {/* Channel Message Views & Forwards Counter (tdesktop parity) */}
                      {typeof msg.views === 'number' && (
                        <span
                          title={`${msg.views.toLocaleString()} views`}
                          className="inline-flex items-center gap-0.5 text-gray-400 opacity-80"
                        >
                          <Eye className="w-2.5 h-2.5 inline" />
                          <span className="text-[9px] font-mono">
                            {msg.views >= 1000000
                              ? `${(msg.views / 1000000).toFixed(1)}M`
                              : msg.views >= 1000
                              ? `${(msg.views / 1000).toFixed(1)}K`
                              : msg.views}
                          </span>
                        </span>
                      )}
                      {typeof msg.forwards === 'number' && msg.forwards > 0 && (
                        <span
                          title={`${msg.forwards.toLocaleString()} shares`}
                          className="inline-flex items-center gap-0.5 text-gray-400 opacity-80"
                        >
                          <Forward className="w-2.5 h-2.5 inline" />
                          <span className="text-[9px] font-mono">
                            {msg.forwards >= 1000 ? `${(msg.forwards / 1000).toFixed(1)}K` : msg.forwards}
                          </span>
                        </span>
                      )}

                      <span
                        title={new Date(msg.date < 1e11 ? msg.date * 1000 : msg.date).toLocaleString([], {
                          dateStyle: 'full',
                          timeStyle: 'medium',
                        })}
                        className="cursor-default"
                      >
                        {(savedSearchQuery || searchQuery) && !isSameDay(msg.date, Date.now()) && (
                          <span className="opacity-75 font-mono text-[9px] mr-1">
                            {new Date(msg.date < 1e11 ? msg.date * 1000 : msg.date).toLocaleDateString([], { month: 'short', day: 'numeric' })}{' '}
                          </span>
                        )}
                        {formatMessageTime(msg.date)}
                      </span>
                      {msg.isOutgoing && (() => {
                        const isRead = Boolean(
                          chat?.isSavedMessages ||
                          chat?.id === 'me' ||
                          msg.isRead === true ||
                          (chat?.readOutboxMaxId !== undefined && chat.readOutboxMaxId > 0 && msg.id <= chat.readOutboxMaxId)
                        )

                        return isRead ? (
                          <span title={t('chat.message_read') || 'Read'} className="inline-flex items-center">
                            <CheckCheck className="w-3 h-3 inline text-accent-cyan" />
                          </span>
                        ) : (
                          <span title={t('chat.message_sent') || 'Sent'} className="inline-flex items-center">
                            <Check className="w-3 h-3 inline text-gray-400 opacity-80" />
                          </span>
                        )
                      })()}
                    </div>
                  </div>

                  {/* Bot Inline Keyboard Buttons - Rendered SEPARATELY below message bubble */}
                    {msg.replyMarkup &&
                      msg.replyMarkup._ !== 'replyKeyboardMarkup' &&
                      msg.replyMarkup.rows &&
                      msg.replyMarkup.rows.length > 0 && (
                        <div className="mt-1.5 w-full space-y-1.5">
                          {msg.replyMarkup.rows.map((row, rIdx) => (
                            <div
                              key={rIdx}
                              className="grid gap-1.5 w-full"
                              style={{ gridTemplateColumns: `repeat(${Math.max(1, row.length)}, minmax(0, 1fr))` }}
                            >
                              {row.map((btn, bIdx) => {
                                const btnIsRtl = isRTL(btn.text)
                                const btnId = `${msg.id}_${rIdx}_${bIdx}`
                                const isCalling = callingBotBtnId === btnId

                                const styleClass = getBotButtonStyleClass(btn.style, 'inline')

                                return (
                                  <button
                                    key={bIdx}
                                    dir={btnIsRtl ? 'rtl' : 'ltr'}
                                    type="button"
                                    disabled={isCalling}
                                    onClick={async (e) => {
                                      e.stopPropagation()
                                      if (btn.url) {
                                        if (btn.webAppUrl || (btn as any).isMiniApp || btn.url.includes('#tgWebAppData') || btn.url.includes('tgWebApp')) {
                                          handleLaunchMiniApp(btn.webAppUrl || btn.url, btn.text)
                                          return
                                        }
                                        handleSafeOpenUrl(btn.url)
                                        return
                                      }
                                      if (btn.type === 'switch_inline' || btn.switchInlineQuery !== undefined) {
                                        const botHandle = chat?.username ? `@${chat.username}` : (msg.senderName ? `@${msg.senderName}` : '@bot')
                                        const queryText = `${botHandle} ${btn.switchInlineQuery || ''}`.trim() + ' '
                                        if (btn.switchInlineQueryCurrentChat) {
                                          setInputText(queryText)
                                          showToast(`Inline query: ${queryText}`)
                                        } else {
                                          await copyTextToClipboard(queryText)
                                          showToast(`Copied inline query: ${queryText}`)
                                        }
                                        return
                                      }
                                      if (btn.type === 'buy') {
                                        showToast(`Invoice Checkout: ${btn.text} (Telegram Payments & Star Invoices)`)
                                        return
                                      }
                                      if (btn.type === 'game' || btn.type === 'callback_game' || (btn as any).isGame) {
                                        setGameScoreModalState({
                                          isOpen: true,
                                          messageId: msg.id,
                                          gameTitle: btn.text || 'Game',
                                        })
                                        return
                                      }
                                      if (btn.type === 'copy' || (btn as any).copyText !== undefined) {
                                        await copyTextToClipboard((btn as any).copyText || btn.text)
                                        showToast(t('common.copied') || 'Copied to clipboard')
                                        return
                                      }

                                      // Default for inline keyboard buttons: Bot Callback Query!
                                      // An inline button under a message bubble MUST NEVER be sent as a user chat message.
                                      setCallingBotBtnId(btnId)
                                      try {
                                        const res = await window.guidegram?.sendBotCallbackQuery?.(
                                          msg.accountId,
                                          msg.chatId,
                                          msg.id,
                                          btn.data || '',
                                          rIdx,
                                          bIdx
                                        )
                                        if (res?.alert && res.message) {
                                          alert(res.message)
                                        } else if (res?.message) {
                                          showToast(res.message)
                                        } else if (res?.url) {
                                          handleSafeOpenUrl(res.url)
                                        }
                                      } catch (cbErr: any) {
                                        showToast(t('bot.callback_error', { error: cbErr?.message || 'Unknown' }))
                                      } finally {
                                        setCallingBotBtnId(null)
                                      }
                                    }}
                                    onContextMenu={async (e) => {
                                      if (btn.data && copyCallbackData) {
                                        e.preventDefault()
                                        e.stopPropagation()
                                        await copyTextToClipboard(btn.data)
                                        showToast(`Copied callback data: "${btn.data}"`)
                                      }
                                    }}
                                    title={
                                      btn.data
                                        ? `Callback: ${btn.data} (Click to execute)`
                                        : btn.url
                                        ? `Open ${btn.url}`
                                        : undefined
                                    }
                                    className={`w-full min-w-0 min-h-[38px] px-3 py-2 rounded-xl text-xs font-semibold transition-all duration-200 active:scale-[0.97] border flex items-center justify-center gap-1.5 cursor-pointer select-none ${styleClass}`}
                                  >
                                    {isCalling ? (
                                      <div className="w-3.5 h-3.5 border-2 border-primary-400 border-t-transparent rounded-full animate-spin shrink-0" />
                                    ) : null}
                                    {btn.iconCustomEmojiId && (
                                      <CustomEmojiView
                                        accountId={msg.accountId || chat?.accountId || ''}
                                        documentId={btn.iconCustomEmojiId}
                                        className="w-4 h-4 inline-block align-middle shrink-0"
                                      />
                                    )}
                                    <span className="truncate">
                                      <FlagText text={btn.text} />
                                    </span>
                                    {btn.url && (
                                      <ExternalLink className="w-3 h-3 text-gray-300 shrink-0" />
                                    )}
                                    {btn.data && copyCallbackData && (
                                      <span className="text-[9px] px-1 py-0.2 bg-black/40 rounded text-accent-cyan font-mono shrink-0">
                                        DATA
                                      </span>
                                    )}
                                  </button>
                                )
                              })}
                            </div>
                          ))}
                        </div>
                      )}
                  </div>

                  {/* Incoming Message Action Bar - Vertical Floating Glassmorphic Menu on Right */}
                  {!msg.isOutgoing && (
                    <div className={`opacity-0 translate-y-1.5 scale-95 group-hover:opacity-100 group-hover:translate-y-0 group-hover:scale-100 ${activeReactionPickerMsgId === msg.id ? '!opacity-100 !pointer-events-auto !translate-y-0 !scale-100' : ''} absolute top-0 left-full ml-2 z-30 transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] pointer-events-none group-hover:pointer-events-auto flex flex-col items-center gap-0.5 bg-dark-850/95 p-1 rounded-2xl border border-white/15 group-hover:backdrop-blur-xl group-hover:shadow-2xl origin-top-left ${isSelectionMode ? '!hidden' : ''}`}>
                      {/* Reaction Picker Button */}
                      {allowedReactions.length > 0 && (
                        <div className="relative">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              setActiveReactionPickerMsgId((prev) => (prev === msg.id ? null : msg.id))
                              setShowAllReactions(false)
                            }}
                            title="Add reaction"
                            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                              activeReactionPickerMsgId === msg.id
                                ? 'text-amber-400 bg-dark-750'
                                : 'text-gray-400 hover:text-amber-400 hover:bg-dark-750'
                            }`}
                          >
                            <Smile className="w-3.5 h-3.5" />
                          </button>
                          <AnimatePresence>
                            {activeReactionPickerMsgId === msg.id && (
                              <motion.div
                                initial={{ opacity: 0, scale: 0.85, y: 8 }}
                                animate={{ opacity: 1, scale: 1, y: 0 }}
                                exit={{ opacity: 0, scale: 0.88, y: 6 }}
                                transition={{ type: 'spring', stiffness: 460, damping: 26, mass: 0.6 }}
                                onClick={(e) => e.stopPropagation()}
                                className="absolute bottom-full mb-2 left-0 z-50 p-2 rounded-2xl bg-dark-850/98 backdrop-blur-xl border border-white/15 shadow-2xl reaction-picker-spring"
                              >
                                <div className="flex items-center gap-1 flex-wrap max-w-[220px]">
                                  {allowedReactions.slice(0, showAllReactions ? 36 : 6).map((emoji: string) => {
                                    const isChosen = (reactionOverrides[msg.id] ?? msg.reactions ?? []).some(
                                      (r) => r.emoji === emoji && r.chosen
                                    )
                                    return (
                                      <motion.button
                                        key={emoji}
                                        type="button"
                                        whileHover={{ scale: 1.3 }}
                                        whileTap={{ scale: 0.85 }}
                                        transition={{ type: 'spring', stiffness: 500, damping: 20 }}
                                        onClick={(e) => {
                                          triggerReactionBurst(e.clientX, e.clientY, emoji)
                                          handleToggleReaction(msg, emoji)
                                          setActiveReactionPickerMsgId(null)
                                        }}
                                        className={`transition-all text-sm cursor-pointer p-1 rounded-xl ${
                                          isChosen ? 'bg-primary-500/30 ring-1 ring-primary-400 reaction-burst-pop' : 'hover:bg-white/10'
                                        }`}
                                        title={`${isChosen ? 'Remove' : 'React with'} ${emoji}`}
                                      >
                                        {emoji}
                                      </motion.button>
                                    )
                                  })}
                                  {allowedReactions.length > 6 && !showAllReactions && (
                                    <button
                                      type="button"
                                      onClick={() => setShowAllReactions(true)}
                                      className="p-1 rounded-xl text-gray-400 hover:text-white hover:bg-white/10 text-xs font-bold transition-colors cursor-pointer"
                                      title="Show all reactions"
                                    >
                                      +{allowedReactions.length - 6}
                                    </button>
                                  )}
                                  {/* Star / Paid Reaction button */}
                                  <motion.button
                                    type="button"
                                    whileHover={{ scale: 1.25 }}
                                    whileTap={{ scale: 0.88 }}
                                    transition={{ type: 'spring', stiffness: 500, damping: 20 }}
                                    onClick={() => {
                                      setActiveReactionPickerMsgId(null)
                                      setPaidReactionModalState({ isOpen: true, messageId: msg.id })
                                    }}
                                    className="p-1 rounded-xl text-amber-400 hover:text-amber-300 hover:bg-amber-500/20 text-xs font-bold transition-all cursor-pointer flex items-center justify-center shadow-xs"
                                    title={t('stars.send_star_reaction')}
                                  >
                                    ⭐️
                                  </motion.button>
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      )}

                      {/* Reply Button (Feature 15) */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          setReplyMessage(msg)
                          setTimeout(() => textareaRef.current?.focus(), 50)
                        }}
                        title="Reply to message"
                        className="p-1.5 rounded-lg text-gray-400 hover:text-primary-400 hover:bg-dark-750 transition-colors cursor-pointer"
                      >
                        <Reply className="w-3.5 h-3.5" />
                      </button>
                      {quickForwardToSaved && onQuickForwardToSaved && (
                        <button
                          type="button"
                          onClick={async (e) => {
                            e.stopPropagation()
                            const ok = await onQuickForwardToSaved(msg)
                            if (ok !== false) {
                              showToast('Forwarded to Saved Messages!')
                            } else {
                              showToast('Failed to forward to Saved Messages')
                            }
                          }}
                          title="Quick Forward to Saved Messages (Ctrl+Click on message)"
                          className="p-1.5 rounded-lg text-gray-400 hover:text-accent-cyan hover:bg-dark-750 transition-colors cursor-pointer"
                        >
                          <Bookmark className="w-3.5 h-3.5" />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          onOpenDirectForward(msg)
                        }}
                        title="Direct Forward without Quote (Alt+F)"
                        className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-dark-750 transition-colors cursor-pointer"
                      >
                        <Forward className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={async (e) => {
                          e.stopPropagation()
                          const richText = msg.richMessage ? extractRichMessageText(msg.richMessage) : ''
                          const plainText = msg.text?.trim() || ''
                          const textToCopy = plainText && richText && !richText.includes(plainText)
                            ? `${plainText}\n\n${richText}`
                            : (plainText || richText)
                          if (!textToCopy) {
                            showToast(`Message #${msg.id} has no text to copy`)
                            return
                          }
                          const ok = await copyTextToClipboard(textToCopy)
                          if (ok) {
                            showToast(`Copied message #${msg.id} text`)
                          } else {
                            showToast('Failed to copy text')
                          }
                        }}
                        title="Copy Text (Alt+C)"
                        className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-dark-750 transition-colors cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>

                      {/* Edit Own Message Button */}
                      {!msg.isService &&
                        (msg.isOutgoing || chat?.isSavedMessages || chat?.id === 'saved_messages') &&
                        (Boolean(msg.text?.trim()) || Boolean(msg.mediaType || msg.mediaUrl)) && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              editingDraftBackupRef.current = inputText
                              setEditingMessage(msg)
                              setReplyMessage(null)
                              setInputText(msg.text || '')
                              setTimeout(() => textareaRef.current?.focus(), 50)
                            }}
                            title={!msg.text?.trim() && (msg.mediaType || msg.mediaUrl) ? (t('chat.add_caption') || 'Add Caption') : (t('chat.edit_message') || 'Edit Message')}
                            className="p-1.5 rounded-lg text-gray-400 hover:text-accent-cyan hover:bg-dark-750 transition-colors cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        )}

                      {/* Translate Button (MTProto messages.translateText) */}
                      {msg.text && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            handleTranslateMessage(msg.id)
                          }}
                          disabled={translatingIds[msg.id]}
                          title="Translate to Persian (Alt+T)"
                          className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                            translations[msg.id]
                              ? 'text-accent-cyan bg-accent-cyan/15'
                              : 'text-gray-400 hover:text-accent-cyan hover:bg-dark-750'
                          }`}
                        >
                          <Languages className={`w-3.5 h-3.5 ${translatingIds[msg.id] ? 'animate-spin text-accent-cyan' : ''}`} />
                        </button>
                      )}

                      {onDeleteMessage && canDeleteMessage(msg) && (
                        <button
                          type="button"
                          onClick={async (e) => {
                            e.stopPropagation()
                            const confirmMsg = alwaysDeleteBoth
                              ? `Delete message #${msg.id} for both sides?`
                              : `Delete message #${msg.id}?`
                            if (window.confirm(confirmMsg)) {
                              const ok = await handleDeleteWithThanos(msg, e)
                              if (ok !== false) {
                                showToast(`Deleted message #${msg.id}`)
                              } else {
                                showToast('Failed to delete message')
                              }
                            }
                          }}
                          title={alwaysDeleteBoth ? 'Delete for everyone' : 'Delete message'}
                          className="p-1.5 rounded-lg text-gray-400 hover:text-accent-rose hover:bg-dark-750 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}

                      {/* Select Message Button */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          toggleSelectMessage(msg.id)
                        }}
                        title={isSelected ? t('chat.deselect') || 'Deselect' : t('chat.select') || 'Select'}
                        className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                          isSelected
                            ? 'text-primary-400 bg-primary-500/20'
                            : 'text-gray-400 hover:text-primary-400 hover:bg-dark-750'
                        }`}
                      >
                        <CheckSquare className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  {/* Incoming Selection Checkbox */}
                  {!msg.isOutgoing && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        toggleSelectMessage(msg.id)
                      }}
                      title={isSelected ? t('chat.deselect') || 'Deselect' : t('chat.select') || 'Select'}
                      className={`self-end mb-1.5 shrink-0 p-0.5 rounded-lg transition-all duration-150 cursor-pointer ${
                        isSelectionMode
                          ? 'opacity-100 scale-100'
                          : 'opacity-0 group-hover:opacity-100 scale-90 group-hover:scale-100'
                      }`}
                    >
                      <div
                        className={`w-5 h-5 rounded-md flex items-center justify-center transition-all ${
                          isSelected
                            ? 'bg-primary-500 border border-primary-400 text-white shadow-xs shadow-primary-500/30'
                            : 'border-2 border-gray-400/60 hover:border-primary-400 bg-dark-850/80 backdrop-blur-xs text-transparent hover:bg-primary-500/15'
                        }`}
                      >
                        <Check className={`w-3.5 h-3.5 stroke-[2.5] transition-transform ${isSelected ? 'scale-100 text-white' : 'scale-75 opacity-0'}`} />
                      </div>
                    </button>
                  )}
                </div>
              </div>
            </React.Fragment>
          )
        })
        )}
        {streamingDrafts.map((draft) => {
          const draftDir: 'rtl' | 'ltr' | 'auto' = draft.text
            ? detectTextDirection(draft.text)
            : typeof draft.richMessage?.rtl === 'boolean'
            ? draft.richMessage.rtl
              ? 'rtl'
              : 'ltr'
            : 'auto'
          return (
            <div key={`stream-${draft.draftId}`} className="flex w-full justify-start px-1 py-1 animate-in fade-in duration-150">
              <div
                dir={draftDir}
                className={`max-w-[78%] rounded-2xl bg-dark-800/90 border border-primary-500/35 px-3.5 py-2.5 text-sm text-gray-100 shadow-lg backdrop-blur-sm ${
                  draftDir === 'rtl' ? 'text-right font-persian' : draftDir === 'ltr' ? 'text-left font-latin' : ''
                }`}
              >
                {draft.richMessage && draft.richMessage.blocks && draft.richMessage.blocks.length > 0 ? (
                  <RichMessageRenderer
                    rich={draft.richMessage}
                    accountId={chat?.accountId}
                    isRtl={draftDir === 'auto' ? undefined : draftDir === 'rtl'}
                    onSafeOpenUrl={handleSafeOpenUrl}
                    onSelectUserOrChat={onSelectUserOrChat}
                  />
                ) : draft.text ? (
                  <div
                    dir={draftDir}
                    className={`whitespace-pre-wrap break-words leading-relaxed ${
                      draftDir === 'rtl' ? 'text-right font-persian' : draftDir === 'ltr' ? 'text-left font-latin' : ''
                    }`}
                  >
                    {renderFormattedText(draft.text, draft.entities, chat?.accountId)}
                    <span className="inline-block w-1.5 h-4 ml-1 align-middle bg-primary-400 animate-pulse rounded-xs" />
                  </div>
                ) : null}
                <div className="mt-1 flex items-center gap-1.5 text-[10px] text-primary-300/80 font-medium">
                  <span className="w-1.5 h-1.5 rounded-full bg-primary-400 animate-ping" />
                  <span>Streaming…</span>
                </div>
              </div>
            </div>
          )
        })}
        <div ref={messagesEndRef} />
      </div>

      {/* Floating Scroll to Bottom Button (↓) with Unread Count (Pinned to Outer Wrapper) */}
      <AnimatePresence>
        {showScrollBottom && (
          <motion.button
            type="button"
            initial={{ opacity: 0, scale: 0.6, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.7, y: 12 }}
            transition={{ type: 'spring', stiffness: 420, damping: 24, mass: 0.7 }}
            whileHover={{ scale: 1.08 }}
            whileTap={{ scale: 0.92 }}
            onClick={handleScrollToBottom}
            className="absolute bottom-4 right-5 z-30 w-11 h-11 rounded-full bg-dark-800/95 hover:bg-dark-750 text-gray-200 hover:text-white border border-white/10 shadow-2xl backdrop-blur-md flex items-center justify-center group cursor-pointer scroll-bottom-bounce select-none"
            title="Scroll to bottom"
          >
            <ChevronDown className="w-5 h-5 group-hover:translate-y-0.5 transition-transform text-gray-300 group-hover:text-white" />
            {unreadScrollCount > 0 && (
              <motion.span
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', stiffness: 500, damping: 20 }}
                className="absolute -top-1.5 -right-1.5 min-w-5 h-5 px-1 rounded-full bg-primary-500 text-white text-[10px] font-bold flex items-center justify-center shadow-glow border-2 border-dark-900"
              >
                {unreadScrollCount > 99 ? '99+' : unreadScrollCount}
              </motion.span>
            )}
          </motion.button>
        )}
      </AnimatePresence>

      {/* Telegram Desktop Floating Sticky Date Badge & Advanced Date Navigator */}
      <AnimatePresence>
        {(showFloatingDate || isDateNavOpen) && floatingScrollDate && (
          <motion.div
            initial={{ opacity: 0, y: -20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -16, scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 450, damping: 25 }}
            onMouseEnter={() => {
              isFloatingDateHoveredRef.current = true
              if (floatingDateTimerRef.current) clearTimeout(floatingDateTimerRef.current)
            }}
            onMouseLeave={() => {
              isFloatingDateHoveredRef.current = false
              floatingDateTimerRef.current = setTimeout(() => {
                if (!isDateNavOpen) setShowFloatingDate(false)
              }, 1800)
            }}
            className="absolute top-3 left-1/2 -translate-x-1/2 z-30 flex items-center justify-center select-none"
          >
            <button
              type="button"
              onClick={() => setIsDateNavOpen((prev) => !prev)}
              className="px-3.5 py-1.5 rounded-full bg-dark-900/90 hover:bg-dark-800 text-gray-200 hover:text-white border border-white/10 hover:border-accent-cyan/40 shadow-2xl backdrop-blur-md flex items-center gap-2 cursor-pointer transition-all hover:scale-105 active:scale-95 group"
              title="Click to jump to a specific date"
            >
              <Calendar className="w-3.5 h-3.5 text-accent-cyan group-hover:rotate-6 transition-transform" />
              <span className="text-xs font-semibold tracking-wide">
                {formatFloatingDate(floatingScrollDate)}
              </span>
              <ChevronDown
                className={`w-3 h-3 text-gray-400 group-hover:text-cyan-400 transition-transform ${
                  isDateNavOpen ? 'rotate-180' : ''
                }`}
              />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Advanced Date Navigator Popover */}
      <AnimatePresence>
        {isDateNavOpen && (
          <>
            <div
              className="fixed inset-0 z-35 bg-black/20 backdrop-blur-[1px]"
              onClick={() => setIsDateNavOpen(false)}
            />
            <motion.div
              initial={{ opacity: 0, y: -12, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.95 }}
              transition={{ type: 'spring', stiffness: 420, damping: 25 }}
              className="absolute top-14 left-1/2 -translate-x-1/2 z-40 w-84 p-4 rounded-2xl bg-dark-900/95 border border-white/10 shadow-2xl backdrop-blur-xl flex flex-col gap-3"
            >
              {/* Header */}
              <div className="flex items-center justify-between pb-2 border-b border-white/10">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-accent-cyan" />
                  <span className="text-xs font-bold text-white">{isFa ? "پرش به تاریخ" : "Jump to Date"}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsDateNavOpen(false)}
                  className="p-1 rounded-lg hover:bg-white/10 text-gray-400 hover:text-white transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Current View Date Banner */}
              {floatingScrollDate && (
                <div className="p-2.5 rounded-xl bg-white/5 border border-white/5 flex flex-col gap-0.5">
                  <span className="text-[10px] text-gray-400 font-medium">{isFa ? "تاریخ پیام فعلی در کادر:" : "Current visible date:"}</span>
                  <span className="text-xs font-bold text-accent-cyan">
                    {new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
                      weekday: 'long',
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric',
                    }).format(floatingScrollDate)}
                  </span>
                  <span className="text-[10px] text-gray-400 font-mono">
                    {new Intl.DateTimeFormat('en-US', {
                      weekday: 'short',
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric',
                    }).format(floatingScrollDate)}
                  </span>
                </div>
              )}

              {/* Quick Presets Grid */}
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => handleJumpToPreset('today')}
                  className="px-2.5 py-1.5 rounded-lg bg-dark-800 hover:bg-dark-750 text-gray-300 hover:text-white text-[11px] font-medium border border-white/5 transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <Clock className="w-3 h-3 text-accent-cyan" />
                  <span>{isFa ? "امروز (Today)" : "Today"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleJumpToPreset('yesterday')}
                  className="px-2.5 py-1.5 rounded-lg bg-dark-800 hover:bg-dark-750 text-gray-300 hover:text-white text-[11px] font-medium border border-white/5 transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <Clock className="w-3 h-3 text-amber-400" />
                  <span>{isFa ? "دیروز (Yesterday)" : "Yesterday"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleJumpToPreset('week')}
                  className="px-2.5 py-1.5 rounded-lg bg-dark-800 hover:bg-dark-750 text-gray-300 hover:text-white text-[11px] font-medium border border-white/5 transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <Calendar className="w-3 h-3 text-emerald-400" />
                  <span>{isFa ? "۱ هفته پیش" : "1 Week Ago"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleJumpToPreset('month')}
                  className="px-2.5 py-1.5 rounded-lg bg-dark-800 hover:bg-dark-750 text-gray-300 hover:text-white text-[11px] font-medium border border-white/5 transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <Calendar className="w-3 h-3 text-indigo-400" />
                  <span>{isFa ? "۱ ماه پیش" : "1 Month Ago"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleJumpToPreset('threeMonths')}
                  className="px-2.5 py-1.5 rounded-lg bg-dark-800 hover:bg-dark-750 text-gray-300 hover:text-white text-[11px] font-medium border border-white/5 transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <Calendar className="w-3 h-3 text-violet-400" />
                  <span>{isFa ? "۳ ماه پیش" : "3 Months Ago"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleJumpToPreset('first')}
                  className="px-2.5 py-1.5 rounded-lg bg-dark-800 hover:bg-dark-750 text-gray-300 hover:text-white text-[11px] font-medium border border-white/5 transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <ChevronUp className="w-3 h-3 text-pink-400" />
                  <span>{isFa ? "اولین پیام چت" : "First Message"}</span>
                </button>
              </div>

              {/* Custom Date Picker */}
              <div className="pt-2 border-t border-white/10 flex flex-col gap-1.5">
                <label className="text-[10px] text-gray-400 font-medium">
                  {isFa ? "انتخاب تاریخ تقویم (Calendar Date):" : "Select Calendar Date:"}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="date"
                    value={targetJumpDate}
                    onChange={(e) => setTargetJumpDate(e.target.value)}
                    className="flex-1 bg-black/50 border border-white/10 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-accent-cyan transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (targetJumpDate) {
                        const tEpoch = new Date(targetJumpDate).getTime()
                        handleJumpToTimestamp(tEpoch)
                      }
                    }}
                    disabled={!targetJumpDate}
                    className="px-3 py-1.5 rounded-xl bg-accent-cyan hover:bg-cyan-400 disabled:opacity-50 text-dark-950 font-bold text-xs transition-all cursor-pointer"
                  >
                    {isFa ? 'برو' : 'Go'}
                  </button>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>

      {/* 3. Input Box OR Broadcast Channel Bottom Action Bar */}
      <div className="shrink-0 bg-dark-900/95 border-t border-white/10 backdrop-blur-xl relative z-30">
        {/* Docked Reply Bar above Input (Feature 15) */}
        {replyMessage && (
          <div className="px-4 py-2 bg-dark-800/90 border-b border-white/10 flex items-center justify-between gap-3 animate-in slide-in-from-bottom-2 duration-150 backdrop-blur-md">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              {/* Vertical Accent Line */}
              <div className="w-1 self-stretch bg-primary-500 rounded-full shrink-0" />

              {/* Mini Thumbnail or Media Icon */}
              {(() => {
                const thumbUrl =
                  downloadedMedia[`${replyMessage.id}_thumb`] ||
                  downloadedMedia[replyMessage.id] ||
                  replyMessage.mediaUrl ||
                  replyMessage.strippedThumb
                if (
                  replyMessage.mediaType === 'photo' ||
                  replyMessage.mediaType === 'video' ||
                  replyMessage.mediaType === 'sticker' ||
                  thumbUrl
                ) {
                  return (
                    <div className="w-9 h-9 rounded-lg overflow-hidden bg-black/40 border border-white/10 shrink-0 flex items-center justify-center">
                      {thumbUrl ? (
                        <img
                          src={thumbUrl}
                          alt=""
                          onError={(e) => {
                            ;(e.currentTarget as HTMLElement).style.display = 'none'
                          }}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-3.5 h-3.5 border-2 border-primary-500 border-t-transparent rounded-full animate-spin" />
                      )}
                    </div>
                  )
                }
                if (replyMessage.isVoice || replyMessage.mediaType === 'voice') {
                  return (
                    <div className="w-9 h-9 rounded-lg bg-accent-violet/15 text-accent-violet border border-accent-violet/20 shrink-0 flex items-center justify-center">
                      <Mic className="w-4 h-4" />
                    </div>
                  )
                }
                if (replyMessage.mediaType === 'document') {
                  return (
                    <div className="w-9 h-9 rounded-lg bg-accent-cyan/15 text-accent-cyan border border-accent-cyan/20 shrink-0 flex items-center justify-center">
                      <FileText className="w-4 h-4" />
                    </div>
                  )
                }
                return null
              })()}

              {/* Author & Text Snippet */}
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-semibold text-primary-400 truncate flex items-center gap-1.5">
                  <Reply className="w-3 h-3 shrink-0" />
                  <span>Reply to {replyMessage.senderName || (replyMessage.isOutgoing ? 'You' : 'User')}</span>
                </div>
                <div
                  dir={isRTL(replyMessage.text) ? 'rtl' : 'ltr'}
                  className="text-xs text-gray-300 truncate font-normal leading-normal"
                >
                  {replyMessage.text ? (
                    renderFormattedText(replyMessage.text, replyMessage.entities, chat?.accountId)
                  ) : replyMessage.mediaType === 'photo' ? (
                    'Photo'
                  ) : replyMessage.mediaType === 'video' ? (
                    'Video'
                  ) : replyMessage.isVoice || replyMessage.mediaType === 'voice' ? (
                    `Voice message${replyMessage.mediaDuration ? ` (${formatDuration(replyMessage.mediaDuration)})` : ''}`
                  ) : replyMessage.mediaFileName ? (
                    replyMessage.mediaFileName
                  ) : (
                    'Media message'
                  )}
                </div>
              </div>
            </div>

            {/* Cancel Dismiss Button */}
            <button
              type="button"
              onClick={() => setReplyMessage(null)}
              className="p-1.5 text-gray-400 hover:text-white hover:bg-white/10 rounded-xl transition-colors cursor-pointer shrink-0"
              title="Cancel reply (Esc)"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Edit Message Bar above Input */}
        {editingMessage && (
          <div className="px-4 py-2 bg-accent-cyan/10 border-b border-accent-cyan/20 flex items-center justify-between gap-3 animate-in slide-in-from-bottom-2 duration-150 backdrop-blur-md">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div className="w-1 self-stretch bg-accent-cyan rounded-full shrink-0" />
              <Pencil className="w-4 h-4 text-accent-cyan shrink-0" />
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-semibold text-accent-cyan">
                  {!editingMessage.text?.trim() && (editingMessage.mediaType || editingMessage.mediaUrl)
                    ? (t('chat.add_caption') || 'Add caption')
                    : (t('chat.edit_message') || 'Editing message')}
                </div>
                <div
                  dir={isRTL(editingMessage.text) ? 'rtl' : 'ltr'}
                  className="text-xs text-gray-300 truncate font-normal leading-normal"
                >
                  {editingMessage.text || (editingMessage.mediaType === 'video' ? 'Video' : editingMessage.mediaType === 'photo' ? 'Photo' : 'Media message')}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setEditingMessage(null)
                setInputText(editingDraftBackupRef.current)
                setTimeout(() => textareaRef.current?.focus(), 50)
              }}
              className="p-1.5 text-gray-400 hover:text-white hover:bg-white/10 rounded-xl transition-colors cursor-pointer shrink-0"
              title="Cancel editing (Esc)"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Feature 22: Docked Interactive Composer Link Preview Bar */}
        {(() => {
          const detectedUrl = extractFirstUrl(inputText)
          if (!detectedUrl || detectedUrl === dismissedComposerUrl) return null
          return (
            <ComposerLinkPreviewBar
              url={detectedUrl}
              onDismiss={() => setDismissedComposerUrl(detectedUrl)}
              onSafeOpen={handleSafeOpenUrl}
            />
          )
        })()}

        {/* Suggest Sending Large Texts as Files (Telegram Desktop v6.7.8) */}
        {inputText.length > 4096 && (
          <div className="px-4 py-2 bg-amber-500/10 border-b border-amber-500/20 flex items-center justify-between gap-3 text-xs text-amber-200 animate-in slide-in-from-bottom-2 duration-150">
            <div className="flex items-center gap-2 min-w-0">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
              <div className="min-w-0">
                <span className="font-semibold text-amber-300">Message is very large ({inputText.length} / 4096 chars)</span>
                <p className="text-[10px] text-amber-200/80">Telegram limits individual text messages to 4096 characters.</p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleSendAsFile}
                className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 hover:text-white font-medium text-[11px] transition-colors cursor-pointer flex items-center gap-1 border border-amber-500/30"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Send as .txt File</span>
              </button>
              <button
                type="button"
                onClick={handleSendSplit}
                className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-gray-200 hover:text-white font-medium text-[11px] transition-colors cursor-pointer flex items-center gap-1 border border-white/10"
              >
                <Split className="w-3.5 h-3.5" />
                <span>Split ({Math.ceil(inputText.length / 4000)} parts)</span>
              </button>
            </div>
          </div>
        )}

        {/* Attachment Staging Tray (Feature 17) */}
        {stagedAttachments.length > 0 && (
          <div className="px-4 py-2 bg-dark-800/90 border-b border-white/5 flex items-center gap-2 overflow-x-auto">
            {stagedAttachments.map((item, idx) => (
              <div
                key={idx}
                className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-dark-750 border border-white/10 text-xs text-gray-200 shrink-0 group animate-in fade-in"
              >
                {item.type === 'media' ? (
                  <Image className="w-3.5 h-3.5 text-primary-400 shrink-0" />
                ) : item.type === 'audio' ? (
                  <Music className="w-3.5 h-3.5 text-accent-violet shrink-0" />
                ) : (
                  <FileText className="w-3.5 h-3.5 text-accent-cyan shrink-0" />
                )}
                <span className="max-w-[140px] truncate font-medium">{item.name}</span>
                {item.type === 'media' && (
                  <button
                    type="button"
                    onClick={() => setEditingAttachment({ index: idx, attachment: item })}
                    className="p-0.5 text-gray-400 hover:text-primary-400 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
                    title="Edit photo (Crop, Rotate, Draw)"
                  >
                    <Wand2 className="w-3 h-3" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleRemoveStagedAttachment(idx)}
                  className="p-0.5 text-gray-400 hover:text-white rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
                  title="Remove attachment"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Upload Progress Bar (Feature 17) */}
        {uploadProgress.isUploading && (
          <div className="px-4 py-2 bg-primary-950/40 border-b border-primary-500/20 flex items-center gap-3 animate-in fade-in">
            <div className="w-4 h-4 border-2 border-primary-400 border-t-transparent rounded-full animate-spin shrink-0" />
            <div className="flex-1">
              <div className="flex justify-between text-[11px] text-gray-300 font-medium mb-1">
                <span>Uploading {uploadProgress.fileName || 'file'}...</span>
                <span>{uploadProgress.percent}%</span>
              </div>
              <div className="w-full bg-dark-900 rounded-full h-1.5 overflow-hidden">
                <div
                  className="bg-primary-500 h-full transition-all duration-150 rounded-full shadow-glow"
                  style={{ width: `${Math.min(100, Math.max(5, uploadProgress.percent))}%` }}
                />
              </div>
            </div>
          </div>
        )}

        {/* Hidden File / Image / Audio Native Pickers (Fallback) */}
        <input
          type="file"
          ref={fileInputRef}
          className="hidden"
          multiple
          onChange={(e) => {
            const files = e.target.files
            if (files && files.length > 0) {
              const newItems: StagedAttachment[] = Array.from(files).map((f) => ({
                path: (f as any).path || f.name,
                name: f.name,
                size: f.size,
                type: 'document',
              }))
              setStagedAttachments((prev) => [...prev, ...newItems])
            }
            setIsAttachMenuOpen(false)
          }}
        />
        <input
          type="file"
          ref={imageInputRef}
          accept="image/*,video/*"
          className="hidden"
          multiple
          onChange={(e) => {
            const files = e.target.files
            if (files && files.length > 0) {
              const newItems: StagedAttachment[] = Array.from(files).map((f) => ({
                path: (f as any).path || f.name,
                name: f.name,
                size: f.size,
                type: 'media',
              }))
              setSendMediaModalState({
                items: newItems,
                initialCaption: inputText.trim(),
              })
            }
            setIsAttachMenuOpen(false)
          }}
        />
        <input
          type="file"
          ref={audioInputRef}
          accept="audio/*"
          className="hidden"
          multiple
          onChange={(e) => {
            const files = e.target.files
            if (files && files.length > 0) {
              const newItems: StagedAttachment[] = Array.from(files).map((f) => ({
                path: (f as any).path || f.name,
                name: f.name,
                size: f.size,
                type: 'audio',
              }))
              setStagedAttachments((prev) => [...prev, ...newItems])
            }
            setIsAttachMenuOpen(false)
          }}
        />

        {isSelectionMode ? (
          <div className="p-3 bg-dark-900/98 backdrop-blur-xl border-t border-white/10 shadow-2xl animate-in fade-in slide-in-from-bottom-2 duration-150">
            <div className="flex items-center justify-between gap-3 max-w-4xl mx-auto flex-wrap sm:flex-nowrap">
              {/* Left: Selected count & Clear */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={clearSelection}
                  title={t('chat.clear_selection') || 'Clear selection (Esc)'}
                  className="p-2 rounded-xl text-gray-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-primary-400 animate-pulse" />
                  <span className="text-sm font-bold text-gray-100">
                    {selectedMessageIds.size === 1
                      ? (t('chat.one_message_selected') || '1 message selected')
                      : (t('chat.messages_selected', { count: formatLocalizedNumber(selectedMessageIds.size) }) || `${selectedMessageIds.size} messages selected`)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={selectAllMessages}
                  className="text-xs text-primary-400 hover:text-primary-300 hover:underline cursor-pointer px-2 py-1 rounded-lg hover:bg-primary-500/10 transition-colors ml-2"
                >
                  {t('chat.select_all') || 'Select All'}
                </button>
              </div>

              {/* Right: Actions (Copy, Save, Forward, Delete) */}
              <div className="flex items-center gap-2 flex-wrap">
                {/* Copy Text */}
                <button
                  type="button"
                  onClick={handleBatchCopyText}
                  title={t('chat.copy_selected_text') || 'Copy Selected Text'}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-dark-800 hover:bg-dark-750 text-gray-200 hover:text-white border border-white/10 transition-all cursor-pointer text-xs font-semibold shadow-xs"
                >
                  <Copy className="w-3.5 h-3.5 text-accent-cyan" />
                  <span className="hidden sm:inline">{t('chat.copy_selected_text') || 'Copy Text'}</span>
                </button>

                {/* Save to Saved Messages */}
                {quickForwardToSaved && onQuickForwardToSaved && (
                  <button
                    type="button"
                    onClick={handleBatchSaveToSaved}
                    title={t('chat.save_selected') || 'Save to Saved Messages'}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-dark-800 hover:bg-dark-750 text-gray-200 hover:text-white border border-white/10 transition-all cursor-pointer text-xs font-semibold shadow-xs"
                  >
                    <Bookmark className="w-3.5 h-3.5 text-accent-cyan" />
                    <span className="hidden sm:inline">{t('chat.save_selected') || 'Save to Saved'}</span>
                  </button>
                )}

                {/* Forward */}
                <button
                  type="button"
                  onClick={handleBatchForward}
                  title={t('chat.forward_selected') || 'Forward Selected'}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary-600 hover:bg-primary-500 text-white transition-all cursor-pointer text-xs font-semibold shadow-md shadow-primary-600/30"
                >
                  <Forward className="w-3.5 h-3.5" />
                  <span>{t('chat.forward_selected') || 'Forward'}</span>
                </button>

                {/* Delete */}
                {onDeleteMessage && canDeleteSelected() && (
                  <button
                    type="button"
                    onClick={handleBatchDelete}
                    title={t('chat.delete_selected') || 'Delete Selected'}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-accent-rose/15 hover:bg-accent-rose/25 text-accent-rose border border-accent-rose/30 transition-all cursor-pointer text-xs font-semibold"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{t('chat.delete_selected') || 'Delete'}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        ) : !editingMessage && (chat.isChannel || chatDetails?.isChannel) && !canSendMessages ? (
          <div className="p-3 flex items-center justify-center">
            <button
              type="button"
              onClick={handleToggleNotifications}
              className={`w-full max-w-sm py-2.5 px-4 rounded-xl font-semibold text-xs transition-all flex items-center justify-center gap-2 cursor-pointer shadow-sm ${
                isMuted
                  ? 'bg-primary-600 hover:bg-primary-500 text-white shadow-glow'
                  : 'bg-dark-800 hover:bg-dark-750 text-gray-300 hover:text-white border border-white/10'
              }`}
            >
              {isMuted ? (
                <>
                  <Volume2 className="w-4 h-4 text-white" />
                  <span>UNMUTE CHANNEL</span>
                </>
              ) : (
                <>
                  <VolumeX className="w-4 h-4 text-gray-400" />
                  <span>MUTE CHANNEL</span>
                </>
              )}
            </button>
          </div>
        ) : (
          <div className="p-3 relative z-30">

            {isRecordingVoice ? (
              <div className="flex items-center gap-3 w-full bg-dark-800/95 border border-red-500/30 rounded-2xl px-4 py-2 shadow-lg animate-in fade-in slide-in-from-bottom-1 duration-150">
                {/* Pulsing red recording indicator & duration */}
                <div className="flex items-center gap-2 shrink-0">
                  <span className="relative flex h-3 w-3">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500" />
                  </span>
                  <span className="font-mono text-xs font-semibold text-red-400 tracking-wider">
                    {formatDuration(recordingDuration)}
                  </span>
                </div>

                {/* Live audio level equalizer bars */}
                <div className="flex-1 flex items-center gap-1 h-6 px-3 overflow-hidden justify-center">
                  {recordingWaveform.map((lvl, idx) => (
                    <div
                      key={idx}
                      style={{ height: `${Math.max(15, Math.min(100, lvl))}%` }}
                      className="w-1 bg-red-400/80 rounded-full transition-all duration-75"
                    />
                  ))}
                </div>

                {/* Cancel button */}
                <button
                  type="button"
                  onClick={handleCancelRecording}
                  disabled={isUploadingVoice}
                  className="p-2 text-gray-400 hover:text-red-400 hover:bg-red-500/10 rounded-xl transition-colors cursor-pointer shrink-0"
                  title="Cancel recording"
                >
                  <Trash2 className="w-4 h-4" />
                </button>

                {/* Send button */}
                <button
                  type="button"
                  onClick={handleStopAndSendRecording}
                  disabled={isUploadingVoice}
                  className="p-2.5 bg-primary-600 hover:bg-primary-500 text-white rounded-xl transition-all shadow-glow flex items-center justify-center cursor-pointer shrink-0"
                  title="Send voice message"
                >
                  {isUploadingVoice ? (
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                </button>
              </div>
            ) : (!canSendMessages && !editingMessage) ? (
              <div className="flex items-center justify-center py-3.5 px-4 bg-dark-850/80 border border-white/5 rounded-2xl text-xs text-gray-400 gap-2">
                <Lock className="w-4 h-4 text-gray-500" />
                <span>{chat.isChannel ? 'Posting in this channel is restricted' : 'Sending messages is not allowed in this group'}</span>
              </div>
            ) : (
              <form onSubmit={handleSend} className="flex items-end gap-2">
                {/* Bot Menu & Command Drawer (Telegram MTProto Layer 180+) */}
                {(chat.isBot || chatDetails?.isBot) && (
                  <BotMenuDrawer
                    chat={chat}
                    chatDetails={chatDetails}
                    menuButton={botMenuButtonState || (chatDetails?.botInfo?.menuButton as any)}
                    commands={botInfoState?.commands?.length ? botInfoState.commands : chatDetails?.botInfo?.commands}
                    inputText={inputText}
                    cursorPosition={textareaRef.current?.selectionEnd ?? undefined}
                    onSendCommand={(cmd: string) => onSendMessage(cmd)}
                    onInsertCommand={(cmd: string) => {
                      setInputText(cmd + ' ')
                      setTimeout(() => textareaRef.current?.focus(), 50)
                    }}
                    onLaunchMiniApp={(url: string, _title?: string) => {
                      handleSafeOpenUrl(url)
                    }}
                  />
                )}

                {/* Paperclip Button with Attachment Popover Toggle */}
                <div className="relative shrink-0">
                  {isAttachMenuOpen && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="absolute bottom-full start-0 mb-2 w-52 bg-dark-850/98 border border-white/10 rounded-2xl shadow-2xl backdrop-blur-xl p-1.5 flex flex-col gap-0.5 z-50 text-xs select-none animate-in fade-in zoom-in-95 duration-100"
                    >
                      {/* 1. Photo or video */}
                      <button
                        type="button"
                        onClick={() => {
                          setIsAttachMenuOpen(false)
                          imageInputRef.current?.click()
                        }}
                        className="flex items-center gap-3 px-3 py-2 rounded-xl text-gray-200 hover:text-white hover:bg-white/10 transition-colors text-left cursor-pointer group"
                      >
                        <div className="w-6 h-6 rounded-lg bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0 group-hover:bg-emerald-500/25 transition-colors">
                          <Image className="w-3.5 h-3.5" />
                        </div>
                        <span className="font-medium text-gray-100">Photo or video</span>
                      </button>

                      {/* 2. Document */}
                      <button
                        type="button"
                        onClick={() => {
                          setIsAttachMenuOpen(false)
                          fileInputRef.current?.click()
                        }}
                        className="flex items-center gap-3 px-3 py-2 rounded-xl text-gray-200 hover:text-white hover:bg-white/10 transition-colors text-left cursor-pointer group"
                      >
                        <div className="w-6 h-6 rounded-lg bg-accent-cyan/15 text-accent-cyan flex items-center justify-center shrink-0 group-hover:bg-accent-cyan/25 transition-colors">
                          <FileText className="w-3.5 h-3.5" />
                        </div>
                        <span className="font-medium text-gray-100">Document</span>
                      </button>

                      {/* 3. Checklist */}
                      <button
                        type="button"
                        onClick={() => {
                          setIsAttachMenuOpen(false)
                          setInputText((prev) => (prev ? prev + '\n[ ] ' : '[ ] Task 1\n[ ] Task 2\n[ ] Task 3'))
                          setTimeout(() => textareaRef.current?.focus(), 50)
                          showToast('Checklist template added')
                        }}
                        className="flex items-center gap-3 px-3 py-2 rounded-xl text-gray-200 hover:text-white hover:bg-white/10 transition-colors text-left cursor-pointer group"
                      >
                        <div className="w-6 h-6 rounded-lg bg-blue-500/15 text-blue-400 flex items-center justify-center shrink-0 group-hover:bg-blue-500/25 transition-colors">
                          <CheckSquare className="w-3.5 h-3.5" />
                        </div>
                        <span className="font-medium text-gray-100">Checklist</span>
                      </button>

                      {/* 4. Article */}
                      <button
                        type="button"
                        onClick={() => {
                          setIsAttachMenuOpen(false)
                          safeOpenExternalUrl('https://telegra.ph')
                        }}
                        className="flex items-center gap-3 px-3 py-2 rounded-xl text-gray-200 hover:text-white hover:bg-white/10 transition-colors text-left cursor-pointer group"
                      >
                        <div className="w-6 h-6 rounded-lg bg-teal-500/15 text-teal-400 flex items-center justify-center shrink-0 group-hover:bg-teal-500/25 transition-colors">
                          <BookOpen className="w-3.5 h-3.5" />
                        </div>
                        <span className="font-medium text-gray-100">Article</span>
                      </button>

                      {/* 5. Location */}
                      <button
                        type="button"
                        onClick={() => {
                          setIsAttachMenuOpen(false)
                          setIsLiveLocationModalOpen(true)
                        }}
                        className="flex items-center gap-3 px-3 py-2 rounded-xl text-gray-200 hover:text-white hover:bg-white/10 transition-colors text-left cursor-pointer group"
                      >
                        <div className="w-6 h-6 rounded-lg bg-rose-500/15 text-rose-400 flex items-center justify-center shrink-0 group-hover:bg-rose-500/25 transition-colors">
                          <MapPin className="w-3.5 h-3.5" />
                        </div>
                        <span className="font-medium text-gray-100">Location</span>
                      </button>

                      {/* 6. Poll & Quiz */}
                      <button
                        type="button"
                        onClick={() => {
                          setIsAttachMenuOpen(false)
                          setIsCreatePollOpen(true)
                        }}
                        className="flex items-center gap-3 px-3 py-2 rounded-xl text-gray-200 hover:text-white hover:bg-white/10 transition-colors text-left cursor-pointer group"
                      >
                        <div className="w-6 h-6 rounded-lg bg-amber-500/15 text-amber-400 flex items-center justify-center shrink-0 group-hover:bg-amber-500/25 transition-colors">
                          <BarChart2 className="w-3.5 h-3.5" />
                        </div>
                        <span className="font-medium text-gray-100">{t('poll.title') || 'Poll & Quiz'}</span>
                      </button>

                      {/* 7. Music */}
                      <button
                        type="button"
                        onClick={() => {
                          setIsAttachMenuOpen(false)
                          audioInputRef.current?.click()
                        }}
                        className="flex items-center gap-3 px-3 py-2 rounded-xl text-gray-200 hover:text-white hover:bg-white/10 transition-colors text-left cursor-pointer group"
                      >
                        <div className="w-6 h-6 rounded-lg bg-accent-violet/15 text-accent-violet flex items-center justify-center shrink-0 group-hover:bg-accent-violet/25 transition-colors">
                          <Music className="w-3.5 h-3.5" />
                        </div>
                        <span className="font-medium text-gray-100">Music</span>
                      </button>
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={!canSendMedia}
                    aria-label="Attach Photo, Video or Document"
                    onClick={() => canSendMedia && setIsAttachMenuOpen((prev) => !prev)}
                    className={`w-10 h-10 rounded-2xl border transition-all duration-150 active:scale-95 shrink-0 flex items-center justify-center ${
                      !canSendMedia
                        ? 'opacity-30 cursor-not-allowed text-gray-600 border-transparent'
                        : isAttachMenuOpen
                        ? 'text-primary-400 bg-primary-500/15 border-primary-500/35 shadow-[0_0_12px_-3px_rgba(32,179,145,0.4)] cursor-pointer'
                        : 'text-gray-400 hover:text-gray-100 bg-white/[0.04] hover:bg-white/[0.08] border-white/[0.07] cursor-pointer'
                    }`}
                    title={!canSendMedia ? 'Sending media is restricted in this group' : 'Attach Photo, Video or Document'}
                  >
                    <Paperclip className="w-4 h-4" />
                  </button>
                </div>

                {/* Media Picker Drawer Toggle Button (Emojis, Stickers & Animated Packs) */}
                <button
                  type="button"
                  disabled={!canSendStickers}
                  aria-label="Emojis, Stickers & Animated Packs"
                  onClick={() => canSendStickers && setIsStickerDrawerOpen((prev) => !prev)}
                  className={`w-10 h-10 rounded-2xl border transition-all duration-150 active:scale-95 shrink-0 flex items-center justify-center ${
                    !canSendStickers
                      ? 'opacity-30 cursor-not-allowed text-gray-600 border-transparent'
                      : isStickerDrawerOpen
                      ? 'text-accent-violet bg-accent-violet/15 border-accent-violet/35 shadow-[0_0_12px_-3px_rgba(139,92,246,0.4)] cursor-pointer'
                      : 'text-gray-400 hover:text-accent-violet bg-white/[0.04] hover:bg-white/[0.08] border-white/[0.07] cursor-pointer'
                  }`}
                  title={!canSendStickers ? 'Sending stickers/emojis is restricted in this group' : 'Emojis, Stickers & Animated Packs'}
                >
                  <Smile className="w-4 h-4" />
                </button>



                {/* Multi-line Auto-expanding Textarea with Telegram Desktop Shortcuts */}
                <div className="flex-1 min-h-[42px] gg-composer-capsule rounded-2xl px-3.5 py-2 flex items-center relative">
                  {/* Floating Contextual Formatting Toolbar (Telegram Desktop v7.0+) */}
                  {formatBar.visible && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="absolute bottom-full left-0 mb-2 bg-dark-850/95 border border-white/10 rounded-2xl shadow-2xl backdrop-blur-md px-2 py-1 flex items-center gap-1 z-40 animate-in fade-in zoom-in-95 duration-100 select-none text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => applyTextFormat('**')}
                        className="p-1.5 rounded-lg text-gray-300 hover:text-white hover:bg-white/10 transition-colors"
                        title="Bold (Ctrl+B)"
                      >
                        <Bold className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => applyTextFormat('__')}
                        className="p-1.5 rounded-lg text-gray-300 hover:text-white hover:bg-white/10 transition-colors"
                        title="Italic (Ctrl+I)"
                      >
                        <Italic className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => applyTextFormat('`')}
                        className="p-1.5 rounded-lg text-gray-300 hover:text-accent-cyan hover:bg-white/10 transition-colors"
                        title="Monospace Code"
                      >
                        <CodeIcon className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => applyTextFormat('~~')}
                        className="p-1.5 rounded-lg text-gray-300 hover:text-white hover:bg-white/10 transition-colors"
                        title="Strikethrough"
                      >
                        <Strikethrough className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => applyTextFormat('||')}
                        className="p-1.5 rounded-lg text-gray-300 hover:text-amber-300 hover:bg-white/10 transition-colors"
                        title="Spoiler"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => applyTextFormat((s) => `> ${s}\n`)}
                        className="p-1.5 rounded-lg text-gray-300 hover:text-primary-400 hover:bg-white/10 transition-colors"
                        title="Quote"
                      >
                        <Quote className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const url = window.prompt('Enter link URL (https://...):')
                          if (url && url.trim()) {
                            applyTextFormat((s) => `[${s}](${url.trim()})`)
                          }
                        }}
                        className="p-1.5 rounded-lg text-gray-300 hover:text-accent-cyan hover:bg-white/10 transition-colors"
                        title="Insert Link"
                      >
                        <LinkIcon className="w-3.5 h-3.5" />
                      </button>
                      <div className="w-px h-4 bg-white/10 mx-0.5" />

                      {/* AI Smart Assistant Popover for Selected Text */}
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => setIsFormatAiOpen((prev) => !prev)}
                          className={`p-1.5 rounded-lg transition-all flex items-center gap-1 cursor-pointer ${
                            isFormatAiOpen
                              ? 'bg-primary-500/25 text-primary-300 ring-1 ring-primary-500/40'
                              : 'text-gray-300 hover:text-primary-400 hover:bg-white/10'
                          }`}
                          title="AI Smart Text Transformations"
                        >
                          <Wand2 className="w-3.5 h-3.5" />
                          <span className="text-[10px] font-semibold tracking-wide">AI</span>
                        </button>

                        {isFormatAiOpen && (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-52 bg-dark-850/98 border border-white/10 rounded-2xl shadow-2xl backdrop-blur-xl p-1.5 flex flex-col gap-1 z-50 animate-in fade-in zoom-in-95 duration-100 select-none text-xs"
                          >
                            <div className="px-2 py-1 text-[10px] font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1.5 border-b border-white/5 pb-1 mb-0.5">
                              <Sparkles className="w-3 h-3 text-primary-400 shrink-0" />
                              <span>AI Text Assistant</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleFormatAiTransform('professional')}
                              className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-gray-200 hover:text-white hover:bg-white/10 transition-colors text-left cursor-pointer"
                            >
                              <ShieldCheck className="w-3.5 h-3.5 text-primary-400 shrink-0" />
                              <span>Make Professional</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleFormatAiTransform('typography')}
                              className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-gray-200 hover:text-white hover:bg-white/10 transition-colors text-left cursor-pointer"
                            >
                              <Wand2 className="w-3.5 h-3.5 text-accent-cyan shrink-0" />
                              <span>Fix Typography & Spacing</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleFormatAiTransform('summarize')}
                              className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-gray-200 hover:text-white hover:bg-white/10 transition-colors text-left cursor-pointer"
                            >
                              <Quote className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                              <span>Summarize Selection</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleFormatAiTransform('emojify')}
                              className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-gray-200 hover:text-white hover:bg-white/10 transition-colors text-left cursor-pointer"
                            >
                              <Smile className="w-3.5 h-3.5 text-accent-violet shrink-0" />
                              <span>Add Expressive Emojis</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleFormatAiTransform('bulletize')}
                              className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-gray-200 hover:text-white hover:bg-white/10 transition-colors text-left cursor-pointer"
                            >
                              <List className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                              <span>Convert to Bullet List</span>
                            </button>
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setFormatBar({ visible: false, start: 0, end: 0, selectedText: '' })
                          setIsFormatAiOpen(false)
                        }}
                        className="p-1 text-gray-400 hover:text-white rounded-lg transition-colors"
                        title="Close"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  )}

                  {/* Group Mention Autocomplete Popup */}
                  {mentionCandidates.length > 0 && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="absolute bottom-full left-0 mb-2 w-64 max-h-56 overflow-y-auto bg-dark-850/95 border border-white/10 rounded-2xl shadow-2xl backdrop-blur-md p-1.5 flex flex-col gap-0.5 z-50 animate-in fade-in zoom-in-95 duration-100 select-none text-xs"
                    >
                      <div className="px-2.5 py-1 text-[10px] font-bold text-gray-400 uppercase tracking-wider border-b border-white/5 flex items-center justify-between">
                        <span>Tag Member</span>
                        <span className="text-accent-cyan font-mono">@{mentionQuery?.query}</span>
                      </div>
                      {mentionCandidates.map((cand) => (
                        <button
                          key={cand.id}
                          type="button"
                          onClick={() => handleInsertMention(cand)}
                          className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl hover:bg-white/10 text-gray-200 hover:text-white transition-colors cursor-pointer text-left w-full"
                        >
                          <Avatar
                            accountId={chat?.accountId}
                            peerId={cand.id}
                            title={cand.name}
                            avatarUrl={cand.avatarUrl}
                            size="xs"
                            className="shrink-0"
                          />
                          <div className="min-w-0 flex-1 flex flex-col">
                            <span className="font-semibold text-xs text-white truncate">{cand.name}</span>
                            {cand.username && (
                              <span className="text-[10px] text-accent-cyan font-mono truncate">@{cand.username}</span>
                            )}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Inline Bot Queries Results Panel */}
                  {inlineBotState && (
                    <InlineBotResultsPanel
                      botUsername={inlineBotState.botUsername}
                      query={inlineBotState.query}
                      resultsPayload={inlineBotState.payload}
                      isLoading={inlineBotState.isLoading}
                      onSelectResult={handleSelectInlineResult}
                      onSwitchPm={(startParam) => {
                        safeOpenExternalUrl(`https://t.me/${inlineBotState.botUsername}?start=${startParam}`)
                      }}
                      onSwitchWebview={(url) => {
                        safeOpenExternalUrl(url)
                      }}
                    />
                  )}

                  {/* Telegram Quick Replies & Shortcuts Panel */}
                  {quickReplyQuery !== null && chat && (
                    <QuickRepliesPanel
                      accountId={chat.accountId}
                      peerId={chat.id}
                      filterQuery={quickReplyQuery}
                      onSelectShortcut={handleSelectQuickReply}
                      onClose={() => setQuickReplyQuery(null)}
                    />
                  )}

                  {/* Telegram Premium Custom Emojis Active Strip in Composer */}
                  {pendingCustomEmojis.length > 0 && chat && (
                    <div className="flex items-center gap-1.5 px-3 py-1.5 bg-dark-800/95 border-b border-amber-500/30 text-xs rounded-t-xl select-none animate-in fade-in">
                      <div className="flex items-center gap-1 text-[11px] font-bold text-amber-300 shrink-0">
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                        <span>Premium:</span>
                      </div>
                      <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none py-0.5">
                        {pendingCustomEmojis.map((p, idx) => (
                          <span
                            key={p.id || idx}
                            className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-200 text-xs shadow-sm shrink-0"
                          >
                            <CustomEmojiView
                              accountId={chat.accountId}
                              documentId={p.documentId}
                              fallback={p.emoticon}
                              className="w-4 h-4 object-contain inline-block pointer-events-none"
                            />
                            <span className="text-[10px] text-gray-300 font-mono">{p.emoticon}</span>
                            <button
                              type="button"
                              onClick={() => {
                                setPendingCustomEmojis((prev) => prev.filter((_, i) => i !== idx))
                              }}
                              className="text-gray-400 hover:text-white cursor-pointer ml-0.5 p-0.5 rounded hover:bg-white/10"
                              title="Remove emoji"
                            >
                              <X className="w-2.5 h-2.5" />
                            </button>
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  <textarea
                    ref={textareaRef}
                    aria-label="Write a message"
                    dir={inputText && inputText.trim() ? (isRTL(inputText) ? 'rtl' : 'ltr') : (isFa ? 'rtl' : 'ltr')}
                    disabled={Boolean(isMonoforumChat && !activeMonoforumPeerId && !replyMessage?.savedPeerId && !editingMessage)}
                    placeholder={
                      editingMessage
                        ? (editingMessage.mediaType || editingMessage.mediaUrl
                            ? (t('chat.add_caption') || 'Add a caption...')
                            : (t('chat.edit_message') || 'Edit message...'))
                        : isMonoforumChat && !activeMonoforumPeerId && !replyMessage?.savedPeerId
                          ? t('monoforum.select_thread_placeholder')
                          : (t('chat.write_message') || 'Write a message... (Enter to send, Shift+Enter for newline, Alt+F to forward)')
                    }
                    value={inputText}
                    rows={1}
                    style={{
                      maxHeight: '160px',
                      direction: inputText && inputText.trim() ? (isRTL(inputText) ? 'rtl' : 'ltr') : (isFa ? 'rtl' : 'ltr'),
                      textAlign: (inputText && inputText.trim() ? isRTL(inputText) : isFa) ? 'right' : 'left',
                      outline: 'none',
                      boxShadow: 'none',
                      border: 'none',
                    }}
                    onPaste={handlePaste}
                    onChange={(e) => {
                      const val = e.target.value
                      isInputDirtyRef.current = true
                      setInputText(val)
                      if (!val) {
                        setPendingCustomEmojis([])
                      }
                      if (val.trim() && chat && Date.now() - lastTypingSentRef.current > 3000) {
                        lastTypingSentRef.current = Date.now()
                        window.guidegram.sendTyping(chat.accountId, chat.id, 'typing').catch(() => {})
                      }

                      // Check for quick reply shortcuts: e.g. "/hello" or "/"
                      if (val.startsWith('/') && !val.includes(' ') && val.length <= 32) {
                        setQuickReplyQuery(val)
                      } else {
                        setQuickReplyQuery(null)
                      }

                      // Check for inline bot query: e.g. "@gif funny cat" or "@pic mountains"
                      const inlineMatch = val.match(/^@([a-zA-Z0-9_]{3,32})\s(.*)$/)
                      if (inlineMatch && chat) {
                        const botUser = inlineMatch[1]
                        const inlineQ = inlineMatch[2]
                        setInlineBotState((prev) => ({
                          botUsername: botUser,
                          query: inlineQ,
                          payload: prev?.botUsername === botUser ? prev.payload : null,
                          isLoading: true,
                        }))
                      } else {
                        setInlineBotState(null)
                      }

                      const cursorPos = e.target.selectionEnd || val.length
                      const textBefore = val.slice(0, cursorPos)
                      const match = textBefore.match(/@([a-zA-Z0-9_\u0600-\u06FF]*)$/)
                      if (match && (chat?.isGroup || chatDetails?.isGroup)) {
                        setMentionQuery({ query: match[1], startPos: cursorPos - match[0].length })
                      } else {
                        setMentionQuery(null)
                      }
                    }}
                    onSelect={handleTextareaSelect}
                    onKeyUp={handleTextareaSelect}
                    onMouseUp={handleTextareaSelect}
                    onKeyDown={(e) => {
                      // Keyboard shortcuts for formatting (Ctrl+B, Ctrl+I, Ctrl+K)
                      if (e.ctrlKey || e.metaKey) {
                        if (e.key === 'b' || e.key === 'B') {
                          e.preventDefault()
                          applyTextFormat('**')
                          return
                        }
                        if (e.key === 'i' || e.key === 'I') {
                          e.preventDefault()
                          applyTextFormat('__')
                          return
                        }
                        if (e.key === 'u' || e.key === 'U') {
                          e.preventDefault()
                          applyTextFormat('__')
                          return
                        }
                      }

                      if (e.key === 'Escape' && editingMessage) {
                        e.preventDefault()
                        setEditingMessage(null)
                        setInputText(editingDraftBackupRef.current)
                        return
                      }

                      if (e.key === 'Escape' && replyMessage) {
                        e.preventDefault()
                        setReplyMessage(null)
                        return
                      }

                      if (e.key === 'Enter' && !e.shiftKey) {
                        if ((e.nativeEvent as any).isComposing) return
                        e.preventDefault()
                        handleSend()
                      }
                    }}
                    className="no-focus-outline w-full bg-transparent text-xs text-gray-100 placeholder-gray-500 resize-none outline-none focus:outline-none focus-visible:outline-none ring-0 focus:ring-0 focus-visible:ring-0 border-none shadow-none leading-relaxed"
                  />

                  {/* Official Telegram 4-Dots Reply Keyboard Toggle Button */}
                  {Boolean(activeReplyMarkup) && (
                    <ReplyKeyboardToggleButton
                      hasKeyboard={Boolean(activeReplyMarkup)}
                      isOpen={isReplyKeyboardOpen}
                      onToggle={() => setIsReplyKeyboardOpen((prev: boolean) => !prev)}
                      className="shrink-0 ml-1.5 self-end mb-0.5"
                    />
                  )}
                </div>

                {/* Scheduled Messages Badge & Quick Trigger next to chat composer */}
                {chatScheduledMessages.length > 0 && nextScheduledItem && (
                  <button
                    type="button"
                    onClick={() => setIsScheduledListOpen(true)}
                    title={
                      nextScheduledItem.isWhenOnline
                        ? `${t('chat.scheduled_messages')} (When online) • Click to view`
                        : `${t('chat.scheduled_messages')}: In ${formatScheduledRemaining(nextScheduledItem.scheduledDate, scheduledTickerNow)} (${chatScheduledMessages.length} pending) • Click to view`
                    }
                    className={`flex items-center gap-1.5 px-2.5 py-2 rounded-2xl border transition-all cursor-pointer select-none shrink-0 touch-hit-slop min-h-[40px] animate-in fade-in zoom-in-95 duration-200 ${
                      nextScheduledItem.scheduledDate - scheduledTickerNow < 60000 && !nextScheduledItem.isWhenOnline
                        ? 'bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border-amber-500/40 shadow-xs'
                        : 'bg-accent-violet/20 hover:bg-accent-violet/30 text-accent-violet border-accent-violet/40 hover:border-accent-violet/60 shadow-xs'
                    }`}
                  >
                    <Clock
                      className={`w-4 h-4 shrink-0 ${
                        nextScheduledItem.scheduledDate - scheduledTickerNow < 60000 && !nextScheduledItem.isWhenOnline
                          ? 'animate-pulse text-amber-400'
                          : 'text-accent-violet'
                      }`}
                    />
                    <span className="text-xs font-mono font-bold tracking-tight">
                      {nextScheduledItem.isWhenOnline
                        ? 'Online'
                        : formatScheduledRemaining(nextScheduledItem.scheduledDate, scheduledTickerNow)}
                    </span>
                    {chatScheduledMessages.length > 1 && (
                      <span className="w-1.5 h-1.5 rounded-full bg-accent-violet shrink-0" />
                    )}
                  </button>
                )}

                {/* Send or Voice Record Trigger */}
                {editingMessage || inputText.trim() || stagedAttachments.length > 0 ? (
                  <div className="relative flex items-center shrink-0">
                    {/* Send Options Popover (Send Without Sound, Schedule Message) */}
                    {!editingMessage && isSendMenuOpen && (
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="absolute bottom-full end-0 mb-2 w-56 bg-dark-800/95 border border-white/10 rounded-2xl shadow-2xl backdrop-blur-md p-1.5 flex flex-col gap-1 animate-in fade-in zoom-in-95 duration-100 z-50 text-xs select-none"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setIsSendMenuOpen(false)
                            handleSend(undefined, { silent: true })
                          }}
                          className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-gray-200 hover:text-white hover:bg-white/10 transition-colors text-start cursor-pointer group"
                        >
                          <div className="w-7 h-7 rounded-lg bg-accent-cyan/15 text-accent-cyan flex items-center justify-center shrink-0 group-hover:bg-accent-cyan/25 transition-colors">
                            <BellOff className="w-4 h-4" />
                          </div>
                          <div className="flex flex-col text-start">
                            <span className="font-semibold text-gray-100">{t('chat.send_without_sound')}</span>
                            <span className="text-[10px] text-gray-400">{t('chat.silent_notification')}</span>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setIsSendMenuOpen(false)
                            setIsScheduleModalOpen(true)
                          }}
                          className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-gray-200 hover:text-white hover:bg-white/10 transition-colors text-start cursor-pointer group"
                        >
                          <div className="w-7 h-7 rounded-lg bg-accent-violet/15 text-accent-violet flex items-center justify-center shrink-0 group-hover:bg-accent-violet/25 transition-colors">
                            <Clock className="w-4 h-4" />
                          </div>
                          <div className="flex flex-col text-start">
                            <span className="font-semibold text-gray-100">{t('chat.schedule_message')}</span>
                            <span className="text-[10px] text-gray-400">{t('chat.send_at_specific_time')}</span>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setIsSendMenuOpen(false)
                            setIsScheduledListOpen(true)
                          }}
                          className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-gray-200 hover:text-white hover:bg-white/10 transition-colors text-start cursor-pointer group"
                        >
                          <div className="w-7 h-7 rounded-lg bg-primary-500/15 text-primary-400 flex items-center justify-center shrink-0 group-hover:bg-primary-500/25 transition-colors">
                            <Calendar className="w-4 h-4" />
                          </div>
                          <div className="flex flex-col text-start">
                            <span className="font-semibold text-gray-100">{t('chat.scheduled_queue')}</span>
                            <span className="text-[10px] text-gray-400">{t('chat.view_manage_pending')}</span>
                          </div>
                        </button>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={slowModeSecondsLeft > 0}
                      aria-label={
                        editingMessage
                          ? 'Save edited message'
                          : slowModeSecondsLeft > 0
                            ? `Slow mode active: wait ${slowModeSecondsLeft}s`
                            : 'Send message'
                      }
                      onContextMenu={(e) => {
                        e.preventDefault()
                        if (!editingMessage && slowModeSecondsLeft <= 0) {
                          setIsSendMenuOpen((prev) => !prev)
                        }
                      }}
                      className={`p-2.5 text-white ${editingMessage ? 'rounded-2xl' : 'rounded-s-2xl'} transition-all shadow-glow flex items-center justify-center touch-hit-slop min-w-[40px] min-h-[40px] ${
                        slowModeSecondsLeft > 0
                          ? 'bg-dark-700 text-gray-400 cursor-not-allowed opacity-80 gap-1.5 px-3'
                          : editingMessage
                            ? 'bg-accent-cyan hover:bg-accent-cyan/90 cursor-pointer shadow-cyan-500/20'
                            : 'bg-primary-600 hover:bg-primary-500 cursor-pointer'
                      }`}
                      title={
                        editingMessage
                          ? (t('chat.save_changes') || 'Save changes (Enter)')
                          : slowModeSecondsLeft > 0
                            ? `Slow mode active: wait ${slowModeSecondsLeft}s`
                            : 'Send message (Enter) • Right click for Send Without Sound / Schedule'
                      }
                    >
                      {editingMessage ? (
                        <Check className="w-4 h-4 text-white" />
                      ) : slowModeSecondsLeft > 0 ? (
                        <>
                          <Clock className="w-3.5 h-3.5 animate-pulse text-amber-400" />
                          <span className="text-xs font-mono font-bold text-amber-300">{slowModeSecondsLeft}s</span>
                        </>
                      ) : (
                        <Send className="w-4 h-4" />
                      )}
                    </button>
                    {!editingMessage && (
                      <button
                        type="button"
                        disabled={slowModeSecondsLeft > 0}
                        aria-label="More send options (Silent or Schedule)"
                        onClick={(e) => {
                          e.stopPropagation()
                          if (slowModeSecondsLeft <= 0) {
                            setIsSendMenuOpen((prev) => !prev)
                          }
                        }}
                        className={`p-2.5 text-primary-200 hover:text-white rounded-e-2xl border-s border-white/10 transition-colors flex items-center justify-center touch-hit-slop min-w-[32px] min-h-[40px] ${
                          slowModeSecondsLeft > 0
                            ? 'bg-dark-750 cursor-not-allowed opacity-50'
                            : 'bg-primary-700 hover:bg-primary-600 cursor-pointer'
                        }`}
                        title="More send options (Silent / Schedule)"
                      >
                        <ChevronDown className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={!canSendMedia || slowModeSecondsLeft > 0}
                    aria-label={!canSendMedia ? 'Voice messages restricted in this group' : 'Record Voice Message'}
                    onClick={() => {
                      if (!canSendMedia) {
                        showToast('Sending voice/media is restricted in this group.')
                        return
                      }
                      if (slowModeSecondsLeft > 0) {
                        showToast(`Slow mode active. Please wait ${slowModeSecondsLeft}s.`)
                        return
                      }
                      handleStartRecording()
                    }}
                    className={`p-2.5 rounded-2xl transition-colors shrink-0 touch-hit-slop min-w-[40px] min-h-[40px] flex items-center justify-center ${
                      !canSendMedia || slowModeSecondsLeft > 0
                        ? 'opacity-30 cursor-not-allowed text-gray-600'
                        : 'text-gray-400 hover:text-white hover:bg-dark-800 cursor-pointer'
                    }`}
                    title={
                      !canSendMedia
                        ? 'Voice messages restricted in this group'
                        : slowModeSecondsLeft > 0
                        ? `Slow mode: wait ${slowModeSecondsLeft}s`
                        : 'Record Voice Message'
                    }
                  >
                    <Mic className="w-4 h-4" />
                  </button>
                )}
              </form>
            )}

            {/* Telegram Persistent Custom Reply Keyboard Panel (Layer 180+) */}
            {activeReplyMarkup && (
              <ReplyKeyboardPanel
                accountId={chat?.accountId}
                replyMarkup={activeReplyMarkup as any}
                isOpen={isReplyKeyboardOpen}
                botName={chatDetails?.title || chat.title}
                botUsername={chatDetails?.username}
                onToggleOpen={(open: boolean) => setIsReplyKeyboardOpen(open)}
                onSendMessage={(text: string) => onSendMessage(text)}
                onSendContact={async (phone?: string, _firstName?: string) => {
                  onSendMessage(phone ? `Phone: ${phone}` : 'Shared Contact')
                }}
                onSendLocation={async (coords: { latitude: number; longitude: number }) => {
                  onSendMessage(`Location: ${coords.latitude}, ${coords.longitude}`)
                }}
                onLaunchMiniApp={(url: string, _title?: string) => {
                  handleSafeOpenUrl(url)
                }}
              />
            )}
          </div>
        )}
      </div>

      {/* Schedule Message Modal (Telegram Desktop v7.0.4 & v6.8.5) */}
      {isScheduleModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-150 select-none">
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-dark-850 border border-white/10 rounded-3xl shadow-2xl p-5 flex flex-col gap-4 animate-in zoom-in-95 duration-150"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-accent-violet/20 text-accent-violet flex items-center justify-center">
                  <Clock className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold text-white">Schedule Message</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsScheduleModalOpen(false)}
                className="p-1 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-gray-400">
              Select when you would like this message to be sent automatically:
            </p>

            {/* Quick Presets */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  const targetTime = Date.now() + 30 * 60 * 1000
                  setIsScheduleModalOpen(false)
                  handleSend(undefined, { scheduleDate: targetTime })
                }}
                className="p-2.5 rounded-xl bg-dark-800 hover:bg-dark-750 border border-white/5 hover:border-accent-violet/40 text-left transition-all cursor-pointer group"
              >
                <div className="text-xs font-semibold text-gray-200 group-hover:text-accent-violet">In 30 minutes</div>
                <div className="text-[10px] text-gray-400 font-mono">
                  {new Date(Date.now() + 30 * 60 * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  const targetTime = Date.now() + 2 * 60 * 60 * 1000
                  setIsScheduleModalOpen(false)
                  handleSend(undefined, { scheduleDate: targetTime })
                }}
                className="p-2.5 rounded-xl bg-dark-800 hover:bg-dark-750 border border-white/5 hover:border-accent-violet/40 text-left transition-all cursor-pointer group"
              >
                <div className="text-xs font-semibold text-gray-200 group-hover:text-accent-violet">In 2 hours</div>
                <div className="text-[10px] text-gray-400 font-mono">
                  {new Date(Date.now() + 2 * 60 * 60 * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  const tomorrow = new Date()
                  tomorrow.setDate(tomorrow.getDate() + 1)
                  tomorrow.setHours(9, 0, 0, 0)
                  setIsScheduleModalOpen(false)
                  handleSend(undefined, { scheduleDate: tomorrow.getTime() })
                }}
                className="p-2.5 rounded-xl bg-dark-800 hover:bg-dark-750 border border-white/5 hover:border-accent-violet/40 text-left transition-all cursor-pointer group col-span-2"
              >
                <div className="text-xs font-semibold text-gray-200 group-hover:text-accent-violet">Tomorrow at 09:00 AM</div>
                <div className="text-[10px] text-gray-400 font-mono">
                  {new Date(Date.now() + 86400000).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })} • 09:00
                </div>
              </button>
            </div>

            {/* Custom Date & Time Input */}
            <div className="space-y-1.5 pt-1 border-t border-white/5">
              <label className="text-[11px] font-medium text-gray-300">Or choose custom date & time:</label>
              <input
                type="datetime-local"
                value={customScheduleTime}
                onChange={(e) => setCustomScheduleTime(e.target.value)}
                min={new Date(Date.now() + 60000).toISOString().slice(0, 16)}
                className="w-full bg-dark-750 border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-accent-violet/50 font-mono"
              />
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsScheduleModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs text-gray-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!customScheduleTime}
                onClick={() => {
                  if (!customScheduleTime) return
                  const time = new Date(customScheduleTime).getTime()
                  if (isNaN(time) || time <= Date.now()) {
                    showToast('Please select a future time')
                    return
                  }
                  setIsScheduleModalOpen(false)
                  handleSend(undefined, { scheduleDate: time })
                }}
                className="px-4 py-2 rounded-xl bg-accent-violet hover:bg-violet-600 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold text-white shadow-glow transition-all cursor-pointer"
              >
                Schedule Message
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. Channel / User Info Drawer */}
      {isInfoOpen && (
        <div className="absolute inset-0 z-40 flex justify-end bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-80 md:w-96 h-full bg-dark-900 border-l border-white/10 shadow-2xl flex flex-col overflow-hidden animate-in slide-in-from-right duration-250 select-none"
          >
            {/* Drawer Header */}
            <div className="h-16 px-5 border-b border-white/5 flex items-center justify-between shrink-0">
              <div className="text-sm font-bold text-gray-100">
                {isChannel ? t('info.channel') : isGroup ? t('info.group') : t('info.user')}
              </div>
              <button
                onClick={() => setIsInfoOpen(false)}
                className="p-1.5 rounded-xl text-gray-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Drawer Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {/* Avatar & Title Hero */}
              <div className="flex flex-col items-center text-center">
                <div className="relative mb-3 flex items-center justify-center">
                  {/* Real Liquid Jelly Star Gifts Orbit (Video Parity) */}
                  {(chatDetails?.stargiftsCount ?? 0) > 0 ? (
                    <LiquidGiftOrbit
                      accountId={chat.accountId}
                      starGifts={
                        peerStarGifts.length > 0
                          ? peerStarGifts
                          : Array.from(
                              { length: Math.min(chatDetails?.stargiftsCount || 1, 3) },
                              (_, i) => ({
                                id: `placeholder_gift_${i}`,
                                stars: 15,
                                date: 0,
                              })
                            )
                      }
                      onSelectGift={(gift) => {
                        setSelectedStarGift(gift)
                        setIsStarGiftsModalOpen(true)
                      }}
                      onOpenModal={() => setIsStarGiftsModalOpen(true)}
                    >
                      <Avatar
                        accountId={chat.accountId}
                        peerId={chat.id}
                        title={chatDetails?.title || chat.title}
                        initials={chat.avatarInitials}
                        avatarUrl={chatDetails?.avatarUrl || chat.avatarUrl}
                        size="xl"
                        isChannel={chat.isChannel}
                        isForum={Boolean(chatDetails?.isForum ?? chat?.isForum)}
                        className="cursor-pointer hover:opacity-90 transition-opacity"
                        onClick={() => handleOpenProfileAvatar(chat.id, chatDetails?.avatarUrl || chat.avatarUrl)}
                      />
                    </LiquidGiftOrbit>
                  ) : (
                    <Avatar
                      accountId={chat.accountId}
                      peerId={chat.id}
                      title={chatDetails?.title || chat.title}
                      initials={chat.avatarInitials}
                      avatarUrl={chatDetails?.avatarUrl || chat.avatarUrl}
                      size="xl"
                      isChannel={chat.isChannel}
                      isForum={Boolean(chatDetails?.isForum ?? chat?.isForum)}
                      className="cursor-pointer hover:opacity-90 transition-opacity"
                      onClick={() => handleOpenProfileAvatar(chat.id, chatDetails?.avatarUrl || chat.avatarUrl)}
                    />
                  )}
                </div>

                <div className="flex items-center justify-center gap-1.5 mb-1 px-2">
                  <h3
                    dir={isRTL(chatDetails?.title || chat.title) ? 'rtl' : 'ltr'}
                    className="text-base font-bold text-white"
                  >
                    {chatDetails?.title || chat.title}
                  </h3>
                  {chatDetails?.customEmojiStatusId ? (
                    <CustomEmojiView
                      accountId={chat.accountId}
                      documentId={chatDetails.customEmojiStatusId}
                      fallback="⭐"
                      className="inline-block w-5 h-5 align-middle select-none shrink-0"
                    />
                  ) : (chatDetails?.isPremium || chat.isPremium) ? (
                    <Sparkles className="w-4 h-4 text-accent-cyan fill-accent-cyan shrink-0" />
                  ) : null}
                </div>

                <div className="text-xs text-gray-400 flex items-center gap-1.5">
                  {isChannel ? (
                    <span className="flex items-center gap-1 text-primary-400">
                      <Radio className="w-3 h-3" />
                      <span>{t('info.broadcast_channel')}</span>
                    </span>
                  ) : isGroup ? (
                    <span className="flex items-center gap-1 text-accent-cyan">
                      <Users className="w-3 h-3" />
                      <span>{t('info.group_chat')}</span>
                    </span>
                  ) : isBot ? (
                    <span className="flex items-center gap-1 text-accent-violet">
                      <Bot className="w-3 h-3" />
                      <span>{t('info.bot')}</span>
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 text-gray-300">
                      {(() => {
                        const presence = formatUserStatus(
                          chatDetails?.userStatus || chat?.userStatus,
                          t,
                          { isBot, isGroup, isChannel }
                        )
                        return presence.isOnline ? (
                          <span className="flex items-center gap-1 text-emerald-400 font-medium">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 online-badge-pulse" />
                            <span>{presence.text}</span>
                          </span>
                        ) : (
                          <span>{presence.text}</span>
                        )
                      })()}
                    </span>
                  )}
                </div>
              </div>

              {/* Personal Channel Card (Telegram Premium Feature) */}
              {chatDetails?.personalChannelId && (
                <div
                  onClick={() => {
                    safeOpenExternalUrl(`https://t.me/c/${chatDetails.personalChannelId}`)
                  }}
                  className="p-3.5 rounded-2xl bg-primary-600/10 hover:bg-primary-600/20 border border-primary-500/20 cursor-pointer transition-all group flex items-center justify-between"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-primary-600/20 text-primary-400 flex items-center justify-center">
                      <Tv className="w-4 h-4" />
                    </div>
                    <div className="text-left">
                      <div className="text-[10px] uppercase font-bold text-primary-400 tracking-wider">
                        Personal Channel
                      </div>
                      <div className="text-xs font-semibold text-white group-hover:text-primary-300 transition-colors">
                        {chatDetails.personalChannelTitle || `Channel #${chatDetails.personalChannelId}`}
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-gray-400 group-hover:text-primary-400 transition-colors" />
                </div>
              )}

              {/* Star Gifts & Birthday (Telegram Premium) */}
              {(chatDetails?.stargiftsCount != null && chatDetails.stargiftsCount > 0 || chatDetails?.birthday) && (
                <div className="grid grid-cols-2 gap-2">
                  {chatDetails?.stargiftsCount != null && chatDetails.stargiftsCount > 0 && (
                    <div
                      onClick={() => setIsStarGiftsModalOpen(true)}
                      className="p-3 rounded-2xl bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/20 hover:border-amber-500/40 cursor-pointer transition-all flex items-center gap-2.5 group"
                    >
                      <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-400 group-hover:scale-110 transition-transform flex items-center justify-center shrink-0">
                        <Gift className="w-4 h-4" />
                      </div>
                      <div className="text-left min-w-0">
                        <div className="text-[9px] uppercase font-bold text-amber-400">Gifts</div>
                        <div className="text-xs font-bold text-white truncate group-hover:text-amber-300 transition-colors">
                          {chatDetails.stargiftsCount} Gifts
                        </div>
                      </div>
                    </div>
                  )}

                  {chatDetails?.birthday && (
                    <div className="p-3 rounded-2xl bg-accent-violet/10 border border-accent-violet/20 flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-xl bg-accent-violet/20 text-accent-violet flex items-center justify-center shrink-0">
                        <Cake className="w-4 h-4" />
                      </div>
                      <div className="text-left min-w-0">
                        <div className="text-[9px] uppercase font-bold text-accent-violet">Birthday</div>
                        <div className="text-xs font-bold text-white truncate">
                          {chatDetails.birthday}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Members / Subscribers Count */}
              {chatDetails?.membersCount != null && (
                <div className="p-3 rounded-2xl bg-dark-850/90 border border-white/5 flex items-center justify-between">
                  <div className="flex items-center gap-2 text-gray-400 text-xs">
                    <Users className="w-4 h-4 text-primary-400" />
                    <span>{isChannel ? t('info.subscribers') : t('info.members')}</span>
                  </div>
                  <span className="text-xs font-bold text-gray-100">
                    {formatLocalizedNumber(chatDetails.membersCount)}
                  </span>
                </div>
              )}

              {/* Channel Boost Status Card (MTProto premium.getBoostsStatus & Telegram Desktop v5.0+) */}
              {boostStatus && (
                <div className="p-3.5 rounded-2xl bg-gradient-to-br from-dark-850 to-dark-800 border border-amber-500/20 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center shrink-0">
                        <Zap className="w-4 h-4 fill-current" />
                      </div>
                      <div className="text-left">
                        <div className="text-xs font-bold text-white flex items-center gap-1.5">
                          <span>Level {boostStatus.level}</span>
                          <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-amber-500/20 text-amber-300 font-mono">
                            {boostStatus.boosts} boosts
                          </span>
                        </div>
                        <p className="text-[10px] text-gray-400">Channel Level & Boosts</p>
                      </div>
                    </div>
                    {boostStatus.boostUrl && (
                      <button
                        type="button"
                        onClick={() => safeOpenExternalUrl(boostStatus.boostUrl!)}
                        className="text-[10px] text-accent-cyan hover:underline cursor-pointer"
                      >
                        Boost Link
                      </button>
                    )}
                  </div>

                  {/* Level Progress Bar */}
                  {boostStatus.nextLevelBoosts ? (
                    <div className="space-y-1">
                      <div className="flex justify-between text-[10px] text-gray-400">
                        <span>Progress to Level {boostStatus.level + 1}</span>
                        <span className="font-mono text-gray-300">
                          {boostStatus.boosts} / {boostStatus.nextLevelBoosts}
                        </span>
                      </div>
                      <div className="h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-amber-500 to-primary-500 rounded-full transition-all duration-500"
                          style={{
                            width: `${Math.min(100, Math.round((boostStatus.boosts / boostStatus.nextLevelBoosts) * 100))}%`,
                          }}
                        />
                      </div>
                    </div>
                  ) : null}
                </div>
              )}

              {/* Username Card */}
              {chatDetails?.username && (
                <div className="p-3 rounded-2xl bg-dark-850/90 border border-white/5 space-y-1">
                  <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                    {t('info.username')}
                  </div>
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => {
                        safeOpenExternalUrl(`https://t.me/${chatDetails.username}`)
                      }}
                      className="text-xs font-semibold text-accent-cyan hover:underline cursor-pointer"
                    >
                      @{chatDetails.username}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await copyTextToClipboard(`@${chatDetails.username}`)
                        showToast(`Copied @${chatDetails.username}`)
                      }}
                      className="p-1 rounded-lg text-gray-400 hover:text-white hover:bg-dark-750 transition-colors cursor-pointer"
                      title={t('info.copy_username')}
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}

              {/* Bio / Description Card */}
              {chatDetails?.about && (
                <div className="p-3.5 rounded-2xl bg-dark-850/90 border border-white/5 space-y-1">
                  <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                    {t('info.about')}
                  </div>
                  <div
                    dir={isRTL(chatDetails.about) ? 'rtl' : 'ltr'}
                    className="text-xs text-gray-200 leading-relaxed whitespace-pre-wrap select-text"
                  >
                    {renderFormattedText(chatDetails.about)}
                  </div>
                </div>
              )}

              {/* Chat ID / User ID Card */}
              <div className="p-3 rounded-2xl bg-dark-850/90 border border-white/5 flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs text-gray-400">
                  <Hash className="w-4 h-4 text-primary-400" />
                  <span>{chat.isUser ? t('info.numeric_user_id') : t('info.numeric_chat_id')}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="font-mono text-xs font-bold text-gray-200">{chat.id}</span>
                  <button
                    type="button"
                    onClick={handleCopyChatId}
                    className="p-1 rounded-lg text-gray-400 hover:text-white hover:bg-dark-750 transition-colors cursor-pointer"
                    title={chat.isUser ? t('info.copy_user_id') : t('info.copy_chat_id')}
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Invite Link Card for Groups & Channels */}
              {(chat.isGroup || chat.isChannel) &&
                (chat.isChannel
                  ? chatDetails?.isAdmin || chatDetails?.isCreator
                  : chatDetails?.permissionsMatrix?.inviteUsers !== false) && (
                  <div className="p-3.5 rounded-2xl bg-dark-850/90 border border-white/5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                        <LinkIcon className="w-3.5 h-3.5 text-accent-cyan" />
                        <span>{t('info.invite_link')}</span>
                      </div>
                      <button
                        type="button"
                        disabled={isExportingInvite}
                        onClick={async () => {
                          if (!chat) return
                          if (inviteLink) {
                            await copyTextToClipboard(inviteLink)
                            showToast('Invite link copied')
                            return
                          }
                          setIsExportingInvite(true)
                          try {
                            const link = await window.guidegram.exportChatInvite(
                              chat.accountId,
                              chat.id
                            )
                            if (link) {
                              setInviteLink(link)
                              await copyTextToClipboard(link)
                              showToast('Invite link created & copied')
                            } else {
                              showToast('Could not create invite link')
                            }
                          } catch (err: any) {
                            showToast(`Failed to create invite link: ${err?.message || err}`)
                          } finally {
                            setIsExportingInvite(false)
                          }
                        }}
                        className="px-2.5 py-1.5 rounded-xl bg-accent-cyan/15 hover:bg-accent-cyan/25 border border-accent-cyan/25 text-accent-cyan text-[10px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-wait"
                      >
                        {isExportingInvite ? (
                          <RefreshCw className="w-3 h-3 animate-spin" />
                        ) : inviteLink ? (
                          <Copy className="w-3 h-3" />
                        ) : (
                          <LinkIcon className="w-3 h-3" />
                        )}
                        <span>{inviteLink ? t('info.invite_copy') : t('info.invite_create')}</span>
                      </button>
                    </div>
                    {inviteLink ? (
                      <div className="font-mono text-[11px] text-accent-cyan break-all select-text leading-relaxed">
                        {inviteLink}
                      </div>
                    ) : (
                      <p className="text-[10px] text-gray-400 leading-normal">
                        {t('info.invite_hint')}
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={() => setIsInviteLinksModalOpen(true)}
                      className="w-full pt-2 mt-0.5 border-t border-white/5 flex items-center justify-between gap-2 text-[11px] font-bold text-gray-300 hover:text-white transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-1.5">
                        <Settings className="w-3.5 h-3.5 text-accent-cyan" />
                        {t('info.invite_manage')}
                      </span>
                      <ChevronRight className="w-3.5 h-3.5 text-gray-500" />
                    </button>
                  </div>
                )}

              {/* Purge Chat Deleted Messages Action Card */}
              {localDeletedCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    handlePurgeChatDeleted()
                  }}
                  className="w-full p-3.5 rounded-2xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 font-semibold text-xs flex items-center justify-between transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <Trash2 className="w-4 h-4 text-rose-400" />
                    <span>{isFa ? 'پاکسازی پیام‌های دیلیت‌شده این چت' : 'Purge Deleted Messages in Chat'}</span>
                  </div>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-200 font-mono font-bold">
                    {localDeletedCount}
                  </span>
                </button>
              )}

              {/* Group Statistics Action Card */}
              {chat.isGroup && (
                <button
                  type="button"
                  onClick={() => {
                    setIsInfoOpen(false)
                    setIsStatsModalOpen(true)
                  }}
                  className="w-full p-3.5 rounded-2xl bg-accent-cyan/15 hover:bg-accent-cyan/25 border border-accent-cyan/30 text-accent-cyan font-semibold text-xs flex items-center justify-between transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-accent-cyan/20 flex items-center justify-center">
                      <BarChart2 className="w-4 h-4 text-accent-cyan" />
                    </div>
                    <div className="flex flex-col text-left">
                      <span className="font-bold text-white">{t('stats.title')}</span>
                      <span className="text-[10px] text-gray-400">{t('stats.overview')}</span>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-accent-cyan" />
                </button>
              )}

              {/* Channel & Supergroup Admin Log / Recent Actions Card */}
              {(chat.isGroup || chat.isChannel) &&
                (chatDetails?.canViewAdminLog || chatDetails?.isCreator || chatDetails?.isAdmin) && (
                <button
                  type="button"
                  onClick={() => {
                    setIsInfoOpen(false)
                    setIsAdminLogOpen(true)
                  }}
                  className="w-full p-3.5 rounded-2xl bg-accent-amber/15 hover:bg-accent-amber/25 border border-accent-amber/30 text-accent-amber font-semibold text-xs flex items-center justify-between transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-accent-amber/20 flex items-center justify-center">
                      <ShieldCheck className="w-4 h-4 text-accent-amber" />
                    </div>
                    <div className="flex flex-col text-left">
                      <span className="font-bold text-white">{t('admin_log.title')}</span>
                      <span className="text-[10px] text-gray-400">{t('admin_log.subtitle')}</span>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-accent-amber" />
                </button>
              )}

              {/* Channel Boost Card */}
              {chat.isChannel && (
                <button
                  type="button"
                  onClick={() => {
                    setIsInfoOpen(false)
                    setIsChannelBoostModalOpen(true)
                  }}
                  className="w-full p-3.5 rounded-2xl bg-violet-500/15 hover:bg-violet-500/25 border border-violet-500/30 text-violet-300 font-semibold text-xs flex items-center justify-between transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-violet-500/20 flex items-center justify-center">
                      <Rocket className="w-4 h-4 text-violet-400" />
                    </div>
                    <div className="flex flex-col text-left">
                      <span className="font-bold text-white">Channel Boosts</span>
                      <span className="text-[10px] text-gray-400">View level perks & boost channel</span>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-violet-400" />
                </button>
              )}



              {/* Star Subscriptions & Bot Monetization Action Card */}
              <button
                type="button"
                onClick={() => {
                  setIsInfoOpen(false)
                  setIsStarSubscriptionsModalOpen(true)
                }}
                className="w-full p-3.5 rounded-2xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 font-semibold text-xs flex items-center justify-between transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-amber-500/20 flex items-center justify-center">
                    <Star className="w-4 h-4 text-amber-400 fill-current" />
                  </div>
                  <div className="flex flex-col text-left">
                    <span className="font-bold text-white">Star Subscriptions & Monetization</span>
                    <span className="text-[10px] text-gray-400">Manage VIP passes & creator revenue</span>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-amber-400" />
              </button>

              {/* Bot Menu Button & WebApp Launcher Config Card */}
              {chat.isBot && (
                <button
                  type="button"
                  onClick={() => {
                    setIsInfoOpen(false)
                    setIsBotMenuConfigModalOpen(true)
                  }}
                  className="w-full p-3.5 rounded-2xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 text-cyan-300 font-semibold text-xs flex items-center justify-between transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-cyan-500/20 flex items-center justify-center">
                      <Bot className="w-4 h-4 text-cyan-400" />
                    </div>
                    <div className="flex flex-col text-left">
                      <span className="font-bold text-white">Bot Menu Button</span>
                      <span className="text-[10px] text-gray-400">Configure WebApp launcher & commands</span>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-cyan-400" />
                </button>
              )}

              {/* Paid Media Composer Action Card */}
              {(chat.isChannel || chat.isGroup) && (
                <button
                  type="button"
                  onClick={() => {
                    setIsInfoOpen(false)
                    setIsPaidMediaComposerModalOpen(true)
                  }}
                  className="w-full p-3.5 rounded-2xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 font-semibold text-xs flex items-center justify-between transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-amber-500/20 flex items-center justify-center">
                      <Lock className="w-4 h-4 text-amber-400" />
                    </div>
                    <div className="flex flex-col text-left">
                      <span className="font-bold text-white">Post Paid Media</span>
                      <span className="text-[10px] text-gray-400">Lock photos & videos behind Stars</span>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-amber-400" />
                </button>
              )}

              {/* 64Gram Power Feature: Chat Permissions Matrix (Groups only) */}
              {chat.isGroup && !chat.isChannel && !chatDetails?.isBroadcast && (
                <div className="p-3.5 rounded-2xl bg-dark-850/90 border border-white/5 space-y-2.5">
                  <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider flex items-center justify-between">
                    <span>{t('info.chat_permissions')}</span>
                    <span className="text-[9px] text-gray-500 font-mono">{t('info.permissions_matrix')}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    {[
                      { key: 'sendMessages', label: 'info.perm_send_messages' },
                      { key: 'sendMedia', label: 'info.perm_send_media' },
                      { key: 'sendStickers', label: 'info.perm_send_stickers' },
                      { key: 'sendPolls', label: 'info.perm_send_polls' },
                      { key: 'embedLinks', label: 'info.perm_embed_links' },
                      { key: 'inviteUsers', label: 'info.perm_add_members' },
                      { key: 'pinMessages', label: 'info.perm_pin_messages' },
                      { key: 'changeInfo', label: 'info.perm_change_info' },
                    ].map((perm) => {
                      const rawRestriction =
                        chatDetails?.defaultRestrictions?.[
                          perm.key as keyof NonNullable<typeof chatDetails.defaultRestrictions>
                        ]
                      const allowed =
                        rawRestriction !== undefined
                          ? rawRestriction !== true
                          : chatDetails?.permissionsMatrix
                            ? chatDetails.permissionsMatrix[
                                perm.key as keyof typeof chatDetails.permissionsMatrix
                              ] !== false
                            : chatDetails?.canSendMessages !== false

                      return (
                        <div
                          key={perm.key}
                          className="flex items-center justify-between p-1.5 rounded-lg bg-dark-800/80 border border-white/5"
                        >
                          <span className="text-[11px] text-gray-300 truncate">{t(perm.label)}</span>
                          <span
                            className={`px-1.5 py-0.2 rounded text-[9px] font-bold border ${
                              allowed
                                ? 'bg-accent-emerald/15 text-accent-emerald border-accent-emerald/30'
                                : 'bg-accent-rose/15 text-accent-rose border-accent-rose/30'
                            }`}
                          >
                            {allowed ? t('info.allowed') : t('info.restricted')}
                          </span>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* 64Gram Power Feature: Bot Privacy Mode & Commands */}
              {(chat.isBot || chatDetails?.isBot) && (
                <div className="p-3.5 rounded-2xl bg-dark-850/90 border border-white/5 space-y-2.5">
                  <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1.5">
                    <Shield className="w-3.5 h-3.5 text-accent-violet" />
                    <span>Bot Privacy & Commands</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-dark-800/90 border border-white/5 space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-gray-300 font-semibold">Privacy Mode</span>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                          chatDetails?.botInfo?.privacyMode !== false
                            ? 'bg-accent-emerald/15 text-accent-emerald border-accent-emerald/30'
                            : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                        }`}
                      >
                        {chatDetails?.botInfo?.privacyMode !== false ? 'Enabled' : 'Disabled'}
                      </span>
                    </div>
                    <p className="text-[10px] text-gray-400 leading-normal">
                      {chatDetails?.botInfo?.privacyMode !== false
                        ? 'Bot only sees messages starting with /, replies, and mentions.'
                        : 'Bot has direct access to all messages in groups.'}
                    </p>
                  </div>
                  {chatDetails?.botInfo?.commands && chatDetails.botInfo.commands.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-[10px] font-semibold text-gray-400">Available Commands</div>
                      <div className="max-h-36 overflow-y-auto space-y-1 pr-1">
                        {chatDetails.botInfo.commands.map((cmd) => (
                          <div
                            key={cmd.command}
                            onClick={() => {
                              setInputText(`/${cmd.command} `)
                              setIsInfoOpen(false)
                            }}
                            className="p-1.5 rounded-lg bg-dark-800/80 hover:bg-dark-750 flex items-center justify-between cursor-pointer transition-colors"
                            title={`Click to use /${cmd.command}`}
                          >
                            <span className="font-mono text-xs font-bold text-accent-cyan">
                              /{cmd.command}
                            </span>
                            <span className="text-[10px] text-gray-400 truncate max-w-[160px]">
                              {cmd.description}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Member management & chat settings */}
              {(chat.isGroup || chat.isChannel) && (
                <button
                  type="button"
                  onClick={() => setIsMembersModalOpen(true)}
                  className="w-full p-3.5 rounded-2xl bg-dark-850/90 border border-white/5 hover:border-primary-500/30 hover:bg-dark-850 transition-colors flex items-center gap-3 text-start cursor-pointer"
                >
                  <div className="w-9 h-9 rounded-xl bg-primary-500/15 border border-primary-500/25 flex items-center justify-center text-primary-400 shrink-0">
                    <Users className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-bold text-gray-100">
                      {chatDetails?.canManageMembers
                        ? t('members.manage_title')
                        : t('members.open')}
                    </div>
                    <div className="text-[10px] text-gray-500 truncate">
                      {chatDetails?.canManageMembers
                        ? t('members.manage_subtitle')
                        : (chatDetails?.isChannel ?? chat.isChannel)
                          ? t('chat.subscribers_count', {
                              count: formatLocalizedNumber(chatDetails?.membersCount || 0),
                            })
                          : t('chat.members_count', {
                              count: formatLocalizedNumber(chatDetails?.membersCount || 0),
                            })}
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-gray-500 rtl:rotate-180 shrink-0" />
                </button>
              )}

              {chatDetails &&
                (chatDetails.canChangeInfo ||
                  chatDetails.canSetDescription ||
                  chatDetails.canSetSlowMode ||
                  chatDetails.canManageJoinRequests) && (
                  <button
                    type="button"
                    onClick={() => setIsChatSettingsModalOpen(true)}
                    className="w-full p-3.5 rounded-2xl bg-dark-850/90 border border-white/5 hover:border-accent-cyan/30 hover:bg-dark-850 transition-colors flex items-center gap-3 text-start cursor-pointer"
                  >
                    <div className="w-9 h-9 rounded-xl bg-accent-cyan/15 border border-accent-cyan/25 flex items-center justify-center text-accent-cyan shrink-0">
                      <Settings className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-bold text-gray-100">
                        {t('chat_settings.open')}
                      </div>
                      <div className="text-[10px] text-gray-500 truncate">
                        {t('chat_settings.open_hint')}
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-gray-500 rtl:rotate-180 shrink-0" />
                  </button>
                )}

              {/* Notifications Toggle */}
              <div className="p-3 rounded-2xl bg-dark-850/90 border border-white/5 flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs text-gray-300">
                  {isMuted ? (
                    <VolumeX className="w-4 h-4 text-accent-rose" />
                  ) : (
                    <Volume2 className="w-4 h-4 text-accent-emerald" />
                  )}
                  <span>{t('info.notifications')}</span>
                </div>
                <button
                  type="button"
                  onClick={handleToggleNotifications}
                  className={`px-3 py-1 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                    isMuted
                      ? 'bg-accent-rose/20 text-accent-rose border border-accent-rose/30'
                      : 'bg-accent-emerald/20 text-accent-emerald border border-accent-emerald/30'
                  }`}
                >
                  {isMuted ? t('info.muted') : t('info.enabled')}
                </button>
              </div>

              {/* User Activity & Online Status Radar */}
              {chat.isUser && (
                <UserActivityRadar
                  accountId={chat.accountId}
                  userId={chat.id}
                  userName={chatDetails?.title || chat.title}
                  avatarUrl={chatDetails?.avatarUrl || chat.avatarUrl}
                  currentStatus={chatDetails?.userStatus?.status}
                  lastSeen={chatDetails?.userStatus?.lastOnline}
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* 4.5 Dedicated User Profile Drawer */}
      {userProfilePeerId && (
        <div className="absolute inset-0 z-40 flex justify-end bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-80 md:w-96 h-full bg-dark-900 border-l border-white/10 shadow-2xl flex flex-col overflow-hidden animate-in slide-in-from-right duration-250 select-none"
          >
            {/* Drawer Header */}
            <div className="h-16 px-5 border-b border-white/5 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setUserProfilePeerId(null)}
                  className="p-1 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <span className="text-sm font-bold text-gray-100">User Profile</span>
              </div>
              <button
                type="button"
                onClick={() => setUserProfilePeerId(null)}
                className="p-1.5 rounded-xl text-gray-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Drawer Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {/* Avatar & Title Hero */}
              <div className="flex flex-col items-center text-center">
                <Avatar
                  accountId={chat.accountId}
                  peerId={userProfilePeerId}
                  title={userProfileDetails?.title || 'User'}
                  avatarUrl={userProfileDetails?.avatarUrl}
                  size="xl"
                  className="mb-3 cursor-pointer hover:opacity-90 transition-opacity"
                  onClick={() => handleOpenProfileAvatar(userProfilePeerId, userProfileDetails?.avatarUrl)}
                />

                <div className="flex items-center justify-center gap-1.5 mb-1 px-2">
                  <h3
                    dir={isRTL(userProfileDetails?.title || '') ? 'rtl' : 'ltr'}
                    className="text-base font-bold text-white"
                  >
                    {userProfileDetails?.title || 'User'}
                  </h3>
                  {userProfileDetails?.customEmojiStatusId ? (
                    <CustomEmojiView
                      accountId={chat.accountId}
                      documentId={userProfileDetails.customEmojiStatusId}
                      fallback="⭐"
                      className="inline-block w-5 h-5 align-middle select-none shrink-0"
                    />
                  ) : userProfileDetails?.isPremium ? (
                    <Sparkles className="w-4 h-4 text-accent-cyan fill-accent-cyan shrink-0" />
                  ) : null}
                  {userProfileDetails?.verified && (
                    <span className="text-primary-400 text-xs" title="Verified">✓</span>
                  )}
                </div>

                <div className="text-xs text-gray-400 flex items-center gap-1.5">
                  <User className="w-3 h-3 text-accent-cyan" />
                  <span>Personal Profile</span>
                </div>
              </div>

              {/* Action Buttons: Send Message, Search, Mention */}
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const target = userProfileDetails?.username || userProfilePeerId
                    setUserProfilePeerId(null)
                    if (onSelectUserOrChat) {
                      onSelectUserOrChat(target)
                    }
                  }}
                  className="p-2.5 rounded-xl bg-primary-600/20 hover:bg-primary-600/35 border border-primary-500/30 text-primary-300 hover:text-white flex flex-col items-center gap-1 text-xs font-semibold transition-all cursor-pointer"
                >
                  <MessageSquare className="w-4 h-4" />
                  <span className="text-[10px]">Message</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setUserProfilePeerId(null)
                    handleSearchFromUser(userProfilePeerId, userProfileDetails?.title)
                  }}
                  className="p-2.5 rounded-xl bg-accent-cyan/15 hover:bg-accent-cyan/30 border border-accent-cyan/30 text-accent-cyan hover:text-white flex flex-col items-center gap-1 text-xs font-semibold transition-all cursor-pointer"
                >
                  <Search className="w-4 h-4" />
                  <span className="text-[10px]">Search</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const mention = userProfileDetails?.username
                      ? `@${userProfileDetails.username} `
                      : `${userProfileDetails?.title || 'User'} `
                    setInputText((prev) => prev + mention)
                    setUserProfilePeerId(null)
                    textareaRef.current?.focus()
                  }}
                  className="p-2.5 rounded-xl bg-accent-violet/15 hover:bg-accent-violet/30 border border-accent-violet/30 text-accent-violet hover:text-white flex flex-col items-center gap-1 text-xs font-semibold transition-all cursor-pointer"
                >
                  <AtSign className="w-4 h-4" />
                  <span className="text-[10px]">Mention</span>
                </button>
              </div>

              {/* Block / Unblock User */}
              {userProfilePeerId !== chat?.id && !userProfileDetails?.isBot && (
                <button
                  type="button"
                  onClick={async () => {
                    if (!chat || !userProfilePeerId) return
                    const nextBlocked = !userProfileDetails?.isBlocked
                    try {
                      await window.guidegram.blockUser(
                        chat.accountId,
                        userProfilePeerId,
                        nextBlocked
                      )
                      const details = await window.guidegram.getChatDetails(
                        chat.accountId,
                        userProfilePeerId
                      )
                      if (details) setUserProfileDetails(details)
                      if (String(chat.id) === String(userProfilePeerId)) {
                        const current = await window.guidegram.getChatDetails(
                          chat.accountId,
                          chat.id
                        )
                        if (current) setChatDetails(current)
                      }
                      showToast(nextBlocked ? 'User blocked' : 'User unblocked')
                    } catch (err: any) {
                      showToast(
                        `Failed to ${nextBlocked ? 'block' : 'unblock'} user: ${err?.message || err}`
                      )
                    }
                  }}
                  className={`w-full p-3 rounded-2xl border flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                    userProfileDetails?.isBlocked
                      ? 'bg-accent-emerald/10 hover:bg-accent-emerald/20 border-accent-emerald/25 text-accent-emerald'
                      : 'bg-accent-rose/10 hover:bg-accent-rose/20 border-accent-rose/25 text-accent-rose'
                  }`}
                >
                  <span className="flex items-center gap-2.5 text-xs font-semibold">
                    {userProfileDetails?.isBlocked ? (
                      <UserCheck className="w-4 h-4" />
                    ) : (
                      <Ban className="w-4 h-4" />
                    )}
                    <span>{userProfileDetails?.isBlocked ? 'Unblock User' : 'Block User'}</span>
                  </span>
                  <span className="text-[10px] opacity-70">
                    {userProfileDetails?.isBlocked ? 'Restore contact' : 'Stop messages'}
                  </span>
                </button>
              )}

              {/* Bio / About */}
              {userProfileDetails?.about && (
                <div className="p-3.5 rounded-2xl bg-dark-850/90 border border-white/5 space-y-1">
                  <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Bio</div>
                  <p
                    dir={isRTL(userProfileDetails.about) ? 'rtl' : 'ltr'}
                    className="text-xs text-gray-200 whitespace-pre-wrap select-text leading-relaxed"
                  >
                    {userProfileDetails.about}
                  </p>
                </div>
              )}

              {/* User ID & Username & Phone */}
              <div className="space-y-2">
                <div className="flex items-center justify-between p-3 rounded-2xl bg-dark-850/90 border border-white/5">
                  <div className="flex items-center gap-2">
                    <Hash className="w-4 h-4 text-accent-cyan shrink-0" />
                    <div className="flex flex-col">
                      <span className="text-[10px] text-gray-400 uppercase tracking-wider font-bold">User ID</span>
                      <span className="font-mono text-xs text-gray-200">{userProfilePeerId}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await copyTextToClipboard(userProfilePeerId)
                      showToast(`Copied User ID: ${userProfilePeerId}`)
                    }}
                    title="Copy User ID"
                    className="p-1.5 rounded-xl hover:bg-white/10 text-gray-400 hover:text-white transition-colors cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>

                {userProfileDetails?.username && (
                  <div className="flex items-center justify-between p-3 rounded-2xl bg-dark-850/90 border border-white/5">
                    <div className="flex items-center gap-2">
                      <AtSign className="w-4 h-4 text-accent-cyan shrink-0" />
                      <div className="flex flex-col">
                        <span className="text-[10px] text-gray-400 uppercase tracking-wider font-bold">Username</span>
                        <span className="text-xs text-gray-200">@{userProfileDetails.username}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await copyTextToClipboard(`@${userProfileDetails.username}`)
                        showToast(`Copied @${userProfileDetails.username}`)
                      }}
                      title="Copy Username"
                      className="p-1.5 rounded-xl hover:bg-white/10 text-gray-400 hover:text-white transition-colors cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {userProfileDetails?.phone && (
                  <div className="flex items-center justify-between p-3 rounded-2xl bg-dark-850/90 border border-white/5">
                    <div className="flex items-center gap-2">
                      <Phone className="w-4 h-4 text-accent-emerald shrink-0" />
                      <div className="flex flex-col">
                        <span className="text-[10px] text-gray-400 uppercase tracking-wider font-bold">Phone</span>
                        <span className="text-xs text-gray-200">{userProfileDetails.phone}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await copyTextToClipboard(userProfileDetails.phone!)
                        showToast(`Copied Phone Number`)
                      }}
                      title="Copy Phone"
                      className="p-1.5 rounded-xl hover:bg-white/10 text-gray-400 hover:text-white transition-colors cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              {/* Personal Channel Card */}
              {userProfileDetails?.personalChannelId && (
                <div
                  onClick={() => {
                    if (onSelectUserOrChat) {
                      setUserProfilePeerId(null)
                      onSelectUserOrChat(userProfileDetails.personalChannelId!)
                    }
                  }}
                  className="p-3 rounded-2xl bg-gradient-to-r from-primary-950/40 via-dark-850/90 to-dark-850 border border-primary-500/20 hover:border-primary-500/40 transition-all cursor-pointer space-y-1 group"
                >
                  <div className="text-[10px] font-bold text-primary-400 uppercase tracking-wider flex items-center justify-between">
                    <span className="flex items-center gap-1">
                      <Radio className="w-3 h-3" />
                      <span>Personal Channel</span>
                    </span>
                    <ExternalLink className="w-3 h-3 opacity-60 group-hover:opacity-100" />
                  </div>
                  <div className="text-xs font-semibold text-white truncate">
                    {userProfileDetails.personalChannelTitle || `Channel #${userProfileDetails.personalChannelId}`}
                  </div>
                </div>
              )}

              {/* User Activity & Online Status Radar Component */}
              {userProfilePeerId && (
                <UserActivityRadar
                  accountId={chat.accountId}
                  userId={userProfilePeerId}
                  userName={userProfileDetails?.title || 'User'}
                  avatarUrl={userProfileDetails?.avatarUrl}
                  currentStatus={userProfileDetails?.userStatus?.status}
                  lastSeen={userProfileDetails?.userStatus?.lastOnline}
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* 5. Fullscreen Media Viewer Modal (Telegram Desktop Parity) */}
      {Boolean(lightboxUrl) && (
        <React.Suspense fallback={null}>
          <MediaViewerModal
        isOpen={Boolean(lightboxUrl)}
        url={lightboxUrl || ''}
        message={activeViewerMessage}
        allPhotoMessages={allPhotoMessages}
        customGallery={activeCustomGallery.length > 0 ? activeCustomGallery : undefined}
        onNavigateGallery={(idx) => {
          if (activeCustomGallery[idx]) {
            setLightboxUrl(activeCustomGallery[idx])
          }
        }}
        currentChat={chat}
        onClose={() => {
          setLightboxUrl(null)
          setActiveViewerMessage(null)
          setActiveCustomGallery([])
        }}
        onNavigate={handleNavigatePhoto}
        onForward={(msg) => onOpenDirectForward(msg)}
        onDeleteMessage={async (msg) => {
          if (onDeleteMessage) {
            await onDeleteMessage(msg)
          }
        }}
        onEditMessage={(msg) => {
          editingDraftBackupRef.current = inputText
          setEditingMessage(msg)
          setReplyMessage(null)
          setInputText(msg.text || '')
          setTimeout(() => textareaRef.current?.focus(), 50)
        }}
        onGoToMessage={(msgId) => {
          handleScrollToReply(msgId)
        }}
      />
        </React.Suspense>
      )}

      {/* 6. Telegram Desktop Right-Click Context Menu */}
      <AnimatePresence>
        {contextMenu && (
          <>
            <div
              className="fixed inset-0 z-40 bg-black/10 backdrop-blur-[0.5px]"
              onClick={() => setContextMenu(null)}
              onContextMenu={(e) => {
                e.preventDefault()
                setContextMenu(null)
              }}
            />
            <SmartContextMenu x={contextMenu.x} y={contextMenu.y}>
          {/* Telegram Desktop Media & Photo Context Actions */}
          {(() => {
            const msg = contextMenu.message
            const isDocument = msg.mediaType === 'document'
            const isAudioOrVoice = msg.mediaType === 'audio' || msg.mediaType === 'voice'
            const isVideo = msg.mediaType === 'video' || (msg.mediaType as string) === 'round'
            const isPhotoMsg = !isDocument && !isAudioOrVoice && !isVideo && Boolean(
              msg.mediaType === 'photo' ||
              (msg.mediaType as string) === 'image' ||
              (msg.mediaUrl &&
                !msg.isSticker &&
                msg.mediaType !== 'sticker')
            )
            const photoUrl = downloadedMedia[msg.id] || msg.mediaUrl
            const hasAnyMedia = Boolean(
              (msg.mediaType && (msg.mediaType as string) !== 'text' && !msg.isService) ||
              msg.mediaFileName ||
              msg.mediaUrl
            )

            if (isPhotoMsg) {
              return (
                <>
                  {/* Open Image in Fullscreen Viewer */}
                  <button
                    type="button"
                    onClick={() => {
                      setContextMenu(null)
                      handleOpenMediaViewer(msg, photoUrl)
                    }}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-accent-cyan hover:text-white hover:bg-accent-cyan/20 transition-colors text-left cursor-pointer font-medium"
                  >
                    <Maximize2 className="w-3.5 h-3.5 shrink-0 text-accent-cyan" />
                    <span>{t('chat.open_image') || 'Open Image'}</span>
                  </button>

                  {/* Copy Image to System Clipboard */}
                  <button
                    type="button"
                    onClick={async () => {
                      setContextMenu(null)
                      let url = photoUrl
                      if (!url) {
                        showToast(t('chat.preparing_save') || 'Preparing image...')
                        url = (await requestMediaDownload(msg, false, true)) || undefined
                      }
                      if (url) {
                        const ok = await copyImageToClipboard(url)
                        if (ok) {
                          showToast(t('chat.image_copied') || 'Image copied to clipboard')
                        } else {
                          showToast('Failed to copy image to clipboard')
                        }
                      }
                    }}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-gray-100 hover:text-white hover:bg-white/10 transition-colors text-left cursor-pointer font-medium"
                  >
                    <Copy className="w-3.5 h-3.5 shrink-0 text-accent-cyan" />
                    <span>{t('chat.copy_image') || 'Copy Image'}</span>
                  </button>

                  {/* Show in Folder (Telegram Desktop Parity) */}
                  <button
                    type="button"
                    onClick={async () => {
                      setContextMenu(null)
                      try {
                        const targetAccountId = msg.accountId || chat?.accountId
                        const targetChatId = msg.chatId || chat?.id
                        if (!targetAccountId || !targetChatId) return
                        showToast(t('chat.locating_file') || 'Locating file...')
                        const res = await window.guidegram?.showMediaInFolder?.(targetAccountId, targetChatId, msg.id)
                        if (res?.success) {
                          showToast(t('chat.opened_in_folder') || 'Opened folder in File Explorer')
                        } else {
                          showToast(res?.error || t('chat.file_not_found') || 'File not found on disk')
                        }
                      } catch (err: any) {
                        showToast(err?.message || 'Failed to reveal in folder')
                      }
                    }}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-gray-100 hover:text-white hover:bg-white/10 transition-colors text-left cursor-pointer font-medium"
                  >
                    <Folder className="w-3.5 h-3.5 shrink-0 text-accent-cyan" />
                    <span>{t('chat.show_in_folder') || 'Show in Folder'}</span>
                  </button>

                  {/* Save Image As Native Dialog */}
                  <button
                    type="button"
                    onClick={async () => {
                      setContextMenu(null)
                      await handleSaveMedia(msg)
                    }}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-gray-100 hover:text-white hover:bg-white/10 transition-colors text-left cursor-pointer font-medium"
                  >
                    <Download className="w-3.5 h-3.5 shrink-0 text-accent-cyan" />
                    <span>{t('chat.save_image_as') || 'Save Image As...'}</span>
                  </button>

                  <div className="h-px bg-white/10 my-1 -mx-1" />
                </>
              )
            }

            if (!isPhotoMsg && hasAnyMedia) {
              return (
                <>
                  {/* Open File / Document */}
                  <button
                    type="button"
                    onClick={async () => {
                      setContextMenu(null)
                      try {
                        const targetAccountId = msg.accountId || chat?.accountId
                        const targetChatId = msg.chatId || chat?.id
                        if (!targetAccountId || !targetChatId) return
                        const res = await window.guidegram?.openMediaFile?.(targetAccountId, targetChatId, msg.id)
                        if (!res?.success) {
                          showToast(res?.error || t('chat.file_open_error') || 'Failed to open file')
                        }
                      } catch (err: any) {
                        showToast(err?.message || 'Failed to open file')
                      }
                    }}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-gray-100 hover:text-white hover:bg-white/10 transition-colors text-left cursor-pointer font-medium"
                  >
                    <FileText className="w-3.5 h-3.5 shrink-0 text-accent-cyan" />
                    <span>{t('chat.open_file') || 'Open File'}</span>
                  </button>

                  {/* Show in Folder (Telegram Desktop Parity) */}
                  <button
                    type="button"
                    onClick={async () => {
                      setContextMenu(null)
                      try {
                        const targetAccountId = msg.accountId || chat?.accountId
                        const targetChatId = msg.chatId || chat?.id
                        if (!targetAccountId || !targetChatId) return
                        showToast(t('chat.locating_file') || 'Locating file...')
                        const res = await window.guidegram?.showMediaInFolder?.(targetAccountId, targetChatId, msg.id)
                        if (res?.success) {
                          showToast(t('chat.opened_in_folder') || 'Opened folder in File Explorer')
                        } else {
                          showToast(res?.error || t('chat.file_not_found') || 'File not found on disk')
                        }
                      } catch (err: any) {
                        showToast(err?.message || 'Failed to reveal in folder')
                      }
                    }}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-gray-100 hover:text-white hover:bg-white/10 transition-colors text-left cursor-pointer font-medium"
                  >
                    <Folder className="w-3.5 h-3.5 shrink-0 text-accent-cyan" />
                    <span>{t('chat.show_in_folder') || 'Show in Folder'}</span>
                  </button>

                  {/* Save Media File As... */}
                  <button
                    type="button"
                    onClick={async () => {
                      setContextMenu(null)
                      await handleSaveMedia(msg)
                    }}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-gray-100 hover:text-white hover:bg-white/10 transition-colors text-left cursor-pointer font-medium"
                  >
                    <Download className="w-3.5 h-3.5 shrink-0 text-accent-cyan" />
                    <span>{t('chat.save_file_as') || 'Save File As...'}</span>
                  </button>

                  {/* Copy Filename (Telegram Desktop Parity) */}
                  {msg.mediaFileName && (
                    <button
                      type="button"
                      onClick={async () => {
                        await copyTextToClipboard(msg.mediaFileName!)
                        setContextMenu(null)
                        showToast(t('chat.filename_copied') || `Copied: ${msg.mediaFileName}`)
                      }}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-gray-100 hover:text-white hover:bg-white/10 transition-colors text-left cursor-pointer font-medium"
                    >
                      <Copy className="w-3.5 h-3.5 shrink-0 text-accent-cyan" />
                      <span>{t('chat.copy_filename') || 'Copy Filename'}</span>
                    </button>
                  )}

                  <div className="h-px bg-white/10 my-1 -mx-1" />
                </>
              )
            }

            return null
          })()}

          {/* Specific Link Actions (when right-clicking directly on a link) */}
          {contextMenu.linkUrl && (
            <>
              {/* Open Link */}
              <button
                type="button"
                onClick={() => {
                  const url = contextMenu.linkUrl!
                  setContextMenu(null)
                  handleSafeOpenUrl(url)
                }}
                className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-accent-cyan hover:text-white hover:bg-accent-cyan/20 transition-colors text-left cursor-pointer font-medium"
              >
                <ExternalLink className="w-3.5 h-3.5 shrink-0 text-accent-cyan" />
                <span className="truncate">
                  {contextMenu.linkUrl.startsWith('https://t.me/') || contextMenu.linkUrl.startsWith('tg://')
                    ? (t('chat.open_telegram_link') || 'Open in Telegram')
                    : (t('chat.open_link') || 'Open Link')}
                </span>
              </button>

              {/* Copy Link (Copies the URL of this specific link) */}
              <button
                type="button"
                onClick={async () => {
                  await copyTextToClipboard(contextMenu.linkUrl!)
                  setContextMenu(null)
                  showToast(t('chat.link_copied') || 'Link copied to clipboard')
                }}
                className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-gray-100 hover:text-white hover:bg-white/10 transition-colors text-left cursor-pointer font-medium"
              >
                <Copy className="w-3.5 h-3.5 shrink-0 text-accent-cyan" />
                <span>{t('chat.copy_link') || 'Copy Link'}</span>
              </button>

              <div className="h-px bg-white/10 my-1 -mx-1" />
            </>
          )}

          {/* Custom Emoji Specific Actions */}
          {(() => {
            const clicked = contextMenu.clickedCustomEmoji
            const selectedList = contextMenu.selectedCustomEmojis
            const messageList = contextMenu.messageCustomEmojis

            // Effective single emoji to show details for (either clicked directly, or only 1 emoji in message when no specific selection)
            const singleEmoji = clicked || (!selectedList?.length && messageList?.length === 1 ? messageList[0] : null)

            // Multiple emojis to copy as batch (either selected subset or all in message)
            const batchEmojis = selectedList && selectedList.length > 1
              ? selectedList
              : (messageList && messageList.length > 1 ? messageList : null)

            if (!singleEmoji && !batchEmojis) return null

            return (
              <>
                {/* Single Emoji Preview & Actions */}
                {singleEmoji && (
                  <>
                    <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-accent-cyan/10 border border-accent-cyan/20 text-accent-cyan text-xs font-mono select-none">
                      <Sparkles className="w-3.5 h-3.5 shrink-0 text-accent-cyan" />
                      <span className="font-sans font-bold text-sm leading-none">{singleEmoji.emoji}</span>
                      <span className="text-gray-300 truncate font-mono text-[11px]">ID: {singleEmoji.documentId}</span>
                    </div>

                    {/* Copy Emoji & ID (e.g. 💎:5888771578702861554) */}
                    <button
                      type="button"
                      onClick={async () => {
                        const textToCopy = `${singleEmoji.emoji}:${singleEmoji.documentId}`
                        await copyTextToClipboard(textToCopy)
                        setContextMenu(null)
                        showToast(`Copied: ${textToCopy}`)
                      }}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-accent-cyan hover:text-white hover:bg-accent-cyan/20 transition-colors text-left cursor-pointer font-medium"
                    >
                      <Copy className="w-3.5 h-3.5 shrink-0 text-accent-cyan" />
                      <span className="truncate">
                        Copy Emoji ID ({singleEmoji.emoji}:{singleEmoji.documentId.length > 10 ? `${singleEmoji.documentId.slice(0, 10)}…` : singleEmoji.documentId})
                      </span>
                    </button>

                    {/* Copy Raw Document ID */}
                    <button
                      type="button"
                      onClick={async () => {
                        await copyTextToClipboard(singleEmoji.documentId)
                        setContextMenu(null)
                        showToast(`Copied Emoji ID: ${singleEmoji.documentId}`)
                      }}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-gray-200 hover:text-white hover:bg-white/10 transition-colors text-left cursor-pointer font-medium"
                    >
                      <Hash className="w-3.5 h-3.5 shrink-0 text-primary-400" />
                      <span className="truncate">Copy Raw ID ({singleEmoji.documentId})</span>
                    </button>
                  </>
                )}

                {/* Batch Copy All / Selected Emoji IDs */}
                {batchEmojis && (
                  <button
                    type="button"
                    onClick={async () => {
                      const formatted = batchEmojis.map((e) => `${e.emoji}:${e.documentId}`).join('\n')
                      await copyTextToClipboard(formatted)
                      setContextMenu(null)
                      showToast(`Copied ${batchEmojis.length} Emoji IDs`)
                    }}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-amber-300 hover:text-white hover:bg-amber-500/20 transition-colors text-left cursor-pointer font-medium"
                  >
                    <Copy className="w-3.5 h-3.5 shrink-0 text-amber-400" />
                    <span className="truncate">
                      {selectedList && selectedList.length > 1
                        ? `Copy Selected Emoji IDs (${batchEmojis.length})`
                        : `Copy All Emoji IDs (${batchEmojis.length})`}
                    </span>
                  </button>
                )}

                <div className="h-px bg-white/10 my-1 -mx-1" />
              </>
            )
          })()}

          {/* Reply to message */}
          <button
            type="button"
            onClick={() => {
              setReplyMessage(contextMenu.message)
              setEditingMessage(null)
              setContextMenu(null)
              setTimeout(() => textareaRef.current?.focus(), 50)
            }}
            className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-primary-300 hover:text-white hover:bg-primary-600/30 transition-colors text-left cursor-pointer"
          >
            <Reply className="w-3.5 h-3.5 shrink-0 text-primary-400" />
            <span>{t('app.reply') || 'Reply'}</span>
          </button>

          {/* Select / Deselect message */}
          <button
            type="button"
            onClick={() => {
              const msg = contextMenu.message
              setContextMenu(null)
              toggleSelectMessage(msg.id)
            }}
            className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-gray-200 hover:text-white hover:bg-white/10 transition-colors text-left cursor-pointer"
          >
            <CheckSquare className="w-3.5 h-3.5 shrink-0 text-primary-400" />
            <span>{isMessageSelected(contextMenu.message.id) ? (t('chat.deselect') || 'Deselect') : (t('chat.select') || 'Select')}</span>
          </button>

          {/* Edit own message or media caption (including Saved Messages) */}
          {!contextMenu.message.isService &&
            (contextMenu.message.isOutgoing || chat?.isSavedMessages || chat?.id === 'saved_messages') &&
            (Boolean(contextMenu.message.text?.trim()) || Boolean(contextMenu.message.mediaType || contextMenu.message.mediaUrl)) && (
              <button
                type="button"
                onClick={() => {
                  editingDraftBackupRef.current = inputText
                  setEditingMessage(contextMenu.message)
                  setReplyMessage(null)
                  setInputText(contextMenu.message.text || '')
                  setContextMenu(null)
                  setTimeout(() => textareaRef.current?.focus(), 50)
                }}
                className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-accent-cyan hover:text-white hover:bg-accent-cyan/15 transition-colors text-left cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5 shrink-0 text-accent-cyan" />
                <span>
                  {!contextMenu.message.text?.trim() && (contextMenu.message.mediaType || contextMenu.message.mediaUrl)
                    ? (t('chat.add_caption') || 'Add Caption')
                    : (t('chat.edit_message') || 'Edit Message')}
                </span>
              </button>
            )}

          {/* Pin / Unpin message */}
          {canPinMessage() && (
            <button
              type="button"
              onClick={async () => {
                const msg = contextMenu.message
                setContextMenu(null)
                await handleTogglePinMessage(msg)
              }}
              className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-gray-200 hover:text-white hover:bg-white/10 transition-colors text-left cursor-pointer"
            >
              <Pin className="w-3.5 h-3.5 shrink-0 text-amber-400" />
              <span>{isMessagePinned(contextMenu.message.id) ? 'Unpin Message' : 'Pin Message'}</span>
            </button>
          )}

          {/* Quote Selection into Input (if text selected) */}
          {contextMenu.selectedText && (
            <button
              type="button"
              onClick={() => {
                const quoteText = `> ${contextMenu.selectedText}\n`
                setInputText((prev) => (prev ? `${prev}\n${quoteText}` : quoteText))
                setContextMenu(null)
                showToast('Quoted selected text')
              }}
              className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-primary-300 hover:text-white hover:bg-primary-600/30 transition-colors text-left cursor-pointer"
            >
              <Quote className="w-3.5 h-3.5 shrink-0 text-primary-400" />
              <span>Quote Selection</span>
            </button>
          )}

          {/* Copy Selected Text */}
          {contextMenu.selectedText && (
            <button
              type="button"
              onClick={async () => {
                await copyTextToClipboard(contextMenu.selectedText!)
                setContextMenu(null)
                showToast('Copied selected text')
              }}
              className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-gray-200 hover:text-white hover:bg-white/10 transition-colors text-left cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5 shrink-0 text-gray-400" />
              <span>Copy Selected Text</span>
            </button>
          )}

          {/* Copy Entire Message Text */}
          {contextMenu.message.text && (
            <button
              type="button"
              onClick={async () => {
                await copyTextToClipboard(contextMenu.message.text || '')
                setContextMenu(null)
                showToast(`Copied message #${contextMenu.message.id} text`)
              }}
              className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-gray-200 hover:text-white hover:bg-white/10 transition-colors text-left cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5 shrink-0 text-gray-400" />
              <span>{t('chat.copy_message_text') || 'Copy Message Text'}</span>
            </button>
          )}

          {/* Copy Link to Message */}
          <button
            type="button"
            onClick={async () => {
              const link = chat.username
                ? `https://t.me/${chat.username}/${contextMenu.message.id}`
                : `https://t.me/c/${chat.id.replace(/^-100/, '')}/${contextMenu.message.id}`
              await copyTextToClipboard(link)
              setContextMenu(null)
              showToast(t('chat.message_link_copied') || 'Copied link to message')
            }}
            className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-gray-200 hover:text-white hover:bg-white/10 transition-colors text-left cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5 shrink-0 text-gray-400" />
            <span>{t('chat.copy_message_link') || 'Copy Message Link'}</span>
          </button>

          {/* 64Gram Copy Message ID */}
          <button
            type="button"
            onClick={async () => {
              await copyTextToClipboard(contextMenu.message.id.toString())
              setContextMenu(null)
              showToast(`Copied Message ID #${contextMenu.message.id}`)
            }}
            className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-gray-200 hover:text-white hover:bg-white/10 transition-colors text-left cursor-pointer"
          >
            <Hash className="w-3.5 h-3.5 shrink-0 text-primary-400" />
            <span>Copy Message ID (#{contextMenu.message.id})</span>
          </button>

          {/* 64Gram Copy User ID */}
          {contextMenu.message.senderId && (
            <button
              type="button"
              onClick={async () => {
                await copyTextToClipboard(contextMenu.message.senderId!)
                setContextMenu(null)
                showToast(`Copied User ID: ${contextMenu.message.senderId}`)
              }}
              className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-gray-200 hover:text-white hover:bg-white/10 transition-colors text-left cursor-pointer"
            >
              <User className="w-3.5 h-3.5 shrink-0 text-accent-cyan" />
              <span>Copy User ID ({contextMenu.message.senderId})</span>
            </button>
          )}

          {/* View User Profile in Group */}
          {chat.isGroup && contextMenu.message.senderId && (
            <button
              type="button"
              onClick={() => {
                const sid = contextMenu.message.senderId!
                const sname = contextMenu.message.senderName
                setContextMenu(null)
                handleOpenUserProfile(sid, sname)
              }}
              className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-gray-200 hover:text-white hover:bg-white/10 transition-colors text-left cursor-pointer"
            >
              <User className="w-3.5 h-3.5 shrink-0 text-primary-400" />
              <span>View profile of {contextMenu.message.senderName || 'user'}</span>
            </button>
          )}

          {/* 64Gram Search Messages from this User (in group chats) */}
          {chat.isGroup && (contextMenu.message.senderId || contextMenu.message.senderName) && (
            <button
              type="button"
              onClick={() => {
                const senderId = contextMenu.message.senderId
                const senderName = contextMenu.message.senderName
                setContextMenu(null)
                handleSearchFromUser(senderId, senderName)
              }}
              className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-accent-cyan hover:text-white hover:bg-accent-cyan/15 transition-colors text-left cursor-pointer"
            >
              <Search className="w-3.5 h-3.5 shrink-0 text-accent-cyan" />
              <span>Search messages from {contextMenu.message.senderName || 'this user'}</span>
            </button>
          )}

          {/* Direct Forward without quote (Alt+F) */}
          <button
            type="button"
            onClick={() => {
              const msg = contextMenu.message
              setContextMenu(null)
              onOpenDirectForward(msg)
            }}
            className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-gray-200 hover:text-white hover:bg-white/10 transition-colors text-left cursor-pointer"
          >
            <Forward className="w-3.5 h-3.5 shrink-0 text-gray-400" />
            <span>Forward (Alt+F)</span>
          </button>

          {/* Quick Forward to Saved Messages (hidden when inside Saved Messages) */}
          {quickForwardToSaved && onQuickForwardToSaved && !chat?.isSavedMessages && chat?.id !== 'saved_messages' && (
            <button
              type="button"
              onClick={async () => {
                const msg = contextMenu.message
                setContextMenu(null)
                const ok = await onQuickForwardToSaved(msg)
                if (ok !== false) {
                  showToast('Saved to Saved Messages!')
                } else {
                  showToast('Failed to save message')
                }
              }}
              className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-gray-200 hover:text-white hover:bg-white/10 transition-colors text-left cursor-pointer"
            >
              <Bookmark className="w-3.5 h-3.5 shrink-0 text-accent-cyan" />
              <span>Save to Saved Messages</span>
            </button>
          )}

          <div className="h-px bg-white/5 my-1" />

          {/* Delete Message (Permission Checked) or Remove from Local Vault */}
          {contextMenu.message.isDeletedLocally ? (
            <button
              type="button"
              onClick={async () => {
                const msg = contextMenu.message
                setContextMenu(null)
                if (chat?.accountId && chat?.id && window.guidegram?.purgeSingleAuditMessage) {
                  await window.guidegram.purgeSingleAuditMessage(chat.accountId, chat.id, msg.id)
                }
                if (onDeleteMessage) {
                  onDeleteMessage(msg)
                } else if (onMergeHistoricalMessages) {
                  onMergeHistoricalMessages(messages.filter((m) => m.id !== msg.id))
                }
                showToast(isFa ? `پیام #${msg.id} از حافظه محلی حذف شد` : `Removed message #${msg.id} from local vault`)
              }}
              className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-accent-rose hover:bg-accent-rose/15 transition-colors text-left cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5 shrink-0 text-accent-rose" />
              <span>{isFa ? 'حذف از حافظه محلی' : 'Remove from Local Vault'}</span>
            </button>
          ) : (
            onDeleteMessage && canDeleteMessage(contextMenu.message) && (
              <button
                type="button"
                onClick={async () => {
                  const msg = contextMenu.message
                  setContextMenu(null)
                  const isSaved = Boolean(chat?.isSavedMessages || chat?.id === 'saved_messages')
                  const confirmMsg = isSaved
                    ? `Delete message #${msg.id} from Saved Messages?`
                    : alwaysDeleteBoth
                    ? `Delete message #${msg.id} for both sides?`
                    : `Delete message #${msg.id}?`
                  if (window.confirm(confirmMsg)) {
                    const ok = await handleDeleteWithThanos(msg)
                    if (ok !== false) {
                      showToast(`Deleted message #${msg.id}`)
                    } else {
                      showToast('Failed to delete message')
                    }
                  }
                }}
                className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-accent-rose hover:bg-accent-rose/15 transition-colors text-left cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5 shrink-0" />
                <span>{chat?.isSavedMessages || chat?.id === 'saved_messages' ? 'Delete from Saved Messages' : alwaysDeleteBoth ? 'Delete for Everyone' : 'Delete Message'}</span>
              </button>
            )
          )}
        </SmartContextMenu>
      </>
    )}
  </AnimatePresence>

      {/* 64Gram External Link Security Modal */}
      {pendingExternalUrl && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-modal w-full max-w-sm rounded-3xl p-5 shadow-2xl border border-white/10 flex flex-col gap-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-amber-500/15 text-amber-300 flex items-center justify-center border border-amber-500/20 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white">Open External Link?</h3>
                <p className="text-[11px] text-gray-400">Telegram Desktop security check</p>
              </div>
            </div>

            <div className="p-2.5 rounded-xl bg-dark-800 border border-white/5 font-mono text-xs text-accent-cyan break-all max-h-24 overflow-y-auto">
              {pendingExternalUrl}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/10">
              <button
                type="button"
                onClick={() => setPendingExternalUrl(null)}
                className="px-3.5 py-1.5 rounded-xl text-xs font-semibold text-gray-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const url = pendingExternalUrl
                  setPendingExternalUrl(null)
                  if (url) safeOpenExternalUrl(url)
                }}
                className="px-4 py-1.5 rounded-xl text-xs font-semibold bg-primary-600 hover:bg-primary-500 text-white transition-all shadow-glow cursor-pointer"
              >
                Open Link
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Pinned Messages Search Drawer Modal (Telegram Desktop v6.7.8) */}
      {isPinnedDrawerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-150 select-none">
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-dark-850 border border-white/10 rounded-3xl shadow-2xl p-5 flex flex-col gap-4 animate-in zoom-in-95 duration-150 max-h-[80vh]"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-accent-cyan/20 text-accent-cyan flex items-center justify-center">
                  <Pin className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">Pinned Messages</h3>
                  <p className="text-[10px] text-gray-400">
                    {chatDetails?.pinnedMessages?.length || 0} pinned in {chat?.title}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsPinnedDrawerOpen(false)
                  setPinnedSearchQuery('')
                }}
                className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Search Input for Pinned Messages */}
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-dark-800 border border-white/5 focus-within:border-accent-cyan/50 transition-colors">
              <Search className="w-3.5 h-3.5 text-gray-400" />
              <input
                type="text"
                placeholder="Search in pinned messages..."
                value={pinnedSearchQuery}
                onChange={(e) => setPinnedSearchQuery(e.target.value)}
                className="flex-1 bg-transparent text-xs text-white placeholder-gray-500 focus:outline-none"
              />
              {pinnedSearchQuery && (
                <button
                  type="button"
                  onClick={() => setPinnedSearchQuery('')}
                  className="p-0.5 text-gray-400 hover:text-white"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            {/* Pinned Messages List */}
            <div className="flex-1 min-h-0 overflow-y-auto space-y-2 pr-1">
              {(() => {
                const list = chatDetails?.pinnedMessages || (chatDetails?.pinnedMessage ? [chatDetails.pinnedMessage] : [])
                const filtered = pinnedSearchQuery.trim()
                  ? list.filter((p) => (p.text || '').toLowerCase().includes(pinnedSearchQuery.toLowerCase()))
                  : list

                if (filtered.length === 0) {
                  return (
                    <div className="py-8 text-center text-xs text-gray-500">
                      {pinnedSearchQuery ? 'No matching pinned messages' : 'No pinned messages found'}
                    </div>
                  )
                }

                return filtered.map((pm, idx) => (
                  <div
                    key={pm.id}
                    onClick={() => {
                      setIsPinnedDrawerOpen(false)
                      handleScrollToReply(pm.id)
                    }}
                    className="p-3 rounded-2xl bg-dark-800 hover:bg-dark-750 border border-white/5 hover:border-accent-cyan/30 transition-all cursor-pointer group flex flex-col gap-1 text-left"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold text-accent-cyan">
                        {pm.senderName ? `${pm.senderName} • ` : ''}#{pm.id} {pm.date ? `• ${new Date(pm.date < 1e11 ? pm.date * 1000 : pm.date).toLocaleDateString()}` : ''}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {canPinMessage() && (
                          <button
                            type="button"
                            title="Unpin message"
                            onClick={async (e) => {
                              e.stopPropagation()
                              try {
                                await window.guidegram.unpinMessage(chat.accountId, chat.id, pm.id)
                                const details = await window.guidegram.getChatDetails(chat.accountId, chat.id)
                                if (details) setChatDetails(details)
                                showToast('Message unpinned')
                              } catch (err: any) {
                                showToast(`Failed to unpin: ${err?.message || err}`)
                              }
                            }}
                            className="p-1 rounded-md text-gray-400 hover:text-accent-rose hover:bg-white/10 transition-colors"
                          >
                            <PinOff className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <ChevronRight className="w-3.5 h-3.5 text-gray-500 group-hover:text-accent-cyan transition-colors" />
                      </div>
                    </div>
                    <p className="text-xs text-gray-200 line-clamp-3 leading-relaxed break-words">
                      {pm.text || `Message #${pm.id}`}
                    </p>
                  </div>
                ))
              })()}
            </div>
          </div>
        </div>
      )}

      <React.Suspense fallback={null}>
      {/* 7. Group Advanced Analytics & Statistics Modal */}
      {chat.isGroup && isStatsModalOpen && (
        <GroupStatsModal
          isOpen={isStatsModalOpen}
          onClose={() => setIsStatsModalOpen(false)}
          chat={chat}
          chatDetails={chatDetails}
          messages={messages}
        />
      )}

      {/* 8. Scheduled Messages Modal */}
      {isScheduledListOpen && chat && (
        <ScheduledMessagesModal
          isOpen={isScheduledListOpen}
          onClose={() => setIsScheduledListOpen(false)}
          accountId={chat.accountId}
          chatId={chat.id}
          chatTitle={chatDetails?.title || chat.title}
          onEditMessage={(text) => {
            setInputText(text)
            setTimeout(() => textareaRef.current?.focus(), 80)
          }}
          onScheduledChanged={refreshScheduledMessages}
        />
      )}

      {/* Shared Media Gallery Drawer */}
      {isSharedMediaOpen && chat && (
        <SharedMediaDrawer
          isOpen={isSharedMediaOpen}
          onClose={() => setIsSharedMediaOpen(false)}
          chat={chat}
        />
      )}

      {/* Telegram Desktop Style In-Chat Search Results Drawer */}
      {isSearchResultsDrawerOpen && chat && !chat.isSavedMessages && (
        <ChatSearchResultsDrawer
          isOpen={isSearchResultsDrawerOpen}
          onClose={() => setIsSearchResultsDrawerOpen(false)}
          chat={chat}
          searchQuery={searchQuery}
          onSearchQueryChange={(q) => setSearchQuery(q)}
          results={chatSearchResults || []}
          totalCount={chatSearchResults ? ((chatSearchResults as any).totalCount || chatSearchResults.length) : 0}
          isLoading={isChatSearching}
          activeMessageId={chatSearchResults && chatSearchResults[searchMatchIndex] ? chatSearchResults[searchMatchIndex].id : undefined}
          onSelectMessage={(msgId) => {
            const idx = (chatSearchResults || []).findIndex((m) => m.id === msgId)
            if (idx !== -1) setSearchMatchIndex(idx)
            handleScrollToReply(msgId)
          }}
        />
      )}

      {/* 9. MTProto Native Media Drawer (Emojis, Stickers, GIFs) */}
      {isStickerDrawerOpen && chat && (
        <MediaPickerDrawer
          isOpen={isStickerDrawerOpen}
          onClose={() => setIsStickerDrawerOpen(false)}
          accountId={chat.accountId}
          chatId={chat.id}
          onSelectEmoji={handleInsertEmoji}
          onSelectSticker={handleSendSticker}
          onSelectGif={handleSendGif}
        />
      )}
      {false && <StickerPickerDrawer isOpen={false} onClose={() => {}} accountId="" chatId="" onSelectSticker={() => {}} />}

      {/* 10. 64Gram Local Edit History Tracker Modal */}
      {viewingEditHistoryMsg && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4 animate-in fade-in"
          onClick={() => setViewingEditHistoryMsg(null)}
        >
          <div
            className="w-full max-w-lg bg-dark-900 border border-white/10 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[80vh] text-gray-100"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between bg-dark-800/80">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-accent-cyan/15 border border-accent-cyan/30 text-accent-cyan">
                  <History className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <span>Message Edit History</span>
                    <span className="font-mono text-xs px-2 py-0.5 rounded-full bg-black/30 border border-white/10 text-accent-cyan">
                      #{viewingEditHistoryMsg.id}
                    </span>
                  </h3>
                  <p className="text-[11px] text-gray-400">
                    Chronological revision timeline ({(viewingEditHistoryMsg.editHistory?.length || 0) + 1} versions)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setViewingEditHistoryMsg(null)}
                className="p-1.5 rounded-lg hover:bg-white/10 text-gray-400 hover:text-white transition-colors"
                title="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Revision Timeline List */}
            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              {viewingEditHistoryMsg.editHistory &&
                viewingEditHistoryMsg.editHistory.map((rev, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 rounded-xl bg-dark-800/60 border border-white/5 space-y-2 relative"
                  >
                    <div className="flex items-center justify-between text-[11px] text-gray-400 border-b border-white/5 pb-2">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded bg-white/5 font-semibold text-gray-300">
                          {idx === 0 ? 'Original Version' : `Revision #${idx + 1}`}
                        </span>
                        <span className="font-mono text-[10px] text-gray-400">
                          {formatMessageTime(rev.date)}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await copyTextToClipboard(rev.text)
                          showToast('Copied revision text to clipboard')
                        }}
                        className="hover:text-accent-cyan transition-colors p-1"
                        title="Copy this revision"
                      >
                        <Copy className="w-3 h-3" />
                      </button>
                    </div>
                    <div className="whitespace-pre-wrap break-words text-gray-200 leading-relaxed font-sans select-text">
                      {rev.text || <span className="italic opacity-50">[Empty text]</span>}
                    </div>
                  </div>
                ))}

              {/* Current Version Card */}
              <div className="p-3.5 rounded-xl bg-accent-cyan/10 border border-accent-cyan/30 space-y-2 relative">
                <div className="flex items-center justify-between text-[11px] text-accent-cyan border-b border-accent-cyan/20 pb-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-accent-cyan/20 font-bold text-accent-cyan">
                      Current Version
                    </span>
                    <span className="font-mono text-[10px] text-gray-300">
                      {formatMessageTime(viewingEditHistoryMsg.editDate || viewingEditHistoryMsg.date)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await copyTextToClipboard(viewingEditHistoryMsg.text)
                      showToast('Copied current text to clipboard')
                    }}
                    className="hover:text-accent-cyan transition-colors p-1"
                    title="Copy current version"
                  >
                    <Copy className="w-3 h-3" />
                  </button>
                </div>
                <div className="whitespace-pre-wrap break-words text-white leading-relaxed font-sans select-text font-medium">
                  {viewingEditHistoryMsg.text || (
                    <span className="italic opacity-50">[Empty text]</span>
                  )}
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="px-5 py-3 border-t border-white/10 bg-dark-800/80 flex justify-end">
              <button
                type="button"
                onClick={() => setViewingEditHistoryMsg(null)}
                className="px-4 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 9. Create Poll & Quiz Modal */}
      {isCreatePollOpen && chat && (
        <CreatePollModal
          isOpen={isCreatePollOpen}
          accountId={chat.accountId}
          chatId={chat.id}
          onClose={() => setIsCreatePollOpen(false)}
          onSuccess={() => {
            setIsCreatePollOpen(false)
            if (chat) {
              window.guidegram?.getMessages(chat.accountId, chat.id, 30).then((msgs) => {
                if (msgs && onMergeHistoricalMessages) {
                  onMergeHistoricalMessages(msgs)
                }
              }).catch(() => {})
            }
          }}
        />
      )}

      {/* 10. Telegram Mini App (TWA) Modal */}
      {activeMiniApp && (
        <MiniAppModal
          isOpen={!!activeMiniApp}
          url={activeMiniApp.url}
          title={activeMiniApp.title}
          botName={activeMiniApp.botName}
          botUsername={activeMiniApp.botUsername}
          accountId={chat?.accountId}
          botPeerId={chat?.id}
          onClose={() => setActiveMiniApp(null)}
          onOpenInNewWindow={() => {
            if (window.guidegram?.openMiniApp) {
              window.guidegram.openMiniApp(activeMiniApp.url, activeMiniApp.title)
              setActiveMiniApp(null)
            }
          }}
        />
      )}

      {/* 11. Admin Log / Recent Actions Modal */}
      {isAdminLogOpen && chat && (
        <AdminLogModal
          isOpen={isAdminLogOpen}
          accountId={chat.accountId}
          chatId={chat.id}
          chatTitle={chat.title}
          onClose={() => setIsAdminLogOpen(false)}
        />
      )}

      {/* 11b. Group / Channel Member Management */}
      {isMembersModalOpen && chat && (
        <ChatMembersModal
          isOpen={isMembersModalOpen}
          accountId={chat.accountId}
          chatId={chat.id}
          chatTitle={chatDetails?.title || chat.title}
          details={chatDetails}
          onClose={() => setIsMembersModalOpen(false)}
          onOpenProfile={(peerId, name) => {
            setIsMembersModalOpen(false)
            setIsInfoOpen(false)
            handleOpenUserProfile(peerId, name)
          }}
          onSearchMessages={(peerId, name) => {
            setIsMembersModalOpen(false)
            setIsInfoOpen(false)
            handleSearchFromUser(peerId, name)
          }}
          onChanged={() => {
            if (!window.guidegram?.getChatDetails) return
            window.guidegram
              .getChatDetails(chat.accountId, chat.id)
              .then((next) => {
                if (next) setChatDetails(next)
              })
              .catch(() => {})
          }}
        />
      )}

      {/* 11c. Group / Channel Settings */}
      {isChatSettingsModalOpen && chat && (
        <ChatSettingsModal
          isOpen={isChatSettingsModalOpen}
          accountId={chat.accountId}
          chatId={chat.id}
          chatTitle={chatDetails?.title || chat.title}
          details={chatDetails}
          onClose={() => setIsChatSettingsModalOpen(false)}
          onUpdated={(next) => setChatDetails(next)}
        />
      )}

      {/* 11d. Forum Topic Management */}
      {isForumTopicsModalOpen && chat && (
        <ForumTopicsModal
          isOpen={isForumTopicsModalOpen}
          accountId={chat.accountId}
          chatId={chat.id}
          chatTitle={chatDetails?.title || chat.title}
          topics={forumTopics}
          canManage={Boolean(chatDetails?.canManageTopics)}
          onClose={() => setIsForumTopicsModalOpen(false)}
          onTopicsChange={(next) => {
            setForumTopics(next)
            if (activeTopicId !== null && !next.some((topic) => topic.id === activeTopicId)) {
              setActiveTopicId(null)
            }
          }}
          onOpenTopic={(topicId) => setActiveTopicId(topicId)}
        />
      )}

      {/* 11e. Invite Link Management */}
      {isInviteLinksModalOpen && chat && (
        <ChatInviteLinksModal
          isOpen={isInviteLinksModalOpen}
          accountId={chat.accountId}
          chatId={chat.id}
          chatTitle={chatDetails?.title || chat.title}
          details={chatDetails}
          onClose={() => setIsInviteLinksModalOpen(false)}
          onInviteLinkChange={(link) => setInviteLink(link)}
        />
      )}

      {/* 12. Telegram Stars Paid Reaction Modal */}
      {paidReactionModalState.isOpen && paidReactionModalState.messageId && chat && (
        <PaidReactionModal
          isOpen={paidReactionModalState.isOpen}
          accountId={chat.accountId}
          chatId={chat.id}
          messageId={paidReactionModalState.messageId}
          onClose={() => setPaidReactionModalState({ isOpen: false, messageId: null })}
          onSuccess={() => {
            showToast(t('stars.reaction_sent_success'))
            if (chat) {
              window.guidegram?.getMessages(chat.accountId, chat.id, 30).then((msgs) => {
                if (msgs && onMergeHistoricalMessages) {
                  onMergeHistoricalMessages(msgs)
                }
              }).catch(() => {})
            }
          }}
        />
      )}

      {/* 13. Telegram Group Voice & Video Call Modal */}
      {isGroupCallModalOpen && chat && (
        <GroupCallModal
          isOpen={isGroupCallModalOpen}
          accountId={chat.accountId}
          chatId={chat.id}
          chatTitle={chat.title}
          isBroadcast={chatDetails?.isBroadcast}
          initialCallId={chatDetails?.groupCallId}
          initialAccessHash={chatDetails?.groupCallAccessHash}
          onClose={() => setIsGroupCallModalOpen(false)}
          onLeaveCall={() => setIsCallJoined(false)}
        />
      )}

      {/* 14. Telegram Instant View (IV) Article Reader Modal */}
      {isInstantViewOpen && (
        <InstantViewModal
          isOpen={isInstantViewOpen}
          article={instantViewArticle}
          isLoading={isInstantViewLoading}
          onClose={() => setIsInstantViewOpen(false)}
          onOpenExternal={handleSafeOpenUrl}
        />
      )}

      {/* 15. Telegram Chat History Exporter Modal */}
      {isExportChatOpen && chat && (
        <ExportChatModal
          isOpen={isExportChatOpen}
          chat={chat}
          accountId={chat.accountId}
          onClose={() => setIsExportChatOpen(false)}
        />
      )}

      {/* 16. Telegram Secret Chat E2EE Fingerprint Modal */}
      {isSecretFingerprintOpen && chat && (
        <SecretChatFingerprintModal
          isOpen={isSecretFingerprintOpen}
          chatTitle={chat.title}
          fingerprintHex={chat.secretChatFingerprint || chatDetails?.secretChatFingerprint || '4a:1b:9c:8d:ee:01:23:45'}
          visualEmojis={chat.secretChatVisualEmojis || chatDetails?.secretChatVisualEmojis || ['🔒', '🛡️', '⚡', '🗝️']}
          currentTtl={chat.secretChatTtl || chatDetails?.secretChatTtl || 0}
          onSetTtl={handleSetSecretChatTtl}
          onClose={() => setIsSecretFingerprintOpen(false)}
        />
      )}

      {/* 17. Telegram Game Leaderboard & High Scores Modal */}
      {gameScoreModalState.isOpen && chat && (
        <GameScoreModal
          isOpen={gameScoreModalState.isOpen}
          accountId={chat.accountId}
          peerId={chat.id}
          messageId={gameScoreModalState.messageId}
          gameTitle={gameScoreModalState.gameTitle}
          onClose={() => setGameScoreModalState({ isOpen: false, messageId: 0 })}
        />
      )}

      {/* 18. Telegram Auto-Delete Timer & History TTL Modal */}
      {isAutoDeleteModalOpen && chat && (
        <AutoDeleteModal
          isOpen={isAutoDeleteModalOpen}
          accountId={chat.accountId}
          chatId={chat.id}
          chatTitle={chat.title}
          currentPeriod={chatDetails?.historyTtlPeriod || chat.historyTtlPeriod || 0}
          onClose={() => setIsAutoDeleteModalOpen(false)}
          onSuccess={(newPeriod) => {
            showToast(`Auto-Delete: ${newPeriod === 0 ? 'Off' : `${Math.round(newPeriod / 86400)}d`}`)
            if (chatDetails) {
              setChatDetails({ ...chatDetails, historyTtlPeriod: newPeriod })
            }
          }}
        />
      )}

      {/* 19. Telegram Chat Themes & Custom Wallpaper Modal */}
      {isChatThemeModalOpen && chat && (
        <ChatThemeModal
          isOpen={isChatThemeModalOpen}
          chatTitle={chatDetails?.title || chat.title}
          currentTheme={chatDetails?.chatTheme || chat.chatTheme}
          currentWallpaper={chatDetails?.chatWallpaper || chat.chatWallpaper}
          onSelectTheme={handleSetChatTheme}
          onClose={() => setIsChatThemeModalOpen(false)}
        />
      )}

      {/* 20. Telegram Business Hours & Auto-Replies Modal */}
      {isBusinessModalOpen && chat && (
        <BusinessSettingsModal
          isOpen={isBusinessModalOpen}
          accountId={chat.accountId}
          onClose={() => setIsBusinessModalOpen(false)}
        />
      )}

      {/* 21. Telegram Channel Boosts & Stories Archiving Modal */}
      {isChannelBoostModalOpen && chat && (
        <ChannelBoostModal
          isOpen={isChannelBoostModalOpen}
          accountId={chat.accountId}
          channelId={chat.id}
          channelTitle={chatDetails?.title || chat.title}
          onClose={() => setIsChannelBoostModalOpen(false)}
        />
      )}

      {/* 22. Telegram Live Location & Geofencing Modal */}
      {isLiveLocationModalOpen && chat && (
        <LiveLocationModal
          isOpen={isLiveLocationModalOpen}
          accountId={chat.accountId}
          chatId={chat.id}
          chatTitle={chatDetails?.title || chat.title}
          onClose={() => setIsLiveLocationModalOpen(false)}
        />
      )}

      {/* 23. Telegram Star Subscriptions & Monetization Modal */}
      {isStarSubscriptionsModalOpen && chat && (
        <StarSubscriptionsModal
          isOpen={isStarSubscriptionsModalOpen}
          accountId={chat.accountId}
          peerId={chat.id}
          chatTitle={chatDetails?.title || chat.title}
          isCreatorOrAdmin={Boolean(chatDetails?.isCreator || chatDetails?.isAdmin)}
          onClose={() => setIsStarSubscriptionsModalOpen(false)}
        />
      )}

      {/* 24. Telegram Bot Menu Button & WebApp Launcher Config Modal */}
      {isBotMenuConfigModalOpen && chat && (
        <BotMenuButtonConfigModal
          isOpen={isBotMenuConfigModalOpen}
          accountId={chat.accountId}
          botId={chat.id}
          botTitle={chatDetails?.title || chat.title}
          onSaved={() => {
            if (window.guidegram?.getBotMenuButton) {
              window.guidegram.getBotMenuButton(chat.accountId, chat.id).then((btn) => {
                if (btn) setBotMenuButtonState(btn as any)
              })
            }
          }}
          onClose={() => setIsBotMenuConfigModalOpen(false)}
        />
      )}

      {/* 25. Telegram Star Reactions & Paid Media Composer Modal */}
      {isPaidMediaComposerModalOpen && chat && (
        <PaidMediaComposerModal
          isOpen={isPaidMediaComposerModalOpen}
          accountId={chat.accountId}
          chatId={chat.id}
          chatTitle={chatDetails?.title || chat.title}
          onClose={() => setIsPaidMediaComposerModalOpen(false)}
        />
      )}

      {/* 26. Telegram Star Gifts Shelf Modal */}
      {isStarGiftsModalOpen && chat && (
        <StarGiftsModal
          isOpen={isStarGiftsModalOpen}
          accountId={chat.accountId}
          peerId={chat.id}
          userName={chatDetails?.title || chat.title}
          initialSelectedGift={selectedStarGift}
          onClose={() => {
            setIsStarGiftsModalOpen(false)
            setSelectedStarGift(null)
          }}
        />
      )}

      {/* 27. Thanos Dust Disintegration Overlay */}
      {thanosTarget && (
        <ThanosDisintegrationOverlay
          targetRect={thanosTarget.rect}
          onComplete={() => setThanosTarget(null)}
        />
      )}

      {/* 28. In-App Photo & Media Editor Modal (editor/ parity) */}
      {editingAttachment && (
        <ImageEditorModal
          isOpen={Boolean(editingAttachment)}
          imageSrc={
            editingAttachment.attachment.path.startsWith('data:') ||
            editingAttachment.attachment.path.startsWith('blob:') ||
            editingAttachment.attachment.path.startsWith('guidegram-media://')
              ? editingAttachment.attachment.path
              : `guidegram-media://local/${encodeURIComponent(editingAttachment.attachment.path)}`
          }
          fileName={editingAttachment.attachment.name}
          onClose={() => setEditingAttachment(null)}
          onSave={handleSaveEditedImage}
        />
      )}

      {/* 29. Telegram-Parity Send Media Preview Modal (Ctrl+V, drop, pick) */}
      {sendMediaModalState && (
        <SendMediaPreviewModal
          isOpen={Boolean(sendMediaModalState)}
          items={sendMediaModalState.items}
          initialCaption={sendMediaModalState.initialCaption}
          onClose={() => setSendMediaModalState(null)}
          onSend={handleSendFromPreviewModal}
        />
      )}
      </React.Suspense>

      {/* 30. Custom Sleek Purge Deleted Messages Confirmation Modal */}
      {isPurgeModalOpen && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center bg-black/65 backdrop-blur-sm p-4 animate-in fade-in duration-150"
          role="dialog"
          aria-modal="true"
          onClick={() => !isPurgingChat && setIsPurgeModalOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-[#11151f]/95 border border-rose-500/25 shadow-2xl shadow-rose-950/30 p-5 text-gray-100 animate-in zoom-in-95 duration-150"
            dir={isFa ? 'rtl' : 'ltr'}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center shrink-0 text-rose-400">
                <Trash2 className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-bold text-white">
                  {isFa ? 'پاکسازی پیام‌های حذف‌شده' : 'Purge Deleted Messages'}
                </h3>
                <p className="text-xs text-gray-400 mt-1.5 leading-relaxed">
                  {isFa
                    ? `آیا از حذف کامل ${localDeletedCount} پیام دیلیت‌شده از حافظه محلی این چت اطمینان دارید؟ این عملیات قابل بازگشت نیست.`
                    : `Permanently purge ${localDeletedCount} deleted message${localDeletedCount > 1 ? 's' : ''} from local memory of this chat? This cannot be undone.`}
                </p>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={isPurgingChat}
                onClick={() => setIsPurgeModalOpen(false)}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold text-gray-300 bg-white/5 hover:bg-white/10 border border-white/10 transition-colors cursor-pointer disabled:opacity-50"
              >
                {isFa ? 'انصراف' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={isPurgingChat}
                onClick={() => void executePurgeChatDeleted()}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 shadow-lg shadow-rose-600/25 transition-all cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>
                  {isPurgingChat
                    ? isFa
                      ? 'در حال پاکسازی...'
                      : 'Purging...'
                    : isFa
                      ? `حذف (${localDeletedCount})`
                      : `Purge (${localDeletedCount})`}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
