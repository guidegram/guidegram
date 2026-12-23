export function parseRichText(node: any): string {
  if (!node) return ''
  if (typeof node === 'string') return node
  if (Array.isArray(node)) return node.map(parseRichText).join('')

  const type = node._ || node.type || ''

  switch (type) {
    case 'textPlain':
    case 'plain':
      return node.text || ''
    case 'textBold':
    case 'bold':
    case 'textItalic':
    case 'italic':
    case 'textUnderline':
    case 'underline':
    case 'textStrike':
    case 'strike':
    case 'textFixed':
    case 'fixed':
    case 'textSubscript':
    case 'textSuperscript':
    case 'textMarked':
    case 'textSpoiler':
    case 'spoiler':
      return parseRichText(node.text)
    case 'textUrl':
    case 'url':
      return parseRichText(node.text) || node.url || ''
    case 'textEmail':
      return parseRichText(node.text) || node.email || ''
    case 'textPhone':
      return parseRichText(node.text) || node.phone || ''
    case 'textConcat':
    case 'concat':
      return Array.isArray(node.texts) ? node.texts.map(parseRichText).join('') : ''
    case 'textCustomEmoji':
    case 'custom_emoji':
      return node.alt || '✨'
    case 'textAnchor':
      return parseRichText(node.text)
    case 'textEmpty':
      return ''
    default:
      if (node.text) return parseRichText(node.text)
      return ''
  }
}

export function formatPublishDate(timestamp?: number): string {
  if (!timestamp) return ''
  try {
    const ms = timestamp > 1e11 ? timestamp : timestamp * 1000
    const d = new Date(ms)
    return d.toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return String(timestamp)
  }
}
