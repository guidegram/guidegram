import { ipcContract } from './ipcContract'
import type { MtprotoDynamicParams, MtprotoDynamicResult } from './ipcTypes'
import type {
  MessageItem,
  SendMediaOptions,
  CustomEmojiPayload,
  SetEmojiStatusOptions,
  SharedMediaFilterType,
  SharedMediaResponse,
} from '../../types/telegramTypes'

export const mediaApi = {
  sendMedia: (
    accountId: string,
    chatId: string,
    filePath: string,
    options?: SendMediaOptions
  ): Promise<MessageItem> =>
    ipcContract.invoke('telegram:send-media', { accountId, chatId, filePath, options }),
  sendMediaGroup: (
    accountId: string,
    chatId: string,
    items: Array<{ filePath: string; caption?: string; forceDocument?: boolean; isSpoiler?: boolean }>,
    options?: SendMediaOptions
  ): Promise<MessageItem[]> =>
    ipcContract.invoke('telegram:send-media-group', { accountId, chatId, items, options }),
  getProfilePhoto: (accountId: string, peerId: string, isBig?: boolean, forceRefresh?: boolean): Promise<string | null> =>
    ipcContract.invoke('telegram:get-profile-photo', { accountId, peerId, isBig, forceRefresh }),
  getUserProfilePhotos: (accountId: string, peerId: string): Promise<string[]> =>
    ipcContract.invoke('telegram:get-user-profile-photos', { accountId, peerId }),
  downloadMedia: (
    accountId: string,
    chatId: string,
    messageId: number,
    thumb?: boolean
  ): Promise<string | null> =>
    ipcContract.invoke('telegram:download-media', { accountId, chatId, messageId, thumb }),
  cancelDownloadMedia: (
    accountId: string,
    chatId: string,
    messageId: number
  ): Promise<boolean> =>
    ipcContract.invoke('telegram:cancel-download-media', { accountId, chatId, messageId }),
  getCustomEmojiUrl: (
    accountId: string,
    documentId: string
  ): Promise<string | null> =>
    ipcContract.invoke('telegram:get-custom-emoji', { accountId, documentId }),
  getCustomEmojiData: (
    accountId: string,
    documentId: string
  ): Promise<CustomEmojiPayload | null> =>
    ipcContract.invoke('telegram:get-custom-emoji-data', { accountId, documentId }),
  saveMediaToFile: (
    accountId: string,
    chatId: string,
    messageId: number,
    defaultName?: string,
    promptSaveAs?: boolean
  ): Promise<{ success: boolean; filePath?: string; fileName?: string; canceled?: boolean; error?: string }> =>
    ipcContract.invoke('telegram:save-media-to-file', { accountId, chatId, messageId, defaultName, promptSaveAs }),
  showMediaInFolder: (
    accountId: string,
    chatId: string,
    messageId: number
  ): Promise<{ success: boolean; filePath?: string; error?: string }> =>
    ipcContract.invoke('telegram:show-media-in-folder', { accountId, chatId, messageId }),
  openMediaFile: (
    accountId: string,
    chatId: string,
    messageId: number
  ): Promise<{ success: boolean; filePath?: string; error?: string }> =>
    ipcContract.invoke('telegram:open-media-file', { accountId, chatId, messageId }),
  createStickerSet: (
    accountId: string,
    title: string,
    shortName: string,
    stickers: Array<Record<string, unknown>>,
    options?: Record<string, unknown>
  ): Promise<Record<string, unknown>> =>
    ipcContract.invoke('telegram:create-sticker-set', { accountId, title, shortName, stickers, options }),
  addStickerToSet: (accountId: string, stickerset: string | Record<string, unknown>, sticker: Record<string, unknown>): Promise<Record<string, unknown>> =>
    ipcContract.invoke('telegram:add-sticker-to-set', { accountId, stickerset, sticker }),
  getAutoDownloadSettings: (accountId: string): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:get-autodownload-settings', { accountId }),
  saveAutoDownloadSettings: (accountId: string, low?: boolean, high?: boolean, settings?: MtprotoDynamicParams): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:save-autodownload-settings', { accountId, low, high, settings }),
  getSavedRingtones: (accountId: string, hash?: bigint | number): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:get-saved-ringtones', { accountId, hash }),
  saveRingtone: (accountId: string, id: any, unsave?: boolean): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:save-ringtone', { accountId, id, unsave }),
  uploadRingtone: (accountId: string, file: any, fileName?: string, mimeType?: string): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:upload-ringtone', { accountId, file, fileName, mimeType }),
  setEmojiStatus: (
    accountId: string,
    options: SetEmojiStatusOptions
  ): Promise<void> =>
    ipcContract.invoke('telegram:set-emoji-status', { accountId, ...options }),
  getSharedMedia: (
    accountId: string,
    chatId: string,
    filterType?: SharedMediaFilterType,
    limit?: number,
    offsetId?: number
  ): Promise<SharedMediaResponse> =>
    ipcContract.invoke('telegram:get-shared-media', { accountId, chatId, filterType, limit, offsetId }),
  markEphemeralPlayed: (token: string): Promise<boolean> =>
    ipcContract.invoke('telegram:mark-ephemeral-played', { token }),
  registerEphemeralMedia: (
    token: string,
    filePath: string,
    ttlSeconds?: number,
    viewOnce?: boolean
  ): Promise<boolean> =>
    ipcContract.invoke('telegram:register-ephemeral-media', { token, filePath, ttlSeconds, viewOnce }),
}
