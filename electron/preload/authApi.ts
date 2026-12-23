import { ipcRenderer } from 'electron'
import type {
  ProxyConfig,
  QrTokenPayload,
  AccountInfo,
  PhoneAuthResult,
  PreparedExportResult,
  ExportedAccountPayload,
} from '../telegram/types'

export const authApi = {
  getAccounts: (): Promise<AccountInfo[]> => ipcRenderer.invoke('telegram:get-accounts'),
  refreshAccountProfile: (accountId: string): Promise<AccountInfo | null> =>
    ipcRenderer.invoke('telegram:refresh-account-profile', { accountId }),
  startPhoneAuth: (phone: string, proxy?: ProxyConfig) =>
    ipcRenderer.invoke('telegram:start-phone-auth', { phone, proxy }),
  completePhoneAuth: (phone: string, code: string, password?: string): Promise<PhoneAuthResult> =>
    ipcRenderer.invoke('telegram:complete-phone-auth', { phone, code, password }),
  loginBot: (token: string, proxy?: ProxyConfig): Promise<AccountInfo> =>
    ipcRenderer.invoke('telegram:login-bot', { token, proxy }),
  startQrAuth: (proxy?: ProxyConfig): Promise<QrTokenPayload> =>
    ipcRenderer.invoke('telegram:start-qr-auth', { proxy }),
  cancelQrAuth: (): Promise<void> =>
    ipcRenderer.invoke('telegram:cancel-qr-auth'),
  submitQrPassword: (password: string): Promise<AccountInfo> =>
    ipcRenderer.invoke('telegram:submit-qr-password', { password }),
  logoutAccount: (accountId: string) =>
    ipcRenderer.invoke('telegram:logout-account', { accountId }),
  reconnectAccount: (accountId: string): Promise<AccountInfo> =>
    ipcRenderer.invoke('telegram:reconnect-account', { accountId }),
  prepareAccountExport: (accountIds?: string[]): Promise<PreparedExportResult> =>
    ipcRenderer.invoke('telegram:prepare-account-export', { accountIds }),
  cancelAccountExport: (): Promise<boolean> =>
    ipcRenderer.invoke('telegram:cancel-account-export'),
  decryptAccountExport: (wirePacket: string, pin: string): Promise<ExportedAccountPayload[]> =>
    ipcRenderer.invoke('telegram:decrypt-account-export', { wirePacket, pin }),
}
