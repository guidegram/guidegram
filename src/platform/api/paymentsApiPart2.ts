import { ipcContract } from './ipcContract'

export interface LocalTonWalletSummary {
  initialized: boolean
  version: 'v4r2' | 'v3r2' | string
  derivationMode: 'ton' | 'bip39' | string
  workchain: number
  subwalletId: number
  publicKeyHex: string
  address: string
  nonBounceableAddress: string
  rawAddress: string
  custody: string
  createdAt: number
  updatedAt: number
}

export interface LocalTonAddressInfo {
  raw: string
  bounceable: string
  nonBounceable: string
  testnetBounceable: string
  workchain: number
  parsedBounceable: boolean
  parsedTestnet: boolean
}

export interface LocalTonMnemonicExport {
  accountId: string
  address: string
  version: string
  mnemonic: string
}

export interface SignedTonTransferBoc {
  version: string
  fromAddress: string
  toAddress: string
  amountNano: number
  seqno: number
  validUntil: number
  sendMode: number
  bounce: boolean
  bocBase64: string
  bocHex: string
  msgHashHex: string
  signingHashHex: string
  signatureHex: string
  signerPubkeyHex: string
  verified: boolean
}

export interface WebRtcIceServer {
  urls: string[]
  username?: string
  credential?: string
}

export interface WebRtcIceConfigResponse {
  iceServers: WebRtcIceServer[]
  rawConfig: Record<string, unknown>
  transport: string
  externalBlockNote: string
}

export interface WebRtcGroupJoinPayload {
  sdpOffer?: string
  iceUfrag?: string
  icePwd?: string
  ssrc?: number
  audioOnly?: boolean
  muted?: boolean
  videoStopped?: boolean
  inviteHash?: string
  publicKeyHex?: string
  blockHex?: string
}

export interface WebRtcGroupJoinResult {
  joined: boolean
  callId: string
  transport: string
  muted: boolean
  videoStopped: boolean
  params: Record<string, unknown>
  updatesCount: number
}

export interface WebRtcSignalSendResult {
  ok: boolean
  mode: 'p2p' | 'conference' | string
  bytesSent: number
}

export interface ConferenceE2EFingerprint {
  callId: string
  epoch: number
  participantCount: number
  fingerprint: number
  fingerprintHex: string
  visualFingerprint: {
    hexFormatted: string
    emojis: string[]
    identiconMatrix: boolean[][]
  }
  engine: string
  externalBlockNote: string
}

export const paymentsApiPart2 = {
  createTonConnectSession: (accountId: string, dappClientId: string, manifestUrl: string): Promise<Record<string, unknown>> =>
    ipcContract.invoke('telegram:create-ton-connect-session', { accountId, dappClientId, manifestUrl }),
  closeTonConnectSession: (accountId: string, sessionId: string | number, bodyHex?: string): Promise<boolean> =>
    ipcContract.invoke('telegram:close-ton-connect-session', { accountId, sessionId, bodyHex }),
  paymentGetPaymentForm: (accountId: string, invoice: Record<string, unknown>, themeParams?: Record<string, unknown>): Promise<Record<string, unknown>> =>
    ipcContract.invoke('telegram:payment-get-payment-form', { accountId, invoice, themeParams }),
  paymentGetStarsStatus: (accountId: string, peerId?: string, ton = false): Promise<Record<string, unknown>> =>
    ipcContract.invoke('telegram:payment-get-stars-status', { accountId, peerId, ton }),
  paymentGetStarsTransactions: (accountId: string, peerId?: string, offset = '', limit = 50, options: Record<string, unknown> = {}): Promise<Record<string, unknown>> =>
    ipcContract.invoke('telegram:payment-get-stars-transactions', { accountId, peerId, offset, limit, options }),
  paymentGetStarsTopupOptions: (accountId: string): Promise<Array<Record<string, unknown>>> =>
    ipcContract.invoke('telegram:payment-get-stars-topup-options', { accountId }),
  paymentGetStarGifts: (accountId: string, hash = 0): Promise<Record<string, unknown>> =>
    ipcContract.invoke('telegram:payment-get-star-gifts', { accountId, hash }),
  paymentGetSavedStarGifts: (accountId: string, peerId: string, options: Record<string, unknown> = {}): Promise<Record<string, unknown>> =>
    ipcContract.invoke('telegram:payment-get-saved-star-gifts', { accountId, peerId, options }),
  paymentGetStarsRevenueStats: (accountId: string, peerId: string, dark = false, ton = false): Promise<Record<string, unknown>> =>
    ipcContract.invoke('telegram:payment-get-stars-revenue-stats', { accountId, peerId, dark, ton }),
  paymentGetConnectedStarRefBots: (accountId: string, peerId: string, offsetDate = 0, offsetLink = '', limit = 50): Promise<Record<string, unknown>> =>
    ipcContract.invoke('telegram:payment-get-connected-star-ref-bots', { accountId, peerId, offsetDate, offsetLink, limit }),
  paymentConnectStarRefBot: (accountId: string, peerId: string, botId: string): Promise<Record<string, unknown>> =>
    ipcContract.invoke('telegram:payment-connect-star-ref-bot', { accountId, peerId, botId }),
  paymentSendStarsForm: (accountId: string, formId: bigint, invoice: Record<string, unknown>): Promise<Record<string, unknown>> =>
    ipcContract.invoke('telegram:payment-send-stars-form', { accountId, formId, invoice }),

  // M9: Pure-Rust TON Wallet Engine (AES-256-GCM custody + Ed25519 BOC signing)
  walletLocalGetSummary: (accountId = 'default'): Promise<LocalTonWalletSummary> =>
    ipcContract.invoke('wallet:local-get-summary', { accountId }),
  walletLocalCreate: (
    accountId = 'default',
    wordCount: 12 | 24 = 24,
    version: 'v4r2' | 'v3r2' = 'v4r2',
    derivationMode: 'ton' | 'bip39' = 'ton',
    passphrase = ''
  ): Promise<LocalTonWalletSummary> =>
    ipcContract.invoke('wallet:local-create', {
      accountId,
      wordCount,
      version,
      derivationMode,
      passphrase,
    }),
  walletLocalImport: (
    accountId = 'default',
    mnemonic: string,
    version: 'v4r2' | 'v3r2' = 'v4r2',
    derivationMode: 'ton' | 'bip39' = 'ton',
    passphrase = ''
  ): Promise<LocalTonWalletSummary> =>
    ipcContract.invoke('wallet:local-import', {
      accountId,
      mnemonic,
      version,
      derivationMode,
      passphrase,
    }),
  walletLocalExportMnemonic: (
    accountId = 'default',
    confirmExport = false
  ): Promise<LocalTonMnemonicExport> =>
    ipcContract.invoke('wallet:local-export-mnemonic', { accountId, confirmExport }),
  walletLocalDelete: (accountId = 'default'): Promise<{ deleted: boolean }> =>
    ipcContract.invoke('wallet:local-delete', { accountId }),
  walletLocalSignTransfer: (
    accountId = 'default',
    toAddress: string,
    amountNano: string | number,
    seqno = 0,
    validUntil?: number,
    comment?: string,
    bounce?: boolean,
    sendMode = 3
  ): Promise<SignedTonTransferBoc> =>
    ipcContract.invoke('wallet:local-sign-transfer', {
      accountId,
      toAddress,
      amountNano,
      seqno,
      validUntil,
      comment,
      bounce,
      sendMode,
    }),
  walletLocalVerifyAddress: (address: string): Promise<LocalTonAddressInfo> =>
    ipcContract.invoke('wallet:local-verify-address', { address }),

  // M9: WebRTC Calls Engine Signaling & Conference E2E Key Fingerprint
  callsWebrtcIceConfig: (accountId: string): Promise<WebRtcIceConfigResponse> =>
    ipcContract.invoke('calls:webrtc-ice-config', { accountId }),
  callsWebrtcJoinGroup: (
    accountId: string,
    callId: string,
    accessHash: string,
    payload: WebRtcGroupJoinPayload
  ): Promise<WebRtcGroupJoinResult> =>
    ipcContract.invoke('calls:webrtc-join-group', { accountId, callId, accessHash, payload }),
  callsWebrtcSendSignal: (
    accountId: string,
    callId: string,
    accessHash: string,
    mode: 'p2p' | 'conference',
    signalPayload: Record<string, unknown>
  ): Promise<WebRtcSignalSendResult> =>
    ipcContract.invoke('calls:webrtc-send-signal', {
      accountId,
      callId,
      accessHash,
      mode,
      signalPayload,
    }),
  callsGetE2EFingerprint: (
    callId: string,
    participantKeys: string[],
    epoch = 1,
    blockCommitmentHex?: string
  ): Promise<ConferenceE2EFingerprint> =>
    ipcContract.invoke('calls:e2e-fingerprint', {
      callId,
      participantKeys,
      epoch,
      blockCommitmentHex,
    }),
}
