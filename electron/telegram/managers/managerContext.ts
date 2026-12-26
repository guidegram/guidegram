import { TelegramClient } from '@mtcute/node'
import { tl, Long } from '@mtcute/core'
import { SessionStore } from '../sessionStore'
import { ContactsService } from '../services/contactsService'
import { ChannelsService } from '../services/channelsService'
import { BotsService } from '../services/botsService'
import { PaymentsService } from '../services/paymentsService'
import { AccountSecurityService } from '../services/accountSecurityService'
import { MessagingService } from '../services/messagingService'
import { SystemService } from '../services/systemService'
import { ActivityTrackerService } from '../activityTrackerService'
import { ClientHolder, PendingQrAuth } from '../helpers/peerHelpers'
import {
  AccountInfo,
  BotCallbackResult,
  ChatAdminRightsPayload,
  ChatDetails,
  ChatInviteLink,
  ChatJoinRequestItem,
  ChatMemberPayload,
  ChatRestrictionsPayload,
  CloudFolderItem,
  ContactItem,
  CustomEmojiPayload,
  DialogItem,
  ForumTopicItem,
  MessageEntityItem,
  MessageItem,
  ProxyConfig,
  SendMessageOptions,
  StickerDocMeta,
  StoryItemPayload,
} from '../types'

export interface ManagerContext {
  store: SessionStore
  clients: Map<string, ClientHolder>
  pendingAuthClients: Map<
    string,
    { client: TelegramClient; phoneCodeHash: string; proxy?: ProxyConfig; profile?: any; is2faNeeded?: boolean }
  >
  pendingQrAuth?: PendingQrAuth
  onEventCallback?: (event: string, payload: any) => void
  avatarsDir: string
  mediaDir: string
  peerNotifySettings: Map<string, { isMuted: boolean; muteUntil?: number }>
  globalNotifyDefaults: Map<string, { users: boolean; chats: boolean; broadcasts: boolean }>
  catchingUpAccounts: Set<string>
  saveNotifyTimers: Map<string, NodeJS.Timeout>
  avatarCache: Map<string, string>
  thumbCache: Map<string, string>
  mediaCache: Map<string, string>
  failedMediaKeys: Set<string>
  inFlightDownloads: Map<string, Promise<string | null>>
  activeMediaDownloads: Map<string, { abort: () => void; isCancelled: () => boolean }>
  customEmojiCache: Map<string, CustomEmojiPayload>
  inFlightCustomEmojiDownloads: Map<string, Promise<CustomEmojiPayload | null>>
  stickerDataCache: Map<string, any>
  inFlightStickerDownloads: Map<string, Promise<any>>
  stickerDocMetaCache: Map<string, StickerDocMeta>
  botButtonCache: Map<string, Buffer>
  peerPhotos: Map<string, any>
  peerBigPhotos: Map<string, any>
  peerPhotoIds: Map<string, string>
  photoIdsMetaPath: string
  savePhotoIdsTimer?: NodeJS.Timeout
  richPhotoCache: Map<string, { accountId: string; photo: any }>
  inFlightRichPhotos: Map<string, Promise<string | null>>
  pendingPhotoDownloads: Map<string, Promise<string | null>>
  peerAccessHashes: Map<string, Long>
  rawMessagesCache: Map<string, any>
  savePeerHashesTimer?: NodeJS.Timeout
  topMessageIds: Map<string, number>
  readOutboxMaxIds: Map<string, number>
  contactAuditInterval?: NodeJS.Timeout
  profileSyncInterval?: NodeJS.Timeout
  auditQueue: Map<string, Set<string>>
  lastAuditedTime: Map<string, number>
  auditQueueInterval?: NodeJS.Timeout
  auditQueueFloodWaitUntil: Map<string, number>
  contactsFloodWaitUntil: Map<string, number>
  manualDirectAccounts: Set<string>
  monoforumPeers: Set<string>
  contactPeerIds: Map<string, Set<string>>
  contactItemsMap: Map<string, Map<string, ContactItem>>
  contactNames: Map<string, string>
  readonly contactsService: ContactsService
  readonly channelsService: ChannelsService
  readonly botsService: BotsService
  readonly paymentsService: PaymentsService
  readonly securityService: AccountSecurityService
  readonly messagingService: MessagingService
  readonly systemService: SystemService
  readonly activityTrackerService: ActivityTrackerService

  savePhotoIdsDebounced(): void
  isContactPeer(accountId: string, peerId: string): boolean
  addContactPeer(accountId: string, peerId: string): void
  getContactName(accountId: string, peerId: string): string | undefined
  setContactInfo(accountId: string, contact: ContactItem): void
  hydrateContactsFromCache(accountId: string): void
  setPeerNotify(accountId: string, peerId: string, isMuted: boolean, persist?: boolean): void
  getPeerNotify(accountId: string, peerId: string): { isMuted: boolean } | undefined
  getNotifyFilePath(accountId: string): string
  scheduleSaveNotifySettings(accountId: string): void
  parseNotifyMuted(rawNotify: any): boolean | null
  isNotifySettingsMuted(
    rawNotify: any,
    peerType: 'user' | 'group' | 'channel',
    accountId: string,
    dIsMuted?: boolean | null
  ): boolean
  syncGlobalNotifySettings(accountId: string): Promise<void>
  hydrateNotifySettingsFromCache(accountId: string): void
  setPeerAccessHash(accountId: string, key: string, hash: Long | string): void
  scheduleSavePeerHashes(): void
  connectSavedAccount(
    savedAcc: AccountInfo,
    options?: { isPrimary?: boolean; staggerIndex?: number }
  ): Promise<AccountInfo>
  reconnectAccount(accountId: string): Promise<AccountInfo>
  setAccountProxy(accountId: string, proxy?: ProxyConfig): Promise<AccountInfo>
  hydrateCachesAsync(): Promise<void>
  getClientHolder(accountId: string): ClientHolder | undefined
  getConnectedClient(accountId: string): TelegramClient | null
  cancelQrAuth(): Promise<void>
  finalizeQrLogin(client: TelegramClient, proxy?: ProxyConfig): Promise<AccountInfo>
  resolveInputPeer(accountId: string, peerId: string | number): Promise<tl.TypeInputPeer>
  recordDialogLastMessage(accountId: string, chatId: string, msg: any): void
  isNonMemberChatEntity(chat: any): boolean
  getDialogs(
    accountId: string,
    limit?: number,
    offsetDate?: number,
    offsetId?: number,
    offsetPeerId?: string
  ): Promise<DialogItem[]>
  prefetchAvatars(accountId: string, dialogs: DialogItem[]): void
  getContacts(accountId: string): Promise<ContactItem[]>
  syncAndAuditContacts(accountId: string): Promise<{ totalContacts: number; newEventsCount: number }>
  enqueueUserForAudit(accountId: string, userId: string): void
  enqueueRecentInteractionUsers(accountId: string): Promise<void>
  startAuditQueueProcessor(): void
  trimMapToLimit<K, V>(map: Map<K, V>, maxEntries: number, targetEntries: number): void
  purgeStaleCaches(): void
  markKnownMonoforum(accountId: string, chatId: string): void
  isKnownMonoforum(accountId: string, chatId: string): boolean
  getMessages(
    accountId: string,
    chatId: string,
    limit?: number,
    offsetId?: number,
    addOffset?: number,
    savedPeerId?: string
  ): Promise<MessageItem[]>
  downloadPhotoToFile(client: any, destPath: string, photoOrLoc: any, isBig: boolean): Promise<void>
  getProfilePhoto(accountId: string, peerId: string, isBig?: boolean, forceRefresh?: boolean): Promise<string | null>
  registerRichPhotosFromMessage(accountId: string, m: any): void
  downloadMedia(accountId: string, chatId: string, messageId: number, thumb?: boolean): Promise<string | null>
  getExistingCachedMediaPath(accountId: string, chatId: string, messageId: number, candidateUrl?: string): string | null
  extractCallbackButtonBuffer(rawMarkup: any, row: number, col: number): Buffer | undefined
  fetchFreshBotCallbackBuffer(
    accountId: string,
    client: any,
    inputPeer: any,
    chatId: string,
    messageId: number,
    row: number,
    col: number
  ): Promise<Buffer | undefined>
  relayBotCallbackViaUserAccount(
    botAccountId: string,
    botHolder: any,
    chatId: string,
    messageId: number,
    bufferData: Buffer | undefined,
    row?: number,
    col?: number
  ): Promise<BotCallbackResult>
  getBotMenuButton(accountId: string, botPeerId: string): Promise<any>
  getCustomEmojiData(accountId: string, documentId: string): Promise<CustomEmojiPayload | null>
  getChatDetails(accountId: string, chatId: string): Promise<ChatDetails>
  mapChatAdminRights(raw: any): ChatAdminRightsPayload | undefined
  mapChatRestrictions(raw: any): ChatRestrictionsPayload | undefined
  serializeChatMember(accountId: string, member: any): ChatMemberPayload
  resolveParticipantPeer(accountId: string, userId: string): Promise<tl.TypeInputPeer>
  promoteChatMember(
    accountId: string,
    chatId: string,
    userId: string,
    rights: ChatAdminRightsPayload,
    rank?: string
  ): Promise<void>
  deleteChatHistory(accountId: string, chatId: string, revoke?: boolean): Promise<boolean>
  sendMessage(
    accountId: string,
    chatId: string,
    text: string,
    replyToMsgId?: number,
    options?: SendMessageOptions
  ): Promise<MessageItem>
  getPinnedMessages(accountId: string, chatId: string, limit?: number, offsetId?: number): Promise<{ count: number; messages: any[] }>
  mapExportedInvite(raw: any): ChatInviteLink
  serializeJoinRequestItem(accountId: string, member: any): ChatJoinRequestItem
  markAsRead(accountId: string, chatId: string, maxId?: number, savedPeerId?: string): Promise<void>
  getForumTopics(accountId: string, chatId: string): Promise<ForumTopicItem[]>
  setChatForumEnabled(accountId: string, chatId: string, enabled: boolean): Promise<ChatDetails>
  resolveForumPeer(accountId: string, chatId: string): Promise<any>
  getForumTopicsUntil(
    accountId: string,
    chatId: string,
    predicate: (topics: ForumTopicItem[]) => boolean,
    attempts?: number,
    delayMs?: number
  ): Promise<ForumTopicItem[]>
  normalizeForumTopicTitle(title: string): string
  getSponsoredMessages(accountId: string, peerId: string, msgId?: number): Promise<any>
  channelToggleAntiSpam(accountId: string, channelId: string, enabled: boolean): Promise<any>
  editLiveLocation(
    accountId: string,
    chatId: string,
    messageId: number,
    params: {
      lat?: number
      long?: number
      stopped?: boolean
      heading?: number
      proximityNotificationRadius?: number
    }
  ): Promise<boolean>
  saveDraft(
    accountId: string,
    chatId: string,
    message: string,
    replyToMsgId?: number,
    entities?: MessageEntityItem[]
  ): Promise<boolean>
  intToHexColor(colorInt?: number): string | undefined
  getStarGiftMedia(
    accountId: string,
    documentId: string,
    rawDoc?: any
  ): Promise<{ format: 'lottie' | 'video' | 'image'; data?: any; url?: string } | null>
  getCloudFolders(accountId: string): Promise<CloudFolderItem[]>
  updateDialogFilter(
    accountId: string,
    id: number,
    filterData?: {
      title?: string
      emoticon?: string
      includePeerIds?: string[]
      excludePeerIds?: string[]
      pinnedPeerIds?: string[]
      contacts?: boolean
      nonContacts?: boolean
      groups?: boolean
      broadcasts?: boolean
      bots?: boolean
      excludeMuted?: boolean
      excludeRead?: boolean
      excludeArchived?: boolean
    } | null
  ): Promise<boolean>
  getStickerData(accountId: string, stickerId: string, accessHash: string, fileReferenceHex?: string): Promise<any>
  processDownloadedSticker(stickerId: string, rawFile: string): any
  mapRawStoryItem(s: any): StoryItemPayload
  sanitizeAccountInfo(info: AccountInfo): AccountInfo
  syncAccountProfile(accountId: string, forceAvatarRefresh?: boolean): Promise<AccountInfo | null>
  syncAllActiveAccountsProfile(forceAvatarRefresh?: boolean): Promise<void>
  setupEventListeners(accountId: string, client: TelegramClient): void
}
