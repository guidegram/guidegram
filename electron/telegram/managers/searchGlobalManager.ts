import { Logger } from '../logger'
import { extractMediaDimensions, extractStrippedThumb } from '../helpers/mediaHelpers'
import { MessageItem } from '../types'
import { ManagerContext } from './managerContext'

export function resolveMtprotoInputFilter(filterType?: string): any {
  const fType = filterType?.toLowerCase()
  if (fType === 'media' || fType === 'photos' || fType === 'videos') {
    return { _: 'inputMessagesFilterPhotoVideo' }
  } else if (fType === 'links' || fType === 'url') {
    return { _: 'inputMessagesFilterUrl' }
  } else if (fType === 'files' || fType === 'documents') {
    return { _: 'inputMessagesFilterDocument' }
  } else if (fType === 'audio' || fType === 'music') {
    return { _: 'inputMessagesFilterMusic' }
  } else if (fType === 'voice' || fType === 'round') {
    return { _: 'inputMessagesFilterRoundVoice' }
  } else if (fType === 'pinned') {
    return { _: 'inputMessagesFilterPinned' }
  }
  return { _: 'inputMessagesFilterEmpty' }
}

export const searchGlobalMethods = {
  async searchGlobal(
    accountId: string,
    query: string,
    filterType = 'all',
    limit = 40,
    minDate = 0,
    maxDate = 0,
    chatTypeScope = 'all'
  ): Promise<MessageItem[]> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)
    if (holder.info?.isBot) return []

    try {
      const mtFilter = resolveMtprotoInputFilter(filterType)
      const broadcastsOnly = chatTypeScope === 'channels' ? true : undefined
      const groupsOnly = chatTypeScope === 'groups' ? true : undefined
      const usersOnly = chatTypeScope === 'private' ? true : undefined

      const res: any = await holder.client.call({
        _: 'messages.searchGlobal',
        broadcastsOnly,
        groupsOnly,
        usersOnly,
        q: query,
        filter: mtFilter,
        minDate: minDate || 0,
        maxDate: maxDate || 0,
        offsetRate: 0,
        offsetPeer: { _: 'inputPeerEmpty' },
        offsetId: 0,
        limit,
      } as any)

      const userMap = new Map<string, any>()
      const chatMap = new Map<string, any>()
      for (const u of res.users || []) {
        userMap.set(String(u.id), u)
      }
      for (const c of res.chats || []) {
        const isChan = Boolean(c.broadcast || c.megagroup || c.gigagroup || c._ === 'channel')
        const peerId = isChan ? `-100${c.id}` : `-${c.id}`
        chatMap.set(peerId, c)
        chatMap.set(String(c.id), c)
      }

      const items: MessageItem[] = []
      for (const m of res.messages || []) {
        if (m._ === 'messageEmpty' || m._ === 'messageService') continue
        const isChan = m.peerId?._ === 'peerChannel'
        const peerId =
          m.peerId?._ === 'peerUser'
            ? m.peerId.userId.toString()
            : isChan
            ? `-100${m.peerId.channelId}`
            : m.peerId?._ === 'peerChat'
            ? `-${m.peerId.chatId}`
            : ''

        const chatObj = chatMap.get(peerId)
        const chatTitle = chatObj ? (chatObj.title || chatObj.username) : undefined

        let senderName = chatTitle
        let senderId: string | undefined
        if (m.fromId?._ === 'peerUser') {
          senderId = String(m.fromId.userId)
          const userObj = userMap.get(senderId)
          if (userObj) {
            senderName = [userObj.firstName, userObj.lastName].filter(Boolean).join(' ') || userObj.username || senderName
          }
        } else if (m.fromId?._ === 'peerChannel') {
          senderId = `-100${m.fromId.channelId}`
          const fromChat = chatMap.get(senderId) || chatMap.get(String(m.fromId.channelId))
          if (fromChat) {
            senderName = fromChat.title || fromChat.username || senderName
          }
        }

        let mediaType: MessageItem['mediaType']
        let mediaFileName: string | undefined
        let mediaFileSize: number | undefined
        let mediaDuration: number | undefined
        let mediaWidth: number | undefined
        let mediaHeight: number | undefined
        let mediaTitle: string | undefined
        let mediaPerformer: string | undefined
        let mediaUrl: string | undefined
        let strippedThumb: string | undefined
        let isVoice = false
        let isRoundVideo = false
        let isSticker = false

        if (m.media) {
          const mType = m.media._
          if (mType === 'messageMediaPhoto') {
            mediaType = 'photo'
            strippedThumb = extractStrippedThumb(m.media.photo)
            const dims = extractMediaDimensions(m.media.photo)
            mediaWidth = dims.mediaWidth
            mediaHeight = dims.mediaHeight
          } else if (mType === 'messageMediaDocument' && m.media.document) {
            const doc = m.media.document
            mediaFileSize = Number(doc.size) || 0
            const mime = doc.mimeType || ''
            strippedThumb = extractStrippedThumb(doc)
            const dims = extractMediaDimensions(doc)
            mediaWidth = dims.mediaWidth
            mediaHeight = dims.mediaHeight

            for (const attr of doc.attributes || []) {
              if (attr._ === 'documentAttributeFilename') {
                mediaFileName = attr.fileName
              } else if (attr._ === 'documentAttributeSticker') {
                mediaType = 'sticker'
                mediaTitle = attr.alt || 'Sticker'
                isSticker = true
              } else if (attr._ === 'documentAttributeAudio') {
                mediaDuration = attr.duration
                mediaTitle = attr.title
                mediaPerformer = attr.performer
                if (attr.voice) {
                  mediaType = 'voice'
                  isVoice = true
                } else {
                  mediaType = 'audio'
                }
              } else if (attr._ === 'documentAttributeVideo') {
                mediaDuration = attr.duration
                mediaType = 'video'
                if (attr.roundMessage) isRoundVideo = true
              }
            }

            if (!mediaType) {
              if (mime.startsWith('image/')) mediaType = 'photo'
              else if (mime.startsWith('video/')) mediaType = 'video'
              else if (mime.startsWith('audio/')) mediaType = 'audio'
              else mediaType = 'document'
            }
          } else if (mType === 'messageMediaWebPage') {
            mediaType = 'webpage'
            const wp = m.media.webpage
            if (wp && wp._ === 'webPage') {
              mediaTitle = wp.title || wp.siteName || wp.displayUrl
              mediaUrl = wp.url
            }
          } else if (mType === 'messageMediaPoll') {
            mediaType = 'poll'
            const q = m.media.poll?.question
            mediaTitle = typeof q === 'string' ? q : q?.text || 'Poll'
          } else if (mType === 'messageMediaGeo' || mType === 'messageMediaGeoLive') {
            mediaType = 'geo'
            mediaTitle = 'Location'
          } else if (mType === 'messageMediaVenue') {
            mediaType = 'venue'
            mediaTitle = m.media.title || m.media.address || 'Venue'
          } else if (mType === 'messageMediaContact') {
            mediaType = 'contact'
            mediaTitle = [m.media.firstName, m.media.lastName].filter(Boolean).join(' ') || m.media.phoneNumber || 'Contact'
          } else if (mType === 'messageMediaGame') {
            mediaType = 'game'
            mediaTitle = m.media.game?.title || 'Game'
          } else if (mType === 'messageMediaInvoice') {
            mediaType = 'invoice'
            mediaTitle = m.media.title || 'Invoice'
          } else if (mType === 'messageMediaDice') {
            mediaType = 'dice'
            mediaTitle = m.media.emoticon || 'Dice'
          } else if (mType === 'messageMediaGiveaway' || mType === 'messageMediaGiveawayResults') {
            mediaType = 'giveaway'
            mediaTitle = 'Giveaway'
          } else if (mType === 'messageMediaPaidMedia') {
            mediaType = 'paid_media'
            mediaTitle = 'Paid Media'
          } else if (mType === 'messageMediaStory') {
            mediaType = 'story'
            mediaTitle = 'Story'
          }
        }

        const text = m.message || ''
        if (!text && !mediaType) continue

        items.push({
          id: m.id,
          chatId: peerId,
          chatTitle,
          senderId,
          senderName: senderName || chatTitle || 'Telegram User',
          postAuthor: (m as any).postAuthor || undefined,
          accountId,
          text,
          date: m.date || 0,
          isOutgoing: m.out || false,
          isForwarded: Boolean((m as any).fwdFrom),
          groupedId: (m as any).groupedId ? String((m as any).groupedId) : undefined,
          views: typeof (m as any).views === 'number' ? (m as any).views : undefined,
          forwards: typeof (m as any).forwards === 'number' ? (m as any).forwards : undefined,
          mediaType,
          mediaFileName,
          mediaFileSize,
          mediaDuration,
          mediaWidth,
          mediaHeight,
          mediaTitle,
          mediaPerformer,
          mediaUrl,
          strippedThumb,
          isSticker,
          isVoice,
          isRoundVideo,
        })
      }
      return items
    } catch (err: any) {
      const errMsg = String(err?.message || err)
      if (errMsg.includes('BOT_METHOD_INVALID')) {
        Logger.warn('[AccountManager] searchGlobal not supported for this account type:', errMsg)
      } else {
        Logger.error('[AccountManager] searchGlobal error:', err)
      }
      return []
    }
  },
} satisfies ThisType<ManagerContext>
