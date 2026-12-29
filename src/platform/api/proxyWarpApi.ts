import { ipcContract } from './ipcContract'
import type {
  ProxyConfig,
  AppConfig,
  AccountInfo,
  AutoHarvestStatus,
  ProxyHealthReport,
  WarpStatus,
} from '../../types/telegramTypes'

export const proxyWarpApi = {
  setAccountProxy: (accountId: string, proxy?: ProxyConfig): Promise<AccountInfo> =>
    ipcContract.invoke('telegram:set-account-proxy', { accountId, proxy }),
  testProxyPing: (proxy: ProxyConfig): Promise<number> =>
    ipcContract.invoke('telegram:test-proxy-ping', { proxy }),
  startAutoHarvest: (intervalMs?: number): Promise<AutoHarvestStatus> =>
    ipcContract.invoke('proxy:start-auto-harvest', { intervalMs }),
  stopAutoHarvest: (): Promise<AutoHarvestStatus> =>
    ipcContract.invoke('proxy:stop-auto-harvest'),
  harvestNow: (channels?: string[]): Promise<ProxyConfig[]> =>
    ipcContract.invoke('proxy:harvest-now', { channels }),
  getHarvestedProxies: (): Promise<ProxyConfig[]> =>
    ipcContract.invoke('proxy:get-harvested-proxies'),
  getDistinctProxy: (accountId: string): Promise<ProxyConfig | null> =>
    ipcContract.invoke('proxy:get-distinct-proxy', { accountId }),
  distributeProxiesToAccounts: (accountIds?: string[]): Promise<AccountInfo[]> =>
    ipcContract.invoke('proxy:distribute-to-accounts', { accountIds }),
  getHarvestStatus: (): Promise<AutoHarvestStatus> =>
    ipcContract.invoke('proxy:get-harvest-status'),
  getProxyHealthReport: (): Promise<ProxyHealthReport> =>
    ipcContract.invoke('proxy:get-detailed-health'),
  toggleWarp: (enabled?: boolean, accountId?: string): Promise<WarpStatus> =>
    ipcContract.invoke('proxy:toggle-warp', { enabled, accountId }),
  getWarpStatus: (accountId?: string): Promise<WarpStatus> =>
    ipcContract.invoke('proxy:get-warp-status', { accountId }),
  benchmarkProxies: (proxies?: ProxyConfig[]): Promise<Array<ProxyConfig & { pingMs: number }>> =>
    ipcContract.invoke('proxy:benchmark-proxies', { proxies }),
  rotateAccountProxy: (accountId: string): Promise<ProxyConfig | null> =>
    ipcContract.invoke('proxy:rotate-account-proxy', { accountId }),
  parseProxyUrl: (url: string): Promise<ProxyConfig | null> =>
    ipcContract.invoke('proxy:parse-url', { url }),
  toShareableProxyUrl: (proxy: ProxyConfig): Promise<string> =>
    ipcContract.invoke('proxy:to-shareable-url', { proxy }),
  getConfig: (): Promise<AppConfig> => ipcContract.invoke('telegram:get-config'),
  updateConfig: (partial: Partial<AppConfig>): Promise<AppConfig> =>
    ipcContract.invoke('telegram:update-config', { partial }),
  reconnectAllAccounts: (): Promise<{ ok: boolean }> =>
    ipcContract.invoke('telegram:reconnect-all-accounts'),
}
