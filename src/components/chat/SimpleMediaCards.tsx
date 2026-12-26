import React, { useEffect, useRef, useState } from 'react'
import lottie from 'lottie-web'
import { Download, Lock, MapPin, Star, User } from 'lucide-react'
import { MessageItem } from '../../types/telegram'
import { useI18n } from '../../i18n'
import { PollWidget } from '../PollWidget'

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

async function decodeTgsFromUrl(url: string, signal?: AbortSignal): Promise<Record<string, unknown> | null> {
  const res = await fetch(url, { signal })
  if (!res.ok) return null
  const buf = await res.arrayBuffer()
  const bytes = new Uint8Array(buf)
  if (bytes.length < 2) return null

  let jsonText: string
  if (bytes[0] === 0x1f && bytes[1] === 0x8b) {
    if (typeof DecompressionStream === 'undefined') return null
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
    jsonText = await new Response(stream).text()
  } else {
    jsonText = new TextDecoder().decode(bytes)
  }

  const parsed = JSON.parse(jsonText)
  return isValidLottieData(parsed) ? parsed : null
}

const StickerMessageCard: React.FC<{
  msg: MessageItem
  mediaUrl?: string
  isLoading: boolean
  onRequestDownload: (msg: MessageItem, thumbOnly?: boolean, force?: boolean) => void
}> = ({ msg, mediaUrl, isLoading, onRequestDownload }) => {
  const lottieRef = useRef<HTMLDivElement | null>(null)
  const [mediaError, setMediaError] = useState(false)
  const [thumbError, setThumbError] = useState(false)
  const [tgsLoaded, setTgsLoaded] = useState(false)

  const isTgsUrl = Boolean(mediaUrl && /\.tgs(?:[?#]|$)/i.test(mediaUrl))
  const isVideoUrl = Boolean(mediaUrl && /\.(webm|mp4)(?:[?#]|$)/i.test(mediaUrl))
  const fallbackEmoji = typeof msg.mediaMeta?.emoticon === 'string' && msg.mediaMeta.emoticon ? msg.mediaMeta.emoticon : '⭐'

  useEffect(() => {
    setMediaError(false)
    setTgsLoaded(false)
  }, [msg.id, mediaUrl])

  useEffect(() => {
    setThumbError(false)
  }, [msg.id, msg.strippedThumb])

  useEffect(() => {
    if (!mediaUrl || !isTgsUrl || mediaError) return
    const container = lottieRef.current
    if (!container) return

    let active = true
    let animItem: any = null
    let observer: IntersectionObserver | null = null
    const controller = new AbortController()

    decodeTgsFromUrl(mediaUrl, controller.signal)
      .then((lottieData) => {
        if (!active || !lottieData || !lottieRef.current) {
          if (active && !lottieData) setMediaError(true)
          return
        }
        const el = lottieRef.current
        el.innerHTML = ''
        animItem = lottie.loadAnimation({
          container: el,
          renderer: 'svg',
          loop: true,
          autoplay: true,
          animationData: cloneLottieData(lottieData),
        })
        setTgsLoaded(true)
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
      })
      .catch(() => {
        if (active && !controller.signal.aborted) setMediaError(true)
      })

    return () => {
      active = false
      controller.abort()
      observer?.disconnect()
      if (animItem) animItem.destroy()
    }
  }, [mediaUrl, isTgsUrl, mediaError])

  return (
    <div className="my-1 max-w-[200px] max-h-[200px] flex items-center justify-center">
      {mediaUrl && !mediaError ? (
        isTgsUrl ? (
          <div className="relative w-44 h-44 flex items-center justify-center select-none">
            <div ref={lottieRef} className="w-44 h-44 object-contain transition-transform duration-150 hover:scale-105" />
            {!tgsLoaded && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                {msg.strippedThumb && !thumbError ? (
                  <img
                    src={msg.strippedThumb}
                    alt="Sticker preview"
                    onError={() => setThumbError(true)}
                    className="w-36 h-36 object-contain filter blur-[4px] opacity-70"
                  />
                ) : (
                  <span className="text-4xl">{fallbackEmoji}</span>
                )}
              </div>
            )}
          </div>
        ) : isVideoUrl ? (
          <video
            src={mediaUrl}
            autoPlay
            loop
            muted
            playsInline
            onError={() => setMediaError(true)}
            className="w-44 h-44 object-contain transition-transform duration-150 hover:scale-105 select-none rounded-xl"
          />
        ) : (
          <img
            src={mediaUrl}
            alt="Telegram Sticker"
            onError={() => setMediaError(true)}
            className="w-44 h-44 object-contain transition-transform duration-150 hover:scale-105 select-none"
          />
        )
      ) : (
        <div
          onClick={() => onRequestDownload(msg, false, mediaError)}
          className="relative w-36 h-36 rounded-2xl bg-white/5 border border-white/10 flex flex-col items-center justify-center text-gray-400 gap-2 cursor-pointer hover:bg-white/10 transition-colors overflow-hidden group"
        >
          {msg.strippedThumb && !thumbError ? (
            <img
              src={msg.strippedThumb}
              alt="Sticker preview"
              onError={() => setThumbError(true)}
              className="absolute inset-0 w-full h-full object-contain filter blur-[6px] opacity-60 scale-95"
            />
          ) : (
            <span className="text-4xl opacity-60 select-none">{fallbackEmoji}</span>
          )}
          <div className="relative z-10 flex flex-col items-center gap-1.5">
            {isLoading ? (
              <div className="w-6 h-6 border-2 border-primary-500 border-t-transparent rounded-full animate-spin" />
            ) : (
              <Download className="w-6 h-6 text-primary-400 group-hover:scale-110 transition-transform" />
            )}
            <span className="text-[10px] font-medium text-white/90 bg-black/40 px-2 py-0.5 rounded-full backdrop-blur-xs">
              {isLoading ? 'Loading sticker...' : mediaError ? 'Retry sticker' : 'Load sticker'}
            </span>
          </div>
        </div>
      )}
    </div>
  )
}

interface SimpleMediaCardsProps {
  msg: MessageItem
  mediaUrl?: string
  isLoading: boolean
  accountId?: string
  chatId?: string
  onRequestDownload: (msg: MessageItem, thumbOnly?: boolean, force?: boolean) => void
  onSafeOpenUrl: (url: string) => void
  onOpenPaidReaction: (msgId: number) => void
  onMergeHistoricalMessages?: (msgs: MessageItem[]) => void
}

export const SimpleMediaCards: React.FC<SimpleMediaCardsProps> = React.memo(({
  msg,
  mediaUrl,
  isLoading,
  accountId,
  chatId,
  onRequestDownload,
  onSafeOpenUrl,
  onOpenPaidReaction,
  onMergeHistoricalMessages,
}) => {
  const { t } = useI18n()

  if (msg.isSticker || msg.mediaType === 'sticker') {
    return (
      <StickerMessageCard
        msg={msg}
        mediaUrl={mediaUrl}
        isLoading={isLoading}
        onRequestDownload={onRequestDownload}
      />
    )
  }

  if (msg.mediaType === 'poll' || msg.poll) {
    return (
      <div className="my-1">
        <PollWidget
          message={msg}
          accountId={accountId || msg.accountId}
          chatId={chatId || msg.chatId}
          onVoteSuccess={() => {
            if (accountId && chatId) {
              window.guidegram?.getMessages(accountId, chatId, 20).then((msgs) => {
                if (msgs && onMergeHistoricalMessages) onMergeHistoricalMessages(msgs)
              }).catch(() => {})
            }
          }}
        />
      </div>
    )
  }

  if (msg.mediaType === 'dice') {
    const emoticon = msg.mediaMeta?.emoticon || '🎲'
    const val = msg.mediaMeta?.value
    return (
      <div className="my-1.5 inline-flex items-center gap-3 px-3.5 py-2.5 rounded-2xl bg-black/25 border border-white/10 select-none">
        <span className="text-4xl leading-none">{emoticon}</span>
        {val != null && (
          <div className="flex flex-col">
            <span className="text-[10px] uppercase tracking-wider text-gray-400 font-semibold">Result</span>
            <span className="text-base font-bold text-white font-mono">#{val}</span>
          </div>
        )}
      </div>
    )
  }

  if (msg.mediaType === 'geo' || msg.mediaType === 'venue') {
    const { lat, lng, title = 'Shared Location', address } = msg.mediaMeta || {}
    const mapsUrl = lat != null && lng != null ? `https://maps.google.com/?q=${lat},${lng}` : undefined
    return (
      <div
        onClick={() => mapsUrl && onSafeOpenUrl(mapsUrl)}
        className={`my-1.5 p-3 rounded-2xl bg-black/25 border border-white/10 max-w-xs flex items-start gap-2.5 ${mapsUrl ? 'cursor-pointer hover:bg-black/35 transition-colors' : ''}`}
      >
        <div className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0"><MapPin className="w-4 h-4" /></div>
        <div className="min-w-0 flex-1">
          <div className="text-xs font-semibold text-white truncate">{title}</div>
          {address && <div className="text-[11px] text-gray-300 line-clamp-2 mt-0.5">{address}</div>}
          {lat != null && lng != null && <div className="text-[10px] text-gray-400 font-mono mt-1">{Number(lat).toFixed(5)}, {Number(lng).toFixed(5)}</div>}
        </div>
      </div>
    )
  }

  if (msg.mediaType === 'contact') {
    const fullName = `${msg.mediaMeta?.firstName || ''} ${msg.mediaMeta?.lastName || ''}`.trim() || 'Contact'
    const phone = msg.mediaMeta?.phoneNumber || ''
    return (
      <div className="my-1.5 p-3 rounded-2xl bg-black/25 border border-white/10 max-w-xs flex items-center gap-3">
        <div className="w-9 h-9 rounded-full bg-primary-500/20 text-primary-300 flex items-center justify-center shrink-0"><User className="w-4 h-4" /></div>
        <div className="min-w-0 flex-1">
          <div className="text-xs font-semibold text-white truncate">{fullName}</div>
          {phone && <div className="text-[11px] text-accent-cyan font-mono mt-0.5" dir="ltr">{phone}</div>}
        </div>
      </div>
    )
  }

  if (msg.mediaType === 'invoice') {
    const { title = 'Invoice', description: desc, totalAmount: amount, currency = '' } = msg.mediaMeta || {}
    return (
      <div className="my-1.5 p-3.5 rounded-2xl bg-gradient-to-br from-emerald-500/10 to-primary-500/10 border border-emerald-400/25 max-w-sm">
        <div className="flex items-center justify-between gap-2 mb-1">
          <span className="text-xs font-bold text-white">{title}</span>
          {amount != null && <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300">{amount} {currency}</span>}
        </div>
        {desc && <p className="text-[11px] text-gray-300 leading-relaxed">{desc}</p>}
      </div>
    )
  }

  if (msg.mediaType === 'game') {
    return (
      <div className="my-1.5 p-3.5 rounded-2xl bg-gradient-to-br from-purple-500/15 to-primary-500/10 border border-purple-400/25 max-w-sm">
        <div className="text-xs font-bold text-white flex items-center gap-1.5"><span>🎮</span><span>{msg.mediaMeta?.title || 'Game'}</span></div>
        {msg.mediaMeta?.description && <p className="text-[11px] text-gray-300 mt-1 leading-relaxed">{msg.mediaMeta.description}</p>}
      </div>
    )
  }

  if (msg.mediaType === 'giveaway') {
    return (
      <div className="my-1.5 p-3.5 rounded-2xl bg-gradient-to-br from-amber-500/15 to-rose-500/10 border border-amber-400/30 max-w-sm">
        <div className="text-xs font-bold text-amber-200 flex items-center gap-1.5">
          <span>🎁</span>
          <span>Giveaway{msg.mediaMeta?.quantity ? ` • ${msg.mediaMeta.quantity}x` : ''}{msg.mediaMeta?.months ? ` (${msg.mediaMeta.months}m)` : ''}{msg.mediaMeta?.stars ? ` (${msg.mediaMeta.stars} ⭐️)` : ''}</span>
        </div>
        {msg.mediaMeta?.prizeDescription && <p className="text-[11px] text-gray-200 mt-1">{msg.mediaMeta.prizeDescription}</p>}
      </div>
    )
  }

  if (msg.mediaType === 'story') {
    return (
      <div className="my-1.5 px-3 py-2 rounded-xl bg-black/25 border border-white/10 text-xs text-gray-200 inline-flex items-center gap-2">
        <span>📖</span><span>Story #{msg.mediaMeta?.id || ''}</span>
      </div>
    )
  }

  if (msg.mediaType === 'paid_media') {
    const stars = msg.paidMediaStars || 1
    const count = msg.paidMediaCount || 1
    return (
      <div className="my-1.5 p-3.5 rounded-2xl bg-gradient-to-br from-amber-500/10 via-dark-800 to-amber-600/10 border border-amber-500/30 max-w-sm select-none shadow-lg">
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center shadow-glow"><Star className="w-4 h-4 fill-current" /></div>
            <div>
              <div className="text-xs font-bold text-white flex items-center gap-1.5">
                <span>{t('paid_media.title')}</span>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-mono">{count} {t('paid_media.items')}</span>
              </div>
              <div className="text-[10px] text-gray-400">{t('paid_media.locked')}</div>
            </div>
          </div>
          <Lock className="w-4 h-4 text-amber-400/80" />
        </div>
        <button type="button" onClick={() => onOpenPaidReaction(msg.id)} className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-dark-950 font-bold text-xs shadow-glow transition-all flex items-center justify-center gap-1.5 cursor-pointer">
          <Star className="w-3.5 h-3.5 fill-current" /><span>{t('paid_media.unlock_for')} {stars} ⭐️</span>
        </button>
      </div>
    )
  }

  return null
})
