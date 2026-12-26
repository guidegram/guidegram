import { TelegramClient, MemoryStorage } from '@mtcute/node'
import QRCode from 'qrcode'
import { ProxyManager } from '../proxyManager'
import { Logger } from '../logger'
import { DeviceProfileManager } from '../deviceProfileManager'
import { PendingQrAuth } from '../helpers/peerHelpers'
import { strippedThumbToDataUrl } from '../helpers/mediaHelpers'
import { AccountInfo, ProxyConfig, QrTokenPayload } from '../types'
import { ManagerContext } from './managerContext'

const qrAuthSeqMap = new WeakMap<object, number>()
const qrPendingRejectMap = new WeakMap<object, (err: Error) => void>()

async function cancelPendingQrSession(ctx: ManagerContext): Promise<void> {
  const pending = ctx.pendingQrAuth
  if (!pending) return
  Logger.info('[AccountManager] Cancelling active QR auth session...')
  pending.cancelled = true
  pending.abortController.abort()
  const rejectInitial = qrPendingRejectMap.get(pending)
  if (rejectInitial) {
    qrPendingRejectMap.delete(pending)
    rejectInitial(new Error('QR_AUTH_CANCELLED: QR auth cancelled.'))
  }
  const client = pending.client
  if (ctx.pendingQrAuth === pending) {
    ctx.pendingQrAuth = undefined
  }
  try {
    await client.disconnect().catch(() => {})
    await client.destroy?.().catch(() => {})
    Logger.info('[AccountManager] Disconnected QR auth client successfully.')
  } catch (err) {
    Logger.warn('[AccountManager] Disconnect error during cancelQrAuth:', err)
  }
}

export const authQrMethods = {
  async startQrAuth(proxy?: ProxyConfig): Promise<QrTokenPayload> {
    Logger.info(`[AccountManager] Starting QR auth, proxy=`)
    const mySeq = (qrAuthSeqMap.get(this) || 0) + 1
    qrAuthSeqMap.set(this, mySeq)
    await cancelPendingQrSession(this)
    if (qrAuthSeqMap.get(this) !== mySeq) {
      throw new Error('QR_AUTH_CANCELLED: QR auth cancelled.')
    }

    const config = this.store.getConfig()
    const transport = ProxyManager.toMtcuteTransportFactory(proxy)
    const antiFingerprinting = config.antiFingerprinting !== false
    const qrSeed = `qr_${Date.now()}_${Math.random()}`
    const profile = DeviceProfileManager.getProfileForAccount(qrSeed, antiFingerprinting)

    const clientOptions: any = {
      apiId: config.apiId,
      apiHash: config.apiHash,
      storage: new MemoryStorage(),
      connectionCount: (kind: any) => (kind === 'download' ? 8 : (kind === 'upload' ? 8 : 4)),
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

    const abortController = new AbortController()
    const qrState: PendingQrAuth = {
      client,
      proxy,
      cancelled: false,
      abortController,
      profile,
    }
    this.pendingQrAuth = qrState

    let initialResolve: ((payload: QrTokenPayload) => void) | null = null
    let initialReject: ((reason?: any) => void) | null = null
    const settleInitialSuccess = (payload: QrTokenPayload) => {
      qrPendingRejectMap.delete(qrState)
      if (initialResolve) {
        const resolveFn = initialResolve
        initialResolve = null
        initialReject = null
        resolveFn(payload)
      }
    }
    const settleInitialError = (err: unknown) => {
      qrPendingRejectMap.delete(qrState)
      if (initialReject) {
        const rejectFn = initialReject
        initialResolve = null
        initialReject = null
        rejectFn(err instanceof Error ? err : new Error(String(err || 'QR Login Failed')))
      }
    }
    const initialPayloadPromise = new Promise<QrTokenPayload>((resolve, reject) => {
      initialResolve = resolve
      initialReject = reject
    })
    qrPendingRejectMap.set(qrState, (err) => settleInitialError(err))

    if (qrState.cancelled || abortController.signal.aborted || qrAuthSeqMap.get(this) !== mySeq) {
      if (this.pendingQrAuth === qrState) {
        this.pendingQrAuth = undefined
      }
      qrPendingRejectMap.delete(qrState)
      void client.disconnect().catch(() => {})
      void client.destroy?.().catch(() => {})
      throw new Error('QR_AUTH_CANCELLED: QR auth cancelled.')
    }

    client.signInQr({
      abortSignal: abortController.signal,
      onUrlUpdated: async (url, expires) => {
        try {
          if (qrState.cancelled || abortController.signal.aborted || qrAuthSeqMap.get(this) !== mySeq) {
            settleInitialError(new Error('QR_AUTH_CANCELLED: QR auth cancelled.'))
            return
          }
          const qrDataUrl = await QRCode.toDataURL(url, {
            width: 280,
            margin: 2,
            color: { dark: '#000000', light: '#ffffff' },
          })
          if (qrState.cancelled || abortController.signal.aborted || qrAuthSeqMap.get(this) !== mySeq) {
            settleInitialError(new Error('QR_AUTH_CANCELLED: QR auth cancelled.'))
            return
          }
          const payload: QrTokenPayload = {
            url,
            qrDataUrl,
            expires: Math.floor(expires.getTime() / 1000),
          }
          this.onEventCallback?.('telegram:qr-token', payload)
          settleInitialSuccess(payload)
        } catch (e) {
          Logger.error('[AccountManager] Failed to generate QR image:', e)
          settleInitialError(e)
        }
      },
      onQrScanned: () => {
        Logger.info('[AccountManager] QR Code was scanned by phone app!')
        this.onEventCallback?.('telegram:qr-scanned', {})
      },
    }).then(async (_user) => {
      if (qrState.cancelled) {
        settleInitialError(new Error('QR_AUTH_CANCELLED: QR auth cancelled.'))
        return
      }
      Logger.info(`[AccountManager] QR login completed successfully for user: `)
      await this.finalizeQrLogin(client, proxy)
    }).catch(async (err: any) => {
      if (qrState.cancelled || abortController.signal.aborted) {
        Logger.info('[AccountManager] QR auth cancelled cleanly.')
        settleInitialError(new Error('QR_AUTH_CANCELLED: QR auth cancelled.'))
        return
      }
      const msg = err?.message || ''
      if (
        msg.includes('SESSION_PASSWORD_NEEDED') ||
        err.text === 'SESSION_PASSWORD_NEEDED' ||
        err?.code === 401
      ) {
        Logger.info('[AccountManager] 2FA required for QR login.')
        let hint = ''
        try {
          const pwd = await client.call({ _: 'account.getPassword' })
          hint = pwd.hint || ''
        } catch (_) {}
        this.onEventCallback?.('telegram:qr-2fa', { hint })
        settleInitialError(err)
        return
      }
      Logger.error('[AccountManager] signInQr failed:', err)
      this.onEventCallback?.('telegram:qr-error', { message: err?.message || 'QR Login Failed' })
      settleInitialError(err)
    })

    return initialPayloadPromise
  },

  async cancelQrAuth(): Promise<void> {
    qrAuthSeqMap.set(this, (qrAuthSeqMap.get(this) || 0) + 1)
    await cancelPendingQrSession(this)
  },

  async submitQrPassword(password: string): Promise<AccountInfo> {
    if (!this.pendingQrAuth || this.pendingQrAuth.cancelled) {
      throw new Error('No active QR login session in progress.')
    }
    Logger.info('[AccountManager] Submitting 2FA password for QR login...')
    const { client, proxy } = this.pendingQrAuth
    await client.checkPassword(password)
    return this.finalizeQrLogin(client, proxy)
  },

  async finalizeQrLogin(client: TelegramClient, proxy?: ProxyConfig): Promise<AccountInfo> {
    const config = this.store.getConfig()
    const me: any = await client.getMe()
    const sessionString = await client.exportSession()
    const accountId = me.id.toString()
    const phoneStr = me.phoneNumber ? (me.phoneNumber.startsWith('+') ? me.phoneNumber : '+' + me.phoneNumber) : 'QR User'

    const qrProfile = this.pendingQrAuth?.profile || DeviceProfileManager.getProfileForAccount(accountId, config.antiFingerprinting !== false)

    let avatarUrl: string | undefined = undefined
    if (me.photo) {
      if (me.photo.small) this.peerPhotos.set(`${accountId}_${accountId}`, me.photo.small)
      if (me.photo.big) this.peerBigPhotos.set(`${accountId}_${accountId}`, me.photo.big)
      if (me.photo.thumb) {
        avatarUrl = `data:image/jpeg;base64,${Buffer.from(me.photo.thumb).toString('base64')}`
      } else if ((me.raw?.photo as any)?.strippedThumb) {
        avatarUrl = strippedThumbToDataUrl((me.raw.photo as any).strippedThumb) || undefined
      }
    }

    const info: AccountInfo = {
      id: accountId,
      phone: phoneStr,
      firstName: me.firstName || 'User',
      lastName: me.lastName || undefined,
      username: me.username || undefined,
      status: 'connected',
      unreadTotal: 0,
      proxyConfig: proxy,
      isPremium: me.isPremium || false,
      avatarUrl,
      deviceProfile: qrProfile,
    }

    this.store.saveSessionString(accountId, sessionString)

    const currentAccounts = config.accounts.filter((a) => a.id !== accountId)
    currentAccounts.push(info)
    this.store.updateConfig({ accounts: currentAccounts })

    this.clients.set(accountId, { client, session: sessionString, info })
    this.pendingQrAuth = undefined
    this.setupEventListeners(accountId, client)
    try {
      client.startUpdatesLoop()
    } catch (_) {}

    if (me.photo) {
      this.getProfilePhoto(accountId, accountId).then((fullPhoto) => {
        if (fullPhoto && fullPhoto !== info.avatarUrl) {
          info.avatarUrl = fullPhoto
          const accs = this.store.getConfig().accounts.map((a) => (a.id === accountId ? { ...a, avatarUrl: fullPhoto } : a))
          this.store.updateConfig({ accounts: accs })
          this.onEventCallback?.('telegram:account-updated', { account: info })
        }
      }).catch(() => {})
    }
    Logger.info(`[AccountManager] finalizeQrLogin completed successfully for account ${accountId}`)
    this.onEventCallback?.('telegram:qr-success', { account: info })

    return info
  },
} satisfies ThisType<ManagerContext>
