import path from 'path'
import { TelegramClient } from '@mtcute/node'
import { writeStringSession } from '@mtcute/core/utils.js'
import { convertFromGramjsSession } from '@mtcute/convert'
import { PersistentKvStorage } from '../persistentKvStorage'
import { ProxyManager } from '../proxyManager'
import { Logger } from '../logger'
import { DeviceProfileManager } from '../deviceProfileManager'
import { networkReconnectManager } from '../reconnectManager'
import { keyedMutex } from '../../asyncMutex'
import { strippedThumbToDataUrl } from '../helpers/mediaHelpers'
import { AccountInfo } from '../types'
import { ManagerContext } from './managerContext'

export const authSessionMethods = {
  async connectSavedAccount(
    savedAcc: AccountInfo,
    options?: { isPrimary?: boolean; staggerIndex?: number }
  ): Promise<AccountInfo> {
    const isPrimary = options?.isPrimary ?? false
    const staggerIndex = options?.staggerIndex ?? 0
    return keyedMutex.runExclusiveDedup(savedAcc.id, async () => {
      const config = this.store.getConfig()
      let sessionString = this.store.getSessionString(savedAcc.id)
      if (!sessionString) {
        Logger.warn(`[AccountManager] No session file found on disk for account ${savedAcc.id}`)
        const unauthInfo: AccountInfo = { ...savedAcc, status: 'needs_auth' }
        this.clients.set(savedAcc.id, { info: unauthInfo })
        this.onEventCallback?.('telegram:account-updated', { account: unauthInfo })
        return unauthInfo
      }

      if (sessionString.startsWith('1') && !sessionString.startsWith('1//')) {
        try {
          Logger.info(`[AccountManager] Migrating legacy GramJS session for account ${savedAcc.id}...`)
          const converted = convertFromGramjsSession(sessionString)
          const serialized = writeStringSession(converted)
          if (serialized) {
            sessionString = serialized
            this.store.saveSessionString(savedAcc.id, sessionString)
            Logger.info(`[AccountManager] Legacy GramJS session migrated to mtcute string for account ${savedAcc.id}`)
          }
        } catch (convErr: any) {
          Logger.warn(`[AccountManager] Session conversion failed for ${savedAcc.id}:`, convErr)
        }
      }

      const transport = ProxyManager.toMtcuteTransportFactory(savedAcc.proxyConfig)
      const antiFingerprinting = config.antiFingerprinting !== false
      const profile = savedAcc.deviceProfile || DeviceProfileManager.getProfileForAccount(savedAcc.id, antiFingerprinting)

      const storagePath = path.join(this.store.getSessionsDir(), `updates_state_${savedAcc.id}.json`)
      const storage = new PersistentKvStorage(storagePath)

      const clientOptions: any = {
        apiId: config.apiId,
        apiHash: config.apiHash,
        storage,
        updates: {
          catchUp: true,
        },
        connectionCount: (kind: any) =>
          isPrimary
            ? kind === 'download'
              ? 4
              : kind === 'upload'
                ? 4
                : 2
            : kind === 'download'
              ? 2
              : kind === 'upload'
                ? 2
                : 1,
        initConnectionOptions: {
          deviceModel: profile.deviceModel,
          systemVersion: profile.systemVersion,
          appVersion: profile.appVersion,
          systemLangCode: profile.systemLangCode,
          langCode: profile.langCode,
        },
      }
      if (transport) {
        clientOptions.transport = transport
      }

      const client = new TelegramClient(clientOptions)

      try {
        if (sessionString) {
          await client.importSession(sessionString)
        }
        Logger.info(`[AccountManager] Connecting saved account ${savedAcc.id} (${savedAcc.phone || savedAcc.firstName}) [Device: ${profile.deviceModel}] [Proxy: ${savedAcc.proxyConfig?.enabled ? savedAcc.proxyConfig.host : 'DIRECT'}]...`)
        await client.connect()

        const me: any = await client.getMe().catch(() => null)
        if (me && me.id) {
          const isBot = Boolean(me.isBot || (me as any).bot || savedAcc.isBot)
          const accountId = me.id.toString()
          const currentPhotoId = (me.raw?.photo as any)?.photoId
            ? (me.raw.photo as any).photoId.toString()
            : (me.photo?.raw?.photoId ? me.photo.raw.photoId.toString() : (me.photo?.id ? me.photo.id.toString() : ''))
          const isPhotoChanged = Boolean(
            (currentPhotoId && savedAcc.photoId && currentPhotoId !== savedAcc.photoId) ||
            (currentPhotoId && !savedAcc.photoId) ||
            (!me.photo && !!savedAcc.avatarUrl)
          )
          let avatarUrl = isPhotoChanged ? undefined : savedAcc.avatarUrl

          if (me.photo) {
            if (me.photo.small) this.peerPhotos.set(`${accountId}_${accountId}`, me.photo.small)
            if (me.photo.big) this.peerBigPhotos.set(`${accountId}_${accountId}`, me.photo.big)
            if (!avatarUrl || isPhotoChanged) {
              if (me.photo.thumb) {
                avatarUrl = `data:image/jpeg;base64,${Buffer.from(me.photo.thumb).toString('base64')}`
              } else if ((me.raw?.photo as any)?.strippedThumb) {
                avatarUrl = strippedThumbToDataUrl((me.raw.photo as any).strippedThumb) || undefined
              }
            }
          } else if (!isBot) {
            avatarUrl = undefined
          }

          const updatedInfo: AccountInfo = {
            id: accountId,
            phone: me.phoneNumber
              ? (me.phoneNumber.startsWith('+') ? me.phoneNumber : '+' + me.phoneNumber)
              : (savedAcc.phone || (me.username ? `@${me.username}` : `Bot ${me.id}`)),
            firstName: me.firstName || savedAcc.firstName || (isBot ? 'Bot' : 'User'),
            lastName: me.lastName || savedAcc.lastName,
            username: me.username || savedAcc.username,
            status: 'connected',
            unreadTotal: savedAcc.unreadTotal || 0,
            proxyConfig: savedAcc.proxyConfig,
            isPremium: me.isPremium || false,
            isBot,
            botToken: savedAcc.botToken,
            photoId: currentPhotoId || savedAcc.photoId,
            avatarUrl,
            deviceProfile: profile,
          }

          this.clients.set(updatedInfo.id, { client, session: sessionString, info: updatedInfo })
          this.hydrateNotifySettingsFromCache(updatedInfo.id)
          await this.syncGlobalNotifySettings(updatedInfo.id)
          this.catchingUpAccounts.add(updatedInfo.id)
          this.setupEventListeners(updatedInfo.id, client)
          try {
            client.startUpdatesLoop()
          } catch (updErr) {
            Logger.warn(`[AccountManager] startUpdatesLoop warning for ${updatedInfo.id}:`, updErr)
          }

          let catchUpPromise: Promise<void> = Promise.resolve()
          try {
            if (typeof (client as any).updates?.catchUp === 'function') {
              catchUpPromise = Promise.resolve((client as any).updates.catchUp()).catch((catchErr) => {
                Logger.warn(`[AccountManager] updates.catchUp error for ${updatedInfo.id}:`, catchErr)
              })
            }
          } catch (catchErr) {
            Logger.warn(`[AccountManager] updates.catchUp error for ${updatedInfo.id}:`, catchErr)
          }

          const safetyCatchUpTimer = setTimeout(() => {
            this.catchingUpAccounts.delete(updatedInfo.id)
          }, 25_000)
          if (safetyCatchUpTimer.unref) safetyCatchUpTimer.unref()

          const finishCatchUp = () => {
            clearTimeout(safetyCatchUpTimer)
            this.catchingUpAccounts.delete(updatedInfo.id)
          }

          if (isBot) {
            void catchUpPromise.finally(finishCatchUp)
          }

          if (!isBot && isPrimary) {
            this.getContacts(updatedInfo.id).catch(() => {})
          }

          const currentAccounts = this.store.getConfig().accounts.map((a) => (a.id === updatedInfo.id ? updatedInfo : a))
          this.store.updateConfig({ accounts: currentAccounts })

          if (me.photo || isBot) {
            this.getProfilePhoto(accountId, accountId, false, isPhotoChanged).then((fullPhoto) => {
              if (fullPhoto && (fullPhoto !== updatedInfo.avatarUrl || isPhotoChanged)) {
                updatedInfo.avatarUrl = fullPhoto
                updatedInfo.photoId = currentPhotoId
                const accs = this.store.getConfig().accounts.map((a) => (a.id === accountId ? { ...a, avatarUrl: fullPhoto, photoId: currentPhotoId } : a))
                this.store.updateConfig({ accounts: accs })
                this.onEventCallback?.('telegram:account-updated', { account: updatedInfo })
                this.onEventCallback?.('telegram:user-avatar-updated', { accountId, userId: accountId, avatarUrl: fullPhoto })
              }
            }).catch(() => {})
          }

          Logger.info(`[AccountManager] Account ${updatedInfo.id} connected successfully!`)
          networkReconnectManager.onAccountConnected(updatedInfo.id)
          this.onEventCallback?.('telegram:account-updated', { account: updatedInfo })

          if (!isBot) {
            const dialogSyncDelayMs = isPrimary ? 300 : 5000 + Math.max(0, staggerIndex) * 2000
            const dialogSyncTimer = setTimeout(() => {
              this.getDialogs(updatedInfo.id, 50)
                .then((freshDialogs) => {
                  if (freshDialogs && freshDialogs.length > 0) {
                    this.onEventCallback?.('telegram:dialogs-updated', {
                      accountId: updatedInfo.id,
                      dialogs: freshDialogs,
                    })
                  }
                })
                .catch(() => {})
                .finally(() => {
                  void catchUpPromise.finally(finishCatchUp)
                })
            }, dialogSyncDelayMs)
            if (dialogSyncTimer.unref) dialogSyncTimer.unref()

            const delayMs = isPrimary ? 12000 : 18000 + Math.max(0, staggerIndex) * 5000
            const auditTimer = setTimeout(() => {
              this.syncAndAuditContacts(updatedInfo.id).catch(() => {})
            }, delayMs)
            if (auditTimer.unref) auditTimer.unref()
          }

          return updatedInfo
        } else {
          Logger.warn(`[AccountManager] Account ${savedAcc.id} is not authorized (session expired).`)
          const unauthInfo: AccountInfo = { ...savedAcc, status: 'needs_auth' }
          this.clients.set(savedAcc.id, { client, session: sessionString, info: unauthInfo })
          this.onEventCallback?.('telegram:account-updated', { account: unauthInfo })
          return unauthInfo
        }
      } catch (err: any) {
        Logger.warn(`[AccountManager] Connection failed for account ${savedAcc.id}:`, err?.message || err)
        const disconnectedInfo: AccountInfo = { ...savedAcc, status: 'disconnected' }
        this.clients.set(savedAcc.id, { client, session: sessionString, info: disconnectedInfo })
        this.onEventCallback?.('telegram:account-updated', { account: disconnectedInfo, error: err?.message })

        const autoConnectOnVpnDrop = config.autoConnectOnVpnDrop !== false
        const isManualDirect = this.manualDirectAccounts.has(savedAcc.id)
        if (!savedAcc.proxyConfig?.enabled || (savedAcc.proxyConfig.failCount && savedAcc.proxyConfig.failCount > 0)) {
          const netState = await ProxyManager.detectVpnDropVsOffline()
          if (netState === 'vpn_dropped') {
            const liveProxy = await ProxyManager.getVerifiedLiveProxyForAccount(savedAcc.id, config.accounts)
            if (liveProxy && liveProxy.host !== savedAcc.proxyConfig?.host) {
              if (autoConnectOnVpnDrop && !isManualDirect) {
                Logger.info(`[AccountManager] VPN drop detected on ${savedAcc.id}. Auto-switching to verified live proxy ${liveProxy.host}:${liveProxy.port} (${liveProxy.pingMs}ms)...`)
                this.onEventCallback?.('telegram:vpn-drop-detected', {
                  accountId: savedAcc.id,
                  autoConnected: true,
                  proxy: liveProxy,
                })
                setTimeout(() => {
                  this.setAccountProxy(savedAcc.id, liveProxy).catch((proxyErr) => {
                    Logger.warn(`[AccountManager] Auto-proxy fallback attempt failed for ${savedAcc.id}:`, proxyErr)
                  })
                }, 500)
                return disconnectedInfo
              } else {
                this.onEventCallback?.('telegram:vpn-drop-detected', {
                  accountId: savedAcc.id,
                  autoConnected: false,
                  proxy: liveProxy,
                })
              }
            }
          }
        }

        networkReconnectManager.scheduleReconnect(
          savedAcc.id,
          async () => {
            const res = await this.reconnectAccount(savedAcc.id).catch(() => null)
            return res ? res.status === 'connected' : false
          },
          err?.message || 'Connection failed'
        )

        return disconnectedInfo
      }
    })
  },

  async reconnectAccount(accountId: string): Promise<AccountInfo> {
    const config = this.store.getConfig()
    const savedAcc = config.accounts.find((a) => a.id === accountId)
    if (!savedAcc) {
      throw new Error(`Account ${accountId} not found in saved accounts.`)
    }

    const existing = this.clients.get(accountId)
    if (keyedMutex.isLocked(accountId) && existing?.info?.status === 'connecting') {
      return this.connectSavedAccount(savedAcc)
    }

    const connectingInfo: AccountInfo = { ...savedAcc, status: 'connecting' }
    const oldClient = existing?.client
    this.clients.set(accountId, { info: connectingInfo })
    this.onEventCallback?.('telegram:account-updated', { account: connectingInfo })

    if (oldClient) {
      try {
        oldClient.stopUpdatesLoop?.()
        await oldClient.disconnect().catch(() => {})
        await oldClient.destroy?.().catch(() => {})
      } catch (_) {}
    }

    return this.connectSavedAccount(savedAcc)
  },
} satisfies ThisType<ManagerContext>
