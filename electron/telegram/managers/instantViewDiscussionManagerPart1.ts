import { InstantViewArticle, WebPagePreview, DiscussionThreadInfo, MessageItem } from '../types'
import { parseMtprotoPageToArticle, buildReaderFallbackArticle } from '../instantViewService'
import { extractStrippedThumb } from '../helpers/mediaHelpers'
import { Logger } from '../logger'
import { ManagerContext } from './managerContext'

export const instantViewDiscussionManagerPart1Methods = {
  async getInstantView(
    accountId: string,
    url: string,
    hash: number = 0
  ): Promise<InstantViewArticle | null> {
    try {
      const holder = this.clients.get(accountId)
      if (holder?.client) {
        const res: any = await holder.client.call({
          _: 'messages.getWebPage',
          url,
          hash: hash || 0,
        } as any)
        if (res) {
          const wp = res.webpage || (res._ === 'webPage' ? res : null)
          if (wp) {
            const parsed = parseMtprotoPageToArticle(wp.url || url, wp)
            if (parsed) return parsed

            if (wp.title || wp.description) {
              let domain = wp.site_name || wp.siteName
              try {
                domain = domain || new URL(url).hostname.replace(/^www\./i, '')
              } catch (_) {}
              return buildReaderFallbackArticle(url, undefined, {
                title: wp.title || url,
                siteName: domain,
                description: wp.description,
                author: wp.author,
                image: extractStrippedThumb(wp.photo),
              })
            }
          }
        }
      }
      let fallbackDomain = ''
      try {
        fallbackDomain = new URL(url).hostname.replace(/^www\./i, '')
      } catch (_) {}
      return buildReaderFallbackArticle(url, undefined, {
        title: url,
        siteName: fallbackDomain,
      })
    } catch (err) {
      Logger.warn(`[AccountManager] getInstantView failed for ${url}:`, err)
      return buildReaderFallbackArticle(url, undefined, { title: url })
    }
  },

  async getWebPagePreview(
    accountId: string,
    messageText: string,
    entities?: any
  ): Promise<WebPagePreview | null> {
    try {
      const holder = this.clients.get(accountId)
      if (!holder?.client) return null

      const res: any = await holder.client.call({
        _: 'messages.getWebPagePreview',
        message: messageText,
        entities: entities,
      } as any)

      if (!res) return null

      const wp = res.webpage || (res._ === 'webPage' ? res : (res.media?.webpage || null))
      if (!wp || wp._ === 'webPageEmpty' || wp._ === 'webPagePending') {
        return null
      }

      let siteName = wp.site_name
      let domain = siteName
      try {
        if (wp.url) {
          domain = new URL(wp.url).hostname.replace(/^www\./i, '')
          if (!siteName) siteName = domain
        }
      } catch (_) {}

      const hasInstantView = Boolean(wp.cached_page || wp.cachedPage)
      const preview: WebPagePreview = {
        url: wp.url || wp.display_url || messageText,
        siteName: siteName || domain,
        domain: domain || siteName,
        title: wp.title || undefined,
        description: wp.description || undefined,
        hasInstantView,
        instantViewArticle: hasInstantView ? parseMtprotoPageToArticle(wp.url, wp) || undefined : undefined,
      }

      return preview
    } catch (err: any) {
      Logger.warn(`[AccountManager] getWebPagePreview failed:`, err)
      return null
    }
  },

  async getWebPage(
    accountId: string,
    url: string,
    hash: number = 0
  ): Promise<WebPagePreview | null> {
    try {
      const holder = this.clients.get(accountId)
      if (!holder?.client) return null

      const res: any = await holder.client.call({
        _: 'messages.getWebPage',
        url,
        hash: hash || 0,
      } as any)

      if (!res) return null

      const wp = res.webpage || (res._ === 'webPage' ? res : null)
      if (!wp || wp._ === 'webPageEmpty' || wp._ === 'webPagePending') {
        return null
      }

      let siteName = wp.site_name
      let domain = siteName
      try {
        if (wp.url) {
          domain = new URL(wp.url).hostname.replace(/^www\./i, '')
          if (!siteName) siteName = domain
        }
      } catch (_) {}

      const hasInstantView = Boolean(wp.cached_page || wp.cachedPage)
      return {
        url: wp.url || wp.display_url || url,
        siteName: siteName || domain,
        domain: domain || siteName,
        title: wp.title || undefined,
        description: wp.description || undefined,
        hasInstantView,
        instantViewArticle: hasInstantView ? parseMtprotoPageToArticle(wp.url, wp) || undefined : undefined,
      }
    } catch (err: any) {
      Logger.warn(`[AccountManager] getWebPage failed for ${url}:`, err)
      return null
    }
  },

  async getDiscussionMessage(
    accountId: string,
    peerId: string,
    msgId: number
  ): Promise<DiscussionThreadInfo | null> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)

    try {
      const inputPeer = await this.resolveInputPeer(accountId, peerId)
      const res: any = await holder.client.call({
        _: 'messages.getDiscussionMessage',
        peer: inputPeer,
        msgId,
      } as any)

      if (!res) return null

      // Find discussion chat
      let discussionChatId = ''
      let discussionChatTitle: string | undefined
      if (res.chats && res.chats.length > 0) {
        const c = res.chats[0]
        const isChan = Boolean(c.broadcast || c.megagroup || c.gigagroup || c._ === 'channel')
        discussionChatId = isChan ? `-100${c.id}` : `-${c.id}`
        discussionChatTitle = c.title
      }

      const rawMessages = res.messages || []
      const messages: MessageItem[] = []
      for (const m of rawMessages) {
        if (m._ === 'messageEmpty') continue
        messages.push({
          id: m.id,
          chatId: discussionChatId || peerId,
          accountId,
          text: m.message || '',
          date: m.date || 0,
          isOutgoing: m.out || false,
        })
      }

      return {
        channelId: peerId,
        channelPostId: msgId,
        discussionChatId,
        discussionChatTitle,
        topMsgId: res.maxId,
        readInboxMaxId: res.readInboxMaxId,
        readOutboxMaxId: res.readOutboxMaxId,
        unreadCount: res.unreadCount,
        messages,
      }
    } catch (err: any) {
      Logger.warn(`[AccountManager] getDiscussionMessage error for ${peerId}:${msgId}:`, err?.message || err)
      return null
    }
  },
} satisfies ThisType<ManagerContext>
