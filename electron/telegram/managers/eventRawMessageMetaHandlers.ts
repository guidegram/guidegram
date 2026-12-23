import { parseMtprotoEntities } from '../helpers/entityRichHelpers'
import { DraftItem } from '../types'
import { ManagerContext } from './managerContext'
import { extractRawUpdatePeerId, isRawPeerMatch } from './eventRawUpdateHandlersPart1'

export function handleMessageMetaRawUpdate(ctx: ManagerContext, accountId: string, update: any): void {
  if (update._ === 'updatePinnedMessages' || update._ === 'updatePinnedChannelMessages') {
    const peerId = extractRawUpdatePeerId(update)
    if (peerId) {
      ctx.onEventCallback?.('telegram:pinned-messages-updated', {
        accountId,
        chatId: peerId,
        messages: update.messages || [],
        pinned: Boolean(update.pinned),
      })
    }
  } else if (
    update._ === 'updateBotMessageReaction' ||
    update._ === 'updateBotMessageReactions' ||
    update._ === 'updateMessageReactions'
  ) {
    const peerId = extractRawUpdatePeerId(update)
    const messageId = update.msgId ?? update.msg_id ?? update.id
    ctx.onEventCallback?.('telegram:reaction-updated', {
      accountId,
      chatId: peerId,
      messageId,
      reactions: update.reactions || update.newReactions || [],
      date: update.date || Math.floor(Date.now() / 1000),
    })
  } else if (update._ === 'updateDraftMessage') {
    const peerId = extractRawUpdatePeerId(update)
    if (peerId) {
      let draftItem: DraftItem | undefined
      const rawDraft = update.draft
      if (rawDraft && rawDraft._ === 'draftMessage' && rawDraft.message) {
        draftItem = {
          text: rawDraft.message,
          date: rawDraft.date ? rawDraft.date * 1000 : Date.now(),
          replyToMsgId: rawDraft.replyTo?.replyToMsgId || rawDraft.replyToMsgId,
          entities: rawDraft.entities ? parseMtprotoEntities(rawDraft.entities) : undefined,
        }
      }

      try {
        const cached = ctx.store.loadDialogsCache(accountId)
        if (cached && cached.length > 0) {
          let changed = false
          const next = cached.map((d) => {
            if (isRawPeerMatch(d.id, peerId)) {
              changed = true
              return { ...d, draft: draftItem }
            }
            return d
          })
          if (changed) ctx.store.saveDialogsCache(accountId, next)
        }
      } catch (_) {}

      ctx.onEventCallback?.('telegram:draft-updated', { accountId, chatId: peerId, draft: draftItem })
    }
  }
}
