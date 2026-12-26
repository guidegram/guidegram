import React, { useState, useEffect, useRef, useCallback } from 'react'
import { motion } from 'motion/react'
import { Smile, Layers, Film, Search, X, Clock, RefreshCw, Star, Flame } from 'lucide-react'
import { StickerSetItem, StickerItem } from '../types/telegram'
import lottie from 'lottie-web'
import { useModalStack } from '../utils/modalStack'

interface MediaPickerDrawerProps {
  isOpen: boolean
  onClose: () => void
  accountId: string
  chatId: string
  onSelectEmoji: (emoji: string, customEmojiDocId?: string) => void
  onSelectSticker: (sticker: StickerItem) => void
  onSelectGif?: (gif: StickerItem) => void
}

type TabType = 'emoji' | 'stickers' | 'gifs'

interface StickerPayload {
  format: 'lottie' | 'video' | 'image'
  data?: Record<string, unknown>
  url?: string
}

interface PickerUiState {
  activeTab: TabType
  activeEmojiSetId: string | null
  activeStickerSetId: string | null
}

class BoundedLruCache<V> {
  private map = new Map<string, V>()
  constructor(private readonly maxSize: number) {}

  get(key: string): V | undefined {
    if (!this.map.has(key)) return undefined
    const value = this.map.get(key)!
    this.map.delete(key)
    this.map.set(key, value)
    return value
  }

  has(key: string): boolean {
    return this.map.has(key)
  }

  set(key: string, value: V): void {
    if (this.map.has(key)) this.map.delete(key)
    while (this.map.size >= this.maxSize) {
      const oldest = this.map.keys().next().value
      if (oldest === undefined) break
      this.map.delete(oldest)
    }
    this.map.set(key, value)
  }

  delete(key: string): void {
    this.map.delete(key)
  }

  deleteByPrefix(prefix: string): void {
    for (const k of Array.from(this.map.keys())) {
      if (k.startsWith(prefix)) this.map.delete(k)
    }
  }

  entriesByPrefix(prefix: string): Array<[string, V]> {
    const out: Array<[string, V]> = []
    for (const [k, v] of this.map.entries()) {
      if (k.startsWith(prefix)) out.push([k, v])
    }
    return out
  }

  clear(): void {
    this.map.clear()
  }
}

const installedEmojiSetsCache = new BoundedLruCache<StickerSetItem[]>(16)
const installedStickerSetsCache = new BoundedLruCache<StickerSetItem[]>(16)
const stickerSetDetailsCache = new BoundedLruCache<StickerSetItem>(160)
const recentStickersCache = new BoundedLruCache<StickerItem[]>(16)
const savedGifsCache = new BoundedLruCache<StickerItem[]>(16)
const stickerPayloadCache = new BoundedLruCache<StickerPayload>(260)
const pickerUiStateCache = new BoundedLruCache<PickerUiState>(16)

const inFlightStickerSetRequests = new Map<string, Promise<StickerSetItem | null>>()
const attemptedStickerSetKeys = new Set<string>()
const inFlightStickerDataRequests = new Map<string, Promise<StickerPayload | null>>()
const failedStickerDataKeys = new Set<string>()

export function clearMediaPickerCaches(accountId?: string): void {
  if (!accountId) {
    installedEmojiSetsCache.clear()
    installedStickerSetsCache.clear()
    stickerSetDetailsCache.clear()
    recentStickersCache.clear()
    savedGifsCache.clear()
    stickerPayloadCache.clear()
    pickerUiStateCache.clear()
    attemptedStickerSetKeys.clear()
    failedStickerDataKeys.clear()
    return
  }
  const prefix = `${accountId}_`
  installedEmojiSetsCache.delete(accountId)
  installedStickerSetsCache.delete(accountId)
  recentStickersCache.delete(accountId)
  savedGifsCache.delete(accountId)
  pickerUiStateCache.delete(accountId)
  stickerSetDetailsCache.deleteByPrefix(prefix)
  stickerPayloadCache.deleteByPrefix(prefix)
  for (const k of Array.from(attemptedStickerSetKeys)) {
    if (k.startsWith(prefix)) attemptedStickerSetKeys.delete(k)
  }
  for (const k of Array.from(failedStickerDataKeys)) {
    if (k.startsWith(prefix)) failedStickerDataKeys.delete(k)
  }
}

if (typeof window !== 'undefined' && (window as any).guidegram?.on) {
  ;(window as any).guidegram.on('system:memory-trim', () => {
    clearMediaPickerCaches()
  })
  ;(window as any).guidegram.on('telegram:account-updated', (ev: any) => {
    const acc = ev?.account
    if (acc?.id && acc.status === 'unauthorized') {
      clearMediaPickerCaches(String(acc.id))
    }
  })
}

function isValidLottieData(data: unknown): data is Record<string, unknown> {
  return Boolean(
    data &&
      typeof data === 'object' &&
      Array.isArray((data as { layers?: unknown }).layers) &&
      (data as { layers: unknown[] }).layers.length > 0
  )
}

function cloneLottieData(data: Record<string, unknown>): Record<string, unknown> {
  try {
    return typeof structuredClone === 'function'
      ? structuredClone(data)
      : JSON.parse(JSON.stringify(data))
  } catch {
    return data
  }
}

function normalizeStickerPayload(res: any): StickerPayload | null {
  if (!res) return null
  if (typeof res === 'string') {
    return res ? { format: 'image', url: res } : null
  }
  if (res.format === 'lottie') {
    return isValidLottieData(res.data) ? { format: 'lottie', data: res.data } : null
  }
  if (res.format === 'video' && typeof res.url === 'string' && res.url) {
    return { format: 'video', url: res.url }
  }
  if (typeof res.url === 'string' && res.url) {
    return { format: 'image', url: res.url }
  }
  return null
}

async function fetchStickerPayload(accountId: string, item: StickerItem): Promise<StickerPayload | null> {
  if (!accountId || !item?.id || !window.guidegram?.getStickerData) return null
  const cacheKey = `${accountId}_${item.id}`
  const cached = stickerPayloadCache.get(cacheKey)
  if (cached) return cached

  const failKey = `${accountId}_${item.id}_${item.fileReferenceHex || ''}`
  if (failedStickerDataKeys.has(failKey)) return null

  const existing = inFlightStickerDataRequests.get(failKey)
  if (existing) return existing

  const req = window.guidegram
    .getStickerData(accountId, item.id, item.accessHash, item.fileReferenceHex)
    .then((res) => {
      const normalized = normalizeStickerPayload(res)
      if (normalized) {
        stickerPayloadCache.set(cacheKey, normalized)
        failedStickerDataKeys.delete(failKey)
        return normalized
      }
      failedStickerDataKeys.add(failKey)
      return null
    })
    .catch(() => {
      failedStickerDataKeys.add(failKey)
      return null
    })
    .finally(() => {
      if (inFlightStickerDataRequests.get(failKey) === req) {
        inFlightStickerDataRequests.delete(failKey)
      }
    })

  inFlightStickerDataRequests.set(failKey, req)
  return req
}

async function fetchStickerSetDetails(
  accountId: string,
  set: Pick<StickerSetItem, 'id' | 'accessHash'>,
  forceRetry = false
): Promise<StickerSetItem | null> {
  if (!accountId || !set?.id || !window.guidegram?.getStickerSet) return null
  const cacheKey = `${accountId}_${set.id}`
  const cached = stickerSetDetailsCache.get(cacheKey)
  if (cached && cached.stickers?.length) return cached

  const existing = inFlightStickerSetRequests.get(cacheKey)
  if (existing) return existing

  if (!forceRetry && attemptedStickerSetKeys.has(cacheKey)) {
    return null
  }
  attemptedStickerSetKeys.add(cacheKey)

  const req = window.guidegram
    .getStickerSet(accountId, set.id, set.accessHash)
    .then((res) => {
      if (res) {
        stickerSetDetailsCache.set(cacheKey, res)
      }
      return res || null
    })
    .catch(() => null)
    .finally(() => {
      if (inFlightStickerSetRequests.get(cacheKey) === req) {
        inFlightStickerSetRequests.delete(cacheKey)
      }
    })

  inFlightStickerSetRequests.set(cacheKey, req)
  return req
}

function getCachedDetailsRecord(accountId: string, isEmojiOnly?: boolean): Record<string, StickerSetItem> {
  const out: Record<string, StickerSetItem> = {}
  if (!accountId) return out
  const prefix = `${accountId}_`
  for (const [k, val] of stickerSetDetailsCache.entriesByPrefix(prefix)) {
    const setId = k.slice(prefix.length)
    if (isEmojiOnly === undefined || Boolean(val.isEmoji) === isEmojiOnly) {
      out[setId] = val
    }
  }
  return out
}

// Telegram Standard Unicode Emojis Categorized
const EMOJI_CATEGORIES: { id: string; name: string; icon: string; emojis: string[] }[] = [
  {
    id: 'smileys',
    name: 'Smileys & Emotion',
    icon: '😀',
    emojis: [
      '😀', '😃', '😄', '😁', '😆', '😅', '😂', '🤣', '🥲', '🥹', '😊', '😇',
      '🙂', '🙃', '😉', '😌', '😍', '🥰', '😘', '😗', '😙', '😚', '😋', '😛',
      '😝', '😜', '🤪', '🤨', '🧐', '🤓', '😎', '🥸', '🤩', '🥳', '😏', '😒',
      '😞', '😔', '😟', '😕', '🙁', '😣', '😖', '😫', '😩', '🥺', '😢', '😭',
      '😮‍💨', '😤', '😠', '😡', '🤬', '🤯', '😳', '🥵', '🥶', '😱', '😨', '😰',
      '😥', '😓', '🫣', '🤗', '🫡', '🤔', '🫢', '🤫', '🤥', '😶', '😐', '😑',
      '😬', '🫨', '🫠', '🙄', '😯', '😦', '😧', '😮', '😲', '🥱', '😴', '🤤',
      '😪', '😵', '😵‍💫', '🤐', '🥴', '🤢', '🤮', '🤧', '😷', '🤒', '🤕', '🤑',
      '🤠', '😈', '👿', '👹', '👺', '🤡', '💩', '👻', '💀', '☠️', '👽', '👾',
      '🤖', '🎃', '😺', '😸', '😹', '😻', '😼', '😽', '🙀', '😿', '😾',
    ],
  },
  {
    id: 'people',
    name: 'People & Gestures',
    icon: '👋',
    emojis: [
      '👋', '🤚', '🖐️', '✋', '🖖', '🫱', '🫲', '🫳', '🫴', '🫷', '🫸', '👌',
      '🤌', '🤏', '✌️', '🤞', '🫰', '🤟', '🤘', '🤙', '👈', '👉', '👆', '🖕',
      '👇', '☝️', '🫵', '👍', '👎', '✊', '👊', '🤛', '🤜', '👏', '🙌', '🫶',
      '👐', '🤲', '🤝', '🙏', '✍️', '💅', '🤳', '💪', '🦾', '🦿', '🦵', '🦶',
      '👂', '🦻', '👃', '🫀', '🫁', '🧠', '🦷', '🦴', '👀', '👁️', '👅', '👄',
      '🫦', '👶', '🧒', '👦', '👧', '🧑', '👱', '👨', '🧔', '👩', '🧓', '👴', '👵',
    ],
  },
  {
    id: 'animals',
    name: 'Animals & Nature',
    icon: '🐶',
    emojis: [
      '🐶', '🐱', '🐭', '🐹', '🐰', '🦊', '🐻', '🐼', '🐻‍❄️', '🐨', '🐯', '🦁',
      '🐮', '🐷', '🐽', '🐸', '🐵', '🙈', '🙉', '🙊', '🐒', '🐔', '🐧', '🐦',
      '🐤', '🐣', '🐥', '🦆', '🦅', '🦉', '🦇', '🐺', '🐗', '🐴', '🦄', '🐝',
      '🪱', '🐛', '🦋', '🐌', '🐞', '🐜', '🪰', '🪲', '🪳', '🦟', '🦗', '🕷️',
      '🕸️', '🦂', '🐢', '🐍', '🦎', '🦖', '🦕', '🐙', '🦑', '🦐', '🦞', '🦀',
      '🐡', '🐠', '🐟', '🐬', '🐳', '🐋', '🦈', '🐊', '🐅', '🐆', '🦓', '🦍',
      '🦧', '🦣', '🐘', '🦛', '🦏', '🐪', '🐫', '🦒', '🦘', '🦬', '🐃', '🐂',
      '🐄', '🐎', '🐖', '🐏', '🐑', '🦙', '🐐', '🦌', '🐕', '🐩', '🦮', '🐕‍🦺',
      '🐈', '🐈‍⬛', '🪶', '🐓', '🦃', '🦤', '🦚', '🦜', '🦢', '🦩', '🕊️', '🐇',
      '🦝', '🦨', '🦡', '🦫', '🦦', '🦥', '🐁', '🐀', '🐿️', '🦔',
    ],
  },
  {
    id: 'food',
    name: 'Food & Drink',
    icon: '🍕',
    emojis: [
      '🍏', '🍎', '🍐', '🍊', '🍋', '🍌', '🍉', '🍇', '🍓', '🫐', '🍈', '🍒',
      '🍑', '🥭', '🍍', '🥥', '🥝', '🍅', '🍆', '🥑', '🥦', '🥬', '🥒', '🌶️',
      '🫑', '🌽', '🥕', '🫒', '🧄', '🧅', '🥔', '🍠', '🥐', '🥯', '🍞', '🥖',
      '🥨', '🧀', '🥚', '🍳', '🧈', '🥞', '🧇', '🥓', '🥩', '🍗', '🍖', '🦴',
      '🌭', '🍔', '🍟', '🍕', '🫓', '🥪', '🥙', '🧆', '🌮', '🌯', '🫔', '🥗',
      '🥘', '🫕', '🥫', '🍝', '🍜', '🍲', '🍛', '🍣', '🍱', '🥟', '🦪', '🍤',
      '🍙', '🍚', '🍘', '🍥', '🥠', '🥮', '🍢', '🍡', '🍧', '🍨', '🍦', '🥧',
      '🧁', '🍰', '🎂', '🍮', '🍭', '🍬', '🍫', '🍿', '🍩', '🍪', '🌰', '🥜',
      '🍯', '🥛', '🍼', '☕', '🫖', '🍵', '🍶', '🍾', '🍷', '🍸', '🍹', '🍺',
      '🍻', '🥂', '🥃', '🫗', '🥤', '🧋', '🧃', '🧉', '🧊',
    ],
  },
  {
    id: 'activities',
    name: 'Activities & Sports',
    icon: '⚽️',
    emojis: [
      '⚽️', '🏀', '🏈', '⚾️', '🥎', '🎾', '🏐', '🏉', '🥏', '🎱', '🪀', '🏓',
      '🏸', '🏒', '🏑', '🥍', '🏏', '🪃', '🥅', '⛳️', '🪁', '🏹', '🎣', '🤿',
      '🥊', '🥋', '🎽', '🛹', '🛼', '🛷', '⛸️', '🥌', '🎿', '⛷️', '🏂', '🪂',
      '🏋️', '🤼', '🤸', '⛹️', '🤺', '🤾', '🏌️', '🏇', '🧘', '🏄', '🏊', '🤽',
      '🚣', '🧗', '🚵', '🚴', '🏆', '🥇', '🥈', '🥉', '🏅', '🎖️', '🏵️', '🎗️',
      '🎫', '🎟️', '🎪', '🤹', '🎭', '🩰', '🎨', '🎬', '🎤', '🎧', '🎼', '🎹',
      '🥁', '🪘', '🎷', '🎺', '🪗', '🎸', '🪕', '🎻', '🎲', '♟️', '🎯', '🎳',
      '🎮', '🎰', '🧩',
    ],
  },
  {
    id: 'travel',
    name: 'Travel & Places',
    icon: '✈️',
    emojis: [
      '🚗', '🚕', '🚙', '🚌', '🚎', '🏎️', '🚓', '🚑', '🚒', '🚐', '🛻', '🚚',
      '🚛', '🚜', '🦯', '🦽', '🦼', '🛴', '🚲', '🛵', '🏍️', '🛺', '🚨', '🚔',
      '🚍', '🚘', '🚖', '🚡', '🚠', '🚟', '🚃', '🚋', '🚞', '🚝', '🚄', '🚅',
      '🚈', '🚂', '🚆', '🚇', '🚊', '🚉', '✈️', '🛫', '🛬', '🛩️', '💺', '🛰️',
      '🚀', '🛸', '🚁', '🛶', '⛵️', '🚤', '🛥️', '🛳️', '⛴️', '🚢', '⚓️', '🛟',
      '🪝', '⛽️', '🚧', '🚦', '🚥', '🚏', '🗺️', '🗿', '🗽', '🗼', '🏰', '🏯',
      '🏟️', '🎡', '🎢', '🎠', '⛲️', '⛱️', '🏖️', '🏝️', '🏜️', '🌋', '⛰️', '🏔️',
      '🗻', '🏕️', '⛺️', '🏠', '🏡', '🏘️', '🏚️', '🏗️', '🏭', '🏢', '🏬', '🏣',
      '🏤', '🏥', '🏦', '🏨', '🏪', '🏫', '🏩', '💒', '🏛️', '⛪️', '🕌', '🛕',
      '🕍', '🕋', '⛩️',
    ],
  },
  {
    id: 'objects',
    name: 'Objects',
    icon: '💡',
    emojis: [
      '⌚️', '📱', '📲', '💻', '⌨️', '🖥️', '🖨️', '🖱️', '🖲️', '🕹️', '🗜️', '💽',
      '💾', '💿', '📀', '📼', '📷', '📸', '📹', '🎥', '📽️', '🎞️', '📞', '☎️',
      '📟', '📠', '📺', '📻', '🎙️', '🎚️', '🎛️', '⏱️', '⏲️', '⏰', '🕰️', '⌛️',
      '⏳', '📡', '🔋', '🪫', '🔌', '💡', '🔦', '🕯️', '🪔', '🧯', '🛢️', '💸',
      '💵', '💴', '💶', '💷', '🪙', '💰', '💳', '💎', '⚖️', '🪜', '🧰', '🪛',
      '🔧', '🔨', '⚒️', '🛠️', '⛏️', '🪚', '🔩', '⚙️', '🪤', '🧱', '⛓️', '🧲',
      '🔫', '💣', '🧨', '🪓', '🔪', '🗡️', '⚔️', '🛡️', '🚬', '⚰️', '🪦', '⚱️',
      '🏺', '🔮', '📿', '🧿', '🪬', '💈', '⚗️', '🔭', '🔬', '🕳️', '🩹', '🩺',
      '🩻', '🩼', '💊', '💉', '🩸', '🧬', '🦠', '🧫', '🧪', '🌡️', '🧹', '🪠',
      '🧺', '🧻', '🚽', '🚰', '🚿', '🛁', '🛀', '🧼', '🪥', '🪒', '🧽', '🪣',
      '🧴', '🔑', '🗝️', '🚪', '🪑', '🛋️', '🛏️', '🛌', '🧸', '🪆', '🖼️', '🪞',
      '🪟', '🛍️', '🛒', '🎁', '🎈', '🎏', '🎀', '🪄', '🪅', '🎊', '🎉', '🎎',
      '🏮', '🎐', '🧧', '✉️', '📩', '📨', '📧', '💌', '📥', '📤', '📦', '🏷️',
      '🪧', '📪', '📫', '📬', '📭', '📮', '📯', '📜', '📃', '📄', '📑', '🧾',
      '📊', '📈', '📉', '🗒️', '🗓️', '📆', '📅', '🗑️', '🪪', '📇', '🗃️', '🗳️',
      '🗄️', '📋', '📁', '📂', '🗂️', '🗞️', '📰', '📓', '📕', '📗', '📘', '📙',
      '📚', '📖', '🔖', '🧷', '🔗', '📎', '🖇️', '📐', '📏', '🧮', '📌', '📍',
      '✂️', '🖊️', '🖋️', '✒️', '🖌️', '🖍️', '📝', '✏️', '🔍', '🔎', '🔏', '🔐',
      '🔒', '🔓',
    ],
  },
  {
    id: 'symbols',
    name: 'Symbols & Hearts',
    icon: '💖',
    emojis: [
      '❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍', '🤎', '💔', '❣️', '💕',
      '💞', '💓', '💗', '💖', '💘', '💝', '💟', '☮️', '✝️', '☪️', '🕉️', '☸️',
      '✡️', '🔯', '🕎', '☯️', '☦️', '🛐', '⛎', '♈️', '♉️', '♊️', '♋️', '♌️',
      '♍️', '♎️', '♏️', '♐️', '♑️', '♒️', '♓️', '🆔', '⚛️', '🉑', '☢️', '☣️',
      '📴', '📳', '🈶', '🈚️', '🈸', '🈺', '🈷️', '✴️', '🆚', '💮', '🉐', '㊙️',
      '㊗️', '🈴', '🈵', '🈹', '🈲', '🅰️', '🅱️', '🆎', '🆑', '🅾️', '🆘', '❌',
      '⭕️', '🛑', '⛔️', '📛', '🚫', '💯', '💢', '♨️', '🚷', '🚯', '🚳', '🚱',
      '🔞', '📵', '🚭', '❗️', '❕', '❓', '❔', '‼️', '⁉️', '🔅', '🔆', '〽️',
      '⚠️', '🚸', '🔱', '⚜️', '🔰', '♻️', '✅', '🈯️', '💹', '❇️', '✳️', '❎',
      '🌐', '💠', 'Ⓜ️', '🌀', '💤', '🏧', '🚾', '♿️', '🅿️', '🛗', '🈳', '🈂️',
      '🛂', '🛃', '🛄', '🛅', '🚹', '🚺', '🚼', '⚧️', '🚻', '🚮', '🎦', '📶',
      '🈁', '🆖', '🆗', '🆙', '🆒', '🆕', '🆓', '🔟', '🔢', '#️⃣', '*️⃣', '0️⃣',
      '1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣', '🔣', '◀️',
      '🔼', '▶️', '🔽', '⏪️', '⏫️', '⏩️', '⏬️', '⏭️', '⏮️', '⏯️', '⏸️', '⏹️',
      '⏺️', '⏏️', '🔀', '🔁', '🔂', '🔄', '🔃', '🎵', '🎶', '➕', '➖', '➗',
      '✖️', '🟰', '♾️', '💲', '💱', '™️', '©️', '®️', '👁️‍🗨️', '🔚', '🔙', '🔛',
      '🔝', '🔜', '〰️', '➰', '➿', '✔️', '☑️', '🔘', '🔴', '🟠', '🟡', '🟢',
      '🔵', '🟣', '⚫️', '⚪️', '🟤', '🔺', '🔻', '🔸', '🔹', '🔶', '🔷', '🔳',
      '🔲', '▪️', '▫️', '◾️', '◽️', '◼️', '◻️', '🟥', '🟧', '🟨', '🟩', '🟦',
      '🟪', '⬛️', '⬜️', '🟫', '🔈', '🔉', '🔊', '🔇', '📣', '📢', '🔔', '🔕',
    ],
  },
  {
    id: 'flags',
    name: 'Flags',
    icon: '🚩',
    emojis: [
      '🏁', '🚩', '🎌', '🏴', '🏳️', '🏳️‍🌈', '🏳️‍⚧️', '🏴‍☠️', '🇮🇷', '🇺🇸', '🇬🇧', '🇩🇪',
      '🇫🇷', '🇷🇺', '🇨🇦', '🇯🇵', '🇨🇳', '🇦🇺', '🇧🇷', '🇮🇳', '🇮🇹', '🇪🇸', '🇹🇷', '🇦🇪',
      '🇸🇦', '🇰🇷', '🇳🇱', '🇸🇪', '🇨🇭', '🇳🇴', '🇵🇱', '🇺🇦', '🇬🇷', '🇵🇹', '🇲🇽', '🇦🇷',
      '🇪🇬', '🇿🇦', '🇮🇶', '🇵🇰', '🇦🇫', '🇸🇾', '🇱🇧', '🇯🇴', '🇴🇲', '🇶🇦', '🇰🇼', '🇧🇭',
    ],
  },
]

// Thumbnail renderer for animated Lottie, WebM/MP4 video, or WebP images
const MediaItemThumbnail: React.FC<{
  accountId: string
  item: StickerItem
  onClick?: () => void
  sizeClass?: string
  interactive?: boolean
}> = ({ accountId, item, onClick, sizeClass = 'w-16 h-16 sm:w-18 sm:h-18 p-1.5', interactive = true }) => {
  const rootRef = useRef<HTMLElement | null>(null)
  const containerRef = useRef<HTMLDivElement | null>(null)
  const cacheKey = `${accountId}_${item.id}`

  const [isVisible, setIsVisible] = useState<boolean>(() => stickerPayloadCache.has(cacheKey))
  const [payload, setPayload] = useState<StickerPayload | null>(() => stickerPayloadCache.get(cacheKey) || null)
  const [hasError, setHasError] = useState(false)
  const [loading, setLoading] = useState<boolean>(() => !stickerPayloadCache.has(cacheKey) && !item.thumbnailUrl)

  useEffect(() => {
    const cached = stickerPayloadCache.get(cacheKey) || null
    setPayload(cached)
    setHasError(false)
    setLoading(!cached && !item.thumbnailUrl)
    if (cached) setIsVisible(true)
  }, [cacheKey, item.fileReferenceHex, item.thumbnailUrl])

  useEffect(() => {
    if (isVisible) return
    const el = rootRef.current
    if (!el || typeof IntersectionObserver === 'undefined') {
      setIsVisible(true)
      return
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setIsVisible(true)
          observer.disconnect()
        }
      },
      { rootMargin: '120px', threshold: 0.01 }
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [isVisible])

  useEffect(() => {
    if (!isVisible) return
    let active = true
    const cached = stickerPayloadCache.get(cacheKey)
    if (cached) {
      setPayload(cached)
      setLoading(false)
      return
    }

    setLoading(true)
    fetchStickerPayload(accountId, item)
      .then((res) => {
        if (!active) return
        if (res) {
          setPayload(res)
          setHasError(false)
        } else {
          setHasError(true)
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [accountId, item.id, item.accessHash, item.fileReferenceHex, isVisible, cacheKey])

  useEffect(() => {
    if (payload?.format !== 'lottie' || hasError || !containerRef.current) return
    if (!isValidLottieData(payload.data)) {
      setHasError(true)
      return
    }

    let animItem: any = null
    let observer: IntersectionObserver | null = null
    const el = containerRef.current
    el.innerHTML = ''
    try {
      animItem = lottie.loadAnimation({
        container: el,
        renderer: 'svg',
        loop: true,
        autoplay: true,
        animationData: cloneLottieData(payload.data),
      })
      if (typeof IntersectionObserver !== 'undefined') {
        observer = new IntersectionObserver(
          (entries) => {
            if (entries[0]?.isIntersecting) animItem?.play()
            else animItem?.pause()
          },
          { threshold: 0.05 }
        )
        observer.observe(el)
      }
    } catch {
      setHasError(true)
    }

    return () => {
      observer?.disconnect()
      if (animItem) animItem.destroy()
    }
  }, [payload, hasError])

  const previewUrl = payload?.url || item.thumbnailUrl || null
  const isRenderableImage = Boolean(previewUrl && !/\.(tgs|webm|mp4)(?:[?#]|$)/i.test(previewUrl))

  const innerContent = (
    <>
      {payload?.format === 'lottie' && !hasError ? (
        <div ref={containerRef} className="w-full h-full object-contain pointer-events-none" />
      ) : payload?.format === 'video' && payload.url && !hasError ? (
        <video
          src={payload.url}
          autoPlay
          loop
          muted
          playsInline
          onError={() => setHasError(true)}
          className="w-full h-full object-contain pointer-events-none rounded-lg"
        />
      ) : isRenderableImage && !hasError && previewUrl ? (
        <img
          src={previewUrl}
          alt={item.emoticon || 'sticker'}
          onError={() => setHasError(true)}
          className="w-full h-full object-contain pointer-events-none group-hover:scale-105 transition-transform"
          loading="lazy"
        />
      ) : (
        <div className="w-full h-full flex items-center justify-center text-lg select-none">
          {loading && !hasError ? (
            <div className="w-3.5 h-3.5 rounded-full border-2 border-primary-400 border-t-transparent animate-spin" />
          ) : (
            item.emoticon || '⭐'
          )}
        </div>
      )}
      {interactive && item.emoticon && item.emoticon !== 'GIF' && (
        <span className="absolute bottom-0.5 right-0.5 text-[9px] opacity-0 group-hover:opacity-100 transition-opacity bg-black/70 px-1 rounded pointer-events-none">
          {item.emoticon}
        </span>
      )}
    </>
  )

  if (!interactive) {
    return (
      <div
        ref={(node) => { rootRef.current = node }}
        className={`${sizeClass} rounded-xl flex items-center justify-center relative shrink-0 pointer-events-none`}
      >
        {innerContent}
      </div>
    )
  }

  return (
    <button
      ref={(node) => { rootRef.current = node }}
      type="button"
      onClick={onClick}
      className={`${sizeClass} rounded-xl hover:bg-white/10 active:scale-95 transition-all flex items-center justify-center cursor-pointer group relative shrink-0`}
      title={item.emoticon ? `${item.emoticon}` : 'Click to send'}
    >
      {innerContent}
    </button>
  )
}

// Compact Pack Cover Icon for the bottom dock bar
const PackCoverIcon: React.FC<{
  accountId: string
  set: StickerSetItem
  cachedDetails?: StickerSetItem
  isSelected: boolean
  onClick: () => void
  onDetailsLoaded?: (setId: string, details: StickerSetItem) => void
}> = ({ accountId, set, cachedDetails, isSelected, onClick, onDetailsLoaded }) => {
  const btnRef = useRef<HTMLButtonElement | null>(null)
  const [isVisible, setIsVisible] = useState(false)
  const [localDetails, setLocalDetails] = useState<StickerSetItem | null>(
    () => cachedDetails || stickerSetDetailsCache.get(`${accountId}_${set.id}`) || null
  )
  const [imgFailed, setImgFailed] = useState(false)

  useEffect(() => {
    setImgFailed(false)
    setLocalDetails(cachedDetails || stickerSetDetailsCache.get(`${accountId}_${set.id}`) || null)
  }, [accountId, set.id, cachedDetails])

  useEffect(() => {
    if (isVisible) return
    const el = btnRef.current
    if (!el || typeof IntersectionObserver === 'undefined') {
      setIsVisible(true)
      return
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setIsVisible(true)
          observer.disconnect()
        }
      },
      { rootMargin: '120px', threshold: 0.01 }
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [isVisible])

  const thumbUrl = set.thumbnailUrl || localDetails?.thumbnailUrl
  const hasUsableThumbUrl = Boolean(thumbUrl && !imgFailed && !/\.(tgs|webm|mp4)(?:[?#]|$)/i.test(thumbUrl))

  const thumbStickerFromDetails = localDetails?.stickers?.length
    ? (set.thumbDocumentId
        ? localDetails.stickers.find((s) => s.id === set.thumbDocumentId) || localDetails.stickers[0]
        : localDetails.stickers[0])
    : null

  const coverSticker: StickerItem | null = thumbStickerFromDetails
    ? thumbStickerFromDetails
    : set.thumbDocumentId
      ? {
          id: set.thumbDocumentId,
          accessHash: set.accessHash,
          fileReferenceHex: '',
          mimeType: '',
          emoticon: set.title ? set.title.trim().replace(/^@/, '').slice(0, 2) : '⭐',
          isAnimated: false,
          isVideo: false,
          thumbnailUrl: set.thumbnailUrl,
        }
      : null

  useEffect(() => {
    if (!isVisible || coverSticker || hasUsableThumbUrl) return
    let active = true
    fetchStickerSetDetails(accountId, set)
      .then((detailed) => {
        if (!active || !detailed) return
        setLocalDetails(detailed)
        onDetailsLoaded?.(set.id, detailed)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [accountId, set.id, set.accessHash, isVisible, coverSticker, hasUsableThumbUrl, onDetailsLoaded])

  return (
    <button
      ref={btnRef}
      type="button"
      onClick={onClick}
      className={`h-9 w-9 rounded-xl transition-all flex items-center justify-center cursor-pointer shrink-0 overflow-hidden relative border ${
        isSelected
          ? 'bg-accent-cyan/20 border-accent-cyan/60 shadow-sm shadow-accent-cyan/20 scale-105'
          : 'bg-white/5 border-transparent hover:bg-white/10 hover:border-white/10'
      }`}
      title={set.title}
    >
      {coverSticker ? (
        <MediaItemThumbnail
          accountId={accountId}
          item={coverSticker}
          sizeClass="w-7 h-7 p-0.5"
          interactive={false}
        />
      ) : hasUsableThumbUrl && thumbUrl ? (
        <img
          src={thumbUrl}
          alt={set.title}
          className="w-7 h-7 object-contain rounded pointer-events-none"
          loading="lazy"
          onError={() => setImgFailed(true)}
        />
      ) : (
        <span className="text-[10px] font-bold text-gray-300 uppercase select-none">
          {set.title ? set.title.trim().replace(/^@/, '').slice(0, 2) : '⭐'}
        </span>
      )}
    </button>
  )
}

// GIF Thumbnail Card with IntersectionObserver gating & format routing
const GifItemCard: React.FC<{
  accountId: string
  item: StickerItem
  onClick: () => void
}> = ({ accountId, item, onClick }) => {
  const cardRef = useRef<HTMLDivElement | null>(null)
  const cacheKey = `${accountId}_${item.id}`
  const [isVisible, setIsVisible] = useState<boolean>(() => stickerPayloadCache.has(cacheKey))
  const [payload, setPayload] = useState<StickerPayload | null>(() => stickerPayloadCache.get(cacheKey) || null)
  const [loading, setLoading] = useState<boolean>(() => !stickerPayloadCache.has(cacheKey))
  const [mediaError, setMediaError] = useState(false)
  const [thumbError, setThumbError] = useState(false)

  useEffect(() => {
    const cached = stickerPayloadCache.get(cacheKey) || null
    setPayload(cached)
    setMediaError(false)
    setThumbError(false)
    setLoading(!cached)
    if (cached) setIsVisible(true)
  }, [cacheKey, item.fileReferenceHex])

  useEffect(() => {
    if (isVisible) return
    const el = cardRef.current
    if (!el || typeof IntersectionObserver === 'undefined') {
      setIsVisible(true)
      return
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setIsVisible(true)
          observer.disconnect()
        }
      },
      { rootMargin: '120px', threshold: 0.01 }
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [isVisible])

  useEffect(() => {
    if (!isVisible) return
    let active = true
    const cached = stickerPayloadCache.get(cacheKey)
    if (cached) {
      setPayload(cached)
      setLoading(false)
      return
    }

    setLoading(true)
    fetchStickerPayload(accountId, item)
      .then((res) => {
        if (!active) return
        if (res) {
          setPayload(res)
          setMediaError(false)
        } else {
          setMediaError(true)
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [accountId, item.id, item.accessHash, item.fileReferenceHex, isVisible, cacheKey])

  return (
    <div
      ref={cardRef}
      onClick={onClick}
      className="group relative aspect-video bg-dark-800 rounded-xl overflow-hidden cursor-pointer border border-white/5 hover:border-primary-500/50 hover:shadow-lg transition-all"
    >
      {payload?.url && !mediaError ? (
        payload.format === 'video' ? (
          <video
            src={payload.url}
            autoPlay
            loop
            muted
            playsInline
            onError={() => setMediaError(true)}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
          />
        ) : (
          <img
            src={payload.url}
            alt="Saved GIF"
            onError={() => setMediaError(true)}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
            loading="lazy"
          />
        )
      ) : item.thumbnailUrl && !thumbError ? (
        <img
          src={item.thumbnailUrl}
          alt="GIF thumbnail"
          onError={() => setThumbError(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <div className="w-full h-full flex items-center justify-center text-xs text-gray-500">
          {loading && !mediaError ? (
            <div className="w-4 h-4 rounded-full border-2 border-primary-400 border-t-transparent animate-spin" />
          ) : (
            'GIF'
          )}
        </div>
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-1.5">
        <span className="text-[10px] font-semibold text-white bg-primary-600/80 px-1.5 py-0.5 rounded">
          Send GIF
        </span>
      </div>
    </div>
  )
}

// Lazy-hydrated Emoji Pack Section (supports packs 7+ on scroll without re-fetch loops)
const EmojiPackSection: React.FC<{
  accountId: string
  pack: StickerSetItem
  details?: StickerSetItem
  index: number
  scrollRootRef: React.RefObject<HTMLDivElement | null>
  isLoading: boolean
  hasFailed: boolean
  onEnsureLoaded: (pack: StickerSetItem, forceRetry?: boolean) => void
  onPickEmoji: (emoji: string, customEmojiDocId?: string) => void
}> = ({
  accountId,
  pack,
  details,
  index,
  scrollRootRef,
  isLoading,
  hasFailed,
  onEnsureLoaded,
  onPickEmoji,
}) => {
  const sectionRef = useRef<HTMLDivElement | null>(null)
  const emojis = details?.stickers || []

  useEffect(() => {
    if (emojis.length > 0) return
    if (index < 4) {
      onEnsureLoaded(pack)
      return
    }
    const el = sectionRef.current
    if (!el || typeof IntersectionObserver === 'undefined') {
      onEnsureLoaded(pack)
      return
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          onEnsureLoaded(pack)
          observer.disconnect()
        }
      },
      { root: scrollRootRef.current, rootMargin: '240px', threshold: 0.01 }
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [accountId, pack.id, pack.accessHash, emojis.length, index, scrollRootRef, onEnsureLoaded])

  return (
    <div ref={sectionRef} id={`emoji-pack-${pack.id}`} className="space-y-1.5 scroll-mt-2">
      <div className="flex items-center justify-between text-xs font-bold text-amber-300/90 px-1">
        <div className="flex items-center gap-1.5 truncate">
          <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400 shrink-0" />
          <span className="truncate">{pack.title}</span>
          <span className="text-[10px] text-gray-400 font-normal">({pack.count})</span>
        </div>
        <span className="text-[9px] bg-amber-500/20 text-amber-300 px-1.5 py-0.5 rounded font-mono">
          PREMIUM
        </span>
      </div>

      {emojis.length > 0 ? (
        <div className="grid grid-cols-8 gap-1">
          {emojis.map((stk) => (
            <MediaItemThumbnail
              key={stk.id}
              accountId={accountId}
              item={stk}
              sizeClass="w-9 h-9 sm:w-10 sm:h-10 p-1"
              onClick={() => {
                onPickEmoji(stk.emoticon || '⭐', stk.id)
              }}
            />
          ))}
        </div>
      ) : hasFailed && !isLoading ? (
        <div className="py-3 text-center text-[11px] text-gray-500 flex items-center justify-center gap-2">
          <span>Could not load pack</span>
          <button
            type="button"
            onClick={() => onEnsureLoaded(pack, true)}
            className="text-amber-300 hover:text-amber-200 underline cursor-pointer"
          >
            Retry
          </button>
        </div>
      ) : (
        <div className="py-4 text-center text-[11px] text-gray-500 flex items-center justify-center gap-2">
          <RefreshCw className="w-3 h-3 animate-spin text-amber-400" />
          <span>Loading custom emojis...</span>
        </div>
      )}
    </div>
  )
}

export const MediaPickerDrawer: React.FC<MediaPickerDrawerProps> = ({
  isOpen,
  onClose,
  accountId,
  onSelectEmoji,
  onSelectSticker,
  onSelectGif,
}) => {
  const initialUi = pickerUiStateCache.get(accountId)
  const [activeTab, setActiveTab] = useState<TabType>(() => initialUi?.activeTab || 'emoji')
  const [searchQuery, setSearchQuery] = useState('')

  // Emojis state (hydrated from module-level LRU caches)
  const [recentEmojis, setRecentEmojis] = useState<string[]>([])
  const [customEmojiSets, setCustomEmojiSets] = useState<StickerSetItem[]>(
    () => installedEmojiSetsCache.get(accountId) || []
  )
  const [cachedEmojiSetDetails, setCachedEmojiSetDetails] = useState<Record<string, StickerSetItem>>(
    () => getCachedDetailsRecord(accountId, true)
  )
  const [loadingEmojiPackIds, setLoadingEmojiPackIds] = useState<Record<string, boolean>>({})
  const [failedEmojiPackIds, setFailedEmojiPackIds] = useState<Record<string, boolean>>({})
  const [activeEmojiSetId, setActiveEmojiSetId] = useState<string | null>(
    () => initialUi?.activeEmojiSetId ?? null
  )
  const [, setLoadingEmojiSets] = useState(false)

  // Sticker state
  const [stickerSets, setStickerSets] = useState<StickerSetItem[]>(
    () => installedStickerSetsCache.get(accountId) || []
  )
  const [activeStickerSetId, setActiveStickerSetId] = useState<string | null>(
    () => initialUi?.activeStickerSetId ?? 'recent'
  )
  const [cachedStickerSetDetails, setCachedStickerSetDetails] = useState<Record<string, StickerSetItem>>(
    () => getCachedDetailsRecord(accountId, false)
  )
  const [recentStickers, setRecentStickers] = useState<StickerItem[]>(
    () => recentStickersCache.get(accountId) || []
  )
  const [loadingStickerSets, setLoadingStickerSets] = useState(false)
  const [loadingStickerDetails, setLoadingStickerDetails] = useState(false)

  // GIF state
  const [savedGifs, setSavedGifs] = useState<StickerItem[]>(
    () => savedGifsCache.get(accountId) || []
  )
  const [loadingGifs, setLoadingGifs] = useState(false)

  const drawerRef = useRef<HTMLDivElement | null>(null)
  const emojiScrollRef = useRef<HTMLDivElement | null>(null)

  useModalStack(isOpen, onClose)

  // Sync component state when accountId changes
  useEffect(() => {
    const ui = pickerUiStateCache.get(accountId)
    const cachedEmojis = installedEmojiSetsCache.get(accountId) || []
    const cachedStickers = installedStickerSetsCache.get(accountId) || []
    setActiveTab(ui?.activeTab || 'emoji')
    setActiveEmojiSetId(ui?.activeEmojiSetId ?? (cachedEmojis[0]?.id || null))
    setActiveStickerSetId(ui?.activeStickerSetId ?? 'recent')
    setCustomEmojiSets(cachedEmojis)
    setStickerSets(cachedStickers)
    setRecentStickers(recentStickersCache.get(accountId) || [])
    setSavedGifs(savedGifsCache.get(accountId) || [])
    setCachedEmojiSetDetails(getCachedDetailsRecord(accountId, true))
    setCachedStickerSetDetails(getCachedDetailsRecord(accountId, false))
    setLoadingEmojiPackIds({})
    setFailedEmojiPackIds({})
  }, [accountId])

  // Persist tab & pack selection per account across close/reopen
  useEffect(() => {
    if (!accountId) return
    pickerUiStateCache.set(accountId, {
      activeTab,
      activeEmojiSetId,
      activeStickerSetId,
    })
  }, [accountId, activeTab, activeEmojiSetId, activeStickerSetId])

  // Outside pointerdown dismissal (ignoring drawer internals & composer toggle button)
  useEffect(() => {
    if (!isOpen) return
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null
      if (!target) return
      if (drawerRef.current?.contains(target)) return
      if (target.closest('[data-media-picker-toggle="true"]')) return
      onClose()
    }
    document.addEventListener('pointerdown', onPointerDown, true)
    return () => document.removeEventListener('pointerdown', onPointerDown, true)
  }, [isOpen, onClose])

  // Load recent emojis from storage
  useEffect(() => {
    try {
      const saved = localStorage.getItem('guidegram_recent_emojis')
      if (saved) setRecentEmojis(JSON.parse(saved))
    } catch (_) {}
  }, [])

  const handlePickEmoji = useCallback((emoji: string, customEmojiDocId?: string) => {
    onSelectEmoji(emoji, customEmojiDocId)
    setRecentEmojis((prev) => {
      const next = [emoji, ...prev.filter((e) => e !== emoji)].slice(0, 32)
      try {
        localStorage.setItem('guidegram_recent_emojis', JSON.stringify(next))
      } catch (_) {}
      return next
    })
  }, [onSelectEmoji])

  const ensureEmojiPackLoaded = useCallback(
    (pack: StickerSetItem, forceRetry = false) => {
      if (!accountId || !pack?.id) return
      const cacheKey = `${accountId}_${pack.id}`
      const memCached = stickerSetDetailsCache.get(cacheKey)
      if (memCached?.stickers?.length) {
        setCachedEmojiSetDetails((prev) => (prev[pack.id] ? prev : { ...prev, [pack.id]: memCached }))
        return
      }
      if (!forceRetry && attemptedStickerSetKeys.has(cacheKey) && !inFlightStickerSetRequests.has(cacheKey)) {
        setFailedEmojiPackIds((prev) => (prev[pack.id] ? prev : { ...prev, [pack.id]: true }))
        return
      }

      setLoadingEmojiPackIds((prev) => ({ ...prev, [pack.id]: true }))
      setFailedEmojiPackIds((prev) => {
        if (!prev[pack.id]) return prev
        const next = { ...prev }
        delete next[pack.id]
        return next
      })

      fetchStickerSetDetails(accountId, pack, forceRetry)
        .then((res) => {
          if (res) {
            setCachedEmojiSetDetails((prev) => ({ ...prev, [pack.id]: res }))
          } else {
            setFailedEmojiPackIds((prev) => ({ ...prev, [pack.id]: true }))
          }
        })
        .finally(() => {
          setLoadingEmojiPackIds((prev) => {
            if (!prev[pack.id]) return prev
            const next = { ...prev }
            delete next[pack.id]
            return next
          })
        })
    },
    [accountId]
  )

  const handlePackDetailsLoaded = useCallback((setId: string, details: StickerSetItem) => {
    if (details.isEmoji) {
      setCachedEmojiSetDetails((prev) => (prev[setId] ? prev : { ...prev, [setId]: details }))
    } else {
      setCachedStickerSetDetails((prev) => (prev[setId] ? prev : { ...prev, [setId]: details }))
    }
  }, [])

  const handleSelectPack = (packId: string) => {
    setActiveEmojiSetId(packId)
    if (packId === 'standard') {
      const el = emojiScrollRef.current?.querySelector('#emoji-pack-standard')
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      return
    }

    const target = customEmojiSets.find((s) => s.id === packId)
    if (target && !cachedEmojiSetDetails[packId]) {
      ensureEmojiPackLoaded(target, true)
    }

    const el = emojiScrollRef.current?.querySelector(`#emoji-pack-${packId}`)
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  // 1. Fetch Installed Custom Emoji Packs for the Telegram Account (cached per accountId)
  useEffect(() => {
    if (!isOpen || !accountId || activeTab !== 'emoji') return
    const cached = installedEmojiSetsCache.get(accountId)
    if (cached && cached.length > 0) {
      if (customEmojiSets.length === 0) setCustomEmojiSets(cached)
      return
    }
    if (customEmojiSets.length > 0) return

    setLoadingEmojiSets(true)
    if (window.guidegram?.getInstalledEmojiSets) {
      window.guidegram
        .getInstalledEmojiSets(accountId)
        .then((sets) => {
          const list = sets || []
          if (list.length > 0) installedEmojiSetsCache.set(accountId, list)
          setCustomEmojiSets(list)
          if (list.length > 0) {
            setActiveEmojiSetId((prev) => prev || list[0].id)
          }
        })
        .catch(() => {})
        .finally(() => setLoadingEmojiSets(false))
    } else {
      setLoadingEmojiSets(false)
    }
  }, [isOpen, accountId, activeTab, customEmojiSets.length])

  // Load active custom emoji pack details if selected directly
  useEffect(() => {
    if (!isOpen || !accountId || !activeEmojiSetId || activeEmojiSetId === 'standard') return
    if (cachedEmojiSetDetails[activeEmojiSetId]) return

    const target = customEmojiSets.find((s) => s.id === activeEmojiSetId)
    if (!target) return
    ensureEmojiPackLoaded(target)
  }, [isOpen, accountId, activeEmojiSetId, customEmojiSets, ensureEmojiPackLoaded])

  // 2. Fetch Installed Sticker Packs & Recent Stickers (cached per accountId)
  useEffect(() => {
    if (!isOpen || !accountId || activeTab !== 'stickers') return

    const cachedRecent = recentStickersCache.get(accountId)
    if (cachedRecent && recentStickers.length === 0) {
      setRecentStickers(cachedRecent)
    } else if (!cachedRecent && recentStickers.length === 0 && window.guidegram?.getRecentStickers) {
      window.guidegram.getRecentStickers(accountId).then((list) => {
        if (list) {
          recentStickersCache.set(accountId, list)
          setRecentStickers(list)
        }
      }).catch(() => {})
    }

    const cachedSets = installedStickerSetsCache.get(accountId)
    if (cachedSets && cachedSets.length > 0) {
      if (stickerSets.length === 0) setStickerSets(cachedSets)
      return
    }
    if (stickerSets.length === 0 && window.guidegram?.getInstalledStickerSets) {
      setLoadingStickerSets(true)
      window.guidegram
        .getInstalledStickerSets(accountId)
        .then((list) => {
          const next = list || []
          if (next.length > 0) installedStickerSetsCache.set(accountId, next)
          setStickerSets(next)
          if (next.length > 0 && !activeStickerSetId) {
            setActiveStickerSetId('recent')
          }
        })
        .catch(() => {})
        .finally(() => setLoadingStickerSets(false))
    }
  }, [isOpen, accountId, activeTab, stickerSets.length, recentStickers.length, activeStickerSetId])

  // Load active sticker pack details (no cachedStickerSetDetails in deps; tracks attempted keys)
  useEffect(() => {
    if (!isOpen || !accountId || !activeStickerSetId || activeStickerSetId === 'recent') return
    const cacheKey = `${accountId}_${activeStickerSetId}`
    const memCached = stickerSetDetailsCache.get(cacheKey)
    if (memCached?.stickers?.length) {
      setCachedStickerSetDetails((prev) => (prev[activeStickerSetId] ? prev : { ...prev, [activeStickerSetId]: memCached }))
      return
    }
    if (attemptedStickerSetKeys.has(cacheKey) && !inFlightStickerSetRequests.has(cacheKey)) return

    const targetSet = stickerSets.find((s) => s.id === activeStickerSetId)
    if (!targetSet) return

    let active = true
    setLoadingStickerDetails(true)
    fetchStickerSetDetails(accountId, targetSet)
      .then((detailed) => {
        if (active && detailed) {
          setCachedStickerSetDetails((prev) => ({ ...prev, [activeStickerSetId]: detailed }))
        }
      })
      .finally(() => {
        if (active) setLoadingStickerDetails(false)
      })

    return () => {
      active = false
    }
  }, [isOpen, accountId, activeStickerSetId, stickerSets])

  // 3. Fetch Saved GIFs (cached per accountId)
  useEffect(() => {
    if (!isOpen || !accountId || activeTab !== 'gifs') return
    const cached = savedGifsCache.get(accountId)
    if (cached && cached.length > 0) {
      if (savedGifs.length === 0) setSavedGifs(cached)
      return
    }
    if (savedGifs.length > 0) return

    setLoadingGifs(true)
    if (window.guidegram?.getSavedGifs) {
      window.guidegram
        .getSavedGifs(accountId)
        .then((gifs) => {
          const list = gifs || []
          if (list.length > 0) savedGifsCache.set(accountId, list)
          setSavedGifs(list)
        })
        .catch(() => {})
        .finally(() => setLoadingGifs(false))
    } else {
      setLoadingGifs(false)
    }
  }, [isOpen, accountId, activeTab, savedGifs.length])

  if (!isOpen) return null

  // Active sticker set details
  const activeStickerSet = stickerSets.find((s) => s.id === activeStickerSetId)
  const currentStickers = activeStickerSetId && activeStickerSetId !== 'recent'
    ? cachedStickerSetDetails[activeStickerSetId]?.stickers || []
    : []

  return (
    <motion.div
      ref={drawerRef}
      initial={{ opacity: 0, scale: 0.94, y: 16 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.94, y: 16 }}
      transition={{ type: 'spring', damping: 25, stiffness: 380 }}
      className="absolute bottom-16 left-4 z-40 w-80 sm:w-[420px] h-[min(480px,calc(100%-5.5rem))] max-h-[calc(100%-5.5rem)] rounded-2xl bg-dark-900/95 border border-white/10 shadow-2xl backdrop-blur-xl flex flex-col overflow-hidden select-none"
      onClick={(e) => e.stopPropagation()}
    >
      {/* Top Header with Telegram-style Navigation Tabs (Emoji | Stickers | GIFs) */}
      <div className="px-3 py-2 border-b border-white/5 flex items-center justify-between bg-dark-850/90 shrink-0">
        <div className="flex items-center gap-1 bg-dark-800 p-0.5 rounded-xl border border-white/5">
          <button
            type="button"
            onClick={() => setActiveTab('emoji')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              activeTab === 'emoji'
                ? 'bg-primary-600 text-white shadow-sm'
                : 'text-gray-400 hover:text-gray-200'
            }`}
          >
            <Smile className="w-3.5 h-3.5" />
            <span>Emoji</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('stickers')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              activeTab === 'stickers'
                ? 'bg-primary-600 text-white shadow-sm'
                : 'text-gray-400 hover:text-gray-200'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Stickers</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('gifs')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              activeTab === 'gifs'
                ? 'bg-primary-600 text-white shadow-sm'
                : 'text-gray-400 hover:text-gray-200'
            }`}
          >
            <Film className="w-3.5 h-3.5" />
            <span>GIFs</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close drawer"
          className="p-1.5 text-gray-400 hover:text-white rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
          title="Close drawer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* =========================================================
          TAB 1: EMOJI (Real Telegram Premium Custom Emojis + Standard)
          ========================================================= */}
      {activeTab === 'emoji' && (
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Search bar */}
          <div className="px-3 pt-2.5 pb-1.5">
            <div className="flex items-center gap-2 px-2.5 py-1.5 bg-dark-800 border border-white/5 rounded-xl focus-within:border-primary-500/50 transition-colors">
              <Search className="w-3.5 h-3.5 text-gray-400 shrink-0" />
              <input
                type="text"
                placeholder="Search emojis..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-transparent text-xs text-gray-100 placeholder-gray-500 focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="text-gray-400 hover:text-white"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>

          {/* Emoji Content Area */}
          <div ref={emojiScrollRef} className="flex-1 overflow-y-auto px-3 py-2 space-y-4 scrollbar-thin">
            {/* 1. Installed Custom Emoji Packs */}
            {customEmojiSets.length > 0 && !searchQuery && (
              <div className="space-y-4">
                {customEmojiSets.map((pack, idx) => (
                  <EmojiPackSection
                    key={pack.id}
                    accountId={accountId}
                    pack={pack}
                    details={cachedEmojiSetDetails[pack.id]}
                    index={idx}
                    scrollRootRef={emojiScrollRef}
                    isLoading={Boolean(loadingEmojiPackIds[pack.id])}
                    hasFailed={Boolean(failedEmojiPackIds[pack.id])}
                    onEnsureLoaded={ensureEmojiPackLoaded}
                    onPickEmoji={handlePickEmoji}
                  />
                ))}
              </div>
            )}

            {/* 2. Recently Used Unicode Emojis */}
            {recentEmojis.length > 0 && !searchQuery && (
              <div id="emoji-pack-recent" className="scroll-mt-2">
                <div className="text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <Clock className="w-3 h-3 text-primary-400" />
                  <span>Recently Used</span>
                </div>
                <div className="grid grid-cols-8 gap-1">
                  {recentEmojis.map((emoji, idx) => (
                    <button
                      key={`recent-${idx}`}
                      type="button"
                      onClick={() => handlePickEmoji(emoji)}
                      className="w-9 h-9 flex items-center justify-center text-xl rounded-xl hover:bg-white/10 active:scale-90 transition-transform cursor-pointer"
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* 3. Categorized Standard Unicode Emojis */}
            <div id="emoji-pack-standard" className="space-y-4 scroll-mt-2">
              {EMOJI_CATEGORIES.map((cat) => {
                const filtered = searchQuery
                  ? cat.emojis.filter((e) => e.includes(searchQuery))
                  : cat.emojis
                if (filtered.length === 0) return null
                return (
                  <div key={cat.id}>
                    <div className="text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                      <span>{cat.icon}</span>
                      <span>{cat.name}</span>
                      <span className="text-[10px] text-gray-500 font-normal">({filtered.length})</span>
                    </div>
                    <div className="grid grid-cols-8 gap-1">
                      {filtered.map((emoji, idx) => (
                        <button
                          key={`${cat.id}-${idx}`}
                          type="button"
                          onClick={() => handlePickEmoji(emoji)}
                          className="w-9 h-9 flex items-center justify-center text-xl rounded-xl hover:bg-white/10 active:scale-90 transition-transform cursor-pointer"
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          {/* Bottom Dock for Custom Emoji Packs (Matching Telegram Desktop) */}
          {customEmojiSets.length > 0 && (
            <div className="p-2 border-t border-white/5 bg-dark-950 flex items-center gap-1.5 overflow-x-auto scrollbar-none shrink-0">
              <button
                type="button"
                onClick={() => handleSelectPack('standard')}
                className={`h-9 w-9 rounded-xl transition-all flex items-center justify-center text-base cursor-pointer shrink-0 border ${
                  activeEmojiSetId === 'standard'
                    ? 'bg-primary-600/30 border-primary-500/50 scale-105'
                    : 'bg-white/5 border-transparent hover:bg-white/10'
                }`}
                title="Standard Emojis"
              >
                😀
              </button>

              {customEmojiSets.map((pack) => (
                <PackCoverIcon
                  key={pack.id}
                  accountId={accountId}
                  set={pack}
                  cachedDetails={cachedEmojiSetDetails[pack.id]}
                  isSelected={activeEmojiSetId === pack.id}
                  onClick={() => handleSelectPack(pack.id)}
                  onDetailsLoaded={handlePackDetailsLoaded}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* =========================================================
          TAB 2: STICKERS (Recently Used + Real Installed Packs Dock)
          ========================================================= */}
      {activeTab === 'stickers' && (
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Active Pack Title & Info */}
          <div className="px-3.5 py-2 border-b border-white/5 flex items-center justify-between text-xs bg-dark-850/40 shrink-0">
            <div className="flex items-center gap-2">
              {activeStickerSetId === 'recent' ? (
                <>
                  <Clock className="w-3.5 h-3.5 text-accent-cyan" />
                  <span className="font-semibold text-white">Recently Used Stickers</span>
                </>
              ) : (
                <>
                  <Layers className="w-3.5 h-3.5 text-accent-cyan" />
                  <span className="font-semibold text-white truncate max-w-[200px]">
                    {activeStickerSet?.title || 'Sticker Packs'}
                  </span>
                  {activeStickerSet && (
                    <span className="text-[10px] text-gray-400">({activeStickerSet.count})</span>
                  )}
                </>
              )}
            </div>
            {loadingStickerSets && (
              <div className="flex items-center gap-1 text-[11px] text-gray-400">
                <RefreshCw className="w-3 h-3 animate-spin text-accent-cyan" />
                <span>Syncing...</span>
              </div>
            )}
          </div>

          {/* Stickers Grid */}
          <div className="flex-1 overflow-y-auto p-3 scrollbar-thin">
            {/* When Recently Used is selected */}
            {activeStickerSetId === 'recent' ? (
              <div className="space-y-4">
                {recentStickers.length > 0 ? (
                  <div>
                    <div className="text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                      <Clock className="w-3 h-3 text-accent-cyan" />
                      <span>Recent Stickers ({recentStickers.length})</span>
                    </div>
                    <div className="grid grid-cols-4 sm:grid-cols-5 gap-1.5 justify-items-center">
                      {recentStickers.map((stk) => (
                        <MediaItemThumbnail
                          key={stk.id}
                          accountId={accountId}
                          item={stk}
                          onClick={() => onSelectSticker(stk)}
                        />
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="py-16 text-center text-xs text-gray-500">
                    No recent stickers yet. Pick a sticker pack from below!
                  </div>
                )}
              </div>
            ) : loadingStickerDetails ? (
              <div className="py-16 flex flex-col items-center justify-center gap-2 text-gray-400">
                <RefreshCw className="w-6 h-6 animate-spin text-accent-cyan" />
                <span className="text-xs">Loading pack stickers...</span>
              </div>
            ) : currentStickers.length > 0 ? (
              <div className="grid grid-cols-4 sm:grid-cols-5 gap-1.5 justify-items-center">
                {currentStickers.map((stk) => (
                  <MediaItemThumbnail
                    key={stk.id}
                    accountId={accountId}
                    item={stk}
                    onClick={() => onSelectSticker(stk)}
                  />
                ))}
              </div>
            ) : (
              <div className="py-16 text-center text-xs text-gray-500">
                {loadingStickerSets ? 'Fetching sticker sets...' : 'No stickers in this pack.'}
              </div>
            )}
          </div>

          {/* Bottom Dock with Real Pack Covers (Matching Telegram Desktop) */}
          <div className="p-2 border-t border-white/5 bg-dark-950 flex items-center gap-1.5 overflow-x-auto scrollbar-none shrink-0">
            {/* Clock button for Recently Used */}
            <button
              type="button"
              onClick={() => setActiveStickerSetId('recent')}
              className={`h-9 w-9 rounded-xl transition-all flex items-center justify-center cursor-pointer shrink-0 border ${
                activeStickerSetId === 'recent'
                  ? 'bg-accent-cyan/20 border-accent-cyan/60 text-accent-cyan shadow-sm shadow-accent-cyan/20 scale-105'
                  : 'bg-white/5 border-transparent text-gray-400 hover:text-white hover:bg-white/10'
              }`}
              title="Recently Used"
            >
              <Clock className="w-4 h-4" />
            </button>

            {/* Pack Covers */}
            {stickerSets.map((set) => (
              <PackCoverIcon
                key={set.id}
                accountId={accountId}
                set={set}
                cachedDetails={cachedStickerSetDetails[set.id]}
                isSelected={activeStickerSetId === set.id}
                onClick={() => setActiveStickerSetId(set.id)}
                onDetailsLoaded={handlePackDetailsLoaded}
              />
            ))}
          </div>
        </div>
      )}

      {/* =========================================================
          TAB 3: GIFS (Telegram MTProto Saved GIFs)
          ========================================================= */}
      {activeTab === 'gifs' && (
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* GIFs Header */}
          <div className="px-3.5 py-2 border-b border-white/5 flex items-center justify-between text-xs bg-dark-850/40 shrink-0">
            <div className="flex items-center gap-2">
              <Film className="w-3.5 h-3.5 text-primary-400" />
              <span className="font-semibold text-white">Saved GIFs</span>
              {savedGifs.length > 0 && (
                <span className="text-[10px] text-gray-400">({savedGifs.length})</span>
              )}
            </div>
            {loadingGifs && (
              <div className="flex items-center gap-1 text-[11px] text-gray-400">
                <RefreshCw className="w-3 h-3 animate-spin text-primary-400" />
                <span>Loading saved GIFs...</span>
              </div>
            )}
          </div>

          {/* Saved GIFs Grid */}
          <div className="flex-1 overflow-y-auto p-3 scrollbar-thin">
            {loadingGifs && savedGifs.length === 0 ? (
              <div className="py-20 flex flex-col items-center justify-center gap-2 text-gray-400">
                <RefreshCw className="w-6 h-6 animate-spin text-primary-400" />
                <span className="text-xs">Fetching your saved GIFs from Telegram...</span>
              </div>
            ) : savedGifs.length > 0 ? (
              <div className="grid grid-cols-2 gap-2">
                {savedGifs.map((gif) => (
                  <GifItemCard
                    key={gif.id}
                    accountId={accountId}
                    item={gif}
                    onClick={() => {
                      if (onSelectGif) {
                        onSelectGif(gif)
                      }
                    }}
                  />
                ))}
              </div>
            ) : (
              <div className="py-20 flex flex-col items-center justify-center gap-3 text-gray-400 text-xs text-center px-4">
                <Flame className="w-8 h-8 text-primary-400/50" />
                <div>
                  <p className="font-semibold text-gray-300">No Saved GIFs Found</p>
                  <p className="text-[11px] text-gray-500 mt-1 max-w-[240px]">
                    Right-click any animated GIF in Telegram and select "Save to GIFs" to see it here.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </motion.div>
  )
}
