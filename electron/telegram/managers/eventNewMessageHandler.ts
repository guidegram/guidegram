import { TelegramClient } from '@mtcute/node'
import { Long } from '@mtcute/core'
import { Logger } from '../logger'
import { isPeerMatch, formatEntityName } from '../helpers/peerHelpers'
import { extractStrippedThumb } from '../helpers/mediaHelpers'
import { parseMtprotoEntities, parseMtprotoReplyMarkup } from '../helpers/entityRichHelpers'
import { parseMessageAction } from '../helpers/messageActionParser'
import { extractRichMessagePayload, parseMarkdownTable } from '../helpers/richBlockHelpers'
import { MessageItem, ReplyInfo, ServiceActionData, ServiceActionType } from '../types'
import { ManagerContext } from './managerContext'
import { parseIncomingMessageMedia, updateDialogsCacheOnNewMessage } from './eventNewMessageHelpers'

export function attachNewMessageHandler(ctx: ManagerContext, accountId: string, client: TelegramClient): void {
  client.onNewMessage.add(async (msg: any) => {
    try {
      const chat = msg.chat as any
      const chatId = chat?.id?.toString() || ''
      if (chatId) {
        const rawChatHash = chat?.accessHash || chat?.raw?.accessHash || (msg.raw as any)?.peer?.accessHash
        if (rawChatHash) {
          ctx.setPeerAccessHash(accountId, chatId, rawChatHash)
          const cleanId = chatId.replace(/^-100/, '').replace(/^-/, '')
          ctx.setPeerAccessHash(accountId, cleanId, rawChatHash)
        }
      }
      if (msg.sender?.id) {
        const senderIdStr = String(msg.sender.id)
        const senderHash = msg.sender.accessHash || (msg.sender as any).raw?.accessHash
        if (senderHash) ctx.setPeerAccessHash(accountId, senderIdStr, senderHash)
        if (msg.sender.isContact || (msg.sender as any).contact) {
          ctx.addContactPeer(accountId, senderIdStr)
          if (chatId) ctx.addContactPeer(accountId, chatId)
        }
      }
      if (chat?.isContact || chat?.contact || (chat as any)?.raw?.contact) {
        ctx.addContactPeer(accountId, chatId)
      }
      if (chat?.photo?.small) ctx.peerPhotos.set(`${accountId}_${chatId}`, chat.photo.small)
      if (chat?.photo?.big) ctx.peerBigPhotos.set(`${accountId}_${chatId}`, chat.photo.big)

      const media = parseIncomingMessageMedia(msg.raw?.media)
      const entities = parseMtprotoEntities(msg.raw?.entities)
      const rawMarkup = msg.raw?.replyMarkup || msg.raw?.reply_markup
      const replyMarkup = parseMtprotoReplyMarkup(rawMarkup, chatId, msg.id, (key, data) => {
        ctx.botButtonCache.set(`${accountId}_${key}`, data)
      })

      let replyTo: ReplyInfo | undefined
      if (msg.raw?.replyTo?.replyToMsgId) {
        replyTo = {
          replyToMsgId: msg.raw.replyTo.replyToMsgId,
          text: msg.raw.replyTo.quoteText || '',
          senderName: 'Reply',
        }
      }

      const senderIdStr = msg.sender?.id?.toString()
      if (msg.sender?.photo && senderIdStr) {
        const senderThumb = extractStrippedThumb(msg.sender.photo)
        if (senderThumb) ctx.thumbCache.set(`${accountId}_${senderIdStr}`, senderThumb)
        if (msg.sender.photo.small) {
          ctx.peerPhotos.set(`${accountId}_${senderIdStr}`, msg.sender.photo.small)
        } else if (msg.sender.photo._ === 'userProfilePhoto' && msg.sender.photo.photoId) {
          const accessHash =
            msg.sender.accessHash || ctx.peerAccessHashes.get(`${accountId}_${senderIdStr}`) || Long.ZERO
          ctx.peerPhotos.set(`${accountId}_${senderIdStr}`, {
            _: 'inputPeerPhotoFileLocation',
            peer: { _: 'inputPeerUser', userId: msg.sender.id, accessHash },
            photoId: msg.sender.photo.photoId,
            big: false,
          })
        }
      }
      const senderAvatarUrl = senderIdStr
        ? ctx.avatarCache.get(`${accountId}_${senderIdStr}`) ||
          ctx.thumbCache.get(`${accountId}_${senderIdStr}`) ||
          extractStrippedThumb(msg.sender?.photo)
        : undefined
      const senderName = formatEntityName(msg.sender || chat, '')

      const isService = msg.raw?._ === 'messageService' || Boolean(msg.action)
      const isSilent = Boolean(msg.isSilent || (msg.raw as any)?.silent)
      const isMention = Boolean(msg.isMention || (msg.raw as any)?.mentioned)
      const isChannelPost = Boolean(msg.isChannelPost || (msg.raw as any)?.post)
      const isOutgoing = Boolean(msg.isOutgoing || (msg.raw as any)?.out || msg.sender?.isSelf)

      let cachedNotify = ctx.getPeerNotify(accountId, chatId)
      if (!cachedNotify) {
        try {
          const cachedDialogs = ctx.store.loadDialogsCache(accountId)
          const match = cachedDialogs?.find((d) => d.id === chatId || isPeerMatch(d.id, chatId))
          if (match && typeof match.isMuted === 'boolean') {
            cachedNotify = { isMuted: match.isMuted }
            ctx.setPeerNotify(accountId, chatId, match.isMuted)
          }
        } catch (_) {}
      }

      const isBotAccount = Boolean(ctx.clients.get(accountId)?.info?.isBot)
      const isGroupChat =
        chat?.chatType === 'group' ||
        chat?.chatType === 'supergroup' ||
        (chatId.startsWith('-') && !chatId.startsWith('-100'))
      const isBroadcastChannel =
        chat?.chatType === 'channel' ||
        (chatId.startsWith('-100') && !chat?.chatType?.includes('group') && !isGroupChat)
      const defaults = ctx.globalNotifyDefaults.get(accountId)
      let isChatMuted = cachedNotify
        ? cachedNotify.isMuted
        : isBotAccount || isBroadcastChannel
          ? defaults
            ? defaults.broadcasts
            : true
          : isGroupChat
            ? defaults
              ? defaults.chats
              : false
            : defaults
              ? defaults.users
              : false

      if ((msg.raw as any)?.notifySettings) {
        const parsed = ctx.parseNotifyMuted((msg.raw as any).notifySettings)
        if (parsed !== null) isChatMuted = parsed
      }

      let text = msg.text || ''
      let actionType: ServiceActionType | undefined
      let actionData: ServiceActionData | undefined
      if (isService) {
        const rawAction = msg.raw?.action || msg.action
        if (rawAction) {
          const parsed = parseMessageAction(rawAction, msg.raw?.fromId, undefined, undefined, senderName)
          text = parsed.text
          actionType = parsed.actionType
          actionData = parsed.actionData
        }
      }

      ctx.registerRichPhotosFromMessage(accountId, msg.raw || msg)
      let richMessage = extractRichMessagePayload(msg.raw || msg)
      if (!richMessage && text) {
        const parsedTable = parseMarkdownTable(text)
        if (parsedTable) richMessage = { blocks: [parsedTable], rtl: true }
      }

      const item: MessageItem = {
        id: msg.id,
        chatId,
        accountId,
        text,
        date: msg.date ? Math.floor(msg.date.getTime() / 1000) : Math.floor(Date.now() / 1000),
        isOutgoing,
        isSilent,
        isMention,
        isChannelPost,
        senderName,
        senderUsername: msg.sender?.username,
        senderId: senderIdStr,
        senderAvatarUrl,
        groupedId: msg.raw?.groupedId ? String(msg.raw.groupedId) : undefined,
        ...media,
        replyToMsgId: msg.raw?.replyTo?.replyToMsgId,
        replyTo,
        replyMarkup,
        richMessage,
        entities,
        isService,
        actionType,
        actionData,
      }
      const currTop = ctx.topMessageIds.get(`${accountId}_${chatId}`) || 0
      if (msg.id > currTop) ctx.topMessageIds.set(`${accountId}_${chatId}`, msg.id)
      if (msg.id) {
        ctx.rawMessagesCache.set(`${accountId}_${chatId}_${msg.id}`, msg.raw || msg)
        const bareId = chatId.replace(/^-100/, '').replace(/^-/, '')
        ctx.rawMessagesCache.set(`${accountId}_${bareId}_${msg.id}`, msg.raw || msg)
        if (ctx.rawMessagesCache.size > 3000) {
          const keys = Array.from(ctx.rawMessagesCache.keys()).slice(0, 500)
          for (const k of keys) ctx.rawMessagesCache.delete(k)
        }
      }
      const isLeftChat = ctx.isNonMemberChatEntity(chat)
      ctx.store.recordMessage(accountId, chatId, item)
      if (isBotAccount) ctx.store.recordBotMessage(accountId, chatId, item)
      updateDialogsCacheOnNewMessage(ctx, accountId, chatId, chat, item, entities, isLeftChat, isChatMuted)

      const isPrivateChat = chat ? chat.chatType === 'private' || chat.chatType === 'bot' : !chatId.startsWith('-')
      if (media.mediaType === 'photo' && isPrivateChat && msg.id && !isOutgoing) {
        ctx
          .downloadMedia(accountId, chatId, msg.id, false)
          .then((downloadedUrl) => {
            if (downloadedUrl) {
              ctx.onEventCallback?.('telegram:media-downloaded', {
                accountId,
                chatId,
                messageId: msg.id,
                mediaUrl: downloadedUrl,
              })
            }
          })
          .catch((dlErr) => {
            Logger.warn(`[AccountManager] Fast auto-download for PV photo ${msg.id} encountered error:`, dlErr)
          })
        ctx.downloadMedia(accountId, chatId, msg.id, true).catch(() => {})
      }

      ctx.onEventCallback?.('telegram:new-message', {
        accountId,
        chatId,
        message: item,
        isCatchUp: ctx.catchingUpAccounts.has(accountId),
        chatInfo: chat
          ? {
              id: chatId,
              title: formatEntityName(chat, 'Chat'),
              isUser: chat.chatType === 'private' || chat.chatType === 'bot',
              isGroup: chat.chatType === 'group' || chat.chatType === 'supergroup',
              isChannel: chat.chatType === 'channel',
              isBroadcast: chat.chatType === 'channel',
              isBot: chat.chatType === 'bot',
              isContact: Boolean(
                chat.isContact ||
                  chat.contact ||
                  (chat as any).raw?.contact ||
                  msg.sender?.isContact ||
                  (msg.sender as any)?.contact ||
                  ctx.isContactPeer(accountId, chatId) ||
                  (senderIdStr && ctx.isContactPeer(accountId, senderIdStr))
              ),
              isMuted: isLeftChat ? true : isChatMuted,
              isLeft: isLeftChat,
            }
          : undefined,
      })
      if (actionType === 'message_pinned') {
        ctx.onEventCallback?.('telegram:pinned-messages-updated', { accountId, chatId, actionData })
      }
    } catch (e) {
      Logger.warn('[AccountManager] Error processing new message update:', e)
    }
  })
}
