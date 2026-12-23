import { useCallback, useMemo, useRef, useState } from 'react'
import {
  ChatDetails,
  DialogItem,
  InstantViewArticle,
  MessageItem,
  MessageReactionItem,
  StarGiftItem,
  WebPagePreview,
} from '../../../types/telegram'
import { useI18n } from '../../../i18n'
import { TelegramReactionEngine } from '../../../services/telegramReactionEngine'
import { normalizeExternalUrl, parseTelegramUrl, safeOpenExternalUrl } from '../../../utils/telegramLink'

interface UseChatUiModalsParams {
  chat: DialogItem | null
  messages: MessageItem[]
  chatDetails: ChatDetails | null
  setChatDetails: React.Dispatch<React.SetStateAction<ChatDetails | null>>
  downloadedMedia: Record<string, string>
  requestMediaDownload: (msg: MessageItem, thumbOnly?: boolean, force?: boolean) => Promise<string | null>
  suppressLinkWarning: boolean
  enableThanosDust: boolean
  disableAnimations: boolean
  handleScrollToReply: (msgId: number) => void
  onSelectUserOrChat?: (target: string, targetMsgId?: number) => void
  onOpenUserProfile?: (peerId: string, fallbackTitle?: string) => void
  onOpenProxyModal?: (url?: string) => void
  onDeleteMessage?: (msg: MessageItem) => Promise<boolean> | void
  onPurgeLocalDeletedMessages?: (chatId: string, messageId?: number) => void
  onMergeHistoricalMessages?: (msgs: MessageItem[]) => void
  onSendMessage: (text: string, replyToMsgId?: number, options?: any) => void
}

export function useChatUiModals(p: UseChatUiModalsParams) {
  const { t, language } = useI18n()
  const isFa = language === 'fa'
  const [toast, setToast] = useState<{ message: string; variant?: 'success' | 'error' } | null>(null)
  const toastTimeoutRef = useRef<NodeJS.Timeout | null>(null)

  const showToast = useCallback((msg: string, variant: 'success' | 'error' = 'success') => {
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current)
    setToast({ message: msg, variant })
    toastTimeoutRef.current = setTimeout(() => setToast(null), 2200)
  }, [])

  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null)
  const [activeViewerMessage, setActiveViewerMessage] = useState<MessageItem | null>(null)
  const [activeCustomGallery, setActiveCustomGallery] = useState<string[]>([])
  const [thanosTarget, setThanosTarget] = useState<{ id: number; rect: DOMRect } | null>(null)
  const [viewingEditHistoryMsg, setViewingEditHistoryMsg] = useState<MessageItem | null>(null)
  const [pendingExternalUrl, setPendingExternalUrl] = useState<string | null>(null)

  const [isInfoOpen, setIsInfoOpen] = useState(false)
  const [userProfilePeerId, setUserProfilePeerId] = useState<string | null>(null)
  const [userProfileDetails, setUserProfileDetails] = useState<ChatDetails | null>(null)
  const [inviteLink, setInviteLink] = useState<string | null>(null)
  const [isExportingInvite, setIsExportingInvite] = useState(false)
  const [peerStarGifts, setPeerStarGifts] = useState<StarGiftItem[]>([])
  const [selectedStarGift, setSelectedStarGift] = useState<StarGiftItem | null>(null)

  const [reactionOverrides, setReactionOverrides] = useState<Record<number, MessageReactionItem[]>>({})
  const [translations, setTranslations] = useState<Record<number, string>>({})
  const [translatingIds, setTranslatingIds] = useState<Record<number, boolean>>({})
  const [isBotStarting, setIsBotStarting] = useState(false)
  const [isPurgeModalOpen, setIsPurgeModalOpen] = useState(false)
  const [isPurgingChat, setIsPurgingChat] = useState(false)

  const [instantViewArticle, setInstantViewArticle] = useState<InstantViewArticle | null>(null)
  const [isInstantViewOpen, setIsInstantViewOpen] = useState(false)
  const [isInstantViewLoading, setIsInstantViewLoading] = useState(false)
  const [activeMiniApp, setActiveMiniApp] = useState<{ url: string; title: string; botName?: string; botUsername?: string } | null>(null)
  const [isLaunchingMiniApp, setIsLaunchingMiniApp] = useState(false)

  const allPhotoMessages = useMemo(
    () => p.messages.filter((m) => m.mediaType === 'photo' || (m.mediaType as string) === 'image' || (m.mediaUrl && !m.mediaType?.includes('audio') && !m.mediaType?.includes('video') && !m.mediaType?.includes('voice') && !m.isSticker && m.mediaType !== 'sticker')),
    [p.messages]
  )

  const handleOpenMediaViewer = (msg: MessageItem, url?: string) => {
    setActiveViewerMessage(msg)
    const resolved = url || p.downloadedMedia[msg.id] || msg.mediaUrl
    if (resolved) setLightboxUrl(resolved)
    else void p.requestMediaDownload(msg, false)
  }

  const handleOpenProfileAvatar = async (peerId?: string, currentPhotoUrl?: string) => {
    if (!p.chat || !peerId) return
    try {
      if (window.guidegram?.getUserProfilePhotos) {
        showToast('Loading profile photos...')
        const photos = await window.guidegram.getUserProfilePhotos(p.chat.accountId, peerId)
        if (photos?.length) { setActiveCustomGallery(photos); setLightboxUrl(photos[0]); setActiveViewerMessage(null); return }
      }
      if (currentPhotoUrl) { setActiveCustomGallery([currentPhotoUrl]); setLightboxUrl(currentPhotoUrl); setActiveViewerMessage(null) }
      else if (window.guidegram?.getProfilePhoto) {
        showToast('Loading full profile photo...')
        const big = await window.guidegram.getProfilePhoto(p.chat.accountId, peerId, true)
        if (big) { setActiveCustomGallery([big]); setLightboxUrl(big); setActiveViewerMessage(null) }
        else showToast('No profile photo available')
      }
    } catch { showToast('Could not load profile photo') }
  }

  const handleSafeOpenUrl = (url: string) => {
    if (!url) return
    const normalized = normalizeExternalUrl(url), parsed = parseTelegramUrl(normalized)
    if (parsed.type === 'proxy' || url.startsWith('tg://proxy') || url.startsWith('tg://socks') || url.includes('/proxy?') || url.includes('/socks?') || normalized.includes('/proxy?') || normalized.includes('/socks?')) {
      if (p.onOpenProxyModal) { p.onOpenProxyModal(url); return }
    }
    if (parsed.isTelegram && (parsed.type === 'peer' || parsed.type === 'private_channel') && parsed.target) {
      const isCurrent = Boolean(p.chat) && (p.chat?.id === parsed.target || p.chat?.id.replace(/^-100/, '') === parsed.target.replace(/^-100/, '') || p.chat?.username?.toLowerCase() === parsed.target.toLowerCase())
      if (isCurrent) {
        if (parsed.messageId) p.handleScrollToReply(parsed.messageId)
        else showToast(`Already viewing ${p.chat?.username ? `@${p.chat.username}` : p.chat?.title || parsed.target}`)
        return
      }
      if (p.onSelectUserOrChat) { p.onSelectUserOrChat(parsed.target, parsed.messageId); return }
    }
    if (p.suppressLinkWarning || url.startsWith('tg://') || normalized.includes('t.me/')) safeOpenExternalUrl(normalized)
    else setPendingExternalUrl(normalized)
  }

  const handleOpenInstantView = async (url: string, preview?: WebPagePreview) => {
    const parsedTg = parseTelegramUrl(url)
    if (parsedTg.isTelegram && parsedTg.messageId) { handleSafeOpenUrl(url); return }
    setIsInstantViewOpen(true); setIsInstantViewLoading(true)
    try {
      if (preview?.instantViewArticle?.blocks?.length) { setInstantViewArticle(preview.instantViewArticle); return }
      if (window.guidegram?.getInstantView && p.chat?.accountId) {
        const res = await window.guidegram.getInstantView(p.chat.accountId, url)
        if (res?.blocks?.some((b) => b.type === 'paragraph' || b.type === 'photo' || (b.type === 'title' && b.text !== url))) {
          setInstantViewArticle(res); return
        }
      }
      let title = preview?.title
      if (!title) { try { title = new URL(url).hostname.replace(/^www\./i, '') } catch { title = url } }
      const paragraphs = (preview?.description || '').split('\n\n').map((x) => x.trim()).filter(Boolean)
      setInstantViewArticle({
        url, title, description: preview?.description, siteName: preview?.siteName || preview?.domain,
        blocks: [{ type: 'title', text: title }, ...(preview?.image ? [{ type: 'photo' as const, url: preview.image }] : []), ...(paragraphs.length ? paragraphs.map((x) => ({ type: 'paragraph' as const, text: x })) : (preview?.description ? [{ type: 'paragraph' as const, text: preview.description }] : []))],
      })
    } catch {} finally { setIsInstantViewLoading(false) }
  }

  const handleLaunchMiniApp = async (appUrl?: string, appTitle?: string) => {
    if (!p.chat) return
    setIsLaunchingMiniApp(true)
    try {
      const res = await window.guidegram?.requestWebView?.(p.chat.accountId, p.chat.id, p.chat.id, appUrl, undefined, !appUrl)
      if (res?.url) { setActiveMiniApp({ url: res.url, title: appTitle || p.chat.title || 'Telegram Mini App', botName: p.chat.title, botUsername: p.chat.username }); return }
      if (appUrl) setActiveMiniApp({ url: appUrl, title: appTitle || p.chat.title || 'Telegram Mini App', botName: p.chat.title, botUsername: p.chat.username })
      else showToast(t('miniapp.loading') || 'Could not launch Mini App')
    } catch (err: any) { showToast(err?.message || 'Failed to launch Mini App') }
    finally { setIsLaunchingMiniApp(false) }
  }

  const handleDeleteWithThanos = async (msg: MessageItem, e?: React.MouseEvent) => {
    if (p.enableThanosDust && !p.disableAnimations) {
      try {
        const el = document.getElementById(`msg-${msg.id}`) || document.getElementById(`message-bubble-${msg.id}`) || (e?.currentTarget as HTMLElement)?.closest('.message-bubble-container')
        if (el) setThanosTarget({ id: msg.id, rect: el.getBoundingClientRect() })
      } catch {}
    }
    return p.onDeleteMessage ? await p.onDeleteMessage(msg) : false
  }

  const handleToggleReaction = async (msg: MessageItem, emoji: string) => {
    if (!p.chat?.accountId || !p.chat?.id) return
    const currentRx = reactionOverrides[msg.id] ?? msg.reactions ?? []
    const isAlreadyChosen = !!currentRx.find((r) => r.emoji === emoji)?.chosen
    const toggleResult = TelegramReactionEngine.getInstance().toggleReaction(currentRx, emoji, { id: p.chat.accountId, isAnonymousAdmin: Boolean((p.chatDetails as any)?.adminRights?.anonymous) })
    setReactionOverrides((prev) => ({ ...prev, [msg.id]: toggleResult.nextReactions }))
    try {
      if (window.guidegram?.sendReaction && (await window.guidegram.sendReaction(p.chat.accountId, p.chat.id, msg.id, isAlreadyChosen ? '' : emoji)) === false) {
        throw new Error('Server rejected reaction')
      }
    } catch (err: any) {
      setReactionOverrides((prev) => ({ ...prev, [msg.id]: toggleResult.previousReactions }))
      showToast(err?.message ? `Failed to react: ${err.message}` : 'Failed to send reaction')
    }
  }

  const handleTranslateMessage = async (msgId: number) => {
    if (translations[msgId]) { setTranslations((prev) => { const n = { ...prev }; delete n[msgId]; return n }); return }
    if (!p.chat?.accountId || !p.chat?.id) return
    setTranslatingIds((prev) => ({ ...prev, [msgId]: true }))
    try {
      const res = await window.guidegram?.translateMessage?.(p.chat.accountId, p.chat.id, msgId, 'fa')
      if (res?.text) { setTranslations((prev) => ({ ...prev, [msgId]: res.text })); showToast('Message translated (Persian)') }
      else showToast('No translation returned')
    } catch (err: any) { showToast('Translation error: ' + (err?.message || 'Failed')) }
    finally { setTranslatingIds((prev) => ({ ...prev, [msgId]: false })) }
  }

  const executePurgeChatDeleted = useCallback(async () => {
    if (!p.chat?.accountId || !p.chat?.id) return
    const count = p.messages.filter((m) => m.isDeletedLocally).length
    if (count === 0) { setIsPurgeModalOpen(false); return }
    setIsPurgingChat(true)
    try {
      await window.guidegram?.purgeChatDeletedMessages?.(p.chat.accountId, p.chat.id)
      if (p.onPurgeLocalDeletedMessages) p.onPurgeLocalDeletedMessages(p.chat.id)
      else p.onMergeHistoricalMessages?.(p.messages.filter((m) => !m.isDeletedLocally))
      setIsPurgeModalOpen(false)
      showToast(isFa ? `${count} پیام دیلیت‌شده از این چت پاکسازی شد` : `Purged ${count} deleted messages from local view`)
    } catch { showToast('Failed to purge deleted messages') }
    finally { setIsPurgingChat(false) }
  }, [p.chat?.accountId, p.chat?.id, p.messages, isFa, p.onPurgeLocalDeletedMessages, p.onMergeHistoricalMessages, showToast])

  return {
    toast, showToast, lightboxUrl, setLightboxUrl, activeViewerMessage, setActiveViewerMessage,
    activeCustomGallery, setActiveCustomGallery, allPhotoMessages, handleOpenMediaViewer, handleOpenProfileAvatar,
    thanosTarget, setThanosTarget, viewingEditHistoryMsg, setViewingEditHistoryMsg,
    pendingExternalUrl, setPendingExternalUrl, isInfoOpen, setIsInfoOpen,
    userProfilePeerId, setUserProfilePeerId, userProfileDetails, setUserProfileDetails,
    inviteLink, setInviteLink, isExportingInvite, setIsExportingInvite, peerStarGifts, setPeerStarGifts,
    selectedStarGift, setSelectedStarGift, reactionOverrides, setReactionOverrides,
    translations, setTranslations, translatingIds, isBotStarting, setIsBotStarting,
    isPurgeModalOpen, setIsPurgeModalOpen, isPurgingChat, executePurgeChatDeleted,
    instantViewArticle, isInstantViewOpen, setIsInstantViewOpen, isInstantViewLoading,
    activeMiniApp, setActiveMiniApp, isLaunchingMiniApp, handleLaunchMiniApp,
    handleSafeOpenUrl, handleOpenInstantView, handleDeleteWithThanos, handleToggleReaction, handleTranslateMessage,
    handleOpenInfo: async () => {
      if (!p.chat) return
      setIsInfoOpen(true)
      try { const d = await window.guidegram?.getChatDetails?.(p.chat.accountId, p.chat.id); if (d) p.setChatDetails(d) } catch {}
    },
    handleOpenUserProfile: (peerId?: string, fallbackTitle?: string) => {
      if (!peerId) return
      if (p.onOpenUserProfile) { p.onOpenUserProfile(peerId, fallbackTitle); return }
      if (!p.chat) return
      setUserProfilePeerId(peerId)
      setUserProfileDetails({ id: peerId, title: fallbackTitle || 'User', isChannel: false, isGroup: false, isUser: true, isBot: false })
      window.guidegram?.getChatDetails?.(p.chat.accountId, peerId).then((d) => { if (d) setUserProfileDetails(d) }).catch(() => {})
    },
    handleStartBot: useCallback(async (startParam?: string) => {
      if (!p.chat) return
      setIsBotStarting(true)
      try {
        if (window.guidegram?.startBot) {
          const res = await window.guidegram.startBot(p.chat.accountId, p.chat.id, startParam)
          showToast(!res.success && res.error ? res.error : 'Bot started!')
        } else p.onSendMessage(startParam ? `/start ${startParam}` : '/start')
      } catch (err: any) { showToast(err?.message || 'Failed to start bot') }
      finally { setIsBotStarting(false) }
    }, [p.chat, p.onSendMessage, showToast]),
  }
}
