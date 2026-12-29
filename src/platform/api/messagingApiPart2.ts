import { ipcContract } from './ipcContract'
import type { MtprotoDynamicResult } from './ipcTypes'

export const messagingApiPart2 = {
  sendCallSignalingData: (
    accountId: string,
    callId: string,
    accessHash: string,
    dataHex: string
  ): Promise<boolean> =>
    ipcContract.invoke('telegram:send-call-signaling-data', {
      accountId,
      callId,
      accessHash,
      dataHex,
    }),
  inviteToGroupCall: (
    accountId: string,
    callId: string,
    accessHash: string,
    userIds: string[]
  ): Promise<boolean> =>
    ipcContract.invoke('telegram:invite-to-group-call', { accountId, callId, accessHash, userIds }),
  discardGroupCall: (accountId: string, callId: string, accessHash: string): Promise<boolean> =>
    ipcContract.invoke('telegram:discard-group-call', { accountId, callId, accessHash }),
  exportGroupCallInvite: (
    accountId: string,
    callId: string,
    accessHash: string,
    canSelfUnmute?: boolean
  ): Promise<string | null> =>
    ipcContract.invoke('telegram:export-group-call-invite', {
      accountId,
      callId,
      accessHash,
      canSelfUnmute,
    }),
  getDhConfig: (accountId: string, version = 0, randomLength = 256): Promise<Record<string, unknown>> =>
    ipcContract.invoke('telegram:get-dh-config', { accountId, version, randomLength }),
  requestEncryption: (accountId: string, userId: string, gAHex?: string): Promise<Record<string, unknown>> =>
    ipcContract.invoke('telegram:request-encryption', { accountId, userId, gAHex }),
  acceptEncryption: (
    accountId: string,
    chatId: number,
    accessHash: string,
    gBHex?: string,
    keyFingerprint?: string
  ): Promise<Record<string, unknown>> =>
    ipcContract.invoke('telegram:accept-encryption', {
      accountId,
      chatId,
      accessHash,
      gBHex,
      keyFingerprint,
    }),
  discardEncryption: (accountId: string, chatId: number, deleteHistory = true): Promise<boolean> =>
    ipcContract.invoke('telegram:discard-encryption', { accountId, chatId, deleteHistory }),
  setEncryptedTyping: (
    accountId: string,
    chatId: number,
    accessHash: string,
    typing = true
  ): Promise<boolean> =>
    ipcContract.invoke('telegram:set-encrypted-typing', { accountId, chatId, accessHash, typing }),
  generateSecretChatDh: (
    primeHex?: string,
    g?: number
  ): Promise<{ privateKeyHex: string; publicKeyHex: string }> =>
    ipcContract.invoke('telegram:generate-secret-chat-dh', { primeHex, g }),
  computeSecretChatAuth: (
    privateKeyHex: string,
    peerPublicKeyHex: string,
    primeHex?: string,
    g?: number
  ): Promise<{
    authKeyHex: string
    fingerprint: string
    fingerprintHex: string
    visualFingerprint: {
      hexFormatted: string
      emojis: string[]
      identiconMatrix: boolean[][]
    }
  }> =>
    ipcContract.invoke('telegram:compute-secret-chat-auth', {
      privateKeyHex,
      peerPublicKeyHex,
      primeHex,
      g,
    }),
  readEncryptedHistory: (
    accountId: string,
    chatId: number,
    accessHash: string,
    maxDate?: number
  ): Promise<boolean> =>
    ipcContract.invoke('telegram:read-encrypted-history', {
      accountId,
      chatId,
      accessHash,
      maxDate,
    }),
  sendEncrypted: (
    accountId: string,
    chatId: number,
    accessHash: string,
    dataHex: string,
    silent = false
  ): Promise<Record<string, unknown>> =>
    ipcContract.invoke('telegram:send-encrypted', {
      accountId,
      chatId,
      accessHash,
      dataHex,
      silent,
    }),
  sendEncryptedService: (
    accountId: string,
    chatId: number,
    accessHash: string,
    dataHex: string
  ): Promise<Record<string, unknown>> =>
    ipcContract.invoke('telegram:send-encrypted-service', {
      accountId,
      chatId,
      accessHash,
      dataHex,
    }),
  sendEncryptedFile: (
    accountId: string,
    chatId: number,
    accessHash: string,
    dataHex: string,
    fileInput: {
      id: string | number
      accessHash: string | number
      size?: number
      dcId?: number
      keyFingerprint?: number
      _?: string
    },
    silent = false
  ): Promise<Record<string, unknown>> =>
    ipcContract.invoke('telegram:send-encrypted-file', {
      accountId,
      chatId,
      accessHash,
      dataHex,
      fileInput,
      silent,
    }),
  messagingGetHistory: (accountId: string, peerId: string, offsetId = 0, offsetDate = 0, addOffset = 0, limit = 50, maxId = 0, minId = 0, hash = 0n): Promise<Record<string, unknown>> =>
    ipcContract.invoke('telegram:messaging-get-history', { accountId, peerId, offsetId, offsetDate, addOffset, limit, maxId, minId, hash }),
  messagingSearchGlobal: (accountId: string, q = '', filter: Record<string, unknown> = { _: 'inputMessagesFilterEmpty' }, minDate = 0, maxDate = 0, offsetRate = 0, offsetId = 0, limit = 50): Promise<Record<string, unknown>> =>
    ipcContract.invoke('telegram:messaging-search-global', { accountId, q, filter, minDate, maxDate, offsetRate, offsetId, limit }),
  messagingSendReaction: (accountId: string, peerId: string, msgId: number, reaction?: Record<string, unknown> | string, big = false, addToRecent = true): Promise<Record<string, unknown>> =>
    ipcContract.invoke('telegram:messaging-send-reaction', { accountId, peerId, msgId, reaction, big, addToRecent }),
  messagingStoriesGetPeerStories: (accountId: string, peerId: string): Promise<Record<string, unknown>> =>
    ipcContract.invoke('telegram:messaging-stories-get-peer-stories', { accountId, peerId }),
  messagingStoriesSendStory: (accountId: string, peerId: string, media: Record<string, unknown>, privacyRules: Array<Record<string, unknown>> = [{ _: 'inputPrivacyValueAllowAll' }], caption = ''): Promise<Record<string, unknown>> =>
    ipcContract.invoke('telegram:messaging-stories-send-story', { accountId, peerId, media, privacyRules, caption }),
  getOfflineStats: (): Promise<MtprotoDynamicResult> => ipcContract.invoke('telegram:get-offline-stats'),
  getDeadLetters: (): Promise<Array<MtprotoDynamicResult>> => ipcContract.invoke('telegram:get-dead-letters'),
  retryDeadLetter: (id: string): Promise<MtprotoDynamicResult> => ipcContract.invoke('telegram:retry-dead-letter', { id }),
  purgeDeadLetters: (): Promise<MtprotoDynamicResult> => ipcContract.invoke('telegram:purge-dead-letters'),
}
