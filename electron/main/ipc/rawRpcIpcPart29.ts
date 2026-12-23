import { mainContext } from '../context'
import { registerUniqueIpcHandle } from '../ipcRegistry'

export function registerRawRpcIpcPart29(): void {
  registerUniqueIpcHandle('telegram:messages:edit-inline-bot-message-widget-data-raw', async (_e, { accountId, ...p }) => mainContext.accountManager.messagesEditInlineBotMessageWidgetDataRaw(accountId, p))

  registerUniqueIpcHandle('telegram:messages:edit-message-widget-data-raw', async (_e, { accountId, ...p }) => mainContext.accountManager.messagesEditMessageWidgetDataRaw(accountId, p))

  registerUniqueIpcHandle('telegram:messages:edit-widget-data-raw', async (_e, { accountId, ...p }) => mainContext.accountManager.messagesEditWidgetDataRaw(accountId, p))

  registerUniqueIpcHandle('telegram:messages:get-bot-widget-query-answer-raw', async (_e, { accountId, ...p }) => mainContext.accountManager.messagesGetBotWidgetQueryAnswerRaw(accountId, p))

  registerUniqueIpcHandle('telegram:messages:set-bot-widget-query-answer-raw', async (_e, { accountId, ...p }) => mainContext.accountManager.messagesSetBotWidgetQueryAnswerRaw(accountId, p))

  registerUniqueIpcHandle('telegram:messages:get-widget-public-data-raw', async (_e, { accountId, ...p }) => mainContext.accountManager.messagesGetWidgetPublicDataRaw(accountId, p))

  registerUniqueIpcHandle('telegram:messages:invite-users-to-bot-raw', async (_e, { accountId, ...p }) => mainContext.accountManager.messagesInviteUsersToBotRaw(accountId, p as any))

  registerUniqueIpcHandle('telegram:messages:get-transcription-langs-raw', async (_e, { accountId, peerId }) => mainContext.accountManager.messagesGetTranscriptionLangsRaw(accountId, peerId))

  registerUniqueIpcHandle('telegram:messages:get-transcription-models-raw', async (_e, { accountId, version }) => mainContext.accountManager.messagesGetTranscriptionModelsRaw(accountId, version))

  registerUniqueIpcHandle('telegram:messages:transcribe-audio-file-raw', async (_e, { accountId, file }) => mainContext.accountManager.messagesTranscribeAudioFileRaw(accountId, file))

  registerUniqueIpcHandle('telegram:messages:get-voip-models-raw', async (_e, { accountId, version }) => mainContext.accountManager.messagesGetVoipModelsRaw(accountId, version))

  registerUniqueIpcHandle('telegram:messages:report-feed-events-raw', async (_e, { accountId, events }) => mainContext.accountManager.messagesReportFeedEventsRaw(accountId, events))

  registerUniqueIpcHandle('telegram:messages:report-not-spam-raw', async (_e, { accountId, peerId }) => mainContext.accountManager.messagesReportNotSpamRaw(accountId, peerId))

  registerUniqueIpcHandle('telegram:wallet:get-staking-info-raw', async (_e, { accountId }) => mainContext.accountManager.walletGetStakingInfoRaw(accountId))

  registerUniqueIpcHandle('telegram:wallet:stake-raw', async (_e, { accountId, ...p }) => mainContext.accountManager.walletStakeRaw(accountId, p))

  registerUniqueIpcHandle('telegram:wallet:unstake-raw', async (_e, { accountId, ...p }) => mainContext.accountManager.walletUnstakeRaw(accountId, p))

  registerUniqueIpcHandle('telegram:aicompose:set-chat-style-raw', async (_e, { accountId, peerId, style }) => mainContext.accountManager.aicomposeSetChatStyleRaw(accountId, peerId, style))

  registerUniqueIpcHandle('telegram:feed:get-feed-raw', async (_e, { accountId, ...p }) => mainContext.accountManager.feedGetFeedRaw(accountId, p))

  registerUniqueIpcHandle('telegram:feed:get-for-you-raw', async (_e, { accountId, ...p }) => mainContext.accountManager.feedGetForYouRaw(accountId, p))

  registerUniqueIpcHandle('telegram:feed:get-hidden-channels-raw', async (_e, { accountId, ...p }) => mainContext.accountManager.feedGetHiddenChannelsRaw(accountId, p))

  registerUniqueIpcHandle('telegram:feed:get-interest-categories-raw', async (_e, { accountId, hash }) => mainContext.accountManager.feedGetInterestCategoriesRaw(accountId, hash))

  registerUniqueIpcHandle('telegram:feed:get-settings-raw', async (_e, { accountId }) => mainContext.accountManager.feedGetSettingsRaw(accountId))

  registerUniqueIpcHandle('telegram:feed:get-sponsored-messages-raw', async (_e, { accountId, forYou }) => mainContext.accountManager.feedGetSponsoredMessagesRaw(accountId, forYou))

  registerUniqueIpcHandle('telegram:feed:like-post-raw', async (_e, { accountId, peerId, msgId }) => mainContext.accountManager.feedLikePostRaw(accountId, peerId, msgId))

  registerUniqueIpcHandle('telegram:feed:dislike-post-raw', async (_e, { accountId, peerId, msgId }) => mainContext.accountManager.feedDislikePostRaw(accountId, peerId, msgId))

  registerUniqueIpcHandle('telegram:feed:read-feed-raw', async (_e, { accountId, filterId, maxPosition }) => mainContext.accountManager.feedReadFeedRaw(accountId, filterId, maxPosition))

  registerUniqueIpcHandle('telegram:feed:set-channel-hidden-raw', async (_e, { accountId, channelId, hidden }) => mainContext.accountManager.feedSetChannelHiddenRaw(accountId, channelId, hidden))

  registerUniqueIpcHandle('telegram:feed:set-expanded-view-raw', async (_e, { accountId, expandedView }) => mainContext.accountManager.feedSetExpandedViewRaw(accountId, expandedView))

  registerUniqueIpcHandle('telegram:feed:set-for-you-settings-raw', async (_e, { accountId, ...p }) => mainContext.accountManager.feedSetForYouSettingsRaw(accountId, p))

  registerUniqueIpcHandle('telegram:feed:set-interest-categories-raw', async (_e, { accountId, categoryIds }) => mainContext.accountManager.feedSetInterestCategoriesRaw(accountId, categoryIds))

  registerUniqueIpcHandle('telegram:feed:set-selected-tab-raw', async (_e, { accountId, openAdded }) => mainContext.accountManager.feedSetSelectedTabRaw(accountId, openAdded))

  registerUniqueIpcHandle('telegram:feed:translate-posts-raw', async (_e, { accountId, posts, toLang }) => mainContext.accountManager.feedTranslatePostsRaw(accountId, posts, toLang))
}
