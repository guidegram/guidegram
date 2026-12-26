import { TelegramClient } from '@mtcute/node'
import { ProxyManager } from '../proxyManager'
import { Logger } from '../logger'
import { networkReconnectManager } from '../reconnectManager'
import { AccountInfo } from '../types'
import { ManagerContext } from './managerContext'

export function attachConnectionStateHandler(ctx: ManagerContext, accountId: string, client: TelegramClient): void {
  if (!client.onConnectionState) return

  client.onConnectionState.add((state: string) => {
    const existing = ctx.clients.get(accountId)
    if (existing?.client && existing.client !== client) {
      return
    }
    if (state === 'connected') {
      networkReconnectManager.onAccountConnected(accountId)
    } else if (state === 'offline') {
      if (!existing || existing.client !== client || existing.info?.status === 'connecting') {
        return
      }
      const disconnectedInfo: AccountInfo = {
        ...(existing?.info || ({ id: accountId } as any)),
        status: 'disconnected',
      }
      if (existing) {
        existing.info = disconnectedInfo
      }
      ctx.onEventCallback?.('telegram:account-updated', { account: disconnectedInfo, reason: 'network_offline' })

      const config = ctx.store.getConfig()
      const autoConnect = config.autoConnectOnVpnDrop !== false
      const isManualDirect = ctx.manualDirectAccounts.has(accountId)
      const currentAcc = config.accounts.find((a) => a.id === accountId)
      if (currentAcc && !currentAcc.proxyConfig?.enabled) {
        void (async () => {
          const netState = await ProxyManager.detectVpnDropVsOffline()
          if (netState !== 'vpn_dropped') return
          const liveProxy = await ProxyManager.getVerifiedLiveProxyForAccount(accountId, config.accounts)
          if (!liveProxy) return
          if (autoConnect && !isManualDirect) {
            Logger.info(
              `[AccountManager] VPN drop detected on ${accountId}. Auto-switching to verified live proxy ${liveProxy.host}:${liveProxy.port} (${liveProxy.pingMs}ms)...`
            )
            ctx.onEventCallback?.('telegram:vpn-drop-detected', {
              accountId,
              autoConnected: true,
              proxy: liveProxy,
            })
            ctx.setAccountProxy(accountId, liveProxy).catch((err) => {
              Logger.warn(`[AccountManager] Auto-switch proxy on VPN drop failed:`, err)
            })
          } else {
            ctx.onEventCallback?.('telegram:vpn-drop-detected', {
              accountId,
              autoConnected: false,
              proxy: liveProxy,
            })
          }
        })()
        return
      }

      networkReconnectManager.scheduleReconnect(
        accountId,
        async () => {
          const res = await ctx.reconnectAccount(accountId).catch(() => null)
          return res ? res.status === 'connected' : false
        },
        'MTProto connection state offline'
      )
    }
  })
}
