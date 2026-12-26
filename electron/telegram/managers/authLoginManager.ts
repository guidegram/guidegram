import { TelegramClient, MemoryStorage } from '@mtcute/node'
import { ProxyManager } from '../proxyManager'
import { Logger } from '../logger'
import { DeviceProfileManager } from '../deviceProfileManager'
import { strippedThumbToDataUrl } from '../helpers/mediaHelpers'
import { AccountInfo, ProxyConfig } from '../types'
import { ManagerContext } from './managerContext'

export const authLoginMethods = {
  async startPhoneAuth(phone: string, proxy?: ProxyConfig): Promise<{ phoneCodeHash: string }> {
    Logger.info(`[AccountManager] Starting phone auth for ${phone}, proxy=${proxy?.type || 'none'}`)

    const existing = this.pendingAuthClients.get(phone)
    if (existing) {
      try {
        await existing.client.disconnect().catch(() => {})
        await existing.client.destroy?.().catch(() => {})
      } catch (_) {}
      this.pendingAuthClients.delete(phone)
    }

    const config = this.store.getConfig()
    const transport = ProxyManager.toMtcuteTransportFactory(proxy)
    const antiFingerprinting = config.antiFingerprinting !== false
    const profile = DeviceProfileManager.getProfileForAccount(phone, antiFingerprinting)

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

    try {
      await client.connect()
      Logger.info(`[AccountManager] Connected to Telegram DC for ${phone}. Sending code...`)
      const sentCode: any = await client.sendCode({ phone })
      const phoneCodeHash = sentCode.phoneCodeHash || ''
      Logger.info(`[AccountManager] Code sent to ${phone}, phoneCodeHash: ${phoneCodeHash}`)
      this.pendingAuthClients.set(phone, { client, phoneCodeHash, proxy, profile, is2faNeeded: false })
      return { phoneCodeHash }
    } catch (err: any) {
      Logger.error(`[AccountManager] startPhoneAuth failed for ${phone}:`, err)
      try {
        await client.disconnect().catch(() => {})
        await client.destroy?.().catch(() => {})
      } catch (_) {}
      throw err
    }
  },

  async completePhoneAuth(
    phone: string,
    code: string,
    password?: string
  ): Promise<AccountInfo | { need2fa: true; hint?: string }> {
    const pending = this.pendingAuthClients.get(phone)
    if (!pending) {
      throw new Error('No pending authentication found for this phone number.')
    }

    const { client, phoneCodeHash, proxy, profile } = pending
    const config = this.store.getConfig()

    try {
      if (pending.is2faNeeded) {
        if (!password) {
          let hint = ''
          try {
            const pwd = await client.call({ _: 'account.getPassword' })
            hint = pwd.hint || ''
          } catch (_) {}
          return { need2fa: true, hint }
        }
        await client.checkPassword(password)
      } else {
        await client.signIn({
          phone,
          phoneCodeHash,
          phoneCode: code,
        })
      }
    } catch (err: any) {
      const msg = err?.message || ''
      if (
        msg.includes('SESSION_PASSWORD_NEEDED') ||
        err.text === 'SESSION_PASSWORD_NEEDED' ||
        err?.code === 401
      ) {
        pending.is2faNeeded = true
        if (!password) {
          let hint = ''
          try {
            const pwd = await client.call({ _: 'account.getPassword' })
            hint = pwd.hint || ''
          } catch (_) {}
          return { need2fa: true, hint }
        }
        await client.checkPassword(password)
      } else {
        throw err
      }
    }

    const me: any = await client.getMe()
    const sessionString = await client.exportSession()
    const accountId = me.id.toString()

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
      phone: me.phoneNumber ? (me.phoneNumber.startsWith('+') ? me.phoneNumber : '+' + me.phoneNumber) : phone,
      firstName: me.firstName || 'User',
      lastName: me.lastName || undefined,
      username: me.username || undefined,
      status: 'connected',
      unreadTotal: 0,
      proxyConfig: proxy,
      isPremium: me.isPremium || false,
      avatarUrl,
      deviceProfile: profile || DeviceProfileManager.getProfileForAccount(accountId, config.antiFingerprinting !== false),
    }

    this.store.saveSessionString(accountId, sessionString)

    const currentAccounts = config.accounts.filter((a) => a.id !== accountId)
    currentAccounts.push(info)
    this.store.updateConfig({ accounts: currentAccounts })

    this.clients.set(accountId, { client, session: sessionString, info })
    this.pendingAuthClients.delete(phone)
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

    return info
  },

  async startBotAuth(token: string, proxy?: ProxyConfig): Promise<AccountInfo> {
    const cleanToken = (token || '').trim()
    if (!cleanToken) {
      throw new Error('Bot token is required.')
    }
    const botTokenRegex = /^\d+:[A-Za-z0-9_-]+$/
    if (!botTokenRegex.test(cleanToken)) {
      throw new Error('Invalid Bot Token format. It should look like: 123456789:ABCdefGHI...')
    }

    const botIdPrefix = cleanToken.split(':')[0]
    Logger.info(`[AccountManager] Starting bot auth for bot ID prefix: ${botIdPrefix}`)
    const config = this.store.getConfig()
    const transport = ProxyManager.toMtcuteTransportFactory(proxy)
    const antiFingerprinting = config.antiFingerprinting !== false
    const botSeed = `bot_${botIdPrefix}`
    const profile = DeviceProfileManager.getProfileForAccount(botSeed, antiFingerprinting)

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

    try {
      await client.connect()
      Logger.info(`[AccountManager] Connected to DC. Signing in with bot token...`)
      await client.signInBot(cleanToken)
      Logger.info(`[AccountManager] Bot signed in successfully!`)

      const me: any = await client.getMe()
      const sessionString = await client.exportSession()
      const accountId = me.id.toString()
      const botPhone = me.username ? `@${me.username}` : `Bot ${me.id}`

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
        phone: botPhone,
        firstName: me.firstName || 'Bot',
        lastName: me.lastName || undefined,
        username: me.username || undefined,
        status: 'connected',
        unreadTotal: 0,
        proxyConfig: proxy,
        isPremium: false,
        isBot: true,
        botToken: cleanToken,
        avatarUrl,
        deviceProfile: profile || DeviceProfileManager.getProfileForAccount(accountId, antiFingerprinting),
      }

      this.store.saveSessionString(accountId, sessionString)

      const currentAccounts = config.accounts.filter((a) => a.id !== accountId)
      currentAccounts.push(info)
      this.store.updateConfig({ accounts: currentAccounts })

      this.clients.set(accountId, { client, session: sessionString, info })
      this.setupEventListeners(accountId, client)
      try {
        client.startUpdatesLoop()
      } catch (_) {}

      this.getProfilePhoto(accountId, accountId).then((fullPhoto) => {
        if (fullPhoto && fullPhoto !== info.avatarUrl) {
          info.avatarUrl = fullPhoto
          const accs = this.store.getConfig().accounts.map((a) => (a.id === accountId ? { ...a, avatarUrl: fullPhoto } : a))
          this.store.updateConfig({ accounts: accs })
          this.onEventCallback?.('telegram:account-updated', { account: this.sanitizeAccountInfo(info) })
        }
      }).catch(() => {})

      Logger.info(`[AccountManager] Bot account ${accountId} (${botPhone}) registered successfully!`)
      this.onEventCallback?.('telegram:account-updated', { account: this.sanitizeAccountInfo(info) })
      return this.sanitizeAccountInfo(info)
    } catch (err: any) {
      Logger.error(`[AccountManager] startBotAuth failed:`, err)
      try {
        await client.disconnect().catch(() => {})
        await client.destroy?.().catch(() => {})
      } catch (_) {}
      throw err
    }
  },
} satisfies ThisType<ManagerContext>
