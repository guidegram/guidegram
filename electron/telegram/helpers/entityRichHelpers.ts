import { toLong } from './peerHelpers'
import { MessageEntityItem, MessageItem, InlineButton } from '../types'

export {
  extractRichText,
  parsePageBlock,
  extractRichMessagePayload,
  parseMarkdownTable,
} from './richBlockHelpers'

export function parseMtprotoEntities(rawEntities?: any[]): MessageEntityItem[] | undefined {
  if (!rawEntities || !Array.isArray(rawEntities) || rawEntities.length === 0) return undefined
  const result: MessageEntityItem[] = []
  for (const ent of rawEntities) {
    if (!ent) continue
    const typeStr = (ent._ || '').replace(/^messageEntity/, '').toLowerCase()
    let type = 'unknown'
    if (ent._ === 'messageEntityBold') type = 'bold'
    else if (ent._ === 'messageEntityItalic') type = 'italic'
    else if (ent._ === 'messageEntityCode') type = 'code'
    else if (ent._ === 'messageEntityPre') type = 'pre'
    else if (ent._ === 'messageEntityTextUrl') type = 'text_url'
    else if (ent._ === 'messageEntityUrl') type = 'url'
    else if (ent._ === 'messageEntityMention') type = 'mention'
    else if (ent._ === 'messageEntityMentionName' || ent._ === 'inputMessageEntityMentionName') type = 'mention'
    else if (ent._ === 'messageEntityCustomEmoji') type = 'custom_emoji'
    else if (ent._ === 'messageEntityStrike') type = 'strike'
    else if (ent._ === 'messageEntitySpoiler') type = 'spoiler'
    else if (ent._ === 'messageEntityUnderline') type = 'underline'
    else if (ent._ === 'messageEntityBlockquote') type = ent.collapsed ? 'expandable_blockquote' : 'blockquote'
    else if (ent._ === 'messageEntityFormattedDate') type = 'formatteddate'
    else type = typeStr || 'unknown'

    result.push({
      type,
      offset: ent.offset ?? 0,
      length: ent.length ?? 0,
      url: ent.url,
      language: ent.language,
      documentId: (ent.documentId ?? (ent as any).document_id)?.toString(),
      userId: (ent.userId ?? (ent as any).user_id)?.toString(),
      unixTime: typeof ent.date === 'number' ? ent.date : undefined,
    })
  }
  return result.length > 0 ? result : undefined
}

export function formatMtprotoEntities(entities?: MessageEntityItem[]): any[] | undefined {
  if (!entities || !Array.isArray(entities) || entities.length === 0) return undefined
  const result: any[] = []
  for (const ent of entities) {
    if (!ent) continue
    const offset = Number(ent.offset) || 0
    const length = Number(ent.length) || 0
    if (length <= 0) continue

    if (ent.type === 'custom_emoji' && ent.documentId) {
      result.push({
        _: 'messageEntityCustomEmoji',
        offset,
        length,
        documentId: toLong(ent.documentId),
      })
    } else if (ent.type === 'bold') {
      result.push({ _: 'messageEntityBold', offset, length })
    } else if (ent.type === 'italic') {
      result.push({ _: 'messageEntityItalic', offset, length })
    } else if (ent.type === 'underline') {
      result.push({ _: 'messageEntityUnderline', offset, length })
    } else if (ent.type === 'strike') {
      result.push({ _: 'messageEntityStrike', offset, length })
    } else if (ent.type === 'spoiler') {
      result.push({ _: 'messageEntitySpoiler', offset, length })
    } else if (ent.type === 'code') {
      result.push({ _: 'messageEntityCode', offset, length })
    } else if (ent.type === 'pre') {
      result.push({ _: 'messageEntityPre', offset, length, language: ent.language || '' })
    } else if (ent.type === 'blockquote') {
      result.push({ _: 'messageEntityBlockquote', offset, length })
    } else if (ent.type === 'text_url' && ent.url) {
      result.push({ _: 'messageEntityTextUrl', offset, length, url: ent.url })
    } else if (ent.type === 'url') {
      result.push({ _: 'messageEntityUrl', offset, length })
    } else if (ent.type === 'mention') {
      result.push({ _: 'messageEntityMention', offset, length })
    }
  }
  return result.length > 0 ? result : undefined
}

export function decodeCallbackDataString(raw: string): Buffer {
  if (!raw) return Buffer.alloc(0)
  if (raw.length % 4 === 0 && /^[A-Za-z0-9+/]*={0,2}$/.test(raw)) {
    const decoded = Buffer.from(raw, 'base64')
    if (decoded.toString('base64') === raw) {
      return decoded
    }
  }
  return Buffer.from(raw, 'utf-8')
}

export function parseMtprotoReplyMarkup(
  rawMarkup: any,
  chatId: string,
  messageId: number,
  onCacheCallback?: (key: string, data: Buffer) => void
): MessageItem['replyMarkup'] {
  if (!rawMarkup) return undefined
  if (rawMarkup._ === 'replyKeyboardHide') {
    return { rows: [], _: 'replyKeyboardHide' }
  }
  if (rawMarkup._ === 'replyKeyboardForceReply') {
    return {
      rows: [],
      _: 'replyKeyboardForceReply',
      selective: Boolean(rawMarkup.selective),
      placeholder: rawMarkup.placeholder,
    }
  }
  if ((rawMarkup._ === 'replyInlineMarkup' || rawMarkup._ === 'replyKeyboardMarkup') && Array.isArray(rawMarkup.rows)) {
    const rows: InlineButton[][] = []
    for (let rIdx = 0; rIdx < rawMarkup.rows.length; rIdx++) {
      const row = rawMarkup.rows[rIdx]
      const btnRow: InlineButton[] = []
      if (row?.buttons && Array.isArray(row.buttons)) {
        for (let cIdx = 0; cIdx < row.buttons.length; cIdx++) {
          const b = row.buttons[cIdx]
          if (!b) continue

          let btnStyle: 'primary' | 'danger' | 'success' | undefined = undefined
          let iconCustomEmojiId: string | undefined = undefined

          const rawStyle = b.style || (b as any).theme || (b as any).color
          if (rawStyle) {
            if (typeof rawStyle === 'object') {
              if (rawStyle.bgSuccess || rawStyle.bg_success) btnStyle = 'success'
              else if (rawStyle.bgDanger || rawStyle.bg_danger) btnStyle = 'danger'
              else if (rawStyle.bgPrimary || rawStyle.bg_primary) btnStyle = 'primary'
              else {
                const sName = String(rawStyle._ || rawStyle.type || '')
                if (/success|green/i.test(sName)) btnStyle = 'success'
                else if (/danger|red/i.test(sName)) btnStyle = 'danger'
                else if (/primary|blue/i.test(sName)) btnStyle = 'primary'
              }

              if (rawStyle.icon) {
                iconCustomEmojiId = rawStyle.icon.toString()
              }
            } else if (typeof rawStyle === 'string') {
              if (/success|green/i.test(rawStyle)) btnStyle = 'success'
              else if (/danger|red/i.test(rawStyle)) btnStyle = 'danger'
              else if (/primary|blue/i.test(rawStyle)) btnStyle = 'primary'
            }
          }

          if (!iconCustomEmojiId && (b.iconCustomEmojiId || (b as any).icon_custom_emoji_id || (b as any).icon)) {
            iconCustomEmojiId = String(b.iconCustomEmojiId || (b as any).icon_custom_emoji_id || (b as any).icon)
          }

          if (b._ === 'keyboardButtonRequestPhone') {
            btnRow.push({ text: b.text, type: 'request_phone', _: 'keyboardButtonRequestPhone', style: btnStyle, iconCustomEmojiId })
          } else if (b._ === 'keyboardButtonRequestGeoLocation') {
            btnRow.push({ text: b.text, type: 'request_location', _: 'keyboardButtonRequestGeoLocation', style: btnStyle, iconCustomEmojiId })
          } else if (b._ === 'keyboardButtonRequestPoll') {
            btnRow.push({ text: b.text, type: 'request_poll', _: 'keyboardButtonRequestPoll', style: btnStyle, iconCustomEmojiId })
          } else if (b._ === 'keyboardButtonUrl' || b._ === 'keyboardButtonUrlAuth') {
            btnRow.push({ text: b.text, url: b.url, type: 'url', _: b._, style: btnStyle, iconCustomEmojiId })
          } else if (b._ === 'keyboardButtonCopy') {
            btnRow.push({ text: b.text, copyText: b.copyText ?? b.copy_text ?? b.text, type: 'copy', _: 'keyboardButtonCopy', style: btnStyle, iconCustomEmojiId })
          } else if (b._ === 'keyboardButtonCallback' || b.data !== undefined) {
            let buf: Buffer | null = null
            if (b.data !== undefined && b.data !== null) {
              if (Buffer.isBuffer(b.data)) {
                buf = b.data
              } else if (b.data instanceof Uint8Array || ArrayBuffer.isView(b.data)) {
                buf = Buffer.from(b.data.buffer, b.data.byteOffset, b.data.byteLength)
              } else if (typeof b.data === 'string') {
                buf = decodeCallbackDataString(b.data)
              } else {
                try {
                  buf = Buffer.from(b.data)
                } catch {
                  buf = null
                }
              }
            }
            const b64 = buf ? buf.toString('base64') : (typeof b.data === 'string' ? b.data : '')
            if (onCacheCallback && buf) {
              onCacheCallback(`${chatId}_${messageId}_${rIdx}_${cIdx}`, buf)
            }
            btnRow.push({ text: b.text, data: b64, type: 'callback', _: 'keyboardButtonCallback', style: btnStyle, iconCustomEmojiId })
          } else if (b._ === 'keyboardButtonWebView' || b._ === 'keyboardButtonSimpleWebView') {
            btnRow.push({ text: b.text, url: b.url, webAppUrl: b.url, isMiniApp: true, _: b._, style: btnStyle, iconCustomEmojiId })
          } else if (b._ === 'keyboardButtonSwitchInline') {
            btnRow.push({
              text: b.text,
              type: 'switch_inline',
              switchInlineQuery: b.query ?? '',
              switchInlineQueryCurrentChat: Boolean(b.samePeer),
              _: 'keyboardButtonSwitchInline',
              style: btnStyle,
              iconCustomEmojiId,
            })
          } else if (b._ === 'keyboardButtonBuy') {
            btnRow.push({
              text: b.text,
              type: 'buy',
              _: 'keyboardButtonBuy',
              style: btnStyle || 'success',
              iconCustomEmojiId,
            })
          } else if (b.text) {
            if (rawMarkup._ === 'replyInlineMarkup') {
              btnRow.push({ text: b.text, type: 'callback', _: 'keyboardButtonCallback', style: btnStyle, iconCustomEmojiId })
            } else {
              btnRow.push({ text: b.text, _: b._ || 'keyboardButton', style: btnStyle, iconCustomEmojiId })
            }
          }
        }
      }
      if (btnRow.length > 0) rows.push(btnRow)
    }
    if (rows.length > 0 || rawMarkup._ === 'replyKeyboardMarkup') {
      return {
        rows,
        _: rawMarkup._,
        resize: Boolean(rawMarkup.resize || rawMarkup.resize_keyboard),
        singleUse: Boolean(rawMarkup.single_use || rawMarkup.one_time_keyboard),
        selective: Boolean(rawMarkup.selective),
        persistent: Boolean(rawMarkup.persistent),
        placeholder: rawMarkup.placeholder,
      }
    }
  }
  return undefined
}
