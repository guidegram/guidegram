import { Logger } from '../../telegram/logger'
import { mainContext } from '../context'
import { registerUniqueIpcHandle } from '../ipcRegistry'
import { AccountExportService } from '../../telegram/accountExportService'
import { validateIpcPayload, BotAuthSchema, PhoneAuthSchema, CompletePhoneAuthSchema, AccountIdSchema } from '../../ipcValidation'
import { globalIpcRateLimiter } from '../../rateLimiter'

export function registerAuthIpc(): void {
  registerUniqueIpcHandle('telegram:get-accounts', async () => {
    Logger.structured('INFO', 'ipc:telegram:get-accounts')
    return mainContext.accountManager.getAccounts()
  })

  registerUniqueIpcHandle('telegram:refresh-account-profile', async (_event, rawPayload: any) => {
    const { accountId } = validateIpcPayload(AccountIdSchema, rawPayload, 'telegram:refresh-account-profile')
    Logger.info(`[IPC] telegram:refresh-account-profile for ${accountId}`)
    try {
      return await mainContext.accountManager.syncAccountProfile(accountId, true)
    } catch (err: any) {
      Logger.warn(`[IPC] refresh-account-profile failed for ${accountId}:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:reconnect-account', async (_event, rawPayload: any) => {
    const { accountId } = validateIpcPayload(AccountIdSchema, rawPayload, 'telegram:reconnect-account')
    Logger.info(`[IPC] telegram:reconnect-account for ${accountId}`)
    try {
      return await mainContext.accountManager.reconnectAccount(accountId)
    } catch (err: any) {
      Logger.error(`[IPC] reconnectAccount failed for ${accountId}:`, err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:start-phone-auth', async (_event, rawPayload: any) => {
    globalIpcRateLimiter.checkOrThrow('start-phone-auth', 1, { capacity: 10, refillTokensPerSec: 1 })
    const { phone, proxy } = validateIpcPayload(PhoneAuthSchema, rawPayload, 'telegram:start-phone-auth')
    Logger.info(`[IPC] telegram:start-phone-auth for ${phone}`)
    try {
      return await mainContext.accountManager.startPhoneAuth(phone, proxy)
    } catch (err: any) {
      Logger.error(`[IPC] startPhoneAuth failed for ${phone}:`, err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:complete-phone-auth', async (_event, rawPayload: any) => {
    const { phone, code, password } = validateIpcPayload(CompletePhoneAuthSchema, rawPayload, 'telegram:complete-phone-auth')
    Logger.info(`[IPC] telegram:complete-phone-auth for ${phone}`)
    try {
      return await mainContext.accountManager.completePhoneAuth(phone, code, password)
    } catch (err: any) {
      Logger.error(`[IPC] completePhoneAuth failed for ${phone}:`, err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:login-bot', async (_event, rawPayload: any) => {
    globalIpcRateLimiter.checkOrThrow('login-bot', 1, { capacity: 15, refillTokensPerSec: 2 })
    const { token, proxy } = validateIpcPayload(BotAuthSchema, rawPayload, 'telegram:login-bot')
    Logger.info('[IPC] telegram:login-bot')
    try {
      return await mainContext.accountManager.startBotAuth(token, proxy)
    } catch (err: any) {
      Logger.error('[IPC] startBotAuth failed:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:start-qr-auth', async (_event, { proxy }) => {
    Logger.info('[IPC] telegram:start-qr-auth')
    try {
      return await mainContext.accountManager.startQrAuth(proxy)
    } catch (err: any) {
      if (err?.message?.includes('CANCEL') || err?.message?.includes('disconnect')) {
        Logger.info('[IPC] startQrAuth cancelled or disconnected, returning empty token payload.')
        return { url: '', qrDataUrl: '', expires: 0 }
      }
      Logger.error('[IPC] startQrAuth failed:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:cancel-qr-auth', async () => {
    Logger.info('[IPC] telegram:cancel-qr-auth')
    return mainContext.accountManager.cancelQrAuth()
  })

  registerUniqueIpcHandle('telegram:submit-qr-password', async (_event, { password }) => {
    Logger.info('[IPC] telegram:submit-qr-password')
    try {
      return await mainContext.accountManager.submitQrPassword(password)
    } catch (err: any) {
      Logger.error('[IPC] submitQrPassword failed:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:prepare-account-export', async (_event, { accountIds }: { accountIds?: string[] } = {}) => {
    Logger.info('[IPC] telegram:prepare-account-export')
    try {
      return mainContext.accountExportService.prepareExport(accountIds)
    } catch (err: any) {
      Logger.error('[IPC] prepareExport failed:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:cancel-account-export', async () => {
    Logger.info('[IPC] telegram:cancel-account-export')
    mainContext.accountExportService.cancelExport()
    return true
  })

  registerUniqueIpcHandle('telegram:decrypt-account-export', async (_event, { wirePacket, pin }: { wirePacket: string; pin: string }) => {
    Logger.info('[IPC] telegram:decrypt-account-export')
    try {
      return AccountExportService.decryptPayload(wirePacket, pin)
    } catch (err: any) {
      Logger.error('[IPC] decryptAccountExport failed:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:logout-account', async (_event, { accountId }) => {
    Logger.info(`[IPC] telegram:logout-account ${accountId}`)
    return mainContext.accountManager.logoutAccount(accountId)
  })
}
