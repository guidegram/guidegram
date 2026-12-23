/**
 * groupedMediaLayout.ts
 * Proportional ratio solver for Telegram media albums (2 to 10 items) with residual allocation.
 * Backed by Rust/WASM packed linear-memory solver (with pure-TS fallback prior to load).
 */
import { wasmComputeGroupedMediaLayout } from '../wasm'

export interface MediaDimensions {
  id: number | string
  width: number
  height: number
  aspectRatio: number
}

export interface MediaLayoutItem extends MediaDimensions {
  x: number
  y: number
  layoutWidth: number
  layoutHeight: number
  corners: {
    tl: number
    tr: number
    bl: number
    br: number
  }
}

export function computeGroupedMediaLayout(
  items: MediaDimensions[],
  containerWidth: number,
  maxHeight: number = 420,
  spacing: number = 4,
  cornerRadius: number = 16
): MediaLayoutItem[] {
  return wasmComputeGroupedMediaLayout(items, containerWidth, maxHeight, spacing, cornerRadius)
}
