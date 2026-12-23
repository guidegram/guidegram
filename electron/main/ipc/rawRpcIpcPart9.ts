import { app, dialog } from 'electron'
import { Logger } from '../../telegram/logger'
import { mainContext } from '../context'
import { registerUniqueIpcHandle } from '../ipcRegistry'

export function registerRawRpcIpcPart9(): void {
  registerUniqueIpcHandle('telegram:messages:get-attach-menu-bot', async (_event, { accountId, botId }) => {
    try {
      return await mainContext.accountManager.getAttachMenuBot(accountId, botId)
    } catch (err: any) {
      Logger.warn('[IPC] getAttachMenuBot error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-attach-menu-bots', async (_event, { accountId, hash }) => {
    try {
      return await mainContext.accountManager.getAttachMenuBots(accountId, hash)
    } catch (err: any) {
      Logger.warn('[IPC] getAttachMenuBots error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-attached-stickers', async (_event, { accountId, media }) => {
    try {
      return await mainContext.accountManager.getAttachedStickers(accountId, media)
    } catch (err: any) {
      Logger.warn('[IPC] getAttachedStickers error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-available-effects', async (_event, { accountId, hash }) => {
    try {
      return await mainContext.accountManager.getAvailableEffects(accountId, hash)
    } catch (err: any) {
      Logger.warn('[IPC] getAvailableEffects error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-available-reactions', async (_event, { accountId, hash }) => {
    try {
      return await mainContext.accountManager.getAvailableReactions(accountId, hash)
    } catch (err: any) {
      Logger.warn('[IPC] getAvailableReactions error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-bot-app', async (_event, { accountId, app, hash }) => {
    try {
      return await mainContext.accountManager.getBotApp(accountId, app, hash)
    } catch (err: any) {
      Logger.warn('[IPC] getBotApp error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-bot-callback-answer', async (_event, { accountId, options }) => {
    try {
      return await mainContext.accountManager.getBotCallbackAnswerDirect(accountId, options || {})
    } catch (err: any) {
      Logger.warn('[IPC] getBotCallbackAnswer error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-chat-invite-importers', async (_event, { accountId, options }) => {
    try {
      return await mainContext.accountManager.getChatInviteImporters(accountId, options || {})
    } catch (err: any) {
      Logger.warn('[IPC] getChatInviteImporters error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-chats', async (_event, { accountId, id }) => {
    try {
      return await mainContext.accountManager.getChatsRaw(accountId, id)
    } catch (err: any) {
      Logger.warn('[IPC] getChats error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-common-chats', async (_event, { accountId, userId, limit }) => {
    try {
      return await mainContext.accountManager.getCommonChats(accountId, userId, limit)
    } catch (err: any) {
      Logger.warn('[IPC] getCommonChats error:', err)
      return []
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-custom-emoji-documents', async (_event, { accountId, documentId }) => {
    try {
      return await mainContext.accountManager.getCustomEmojiDocumentsRaw(accountId, documentId)
    } catch (err: any) {
      Logger.warn('[IPC] getCustomEmojiDocuments error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-default-history-ttl', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.getDefaultHistoryTTL(accountId)
    } catch (err: any) {
      Logger.warn('[IPC] getDefaultHistoryTTL error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-default-tag-reactions', async (_event, { accountId, hash }) => {
    try {
      return await mainContext.accountManager.getDefaultTagReactions(accountId, hash)
    } catch (err: any) {
      Logger.warn('[IPC] getDefaultTagReactions error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-dh-config', async (_event, { accountId, version, randomLength }) => {
    try {
      return await mainContext.accountManager.getDhConfig(accountId, version, randomLength)
    } catch (err: any) {
      Logger.warn('[IPC] getDhConfig error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-dialog-filters', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.getDialogFiltersRaw(accountId)
    } catch (err: any) {
      Logger.warn('[IPC] getDialogFilters error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-dialog-unread-marks', async (_event, { accountId, parentPeerId }) => {
    try {
      return await mainContext.accountManager.getDialogUnreadMarks(accountId, parentPeerId)
    } catch (err: any) {
      Logger.warn('[IPC] getDialogUnreadMarks error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-document-by-hash', async (_event, { accountId, sha256, size, mimeType }) => {
    try {
      return await mainContext.accountManager.getDocumentByHash(accountId, sha256, size, mimeType)
    } catch (err: any) {
      Logger.warn('[IPC] getDocumentByHash error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-emoji-game-info', async (_event, { accountId, params }) => {
    try {
      return await mainContext.accountManager.getEmojiGameInfo(accountId, params)
    } catch (err: any) {
      Logger.warn('[IPC] getEmojiGameInfo error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-emoji-groups', async (_event, { accountId, hash }) => {
    try {
      return await mainContext.accountManager.getEmojiGroups(accountId, hash)
    } catch (err: any) {
      Logger.warn('[IPC] getEmojiGroups error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-emoji-keywords', async (_event, { accountId, langCode }) => {
    try {
      return await mainContext.accountManager.getEmojiKeywords(accountId, langCode)
    } catch (err: any) {
      Logger.warn('[IPC] getEmojiKeywords error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-emoji-keywords-difference', async (_event, { accountId, langCode, fromVersion }) => {
    try {
      return await mainContext.accountManager.getEmojiKeywordsDifference(accountId, langCode, fromVersion)
    } catch (err: any) {
      Logger.warn('[IPC] getEmojiKeywordsDifference error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-emoji-keywords-languages', async (_event, { accountId, langCodes }) => {
    try {
      return await mainContext.accountManager.getEmojiKeywordsLanguages(accountId, langCodes)
    } catch (err: any) {
      Logger.warn('[IPC] getEmojiKeywordsLanguages error:', err)
      return []
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-emoji-profile-photo-groups', async (_event, { accountId, hash }) => {
    try {
      return await mainContext.accountManager.getEmojiProfilePhotoGroups(accountId, hash)
    } catch (err: any) {
      Logger.warn('[IPC] getEmojiProfilePhotoGroups error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-emoji-status-groups', async (_event, { accountId, hash }) => {
    try {
      return await mainContext.accountManager.getEmojiStatusGroups(accountId, hash)
    } catch (err: any) {
      Logger.warn('[IPC] getEmojiStatusGroups error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-emoji-sticker-groups', async (_event, { accountId, hash }) => {
    try {
      return await mainContext.accountManager.getEmojiStickerGroups(accountId, hash)
    } catch (err: any) {
      Logger.warn('[IPC] getEmojiStickerGroups error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-emoji-stickers', async (_event, { accountId, hash }) => {
    try {
      return await mainContext.accountManager.getEmojiStickersRaw(accountId, hash)
    } catch (err: any) {
      Logger.warn('[IPC] getEmojiStickers error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-emoji-url', async (_event, { accountId, langCode }) => {
    try {
      return await mainContext.accountManager.getEmojiURL(accountId, langCode)
    } catch (err: any) {
      Logger.warn('[IPC] getEmojiURL error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-exported-chat-invite', async (_event, { accountId, peerId, link }) => {
    try {
      return await mainContext.accountManager.getExportedChatInvite(accountId, peerId, link)
    } catch (err: any) {
      Logger.warn('[IPC] getExportedChatInvite error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-exported-chat-invites', async (_event, { accountId, revoked, peerId, adminIdId, offsetDate, offsetLink, limit }) => {
    try {
      return await mainContext.accountManager.getExportedChatInvitesRaw(accountId, revoked, peerId, adminIdId, offsetDate, offsetLink, limit)
    } catch (err: any) {
      Logger.warn('[IPC] getExportedChatInvites error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:messages:get-extended-media', async (_event, { accountId, peerId, id }) => {
    try {
      return await mainContext.accountManager.getExtendedMedia(accountId, peerId, id)
    } catch (err: any) {
      Logger.warn('[IPC] getExtendedMedia error:', err)
      return null
    }
  })
}
