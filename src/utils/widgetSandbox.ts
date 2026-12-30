/**
 * Isolated HTML Widget Sandbox (`twidget` / `widget-sandbox` / `nova-safe` parity)
 * Enforces strict CSP, pre-mount static DOM nesting & SVG <use> expansion bounds,
 * script size/timeout caps, and dangerous redirect/frame-escape stripping.
 */

export const WIDGET_STRICT_CSP =
  "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'"

export const WIDGET_SANDBOX_ATTR = 'allow-scripts'
export const WIDGET_MAX_DOM_DEPTH = 1024
export const WIDGET_MAX_SVG_USE_EXPANSION = 10_000
export const WIDGET_MAX_HTML_BYTES = 512 * 1024
export const WIDGET_MAX_SCRIPT_BYTES = 128 * 1024
export const WIDGET_SCRIPT_TIMEOUT_MS = 1500

export interface WidgetSandboxStats {
  htmlBytes: number
  scriptBytes: number
  maxDomDepth: number
  svgUseExpansionCount: number
  strippedPatterns: string[]
}

export interface WidgetSanitizeResult {
  ok: boolean
  html: string
  reason?: string
  stats: WidgetSandboxStats
}

export interface WidgetSrcDocResult {
  ok: boolean
  srcDoc: string
  reason?: string
  stats: WidgetSandboxStats
}

const VOID_HTML_TAGS = new Set([
  'area',
  'base',
  'br',
  'col',
  'embed',
  'hr',
  'img',
  'input',
  'link',
  'meta',
  'param',
  'source',
  'track',
  'wbr',
])

const DANGEROUS_CONTAINER_TAGS = new Set([
  'iframe',
  'frame',
  'frameset',
  'object',
  'embed',
  'applet',
  'portal',
])

function utf8ByteLength(input: string): number {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(input).byteLength
  }
  return input.length * 2
}

/**
 * Strips dangerous meta http-equiv (refresh/redirect/CSP override), base tags,
 * nested frame/plugin tags, javascript:/data:text/html URIs, and parent-frame escape patterns.
 */
function stripDangerousWidgetPatterns(
  rawHtml: string,
  strippedPatterns: string[]
): { cleaned: string; scriptBytes: number } {
  let cleaned = rawHtml

  const mark = (label: string) => {
    if (!strippedPatterns.includes(label)) strippedPatterns.push(label)
  }

  // 1. Strip any <meta ... http-equiv=...> (prevents refresh/redirect or CSP weakening)
  const metaRegex = /<meta\b[^>]*\bhttp-equiv\b[^>]*>/gi
  if (metaRegex.test(cleaned)) {
    mark('meta-http-equiv')
    cleaned = cleaned.replace(metaRegex, '')
  }

  // 2. Strip <base ...>
  const baseRegex = /<base\b[^>]*>/gi
  if (baseRegex.test(cleaned)) {
    mark('base-tag')
    cleaned = cleaned.replace(baseRegex, '')
  }

  // 3. Strip nested frame/plugin containers
  for (const tag of DANGEROUS_CONTAINER_TAGS) {
    const pairRegex = new RegExp(`<${tag}\\b[^>]*>[\\s\\S]*?<\\/${tag}>`, 'gi')
    const singleRegex = new RegExp(`<${tag}\\b[^>]*\\/?>`, 'gi')
    if (pairRegex.test(cleaned) || singleRegex.test(cleaned)) {
      mark(`tag-${tag}`)
      cleaned = cleaned.replace(pairRegex, '').replace(singleRegex, '')
    }
  }

  // 4. Neutralize dangerous URI schemes in attributes
  const dangerousUriAttrRegex =
    /(\b(?:href|src|action|formaction|poster|xlink:href)\s*=\s*)(["'])\s*(?:javascript:|vbscript:|file:|data:\s*text\/html|data:\s*application\/xhtml\+xml)[\s\S]*?\2/gi
  if (dangerousUriAttrRegex.test(cleaned)) {
    mark('dangerous-uri-attr')
    cleaned = cleaned.replace(dangerousUriAttrRegex, '$1$2#$2')
  }
  const unquotedDangerousUriAttrRegex =
    /(\b(?:href|src|action|formaction|poster|xlink:href)\s*=\s*)(?:javascript:|vbscript:|file:|data:\s*text\/html)[^\s>]*/gi
  if (unquotedDangerousUriAttrRegex.test(cleaned)) {
    mark('dangerous-uri-attr')
    cleaned = cleaned.replace(unquotedDangerousUriAttrRegex, '$1"#"')
  }

  // 5. Neutralize parent/top-frame escape tokens inside inline scripts & event handlers
  const escapePatterns: Array<[RegExp, string, string]> = [
    [/\bwindow\s*\.\s*top\b/gi, 'void 0', 'window.top'],
    [/\bself\s*\.\s*top\b/gi, 'void 0', 'self.top'],
    [/\btop\s*\.\s*location\b/gi, 'void 0', 'top.location'],
    [/\bparent\s*\.\s*location\b/gi, 'void 0', 'parent.location'],
    [/\bwindow\s*\.\s*parent\s*\.\s*location\b/gi, 'void 0', 'window.parent.location'],
    [/\bparent\s*\.\s*document\b/gi, 'void 0', 'parent.document'],
    [/\btop\s*\.\s*document\b/gi, 'void 0', 'top.document'],
    [/\b(?:window\s*\.\s*)?frameElement\b/gi, 'null', 'frameElement'],
    [/\bdocument\s*\.\s*domain\b/gi, '""', 'document.domain'],
    [/\bwindow\s*\.\s*open\s*\(/gi, '(function(){return null;})(', 'window.open'],
    [/\bparent\s*\.\s*postMessage\b/gi, 'void 0', 'parent.postMessage'],
    [/\btop\s*\.\s*postMessage\b/gi, 'void 0', 'top.postMessage'],
  ]

  for (const [pattern, replacement, label] of escapePatterns) {
    if (pattern.test(cleaned)) {
      mark(label)
      cleaned = cleaned.replace(pattern, replacement)
    }
  }

  // 6. Measure total inline <script> byte budget
  let scriptBytes = 0
  const scriptRegex = /<script\b[^>]*>([\s\S]*?)<\/script>/gi
  let match: RegExpExecArray | null
  while ((match = scriptRegex.exec(cleaned)) !== null) {
    scriptBytes += utf8ByteLength(match[1] || '')
  }

  return { cleaned, scriptBytes }
}

/**
 * Iterative (loop-based, zero-recursion) HTML/SVG tag depth & SVG <use> fan-out analyzer.
 * Matches `widget-sandbox` 1024 DOM nesting cap and `twidget` <= 10,000 <use> expansion budget.
 */
function measureDomAndSvgUseBounds(html: string): {
  maxDomDepth: number
  svgUseExpansionCount: number
  depthExceeded: boolean
  svgBudgetExceeded: boolean
} {
  const tagStack: string[] = []
  let maxDomDepth = 0
  let depthExceeded = false

  // Track SVG symbol/group definitions & their direct <use> targets for iterative fan-out expansion
  const defStack: Array<{ id: string; tag: string; depth: number }> = []
  const defChildren = new Map<string, string[]>()
  const topLevelUses: string[] = []
  let directUseCount = 0

  const tagRegex = /<!--[\s\S]*?-->|<(\/?)([a-zA-Z][a-zA-Z0-9:-]*)([^>]*)>/g
  let match: RegExpExecArray | null

  while ((match = tagRegex.exec(html)) !== null) {
    if (!match[2]) continue // HTML comment
    const isClose = match[1] === '/'
    const tag = match[2].toLowerCase()
    const attrs = match[3] || ''
    const selfClosing = attrs.trimEnd().endsWith('/')

    if (isClose) {
      for (let i = tagStack.length - 1; i >= 0; i--) {
        if (tagStack[i] === tag) {
          tagStack.length = i
          break
        }
      }
      while (defStack.length > 0 && defStack[defStack.length - 1].depth >= tagStack.length) {
        defStack.pop()
      }
      continue
    }

    // Extract id & href/xlink:href attributes when relevant
    let idAttr: string | null = null
    if (tag === 'g' || tag === 'symbol' || tag === 'defs') {
      const idMatch = /\bid\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s>]+))/i.exec(attrs)
      idAttr = idMatch ? (idMatch[1] || idMatch[2] || idMatch[3] || null) : null
    }

    if (tag === 'use') {
      directUseCount++
      if (directUseCount > WIDGET_MAX_SVG_USE_EXPANSION) {
        return {
          maxDomDepth,
          svgUseExpansionCount: directUseCount,
          depthExceeded,
          svgBudgetExceeded: true,
        }
      }
      const hrefMatch =
        /\b(?:xlink:)?href\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s>]+))/i.exec(attrs)
      const rawRef = hrefMatch ? (hrefMatch[1] || hrefMatch[2] || hrefMatch[3] || '') : ''
      const targetId = rawRef.startsWith('#') ? rawRef.slice(1) : ''
      if (targetId) {
        if (defStack.length > 0) {
          const parentDef = defStack[defStack.length - 1].id
          let list = defChildren.get(parentDef)
          if (!list) {
            list = []
            defChildren.set(parentDef, list)
          }
          list.push(targetId)
        } else {
          topLevelUses.push(targetId)
        }
      }
    }

    if (VOID_HTML_TAGS.has(tag) || selfClosing) {
      const effectiveDepth = tagStack.length + 1
      if (effectiveDepth > maxDomDepth) maxDomDepth = effectiveDepth
      if (maxDomDepth > WIDGET_MAX_DOM_DEPTH) {
        depthExceeded = true
        break
      }
      continue
    }

    tagStack.push(tag)
    if (tagStack.length > maxDomDepth) maxDomDepth = tagStack.length
    if (maxDomDepth > WIDGET_MAX_DOM_DEPTH) {
      depthExceeded = true
      break
    }

    if (idAttr) {
      defStack.push({ id: idAttr, tag, depth: tagStack.length - 1 })
      if (!defChildren.has(idAttr)) {
        defChildren.set(idAttr, [])
      }
    }
  }

  // Iterative fan-out expansion across top-level <use> references (bounded at 10,000)
  let expandedTotal = directUseCount
  if (!depthExceeded && topLevelUses.length > 0) {
    // Compute expanded cost per definition iteratively with cycle detection
    const queue: Array<{ id: string; trail: Set<string> }> = topLevelUses.map((id) => ({
      id,
      trail: new Set<string>(),
    }))

    while (queue.length > 0) {
      const item = queue.pop()!
      if (item.trail.has(item.id)) {
        // Cyclic SVG <use> reference would expand infinitely
        return {
          maxDomDepth,
          svgUseExpansionCount: WIDGET_MAX_SVG_USE_EXPANSION + 1,
          depthExceeded,
          svgBudgetExceeded: true,
        }
      }
      const children = defChildren.get(item.id)
      if (!children || children.length === 0) continue

      const nextTrail = new Set(item.trail)
      nextTrail.add(item.id)

      for (const childId of children) {
        expandedTotal++
        if (expandedTotal > WIDGET_MAX_SVG_USE_EXPANSION) {
          return {
            maxDomDepth,
            svgUseExpansionCount: expandedTotal,
            depthExceeded,
            svgBudgetExceeded: true,
          }
        }
        if (defChildren.has(childId)) {
          queue.push({ id: childId, trail: nextTrail })
        }
      }
    }
  }

  return {
    maxDomDepth,
    svgUseExpansionCount: expandedTotal,
    depthExceeded,
    svgBudgetExceeded: expandedTotal > WIDGET_MAX_SVG_USE_EXPANSION,
  }
}

export function validateAndSanitizeWidgetHtml(rawHtml: string): WidgetSanitizeResult {
  const input = typeof rawHtml === 'string' ? rawHtml : ''
  const htmlBytes = utf8ByteLength(input)
  const strippedPatterns: string[] = []

  if (htmlBytes > WIDGET_MAX_HTML_BYTES) {
    return {
      ok: false,
      html: '',
      reason: `Widget HTML size (${htmlBytes} B) exceeds ${WIDGET_MAX_HTML_BYTES} B limit`,
      stats: {
        htmlBytes,
        scriptBytes: 0,
        maxDomDepth: 0,
        svgUseExpansionCount: 0,
        strippedPatterns,
      },
    }
  }

  const { cleaned, scriptBytes } = stripDangerousWidgetPatterns(input, strippedPatterns)

  if (scriptBytes > WIDGET_MAX_SCRIPT_BYTES) {
    return {
      ok: false,
      html: '',
      reason: `Widget inline script size (${scriptBytes} B) exceeds ${WIDGET_MAX_SCRIPT_BYTES} B limit`,
      stats: {
        htmlBytes,
        scriptBytes,
        maxDomDepth: 0,
        svgUseExpansionCount: 0,
        strippedPatterns,
      },
    }
  }

  const bounds = measureDomAndSvgUseBounds(cleaned)
  const stats: WidgetSandboxStats = {
    htmlBytes,
    scriptBytes,
    maxDomDepth: bounds.maxDomDepth,
    svgUseExpansionCount: bounds.svgUseExpansionCount,
    strippedPatterns,
  }

  if (bounds.depthExceeded) {
    return {
      ok: false,
      html: '',
      reason: `Widget DOM nesting depth (${bounds.maxDomDepth}) exceeds ${WIDGET_MAX_DOM_DEPTH} limit`,
      stats,
    }
  }

  if (bounds.svgBudgetExceeded) {
    return {
      ok: false,
      html: '',
      reason: `Widget SVG <use> expansion (${bounds.svgUseExpansionCount}) exceeds ${WIDGET_MAX_SVG_USE_EXPANSION} budget`,
      stats,
    }
  }

  return {
    ok: true,
    html: cleaned,
    stats,
  }
}

export function buildWidgetSrcDoc(options: {
  html: string
  publicData?: string
  scriptTimeoutMs?: number
}): WidgetSrcDocResult {
  const validation = validateAndSanitizeWidgetHtml(options.html)
  if (!validation.ok) {
    return {
      ok: false,
      srcDoc: '',
      reason: validation.reason,
      stats: validation.stats,
    }
  }

  const safeInitialData = JSON.stringify(options.publicData || '')
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029')
  const rawTimeout =
    options.scriptTimeoutMs === undefined ? WIDGET_SCRIPT_TIMEOUT_MS : Number(options.scriptTimeoutMs)
  const timeoutMs = Number.isFinite(rawTimeout)
    ? Math.round(Math.max(100, Math.min(10_000, rawTimeout)))
    : WIDGET_SCRIPT_TIMEOUT_MS

  const srcDoc = `<!DOCTYPE html><html><head><meta http-equiv="Content-Security-Policy" content="${WIDGET_STRICT_CSP}"><meta charset="utf-8"><style>body{margin:0;padding:8px;font-family:system-ui,sans-serif;background:transparent;color:#e5e7eb;overflow-wrap:anywhere;}</style><script>
(function(){
  var __done = false;
  var __timer = setTimeout(function(){
    if (!__done) {
      window.parent.postMessage({ type: 'guidegram_widget_timeout', timeoutMs: ${timeoutMs} }, '*');
    }
  }, ${timeoutMs});
  window.addEventListener('DOMContentLoaded', function(){
    __done = true;
    clearTimeout(__timer);
    window.parent.postMessage({ type: 'guidegram_widget_ready' }, '*');
  });
  window.onerror = function(msg){
    window.parent.postMessage({ type: 'guidegram_widget_error', message: String(msg || 'Widget script error') }, '*');
    return true;
  };
  try { window.open = function(){ return null; }; } catch(_e) {}
  window.Telegram = {
    WebApp: {
      initData: ${safeInitialData},
      sendData: function(data) {
        window.parent.postMessage({ type: 'guidegram_widget_query', data: String(data).slice(0, 65536) }, '*');
      }
    }
  };
})();
</script></head><body>${validation.html}</body></html>`

  return {
    ok: true,
    srcDoc,
    stats: validation.stats,
  }
}
