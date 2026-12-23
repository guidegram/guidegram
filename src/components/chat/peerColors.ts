export const TELEGRAM_PEER_COLORS = [
  'text-[#e17076]', // 0: red / coral
  'text-[#faa774]', // 1: orange / gold
  'text-[#a695e7]', // 2: violet / purple
  'text-[#7bc862]', // 3: green
  'text-[#6ec9cb]', // 4: cyan
  'text-[#65aadd]', // 5: blue
  'text-[#ee7aae]', // 6: pink
]

export function getTelegramPeerColorClass(peerId?: string, colorIndex?: number): string {
  if (colorIndex !== undefined && colorIndex >= 0 && colorIndex < TELEGRAM_PEER_COLORS.length) {
    return TELEGRAM_PEER_COLORS[colorIndex]
  }
  if (!peerId) return 'text-accent-cyan'
  let num = 0
  for (let i = 0; i < peerId.length; i++) {
    num = (num * 31 + peerId.charCodeAt(i)) >>> 0
  }
  return TELEGRAM_PEER_COLORS[num % TELEGRAM_PEER_COLORS.length]
}

export const TELEGRAM_PEER_BORDER_COLORS = [
  'border-[#e17076]',
  'border-[#faa774]',
  'border-[#a695e7]',
  'border-[#7bc862]',
  'border-[#6ec9cb]',
  'border-[#65aadd]',
  'border-[#ee7aae]',
]

export function getTelegramPeerBorderClass(peerId?: string, colorIndex?: number): string {
  if (colorIndex !== undefined && colorIndex >= 0 && colorIndex < TELEGRAM_PEER_BORDER_COLORS.length) {
    return TELEGRAM_PEER_BORDER_COLORS[colorIndex]
  }
  if (!peerId) return 'border-accent-cyan'
  let num = 0
  for (let i = 0; i < peerId.length; i++) {
    num = (num * 31 + peerId.charCodeAt(i)) >>> 0
  }
  return TELEGRAM_PEER_BORDER_COLORS[num % TELEGRAM_PEER_BORDER_COLORS.length]
}
