import {
  AutoDownloadConfig,
  DialogItem,
  MessageEntityItem,
  MessageItem,
  RichMessagePayload,
  SendMediaOptions,
} from '../../types/telegram'

export interface ChatViewportProps {
  chat: DialogItem | null
  messages: MessageItem[]
  isBotAccount?: boolean
  ghostMode: boolean
  onBack?: () => void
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

export interface StagedAttachment {
  path: string
  name: string
  size?: number
  type: 'media' | 'document' | 'audio'
}

export interface ChatContextMenuState {
  x: number
  y: number
  message: MessageItem
  selectedText?: string
  linkUrl?: string
  clickedCustomEmoji?: { emoji: string; documentId: string }
  selectedCustomEmojis?: Array<{ emoji: string; documentId: string }>
  messageCustomEmojis?: Array<{ emoji: string; documentId: string }>
}

export interface StreamingDraftItem {
  draftId: string
  userId: string
  text?: string
  entities?: MessageEntityItem[]
  richMessage?: RichMessagePayload
  updatedAt: number
}

export interface FormatBarState {
  visible: boolean
  start: number
  end: number
  selectedText: string
}
