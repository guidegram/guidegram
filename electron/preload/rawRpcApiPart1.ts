import { ipcRenderer } from 'electron'
import type { MtprotoDynamicResult } from './ipcTypes'
import type {
  DialogItem,
  ActiveSessionItem,
  TranslatedTextResult,
  CloudFolderItem,
  StickerSetItem,
  StickerItem,
  PeerStoriesPayload,
  StoryMediaResult,
  SendStoryOptions,
  SendStoryResult,
  ActiveStoriesResult,
} from '../telegram/types'

export const rawRpcApiPart1 = {
  invokeMtprotoRpc: (accountId: string, method: string, params: Record<string, unknown> = {}): Promise<unknown> =>
    ipcRenderer.invoke('telegram:invoke-mtproto-rpc', { accountId, method, params }),
  getAllMtprotoMethods: (): Promise<readonly string[]> =>
    ipcRenderer.invoke('telegram:get-all-mtproto-methods'),
  getActiveSessions: (accountId: string): Promise<ActiveSessionItem[]> =>
    ipcRenderer.invoke('telegram:get-active-sessions', { accountId }),
  terminateSession: (accountId: string, hash: string): Promise<boolean> =>
    ipcRenderer.invoke('telegram:terminate-session', { accountId, hash }),
  translateMessage: (accountId: string, chatId: string, messageId: number, toLang?: string): Promise<TranslatedTextResult> =>
    ipcRenderer.invoke('telegram:translate-message', { accountId, chatId, messageId, toLang }),
  getCloudFolders: (accountId: string): Promise<CloudFolderItem[]> =>
    ipcRenderer.invoke('telegram:get-cloud-folders', { accountId }),
  updateDialogFilter: (
    accountId: string,
    id: number,
    filterData?: any
  ): Promise<boolean> =>
    ipcRenderer.invoke('telegram:update-dialog-filter', { accountId, id, filterData }),
  updateDialogFiltersOrder: (
    accountId: string,
    order: number[]
  ): Promise<boolean> =>
    ipcRenderer.invoke('telegram:update-dialog-filters-order', { accountId, order }),
  getSuggestedDialogFilters: (
    accountId: string
  ): Promise<Array<MtprotoDynamicResult>> =>
    ipcRenderer.invoke('telegram:get-suggested-dialog-filters', { accountId }),
  toggleFolderPin: (
    accountId: string,
    folderId: number,
    chatId: string,
    pinned: boolean
  ): Promise<boolean> =>
    ipcRenderer.invoke('telegram:toggle-folder-pin', { accountId, folderId, chatId, pinned }),
  getFolderPeerDialogs: (
    accountId: string,
    peerIds: string[]
  ): Promise<DialogItem[]> =>
    ipcRenderer.invoke('telegram:get-folder-peer-dialogs', { accountId, peerIds }),
  decodeWaveform: (waveform: number[] | Uint8Array): Promise<number[] | undefined> =>
    ipcRenderer.invoke('telegram:decode-waveform', { waveform }),
  encodeWaveform: (samples: number[]): Promise<number[]> =>
    ipcRenderer.invoke('telegram:encode-waveform', { samples }),
  getInstalledStickerSets: (accountId: string): Promise<StickerSetItem[]> =>
    ipcRenderer.invoke('telegram:get-installed-stickers', { accountId }),
  getStickerSet: (accountId: string, setId: string, accessHash: string): Promise<StickerSetItem | null> =>
    ipcRenderer.invoke('telegram:get-stickerset', { accountId, setId, accessHash }),
  installStickerSet: (
    accountId: string,
    setId: string,
    accessHash: string,
    archived = false
  ): Promise<boolean> =>
    ipcRenderer.invoke('telegram:install-stickerset', { accountId, setId, accessHash, archived }),
  uninstallStickerSet: (accountId: string, setId: string, accessHash: string): Promise<boolean> =>
    ipcRenderer.invoke('telegram:uninstall-stickerset', { accountId, setId, accessHash }),
  checkStickerShortName: (accountId: string, shortName: string): Promise<boolean> =>
    ipcRenderer.invoke('telegram:check-sticker-short-name', { accountId, shortName }),
  suggestStickerShortName: (accountId: string, title: string): Promise<string> =>
    ipcRenderer.invoke('telegram:suggest-sticker-short-name', { accountId, title }),
  renameStickerSet: (
    accountId: string,
    setId: string,
    accessHash: string,
    title: string
  ): Promise<boolean> =>
    ipcRenderer.invoke('telegram:rename-stickerset', { accountId, setId, accessHash, title }),
  deleteStickerSet: (accountId: string, setId: string, accessHash: string): Promise<boolean> =>
    ipcRenderer.invoke('telegram:delete-stickerset', { accountId, setId, accessHash }),
  removeStickerFromSet: (
    accountId: string,
    docId: string,
    accessHash: string,
    fileReferenceHex?: string
  ): Promise<boolean> =>
    ipcRenderer.invoke('telegram:remove-sticker-from-set', {
      accountId,
      docId,
      accessHash,
      fileReferenceHex,
    }),
  changeStickerPosition: (
    accountId: string,
    docId: string,
    accessHash: string,
    position: number,
    fileReferenceHex?: string
  ): Promise<boolean> =>
    ipcRenderer.invoke('telegram:change-sticker-position', {
      accountId,
      docId,
      accessHash,
      position,
      fileReferenceHex,
    }),
  sendSticker: (
    accountId: string,
    chatId: string,
    documentId: string,
    accessHash: string,
    fileRef?: string,
    replyToMsgId?: number
  ): Promise<boolean> =>
    ipcRenderer.invoke('telegram:send-sticker', { accountId, chatId, documentId, accessHash, fileRef, replyToMsgId }),
  getStickerData: (
    accountId: string,
    documentId: string,
    accessHash: string,
    fileRef?: string
  ): Promise<{ format: 'lottie' | 'image' | 'video'; url?: string; data?: Record<string, unknown> | ArrayBuffer | string } | null> =>
    ipcRenderer.invoke('telegram:get-sticker-data', { accountId, documentId, accessHash, fileRef }),
  getInstalledEmojiSets: (accountId: string): Promise<StickerSetItem[]> =>
    ipcRenderer.invoke('telegram:get-installed-emojis', { accountId }),
  getRecentStickers: (accountId: string): Promise<StickerItem[]> =>
    ipcRenderer.invoke('telegram:get-recent-stickers', { accountId }),
  getSavedGifs: (accountId: string): Promise<StickerItem[]> =>
    ipcRenderer.invoke('telegram:get-saved-gifs', { accountId }),
  sendSavedGif: (
    accountId: string,
    chatId: string,
    documentId: string,
    accessHash: string,
    fileRef?: string,
    replyToMsgId?: number
  ): Promise<boolean> =>
    ipcRenderer.invoke('telegram:send-saved-gif', { accountId, chatId, documentId, accessHash, fileRef, replyToMsgId }),
  getAllStories: (accountId: string): Promise<ActiveStoriesResult> =>
    ipcRenderer.invoke('telegram:get-all-stories', { accountId }),
  getPeerStories: (accountId: string, peerId: string): Promise<PeerStoriesPayload | null> =>
    ipcRenderer.invoke('telegram:get-peer-stories', { accountId, peerId }),
  getStoryMedia: (
    accountId: string,
    peerId: string,
    storyId: number
  ): Promise<StoryMediaResult> =>
    ipcRenderer.invoke('telegram:get-story-media', { accountId, peerId, storyId }),
  readStories: (accountId: string, peerId: string, maxId: number): Promise<boolean> =>
    ipcRenderer.invoke('telegram:read-stories', { accountId, peerId, maxId }),
  sendStory: (
    accountId: string,
    filePath: string,
    options?: SendStoryOptions
  ): Promise<SendStoryResult> =>
    ipcRenderer.invoke('telegram:send-story', { accountId, filePath, options }),
  deleteStory: (
    accountId: string,
    storyId: number,
    peerId?: string
  ): Promise<boolean> =>
    ipcRenderer.invoke('telegram:delete-story', { accountId, storyId, peerId }),
  canSendStory: (accountId: string, peerId?: string): Promise<boolean> =>
    ipcRenderer.invoke('telegram:can-send-story', { accountId, peerId }),
  setStoriesPrivacy: (
    accountId: string,
    privacy: 'everyone' | 'contacts' | 'close_friends' | 'selected_contacts' | 'nobody',
    allowedUserIds?: string[]
  ): Promise<boolean> =>
    ipcRenderer.invoke('telegram:set-stories-privacy', { accountId, privacy, allowedUserIds }),
  exportStoryLink: (accountId: string, peerId: string, storyId: number): Promise<string | null> =>
    ipcRenderer.invoke('telegram:export-story-link', { accountId, peerId, storyId }),
  toggleStoryPinned: (
    accountId: string,
    storyIds: number[],
    pinned: boolean,
    peerId?: string
  ): Promise<number[]> =>
    ipcRenderer.invoke('telegram:toggle-story-pinned', { accountId, storyIds, pinned, peerId }),
  getStoryViewsList: (
    accountId: string,
    storyId: number,
    options?: { offset?: string; limit?: number; peerId?: string }
  ): Promise<Record<string, unknown>> =>
    ipcRenderer.invoke('telegram:get-story-views-list', { accountId, storyId, options }),
  activateStoryStealthMode: (
    accountId: string,
    options?: { past?: boolean; future?: boolean }
  ): Promise<{ success: boolean; result?: any; error?: string }> =>
    ipcRenderer.invoke('telegram:activate-story-stealth-mode', { accountId, ...options }),
  sendStoryReaction: (
    accountId: string,
    peerId: string,
    storyId: number,
    reaction: string
  ): Promise<{ success: boolean; result?: any; error?: string }> =>
    ipcRenderer.invoke('telegram:send-story-reaction', { accountId, peerId, storyId, reaction }),
  getStoriesArchive: (
    accountId: string,
    peerId?: string,
    offsetId?: number,
    limit?: number
  ): Promise<MtprotoDynamicResult> =>
    ipcRenderer.invoke('telegram:get-stories-archive', { accountId, peerId, offsetId, limit }),
  getPinnedStories: (
    accountId: string,
    peerId?: string,
    offsetId?: number,
    limit?: number
  ): Promise<MtprotoDynamicResult> =>
    ipcRenderer.invoke('telegram:get-pinned-stories', { accountId, peerId, offsetId, limit }),
  applyChannelBoost: (
    accountId: string,
    channelId: string,
    slots?: number[]
  ): Promise<MtprotoDynamicResult> =>
    ipcRenderer.invoke('telegram:apply-channel-boost', { accountId, channelId, slots }),
  getMyBoosts: (accountId: string): Promise<Array<MtprotoDynamicResult>> =>
    ipcRenderer.invoke('telegram:get-my-boosts', { accountId }),
  checkChatlistInvite: (accountId: string, slug: string): Promise<Record<string, unknown>> =>
    ipcRenderer.invoke('telegram:check-chatlist-invite', { accountId, slug }),
  joinChatlistInvite: (accountId: string, slug: string, peerIds: string[]): Promise<boolean> =>
    ipcRenderer.invoke('telegram:join-chatlist-invite', { accountId, slug, peerIds }),
  sendWebViewData: (
    accountId: string,
    botPeerId: string,
    buttonText: string,
    data: string
  ): Promise<boolean> =>
    ipcRenderer.invoke('telegram:send-web-view-data', { accountId, botPeerId, buttonText, data }),
  prolongWebView: (
    accountId: string,
    peerId: string,
    botId: string,
    queryId: string | number | bigint,
    silent?: boolean
  ): Promise<boolean> =>
    ipcRenderer.invoke('telegram:prolong-web-view', { accountId, peerId, botId, queryId, silent }),
  getInlineBotResults: (
    accountId: string,
    botUsername: string,
    query: string,
    offset?: string,
    peerId?: string
  ): Promise<Record<string, unknown>> =>
    ipcRenderer.invoke('telegram:get-inline-bot-results', {
      accountId,
      botUsername,
      query,
      offset,
      peerId,
    }),
}
