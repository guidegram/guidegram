import { ipcContract } from './ipcContract'
import type {
  ProxyConfig,
  QrTokenPayload,
  AccountInfo,
  PhoneAuthResult,
  PreparedExportResult,
  ExportedAccountPayload,
} from '../../types/telegramTypes'

export const authApi = {
  getAccounts: (): Promise<AccountInfo[]> => ipcContract.invoke('telegram:get-accounts'),
  refreshAccountProfile: (accountId: string): Promise<AccountInfo | null> =>
    ipcContract.invoke('telegram:refresh-account-profile', { accountId }),
  startPhoneAuth: (
    phone: string,
    proxy?: ProxyConfig
  ): Promise<{ phoneCodeHash?: string; sent?: boolean } | Record<string, unknown>> =>
    ipcContract.invoke('telegram:start-phone-auth', { phone, proxy }),
  completePhoneAuth: (phone: string, code: string, password?: string): Promise<PhoneAuthResult> =>
    ipcContract.invoke('telegram:complete-phone-auth', { phone, code, password }),
  loginBot: (token: string, proxy?: ProxyConfig): Promise<AccountInfo> =>
    ipcContract.invoke('telegram:login-bot', { token, proxy }),
  startQrAuth: (proxy?: ProxyConfig): Promise<QrTokenPayload> =>
    ipcContract.invoke('telegram:start-qr-auth', { proxy }),
  cancelQrAuth: (): Promise<void> =>
    ipcContract.invoke('telegram:cancel-qr-auth'),
  submitQrPassword: (password: string): Promise<AccountInfo> =>
    ipcContract.invoke('telegram:submit-qr-password', { password }),
  logoutAccount: (accountId: string): Promise<boolean> =>
    ipcContract.invoke('telegram:logout-account', { accountId }),
  reconnectAccount: (accountId: string): Promise<AccountInfo> =>
    ipcContract.invoke('telegram:reconnect-account', { accountId }),
  prepareAccountExport: (accountIds?: string[]): Promise<PreparedExportResult> =>
    ipcContract.invoke('telegram:prepare-account-export', { accountIds }),
  cancelAccountExport: (): Promise<boolean> =>
    ipcContract.invoke('telegram:cancel-account-export'),
  decryptAccountExport: (wirePacket: string, pin: string): Promise<ExportedAccountPayload[]> =>
    ipcContract.invoke('telegram:decrypt-account-export', { wirePacket, pin }),
  saveImportedAccounts: (
    accounts: Array<AccountInfo & { sessionString?: string }>
  ): Promise<AccountInfo[]> =>
    ipcContract.invoke('telegram:save-imported-accounts', accounts),
}
