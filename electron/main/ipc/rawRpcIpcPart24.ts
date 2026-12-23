import { Logger } from '../../telegram/logger'
import { mainContext } from '../context'
import { registerUniqueIpcHandle } from '../ipcRegistry'

export function registerRawRpcIpcPart24(): void {
  registerUniqueIpcHandle('telegram:phone:get-group-participants-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.phoneGetGroupParticipantsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] phoneGetGroupParticipantsRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:phone:invite-conference-call-participant-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.phoneInviteConferenceCallParticipantRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] phoneInviteConferenceCallParticipantRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:phone:invite-to-group-call-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.phoneInviteToGroupCallRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] phoneInviteToGroupCallRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:phone:join-group-call-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.phoneJoinGroupCallRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] phoneJoinGroupCallRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:phone:join-group-call-presentation-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.phoneJoinGroupCallPresentationRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] phoneJoinGroupCallPresentationRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:phone:leave-group-call-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.phoneLeaveGroupCallRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] phoneLeaveGroupCallRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:phone:leave-group-call-presentation-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.phoneLeaveGroupCallPresentationRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] phoneLeaveGroupCallPresentationRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:phone:received-call-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.phoneReceivedCallRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] phoneReceivedCallRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:phone:request-call-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.phoneRequestCallRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] phoneRequestCallRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:phone:save-call-debug-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.phoneSaveCallDebugRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] phoneSaveCallDebugRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:phone:save-call-log-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.phoneSaveCallLogRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] phoneSaveCallLogRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:phone:save-default-group-call-join-as-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.phoneSaveDefaultGroupCallJoinAsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] phoneSaveDefaultGroupCallJoinAsRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:phone:save-default-send-as-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.phoneSaveDefaultSendAsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] phoneSaveDefaultSendAsRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:phone:send-conference-call-broadcast-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.phoneSendConferenceCallBroadcastRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] phoneSendConferenceCallBroadcastRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:phone:send-group-call-encrypted-message-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.phoneSendGroupCallEncryptedMessageRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] phoneSendGroupCallEncryptedMessageRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:phone:send-group-call-message-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.phoneSendGroupCallMessageRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] phoneSendGroupCallMessageRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:phone:send-signaling-data-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.phoneSendSignalingDataRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] phoneSendSignalingDataRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:phone:set-call-rating-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.phoneSetCallRatingRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] phoneSetCallRatingRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:phone:start-scheduled-group-call-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.phoneStartScheduledGroupCallRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] phoneStartScheduledGroupCallRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:phone:toggle-group-call-record-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.phoneToggleGroupCallRecordRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] phoneToggleGroupCallRecordRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:phone:toggle-group-call-settings-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.phoneToggleGroupCallSettingsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] phoneToggleGroupCallSettingsRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:phone:toggle-group-call-start-subscription-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.phoneToggleGroupCallStartSubscriptionRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] phoneToggleGroupCallStartSubscriptionRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:langpack:get-difference-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.langpackGetDifferenceRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] langpackGetDifferenceRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:langpack:get-lang-pack-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.langpackGetLangPackRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] langpackGetLangPackRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:langpack:get-language-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.langpackGetLanguageRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] langpackGetLanguageRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:langpack:get-languages-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.langpackGetLanguagesRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] langpackGetLanguagesRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:langpack:get-strings-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.langpackGetStringsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] langpackGetStringsRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:folders:edit-peer-folders-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.foldersEditPeerFoldersRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] foldersEditPeerFoldersRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:stats:get-broadcast-stats-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.statsGetBroadcastStatsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] statsGetBroadcastStatsRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:stats:get-megagroup-stats-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.statsGetMegagroupStatsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] statsGetMegagroupStatsRaw error:', err)
      throw err
    }
  })
}
