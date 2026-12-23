import { tl } from '@mtcute/core'
import { Logger } from '../logger'
import { formatMtprotoEntities, parseMtprotoEntities } from '../helpers/entityRichHelpers'
import { DraftItem, MessageEntityItem } from '../types'
import { ManagerContext } from './managerContext'

export const draftWebViewMethods = {
  async saveDraft(
    accountId: string,
    chatId: string,
    message: string,
    replyToMsgId?: number,
    entities?: MessageEntityItem[]
  ): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)

    try {
      const inputPeer = await this.resolveInputPeer(accountId, chatId)
      const tlEntities = formatMtprotoEntities(entities)
      const callParams: any = {
        _: 'messages.saveDraft',
        peer: inputPeer,
        message: message || '',
      }
      if (tlEntities && tlEntities.length > 0) {
        callParams.entities = tlEntities
      }
      if (replyToMsgId) {
        callParams.replyTo = {
          _: 'inputReplyToMessage',
          replyToMsgId,
        }
      }
      await holder.client.call(callParams)

      const draftItem: DraftItem | undefined = message?.trim()
        ? {
            text: message,
            date: Date.now(),
            replyToMsgId,
            entities,
          }
        : undefined

      try {
        const cached = this.store.loadDialogsCache(accountId)
        if (cached && cached.length > 0) {
          const cleanC = chatId.replace(/^-100/, '').replace(/^-/, '')
          let changed = false
          const next = cached.map((d) => {
            const cleanD = d.id.replace(/^-100/, '').replace(/^-/, '')
            if (d.id === chatId || cleanD === cleanC) {
              changed = true
              return { ...d, draft: draftItem }
            }
            return d
          })
          if (changed) {
            this.store.saveDialogsCache(accountId, next)
          }
        }
      } catch (_) {}

      this.onEventCallback?.('telegram:draft-updated', {
        accountId,
        chatId,
        draft: draftItem,
      })

      return true
    } catch (err: any) {
      const msg = String(err?.message || '')
      if (
        msg.includes('CHAT_ADMIN_REQUIRED') ||
        msg.includes('CHANNEL_INVALID') ||
        msg.includes('CHANNEL_PRIVATE') ||
        msg.includes('USER_BANNED_IN_CHANNEL')
      ) {
        Logger.debug(`[AccountManager] saveDraft skipped for read-only peer ${chatId}: ${msg}`)
      } else {
        Logger.warn(`[AccountManager] saveDraft warning:`, err)
      }
      return false
    }
  },

  async clearDraft(accountId: string, chatId: string): Promise<boolean> {
    return this.saveDraft(accountId, chatId, '')
  },

  async getAllDrafts(accountId: string): Promise<Record<string, DraftItem>> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)

    try {
      const res = (await holder.client.call({
        _: 'messages.getAllDrafts',
      })) as any

      const drafts: Record<string, DraftItem> = {}
      const updates = Array.isArray(res?.updates)
        ? res.updates
        : res?._ === 'updates'
        ? res.updates
        : []
      for (const u of updates) {
        if (u?._ === 'updateDraftMessage' && u.draft && u.draft._ === 'draftMessage') {
          let peerId = ''
          if (u.peer?._ === 'peerUser') peerId = u.peer.userId.toString()
          else if (u.peer?._ === 'peerChat') peerId = `-${u.peer.chatId}`
          else if (u.peer?._ === 'peerChannel') {
            const chStr = u.peer.channelId.toString()
            peerId = chStr.startsWith('-100') ? chStr : `-100${chStr}`
          }

          if (peerId && u.draft.message) {
            drafts[peerId] = {
              text: u.draft.message,
              date: u.draft.date ? u.draft.date * 1000 : undefined,
              replyToMsgId: u.draft.replyTo?.replyToMsgId || u.draft.replyToMsgId,
              entities: u.draft.entities ? parseMtprotoEntities(u.draft.entities) : undefined,
            }
          }
        }
      }
      return drafts
    } catch (err: any) {
      Logger.error(`[AccountManager] getAllDrafts error:`, err)
      return {}
    }
  },

  async requestWebView(
    accountId: string,
    peerId: string,
    botId: string,
    url?: string,
    startParam?: string,
    fromBotMenu?: boolean
  ): Promise<{ url: string; queryId?: string }> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)

    try {
      const inputPeer = await this.resolveInputPeer(accountId, peerId)
      const inputBot = await this.resolveInputPeer(accountId, botId)
      const inputBotUser: tl.TypeInputUser =
        inputBot._ === 'inputPeerUser'
          ? { _: 'inputUser', userId: inputBot.userId, accessHash: inputBot.accessHash }
          : { _: 'inputUserSelf' }

      const themeParams = {
        _: 'dataJSON' as const,
        data: JSON.stringify({
          bg_color: '#0F1117',
          text_color: '#FFFFFF',
          hint_color: '#7E8597',
          link_color: '#6366F1',
          button_color: '#6366F1',
          button_text_color: '#FFFFFF',
          secondary_bg_color: '#181B26',
        }),
      }

      const res: any = await holder.client.call({
        _: 'messages.requestWebView',
        peer: inputPeer,
        bot: inputBotUser,
        url: url || undefined,
        startParam: startParam || undefined,
        fromBotMenu: Boolean(fromBotMenu),
        platform: 'tdesktop',
        themeParams,
      })

      return {
        url: res.url,
        queryId: res.queryId ? res.queryId.toString() : undefined,
      }
    } catch (err: any) {
      Logger.error(`[AccountManager] requestWebView error:`, err)
      throw err
    }
  },
} satisfies ThisType<ManagerContext>
