import React from 'react'
import type { MessageItem } from '../../types/telegram'
import { computeGroupedMediaLayout, MediaDimensions } from '../../utils/groupedMediaLayout'
import { extractStrippedThumbDimensions } from '../../utils/mediaDimensions'

interface GroupedMediaAlbumProps {
  messages: MessageItem[]
  containerWidth?: number
  downloadedMedia: Record<string, string>
  onOpenViewer: (msg: MessageItem, url?: string) => void
  onRequestDownload: (msg: MessageItem) => void
  onContextMenu?: (e: React.MouseEvent, msg: MessageItem) => void
}

export const GroupedMediaAlbum: React.FC<GroupedMediaAlbumProps> = ({
  messages,
  containerWidth = 380,
  downloadedMedia,
  onOpenViewer,
  onRequestDownload,
  onContextMenu,
}) => {
  if (messages.length === 0) return null

  const items: MediaDimensions[] = messages.map((m) => {
    let w = m.mediaWidth || 800
    let h = m.mediaHeight || 600
    if ((!m.mediaWidth || !m.mediaHeight) && m.strippedThumb) {
      const dims = extractStrippedThumbDimensions(m.strippedThumb)
      if (dims && dims.width > 0 && dims.height > 0) {
        w = dims.width
        h = dims.height
      }
    }
    return {
      id: m.id,
      width: w,
      height: h,
      aspectRatio: w / h,
    }
  })

  const layoutItems = computeGroupedMediaLayout(items, containerWidth, 380, 4, 14)

  // Calculate total bounding height of the album grid
  const maxBottom = layoutItems.reduce((max, it) => Math.max(max, it.y + it.layoutHeight), 0)

  return (
    <div
      className="relative select-none overflow-hidden rounded-2xl bg-dark-900/40 border border-white/10 mb-2"
      style={{ width: `${containerWidth}px`, height: `${maxBottom}px` }}
    >
      {layoutItems.map((layout, idx) => {
        const msg = messages[idx]
        if (!msg) return null
        const mediaUrl = downloadedMedia[msg.id] || msg.mediaUrl

        if (!mediaUrl) {
          onRequestDownload(msg)
        }

        const borderRadius = `${layout.corners.tl}px ${layout.corners.tr}px ${layout.corners.br}px ${layout.corners.bl}px`

        return (
          <div
            key={msg.id}
            onClick={() => onOpenViewer(msg, mediaUrl)}
            onContextMenu={(e) => {
              if (onContextMenu) {
                e.preventDefault()
                e.stopPropagation()
                onContextMenu(e, msg)
              }
            }}
            className="absolute cursor-pointer overflow-hidden group bg-dark-800 transition-transform duration-150 hover:brightness-105 active:scale-[0.99]"
            style={{
              left: `${layout.x}px`,
              top: `${layout.y}px`,
              width: `${layout.layoutWidth}px`,
              height: `${layout.layoutHeight}px`,
              borderRadius,
            }}
            title="Click to view full photo"
          >
            {/* Blurred placeholder underneath */}
            {msg.strippedThumb && (
              <img
                src={msg.strippedThumb}
                alt=""
                aria-hidden="true"
                className={`absolute inset-0 w-full h-full object-cover filter blur-[8px] scale-105 pointer-events-none transition-opacity duration-300 ${
                  mediaUrl ? 'opacity-0' : 'opacity-100'
                }`}
              />
            )}

            {mediaUrl ? (
              <img
                src={mediaUrl}
                alt="Album item"
                className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-102"
                loading="lazy"
              />
            ) : (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/30 backdrop-blur-xs text-gray-200">
                <div className="w-6 h-6 border-2 border-white/30 border-t-accent-cyan rounded-full animate-spin" />
              </div>
            )}
            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors pointer-events-none" />
          </div>
        )
      })}
    </div>
  )
}
