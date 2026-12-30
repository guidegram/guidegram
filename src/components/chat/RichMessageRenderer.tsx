/**
 * Universal MTProto Layer 180+ RichMessage & Message Entity Renderer
 * Provides complete entity parity across all chat contexts (bots, DMs, groups, channels)
 * and renders all MTProto PageBlocks (headers, paragraphs, lists, tables, photos, videos, embeds, author-date).
 */

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react'
import {
  Copy,
  Check,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  CreditCard,
  Play,
  Pause,
  Volume2,
  VolumeX,
  Maximize2,
  Eye,
  EyeOff,
  Sparkles,
  Code as CodeIcon,
  FileText,
  CheckSquare,
  Square,
  User,
  Clock,
  X,
  Layers,
} from 'lucide-react'
import lottie from 'lottie-web'
import {
  MessageEntityItem,
  RichMessagePayload,
  CustomEmojiPayload,
  MessageItem,
  InlineButton,
} from '../../types/telegramTypes'
import { isRTL, detectTextDirection } from '../../utils/textUtils'
import { copyTextToClipboard } from '../../utils/clipboard'
import { safeOpenExternalUrl, normalizeExternalUrl } from '../../utils/telegramLink'
import { buildWidgetSrcDoc, WIDGET_SANDBOX_ATTR } from '../../utils/widgetSandbox'
import { renderMathToHtml } from '../../utils/richMessage/inlineMarkdown'
import { SpoilerNoiseOverlay } from '../effects/SpoilerNoiseOverlay'
import { FlagText } from '../common/FlagText'
import { RichButtonElement, RichTextNodesView } from './RichMessageNodes'
import { toPlatformMediaUrl } from '../../platform/transport'
import {
  parseRichMessage,
  buildEntitySegments,
  detectCodeLanguage,
  formatBankCardNumber,
  formatPublishDate,
  ParsedRichMessage,
  ParsedPageBlock,
  EntitySegment,
  HeaderBlock,
  ParagraphBlock,
  ListBlock,
  TableBlock,
  PhotoBlock,
  VideoBlock,
  EmbedBlock,
  AuthorDateBlock,
  BlockquoteBlock,
  PreBlock,
  DetailsBlock,
  ThinkingBlock,
  ButtonsBlock,
  DocumentBlock,
} from '../../utils/richMessageParser'

// ============================================================================
// 1. Universal Entity Subcomponents
// ============================================================================

/**
 * Interactive Spoiler Span
 * Renders obfuscated text with animated particle/blur veil.
 * Clicking toggles the reveal state with smooth transitions.
 */
export const SpoilerSpan: React.FC<{
  children: React.ReactNode
  className?: string
  initialRevealed?: boolean
}> = ({ children, className = '', initialRevealed = false }) => {
  const [revealed, setRevealed] = useState(initialRevealed)

  return (
    <SpoilerNoiseOverlay
      isRevealed={revealed}
      onClick={() => setRevealed((prev) => !prev)}
      className={`relative inline-block rounded-md px-1.5 py-0.5 transition-all duration-300 cursor-pointer select-none ${
        revealed ? 'bg-white/10 text-inherit backdrop-blur-none' : ''
      } ${className}`}
    >
      {children}
    </SpoilerNoiseOverlay>
  )
}

/**
 * Mathematical Expression Block (`tmath` parity)
 * Renders TeX/LaTeX formulas into sanitized MathML via Rust/WASM `renderMathToHtml`.
 */
export const RichBlockMathematicalExpression: React.FC<{
  source: string
  displayMode?: boolean
  className?: string
}> = ({ source, displayMode = true, className = '' }) => {
  const [copied, setCopied] = useState(false)
  const mathHtml = useMemo(() => renderMathToHtml(source, displayMode), [source, displayMode])

  const handleCopy = useCallback(
    async (e: React.MouseEvent) => {
      e.stopPropagation()
      const ok = await copyTextToClipboard(source)
      if (ok) {
        setCopied(true)
        setTimeout(() => setCopied(false), 1500)
      }
    },
    [source]
  )

  if (!mathHtml) {
    return (
      <code className="px-1.5 py-0.5 rounded bg-black/40 font-mono text-xs text-accent-cyan" dir="ltr">
        {source}
      </code>
    )
  }

  return displayMode ? (
    <div
      dir="ltr"
      onClick={(e) => void handleCopy(e)}
      title={copied ? 'Copied LaTeX!' : 'Click to copy LaTeX'}
      className={`my-2 px-3 py-2.5 rounded-xl bg-black/50 hover:bg-black/65 text-white border border-white/10 overflow-x-auto text-center cursor-pointer select-text transition-colors ${className}`}
      dangerouslySetInnerHTML={{ __html: mathHtml }}
    />
  ) : (
    <span
      dir="ltr"
      onClick={(e) => void handleCopy(e)}
      title={copied ? 'Copied LaTeX!' : source}
      className={`inline-block align-middle px-1 rounded bg-white/[0.06] text-white cursor-pointer ${className}`}
      dangerouslySetInnerHTML={{ __html: mathHtml }}
    />
  )
}

/**
 * Pre Code Block
 * Renders multi-line code with detected syntax badge and 1-click copy button.
 */
export const PreCodeBlock: React.FC<{
  code: string
  language?: string
  className?: string
}> = ({ code, language, className = '' }) => {
  const [copied, setCopied] = useState(false)
  const timerRef = useRef<NodeJS.Timeout | null>(null)

  const detectedLangLower = useMemo(() => {
    return detectCodeLanguage(code, language)
  }, [code, language])

  const detectedLang = detectedLangLower.toUpperCase()

  const handleCopy = useCallback(async (e: React.MouseEvent) => {
    e.stopPropagation()
    const ok = await copyTextToClipboard(code)
    if (ok) {
      setCopied(true)
      if (timerRef.current) clearTimeout(timerRef.current)
      timerRef.current = setTimeout(() => setCopied(false), 2000)
    }
  }, [code])

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [])

  if (detectedLangLower === 'math' || detectedLangLower === 'latex' || detectedLangLower === 'tex') {
    return <RichBlockMathematicalExpression source={code} displayMode={true} className={className} />
  }

  return (
    <div
      className={`my-2 rounded-xl overflow-hidden border border-white/15 bg-black/70 shadow-lg text-xs font-mono select-text transition-all ${className}`}
      dir="ltr"
    >
      {/* Header bar with syntax badge and copy button */}
      <div className="flex items-center justify-between px-3 py-1.5 bg-white/[0.06] border-b border-white/10 select-none text-[11px]">
        <div className="flex items-center gap-1.5 text-accent-cyan font-bold tracking-wider">
          <CodeIcon className="w-3.5 h-3.5" />
          <span>{detectedLang}</span>
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className={`flex items-center gap-1 px-2 py-0.5 rounded-md font-medium transition-all cursor-pointer ${
            copied
              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
              : 'hover:bg-white/10 text-gray-300 hover:text-white border border-transparent'
          }`}
          title="Copy full code snippet"
        >
          {copied ? (
            <>
              <Check className="w-3 h-3 text-emerald-400" />
              <span>Copied!</span>
            </>
          ) : (
            <>
              <Copy className="w-3 h-3" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>

      {/* Code contents */}
      <pre
        onClick={(e) => {
          const selectedText = window.getSelection()?.toString()
          if (selectedText && selectedText.length > 0) return
          void handleCopy(e)
        }}
        title="Click to copy"
        className="p-3 overflow-x-auto text-accent-cyan leading-relaxed font-mono select-text cursor-pointer"
      >
        <code>{code}</code>
      </pre>
    </div>
  )
}

const CopyableInlineCode: React.FC<{
  rawText: string
  children: React.ReactNode
}> = ({ rawText, children }) => {
  const [copied, setCopied] = useState(false)
  const timerRef = useRef<NodeJS.Timeout | null>(null)

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [])

  const handleClick = async (e: React.MouseEvent) => {
    const selectedText = window.getSelection()?.toString()
    if (selectedText && selectedText.length > 0) return
    e.preventDefault()
    e.stopPropagation()
    const ok = await copyTextToClipboard(rawText)
    if (ok) {
      setCopied(true)
      if (timerRef.current) clearTimeout(timerRef.current)
      timerRef.current = setTimeout(() => setCopied(false), 1500)
    }
  }

  return (
    <code
      onClick={(e) => void handleClick(e)}
      title={copied ? 'Copied!' : 'Click to copy'}
      className={`px-1.5 py-0.5 rounded-md font-mono text-[11px] border transition-colors cursor-pointer ${
        copied
          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
          : 'bg-black/40 hover:bg-black/60 text-accent-cyan border-white/10 hover:border-accent-cyan/40'
      }`}
      dir="ltr"
    >
      {children}
    </code>
  )
}

/**
 * Bank Card Pill
 * Formats credit/debit card numbers with 4-digit spacing and 1-click copy action.
 */
export const BankCardPill: React.FC<{
  rawCardNumber: string
  className?: string
}> = ({ rawCardNumber, className = '' }) => {
  const [copied, setCopied] = useState(false)
  const formatted = useMemo(() => formatBankCardNumber(rawCardNumber), [rawCardNumber])

  const handleCopy = useCallback(async (e: React.MouseEvent) => {
    e.stopPropagation()
    const digitsOnly = rawCardNumber.replace(/\D/g, '')
    const ok = await copyTextToClipboard(digitsOnly || rawCardNumber)
    if (ok) {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }, [rawCardNumber])

  return (
    <span
      onClick={handleCopy}
      title={`Click to copy card number: ${formatted}`}
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 my-0.5 rounded-lg border font-mono text-[11px] font-semibold transition-all cursor-pointer select-none active:scale-95 ${
        copied
          ? 'bg-emerald-950/40 border-emerald-500/50 text-emerald-300 shadow-[0_0_8px_rgba(16,185,129,0.3)]'
          : 'bg-amber-950/30 border-amber-500/30 text-amber-200 hover:bg-amber-900/40 hover:border-amber-400/50 shadow-sm'
      } ${className}`}
      dir="ltr"
    >
      <CreditCard className="w-3.5 h-3.5 text-amber-400 shrink-0" />
      <span>{formatted}</span>
      {copied ? (
        <Check className="w-3 h-3 text-emerald-400 shrink-0 ml-0.5" />
      ) : (
        <Copy className="w-3 h-3 text-amber-300/70 hover:text-amber-200 shrink-0 ml-0.5" />
      )}
    </span>
  )
}

/**
 * Collapsible / Expandable Blockquote
 * Elegant quote block with left accent bar and toggleable view for long texts.
 */
export const CollapsibleBlockquote: React.FC<{
  children: React.ReactNode
  caption?: string
  isRtl?: boolean
  initialCollapsed?: boolean
  className?: string
}> = ({ children, caption, isRtl = false, initialCollapsed = false, className = '' }) => {
  const [collapsed, setCollapsed] = useState(initialCollapsed)

  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      className={`my-2 py-1.5 px-3 bg-accent-cyan/10 text-gray-200 relative group/quote transition-all ${
        isRtl
          ? 'border-r-[3px] border-accent-cyan rounded-r-xs rounded-l-xl text-right font-persian'
          : 'border-l-[3px] border-accent-cyan rounded-l-xs rounded-r-xl text-left font-latin'
      } ${collapsed ? 'max-h-24 overflow-hidden' : ''} ${className}`}
    >
      <div className="text-xs leading-relaxed break-words whitespace-pre-wrap select-text">
        {children}
      </div>

      {caption && (
        <div className="mt-1 text-[11px] text-accent-cyan/80 font-medium italic border-t border-accent-cyan/20 pt-0.5">
          — {caption}
        </div>
      )}

      {initialCollapsed && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            setCollapsed((prev) => !prev)
          }}
          className={`mt-1.5 flex items-center gap-1 text-[11px] font-semibold text-accent-cyan hover:text-cyan-300 cursor-pointer select-none transition-colors ${
            isRtl ? 'mr-auto' : 'ml-auto'
          }`}
        >
          <span>{collapsed ? 'Show more' : 'Show less'}</span>
          {collapsed ? (
            <ChevronDown className="w-3.5 h-3.5" />
          ) : (
            <ChevronUp className="w-3.5 h-3.5" />
          )}
        </button>
      )}
    </div>
  )
}

/**
 * Animated Custom Emoji Renderer
 * Supports Lottie animations, WebM video, and static SVG/PNG icons.
 */
export const CustomEmojiRenderer: React.FC<{
  accountId?: string
  documentId: string
  fallback?: string
  className?: string
}> = ({
  accountId = '',
  documentId,
  fallback,
  className = 'inline-block w-[1.25em] h-[1.25em] align-[-0.2em] object-contain mx-0.5 select-none',
}) => {
  const [payload, setPayload] = useState<CustomEmojiPayload | null>(null)
  const [hasError, setHasError] = useState(false)
  const animContainerRef = useRef<HTMLSpanElement | null>(null)

  useEffect(() => {
    let active = true
    if (!documentId) return

    if (window.guidegram?.getCustomEmojiData) {
      window.guidegram
        .getCustomEmojiData(accountId, documentId)
        .then((res) => {
          if (active && res) setPayload(res)
        })
        .catch(() => {})
    } else if (window.guidegram?.getCustomEmojiUrl) {
      window.guidegram
        .getCustomEmojiUrl(accountId, documentId)
        .then((url) => {
          if (active && url) setPayload({ format: 'image', url })
        })
        .catch(() => {})
    }

    return () => {
      active = false
    }
  }, [accountId, documentId])

  useEffect(() => {
    if (payload?.format === 'lottie' && animContainerRef.current) {
      const data = payload.data
      if (
        !data ||
        typeof data !== 'object' ||
        !Array.isArray((data as { layers?: unknown }).layers) ||
        (data as { layers: unknown[] }).layers.length === 0
      ) {
        setHasError(true)
        return
      }
      const container = animContainerRef.current
      container.innerHTML = ''
      let cloned: unknown = data
      try {
        cloned = typeof structuredClone === 'function' ? structuredClone(data) : JSON.parse(JSON.stringify(data))
      } catch {
        cloned = data
      }
      try {
        const anim = lottie.loadAnimation({
          container,
          renderer: 'svg',
          loop: true,
          autoplay: true,
          animationData: cloned,
        })
        let observer: IntersectionObserver | null = null
        if (typeof IntersectionObserver !== 'undefined') {
          observer = new IntersectionObserver(
            (entries) => {
              if (entries[0]?.isIntersecting) anim.play()
              else anim.pause()
            },
            { threshold: 0.05 }
          )
          observer.observe(container)
        }
        return () => {
          observer?.disconnect()
          anim.destroy()
        }
      } catch (err) {
        setHasError(true)
        console.warn('[CustomEmoji] Lottie render error:', err)
      }
    }
  }, [payload])

  if (payload?.format === 'lottie' && !hasError) {
    return (
      <span
        ref={animContainerRef}
        className={className}
        title={fallback || 'Custom Emoji'}
      />
    )
  }

  if (payload?.format === 'video' && payload.url && !hasError) {
    return (
      <video
        src={payload.url}
        autoPlay
        loop
        muted
        playsInline
        className={className}
        onError={() => setHasError(true)}
      />
    )
  }

  if (payload?.url && !hasError) {
    return (
      <img
        src={payload.url}
        alt={fallback || 'emoji'}
        className={className}
        loading="lazy"
        draggable={false}
        onError={() => setHasError(true)}
      />
    )
  }

  return fallback ? <span className="inline-block">{fallback}</span> : null
}

// ============================================================================
// 2. FormattedTextRenderer Component
// ============================================================================

export interface FormattedTextProps {
  text: string
  entities?: MessageEntityItem[]
  accountId?: string
  isRtl?: boolean
  searchQuery?: string
  onSafeOpenUrl?: (url: string) => void
  onSelectUserOrChat?: (target: string) => void
  className?: string
}

/**
 * Universal Formatted Text Renderer
 * Applies complete entity hierarchy with full parity across all message formats.
 */
export const FormattedTextRenderer: React.FC<FormattedTextProps> = ({
  text,
  entities,
  accountId = '',
  isRtl,
  searchQuery = '',
  onSafeOpenUrl,
  onSelectUserOrChat,
  className = '',
}) => {
  if (!text) return null
  const textIsRtl = isRtl ?? isRTL(text)

  // Highlight active search query
  const highlightText = (val: string, keyPrefix: string): React.ReactNode => {
    if (!val) return val
    if (!searchQuery.trim()) return <FlagText text={val} />
    const escaped = searchQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const regex = new RegExp(`(${escaped})`, 'gi')
    const parts = val.split(regex)
    if (parts.length <= 1) return <FlagText text={val} />

    return parts.map((part, pIdx) =>
      part.toLowerCase() === searchQuery.toLowerCase() ? (
        <mark
          key={`${keyPrefix}-hl-${pIdx}`}
          className="bg-amber-400/40 text-amber-100 rounded px-0.5 font-bold shadow-sm"
        >
          <FlagText text={part} />
        </mark>
      ) : (
        <React.Fragment key={`${keyPrefix}-tx-${pIdx}`}>
          <FlagText text={part} />
        </React.Fragment>
      )
    )
  }

  // Handle URL opening safely
  const handleOpenUrl = (url: string, e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    const normalized = normalizeExternalUrl(url)
    if (onSafeOpenUrl) {
      onSafeOpenUrl(normalized)
    } else {
      safeOpenExternalUrl(normalized)
    }
  }

  // Render a range of inline segments
  const renderMathAwareText = (val: string, segKey: string): React.ReactNode => {
    if (!val || !val.includes('$')) {
      return highlightText(val, segKey)
    }
    const mathSplitRegex = /(\$\$[\s\S]+?\$\$|\$(?!\s)(?:[^$\n\\]|\\.)+?(?<!\s)\$)/g
    const parts = val.split(mathSplitRegex)
    if (parts.length <= 1) {
      return highlightText(val, segKey)
    }
    return parts.map((part, pIdx) => {
      if (!part) return null
      if (part.startsWith('$$') && part.endsWith('$$') && part.length > 4) {
        return (
          <RichBlockMathematicalExpression
            key={`${segKey}-mblk-${pIdx}`}
            source={part.slice(2, -2)}
            displayMode={true}
          />
        )
      }
      if (part.startsWith('$') && part.endsWith('$') && part.length > 2) {
        const inner = part.slice(1, -1)
        const looksLikeCurrency = /^\d+(?:[.,]\d+)?(?:\s|$)/.test(inner)
        const isMath =
          !looksLikeCurrency &&
          (inner.length === 1
            ? /[A-Za-zα-ωΑ-Ω]/.test(inner)
            : /[\\^_{}=+\-*/<>()\[\]A-Za-z]/.test(inner))
        if (isMath) {
          return (
            <RichBlockMathematicalExpression
              key={`${segKey}-minl-${pIdx}`}
              source={inner}
              displayMode={false}
            />
          )
        }
      }
      return (
        <React.Fragment key={`${segKey}-mtx-${pIdx}`}>
          {highlightText(part, `${segKey}-m-${pIdx}`)}
        </React.Fragment>
      )
    })
  }

  const renderSegments = (segments: EntitySegment[], keyPrefix: string): React.ReactNode[] => {
    return segments.map((seg, idx) => {
      const segKey = `${keyPrefix}-${seg.start}-${seg.end}-${idx}`
      const hasInlineEntities = seg.entities.length > 0
      let node: React.ReactNode = hasInlineEntities
        ? highlightText(seg.text, segKey)
        : renderMathAwareText(seg.text, segKey)

      // 0. Inline Math Entity
      const mathEnt = seg.entities.find((e) => e.type === 'math' || e.type === 'textMath')
      if (mathEnt) {
        return <RichBlockMathematicalExpression key={segKey} source={seg.text} displayMode={false} />
      }

      // 1. Custom Emoji
      const customEmojiEnt = seg.entities.find((e) => e.type === 'custom_emoji' && e.documentId)
      if (customEmojiEnt) {
        return (
          <CustomEmojiRenderer
            key={segKey}
            accountId={accountId}
            documentId={customEmojiEnt.documentId!}
            fallback={seg.text}
          />
        )
      }

      // 2. Bank Card Number
      const cardEnt = seg.entities.find((e) => e.type === 'bank_card')
      if (cardEnt) {
        return <BankCardPill key={segKey} rawCardNumber={seg.text} />
      }

      // 3. Inline Styling entities wrap node
      for (const ent of seg.entities) {
        const wrapKey = `${segKey}-${ent.type}`

        switch (ent.type) {
          case 'bold':
            node = <strong key={wrapKey} className="font-bold text-white">{node}</strong>
            break
          case 'italic':
            node = <em key={wrapKey} className="italic text-gray-200">{node}</em>
            break
          case 'underline':
            node = <u key={wrapKey} className="underline text-gray-200">{node}</u>
            break
          case 'strike':
            node = <del key={wrapKey} className="line-through text-gray-400">{node}</del>
            break
          case 'spoiler':
            node = <SpoilerSpan key={wrapKey}>{node}</SpoilerSpan>
            break
          case 'code':
            node = (
              <CopyableInlineCode key={wrapKey} rawText={seg.text}>
                {node}
              </CopyableInlineCode>
            )
            break
          case 'text_url':
          case 'url': {
            const rawUrl = ent.url || seg.text
            const url = normalizeExternalUrl(rawUrl)
            node = (
              <a
                key={wrapKey}
                href={url}
                data-url={url}
                onClick={(e) => handleOpenUrl(url, e)}
                className="text-accent-cyan underline hover:text-cyan-300 font-medium cursor-pointer inline-flex items-center gap-0.5"
                title={`Open ${url}`}
              >
                <span>{node}</span>
                <ExternalLink className="w-2.5 h-2.5 opacity-70" />
              </a>
            )
            break
          }
          case 'hashtag':
            node = (
              <span
                key={wrapKey}
                onClick={(e) => {
                  e.stopPropagation()
                  if (onSelectUserOrChat) onSelectUserOrChat(seg.text)
                }}
                className="text-accent-cyan font-semibold hover:underline cursor-pointer"
                title={`Filter by hashtag ${seg.text}`}
              >
                {node}
              </span>
            )
            break
          case 'mention': {
            const username = seg.text.replace(/^@/, '')
            const tMeUrl = `https://t.me/${username}`
            node = (
              <button
                key={wrapKey}
                type="button"
                data-url={tMeUrl}
                onClick={(e) => {
                  e.stopPropagation()
                  if (onSelectUserOrChat) onSelectUserOrChat(username)
                  else if (onSafeOpenUrl) onSafeOpenUrl(tMeUrl)
                  else safeOpenExternalUrl(tMeUrl)
                }}
                className="text-accent-cyan font-semibold hover:underline inline cursor-pointer text-left"
                title={`View profile @${username}`}
              >
                {node}
              </button>
            )
            break
          }
        }
      }

      return <React.Fragment key={segKey}>{node}</React.Fragment>
    })
  }

  // Parse block-level entities (pre, blockquote) vs regular flow
  const blockEntities = (entities || [])
    .filter(
      (e) =>
        typeof e.offset === 'number' &&
        typeof e.length === 'number' &&
        (e.type === 'blockquote' || e.type === 'expandable_blockquote' || e.type === 'pre')
    )
    .sort((a, b) => a.offset - b.offset)

  const inlineEntities = (entities || []).filter(
    (e) => e.type !== 'blockquote' && e.type !== 'expandable_blockquote' && e.type !== 'pre'
  )

  const topElements: React.ReactNode[] = []
  let cursor = 0

  for (let i = 0; i < blockEntities.length; i++) {
    const bEnt = blockEntities[i]
    const bStart = Math.max(0, Math.min(text.length, bEnt.offset))
    const bEnd = Math.max(0, Math.min(text.length, bEnt.offset + bEnt.length))
    if (bStart < cursor) continue

    // Normal text before this block
    if (bStart > cursor) {
      const preSegments = buildEntitySegments(text, inlineEntities, cursor, bStart)
      topElements.push(
        <React.Fragment key={`norm-${cursor}-${bStart}`}>
          {renderSegments(preSegments, `norm-${cursor}`)}
        </React.Fragment>
      )
    }

    if (bEnd > bStart) {
      if (bEnt.type === 'pre') {
        const codeText = text.slice(bStart, bEnd)
        topElements.push(
          <PreCodeBlock
            key={`pre-${bStart}-${bEnd}`}
            code={codeText}
            language={bEnt.language}
          />
        )
      } else if (bEnt.type === 'blockquote' || bEnt.type === 'expandable_blockquote') {
        const bqSegments = buildEntitySegments(text, inlineEntities, bStart, bEnd)
        const isExpandable = bEnt.type === 'expandable_blockquote' || bEnt.length > 250
        topElements.push(
          <CollapsibleBlockquote
            key={`bq-${bStart}-${bEnd}`}
            isRtl={textIsRtl}
            initialCollapsed={isExpandable}
          >
            {renderSegments(bqSegments, `bq-${bStart}`)}
          </CollapsibleBlockquote>
        )
      }
    }

    cursor = bEnd
  }

  // Trailing text
  if (cursor < text.length) {
    const postSegments = buildEntitySegments(text, inlineEntities, cursor, text.length)
    topElements.push(
      <React.Fragment key={`norm-${cursor}-${text.length}`}>
        {renderSegments(postSegments, `norm-${cursor}`)}
      </React.Fragment>
    )
  }

  return (
    <div
      dir={textIsRtl ? 'rtl' : 'ltr'}
      className={`message-bubble-text whitespace-pre-wrap leading-relaxed break-words select-text ${
        textIsRtl ? 'text-right font-persian' : 'text-left font-latin'
      } ${className}`}
    >
      {topElements}
    </div>
  )
}

// ============================================================================
// 3. PageBlock Subcomponents
// ============================================================================

const renderRichNodesHelper = (
  nodes: NonNullable<TableBlock['titleRichNodes']>,
  opts: {
    accountId?: string
    onSafeOpenUrl?: (url: string) => void
    onSelectUserOrChat?: (target: string) => void
    onButtonClick?: (btn: InlineButton) => void
  }
) => (
  <RichTextNodesView
    nodes={nodes}
    accountId={opts.accountId}
    onSafeOpenUrl={opts.onSafeOpenUrl}
    onSelectUserOrChat={opts.onSelectUserOrChat}
    onButtonClick={opts.onButtonClick}
    renderSpoiler={(children, key) => <SpoilerSpan key={key}>{children}</SpoilerSpan>}
    renderCode={(rawText, key) => (
      <CopyableInlineCode key={key} rawText={rawText}>
        {rawText}
      </CopyableInlineCode>
    )}
    renderBankCard={(rawCard, key) => <BankCardPill key={key} rawCardNumber={rawCard} />}
    renderCustomEmoji={(accId, docId, alt, key) => (
      <CustomEmojiRenderer key={key} accountId={accId} documentId={docId} fallback={alt} />
    )}
  />
)

export const PageBlockHeaderView: React.FC<{
  block: HeaderBlock
  accountId?: string
  isRtl?: boolean
  onSafeOpenUrl?: (url: string) => void
  onSelectUserOrChat?: (target: string) => void
  onButtonClick?: (btn: InlineButton) => void
}> = ({ block, accountId, isRtl, onSafeOpenUrl, onSelectUserOrChat, onButtonClick }) => {
  const isH1 = block.type === 'header' || block.level === 1
  const content = block.richNodes?.length
    ? renderRichNodesHelper(block.richNodes, { accountId, onSafeOpenUrl, onSelectUserOrChat, onButtonClick })
    : <FlagText text={block.text} />
  return isH1 ? (
    <h3
      dir={isRtl ? 'rtl' : 'ltr'}
      className="my-2.5 text-[15px] font-bold text-white tracking-tight border-b border-white/10 pb-2 flex items-center gap-1.5 flex-wrap"
    >
      {content}
    </h3>
  ) : (
    <h4
      dir={isRtl ? 'rtl' : 'ltr'}
      className="my-2 text-xs font-bold text-accent-cyan tracking-wide flex items-center gap-1.5 flex-wrap"
    >
      {content}
    </h4>
  )
}

export const PageBlockParagraphView: React.FC<{
  block: ParagraphBlock
  accountId?: string
  isRtl?: boolean
  onSafeOpenUrl?: (url: string) => void
  onSelectUserOrChat?: (target: string) => void
  onButtonClick?: (btn: InlineButton) => void
}> = ({ block, accountId, isRtl, onSafeOpenUrl, onSelectUserOrChat, onButtonClick }) => {
  if (block.richNodes?.length) {
    return (
      <div
        dir={isRtl ? 'rtl' : 'ltr'}
        className={`my-1 text-xs text-gray-200 leading-relaxed break-words select-text ${
          isRtl ? 'text-right font-persian' : 'text-left font-latin'
        }`}
      >
        {renderRichNodesHelper(block.richNodes, { accountId, onSafeOpenUrl, onSelectUserOrChat, onButtonClick })}
      </div>
    )
  }
  return (
    <div className="my-1 text-xs text-gray-200">
      <FormattedTextRenderer
        text={block.text}
        entities={block.entities}
        accountId={accountId}
        isRtl={isRtl}
        onSafeOpenUrl={onSafeOpenUrl}
        onSelectUserOrChat={onSelectUserOrChat}
      />
    </div>
  )
}

export const PageBlockListView: React.FC<{
  block: ListBlock
  isRtl?: boolean
}> = ({ block, isRtl }) => {
  if (block.ordered) {
    return (
      <ol
        dir={isRtl ? 'rtl' : 'ltr'}
        start={block.start || 1}
        reversed={block.reversed}
        className="list-decimal my-2 px-4 space-y-1 text-xs text-gray-200"
      >
        {block.items.map((item, idx) => (
          <li key={idx} className="leading-relaxed">
            <FlagText text={item.text} />
          </li>
        ))}
      </ol>
    )
  }

  // Checklist or unordered
  const hasCheckboxes = block.items.some((it) => it.checkbox)

  return (
    <ul
      dir={isRtl ? 'rtl' : 'ltr'}
      className={`my-2 space-y-1.5 text-xs text-gray-200 ${
        hasCheckboxes ? 'px-1 list-none' : 'px-4 list-disc'
      }`}
    >
      {block.items.map((item, idx) => (
        <li key={idx} className="leading-relaxed flex items-start gap-2">
          {item.checkbox ? (
            item.checked ? (
              <CheckSquare className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
            ) : (
              <Square className="w-3.5 h-3.5 text-gray-400 shrink-0 mt-0.5" />
            )
          ) : null}
          <span className={item.checked ? 'line-through text-gray-400' : ''}>
            <FlagText text={item.text} />
          </span>
        </li>
      ))}
    </ul>
  )
}

export const PageBlockTableView: React.FC<{
  block: TableBlock
  accountId?: string
  isRtl?: boolean
  onSafeOpenUrl?: (url: string) => void
  onSelectUserOrChat?: (target: string) => void
  onButtonClick?: (btn: InlineButton) => void
}> = ({ block, accountId, isRtl, onSafeOpenUrl, onSelectUserOrChat, onButtonClick }) => {
  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      className="my-2.5 overflow-x-auto rounded-2xl border border-white/[0.1] bg-gradient-to-b from-dark-900/90 to-dark-950/95 shadow-[0_8px_24px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.06)] backdrop-blur-md"
    >
      {block.title && (
        <div className="px-3.5 py-2 text-xs font-bold text-emerald-300 border-b border-emerald-400/20 bg-gradient-to-r from-emerald-500/15 via-teal-500/10 to-cyan-500/15 flex items-center justify-between gap-2">
          {block.titleRichNodes?.length
            ? renderRichNodesHelper(block.titleRichNodes, { accountId, onSafeOpenUrl, onSelectUserOrChat, onButtonClick })
            : <FlagText text={block.title} />}
        </div>
      )}
      <table
        className={`w-full border-collapse tabular-nums ${
          block.compact ? 'text-[11px]' : 'text-xs'
        }`}
      >
        <tbody>
          {block.rows.map((row, rIdx) => {
            const isFirst = rIdx === 0
            const rowIsHeader = isFirst && row.cells.some((c) => c.isHeader)

            return (
              <tr
                key={rIdx}
                className={`border-b border-white/[0.06] last:border-0 transition-colors ${
                  rowIsHeader
                    ? 'bg-gradient-to-r from-emerald-500/15 via-teal-500/10 to-cyan-500/15 border-b-emerald-400/20'
                    : block.striped && rIdx % 2 === 1
                    ? 'bg-white/[0.02] hover:bg-white/[0.04]'
                    : 'bg-transparent hover:bg-white/[0.03]'
                }`}
              >
                {row.cells.map((cell, cIdx) => {
                  const Tag = cell.isHeader || rowIsHeader ? 'th' : 'td'
                  const isSpanAction = !cell.isHeader && !rowIsHeader && (cell.colspan || 1) > 1
                  const hasButton = Boolean(cell.richNodes?.some((n) => n.type === 'button'))
                  const alignClass =
                    cell.align === 'center'
                      ? 'text-center'
                      : cell.align === 'right'
                      ? 'text-right'
                      : isRtl
                      ? 'text-right'
                      : 'text-left'

                  const valignClass =
                    cell.valign === 'bottom'
                      ? 'align-bottom'
                      : cell.valign === 'top' && !hasButton
                      ? 'align-top'
                      : 'align-middle'

                  return (
                    <Tag
                      key={cIdx}
                      colSpan={cell.colspan || 1}
                      rowSpan={cell.rowspan || 1}
                      className={`px-3.5 py-2.5 leading-relaxed ${
                        hasButton ? 'whitespace-nowrap' : ''
                      } ${
                        cell.isHeader || rowIsHeader
                          ? 'font-bold text-emerald-300 text-[11px] tracking-wide'
                          : isSpanAction
                          ? 'bg-sky-500/[0.07] text-sky-200 font-semibold'
                          : 'text-gray-200'
                      } ${alignClass} ${valignClass} border-r border-white/[0.06] last:border-r-0`}
                    >
                      {cell.richNodes?.length
                        ? renderRichNodesHelper(cell.richNodes, {
                            accountId,
                            onSafeOpenUrl,
                            onSelectUserOrChat,
                            onButtonClick,
                          })
                        : <FlagText text={cell.text} />}
                    </Tag>
                  )
                })}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

export const PageBlockPhotoView: React.FC<{
  block: PhotoBlock
  isRtl?: boolean
  onSafeOpenUrl?: (url: string) => void
}> = ({ block, isRtl, onSafeOpenUrl }) => {
  const [spoilerRevealed, setSpoilerRevealed] = useState(!block.spoiler)
  const [lightboxOpen, setLightboxOpen] = useState(false)
  const [imgError, setImgError] = useState(false)

  const photoSrc = block.url
    ? toPlatformMediaUrl(block.url)
    : block.photoId
    ? toPlatformMediaUrl(`telegram-photo://${block.photoId}`)
    : ''

  useEffect(() => {
    setImgError(false)
  }, [photoSrc])

  const captionDir = block.caption ? detectTextDirection(block.caption) : (isRtl ? 'rtl' : 'ltr')
  const captionIsRtl = captionDir === 'rtl' || (captionDir === 'auto' && Boolean(isRtl))

  return (
    <div className="my-2.5 rounded-xl overflow-hidden border border-white/10 bg-dark-900/50 shadow-md">
      <div className="relative group overflow-hidden flex items-center justify-center bg-black/40 min-h-[140px]">
        {photoSrc && !imgError ? (
          <img
            src={photoSrc}
            alt={block.caption || 'Photo'}
            loading="lazy"
            onError={() => setImgError(true)}
            className={`w-full max-h-[420px] object-contain transition-all duration-300 cursor-pointer ${
              !spoilerRevealed
                ? 'blur-[16px] scale-105 pointer-events-none'
                : 'blur-none scale-100'
            }`}
            onClick={() => spoilerRevealed && setLightboxOpen(true)}
          />
        ) : (
          <div className="p-6 text-center text-xs text-gray-400">
            <FileText className="w-7 h-7 mx-auto mb-1.5 opacity-50" />
            <span>{block.photoId ? `Photo unavailable (ID: ${block.photoId})` : 'Photo unavailable'}</span>
          </div>
        )}

        {/* Spoiler overlay button */}
        {!spoilerRevealed && (
          <button
            type="button"
            onClick={() => setSpoilerRevealed(true)}
            className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/40 text-white font-bold text-xs cursor-pointer select-none backdrop-blur-sm"
          >
            <Eye className="w-6 h-6 animate-pulse text-accent-cyan" />
            <span>Click to reveal photo</span>
          </button>
        )}
      </div>

      {/* Caption & Credit */}
      {(block.caption || block.credit) && (
        <div
          dir={captionIsRtl ? 'rtl' : 'ltr'}
          className={`p-2.5 bg-dark-850/80 border-t border-white/5 text-xs text-gray-300 flex items-center justify-between gap-2 ${
            captionIsRtl ? 'text-right font-persian' : 'text-left font-latin'
          }`}
        >
          <span className="leading-relaxed">{block.caption}</span>
          {block.credit && (
            <span className="text-[11px] text-gray-400 italic shrink-0">© {block.credit}</span>
          )}
        </div>
      )}

      {/* Lightbox Modal */}
      {lightboxOpen && photoSrc && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 animate-in fade-in"
          onClick={() => setLightboxOpen(false)}
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            className="absolute top-4 right-4 p-2 rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={photoSrc}
            alt={block.caption || 'Enlarged photo'}
            className="max-w-full max-h-full object-contain rounded-lg shadow-2xl"
          />
        </div>
      )}
    </div>
  )
}

export const PageBlockVideoView: React.FC<{
  block: VideoBlock
}> = ({ block }) => {
  const [spoilerRevealed, setSpoilerRevealed] = useState(!block.spoiler)
  const [isPlaying, setIsPlaying] = useState(Boolean(block.autoplay))
  const [isMuted, setIsMuted] = useState(true)
  const videoRef = useRef<HTMLVideoElement | null>(null)

  const videoSrc = block.url || (block.videoId ? `telegram-video://${block.videoId}` : '')

  const togglePlay = () => {
    if (!videoRef.current) return
    if (videoRef.current.paused) {
      videoRef.current.play()
      setIsPlaying(true)
    } else {
      videoRef.current.pause()
      setIsPlaying(false)
    }
  }

  return (
    <div className="my-2.5 rounded-xl overflow-hidden border border-white/10 bg-dark-900/50 shadow-md">
      <div className="relative group overflow-hidden flex items-center justify-center bg-black/50 min-h-[160px]">
        {videoSrc ? (
          <video
            ref={videoRef}
            src={videoSrc}
            autoPlay={block.autoplay}
            loop={block.loop}
            muted={isMuted}
            playsInline
            className={`w-full max-h-[420px] object-contain transition-all duration-300 ${
              !spoilerRevealed ? 'blur-[16px] pointer-events-none' : 'blur-none'
            }`}
            onClick={togglePlay}
          />
        ) : (
          <div className="p-8 text-center text-xs text-gray-400">
            <Play className="w-8 h-8 mx-auto mb-2 opacity-50" />
            <span>Video block (ID: {block.videoId})</span>
          </div>
        )}

        {/* Video controls */}
        {spoilerRevealed && videoSrc && (
          <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between px-3 py-1.5 rounded-xl bg-black/60 backdrop-blur-md opacity-0 group-hover:opacity-100 transition-opacity">
            <button
              type="button"
              onClick={togglePlay}
              className="text-white hover:text-accent-cyan cursor-pointer"
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setIsMuted(!isMuted)}
              className="text-white hover:text-accent-cyan cursor-pointer"
            >
              {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>
        )}

        {/* Spoiler veil */}
        {!spoilerRevealed && (
          <button
            type="button"
            onClick={() => setSpoilerRevealed(true)}
            className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/40 text-white font-bold text-xs cursor-pointer select-none backdrop-blur-sm"
          >
            <Eye className="w-6 h-6 animate-pulse text-accent-cyan" />
            <span>Click to reveal video</span>
          </button>
        )}
      </div>

      {(block.caption || block.credit) && (
        <div className="p-2.5 bg-dark-850/80 border-t border-white/5 text-xs text-gray-300 flex items-center justify-between">
          <span>{block.caption}</span>
          {block.credit && (
            <span className="text-[11px] text-gray-400 italic">© {block.credit}</span>
          )}
        </div>
      )}
    </div>
  )
}

export const PageBlockEmbedView: React.FC<{
  block: EmbedBlock
  onSafeOpenUrl?: (url: string) => void
}> = ({ block, onSafeOpenUrl }) => {
  return (
    <div className="my-2.5 rounded-xl overflow-hidden border border-white/10 bg-dark-900/60 shadow-md">
      {block.url ? (
        <div className="p-3 flex items-center justify-between bg-dark-850/80 border-b border-white/5">
          <div className="truncate text-xs font-semibold text-accent-cyan flex items-center gap-1.5">
            <ExternalLink className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{block.url}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              if (block.url) {
                if (onSafeOpenUrl) onSafeOpenUrl(block.url)
                else safeOpenExternalUrl(block.url)
              }
            }}
            className="px-2.5 py-1 rounded-lg bg-primary-600/30 hover:bg-primary-600/50 text-primary-300 text-[11px] font-bold transition-all cursor-pointer shrink-0"
          >
            Open Link
          </button>
        </div>
      ) : null}

      {/* Embed preview container */}
      <div className="relative aspect-video bg-black/40 flex items-center justify-center">
        {block.posterUrl ? (
          <img
            src={block.posterUrl}
            alt={block.caption || 'Embed Poster'}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="text-center text-xs text-gray-400 p-4">
            <Layers className="w-8 h-8 mx-auto mb-2 opacity-40 text-accent-cyan" />
            <span>Interactive Embed Content</span>
          </div>
        )}
      </div>

      {(block.caption || block.credit) && (
        <div className="p-2.5 bg-dark-850/80 border-t border-white/5 text-xs text-gray-300 flex items-center justify-between">
          <span>{block.caption}</span>
          {block.credit && (
            <span className="text-[11px] text-gray-400 italic">© {block.credit}</span>
          )}
        </div>
      )}
    </div>
  )
}

export const PageBlockAuthorDateView: React.FC<{
  block: AuthorDateBlock
  isRtl?: boolean
}> = ({ block, isRtl }) => {
  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      className="my-2 py-1.5 px-3 rounded-xl bg-white/[0.03] border border-white/5 flex items-center justify-between text-xs text-gray-400"
    >
      <div className="flex items-center gap-1.5 text-gray-200 font-semibold">
        <User className="w-3.5 h-3.5 text-accent-cyan" />
        <span>{block.author}</span>
      </div>
      {block.formattedDate && (
        <div className="flex items-center gap-1 text-[11px] text-gray-400">
          <Clock className="w-3 h-3 text-gray-500" />
          <span>{block.formattedDate}</span>
        </div>
      )}
    </div>
  )
}

export const PageBlockDetailsView: React.FC<{
  block: DetailsBlock
  accountId?: string
  isRtl?: boolean
  onSafeOpenUrl?: (url: string) => void
  onSelectUserOrChat?: (target: string) => void
  onButtonClick?: (btn: InlineButton) => void
}> = ({ block, accountId, isRtl, onSafeOpenUrl, onSelectUserOrChat, onButtonClick }) => {
  return (
    <details
      open={block.open}
      className="my-2 rounded-xl border border-white/10 bg-dark-900/40 p-2.5 group transition-all"
      dir={isRtl ? 'rtl' : 'ltr'}
    >
      <summary className="cursor-pointer text-xs font-semibold text-accent-cyan flex items-center justify-between select-none">
        <span>{block.title}</span>
        <ChevronDown className="w-3.5 h-3.5 group-open:rotate-180 transition-transform" />
      </summary>
      <div className="mt-2 pt-2 border-t border-white/10 space-y-2 text-xs text-gray-200">
        {block.blocks.map((sub, idx) => (
          <PageBlockRenderer
            key={idx}
            block={sub}
            accountId={accountId}
            isRtl={isRtl}
            onSafeOpenUrl={onSafeOpenUrl}
            onSelectUserOrChat={onSelectUserOrChat}
            onButtonClick={onButtonClick}
          />
        ))}
      </div>
    </details>
  )
}

export const PageBlockThinkingView: React.FC<{
  block: ThinkingBlock
  isRtl?: boolean
}> = ({ block, isRtl }) => {
  const [open, setOpen] = useState(!block.collapsed)

  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      className="my-2 rounded-xl border border-purple-500/20 bg-purple-950/20 p-2.5 transition-all text-xs"
    >
      <div
        onClick={() => setOpen(!open)}
        className="cursor-pointer font-semibold text-purple-300 flex items-center justify-between select-none"
      >
        <div className="flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-purple-400 animate-pulse" />
          <span>Thought Process</span>
          {block.durationSeconds ? (
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-purple-900/40 text-purple-300 font-mono">
              {block.durationSeconds}s
            </span>
          ) : null}
        </div>
        <ChevronDown
          className={`w-3.5 h-3.5 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </div>
      {open && (
        <div className="mt-2 pt-2 border-t border-purple-500/20 text-gray-300 leading-relaxed font-mono text-[11px] whitespace-pre-wrap select-text">
          {block.text}
        </div>
      )}
    </div>
  )
}

/**
 * Dispatcher for any PageBlock
 */
export const PageBlockRenderer: React.FC<{
  block: ParsedPageBlock
  accountId?: string
  isRtl?: boolean
  onSafeOpenUrl?: (url: string) => void
  onSelectUserOrChat?: (target: string) => void
  onButtonClick?: (btn: InlineButton) => void
}> = ({ block, accountId, isRtl, onSafeOpenUrl, onSelectUserOrChat, onButtonClick }) => {
  switch (block.type) {
    case 'header':
    case 'subheader':
      return (
        <PageBlockHeaderView
          block={block}
          accountId={accountId}
          isRtl={isRtl}
          onSafeOpenUrl={onSafeOpenUrl}
          onSelectUserOrChat={onSelectUserOrChat}
          onButtonClick={onButtonClick}
        />
      )
    case 'paragraph':
      return (
        <PageBlockParagraphView
          block={block}
          accountId={accountId}
          isRtl={isRtl}
          onSafeOpenUrl={onSafeOpenUrl}
          onSelectUserOrChat={onSelectUserOrChat}
          onButtonClick={onButtonClick}
        />
      )
    case 'list':
      return <PageBlockListView block={block} isRtl={isRtl} />
    case 'table':
      return (
        <PageBlockTableView
          block={block}
          accountId={accountId}
          isRtl={isRtl}
          onSafeOpenUrl={onSafeOpenUrl}
          onSelectUserOrChat={onSelectUserOrChat}
          onButtonClick={onButtonClick}
        />
      )
    case 'photo':
      return <PageBlockPhotoView block={block} isRtl={isRtl} onSafeOpenUrl={onSafeOpenUrl} />
    case 'video':
      return <PageBlockVideoView block={block} />
    case 'embed':
      return <PageBlockEmbedView block={block} onSafeOpenUrl={onSafeOpenUrl} />
    case 'author_date':
      return <PageBlockAuthorDateView block={block} isRtl={isRtl} />
    case 'blockquote':
      return (
        <CollapsibleBlockquote
          caption={block.caption}
          isRtl={isRtl}
          initialCollapsed={block.collapsed}
        >
          {block.richNodes?.length
            ? renderRichNodesHelper(block.richNodes, {
                accountId,
                onSafeOpenUrl,
                onSelectUserOrChat,
                onButtonClick,
              })
            : block.text}
        </CollapsibleBlockquote>
      )
    case 'pre':
      return <PreCodeBlock code={block.text} language={block.language} />
    case 'details':
      return (
        <PageBlockDetailsView
          block={block}
          accountId={accountId}
          isRtl={isRtl}
          onSafeOpenUrl={onSafeOpenUrl}
          onSelectUserOrChat={onSelectUserOrChat}
          onButtonClick={onButtonClick}
        />
      )
    case 'divider':
      return <hr className="my-2.5 h-px border-0 bg-gradient-to-r from-transparent via-white/15 to-transparent" />
    case 'thinking':
      return <PageBlockThinkingView block={block} isRtl={isRtl} />
    case 'buttons': {
      const btnBlock = block as ButtonsBlock
      const colCount = Math.min(Math.max(1, btnBlock.buttons.length), 4)
      return (
        <div
          className="grid gap-1.5 my-2 w-full"
          style={{ gridTemplateColumns: `repeat(${colCount}, minmax(0, 1fr))` }}
        >
          {btnBlock.buttons.map((btn, bIdx) => (
            <RichButtonElement
              key={bIdx}
              button={btn}
              onButtonClick={onButtonClick}
              onSafeOpenUrl={onSafeOpenUrl}
            />
          ))}
        </div>
      )
    }
    case 'document': {
      const docBlock = block as DocumentBlock
      return (
        <div className="my-1.5 flex items-center gap-2 rounded-xl bg-black/25 border border-white/10 px-3 py-2 text-xs text-gray-200">
          <FileText className="w-4 h-4 text-primary-400 shrink-0" />
          <span className="truncate">
            {docBlock.caption || (docBlock.documentId ? `Document #${docBlock.documentId}` : 'Document')}
          </span>
        </div>
      )
    }
    default: {
      const rawBlock = block as unknown as {
        type?: string
        _?: string
        source?: string
        text?: string
        displayMode?: boolean
      }
      const kind = rawBlock?._ || rawBlock?.type
      if (
        kind === 'math' ||
        kind === 'mathematical_expression' ||
        kind === 'RichBlockMathematicalExpression' ||
        kind === 'pageBlockMath'
      ) {
        const tex = String(rawBlock.source ?? rawBlock.text ?? '')
        if (!tex.trim()) return null
        return (
          <RichBlockMathematicalExpression
            source={tex}
            displayMode={rawBlock.displayMode !== false}
          />
        )
      }
      return null
    }
  }
}

// ============================================================================
// 4. Sandboxed HTML Widget Renderer (Bot API 10.4 / MTProto Widget Parity)
// ============================================================================

export const HtmlWidgetRenderer: React.FC<{
  accountId: string
  peerId?: string
  msgId?: number
  widgetId?: string | number
  html: string
  publicData?: string
  height?: number
}> = ({ accountId, peerId, msgId, widgetId, html, publicData, height = 220 }) => {
  const [liveData, setLiveData] = useState<string>(publicData || '')
  const [queryResult, setQueryResult] = useState<string | null>(null)
  const [sandboxNotice, setSandboxNotice] = useState<string | null>(null)
  const iframeRef = useRef<HTMLIFrameElement | null>(null)

  const sandboxed = useMemo(
    () => buildWidgetSrcDoc({ html, publicData: liveData }),
    [html, liveData]
  )

  useEffect(() => {
    setSandboxNotice(null)
    const onMsg = async (ev: MessageEvent) => {
      if (ev.source !== iframeRef.current?.contentWindow) return
      if (ev.data?.type === 'guidegram_widget_timeout') {
        setSandboxNotice(`Widget script timed out after ${ev.data.timeoutMs || 1500}ms`)
        return
      }
      if (ev.data?.type === 'guidegram_widget_error') {
        setSandboxNotice(String(ev.data.message || 'Widget runtime error'))
        return
      }
      if (ev.data?.type === 'guidegram_widget_query' && peerId && msgId) {
        try {
          const res = await (window as any).guidegram?.messagesGetBotWidgetQueryAnswerRaw?.(accountId, {
            peerId,
            msgId,
            data: String(ev.data.data || ''),
          })
          setQueryResult(typeof res === 'string' ? res : JSON.stringify(res))
        } catch (err: any) {
          setQueryResult(err?.message || 'Widget query error')
        }
      }
    }
    window.addEventListener('message', onMsg)
    return () => window.removeEventListener('message', onMsg)
  }, [accountId, peerId, msgId, html])

  const handleRefreshPublicData = async () => {
    if (!peerId || !msgId) return
    try {
      const res = await (window as any).guidegram?.messagesGetWidgetPublicDataRaw?.(accountId, { peerId, msgId })
      if (res?.data) setLiveData(String(res.data))
    } catch {
      // ignore
    }
  }

  return (
    <div className="my-2 rounded-xl border border-white/10 bg-black/25 overflow-hidden">
      <div className="flex items-center justify-between px-3 py-1.5 bg-white/5 text-[10px] text-gray-400">
        <span>HTML Widget {widgetId ? `#${widgetId}` : ''}</span>
        {peerId && msgId && (
          <button
            type="button"
            onClick={() => void handleRefreshPublicData()}
            className="text-cyan-400 hover:text-cyan-300 cursor-pointer"
          >
            Sync Data
          </button>
        )}
      </div>
      {sandboxed.ok ? (
        <iframe
          ref={iframeRef}
          title={`telegram-widget-${msgId || 'inline'}`}
          sandbox={WIDGET_SANDBOX_ATTR}
          srcDoc={sandboxed.srcDoc}
          style={{ width: '100%', height: `${Math.min(600, Math.max(80, height))}px`, border: 'none' }}
        />
      ) : (
        <div className="px-3 py-4 text-xs text-amber-300 bg-amber-950/30 border-t border-amber-500/20">
          Widget blocked by security sandbox: {sandboxed.reason || 'Unsafe payload'}
        </div>
      )}
      {sandboxNotice && (
        <div className="px-3 py-1 text-[10px] text-amber-300 bg-amber-950/30 border-t border-white/5 font-mono truncate">
          {sandboxNotice}
        </div>
      )}
      {queryResult && (
        <div className="px-3 py-1.5 text-[10px] text-cyan-300 bg-cyan-950/30 border-t border-white/5 font-mono truncate">
          {queryResult}
        </div>
      )}
    </div>
  )
}

// ============================================================================
// 5. Main RichMessageRenderer Component
// ============================================================================

export interface RichMessageRendererProps {
  message?: MessageItem
  rich?: RichMessagePayload | ParsedRichMessage
  text?: string
  entities?: MessageEntityItem[]
  accountId?: string
  isRtl?: boolean
  searchQuery?: string
  onSafeOpenUrl?: (url: string) => void
  onSelectUserOrChat?: (target: string) => void
  onButtonClick?: (btn: InlineButton) => void
  className?: string
}

export const RichMessageRenderer: React.FC<RichMessageRendererProps> = ({
  message,
  rich,
  text,
  entities,
  accountId,
  isRtl,
  searchQuery = '',
  onSafeOpenUrl,
  onSelectUserOrChat,
  onButtonClick,
  className = '',
}) => {
  const effectiveAccountId = accountId || message?.accountId || ''
  const effectiveEntities = entities || message?.entities
  const effectiveText = text ?? message?.text ?? ''
  const [translatedRich, setTranslatedRich] = useState<RichMessagePayload | ParsedRichMessage | null>(null)
  const [translatingRich, setTranslatingRich] = useState(false)
  const [translateError, setTranslateError] = useState<string | null>(null)

  // Parse rich message payload (preserving mathematical expression blocks if pageBlocks omits them)
  const parsedRich = useMemo(() => {
    const targetRich = translatedRich || rich || message?.richMessage
    if (!targetRich) return null
    const parsed = parseRichMessage(targetRich)
    const rawBlocks = (targetRich as { blocks?: unknown[] })?.blocks
    if (Array.isArray(rawBlocks)) {
      const hasMathBlock = rawBlocks.some((b: any) => {
        const kind = b?._ || b?.type
        return (
          kind === 'math' ||
          kind === 'mathematical_expression' ||
          kind === 'RichBlockMathematicalExpression' ||
          kind === 'pageBlockMath'
        )
      })
      if (hasMathBlock) {
        const mergedBlocks = rawBlocks
          .map((b: any) => {
            const kind = b?._ || b?.type
            if (
              kind === 'math' ||
              kind === 'mathematical_expression' ||
              kind === 'RichBlockMathematicalExpression' ||
              kind === 'pageBlockMath'
            ) {
              return {
                type: 'math',
                source: String(b.source ?? b.text ?? ''),
                displayMode: b.displayMode !== false,
              } as unknown as ParsedPageBlock
            }
            return parseRichMessage({ blocks: [b] }).blocks[0] ?? null
          })
          .filter(Boolean) as ParsedPageBlock[]
        return { ...parsed, blocks: mergedBlocks }
      }
    }
    return parsed
  }, [translatedRich, rich, message?.richMessage])

  const globalRtl = isRtl ?? parsedRich?.rtl ?? (effectiveText ? detectTextDirection(effectiveText) === 'rtl' : false)
  const rawWidget = message?.widget || (message as any)?.media?.widget

  // 1. If rich message with blocks is present, render blocks container
  if (parsedRich && parsedRich.blocks && parsedRich.blocks.length > 0) {
    return (
      <div dir={globalRtl ? 'rtl' : 'ltr'} className={`w-full my-1.5 space-y-2 ${className}`}>
        {parsedRich.blocks.map((block, idx) => (
          <PageBlockRenderer
            key={idx}
            block={block}
            accountId={effectiveAccountId}
            isRtl={globalRtl}
            onSafeOpenUrl={onSafeOpenUrl}
            onSelectUserOrChat={onSelectUserOrChat}
            onButtonClick={onButtonClick}
          />
        ))}
        {rawWidget?.html && (
          <HtmlWidgetRenderer
            accountId={effectiveAccountId}
            peerId={String(message?.chatId || '')}
            msgId={Number(message?.id || 0)}
            widgetId={rawWidget.widgetId ?? rawWidget.id}
            html={rawWidget.html}
            publicData={rawWidget.publicData}
            height={rawWidget.height}
          />
        )}
        {(window as any).guidegram?.translateRichMessageRaw && message?.chatId && message?.id ? (
          <div className="flex items-center gap-2 pt-0.5">
            <button
              type="button"
              disabled={translatingRich}
              onClick={async (e) => {
                e.stopPropagation()
                if (translatedRich) {
                  setTranslatedRich(null)
                  setTranslateError(null)
                  return
                }
                setTranslatingRich(true)
                setTranslateError(null)
                try {
                  const res = await (window as any).guidegram.translateRichMessageRaw(
                    effectiveAccountId,
                    {
                      peerId: String(message.chatId),
                      id: [Number(message.id)],
                      toLang: globalRtl ? 'en' : 'fa',
                    }
                  )
                  const candidate = Array.isArray(res?.result) ? res.result[0] : res
                  if (candidate && Array.isArray(candidate.blocks) && candidate.blocks.length > 0) {
                    setTranslatedRich(candidate)
                  } else {
                    setTranslateError('Translation unavailable')
                  }
                } catch {
                  setTranslateError('Translation failed')
                } finally {
                  setTranslatingRich(false)
                }
              }}
              className="text-[10px] text-cyan-400/80 hover:text-cyan-300 cursor-pointer disabled:opacity-50"
            >
              {translatingRich
                ? 'Translating...'
                : translatedRich
                ? 'Show Original'
                : 'Translate Rich Message'}
            </button>
            {translateError && (
              <span className="text-[10px] text-rose-400/90">{translateError}</span>
            )}
          </div>
        ) : null}
      </div>
    )
  }

  if (rawWidget?.html) {
    return (
      <HtmlWidgetRenderer
        accountId={effectiveAccountId}
        peerId={String(message?.chatId || '')}
        msgId={Number(message?.id || 0)}
        widgetId={rawWidget.widgetId ?? rawWidget.id}
        html={rawWidget.html}
        publicData={rawWidget.publicData}
        height={rawWidget.height}
      />
    )
  }

  // 2. Otherwise render standard formatted message text with complete entity parity
  if (effectiveText) {
    return (
      <FormattedTextRenderer
        text={effectiveText}
        entities={effectiveEntities}
        accountId={effectiveAccountId}
        isRtl={globalRtl}
        searchQuery={searchQuery}
        onSafeOpenUrl={onSafeOpenUrl}
        onSelectUserOrChat={onSelectUserOrChat}
        className={className}
      />
    )
  }

  return null
}

export function extractRichMessageText(rich?: RichMessagePayload | null): string {
  if (!rich?.blocks?.length) return ''
  const parts: string[] = []

  const walkBlock = (block: NonNullable<RichMessagePayload['blocks']>[number]) => {
    switch (block.type) {
      case 'header':
      case 'subheader':
      case 'paragraph':
      case 'blockquote':
      case 'pre':
      case 'thinking':
        if (block.text?.trim()) parts.push(block.text.trim())
        break
      case 'list':
        if (block.items?.length) {
          parts.push(
            block.items
              .map((item, idx) => `${block.ordered ? `${idx + 1}.` : '•'} ${item || ''}`.trim())
              .filter(Boolean)
              .join('\n')
          )
        }
        break
      case 'table':
        if (block.rows?.length) {
          parts.push(
            block.rows
              .map((row) => row.cells.map((cell) => cell.text || '').join(' | ').trim())
              .filter(Boolean)
              .join('\n')
          )
        }
        break
      case 'details':
        if (block.title?.trim()) parts.push(block.title.trim())
        if (block.blocks?.length) block.blocks.forEach(walkBlock)
        break
      case 'photo':
      case 'video':
      case 'document':
        if ('caption' in block && typeof block.caption === 'string' && block.caption.trim()) {
          parts.push(block.caption.trim())
        }
        break
      default:
        break
    }
  }

  rich.blocks.forEach(walkBlock)
  return parts.join('\n\n').trim()
}

export default RichMessageRenderer
