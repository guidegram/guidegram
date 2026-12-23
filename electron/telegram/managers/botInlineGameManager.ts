import { Logger } from '../logger'
import { toLong } from '../helpers/peerHelpers'
import { ManagerContext } from './managerContext'

export const botInlineGameMethods = {
  async sendWebViewData(
    accountId: string,
    botPeerId: string,
    buttonText: string,
    data: string
  ): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    try {
      const inputPeer: any = await this.resolveInputPeer(accountId, botPeerId)
      const botUser =
        inputPeer._ === 'inputPeerUser'
          ? { _: 'inputUser', userId: inputPeer.userId, accessHash: inputPeer.accessHash }
          : { _: 'inputUserSelf' }
      const randomId = Math.floor(Math.random() * 1000000000)
      const res: any = await holder.client.call({
        _: 'messages.sendWebViewData',
        bot: botUser,
        random_id: randomId,
        button_text: buttonText,
        data,
      } as any)
      return Boolean(res)
    } catch (err: any) {
      Logger.warn(`[AccountManager] sendWebViewData error:`, err?.message || err)
      return false
    }
  },

  async prolongWebView(
    accountId: string,
    peerId: string,
    botId: string,
    queryId: string | number | bigint,
    silent?: boolean
  ): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    try {
      const inputPeer = await this.resolveInputPeer(accountId, peerId)
      const botPeer: any = await this.resolveInputPeer(accountId, botId)
      const botUser =
        botPeer._ === 'inputPeerUser'
          ? { _: 'inputUser', userId: botPeer.userId, accessHash: botPeer.accessHash }
          : { _: 'inputUserSelf' }
      const res: any = await holder.client.call({
        _: 'messages.prolongWebView',
        silent: silent ?? false,
        peer: inputPeer,
        bot: botUser,
        query_id: typeof queryId === 'string' ? BigInt(queryId) : queryId,
      } as any)
      return Boolean(res)
    } catch (err: any) {
      Logger.warn(`[AccountManager] prolongWebView error:`, err?.message || err)
      return false
    }
  },

  async getInlineBotResults(
    accountId: string,
    botUsername: string,
    query: string,
    offset?: string,
    peerId?: string
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    try {
      const botPeer: any = await this.resolveInputPeer(accountId, botUsername)
      const botUser =
        botPeer._ === 'inputPeerUser'
          ? { _: 'inputUser', userId: botPeer.userId, accessHash: botPeer.accessHash }
          : { _: 'inputUserSelf' }
      const targetPeer = peerId ? await this.resolveInputPeer(accountId, peerId) : { _: 'inputPeerSelf' }
      const res: any = await holder.client.call({
        _: 'messages.getInlineBotResults',
        bot: botUser,
        peer: targetPeer,
        query: query || '',
        offset: offset || '',
      } as any)
      return res
    } catch (err: any) {
      Logger.warn(`[AccountManager] getInlineBotResults error:`, err?.message || err)
      return null
    }
  },

  async sendInlineBotResult(
    accountId: string,
    peerId: string,
    queryId: string,
    resultId: string,
    options?: {
      replyToMsgId?: number
      silent?: boolean
      clearDraft?: boolean
      hideVia?: boolean
      scheduleDate?: number
    }
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)
    try {
      const inputPeer = await this.resolveInputPeer(accountId, peerId)
      const randomId = toLong(Math.floor(Math.random() * 10000000000))
      const replyTo = options?.replyToMsgId
        ? { _: 'inputReplyToMessage', replyToMsgId: Number(options.replyToMsgId) }
        : undefined

      const res: any = await holder.client.call({
        _: 'messages.sendInlineBotResult',
        peer: inputPeer,
        queryId: toLong(queryId),
        id: resultId,
        randomId,
        replyTo,
        silent: Boolean(options?.silent),
        clearDraft: Boolean(options?.clearDraft),
        hideVia: Boolean(options?.hideVia),
        scheduleDate: options?.scheduleDate ? Number(options.scheduleDate) : undefined,
      } as any)
      return res
    } catch (err: any) {
      Logger.warn('[AccountManager] sendInlineBotResult error:', err?.message || err)
      throw err
    }
  },

  async getGameHighScores(
    accountId: string,
    peerId: string,
    messageId: number,
    userId?: string
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    try {
      const inputPeer = await this.resolveInputPeer(accountId, peerId)
      const inputUser = userId
        ? await this.resolveInputPeer(accountId, userId).then((p: any) =>
            p._ === 'inputPeerUser'
              ? { _: 'inputUser', userId: p.userId, accessHash: p.accessHash }
              : { _: 'inputUserSelf' }
          )
        : { _: 'inputUserSelf' }

      const res: any = await holder.client.call({
        _: 'messages.getGameHighScores',
        peer: inputPeer,
        id: Number(messageId),
        userId: inputUser,
      } as any)
      return res
    } catch (err: any) {
      Logger.warn('[AccountManager] getGameHighScores error:', err?.message || err)
      return null
    }
  },

  async setGameScore(
    accountId: string,
    peerId: string,
    messageId: number,
    score: number,
    userId?: string,
    force = false,
    editMessage = true
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)
    try {
      const inputPeer = await this.resolveInputPeer(accountId, peerId)
      const inputUser = userId
        ? await this.resolveInputPeer(accountId, userId).then((p: any) =>
            p._ === 'inputPeerUser'
              ? { _: 'inputUser', userId: p.userId, accessHash: p.accessHash }
              : { _: 'inputUserSelf' }
          )
        : { _: 'inputUserSelf' }

      const res: any = await holder.client.call({
        _: 'messages.setGameScore',
        peer: inputPeer,
        id: Number(messageId),
        userId: inputUser,
        score: Number(score),
        force: Boolean(force),
        editMessage: Boolean(editMessage),
      } as any)
      return res
    } catch (err: any) {
      Logger.warn('[AccountManager] setGameScore error:', err?.message || err)
      throw err
    }
  },
} satisfies ThisType<ManagerContext>
