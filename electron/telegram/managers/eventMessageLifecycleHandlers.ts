import { TelegramClient } from '@mtcute/node'
import { Logger } from '../logger'
import { swrCache } from '../../swrCache'
import { formatEntityName } from '../helpers/peerHelpers'
import { parseMtprotoEntities, parseMtprotoReplyMarkup } from '../helpers/entityRichHelpers'
import { extractExtraMediaInfo } from '../helpers/actionPollHelpers'
import { extractRichMessagePayload, parseMarkdownTable } from '../helpers/richBlockHelpers'
import { MessageItem } from '../types'
import { ManagerContext } from './managerContext'

export function attachMessageLifecycleHandlers(
  ctx: ManagerContext,
  accountId: string,
  client: TelegramClient
): void {
  client.onEditMessage.add(async (msg: any) => {
    try {
      const chatId = msg.chat?.id?.toString() || ''
      const editDate = msg.editDate ? Math.floor(msg.editDate.getTime() / 1000) : Math.floor(Date.now() / 1000)
      const entities = parseMtprotoEntities(msg.raw?.entities)
      const text = msg.text || msg.raw?.message || ''
      const rawMarkup = msg.raw?.replyMarkup || msg.raw?.reply_markup
      const replyMarkup = parseMtprotoReplyMarkup(rawMarkup, chatId, msg.id, (key, data) => {
        ctx.botButtonCache.set(`${accountId}_${key}`, data)
      })

      ctx.registerRichPhotosFromMessage(accountId, msg.raw || msg)
      let richMessage = extractRichMessagePayload(msg.raw || msg)
      if (!richMessage && text) {
        const parsedTable = parseMarkdownTable(text)
        if (parsedTable) richMessage = { blocks: [parsedTable], rtl: true }
      }

      const senderName = formatEntityName(msg.sender, '')
      const senderId = msg.sender?.id ? String(msg.sender.id) : undefined
      const updated = ctx.store.recordMessageEdit(
        accountId,
        chatId,
        msg.id,
        text,
        editDate,
        entities,
        msg.isOutgoing,
        senderName
      )

      const extraMedia = extractExtraMediaInfo(msg.raw?.media)
      const item: MessageItem = {
        ...(updated || {}),
        id: msg.id,
        chatId,
        accountId,
        senderId: updated?.senderId || senderId,
        senderName: updated?.senderName || senderName || undefined,
        senderUsername: updated?.senderUsername || msg.sender?.username,
        text,
        date: msg.date ? Math.floor(msg.date.getTime() / 1000) : Math.floor(Date.now() / 1000),
        editDate,
        isOutgoing: msg.isOutgoing,
        entities,
        replyMarkup,
        richMessage,
        ...(extraMedia.mediaType ? { mediaType: extraMedia.mediaType, mediaMeta: extraMedia.mediaMeta } : {}),
      }

      const isBotAccount = Boolean(ctx.clients.get(accountId)?.info?.isBot)
      if (isBotAccount && chatId) {
        ctx.store.recordBotMessage(accountId, chatId, item)
        const currTop = ctx.topMessageIds.get(`${accountId}_${chatId}`) || 0
        if (msg.id > currTop) ctx.topMessageIds.set(`${accountId}_${chatId}`, msg.id)
      }

      ctx.onEventCallback?.('telegram:message-edited', { accountId, chatId, message: item })
    } catch (e) {
      Logger.warn('[AccountManager] Error processing edit message update:', e)
    }
  })

  client.onUserTyping.add((update: any) => {
    try {
      const chatId = update.chatId != null ? String(update.chatId) : ''
      if (!chatId) return
      const rawAction = update.raw?.action
      const actionType = rawAction?._ || ''

      if (
        actionType === 'sendMessageTextDraftAction' ||
        actionType === 'sendMessageRichMessageDraftAction' ||
        actionType === 'inputSendMessageRichMessageDraftAction' ||
        actionType === 'sendMessageStopDraftAction'
      ) {
        const draftId = String(rawAction?.randomId ?? update.draftId ?? update.userId ?? '0')
        const stopped = actionType === 'sendMessageStopDraftAction'
        const draftText = actionType === 'sendMessageTextDraftAction' ? rawAction?.text?.text || '' : undefined
        const draftEntities =
          actionType === 'sendMessageTextDraftAction' && rawAction?.text?.entities
            ? parseMtprotoEntities(rawAction.text.entities)
            : undefined
        if (
          (actionType === 'sendMessageRichMessageDraftAction' ||
            actionType === 'inputSendMessageRichMessageDraftAction') &&
          rawAction?.richMessage
        ) {
          ctx.registerRichPhotosFromMessage(accountId, { richMessage: rawAction.richMessage })
        }
        const draftRichMessage =
          (actionType === 'sendMessageRichMessageDraftAction' ||
            actionType === 'inputSendMessageRichMessageDraftAction') &&
          rawAction?.richMessage
            ? extractRichMessagePayload({ richMessage: rawAction.richMessage })
            : undefined

        ctx.onEventCallback?.('telegram:streaming-draft', {
          accountId,
          chatId,
          userId: String(update.userId),
          threadId: update.threadId ?? null,
          draftId,
          text: draftText,
          entities: draftEntities,
          richMessage: draftRichMessage,
          stopped,
          canStop: Boolean(rawAction?.canStop),
          keepOnStop: Boolean(rawAction?.keepOnStop),
        })
        return
      }

      ctx.onEventCallback?.('telegram:user-typing', {
        accountId,
        chatId,
        userId: String(update.userId),
        status: update.status,
        threadId: update.threadId ?? null,
      })
    } catch (e) {
      Logger.warn('[AccountManager] Error processing user typing update:', e)
    }
  })

  client.onDeleteMessage.add(async (update: any) => {
    try {
      const messageIds: number[] = update.messageIds || []
      if (messageIds.length === 0) return

      let chatId = ''
      if (update.channelId) {
        const chStr = update.channelId.toString()
        chatId = chStr.startsWith('-') ? chStr : `-100${chStr}`
      } else {
        chatId = ctx.store.findChatIdForMessageId(accountId, messageIds[0]) || ''
      }

      const keepDeleted = ctx.store.getConfig().keepDeletedMessagesLocally !== false
      const now = Math.floor(Date.now() / 1000)
      if (keepDeleted && chatId) ctx.store.recordMessageDelete(accountId, chatId, messageIds)

      ctx.onEventCallback?.('telegram:message-deleted', {
        accountId,
        chatId,
        messageIds,
        isDeletedLocally: keepDeleted,
        deletedAt: now,
      })
    } catch (e) {
      Logger.warn('[AccountManager] Error processing delete message update:', e)
    }
  })

  if (client.onHistoryRead) {
    client.onHistoryRead.add((update: any) => {
      try {
        const peerId = update.chatId?.toString()
        if (!peerId) return

        if (update.isOutbox) {
          const maxId = update.maxReadId || 0
          ctx.readOutboxMaxIds.set(`${accountId}_${peerId}`, maxId)
          ctx.onEventCallback?.('telegram:read-outbox', { accountId, chatId: peerId, maxId })

          try {
            const cached = ctx.store.loadDialogsCache(accountId)
            if (cached && cached.length > 0) {
              let changed = false
              const next = cached.map((d) => {
                if (d.id === peerId || peerId.endsWith(d.id) || d.id.endsWith(peerId)) {
                  changed = true
                  return {
                    ...d,
                    readOutboxMaxId: Math.max(d.readOutboxMaxId || 0, maxId),
                    lastMessageRead: d.lastMessageId ? d.lastMessageId <= maxId : true,
                  }
                }
                return d
              })
              if (changed) ctx.store.saveDialogsCache(accountId, next)
            }
          } catch (_) {}
        } else {
          const maxId = update.maxReadId || 0
          const nextCount = update.unreadCount ?? 0
          ctx.onEventCallback?.('telegram:read-history', { accountId, chatId: peerId, maxId, stillUnreadCount: nextCount })
          ctx.onEventCallback?.('telegram:unread-count', { accountId, chatId: peerId, unreadCount: nextCount, maxId })

          try {
            const cached = ctx.store.loadDialogsCache(accountId)
            if (cached && cached.length > 0) {
              let changed = false
              const next = cached.map((d) => {
                if (d.id === peerId || peerId.endsWith(d.id) || d.id.endsWith(peerId)) {
                  const prevMax = d.readInboxMaxId || 0
                  const nextMax = maxId > 0 ? Math.max(prevMax, maxId) : prevMax
                  if (d.unreadCount !== nextCount || nextMax !== prevMax) {
                    changed = true
                    return { ...d, unreadCount: nextCount, readInboxMaxId: nextMax }
                  }
                }
                return d
              })
              if (changed) {
                ctx.store.saveDialogsCache(accountId, next)
                swrCache.set(`${accountId}_dialogs`, next, 30_000, 300_000)
              }
            }
          } catch (_) {}
        }
      } catch (e) {
        Logger.warn('[AccountManager] Error processing onHistoryRead update:', e)
      }
    })
  }
}
