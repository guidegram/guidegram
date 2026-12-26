import fs from 'fs'
import path from 'path'
import { TelegramClient } from '@mtcute/node'
import { Long } from '@mtcute/core'
import { SessionStore } from './sessionStore'
import { Logger } from './logger'
import { ContactsService } from './services/contactsService'
import { ChannelsService } from './services/channelsService'
import { BotsService } from './services/botsService'
import { PaymentsService } from './services/paymentsService'
import { AccountSecurityService } from './services/accountSecurityService'
import { MessagingService } from './services/messagingService'
import { SystemService } from './services/systemService'
import { ActivityTrackerService } from './activityTrackerService'
import { ClientHolder, PendingQrAuth } from './helpers/peerHelpers'
import { AccountInfo, ContactItem, CustomEmojiPayload, ProxyConfig, StickerDocMeta } from './types'
import { ALL_ACCOUNT_MANAGER_MIXINS, AllAccountManagerMethods } from './managers/composeAll'

export type { ClientHolder } from './helpers/peerHelpers'
export {
  ProgressThrottler,
  isPeerMatch,
  extractMessagePeerId,
  formatEntityName,
  toLong,
  toRawPeer,
} from './helpers/peerHelpers'

export type { ParallelDownloadOptions } from './helpers/mediaHelpers'
export {
  parallelDownloadDocument,
  strippedThumbToDataUrl,
  extractStrippedThumb,
  extractMediaDimensions,
  decodeMtprotoWaveform,
  encodeMtprotoWaveform,
  normalizeWaveformSamples,
} from './helpers/mediaHelpers'

export {
  parseMtprotoEntities,
  formatMtprotoEntities,
  parseMtprotoReplyMarkup,
  extractRichText,
  parsePageBlock,
  extractRichMessagePayload,
  parseMarkdownTable,
} from './helpers/entityRichHelpers'

export {
  extractExtraMediaInfo,
  parsePollFromMedia,
  parseMessageAction,
} from './helpers/actionPollHelpers'

export interface AccountManager extends AllAccountManagerMethods {}

export class AccountManager {
  private store: SessionStore
  private clients = new Map<string, ClientHolder>()
  private pendingAuthClients = new Map<
    string,
    { client: TelegramClient; phoneCodeHash: string; proxy?: ProxyConfig; profile?: any; is2faNeeded?: boolean }
  >()
  private pendingQrAuth?: PendingQrAuth
  private onEventCallback?: (event: string, payload: any) => void
  private avatarsDir: string
  private mediaDir: string
  private peerNotifySettings = new Map<string, { isMuted: boolean; muteUntil?: number }>()
  private globalNotifyDefaults = new Map<string, { users: boolean; chats: boolean; broadcasts: boolean }>()
  private catchingUpAccounts = new Set<string>()
  private saveNotifyTimers = new Map<string, NodeJS.Timeout>()
  private avatarCache = new Map<string, string>()
  private thumbCache = new Map<string, string>()
  private mediaCache = new Map<string, string>()
  private failedMediaKeys = new Set<string>()
  private inFlightDownloads = new Map<string, Promise<string | null>>()
  private activeMediaDownloads = new Map<string, { abort: () => void; isCancelled: () => boolean }>()
  private customEmojiCache = new Map<string, CustomEmojiPayload>()
  private inFlightCustomEmojiDownloads = new Map<string, Promise<CustomEmojiPayload | null>>()
  private stickerDataCache = new Map<string, any>()
  private inFlightStickerDownloads = new Map<string, Promise<any>>()
  private stickerDocMetaCache = new Map<string, StickerDocMeta>()
  private botButtonCache = new Map<string, Buffer>()
  private peerPhotos = new Map<string, any>()
  private peerBigPhotos = new Map<string, any>()
  private peerPhotoIds = new Map<string, string>()
  private photoIdsMetaPath: string = ''
  private savePhotoIdsTimer?: NodeJS.Timeout
  private richPhotoCache = new Map<string, { accountId: string; photo: any }>()
  private inFlightRichPhotos = new Map<string, Promise<string | null>>()
  private pendingPhotoDownloads = new Map<string, Promise<string | null>>()
  private peerAccessHashes = new Map<string, Long>()
  private rawMessagesCache = new Map<string, any>()
  private savePeerHashesTimer?: NodeJS.Timeout
  private topMessageIds = new Map<string, number>()
  private readOutboxMaxIds = new Map<string, number>()
  private contactAuditInterval?: NodeJS.Timeout
  private profileSyncInterval?: NodeJS.Timeout
  private auditQueue = new Map<string, Set<string>>()
  private lastAuditedTime = new Map<string, number>()
  private auditQueueInterval?: NodeJS.Timeout
  private auditQueueFloodWaitUntil = new Map<string, number>()
  private contactsFloodWaitUntil = new Map<string, number>()
  private manualDirectAccounts = new Set<string>()
  private monoforumPeers = new Set<string>()
  private contactPeerIds = new Map<string, Set<string>>()
  private contactItemsMap = new Map<string, Map<string, ContactItem>>()
  private contactNames = new Map<string, string>()
  public readonly contactsService: ContactsService
  public readonly channelsService: ChannelsService
  public readonly botsService: BotsService
  public readonly paymentsService: PaymentsService
  public readonly securityService: AccountSecurityService
  public readonly messagingService: MessagingService
  public readonly systemService: SystemService
  public readonly activityTrackerService: ActivityTrackerService

  constructor(store: SessionStore, onEvent?: (event: string, payload: any) => void) {
    this.store = store
    this.onEventCallback = onEvent
    this.contactsService = new ContactsService((accountId, peerId) => this.resolveInputPeer(accountId, peerId))
    this.channelsService = new ChannelsService((accountId, peerId) => this.resolveInputPeer(accountId, peerId))
    this.botsService = new BotsService((accountId, peerId) => this.resolveInputPeer(accountId, peerId))
    this.paymentsService = new PaymentsService((accountId, peerId) => this.resolveInputPeer(accountId, peerId))
    this.securityService = new AccountSecurityService((accountId, peerId) => this.resolveInputPeer(accountId, peerId))
    this.messagingService = new MessagingService((accountId, peerId) => this.resolveInputPeer(accountId, peerId))
    this.systemService = new SystemService((accountId, peerId) => this.resolveInputPeer(accountId, peerId))
    this.activityTrackerService = new ActivityTrackerService(
      this.store.getDataDirectory(),
      (event, payload) => this.onEventCallback?.(event, payload),
      () => this.store.getConfig(),
      (accountId, userId, reason) => {
        try {
          const cfg = this.store.getConfig()
          const current = cfg.ignoredUserTrackingIds || []
          if (!current.includes(userId)) {
            const next = Array.from(new Set([...current, userId]))
            this.store.updateConfig({ ignoredUserTrackingIds: next })
            Logger.info(`[AccountManager] User ${userId} auto-excluded from tracking (${reason})`)
            this.onEventCallback?.('telegram:user-tracking-changed', {
              accountId,
              userId,
              enabled: false,
              reason,
            })
          }
        } catch (err) {
          Logger.error(`[AccountManager] Failed to auto-exclude user ${userId}:`, err)
        }
      }
    )
    this.avatarsDir = path.join(this.store.getDataDirectory(), 'avatars')
    this.mediaDir = path.join(this.store.getDataDirectory(), 'media_cache')
    try {
      if (!fs.existsSync(this.avatarsDir)) fs.mkdirSync(this.avatarsDir, { recursive: true })
      if (!fs.existsSync(this.mediaDir)) fs.mkdirSync(this.mediaDir, { recursive: true })
    } catch (e) {
      Logger.warn('[AccountManager] Cache directories creation warning:', e)
    }

    this.photoIdsMetaPath = path.join(this.avatarsDir, 'avatars_meta.json')

    const config = this.store.getConfig()
    for (const savedAcc of config.accounts) {
      this.clients.set(savedAcc.id, {
        info: { ...savedAcc, status: 'connecting' },
      })
    }

    let contactAuditIndex = 0
    this.contactAuditInterval = setInterval(() => {
      const activeHolders = Array.from(this.clients.entries()).filter(
        ([_, holder]) => holder?.info?.status === 'connected' && !holder?.info?.isBot
      )
      if (activeHolders.length === 0) return
      const [accId] = activeHolders[contactAuditIndex % activeHolders.length]
      contactAuditIndex++
      this.syncAndAuditContacts(accId).catch(() => {})
    }, 90 * 1000)
    if (this.contactAuditInterval.unref) this.contactAuditInterval.unref()

    this.profileSyncInterval = setInterval(() => {
      this.syncAllActiveAccountsProfile().catch(() => {})
    }, 10 * 60 * 1000)
    if (this.profileSyncInterval.unref) this.profileSyncInterval.unref()

    this.startAuditQueueProcessor()

    const cachePurgeTimer = setInterval(() => {
      this.purgeStaleCaches()
    }, 3 * 60 * 1000)
    if (cachePurgeTimer.unref) cachePurgeTimer.unref()
  }
}

Object.assign(AccountManager.prototype, ...ALL_ACCOUNT_MANAGER_MIXINS)
