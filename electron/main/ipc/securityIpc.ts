import { app, session } from 'electron'
import { Logger } from '../../telegram/logger'
import { mainContext } from '../context'
import { registerUniqueIpcHandle } from '../ipcRegistry'
import { DohResolver } from '../../telegram/dohResolver'
import { IntegrityGuard } from '../../integrityGuard'
import { passcodeGuard } from '../../passcodeGuard'
import { IpcSecurityFilter } from '../../ipcSecurityFilter'
import { privacyProtectionGuard } from '../../privacyProtectionGuard'
import { accountVaultManager } from '../../telegram/accountVaultManager'

export function registerSecurityIpc(): void {
  registerUniqueIpcHandle('telegram:security-get-notify-settings', async (_event, { accountId, peerId }) => {
    try {
      return await mainContext.accountManager.securityGetNotifySettings(accountId, peerId)
    } catch (err: any) {
      Logger.warn(`[IPC] securityGetNotifySettings error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:security-update-notify-settings', async (_event, { accountId, peerId, settings }) => {
    try {
      return await mainContext.accountManager.securityUpdateNotifySettings(accountId, peerId, settings)
    } catch (err: any) {
      Logger.warn(`[IPC] securityUpdateNotifySettings error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:security-reset-notify-settings', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.securityResetNotifySettings(accountId)
    } catch (err: any) {
      Logger.warn(`[IPC] securityResetNotifySettings error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:security-get-authorizations', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.securityGetAuthorizations(accountId)
    } catch (err: any) {
      Logger.warn(`[IPC] securityGetAuthorizations error:`, err)
      return []
    }
  })

  registerUniqueIpcHandle('telegram:security-reset-authorizations', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.securityResetAuthorizations(accountId)
    } catch (err: any) {
      Logger.warn(`[IPC] securityResetAuthorizations error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:security-get-password', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.securityGetPassword(accountId)
    } catch (err: any) {
      Logger.warn(`[IPC] securityGetPassword error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:security-get-privacy', async (_event, { accountId, key }) => {
    try {
      return await mainContext.accountManager.securityGetPrivacy(accountId, key)
    } catch (err: any) {
      Logger.warn(`[IPC] securityGetPrivacy error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:security-set-privacy', async (_event, { accountId, key, rules }) => {
    try {
      return await mainContext.accountManager.securitySetPrivacy(accountId, key, rules)
    } catch (err: any) {
      Logger.warn(`[IPC] securitySetPrivacy error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:security-get-wallpapers', async (_event, { accountId, hash }) => {
    try {
      return await mainContext.accountManager.securityGetWallpapers(accountId, hash)
    } catch (err: any) {
      Logger.warn(`[IPC] securityGetWallpapers error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:security-update-personal-channel', async (_event, { accountId, channelId }) => {
    try {
      return await mainContext.accountManager.securityUpdatePersonalChannel(accountId, channelId)
    } catch (err: any) {
      Logger.warn(`[IPC] securityUpdatePersonalChannel error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:security-update-color', async (_event, { accountId, color, backgroundEmojiId, forProfile }) => {
    try {
      return await mainContext.accountManager.securityUpdateColor(accountId, color, backgroundEmojiId, forProfile)
    } catch (err: any) {
      Logger.warn(`[IPC] securityUpdateColor error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:get-active-sessions', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.getActiveSessions(accountId)
    } catch (err: any) {
      Logger.warn(`[IPC] getActiveSessions error:`, err)
      return []
    }
  })

  registerUniqueIpcHandle('telegram:terminate-session', async (_event, { accountId, hash }) => {
    try {
      return await mainContext.accountManager.terminateSession(accountId, hash)
    } catch (err: any) {
      Logger.warn(`[IPC] terminateSession error:`, err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:get-privacy-settings', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.getPrivacySettings(accountId)
    } catch (err: any) {
      Logger.warn(`[IPC] getPrivacySettings error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:get-shield-audit-stats', async (_event, { accountId, chatId }: { accountId: string; chatId?: string }) => {
    try {
      return mainContext.sessionStore.getAuditStats(accountId, chatId)
    } catch (err: any) {
      Logger.warn('[IPC] get-shield-audit-stats error:', err)
      return { totalDeleted: 0, totalEdits: 0, totalChats: 0, diskSizeBytes: 0 }
    }
  })

  registerUniqueIpcHandle('telegram:purge-chat-deleted-messages', async (_event, { accountId, chatId }: { accountId: string; chatId: string }) => {
    try {
      return mainContext.sessionStore.purgeChatDeletedMessages(accountId, chatId)
    } catch (err: any) {
      Logger.error('[IPC] purge-chat-deleted-messages error:', err)
      return { purgedCount: 0 }
    }
  })

  registerUniqueIpcHandle('telegram:purge-single-audit-message', async (_event, { accountId, chatId, messageId }: { accountId: string; chatId: string; messageId: number }) => {
    try {
      return mainContext.sessionStore.purgeSingleAuditMessage(accountId, chatId, messageId)
    } catch (err: any) {
      Logger.error('[IPC] purge-single-audit-message error:', err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:purge-all-shield-vault', async (_event, { accountId }: { accountId: string }) => {
    try {
      return mainContext.sessionStore.purgeAllShieldVault(accountId)
    } catch (err: any) {
      Logger.error('[IPC] purge-all-shield-vault error:', err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:get-shield-vault-summary', async (_event, { accountId }: { accountId: string }) => {
    try {
      return mainContext.sessionStore.getShieldVaultSummary(accountId)
    } catch (err: any) {
      Logger.error('[IPC] get-shield-vault-summary error:', err)
      return { totalDeletedCount: 0, totalEditedCount: 0, estimatedDiskBytes: 0, estimatedRamBytes: 0, chats: [] }
    }
  })

  registerUniqueIpcHandle('telegram:resolve-doh', async (_event, payload: { hostname: string; recordType?: 'A' | 'AAAA' }) => {
    try {
      if (typeof payload?.hostname === 'string') {
        return await DohResolver.resolve(payload.hostname, payload.recordType || 'A')
      }
      return []
    } catch (err: any) {
      Logger.warn('[IPC] resolve-doh error:', err)
      return []
    }
  })

  registerUniqueIpcHandle('system:get-integrity-report', async () => {
    return IntegrityGuard.detectTamperedEnvironment(app.isPackaged)
  })

  registerUniqueIpcHandle('passcode:get-status', async () => {
    return passcodeGuard.getStatus()
  })

  registerUniqueIpcHandle(
    'passcode:set',
    IpcSecurityFilter.wrapHandler('passcode:set', async (_event, payload: { newPasscode: string; currentPasscode?: string }) => {
      return passcodeGuard.setPasscode(payload.newPasscode, payload.currentPasscode)
    })
  )

  registerUniqueIpcHandle(
    'passcode:remove',
    IpcSecurityFilter.wrapHandler('passcode:remove', async (_event, payload: { currentPasscode: string }) => {
      return passcodeGuard.removePasscode(payload.currentPasscode)
    })
  )

  registerUniqueIpcHandle(
    'passcode:unlock',
    IpcSecurityFilter.wrapHandler('passcode:unlock', async (_event, payload: { passcode: string }) => {
      const res = passcodeGuard.unlock(payload.passcode)
      if (res.success) {
        privacyProtectionGuard.setProtection('passcode_lock', false)
      }
      return res
    })
  )

  registerUniqueIpcHandle('passcode:lock', async () => {
    passcodeGuard.lockSession()
    privacyProtectionGuard.setProtection('passcode_lock', true)
    return true
  })

  registerUniqueIpcHandle('passcode:set-autolock-minutes', async (_event, payload: { minutes: number }) => {
    return passcodeGuard.setAutoLockMinutes(payload.minutes)
  })

  registerUniqueIpcHandle(
    'privacy:set-content-protection',
    IpcSecurityFilter.wrapHandler('privacy:set-content-protection', async (_event, payload: { reason: string; enable: boolean }) => {
      return privacyProtectionGuard.setProtection(payload.reason, payload.enable)
    })
  )

  registerUniqueIpcHandle('privacy:get-content-protection-status', async () => {
    return privacyProtectionGuard.getStatus()
  })

  registerUniqueIpcHandle('system:get-ipc-security-telemetry', async () => {
    return IpcSecurityFilter.getTelemetry()
  })

  registerUniqueIpcHandle('system:get-account-vault-telemetry', async () => {
    return accountVaultManager.getTelemetry()
  })
}
