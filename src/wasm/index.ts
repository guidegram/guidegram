import wasmUrl from './guidegram_wasm.wasm?url'

export interface WasmExports {
  memory: WebAssembly.Memory
  gg_alloc(len: number): number
  gg_dealloc(ptr: number, len: number): void
  gg_last_len(): number
  gg_is_rtl(ptr: number, len: number): number
  gg_detect_text_direction(ptr: number, len: number): number
  gg_normalize_persian(ptr: number, len: number): number
  gg_grouped_media_layout_packed(
    inPtr: number,
    itemCount: number,
    containerWidth: number,
    maxHeight: number,
    spacing: number,
    cornerRadius: number
  ): number
  gg_resample_waveform_packed(inPtr: number, len: number, targetBars: number): number
  gg_scan_inline_tokens_packed(ptr: number, len: number): number
  gg_scan_markdown_entities_packed?: (ptr: number, len: number) => number
  gg_highlight_code_packed?: (
    codePtr: number,
    codeLen: number,
    langPtr: number,
    langLen: number
  ) => number
  gg_render_math_html?: (ptr: number, len: number, displayMode: number) => number
  gg_detect_text_lang?: (ptr: number, len: number) => number
}

export type InlineTokenKind =
  | 'bold'
  | 'italic'
  | 'code'
  | 'pre'
  | 'spoiler'
  | 'url'
  | 'mention'
  | 'hashtag'
  | 'botcommand'

export type MarkdownEntityKind =
  | InlineTokenKind
  | 'underline'
  | 'strike'
  | 'text_url'
  | 'blockquote'
  | 'expandable_blockquote'

export interface MarkdownEntityToken {
  kind: MarkdownEntityKind
  start: number
  length: number
  innerStart: number
  innerLength: number
  metaStart: number
  metaLength: number
}

export type HighlightTokenKind =
  | 'keyword'
  | 'string'
  | 'comment'
  | 'number'
  | 'type'
  | 'function'
  | 'operator'
  | 'punctuation'
  | 'attribute'
  | 'tag'
  | 'constant'

export interface HighlightToken {
  kind: HighlightTokenKind
  start: number
  length: number
}

export interface InlineToken {
  kind: InlineTokenKind
  start: number
  length: number
  delimiterLength: number
}

export interface WasmMediaInput {
  width: number
  height: number
  aspectRatio: number
}

export interface WasmMediaLayoutResult {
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

export const WASM_STRING_THRESHOLD = 64

const TOKEN_KIND_MAP: Record<number, InlineTokenKind> = {
  1: 'bold',
  2: 'italic',
  3: 'code',
  4: 'pre',
  5: 'spoiler',
  6: 'url',
  7: 'mention',
  8: 'hashtag',
  9: 'botcommand',
}

const textEncoder = new TextEncoder()
const textDecoder = new TextDecoder()

let wasmInstance: WasmExports | null = null
let initPromise: Promise<boolean> | null = null

function decodeDataUrlToBytes(url: string): Uint8Array {
  const commaIdx = url.indexOf(',')
  if (commaIdx === -1) {
    throw new Error('Invalid data:application/wasm URL')
  }
  const base64 = url.slice(commaIdx + 1)
  if (typeof Buffer !== 'undefined' && typeof Buffer.from === 'function') {
    return new Uint8Array(Buffer.from(base64, 'base64'))
  }
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i)
  }
  return bytes
}

export async function initWasmEngine(): Promise<boolean> {
  if (wasmInstance) return true
  if (initPromise) return initPromise

  initPromise = (async () => {
    try {
      if (typeof WebAssembly === 'undefined') {
        return false
      }

      let bytes: ArrayBuffer | Uint8Array
      if (typeof wasmUrl === 'string' && wasmUrl.startsWith('data:')) {
        bytes = decodeDataUrlToBytes(wasmUrl)
      } else if (typeof fetch === 'function' && typeof wasmUrl === 'string') {
        const res = await fetch(wasmUrl)
        if (!res.ok) {
          throw new Error(`HTTP ${res.status} fetching WASM binary`)
        }
        bytes = await res.arrayBuffer()
      } else {
        return false
      }

      const instantiated = await WebAssembly.instantiate(bytes as BufferSource, {})
      const exportsObj = instantiated.instance.exports as unknown as WasmExports
      if (!exportsObj || typeof exportsObj.gg_alloc !== 'function' || !exportsObj.memory) {
        return false
      }
      wasmInstance = exportsObj
      return true
    } catch {
      return false
    }
  })()

  return initPromise
}

export function isWasmReady(): boolean {
  return wasmInstance !== null
}

// --- Pure-TS Fallbacks / Short-String Fast Paths ---

function jsIsRtl(text?: string | null): boolean {
  if (!text) return false
  const cleaned = text.trim().replace(/^[\s\d\p{P}\p{S}]+/u, '')
  if (!cleaned) {
    return /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(text)
  }
  const firstCode = cleaned.codePointAt(0) || 0
  if (
    (firstCode >= 0x0600 && firstCode <= 0x08ff) ||
    (firstCode >= 0x0590 && firstCode <= 0x05ff) ||
    (firstCode >= 0xfb50 && firstCode <= 0xfdff) ||
    (firstCode >= 0xfe70 && firstCode <= 0xfeff)
  ) {
    return true
  }
  return /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(cleaned)
}

function jsDetectDirection(text?: string | null): 'rtl' | 'ltr' | 'auto' {
  if (!text) return 'auto'
  const stripped = text
    .replace(/https?:\/\/\S+/gi, ' ')
    .replace(/@[A-Za-z0-9_]+/g, ' ')
    .trim()
  if (!stripped) return 'auto'

  const rtlMatches = stripped.match(/[\u0590-\u05FF\u0600-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/g)
  const ltrMatches = stripped.match(/[A-Za-z\u00C0-\u024F\u0400-\u04FF]/g)
  const rtlCount = rtlMatches ? rtlMatches.length : 0
  const ltrCount = ltrMatches ? ltrMatches.length : 0

  if (rtlCount === 0 && ltrCount === 0) return 'auto'
  if (rtlCount === 0) return 'ltr'
  if (ltrCount === 0) return 'rtl'

  const firstStrong = stripped.match(
    /[\u0590-\u05FF\u0600-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]|[A-Za-z\u00C0-\u024F\u0400-\u04FF]/
  )
  const startsRtl = firstStrong
    ? /[\u0590-\u05FF\u0600-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(firstStrong[0])
    : false

  const rtlRatio = rtlCount / (rtlCount + ltrCount)
  if (startsRtl) {
    return rtlRatio >= 0.15 ? 'rtl' : 'ltr'
  }
  return rtlRatio >= 0.25 ? 'rtl' : 'ltr'
}

const PERSIAN_CHAR_MAP: Record<string, string> = {
  '\u064A': '\u06CC',
  '\u0649': '\u06CC',
  '\u0626': '\u06CC',
  '\u06D2': '\u06CC',
  '\u0643': '\u06A9',
  '\u06AA': '\u06A9',
  '\u0629': '\u0647',
  '\u0622': '\u0627',
  '\u0623': '\u0627',
  '\u0625': '\u0627',
  '\u0671': '\u0627',
  '\u0624': '\u0648',
  '\u06C0': '\u0647',
  '\u06C1': '\u0647',
  '۰': '0',
  '۱': '1',
  '۲': '2',
  '۳': '3',
  '۴': '4',
  '۵': '5',
  '۶': '6',
  '۷': '7',
  '۸': '8',
  '۹': '9',
  '٠': '0',
  '١': '1',
  '٢': '2',
  '٣': '3',
  '٤': '4',
  '٥': '5',
  '٦': '6',
  '٧': '7',
  '٨': '8',
  '٩': '9',
}

function jsNormalizePersian(input?: string | null): string {
  if (!input) return ''
  let out = ''
  for (let i = 0; i < input.length; i++) {
    const ch = input[i]
    out += PERSIAN_CHAR_MAP[ch] || ch
  }
  return out
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[\u200B-\u200F\u202A-\u202E\uFEFF]/g, ' ')
    .replace(/[\t\r\n]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
}

function jsComputeGroupedMediaLayout<T extends WasmMediaInput>(
  items: T[],
  containerWidth: number,
  maxHeight = 420,
  spacing = 4,
  cornerRadius = 16
): Array<T & WasmMediaLayoutResult> {
  const count = items.length
  if (count === 0) return []
  if (count === 1) {
    const item = items[0]
    const ratio = Math.max(0.2, Math.min(3.0, item.aspectRatio || 1))
    const h = Math.min(maxHeight, Math.round(containerWidth / ratio))
    return [
      {
        ...item,
        x: 0,
        y: 0,
        layoutWidth: containerWidth,
        layoutHeight: h,
        corners: { tl: cornerRadius, tr: cornerRadius, bl: cornerRadius, br: cornerRadius },
      },
    ]
  }

  const rows: T[][] = []
  if (count === 2) {
    rows.push([items[0], items[1]])
  } else if (count === 3) {
    if ((items[0].aspectRatio || 1) >= 1.2) {
      rows.push([items[0]])
      rows.push([items[1], items[2]])
    } else {
      rows.push([items[0], items[1]])
      rows.push([items[2]])
    }
  } else if (count === 4) {
    rows.push([items[0], items[1]])
    rows.push([items[2], items[3]])
  } else if (count <= 6) {
    const firstRowLen = Math.ceil(count / 2)
    rows.push(items.slice(0, firstRowLen))
    rows.push(items.slice(firstRowLen))
  } else {
    const r1 = Math.ceil(count / 3)
    const r2 = Math.ceil((count - r1) / 2)
    rows.push(items.slice(0, r1))
    rows.push(items.slice(r1, r1 + r2))
    rows.push(items.slice(r1 + r2))
  }

  const numRows = rows.length
  const totalRowSpacing = (numRows - 1) * spacing
  const maxAvailableHeight = Math.max(100, maxHeight - totalRowSpacing)
  const targetRowHeight = Math.floor(maxAvailableHeight / numRows)
  const results: Array<T & WasmMediaLayoutResult> = []
  let currentY = 0

  rows.forEach((row, rowIndex) => {
    const isSingleItemRow = row.length === 1
    const availableWidth = containerWidth - (row.length - 1) * spacing
    const totalRatio = row.reduce(
      (sum, it) => sum + Math.max(0.2, Math.min(3.0, it.aspectRatio || 1)),
      0
    )
    let rowHeight = isSingleItemRow
      ? Math.min(targetRowHeight * 1.5, Math.round(availableWidth / totalRatio))
      : Math.min(targetRowHeight, Math.round(availableWidth / totalRatio))
    rowHeight = Math.max(60, rowHeight)

    let currentX = 0
    let accumulatedWidth = 0
    row.forEach((item, colIndex) => {
      const isFirstRow = rowIndex === 0
      const isLastRow = rowIndex === numRows - 1
      const isFirstCol = colIndex === 0
      const isLastCol = colIndex === row.length - 1
      let itemWidth: number
      if (isLastCol) {
        itemWidth = availableWidth - accumulatedWidth
      } else {
        const itemRatio = Math.max(0.2, Math.min(3.0, item.aspectRatio || 1))
        itemWidth = Math.round(availableWidth * (itemRatio / totalRatio))
        accumulatedWidth += itemWidth
      }
      results.push({
        ...item,
        x: currentX,
        y: currentY,
        layoutWidth: itemWidth,
        layoutHeight: rowHeight,
        corners: {
          tl: isFirstRow && isFirstCol ? cornerRadius : 0,
          tr: isFirstRow && isLastCol ? cornerRadius : 0,
          bl: isLastRow && isFirstCol ? cornerRadius : 0,
          br: isLastRow && isLastCol ? cornerRadius : 0,
        },
      })
      currentX += itemWidth + spacing
    })
    currentY += rowHeight + spacing
  })

  return results
}

function jsResampleWaveform(samples: number[], targetBars = 64): number[] {
  if (targetBars <= 0) return []
  if (!samples || samples.length === 0) return Array(targetBars).fill(0)
  let maxSample = 0
  for (let i = 0; i < samples.length; i++) {
    const v = samples[i]
    if (Number.isFinite(v) && v > maxSample) maxSample = v
  }
  const unitScale = maxSample > 0 && maxSample <= 1.0

  if (samples.length === targetBars) {
    return samples.map((s) => {
      const v = Number.isFinite(s) && s > 0 ? s : 0
      return unitScale ? Math.min(31, v * 31) : v
    })
  }

  const out: number[] = new Array(targetBars)
  const step = samples.length / targetBars
  for (let i = 0; i < targetBars; i++) {
    const start = Math.floor(i * step)
    const end = Math.floor((i + 1) * step)
    let avg = 0
    if (end > start) {
      let sum = 0
      let count = 0
      for (let j = start; j < end && j < samples.length; j++) {
        const v = samples[j]
        if (Number.isFinite(v) && v > 0) sum += v
        count++
      }
      avg = count > 0 ? sum / count : 0
    } else {
      const idx = Math.min(start, samples.length - 1)
      const v = samples[idx]
      avg = Number.isFinite(v) && v > 0 ? v : 0
    }
    out[i] = unitScale ? Math.min(31, avg * 31) : avg
  }
  return out
}

function jsScanInlineTokens(text: string): InlineToken[] {
  if (!text) return []
  const tokens: InlineToken[] = []
  const len = text.length
  const isBoundaryBefore = (idx: number): boolean => {
    if (idx === 0) return true
    return !/[A-Za-z0-9_\u0080-\uFFFF]/.test(text[idx - 1])
  }

  let i = 0
  while (i < len) {
    if (i + 5 < len && text.startsWith('```', i)) {
      const close = text.indexOf('```', i + 3)
      if (close !== -1) {
        const end = close + 3
        tokens.push({ kind: 'pre', start: i, length: end - i, delimiterLength: 3 })
        i = end
        continue
      }
    }
    if (text[i] === '`' && !text.startsWith('```', i)) {
      const close = text.indexOf('`', i + 1)
      if (close > i + 1 && !text.slice(i + 1, close).includes('\n')) {
        const end = close + 1
        tokens.push({ kind: 'code', start: i, length: end - i, delimiterLength: 1 })
        i = end
        continue
      }
    }
    if (i + 4 < len && text.startsWith('**', i)) {
      const close = text.indexOf('**', i + 2)
      if (close > i + 2 && !text.slice(i + 2, close).includes('\n')) {
        const end = close + 2
        tokens.push({ kind: 'bold', start: i, length: end - i, delimiterLength: 2 })
        i = end
        continue
      }
    }
    if (i + 4 < len && text.startsWith('__', i)) {
      const close = text.indexOf('__', i + 2)
      if (close > i + 2 && !text.slice(i + 2, close).includes('\n')) {
        const end = close + 2
        tokens.push({ kind: 'italic', start: i, length: end - i, delimiterLength: 2 })
        i = end
        continue
      }
    }
    if (i + 4 < len && text.startsWith('||', i)) {
      const close = text.indexOf('||', i + 2)
      if (close > i + 2 && !text.slice(i + 2, close).includes('\n')) {
        const end = close + 2
        tokens.push({ kind: 'spoiler', start: i, length: end - i, delimiterLength: 2 })
        i = end
        continue
      }
    }
    if (isBoundaryBefore(i) && /^https?:\/\//i.test(text.slice(i, i + 8))) {
      const prefixLen = text[i + 4].toLowerCase() === 's' ? 8 : 7
      let j = i + prefixLen
      while (j < len && !/[\s<>"']/.test(text[j])) j++
      while (j > i + prefixLen && /[.,;:!?)\]}]/.test(text[j - 1])) j--
      if (j > i + prefixLen) {
        tokens.push({ kind: 'url', start: i, length: j - i, delimiterLength: 0 })
        i = j
        continue
      }
    }
    if (text[i] === '@' && isBoundaryBefore(i)) {
      let j = i + 1
      while (j < len && /[A-Za-z0-9_]/.test(text[j])) j++
      const unameLen = j - (i + 1)
      if (unameLen >= 3 && unameLen <= 32) {
        tokens.push({ kind: 'mention', start: i, length: j - i, delimiterLength: 0 })
        i = j
        continue
      }
    }
    if (text[i] === '#' && isBoundaryBefore(i)) {
      let j = i + 1
      while (j < len && /[\p{L}\p{N}_]/u.test(text[j])) j++
      if (j > i + 1) {
        tokens.push({ kind: 'hashtag', start: i, length: j - i, delimiterLength: 0 })
        i = j
        continue
      }
    }
    if (
      text[i] === '/' &&
      (i === 0 || /\s/.test(text[i - 1])) &&
      i + 1 < len &&
      /[A-Za-z]/.test(text[i + 1])
    ) {
      let j = i + 1
      while (j < len && /[A-Za-z0-9_]/.test(text[j])) j++
      if (j - (i + 1) <= 32) {
        if (j + 1 < len && text[j] === '@') {
          let k = j + 1
          while (k < len && /[A-Za-z0-9_]/.test(text[k])) k++
          if (k > j + 1) j = k
        }
        tokens.push({ kind: 'botcommand', start: i, length: j - i, delimiterLength: 0 })
        i = j
        continue
      }
    }
    i++
  }

  return tokens
}

// --- Public WASM-Accelerated Wrappers (with >= 64 byte fast-path & fallbacks) ---

function encodeAndAllocString(wasm: WasmExports, text: string): { ptr: number; len: number } | null {
  // Fast short-string guard: <= 21 UTF-16 code units can never reach 64 UTF-8 bytes
  if (text.length < 22) return null
  const encoded = textEncoder.encode(text)
  if (encoded.byteLength < WASM_STRING_THRESHOLD) return null
  const ptr = wasm.gg_alloc(encoded.byteLength)
  if (!ptr) return null
  new Uint8Array(wasm.memory.buffer, ptr, encoded.byteLength).set(encoded)
  return { ptr, len: encoded.byteLength }
}

export function wasmIsRtl(text?: string | null): boolean {
  if (!text) return false
  const wasm = wasmInstance
  if (!wasm) return jsIsRtl(text)
  const alloc = encodeAndAllocString(wasm, text)
  if (!alloc) return jsIsRtl(text)
  try {
    return wasm.gg_is_rtl(alloc.ptr, alloc.len) === 1
  } finally {
    wasm.gg_dealloc(alloc.ptr, alloc.len)
  }
}

export function wasmDetectDirection(text?: string | null): 'rtl' | 'ltr' | 'auto' {
  if (!text) return 'auto'
  const wasm = wasmInstance
  if (!wasm) return jsDetectDirection(text)
  const alloc = encodeAndAllocString(wasm, text)
  if (!alloc) return jsDetectDirection(text)
  try {
    const dir = wasm.gg_detect_text_direction(alloc.ptr, alloc.len)
    return dir === 2 ? 'rtl' : dir === 1 ? 'ltr' : 'auto'
  } finally {
    wasm.gg_dealloc(alloc.ptr, alloc.len)
  }
}

export function wasmNormalizePersian(input?: string | null): string {
  if (!input) return ''
  const wasm = wasmInstance
  if (!wasm) return jsNormalizePersian(input)
  const alloc = encodeAndAllocString(wasm, input)
  if (!alloc) return jsNormalizePersian(input)
  try {
    const outPtr = wasm.gg_normalize_persian(alloc.ptr, alloc.len)
    const outLen = wasm.gg_last_len()
    if (!outPtr || outLen === 0) return ''
    const outBytes = new Uint8Array(wasm.memory.buffer, outPtr, outLen)
    return textDecoder.decode(outBytes)
  } finally {
    wasm.gg_dealloc(alloc.ptr, alloc.len)
  }
}

export function wasmComputeGroupedMediaLayout<T extends WasmMediaInput>(
  items: T[],
  containerWidth: number,
  maxHeight = 420,
  spacing = 4,
  cornerRadius = 16
): Array<T & WasmMediaLayoutResult> {
  if (!items || items.length === 0) return []
  const wasm = wasmInstance
  if (!wasm) {
    return jsComputeGroupedMediaLayout(items, containerWidth, maxHeight, spacing, cornerRadius)
  }

  const floatCount = items.length * 3
  const byteLen = floatCount * 4
  const inPtr = wasm.gg_alloc(byteLen)
  if (!inPtr) {
    return jsComputeGroupedMediaLayout(items, containerWidth, maxHeight, spacing, cornerRadius)
  }

  try {
    const inView = new Float32Array(wasm.memory.buffer, inPtr, floatCount)
    for (let i = 0; i < items.length; i++) {
      const base = i * 3
      inView[base] = items[i].width
      inView[base + 1] = items[i].height
      inView[base + 2] = items[i].aspectRatio || 1
    }

    const outPtr = wasm.gg_grouped_media_layout_packed(
      inPtr,
      items.length,
      containerWidth,
      maxHeight,
      spacing,
      cornerRadius
    )
    const outLen = wasm.gg_last_len()
    if (!outPtr || outLen < items.length * 8) {
      return jsComputeGroupedMediaLayout(items, containerWidth, maxHeight, spacing, cornerRadius)
    }

    const outView = new Float32Array(wasm.memory.buffer, outPtr, outLen)
    const results: Array<T & WasmMediaLayoutResult> = new Array(items.length)
    for (let i = 0; i < items.length; i++) {
      const base = i * 8
      results[i] = {
        ...items[i],
        x: outView[base],
        y: outView[base + 1],
        layoutWidth: outView[base + 2],
        layoutHeight: outView[base + 3],
        corners: {
          tl: outView[base + 4],
          tr: outView[base + 5],
          bl: outView[base + 6],
          br: outView[base + 7],
        },
      }
    }
    return results
  } finally {
    wasm.gg_dealloc(inPtr, byteLen)
  }
}

export function wasmResampleWaveform(samples: number[], targetBars = 64): number[] {
  if (targetBars <= 0) return []
  if (!samples || samples.length === 0) return Array(targetBars).fill(0)
  const wasm = wasmInstance
  if (!wasm) return jsResampleWaveform(samples, targetBars)

  const byteLen = samples.length * 4
  const inPtr = wasm.gg_alloc(byteLen)
  if (!inPtr) return jsResampleWaveform(samples, targetBars)

  try {
    const inView = new Float32Array(wasm.memory.buffer, inPtr, samples.length)
    for (let i = 0; i < samples.length; i++) {
      inView[i] = samples[i]
    }

    const outPtr = wasm.gg_resample_waveform_packed(inPtr, samples.length, targetBars)
    const outLen = wasm.gg_last_len()
    if (!outPtr || outLen !== targetBars) {
      return jsResampleWaveform(samples, targetBars)
    }

    const outView = new Float32Array(wasm.memory.buffer, outPtr, outLen)
    return Array.from(outView)
  } finally {
    wasm.gg_dealloc(inPtr, byteLen)
  }
}

export function wasmScanInlineTokens(text: string): InlineToken[] {
  if (!text) return []
  const wasm = wasmInstance
  if (!wasm) return jsScanInlineTokens(text)
  const alloc = encodeAndAllocString(wasm, text)
  if (!alloc) return jsScanInlineTokens(text)

  try {
    const outPtr = wasm.gg_scan_inline_tokens_packed(alloc.ptr, alloc.len)
    const outLen = wasm.gg_last_len()
    if (!outPtr || outLen === 0) return []

    const outView = new Uint32Array(wasm.memory.buffer, outPtr, outLen)
    const tokenCount = Math.floor(outLen / 4)
    const tokens: InlineToken[] = new Array(tokenCount)
    for (let i = 0; i < tokenCount; i++) {
      const base = i * 4
      tokens[i] = {
        kind: TOKEN_KIND_MAP[outView[base]] || 'code',
        start: outView[base + 1],
        length: outView[base + 2],
        delimiterLength: outView[base + 3],
      }
    }
    return tokens
  } finally {
    wasm.gg_dealloc(alloc.ptr, alloc.len)
  }
}

// --- M7: tmarkdown, libprisma, tmath, and text LID wrappers + JS fallbacks ---

const MARKDOWN_KIND_MAP: Record<number, MarkdownEntityKind> = {
  1: 'bold',
  2: 'italic',
  3: 'code',
  4: 'pre',
  5: 'spoiler',
  6: 'url',
  7: 'mention',
  8: 'hashtag',
  9: 'botcommand',
  10: 'underline',
  11: 'strike',
  12: 'text_url',
  13: 'blockquote',
  14: 'expandable_blockquote',
}

const HIGHLIGHT_KIND_MAP: Record<number, HighlightTokenKind> = {
  1: 'keyword',
  2: 'string',
  3: 'comment',
  4: 'number',
  5: 'type',
  6: 'function',
  7: 'operator',
  8: 'punctuation',
  9: 'attribute',
  10: 'tag',
  11: 'constant',
}

function encodeAnyString(wasm: WasmExports, text: string): { ptr: number; len: number } | null {
  const encoded = textEncoder.encode(text)
  if (encoded.byteLength === 0) return null
  const ptr = wasm.gg_alloc(encoded.byteLength)
  if (!ptr) return null
  new Uint8Array(wasm.memory.buffer, ptr, encoded.byteLength).set(encoded)
  return { ptr, len: encoded.byteLength }
}

function jsIsEscaped(text: string, idx: number): boolean {
  let backslashes = 0
  let p = idx
  while (p > 0 && text[p - 1] === '\\') {
    backslashes++
    p--
  }
  return backslashes % 2 === 1
}

function jsFindInlineClose(text: string, from: number, limit: number, delim: string): number {
  const dlen = delim.length
  let p = from
  while (p + dlen <= limit) {
    const ch = text[p]
    if (ch === '\n' || ch === '\r') return -1
    if (ch === '\\' && p + 1 < limit) {
      p += 2
      continue
    }
    if (ch === '`' && delim !== '`') {
      let q = p + 1
      while (q < limit && text[q] !== '\n' && text[q] !== '\r') {
        if (text[q] === '`' && !jsIsEscaped(text, q)) {
          p = q + 1
          break
        }
        q++
      }
      if (q >= limit || text[q] === '\n' || text[q] === '\r') p++
      continue
    }
    if (text.startsWith(delim, p) && !jsIsEscaped(text, p)) {
      if (dlen === 1 && delim === '_') {
        if (p + 1 < limit && text[p + 1] === '_') {
          p += 2
          continue
        }
        if (p > from && text[p - 1] === '_') {
          p += 1
          continue
        }
        if (p + 1 < limit && /[A-Za-z0-9\u0080-\uFFFF]/.test(text[p + 1])) {
          p += 1
          continue
        }
      }
      return p > from ? p : -1
    }
    p++
  }
  return -1
}

function jsScanMarkdownRange(
  text: string,
  start: number,
  end: number,
  depth: number,
  allowBlocks: boolean,
  out: MarkdownEntityToken[]
): void {
  if (start >= end || depth > 8) return
  const isBoundaryBefore = (idx: number): boolean =>
    idx === 0 || !/[A-Za-z0-9_\u0080-\uFFFF]/.test(text[idx - 1])

  let i = start
  while (i < end) {
    const ch = text[i]
    if (ch === '\\' && i + 1 < end) {
      i += 2
      continue
    }

    if (allowBlocks && (i === start || text[i - 1] === '\n')) {
      let ws = i
      while (ws < end && (text[ws] === ' ' || text[ws] === '\t')) ws++
      const isExp = text.startsWith('**>', ws)
      const isQuote = isExp || (ws < end && text[ws] === '>')
      if (isQuote) {
        const blockStart = ws
        const lineSpans: Array<[number, number]> = []
        let cursor = ws
        let blockEnd = ws
        let expandableFlag = isExp

        while (cursor < end) {
          let lws = cursor
          while (lws < end && (text[lws] === ' ' || text[lws] === '\t')) lws++
          const lineExp = text.startsWith('**>', lws)
          const lineQ = isExp ? lineExp || (lws < end && text[lws] === '>') : !lineExp && lws < end && text[lws] === '>'
          if (!lineQ) break
          if (lineExp && lineSpans.length > 0 && isExp) break
          const prefixEnd = lineExp ? lws + 3 : lws + 1
          const contentStart = prefixEnd < end && text[prefixEnd] === ' ' ? prefixEnd + 1 : prefixEnd
          let lineEnd = contentStart
          while (lineEnd < end && text[lineEnd] !== '\n') lineEnd++
          const trimmedEnd = lineEnd > contentStart && text[lineEnd - 1] === '\r' ? lineEnd - 1 : lineEnd
          lineSpans.push([contentStart, trimmedEnd])
          blockEnd = trimmedEnd
          if (lineEnd < end && text[lineEnd] === '\n') cursor = lineEnd + 1
          else break
        }

        if (lineSpans.length > 0) {
          let innerEnd = blockEnd
          let hasExpTerm = 0
          if (expandableFlag && innerEnd >= blockStart + 2 && text.slice(innerEnd - 2, innerEnd) === '||') {
            innerEnd -= 2
            hasExpTerm = 1
            const last = lineSpans[lineSpans.length - 1]
            if (last[1] >= 2 && text.slice(last[1] - 2, last[1]) === '||') {
              last[1] -= 2
            }
          }
          const firstInner = Math.min(lineSpans[0][0], innerEnd)
          out.push({
            kind: expandableFlag ? 'expandable_blockquote' : 'blockquote',
            start: blockStart,
            length: blockEnd - blockStart,
            innerStart: firstInner,
            innerLength: Math.max(0, innerEnd - firstInner),
            metaStart: 0,
            metaLength: hasExpTerm,
          })
          for (const [ls, le] of lineSpans) {
            if (ls < le) jsScanMarkdownRange(text, ls, le, depth + 1, false, out)
          }
          i = blockEnd < end && text[blockEnd] === '\r' ? blockEnd + 1 : blockEnd
          if (i < end && text[i] === '\n') i++
          continue
        }
      }
    }

    if (allowBlocks && i + 5 < end && text.startsWith('```', i)) {
      const close = text.indexOf('```', i + 3)
      if (close !== -1 && close < end) {
        const fenceEnd = close + 3
        let bodyStart = i + 3
        let langStart = 0
        let langLen = 0
        const nl = text.indexOf('\n', bodyStart)
        if (nl !== -1 && nl < close) {
          const header = text.slice(bodyStart, nl).trim()
          if (header && header.length <= 24 && /^[A-Za-z0-9_+-]+$/.test(header)) {
            langStart = bodyStart + Math.max(0, text.slice(bodyStart, nl).indexOf(header))
            langLen = header.length
          }
          bodyStart = nl + 1
        }
        out.push({
          kind: 'pre',
          start: i,
          length: fenceEnd - i,
          innerStart: Math.min(bodyStart, close),
          innerLength: Math.max(0, close - Math.min(bodyStart, close)),
          metaStart: langStart,
          metaLength: langLen,
        })
        i = fenceEnd
        continue
      }
    }

    if (ch === '`' && !text.startsWith('```', i)) {
      const close = jsFindInlineClose(text, i + 1, end, '`')
      if (close !== -1) {
        const tokEnd = close + 1
        out.push({
          kind: 'code',
          start: i,
          length: tokEnd - i,
          innerStart: i + 1,
          innerLength: close - (i + 1),
          metaStart: 0,
          metaLength: 0,
        })
        i = tokEnd
        continue
      }
    }

    if (ch === '[') {
      let p = i + 1
      let labelClose = -1
      while (p < end && text[p] !== '\n' && text[p] !== '\r') {
        if (text[p] === '\\' && p + 1 < end) {
          p += 2
          continue
        }
        if (text[p] === '[') break
        if (text[p] === ']') {
          labelClose = p
          break
        }
        p++
      }
      if (labelClose > i + 1 && labelClose + 2 < end && text[labelClose + 1] === '(') {
        const urlStart = labelClose + 2
        let u = urlStart
        let parenDepth = 1
        let urlClose = -1
        while (u < end && !/\s/.test(text[u])) {
          if (text[u] === '(') parenDepth++
          else if (text[u] === ')') {
            parenDepth--
            if (parenDepth === 0) {
              urlClose = u
              break
            }
          }
          u++
        }
        if (urlClose !== -1) {
          const urlSlice = text.slice(urlStart, urlClose)
          if (/^(?:https?:\/\/|tg:\/\/)/i.test(urlSlice)) {
            const tokEnd = urlClose + 1
            out.push({
              kind: 'text_url',
              start: i,
              length: tokEnd - i,
              innerStart: i + 1,
              innerLength: labelClose - (i + 1),
              metaStart: urlStart,
              metaLength: urlClose - urlStart,
            })
            jsScanMarkdownRange(text, i + 1, labelClose, depth + 1, false, out)
            i = tokEnd
            continue
          }
        }
      }
    }

    if (i + 4 < end && text.startsWith('**', i)) {
      const close = jsFindInlineClose(text, i + 2, end, '**')
      if (close !== -1) {
        const tokEnd = close + 2
        out.push({
          kind: 'bold',
          start: i,
          length: tokEnd - i,
          innerStart: i + 2,
          innerLength: close - (i + 2),
          metaStart: 0,
          metaLength: 0,
        })
        jsScanMarkdownRange(text, i + 2, close, depth + 1, false, out)
        i = tokEnd
        continue
      }
    }

    if (i + 4 < end && text.startsWith('__', i)) {
      const close = jsFindInlineClose(text, i + 2, end, '__')
      if (close !== -1) {
        const tokEnd = close + 2
        out.push({
          kind: 'underline',
          start: i,
          length: tokEnd - i,
          innerStart: i + 2,
          innerLength: close - (i + 2),
          metaStart: 0,
          metaLength: 0,
        })
        jsScanMarkdownRange(text, i + 2, close, depth + 1, false, out)
        i = tokEnd
        continue
      }
    }

    if (ch === '_' && text[i + 1] !== '_' && isBoundaryBefore(i)) {
      const close = jsFindInlineClose(text, i + 1, end, '_')
      if (close !== -1) {
        const tokEnd = close + 1
        out.push({
          kind: 'italic',
          start: i,
          length: tokEnd - i,
          innerStart: i + 1,
          innerLength: close - (i + 1),
          metaStart: 0,
          metaLength: 0,
        })
        jsScanMarkdownRange(text, i + 1, close, depth + 1, false, out)
        i = tokEnd
        continue
      }
    }

    if (i + 4 < end && text.startsWith('~~', i)) {
      const close = jsFindInlineClose(text, i + 2, end, '~~')
      if (close !== -1) {
        const tokEnd = close + 2
        out.push({
          kind: 'strike',
          start: i,
          length: tokEnd - i,
          innerStart: i + 2,
          innerLength: close - (i + 2),
          metaStart: 0,
          metaLength: 0,
        })
        jsScanMarkdownRange(text, i + 2, close, depth + 1, false, out)
        i = tokEnd
        continue
      }
    }

    if (i + 4 < end && text.startsWith('||', i)) {
      const close = jsFindInlineClose(text, i + 2, end, '||')
      if (close !== -1) {
        const tokEnd = close + 2
        out.push({
          kind: 'spoiler',
          start: i,
          length: tokEnd - i,
          innerStart: i + 2,
          innerLength: close - (i + 2),
          metaStart: 0,
          metaLength: 0,
        })
        jsScanMarkdownRange(text, i + 2, close, depth + 1, false, out)
        i = tokEnd
        continue
      }
    }

    if (isBoundaryBefore(i) && /^(?:https?:\/\/|tg:\/\/)/i.test(text.slice(i, i + 8))) {
      const prefixLen = text.slice(i, i + 5).toLowerCase() === 'tg://' ? 5 : text[i + 4].toLowerCase() === 's' ? 8 : 7
      let j = i + prefixLen
      while (j < end && !/[\s<>"']/.test(text[j])) j++
      while (j > i + prefixLen && /[.,;:!?)\]}]/.test(text[j - 1])) j--
      if (j > i + prefixLen) {
        out.push({
          kind: 'url',
          start: i,
          length: j - i,
          innerStart: i,
          innerLength: j - i,
          metaStart: 0,
          metaLength: 0,
        })
        i = j
        continue
      }
    }

    if (ch === '@' && isBoundaryBefore(i)) {
      let j = i + 1
      while (j < end && /[A-Za-z0-9_]/.test(text[j])) j++
      const unameLen = j - (i + 1)
      if (unameLen >= 3 && unameLen <= 32) {
        out.push({
          kind: 'mention',
          start: i,
          length: j - i,
          innerStart: i,
          innerLength: j - i,
          metaStart: 0,
          metaLength: 0,
        })
        i = j
        continue
      }
    }

    if (ch === '#' && isBoundaryBefore(i)) {
      let j = i + 1
      while (j < end && /[\p{L}\p{N}_]/u.test(text[j])) j++
      if (j > i + 1) {
        out.push({
          kind: 'hashtag',
          start: i,
          length: j - i,
          innerStart: i,
          innerLength: j - i,
          metaStart: 0,
          metaLength: 0,
        })
        i = j
        continue
      }
    }

    if (ch === '/' && (i === start || /\s/.test(text[i - 1])) && i + 1 < end && /[A-Za-z]/.test(text[i + 1])) {
      let j = i + 1
      while (j < end && /[A-Za-z0-9_]/.test(text[j])) j++
      if (j - (i + 1) <= 32) {
        if (j + 1 < end && text[j] === '@') {
          let k = j + 1
          while (k < end && /[A-Za-z0-9_]/.test(text[k])) k++
          if (k > j + 1) j = k
        }
        out.push({
          kind: 'botcommand',
          start: i,
          length: j - i,
          innerStart: i,
          innerLength: j - i,
          metaStart: 0,
          metaLength: 0,
        })
        i = j
        continue
      }
    }

    i++
  }
}

function jsScanMarkdownEntities(text: string): MarkdownEntityToken[] {
  if (!text) return []
  const out: MarkdownEntityToken[] = []
  jsScanMarkdownRange(text, 0, text.length, 0, true, out)
  return out
}

function jsHighlightCode(code: string): HighlightToken[] {
  if (!code) return []
  const tokens: HighlightToken[] = []
  const regex =
    /(\/\/[^\n]*|\/\*[\s\S]*?\*\/|#[^\n]*|--[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\b\d+(?:\.\d+)?\b|\b(?:async|await|break|case|catch|class|const|continue|crate|def|default|delete|do|elif|else|enum|except|export|extends|finally|fn|for|from|func|function|go|if|impl|import|in|interface|let|loop|match|mod|mut|new|not|or|package|pub|raise|return|select|self|static|struct|switch|this|throw|trait|try|type|typeof|unsafe|use|var|void|where|while|with|yield|SELECT|FROM|WHERE|INSERT|INTO|VALUES|UPDATE|SET|DELETE|CREATE|ALTER|DROP|JOIN|ON|AND|OR)\b|\b(?:true|false|null|undefined|None|Some|Ok|Err|True|False|nil)\b)/g
  let m: RegExpExecArray | null
  while ((m = regex.exec(code)) !== null) {
    const val = m[0]
    let kind: HighlightTokenKind = 'keyword'
    if (val.startsWith('//') || val.startsWith('/*') || val.startsWith('#') || val.startsWith('--')) {
      kind = 'comment'
    } else if (val.startsWith('"') || val.startsWith("'") || val.startsWith('`')) {
      kind = 'string'
    } else if (/^\d/.test(val)) {
      kind = 'number'
    } else if (/^(?:true|false|null|undefined|None|Some|Ok|Err|True|False|nil)$/.test(val)) {
      kind = 'constant'
    }
    tokens.push({ kind, start: m.index, length: val.length })
  }
  return tokens
}

function escapeXmlHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function jsRenderMathHtml(tex: string, displayMode = false): string {
  const trimmed = (tex || '').trim()
  if (!trimmed) return ''
  const replaced = escapeXmlHtml(trimmed)
    .replace(/\\alpha\b/g, 'α')
    .replace(/\\beta\b/g, 'β')
    .replace(/\\gamma\b/g, 'γ')
    .replace(/\\delta\b/g, 'δ')
    .replace(/\\theta\b/g, 'θ')
    .replace(/\\lambda\b/g, 'λ')
    .replace(/\\mu\b/g, 'μ')
    .replace(/\\pi\b/g, 'π')
    .replace(/\\sigma\b/g, 'σ')
    .replace(/\\omega\b/g, 'ω')
    .replace(/\\sum\b/g, '∑')
    .replace(/\\prod\b/g, '∏')
    .replace(/\\int\b/g, '∫')
    .replace(/\\infty\b/g, '∞')
    .replace(/\\leq\b|\\le\b/g, '≤')
    .replace(/\\geq\b|\\ge\b/g, '≥')
    .replace(/\\neq\b|\\ne\b/g, '≠')
    .replace(/\\approx\b/g, '≈')
    .replace(/\\times\b/g, '×')
    .replace(/\\cdot\b/g, '·')
    .replace(/\\pm\b/g, '±')
    .replace(/\\to\b|\\rightarrow\b/g, '→')
    .replace(/\\sqrt\{([^}]+)\}/g, '√($1)')
    .replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, '($1)/($2)')
  const displayAttr = displayMode ? 'block' : 'inline'
  const cls = displayMode ? 'gg-math gg-math-block' : 'gg-math gg-math-inline'
  return `<math xmlns="http://www.w3.org/1998/Math/MathML" display="${displayAttr}" class="${cls}"><mtext>${replaced}</mtext></math>`
}

function jsDetectTextLang(text: string): string {
  const trimmed = (text || '').trim()
  if (!trimmed) return 'und'
  if (/[\u3040-\u30FF]/.test(trimmed)) return 'ja'
  if (/[\uAC00-\uD7AF]/.test(trimmed)) return 'ko'
  if (/[\u4E00-\u9FFF]/.test(trimmed)) return 'zh'
  if (/[\u0400-\u04FF]/.test(trimmed)) return 'ru'
  if (/[\u0590-\u05FF]/.test(trimmed)) return 'he'
  if (/[\u0900-\u097F]/.test(trimmed)) return 'hi'
  if (/[\u0370-\u03FF]/.test(trimmed)) return 'el'
  if (/[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(trimmed)) {
    if (/[پچژگیک۰-۹]/.test(trimmed)) return 'fa'
    if (/[ةيكىأإؤئ٠-٩]/.test(trimmed)) return 'ar'
    return /(?:است|این|های|برای|سلام|می‌|می )/.test(trimmed) ? 'fa' : 'ar'
  }
  if (/[ğĞşŞıİ]/.test(trimmed)) return 'tr'
  if (/[ßäÄöÖüÜ]/.test(trimmed)) return 'de'
  if (/[éèêëçàùôîœ]/.test(trimmed)) return 'fr'
  if (/[ñÑáíóú¿¡]/.test(trimmed)) return 'es'
  if (/[A-Za-z]/.test(trimmed)) return 'en'
  return 'und'
}

export function wasmScanMarkdownEntities(text: string): MarkdownEntityToken[] {
  if (!text) return []
  const wasm = wasmInstance
  if (!wasm || typeof wasm.gg_scan_markdown_entities_packed !== 'function') {
    return jsScanMarkdownEntities(text)
  }
  const alloc = encodeAndAllocString(wasm, text)
  if (!alloc) return jsScanMarkdownEntities(text)

  try {
    const outPtr = wasm.gg_scan_markdown_entities_packed(alloc.ptr, alloc.len)
    const outLen = wasm.gg_last_len()
    if (!outPtr || outLen === 0) return []
    const outView = new Uint32Array(wasm.memory.buffer, outPtr, outLen)
    const count = Math.floor(outLen / 7)
    const tokens: MarkdownEntityToken[] = new Array(count)
    for (let i = 0; i < count; i++) {
      const base = i * 7
      tokens[i] = {
        kind: MARKDOWN_KIND_MAP[outView[base]] || 'code',
        start: outView[base + 1],
        length: outView[base + 2],
        innerStart: outView[base + 3],
        innerLength: outView[base + 4],
        metaStart: outView[base + 5],
        metaLength: outView[base + 6],
      }
    }
    return tokens
  } finally {
    wasm.gg_dealloc(alloc.ptr, alloc.len)
  }
}

export function wasmHighlightCode(code: string, language = ''): HighlightToken[] {
  if (!code) return []
  const wasm = wasmInstance
  if (!wasm || typeof wasm.gg_highlight_code_packed !== 'function') {
    return jsHighlightCode(code)
  }
  const codeAlloc = encodeAnyString(wasm, code)
  if (!codeAlloc) return jsHighlightCode(code)
  const langAlloc = language ? encodeAnyString(wasm, language) : null

  try {
    const outPtr = wasm.gg_highlight_code_packed(
      codeAlloc.ptr,
      codeAlloc.len,
      langAlloc ? langAlloc.ptr : 0,
      langAlloc ? langAlloc.len : 0
    )
    const outLen = wasm.gg_last_len()
    if (!outPtr || outLen === 0) return []
    const outView = new Uint32Array(wasm.memory.buffer, outPtr, outLen)
    const count = Math.floor(outLen / 3)
    const tokens: HighlightToken[] = new Array(count)
    for (let i = 0; i < count; i++) {
      const base = i * 3
      tokens[i] = {
        kind: HIGHLIGHT_KIND_MAP[outView[base]] || 'operator',
        start: outView[base + 1],
        length: outView[base + 2],
      }
    }
    return tokens
  } finally {
    wasm.gg_dealloc(codeAlloc.ptr, codeAlloc.len)
    if (langAlloc) wasm.gg_dealloc(langAlloc.ptr, langAlloc.len)
  }
}

export function wasmRenderMathHtml(tex: string, displayMode = false): string {
  if (!tex || !tex.trim()) return ''
  const wasm = wasmInstance
  if (!wasm || typeof wasm.gg_render_math_html !== 'function') {
    return jsRenderMathHtml(tex, displayMode)
  }
  const alloc = encodeAnyString(wasm, tex)
  if (!alloc) return jsRenderMathHtml(tex, displayMode)

  try {
    const outPtr = wasm.gg_render_math_html(alloc.ptr, alloc.len, displayMode ? 1 : 0)
    const outLen = wasm.gg_last_len()
    if (!outPtr || outLen === 0) return jsRenderMathHtml(tex, displayMode)
    const outBytes = new Uint8Array(wasm.memory.buffer, outPtr, outLen)
    return textDecoder.decode(outBytes)
  } finally {
    wasm.gg_dealloc(alloc.ptr, alloc.len)
  }
}

export function wasmDetectTextLang(text: string): string {
  if (!text || !text.trim()) return 'und'
  const wasm = wasmInstance
  if (!wasm || typeof wasm.gg_detect_text_lang !== 'function') {
    return jsDetectTextLang(text)
  }
  const alloc = encodeAndAllocString(wasm, text)
  if (!alloc) return jsDetectTextLang(text)

  try {
    const outPtr = wasm.gg_detect_text_lang(alloc.ptr, alloc.len)
    const outLen = wasm.gg_last_len()
    if (!outPtr || outLen === 0) return 'und'
    const outBytes = new Uint8Array(wasm.memory.buffer, outPtr, outLen)
    return textDecoder.decode(outBytes)
  } finally {
    wasm.gg_dealloc(alloc.ptr, alloc.len)
  }
}
