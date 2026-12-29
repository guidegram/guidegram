import { ipcContract } from './ipcContract'
import type {
  ShieldAuditStats,
} from '../../types/telegramTypes'

export const securityApi = {
  resolveDoh: (
    hostname: string,
    recordType?: 'A' | 'AAAA'
  ): Promise<string[]> =>
    ipcContract.invoke('telegram:resolve-doh', { hostname, recordType }),
  getIntegrityReport: (): Promise<{
    isTampered: boolean
    reasons: string[]
    inspectedFlags: string[]
    detectedEnvThreats: string[]
    timestamp: number
  }> => ipcContract.invoke('system:get-integrity-report'),
  securityGetNotifySettings: (accountId: string, peerId?: string): Promise<Record<string, unknown>> =>
    ipcContract.invoke('telegram:security-get-notify-settings', { accountId, peerId }),
  securityUpdateNotifySettings: (accountId: string, peerId: string, settings: Record<string, unknown>): Promise<boolean> =>
    ipcContract.invoke('telegram:security-update-notify-settings', { accountId, peerId, settings }),
  securityResetNotifySettings: (accountId: string): Promise<boolean> =>
    ipcContract.invoke('telegram:security-reset-notify-settings', { accountId }),
  securityGetAuthorizations: (accountId: string): Promise<Array<Record<string, unknown>>> =>
    ipcContract.invoke('telegram:security-get-authorizations', { accountId }),
  securityResetAuthorizations: (accountId: string): Promise<boolean> =>
    ipcContract.invoke('telegram:security-reset-authorizations', { accountId }),
  securityGetPassword: (accountId: string): Promise<Record<string, unknown>> =>
    ipcContract.invoke('telegram:security-get-password', { accountId }),
  securityGetPrivacy: (accountId: string, key: Record<string, unknown> | string): Promise<Record<string, unknown>> =>
    ipcContract.invoke('telegram:security-get-privacy', { accountId, key }),
  securitySetPrivacy: (accountId: string, key: Record<string, unknown> | string, rules: Array<Record<string, unknown>>): Promise<Record<string, unknown>> =>
    ipcContract.invoke('telegram:security-set-privacy', { accountId, key, rules }),
  securityGetWallpapers: (accountId: string, hash = 0n): Promise<Record<string, unknown>> =>
    ipcContract.invoke('telegram:security-get-wallpapers', { accountId, hash }),
  securityUpdatePersonalChannel: (accountId: string, channelId: string): Promise<boolean> =>
    ipcContract.invoke('telegram:security-update-personal-channel', { accountId, channelId }),
  securityUpdateColor: (accountId: string, color?: number, backgroundEmojiId?: bigint, forProfile = false): Promise<boolean> =>
    ipcContract.invoke('telegram:security-update-color', { accountId, color, backgroundEmojiId, forProfile }),
  getShieldAuditStats: (accountId: string, chatId?: string): Promise<ShieldAuditStats> =>
    ipcContract.invoke('telegram:get-shield-audit-stats', { accountId, chatId }),
  purgeChatDeletedMessages: (accountId: string, chatId: string): Promise<{ purgedCount: number }> =>
    ipcContract.invoke('telegram:purge-chat-deleted-messages', { accountId, chatId }),
  purgeSingleAuditMessage: (accountId: string, chatId: string, messageId: number): Promise<boolean> =>
    ipcContract.invoke('telegram:purge-single-audit-message', { accountId, chatId, messageId }),
  purgeAllShieldVault: (accountId: string): Promise<boolean> =>
    ipcContract.invoke('telegram:purge-all-shield-vault', { accountId }),
  getShieldVaultSummary: (accountId: string): Promise<{
    totalDeletedCount: number
    totalEditedCount: number
    estimatedDiskBytes: number
    estimatedRamBytes: number
    chats: Array<{
      chatId: string
      deletedCount: number
      editedCount: number
      estimatedBytes: number
      deletedMessages: Array<{
        id: number
        text: string
        date: number
        deletedAt?: number
        senderName?: string
        mediaType?: string
      }>
    }>
  }> => ipcContract.invoke('telegram:get-shield-vault-summary', { accountId }),
  getIpcSecurityTelemetry: (): Promise<Record<string, unknown>> =>
    ipcContract.invoke('system:get-ipc-security-telemetry'),
  getAccountVaultTelemetry: (): Promise<Record<string, unknown>> =>
    ipcContract.invoke('system:get-account-vault-telemetry'),
  passcode: {
    getStatus: (): Promise<{
      isPasscodeSet: boolean
      isLocked: boolean
      autoLockMinutes: number
      failedAttempts: number
      isRateLimited: boolean
      rateLimitedUntilMs: number | null
    }> => ipcContract.invoke('passcode:get-status'),
    setPasscode: (
      newPasscode: string,
      currentPasscode?: string
    ): Promise<{ success: boolean; error?: string }> =>
      ipcContract.invoke('passcode:set', { newPasscode, currentPasscode }),
    removePasscode: (currentPasscode: string): Promise<{ success: boolean; error?: string }> =>
      ipcContract.invoke('passcode:remove', { currentPasscode }),
    unlock: (
      passcode: string
    ): Promise<{
      success: boolean
      error?: string
      remainingAttempts?: number
      lockedUntil?: number
    }> => ipcContract.invoke('passcode:unlock', { passcode }),
    lock: (): Promise<boolean> => ipcContract.invoke('passcode:lock'),
    setAutoLockMinutes: (minutes: number): Promise<{ success: boolean; error?: string }> =>
      ipcContract.invoke('passcode:set-autolock-minutes', { minutes }),
  },
  privacy: {
    setContentProtection: (reason: string, enable: boolean): Promise<boolean> =>
      ipcContract.invoke('privacy:set-content-protection', { reason, enable }),
    getContentProtectionStatus: (): Promise<{
      isProtected: boolean
      activeReasons: string[]
      platformSupported: boolean
    }> => ipcContract.invoke('privacy:get-content-protection-status'),
  },
}
