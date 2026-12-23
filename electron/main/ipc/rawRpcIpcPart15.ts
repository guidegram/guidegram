import { dialog } from 'electron'
import { Logger } from '../../telegram/logger'
import { mainContext } from '../context'
import { registerUniqueIpcHandle } from '../ipcRegistry'

export function registerRawRpcIpcPart15(): void {
  registerUniqueIpcHandle('telegram:messages:toggle-dialog-filter-tags-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.toggleDialogFilterTagsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] toggleDialogFilterTagsRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:toggle-dialog-pin-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.toggleDialogPinRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] toggleDialogPinRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:toggle-no-forwards-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.toggleNoForwardsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] toggleNoForwardsRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:toggle-paid-reaction-privacy-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.togglePaidReactionPrivacyRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] togglePaidReactionPrivacyRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:toggle-peer-translations-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.togglePeerTranslationsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] togglePeerTranslationsRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:toggle-saved-dialog-pin-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.toggleSavedDialogPinRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] toggleSavedDialogPinRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:toggle-sticker-sets-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.toggleStickerSetsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] toggleStickerSetsRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:toggle-suggested-post-approval-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.toggleSuggestedPostApprovalRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] toggleSuggestedPostApprovalRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:toggle-todo-completed-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.toggleTodoCompletedRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] toggleTodoCompletedRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:transcribe-audio-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.transcribeAudioRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] transcribeAudioRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:translate-rich-message-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.translateRichMessageRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] translateRichMessageRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:translate-text-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.translateTextRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] translateTextRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:uninstall-sticker-set-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.uninstallStickerSetRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] uninstallStickerSetRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:unpin-all-messages-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.unpinAllMessagesRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] unpinAllMessagesRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:update-dialog-filter-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.updateDialogFilterRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] updateDialogFilterRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:update-dialog-filters-order-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.updateDialogFiltersOrderRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] updateDialogFiltersOrderRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:update-pinned-forum-topic-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.updatePinnedForumTopicRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] updatePinnedForumTopicRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:update-pinned-message-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.updatePinnedMessageRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] updatePinnedMessageRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:update-saved-reaction-tag-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.updateSavedReactionTagRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] updateSavedReactionTagRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:upload-encrypted-file-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.uploadEncryptedFileRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] uploadEncryptedFileRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:upload-imported-media-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.uploadImportedMediaRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] uploadImportedMediaRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:upload-media-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.uploadMediaRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] uploadMediaRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:view-sponsored-message-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.viewSponsoredMessageRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] viewSponsoredMessageRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:updates:get-state-raw', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.updatesGetStateRaw(accountId)
    } catch (err: any) {
      Logger.warn('[IPC] updatesGetStateRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:updates:get-difference-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.updatesGetDifferenceRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] updatesGetDifferenceRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:updates:get-channel-difference-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.updatesGetChannelDifferenceRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] updatesGetChannelDifferenceRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:photos:update-profile-photo-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.photosUpdateProfilePhotoRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] photosUpdateProfilePhotoRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:photos:upload-profile-photo-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.photosUploadProfilePhotoRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] photosUploadProfilePhotoRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:photos:delete-photos-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.photosDeletePhotosRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] photosDeletePhotosRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:photos:get-user-photos-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.photosGetUserPhotosRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] photosGetUserPhotosRaw error:', err)
      return null
    }
  })
}
