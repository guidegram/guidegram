import React from 'react'
import { MessageEntityItem } from '../../types/telegram'
import { useI18n } from '../../i18n'
import { copyTextToClipboard } from '../../utils/clipboard'
import { detectTextDirection, isRTL } from '../../utils/textUtils'
import { InteractiveSpoiler } from './InteractiveSpoiler'
import { TelegramBlockquote } from './TelegramBlockquote'
import { highlightSearchQuery, renderEntityInlineRange } from './formattedTextEntities'

const TOKEN_REGEX =
  /(```[\s\S]*?```|`[^`\n]+`|\*\*[^*]+\*\*|__[^_]+__|~~[^~]+~~|\|\|[^|]+\|\||\[[^\]]+\]\(https?:\/\/[^\s)]+\)|https?:\/\/[^\s]+|tg:\/\/[^\s]+|\bt\.me\/[a-zA-Z0-9_]+(?:\/[0-9]+)?|@[a-zA-Z0-9_]{3,32}|#[a-zA-Z0-9_\u0600-\u06FF]+)/g

interface FormattedTextProps {
  text: string
  entities?: MessageEntityItem[]
  accountId: string
  searchQuery?: string
  onSafeOpenUrl: (url: string) => void
  onSelectUserOrChat?: (target: string) => void
  onSendCommand: (cmd: string) => void
  onShowToast: (msg: string) => void
}

export const FormattedText: React.FC<FormattedTextProps> = React.memo(({
  text,
  entities,
  accountId,
  searchQuery = '',
  onSafeOpenUrl,
  onSelectUserOrChat,
  onSendCommand,
  onShowToast,
}) => {
  const { t } = useI18n()
  if (!text) return null

  const handleCopyMono = async (rawText: string, e: React.MouseEvent) => {
    const selectedText = window.getSelection()?.toString()
    if (selectedText && selectedText.length > 0) return
    e.preventDefault()
    e.stopPropagation()
    const ok = await copyTextToClipboard(rawText)
    if (ok) onShowToast(t('common.copied') || 'Copied to clipboard')
  }

  if (entities && entities.length > 0) {
    const textIsRtl = isRTL(text)
    const rawBlocks = entities
      .filter((e) => typeof e.offset === 'number' && typeof e.length === 'number' && (e.type === 'blockquote' || e.type === 'expandable_blockquote' || e.type === 'pre'))
      .sort((a, b) => a.offset - b.offset)

    const blockEntities: typeof rawBlocks = []
    for (const ent of rawBlocks) {
      const prev = blockEntities[blockEntities.length - 1]
      if (prev && (prev.type === 'blockquote' || prev.type === 'expandable_blockquote') && (ent.type === 'blockquote' || ent.type === 'expandable_blockquote')) {
        const gap = text.slice(prev.offset + prev.length, ent.offset)
        if (!gap || gap.trim() === '') {
          prev.length = ent.offset + ent.length - prev.offset
          if (ent.type === 'expandable_blockquote') prev.type = 'expandable_blockquote'
          continue
        }
      }
      blockEntities.push({ ...ent })
    }

    const inlineEntities = entities.filter((e) => e.type !== 'blockquote' && e.type !== 'expandable_blockquote' && e.type !== 'pre')
    const ctx = { text, accountId, searchQuery, onSafeOpenUrl, onSelectUserOrChat, onSendCommand, onCopyMono: handleCopyMono }
    const topBlocks: React.ReactNode[] = []
    let cursor = 0

    for (const bEnt of blockEntities) {
      const bStart = Math.max(0, Math.min(text.length, bEnt.offset))
      const bEnd = Math.max(0, Math.min(text.length, bEnt.offset + bEnt.length))
      if (bStart < cursor) continue
      if (bStart > cursor) {
        topBlocks.push(<React.Fragment key={`top-norm-${cursor}-${bStart}`}>{renderEntityInlineRange(cursor, bStart, inlineEntities, `norm-${cursor}`, ctx)}</React.Fragment>)
      }
      if (bEnd > bStart) {
        if (bEnt.type === 'blockquote' || bEnt.type === 'expandable_blockquote') {
          topBlocks.push(
            <TelegramBlockquote key={`top-bq-${bStart}-${bEnd}`} isRtl={textIsRtl} isExpandable={bEnt.type === 'expandable_blockquote' || bEnt.length > 280}>
              {renderEntityInlineRange(bStart, bEnd, inlineEntities, `bq-${bStart}`, ctx)}
            </TelegramBlockquote>
          )
        } else {
          const preContent = text.slice(bStart, bEnd)
          topBlocks.push(
            <pre key={`top-pre-${bStart}-${bEnd}`} onClick={(e) => void handleCopyMono(preContent, e)} title="Click to copy" className="my-1.5 p-3 rounded-xl bg-black/50 hover:bg-black/65 text-accent-cyan font-mono text-xs overflow-x-auto border border-white/10 transition-colors cursor-pointer select-text" dir="ltr">
              <code>{preContent}</code>
            </pre>
          )
        }
      }
      cursor = bEnd
    }
    if (cursor < text.length) {
      topBlocks.push(<React.Fragment key={`top-norm-${cursor}-${text.length}`}>{renderEntityInlineRange(cursor, text.length, inlineEntities, `norm-${cursor}`, ctx)}</React.Fragment>)
    }

    return (
      <div dir={textIsRtl ? 'rtl' : 'ltr'} className={`message-bubble-text whitespace-pre-wrap leading-relaxed break-words select-text ${textIsRtl ? 'text-right font-persian' : 'text-left font-latin'}`}>
        {topBlocks}
      </div>
    )
  }

  const renderInlineTokens = (str: string, keyPrefix: string): React.ReactNode =>
    str.split(TOKEN_REGEX).map((part, index) => {
      if (!part) return null
      const partKey = `${keyPrefix}-${index}`
      if (part.startsWith('```') && part.endsWith('```')) {
        const content = part.slice(3, -3).replace(/^\n/, '')
        return <pre key={partKey} onClick={(e) => void handleCopyMono(content, e)} title="Click to copy" className="my-1.5 p-3 rounded-xl bg-black/50 text-accent-cyan font-mono text-xs overflow-x-auto border border-white/10 cursor-pointer select-text" dir="ltr"><code>{content}</code></pre>
      }
      if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
        const code = part.slice(1, -1)
        return <code key={partKey} onClick={(e) => void handleCopyMono(code, e)} title="Click to copy" className="px-1.5 py-0.5 rounded-md bg-black/40 text-accent-cyan font-mono text-[11px] border border-white/10 cursor-pointer" dir="ltr">{code}</code>
      }
      if (part.startsWith('**') && part.endsWith('**') && part.length > 4) return <strong key={partKey} className="font-bold text-white">{highlightSearchQuery(part.slice(2, -2), searchQuery, partKey)}</strong>
      if (part.startsWith('__') && part.endsWith('__') && part.length > 4) return <em key={partKey} className="italic text-gray-200">{highlightSearchQuery(part.slice(2, -2), searchQuery, partKey)}</em>
      if (part.startsWith('~~') && part.endsWith('~~') && part.length > 4) return <span key={partKey} className="line-through text-gray-400">{highlightSearchQuery(part.slice(2, -2), searchQuery, partKey)}</span>
      if (part.startsWith('||') && part.endsWith('||') && part.length > 4) return <InteractiveSpoiler key={partKey} title="Click to reveal spoiler">{renderInlineTokens(part.slice(2, -2), `${partKey}-sp`)}</InteractiveSpoiler>

      const mdLink = part.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/)
      if (mdLink) return <a key={partKey} href={mdLink[2]} data-url={mdLink[2]} onClick={(e) => { e.preventDefault(); e.stopPropagation(); onSafeOpenUrl(mdLink[2]) }} className="text-accent-cyan underline hover:text-cyan-300 font-medium cursor-pointer">{mdLink[1]}</a>
      if (part.startsWith('#')) return <span key={partKey} onClick={(e) => { e.stopPropagation(); onSelectUserOrChat?.(part) }} className="text-accent-cyan font-semibold hover:underline cursor-pointer">{part}</span>

      let cleanPart = part
      let trailing = ''
      if (/^(https?:\/\/|tg:\/\/)/.test(cleanPart)) {
        const m = cleanPart.match(/([.,!?;:)>\]]+)$/)
        if (m) { trailing = m[1]; cleanPart = cleanPart.slice(0, -trailing.length) }
      }
      if (cleanPart.startsWith('tg://')) {
        return <React.Fragment key={partKey}><button type="button" data-url={cleanPart} onClick={(e) => { e.stopPropagation(); onSafeOpenUrl(cleanPart) }} className="text-primary-300 font-mono hover:underline bg-white/5 px-1 rounded cursor-pointer">{cleanPart}</button>{trailing}</React.Fragment>
      }
      const tMeMatch = cleanPart.match(/^(?:https?:\/\/)?t\.me\/(c\/[0-9]+|[a-zA-Z0-9_]{3,32})(?:\/([0-9]+))?$/)
      if (tMeMatch) {
        const targetUrl = cleanPart.startsWith('http') ? cleanPart : `https://${cleanPart}`
        return <React.Fragment key={partKey}><button type="button" data-url={targetUrl} onClick={(e) => { e.stopPropagation(); onSafeOpenUrl(targetUrl) }} className="text-accent-cyan underline hover:text-cyan-300 font-medium cursor-pointer">{cleanPart}</button>{trailing}</React.Fragment>
      }
      if (cleanPart.startsWith('http://') || cleanPart.startsWith('https://')) {
        return <React.Fragment key={partKey}><a href={cleanPart} data-url={cleanPart} onClick={(e) => { e.preventDefault(); e.stopPropagation(); onSafeOpenUrl(cleanPart) }} className="text-accent-cyan underline hover:text-cyan-300 break-all cursor-pointer">{cleanPart}</a>{trailing}</React.Fragment>
      }
      if (cleanPart.startsWith('@')) {
        const username = cleanPart.slice(1)
        const targetUrl = `https://t.me/${username}`
        return <button key={partKey} type="button" data-url={targetUrl} onClick={(e) => { e.stopPropagation(); if (onSelectUserOrChat) onSelectUserOrChat(username); else onSafeOpenUrl(targetUrl) }} className="text-accent-cyan font-semibold hover:underline cursor-pointer">{cleanPart}</button>
      }
      return <span key={partKey}>{highlightSearchQuery(part, searchQuery, partKey)}</span>
    })

  const groupedParagraphs: { isQuote: boolean; lines: string[] }[] = []
  for (const line of text.split('\n')) {
    const isQuoteLine = line.trimStart().startsWith('>')
    const last = groupedParagraphs[groupedParagraphs.length - 1]
    if (!last || last.isQuote !== isQuoteLine) groupedParagraphs.push({ isQuote: isQuoteLine, lines: [line] })
    else last.lines.push(line)
  }

  return (
    <div className="message-bubble-text space-y-1 select-text">
      {groupedParagraphs.map((grp, gIdx) =>
        grp.isQuote ? (
          <TelegramBlockquote key={`gq-${gIdx}`} isRtl={isRTL(grp.lines.join('\n'))}>
            {renderInlineTokens(grp.lines.map((l) => l.replace(/^\s*>\s?/, '')).join('\n'), `q-${gIdx}`)}
          </TelegramBlockquote>
        ) : (
          grp.lines.map((para, pIdx) => {
            if (!para) return <div key={`p-${gIdx}-${pIdx}`} className="h-2" />
            const paraDir = detectTextDirection(para)
            return (
              <div key={`p-${gIdx}-${pIdx}`} dir={paraDir} className={`leading-relaxed break-words ${paraDir === 'rtl' ? 'text-right font-persian' : paraDir === 'ltr' ? 'text-left font-latin' : ''}`}>
                {renderInlineTokens(para, `p-${gIdx}-${pIdx}`)}
              </div>
            )
          })
        )
      )}
    </div>
  )
})
