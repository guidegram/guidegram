import { Logger } from '../../telegram/logger'
import { mainContext } from '../context'
import { registerUniqueIpcHandle } from '../ipcRegistry'

export function registerRawRpcIpcPart27(): void {
  registerUniqueIpcHandle('telegram:smsjobs:get-sms-job-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.smsjobsGetSmsJobRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] smsjobsGetSmsJobRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:smsjobs:finish-job-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.smsjobsFinishJobRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] smsjobsFinishJobRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:fragment:get-collectible-info-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.fragmentGetCollectibleInfoRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] fragmentGetCollectibleInfoRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:aicompose:create-tone-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.aicomposeCreateToneRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] aicomposeCreateToneRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:aicompose:update-tone-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.aicomposeUpdateToneRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] aicomposeUpdateToneRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:aicompose:save-tone-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.aicomposeSaveToneRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] aicomposeSaveToneRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:aicompose:delete-tone-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.aicomposeDeleteToneRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] aicomposeDeleteToneRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:aicompose:get-tone-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.aicomposeGetToneRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] aicomposeGetToneRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:aicompose:get-tones-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.aicomposeGetTonesRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] aicomposeGetTonesRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:aicompose:get-tone-example-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.aicomposeGetToneExampleRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] aicomposeGetToneExampleRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:communities:create-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.communitiesCreateRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] communitiesCreateRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:communities:get-joined-communities-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.communitiesGetJoinedCommunitiesRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] communitiesGetJoinedCommunitiesRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:communities:get-participant-joined-chats-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.communitiesGetParticipantJoinedChatsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] communitiesGetParticipantJoinedChatsRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:communities:get-peer-link-requests-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.communitiesGetPeerLinkRequestsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] communitiesGetPeerLinkRequestsRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:communities:toggle-all-peer-link-request-approval-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.communitiesToggleAllPeerLinkRequestApprovalRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] communitiesToggleAllPeerLinkRequestApprovalRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:communities:toggle-community-collapsed-in-dialogs-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.communitiesToggleCommunityCollapsedInDialogsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] communitiesToggleCommunityCollapsedInDialogsRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:communities:toggle-participant-banned-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.communitiesToggleParticipantBannedRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] communitiesToggleParticipantBannedRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:communities:toggle-peer-link-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.communitiesTogglePeerLinkRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] communitiesTogglePeerLinkRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:communities:toggle-peer-link-request-approval-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.communitiesTogglePeerLinkRequestApprovalRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] communitiesTogglePeerLinkRequestApprovalRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:ephemeral:send-message-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.ephemeralSendMessageRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] ephemeralSendMessageRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:ephemeral:delete-message-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.ephemeralDeleteMessageRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] ephemeralDeleteMessageRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:ephemeral:report-message-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.ephemeralReportMessageRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] ephemeralReportMessageRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:ephemeral:get-callback-answer-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.ephemeralGetCallbackAnswerRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] ephemeralGetCallbackAnswerRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:ephemeral:edit-message-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.ephemeralEditMessageRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] ephemeralEditMessageRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:ephemeral:delete-welcome-message-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.ephemeralDeleteWelcomeMessageRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] ephemeralDeleteWelcomeMessageRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:ephemeral:delete-all-welcome-messages-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.ephemeralDeleteAllWelcomeMessagesRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] ephemeralDeleteAllWelcomeMessagesRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:ephemeral:get-welcome-messages-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.ephemeralGetWelcomeMessagesRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] ephemeralGetWelcomeMessagesRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:toncenter:perform-api-request-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.toncenterPerformApiRequestRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] toncenterPerformApiRequestRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:toncenter:get-streaming-url-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.toncenterGetStreamingUrlRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] toncenterGetStreamingUrlRaw error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:wallet:disable-backup-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.walletDisableBackupRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] walletDisableBackupRaw error:', err)
      throw err
    }
  })
}
