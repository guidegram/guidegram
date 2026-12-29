import { ipcContract } from './ipcContract'
import type { MtprotoDynamicParams, MtprotoDynamicResult } from './ipcTypes'

export const rawRpcApiPart7 = {
  paymentsEditConnectedStarRefBotRaw: (accountId: string, params: { peerId: string; link: string; revoked?: boolean }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:edit-connected-star-ref-bot-raw', { accountId, ...params }),
  paymentsExportInvoiceRaw: (accountId: string, params: { invoiceMedia: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:export-invoice-raw', { accountId, ...params }),
  paymentsFulfillStarsSubscriptionRaw: (accountId: string, params: { peerId: string; subscriptionId: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:fulfill-stars-subscription-raw', { accountId, ...params }),
  paymentsGetBankCardDataRaw: (accountId: string, params: { number: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:get-bank-card-data-raw', { accountId, ...params }),
  paymentsGetConnectedStarRefBotRaw: (accountId: string, params: { peerId: string; botId: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:get-connected-star-ref-bot-raw', { accountId, ...params }),
  paymentsGetConnectedStarRefBotsRaw: (accountId: string, params: { peerId: string; offsetDate?: number; offsetLink?: string; limit?: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:get-connected-star-ref-bots-raw', { accountId, ...params }),
  paymentsGetCraftStarGiftsRaw: (accountId: string, params: { giftId: bigint | number | string; offset?: string; limit?: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:get-craft-star-gifts-raw', { accountId, ...params }),
  paymentsGetCurrencyRatesRaw: (accountId: string): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:get-currency-rates-raw', { accountId }),
  paymentsGetGiveawayInfoRaw: (accountId: string, params: { peerId: string; msgId: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:get-giveaway-info-raw', { accountId, ...params }),
  paymentsGetOnrampAvailabilityRaw: (accountId: string, params: { provider: string; cryptoCurrency: string; baseCurrency?: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:get-onramp-availability-raw', { accountId, ...params }),
  paymentsGetOnrampBaseCurrenciesRaw: (accountId: string, params: { provider: string; cryptoCurrency: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:get-onramp-base-currencies-raw', { accountId, ...params }),
  paymentsGetOnrampLimitsRaw: (accountId: string, params: { provider: string; cryptoCurrency: string; baseCurrency: string; paymentMethod?: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:get-onramp-limits-raw', { accountId, ...params }),
  paymentsGetOnrampProvidersRaw: (accountId: string, params?: { cryptoCurrency?: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:get-onramp-providers-raw', { accountId, ...params }),
  paymentsGetOnrampQuoteRaw: (accountId: string, params: { provider: string; cryptoCurrency: string; baseCurrency: string; baseAmount?: string; cryptoAmount?: string; paymentMethod?: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:get-onramp-quote-raw', { accountId, ...params }),
  paymentsGetPaymentFormRaw: (accountId: string, params: { invoice: string | MtprotoDynamicParams; themeParams?: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:get-payment-form-raw', { accountId, ...params }),
  paymentsGetPaymentReceiptRaw: (accountId: string, params: { peerId: string; msgId: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:get-payment-receipt-raw', { accountId, ...params }),
  paymentsGetPremiumGiftCodeOptionsRaw: (accountId: string, params?: { boostPeerId?: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:get-premium-gift-code-options-raw', { accountId, ...params }),
  paymentsGetResaleStarGiftsRaw: (accountId: string, params: { giftId: bigint | number | string; offset?: string; limit?: number; [key: string]: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:get-resale-star-gifts-raw', { accountId, ...params }),
  paymentsGetSavedInfoRaw: (accountId: string): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:get-saved-info-raw', { accountId }),
  paymentsGetSavedStarGiftRaw: (accountId: string, params: { stargift: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:get-saved-star-gift-raw', { accountId, ...params }),
  paymentsGetSavedStarGiftsRaw: (accountId: string, params?: { peerId?: string; [key: string]: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:get-saved-star-gifts-raw', { accountId, ...params }),
  paymentsGetStarGiftActiveAuctionsRaw: (accountId: string, params?: { hash?: bigint | number | string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:get-star-gift-active-auctions-raw', { accountId, ...params }),
  paymentsGetStarGiftAuctionAcquiredGiftsRaw: (accountId: string, params: { giftId: bigint | number | string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:get-star-gift-auction-acquired-gifts-raw', { accountId, ...params }),
  paymentsGetStarGiftAuctionStateRaw: (accountId: string, params: { auction: any; version?: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:get-star-gift-auction-state-raw', { accountId, ...params }),
  paymentsGetStarGiftCollectionsRaw: (accountId: string, params?: { peerId?: string; hash?: bigint | number | string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:get-star-gift-collections-raw', { accountId, ...params }),
  paymentsGetStarGiftUpgradeAttributesRaw: (accountId: string, params: { giftId: bigint | number | string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:get-star-gift-upgrade-attributes-raw', { accountId, ...params }),
  paymentsGetStarGiftUpgradePreviewRaw: (accountId: string, params: { giftId: bigint | number | string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:get-star-gift-upgrade-preview-raw', { accountId, ...params }),
  paymentsGetStarGiftWithdrawalUrlRaw: (accountId: string, params: { stargift: any; password?: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:get-star-gift-withdrawal-url-raw', { accountId, ...params }),
  paymentsGetStarGiftsRaw: (accountId: string, params?: { hash?: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:get-star-gifts-raw', { accountId, ...params }),
  paymentsGetStarsGiftOptionsRaw: (accountId: string, params?: { userId?: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:get-stars-gift-options-raw', { accountId, ...params }),
  paymentsGetStarsGiveawayOptionsRaw: (accountId: string): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:get-stars-giveaway-options-raw', { accountId }),
  paymentsGetStarsRevenueAdsAccountUrlRaw: (accountId: string, params: { peerId: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:get-stars-revenue-ads-account-url-raw', { accountId, ...params }),
  paymentsGetStarsRevenueStatsRaw: (accountId: string, params: { peerId: string; dark?: boolean }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:get-stars-revenue-stats-raw', { accountId, ...params }),
  paymentsGetStarsRevenueWithdrawalUrlRaw: (accountId: string, params: { peerId: string; stars?: bigint | number | string; password?: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:get-stars-revenue-withdrawal-url-raw', { accountId, ...params }),
  paymentsGetStarsStatusRaw: (accountId: string, params?: { peerId?: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:get-stars-status-raw', { accountId, ...params }),
  paymentsGetStarsSubscriptionsRaw: (accountId: string, params?: { peerId?: string; offset?: string; missingBalance?: boolean }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:get-stars-subscriptions-raw', { accountId, ...params }),
  paymentsGetStarsTopupOptionsRaw: (accountId: string): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:get-stars-topup-options-raw', { accountId }),
  paymentsGetStarsTransactionsRaw: (accountId: string, params?: { peerId?: string; offset?: string; limit?: number; inbound?: boolean; outbound?: boolean; ascending?: boolean; subscriptionId?: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:get-stars-transactions-raw', { accountId, ...params }),
  paymentsGetStarsTransactionsByIDRaw: (accountId: string, params: { peerId: string; id: string[] }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:get-stars-transactions-by-id-raw', { accountId, ...params }),
  paymentsGetSuggestedStarRefBotsRaw: (accountId: string, params?: { peerId?: string; offset?: string; limit?: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:get-suggested-star-ref-bots-raw', { accountId, ...params }),
  paymentsGetUniqueStarGiftRaw: (accountId: string, params: { slug: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:get-unique-star-gift-raw', { accountId, ...params }),
  paymentsGetUniqueStarGiftValueInfoRaw: (accountId: string, params: { slug: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:get-unique-star-gift-value-info-raw', { accountId, ...params }),
  paymentsLaunchPrepaidGiveawayRaw: (accountId: string, params: { peerId: string; giveawayId: bigint | number | string; purpose: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:launch-prepaid-giveaway-raw', { accountId, ...params }),
  paymentsRefundStarsChargeRaw: (accountId: string, params: { userId: string; chargeId: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:refund-stars-charge-raw', { accountId, ...params }),
  paymentsReorderStarGiftCollectionsRaw: (accountId: string, params: { peerId: string; order: number[] }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:reorder-star-gift-collections-raw', { accountId, ...params }),
  paymentsResolveStarGiftOfferRaw: (accountId: string, params: { offerMsgId: number; decline?: boolean }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:resolve-star-gift-offer-raw', { accountId, ...params }),
  paymentsSaveStarGiftRaw: (accountId: string, params: { stargift: any; unsave?: boolean }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:save-star-gift-raw', { accountId, ...params }),
  paymentsSendPaymentFormRaw: (accountId: string, params: { formId: bigint | number | any; invoice: string | MtprotoDynamicParams; credentials: any; requestedInfoId?: string; shippingOptionId?: string; tipAmount?: bigint | number | any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:send-payment-form-raw', { accountId, ...params }),
  paymentsSendStarGiftOfferRaw: (accountId: string, params: { peerId: string; slug: string; price: any; duration?: number; randomId?: bigint | number | any; allowPaidStars?: bigint | number | any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:send-star-gift-offer-raw', { accountId, ...params }),
  paymentsSendStarsFormRaw: (accountId: string, params: { formId: bigint | number | any; invoice: string | MtprotoDynamicParams }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:send-stars-form-raw', { accountId, ...params }),
  paymentsToggleChatStarGiftNotificationsRaw: (accountId: string, params: { peerId: string; enabled?: boolean }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:toggle-chat-star-gift-notifications-raw', { accountId, ...params }),
  paymentsToggleStarGiftsPinnedToTopRaw: (accountId: string, params: { peerId: string; stargift: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:toggle-star-gifts-pinned-to-top-raw', { accountId, ...params }),
  paymentsTransferStarGiftRaw: (accountId: string, params: { stargift: any; toPeerId?: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:transfer-star-gift-raw', { accountId, ...params }),
  paymentsUpdateStarGiftCollectionRaw: (accountId: string, params: { peerId: string; collectionId: number; title?: string; deleteStargift?: any[]; addStargift?: any[]; order?: any[] }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:update-star-gift-collection-raw', { accountId, ...params }),
  paymentsUpdateStarGiftPriceRaw: (accountId: string, params: { stargift: any; resellAmount?: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:update-star-gift-price-raw', { accountId, ...params }),
  paymentsUpgradeStarGiftRaw: (accountId: string, params: { stargift: any; keepOriginalDetails?: boolean }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:upgrade-star-gift-raw', { accountId, ...params }),
  paymentsValidateRequestedInfoRaw: (accountId: string, params: { invoice: string | MtprotoDynamicParams; info?: any; save?: boolean }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:validate-requested-info-raw', { accountId, ...params }),
  paymentsWithdrawStarGiftRaw: (accountId: string, params: { stargift: any; keepOnProfile?: boolean; tmpPassword?: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:withdraw-star-gift-raw', { accountId, ...params }),
  stickersAddStickerToSetRaw: (accountId: string, params: { stickerset: any; sticker: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:stickers:add-sticker-to-set-raw', { accountId, ...params }),
  stickersChangeStickerRaw: (accountId: string, params: { sticker: any; emoji?: string; maskCoords?: any; keywords?: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:stickers:change-sticker-raw', { accountId, ...params }),
  stickersChangeStickerPositionRaw: (accountId: string, params: { sticker: any; position: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:stickers:change-sticker-position-raw', { accountId, ...params }),
  stickersCheckShortNameRaw: (accountId: string, params: { shortName: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:stickers:check-short-name-raw', { accountId, ...params }),
  stickersCreateStickerSetRaw: (accountId: string, params: { masks?: boolean; emojis?: boolean; textColor?: boolean; userId?: string; title: string; shortName: string; thumb?: any; stickers: any[]; software?: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:stickers:create-sticker-set-raw', { accountId, ...params }),
  stickersDeleteStickerSetRaw: (accountId: string, params: { stickerset: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:stickers:delete-sticker-set-raw', { accountId, ...params }),
  stickersRemoveStickerFromSetRaw: (accountId: string, params: { sticker: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:stickers:remove-sticker-from-set-raw', { accountId, ...params }),
  stickersRenameStickerSetRaw: (accountId: string, params: { stickerset: any; title: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:stickers:rename-sticker-set-raw', { accountId, ...params }),
  stickersReplaceStickerRaw: (accountId: string, params: { sticker: any; newSticker: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:stickers:replace-sticker-raw', { accountId, ...params }),
  stickersSetStickerSetThumbRaw: (accountId: string, params: { stickerset: any; thumb?: any; thumbDocumentId?: bigint | number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:stickers:set-sticker-set-thumb-raw', { accountId, ...params }),
  stickersSuggestShortNameRaw: (accountId: string, params: { title: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:stickers:suggest-short-name-raw', { accountId, ...params }),
  phoneAcceptCallRaw: (accountId: string, params: { peer: any; gB?: any; protocol?: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:phone:accept-call-raw', { accountId, ...params }),
  phoneCheckGroupCallRaw: (accountId: string, params: { call: any; sources: number[] }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:phone:check-group-call-raw', { accountId, ...params }),
  phoneConfirmCallRaw: (accountId: string, params: { peer: any; gA?: any; keyFingerprint?: bigint | number; protocol?: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:phone:confirm-call-raw', { accountId, ...params }),
  phoneCreateConferenceCallRaw: (accountId: string, params: { muted?: boolean; videoStopped?: boolean; join?: boolean; randomId?: number; publicKey?: any; block?: any; params?: MtprotoDynamicParams }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:phone:create-conference-call-raw', { accountId, ...params }),
  phoneCreateGroupCallRaw: (accountId: string, params: { rtmpStream?: boolean; peerId?: string; randomId?: number; title?: string; scheduleDate?: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:phone:create-group-call-raw', { accountId, ...params }),
  phoneDeclineConferenceCallInviteRaw: (accountId: string, params: { msgId: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:phone:decline-conference-call-invite-raw', { accountId, ...params }),
  phoneDeleteConferenceCallParticipantsRaw: (accountId: string, params: { onlyLeft?: boolean; kick?: boolean; call: any; ids: (bigint | number)[]; block?: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:phone:delete-conference-call-participants-raw', { accountId, ...params }),
  phoneDeleteGroupCallMessagesRaw: (accountId: string, params: { call: any; messages: number[]; reportSpam?: boolean }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:phone:delete-group-call-messages-raw', { accountId, ...params }),
  phoneDeleteGroupCallParticipantMessagesRaw: (accountId: string, params: { call: any; participant: any; reportSpam?: boolean }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:phone:delete-group-call-participant-messages-raw', { accountId, ...params }),
  phoneDiscardCallRaw: (accountId: string, params: { peer: any; duration?: number; reason?: any; connectionId?: bigint | number; video?: boolean }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:phone:discard-call-raw', { accountId, ...params }),
  phoneDiscardGroupCallRaw: (accountId: string, params: { call: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:phone:discard-group-call-raw', { accountId, ...params }),
  phoneEditGroupCallParticipantRaw: (accountId: string, params: { call: any; participant: any; muted?: boolean; volume?: number; raiseHand?: boolean; videoStopped?: boolean; videoPaused?: boolean; presentationPaused?: boolean }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:phone:edit-group-call-participant-raw', { accountId, ...params }),
  phoneEditGroupCallTitleRaw: (accountId: string, params: { call: any; title: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:phone:edit-group-call-title-raw', { accountId, ...params }),
  phoneExportGroupCallInviteRaw: (accountId: string, params: { call: any; canSelfUnmute?: boolean }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:phone:export-group-call-invite-raw', { accountId, ...params }),
  phoneGetCallConfigRaw: (accountId: string, params?: MtprotoDynamicParams): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:phone:get-call-config-raw', { accountId, ...params }),
  phoneGetGroupCallRaw: (accountId: string, params: { call: any; limit?: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:phone:get-group-call-raw', { accountId, ...params }),
  phoneGetGroupCallChainBlocksRaw: (accountId: string, params: { call: any; subChainId?: number; offset?: number; limit?: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:phone:get-group-call-chain-blocks-raw', { accountId, ...params }),
  phoneGetGroupCallJoinAsRaw: (accountId: string, params: { peerId?: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:phone:get-group-call-join-as-raw', { accountId, ...params }),
  phoneGetGroupCallStarsRaw: (accountId: string, params: { call: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:phone:get-group-call-stars-raw', { accountId, ...params }),
  phoneGetGroupCallStreamChannelsRaw: (accountId: string, params: { call: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:phone:get-group-call-stream-channels-raw', { accountId, ...params }),
  phoneGetGroupCallStreamRtmpUrlRaw: (accountId: string, params: { peerId: string; revoke?: boolean; liveStory?: boolean }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:phone:get-group-call-stream-rtmp-url-raw', { accountId, ...params }),
  phoneGetGroupParticipantsRaw: (accountId: string, params: { call: any; ids?: any[]; sources?: number[]; offset?: string; limit?: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:phone:get-group-participants-raw', { accountId, ...params }),
  phoneInviteConferenceCallParticipantRaw: (accountId: string, params: { call: any; userId: any; video?: boolean }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:phone:invite-conference-call-participant-raw', { accountId, ...params }),
  phoneInviteToGroupCallRaw: (accountId: string, params: { call: any; users: any[] }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:phone:invite-to-group-call-raw', { accountId, ...params }),
  phoneJoinGroupCallRaw: (accountId: string, params: { call: any; joinAs?: any; muted?: boolean; videoStopped?: boolean; inviteHash?: string; publicKey?: any; block?: any; params?: MtprotoDynamicParams }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:phone:join-group-call-raw', { accountId, ...params }),
  phoneJoinGroupCallPresentationRaw: (accountId: string, params: { call: any; params?: MtprotoDynamicParams }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:phone:join-group-call-presentation-raw', { accountId, ...params }),
  phoneLeaveGroupCallRaw: (accountId: string, params: { call: any; source?: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:phone:leave-group-call-raw', { accountId, ...params }),
  phoneLeaveGroupCallPresentationRaw: (accountId: string, params: { call: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:phone:leave-group-call-presentation-raw', { accountId, ...params }),
  phoneReceivedCallRaw: (accountId: string, params: { peer: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:phone:received-call-raw', { accountId, ...params }),
  phoneRequestCallRaw: (accountId: string, params: { video?: boolean; userId: any; randomId?: number; gAHash?: any; protocol?: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:phone:request-call-raw', { accountId, ...params }),
  phoneSaveCallDebugRaw: (accountId: string, params: { peer: any; debug: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:phone:save-call-debug-raw', { accountId, ...params }),
  phoneSaveCallLogRaw: (accountId: string, params: { peer: any; file: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:phone:save-call-log-raw', { accountId, ...params }),
  phoneSaveDefaultGroupCallJoinAsRaw: (accountId: string, params: { peer: any; joinAs: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:phone:save-default-group-call-join-as-raw', { accountId, ...params }),
  phoneSaveDefaultSendAsRaw: (accountId: string, params: { call: any; sendAs: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:phone:save-default-send-as-raw', { accountId, ...params }),
  phoneSendConferenceCallBroadcastRaw: (accountId: string, params: { call: any; block?: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:phone:send-conference-call-broadcast-raw', { accountId, ...params }),
  phoneSendGroupCallEncryptedMessageRaw: (accountId: string, params: { call: any; encryptedMessage: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:phone:send-group-call-encrypted-message-raw', { accountId, ...params }),
  phoneSendGroupCallMessageRaw: (accountId: string, params: { call: any; randomId?: any; message: any; allowPaidStars?: any; sendAs?: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:phone:send-group-call-message-raw', { accountId, ...params }),
  phoneSendSignalingDataRaw: (accountId: string, params: { peer: any; data: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:phone:send-signaling-data-raw', { accountId, ...params }),
  phoneSetCallRatingRaw: (accountId: string, params: { peer: any; rating: number; comment?: string; userInitiative?: boolean }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:phone:set-call-rating-raw', { accountId, ...params }),
  phoneStartScheduledGroupCallRaw: (accountId: string, params: { call: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:phone:start-scheduled-group-call-raw', { accountId, ...params }),
  phoneToggleGroupCallRecordRaw: (accountId: string, params: { call: any; start?: boolean; video?: boolean; title?: string; videoPortrait?: boolean }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:phone:toggle-group-call-record-raw', { accountId, ...params }),
  phoneToggleGroupCallSettingsRaw: (accountId: string, params: { call: any; resetInviteHash?: boolean; joinMuted?: boolean; messagesEnabled?: boolean; sendPaidMessagesStars?: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:phone:toggle-group-call-settings-raw', { accountId, ...params }),
  phoneToggleGroupCallStartSubscriptionRaw: (accountId: string, params: { call: any; subscribed: boolean }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:phone:toggle-group-call-start-subscription-raw', { accountId, ...params }),
  langpackGetDifferenceRaw: (accountId: string, params: { langPack?: string; langCode?: string; fromVersion?: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:langpack:get-difference-raw', { accountId, ...params }),
  langpackGetLangPackRaw: (accountId: string, params: { langPack?: string; langCode?: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:langpack:get-lang-pack-raw', { accountId, ...params }),
  langpackGetLanguageRaw: (accountId: string, params: { langPack?: string; langCode?: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:langpack:get-language-raw', { accountId, ...params }),
  langpackGetLanguagesRaw: (accountId: string, params: { langPack?: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:langpack:get-languages-raw', { accountId, ...params }),
  langpackGetStringsRaw: (accountId: string, params: { langPack?: string; langCode?: string; keys: string[] }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:langpack:get-strings-raw', { accountId, ...params }),
  foldersEditPeerFoldersRaw: (accountId: string, params: { folderPeers: Array<{ peer: any; folderId: number }> }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:folders:edit-peer-folders-raw', { accountId, ...params }),
  statsGetBroadcastStatsRaw: (accountId: string, params: { channel: string; dark?: boolean }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:stats:get-broadcast-stats-raw', { accountId, ...params }),
  statsGetMegagroupStatsRaw: (accountId: string, params: { channel: string; dark?: boolean }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:stats:get-megagroup-stats-raw', { accountId, ...params }),
  statsGetMessagePublicForwardsRaw: (accountId: string, params: { channel: string; msgId: number; offset?: string; limit?: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:stats:get-message-public-forwards-raw', { accountId, ...params }),
  statsGetMessageStatsRaw: (accountId: string, params: { channel: string; msgId: number; dark?: boolean }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:stats:get-message-stats-raw', { accountId, ...params }),
  statsGetPollStatsRaw: (accountId: string, params: { peer: string; msgId: number; dark?: boolean }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:stats:get-poll-stats-raw', { accountId, ...params }),
  statsGetStoryPublicForwardsRaw: (accountId: string, params: { peer: string; id: number; offset?: string; limit?: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:stats:get-story-public-forwards-raw', { accountId, ...params }),
  statsGetStoryStatsRaw: (accountId: string, params: { peer: string; id: number; dark?: boolean }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:stats:get-story-stats-raw', { accountId, ...params }),
}
