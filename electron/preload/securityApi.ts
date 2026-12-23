import { ipcRenderer } from 'electron'
import type {
  ShieldAuditStats,
} from '../telegram/types'

export const securityApi = {
  resolveDoh: (
    hostname: string,
    recordType?: 'A' | 'AAAA'
  ): Promise<string[]> =>
    ipcRenderer.invoke('telegram:resolve-doh', { hostname, recordType }),
  getIntegrityReport: (): Promise<{
    isTampered: boolean
    reasons: string[]
    inspectedFlags: string[]
    detectedEnvThreats: string[]
    timestamp: number
  }> => ipcRenderer.invoke('system:get-integrity-report'),
  securityGetNotifySettings: (accountId: string, peerId?: string): Promise<Record<string, unknown>> =>
    ipcRenderer.invoke('telegram:security-get-notify-settings', { accountId, peerId }),
  securityUpdateNotifySettings: (accountId: string, peerId: string, settings: Record<string, unknown>): Promise<boolean> =>
    ipcRenderer.invoke('telegram:security-update-notify-settings', { accountId, peerId, settings }),
  securityResetNotifySettings: (accountId: string): Promise<boolean> =>
    ipcRenderer.invoke('telegram:security-reset-notify-settings', { accountId }),
  securityGetAuthorizations: (accountId: string): Promise<Array<Record<string, unknown>>> =>
    ipcRenderer.invoke('telegram:security-get-authorizations', { accountId }),
  securityResetAuthorizations: (accountId: string): Promise<boolean> =>
    ipcRenderer.invoke('telegram:security-reset-authorizations', { accountId }),
  securityGetPassword: (accountId: string): Promise<Record<string, unknown>> =>
    ipcRenderer.invoke('telegram:security-get-password', { accountId }),
  securityGetPrivacy: (accountId: string, key: Record<string, unknown> | string): Promise<Record<string, unknown>> =>
    ipcRenderer.invoke('telegram:security-get-privacy', { accountId, key }),
  securitySetPrivacy: (accountId: string, key: Record<string, unknown> | string, rules: Array<Record<string, unknown>>): Promise<Record<string, unknown>> =>
    ipcRenderer.invoke('telegram:security-set-privacy', { accountId, key, rules }),
  securityGetWallpapers: (accountId: string, hash = 0n): Promise<Record<string, unknown>> =>
    ipcRenderer.invoke('telegram:security-get-wallpapers', { accountId, hash }),
  securityUpdatePersonalChannel: (accountId: string, channelId: string): Promise<boolean> =>
    ipcRenderer.invoke('telegram:security-update-personal-channel', { accountId, channelId }),
  securityUpdateColor: (accountId: string, color?: number, backgroundEmojiId?: bigint, forProfile = false): Promise<boolean> =>
    ipcRenderer.invoke('telegram:security-update-color', { accountId, color, backgroundEmojiId, forProfile }),
  getShieldAuditStats: (accountId: string, chatId?: string): Promise<ShieldAuditStats> =>
    ipcRenderer.invoke('telegram:get-shield-audit-stats', { accountId, chatId }),
  purgeChatDeletedMessages: (accountId: string, chatId: string): Promise<{ purgedCount: number }> =>
    ipcRenderer.invoke('telegram:purge-chat-deleted-messages', { accountId, chatId }),
  purgeSingleAuditMessage: (accountId: string, chatId: string, messageId: number): Promise<boolean> =>
    ipcRenderer.invoke('telegram:purge-single-audit-message', { accountId, chatId, messageId }),
  purgeAllShieldVault: (accountId: string): Promise<boolean> =>
    ipcRenderer.invoke('telegram:purge-all-shield-vault', { accountId }),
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
  }> => ipcRenderer.invoke('telegram:get-shield-vault-summary', { accountId }),
  getIpcSecurityTelemetry: (): Promise<Record<string, unknown>> =>
    ipcRenderer.invoke('system:get-ipc-security-telemetry'),
  getAccountVaultTelemetry: (): Promise<Record<string, unknown>> =>
    ipcRenderer.invoke('system:get-account-vault-telemetry'),
  passcode: {
    getStatus: (): Promise<{
      isPasscodeSet: boolean
      isLocked: boolean
      autoLockMinutes: number
      failedAttempts: number
      isRateLimited: boolean
      rateLimitedUntilMs: number | null
    }> => ipcRenderer.invoke('passcode:get-status'),
    setPasscode: (
      newPasscode: string,
      currentPasscode?: string
    ): Promise<{ success: boolean; error?: string }> =>
      ipcRenderer.invoke('passcode:set', { newPasscode, currentPasscode }),
    removePasscode: (currentPasscode: string): Promise<{ success: boolean; error?: string }> =>
      ipcRenderer.invoke('passcode:remove', { currentPasscode }),
    unlock: (
      passcode: string
    ): Promise<{
      success: boolean
      error?: string
      remainingAttempts?: number
      lockedUntil?: number
    }> => ipcRenderer.invoke('passcode:unlock', { passcode }),
    lock: (): Promise<boolean> => ipcRenderer.invoke('passcode:lock'),
    setAutoLockMinutes: (minutes: number): Promise<{ success: boolean; error?: string }> =>
      ipcRenderer.invoke('passcode:set-autolock-minutes', { minutes }),
  },
  privacy: {
    setContentProtection: (reason: string, enable: boolean): Promise<boolean> =>
      ipcRenderer.invoke('privacy:set-content-protection', { reason, enable }),
    getContentProtectionStatus: (): Promise<{
      isProtected: boolean
      activeReasons: string[]
      platformSupported: boolean
    }> => ipcRenderer.invoke('privacy:get-content-protection-status'),
  },
}
