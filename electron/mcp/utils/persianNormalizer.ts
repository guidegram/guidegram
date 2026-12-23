import {
  normalizePersian as rustNormalizePersian,
  compactPersian as rustCompactPersian,
  tokenizePersian as rustTokenizePersian,
  levenshteinDistance as rustLevenshteinDistance,
  fuzzyTokenMatch as rustFuzzyTokenMatch,
} from '../../native/rustCore.ts'

/**
 * Persian & Arabic text normalizer, cleaner, and fuzzy token matcher.
 * Backed by Guidegram Rust native core (persian_search).
 */

// Common Persian honorifics / titles that can be soft-matched or treated with lower weight
export const PERSIAN_TITLES = new Set([
  'دکتر',
  'خانم',
  'اقای',
  'آقای',
  'مهندس',
  'استاد',
  'سید',
  'سیده',
  'حاج',
  'حاجی',
  'پروفسور',
  'جناب',
  'سرکار',
  'همکار',
])

/**
 * Normalizes Persian and Arabic text by standardizing characters,
 * stripping diacritics, removing half-spaces (ZWNJ), and trimming whitespace.
 */
export function normalizePersian(input?: string | null): string {
  if (!input) return ''
  return rustNormalizePersian(String(input))
}

/**
 * Strips all spaces, half-spaces, and punctuation for ultra-strict compact matching.
 */
export function compactPersian(input?: string | null): string {
  if (!input) return ''
  return rustCompactPersian(String(input))
}

/**
 * Tokenizes normalized Persian text into individual words, filtering out empty tokens.
 */
export function tokenizePersian(input?: string | null): string[] {
  if (!input) return []
  return rustTokenizePersian(String(input))
}

/**
 * Calculates Levenshtein edit distance between two strings.
 */
export function levenshteinDistance(a: string, b: string): number {
  return rustLevenshteinDistance(a ?? '', b ?? '')
}

/**
 * Calculates normalized similarity ratio between 0.0 and 1.0.
 */
export function stringSimilarity(a: string, b: string): number {
  const strA = a ?? ''
  const strB = b ?? ''
  const maxLen = Math.max(strA.length, strB.length)
  if (maxLen === 0) return 1.0
  const dist = levenshteinDistance(strA, strB)
  return 1 - dist / maxLen
}

/**
 * Performs intelligent fuzzy token matching via Rust native engine.
 */
export function fuzzyTokenMatch(
  query: string,
  target: string,
  minScore = 0.55
): { matched: boolean; score: number } {
  if (!query || !target) {
    return { matched: false, score: 0 }
  }
  const result = rustFuzzyTokenMatch(query, target)
  if (minScore === 0.55) {
    return result
  }
  return {
    matched: result.score >= minScore,
    score: result.score,
  }
}
