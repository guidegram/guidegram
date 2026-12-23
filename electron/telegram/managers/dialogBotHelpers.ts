import { ClientHolder, formatEntityName } from '../helpers/peerHelpers'
import { extractStrippedThumb } from '../helpers/mediaHelpers'
import { DialogItem, MessageItem } from '../types'
import { ManagerContext } from './managerContext'

export async function buildBotDialogs(
  ctx: ManagerContext,
  accountId: string,
  holder: ClientHolder
): Promise<DialogItem[]> {
  const cachedDialogs = ctx.store.loadDialogsCache(accountId) || []
  const cachedMap = new Map<string, DialogItem>()
  for (const cd of cachedDialogs) {
    if (cd.id) cachedMap.set(cd.id, cd)
  }

  const audit = ctx.store.loadAccountAudit(accountId) || {}
  const botChatIds = ctx.store.loadBotChatList(accountId) || []
  const allChatIds = new Set<string>([
    ...cachedDialogs.map((d) => d.id),
    ...botChatIds,
    ...Object.keys(audit),
  ])

  const botSelfName = holder.info?.firstName || ''
  const dialogs: DialogItem[] = []

  for (const chatId of allChatIds) {
    const cachedItem = cachedMap.get(chatId)
    const chatMsgs = audit[chatId] || {}
    const botMsgs = ctx.store.loadBotMessages(accountId, chatId)

    let latestMsg: MessageItem | undefined = undefined
    if (botMsgs.length > 0) {
      latestMsg = botMsgs[botMsgs.length - 1]
    }
    const auditMsgIds = Object.keys(chatMsgs).map(Number).sort((a, b) => b - a)
    if (auditMsgIds.length > 0) {
      const lastAudit = chatMsgs[auditMsgIds[0]]
      if (!latestMsg || (lastAudit && lastAudit.date > latestMsg.date)) {
        latestMsg = lastAudit
      }
    }

    let contactName = cachedItem?.title || ''
    let contactAvatarUrl: string | undefined = cachedItem?.avatarUrl
    let contactUsername: string | undefined = undefined

    const allMsgList = [...botMsgs, ...Object.values(chatMsgs)]
    for (let i = allMsgList.length - 1; i >= 0; i--) {
      const m = allMsgList[i]
      if (m && !m.isOutgoing) {
        if ((!contactName || contactName.startsWith('کاربر ') || contactName.startsWith('Group ')) && m.senderName && m.senderName !== botSelfName) {
          contactName = m.senderName
        }
        if (!contactAvatarUrl && m.senderAvatarUrl) {
          contactAvatarUrl = m.senderAvatarUrl
        }
        if (!contactUsername && m.senderUsername) {
          contactUsername = m.senderUsername
        }
      }
    }

    if (!contactName) {
      for (let i = allMsgList.length - 1; i >= 0; i--) {
        const m = allMsgList[i]
        if (m?.text) {
          const userMatch = m.text.match(/کاربر:\s*([^\n\r(@]+)/i) || m.text.match(/User:\s*([^\n\r(@]+)/i)
          if (userMatch && userMatch[1]?.trim()) {
            contactName = userMatch[1].trim()
            break
          }
        }
      }
    }

    const avatarCacheKey = `${accountId}_${chatId}`
    if (!contactAvatarUrl) {
      contactAvatarUrl = ctx.avatarCache.get(avatarCacheKey) || ctx.thumbCache.get(avatarCacheKey)
    }

    const fallbackTitle = contactUsername
      ? `@${contactUsername}`
      : (chatId.startsWith('-') ? `Group ${chatId}` : `کاربر ${chatId}`)

    const isMuted = cachedItem && typeof cachedItem.isMuted === 'boolean' ? cachedItem.isMuted : true

    dialogs.push({
      id: chatId,
      accountId,
      title: contactName || fallbackTitle,
      avatarUrl: contactAvatarUrl,
      unreadCount: cachedItem?.unreadCount || 0,
      lastMessageText: latestMsg?.text || (latestMsg?.mediaType ? `[${latestMsg.mediaType}]` : cachedItem?.lastMessageText || ''),
      lastMessageDate: latestMsg?.date || cachedItem?.lastMessageDate || 0,
      lastMessageId: latestMsg?.id || cachedItem?.lastMessageId,
      lastMessageIsOutgoing: latestMsg?.isOutgoing ?? cachedItem?.lastMessageIsOutgoing ?? false,
      lastMessageRead: cachedItem?.lastMessageRead ?? true,
      isUser: !chatId.startsWith('-'),
      isGroup: chatId.startsWith('-') && !chatId.startsWith('-100'),
      isChannel: chatId.startsWith('-100'),
      isBot: false,
      isPinned: cachedItem?.isPinned || false,
      isMuted,
    })

    ctx.setPeerNotify(accountId, chatId, isMuted)
  }

  if (holder?.client) {
    const unresolved = dialogs.filter((d) => !d.title || d.title.startsWith('کاربر ') || d.title.startsWith('Group '))
    if (unresolved.length > 0) {
      await Promise.allSettled(
        unresolved.slice(0, 50).map(async (d) => {
          try {
            const peerNum = Number(d.id)
            const targetPeer = !isNaN(peerNum) ? peerNum : d.id
            if (!holder.client) return
            let chatObj: any = null
            try {
              if (typeof (holder.client as any).getPeer === 'function') {
                chatObj = await (holder.client as any).getPeer(targetPeer)
              }
            } catch (_) {}
            if (!chatObj) {
              try {
                chatObj = await (d.id.startsWith('-')
                  ? holder.client.getChat(targetPeer as any)
                  : holder.client.getUser(targetPeer as any))
              } catch (_) {}
            }
            if (!chatObj) {
              try {
                chatObj = await holder.client.getChat(targetPeer as any)
              } catch (_) {}
            }
            if (chatObj) {
              const resolvedName = formatEntityName(chatObj, '')
              if (resolvedName && !resolvedName.startsWith('Unknown')) {
                d.title = resolvedName
              }
              if (!d.avatarUrl && chatObj.photo) {
                const thumb = extractStrippedThumb(chatObj.photo)
                if (thumb) {
                  d.avatarUrl = thumb
                  ctx.thumbCache.set(`${accountId}_${d.id}`, thumb)
                }
              }
            }
          } catch (_) {}
        })
      )
    }
  }

  ctx.store.saveDialogsCache(accountId, dialogs)
  return dialogs.sort((a, b) => (b.lastMessageDate || 0) - (a.lastMessageDate || 0))
}
