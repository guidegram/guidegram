import { ipcContract } from './ipcContract'
import type {
  ChatDetails,
  DialogItem,
  DiscussionThreadInfo,
  ForumTopicItem,
  ChatStatsResult,
  AdminLogResponse,
  ChatMembersResult,
  ChatMembersQuery,
  AddChatMembersResult,
  ChatAdminRightsPayload,
  ChatRestrictionsPayload,
  ChatSettingsInput,
  ChatSettingsUpdateResult,
  ChatInviteLink,
  ChatInviteLinksResult,
  ChatInviteLinksQuery,
  ChatInviteLinkInput,
  ChatInviteLinkMutationResult,
  ChatJoinRequestsResult,
  ChatJoinRequestAction,
  ChatJoinRequestResolveResult,
  ChatJoinRequestBulkResolveResult,
  ForumTopicInput,
  ForumTopicMutationResult,
  ForumTopicCreateResult,
} from '../../types/telegramTypes'

export const channelsApi = {
  getChatStats: (accountId: string, chatId: string): Promise<ChatStatsResult> =>
    ipcContract.invoke('telegram:get-chat-stats', { accountId, chatId }),
  exportChatInvite: (accountId: string, chatId: string): Promise<string | null> =>
    ipcContract.invoke('telegram:export-chat-invite', { accountId, chatId }),
  joinChatInvite: (
    accountId: string,
    inviteLink: string
  ): Promise<{ status: 'ok' | 'request_sent' | 'webview'; chatId?: string; title?: string }> =>
    ipcContract.invoke('telegram:join-chat-invite', { accountId, inviteLink }),
  getChatInviteLinks: (
    accountId: string,
    chatId: string,
    query?: ChatInviteLinksQuery
  ): Promise<ChatInviteLinksResult> =>
    ipcContract.invoke('telegram:get-chat-invite-links', { accountId, chatId, query }),
  createChatInviteLink: (
    accountId: string,
    chatId: string,
    input: ChatInviteLinkInput
  ): Promise<ChatInviteLink> =>
    ipcContract.invoke('telegram:create-chat-invite-link', { accountId, chatId, input }),
  editChatInviteLink: (
    accountId: string,
    chatId: string,
    link: string,
    input: ChatInviteLinkInput
  ): Promise<ChatInviteLinkMutationResult> =>
    ipcContract.invoke('telegram:edit-chat-invite-link', { accountId, chatId, link, input }),
  revokeChatInviteLink: (
    accountId: string,
    chatId: string,
    link: string
  ): Promise<ChatInviteLinkMutationResult> =>
    ipcContract.invoke('telegram:revoke-chat-invite-link', { accountId, chatId, link }),
  deleteChatInviteLink: (accountId: string, chatId: string, link: string): Promise<boolean> =>
    ipcContract.invoke('telegram:delete-chat-invite-link', { accountId, chatId, link }),
  getChatJoinRequests: (
    accountId: string,
    chatId: string,
    link?: string,
    query?: { query?: string; limit?: number; offsetDate?: number }
  ): Promise<ChatJoinRequestsResult> =>
    ipcContract.invoke('telegram:get-chat-join-requests', { accountId, chatId, link, query }),
  hideChatJoinRequest: (
    accountId: string,
    chatId: string,
    userId: string,
    action: ChatJoinRequestAction
  ): Promise<ChatJoinRequestResolveResult> =>
    ipcContract.invoke('telegram:hide-chat-join-request', { accountId, chatId, userId, action }),
  hideAllChatJoinRequests: (
    accountId: string,
    chatId: string,
    action: ChatJoinRequestAction,
    link?: string
  ): Promise<ChatJoinRequestBulkResolveResult> =>
    ipcContract.invoke('telegram:hide-all-chat-join-requests', { accountId, chatId, action, link }),
  getChatDetails: (accountId: string, chatId: string): Promise<ChatDetails> =>
    ipcContract.invoke('telegram:get-chat-details', { accountId, chatId }),
  getChatMembers: (
    accountId: string,
    chatId: string,
    options?: ChatMembersQuery
  ): Promise<ChatMembersResult> =>
    ipcContract.invoke('telegram:get-chat-members', { accountId, chatId, options }),
  addChatMembers: (
    accountId: string,
    chatId: string,
    userIds: string[]
  ): Promise<AddChatMembersResult> =>
    ipcContract.invoke('telegram:add-chat-members', { accountId, chatId, userIds }),
  kickChatMember: (accountId: string, chatId: string, userId: string): Promise<void> =>
    ipcContract.invoke('telegram:kick-chat-member', { accountId, chatId, userId }),
  banChatMember: (
    accountId: string,
    chatId: string,
    userId: string,
    untilDate?: number
  ): Promise<void> =>
    ipcContract.invoke('telegram:ban-chat-member', { accountId, chatId, userId, untilDate }),
  unbanChatMember: (accountId: string, chatId: string, userId: string): Promise<void> =>
    ipcContract.invoke('telegram:unban-chat-member', { accountId, chatId, userId }),
  restrictChatMember: (
    accountId: string,
    chatId: string,
    userId: string,
    restrictions: ChatRestrictionsPayload
  ): Promise<void> =>
    ipcContract.invoke('telegram:restrict-chat-member', {
      accountId,
      chatId,
      userId,
      restrictions,
    }),
  promoteChatMember: (
    accountId: string,
    chatId: string,
    userId: string,
    rights: ChatAdminRightsPayload,
    rank?: string
  ): Promise<void> =>
    ipcContract.invoke('telegram:promote-chat-member', {
      accountId,
      chatId,
      userId,
      rights,
      rank,
    }),
  setChatMemberRank: (
    accountId: string,
    chatId: string,
    userId: string,
    rank: string | null
  ): Promise<void> =>
    ipcContract.invoke('telegram:set-chat-member-rank', { accountId, chatId, userId, rank }),
  demoteChatMember: (
    accountId: string,
    chatId: string,
    userId: string
  ): Promise<void> =>
    ipcContract.invoke('telegram:demote-chat-member', { accountId, chatId, userId }),
  transferChatOwnership: (
    accountId: string,
    chatId: string,
    userId: string,
    password?: string
  ): Promise<void> =>
    ipcContract.invoke('telegram:transfer-chat-ownership', { accountId, chatId, userId, password }),
  updateChatSettings: (
    accountId: string,
    chatId: string,
    settings: ChatSettingsInput
  ): Promise<ChatSettingsUpdateResult> =>
    ipcContract.invoke('telegram:update-chat-settings', { accountId, chatId, settings }),
  getDiscussionMessage: (accountId: string, peerId: string, msgId: number): Promise<DiscussionThreadInfo | null> =>
    ipcContract.invoke('telegram:get-discussion-message', { accountId, peerId, msgId }),
  setDiscussionGroup: (accountId: string, broadcastId: string, groupId: string): Promise<boolean> =>
    ipcContract.invoke('telegram:set-discussion-group', { accountId, broadcastId, groupId }),
  getForumTopics: (accountId: string, chatId: string): Promise<ForumTopicItem[]> =>
    ipcContract.invoke('telegram:get-forum-topics', { accountId, chatId }),
  setChatForumEnabled: (accountId: string, chatId: string, enabled: boolean): Promise<ChatDetails> =>
    ipcContract.invoke('telegram:set-chat-forum-enabled', { accountId, chatId, enabled }),
  createForumTopic: (
    accountId: string,
    chatId: string,
    title: string,
    options?: { iconColor?: number; iconEmojiId?: string }
  ): Promise<ForumTopicCreateResult> =>
    ipcContract.invoke('telegram:create-forum-topic', { accountId, chatId, title, ...options }),
  editForumTopic: (
    accountId: string,
    chatId: string,
    topicId: number,
    input: ForumTopicInput
  ): Promise<ForumTopicMutationResult> =>
    ipcContract.invoke('telegram:edit-forum-topic', { accountId, chatId, topicId, input }),
  setForumTopicPinned: (
    accountId: string,
    chatId: string,
    topicId: number,
    pinned: boolean
  ): Promise<ForumTopicMutationResult> =>
    ipcContract.invoke('telegram:set-forum-topic-pinned', { accountId, chatId, topicId, pinned }),
  deleteForumTopic: (accountId: string, chatId: string, topicId: number): Promise<ForumTopicMutationResult> =>
    ipcContract.invoke('telegram:delete-forum-topic', { accountId, chatId, topicId }),
  getAdminLog: (
    accountId: string,
    channelId: string,
    q?: string,
    limit?: number,
    maxId?: string
  ): Promise<AdminLogResponse> =>
    ipcContract.invoke('telegram:get-admin-log', {
      accountId,
      channelId,
      q,
      limit,
      maxId,
    }),
  channelGetParticipants: (accountId: string, channelId: string, filterName = 'recent', offset = 0, limit = 50): Promise<Record<string, unknown>> =>
    ipcContract.invoke('telegram:channel-get-participants', { accountId, channelId, filterName, offset, limit }),
  channelGetAdminLog: (accountId: string, channelId: string, options?: Record<string, unknown>): Promise<Record<string, unknown>> =>
    ipcContract.invoke('telegram:channel-get-admin-log', { accountId, channelId, options }),
  channelToggleSlowMode: (accountId: string, channelId: string, seconds: number): Promise<Record<string, unknown>> =>
    ipcContract.invoke('telegram:channel-toggle-slow-mode', { accountId, channelId, seconds }),
  channelToggleJoinRequest: (accountId: string, channelId: string, enabled: boolean): Promise<Record<string, unknown>> =>
    ipcContract.invoke('telegram:channel-toggle-join-request', { accountId, channelId, enabled }),
  channelToggleAntiSpam: (accountId: string, channelId: string, enabled: boolean): Promise<Record<string, unknown>> =>
    ipcContract.invoke('telegram:channel-toggle-anti-spam', { accountId, channelId, enabled }),
  channelToggleForum: (accountId: string, channelId: string, enabled: boolean): Promise<Record<string, unknown>> =>
    ipcContract.invoke('telegram:channel-toggle-forum', { accountId, channelId, enabled }),
  channelGetRecommendations: (accountId: string, channelId?: string): Promise<Array<Record<string, unknown>>> =>
    ipcContract.invoke('telegram:channel-get-recommendations', { accountId, channelId }),
  channelUpdatePaidMessagesPrice: (accountId: string, channelId: string, stars: bigint): Promise<Record<string, unknown>> =>
    ipcContract.invoke('telegram:channel-update-paid-messages-price', { accountId, channelId, stars }),
  createGroup: (accountId: string, title: string, userIds: string[]): Promise<DialogItem | null> =>
    ipcContract.invoke('telegram:create-group', { accountId, title, userIds }),
  createChannel: (accountId: string, title: string, about: string, isMegagroup?: boolean): Promise<DialogItem | null> =>
    ipcContract.invoke('telegram:create-channel', { accountId, title, about, isMegagroup }),
}
