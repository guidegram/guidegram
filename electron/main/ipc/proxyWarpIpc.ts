import { Logger } from '../../telegram/logger'
import { mainContext } from '../context'
import { registerUniqueIpcHandle } from '../ipcRegistry'
import { ProxyManager } from '../../telegram/proxyManager'
import type { ProxyConfig } from '../../telegram/types'
import { networkReconnectManager } from '../../telegram/reconnectManager'

export function registerProxyWarpIpc(): void {
  registerUniqueIpcHandle('telegram:test-proxy-ping', async (_event, payload: any) => {
    const proxy = payload?.proxy || payload
    return ProxyManager.testProxyPing(proxy)
  })

  registerUniqueIpcHandle('telegram:set-account-proxy', async (_event, payload: any) => {
    try {
      const accountId = payload?.accountId || (typeof payload === 'string' ? payload : '')
      const proxy = payload?.proxy
      return await mainContext.accountManager.setAccountProxy(accountId, proxy)
    } catch (err: any) {
      Logger.error('[IPC] telegram:set-account-proxy error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('proxy:parse-url', async (_event, { url }: { url: string }) => {
    return ProxyManager.parseProxyUrlOrText(url)
  })

  registerUniqueIpcHandle('proxy:to-shareable-url', async (_event, { proxy }: { proxy: ProxyConfig }) => {
    return ProxyManager.toShareableUrl(proxy)
  })

  registerUniqueIpcHandle('proxy:start-auto-harvest', async (_event, { intervalMs } = {}) => {
    ProxyManager.startAutoHarvest(intervalMs)
    return ProxyManager.getHarvestStatus()
  })

  registerUniqueIpcHandle('proxy:stop-auto-harvest', async () => {
    ProxyManager.stopAutoHarvest()
    return ProxyManager.getHarvestStatus()
  })

  registerUniqueIpcHandle('proxy:harvest-now', async (_event, { channels } = {}) => {
    return await ProxyManager.harvestNow(channels)
  })

  registerUniqueIpcHandle('proxy:get-harvested-proxies', async () => {
    return ProxyManager.getHarvestedProxies()
  })

  registerUniqueIpcHandle('proxy:get-distinct-proxy', async (_event, { accountId }: { accountId: string }) => {
    const config = mainContext.sessionStore.getConfig()
    return ProxyManager.getDistinctProxyForAccount(accountId, config.accounts)
  })

  registerUniqueIpcHandle('proxy:distribute-to-accounts', async (_event, { accountIds }: { accountIds?: string[] } = {}) => {
    const config = mainContext.sessionStore.getConfig()
    const targetIds = accountIds && accountIds.length > 0 ? accountIds : config.accounts.map((a) => a.id)
    const distributionMap = ProxyManager.distributeProxiesToAccounts(targetIds)
    const updatedAccounts = config.accounts.map((acc) => {
      if (distributionMap.has(acc.id)) {
        const assignedProxy = distributionMap.get(acc.id)
        return {
          ...acc,
          proxyConfig: assignedProxy,
        }
      }
      return acc
    })
    mainContext.sessionStore.updateConfig({ accounts: updatedAccounts })
    for (const acc of updatedAccounts) {
      if (distributionMap.has(acc.id)) {
        mainContext.accountManager.reconnectAccount(acc.id).catch((err) => {
          Logger.warn(`[ProxyManager] Reconnect after distribute failed for ${acc.id}:`, err)
        })
      }
    }
    return updatedAccounts
  })

  registerUniqueIpcHandle('proxy:get-harvest-status', async () => {
    return ProxyManager.getHarvestStatus()
  })

  registerUniqueIpcHandle('proxy:get-detailed-health', async () => {
    return ProxyManager.getDetailedHealth()
  })

  registerUniqueIpcHandle('proxy:toggle-warp', async (_event, { enabled, accountId } = {}) => {
    return await ProxyManager.toggleWarp(enabled, accountId)
  })

  registerUniqueIpcHandle('proxy:get-warp-status', async (_event, { accountId } = {}) => {
    return ProxyManager.getWarpStatus(accountId)
  })

  registerUniqueIpcHandle('proxy:benchmark-proxies', async (_event, { proxies } = {}) => {
    return await ProxyManager.benchmarkProxies(proxies)
  })

  registerUniqueIpcHandle('proxy:rotate-account-proxy', async (_event, { accountId }) => {
    const best = await ProxyManager.rotateProxyForAccount(accountId)
    if (best) {
      const config = mainContext.sessionStore.getConfig()
      const updatedAccounts = config.accounts.map((acc) => {
        if (acc.id === accountId) {
          return { ...acc, proxyConfig: best }
        }
        return acc
      })
      mainContext.sessionStore.updateConfig({ accounts: updatedAccounts })
      mainContext.accountManager.reconnectAccount(accountId).catch((err) => {
        Logger.warn(`[ProxyManager] Reconnect after rotate failed for ${accountId}:`, err)
      })
    }
    return best
  })

  registerUniqueIpcHandle('telegram:get-config', async () => {
    return mainContext.sessionStore.getConfig()
  })

  registerUniqueIpcHandle('telegram:update-config', async (_event, { partial }) => {
    return mainContext.sessionStore.updateConfig(partial)
  })

  registerUniqueIpcHandle('telegram:reconnect-all-accounts', async () => {
    networkReconnectManager.onNetworkOnline((accId) => async () => {
      const res = await mainContext.accountManager.reconnectAccount(accId).catch(() => null)
      return res ? res.status === 'connected' : false
    })
    return { ok: true }
  })
}
