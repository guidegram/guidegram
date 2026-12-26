import { MessageEntityItem, InlineButton, RichTextNode } from '../../../electron/telegram/types'
export type { RichTextNode }

export type PageBlockType =
  | 'header'
  | 'subheader'
  | 'paragraph'
  | 'list'
  | 'table'
  | 'photo'
  | 'video'
  | 'embed'
  | 'author_date'
  | 'blockquote'
  | 'pre'
  | 'details'
  | 'divider'
  | 'thinking'

export interface PageTableCell {
  text: string
  richNodes?: RichTextNode[]
  isHeader?: boolean
  align?: 'left' | 'center' | 'right'
  valign?: 'top' | 'middle' | 'bottom'
  colspan?: number
  rowspan?: number
}

export interface PageTableRow {
  cells: PageTableCell[]
}

export interface PageListItem {
  text: string
  checked?: boolean
  checkbox?: boolean
  subBlocks?: ParsedPageBlock[]
}

export interface PageCaption {
  text: string
  credit?: string
}

export interface HeaderBlock {
  type: 'header' | 'subheader'
  text: string
  richNodes?: RichTextNode[]
  level?: number
}

export interface ParagraphBlock {
  type: 'paragraph'
  text: string
  richNodes?: RichTextNode[]
  entities?: MessageEntityItem[]
}

export interface ListBlock {
  type: 'list'
  ordered?: boolean
  items: PageListItem[]
  reversed?: boolean
  start?: number
}

export interface TableBlock {
  type: 'table'
  title?: string
  titleRichNodes?: RichTextNode[]
  bordered?: boolean
  striped?: boolean
  compact?: boolean
  rows: PageTableRow[]
}

export interface PhotoBlock {
  type: 'photo'
  url?: string
  photoId?: string
  caption?: string
  credit?: string
  webpageId?: string
  spoiler?: boolean
  width?: number
  height?: number
}

export interface VideoBlock {
  type: 'video'
  url?: string
  videoId?: string
  caption?: string
  credit?: string
  autoplay?: boolean
  loop?: boolean
  spoiler?: boolean
  width?: number
  height?: number
}

export interface EmbedBlock {
  type: 'embed'
  url?: string
  html?: string
  posterUrl?: string
  posterPhotoId?: string
  caption?: string
  credit?: string
  fullWidth?: boolean
  allowScrolling?: boolean
  width?: number
  height?: number
}

export interface AuthorDateBlock {
  type: 'author_date'
  author: string
  publishedDate?: number
  formattedDate?: string
}

export interface BlockquoteBlock {
  type: 'blockquote'
  text: string
  richNodes?: RichTextNode[]
  caption?: string
  collapsed?: boolean
}

export interface PreBlock {
  type: 'pre'
  text: string
  language?: string
}

export interface DetailsBlock {
  type: 'details'
  title: string
  open?: boolean
  blocks: ParsedPageBlock[]
}

export interface DividerBlock {
  type: 'divider'
}

export interface ThinkingBlock {
  type: 'thinking'
  text: string
  collapsed?: boolean
  durationSeconds?: number
}

export interface ButtonsBlock {
  type: 'buttons'
  align?: 'left' | 'center' | 'right'
  buttons: InlineButton[]
}

export interface DocumentBlock {
  type: 'document'
  documentId?: string
  caption?: string
}

export type ParsedPageBlock =
  | HeaderBlock
  | ParagraphBlock
  | ListBlock
  | TableBlock
  | PhotoBlock
  | VideoBlock
  | EmbedBlock
  | AuthorDateBlock
  | BlockquoteBlock
  | PreBlock
  | DetailsBlock
  | DividerBlock
  | ThinkingBlock
  | ButtonsBlock
  | DocumentBlock

export interface ParsedRichMessage {
  rtl?: boolean
  blocks: ParsedPageBlock[]
  rawText?: string
}

export interface EntitySegment {
  text: string
  start: number
  end: number
  entities: MessageEntityItem[]
  isRtl: boolean
}

export interface BlockEntityWrapper {
  type: 'blockquote' | 'expandable_blockquote' | 'pre'
  offset: number
  length: number
  language?: string
  collapsed?: boolean
  content: EntitySegment[]
  rawText: string
}
