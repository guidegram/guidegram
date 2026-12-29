import { ipcContract } from './ipcContract'
import type { MtprotoDynamicParams, MtprotoDynamicResult } from './ipcTypes'

export const rawRpcApiPart6 = {
  helpGetUserInfoRaw: (accountId: string, params: { userId?: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:help:get-user-info-raw', { accountId, ...params }),
  helpHidePromoDataRaw: (accountId: string, params: { peerId?: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:help:hide-promo-data-raw', { accountId, ...params }),
  helpSaveAppLogRaw: (accountId: string, params: { events?: any[] }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:help:save-app-log-raw', { accountId, ...params }),
  helpSetBotUpdatesStatusRaw: (accountId: string, params: { pendingUpdatesCount?: number; message?: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:help:set-bot-updates-status-raw', { accountId, ...params }),
  channelsCheckSearchPostsFloodRaw: (accountId: string, params: { query?: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:channels:check-search-posts-flood-raw', { accountId, ...params }),
  channelsCheckUsernameRaw: (accountId: string, params: { channelId: string; username: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:channels:check-username-raw', { accountId, ...params }),
  channelsConvertToGigagroupRaw: (accountId: string, params: { channelId: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:channels:convert-to-gigagroup-raw', { accountId, ...params }),
  channelsCreateChannelRaw: (accountId: string, params: {
    title: string
    about?: string
    broadcast?: boolean
    megagroup?: boolean
    forImport?: boolean
    forum?: boolean
    ttlPeriod?: number
    address?: string
    geoPoint?: any
  }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:channels:create-channel-raw', { accountId, ...params }),
  channelsDeactivateAllUsernamesRaw: (accountId: string, params: { channelId: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:channels:deactivate-all-usernames-raw', { accountId, ...params }),
  channelsDeleteChannelRaw: (accountId: string, params: { channelId: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:channels:delete-channel-raw', { accountId, ...params }),
  channelsDeleteHistoryRaw: (accountId: string, params: { channelId: string; maxId: number; forEveryone?: boolean }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:channels:delete-history-raw', { accountId, ...params }),
  channelsDeleteMessagesRaw: (accountId: string, params: { channelId: string; id: number[] }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:channels:delete-messages-raw', { accountId, ...params }),
  channelsDeleteParticipantHistoryRaw: (accountId: string, params: { channelId: string; participantId: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:channels:delete-participant-history-raw', { accountId, ...params }),
  channelsEditAdminRaw: (accountId: string, params: { channelId: string; userId: string; adminRights: any; rank?: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:channels:edit-admin-raw', { accountId, ...params }),
  channelsEditBannedRaw: (accountId: string, params: { channelId: string; participantId: string; bannedRights: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:channels:edit-banned-raw', { accountId, ...params }),
  channelsEditLocationRaw: (accountId: string, params: { channelId: string; lat: number; long: number; address: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:channels:edit-location-raw', { accountId, ...params }),
  channelsEditPhotoRaw: (accountId: string, params: { channelId: string; photo: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:channels:edit-photo-raw', { accountId, ...params }),
  channelsEditTitleRaw: (accountId: string, params: { channelId: string; title: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:channels:edit-title-raw', { accountId, ...params }),
  channelsExportMessageLinkRaw: (accountId: string, params: { channelId: string; messageId: number; grouped?: boolean; thread?: boolean }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:channels:export-message-link-raw', { accountId, ...params }),
  channelsGetAdminLogRaw: (accountId: string, params: { channelId: string; options?: MtprotoDynamicParams }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:channels:get-admin-log-raw', { accountId, ...params }),
  channelsGetAdminedPublicChannelsRaw: (accountId: string, options?: MtprotoDynamicParams): Promise<Array<MtprotoDynamicResult>> =>
    ipcContract.invoke('telegram:channels:get-admined-public-channels-raw', { accountId, ...options }),
  channelsGetChannelRecommendationsRaw: (accountId: string, params?: { channelId?: string }): Promise<Array<MtprotoDynamicResult>> =>
    ipcContract.invoke('telegram:channels:get-channel-recommendations-raw', { accountId, ...params }),
  channelsGetChannelsRaw: (accountId: string, params: { channelIds: string[] }): Promise<Array<MtprotoDynamicResult>> =>
    ipcContract.invoke('telegram:channels:get-channels-raw', { accountId, ...params }),
  channelsGetFullChannelRaw: (accountId: string, params: { channelId: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:channels:get-full-channel-raw', { accountId, ...params }),
  channelsGetGroupsForDiscussionRaw: (accountId: string): Promise<Array<MtprotoDynamicResult>> =>
    ipcContract.invoke('telegram:channels:get-groups-for-discussion-raw', { accountId }),
  channelsGetInactiveChannelsRaw: (accountId: string): Promise<Array<MtprotoDynamicResult>> =>
    ipcContract.invoke('telegram:channels:get-inactive-channels-raw', { accountId }),
  channelsGetLeftChannelsRaw: (accountId: string, params?: { offset?: number }): Promise<Array<MtprotoDynamicResult>> =>
    ipcContract.invoke('telegram:channels:get-left-channels-raw', { accountId, ...params }),
  channelsGetMessageAuthorRaw: (accountId: string, params: { channelId: string; id: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:channels:get-message-author-raw', { accountId, ...params }),
  channelsGetMessagesRaw: (accountId: string, params: { channelId: string; id: any[] }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:channels:get-messages-raw', { accountId, ...params }),
  channelsGetParticipantRaw: (accountId: string, params: { channelId: string; participantId: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:channels:get-participant-raw', { accountId, ...params }),
  channelsGetParticipantsRaw: (accountId: string, params: { channelId: string; filterName?: string; offset?: number; limit?: number; hash?: bigint }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:channels:get-participants-raw', { accountId, ...params }),
  channelsGetSendAsRaw: (accountId: string, params: { peerId: string }): Promise<Array<MtprotoDynamicResult>> =>
    ipcContract.invoke('telegram:channels:get-send-as-raw', { accountId, ...params }),
  channelsInviteToChannelRaw: (accountId: string, params: { channelId: string; userIds: string[] }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:channels:invite-to-channel-raw', { accountId, ...params }),
  channelsJoinChannelRaw: (accountId: string, params: { channelId: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:channels:join-channel-raw', { accountId, ...params }),
  channelsLeaveChannelRaw: (accountId: string, params: { channelId: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:channels:leave-channel-raw', { accountId, ...params }),
  channelsReadHistoryRaw: (accountId: string, params: { channelId: string; maxId: number }): Promise<boolean> =>
    ipcContract.invoke('telegram:channels:read-history-raw', { accountId, ...params }),
  channelsReadMessageContentsRaw: (accountId: string, params: { channelId: string; id: number[] }): Promise<boolean> =>
    ipcContract.invoke('telegram:channels:read-message-contents-raw', { accountId, ...params }),
  channelsReorderUsernamesRaw: (accountId: string, params: { channelId: string; order: string[] }): Promise<boolean> =>
    ipcContract.invoke('telegram:channels:reorder-usernames-raw', { accountId, ...params }),
  channelsReportAntiSpamFalsePositiveRaw: (accountId: string, params: { channelId: string; msgId: number }): Promise<boolean> =>
    ipcContract.invoke('telegram:channels:report-anti-spam-false-positive-raw', { accountId, ...params }),
  channelsReportSpamRaw: (accountId: string, params: { channelId: string; participantId: string; id: number[] }): Promise<boolean> =>
    ipcContract.invoke('telegram:channels:report-spam-raw', { accountId, ...params }),
  channelsRestrictSponsoredMessagesRaw: (accountId: string, params: { channelId: string; restricted: boolean }): Promise<boolean> =>
    ipcContract.invoke('telegram:channels:restrict-sponsored-messages-raw', { accountId, ...params }),
  channelsSearchPostsRaw: (accountId: string, params: { query: string; hashtag?: string; offsetId?: number; limit?: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:channels:search-posts-raw', { accountId, ...params }),
  channelsSetBoostsToUnblockRestrictionsRaw: (accountId: string, params: { channelId: string; boosts: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:channels:set-boosts-to-unblock-restrictions-raw', { accountId, ...params }),
  channelsSetDiscussionGroupRaw: (accountId: string, params: { broadcastId: string; groupId: string }): Promise<boolean> =>
    ipcContract.invoke('telegram:channels:set-discussion-group-raw', { accountId, ...params }),
  channelsSetEmojiStickersRaw: (accountId: string, params: { channelId: string; stickerset?: any }): Promise<boolean> =>
    ipcContract.invoke('telegram:channels:set-emoji-stickers-raw', { accountId, ...params }),
  channelsSetMainProfileTabRaw: (accountId: string, params: { channelId: string; tabName?: string }): Promise<boolean> =>
    ipcContract.invoke('telegram:channels:set-main-profile-tab-raw', { accountId, ...params }),
  channelsSetStickersRaw: (accountId: string, params: { channelId: string; stickerset?: any }): Promise<boolean> =>
    ipcContract.invoke('telegram:channels:set-stickers-raw', { accountId, ...params }),
  channelsToggleAntiSpamRaw: (accountId: string, params: { channelId: string; enabled: boolean }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:channels:toggle-anti-spam-raw', { accountId, ...params }),
  channelsToggleAutotranslationRaw: (accountId: string, params: { channelId: string; enabled: boolean }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:channels:toggle-autotranslation-raw', { accountId, ...params }),
  channelsToggleForumRaw: (accountId: string, params: { channelId: string; enabled: boolean; tabs?: boolean }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:channels:toggle-forum-raw', { accountId, ...params }),
  channelsToggleJoinRequestRaw: (accountId: string, params: { channelId: string; enabled: boolean; applyToInvites?: boolean }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:channels:toggle-join-request-raw', { accountId, ...params }),
  channelsToggleJoinToSendRaw: (accountId: string, params: { channelId: string; enabled: boolean }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:channels:toggle-join-to-send-raw', { accountId, ...params }),
  channelsToggleParticipantsHiddenRaw: (accountId: string, params: { channelId: string; enabled: boolean }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:channels:toggle-participants-hidden-raw', { accountId, ...params }),
  channelsTogglePreHistoryHiddenRaw: (accountId: string, params: { channelId: string; enabled: boolean }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:channels:toggle-pre-history-hidden-raw', { accountId, ...params }),
  channelsToggleSignaturesRaw: (accountId: string, params: { channelId: string; signaturesEnabled?: boolean; profilesEnabled?: boolean }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:channels:toggle-signatures-raw', { accountId, ...params }),
  channelsToggleSlowModeRaw: (accountId: string, params: { channelId: string; seconds: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:channels:toggle-slow-mode-raw', { accountId, ...params }),
  channelsToggleUsernameRaw: (accountId: string, params: { channelId: string; username: string; active: boolean }): Promise<boolean> =>
    ipcContract.invoke('telegram:channels:toggle-username-raw', { accountId, ...params }),
  channelsToggleViewForumAsMessagesRaw: (accountId: string, params: { channelId: string; enabled: boolean }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:channels:toggle-view-forum-as-messages-raw', { accountId, ...params }),
  channelsUpdateColorRaw: (accountId: string, params: { channelId: string; color: number; forProfile?: boolean; backgroundEmojiId?: bigint }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:channels:update-color-raw', { accountId, ...params }),
  channelsUpdateEmojiStatusRaw: (accountId: string, params: { channelId: string; emojiStatus: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:channels:update-emoji-status-raw', { accountId, ...params }),
  channelsUpdatePaidMessagesPriceRaw: (accountId: string, params: { channelId: string; stars: bigint | number | string; broadcastAllowed?: boolean }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:channels:update-paid-messages-price-raw', { accountId, ...params }),
  channelsUpdateUsernameRaw: (accountId: string, params: { channelId: string; username: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:channels:update-username-raw', { accountId, ...params }),
  botsAddPreviewMediaRaw: (accountId: string, params: { botId: string; media: any; langCode?: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:bots:add-preview-media-raw', { accountId, ...params }),
  botsAddUsernameRaw: (accountId: string, params: { botId: string; username: string }): Promise<boolean> =>
    ipcContract.invoke('telegram:bots:add-username-raw', { accountId, ...params }),
  botsAllowSendMessageRaw: (accountId: string, params: { botId: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:bots:allow-send-message-raw', { accountId, ...params }),
  botsAnswerWebhookJSONQueryRaw: (accountId: string, params: { queryId: bigint | number | string; data: any }): Promise<boolean> =>
    ipcContract.invoke('telegram:bots:answer-webhook-json-query-raw', { accountId, ...params }),
  botsCanSendMessageRaw: (accountId: string, params: { botId: string }): Promise<boolean> =>
    ipcContract.invoke('telegram:bots:can-send-message-raw', { accountId, ...params }),
  botsCheckDownloadFileParamsRaw: (accountId: string, params: { botId: string; fileName: string; url: string }): Promise<boolean> =>
    ipcContract.invoke('telegram:bots:check-download-file-params-raw', { accountId, ...params }),
  botsCheckUsernameRaw: (accountId: string, params: { username: string; additional?: boolean }): Promise<boolean> =>
    ipcContract.invoke('telegram:bots:check-username-raw', { accountId, ...params }),
  botsCreateBotRaw: (accountId: string, params: { viaDeeplink?: boolean; name: string; username: string; managerId?: string | any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:bots:create-bot-raw', { accountId, ...params }),
  botsDeletePreviewMediaRaw: (accountId: string, params: { botId: string | any; langCode?: string; media: any[] }): Promise<boolean> =>
    ipcContract.invoke('telegram:bots:delete-preview-media-raw', { accountId, ...params }),
  botsEditAccessSettingsRaw: (accountId: string, params: { botId: string | any; restricted?: boolean; addUsers?: (string | any)[] }): Promise<boolean> =>
    ipcContract.invoke('telegram:bots:edit-access-settings-raw', { accountId, ...params }),
  botsEditPreviewMediaRaw: (accountId: string, params: { botId: string | any; langCode?: string; media: any; newMedia: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:bots:edit-preview-media-raw', { accountId, ...params }),
  botsExportBotTokenRaw: (accountId: string, params: { botId: string | any; revoke?: boolean }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:bots:export-bot-token-raw', { accountId, ...params }),
  botsGetAccessSettingsRaw: (accountId: string, params: { botId: string | any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:bots:get-access-settings-raw', { accountId, ...params }),
  botsGetAdminedBotsRaw: (accountId: string): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:bots:get-admined-bots-raw', { accountId }),
  botsGetBotCommandsRaw: (accountId: string, params?: { scope?: any; langCode?: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:bots:get-bot-commands-raw', { accountId, ...params }),
  botsGetBotInfoRaw: (accountId: string, params?: { bot?: string | any; langCode?: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:bots:get-bot-info-raw', { accountId, ...params }),
  botsGetBotMenuButtonRaw: (accountId: string, params: { userId: string | any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:bots:get-bot-menu-button-raw', { accountId, ...params }),
  botsGetBotRecommendationsRaw: (accountId: string, params: { botId: string | any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:bots:get-bot-recommendations-raw', { accountId, ...params }),
  botsGetPopularAppBotsRaw: (accountId: string, params?: { offset?: string; limit?: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:bots:get-popular-app-bots-raw', { accountId, ...params }),
  botsGetPreviewInfoRaw: (accountId: string, params: { botId: string | any; langCode?: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:bots:get-preview-info-raw', { accountId, ...params }),
  botsGetPreviewMediasRaw: (accountId: string, params: { botId: string | any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:bots:get-preview-medias-raw', { accountId, ...params }),
  botsGetRequestedWebViewButtonRaw: (accountId: string, params: { botId: string | any; webappReqId: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:bots:get-requested-web-view-button-raw', { accountId, ...params }),
  botsInvokeWebViewCustomMethodRaw: (accountId: string, params: { botId: string | any; customMethod: string; params: MtprotoDynamicParams }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:bots:invoke-web-view-custom-method-raw', { accountId, ...params }),
  botsRemoveUsernameRaw: (accountId: string, params: { botId: string | any; username: string }): Promise<boolean> =>
    ipcContract.invoke('telegram:bots:remove-username-raw', { accountId, ...params }),
  botsReorderPreviewMediasRaw: (accountId: string, params: { botId: string | any; order: any[]; langCode?: string }): Promise<boolean> =>
    ipcContract.invoke('telegram:bots:reorder-preview-medias-raw', { accountId, ...params }),
  botsReorderUsernamesRaw: (accountId: string, params: { botId: string | any; order: string[] }): Promise<boolean> =>
    ipcContract.invoke('telegram:bots:reorder-usernames-raw', { accountId, ...params }),
  botsRequestWebViewButtonRaw: (accountId: string, params: { botId: string | any; button: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:bots:request-web-view-button-raw', { accountId, ...params }),
  botsResetBotCommandsRaw: (accountId: string, params?: { scope?: any; langCode?: string }): Promise<boolean> =>
    ipcContract.invoke('telegram:bots:reset-bot-commands-raw', { accountId, ...params }),
  botsSendCustomRequestRaw: (accountId: string, params: { customMethod: string; params?: MtprotoDynamicParams }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:bots:send-custom-request-raw', { accountId, ...params }),
  botsSetBotBroadcastDefaultAdminRightsRaw: (accountId: string, params: { adminRights?: any }): Promise<boolean> =>
    ipcContract.invoke('telegram:bots:set-bot-broadcast-default-admin-rights-raw', { accountId, ...params }),
  botsSetBotCommandsRaw: (accountId: string, params: { commands: any[]; scope?: any; langCode?: string }): Promise<boolean> =>
    ipcContract.invoke('telegram:bots:set-bot-commands-raw', { accountId, ...params }),
  botsSetBotGroupDefaultAdminRightsRaw: (accountId: string, params: { adminRights?: any }): Promise<boolean> =>
    ipcContract.invoke('telegram:bots:set-bot-group-default-admin-rights-raw', { accountId, ...params }),
  botsSetBotInfoRaw: (accountId: string, params: { bot?: string | any; botId?: string | any; langCode?: string; name?: string; about?: string; description?: string }): Promise<boolean> =>
    ipcContract.invoke('telegram:bots:set-bot-info-raw', { accountId, ...params }),
  botsSetBotMenuButtonRaw: (accountId: string, params: { userId?: string | any; botId?: string | any; button?: any }): Promise<boolean> =>
    ipcContract.invoke('telegram:bots:set-bot-menu-button-raw', { accountId, ...params }),
  botsSetCustomVerificationRaw: (accountId: string, params: { botId?: string | any; bot?: string | any; peerId: string; customDescription?: string; enabled?: boolean }): Promise<boolean> =>
    ipcContract.invoke('telegram:bots:set-custom-verification-raw', { accountId, ...params }),
  botsSetJoinChatResultsRaw: (accountId: string, params: { queryId: bigint | number | string; result: any }): Promise<boolean> =>
    ipcContract.invoke('telegram:bots:set-join-chat-results-raw', { accountId, ...params }),
  botsToggleUserEmojiStatusPermissionRaw: (accountId: string, params: { bot?: string | any; botId?: string | any; enabled: boolean }): Promise<boolean> =>
    ipcContract.invoke('telegram:bots:toggle-user-emoji-status-permission-raw', { accountId, ...params }),
  botsToggleUsernameRaw: (accountId: string, params: { bot?: string | any; botId?: string | any; username: string; active: boolean }): Promise<boolean> =>
    ipcContract.invoke('telegram:bots:toggle-username-raw', { accountId, ...params }),
  botsUpdateStarRefProgramRaw: (accountId: string, params: { bot?: string | any; botId?: string | any; commissionPermille: number; durationMonths?: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:bots:update-star-ref-program-raw', { accountId, ...params }),
  botsUpdateUserEmojiStatusRaw: (accountId: string, params: { userId?: string | any; targetUserId?: string | any; emojiStatus: any }): Promise<boolean> =>
    ipcContract.invoke('telegram:bots:update-user-emoji-status-raw', { accountId, ...params }),
  paymentsApplyGiftCodeRaw: (accountId: string, params: { slug: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:apply-gift-code-raw', { accountId, ...params }),
  paymentsAssignAppStoreTransactionRaw: (accountId: string, params: { receipt: any; purpose?: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:assign-app-store-transaction-raw', { accountId, ...params }),
  paymentsAssignPlayMarketTransactionRaw: (accountId: string, params: { receipt: any; purpose?: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:assign-play-market-transaction-raw', { accountId, ...params }),
  paymentsBotCancelStarsSubscriptionRaw: (accountId: string, params: { userId: string; chargeId: string; restore?: boolean }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:bot-cancel-stars-subscription-raw', { accountId, ...params }),
  paymentsCanPurchaseStoreRaw: (accountId: string, params: { purpose?: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:can-purchase-store-raw', { accountId, ...params }),
  paymentsChangeStarsSubscriptionRaw: (accountId: string, params: { peerId: string; subscriptionId: string; canceled: boolean }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:change-stars-subscription-raw', { accountId, ...params }),
  paymentsCheckCanSendGiftRaw: (accountId: string, params: { giftId: bigint | number | string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:check-can-send-gift-raw', { accountId, ...params }),
  paymentsCheckGiftCodeRaw: (accountId: string, params: { slug: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:check-gift-code-raw', { accountId, ...params }),
  paymentsClearSavedInfoRaw: (accountId: string, params?: { credentials?: boolean; info?: boolean }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:clear-saved-info-raw', { accountId, ...params }),
  paymentsConnectStarRefBotRaw: (accountId: string, params: { peerId: string; botId: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:connect-star-ref-bot-raw', { accountId, ...params }),
  paymentsConvertStarGiftRaw: (accountId: string, params: { stargift: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:convert-star-gift-raw', { accountId, ...params }),
  paymentsCraftStarGiftRaw: (accountId: string, params: { stargift: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:craft-star-gift-raw', { accountId, ...params }),
  paymentsCreateOnrampSessionRaw: (accountId: string, params: MtprotoDynamicParams): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:create-onramp-session-raw', { accountId, ...params }),
  paymentsCreateStarGiftCollectionRaw: (accountId: string, params: { peerId: string; title: string; stargift?: any[] }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:create-star-gift-collection-raw', { accountId, ...params }),
  paymentsDeleteStarGiftRaw: (accountId: string, params: { stargift: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:delete-star-gift-raw', { accountId, ...params }),
  paymentsDeleteStarGiftCollectionRaw: (accountId: string, params: { peerId: string; collectionId: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:delete-star-gift-collection-raw', { accountId, ...params }),
  paymentsDepositStarGiftRaw: (accountId: string, params: { peerId: string; slug: string; hideSender?: boolean }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:deposit-star-gift-raw', { accountId, ...params }),
  paymentsDisplayStarGiftRaw: (accountId: string, params: { slug: string; peerId?: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:payments:display-star-gift-raw', { accountId, ...params }),
}
