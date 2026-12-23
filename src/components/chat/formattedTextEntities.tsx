import React from 'react'
import { MessageEntityItem } from '../../types/telegram'
import { InteractiveSpoiler } from './InteractiveSpoiler'
import { CustomEmojiView } from './CustomEmojiView'

export function highlightSearchQuery(val: string, query: string, keyBase: string): React.ReactNode {
  if (!query.trim() || !val) return val
  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const regex = new RegExp(`(${escaped})`, 'gi')
  const segments = val.split(regex)
  if (segments.length <= 1) return val
  return segments.map((seg, sIdx) =>
    seg.toLowerCase() === query.toLowerCase() ? (
      <mark key={`${keyBase}-hl-${sIdx}`} className="bg-amber-400/40 text-amber-100 rounded px-0.5 font-bold shadow-sm">
        {seg}
      </mark>
    ) : (
      seg
    )
  )
}

interface EntityInlineCtx {
  text: string
  accountId: string
  searchQuery: string
  onSafeOpenUrl: (url: string) => void
  onSelectUserOrChat?: (target: string) => void
  onSendCommand: (cmd: string) => void
  onCopyMono: (raw: string, e: React.MouseEvent) => void
}

function renderBasicInlineRange(
  startRange: number,
  endRange: number,
  inlineEnts: MessageEntityItem[],
  keyPrefix: string,
  ctx: EntityInlineCtx
): React.ReactNode[] {
  const { text, accountId, searchQuery, onSafeOpenUrl, onSelectUserOrChat, onSendCommand, onCopyMono } = ctx
  const points = new Set<number>([startRange, endRange])
  for (const ent of inlineEnts) {
    if (typeof ent.offset === 'number' && typeof ent.length === 'number') {
      const eStart = Math.max(startRange, Math.min(endRange, ent.offset))
      const eEnd = Math.max(startRange, Math.min(endRange, ent.offset + ent.length))
      if (eStart < endRange && eStart > startRange) points.add(eStart)
      if (eEnd < endRange && eEnd > startRange) points.add(eEnd)
    }
  }

  const sortedPoints = Array.from(points).sort((a, b) => a - b)
  const segments: React.ReactNode[] = []

  for (let i = 0; i < sortedPoints.length - 1; i++) {
    const start = sortedPoints[i]
    const end = sortedPoints[i + 1]
    if (start >= end) continue

    const subText = text.slice(start, end)
    const activeEnts = inlineEnts.filter((e) => e.offset <= start && e.offset + e.length >= end)
    let node: React.ReactNode = highlightSearchQuery(subText, searchQuery, `${keyPrefix}-${start}-${end}`)

    const customEmojiEnt = activeEnts.find((e) => e.type === 'custom_emoji' && e.documentId)
    if (customEmojiEnt) {
      node = <CustomEmojiView key={`ce-${start}`} accountId={accountId} documentId={customEmojiEnt.documentId!} fallback={subText} />
    } else {
      for (const ent of activeEnts) {
        const key = `${keyPrefix}-${ent.type}-${start}`
        if (ent.type === 'bold') node = <strong key={key} className="font-bold text-white">{node}</strong>
        else if (ent.type === 'italic') node = <em key={key} className="italic text-gray-200">{node}</em>
        else if (ent.type === 'underline') node = <u key={key} className="underline text-gray-200">{node}</u>
        else if (ent.type === 'strike') node = <span key={key} className="line-through text-gray-400">{node}</span>
        else if (ent.type === 'spoiler') node = <InteractiveSpoiler key={key} title="Click to reveal spoiler">{node}</InteractiveSpoiler>
        else if (ent.type === 'code') {
          const rawCode = text.slice(ent.offset, ent.offset + ent.length) || subText
          node = (
            <code
              key={key}
              onClick={(e) => onCopyMono(rawCode, e)}
              title="Click to copy"
              className="px-1.5 py-0.5 rounded-md bg-black/40 hover:bg-black/60 text-accent-cyan font-mono text-[11px] border border-white/10 hover:border-accent-cyan/40 transition-colors cursor-pointer"
              dir="ltr"
            >
              {node}
            </code>
          )
        } else if (ent.type === 'text_url' || ent.type === 'url') {
          const url = ent.url || subText
          node = (
            <a
              key={key}
              href={url}
              data-url={url}
              onClick={(e) => { e.preventDefault(); e.stopPropagation(); onSafeOpenUrl(url) }}
              className="text-accent-cyan underline hover:text-cyan-300 font-medium cursor-pointer"
              title={`Open ${url}`}
            >
              {node}
            </a>
          )
        } else if (ent.type === 'hashtag') {
          node = (
            <span
              key={key}
              onClick={(e) => { e.stopPropagation(); onSelectUserOrChat?.(subText) }}
              className="text-accent-cyan font-semibold hover:underline cursor-pointer"
              title={`Hashtag: ${subText}`}
            >
              {node}
            </span>
          )
        } else if (ent.type === 'mention') {
          const username = subText.replace(/^@/, '')
          const tMeUrl = `https://t.me/${username}`
          node = (
            <button
              key={key}
              type="button"
              data-url={tMeUrl}
              onClick={(e) => { e.stopPropagation(); if (onSelectUserOrChat) onSelectUserOrChat(username); else onSafeOpenUrl(tMeUrl) }}
              className="text-accent-cyan font-semibold hover:underline inline cursor-pointer"
              title={`Open @${username}`}
            >
              {node}
            </button>
          )
        } else if (ent.type === 'botcommand') {
          node = (
            <button
              key={key}
              type="button"
              onClick={(e) => { e.stopPropagation(); onSendCommand(subText) }}
              className="text-accent-cyan font-medium hover:underline inline cursor-pointer"
              title={`Run ${subText}`}
            >
              {node}
            </button>
          )
        } else if (ent.type === 'email') {
          node = <a key={key} href={`mailto:${subText}`} onClick={(e) => e.stopPropagation()} className="text-accent-cyan underline hover:text-cyan-300 cursor-pointer">{node}</a>
        } else if (ent.type === 'phone') {
          node = <a key={key} href={`tel:${subText}`} onClick={(e) => e.stopPropagation()} className="text-accent-cyan underline hover:text-cyan-300 cursor-pointer">{node}</a>
        } else if (ent.type === 'bank_card' || ent.type === 'bankcard') {
          node = <span key={key} className="font-mono text-amber-300 bg-amber-500/10 px-1 rounded" dir="ltr">{node}</span>
        } else if (ent.type === 'formatteddate') {
          const titleDate = ent.unixTime ? new Date(ent.unixTime * 1000).toLocaleString() : undefined
          node = <span key={key} title={titleDate} className="underline decoration-dotted decoration-accent-cyan/70 underline-offset-2">{node}</span>
        }
      }
    }
    segments.push(<React.Fragment key={`seg-${start}-${end}`}>{node}</React.Fragment>)
  }
  return segments
}

export function renderEntityInlineRange(
  startRange: number,
  endRange: number,
  inlineEnts: MessageEntityItem[],
  keyPrefix: string,
  ctx: EntityInlineCtx
): React.ReactNode[] {
  const spoilerEnts = inlineEnts
    .filter((e) => e.type === 'spoiler' && typeof e.offset === 'number' && typeof e.length === 'number' && e.offset < endRange && e.offset + e.length > startRange)
    .sort((a, b) => a.offset - b.offset)

  if (spoilerEnts.length === 0) return renderBasicInlineRange(startRange, endRange, inlineEnts, keyPrefix, ctx)

  const nonSpoilerEnts = inlineEnts.filter((e) => e.type !== 'spoiler')
  const result: React.ReactNode[] = []
  let cursor = startRange
  for (const sp of spoilerEnts) {
    const spStart = Math.max(startRange, Math.min(endRange, sp.offset))
    const spEnd = Math.max(startRange, Math.min(endRange, sp.offset + sp.length))
    if (spStart > cursor) result.push(...renderBasicInlineRange(cursor, spStart, nonSpoilerEnts, `${keyPrefix}-pre-${cursor}`, ctx))
    if (spEnd > spStart) {
      result.push(
        <InteractiveSpoiler key={`${keyPrefix}-spoiler-${spStart}-${spEnd}`}>
          {renderBasicInlineRange(spStart, spEnd, nonSpoilerEnts, `${keyPrefix}-sp-${spStart}`, ctx)}
        </InteractiveSpoiler>
      )
    }
    cursor = spEnd
  }
  if (cursor < endRange) result.push(...renderBasicInlineRange(cursor, endRange, nonSpoilerEnts, `${keyPrefix}-post-${cursor}`, ctx))
  return result
}
