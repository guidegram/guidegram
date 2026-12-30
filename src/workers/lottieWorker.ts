/// <reference lib="webworker" />

/**
 * OffscreenCanvas + DecompressionStream('gzip') Lottie/TGS Web Worker (CAP-017).
 * Handles off-main-thread .tgs decompression and vector shape rendering,
 * signaling `unsupported` cleanly when a sticker uses masks/effects/mattes
 * so CustomEmojiView can gracefully fall back to main-thread lottie-web.
 */

interface LottieKeyframe {
  t: number
  s?: number[] | number
  e?: number[] | number
  h?: number
  o?: { x: number | number[]; y: number | number[] }
  i?: { x: number | number[]; y: number | number[] }
}

interface LottieAnimatedProp {
  a?: number
  k: any
}

interface LottieTransform {
  a?: LottieAnimatedProp
  p?: LottieAnimatedProp
  s?: LottieAnimatedProp
  r?: LottieAnimatedProp
  o?: LottieAnimatedProp
}

interface LottieLayer {
  ind?: number
  parent?: number
  ty: number
  ip: number
  op: number
  st?: number
  sr?: number
  tt?: number
  hasMask?: boolean
  masksProperties?: unknown[]
  ef?: unknown[]
  ks?: LottieTransform
  shapes?: any[]
  sw?: number
  sh?: number
  sc?: string
  refId?: string
  hd?: boolean
}

interface LottieAsset {
  id: string
  layers?: LottieLayer[]
}

interface LottieDocument {
  v?: string
  fr: number
  ip: number
  op: number
  w: number
  h: number
  layers: LottieLayer[]
  assets?: LottieAsset[]
}

type WorkerCommand =
  | {
      type: 'mount'
      id: string
      canvas: OffscreenCanvas
      animationData?: LottieDocument
      tgsBytes?: ArrayBuffer
      dpr?: number
      loop?: boolean
      autoplay?: boolean
    }
  | { type: 'play'; id: string }
  | { type: 'pause'; id: string }
  | { type: 'resize'; id: string; width: number; height: number; dpr?: number }
  | { type: 'destroy'; id: string }
  | { type: 'decompress'; id: string; tgsBytes: ArrayBuffer }

interface MountedAnim {
  id: string
  canvas: OffscreenCanvas
  ctx: OffscreenCanvasRenderingContext2D
  doc: LottieDocument
  layerMap: Map<number, LottieLayer>
  assetMap: Map<string, LottieAsset>
  dpr: number
  loop: boolean
  playing: boolean
  frame: number
  lastTime: number
  rafId: number | null
}

const animations = new Map<string, MountedAnim>()

export async function decompressTgsBuffer(buffer: ArrayBuffer): Promise<LottieDocument> {
  const bytes = new Uint8Array(buffer)
  if (bytes.length >= 2 && bytes[0] === 0x1f && bytes[1] === 0x8b) {
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('DecompressionStream unavailable')
    }
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
    const text = await new Response(stream).text()
    return JSON.parse(text) as LottieDocument
  }
  const text = new TextDecoder().decode(bytes)
  return JSON.parse(text) as LottieDocument
}

function hasUnsupportedFeatures(doc: LottieDocument): boolean {
  if (!doc || !Array.isArray(doc.layers) || doc.layers.length === 0) return true
  const checkLayers = (layers: LottieLayer[]): boolean => {
    for (const layer of layers) {
      if (layer.hd) continue
      if (layer.tt && layer.tt !== 0) return true
      if (layer.hasMask || (Array.isArray(layer.masksProperties) && layer.masksProperties.length > 0)) {
        return true
      }
      if (Array.isArray(layer.ef) && layer.ef.length > 0) return true
      if (layer.sr !== undefined && layer.sr !== 1) return true
      // Support precomp (0), solid (1), null (3), shape (4)
      if (![0, 1, 3, 4].includes(layer.ty)) return true
      if (layer.shapes && checkShapes(layer.shapes)) return true
    }
    return false
  }
  const checkShapes = (shapes: any[]): boolean => {
    for (const s of shapes) {
      if (!s || s.hd) continue
      if (s.ty === 'rp' || s.ty === 'sr' || s.ty === 'mm' || s.ty === 'tw' || s.ty === 'rd' || s.ty === 'op') {
        return true
      }
      if (s.ty === 'gr' && Array.isArray(s.it) && checkShapes(s.it)) return true
    }
    return false
  }
  if (checkLayers(doc.layers)) return true
  if (Array.isArray(doc.assets)) {
    for (const asset of doc.assets) {
      if (Array.isArray(asset.layers) && checkLayers(asset.layers)) return true
    }
  }
  return false
}

function solveCubicBezier(x: number, x1: number, y1: number, x2: number, y2: number): number {
  if (x <= 0) return 0
  if (x >= 1) return 1
  if (x1 === y1 && x2 === y2) return x
  let lo = 0
  let hi = 1
  let t = x
  for (let iter = 0; iter < 10; iter++) {
    const inv = 1 - t
    const bx = 3 * inv * inv * t * x1 + 3 * inv * t * t * x2 + t * t * t
    if (Math.abs(bx - x) < 1e-4) break
    if (bx < x) lo = t
    else hi = t
    t = 0.5 * (lo + hi)
  }
  const inv = 1 - t
  return 3 * inv * inv * t * y1 + 3 * inv * t * t * y2 + t * t * t
}

function evalScalarOrArray(prop: LottieAnimatedProp | undefined, frame: number, fallback: number[]): number[] {
  if (!prop || prop.k === undefined) return fallback
  if (!prop.a && typeof prop.k === 'number') return [prop.k]
  if (!prop.a && Array.isArray(prop.k) && typeof prop.k[0] === 'number') return prop.k as number[]

  const kfs = prop.k as LottieKeyframe[]
  if (!Array.isArray(kfs) || kfs.length === 0) return fallback
  if (frame <= kfs[0].t) {
    const s = kfs[0].s
    return Array.isArray(s) ? s : typeof s === 'number' ? [s] : fallback
  }

  for (let i = 0; i < kfs.length - 1; i++) {
    const cur = kfs[i]
    const next = kfs[i + 1]
    if (frame >= cur.t && frame < next.t) {
      const startArr = Array.isArray(cur.s) ? cur.s : typeof cur.s === 'number' ? [cur.s] : fallback
      if (cur.h === 1) return startArr
      const endArr = Array.isArray(cur.e)
        ? cur.e
        : Array.isArray(next.s)
          ? next.s
          : typeof cur.e === 'number'
            ? [cur.e]
            : startArr
      const span = Math.max(1e-6, next.t - cur.t)
      const u = Math.max(0, Math.min(1, (frame - cur.t) / span))
      const out = new Array(startArr.length)
      for (let d = 0; d < startArr.length; d++) {
        const ox = Array.isArray(cur.o?.x) ? cur.o.x[Math.min(d, cur.o.x.length - 1)] : (cur.o?.x ?? 0)
        const oy = Array.isArray(cur.o?.y) ? cur.o.y[Math.min(d, cur.o.y.length - 1)] : (cur.o?.y ?? 0)
        const ix = Array.isArray(cur.i?.x) ? cur.i.x[Math.min(d, cur.i.x.length - 1)] : (cur.i?.x ?? 1)
        const iy = Array.isArray(cur.i?.y) ? cur.i.y[Math.min(d, cur.i.y.length - 1)] : (cur.i?.y ?? 1)
        const eased = solveCubicBezier(u, ox, oy, ix, iy)
        out[d] = startArr[d] + (endArr[d] - startArr[d]) * eased
      }
      return out
    }
  }

  const last = kfs[kfs.length - 1]
  const lastVal = last.s ?? last.e
  return Array.isArray(lastVal) ? lastVal : typeof lastVal === 'number' ? [lastVal] : fallback
}

interface BezierShapeData {
  v: number[][]
  i: number[][]
  o: number[][]
  c?: boolean
}

function evalBezierPath(prop: LottieAnimatedProp | undefined, frame: number): BezierShapeData | null {
  if (!prop || prop.k === undefined) return null
  if (!prop.a && !Array.isArray(prop.k)) {
    return prop.k as BezierShapeData
  }
  const kfs = prop.k as Array<{ t: number; s?: BezierShapeData[]; e?: BezierShapeData[]; h?: number; o?: any; i?: any }>
  if (!Array.isArray(kfs) || kfs.length === 0) return null
  if (frame <= kfs[0].t) return kfs[0].s?.[0] || null
  for (let idx = 0; idx < kfs.length - 1; idx++) {
    const cur = kfs[idx]
    const next = kfs[idx + 1]
    if (frame >= cur.t && frame < next.t) {
      const s = cur.s?.[0]
      if (!s) return null
      if (cur.h === 1) return s
      const e = cur.e?.[0] || next.s?.[0]
      if (!e || e.v.length !== s.v.length) return s
      const span = Math.max(1e-6, next.t - cur.t)
      const u = Math.max(0, Math.min(1, (frame - cur.t) / span))
      const ox = Array.isArray(cur.o?.x) ? cur.o.x[0] : (cur.o?.x ?? 0)
      const oy = Array.isArray(cur.o?.y) ? cur.o.y[0] : (cur.o?.y ?? 0)
      const ix = Array.isArray(cur.i?.x) ? cur.i.x[0] : (cur.i?.x ?? 1)
      const iy = Array.isArray(cur.i?.y) ? cur.i.y[0] : (cur.i?.y ?? 1)
      const t = solveCubicBezier(u, ox, oy, ix, iy)
      const lerpPair = (a: number[], b: number[]) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
      return {
        c: s.c,
        v: s.v.map((pt, pIdx) => lerpPair(pt, e.v[pIdx])),
        i: s.i.map((pt, pIdx) => lerpPair(pt, e.i[pIdx])),
        o: s.o.map((pt, pIdx) => lerpPair(pt, e.o[pIdx])),
      }
    }
  }
  const last = kfs[kfs.length - 1]
  return last.s?.[0] || last.e?.[0] || null
}

function traceBezier(ctx: OffscreenCanvasRenderingContext2D, shape: BezierShapeData) {
  const { v, i, o, c } = shape
  if (!v || v.length === 0) return
  ctx.moveTo(v[0][0], v[0][1])
  for (let idx = 0; idx < v.length - 1; idx++) {
    const p0 = v[idx]
    const p1 = v[idx + 1]
    const cp1x = p0[0] + (o[idx]?.[0] ?? 0)
    const cp1y = p0[1] + (o[idx]?.[1] ?? 0)
    const cp2x = p1[0] + (i[idx + 1]?.[0] ?? 0)
    const cp2y = p1[1] + (i[idx + 1]?.[1] ?? 0)
    ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, p1[0], p1[1])
  }
  if (c && v.length > 1) {
    const lastIdx = v.length - 1
    const p0 = v[lastIdx]
    const p1 = v[0]
    const cp1x = p0[0] + (o[lastIdx]?.[0] ?? 0)
    const cp1y = p0[1] + (o[lastIdx]?.[1] ?? 0)
    const cp2x = p1[0] + (i[0]?.[0] ?? 0)
    const cp2y = p1[1] + (i[0]?.[1] ?? 0)
    ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, p1[0], p1[1])
    ctx.closePath()
  }
}

function rgbaCss(color: number[], opacity: number): string {
  const r = Math.round((color[0] ?? 0) * 255)
  const g = Math.round((color[1] ?? 0) * 255)
  const b = Math.round((color[2] ?? 0) * 255)
  const a = Math.max(0, Math.min(1, (color[3] ?? 1) * opacity))
  return `rgba(${r},${g},${b},${a})`
}

function applyTransform(ctx: OffscreenCanvasRenderingContext2D, ks: LottieTransform | undefined, frame: number): number {
  if (!ks) return 1
  const pos = evalScalarOrArray(ks.p, frame, [0, 0])
  const anc = evalScalarOrArray(ks.a, frame, [0, 0])
  const scl = evalScalarOrArray(ks.s, frame, [100, 100])
  const rot = evalScalarOrArray(ks.r, frame, [0])[0] ?? 0
  const opa = evalScalarOrArray(ks.o, frame, [100])[0] ?? 100

  ctx.translate(pos[0] ?? 0, pos[1] ?? 0)
  if (rot !== 0) ctx.rotate((rot * Math.PI) / 180)
  ctx.scale((scl[0] ?? 100) / 100, (scl[1] ?? 100) / 100)
  ctx.translate(-(anc[0] ?? 0), -(anc[1] ?? 0))
  return Math.max(0, Math.min(1, opa / 100))
}

function applyParentChain(
  ctx: OffscreenCanvasRenderingContext2D,
  layer: LottieLayer,
  layerMap: Map<number, LottieLayer>,
  frame: number,
  depth = 0
) {
  if (depth > 16 || layer.parent === undefined) return
  const parent = layerMap.get(layer.parent)
  if (!parent) return
  applyParentChain(ctx, parent, layerMap, frame, depth + 1)
  applyTransform(ctx, parent.ks, frame)
}

function renderShapeList(
  ctx: OffscreenCanvasRenderingContext2D,
  items: any[],
  frame: number,
  inheritedAlpha: number
) {
  const pathItems: any[] = []
  let fillItem: any = null
  let strokeItem: any = null
  let trItem: LottieTransform | undefined

  for (const item of items) {
    if (!item || item.hd) continue
    if (item.ty === 'gr') {
      ctx.save()
      const nestedTr = Array.isArray(item.it) ? item.it.find((x: any) => x.ty === 'tr') : undefined
      const trAlpha = applyTransform(ctx, nestedTr, frame)
      if (Array.isArray(item.it)) {
        renderShapeList(ctx, item.it, frame, inheritedAlpha * trAlpha)
      }
      ctx.restore()
    } else if (item.ty === 'tr') {
      trItem = item
    } else if (item.ty === 'sh' || item.ty === 'rc' || item.ty === 'el') {
      pathItems.push(item)
    } else if (item.ty === 'fl') {
      fillItem = item
    } else if (item.ty === 'st') {
      strokeItem = item
    }
  }

  if (pathItems.length === 0 || (!fillItem && !strokeItem)) return

  ctx.save()
  const localAlpha = trItem ? inheritedAlpha : inheritedAlpha
  ctx.beginPath()
  for (const p of pathItems) {
    if (p.ty === 'sh') {
      const bz = evalBezierPath(p.ks, frame)
      if (bz) traceBezier(ctx, bz)
    } else if (p.ty === 'el') {
      const pos = evalScalarOrArray(p.p, frame, [0, 0])
      const sz = evalScalarOrArray(p.s, frame, [0, 0])
      ctx.ellipse(pos[0] ?? 0, pos[1] ?? 0, Math.abs(sz[0] ?? 0) / 2, Math.abs(sz[1] ?? 0) / 2, 0, 0, Math.PI * 2)
    } else if (p.ty === 'rc') {
      const pos = evalScalarOrArray(p.p, frame, [0, 0])
      const sz = evalScalarOrArray(p.s, frame, [0, 0])
      const r = Math.min(Math.abs(evalScalarOrArray(p.r, frame, [0])[0] ?? 0), Math.abs(sz[0] ?? 0) / 2, Math.abs(sz[1] ?? 0) / 2)
      const x = (pos[0] ?? 0) - (sz[0] ?? 0) / 2
      const y = (pos[1] ?? 0) - (sz[1] ?? 0) / 2
      const w = sz[0] ?? 0
      const h = sz[1] ?? 0
      if (r > 0 && typeof ctx.roundRect === 'function') {
        ctx.roundRect(x, y, w, h, r)
      } else {
        ctx.rect(x, y, w, h)
      }
    }
  }

  if (fillItem) {
    const col = evalScalarOrArray(fillItem.c, frame, [1, 1, 1, 1])
    const op = (evalScalarOrArray(fillItem.o, frame, [100])[0] ?? 100) / 100
    ctx.fillStyle = rgbaCss(col, op * localAlpha)
    ctx.fill(fillItem.r === 2 ? 'evenodd' : 'nonzero')
  }
  if (strokeItem) {
    const col = evalScalarOrArray(strokeItem.c, frame, [1, 1, 1, 1])
    const op = (evalScalarOrArray(strokeItem.o, frame, [100])[0] ?? 100) / 100
    const width = evalScalarOrArray(strokeItem.w, frame, [1])[0] ?? 1
    if (width > 0 && op > 0) {
      ctx.strokeStyle = rgbaCss(col, op * localAlpha)
      ctx.lineWidth = width
      ctx.lineCap = strokeItem.lc === 2 ? 'round' : strokeItem.lc === 3 ? 'square' : 'butt'
      ctx.lineJoin = strokeItem.lj === 2 ? 'round' : strokeItem.lj === 3 ? 'bevel' : 'miter'
      ctx.stroke()
    }
  }
  ctx.restore()
}

function renderLayers(
  ctx: OffscreenCanvasRenderingContext2D,
  layers: LottieLayer[],
  layerMap: Map<number, LottieLayer>,
  assetMap: Map<string, LottieAsset>,
  frame: number
) {
  for (let idx = layers.length - 1; idx >= 0; idx--) {
    const layer = layers[idx]
    if (layer.hd || frame < layer.ip || frame >= layer.op) continue
    if (layer.ty === 3) continue

    ctx.save()
    applyParentChain(ctx, layer, layerMap, frame)
    const alpha = applyTransform(ctx, layer.ks, frame)

    if (layer.ty === 1 && layer.sc) {
      ctx.globalAlpha *= alpha
      ctx.fillStyle = layer.sc
      ctx.fillRect(0, 0, layer.sw ?? 0, layer.sh ?? 0)
    } else if (layer.ty === 4 && Array.isArray(layer.shapes)) {
      renderShapeList(ctx, layer.shapes, frame, alpha)
    } else if (layer.ty === 0 && layer.refId) {
      const comp = assetMap.get(layer.refId)
      if (comp && Array.isArray(comp.layers)) {
        const subMap = new Map<number, LottieLayer>()
        for (const sl of comp.layers) {
          if (sl.ind !== undefined) subMap.set(sl.ind, sl)
        }
        ctx.globalAlpha *= alpha
        renderLayers(ctx, comp.layers, subMap, assetMap, frame - (layer.st ?? 0))
      }
    }
    ctx.restore()
  }
}

function drawFrame(anim: MountedAnim) {
  const { ctx, canvas, doc, dpr } = anim
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  const scaleX = canvas.width / Math.max(1, doc.w)
  const scaleY = canvas.height / Math.max(1, doc.h)
  const scale = Math.min(scaleX, scaleY)
  const offsetX = (canvas.width - doc.w * scale) * 0.5
  const offsetY = (canvas.height - doc.h * scale) * 0.5
  ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY)
  void dpr
  renderLayers(ctx, doc.layers, anim.layerMap, anim.assetMap, anim.frame)
}

function scheduleTick(anim: MountedAnim) {
  if (!anim.playing || anim.rafId !== null) return
  const tick = (now: number) => {
    anim.rafId = null
    if (!anim.playing) return
    const dt = anim.lastTime > 0 ? Math.min(0.1, (now - anim.lastTime) / 1000) : 1 / Math.max(1, anim.doc.fr || 60)
    anim.lastTime = now
    const fr = anim.doc.fr || 60
    const start = anim.doc.ip || 0
    const end = Math.max(start + 1, anim.doc.op || 60)
    anim.frame += dt * fr
    if (anim.frame >= end) {
      if (anim.loop) {
        anim.frame = start + ((anim.frame - start) % (end - start))
      } else {
        anim.frame = end - 0.001
        anim.playing = false
      }
    }
    drawFrame(anim)
    if (anim.playing) {
      scheduleTick(anim)
    }
  }
  const raf = typeof self.requestAnimationFrame === 'function'
    ? self.requestAnimationFrame
    : (cb: FrameRequestCallback) => self.setTimeout(() => cb(performance.now()), 1000 / Math.max(1, anim.doc.fr || 60)) as unknown as number
  anim.rafId = raf(tick)
}

function stopAnim(anim: MountedAnim) {
  anim.playing = false
  if (anim.rafId !== null) {
    if (typeof self.cancelAnimationFrame === 'function') {
      self.cancelAnimationFrame(anim.rafId)
    } else {
      self.clearTimeout(anim.rafId)
    }
    anim.rafId = null
  }
}

self.addEventListener('message', (event: MessageEvent<WorkerCommand>) => {
  const msg = event.data
  if (!msg) return

  if (msg.type === 'decompress') {
    decompressTgsBuffer(msg.tgsBytes)
      .then((doc) => {
        self.postMessage({ type: 'decompressed', id: msg.id, animationData: doc })
      })
      .catch((err) => {
        self.postMessage({ type: 'error', id: msg.id, message: String(err) })
      })
    return
  }

  if (msg.type === 'mount') {
    const existing = animations.get(msg.id)
    if (existing) {
      stopAnim(existing)
      animations.delete(msg.id)
    }

    const handleDoc = (doc: LottieDocument) => {
      if (hasUnsupportedFeatures(doc)) {
        self.postMessage({ type: 'unsupported', id: msg.id })
        return
      }
      const ctx = msg.canvas.getContext('2d')
      if (!ctx) {
        self.postMessage({ type: 'unsupported', id: msg.id })
        return
      }
      const layerMap = new Map<number, LottieLayer>()
      for (const l of doc.layers) {
        if (l.ind !== undefined) layerMap.set(l.ind, l)
      }
      const assetMap = new Map<string, LottieAsset>()
      if (Array.isArray(doc.assets)) {
        for (const a of doc.assets) {
          if (a.id) assetMap.set(a.id, a)
        }
      }

      const anim: MountedAnim = {
        id: msg.id,
        canvas: msg.canvas,
        ctx,
        doc,
        layerMap,
        assetMap,
        dpr: msg.dpr || 1,
        loop: msg.loop !== false,
        playing: msg.autoplay !== false,
        frame: doc.ip || 0,
        lastTime: 0,
        rafId: null,
      }
      animations.set(msg.id, anim)
      drawFrame(anim)
      if (anim.playing) {
        scheduleTick(anim)
      }
      self.postMessage({ type: 'ready', id: msg.id })
    }

    if (msg.animationData) {
      handleDoc(msg.animationData)
    } else if (msg.tgsBytes) {
      decompressTgsBuffer(msg.tgsBytes)
        .then(handleDoc)
        .catch(() => self.postMessage({ type: 'unsupported', id: msg.id }))
    } else {
      self.postMessage({ type: 'unsupported', id: msg.id })
    }
    return
  }

  const anim = animations.get(msg.id)
  if (!anim) return

  if (msg.type === 'play') {
    if (!anim.playing) {
      anim.playing = true
      anim.lastTime = 0
      scheduleTick(anim)
    }
  } else if (msg.type === 'pause') {
    stopAnim(anim)
  } else if (msg.type === 'resize') {
    const dpr = msg.dpr || anim.dpr || 1
    anim.dpr = dpr
    anim.canvas.width = Math.max(1, Math.round(msg.width * dpr))
    anim.canvas.height = Math.max(1, Math.round(msg.height * dpr))
    drawFrame(anim)
  } else if (msg.type === 'destroy') {
    stopAnim(anim)
    animations.delete(msg.id)
  }
})
