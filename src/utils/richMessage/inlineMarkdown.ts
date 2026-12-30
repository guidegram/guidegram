import { MessageEntityItem } from '../../types/telegramTypes'
import { isRTL } from '../textUtils'
import {
  wasmScanMarkdownEntities,
  wasmHighlightCode,
  wasmRenderMathHtml,
  MarkdownEntityKind,
  HighlightToken,
} from '../../wasm'
import { BlockEntityWrapper, EntitySegment } from './contracts'

export function formatBankCardNumber(cardNumber: string): string {
  if (!cardNumber) return ''
  const digits = cardNumber.replace(/\D/g, '')
  if (!digits) return cardNumber
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ').trim()
}

function isValidLuhn(digits: string): boolean {
  let sum = 0
  let alternate = false
  for (let i = digits.length - 1; i >= 0; i--) {
    let n = parseInt(digits.charAt(i), 10)
    if (alternate) {
      n *= 2
      if (n > 9) n = (n % 10) + 1
    }
    sum += n
    alternate = !alternate
  }
  return sum % 10 === 0
}

export function detectBankCardEntities(text: string): MessageEntityItem[] {
  if (!text) return []
  const cardRegex = /\b(?:\d[ -]*?){13,19}\b/g
  const entities: MessageEntityItem[] = []
  let match: RegExpExecArray | null

  while ((match = cardRegex.exec(text)) !== null) {
    const raw = match[0]
    const digitsOnly = raw.replace(/\D/g, '')
    if (digitsOnly.length >= 13 && digitsOnly.length <= 19 && isValidLuhn(digitsOnly)) {
      entities.push({
        type: 'bank_card',
        offset: match.index,
        length: raw.length,
      })
    }
  }

  return entities
}

export function detectCodeLanguage(code: string, hintedLang?: string): string {
  if (hintedLang && hintedLang.trim()) {
    return hintedLang.trim().toLowerCase()
  }
  if (!code) return 'code'

  const trimmed = code.trim()
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      JSON.parse(trimmed)
      return 'json'
    } catch {}
  }
  if (/^<(!DOCTYPE|html|xml|svg|div|span|p)/i.test(trimmed)) return 'html'
  if (/^(SELECT|INSERT|UPDATE|DELETE|CREATE|ALTER|DROP|WITH)\b/i.test(trimmed)) return 'sql'
  if (/\b(def|class|import\s+[\w.]+|from\s+[\w.]+\s+import)\b/.test(trimmed)) return 'python'
  if (/\b(interface|type\s+\w+\s*=|enum|as\s+const)\b/.test(trimmed)) return 'typescript'
  if (/\b(function|const|let|var|import\s+.*\s+from|export\s+(default\s+)?(function|class|const))\b/.test(trimmed)) {
    return 'javascript'
  }
  if (/\b(fn\s+main|let\s+mut|impl|pub\s+fn)\b/.test(trimmed)) return 'rust'
  if (/\b(package\s+main|func\s+\w+\()/i.test(trimmed)) return 'go'
  if (/\b(#include|std::|int\s+main\s*\()/.test(trimmed)) return 'cpp'
  if (/^(\$|#!\/|\b(sudo|curl|npm|pnpm|git|docker|cargo)\b)/.test(trimmed)) return 'bash'
  if (/^[.#@]?[a-zA-Z0-9_-]+\s*\{[^}]*:[^}]*;\s*\}/m.test(trimmed)) return 'css'

  return 'code'
}

const MARKDOWN_TO_ENTITY_TYPE: Record<MarkdownEntityKind, MessageEntityItem['type']> = {
  bold: 'bold',
  italic: 'italic',
  underline: 'underline',
  strike: 'strike',
  code: 'code',
  pre: 'pre',
  spoiler: 'spoiler',
  url: 'url',
  text_url: 'text_url',
  mention: 'mention',
  hashtag: 'hashtag',
  botcommand: 'bot_command',
  blockquote: 'blockquote',
  expandable_blockquote: 'expandable_blockquote',
}

/**
 * Scans raw text for nested markdown & Telegram tokens (`tmarkdown` parity) via the
 * Rust/WASM linear-memory tokenizer (>= 64 byte fast-path + JS fallback parity)
 * and maps spans to MessageEntityItem[].
 */
export function scanInlineMarkdownEntities(text: string): MessageEntityItem[] {
  if (!text) return []
  const tokens = wasmScanMarkdownEntities(text)
  return tokens.map((tok) => {
    const item: MessageEntityItem = {
      type: MARKDOWN_TO_ENTITY_TYPE[tok.kind],
      offset: tok.start,
      length: tok.length,
    }
    if (tok.kind === 'text_url' && tok.metaLength > 0) {
      item.url = text.slice(tok.metaStart, tok.metaStart + tok.metaLength)
    } else if (tok.kind === 'pre' && tok.metaLength > 0) {
      item.language = text.slice(tok.metaStart, tok.metaStart + tok.metaLength)
    }
    return item
  })
}

export function highlightCodeTokens(code: string, language = ''): HighlightToken[] {
  const resolvedLang = detectCodeLanguage(code, language)
  return wasmHighlightCode(code, resolvedLang)
}

export function renderMathToHtml(tex: string, displayMode = false): string {
  return wasmRenderMathHtml(tex, displayMode)
}

export function buildEntitySegments(
  text: string,
  entities?: MessageEntityItem[],
  startRange = 0,
  endRange?: number
): EntitySegment[] {
  if (!text) return []
  const textLen = text.length
  const effectiveEnd = typeof endRange === 'number' ? Math.min(textLen, endRange) : textLen
  const effectiveStart = Math.max(0, Math.min(effectiveEnd, startRange))

  if (effectiveStart >= effectiveEnd) return []

  const allEntities = entities ? [...entities] : []

  const cardEntities = detectBankCardEntities(text)
  for (const ce of cardEntities) {
    const overlaps = allEntities.some(
      (e) => Math.max(e.offset, ce.offset) < Math.min(e.offset + e.length, ce.offset + ce.length)
    )
    if (!overlaps) {
      allEntities.push(ce)
    }
  }

  const relevantEntities = allEntities.filter(
    (e) =>
      typeof e.offset === 'number' &&
      typeof e.length === 'number' &&
      e.length > 0 &&
      e.offset < effectiveEnd &&
      e.offset + e.length > effectiveStart
  )

  const points = new Set<number>([effectiveStart, effectiveEnd])
  for (const ent of relevantEntities) {
    const eStart = Math.max(effectiveStart, Math.min(effectiveEnd, ent.offset))
    const eEnd = Math.max(effectiveStart, Math.min(effectiveEnd, ent.offset + ent.length))
    if (eStart > effectiveStart && eStart < effectiveEnd) points.add(eStart)
    if (eEnd > effectiveStart && eEnd < effectiveEnd) points.add(eEnd)
  }

  const sortedPoints = Array.from(points).sort((a, b) => a - b)
  const segments: EntitySegment[] = []

  for (let i = 0; i < sortedPoints.length - 1; i++) {
    const pStart = sortedPoints[i]
    const pEnd = sortedPoints[i + 1]
    if (pStart >= pEnd) continue

    const subText = text.slice(pStart, pEnd)
    const activeEnts = relevantEntities.filter(
      (e) => e.offset <= pStart && e.offset + e.length >= pEnd
    )

    segments.push({
      text: subText,
      start: pStart,
      end: pEnd,
      entities: activeEnts,
      isRtl: isRTL(subText),
    })
  }

  return segments
}

export function partitionEntities(
  text: string,
  entities?: MessageEntityItem[]
): {
  blockWrappers: BlockEntityWrapper[]
  inlineEntities: MessageEntityItem[]
} {
  if (!entities || entities.length === 0) {
    return { blockWrappers: [], inlineEntities: [] }
  }

  const blockEntities = entities
    .filter(
      (e) =>
        typeof e.offset === 'number' &&
        typeof e.length === 'number' &&
        (e.type === 'blockquote' || e.type === 'expandable_blockquote' || e.type === 'pre')
    )
    .sort((a, b) => a.offset - b.offset)

  const inlineEntities = entities.filter(
    (e) => e.type !== 'blockquote' && e.type !== 'expandable_blockquote' && e.type !== 'pre'
  )

  const blockWrappers: BlockEntityWrapper[] = blockEntities.map((bEnt) => {
    const bStart = Math.max(0, Math.min(text.length, bEnt.offset))
    const bEnd = Math.max(0, Math.min(text.length, bEnt.offset + bEnt.length))
    const raw = text.slice(bStart, bEnd)
    const segments = buildEntitySegments(text, inlineEntities, bStart, bEnd)

    return {
      type: bEnt.type as 'blockquote' | 'expandable_blockquote' | 'pre',
      offset: bStart,
      length: bEnd - bStart,
      language: bEnt.language,
      collapsed: (bEnt as any).collapsed || bEnt.type === 'expandable_blockquote',
      content: segments,
      rawText: raw,
    }
  })

  return { blockWrappers, inlineEntities }
}
