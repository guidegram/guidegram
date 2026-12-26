import { isRTL, detectTextDirection } from '../textUtils'
import {
  HeaderBlock,
  PageListItem,
  PageTableCell,
  PageTableRow,
  ParagraphBlock,
  ParsedPageBlock,
  ParsedRichMessage,
} from './contracts'
import { formatPublishDate, parseRichText } from './richText'

export { formatPublishDate, parseRichText }

export function parsePageBlock(raw: any): ParsedPageBlock | null {
  if (!raw) return null
  const constructor = raw._ || raw.type || ''

  switch (constructor) {
    case 'pageBlockHeader':
    case 'header':
      return {
        type: 'header',
        text: parseRichText(raw.text),
        richNodes: Array.isArray(raw.richNodes) ? raw.richNodes : undefined,
        level: raw.level || 1,
      }

    case 'pageBlockSubheader':
    case 'subheader':
      return {
        type: 'subheader',
        text: parseRichText(raw.text),
        richNodes: Array.isArray(raw.richNodes) ? raw.richNodes : undefined,
        level: raw.level || 2,
      }

    case 'pageBlockParagraph':
    case 'paragraph':
      return {
        type: 'paragraph',
        text: parseRichText(raw.text),
        richNodes: Array.isArray(raw.richNodes) ? raw.richNodes : undefined,
        entities: raw.entities,
      }

    case 'pageBlockList':
    case 'pageBlockOrderedList':
    case 'list': {
      const isOrdered = constructor === 'pageBlockOrderedList' || Boolean(raw.ordered)
      const rawItems = Array.isArray(raw.items) ? raw.items : []
      const items: PageListItem[] = rawItems.map((it: any) => {
        if (typeof it === 'string') return { text: it }
        if (it._ === 'pageListItemText' || it.text) {
          return {
            text: parseRichText(it.text),
            checked: Boolean(it.checked),
            checkbox: Boolean(it.checkbox),
          }
        }
        if (it._ === 'pageListItemBlocks' && Array.isArray(it.blocks)) {
          const subBlocks = it.blocks.map(parsePageBlock).filter(Boolean) as ParsedPageBlock[]
          return {
            text: parseRichText(it.text) || '',
            checked: Boolean(it.checked),
            checkbox: Boolean(it.checkbox),
            subBlocks,
          }
        }
        return { text: parseRichText(it) }
      })
      return {
        type: 'list',
        ordered: isOrdered,
        items,
        reversed: Boolean(raw.reversed),
        start: raw.start,
      }
    }

    case 'pageBlockTable':
    case 'table': {
      const rawRows = Array.isArray(raw.rows) ? raw.rows : []
      const rows: PageTableRow[] = rawRows.map((r: any) => {
        const rawCells = Array.isArray(r.cells) ? r.cells : Array.isArray(r) ? r : []
        const cells: PageTableCell[] = rawCells.map((c: any) => {
          if (typeof c === 'string') return { text: c }
          return {
            text: parseRichText(c.text ?? c),
            richNodes: Array.isArray(c.richNodes) ? c.richNodes : undefined,
            isHeader: Boolean(c.header || c.isHeader),
            align: c.align_center ? 'center' : c.align_right ? 'right' : c.align || 'left',
            valign: c.valign_middle ? 'middle' : c.valign_bottom ? 'bottom' : c.valign || 'top',
            colspan: c.colspan,
            rowspan: c.rowspan,
          }
        })
        return { cells }
      })
      return {
        type: 'table',
        title: raw.title ? parseRichText(raw.title) : undefined,
        titleRichNodes: Array.isArray(raw.titleRichNodes) ? raw.titleRichNodes : undefined,
        bordered: raw.bordered !== false,
        striped: Boolean(raw.striped),
        compact: Boolean(raw.compact),
        rows,
      }
    }

    case 'pageBlockPhoto':
    case 'photo':
      return {
        type: 'photo',
        url: raw.url,
        photoId: raw.photo_id ? String(raw.photo_id) : raw.photoId ? String(raw.photoId) : undefined,
        caption: raw.caption ? parseRichText(raw.caption.text || raw.caption) : undefined,
        credit: raw.caption?.credit ? parseRichText(raw.caption.credit) : undefined,
        webpageId: raw.webpage_id ? String(raw.webpage_id) : undefined,
        spoiler: Boolean(raw.spoiler),
        width: raw.w || raw.width,
        height: raw.h || raw.height,
      }

    case 'pageBlockVideo':
    case 'video':
      return {
        type: 'video',
        url: raw.url,
        videoId: raw.video_id ? String(raw.video_id) : raw.videoId ? String(raw.videoId) : undefined,
        caption: raw.caption ? parseRichText(raw.caption.text || raw.caption) : undefined,
        credit: raw.caption?.credit ? parseRichText(raw.caption.credit) : undefined,
        autoplay: Boolean(raw.autoplay),
        loop: Boolean(raw.loop),
        spoiler: Boolean(raw.spoiler),
        width: raw.w || raw.width,
        height: raw.h || raw.height,
      }

    case 'pageBlockEmbed':
    case 'pageBlockEmbedPost':
    case 'embed':
      return {
        type: 'embed',
        url: raw.url,
        html: raw.html,
        posterUrl: raw.poster_url || raw.posterUrl,
        posterPhotoId: raw.poster_photo_id ? String(raw.poster_photo_id) : undefined,
        caption: raw.caption ? parseRichText(raw.caption.text || raw.caption) : undefined,
        credit: raw.caption?.credit ? parseRichText(raw.caption.credit) : undefined,
        fullWidth: Boolean(raw.full_width || raw.fullWidth),
        allowScrolling: Boolean(raw.allow_scrolling || raw.allowScrolling),
        width: raw.w || raw.width || 640,
        height: raw.h || raw.height || 360,
      }

    case 'pageBlockAuthorDate':
    case 'author_date':
      return {
        type: 'author_date',
        author: parseRichText(raw.author),
        publishedDate: raw.published_date || raw.publishedDate,
        formattedDate: formatPublishDate(raw.published_date || raw.publishedDate),
      }

    case 'pageBlockBlockquote':
    case 'blockquote':
      return {
        type: 'blockquote',
        text: parseRichText(raw.text),
        richNodes: Array.isArray(raw.richNodes) ? raw.richNodes : undefined,
        caption: raw.caption ? parseRichText(raw.caption) : undefined,
        collapsed: Boolean(raw.collapsed),
      }

    case 'pageBlockPreformatted':
    case 'pre':
      return { type: 'pre', text: parseRichText(raw.text), language: raw.language || 'code' }

    case 'pageBlockDetails':
    case 'details': {
      const nestedRaw = Array.isArray(raw.blocks) ? raw.blocks : []
      const blocks = nestedRaw.map(parsePageBlock).filter(Boolean) as ParsedPageBlock[]
      return { type: 'details', title: parseRichText(raw.title), open: Boolean(raw.open), blocks }
    }

    case 'pageBlockDivider':
    case 'divider':
      return { type: 'divider' }

    case 'pageBlockThinking':
    case 'thinking':
      return {
        type: 'thinking',
        text: parseRichText(raw.text),
        collapsed: raw.collapsed !== false,
        durationSeconds: raw.duration_seconds || raw.durationSeconds,
      }

    case 'buttons':
      return {
        type: 'buttons',
        align: raw.align || 'left',
        buttons: Array.isArray(raw.buttons) ? raw.buttons : [],
      }

    case 'pageBlockDocument':
    case 'document':
      return {
        type: 'document',
        documentId: raw.documentId ? String(raw.documentId) : undefined,
        caption: raw.caption ? parseRichText(raw.caption?.text || raw.caption) : undefined,
      }

    default:
      if (raw.text) return { type: 'paragraph', text: parseRichText(raw.text) }
      return null
  }
}

export function parseRichMessage(input: any): ParsedRichMessage {
  if (!input) return { blocks: [] }

  if (typeof input === 'string') {
    const trimmed = input.trim()
    if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
      try {
        return parseRichMessage(JSON.parse(trimmed))
      } catch {}
    }
    return {
      rtl: isRTL(trimmed),
      rawText: trimmed,
      blocks: [{ type: 'paragraph', text: trimmed }],
    }
  }

  const rawBlocks = Array.isArray(input.blocks) ? input.blocks : Array.isArray(input) ? input : []
  const parsedBlocks = rawBlocks.map(parsePageBlock).filter(Boolean) as ParsedPageBlock[]

  let rtl = input.rtl
  if (rtl === undefined && parsedBlocks.length > 0) {
    const firstTextBlock = parsedBlocks.find(
      (b) => b.type === 'paragraph' || b.type === 'header' || b.type === 'subheader' || b.type === 'blockquote'
    ) as HeaderBlock | ParagraphBlock | undefined
    if (firstTextBlock && firstTextBlock.text) {
      rtl = detectTextDirection(firstTextBlock.text) === 'rtl'
    } else {
      const photoWithCaption = parsedBlocks.find((b) => b.type === 'photo' && b.caption) as
        | { caption?: string }
        | undefined
      if (photoWithCaption?.caption) {
        rtl = detectTextDirection(photoWithCaption.caption) === 'rtl'
      }
    }
  }

  return {
    rtl: Boolean(rtl),
    blocks: parsedBlocks,
    rawText: input.rawText || (parsedBlocks[0] && 'text' in parsedBlocks[0] ? parsedBlocks[0].text : undefined),
  }
}
