import { Logger } from '../../telegram/logger'
import { mainContext } from '../context'
import { registerUniqueIpcHandle } from '../ipcRegistry'
import { decodeMtprotoWaveform, encodeMtprotoWaveform, normalizeWaveformSamples } from '../../telegram/accountManager'
import { EphemeralMediaManager } from '../../ephemeralMediaManager'

export function registerMediaIpc(): void {
  registerUniqueIpcHandle('telegram:send-media', async (_event, { accountId, chatId, filePath, options }) => {
    try {
      return await mainContext.accountManager.sendMedia(accountId, chatId, filePath, options)
    } catch (err: any) {
      Logger.error(`[IPC] sendMedia failed for ${accountId} in ${chatId}:`, err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:send-media-group', async (_event, { accountId, chatId, items, options }) => {
    try {
      return await mainContext.accountManager.sendMediaGroup(accountId, chatId, items, options)
    } catch (err: any) {
      Logger.error(`[IPC] sendMediaGroup failed for ${accountId} in ${chatId}:`, err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:get-profile-photo', async (_event, { accountId, peerId, isBig, forceRefresh }: { accountId: string; peerId: string; isBig?: boolean; forceRefresh?: boolean }) => {
    try {
      return await mainContext.accountManager.getProfilePhoto(accountId, peerId, isBig, forceRefresh)
    } catch (err: any) {
      Logger.warn(`[IPC] getProfilePhoto error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:get-user-profile-photos', async (_event, { accountId, peerId }: { accountId: string; peerId: string }) => {
    try {
      return await mainContext.accountManager.getUserProfilePhotos(accountId, peerId)
    } catch (err: any) {
      Logger.warn(`[IPC] getUserProfilePhotos error:`, err)
      return []
    }
  })

  registerUniqueIpcHandle('telegram:download-media', async (_event, { accountId, chatId, messageId, thumb }) => {
    try {
      return await mainContext.accountManager.downloadMedia(accountId, chatId, messageId, thumb)
    } catch (err: any) {
      Logger.warn(`[IPC] downloadMedia error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:cancel-download-media', async (_event, { accountId, chatId, messageId }) => {
    try {
      return await mainContext.accountManager.cancelDownloadMedia(accountId, chatId, messageId)
    } catch (err: any) {
      Logger.warn(`[IPC] cancelDownloadMedia error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:get-custom-emoji', async (_event, { accountId, documentId }) => {
    try {
      return await mainContext.accountManager.getCustomEmojiUrl(accountId, documentId)
    } catch (err: any) {
      Logger.warn(`[IPC] getCustomEmojiUrl error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:get-custom-emoji-data', async (_event, { accountId, documentId }) => {
    try {
      return await mainContext.accountManager.getCustomEmojiData(accountId, documentId)
    } catch (err: any) {
      Logger.warn(`[IPC] getCustomEmojiData error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:save-media-to-file', async (_event, { accountId, chatId, messageId, defaultName, promptSaveAs }) => {
    try {
      return await mainContext.accountManager.saveMediaToFile(mainContext.mainWindow, accountId, chatId, messageId, defaultName, !!promptSaveAs)
    } catch (err: any) {
      Logger.warn(`[IPC] saveMediaToFile error:`, err)
      return { success: false, error: err?.message || 'Failed to save media' }
    }
  })

  registerUniqueIpcHandle('telegram:show-media-in-folder', async (_event, { accountId, chatId, messageId }) => {
    try {
      return await mainContext.accountManager.showMediaInFolder(accountId, chatId, messageId)
    } catch (err: any) {
      Logger.warn(`[IPC] showMediaInFolder error:`, err)
      return { success: false, error: err?.message || 'Failed to reveal media in folder' }
    }
  })

  registerUniqueIpcHandle('telegram:open-media-file', async (_event, { accountId, chatId, messageId }) => {
    try {
      return await mainContext.accountManager.openMediaFile(accountId, chatId, messageId)
    } catch (err: any) {
      Logger.warn(`[IPC] openMediaFile error:`, err)
      return { success: false, error: err?.message || 'Failed to open media file' }
    }
  })

  registerUniqueIpcHandle('telegram:decode-waveform', async (_event, { waveform }) => {
    try {
      return decodeMtprotoWaveform(waveform)
    } catch (err: any) {
      Logger.warn(`[IPC] decodeWaveform error:`, err)
      return undefined
    }
  })

  registerUniqueIpcHandle('telegram:encode-waveform', async (_event, { samples }) => {
    try {
      const normalized = normalizeWaveformSamples(samples)
      const buf = encodeMtprotoWaveform(normalized)
      return Array.from(buf)
    } catch (err: any) {
      Logger.warn(`[IPC] encodeWaveform error:`, err)
      return []
    }
  })

  registerUniqueIpcHandle('telegram:create-sticker-set', async (_event, { accountId, title, shortName, stickers, options }) => {
    try {
      return await mainContext.accountManager.createStickerSet(accountId, title, shortName, stickers, options)
    } catch (err: any) {
      Logger.warn(`[IPC] createStickerSet error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:add-sticker-to-set', async (_event, { accountId, stickerset, sticker }) => {
    try {
      return await mainContext.accountManager.addStickerToSet(accountId, stickerset, sticker)
    } catch (err: any) {
      Logger.warn(`[IPC] addStickerToSet error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:get-autodownload-settings', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.getAutoDownloadSettings(accountId)
    } catch (err: any) {
      Logger.error(`[IPC] getAutoDownloadSettings error for ${accountId}:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:save-autodownload-settings', async (_event, { accountId, low, high, settings }) => {
    try {
      return await mainContext.accountManager.saveAutoDownloadSettings(accountId, low, high, settings)
    } catch (err: any) {
      Logger.error(`[IPC] saveAutoDownloadSettings error for ${accountId}:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:get-saved-ringtones', async (_event, { accountId, hash }) => {
    try {
      return await mainContext.accountManager.getSavedRingtones(accountId, hash)
    } catch (err: any) {
      Logger.error(`[IPC] getSavedRingtones error for ${accountId}:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:save-ringtone', async (_event, { accountId, id, unsave }) => {
    try {
      return await mainContext.accountManager.saveRingtone(accountId, id, unsave)
    } catch (err: any) {
      Logger.error(`[IPC] saveRingtone error for ${accountId}:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:upload-ringtone', async (_event, { accountId, file, fileName, mimeType }) => {
    try {
      return await mainContext.accountManager.uploadRingtone(accountId, file, fileName, mimeType)
    } catch (err: any) {
      Logger.error(`[IPC] uploadRingtone error for ${accountId}:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:get-emoji-statuses', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.getEmojiStatuses(accountId)
    } catch (err: any) {
      Logger.warn(`[IPC] getEmojiStatuses error:`, err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:set-emoji-status', async (_event, { accountId, documentId, collectibleId, until }) => {
    try {
      return await mainContext.accountManager.setEmojiStatus(accountId, {
        documentId,
        collectibleId,
        until,
      })
    } catch (err: any) {
      Logger.warn(`[IPC] setEmojiStatus error:`, err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:get-shared-media', async (_event, { accountId, chatId, filterType, limit, offsetId }) => {
    try {
      return await mainContext.accountManager.getSharedMedia(accountId, chatId, filterType, limit, offsetId)
    } catch (err: any) {
      Logger.error(`[IPC] getSharedMedia error:`, err)
      return { items: [], totalCount: 0, nextOffsetId: 0, hasMore: false }
    }
  })

  registerUniqueIpcHandle('telegram:mark-ephemeral-played', async (_event, { token }: { token: string }) => {
    try {
      if (typeof token === 'string') {
        return await EphemeralMediaManager.markPlayed(token, 100)
      }
      return false
    } catch (err: any) {
      Logger.warn('[IPC] mark-ephemeral-played error:', err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:register-ephemeral-media', async (_event, payload: { token: string; filePath: string; ttlSeconds?: number; viewOnce?: boolean }) => {
    try {
      if (typeof payload?.token === 'string' && typeof payload?.filePath === 'string') {
        EphemeralMediaManager.registerEphemeralMedia(payload.token, payload.filePath, payload.ttlSeconds || 30, payload.viewOnce ?? false)
        return true
      }
      return false
    } catch (err: any) {
      Logger.warn('[IPC] register-ephemeral-media error:', err)
      return false
    }
  })
}
