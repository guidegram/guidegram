import React, { useEffect, useState } from 'react'
import { ExternalLink, X } from 'lucide-react'
import { WebPagePreview } from '../../types/telegram'
import { rendererPreviewCache, setBoundedRendererPreviewCache } from './linkPreviewCache'

export interface ComposerLinkPreviewBarProps {
  url: string
  onDismiss: () => void
  onSafeOpen: (url: string) => void
}

export const ComposerLinkPreviewBar: React.FC<ComposerLinkPreviewBarProps> = ({ url, onDismiss, onSafeOpen }) => {
  const [preview, setPreview] = useState<WebPagePreview | null>(rendererPreviewCache.get(url) || null)
  const [loading, setLoading] = useState(!rendererPreviewCache.has(url))

  useEffect(() => {
    if (rendererPreviewCache.has(url)) {
      setPreview(rendererPreviewCache.get(url) || null)
      setLoading(false)
      return
    }
    let isMounted = true
    setLoading(true)
    if (window.guidegram?.getLinkPreview) {
      window.guidegram
        .getLinkPreview(url)
        .then((res) => {
          if (!isMounted) return
          setBoundedRendererPreviewCache(url, res)
          setPreview(res)
          setLoading(false)
        })
        .catch(() => {
          if (isMounted) {
            setBoundedRendererPreviewCache(url, null)
            setLoading(false)
          }
        })
    } else {
      setLoading(false)
    }
    return () => {
      isMounted = false
    }
  }, [url])

  if (!loading && (!preview || (!preview.title && !preview.description && !preview.image && !preview.photoUrl))) {
    return null
  }

  let domain = preview?.siteName || preview?.domain
  if (!domain) {
    try {
      domain = new URL(url).hostname.replace(/^www\./i, '')
    } catch {
      domain = url
    }
  }

  const thumb = preview?.image || preview?.photoUrl

  return (
    <div className="px-4 py-2 bg-dark-850/95 border-b border-white/5 flex items-center justify-between gap-3 animate-in fade-in slide-in-from-bottom-1 duration-150 backdrop-blur-md">
      <div onClick={() => onSafeOpen(url)} className="flex items-center gap-3 min-w-0 flex-1 cursor-pointer group">
        {thumb ? (
          <img
            src={thumb}
            alt=""
            className="w-9 h-9 rounded-xl object-cover shrink-0 border border-white/10"
            onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none' }}
          />
        ) : (
          <div className="w-9 h-9 rounded-xl bg-accent-cyan/15 text-accent-cyan flex items-center justify-center shrink-0 border border-accent-cyan/20">
            <ExternalLink className="w-4 h-4" />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-[10px] font-bold text-accent-cyan uppercase tracking-wider">
            <span>Link Preview</span>
            <span className="text-gray-500">•</span>
            <span className="truncate font-semibold text-gray-400 lowercase">{domain}</span>
          </div>
          <div className="text-xs text-gray-200 group-hover:text-cyan-200 transition-colors font-medium truncate">
            {loading ? 'Generating preview...' : preview?.title || url}
          </div>
        </div>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        className="p-1.5 text-gray-400 hover:text-white hover:bg-white/10 rounded-xl transition-colors cursor-pointer shrink-0"
        title="Remove link preview"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  )
}
