import fs from 'fs'
import { TelegramClient } from '@mtcute/node'
import { Long } from '@mtcute/core'
import { ProxyManager } from '../proxyManager'
import { Logger } from '../logger'
import { AccountIsolationGuard } from '../accountIsolationGuard'
import { accountVaultManager } from '../accountVaultManager'
import { swrCache } from '../../swrCache'
import { ClientHolder } from '../helpers/peerHelpers'
import { AccountInfo, ProxyConfig } from '../types'
import { ManagerContext } from './managerContext'

export const authManagerMethods = {
  async setAccountProxy(accountId: string, proxy?: ProxyConfig): Promise<AccountInfo> {
    const isDirect = !proxy || proxy.enabled === false || !proxy.host || !proxy.port
    const effectiveProxy: ProxyConfig | undefined = isDirect
      ? undefined
      : {
          ...proxy,
          enabled: true,
          type: proxy.type || 'socks5',
        }

    if (isDirect) {
      this.manualDirectAccounts.add(accountId)
    } else {
      this.manualDirectAccounts.delete(accountId)
    }

    const typeStr = (effectiveProxy?.type || 'SOCKS5').toUpperCase()
    Logger.info(
      `[AccountManager] Setting proxy for account ${accountId}: ${
        effectiveProxy ? `${typeStr} (${effectiveProxy.host}:${effectiveProxy.port})` : 'DIRECT (Disabled by user)'
      }`
    )

    const config = this.store.getConfig()
    const updatedAccounts = config.accounts.map((a) => {
      if (a.id === accountId) {
        return { ...a, proxyConfig: effectiveProxy }
      }
      return a
    })
    this.store.updateConfig({ accounts: updatedAccounts })

    const targetAcc = updatedAccounts.find((a) => a.id === accountId)
    if (!targetAcc) {
      throw new Error(`Account ${accountId} not found in store.`)
    }

    const existing = this.clients.get(accountId)
    const connectingInfo: AccountInfo = {
      ...(existing?.info || targetAcc),
      proxyConfig: effectiveProxy,
      status: 'connecting',
    }
    this.clients.set(accountId, {
      ...existing,
      info: connectingInfo,
    })
    this.onEventCallback?.('telegram:account-updated', { account: connectingInfo })

    if (existing?.client) {
      try {
        existing.client.stopUpdatesLoop?.()
        await existing.client.disconnect().catch(() => {})
        await existing.client.destroy?.().catch(() => {})
      } catch (discErr) {
        Logger.warn(`[AccountManager] Disconnect error during proxy switch for ${accountId}:`, discErr)
      }
    }

    return this.connectSavedAccount(targetAcc)
  },

  async hydrateCachesAsync(): Promise<void> {
    try {
      if (fs.existsSync(this.photoIdsMetaPath)) {
        const raw = await fs.promises.readFile(this.photoIdsMetaPath, 'utf-8')
        const parsed = JSON.parse(raw)
        if (parsed && typeof parsed === 'object') {
          for (const [k, v] of Object.entries(parsed)) {
            if (typeof v === 'string') this.peerPhotoIds.set(k, v)
          }
        }
      }
    } catch (_) {}

    await new Promise<void>((resolve) => setImmediate(resolve))

    try {
      const savedHashes = this.store.loadPeerHashes()
      for (const [k, v] of Object.entries(savedHashes)) {
        if (v) this.peerAccessHashes.set(k, Long.fromString(v))
      }
    } catch (_) {}

    const config = this.store.getConfig()
    for (const savedAcc of config.accounts) {
      await new Promise<void>((resolve) => setImmediate(resolve))
      this.hydrateNotifySettingsFromCache(savedAcc.id)
      this.hydrateContactsFromCache(savedAcc.id)
    }
  },

  async initialize(): Promise<AccountInfo[]> {
    await this.hydrateCachesAsync()
    const config = this.store.getConfig()
    const accounts = config.accounts || []
    const loadedAccounts: AccountInfo[] = new Array(accounts.length)
    const CONCURRENCY = 3
    let nextIndex = 0

    const worker = async () => {
      while (nextIndex < accounts.length) {
        const currentIdx = nextIndex++
        const savedAcc = accounts[currentIdx]
        if (!savedAcc) continue
        loadedAccounts[currentIdx] = await this.connectSavedAccount(savedAcc)
      }
    }

    const workers = Array.from({ length: Math.min(CONCURRENCY, accounts.length) }, () => worker())
    await Promise.all(workers)

    const finalAccounts = loadedAccounts.filter(Boolean)
    this.onEventCallback?.('telegram:accounts-loaded', { accounts: finalAccounts })
    return finalAccounts
  },

  getClientHolder(accountId: string): ClientHolder | undefined {
    return this.clients.get(accountId)
  },

  getConnectedClient(accountId: string): TelegramClient {
    const holder = this.clients.get(accountId)
    if (!holder?.client) {
      throw new Error(`Telegram account ${accountId} is not connected.`)
    }
    return holder.client
  },

  async logoutAccount(accountId: string): Promise<void> {
    const safeId = AccountIsolationGuard.assertSafeAccountId(accountId)
    const holder = this.clients.get(safeId)
    if (holder?.client) {
      try {
        try { holder.client.stopUpdatesLoop() } catch (_) {}
        await holder.client.call({ _: 'auth.logOut' }).catch(() => {})
        await holder.client.disconnect().catch(() => {})
      } catch (_) {}
    }

    AccountIsolationGuard.purgeAccountCaches(safeId, [
      this.peerAccessHashes,
      this.rawMessagesCache,
      this.peerPhotos,
      this.peerBigPhotos,
      this.topMessageIds,
      this.activeMediaDownloads,
      this.inFlightDownloads,
      this.avatarCache,
      this.thumbCache,
      this.mediaCache,
    ])

    accountVaultManager.purgeAccount(safeId)

    this.pendingAuthClients.delete(safeId)
    this.clients.delete(safeId)
    this.store.removeSession(safeId)
    swrCache.invalidatePrefix(`${safeId}_`)

    this.onEventCallback?.('account:logged-out', { accountId: safeId })
    Logger.info(`[AccountManager] Account ${safeId} logged out and tenant state completely purged.`)
  },

  sanitizeAccountInfo(info: AccountInfo): AccountInfo {
    const { botToken: _botToken, ...safe } = info
    return safe
  },

  getAccounts(): AccountInfo[] {
    return Array.from(this.clients.values()).map((c) => this.sanitizeAccountInfo(c.info))
  },

  getActiveClient(): TelegramClient | undefined {
    const connected = Array.from(this.clients.values()).find(
      (c) => c.client && c.info.status === 'connected'
    )
    if (connected?.client) return connected.client
    return Array.from(this.clients.values()).find((c) => c.client)?.client
  },
} satisfies ThisType<ManagerContext>
