import { Logger } from '../../telegram/logger'
import { mainContext } from '../context'
import { registerUniqueIpcHandle } from '../ipcRegistry'

export function registerRawRpcIpcPart23(): void {
  registerUniqueIpcHandle('telegram:stickers:change-sticker-position-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.stickersChangeStickerPositionRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] stickersChangeStickerPositionRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:stickers:check-short-name-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.stickersCheckShortNameRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] stickersCheckShortNameRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:stickers:create-sticker-set-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.stickersCreateStickerSetRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] stickersCreateStickerSetRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:stickers:delete-sticker-set-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.stickersDeleteStickerSetRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] stickersDeleteStickerSetRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:stickers:remove-sticker-from-set-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.stickersRemoveStickerFromSetRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] stickersRemoveStickerFromSetRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:stickers:rename-sticker-set-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.stickersRenameStickerSetRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] stickersRenameStickerSetRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:stickers:replace-sticker-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.stickersReplaceStickerRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] stickersReplaceStickerRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:stickers:set-sticker-set-thumb-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.stickersSetStickerSetThumbRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] stickersSetStickerSetThumbRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:stickers:suggest-short-name-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.stickersSuggestShortNameRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] stickersSuggestShortNameRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:phone:accept-call-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.phoneAcceptCallRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] phoneAcceptCallRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:phone:check-group-call-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.phoneCheckGroupCallRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] phoneCheckGroupCallRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:phone:confirm-call-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.phoneConfirmCallRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] phoneConfirmCallRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:phone:create-conference-call-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.phoneCreateConferenceCallRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] phoneCreateConferenceCallRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:phone:create-group-call-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.phoneCreateGroupCallRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] phoneCreateGroupCallRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:phone:decline-conference-call-invite-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.phoneDeclineConferenceCallInviteRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] phoneDeclineConferenceCallInviteRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:phone:delete-conference-call-participants-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.phoneDeleteConferenceCallParticipantsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] phoneDeleteConferenceCallParticipantsRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:phone:delete-group-call-messages-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.phoneDeleteGroupCallMessagesRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] phoneDeleteGroupCallMessagesRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:phone:delete-group-call-participant-messages-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.phoneDeleteGroupCallParticipantMessagesRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] phoneDeleteGroupCallParticipantMessagesRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:phone:discard-call-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.phoneDiscardCallRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] phoneDiscardCallRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:phone:discard-group-call-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.phoneDiscardGroupCallRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] phoneDiscardGroupCallRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:phone:edit-group-call-participant-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.phoneEditGroupCallParticipantRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] phoneEditGroupCallParticipantRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:phone:edit-group-call-title-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.phoneEditGroupCallTitleRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] phoneEditGroupCallTitleRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:phone:export-group-call-invite-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.phoneExportGroupCallInviteRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] phoneExportGroupCallInviteRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:phone:get-call-config-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.phoneGetCallConfigRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] phoneGetCallConfigRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:phone:get-group-call-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.phoneGetGroupCallRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] phoneGetGroupCallRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:phone:get-group-call-chain-blocks-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.phoneGetGroupCallChainBlocksRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] phoneGetGroupCallChainBlocksRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:phone:get-group-call-join-as-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.phoneGetGroupCallJoinAsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] phoneGetGroupCallJoinAsRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:phone:get-group-call-stars-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.phoneGetGroupCallStarsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] phoneGetGroupCallStarsRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:phone:get-group-call-stream-channels-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.phoneGetGroupCallStreamChannelsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] phoneGetGroupCallStreamChannelsRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:phone:get-group-call-stream-rtmp-url-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.phoneGetGroupCallStreamRtmpUrlRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] phoneGetGroupCallStreamRtmpUrlRaw error:', err)
      throw err
    }
  })
}
