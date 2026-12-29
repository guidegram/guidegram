import { ipcContract } from './ipcContract'
import type { MtprotoDynamicParams, MtprotoDynamicResult } from './ipcTypes'

export const rawRpcApiPart8 = {
  statsLoadAsyncGraphRaw: (accountId: string, params: { token: string; x?: bigint | number | string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:stats:load-async-graph-raw', { accountId, ...params }),
  chatlistsCheckChatlistInviteRaw: (accountId: string, params: { slug: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:chatlists:check-chatlist-invite-raw', { accountId, ...params }),
  chatlistsDeleteExportedInviteRaw: (accountId: string, params: { chatlist: any; slug: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:chatlists:delete-exported-invite-raw', { accountId, ...params }),
  chatlistsEditExportedInviteRaw: (accountId: string, params: { chatlist: any; slug: string; title?: string; peers?: string[] | string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:chatlists:edit-exported-invite-raw', { accountId, ...params }),
  chatlistsExportChatlistInviteRaw: (accountId: string, params: { chatlist: any; title: string; peers: string[] | string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:chatlists:export-chatlist-invite-raw', { accountId, ...params }),
  chatlistsGetChatlistUpdatesRaw: (accountId: string, params: { chatlist: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:chatlists:get-chatlist-updates-raw', { accountId, ...params }),
  chatlistsGetExportedInvitesRaw: (accountId: string, params: { chatlist: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:chatlists:get-exported-invites-raw', { accountId, ...params }),
  chatlistsGetLeaveChatlistSuggestionsRaw: (accountId: string, params: { chatlist: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:chatlists:get-leave-chatlist-suggestions-raw', { accountId, ...params }),
  chatlistsHideChatlistUpdatesRaw: (accountId: string, params: { chatlist: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:chatlists:hide-chatlist-updates-raw', { accountId, ...params }),
  chatlistsJoinChatlistInviteRaw: (accountId: string, params: { slug: string; peers: string[] | string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:chatlists:join-chatlist-invite-raw', { accountId, ...params }),
  chatlistsJoinChatlistUpdatesRaw: (accountId: string, params: { chatlist: any; peers: string[] | string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:chatlists:join-chatlist-updates-raw', { accountId, ...params }),
  chatlistsLeaveChatlistRaw: (accountId: string, params: { chatlist: any; peers: string[] | string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:chatlists:leave-chatlist-raw', { accountId, ...params }),
  storiesActivateStealthModeRaw: (accountId: string, params: { past?: boolean; future?: boolean }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:stories:activate-stealth-mode-raw', { accountId, ...params }),
  storiesCanSendStoryRaw: (accountId: string, params: { peerId?: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:stories:can-send-story-raw', { accountId, ...params }),
  storiesCreateAlbumRaw: (accountId: string, params: { peerId?: string; title?: string; stories?: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:stories:create-album-raw', { accountId, ...params }),
  storiesDeleteAlbumRaw: (accountId: string, params: { peerId?: string; albumId?: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:stories:delete-album-raw', { accountId, ...params }),
  storiesDeleteStoriesRaw: (accountId: string, params: { peerId?: string; id?: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:stories:delete-stories-raw', { accountId, ...params }),
  storiesEditStoryRaw: (accountId: string, params: { peerId?: string; id?: number; media?: any; mediaAreas?: any; caption?: string; entities?: any; privacyRules?: any; music?: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:stories:edit-story-raw', { accountId, ...params }),
  storiesExportStoryLinkRaw: (accountId: string, params: { peerId?: string; id?: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:stories:export-story-link-raw', { accountId, ...params }),
  storiesGetAlbumStoriesRaw: (accountId: string, params: { peerId?: string; albumId?: number; offset?: number; limit?: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:stories:get-album-stories-raw', { accountId, ...params }),
  storiesGetAlbumsRaw: (accountId: string, params: { peerId?: string; hash?: bigint | number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:stories:get-albums-raw', { accountId, ...params }),
  storiesGetAllReadPeerStoriesRaw: (accountId: string, params: MtprotoDynamicParams = {}): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:stories:get-all-read-peer-stories-raw', { accountId, ...params }),
  storiesGetAllStoriesRaw: (accountId: string, params: { next?: boolean; hidden?: boolean; state?: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:stories:get-all-stories-raw', { accountId, ...params }),
  storiesGetChatsToSendRaw: (accountId: string, params: MtprotoDynamicParams = {}): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:stories:get-chats-to-send-raw', { accountId, ...params }),
  storiesGetPeerMaxIDsRaw: (accountId: string, params: { idId?: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:stories:get-peer-max-ids-raw', { accountId, ...params }),
  storiesGetPeerStoriesRaw: (accountId: string, params: { peerId?: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:stories:get-peer-stories-raw', { accountId, ...params }),
  storiesGetPinnedStoriesRaw: (accountId: string, params: { peerId?: string; offsetId?: number; limit?: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:stories:get-pinned-stories-raw', { accountId, ...params }),
  storiesGetStoriesArchiveRaw: (accountId: string, params: { peerId?: string; offsetId?: number; limit?: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:stories:get-stories-archive-raw', { accountId, ...params }),
  storiesGetStoriesByIDRaw: (accountId: string, params: { peerId?: string; id?: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:stories:get-stories-by-id-raw', { accountId, ...params }),
  storiesGetStoriesViewsRaw: (accountId: string, params: { peerId?: string; id?: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:stories:get-stories-views-raw', { accountId, ...params }),
  storiesGetStoryReactionsListRaw: (accountId: string, params: { forwardsFirst?: boolean; peerId?: string; id?: number; reaction?: any; offset?: string; limit?: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:stories:get-story-reactions-list-raw', { accountId, ...params }),
  storiesGetStoryViewsListRaw: (accountId: string, params: { justContacts?: boolean; reactionsFirst?: boolean; forwardsFirst?: boolean; peerId?: string; q?: string; id?: number; offset?: string; limit?: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:stories:get-story-views-list-raw', { accountId, ...params }),
  storiesIncrementStoryViewsRaw: (accountId: string, params: { peerId?: string; id?: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:stories:increment-story-views-raw', { accountId, ...params }),
  storiesReadStoriesRaw: (accountId: string, params: { peerId?: string; maxId?: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:stories:read-stories-raw', { accountId, ...params }),
  storiesReorderAlbumsRaw: (accountId: string, params: { peerId?: string; order?: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:stories:reorder-albums-raw', { accountId, ...params }),
  storiesReportRaw: (accountId: string, params: { peerId?: string; id?: any; option?: any; message?: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:stories:report-raw', { accountId, ...params }),
  storiesSearchPostsRaw: (accountId: string, params: { hashtag?: string; area?: any; peerId?: string; offset?: string; limit?: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:stories:search-posts-raw', { accountId, ...params }),
  storiesSendReactionRaw: (accountId: string, params: { addToRecent?: boolean; peerId?: string; storyId?: number; reaction?: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:stories:send-reaction-raw', { accountId, ...params }),
  storiesSendStoryRaw: (accountId: string, params: MtprotoDynamicParams): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:stories:send-story-raw', { accountId, ...params }),
  storiesStartLiveRaw: (accountId: string, params: MtprotoDynamicParams): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:stories:start-live-raw', { accountId, ...params }),
  storiesToggleAllStoriesHiddenRaw: (accountId: string, params: { hidden?: boolean }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:stories:toggle-all-stories-hidden-raw', { accountId, ...params }),
  storiesTogglePeerStoriesHiddenRaw: (accountId: string, params: { peerId?: string; hidden?: boolean }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:stories:toggle-peer-stories-hidden-raw', { accountId, ...params }),
  storiesTogglePinnedRaw: (accountId: string, params: { peerId?: string; id?: any; pinned?: boolean }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:stories:toggle-pinned-raw', { accountId, ...params }),
  storiesTogglePinnedToTopRaw: (accountId: string, params: { peerId?: string; id?: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:stories:toggle-pinned-to-top-raw', { accountId, ...params }),
  storiesUpdateAlbumRaw: (accountId: string, params: MtprotoDynamicParams): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:stories:update-album-raw', { accountId, ...params }),
  premiumApplyBoostRaw: (accountId: string, params: { slots?: number; peerId?: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:premium:apply-boost-raw', { accountId, ...params }),
  premiumGetBoostsListRaw: (accountId: string, params: { gifts?: boolean; peerId?: string; offset?: string; limit?: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:premium:get-boosts-list-raw', { accountId, ...params }),
  premiumGetBoostsStatusRaw: (accountId: string, params: { peerId?: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:premium:get-boosts-status-raw', { accountId, ...params }),
  premiumGetMyBoostsRaw: (accountId: string, params: MtprotoDynamicParams = {}): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:premium:get-my-boosts-raw', { accountId, ...params }),
  premiumGetUserBoostsRaw: (accountId: string, params: { peerId?: string; userIdId?: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:premium:get-user-boosts-raw', { accountId, ...params }),
  smsjobsIsEligibleToJoinRaw: (accountId: string, params: MtprotoDynamicParams = {}): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:smsjobs:is-eligible-to-join-raw', { accountId, ...params }),
  smsjobsJoinRaw: (accountId: string, params: MtprotoDynamicParams = {}): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:smsjobs:join-raw', { accountId, ...params }),
  smsjobsLeaveRaw: (accountId: string, params: MtprotoDynamicParams = {}): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:smsjobs:leave-raw', { accountId, ...params }),
  smsjobsUpdateSettingsRaw: (accountId: string, params: { allowInternational?: boolean }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:smsjobs:update-settings-raw', { accountId, ...params }),
  smsjobsGetStatusRaw: (accountId: string, params: MtprotoDynamicParams = {}): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:smsjobs:get-status-raw', { accountId, ...params }),
  smsjobsGetSmsJobRaw: (accountId: string, params: { jobId?: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:smsjobs:get-sms-job-raw', { accountId, ...params }),
  smsjobsFinishJobRaw: (accountId: string, params: { jobId?: string; error?: string }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:smsjobs:finish-job-raw', { accountId, ...params }),
  fragmentGetCollectibleInfoRaw: (
    accountId: string,
    params: { collectible?: any; query?: string; type?: 'username' | 'phone' }
  ): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:fragment:get-collectible-info-raw', { accountId, ...params }),
  aicomposeCreateToneRaw: (
    accountId: string,
    params: { displayAuthor?: boolean; emojiId?: bigint | number; title?: string; prompt?: string }
  ): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:aicompose:create-tone-raw', { accountId, ...params }),
  aicomposeUpdateToneRaw: (
    accountId: string,
    params: { tone?: any; displayAuthor?: boolean; emojiId?: bigint | number; title?: string; prompt?: string }
  ): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:aicompose:update-tone-raw', { accountId, ...params }),
  aicomposeSaveToneRaw: (accountId: string, params: { tone?: any; unsave?: boolean }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:aicompose:save-tone-raw', { accountId, ...params }),
  aicomposeDeleteToneRaw: (accountId: string, params: { tone?: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:aicompose:delete-tone-raw', { accountId, ...params }),
  aicomposeGetToneRaw: (accountId: string, params: { tone?: any }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:aicompose:get-tone-raw', { accountId, ...params }),
  aicomposeGetTonesRaw: (accountId: string, params: { hash?: bigint | number } = {}): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:aicompose:get-tones-raw', { accountId, ...params }),
  aicomposeGetToneExampleRaw: (accountId: string, params: { tone?: any; num?: number }): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:aicompose:get-tone-example-raw', { accountId, ...params }),
  communitiesCreateRaw: (
    accountId: string,
    params: { hidden?: boolean; title?: string; about?: string; peerId?: string }
  ): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:communities:create-raw', { accountId, ...params }),
  communitiesGetJoinedCommunitiesRaw: (accountId: string, params: MtprotoDynamicParams = {}): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:communities:get-joined-communities-raw', { accountId, ...params }),
  communitiesGetParticipantJoinedChatsRaw: (
    accountId: string,
    params: { community?: any; participantId?: string }
  ): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:communities:get-participant-joined-chats-raw', { accountId, ...params }),
  communitiesGetPeerLinkRequestsRaw: (
    accountId: string,
    params: { community?: any; offset?: string; limit?: number }
  ): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:communities:get-peer-link-requests-raw', { accountId, ...params }),
  communitiesToggleAllPeerLinkRequestApprovalRaw: (
    accountId: string,
    params: { reject?: boolean; community?: any }
  ): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:communities:toggle-all-peer-link-request-approval-raw', { accountId, ...params }),
  communitiesToggleCommunityCollapsedInDialogsRaw: (
    accountId: string,
    params: { collapsed?: boolean; community?: any }
  ): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:communities:toggle-community-collapsed-in-dialogs-raw', { accountId, ...params }),
  communitiesToggleParticipantBannedRaw: (
    accountId: string,
    params: { unban?: boolean; community?: any; participantId?: string }
  ): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:communities:toggle-participant-banned-raw', { accountId, ...params }),
  communitiesTogglePeerLinkRaw: (
    accountId: string,
    params: { visible?: boolean; hidden?: boolean; deleted?: boolean; community?: any; peerId?: string }
  ): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:communities:toggle-peer-link-raw', { accountId, ...params }),
  communitiesTogglePeerLinkRequestApprovalRaw: (
    accountId: string,
    params: { reject?: boolean; community?: any; peerId?: string }
  ): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:communities:toggle-peer-link-request-approval-raw', { accountId, ...params }),
  ephemeralSendMessageRaw: (
    accountId: string,
    params: {
      invertMedia?: boolean
      welcome?: boolean
      anchor?: boolean
      noforwards?: boolean
      peerId?: string
      receiverIdId?: string
      queryId?: bigint | number
      message?: string
      entities?: any
      media?: any
      replyMarkup?: any
      richMessage?: any
      randomId?: bigint | number
      replyTo?: any
    }
  ): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:ephemeral:send-message-raw', { accountId, ...params }),
  ephemeralDeleteMessageRaw: (
    accountId: string,
    params: { peerId?: string; receiverIdId?: string; id?: number }
  ): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:ephemeral:delete-message-raw', { accountId, ...params }),
  ephemeralReportMessageRaw: (
    accountId: string,
    params: { peerId?: string; id?: number; option?: any; message?: string }
  ): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:ephemeral:report-message-raw', { accountId, ...params }),
  ephemeralGetCallbackAnswerRaw: (
    accountId: string,
    params: { peerId?: string; id?: number; data?: any }
  ): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:ephemeral:get-callback-answer-raw', { accountId, ...params }),
  ephemeralEditMessageRaw: (
    accountId: string,
    params: {
      invertMedia?: boolean
      welcome?: boolean
      peerId?: string
      receiverIdId?: string
      id?: number
      message?: string
      media?: any
      entities?: any
      replyMarkup?: any
      richMessage?: any
    }
  ): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:ephemeral:edit-message-raw', { accountId, ...params }),
  ephemeralDeleteWelcomeMessageRaw: (
    accountId: string,
    params: { peerId?: string; id?: number }
  ): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:ephemeral:delete-welcome-message-raw', { accountId, ...params }),
  ephemeralDeleteAllWelcomeMessagesRaw: (
    accountId: string,
    params: { peerId?: string }
  ): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:ephemeral:delete-all-welcome-messages-raw', { accountId, ...params }),
  ephemeralGetWelcomeMessagesRaw: (
    accountId: string,
    params: { peerId?: string; hash?: bigint | number }
  ): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:ephemeral:get-welcome-messages-raw', { accountId, ...params }),
  toncenterPerformApiRequestRaw: (accountId: string, params: MtprotoDynamicParams = {}): Promise<MtprotoDynamicResult> =>
    ipcContract.invoke('telegram:toncenter:perform-api-request-raw', { accountId, ...params }),
}
