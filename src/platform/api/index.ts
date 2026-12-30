import { windowApi } from './windowApi'
import { systemApi } from './systemApi'
import { authApi } from './authApi'
import { proxyWarpApi } from './proxyWarpApi'
import { dialogApi } from './dialogApi'
import { contactsApi } from './contactsApi'
import { messagingApiPart1 } from './messagingApiPart1'
import { messagingApiPart2 } from './messagingApiPart2'
import { channelsApi } from './channelsApi'
import { mediaApi } from './mediaApi'
import { securityApi } from './securityApi'
import { storageApi } from './storageApi'
import { botsApi } from './botsApi'
import { paymentsApiPart1 } from './paymentsApiPart1'
import { paymentsApiPart2 } from './paymentsApiPart2'
import { rawRpcApiPart1 } from './rawRpcApiPart1'
import { rawRpcApiPart2 } from './rawRpcApiPart2'
import { rawRpcApiPart3 } from './rawRpcApiPart3'
import { rawRpcApiPart4 } from './rawRpcApiPart4'
import { rawRpcApiPart5 } from './rawRpcApiPart5'
import { rawRpcApiPart6 } from './rawRpcApiPart6'
import { rawRpcApiPart7 } from './rawRpcApiPart7'
import { rawRpcApiPart8 } from './rawRpcApiPart8'
import { rawRpcApiPart9 } from './rawRpcApiPart9'
import { rawRpcApiPart10 } from './rawRpcApiPart10'
import { mcpApi } from './mcpApi'
import { agentApi } from './agentApi'

export const guidegramAPI = {
  ...windowApi,
  ...systemApi,
  ...authApi,
  ...proxyWarpApi,
  ...dialogApi,
  ...contactsApi,
  ...messagingApiPart1,
  ...messagingApiPart2,
  ...channelsApi,
  ...mediaApi,
  ...securityApi,
  ...storageApi,
  ...botsApi,
  ...paymentsApiPart1,
  ...paymentsApiPart2,
  ...rawRpcApiPart1,
  ...rawRpcApiPart2,
  ...rawRpcApiPart3,
  ...rawRpcApiPart4,
  ...rawRpcApiPart5,
  ...rawRpcApiPart6,
  ...rawRpcApiPart7,
  ...rawRpcApiPart8,
  ...rawRpcApiPart9,
  ...rawRpcApiPart10,
  ...mcpApi,
  ...agentApi,
}

export type GuidegramAPI = typeof guidegramAPI
export type {
  AsrModelPackStatus,
  WavFrameInfo,
  LocalAsrTranscriptionResult,
  AudioLidResult,
  VoiceTranscriptRecord,
  VoiceTranscriptHit,
} from './mediaApi'
export type {
  TextLidCandidate,
  TextLidResult,
  OfflineTranslateResult,
  SpellcheckIssue,
  SpellcheckResult,
  DictionaryInfo,
  DictionaryListResult,
  EncryptedBackupSummary,
  EncryptedBackupEntryMeta,
  EncryptedBackupManifest,
  EncryptedRestoreSummary,
} from './systemApi'
export type {
  LocalTonWalletSummary,
  LocalTonAddressInfo,
  LocalTonMnemonicExport,
  SignedTonTransferBoc,
  WebRtcIceServer,
  WebRtcIceConfigResponse,
  WebRtcGroupJoinPayload,
  WebRtcGroupJoinResult,
  WebRtcSignalSendResult,
  ConferenceE2EFingerprint,
} from './paymentsApiPart2'
