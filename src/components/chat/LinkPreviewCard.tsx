import React, { useEffect, useState } from 'react'
import { ExternalLink } from 'lucide-react'
import { WebPagePreview } from '../../types/telegram'
import { isRTL } from '../../utils/textUtils'
import { parseTelegramUrl } from '../../utils/telegramLink'
import { rendererPreviewCache, setBoundedRendererPreviewCache } from './linkPreviewCache'

export interface LinkPreviewCardProps {
  url: string
  existingPreview?: WebPagePreview
  accountId?: string
  onSafeOpen: (url: string) => void
  onOpenInstantView?: (url: string, preview?: WebPagePreview) => void
}

export const LinkPreviewCard: React.FC<LinkPreviewCardProps> = React.memo(({ url, existingPreview, accountId, onSafeOpen, onOpenInstantView }) => {
  const [preview, setPreview] = useState<WebPagePreview | null>(
    existingPreview || rendererPreviewCache.get(url) || null
  )
  const [imageFailed, setImageFailed] = useState(false)

  useEffect(() => {
    if (preview && (preview.image || preview.photoUrl || preview.description || preview.title)) return
    if (rendererPreviewCache.has(url)) {
      setPreview(rendererPreviewCache.get(url) || null)
      return
    }
    let isMounted = true
    if (window.guidegram?.getLinkPreview) {
      window.guidegram
        .getLinkPreview(url, accountId)
        .then((res) => {
          if (!isMounted) return
          setBoundedRendererPreviewCache(url, res)
          if (res) setPreview(res)
        })
        .catch(() => {
          if (isMounted) setBoundedRendererPreviewCache(url, null)
        })
    }
    return () => {
      isMounted = false
    }
  }, [url, accountId, preview])

  if (!preview || (!preview.title && !preview.description && !preview.image && !preview.photoUrl)) {
    return null
  }

  const displayImg = !imageFailed ? (preview.image || preview.photoUrl) : undefined
  let siteName = preview.siteName || preview.domain
  if (!siteName) {
    try {
      siteName = new URL(url).hostname.replace(/^www\./i, '')
    } catch {
      siteName = url
    }
  }

  const targetUrl = preview.url || url
  const tgLink = parseTelegramUrl(targetUrl)

  return (
    <div
      data-url={targetUrl}
      onClick={(e) => {
        e.stopPropagation()
        onSafeOpen(targetUrl)
      }}
      dir={isRTL(preview.title || preview.description) ? 'rtl' : 'ltr'}
      className="mt-2.5 p-3 rounded-2xl bg-black/35 hover:bg-black/50 border-l-[3px] border-accent-cyan/90 border-t border-r border-b border-white/5 transition-all duration-150 cursor-pointer text-left group max-w-lg shadow-sm backdrop-blur-sm"
      title={`Open ${targetUrl}`}
    >
      <div className="flex items-center gap-1.5 text-[10px] font-bold text-accent-cyan tracking-wider uppercase mb-1">
        {preview.favicon ? (
          <img
            src={preview.favicon}
            alt=""
            className="w-3.5 h-3.5 rounded-sm shrink-0 object-contain"
            onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none' }}
          />
        ) : (
          <ExternalLink className="w-3 h-3 shrink-0 opacity-70" />
        )}
        <span className="truncate max-w-[200px]">{siteName}</span>
      </div>

      {preview.title && (
        <h4 className="text-xs md:text-sm font-bold text-gray-100 group-hover:text-cyan-200 transition-colors line-clamp-2 leading-snug mb-1">
          {preview.title}
        </h4>
      )}

      {preview.description && (
        <p className="text-[11px] text-gray-300 line-clamp-3 leading-relaxed mb-2">
          {preview.description}
        </p>
      )}

      {displayImg && (
        <div className="rounded-xl overflow-hidden mt-2 border border-white/10 max-h-56 bg-dark-900/60">
          <img
            src={displayImg}
            alt={preview.title || 'Link preview'}
            className="w-full max-h-56 object-cover group-hover:scale-[1.01] transition-transform duration-200"
            onError={() => setImageFailed(true)}
            loading="lazy"
          />
        </div>
      )}

      {tgLink.isTelegram && tgLink.messageId ? (
        <div className="mt-2.5 pt-2 border-t border-white/5 flex items-center justify-between">
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); onSafeOpen(targetUrl) }}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 text-xs font-semibold tracking-wide transition-all duration-150 border border-cyan-500/30 shadow-sm"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>{document.documentElement.dir === 'rtl' ? 'مشاهده پیام' : 'View Message'}</span>
          </button>
          <span className="text-[10px] text-gray-400 opacity-60">Telegram Message</span>
        </div>
      ) : (preview.hasInstantView || (!tgLink.isTelegram && ((preview.title && preview.description) || url.includes('telegra.ph') || url.includes('/iv?')))) ? (
        <div className="mt-2.5 pt-2 border-t border-white/5 flex items-center justify-between">
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); onOpenInstantView?.(targetUrl, preview) }}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 text-xs font-semibold tracking-wide transition-all duration-150 border border-cyan-500/30 shadow-sm"
          >
            <span>⚡ Instant View</span>
          </button>
          <span className="text-[10px] text-gray-400 opacity-60">Clean reader</span>
        </div>
      ) : null}
    </div>
  )
})
