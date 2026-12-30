import { ipcContract } from './ipcContract'
import type { MtprotoDynamicParams, MtprotoDynamicResult } from './ipcTypes'

export const rawRpcApiPart9 = {
  toncenterGetStreamingUrlRaw: (accountId: string, params: MtprotoDynamicParams = {}): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:toncenter:get-streaming-url-raw', { accountId, ...params }),
  walletDisableBackupRaw: (accountId: string, params: MtprotoDynamicParams = {}): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:wallet:disable-backup-raw', { accountId, ...params }),
  walletEnableBackupRaw: (accountId: string, params: MtprotoDynamicParams = {}): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:wallet:enable-backup-raw', { accountId, ...params }),
  walletExportSecretPhraseRaw: (accountId: string, params: MtprotoDynamicParams = {}): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:wallet:export-secret-phrase-raw', { accountId, ...params }),
  walletFetchEncryptedSecretPhrasePartRaw: (accountId: string, params: MtprotoDynamicParams = {}): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:wallet:fetch-encrypted-secret-phrase-part-raw', { accountId, ...params }),
  walletGetBackupHolderDcsRaw: (accountId: string, params: MtprotoDynamicParams = {}): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:wallet:get-backup-holder-dcs-raw', { accountId, ...params }),
  walletGetExistingWaltBalanceRaw: (accountId: string, params: MtprotoDynamicParams = {}): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:wallet:get-existing-walt-balance-raw', { accountId, ...params }),
  walletGetGaslessInfoRaw: (accountId: string, params: MtprotoDynamicParams = {}): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:wallet:get-gasless-info-raw', { accountId, ...params }),
  walletGetNftsRaw: (accountId: string, params: MtprotoDynamicParams = {}): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:wallet:get-nfts-raw', { accountId, ...params }),
  walletGetProofChallengeRaw: (accountId: string, params: MtprotoDynamicParams = {}): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:wallet:get-proof-challenge-raw', { accountId, ...params }),
  walletGetStateRaw: (accountId: string, params: MtprotoDynamicParams = {}): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:wallet:get-state-raw', { accountId, ...params }),
  walletGetTransactionsRaw: (accountId: string, params: MtprotoDynamicParams = {}): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:wallet:get-transactions-raw', { accountId, ...params }),
  walletGetTransactionsByIDsRaw: (accountId: string, params: MtprotoDynamicParams = {}): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:wallet:get-transactions-by-i-ds-raw', { accountId, ...params }),
  walletGetTransactionsByMsgHashRaw: (accountId: string, params: MtprotoDynamicParams = {}): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:wallet:get-transactions-by-msg-hash-raw', { accountId, ...params }),
  walletGetUserAddressesRaw: (accountId: string, params: MtprotoDynamicParams = {}): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:wallet:get-user-addresses-raw', { accountId, ...params }),
  walletReplaceWalletRaw: (accountId: string, params: MtprotoDynamicParams = {}): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:wallet:replace-wallet-raw', { accountId, ...params }),
  walletSendTransferRaw: (accountId: string, params: MtprotoDynamicParams = {}): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:wallet:send-transfer-raw', { accountId, ...params }),
  walletSetCardStickersRaw: (accountId: string, params: MtprotoDynamicParams = {}): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:wallet:set-card-stickers-raw', { accountId, ...params }),
  walletTonConnectClaimRequestRaw: (accountId: string, params: MtprotoDynamicParams = {}): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:wallet:ton-connect-claim-request-raw', { accountId, ...params }),
  walletTonConnectCloseSessionRaw: (accountId: string, params: MtprotoDynamicParams = {}): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:wallet:ton-connect-close-session-raw', { accountId, ...params }),
  walletTonConnectCreateSessionRaw: (accountId: string, params: MtprotoDynamicParams = {}): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:wallet:ton-connect-create-session-raw', { accountId, ...params }),
  walletTonConnectGetPendingRaw: (accountId: string, params: MtprotoDynamicParams = {}): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:wallet:ton-connect-get-pending-raw', { accountId, ...params }),
  walletTonConnectGetSessionsRaw: (accountId: string, params: MtprotoDynamicParams = {}): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:wallet:ton-connect-get-sessions-raw', { accountId, ...params }),
  walletTonConnectNextEventIdRaw: (accountId: string, params: MtprotoDynamicParams = {}): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:wallet:ton-connect-next-event-id-raw', { accountId, ...params }),
  walletTonConnectRegisterKeyRaw: (accountId: string, params: MtprotoDynamicParams = {}): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:wallet:ton-connect-register-key-raw', { accountId, ...params }),
  walletTonConnectSubmitConnectResultRaw: (accountId: string, params: MtprotoDynamicParams = {}): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:wallet:ton-connect-submit-connect-result-raw', { accountId, ...params }),
  walletTonConnectSubmitResponseRaw: (accountId: string, params: MtprotoDynamicParams = {}): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:wallet:ton-connect-submit-response-raw', { accountId, ...params }),
  channelsEditChannelNewsRaw: (accountId: string, channelId: string, news: boolean): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:channels:edit-channel-news-raw', { accountId, channelId, news }),
  botsEditProfileWidgetChatDataRaw: (accountId: string, params: { userId: string | any; chatData: string }): Promise<boolean> =>
    ipcContract.invoke('telegram:bots:edit-profile-widget-chat-data-raw', { accountId, ...params }),
  botsEditProfileWidgetDataRaw: (accountId: string, params: { publicData: string; cacheTime?: number }): Promise<boolean> =>
    ipcContract.invoke('telegram:bots:edit-profile-widget-data-raw', { accountId, ...params }),
  botsGetProfileWidgetPublicDataRaw: (accountId: string, params: { botId: string | any; hash?: bigint | number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:bots:get-profile-widget-public-data-raw', { accountId, ...params }),
  botsGetProfileWidgetQueryAnswerRaw: (accountId: string, params: { botId: string | any; queryType?: any; data: Uint8Array | string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:bots:get-profile-widget-query-answer-raw', { accountId, ...params }),
  botsSetBotSettingsRaw: (accountId: string, params: MtprotoDynamicParams = {}): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:bots:set-bot-settings-raw', { accountId, ...params }),
  accountRequestSimBindRaw: (accountId: string, settings?: MtprotoDynamicParams): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:account:request-sim-bind-raw', { accountId, settings }),
  accountRequestSimBindNativeRaw: (accountId: string): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:account:request-sim-bind-native-raw', { accountId }),
  accountConfirmSimBindRaw: (accountId: string, phoneCodeHash: string, phoneCode: string, sim?: MtprotoDynamicParams): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:account:confirm-sim-bind-raw', { accountId, phoneCodeHash, phoneCode, sim }),
  accountConfirmSimBindNativeRaw: (
    accountId: string,
    params: { nonce: string; status: MtprotoDynamicParams },
  ): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:account:confirm-sim-bind-native-raw', { accountId, ...params }),
  accountRequestSimBindOutboundRaw: (accountId: string): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:account:request-sim-bind-outbound-raw', { accountId }),
  accountConfirmSimBindOutboundRaw: (accountId: string, token: string): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:account:confirm-sim-bind-outbound-raw', { accountId, token }),
  accountGetSimBindStateRaw: (accountId: string): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:account:get-sim-bind-state-raw', { accountId }),
  accountReportSimStateRaw: (accountId: string, params: MtprotoDynamicParams = {}): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:account:report-sim-state-raw', { accountId, ...params }),
  accountReportSimStatusRaw: (
    accountId: string,
    params: { status: MtprotoDynamicParams },
  ): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:account:report-sim-status-raw', { accountId, ...params }),
  accountReportSimBindDiagnosticsRaw: (accountId: string, events: MtprotoDynamicParams[] = []): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:account:report-sim-bind-diagnostics-raw', { accountId, events }),
  paymentsAcceptStarGiftOnchainOfferRaw: (accountId: string, offerMsgId: number): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:accept-star-gift-onchain-offer-raw', { accountId, offerMsgId }),
  paymentsBuyStarGiftOnchainRaw: (accountId: string, params: MtprotoDynamicParams): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:buy-star-gift-onchain-raw', { accountId, ...params }),
  paymentsCancelStarGiftOnchainOfferRaw: (accountId: string, offerMsgId: number): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:cancel-star-gift-onchain-offer-raw', { accountId, offerMsgId }),
  paymentsCancelStarGiftOnchainSaleRaw: (accountId: string, slug: string): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:cancel-star-gift-onchain-sale-raw', { accountId, slug }),
  paymentsDeclineStarGiftOnchainOfferRaw: (accountId: string, offerMsgId: number): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:decline-star-gift-onchain-offer-raw', { accountId, offerMsgId }),
  paymentsGetResaleStarGiftsMergedRaw: (accountId: string, params: MtprotoDynamicParams = {}): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:get-resale-star-gifts-merged-raw', { accountId, ...params }),
  paymentsGetUnlistedStarGiftsRaw: (
    accountId: string,
    params: {
      offerable?: boolean
      giftIds?: Array<number | string>
      attributes?: MtprotoDynamicParams[]
      giftNum?: number
      offset?: string
      limit?: number
    } = {},
  ): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:get-unlisted-star-gifts-raw', { accountId, ...params }),
  paymentsSendStarGiftOnchainOfferRaw: (accountId: string, params: MtprotoDynamicParams): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:send-star-gift-onchain-offer-raw', { accountId, ...params }),
  paymentsUpdateStarGiftOnchainPriceRaw: (accountId: string, slug: string, amount: bigint | number): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:update-star-gift-onchain-price-raw', { accountId, slug, amount }),
  paymentsWithdrawStarsRevenueToWalletRaw: (accountId: string, params: MtprotoDynamicParams = {}): Promise<boolean> =>
    ipcContract.invoke('telegram:payments:withdraw-stars-revenue-to-wallet-raw', { accountId, ...params }),
  messagesEditInlineBotMessageWidgetDataRaw: (accountId: string, params: MtprotoDynamicParams): Promise<boolean> =>
    ipcContract.invoke('telegram:messages:edit-inline-bot-message-widget-data-raw', { accountId, ...params }),
  messagesEditMessageWidgetDataRaw: (accountId: string, params: MtprotoDynamicParams): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:edit-message-widget-data-raw', { accountId, ...params }),
  messagesEditWidgetDataRaw: (accountId: string, params: MtprotoDynamicParams): Promise<boolean> =>
    ipcContract.invoke('telegram:messages:edit-widget-data-raw', { accountId, ...params }),
  messagesGetBotWidgetQueryAnswerRaw: (accountId: string, params: MtprotoDynamicParams): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-bot-widget-query-answer-raw', { accountId, ...params }),
  messagesSetBotWidgetQueryAnswerRaw: (accountId: string, params: MtprotoDynamicParams): Promise<boolean> =>
    ipcContract.invoke('telegram:messages:set-bot-widget-query-answer-raw', { accountId, ...params }),
  messagesGetWidgetPublicDataRaw: (accountId: string, params: MtprotoDynamicParams): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-widget-public-data-raw', { accountId, ...params }),
  messagesInviteUsersToBotRaw: (accountId: string, params: { botId: string; userIds: string[] }): Promise<boolean> =>
    ipcContract.invoke('telegram:messages:invite-users-to-bot-raw', { accountId, ...params }),
  messagesGetTranscriptionLangsRaw: (accountId: string, peerId?: string): Promise<string[]> =>
    ipcContract.invoke('telegram:messages:get-transcription-langs-raw', { accountId, peerId }),
  messagesGetTranscriptionModelsRaw: (accountId: string, version = 0): Promise<Array<MtprotoDynamicResult>> =>
    ipcContract.invoke('telegram:messages:get-transcription-models-raw', { accountId, version }),
  messagesTranscribeAudioFileRaw: (accountId: string, file: any): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:transcribe-audio-file-raw', { accountId, file }),
  messagesGetVoipModelsRaw: (accountId: string, version = 0): Promise<Array<MtprotoDynamicResult>> =>
    ipcContract.invoke('telegram:messages:get-voip-models-raw', { accountId, version }),
  messagesReportFeedEventsRaw: (accountId: string, events: any[] = []): Promise<boolean> =>
    ipcContract.invoke('telegram:messages:report-feed-events-raw', { accountId, events }),
  messagesReportNotSpamRaw: (accountId: string, peerId: string): Promise<boolean> =>
    ipcContract.invoke('telegram:messages:report-not-spam-raw', { accountId, peerId }),
  walletGetStakingInfoRaw: (accountId: string): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:wallet:get-staking-info-raw', { accountId }),
  walletStakeRaw: (accountId: string, params: MtprotoDynamicParams = {}): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:wallet:stake-raw', { accountId, ...params }),
  walletUnstakeRaw: (accountId: string, params: MtprotoDynamicParams = {}): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:wallet:unstake-raw', { accountId, ...params }),
  aicomposeSetChatStyleRaw: (accountId: string, peerId: string, style?: any): Promise<boolean> =>
    ipcContract.invoke('telegram:aicompose:set-chat-style-raw', { accountId, peerId, style }),
  feedGetFeedRaw: (accountId: string, params: MtprotoDynamicParams = {}): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:feed:get-feed-raw', { accountId, ...params }),
  feedGetForYouRaw: (accountId: string, params: MtprotoDynamicParams = {}): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:feed:get-for-you-raw', { accountId, ...params }),
  feedGetHiddenChannelsRaw: (accountId: string, params: MtprotoDynamicParams = {}): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:feed:get-hidden-channels-raw', { accountId, ...params }),
  feedGetInterestCategoriesRaw: (accountId: string, hash?: bigint | number): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:feed:get-interest-categories-raw', { accountId, hash }),
  feedGetSettingsRaw: (accountId: string): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:feed:get-settings-raw', { accountId }),
  feedGetSponsoredMessagesRaw: (accountId: string, forYou?: boolean): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:feed:get-sponsored-messages-raw', { accountId, forYou }),
  feedLikePostRaw: (accountId: string, peerId: string, msgId: number): Promise<boolean> =>
    ipcContract.invoke('telegram:feed:like-post-raw', { accountId, peerId, msgId }),
  feedDislikePostRaw: (accountId: string, peerId: string, msgId: number): Promise<boolean> =>
    ipcContract.invoke('telegram:feed:dislike-post-raw', { accountId, peerId, msgId }),
  feedReadFeedRaw: (accountId: string, filterId: number, maxPosition: any): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:feed:read-feed-raw', { accountId, filterId, maxPosition }),
  feedSetChannelHiddenRaw: (accountId: string, channelId: string, hidden: boolean): Promise<boolean> =>
    ipcContract.invoke('telegram:feed:set-channel-hidden-raw', { accountId, channelId, hidden }),
  feedSetExpandedViewRaw: (accountId: string, expandedView: boolean): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:feed:set-expanded-view-raw', { accountId, expandedView }),
  feedSetForYouSettingsRaw: (accountId: string, params: MtprotoDynamicParams = {}): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:feed:set-for-you-settings-raw', { accountId, ...params }),
  feedSetInterestCategoriesRaw: (accountId: string, categoryIds: number[]): Promise<boolean> =>
    ipcContract.invoke('telegram:feed:set-interest-categories-raw', { accountId, categoryIds }),
  feedSetSelectedTabRaw: (accountId: string, openAdded: boolean): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:feed:set-selected-tab-raw', { accountId, openAdded }),
  feedTranslatePostsRaw: (accountId: string, posts: any[], toLang: string): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:feed:translate-posts-raw', { accountId, posts, toLang }),
  getChannelBoostStatusDirect: (accountId: string, channelId: string): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:get-channel-boost-status', { accountId, channelId }),
  messagesEditForumTopicDirect: (accountId: string, chatId: string, topicId: number, options: MtprotoDynamicParams): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:edit-forum-topic', { accountId, chatId, topicId, options }),
  messagesEditMessageDirect: (accountId: string, chatId: string, messageId: number, text: string): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:edit-message', { accountId, chatId, messageId, text }),
  messagesEditQuickReplyShortcutDirect: (accountId: string, shortcutId: number, shortcut: string): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:edit-quick-reply-shortcut', { accountId, shortcutId, shortcut }),
  messagesExportChatInviteDirect: (accountId: string, chatId: string): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:export-chat-invite', { accountId, chatId }),
  messagesForwardMessagesDirect: (accountId: string, fromChatId: string, toChatId: string, messageIds: number[], options?: MtprotoDynamicParams): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:forward-messages', { accountId, fromChatId, toChatId, messageIds, options }),
  messagesGetAllDraftsDirect: (accountId: string): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-all-drafts', { accountId }),
  messagesGetAvailableReactionsDirect: (accountId: string, hash = 0): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-available-reactions', { accountId, hash }),
  messagesGetCommonChatsDirect: (accountId: string, userId: string, limit = 50): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-common-chats', { accountId, userId, limit }),
  messagesGetDefaultHistoryTtlDirect: (accountId: string): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-default-history-ttl', { accountId }),
  messagesGetDhConfigDirect: (accountId: string, version = 0, randomLength = 256): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:messages:get-dh-config', { accountId, version, randomLength }),
}
