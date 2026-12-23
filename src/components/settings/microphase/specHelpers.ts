import { MicrophaseValues } from './types'

export const str = (vals: MicrophaseValues, key: string, fallback = ''): string => {
  const v = vals[key]
  return typeof v === 'string' ? v.trim() : fallback
}

export const optStr = (vals: MicrophaseValues, key: string): string | undefined => {
  const v = str(vals, key)
  return v ? v : undefined
}

export const num = (vals: MicrophaseValues, key: string, fallback = 0): number => {
  const v = vals[key]
  if (typeof v === 'number') return Number.isFinite(v) ? v : fallback
  const parsed = Number(typeof v === 'string' ? v.trim() : v)
  return Number.isFinite(parsed) && String(v ?? '').trim() !== '' ? parsed : fallback
}

export const int = (vals: MicrophaseValues, key: string, fallback = 0): number => {
  const v = vals[key]
  const parsed = parseInt(typeof v === 'string' ? v.trim() : String(v ?? ''), 10)
  return Number.isFinite(parsed) ? parsed : fallback
}

export const optInt = (vals: MicrophaseValues, key: string): number | undefined => {
  const v = str(vals, key)
  if (!v) return undefined
  const parsed = parseInt(v, 10)
  return Number.isFinite(parsed) ? parsed : undefined
}

export const bool = (vals: MicrophaseValues, key: string): boolean => Boolean(vals[key])

export const csvStr = (vals: MicrophaseValues, key: string): string[] =>
  str(vals, key)
    .split(/[,;\n]+/)
    .map((x) => x.trim())
    .filter(Boolean)

export const csvInt = (vals: MicrophaseValues, key: string): number[] =>
  csvStr(vals, key)
    .map((x) => parseInt(x, 10))
    .filter((n) => Number.isFinite(n))

export const jsonOrRaw = (vals: MicrophaseValues, key: string, fallback: unknown = {}): unknown => {
  const raw = str(vals, key)
  if (!raw) return fallback
  try {
    return JSON.parse(raw)
  } catch {
    return raw
  }
}
