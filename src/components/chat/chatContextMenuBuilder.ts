import React from 'react'
import { MessageItem } from '../../types/telegram'
import { ChatContextMenuState } from './chatTypes'

export function buildMessageContextMenuState(
  e: React.MouseEvent<HTMLDivElement>,
  msg: MessageItem
): ChatContextMenuState {
  const selection = window.getSelection()
  const selectionStr = selection?.toString()
  const targetEl = e.target as HTMLElement | null
  const anchor = targetEl?.closest('a')
  let clickedLinkUrl: string | undefined =
    anchor?.getAttribute('href') ||
    (anchor as any)?.dataset?.url ||
    (targetEl?.closest('[data-url]') as HTMLElement | null)?.dataset?.url

  if (!clickedLinkUrl && selectionStr && /^(https?:\/\/|t\.me\/)/.test(selectionStr.trim())) {
    clickedLinkUrl = selectionStr.trim().startsWith('t.me/')
      ? `https://${selectionStr.trim()}`
      : selectionStr.trim()
  }

  const emojiEl = targetEl?.closest('[data-custom-emoji-id]') as HTMLElement | null
  const clickedCustomEmoji = emojiEl?.dataset?.customEmojiId
    ? { documentId: emojiEl.dataset.customEmojiId, emoji: emojiEl.dataset.customEmojiChar || '✨' }
    : undefined

  const bubble = e.currentTarget as HTMLElement
  const messageCustomEmojis: Array<{ emoji: string; documentId: string }> = []
  const seenMsgIds = new Set<string>()

  if (Array.isArray(msg.entities) && msg.text) {
    for (const ent of msg.entities) {
      if (ent.type === 'custom_emoji' && ent.documentId && !seenMsgIds.has(ent.documentId)) {
        seenMsgIds.add(ent.documentId)
        messageCustomEmojis.push({
          emoji: msg.text.slice(ent.offset, ent.offset + ent.length).trim() || '✨',
          documentId: ent.documentId,
        })
      }
    }
  }

  bubble?.querySelectorAll<HTMLElement>('[data-custom-emoji-id]').forEach((node) => {
    const id = node.dataset.customEmojiId
    if (id && !seenMsgIds.has(id)) {
      seenMsgIds.add(id)
      messageCustomEmojis.push({ emoji: node.dataset.customEmojiChar || '✨', documentId: id })
    }
  })

  const selectedCustomEmojis: Array<{ emoji: string; documentId: string }> = []
  const seenSelIds = new Set<string>()
  if (selection && !selection.isCollapsed && selection.rangeCount > 0 && bubble) {
    try {
      const range = selection.getRangeAt(0)
      bubble.querySelectorAll<HTMLElement>('[data-custom-emoji-id]').forEach((node) => {
        const id = node.dataset.customEmojiId
        if (id && range.intersectsNode(node) && !seenSelIds.has(id)) {
          seenSelIds.add(id)
          selectedCustomEmojis.push({ emoji: node.dataset.customEmojiChar || '✨', documentId: id })
        }
      })
    } catch {}
  }

  return {
    x: e.clientX,
    y: e.clientY,
    message: msg,
    selectedText: selectionStr?.trim() || undefined,
    linkUrl: clickedLinkUrl,
    clickedCustomEmoji,
    selectedCustomEmojis: selectedCustomEmojis.length ? selectedCustomEmojis : undefined,
    messageCustomEmojis: messageCustomEmojis.length ? messageCustomEmojis : undefined,
  }
}
