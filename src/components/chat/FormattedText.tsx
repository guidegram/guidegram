import React from 'react'
import { MessageEntityItem } from '../../types/telegram'
import { useI18n } from '../../i18n'
import { copyTextToClipboard } from '../../utils/clipboard'
import { detectTextDirection, isRTL } from '../../utils/textUtils'
import {
  detectCodeLanguage,
  highlightCodeTokens,
  renderMathToHtml,
} from '../../utils/richMessage/inlineMarkdown'
import type { HighlightTokenKind } from '../../wasm'
import { InteractiveSpoiler } from './InteractiveSpoiler'
import { TelegramBlockquote } from './TelegramBlockquote'
import { highlightSearchQuery, renderEntityInlineRange } from './formattedTextEntities'

const TOKEN_REGEX =
  /(```[\s\S]*?```|\$\$[\s\S]+?\$\$|`[^`\n\\]*(?:\\.[^`\n\\]*)*`|\*\*[^*\n]+?\*\*|__[^_\n]+?__|~~[^~\n]+?~~|\|\|[^|\n]+?\|\||\[[^\]]+\]\((?:https?:\/\/|tg:\/\/)[^\s)]+\)|(?<![A-Za-z0-9_])_[^_\n]+?_(?![A-Za-z0-9_])|\$(?!\s)(?:[^$\n\\]|\\.)+?(?<!\s)\$|https?:\/\/[^\s]+|tg:\/\/[^\s]+|\bt\.me\/[a-zA-Z0-9_]+(?:\/[0-9]+)?|@[a-zA-Z0-9_]{3,32}|#[a-zA-Z0-9_\u0600-\u06FF]+|(?:^|\s)\/[A-Za-z][A-Za-z0-9_]{0,31}(?:@[A-Za-z0-9_]+)?)/g

const HIGHLIGHT_CLASS_MAP: Record<HighlightTokenKind, string> = {
  keyword: 'text-purple-300 font-semibold',
  string: 'text-emerald-300',
  comment: 'text-gray-500 italic',
  number: 'text-amber-300',
  type: 'text-sky-300',
  function: 'text-cyan-300',
  operator: 'text-pink-300',
  punctuation: 'text-gray-400',
  attribute: 'text-orange-300',
  tag: 'text-rose-300',
  constant: 'text-amber-200 font-medium',
}

function isLikelyInlineMath(inner: string): boolean {
  if (!inner) return false
  // Avoid matching plain currency amounts like "$5 and $10" or "$19.99"
  if (/^\d+(?:[.,]\d+)?(?:\s|$)/.test(inner)) return false
  if (inner.length === 1) return /[A-Za-zα-ωΑ-Ω]/.test(inner)
  return /[\\^_{}=+\-*/<>()\[\]A-Za-z]/.test(inner)
}

function renderHighlightedCode(code: string, language?: string): React.ReactNode {
  const tokens = highlightCodeTokens(code, language)
  if (!tokens.length) return code

  const nodes: React.ReactNode[] = []
  let cursor = 0
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i]
    if (tok.start < cursor || tok.start >= code.length) continue
    if (tok.start > cursor) {
      nodes.push(code.slice(cursor, tok.start))
    }
    const end = Math.min(code.length, tok.start + tok.length)
    nodes.push(
      <span key={`hl-${i}-${tok.start}`} className={HIGHLIGHT_CLASS_MAP[tok.kind] || 'text-accent-cyan'}>
        {code.slice(tok.start, end)}
      </span>
    )
    cursor = end
  }
  if (cursor < code.length) {
    nodes.push(code.slice(cursor))
  }
  return nodes
}

const HighlightedPreBlock: React.FC<{
  code: string
  language?: string
  onCopy: (rawText: string, e: React.MouseEvent) => void
}> = ({ code, language, onCopy }) => {
  const resolvedLang = detectCodeLanguage(code, language)

  if (resolvedLang === 'math' || resolvedLang === 'latex' || resolvedLang === 'tex') {
    const mathHtml = renderMathToHtml(code, true)
    if (mathHtml) {
      return (
        <div
          dir="ltr"
          onClick={(e) => onCopy(code, e)}
          title="Click to copy LaTeX"
          className="my-1.5 px-3 py-2.5 rounded-xl bg-black/45 hover:bg-black/60 text-white border border-white/10 overflow-x-auto text-center cursor-pointer select-text transition-colors"
          dangerouslySetInnerHTML={{ __html: mathHtml }}
        />
      )
    }
  }

  return (
    <div className="my-1.5 rounded-xl overflow-hidden bg-black/55 border border-white/10 transition-colors" dir="ltr">
      {resolvedLang && resolvedLang !== 'code' && (
        <div className="px-3 py-1 bg-white/[0.04] border-b border-white/10 text-[10px] font-mono uppercase tracking-wider text-accent-cyan/80 select-none flex items-center justify-between">
          <span>{resolvedLang}</span>
          <span className="text-gray-500">click to copy</span>
        </div>
      )}
      <pre
        onClick={(e) => onCopy(code, e)}
        title="Click to copy"
        className="p-3 hover:bg-black/25 text-gray-100 font-mono text-xs overflow-x-auto cursor-pointer select-text leading-relaxed"
      >
        <code>{renderHighlightedCode(code, resolvedLang)}</code>
      </pre>
    </div>
  )
}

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
            <HighlightedPreBlock
              key={`top-pre-${bStart}-${bEnd}`}
              code={preContent}
              language={bEnt.language}
              onCopy={(raw, e) => void handleCopyMono(raw, e)}
            />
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

  const renderInlineTokens = (str: string, keyPrefix: string, depth = 0): React.ReactNode => {
    if (depth > 8) return highlightSearchQuery(str, searchQuery, keyPrefix)
    return str.split(TOKEN_REGEX).map((part, index) => {
      if (!part) return null
      const partKey = `${keyPrefix}-${index}`
      if (part.startsWith('```') && part.endsWith('```') && part.length >= 6) {
        const inner = part.slice(3, -3)
        const firstNl = inner.indexOf('\n')
        let hintedLang: string | undefined
        let content = inner
        if (firstNl !== -1) {
          const firstLine = inner.slice(0, firstNl).trim()
          if (firstLine && /^[A-Za-z0-9_+-]{1,24}$/.test(firstLine)) {
            hintedLang = firstLine
            content = inner.slice(firstNl + 1)
          } else if (firstLine === '') {
            content = inner.slice(firstNl + 1)
          }
        }
        return (
          <HighlightedPreBlock
            key={partKey}
            code={content}
            language={hintedLang}
            onCopy={(raw, e) => void handleCopyMono(raw, e)}
          />
        )
      }
      if (part.startsWith('$$') && part.endsWith('$$') && part.length > 4) {
        const tex = part.slice(2, -2)
        const mathHtml = renderMathToHtml(tex, true)
        if (mathHtml) {
          return (
            <div
              key={partKey}
              dir="ltr"
              onClick={(e) => void handleCopyMono(tex, e)}
              title="Click to copy LaTeX"
              className="my-1.5 px-3 py-2 rounded-xl bg-black/40 text-white border border-white/10 overflow-x-auto text-center cursor-pointer"
              dangerouslySetInnerHTML={{ __html: mathHtml }}
            />
          )
        }
      }
      if (part.startsWith('$') && part.endsWith('$') && part.length > 2) {
        const tex = part.slice(1, -1)
        if (isLikelyInlineMath(tex)) {
          const mathHtml = renderMathToHtml(tex, false)
          if (mathHtml) {
            return (
              <span
                key={partKey}
                dir="ltr"
                onClick={(e) => void handleCopyMono(tex, e)}
                title={tex}
                className="inline-block align-middle px-1 rounded bg-white/[0.06] text-white cursor-pointer"
                dangerouslySetInnerHTML={{ __html: mathHtml }}
              />
            )
          }
        }
      }
      if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
        const code = part.slice(1, -1)
        return <code key={partKey} onClick={(e) => void handleCopyMono(code, e)} title="Click to copy" className="px-1.5 py-0.5 rounded-md bg-black/40 text-accent-cyan font-mono text-[11px] border border-white/10 cursor-pointer" dir="ltr">{code}</code>
      }
      if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
        return <strong key={partKey} className="font-bold text-white">{renderInlineTokens(part.slice(2, -2), `${partKey}-b`, depth + 1)}</strong>
      }
      if (part.startsWith('__') && part.endsWith('__') && part.length > 4) {
        return <u key={partKey} className="underline text-gray-100">{renderInlineTokens(part.slice(2, -2), `${partKey}-u`, depth + 1)}</u>
      }
      if (part.startsWith('_') && part.endsWith('_') && part.length > 2 && !part.startsWith('__')) {
        return <em key={partKey} className="italic text-gray-200">{renderInlineTokens(part.slice(1, -1), `${partKey}-i`, depth + 1)}</em>
      }
      if (part.startsWith('~~') && part.endsWith('~~') && part.length > 4) {
        return <span key={partKey} className="line-through text-gray-400">{renderInlineTokens(part.slice(2, -2), `${partKey}-s`, depth + 1)}</span>
      }
      if (part.startsWith('||') && part.endsWith('||') && part.length > 4) {
        return <InteractiveSpoiler key={partKey} title="Click to reveal spoiler">{renderInlineTokens(part.slice(2, -2), `${partKey}-sp`, depth + 1)}</InteractiveSpoiler>
      }

      const mdLink = part.match(/^\[([^\]]+)\]\(((?:https?:\/\/|tg:\/\/)[^\s)]+)\)$/)
      if (mdLink) {
        return (
          <a key={partKey} href={mdLink[2]} data-url={mdLink[2]} onClick={(e) => { e.preventDefault(); e.stopPropagation(); onSafeOpenUrl(mdLink[2]) }} className="text-accent-cyan underline hover:text-cyan-300 font-medium cursor-pointer">
            {renderInlineTokens(mdLink[1], `${partKey}-lnk`, depth + 1)}
          </a>
        )
      }
      if (part.startsWith('#')) return <span key={partKey} onClick={(e) => { e.stopPropagation(); onSelectUserOrChat?.(part) }} className="text-accent-cyan font-semibold hover:underline cursor-pointer">{part}</span>

      const cmdLead = part.match(/^(\s*)(\/[A-Za-z][A-Za-z0-9_]{0,31}(?:@[A-Za-z0-9_]+)?)$/)
      if (cmdLead) {
        return (
          <React.Fragment key={partKey}>
            {cmdLead[1]}
            <button type="button" onClick={(e) => { e.stopPropagation(); onSendCommand(cmdLead[2]) }} className="text-accent-cyan font-medium hover:underline inline cursor-pointer">
              {cmdLead[2]}
            </button>
          </React.Fragment>
        )
      }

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
  }

  const groupedParagraphs: { isQuote: boolean; isExpandable: boolean; lines: string[] }[] = []
  for (const line of text.split('\n')) {
    const trimmed = line.trimStart()
    const isExpLine = trimmed.startsWith('**>')
    const isQuoteLine = isExpLine || trimmed.startsWith('>')
    const last = groupedParagraphs[groupedParagraphs.length - 1]
    if (!last || last.isQuote !== isQuoteLine || (isExpLine && last.isQuote)) {
      groupedParagraphs.push({ isQuote: isQuoteLine, isExpandable: isExpLine, lines: [line] })
    } else {
      last.lines.push(line)
    }
  }

  return (
    <div className="message-bubble-text space-y-1 select-text">
      {groupedParagraphs.map((grp, gIdx) => {
        if (grp.isQuote) {
          let body = grp.lines.map((l) => l.replace(/^\s*(?:\*\*)?>\s?/, '')).join('\n')
          if (grp.isExpandable && body.endsWith('||')) {
            body = body.slice(0, -2)
          }
          return (
            <TelegramBlockquote key={`gq-${gIdx}`} isRtl={isRTL(body)} isExpandable={grp.isExpandable}>
              {renderInlineTokens(body, `q-${gIdx}`)}
            </TelegramBlockquote>
          )
        }
        return grp.lines.map((para, pIdx) => {
          if (!para) return <div key={`p-${gIdx}-${pIdx}`} className="h-2" />
          const paraDir = detectTextDirection(para)
          return (
            <div key={`p-${gIdx}-${pIdx}`} dir={paraDir} className={`leading-relaxed break-words ${paraDir === 'rtl' ? 'text-right font-persian' : paraDir === 'ltr' ? 'text-left font-latin' : ''}`}>
              {renderInlineTokens(para, `p-${gIdx}-${pIdx}`)}
            </div>
          )
        })
      })}
    </div>
  )
})
