import { ipcRenderer } from 'electron'
import type { MtprotoDynamicResult } from './ipcTypes'
import type {
  ForwardOptions,
  MessageItem,
  SendMessageOptions,
  WebPagePreview,
  InstantViewArticle,
  CallLogResult,
  ScheduledMessageItem,
  GroupCallInfo,
  GroupCallParticipantItem,
  SendableTypingStatus,
} from '../telegram/types'

export const messagingApiPart1 = {
  getCallLog: (
    accountId: string,
    limit?: number,
    offsetId?: number,
    missedOnly?: boolean
  ): Promise<CallLogResult> =>
    ipcRenderer.invoke('telegram:get-call-log', { accountId, limit, offsetId, missedOnly }),
  getMessages: (
    accountId: string,
    chatId: string,
    limit?: number,
    offsetId?: number,
    addOffset?: number,
    savedPeerId?: string
  ): Promise<MessageItem[]> =>
    ipcRenderer.invoke('telegram:get-messages', { accountId, chatId, limit, offsetId, addOffset, savedPeerId }),
  sendMessage: (
    accountId: string,
    chatId: string,
    text: string,
    replyToMsgId?: number,
    options?: SendMessageOptions
  ): Promise<MessageItem> =>
    ipcRenderer.invoke('telegram:send-message', { accountId, chatId, text, replyToMsgId, options }),
  editMessage: (
    accountId: string,
    chatId: string,
    messageId: number,
    text: string
  ): Promise<MessageItem> =>
    ipcRenderer.invoke('telegram:edit-message', { accountId, chatId, messageId, text }),
  pinMessage: (
    accountId: string,
    chatId: string,
    messageId: number,
    notify?: boolean,
    bothSides?: boolean
  ): Promise<boolean> =>
    ipcRenderer.invoke('telegram:pin-message', { accountId, chatId, messageId, notify, bothSides }),
  unpinMessage: (
    accountId: string,
    chatId: string,
    messageId: number
  ): Promise<boolean> =>
    ipcRenderer.invoke('telegram:unpin-message', { accountId, chatId, messageId }),
  getPinnedMessages: (
    accountId: string,
    chatId: string,
    limit?: number,
    offsetId?: number
  ): Promise<{ count: number; messages: any[] }> =>
    ipcRenderer.invoke('telegram:get-pinned-messages', { accountId, chatId, limit, offsetId }),
  unpinAllMessages: (
    accountId: string,
    chatId: string,
    topMsgId?: number
  ): Promise<boolean> =>
    ipcRenderer.invoke('telegram:unpin-all-messages', { accountId, chatId, topMsgId }),
  sendTyping: (
    accountId: string,
    chatId: string,
    status?: SendableTypingStatus
  ): Promise<boolean> =>
    ipcRenderer.invoke('telegram:send-typing', { accountId, chatId, status }),
  forwardMessages: (
    accountId: string,
    toChatId: string | string[],
    fromChatId: string,
    messageIds: number[],
    options: ForwardOptions
  ): Promise<boolean> =>
    ipcRenderer.invoke('telegram:forward-messages', {
      accountId,
      toChatId: Array.isArray(toChatId) ? toChatId[0] : toChatId,
      toChatIds: Array.isArray(toChatId) ? toChatId : [toChatId],
      fromChatId,
      messageIds,
      options,
    }),
  markAsRead: (accountId: string, chatId: string, maxId?: number, savedPeerId?: string): Promise<void> =>
    ipcRenderer.invoke('telegram:mark-as-read', { accountId, chatId, maxId, savedPeerId }),
  markAllAsRead: (accountId: string): Promise<{ success: boolean; count: number }> =>
    ipcRenderer.invoke('telegram:mark-all-as-read', { accountId }),
  deleteMessages: (
    accountId: string,
    chatId: string,
    messageIds: number[],
    revoke?: boolean
  ): Promise<boolean> =>
    ipcRenderer.invoke('telegram:delete-messages', { accountId, chatId, messageIds, revoke }),
  getWebPagePreview: (accountId: string, message: string, entities?: any): Promise<WebPagePreview | null> =>
    ipcRenderer.invoke('telegram:get-webpage-preview', { accountId, message, entities }),
  getWebPage: (accountId: string, url: string, hash?: number): Promise<WebPagePreview | null> =>
    ipcRenderer.invoke('telegram:get-webpage', { accountId, url, hash }),
  getInstantView: (accountId: string, url: string, hash?: number): Promise<InstantViewArticle | null> =>
    ipcRenderer.invoke('telegram:get-instant-view', { accountId, url, hash }),
  getScheduledMessages: (accountId: string, chatId: string): Promise<ScheduledMessageItem[]> =>
    ipcRenderer.invoke('telegram:get-scheduled-messages', { accountId, chatId }),
  sendScheduledMessageNow: (accountId: string, chatId: string, messageId: number): Promise<boolean> =>
    ipcRenderer.invoke('telegram:send-scheduled-message-now', { accountId, chatId, messageId }),
  deleteScheduledMessages: (accountId: string, chatId: string, messageIds: number[]): Promise<boolean> =>
    ipcRenderer.invoke('telegram:delete-scheduled-messages', { accountId, chatId, messageIds }),
  sendReaction: (
    accountId: string,
    chatId: string,
    messageId: number,
    reaction?: string | { emoji?: string; customEmojiId?: string } | Array<string | { emoji?: string; customEmojiId?: string }>,
    options?: { big?: boolean; addToRecent?: boolean }
  ): Promise<boolean> =>
    ipcRenderer.invoke('telegram:send-reaction', { accountId, chatId, messageId, reaction, options }),
  getMessageReactionsList: (
    accountId: string,
    chatId: string,
    messageId: number,
    options?: { reaction?: string | { emoji?: string; customEmojiId?: string }; offset?: string; limit?: number }
  ): Promise<MtprotoDynamicResult> =>
    ipcRenderer.invoke('telegram:get-message-reactions-list', { accountId, chatId, messageId, options }),
  getAvailableReactions: (
    accountId: string,
    hash?: number
  ): Promise<MtprotoDynamicResult> =>
    ipcRenderer.invoke('telegram:get-available-reactions', { accountId, hash }),
  sendVote: (accountId: string, chatId: string, messageId: number, options: string[]): Promise<boolean> =>
    ipcRenderer.invoke('telegram:send-vote', { accountId, chatId, messageId, options }),
  createPoll: (
    accountId: string,
    chatId: string,
    question: string,
    answers: string[],
    options?: {
      multipleChoice?: boolean
      quiz?: boolean
      correctOptionIndex?: number
      solution?: string
      anonymous?: boolean
    }
  ): Promise<boolean> =>
    ipcRenderer.invoke('telegram:create-poll', { accountId, chatId, question, answers, options }),
  sendLocation: (
    accountId: string,
    chatId: string,
    params: {
      lat: number
      long: number
      accuracyRadius?: number
      livePeriod?: number
      heading?: number
      proximityNotificationRadius?: number
      replyToMsgId?: number
    }
  ): Promise<{ success: boolean; result?: any; error?: string }> =>
    ipcRenderer.invoke('telegram:send-location', { accountId, chatId, params }),
  editLiveLocation: (
    accountId: string,
    chatId: string,
    messageId: number,
    params: {
      lat?: number
      long?: number
      stopped?: boolean
      heading?: number
      proximityNotificationRadius?: number
    }
  ): Promise<boolean> =>
    ipcRenderer.invoke('telegram:edit-live-location', { accountId, chatId, messageId, params }),
  stopLiveLocation: (
    accountId: string,
    chatId: string,
    messageId: number
  ): Promise<boolean> =>
    ipcRenderer.invoke('telegram:stop-live-location', { accountId, chatId, messageId }),
  getRecentLocations: (
    accountId: string,
    chatId: string,
    limit?: number
  ): Promise<{ count: number; locations: any[] }> =>
    ipcRenderer.invoke('telegram:get-recent-locations', { accountId, chatId, limit }),
  getGroupCall: (
    accountId: string,
    chatId: string,
    callId?: string,
    accessHash?: string
  ): Promise<{ call: GroupCallInfo; participants: GroupCallParticipantItem[] } | null> =>
    ipcRenderer.invoke('telegram:get-group-call', { accountId, chatId, callId, accessHash }),
  createGroupCall: (
    accountId: string,
    chatId: string,
    title?: string
  ): Promise<GroupCallInfo | null> =>
    ipcRenderer.invoke('telegram:create-group-call', { accountId, chatId, title }),
  joinGroupCall: (
    accountId: string,
    callId: string,
    accessHash: string,
    muted?: boolean
  ): Promise<boolean> =>
    ipcRenderer.invoke('telegram:join-group-call', { accountId, callId, accessHash, muted }),
  leaveGroupCall: (
    accountId: string,
    callId: string,
    accessHash: string
  ): Promise<boolean> =>
    ipcRenderer.invoke('telegram:leave-group-call', { accountId, callId, accessHash }),
  editGroupCallParticipant: (
    accountId: string,
    callId: string,
    accessHash: string,
    participantId: string,
    muted?: boolean,
    raiseHand?: boolean,
    volume?: number
  ): Promise<boolean> =>
    ipcRenderer.invoke('telegram:edit-group-call-participant', { accountId, callId, accessHash, participantId, muted, raiseHand, volume }),
  getCallConfig: (accountId: string): Promise<Record<string, unknown>> =>
    ipcRenderer.invoke('telegram:get-call-config', { accountId }),
  requestCall: (accountId: string, userId: string, isVideo = false): Promise<Record<string, unknown>> =>
    ipcRenderer.invoke('telegram:request-call', { accountId, userId, isVideo }),
  acceptCall: (accountId: string, callId: string, accessHash: string, gBHex?: string): Promise<Record<string, unknown>> =>
    ipcRenderer.invoke('telegram:accept-call', { accountId, callId, accessHash, gBHex }),
  confirmCall: (
    accountId: string,
    callId: string,
    accessHash: string,
    gAHex?: string,
    keyFingerprint?: string
  ): Promise<Record<string, unknown>> =>
    ipcRenderer.invoke('telegram:confirm-call', {
      accountId,
      callId,
      accessHash,
      gAHex,
      keyFingerprint,
    }),
  receivedCall: (accountId: string, callId: string, accessHash: string): Promise<boolean> =>
    ipcRenderer.invoke('telegram:received-call', { accountId, callId, accessHash }),
  discardCall: (
    accountId: string,
    callId: string,
    accessHash: string,
    duration = 0,
    reason = 'hangup'
  ): Promise<boolean> =>
    ipcRenderer.invoke('telegram:discard-call', { accountId, callId, accessHash, duration, reason }),
}
