import React, { useState } from 'react'

const FLAG_PAIR_REGEX = /([\u{1F1E6}-\u{1F1FF}]{2})/gu
const HAS_FLAG_REGEX = /[\u{1F1E6}-\u{1F1FF}]{2}/u

/**
 * Converts a 2-character Regional Indicator flag emoji (e.g. "🇸🇪")
 * into its ISO 3166-1 alpha-2 code ("SE") and Twemoji hex pair ("1f1f8-1f1ea").
 */
function parseFlagEmoji(flag: string): { iso: string; hexPair: string } | null {
  const codePoints = Array.from(flag)
    .map((ch) => ch.codePointAt(0))
    .filter((cp): cp is number => typeof cp === 'number' && cp >= 0x1f1e6 && cp <= 0x1f1ff)

  if (codePoints.length !== 2) return null

  const iso = String.fromCharCode(
    codePoints[0] - 0x1f1e6 + 65,
    codePoints[1] - 0x1f1e6 + 65
  )
  const hexPair = `${codePoints[0].toString(16)}-${codePoints[1].toString(16)}`
  return { iso, hexPair }
}

const FlagIcon: React.FC<{ flag: string; className?: string }> = ({
  flag,
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false)
  const parsed = parseFlagEmoji(flag)

  if (!parsed) {
    return <>{flag}</>
  }

  if (imgFailed) {
    return (
      <span
        className={`inline-flex items-center justify-center px-1 py-0.2 mx-0.5 rounded bg-white/10 border border-white/15 text-[10px] font-bold tracking-wider text-gray-200 leading-none align-middle select-none ${className}`}
        title={parsed.iso}
      >
        {parsed.iso}
      </span>
    )
  }

  return (
    <img
      src={`https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/${parsed.hexPair}.svg`}
      alt={flag}
      title={parsed.iso}
      loading="lazy"
      draggable={false}
      onError={() => setImgFailed(true)}
      className={`inline-block w-[1.2em] h-[1.2em] align-[-0.2em] mx-0.5 select-none drop-shadow-[0_1px_2px_rgba(0,0,0,0.35)] ${className}`}
    />
  )
}

/**
 * Renders text with Regional Indicator country flag emojis replaced by crisp
 * Twemoji vector SVG flags (fixing Windows Segoe UI Emoji missing-flag fallback).
 */
export const FlagText: React.FC<{
  text: string
  flagClassName?: string
}> = ({ text, flagClassName }) => {
  if (!text || !HAS_FLAG_REGEX.test(text)) {
    return <>{text}</>
  }

  const parts = text.split(FLAG_PAIR_REGEX)

  return (
    <>
      {parts.map((part, idx) => {
        if (!part) return null
        if (part.length >= 2 && HAS_FLAG_REGEX.test(part) && Array.from(part).length === 2) {
          return <FlagIcon key={idx} flag={part} className={flagClassName} />
        }
        return <React.Fragment key={idx}>{part}</React.Fragment>
      })}
    </>
  )
}

export default FlagText
