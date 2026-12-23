import { WebPagePreview } from '../../types/telegram'

export const MAX_RENDERER_PREVIEW_CACHE = 80
export const rendererPreviewCache = new Map<string, WebPagePreview | null>()

export function setBoundedRendererPreviewCache(key: string, value: WebPagePreview | null): void {
  if (rendererPreviewCache.has(key)) rendererPreviewCache.delete(key)
  while (rendererPreviewCache.size >= MAX_RENDERER_PREVIEW_CACHE) {
    const oldest = rendererPreviewCache.keys().next().value
    if (oldest === undefined) break
    rendererPreviewCache.delete(oldest)
  }
  rendererPreviewCache.set(key, value)
}
