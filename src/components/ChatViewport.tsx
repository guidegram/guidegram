import React from 'react'
import { Forward } from 'lucide-react'
import { ForumTopicsBar } from './ForumTopicsBar'
import { GroupCallBar } from './GroupCallBar'
import { MonoforumTopicsBar } from './MonoforumTopicsBar'
import { SavedMessagesBar } from './SavedMessagesBar'
import { ChatComposer } from './chat/ChatComposer'
import { ChatContextMenu } from './chat/ChatContextMenu'
import { ChatDragDropOverlay } from './chat/ChatDragDropOverlay'
import { ChatHeader } from './chat/ChatHeader'
import { ChatInfoDrawer } from './chat/ChatInfoDrawer'
import { ChatInlineModals } from './chat/ChatInlineModals'
import { ChatLazyModals } from './chat/ChatLazyModals'
import {
  buildChatComposerProps,
  buildChatContextMenuProps,
  buildChatHeaderProps,
  buildChatInfoDrawerProps,
  buildChatInlineModalsProps,
  buildChatLazyModalsProps,
  buildMessageListProps,
  buildSearchAndBannersProps,
  buildUserProfileDrawerProps,
} from './chat/chatViewportViewProps'
import { ChatViewportProps } from './chat/chatTypes'
import { customEmojiPayloadCache } from './chat/CustomEmojiView'
import { useChatViewportController } from './chat/hooks/useChatViewportController'
import { rendererPreviewCache } from './chat/linkPreviewCache'
import { MessageList } from './chat/MessageList'
import { SearchAndBanners } from './chat/SearchAndBanners'
import { UserProfileDrawerPanel } from './chat/UserProfileDrawerPanel'

export { CustomEmojiView } from './chat/CustomEmojiView'
export { TelegramBlockquote } from './chat/TelegramBlockquote'
export {
  TELEGRAM_PEER_COLORS,
  getTelegramPeerColorClass,
  TELEGRAM_PEER_BORDER_COLORS,
  getTelegramPeerBorderClass,
} from './chat/peerColors'
export type { ChatViewportProps } from './chat/chatTypes'

if (typeof window !== 'undefined' && (window as any).guidegram?.on) {
  ;(window as any).guidegram.on('system:memory-trim', () => {
    rendererPreviewCache.clear()
    customEmojiPayloadCache.clear()
  })
}

export const ChatViewport: React.FC<ChatViewportProps> = (props) => {
  const c = useChatViewportController(props)
  const { chat, messages, rt, ui, search, flags, sendActions } = c

  if (!chat) {
    return (
      <div className="flex-1 min-w-0 bg-dark-900 flex flex-col items-center justify-center text-gray-500 gap-3 select-none">
        <div className="w-16 h-16 rounded-3xl bg-dark-800/80 border border-white/5 flex items-center justify-center text-gray-400 shadow-glow">
          <Forward className="w-8 h-8" />
        </div>
        <div className="text-sm font-semibold text-gray-300">Select a conversation to start chatting</div>
        <div className="text-xs text-gray-600">Guidegram • Multi-Account • Fast Direct Forward (Alt+F)</div>
      </div>
    )
  }

  return (
    <div
      onDragEnter={sendActions.handleDragEnter}
      onDragOver={sendActions.handleDragOver}
      onDragLeave={sendActions.handleDragLeave}
      onDrop={(e) => sendActions.handleDrop(e)}
      className="flex-1 min-w-0 h-full flex flex-col bg-dark-900 relative overflow-hidden"
    >
      {sendActions.isDraggingOver && (
        <ChatDragDropOverlay
          chatTitle={chat.title}
          onDragOver={sendActions.handleDragOver}
          onDrop={sendActions.handleDrop}
        />
      )}

      {ui.toast && (
        <div
          className={`fixed top-5 right-5 z-50 border text-xs font-medium px-4 py-2.5 rounded-2xl shadow-2xl backdrop-blur-md ${
            ui.toast.variant === 'error'
              ? 'bg-rose-950/90 border-rose-500/40 text-rose-200'
              : 'bg-dark-800/95 border-accent-cyan/30 text-accent-cyan'
          }`}
        >
          {ui.toast.message}
        </div>
      )}

      <ChatHeader {...buildChatHeaderProps(c, chat)} />
      <SearchAndBanners {...buildSearchAndBannersProps(c, chat)} />

      {Boolean(rt.chatDetails?.isForum ?? chat.isForum) &&
        (rt.forumTopics.length > 0 || Boolean(rt.chatDetails?.canManageTopics)) && (
          <ForumTopicsBar
            topics={rt.forumTopics}
            activeTopicId={rt.activeTopicId}
            onSelectTopic={rt.setActiveTopicId}
            canManage={Boolean(rt.chatDetails?.canManageTopics)}
            onManage={() => flags.setIsForumTopicsModalOpen(true)}
          />
        )}

      {rt.isMonoforumChat && (
        <MonoforumTopicsBar
          threads={rt.monoforumThreads}
          activePeerId={rt.activeMonoforumPeerId}
          onSelectPeer={rt.setActiveMonoforumPeerId}
          loading={rt.monoforumLoading}
          error={rt.monoforumError}
          onRetry={rt.loadMonoforumThreads}
        />
      )}

      {(chat.isSavedMessages || c.isSavedChat) && (
        <SavedMessagesBar
          accountId={chat.accountId}
          messages={messages}
          selectedSourceId={search.savedSourceFilter}
          onSelectSource={search.setSavedSourceFilter}
          selectedTag={search.savedTagFilter}
          onSelectTag={search.setSavedTagFilter}
          searchQuery={search.savedSearchQuery}
          onSearchChange={search.setSavedSearchQuery}
          mediaFilter={search.savedMediaFilter}
          onMediaFilterChange={search.setSavedMediaFilter}
          totalCount={messages.length}
          filteredCount={search.filteredMessages.length}
          isSearching={search.isSavedSearching}
          inputRef={search.savedSearchInputRef}
        />
      )}

      {(Boolean(rt.chatDetails?.hasGroupCall && (rt.chatDetails.groupCallParticipantsCount ?? 0) > 0) ||
        flags.isCallJoined) && (
        <GroupCallBar
          chatTitle={chat.title}
          isBroadcast={rt.chatDetails?.isBroadcast}
          participantsCount={rt.chatDetails?.groupCallParticipantsCount || 0}
          isJoined={flags.isCallJoined}
          isMuted={flags.isCallMuted}
          onJoin={() => {
            flags.setIsCallJoined(true)
            flags.setIsGroupCallModalOpen(true)
          }}
          onOpen={() => flags.setIsGroupCallModalOpen(true)}
          onLeave={() => flags.setIsCallJoined(false)}
          onToggleMute={() => flags.setIsCallMuted((v) => !v)}
        />
      )}

      <MessageList {...buildMessageListProps(c, chat)} />
      <ChatComposer {...buildChatComposerProps(c, chat)} />
      <ChatInfoDrawer {...buildChatInfoDrawerProps(c, chat)} />
      <UserProfileDrawerPanel {...buildUserProfileDrawerProps(c, chat)} />
      <ChatContextMenu {...buildChatContextMenuProps(c, chat)} />
      <ChatInlineModals {...buildChatInlineModalsProps(c, chat)} />
      <ChatLazyModals {...buildChatLazyModalsProps(c, chat)} />
    </div>
  )
}
