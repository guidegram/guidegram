import React, { useState, useRef, useEffect } from 'react'
import { Copy, Check, ExternalLink, Loader2 } from 'lucide-react'
import type { InlineButton, RichTextNode } from '../../../electron/telegram/types'
import { isRTL } from '../../utils/textUtils'
import { copyTextToClipboard } from '../../utils/clipboard'
import { safeOpenExternalUrl, normalizeExternalUrl } from '../../utils/telegramLink'
import { getBotButtonStyleClass } from '../../utils/botButtonStyles'
import { FlagText } from '../common/FlagText'

export interface RichButtonElementProps {
  button: InlineButton
  children?: React.ReactNode
  inline?: boolean
  onButtonClick?: (btn: InlineButton) => void | Promise<void>
  onSafeOpenUrl?: (url: string) => void
}

/**
 * Reusable interactive button for RichMessage button rows and inline textButton nodes.
 * Provides built-in 1-click copy feedback for copy buttons and pending lock for async callbacks.
 */
export const RichButtonElement: React.FC<RichButtonElementProps> = ({
  button,
  children,
  inline = false,
  onButtonClick,
  onSafeOpenUrl,
}) => {
  const [copied, setCopied] = useState(false)
  const [pending, setPending] = useState(false)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const mountedRef = useRef(true)
  const isDisabled = button.type === 'disabled' || pending
  const isCopy = button.type === 'copy' || button.copyText !== undefined
  const isLink = button.style === 'link'
  const styleClass = isLink
    ? 'bg-transparent border-transparent text-accent-cyan hover:text-cyan-300 underline px-1 py-0 shadow-none'
    : getBotButtonStyleClass(button.style, 'rich')

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [])

  const handleClick = async (e: React.MouseEvent) => {
    e.stopPropagation()
    if (isDisabled) return

    if (isCopy) {
      const valueToCopy = button.copyText ?? button.text
      const ok = await copyTextToClipboard(valueToCopy)
      if (ok && mountedRef.current) {
        setCopied(true)
        if (timerRef.current) clearTimeout(timerRef.current)
        timerRef.current = setTimeout(() => {
          if (mountedRef.current) setCopied(false)
        }, 1600)
      }
      if (onButtonClick) void onButtonClick(button)
      return
    }

    if (onButtonClick) {
      const maybePromise = onButtonClick(button)
      if (maybePromise && typeof (maybePromise as Promise<void>).then === 'function') {
        setPending(true)
        try {
          await maybePromise
        } finally {
          if (mountedRef.current) setPending(false)
        }
      }
    } else if (button.url) {
      const normalized = normalizeExternalUrl(button.url)
      if (onSafeOpenUrl) onSafeOpenUrl(normalized)
      else safeOpenExternalUrl(normalized)
    }
  }

  return (
    <button
      type="button"
      disabled={isDisabled}
      aria-busy={pending || undefined}
      dir={isRTL(button.text) ? 'rtl' : 'ltr'}
      onClick={(e) => void handleClick(e)}
      className={
        inline
          ? `inline-flex items-center justify-center gap-1 whitespace-nowrap align-middle ${
              isLink
                ? 'text-xs font-semibold'
                : 'min-h-[28px] px-2.5 py-0.5 mx-0.5 rounded-full text-[11px] font-semibold border transition-all duration-150'
            } select-none ${styleClass} ${
              isDisabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer active:scale-[0.97]'
            }`
          : `w-full min-w-0 min-h-[38px] px-3 py-2 rounded-xl text-xs font-semibold border transition-all duration-200 flex items-center justify-center gap-1.5 select-none ${styleClass} ${
              isDisabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer active:scale-[0.97]'
            }`
      }
      title={isCopy ? (copied ? 'Copied!' : `Copy: ${button.copyText ?? button.text}`) : button.text}
    >
      <span className={inline ? 'inline-flex items-center gap-0.5 whitespace-nowrap' : 'truncate'}>
        {children ?? <FlagText text={button.text} />}
      </span>
      {pending && <Loader2 className="w-3 h-3 animate-spin shrink-0 opacity-90" />}
      {!pending && isCopy && (
        copied ? (
          <Check className="w-3 h-3 text-emerald-300 shrink-0" />
        ) : (
          <Copy className="w-3 h-3 opacity-80 shrink-0" />
        )
      )}
      {!pending && !isCopy && button.url && (
        <ExternalLink className="w-3 h-3 opacity-75 shrink-0" />
      )}
    </button>
  )
}

export interface RichTextNodesViewProps {
  nodes: RichTextNode[]
  accountId?: string
  onSafeOpenUrl?: (url: string) => void
  onSelectUserOrChat?: (target: string) => void
  onButtonClick?: (btn: InlineButton) => void
  renderSpoiler: (children: React.ReactNode, key: string) => React.ReactNode
  renderCode: (rawText: string, key: string) => React.ReactNode
  renderBankCard: (rawCard: string, key: string) => React.ReactNode
  renderCustomEmoji: (accountId: string, documentId: string, alt: string, key: string) => React.ReactNode
}

export const RichTextNodesView: React.FC<RichTextNodesViewProps> = ({
  nodes,
  accountId = '',
  onSafeOpenUrl,
  onSelectUserOrChat,
  onButtonClick,
  renderSpoiler,
  renderCode,
  renderBankCard,
  renderCustomEmoji,
}) => {
  const renderList = (items: RichTextNode[], prefix: string): React.ReactNode[] =>
    items.map((node, idx) => {
      const key = `${prefix}-${idx}`
      switch (node.type) {
        case 'text':
          return <FlagText key={key} text={node.text} />
        case 'bold':
          return (
            <strong key={key} className="font-bold text-white">
              {renderList(node.children, key)}
            </strong>
          )
        case 'italic':
          return (
            <em key={key} className="italic text-gray-200">
              {renderList(node.children, key)}
            </em>
          )
        case 'underline':
          return (
            <u key={key} className="underline text-gray-200">
              {renderList(node.children, key)}
            </u>
          )
        case 'strike':
          return (
            <del key={key} className="line-through text-gray-400">
              {renderList(node.children, key)}
            </del>
          )
        case 'marked':
          return (
            <mark key={key} className="bg-amber-400/25 text-amber-100 rounded px-0.5">
              {renderList(node.children, key)}
            </mark>
          )
        case 'spoiler':
          return renderSpoiler(renderList(node.children, key), key)
        case 'fixed':
          return renderCode(node.text, key)
        case 'bank_card':
          return renderBankCard(node.text, key)
        case 'custom_emoji':
          return renderCustomEmoji(accountId, node.documentId, node.alt, key)
        case 'url': {
          const url = normalizeExternalUrl(node.url)
          return (
            <a
              key={key}
              href={url}
              data-url={url}
              onClick={(e) => {
                e.preventDefault()
                e.stopPropagation()
                if (onSafeOpenUrl) onSafeOpenUrl(url)
                else safeOpenExternalUrl(url)
              }}
              className="text-accent-cyan underline hover:text-cyan-300 font-medium cursor-pointer inline-flex items-center gap-0.5"
              title={`Open ${url}`}
            >
              <span>{node.children?.length ? renderList(node.children, key) : <FlagText text={node.text} />}</span>
              <ExternalLink className="w-2.5 h-2.5 opacity-70" />
            </a>
          )
        }
        case 'mention': {
          const username = node.text.replace(/^@/, '')
          const tMeUrl = `https://t.me/${username}`
          return (
            <button
              key={key}
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                if (onSelectUserOrChat) onSelectUserOrChat(username)
                else if (onSafeOpenUrl) onSafeOpenUrl(tMeUrl)
                else safeOpenExternalUrl(tMeUrl)
              }}
              className="text-accent-cyan font-semibold hover:underline inline cursor-pointer"
              title={`View @${username}`}
            >
              {node.children?.length ? renderList(node.children, key) : <FlagText text={node.text} />}
            </button>
          )
        }
        case 'hashtag':
          return (
            <span
              key={key}
              onClick={(e) => {
                e.stopPropagation()
                if (onSelectUserOrChat) onSelectUserOrChat(node.text)
              }}
              className="text-accent-cyan font-semibold hover:underline cursor-pointer"
            >
              {node.children?.length ? renderList(node.children, key) : <FlagText text={node.text} />}
            </span>
          )
        case 'bot_command':
          return (
            <span key={key} className="text-accent-cyan font-mono">
              {node.children?.length ? renderList(node.children, key) : <FlagText text={node.text} />}
            </span>
          )
        case 'email':
        case 'phone':
          return renderCode(node.text, key)
        case 'button':
          return (
            <RichButtonElement
              key={key}
              button={node.button}
              inline
              onButtonClick={onButtonClick}
              onSafeOpenUrl={onSafeOpenUrl}
            >
              {node.children?.length ? renderList(node.children, key) : undefined}
            </RichButtonElement>
          )
        default:
          return null
      }
    })

  return <>{renderList(nodes, 'rn')}</>
}
