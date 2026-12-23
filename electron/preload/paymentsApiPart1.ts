import { ipcRenderer } from 'electron'
import type { MtprotoDynamicResult } from './ipcTypes'
import type {
  StarGiftItem,
  BusinessProfile,
  BusinessChatLink,
  BusinessWorkHours,
  StarsStatusPayload,
  StarsTransactionItem,
} from '../telegram/types'

export const paymentsApiPart1 = {
  getBusinessProfile: (accountId: string): Promise<BusinessProfile> =>
    ipcRenderer.invoke('telegram:get-business-profile', { accountId }),
  updateBusinessIntro: (
    accountId: string,
    intro: { title: string; description: string } | null
  ): Promise<boolean> =>
    ipcRenderer.invoke('telegram:update-business-intro', { accountId, intro }),
  updateBusinessWorkHours: (
    accountId: string,
    workHours: BusinessWorkHours | null
  ): Promise<boolean> =>
    ipcRenderer.invoke('telegram:update-business-work-hours', { accountId, workHours }),
  updateBusinessLocation: (
    accountId: string,
    location: { address: string; lat?: number; long?: number } | null
  ): Promise<boolean> =>
    ipcRenderer.invoke('telegram:update-business-location', { accountId, location }),
  updateBusinessGreetingMessage: (
    accountId: string,
    greeting: { shortcutId: number; noActivityDays?: number } | null
  ): Promise<boolean> =>
    ipcRenderer.invoke('telegram:update-business-greeting-message', { accountId, greeting }),
  updateBusinessAwayMessage: (
    accountId: string,
    away: { shortcutId: number; offlineOnly?: boolean; schedule?: string } | null
  ): Promise<boolean> =>
    ipcRenderer.invoke('telegram:update-business-away-message', { accountId, away }),
  createBusinessChatLink: (
    accountId: string,
    link: { message: string; title?: string }
  ): Promise<BusinessChatLink> =>
    ipcRenderer.invoke('telegram:create-business-chat-link', { accountId, link }),
  deleteBusinessChatLink: (accountId: string, slug: string): Promise<boolean> =>
    ipcRenderer.invoke('telegram:delete-business-chat-link', { accountId, slug }),
  editBusinessChatLink: (
    accountId: string,
    slug: string,
    link: { message: string; title?: string }
  ): Promise<BusinessChatLink> =>
    ipcRenderer.invoke('telegram:edit-business-chat-link', { accountId, slug, link }),
  getSavedStarGifts: (accountId: string, userId?: string): Promise<StarGiftItem[]> =>
    ipcRenderer.invoke('telegram:get-star-gifts', { accountId, userId }),
  getStarGifts: (accountId: string): Promise<StarGiftItem[]> =>
    ipcRenderer.invoke('telegram:get-star-gift-catalog', { accountId }),
  getStarGiftMedia: (
    accountId: string,
    documentId: string,
    rawDoc?: any
  ): Promise<{ format: 'lottie' | 'video' | 'image'; data?: any; url?: string } | null> =>
    ipcRenderer.invoke('telegram:get-star-gift-media', { accountId, documentId, rawDoc }),
  getStarGiftCollectionTraits: (
    accountId: string,
    slug?: string,
    title?: string
  ): Promise<{
    models: Array<{ name: string; rarityPercent: number; isSelected?: boolean; documentId?: string; iconEmoji?: string }>;
    backdrops: Array<{ name: string; rarityPercent: number; centerColor: string; edgeColor: string; isSelected?: boolean }>;
    symbols: Array<{ name: string; rarityPercent: number; isSelected?: boolean; iconEmoji?: string }>;
  }> =>
    ipcRenderer.invoke('telegram:get-star-gift-collection-traits', { accountId, slug, title }),
  convertStarGift: (
    accountId: string,
    stargiftMsgId: number
  ): Promise<{ success: boolean; result?: any; error?: string }> =>
    ipcRenderer.invoke('telegram:convert-star-gift', { accountId, stargiftMsgId }),
  toggleSaveStarGift: (
    accountId: string,
    stargiftMsgId: number,
    unsave: boolean
  ): Promise<{ success: boolean; error?: string }> =>
    ipcRenderer.invoke('telegram:toggle-save-star-gift', { accountId, stargiftMsgId, unsave }),
  getStarsSubscriptions: (
    accountId: string,
    peerId?: string,
    offset?: string
  ): Promise<MtprotoDynamicResult> =>
    ipcRenderer.invoke('telegram:get-stars-subscriptions', { accountId, peerId, offset }),
  changeStarsSubscription: (
    accountId: string,
    peerId: string,
    subscriptionId: string,
    canceled: boolean
  ): Promise<boolean> =>
    ipcRenderer.invoke('telegram:change-stars-subscription', { accountId, peerId, subscriptionId, canceled }),
  getGiveawayInfo: (
    accountId: string,
    peerId: string,
    msgId: number
  ): Promise<MtprotoDynamicResult> =>
    ipcRenderer.invoke('telegram:get-giveaway-info', { accountId, peerId, msgId }),
  checkCanSendGift: (
    accountId: string,
    giftId: string | number
  ): Promise<boolean> =>
    ipcRenderer.invoke('telegram:check-can-send-gift', { accountId, giftId }),
  sendPaidReaction: (
    accountId: string,
    chatId: string,
    messageId: number,
    count: number,
    isPrivate?: boolean
  ): Promise<boolean> =>
    ipcRenderer.invoke('telegram:send-paid-reaction', { accountId, chatId, messageId, count, isPrivate }),
  togglePaidReactionPrivacy: (
    accountId: string,
    chatId: string,
    messageId: number,
    isPrivate: boolean
  ): Promise<boolean> =>
    ipcRenderer.invoke('telegram:toggle-paid-reaction-privacy', { accountId, chatId, messageId, isPrivate }),
  sendPaidMedia: (
    accountId: string,
    chatId: string,
    starsAmount: number,
    media: any[],
    caption?: string,
    payload?: string
  ): Promise<{ success: boolean; result?: any; error?: string }> =>
    ipcRenderer.invoke('telegram:send-paid-media', { accountId, chatId, starsAmount, media, caption, payload }),
  getStarsStatus: (accountId: string): Promise<StarsStatusPayload> =>
    ipcRenderer.invoke('telegram:get-stars-status', { accountId }),
  getStarsTransactions: (
    accountId: string,
    offset?: string,
    limit?: number
  ): Promise<StarsTransactionItem[]> =>
    ipcRenderer.invoke('telegram:get-stars-transactions', { accountId, offset, limit }),
  getSponsoredMessages: (accountId: string, peerId: string, msgId?: number): Promise<Record<string, unknown>> =>
    ipcRenderer.invoke('telegram:get-sponsored-messages', { accountId, peerId, msgId }),
  viewSponsoredMessage: (accountId: string, randomIdHex: string): Promise<boolean> =>
    ipcRenderer.invoke('telegram:view-sponsored-message', { accountId, randomIdHex }),
  clickSponsoredMessage: (
    accountId: string,
    randomIdHex: string,
    media = false,
    fullscreen = false
  ): Promise<boolean> =>
    ipcRenderer.invoke('telegram:click-sponsored-message', {
      accountId,
      randomIdHex,
      media,
      fullscreen,
    }),
  reportSponsoredMessage: (
    accountId: string,
    randomIdHex: string,
    optionHex: string
  ): Promise<Record<string, unknown>> =>
    ipcRenderer.invoke('telegram:report-sponsored-message', {
      accountId,
      randomIdHex,
      optionHex,
    }),
  toggleSponsoredMessages: (accountId: string, enabled: boolean): Promise<boolean> =>
    ipcRenderer.invoke('telegram:toggle-sponsored-messages', { accountId, enabled }),
  restrictSponsoredMessages: (
    accountId: string,
    channelId: string,
    restricted: boolean
  ): Promise<boolean> =>
    ipcRenderer.invoke('telegram:restrict-sponsored-messages', {
      accountId,
      channelId,
      restricted,
    }),
  getCollectibleInfo: (
    accountId: string,
    query: string,
    type: 'username' | 'phone' = 'username'
  ): Promise<Record<string, unknown>> =>
    ipcRenderer.invoke('telegram:get-collectible-info', { accountId, query, type }),
  performTonApiRequest: (
    accountId: string,
    endpoint: string,
    isPost = false,
    query?: string,
    payload?: string
  ): Promise<Record<string, unknown>> =>
    ipcRenderer.invoke('telegram:perform-ton-api-request', {
      accountId,
      endpoint,
      isPost,
      query,
      payload,
    }),
  getTonStreamingUrl: (accountId: string): Promise<Record<string, unknown>> =>
    ipcRenderer.invoke('telegram:get-ton-streaming-url', { accountId }),
  getOnrampProviders: (accountId: string, cryptoCurrency?: string): Promise<Array<Record<string, unknown>>> =>
    ipcRenderer.invoke('telegram:get-onramp-providers', { accountId, cryptoCurrency }),
  getOnrampBaseCurrencies: (
    accountId: string,
    provider: string,
    cryptoCurrency: string
  ): Promise<string[]> =>
    ipcRenderer.invoke('telegram:get-onramp-base-currencies', { accountId, provider, cryptoCurrency }),
  getOnrampAvailability: (
    accountId: string,
    provider: string,
    cryptoCurrency: string,
    baseCurrency?: string
  ): Promise<Record<string, unknown>> =>
    ipcRenderer.invoke('telegram:get-onramp-availability', { accountId, provider, cryptoCurrency, baseCurrency }),
  getOnrampLimits: (
    accountId: string,
    provider: string,
    cryptoCurrency: string,
    baseCurrency: string,
    paymentMethod?: string
  ): Promise<Record<string, unknown>> =>
    ipcRenderer.invoke('telegram:get-onramp-limits', { accountId, provider, cryptoCurrency, baseCurrency, paymentMethod }),
  getOnrampQuote: (
    accountId: string,
    provider: string,
    cryptoCurrency: string,
    baseCurrency: string,
    baseAmount?: string,
    cryptoAmount?: string,
    paymentMethod?: string
  ): Promise<Record<string, unknown>> =>
    ipcRenderer.invoke('telegram:get-onramp-quote', { accountId, provider, cryptoCurrency, baseCurrency, baseAmount, cryptoAmount, paymentMethod }),
  createOnrampSession: (
    accountId: string,
    provider: string,
    cryptoCurrency: string,
    address: string,
    options?: Record<string, unknown>
  ): Promise<Record<string, unknown>> =>
    ipcRenderer.invoke('telegram:create-onramp-session', { accountId, provider, cryptoCurrency, address, options }),
  getWalletState: (accountId: string): Promise<Record<string, unknown>> =>
    ipcRenderer.invoke('telegram:get-wallet-state', { accountId }),
  getWalletUserAddresses: (
    accountId: string,
    userIds: string[],
    addresses: string[],
    force = false
  ): Promise<Record<string, unknown>> =>
    ipcRenderer.invoke('telegram:get-wallet-user-addresses', { accountId, userIds, addresses, force }),
  getWalletTransactions: (
    accountId: string,
    offset = '',
    limit = 50,
    inbound = true,
    outbound = true
  ): Promise<Record<string, unknown>> =>
    ipcRenderer.invoke('telegram:get-wallet-transactions', { accountId, offset, limit, inbound, outbound }),
  getWalletNfts: (accountId: string, offset = '', limit = 50): Promise<Record<string, unknown>> =>
    ipcRenderer.invoke('telegram:get-wallet-nfts', { accountId, offset, limit }),
  getTonConnectSessions: (accountId: string): Promise<Array<Record<string, unknown>>> =>
    ipcRenderer.invoke('telegram:get-ton-connect-sessions', { accountId }),
}
