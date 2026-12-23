import { Logger } from '../../telegram/logger'
import { mainContext } from '../context'
import { registerUniqueIpcHandle } from '../ipcRegistry'

export function registerRawRpcIpcPart8(): void {
  registerUniqueIpcHandle('telegram:messages:delete-exported-chat-invite', async (_event, { accountId, peerId, link }) => {
    try {
      return await mainContext.accountManager.deleteExportedChatInvite(accountId, peerId, link)
    } catch (err: any) {
      Logger.warn('[IPC] deleteExportedChatInvite error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:delete-fact-check', async (_event, { accountId, peerId, msgId }) => {
    try {
      return await mainContext.accountManager.deleteFactCheck(accountId, peerId, msgId)
    } catch (err: any) {
      Logger.warn('[IPC] deleteFactCheck error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:delete-participant-reaction', async (_event, { accountId, peerId, msgId, participantId }) => {
    try {
      return await mainContext.accountManager.deleteParticipantReaction(accountId, peerId, msgId, participantId)
    } catch (err: any) {
      Logger.warn('[IPC] deleteParticipantReaction error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:delete-participant-reactions', async (_event, { accountId, peerId, participantId }) => {
    try {
      return await mainContext.accountManager.deleteParticipantReactions(accountId, peerId, participantId)
    } catch (err: any) {
      Logger.warn('[IPC] deleteParticipantReactions error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:delete-phone-call-history', async (_event, { accountId, revoke }) => {
    try {
      return await mainContext.accountManager.deletePhoneCallHistory(accountId, revoke)
    } catch (err: any) {
      Logger.warn('[IPC] deletePhoneCallHistory error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:delete-poll-answer', async (_event, { accountId, peerId, msgId, option }) => {
    try {
      return await mainContext.accountManager.deletePollAnswer(accountId, peerId, msgId, option)
    } catch (err: any) {
      Logger.warn('[IPC] deletePollAnswer error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:delete-quick-reply-messages', async (_event, { accountId, shortcutId, id }) => {
    try {
      return await mainContext.accountManager.deleteQuickReplyMessages(accountId, shortcutId, id)
    } catch (err: any) {
      Logger.warn('[IPC] deleteQuickReplyMessages error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:delete-revoked-exported-chat-invites', async (_event, { accountId, peerId, adminId }) => {
    try {
      return await mainContext.accountManager.deleteRevokedExportedChatInvites(accountId, peerId, adminId)
    } catch (err: any) {
      Logger.warn('[IPC] deleteRevokedExportedChatInvites error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:delete-saved-history', async (_event, { accountId, options }) => {
    try {
      return await mainContext.accountManager.deleteSavedHistory(accountId, options)
    } catch (err: any) {
      Logger.warn('[IPC] deleteSavedHistory error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:delete-topic-history', async (_event, { accountId, peerId, topMsgId }) => {
    try {
      return await mainContext.accountManager.deleteTopicHistory(accountId, peerId, topMsgId)
    } catch (err: any) {
      Logger.warn('[IPC] deleteTopicHistory error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:edit-chat-about', async (_event, { accountId, peerId, about }) => {
    try {
      return await mainContext.accountManager.editChatAbout(accountId, peerId, about)
    } catch (err: any) {
      Logger.warn('[IPC] editChatAbout error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:edit-chat-admin', async (_event, { accountId, chatId, userId, isAdmin }) => {
    try {
      return await mainContext.accountManager.editChatAdmin(accountId, chatId, userId, isAdmin)
    } catch (err: any) {
      Logger.warn('[IPC] editChatAdmin error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:edit-chat-creator', async (_event, { accountId, peerId, userId, password }) => {
    try {
      return await mainContext.accountManager.editChatCreator(accountId, peerId, userId, password)
    } catch (err: any) {
      Logger.warn('[IPC] editChatCreator error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:edit-chat-default-banned-rights', async (_event, { accountId, peerId, bannedRights }) => {
    try {
      return await mainContext.accountManager.editChatDefaultBannedRights(accountId, peerId, bannedRights)
    } catch (err: any) {
      Logger.warn('[IPC] editChatDefaultBannedRights error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:edit-chat-participant-rank', async (_event, { accountId, peerId, participantId, rank }) => {
    try {
      return await mainContext.accountManager.editChatParticipantRank(accountId, peerId, participantId, rank)
    } catch (err: any) {
      Logger.warn('[IPC] editChatParticipantRank error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:edit-chat-photo', async (_event, { accountId, chatId, photo }) => {
    try {
      return await mainContext.accountManager.editChatPhoto(accountId, chatId, photo)
    } catch (err: any) {
      Logger.warn('[IPC] editChatPhoto error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:edit-chat-title', async (_event, { accountId, chatId, title }) => {
    try {
      return await mainContext.accountManager.editChatTitle(accountId, chatId, title)
    } catch (err: any) {
      Logger.warn('[IPC] editChatTitle error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:edit-exported-chat-invite', async (_event, { accountId, peerId, link, options }) => {
    try {
      return await mainContext.accountManager.editExportedChatInvite(accountId, peerId, link, options)
    } catch (err: any) {
      Logger.warn('[IPC] editExportedChatInvite error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:edit-fact-check', async (_event, { accountId, peerId, msgId, text }) => {
    try {
      return await mainContext.accountManager.editFactCheck(accountId, peerId, msgId, text)
    } catch (err: any) {
      Logger.warn('[IPC] editFactCheck error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:edit-forum-topic', async (_event, { accountId, chatId, topicId, options }) => {
    try {
      return await mainContext.accountManager.editForumTopic(accountId, chatId, topicId, options || {})
    } catch (err: any) {
      Logger.warn('[IPC] editForumTopic error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:edit-inline-bot-message', async (_event, { accountId, options }) => {
    try {
      return await mainContext.accountManager.editInlineBotMessage(accountId, options || {})
    } catch (err: any) {
      Logger.warn('[IPC] editInlineBotMessage error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:edit-message', async (_event, { accountId, chatId, messageId, text }) => {
    try {
      return await mainContext.accountManager.editMessage(accountId, chatId, messageId, text)
    } catch (err: any) {
      Logger.warn('[IPC] editMessage error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:edit-quick-reply-shortcut', async (_event, { accountId, shortcutId, shortcut }) => {
    try {
      return await mainContext.accountManager.editQuickReplyShortcut(accountId, shortcutId, shortcut)
    } catch (err: any) {
      Logger.warn('[IPC] editQuickReplyShortcut error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:export-chat-invite', async (_event, { accountId, chatId }) => {
    try {
      return await mainContext.accountManager.exportChatInvite(accountId, chatId)
    } catch (err: any) {
      Logger.warn('[IPC] exportChatInvite error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:fave-sticker', async (_event, { accountId, id, unfave }) => {
    try {
      return await mainContext.accountManager.faveSticker(accountId, id, unfave)
    } catch (err: any) {
      Logger.warn('[IPC] faveSticker error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:forward-messages', async (_event, { accountId, fromChatId, toChatId, messageIds, options }) => {
    try {
      return await mainContext.accountManager.forwardMessages(accountId, fromChatId, toChatId, messageIds, options)
    } catch (err: any) {
      Logger.warn('[IPC] forwardMessages error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-admins-with-invites', async (_event, { accountId, peerId }) => {
    try {
      return await mainContext.accountManager.getAdminsWithInvites(accountId, peerId)
    } catch (err: any) {
      Logger.warn('[IPC] getAdminsWithInvites error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-all-drafts', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.getAllDrafts(accountId)
    } catch (err: any) {
      Logger.warn('[IPC] getAllDrafts error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-all-stickers', async (_event, { accountId, hash }) => {
    try {
      return await mainContext.accountManager.getAllStickersRaw(accountId, hash)
    } catch (err: any) {
      Logger.warn('[IPC] getAllStickers error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-archived-stickers', async (_event, { accountId, options }) => {
    try {
      return await mainContext.accountManager.getArchivedStickers(accountId, options || {})
    } catch (err: any) {
      Logger.warn('[IPC] getArchivedStickers error:', err)
      return null
    }
  })
}
