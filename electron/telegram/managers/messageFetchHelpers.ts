import { tl, Long } from '@mtcute/core'
import { Logger } from '../logger'
import { ClientHolder, extractMessagePeerId, isPeerMatch } from '../helpers/peerHelpers'
import { extractStrippedThumb } from '../helpers/mediaHelpers'
import { ManagerContext } from './managerContext'

export async function fetchRawHistoryBatch(
  ctx: ManagerContext,
  accountId: string,
  holder: ClientHolder,
  chatId: string,
  inputPeer: tl.TypeInputPeer,
  limit: number,
  offsetId: number,
  addOffset: number,
  savedPeerId?: string
): Promise<any> {
  if (!holder.client) return { messages: [], users: [], chats: [] }
  if (holder.info?.isBot) {
    const localBotMsgs = ctx.store.loadBotMessages(accountId, chatId) || []
    let topId = ctx.topMessageIds.get(`${accountId}_${chatId}`) || 0
    if (localBotMsgs.length > 0) {
      const maxLocalId = Math.max(...localBotMsgs.map((m) => m.id))
      if (maxLocalId > topId) topId = maxLocalId
    }
    const auditMsgs = ctx.store.getAuditLog(accountId, chatId)
    if (auditMsgs.length > 0) {
      const maxAuditId = Math.max(...auditMsgs.map((m) => m.id))
      if (maxAuditId > topId) topId = maxAuditId
    }

    const candidateIds: number[] = []
    if (offsetId && offsetId > 0) {
      const start = Math.max(1, offsetId - limit)
      for (let i = start; i < offsetId; i++) candidateIds.push(i)
    } else if (topId > 0) {
      const start = Math.max(1, topId - limit + 1)
      for (let i = start; i <= topId; i++) candidateIds.push(i)
    } else {
      for (let i = 1; i <= Math.min(50, limit); i++) candidateIds.push(i)
    }

    try {
      if (inputPeer._ === 'inputPeerChannel') {
        return await holder.client.call({
          _: 'channels.getMessages',
          channel: {
            _: 'inputChannel',
            channelId: inputPeer.channelId,
            accessHash: inputPeer.accessHash || Long.ZERO,
          },
          id: candidateIds.map((id) => ({ _: 'inputMessageID', id })),
        })
      }
      return await holder.client.call({
        _: 'messages.getMessages',
        id: candidateIds.map((id) => ({ _: 'inputMessageID', id })),
      })
    } catch (botFetchErr) {
      Logger.warn(`[AccountManager] Bot messages fetch fallback warning for ${chatId}:`, botFetchErr)
      return { messages: [], users: [], chats: [] }
    }
  }

  if (savedPeerId) {
    const topicPeer = await ctx.resolveInputPeer(accountId, savedPeerId)
    return await holder.client.call({
      _: 'messages.getSavedHistory',
      parentPeer: inputPeer,
      peer: topicPeer,
      offsetId: offsetId || 0,
      offsetDate: 0,
      addOffset: addOffset || 0,
      limit,
      maxId: 0,
      minId: 0,
      hash: Long.ZERO,
    })
  }

  let res: any
  let shouldTryMonoforumFallback = false
  try {
    res = await holder.client.call({
      _: 'messages.getHistory',
      peer: inputPeer,
      offsetId: offsetId || 0,
      offsetDate: 0,
      addOffset: addOffset || 0,
      limit,
      maxId: 0,
      minId: 0,
      hash: Long.ZERO,
    })
  } catch (histErr: any) {
    const errText = String(histErr?.text || histErr?.message || '')
    if (errText.includes('MONOFORUM') || ctx.isKnownMonoforum(accountId, chatId)) {
      shouldTryMonoforumFallback = true
    } else {
      throw histErr
    }
  }

  if (!shouldTryMonoforumFallback && (!res?.messages || res.messages.length === 0) && (offsetId > 0 || addOffset !== 0)) {
    try {
      const fallbackRes: any = await holder.client.call({
        _: 'messages.getHistory',
        peer: inputPeer,
        offsetId: 0,
        offsetDate: 0,
        addOffset: 0,
        limit,
        maxId: 0,
        minId: 0,
        hash: Long.ZERO,
      })
      if (fallbackRes?.messages && fallbackRes.messages.length > 0) {
        res = fallbackRes
      }
    } catch (_) {}
  }

  if (
    shouldTryMonoforumFallback ||
    ((!res?.messages || res.messages.length === 0) && ctx.isKnownMonoforum(accountId, chatId))
  ) {
    try {
      const monoRes: any = await holder.client.call({
        _: 'messages.getSavedDialogs',
        parentPeer: inputPeer,
        offsetDate: 0,
        offsetId: 0,
        offsetPeer: { _: 'inputPeerEmpty' },
        limit: Math.min(100, Math.max(1, limit)),
        hash: Long.ZERO,
      })
      if (monoRes && (Array.isArray(monoRes.messages) || Array.isArray(monoRes.dialogs))) {
        ctx.markKnownMonoforum(accountId, chatId)
        res = {
          messages: Array.isArray(monoRes.messages) ? [...monoRes.messages] : [],
          users: Array.isArray(monoRes.users) ? [...monoRes.users] : [],
          chats: Array.isArray(monoRes.chats) ? [...monoRes.chats] : [],
        }
        if (res.messages.length === 0 && Array.isArray(monoRes.dialogs) && monoRes.dialogs.length > 0) {
          const topDialog = monoRes.dialogs[0]
          const topPeerId = extractMessagePeerId(topDialog?.peer)
          if (topPeerId) {
            try {
              const topTopicRes: any = await holder.client.call({
                _: 'messages.getSavedHistory',
                parentPeer: inputPeer,
                peer: await ctx.resolveInputPeer(accountId, topPeerId),
                offsetId: 0,
                offsetDate: 0,
                addOffset: 0,
                limit: Math.min(50, limit),
                maxId: 0,
                minId: 0,
                hash: Long.ZERO,
              })
              if (Array.isArray(topTopicRes?.messages)) res.messages.push(...topTopicRes.messages)
              if (Array.isArray(topTopicRes?.users)) res.users.push(...topTopicRes.users)
              if (Array.isArray(topTopicRes?.chats)) res.chats.push(...topTopicRes.chats)
            } catch (_) {}
          }
        }
      }
    } catch (monoErr) {
      Logger.warn(`[AccountManager] monoforum getSavedDialogs fallback failed for ${chatId}:`, monoErr)
    }
  }

  return res
}

export async function hydrateMissingReplyMessages(
  ctx: ManagerContext,
  accountId: string,
  holder: ClientHolder,
  chatId: string,
  targetChatId: string,
  inputPeer: tl.TypeInputPeer,
  isBotNonChannel: boolean,
  rawMessages: any[],
  rawMsgMap: Map<number, any>,
  users: Map<number, any>,
  chats: Map<number, any>
): Promise<void> {
  if (!holder.client) return
  const missingReplyIds = Array.from(
    new Set<number>(
      rawMessages
        .map((m: any) => m.replyTo?.replyToMsgId)
        .filter((id: any) => typeof id === 'number' && id > 0 && !rawMsgMap.has(id))
    )
  )
  if (missingReplyIds.length === 0) return

  try {
    let extraRes: any
    if (inputPeer._ === 'inputPeerChannel') {
      extraRes = await holder.client.call({
        _: 'channels.getMessages',
        channel: {
          _: 'inputChannel',
          channelId: inputPeer.channelId,
          accessHash: inputPeer.accessHash || Long.ZERO,
        },
        id: missingReplyIds.map((id) => ({ _: 'inputMessageID', id })),
      })
    } else {
      extraRes = await holder.client.call({
        _: 'messages.getMessages',
        id: missingReplyIds.map((id) => ({ _: 'inputMessageID', id })),
      })
    }

    if (extraRes?.users) {
      extraRes.users.forEach((u: any) => {
        users.set(u.id, u)
        if (u.accessHash) ctx.peerAccessHashes.set(`${accountId}_${u.id}`, u.accessHash)
        const thumb = extractStrippedThumb(u.photo)
        if (thumb) ctx.thumbCache.set(`${accountId}_${u.id}`, thumb)
        if (u.photo?._ === 'userProfilePhoto' && u.photo.photoId) {
          const accessHash = u.accessHash || ctx.peerAccessHashes.get(`${accountId}_${u.id}`) || Long.ZERO
          const loc = {
            _: 'inputPeerPhotoFileLocation',
            peer: { _: 'inputPeerUser', userId: u.id, accessHash },
            photoId: u.photo.photoId,
            big: false,
          }
          ctx.peerPhotos.set(`${accountId}_${u.id}`, loc)
        }
      })
    }
    if (extraRes?.chats) {
      extraRes.chats.forEach((c: any) => {
        chats.set(c.id, c)
        if (c.accessHash) ctx.peerAccessHashes.set(`${accountId}_-${c.id}`, c.accessHash)
        const thumb = extractStrippedThumb(c.photo)
        if (thumb) ctx.thumbCache.set(`${accountId}_-${c.id}`, thumb)
      })
    }
    if (extraRes?.messages) {
      for (const em of extraRes.messages) {
        if (em && em.id) {
          const emPeerId = extractMessagePeerId(em.peerId)
          if (isBotNonChannel && (!emPeerId || !isPeerMatch(emPeerId, targetChatId))) {
            continue
          }
          rawMsgMap.set(em.id, em)
        }
      }
    }
  } catch (e) {
    Logger.warn(`[AccountManager] Failed to fetch missing reply messages for ${chatId}:`, e)
  }
}
