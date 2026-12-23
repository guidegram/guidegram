import fs from 'fs'
import path from 'path'
import zlib from 'zlib'
import { tl, Long } from '@mtcute/core'
import { Logger } from '../logger'
import { toLong } from '../helpers/peerHelpers'
import { extractStrippedThumb } from '../helpers/mediaHelpers'
import { decodeCallbackDataString } from '../helpers/entityRichHelpers'
import { BotCallbackResult, CustomEmojiPayload } from '../types'
import { ManagerContext } from './managerContext'

export const botEmojiMethods = {
  async sendBotCallbackQuery(
    accountId: string,
    chatId: string,
    messageId: number,
    data?: string,
    row?: number,
    col?: number
  ): Promise<BotCallbackResult> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)

    try {
      let bufferData: Buffer | undefined = undefined
      if (typeof row === 'number' && typeof col === 'number') {
        bufferData =
          this.botButtonCache.get(`${accountId}_${chatId}_${messageId}_${row}_${col}`) ||
          this.botButtonCache.get(`${chatId}_${messageId}_${row}_${col}`)
      }
      if (!bufferData && data !== undefined && data !== '') {
        bufferData = decodeCallbackDataString(data)
      }

      if (holder.info?.isBot) {
        return await this.relayBotCallbackViaUserAccount(
          accountId,
          holder,
          chatId,
          messageId,
          bufferData,
          row,
          col
        )
      }

      const inputPeer = await this.resolveInputPeer(accountId, chatId)
      try {
        const res: any = await holder.client.call({
          _: 'messages.getBotCallbackAnswer',
          peer: inputPeer,
          msgId: messageId,
          data: bufferData,
        })
        return {
          message: res.message,
          alert: res.alert,
          url: res.url,
        }
      } catch (cbErr: any) {
        const errMsg = String(cbErr?.message || cbErr || '')
        if (errMsg.includes('DATA_INVALID') && typeof row === 'number' && typeof col === 'number') {
          const freshBuf = await this.fetchFreshBotCallbackBuffer(accountId, holder.client, inputPeer, chatId, messageId, row, col)
          if (freshBuf) {
            const retryRes: any = await holder.client.call({
              _: 'messages.getBotCallbackAnswer',
              peer: inputPeer,
              msgId: messageId,
              data: freshBuf,
            })
            return {
              message: retryRes.message,
              alert: retryRes.alert,
              url: retryRes.url,
            }
          }
        }
        throw cbErr
      }
    } catch (err: any) {
      Logger.error('[AccountManager] sendBotCallbackQuery error:', err)
      throw err
    }
  },

  extractCallbackButtonBuffer(rawMarkup: any, row: number, col: number): Buffer | undefined {
    const btn = rawMarkup?.rows?.[row]?.buttons?.[col]
    if (!btn || btn.data === undefined || btn.data === null) return undefined
    if (Buffer.isBuffer(btn.data)) return btn.data
    if (btn.data instanceof Uint8Array || ArrayBuffer.isView(btn.data)) {
      return Buffer.from(btn.data.buffer, btn.data.byteOffset, btn.data.byteLength)
    }
    if (typeof btn.data === 'string') return decodeCallbackDataString(btn.data)
    return undefined
  },

  async fetchFreshBotCallbackBuffer(
    accountId: string,
    client: any,
    inputPeer: any,
    chatId: string,
    messageId: number,
    row: number,
    col: number
  ): Promise<Buffer | undefined> {
    try {
      const isChannel = inputPeer?._ === 'inputPeerChannel'
      const res: any = isChannel
        ? await client.call({
            _: 'channels.getMessages',
            channel: { _: 'inputChannel', channelId: inputPeer.channelId, accessHash: inputPeer.accessHash },
            id: [{ _: 'inputMessageID', id: messageId }],
          })
        : await client.call({
            _: 'messages.getMessages',
            id: [{ _: 'inputMessageID', id: messageId }],
          })
      const liveMsg = Array.isArray(res?.messages)
        ? res.messages.find((m: any) => m?.id === messageId)
        : undefined
      const rawMarkup = liveMsg?.replyMarkup || liveMsg?.reply_markup
      const freshBuf = this.extractCallbackButtonBuffer(rawMarkup, row, col)
      if (freshBuf) {
        this.botButtonCache.set(`${accountId}_${chatId}_${messageId}_${row}_${col}`, freshBuf)
      }
      return freshBuf
    } catch {
      return undefined
    }
  },

  async relayBotCallbackViaUserAccount(
    botAccountId: string,
    botHolder: any,
    chatId: string,
    messageId: number,
    bufferData: Buffer | undefined,
    row?: number,
    col?: number
  ): Promise<BotCallbackResult> {
    const userAccounts = Array.from(this.clients.entries()).filter(
      ([_, h]) => Boolean(h?.client) && h?.info?.status === 'connected' && !h?.info?.isBot
    )

    if (userAccounts.length > 0) {
      if (chatId.startsWith('-')) {
        for (const [userAccId, userHolder] of userAccounts) {
          if (!userHolder.client) continue
          try {
            const userPeer = await this.resolveInputPeer(userAccId, chatId)
            const res: any = await userHolder.client.call({
              _: 'messages.getBotCallbackAnswer',
              peer: userPeer,
              msgId: messageId,
              data: bufferData,
            })
            return { message: res.message, alert: res.alert, url: res.url }
          } catch {}
        }
      }

      const targetUserHolder = this.clients.get(chatId)
      if (targetUserHolder?.client && targetUserHolder.info?.status === 'connected' && !targetUserHolder.info?.isBot) {
        try {
          let botPeer: any = null
          try {
            botPeer = await this.resolveInputPeer(chatId, botAccountId)
          } catch {
            const botUsername = botHolder?.info?.username?.replace(/^@/, '')
            if (botUsername) {
              const resolved: any = await targetUserHolder.client.call({
                _: 'contacts.resolveUsername',
                username: botUsername,
              })
              const u = resolved?.users?.[0]
              if (u?.id) {
                botPeer = { _: 'inputPeerUser', userId: u.id, accessHash: u.accessHash || Long.ZERO }
              }
            }
          }

          if (botPeer) {
            const hist: any = await targetUserHolder.client.call({
              _: 'messages.getHistory',
              peer: botPeer,
              offsetId: 0,
              offsetDate: 0,
              addOffset: 0,
              limit: 30,
              maxId: 0,
              minId: 0,
              hash: Long.ZERO,
            })
            const msgs: any[] = Array.isArray(hist?.messages) ? hist.messages : []
            let matchedMsgId: number | undefined
            let matchedData: Buffer | undefined = bufferData

            for (const m of msgs) {
              const markup = m?.replyMarkup || m?.reply_markup
              if (!markup?.rows) continue
              if (bufferData && bufferData.length > 0) {
                for (const r of markup.rows) {
                  for (const b of r?.buttons || []) {
                    if (!b?.data) continue
                    const bBuf = Buffer.isBuffer(b.data)
                      ? b.data
                      : (b.data instanceof Uint8Array || ArrayBuffer.isView(b.data))
                        ? Buffer.from(b.data.buffer, b.data.byteOffset, b.data.byteLength)
                        : typeof b.data === 'string'
                          ? decodeCallbackDataString(b.data)
                          : undefined
                    if (bBuf && bBuf.equals(bufferData)) {
                      matchedMsgId = m.id
                      matchedData = bBuf
                      break
                    }
                  }
                  if (matchedMsgId !== undefined) break
                }
              } else if (typeof row === 'number' && typeof col === 'number') {
                const candidate = this.extractCallbackButtonBuffer(markup, row, col)
                if (candidate) {
                  matchedMsgId = m.id
                  matchedData = candidate
                }
              }
              if (matchedMsgId !== undefined) break
            }

            if (matchedMsgId !== undefined) {
              const res: any = await targetUserHolder.client.call({
                _: 'messages.getBotCallbackAnswer',
                peer: botPeer,
                msgId: matchedMsgId,
                data: matchedData,
              })
              return { message: res.message, alert: res.alert, url: res.url }
            }
          }
        } catch (relayErr) {
          Logger.warn('[AccountManager] Bot-to-User DM callback relay failed:', relayErr)
        }
      }
    }

    return {
      alert: false,
      message:
        'تلگرام اجازه کلیک مستقیم دکمه با اکانت ربات را نمی‌دهد (BOT_METHOD_INVALID). اگر اکانت کاربری خودتان را هم به گایدگرام وصل کنید و با ربات چت کنید (یا در گروه/کانال مشترک باشید)، کلیک دکمه‌ها خودکار از طریق اکانت کاربری شما اجرا می‌شود.',
    }
  },
} satisfies ThisType<ManagerContext>
