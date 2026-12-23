import { Logger } from '../logger'
import { isPeerMatch, toLong } from '../helpers/peerHelpers'
import { formatMtprotoEntities, parseMtprotoEntities } from '../helpers/entityRichHelpers'
import { ForwardOptions, MessageItem, SendMessageOptions, SendableTypingStatus } from '../types'
import { ManagerContext } from './managerContext'

export const messageSendMethods = {
  async sendMessage(
    accountId: string,
    chatId: string,
    text: string,
    replyToMsgId?: number,
    options?: SendMessageOptions
  ): Promise<MessageItem> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)

    const inputPeer = await this.resolveInputPeer(accountId, chatId)
    const actualReplyTo = options?.replyToMsgId ?? replyToMsgId

    let msgId: number = Math.floor(Date.now() / 1000)
    let itemDate = Math.floor(Date.now() / 1000)

    const targetSchedule = options?.scheduleWhenOnline
      ? 0x7ffffffe
      : options?.scheduleDate
        ? Math.floor(options.scheduleDate / 1000)
        : undefined

    const tlEntities = formatMtprotoEntities(options?.entities)
    const monoforumTopicPeer = options?.monoforumPeerId
      ? await this.resolveInputPeer(accountId, options.monoforumPeerId)
      : undefined

    try {
      const sendTextPayload = tlEntities ? { text, entities: tlEntities } : text
      const sentMsg: any = await holder.client.sendText(inputPeer as any, sendTextPayload as any, {
        replyTo: actualReplyTo,
        toMonoforumPeer: monoforumTopicPeer,
        silent: options?.silent,
        schedule: targetSchedule ? (targetSchedule === 0x7ffffffe ? 0x7ffffffe : new Date(targetSchedule * 1000)) : undefined,
        entities: tlEntities,
      } as any)
      if (sentMsg?.id) {
        msgId = sentMsg.id
        if (sentMsg.date) itemDate = Math.floor(sentMsg.date.getTime() / 1000)
      }
    } catch (sendErr: any) {
      Logger.warn(`[AccountManager] client.sendText fallback to messages.sendMessage for ${chatId}:`, sendErr?.message || sendErr)
      const randomId = toLong(Math.floor(Math.random() * 10000000000))
      const replyToPayload = actualReplyTo
        ? {
            _: 'inputReplyToMessage' as const,
            replyToMsgId: actualReplyTo,
            ...(monoforumTopicPeer ? { monoforumPeerId: monoforumTopicPeer } : {}),
          }
        : monoforumTopicPeer
          ? { _: 'inputReplyToMonoForum' as const, monoforumPeerId: monoforumTopicPeer }
          : undefined
      const res: any = await holder.client.call({
        _: 'messages.sendMessage',
        peer: inputPeer,
        message: text,
        randomId,
        entities: tlEntities,
        replyTo: replyToPayload,
        silent: options?.silent,
        scheduleDate: targetSchedule,
      })

      if (res) {
        if (typeof res.id === 'number') {
          msgId = res.id
        } else if (Array.isArray(res.updates)) {
          const updMsg = res.updates.find((u: any) => u?.message?.id || u?.id)
          if (updMsg) {
            msgId = updMsg.message?.id || updMsg.id
          }
        }
      }
    }

    const item: MessageItem = {
      id: msgId,
      chatId,
      accountId,
      text,
      date: itemDate,
      isOutgoing: true,
      replyToMsgId: actualReplyTo,
      savedPeerId: options?.monoforumPeerId,
      entities: options?.entities,
    }
    const currTop = this.topMessageIds.get(`${accountId}_${chatId}`) || 0
    if (msgId > currTop) this.topMessageIds.set(`${accountId}_${chatId}`, msgId)
    this.store.recordMessage(accountId, chatId, item)

    const isBotAccount = Boolean(holder.info?.isBot)
    if (isBotAccount) {
      this.store.recordBotMessage(accountId, chatId, item)
    }

    try {
      const cached = this.store.loadDialogsCache(accountId) || []
      const idx = cached.findIndex((d) => d.id === chatId || isPeerMatch(d.id, chatId))
      const nowMs = Date.now()
      if (idx >= 0) {
        cached[idx] = {
          ...cached[idx],
          lastMessageText: text,
          lastMessageEntities: options?.entities ? (parseMtprotoEntities(tlEntities) || options.entities) : undefined,
          lastMessageDate: nowMs,
          lastMessageId: msgId,
          lastMessageIsOutgoing: true,
          lastMessageRead: true,
        }
        this.store.saveDialogsCache(accountId, cached)
      }
    } catch (_) {}

    return item
  },

  async editMessage(accountId: string, chatId: string, messageId: number, text: string): Promise<MessageItem> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)

    const inputPeer = await this.resolveInputPeer(accountId, chatId)
    let edited: any = null

    try {
      edited = await holder.client.editMessage({
        chatId: inputPeer as any,
        message: messageId,
        text,
      })
    } catch (err: any) {
      Logger.warn(
        `[AccountManager] editMessage high-level failed for ${chatId}/${messageId}, using raw TL:`,
        err?.message || err
      )
      edited = await holder.client.call({
        _: 'messages.editMessage',
        peer: inputPeer,
        id: messageId,
        message: text,
      } as any)
    }

    const editDate = edited?.editDate
      ? Math.floor(edited.editDate.getTime() / 1000)
      : Math.floor(Date.now() / 1000)
    const entities = parseMtprotoEntities(edited?.raw?.entities)

    const stored = this.store.recordMessageEdit(
      accountId,
      chatId,
      messageId,
      edited?.text ?? text,
      editDate,
      entities,
      true
    )

    return stored || {
      id: messageId,
      chatId,
      accountId,
      text: edited?.text ?? text,
      date: edited?.date ? Math.floor(edited.date.getTime() / 1000) : Math.floor(Date.now() / 1000),
      editDate,
      isOutgoing: edited?.isOutgoing ?? true,
      entities,
    }
  },

  async sendTyping(accountId: string, chatId: string, status: SendableTypingStatus = 'typing'): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false

    try {
      const inputPeer = await this.resolveInputPeer(accountId, chatId)
      await holder.client.sendTyping(inputPeer as any, status)
      return true
    } catch (err: any) {
      Logger.warn(`[AccountManager] sendTyping failed for ${chatId}:`, err?.message || err)
      return false
    }
  },

  async forwardMessages(
    accountId: string,
    fromChatId: string,
    toChatId: string | string[],
    messageIds: number[],
    options?: ForwardOptions
  ): Promise<boolean | void> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)

    const targets = Array.isArray(toChatId) ? toChatId : [toChatId]
    if (targets.length === 0) return true

    const fromPeer = await this.resolveInputPeer(accountId, fromChatId)
    const customCaption = options?.newCaption ?? options?.caption

    let firstError: any = null
    let successCount = 0

    for (let i = 0; i < targets.length; i++) {
      const targetId = targets[i]
      try {
        const toPeer = await this.resolveInputPeer(accountId, targetId)
        const randomIds = messageIds.map(() => toLong(Math.floor(Math.random() * 10000000000)))

        await holder.client.call({
          _: 'messages.forwardMessages',
          fromPeer,
          toPeer,
          id: messageIds,
          randomId: randomIds,
          silent: options?.silent,
          dropAuthor: options?.withoutQuote,
          dropMediaCaptions: options?.dropMediaCaptions,
        })

        if (customCaption && customCaption.trim().length > 0) {
          try {
            const sendRandomId = toLong(Math.floor(Math.random() * 10000000000))
            await holder.client.call({
              _: 'messages.sendMessage',
              peer: toPeer,
              message: customCaption.trim(),
              randomId: sendRandomId,
              silent: options?.silent,
            })
          } catch (captionErr) {
            Logger.warn(`[AccountManager] Failed to dispatch custom caption for forward to ${targetId}:`, captionErr)
          }
        }

        successCount++
      } catch (err: any) {
        Logger.error(`[AccountManager] Failed to forward to target ${targetId}:`, err)
        if (!firstError) firstError = err
      }

      if (i < targets.length - 1) {
        await new Promise((resolve) => setTimeout(resolve, 50))
      }
    }

    if (targets.length > 0 && successCount === 0 && firstError) {
      throw firstError
    }

    return true
  },

  async deleteMessages(accountId: string, chatId: string, messageIds: number[], revoke = true): Promise<void> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)

    const inputPeer = await this.resolveInputPeer(accountId, chatId)
    if (inputPeer._ === 'inputPeerChannel') {
      await holder.client.call({
        _: 'channels.deleteMessages',
        channel: { _: 'inputChannel', channelId: inputPeer.channelId, accessHash: inputPeer.accessHash },
        id: messageIds,
      })
    } else {
      await holder.client.call({
        _: 'messages.deleteMessages',
        id: messageIds,
        revoke,
      })
    }
  },
} satisfies ThisType<ManagerContext>
