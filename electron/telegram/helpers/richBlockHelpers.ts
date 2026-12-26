import {
  InlineButton,
  RichMessagePayload,
  RichBlock,
  RichTableBlock,
  RichTableCell,
  RichTableRow,
  RichTextNode,
} from '../types'

function mapRichButtonStyle(rawStyle: any): 'primary' | 'danger' | 'success' | 'link' | undefined {
  if (!rawStyle) return undefined
  if (rawStyle.bgSuccess || rawStyle.bg_success) return 'success'
  if (rawStyle.bgDanger || rawStyle.bg_danger) return 'danger'
  if (rawStyle.bgPrimary || rawStyle.bg_primary) return 'primary'
  if (rawStyle.link) return 'link'
  return undefined
}

function mapRichInlineButton(label: string, bType: any, rawStyle: any): InlineButton {
  const btnStyle = mapRichButtonStyle(rawStyle)
  const tName = bType?._ || ''
  if (tName === 'inlineButtonTypeUrl' || tName === 'inlineButtonTypeUrlAuth' || tName === 'inputInlineButtonTypeUrlAuth') {
    return { text: label, type: 'url', url: bType.url, style: btnStyle }
  }
  if (tName === 'inlineButtonTypeWebView') {
    return { text: label, type: 'web_app', url: bType.url, webAppUrl: bType.url, isMiniApp: true, style: btnStyle }
  }
  if (tName === 'inlineButtonTypeCopy') {
    return { text: label, type: 'copy', copyText: bType.copyText ?? bType.copy_text ?? label, style: btnStyle }
  }
  if (tName === 'inlineButtonTypeSwitchInline') {
    return {
      text: label,
      type: 'switch_inline',
      switchInlineQuery: bType.query ?? '',
      switchInlineQueryCurrentChat: Boolean(bType.samePeer ?? bType.same_peer),
      style: btnStyle,
    }
  }
  if (tName === 'inlineButtonTypeCallback') {
    const b64 = bType.data ? Buffer.from(bType.data).toString('base64') : ''
    return { text: label, type: 'callback', data: b64, style: btnStyle }
  }
  if (tName === 'inlineButtonTypeDisabled') {
    return { text: label, type: 'disabled', style: btnStyle }
  }
  if (tName === 'inlineButtonTypeUserProfile') {
    const userId = bType.userId ?? bType.user_id
    return { text: label, type: 'url', url: userId ? `tg://user?id=${userId}` : undefined, style: btnStyle }
  }
  return { text: label, type: 'callback', style: btnStyle }
}

function hasRichStructure(nodes: RichTextNode[]): boolean {
  return nodes.some((n) => n.type !== 'text')
}

export function extractRichTextNodes(rt: any): RichTextNode[] {
  if (!rt) return []
  if (typeof rt === 'string') return rt ? [{ type: 'text', text: rt }] : []
  if (Array.isArray(rt)) return rt.flatMap(extractRichTextNodes)

  const t = rt._ || rt.type || ''
  switch (t) {
    case 'textEmpty':
      return []
    case 'textPlain':
      return rt.text ? [{ type: 'text', text: String(rt.text) }] : []
    case 'textBold': {
      const children = extractRichTextNodes(rt.text)
      return children.length ? [{ type: 'bold', children }] : []
    }
    case 'textItalic': {
      const children = extractRichTextNodes(rt.text)
      return children.length ? [{ type: 'italic', children }] : []
    }
    case 'textUnderline': {
      const children = extractRichTextNodes(rt.text)
      return children.length ? [{ type: 'underline', children }] : []
    }
    case 'textStrike': {
      const children = extractRichTextNodes(rt.text)
      return children.length ? [{ type: 'strike', children }] : []
    }
    case 'textMarked': {
      const children = extractRichTextNodes(rt.text)
      return children.length ? [{ type: 'marked', children }] : []
    }
    case 'textSpoiler': {
      const children = extractRichTextNodes(rt.text)
      return children.length ? [{ type: 'spoiler', children }] : []
    }
    case 'textFixed': {
      const text = extractRichText(rt.text)
      return text ? [{ type: 'fixed', text }] : []
    }
    case 'textUrl': {
      const children = extractRichTextNodes(rt.text)
      const text = extractRichText(rt.text) || String(rt.url || '')
      return rt.url ? [{ type: 'url', text, url: String(rt.url), children }] : children
    }
    case 'textAutoUrl': {
      const text = extractRichText(rt.text)
      return text ? [{ type: 'url', text, url: text }] : []
    }
    case 'textMention': {
      const children = extractRichTextNodes(rt.text)
      const text = extractRichText(rt.text)
      return text ? [{ type: 'mention', text, children }] : []
    }
    case 'textHashtag': {
      const children = extractRichTextNodes(rt.text)
      const text = extractRichText(rt.text)
      return text ? [{ type: 'hashtag', text, children }] : []
    }
    case 'textBotCommand': {
      const children = extractRichTextNodes(rt.text)
      const text = extractRichText(rt.text)
      return text ? [{ type: 'bot_command', text, children }] : []
    }
    case 'textBankCard': {
      const text = extractRichText(rt.text)
      return text ? [{ type: 'bank_card', text }] : []
    }
    case 'textEmail':
    case 'textAutoEmail': {
      const text = extractRichText(rt.text) || String(rt.email || '')
      return text ? [{ type: 'email', text }] : []
    }
    case 'textPhone':
    case 'textAutoPhone': {
      const text = extractRichText(rt.text) || String(rt.phone || '')
      return text ? [{ type: 'phone', text }] : []
    }
    case 'textCustomEmoji': {
      const docId = rt.documentId ?? rt.document_id
      const alt = rt.alt || ''
      if (docId != null) return [{ type: 'custom_emoji', documentId: String(docId), alt }]
      return alt ? [{ type: 'text', text: alt }] : []
    }
    case 'textButton': {
      const children = extractRichTextNodes(rt.text)
      const label = extractRichText(rt.text)
      const button = mapRichInlineButton(label, rt.type, rt.style)
      return [{ type: 'button', button, children: children.length ? children : undefined }]
    }
    case 'textConcat':
      return Array.isArray(rt.texts) ? rt.texts.flatMap(extractRichTextNodes) : []
    case 'textAnchor':
    case 'textSubscript':
    case 'textSuperscript':
    case 'textMentionName':
      return extractRichTextNodes(rt.text)
    default:
      if (rt.text !== undefined) return extractRichTextNodes(rt.text)
      return []
  }
}

function maybeRichNodes(rt: any): RichTextNode[] | undefined {
  const nodes = extractRichTextNodes(rt)
  return nodes.length > 0 && hasRichStructure(nodes) ? nodes : undefined
}

export function extractRichText(rt: any): string {
  if (!rt) return ''
  if (typeof rt === 'string') return rt
  if (Array.isArray(rt)) return rt.map(extractRichText).join('')
  const t = rt._ || rt.type || ''
  if (t === 'textEmpty') return ''
  if (t === 'textPlain') return rt.text || ''
  if (t === 'textCustomEmoji') return rt.alt || ''
  if (t === 'textEmail') return extractRichText(rt.text) || rt.email || ''
  if (t === 'textPhone') return extractRichText(rt.text) || rt.phone || ''
  if (t === 'textConcat') {
    return Array.isArray(rt.texts) ? rt.texts.map(extractRichText).join('') : ''
  }
  if (rt.text !== undefined) return extractRichText(rt.text)
  return ''
}

export function parsePageBlock(b: any): RichBlock | null {
  if (!b) return null
  const type = b._ || b.type
  if (type === 'pageBlockTable') {
    const title = extractRichText(b.title)
    const titleRichNodes = maybeRichNodes(b.title)
    const rows: RichTableRow[] = []
    if (Array.isArray(b.rows)) {
      for (const r of b.rows) {
        const cells: RichTableCell[] = []
        if (Array.isArray(r.cells)) {
          for (const c of r.cells) {
            cells.push({
              text: extractRichText(c.text),
              richNodes: maybeRichNodes(c.text),
              isHeader: Boolean(c.header),
              align: c.align_center || c.alignCenter ? 'center' : (c.align_right || c.alignRight ? 'right' : 'left'),
              valign: c.valign_bottom || c.valignBottom || c.valBottom ? 'bottom' : (c.valign_middle || c.valignMiddle || c.valMiddle ? 'middle' : 'top'),
              colspan: c.colspan || 1,
              rowspan: c.rowspan || 1,
            })
          }
        }
        rows.push({ cells })
      }
    }
    return {
      type: 'table',
      title: title || undefined,
      titleRichNodes,
      rows,
      bordered: Boolean(b.bordered),
      striped: Boolean(b.striped),
      compact: Boolean(b.compact),
    }
  }
  if (type === 'pageBlockDetails') {
    const title = extractRichText(b.title)
    const subBlocks: RichBlock[] = []
    if (Array.isArray(b.blocks)) {
      for (const sb of b.blocks) {
        const parsed = parsePageBlock(sb)
        if (parsed) subBlocks.push(parsed)
      }
    }
    return {
      type: 'details',
      title: title || 'Details',
      open: Boolean(b.open),
      blocks: subBlocks,
    }
  }
  if (type === 'pageBlockHeader' || type === 'pageBlockTitle' || type === 'pageBlockHeading1' || type === 'pageBlockHeading2') {
    return { type: 'header', text: extractRichText(b.text), richNodes: maybeRichNodes(b.text) }
  }
  if (
    type === 'pageBlockSubheader' ||
    type === 'pageBlockSubtitle' ||
    type === 'pageBlockKicker' ||
    type === 'pageBlockHeading3' ||
    type === 'pageBlockHeading4' ||
    type === 'pageBlockHeading5' ||
    type === 'pageBlockHeading6'
  ) {
    return { type: 'subheader', text: extractRichText(b.text), richNodes: maybeRichNodes(b.text) }
  }
  if (type === 'pageBlockParagraph' || type === 'pageBlockFooter') {
    return { type: 'paragraph', text: extractRichText(b.text), richNodes: maybeRichNodes(b.text) }
  }
  if (type === 'pageBlockPreformatted') {
    return { type: 'pre', text: extractRichText(b.text), language: b.language || undefined }
  }
  if (type === 'pageBlockMath') {
    return { type: 'pre', text: b.source || '', language: 'latex' }
  }
  if (type === 'pageBlockThinking') {
    return { type: 'thinking', text: extractRichText(b.text), collapsed: false }
  }
  if (type === 'pageBlockDivider') {
    return { type: 'divider' }
  }
  if (type === 'pageBlockBlockquote' || type === 'pageBlockPullquote') {
    return {
      type: 'blockquote',
      text: extractRichText(b.text),
      richNodes: maybeRichNodes(b.text),
      caption: extractRichText(b.caption) || undefined,
    }
  }
  if (type === 'pageBlockBlockquoteBlocks') {
    const nestedTexts: string[] = []
    if (Array.isArray(b.blocks)) {
      for (const nb of b.blocks) {
        const parsed = parsePageBlock(nb)
        if (parsed && 'text' in parsed && typeof parsed.text === 'string' && parsed.text) {
          nestedTexts.push(parsed.text)
        }
      }
    }
    return {
      type: 'blockquote',
      text: nestedTexts.join('\n'),
      caption: extractRichText(b.caption) || undefined,
    }
  }
  if (type === 'pageBlockList' || type === 'pageBlockOrderedList') {
    const items: string[] = []
    if (Array.isArray(b.items)) {
      for (const item of b.items) {
        items.push(extractRichText(item.text || item))
      }
    }
    return {
      type: 'list',
      ordered: Boolean(b.ordered || type === 'pageBlockOrderedList'),
      items,
    }
  }
  if (type === 'pageBlockPhoto') {
    return {
      type: 'photo',
      url: b.url || undefined,
      photoId: b.photoId != null ? String(b.photoId) : undefined,
      caption: extractRichText(b.caption?.text || b.caption) || undefined,
      spoiler: Boolean(b.spoiler),
    }
  }
  if (type === 'pageBlockVideo') {
    return {
      type: 'video',
      videoId: b.videoId != null ? String(b.videoId) : undefined,
      caption: extractRichText(b.caption?.text || b.caption) || undefined,
      spoiler: Boolean(b.spoiler),
    }
  }
  if (type === 'pageBlockDocument') {
    return {
      type: 'document',
      documentId: b.documentId != null ? String(b.documentId) : undefined,
      caption: extractRichText(b.caption?.text || b.caption) || undefined,
    }
  }
  if (type === 'pageBlockAudio') {
    const cap = extractRichText(b.caption?.text || b.caption)
    return cap ? { type: 'paragraph', text: `🎵 ${cap}` } : null
  }
  if (type === 'pageBlockButtonRow' && Array.isArray(b.buttons)) {
    const buttons: InlineButton[] = []
    for (const pb of b.buttons) {
      if (!pb) continue
      const label = extractRichText(pb.text) || String(pb.text || '')
      const mapped = mapRichInlineButton(label, pb.type, pb.style)
      if (label || mapped.type !== 'callback') {
        buttons.push(mapped)
      }
    }
    if (buttons.length > 0) {
      const align = b.alignCenter || b.align_center ? 'center' : (b.alignRight || b.align_right ? 'right' : 'left')
      return { type: 'buttons', align, buttons }
    }
  }
  return null
}

export function extractRichMessagePayload(m: any): RichMessagePayload | undefined {
  if (!m) return undefined
  const richObj = m.richMessage || m.rich_message
  const rawBlocks =
    richObj?.blocks ||
    m.media?.webpage?.cachedPage?.blocks ||
    m.media?.webpage?.cached_page?.blocks ||
    m.media?.webPage?.cachedPage?.blocks ||
    (m as any).cachedPage?.blocks

  if (Array.isArray(rawBlocks) && rawBlocks.length > 0) {
    const blocks: RichBlock[] = []
    for (const rb of rawBlocks) {
      const parsed = parsePageBlock(rb)
      if (parsed) blocks.push(parsed)
    }
    if (blocks.length > 0) {
      return { blocks, rtl: typeof richObj?.rtl === 'boolean' ? richObj.rtl : undefined }
    }
  }
  return undefined
}

export function parseMarkdownTable(text: string): RichTableBlock | null {
  if (!text || !text.includes('|')) return null
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean)
  const tableLines = lines.filter((l) => l.startsWith('|') && l.endsWith('|'))
  if (tableLines.length < 2) return null

  const rows: RichTableRow[] = []
  let hasSeparator = false

  for (let i = 0; i < tableLines.length; i++) {
    const line = tableLines[i]
    if (/^\|(\s*:?-+:?\s*\|)+$/.test(line)) {
      hasSeparator = true
      continue
    }

    const rawCells = line.slice(1, -1).split('|')
    const isFirstRow = rows.length === 0
    const cells: RichTableCell[] = rawCells.map((c) => ({
      text: c.trim(),
      isHeader: isFirstRow && hasSeparator,
      align: 'center',
    }))
    rows.push({ cells })
  }

  if (hasSeparator && rows.length > 0) {
    rows[0].cells.forEach((c) => (c.isHeader = true))
  }

  if (rows.length >= 2) {
    return {
      type: 'table',
      rows,
      bordered: true,
      striped: true,
    }
  }
  return null
}
