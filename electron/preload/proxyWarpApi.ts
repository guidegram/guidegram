import { ipcRenderer } from 'electron'
import type {
  ProxyConfig,
  AppConfig,
  AccountInfo,
  AutoHarvestStatus,
  ProxyHealthReport,
  WarpStatus,
} from '../telegram/types'

export const proxyWarpApi = {
  setAccountProxy: (accountId: string, proxy?: ProxyConfig): Promise<AccountInfo> =>
    ipcRenderer.invoke('telegram:set-account-proxy', { accountId, proxy }),
  testProxyPing: (proxy: ProxyConfig) =>
    ipcRenderer.invoke('telegram:test-proxy-ping', { proxy }),
  startAutoHarvest: (intervalMs?: number): Promise<AutoHarvestStatus> =>
    ipcRenderer.invoke('proxy:start-auto-harvest', { intervalMs }),
  stopAutoHarvest: (): Promise<AutoHarvestStatus> =>
    ipcRenderer.invoke('proxy:stop-auto-harvest'),
  harvestNow: (channels?: string[]): Promise<ProxyConfig[]> =>
    ipcRenderer.invoke('proxy:harvest-now', { channels }),
  getHarvestedProxies: (): Promise<ProxyConfig[]> =>
    ipcRenderer.invoke('proxy:get-harvested-proxies'),
  getDistinctProxy: (accountId: string): Promise<ProxyConfig | null> =>
    ipcRenderer.invoke('proxy:get-distinct-proxy', { accountId }),
  distributeProxiesToAccounts: (accountIds?: string[]): Promise<AccountInfo[]> =>
    ipcRenderer.invoke('proxy:distribute-to-accounts', { accountIds }),
  getHarvestStatus: (): Promise<AutoHarvestStatus> =>
    ipcRenderer.invoke('proxy:get-harvest-status'),
  getProxyHealthReport: (): Promise<ProxyHealthReport> =>
    ipcRenderer.invoke('proxy:get-detailed-health'),
  toggleWarp: (enabled?: boolean, accountId?: string): Promise<WarpStatus> =>
    ipcRenderer.invoke('proxy:toggle-warp', { enabled, accountId }),
  getWarpStatus: (accountId?: string): Promise<WarpStatus> =>
    ipcRenderer.invoke('proxy:get-warp-status', { accountId }),
  benchmarkProxies: (proxies?: ProxyConfig[]): Promise<Array<ProxyConfig & { pingMs: number }>> =>
    ipcRenderer.invoke('proxy:benchmark-proxies', { proxies }),
  rotateAccountProxy: (accountId: string): Promise<ProxyConfig | null> =>
    ipcRenderer.invoke('proxy:rotate-account-proxy', { accountId }),
  parseProxyUrl: (url: string): Promise<ProxyConfig | null> =>
    ipcRenderer.invoke('proxy:parse-url', { url }),
  toShareableProxyUrl: (proxy: ProxyConfig): Promise<string> =>
    ipcRenderer.invoke('proxy:to-shareable-url', { proxy }),
  getConfig: () => ipcRenderer.invoke('telegram:get-config'),
  updateConfig: (partial: Partial<AppConfig>) =>
    ipcRenderer.invoke('telegram:update-config', { partial }),
  reconnectAllAccounts: (): Promise<{ ok: boolean }> =>
    ipcRenderer.invoke('telegram:reconnect-all-accounts'),
}
