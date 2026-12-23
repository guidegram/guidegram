import {
  InlineButton,
  RichMessagePayload,
  RichBlock,
  RichTableBlock,
  RichTableCell,
  RichTableRow,
} from '../types'

export function extractRichText(rt: any): string {
  if (!rt) return ''
  if (typeof rt === 'string') return rt
  if (Array.isArray(rt)) return rt.map(extractRichText).join('')
  if (rt._ === 'textPlain' || rt.type === 'textPlain') return rt.text || ''
  if (rt._ === 'textBold' || rt.type === 'textBold') return extractRichText(rt.text)
  if (rt._ === 'textItalic' || rt.type === 'textItalic') return extractRichText(rt.text)
  if (rt._ === 'textUnderline' || rt.type === 'textUnderline') return extractRichText(rt.text)
  if (rt._ === 'textStrike' || rt.type === 'textStrike') return extractRichText(rt.text)
  if (rt._ === 'textFixed' || rt.type === 'textFixed') return extractRichText(rt.text)
  if (rt._ === 'textUrl' || rt.type === 'textUrl') return extractRichText(rt.text)
  if (rt._ === 'textConcat' || rt.type === 'textConcat') {
    return Array.isArray(rt.texts) ? rt.texts.map(extractRichText).join('') : ''
  }
  if (rt.text) return extractRichText(rt.text)
  return ''
}

export function parsePageBlock(b: any): RichBlock | null {
  if (!b) return null
  const type = b._ || b.type
  if (type === 'pageBlockTable') {
    const title = extractRichText(b.title)
    const rows: RichTableRow[] = []
    if (Array.isArray(b.rows)) {
      for (const r of b.rows) {
        const cells: RichTableCell[] = []
        if (Array.isArray(r.cells)) {
          for (const c of r.cells) {
            cells.push({
              text: extractRichText(c.text),
              isHeader: Boolean(c.header),
              align: c.align_center || c.alignCenter ? 'center' : (c.align_right || c.alignRight ? 'right' : 'left'),
              valign: c.val_top || c.valTop ? 'top' : (c.val_middle || c.valMiddle ? 'middle' : 'bottom'),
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
      rows,
      bordered: Boolean(b.bordered),
      striped: Boolean(b.striped),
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
    return { type: 'header', text: extractRichText(b.text) }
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
    return { type: 'subheader', text: extractRichText(b.text) }
  }
  if (type === 'pageBlockParagraph' || type === 'pageBlockFooter') {
    return { type: 'paragraph', text: extractRichText(b.text) }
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
      const rawStyle = pb.style
      let btnStyle: 'primary' | 'danger' | 'success' | undefined = undefined
      if (rawStyle) {
        if (rawStyle.bgSuccess) btnStyle = 'success'
        else if (rawStyle.bgDanger) btnStyle = 'danger'
        else if (rawStyle.bgPrimary) btnStyle = 'primary'
      }
      const bType = pb.type
      const tName = bType?._ || ''
      if (tName === 'inlineButtonTypeUrl' || tName === 'inlineButtonTypeUrlAuth') {
        buttons.push({ text: label, type: 'url', url: bType.url, style: btnStyle })
      } else if (tName === 'inlineButtonTypeWebView') {
        buttons.push({ text: label, type: 'web_app', url: bType.url, webAppUrl: bType.url, isMiniApp: true, style: btnStyle })
      } else if (tName === 'inlineButtonTypeCopy') {
        buttons.push({ text: label, type: 'copy', copyText: bType.copyText || label, style: btnStyle })
      } else if (tName === 'inlineButtonTypeSwitchInline') {
        buttons.push({
          text: label,
          type: 'switch_inline',
          switchInlineQuery: bType.query ?? '',
          switchInlineQueryCurrentChat: Boolean(bType.samePeer),
          style: btnStyle,
        })
      } else if (tName === 'inlineButtonTypeCallback') {
        const b64 = bType.data ? Buffer.from(bType.data).toString('base64') : ''
        buttons.push({ text: label, type: 'callback', data: b64, style: btnStyle })
      } else if (tName === 'inlineButtonTypeDisabled') {
        buttons.push({ text: label, type: 'disabled', style: btnStyle })
      } else if (label) {
        buttons.push({ text: label, type: 'callback', style: btnStyle })
      }
    }
    if (buttons.length > 0) {
      const align = b.alignCenter ? 'center' : (b.alignRight ? 'right' : 'left')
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
