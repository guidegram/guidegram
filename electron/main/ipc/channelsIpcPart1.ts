import { Logger } from '../../telegram/logger'
import { mainContext } from '../context'
import { registerUniqueIpcHandle } from '../ipcRegistry'

export function registerChannelsIpcPart1(): void {
  registerUniqueIpcHandle('telegram:export-chat-invite', async (_event, { accountId, chatId }) => {
    try {
      return await mainContext.accountManager.exportChatInvite(accountId, chatId)
    } catch (err: any) {
      Logger.error(`[IPC] exportChatInvite failed:`, err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:join-chat-invite', async (_event, { accountId, inviteLink }) => {
    try {
      return await mainContext.accountManager.joinChatInvite(accountId, inviteLink)
    } catch (err: any) {
      Logger.error(`[IPC] joinChatInvite failed:`, err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:get-chat-invite-links', async (_event, { accountId, chatId, query }) => {
    try {
      return await mainContext.accountManager.getChatInviteLinks(accountId, chatId, query)
    } catch (err: any) {
      Logger.error(`[IPC] getChatInviteLinks failed:`, err)
      throw err
    }
  })

  registerUniqueIpcHandle(
    'telegram:create-chat-invite-link',
    async (_event, { accountId, chatId, input }) => {
      try {
        return await mainContext.accountManager.createChatInviteLink(accountId, chatId, input)
      } catch (err: any) {
        Logger.error(`[IPC] createChatInviteLink failed:`, err)
        throw err
      }
    }
  )

  registerUniqueIpcHandle(
    'telegram:edit-chat-invite-link',
    async (_event, { accountId, chatId, link, input }) => {
      try {
        return await mainContext.accountManager.editChatInviteLink(accountId, chatId, link, input)
      } catch (err: any) {
        Logger.error(`[IPC] editChatInviteLink failed:`, err)
        throw err
      }
    }
  )

  registerUniqueIpcHandle('telegram:revoke-chat-invite-link', async (_event, { accountId, chatId, link }) => {
    try {
      return await mainContext.accountManager.revokeChatInviteLink(accountId, chatId, link)
    } catch (err: any) {
      Logger.error(`[IPC] revokeChatInviteLink failed:`, err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:delete-chat-invite-link', async (_event, { accountId, chatId, link }) => {
    try {
      return await mainContext.accountManager.deleteChatInviteLink(accountId, chatId, link)
    } catch (err: any) {
      Logger.error(`[IPC] deleteChatInviteLink failed:`, err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:get-chat-join-requests', async (_event, { accountId, chatId, link, query }) => {
    try {
      return await mainContext.accountManager.getChatJoinRequests(accountId, chatId, link, query)
    } catch (err: any) {
      Logger.error(`[IPC] getChatJoinRequests failed:`, err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:hide-chat-join-request', async (_event, { accountId, chatId, userId, action }) => {
    try {
      return await mainContext.accountManager.hideChatJoinRequest(accountId, chatId, userId, action)
    } catch (err: any) {
      Logger.error(`[IPC] hideChatJoinRequest failed:`, err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:hide-all-chat-join-requests', async (_event, { accountId, chatId, action, link }) => {
    try {
      return await mainContext.accountManager.hideAllChatJoinRequests(accountId, chatId, action, link)
    } catch (err: any) {
      Logger.error(`[IPC] hideAllChatJoinRequests failed:`, err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:get-chat-details', async (_event, { accountId, chatId }) => {
    try {
      return await mainContext.accountManager.getChatDetails(accountId, chatId)
    } catch (err: any) {
      Logger.warn(`[IPC] getChatDetails error:`, err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:get-chat-members', async (_event, { accountId, chatId, options }) => {
    try {
      return await mainContext.accountManager.getChatMembers(accountId, chatId, options)
    } catch (err: any) {
      Logger.warn(`[IPC] getChatMembers error:`, err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:add-chat-members', async (_event, { accountId, chatId, userIds }) => {
    try {
      return await mainContext.accountManager.addChatMembers(accountId, chatId, userIds)
    } catch (err: any) {
      Logger.warn(`[IPC] addChatMembers error:`, err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:kick-chat-member', async (_event, { accountId, chatId, userId }) => {
    try {
      return await mainContext.accountManager.kickChatMember(accountId, chatId, userId)
    } catch (err: any) {
      Logger.warn(`[IPC] kickChatMember error:`, err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:ban-chat-member', async (_event, { accountId, chatId, userId, untilDate }) => {
    try {
      return await mainContext.accountManager.banChatMember(accountId, chatId, userId, untilDate)
    } catch (err: any) {
      Logger.warn(`[IPC] banChatMember error:`, err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:unban-chat-member', async (_event, { accountId, chatId, userId }) => {
    try {
      return await mainContext.accountManager.unbanChatMember(accountId, chatId, userId)
    } catch (err: any) {
      Logger.warn(`[IPC] unbanChatMember error:`, err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:restrict-chat-member', async (_event, { accountId, chatId, userId, restrictions }) => {
    try {
      return await mainContext.accountManager.restrictChatMember(accountId, chatId, userId, restrictions)
    } catch (err: any) {
      Logger.warn(`[IPC] restrictChatMember error:`, err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:promote-chat-member', async (_event, { accountId, chatId, userId, rights, rank }) => {
    try {
      return await mainContext.accountManager.promoteChatMember(accountId, chatId, userId, rights, rank)
    } catch (err: any) {
      Logger.warn(`[IPC] promoteChatMember error:`, err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:set-chat-member-rank', async (_event, { accountId, chatId, userId, rank }) => {
    try {
      return await mainContext.accountManager.setChatMemberRank(accountId, chatId, userId, rank)
    } catch (err: any) {
      Logger.warn(`[IPC] setChatMemberRank error:`, err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:demote-chat-member', async (_event, { accountId, chatId, userId }) => {
    try {
      return await mainContext.accountManager.demoteChatMember(accountId, chatId, userId)
    } catch (err: any) {
      Logger.warn(`[IPC] demoteChatMember error:`, err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:transfer-chat-ownership', async (_event, { accountId, chatId, userId, password }) => {
    try {
      return await mainContext.accountManager.transferChatOwnership(accountId, chatId, userId, password)
    } catch (err: any) {
      Logger.warn(`[IPC] transferChatOwnership error:`, err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:update-chat-settings', async (_event, { accountId, chatId, settings }) => {
    try {
      return await mainContext.accountManager.updateChatSettings(accountId, chatId, settings)
    } catch (err: any) {
      Logger.warn(`[IPC] updateChatSettings error:`, err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:get-discussion-message', async (_event, { accountId, peerId, msgId }: { accountId: string; peerId: string; msgId: number }) => {
    try {
      return await mainContext.accountManager.getDiscussionMessage(accountId, peerId, msgId)
    } catch (err: any) {
      Logger.warn('[IPC] telegram:get-discussion-message error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:set-discussion-group', async (_event, { accountId, broadcastId, groupId }: { accountId: string; broadcastId: string; groupId: string }) => {
    try {
      return await mainContext.accountManager.setDiscussionGroup(accountId, broadcastId, groupId)
    } catch (err: any) {
      Logger.warn('[IPC] telegram:set-discussion-group error:', err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:get-forum-topics', async (_event, { accountId, chatId }) => {
    try {
      return await mainContext.accountManager.getForumTopics(accountId, chatId)
    } catch (err: any) {
      Logger.warn(`[IPC] getForumTopics error:`, err)
      return []
    }
  })

  registerUniqueIpcHandle('telegram:set-chat-forum-enabled', async (_event, { accountId, chatId, enabled }) => {
    return await mainContext.accountManager.setChatForumEnabled(accountId, chatId, !!enabled)
  })

  registerUniqueIpcHandle('telegram:create-forum-topic', async (_event, { accountId, chatId, title, iconColor, iconEmojiId }) => {
    return await mainContext.accountManager.createForumTopic(accountId, chatId, title, { iconColor, iconEmojiId })
  })

  registerUniqueIpcHandle('telegram:edit-forum-topic', async (_event, { accountId, chatId, topicId, input }) => {
    return await mainContext.accountManager.editForumTopic(accountId, chatId, Number(topicId), input)
  })

  registerUniqueIpcHandle('telegram:set-forum-topic-pinned', async (_event, { accountId, chatId, topicId, pinned }) => {
    return await mainContext.accountManager.setForumTopicPinned(accountId, chatId, Number(topicId), !!pinned)
  })

  registerUniqueIpcHandle('telegram:delete-forum-topic', async (_event, { accountId, chatId, topicId }) => {
    return await mainContext.accountManager.deleteForumTopic(accountId, chatId, Number(topicId))
  })

  registerUniqueIpcHandle('telegram:get-admin-log', async (_event, { accountId, channelId, q, limit, maxId }) => {
    try {
      return await mainContext.accountManager.getAdminLog(accountId, channelId, q, limit, maxId)
    } catch (err: any) {
      Logger.warn(`[IPC] getAdminLog error:`, err)
      return { events: [], hasMore: false }
    }
  })
}
