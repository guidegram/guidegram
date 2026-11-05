import React from 'react'

/**
 * mediaDimensions.ts
 * Telegram Desktop parity for media aspect ratio calculation and container dimensions.
 * Resolves aspect ratio from message metadata or decodes synchronously from stripped thumbnail.
 * Prevents Cumulative Layout Shift (CLS) when transitioning from blurred preview to downloaded media.
 */

export interface StrippedThumbDimensions {
  width: number
  height: number
  aspect: number
}

/**
 * Synchronously extracts width, height and aspect ratio from Telegram's stripped thumbnail JPEG data URL.
 * In Telegram MTProto, stripped thumbnails encode height at byte 1 and width at byte 2 of the raw payload,
 * which maps to offsets 164 (height) and 166 (width) in the constructed standard JPEG header.
 */
export function extractStrippedThumbDimensions(thumbUrl?: string): StrippedThumbDimensions | null {
  if (!thumbUrl || typeof thumbUrl !== 'string') return null
  if (!thumbUrl.startsWith('data:image/jpeg;base64,')) return null

  try {
    const base64 = thumbUrl.slice('data:image/jpeg;base64,'.length)
    // Decode first ~320 chars of base64 to cover byte offset 166 safely
    const binaryPrefix = atob(base64.slice(0, 320))
    if (binaryPrefix.length > 166) {
      const h = binaryPrefix.charCodeAt(164)
      const w = binaryPrefix.charCodeAt(166)
      if (w > 0 && h > 0) {
        return { width: w, height: h, aspect: w / h }
      }
    }
  } catch (_) {}

  return null
}

/**
 * Computes locked aspect ratio and container dimensions with Telegram Desktop parity.
 * Ensures the preview container has the EXACT same dimensions as the loaded media.
 */
export function computeMediaBoxDimensions(
  mediaWidth?: number,
  mediaHeight?: number,
  strippedThumb?: string,
  maxBoundingWidth: number = 380,
  maxBoundingHeight: number = 380,
  minAspect: number = 0.6,
  maxAspect: number = 2.0
): {
  aspect: number | null
  clampedAspect: number | null
  style: React.CSSProperties
} {
  let naturalAspect: number | null = null

  if (mediaWidth && mediaHeight && mediaWidth > 0 && mediaHeight > 0) {
    naturalAspect = mediaWidth / mediaHeight
  } else if (strippedThumb) {
    const thumbDims = extractStrippedThumbDimensions(strippedThumb)
    if (thumbDims && thumbDims.aspect > 0) {
      naturalAspect = thumbDims.aspect
    }
  }

  if (!naturalAspect) {
    return {
      aspect: null,
      clampedAspect: null,
      style: {
        width: '100%',
        maxWidth: `${maxBoundingWidth}px`,
        aspectRatio: '4 / 3',
        maxHeight: `${maxBoundingHeight}px`,
      },
    }
  }

  const clampedAspect = Math.max(minAspect, Math.min(maxAspect, naturalAspect))

  // Portrait (vertical rectangle, e.g. 9:16 or 3:4):
  // When height is constrained by maxBoundingHeight, scale width down proportionally
  let maxWidth = maxBoundingWidth
  if (clampedAspect < 1.0) {
    maxWidth = Math.round(maxBoundingHeight * clampedAspect)
  }

  return {
    aspect: naturalAspect,
    clampedAspect,
    style: {
      aspectRatio: `${clampedAspect}`,
      width: '100%',
      maxWidth: `${maxWidth}px`,
      maxHeight: `${maxBoundingHeight}px`,
    },
  }
}
