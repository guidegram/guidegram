import React from 'react'
import { ChatDetails, DialogItem, ForumTopicItem, InstantViewArticle, MessageItem, StarGiftItem, StickerItem } from '../../types/telegram'
import { useI18n } from '../../i18n'
import { ChatSearchResultsDrawer } from '../ChatSearchResultsDrawer'
import { MediaPickerDrawer } from '../MediaPickerDrawer'
import { SharedMediaDrawer } from '../SharedMediaDrawer'
import { BotMenuButtonConfigModal } from './BotMenuButtonConfigModal'
import { BusinessSettingsModal } from './BusinessSettingsModal'
import { ChannelBoostModal } from './ChannelBoostModal'
import { ChatThemeModal } from './ChatThemeModal'
import { StagedAttachment } from './chatTypes'
import { LiveLocationModal } from './LiveLocationModal'
import { PaidMediaComposerModal } from './PaidMediaComposerModal'
import { StarSubscriptionsModal } from './StarSubscriptionsModal'

const InstantViewModal = React.lazy(() => import('../InstantViewModal').then((m) => ({ default: m.InstantViewModal })))
const ExportChatModal = React.lazy(() => import('../ExportChatModal').then((m) => ({ default: m.ExportChatModal })))
const GroupStatsModal = React.lazy(() => import('../GroupStatsModal').then((m) => ({ default: m.GroupStatsModal })))
const ForumTopicsModal = React.lazy(() => import('../ForumTopicsModal').then((m) => ({ default: m.ForumTopicsModal })))
const ScheduledMessagesModal = React.lazy(() => import('../ScheduledMessagesModal').then((m) => ({ default: m.ScheduledMessagesModal })))
const CreatePollModal = React.lazy(() => import('../CreatePollModal').then((m) => ({ default: m.CreatePollModal })))
const MiniAppModal = React.lazy(() => import('../MiniAppModal').then((m) => ({ default: m.MiniAppModal })))
const AdminLogModal = React.lazy(() => import('../AdminLogModal').then((m) => ({ default: m.AdminLogModal })))
const ChatMembersModal = React.lazy(() => import('../ChatMembersModal').then((m) => ({ default: m.ChatMembersModal })))
const ChatSettingsModal = React.lazy(() => import('../ChatSettingsModal').then((m) => ({ default: m.ChatSettingsModal })))
const ChatInviteLinksModal = React.lazy(() => import('../ChatInviteLinksModal').then((m) => ({ default: m.ChatInviteLinksModal })))
const PaidReactionModal = React.lazy(() => import('../PaidReactionModal').then((m) => ({ default: m.PaidReactionModal })))
const StarGiftsModal = React.lazy(() => import('../StarGiftsModal').then((m) => ({ default: m.StarGiftsModal })))
const SecretChatFingerprintModal = React.lazy(() => import('../SecretChatFingerprintModal').then((m) => ({ default: m.SecretChatFingerprintModal })))
const GameScoreModal = React.lazy(() => import('../GameScoreModal').then((m) => ({ default: m.GameScoreModal })))
const AutoDeleteModal = React.lazy(() => import('../AutoDeleteModal').then((m) => ({ default: m.AutoDeleteModal })))
const GroupCallModal = React.lazy(() => import('../GroupCallModal').then((m) => ({ default: m.GroupCallModal })))
const MediaViewerModal = React.lazy(() => import('../MediaViewerModal').then((m) => ({ default: m.MediaViewerModal })))
const ImageEditorModal = React.lazy(() => import('../media/ImageEditorModal').then((m) => ({ default: m.ImageEditorModal })))
const SendMediaPreviewModal = React.lazy(() => import('../media/SendMediaPreviewModal').then((m) => ({ default: m.SendMediaPreviewModal })))

export interface ChatLazyModalsProps {
  chat: DialogItem
  chatDetails: ChatDetails | null
  setChatDetails: React.Dispatch<React.SetStateAction<ChatDetails | null>>
  messages: MessageItem[]
  lightboxUrl: string | null
  setLightboxUrl: (v: string | null) => void
  activeViewerMessage: MessageItem | null
  setActiveViewerMessage: (m: MessageItem | null) => void
  allPhotoMessages: MessageItem[]
  activeCustomGallery: string[]
  setActiveCustomGallery: (g: string[]) => void
  onNavigatePhoto: (msg: MessageItem, url?: string) => void
  onOpenDirectForward: (msg: MessageItem) => void
  onDeleteMessage?: (msg: MessageItem) => Promise<boolean> | void
  onStartEdit: (msg: MessageItem) => void
  onScrollToReply: (id: number) => void
  isStatsModalOpen: boolean; setIsStatsModalOpen: (v: boolean) => void
  isScheduledListOpen: boolean; setIsScheduledListOpen: (v: boolean) => void
  onEditScheduledText: (txt: string) => void; refreshScheduledMessages: () => void
  isSharedMediaOpen: boolean; setIsSharedMediaOpen: (v: boolean) => void
  isSearchResultsDrawerOpen: boolean; setIsSearchResultsDrawerOpen: (v: boolean) => void
  searchQuery: string; setSearchQuery: (v: string) => void
  chatSearchResults: MessageItem[] | null; isChatSearching: boolean
  searchMatchIndex: number; setSearchMatchIndex: (idx: number) => void
  isStickerDrawerOpen: boolean; setIsStickerDrawerOpen: (v: boolean) => void
  onInsertEmoji: (e: string, docId?: string) => void
  onSendSticker: (s: StickerItem) => void; onSendGif: (g: StickerItem) => void
  isCreatePollOpen: boolean; setIsCreatePollOpen: (v: boolean) => void
  activeMiniApp: { url: string; title: string; botName?: string; botUsername?: string } | null
  setActiveMiniApp: (v: any) => void
  isAdminLogOpen: boolean; setIsAdminLogOpen: (v: boolean) => void
  isMembersModalOpen: boolean; setIsMembersModalOpen: (v: boolean) => void
  onCloseInfo: () => void
  onOpenUserProfile: (peerId: string, name?: string) => void
  onSearchFromUser: (peerId?: string, name?: string) => void
  isChatSettingsModalOpen: boolean; setIsChatSettingsModalOpen: (v: boolean) => void
  isForumTopicsModalOpen: boolean; setIsForumTopicsModalOpen: (v: boolean) => void
  forumTopics: ForumTopicItem[]; setForumTopics: (t: ForumTopicItem[]) => void
  activeTopicId: number | null; setActiveTopicId: (id: number | null) => void
  isInviteLinksModalOpen: boolean; setIsInviteLinksModalOpen: (v: boolean) => void; setInviteLink: (l: string | null) => void
  paidReactionModalState: { isOpen: boolean; messageId: number | null }; setPaidReactionModalState: (s: any) => void
  isGroupCallModalOpen: boolean; setIsGroupCallModalOpen: (v: boolean) => void; setIsCallJoined: (v: boolean) => void
  isInstantViewOpen: boolean; setIsInstantViewOpen: (v: boolean) => void; instantViewArticle: InstantViewArticle | null; isInstantViewLoading: boolean
  isExportChatOpen: boolean; setIsExportChatOpen: (v: boolean) => void
  isSecretFingerprintOpen: boolean; setIsSecretFingerprintOpen: (v: boolean) => void; onSetSecretChatTtl: (ttlSeconds: number) => Promise<void>
  gameScoreModalState: { isOpen: boolean; messageId: number; gameTitle?: string }; setGameScoreModalState: (s: any) => void
  isAutoDeleteModalOpen: boolean; setIsAutoDeleteModalOpen: (v: boolean) => void
  isChatThemeModalOpen: boolean; setIsChatThemeModalOpen: (v: boolean) => void; onSetChatTheme: (emoticon: string, forBoth: boolean) => Promise<void>
  isBusinessModalOpen: boolean; setIsBusinessModalOpen: (v: boolean) => void
  isChannelBoostModalOpen: boolean; setIsChannelBoostModalOpen: (v: boolean) => void
  isLiveLocationModalOpen: boolean; setIsLiveLocationModalOpen: (v: boolean) => void
  isStarSubscriptionsModalOpen: boolean; setIsStarSubscriptionsModalOpen: (v: boolean) => void
  isBotMenuConfigModalOpen: boolean; setIsBotMenuConfigModalOpen: (v: boolean) => void; setBotMenuButtonState: (b: any) => void
  isPaidMediaComposerModalOpen: boolean; setIsPaidMediaComposerModalOpen: (v: boolean) => void
  isStarGiftsModalOpen: boolean; setIsStarGiftsModalOpen: (v: boolean) => void; selectedStarGift: StarGiftItem | null; setSelectedStarGift: (g: StarGiftItem | null) => void
  editingAttachment: { index: number; attachment: StagedAttachment } | null; setEditingAttachment: (v: any) => void; onSaveEditedImage: (p: string, n: string) => void
  sendMediaModalState: { items: StagedAttachment[]; initialCaption?: string } | null; setSendMediaModalState: (v: any) => void; onSendFromPreviewModal: (items: StagedAttachment[], opts: any) => Promise<void>
  onSafeOpenUrl: (u: string) => void
  onMergeHistoricalMessages?: (msgs: MessageItem[]) => void
  onShowToast: (msg: string) => void
}

export const ChatLazyModals: React.FC<ChatLazyModalsProps> = (p) => {
  const { t } = useI18n()
  const { chat, chatDetails } = p

  return (
    <React.Suspense fallback={null}>
      {Boolean(p.lightboxUrl) && (
        <MediaViewerModal
          isOpen={Boolean(p.lightboxUrl)} url={p.lightboxUrl || ''} message={p.activeViewerMessage}
          allPhotoMessages={p.allPhotoMessages} customGallery={p.activeCustomGallery.length ? p.activeCustomGallery : undefined}
          onNavigateGallery={(idx) => { if (p.activeCustomGallery[idx]) p.setLightboxUrl(p.activeCustomGallery[idx]) }}
          currentChat={chat}
          onClose={() => { p.setLightboxUrl(null); p.setActiveViewerMessage(null); p.setActiveCustomGallery([]) }}
          onNavigate={p.onNavigatePhoto} onForward={p.onOpenDirectForward}
          onDeleteMessage={async (m) => { if (p.onDeleteMessage) await p.onDeleteMessage(m) }}
          onEditMessage={p.onStartEdit} onGoToMessage={p.onScrollToReply}
        />
      )}
      {chat.isGroup && p.isStatsModalOpen && <GroupStatsModal isOpen={p.isStatsModalOpen} onClose={() => p.setIsStatsModalOpen(false)} chat={chat} chatDetails={chatDetails} messages={p.messages} />}
      {p.isScheduledListOpen && <ScheduledMessagesModal isOpen={p.isScheduledListOpen} onClose={() => p.setIsScheduledListOpen(false)} accountId={chat.accountId} chatId={chat.id} chatTitle={chatDetails?.title || chat.title} onEditMessage={p.onEditScheduledText} onScheduledChanged={p.refreshScheduledMessages} />}
      {p.isSharedMediaOpen && <SharedMediaDrawer isOpen={p.isSharedMediaOpen} onClose={() => p.setIsSharedMediaOpen(false)} chat={chat} />}
      {p.isSearchResultsDrawerOpen && !chat.isSavedMessages && (
        <ChatSearchResultsDrawer
          isOpen={p.isSearchResultsDrawerOpen} onClose={() => p.setIsSearchResultsDrawerOpen(false)} chat={chat}
          searchQuery={p.searchQuery} onSearchQueryChange={p.setSearchQuery} results={p.chatSearchResults || []}
          totalCount={p.chatSearchResults ? ((p.chatSearchResults as any).totalCount || p.chatSearchResults.length) : 0}
          isLoading={p.isChatSearching} activeMessageId={p.chatSearchResults?.[p.searchMatchIndex]?.id}
          onSelectMessage={(msgId) => { const idx = (p.chatSearchResults || []).findIndex((m) => m.id === msgId); if (idx !== -1) p.setSearchMatchIndex(idx); p.onScrollToReply(msgId) }}
        />
      )}
      {p.isStickerDrawerOpen && <MediaPickerDrawer isOpen={p.isStickerDrawerOpen} onClose={() => p.setIsStickerDrawerOpen(false)} accountId={chat.accountId} chatId={chat.id} onSelectEmoji={p.onInsertEmoji} onSelectSticker={p.onSendSticker} onSelectGif={p.onSendGif} />}
      {p.isCreatePollOpen && <CreatePollModal isOpen={p.isCreatePollOpen} accountId={chat.accountId} chatId={chat.id} onClose={() => p.setIsCreatePollOpen(false)} onSuccess={() => { p.setIsCreatePollOpen(false); window.guidegram?.getMessages(chat.accountId, chat.id, 30).then((m) => m && p.onMergeHistoricalMessages?.(m)).catch(() => {}) }} />}
      {p.activeMiniApp && <MiniAppModal isOpen={!!p.activeMiniApp} url={p.activeMiniApp.url} title={p.activeMiniApp.title} botName={p.activeMiniApp.botName} botUsername={p.activeMiniApp.botUsername} accountId={chat.accountId} botPeerId={chat.id} onClose={() => p.setActiveMiniApp(null)} onOpenInNewWindow={() => { if (window.guidegram?.openMiniApp) { window.guidegram.openMiniApp(p.activeMiniApp!.url, p.activeMiniApp!.title); p.setActiveMiniApp(null) } }} />}
      {p.isAdminLogOpen && <AdminLogModal isOpen={p.isAdminLogOpen} accountId={chat.accountId} chatId={chat.id} chatTitle={chat.title} onClose={() => p.setIsAdminLogOpen(false)} />}
      {p.isMembersModalOpen && <ChatMembersModal isOpen={p.isMembersModalOpen} accountId={chat.accountId} chatId={chat.id} chatTitle={chatDetails?.title || chat.title} details={chatDetails} onClose={() => p.setIsMembersModalOpen(false)} onOpenProfile={(id, name) => { p.setIsMembersModalOpen(false); p.onCloseInfo(); p.onOpenUserProfile(id, name) }} onSearchMessages={(id, name) => { p.setIsMembersModalOpen(false); p.onCloseInfo(); p.onSearchFromUser(id, name) }} onChanged={() => { window.guidegram?.getChatDetails?.(chat.accountId, chat.id).then((d) => d && p.setChatDetails(d)).catch(() => {}) }} />}
      {p.isChatSettingsModalOpen && <ChatSettingsModal isOpen={p.isChatSettingsModalOpen} accountId={chat.accountId} chatId={chat.id} chatTitle={chatDetails?.title || chat.title} details={chatDetails} onClose={() => p.setIsChatSettingsModalOpen(false)} onUpdated={(d) => p.setChatDetails(d)} />}
      {p.isForumTopicsModalOpen && <ForumTopicsModal isOpen={p.isForumTopicsModalOpen} accountId={chat.accountId} chatId={chat.id} chatTitle={chatDetails?.title || chat.title} topics={p.forumTopics} canManage={Boolean(chatDetails?.canManageTopics)} onClose={() => p.setIsForumTopicsModalOpen(false)} onTopicsChange={(next) => { p.setForumTopics(next); if (p.activeTopicId !== null && !next.some((x) => x.id === p.activeTopicId)) p.setActiveTopicId(null) }} onOpenTopic={(id) => p.setActiveTopicId(id)} />}
      {p.isInviteLinksModalOpen && <ChatInviteLinksModal isOpen={p.isInviteLinksModalOpen} accountId={chat.accountId} chatId={chat.id} chatTitle={chatDetails?.title || chat.title} details={chatDetails} onClose={() => p.setIsInviteLinksModalOpen(false)} onInviteLinkChange={p.setInviteLink} />}
      {p.paidReactionModalState.isOpen && p.paidReactionModalState.messageId && <PaidReactionModal isOpen={p.paidReactionModalState.isOpen} accountId={chat.accountId} chatId={chat.id} messageId={p.paidReactionModalState.messageId} onClose={() => p.setPaidReactionModalState({ isOpen: false, messageId: null })} onSuccess={() => { p.onShowToast(t('stars.reaction_sent_success')); window.guidegram?.getMessages(chat.accountId, chat.id, 30).then((m) => m && p.onMergeHistoricalMessages?.(m)).catch(() => {}) }} />}
      {p.isGroupCallModalOpen && <GroupCallModal isOpen={p.isGroupCallModalOpen} accountId={chat.accountId} chatId={chat.id} chatTitle={chat.title} isBroadcast={chatDetails?.isBroadcast} initialCallId={chatDetails?.groupCallId} initialAccessHash={chatDetails?.groupCallAccessHash} onClose={() => p.setIsGroupCallModalOpen(false)} onLeaveCall={() => p.setIsCallJoined(false)} />}
      {p.isInstantViewOpen && <InstantViewModal isOpen={p.isInstantViewOpen} article={p.instantViewArticle} isLoading={p.isInstantViewLoading} onClose={() => p.setIsInstantViewOpen(false)} onOpenExternal={p.onSafeOpenUrl} />}
      {p.isExportChatOpen && <ExportChatModal isOpen={p.isExportChatOpen} chat={chat} accountId={chat.accountId} onClose={() => p.setIsExportChatOpen(false)} />}
      {p.isSecretFingerprintOpen && <SecretChatFingerprintModal isOpen={p.isSecretFingerprintOpen} chatTitle={chat.title} fingerprintHex={chat.secretChatFingerprint || chatDetails?.secretChatFingerprint || '4a:1b:9c:8d:ee:01:23:45'} visualEmojis={chat.secretChatVisualEmojis || chatDetails?.secretChatVisualEmojis || ['🔒', '🛡️', '⚡', '🗝️']} currentTtl={chat.secretChatTtl || chatDetails?.secretChatTtl || 0} onSetTtl={p.onSetSecretChatTtl} onClose={() => p.setIsSecretFingerprintOpen(false)} />}
      {p.gameScoreModalState.isOpen && <GameScoreModal isOpen={p.gameScoreModalState.isOpen} accountId={chat.accountId} peerId={chat.id} messageId={p.gameScoreModalState.messageId} gameTitle={p.gameScoreModalState.gameTitle} onClose={() => p.setGameScoreModalState({ isOpen: false, messageId: 0 })} />}
      {p.isAutoDeleteModalOpen && <AutoDeleteModal isOpen={p.isAutoDeleteModalOpen} accountId={chat.accountId} chatId={chat.id} chatTitle={chat.title} currentPeriod={chatDetails?.historyTtlPeriod || chat.historyTtlPeriod || 0} onClose={() => p.setIsAutoDeleteModalOpen(false)} onSuccess={(newPeriod) => { p.onShowToast(`Auto-Delete: ${newPeriod === 0 ? 'Off' : `${Math.round(newPeriod / 86400)}d`}`); if (chatDetails) p.setChatDetails({ ...chatDetails, historyTtlPeriod: newPeriod }) }} />}
      {p.isChatThemeModalOpen && <ChatThemeModal isOpen={p.isChatThemeModalOpen} chatTitle={chatDetails?.title || chat.title} currentTheme={chatDetails?.chatTheme || chat.chatTheme} currentWallpaper={chatDetails?.chatWallpaper || chat.chatWallpaper} onSelectTheme={p.onSetChatTheme} onClose={() => p.setIsChatThemeModalOpen(false)} />}
      {p.isBusinessModalOpen && <BusinessSettingsModal isOpen={p.isBusinessModalOpen} accountId={chat.accountId} onClose={() => p.setIsBusinessModalOpen(false)} />}
      {p.isChannelBoostModalOpen && <ChannelBoostModal isOpen={p.isChannelBoostModalOpen} accountId={chat.accountId} channelId={chat.id} channelTitle={chatDetails?.title || chat.title} onClose={() => p.setIsChannelBoostModalOpen(false)} />}
      {p.isLiveLocationModalOpen && <LiveLocationModal isOpen={p.isLiveLocationModalOpen} accountId={chat.accountId} chatId={chat.id} chatTitle={chatDetails?.title || chat.title} onClose={() => p.setIsLiveLocationModalOpen(false)} />}
      {p.isStarSubscriptionsModalOpen && <StarSubscriptionsModal isOpen={p.isStarSubscriptionsModalOpen} accountId={chat.accountId} peerId={chat.id} chatTitle={chatDetails?.title || chat.title} isCreatorOrAdmin={Boolean(chatDetails?.isCreator || chatDetails?.isAdmin)} onClose={() => p.setIsStarSubscriptionsModalOpen(false)} />}
      {p.isBotMenuConfigModalOpen && <BotMenuButtonConfigModal isOpen={p.isBotMenuConfigModalOpen} accountId={chat.accountId} botId={chat.id} botTitle={chatDetails?.title || chat.title} onSaved={() => { window.guidegram?.getBotMenuButton?.(chat.accountId, chat.id).then((b) => b && p.setBotMenuButtonState(b as any)) }} onClose={() => p.setIsBotMenuConfigModalOpen(false)} />}
      {p.isPaidMediaComposerModalOpen && <PaidMediaComposerModal isOpen={p.isPaidMediaComposerModalOpen} accountId={chat.accountId} chatId={chat.id} chatTitle={chatDetails?.title || chat.title} onClose={() => p.setIsPaidMediaComposerModalOpen(false)} />}
      {p.isStarGiftsModalOpen && <StarGiftsModal isOpen={p.isStarGiftsModalOpen} accountId={chat.accountId} peerId={chat.id} userName={chatDetails?.title || chat.title} initialSelectedGift={p.selectedStarGift} onClose={() => { p.setIsStarGiftsModalOpen(false); p.setSelectedStarGift(null) }} />}
      {p.editingAttachment && <ImageEditorModal isOpen={Boolean(p.editingAttachment)} imageSrc={p.editingAttachment.attachment.path.startsWith('data:') || p.editingAttachment.attachment.path.startsWith('blob:') || p.editingAttachment.attachment.path.startsWith('guidegram-media://') ? p.editingAttachment.attachment.path : `guidegram-media://local/${encodeURIComponent(p.editingAttachment.attachment.path)}`} fileName={p.editingAttachment.attachment.name} onClose={() => p.setEditingAttachment(null)} onSave={p.onSaveEditedImage} />}
      {p.sendMediaModalState && <SendMediaPreviewModal isOpen={Boolean(p.sendMediaModalState)} items={p.sendMediaModalState.items} initialCaption={p.sendMediaModalState.initialCaption} onClose={() => p.setSendMediaModalState(null)} onSend={p.onSendFromPreviewModal} />}
    </React.Suspense>
  )
}
