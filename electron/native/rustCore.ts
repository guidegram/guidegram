import crypto from 'node:crypto'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import zlib from 'node:zlib'

export interface RustCoreNative {
  // WARP / WireGuard Crypto
  blake2s(input: Buffer, key?: Buffer | null, outLen?: number): Buffer
  x25519Keypair(): { privateKey: Buffer; publicKey: Buffer }
  x25519SharedSecret(privateKey: Buffer, publicKey: Buffer): Buffer
  chacha20Poly1305Seal(key: Buffer, nonce: Buffer, plaintext: Buffer, aad?: Buffer | null): Buffer
  chacha20Poly1305Open(key: Buffer, nonce: Buffer, ciphertext: Buffer, aad?: Buffer | null): Buffer

  // Vault / Secret Chat Crypto
  aes256GcmEncrypt(
    key: Buffer,
    nonce: Buffer,
    plaintext: Buffer,
    aad?: Buffer | null
  ): { ciphertext: Buffer; tag: Buffer }
  aes256GcmDecrypt(
    key: Buffer,
    nonce: Buffer,
    ciphertext: Buffer,
    tag: Buffer,
    aad?: Buffer | null
  ): Buffer
  pbkdf2Sha256(password: Buffer, salt: Buffer, iterations: number, keyLen: number): Buffer
  sha256(data: Buffer): Buffer
  sha1(data: Buffer): Buffer

  // Persian/Arabic Normalizer & Search
  normalizePersian(input: string): string
  compactPersian(input: string): string
  tokenizePersian(input: string): string[]
  levenshteinDistance(a: string, b: string): number
  fuzzyTokenMatch(query: string, target: string): { matched: boolean; score: number }

  // IPC Payload Redactor
  redactTextSecrets(input: string, maskPhoneNumbers: boolean): { text: string; redactions: number }

  // Waveform Codec
  decodeMtprotoWaveform(raw: Buffer): number[]
  encodeMtprotoWaveform(samples: number[]): Buffer
  normalizeWaveformSamples(samples: number[], targetBars?: number): number[]

  // Compact MTProto Schema Index
  searchMtprotoSchema(query: string, category?: string | null, limit?: number): string
  getMtprotoSchemaCount(): number

  // Compression Codec
  gzipCompress(input: Buffer): Buffer
  gzipDecompress(input: Buffer): Buffer
}

const require = createRequire(import.meta.url)

function getNativeBinaryFilename(): string {
  if (process.platform === 'win32') {
    return `guidegram_core.win32-${process.arch}-msvc.node`
  }
  return `guidegram_core.${process.platform}-${process.arch}.node`
}

function resolveCandidatePaths(filename: string): string[] {
  const candidates: string[] = []
  const resourcesPath = (process as NodeJS.Process & { resourcesPath?: string }).resourcesPath
  if (resourcesPath) {
    candidates.push(path.join(resourcesPath, 'native', filename))
  }

  try {
    const moduleDir = path.dirname(fileURLToPath(import.meta.url))
    // Bundled dist-electron/main.js -> ../native/
    candidates.push(path.resolve(moduleDir, '..', 'native', filename))
    // Source electron/native/rustCore.ts -> ../../native/
    candidates.push(path.resolve(moduleDir, '..', '..', 'native', filename))
  } catch {
    // Ignore if import.meta.url cannot be resolved
  }

  candidates.push(path.resolve(process.cwd(), 'native', filename))
  return Array.from(new Set(candidates))
}

function createNodeFallback(): RustCoreNative {
  const PKCS8_X25519_PREFIX = Buffer.from('302e020100300506032b656e04220420', 'hex')
  const SPKI_X25519_PREFIX = Buffer.from('302a300506032b656e032100', 'hex')

  return {
    blake2s(input: Buffer, key: Buffer | null = null, outLen = 32): Buffer {
      if (key && key.length > 0) {
        return crypto.createHmac('blake2s256', key).update(input).digest().subarray(0, outLen)
      }
      return crypto.createHash('blake2s256').update(input).digest().subarray(0, outLen)
    },
    x25519Keypair() {
      const kp = crypto.generateKeyPairSync('x25519')
      return {
        privateKey: kp.privateKey.export({ type: 'pkcs8', format: 'der' }).subarray(-32),
        publicKey: kp.publicKey.export({ type: 'spki', format: 'der' }).subarray(-32),
      }
    },
    x25519SharedSecret(privateKey: Buffer, publicKey: Buffer): Buffer {
      const privKey = crypto.createPrivateKey({
        key: Buffer.concat([PKCS8_X25519_PREFIX, privateKey]),
        format: 'der',
        type: 'pkcs8',
      })
      const pubKey = crypto.createPublicKey({
        key: Buffer.concat([SPKI_X25519_PREFIX, publicKey]),
        format: 'der',
        type: 'spki',
      })
      return crypto.diffieHellman({ privateKey: privKey, publicKey: pubKey })
    },
    chacha20Poly1305Seal(key: Buffer, nonce: Buffer, plaintext: Buffer, aad?: Buffer | null): Buffer {
      const cipher = crypto.createCipheriv('chacha20-poly1305', key, nonce, { authTagLength: 16 })
      if (aad && aad.length > 0) cipher.setAAD(aad, { plaintextLength: plaintext.length })
      return Buffer.concat([cipher.update(plaintext), cipher.final(), cipher.getAuthTag()])
    },
    chacha20Poly1305Open(key: Buffer, nonce: Buffer, ciphertext: Buffer, aad?: Buffer | null): Buffer {
      if (ciphertext.length < 16) throw new Error('ChaCha20-Poly1305 ciphertext too short')
      const tag = ciphertext.subarray(-16)
      const ct = ciphertext.subarray(0, -16)
      const decipher = crypto.createDecipheriv('chacha20-poly1305', key, nonce, { authTagLength: 16 })
      decipher.setAuthTag(tag)
      if (aad && aad.length > 0) decipher.setAAD(aad, { plaintextLength: ct.length })
      return Buffer.concat([decipher.update(ct), decipher.final()])
    },
    aes256GcmEncrypt(key: Buffer, nonce: Buffer, plaintext: Buffer, aad?: Buffer | null) {
      const cipher = crypto.createCipheriv('aes-256-gcm', key, nonce)
      if (aad && aad.length > 0) cipher.setAAD(aad)
      const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()])
      return { ciphertext, tag: cipher.getAuthTag() }
    },
    aes256GcmDecrypt(
      key: Buffer,
      nonce: Buffer,
      ciphertext: Buffer,
      tag: Buffer,
      aad?: Buffer | null
    ): Buffer {
      const decipher = crypto.createDecipheriv('aes-256-gcm', key, nonce)
      decipher.setAuthTag(tag)
      if (aad && aad.length > 0) decipher.setAAD(aad)
      return Buffer.concat([decipher.update(ciphertext), decipher.final()])
    },
    pbkdf2Sha256(password: Buffer, salt: Buffer, iterations: number, keyLen: number): Buffer {
      return crypto.pbkdf2Sync(password, salt, iterations, keyLen, 'sha256')
    },
    sha256(data: Buffer): Buffer {
      return crypto.createHash('sha256').update(data).digest()
    },
    sha1(data: Buffer): Buffer {
      return crypto.createHash('sha1').update(data).digest()
    },
    normalizePersian(input: string): string {
      return (input || '').trim().toLowerCase()
    },
    compactPersian(input: string): string {
      return (input || '').replace(/[\s\p{P}\p{S}]+/gu, '').toLowerCase()
    },
    tokenizePersian(input: string): string[] {
      return (input || '').split(/[\s\p{P}\p{S}]+/gu).filter(Boolean)
    },
    levenshteinDistance(a: string, b: string): number {
      if (a === b) return 0
      const m = a.length
      const n = b.length
      const dp = Array.from({ length: n + 1 }, (_, i) => i)
      for (let i = 1; i <= m; i++) {
        let prev = dp[0]
        dp[0] = i
        for (let j = 1; j <= n; j++) {
          const temp = dp[j]
          dp[j] = a[i - 1] === b[j - 1] ? prev : 1 + Math.min(prev, dp[j], dp[j - 1])
          prev = temp
        }
      }
      return dp[n]
    },
    fuzzyTokenMatch(query: string, target: string) {
      const q = (query || '').trim().toLowerCase()
      const t = (target || '').trim().toLowerCase()
      const matched = Boolean(q && t && (t.includes(q) || q.includes(t)))
      return { matched, score: matched ? 1.0 : 0.0 }
    },
    redactTextSecrets(input: string) {
      return { text: input, redactions: 0 }
    },
    decodeMtprotoWaveform(raw: Buffer): number[] {
      const samplesCount = Math.floor((raw.length * 8) / 5)
      const result: number[] = []
      for (let i = 0; i < samplesCount; i++) {
        const bitOffset = i * 5
        const byteOffset = Math.floor(bitOffset / 8)
        const bitShift = bitOffset % 8
        let val = raw[byteOffset] >> bitShift
        if (bitShift > 3 && byteOffset + 1 < raw.length) {
          val |= raw[byteOffset + 1] << (8 - bitShift)
        }
        result.push(val & 0x1f)
      }
      return result
    },
    encodeMtprotoWaveform(samples: number[]): Buffer {
      const buf = Buffer.alloc(Math.ceil((samples.length * 5) / 8), 0)
      for (let i = 0; i < samples.length; i++) {
        const val = Math.max(0, Math.min(31, Math.round(samples[i])))
        const bitOffset = i * 5
        const byteOffset = Math.floor(bitOffset / 8)
        const bitShift = bitOffset % 8
        buf[byteOffset] |= (val & 0x1f) << bitShift
        if (bitShift > 3 && byteOffset + 1 < buf.length) {
          buf[byteOffset + 1] |= (val & 0x1f) >> (8 - bitShift)
        }
      }
      return buf
    },
    normalizeWaveformSamples(samples: number[], targetBars = 32): number[] {
      if (!samples.length) return Array(targetBars).fill(0)
      if (samples.length === targetBars) {
        return samples.map((s) => Math.max(0, Math.min(31, Math.round(s))))
      }
      const out: number[] = []
      const step = samples.length / targetBars
      for (let i = 0; i < targetBars; i++) {
        const start = Math.floor(i * step)
        const end = Math.floor((i + 1) * step)
        let sum = 0
        let count = 0
        for (let j = start; j < end && j < samples.length; j++) {
          sum += samples[j]
          count++
        }
        const avg = count > 0 ? sum / count : 0
        const scaled = avg <= 1.0 ? avg * 31 : avg
        out.push(Math.max(0, Math.min(31, Math.round(scaled))))
      }
      return out
    },
    searchMtprotoSchema(): string {
      return '[]'
    },
    getMtprotoSchemaCount(): number {
      return 0
    },
    gzipCompress(input: Buffer): Buffer {
      return zlib.gzipSync(input)
    },
    gzipDecompress(input: Buffer): Buffer {
      return zlib.gunzipSync(input)
    },
  }
}

let loadedNative: RustCoreNative | null = null
let nativeLoadedFlag = false
let loadErrorMessage: string | null = null

function initNativeCore(): RustCoreNative {
  if (loadedNative) return loadedNative

  const filename = getNativeBinaryFilename()
  const candidates = resolveCandidatePaths(filename)
  const existingPath = candidates.find((p) => fs.existsSync(p))
  const isWindowsX64 = process.platform === 'win32' && process.arch === 'x64'

  if (existingPath) {
    try {
      const mod = require(existingPath) as RustCoreNative
      loadedNative = mod
      nativeLoadedFlag = true
      return loadedNative
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      loadErrorMessage = `Failed to load Rust native addon at ${existingPath}: ${message}`
      console.error(
        JSON.stringify({
          level: 'CRITICAL',
          component: 'rustCore',
          event: 'NATIVE_LOAD_FAILED',
          path: existingPath,
          error: message,
        })
      )
      if (isWindowsX64) {
        throw new Error(loadErrorMessage)
      }
    }
  } else {
    loadErrorMessage = `Rust native addon '${filename}' not found in: ${candidates.join(', ')}`
    if (isWindowsX64) {
      console.error(
        JSON.stringify({
          level: 'CRITICAL',
          component: 'rustCore',
          event: 'NATIVE_BINARY_MISSING',
          filename,
          searched: candidates,
        })
      )
      throw new Error(loadErrorMessage)
    }
  }

  console.warn(
    JSON.stringify({
      level: 'WARN',
      component: 'rustCore',
      event: 'NON_WINDOWS_FALLBACK',
      platform: process.platform,
      arch: process.arch,
      reason: loadErrorMessage,
    })
  )
  loadedNative = createNodeFallback()
  nativeLoadedFlag = false
  return loadedNative
}

export const rustCore: RustCoreNative = initNativeCore()

export function isRustCoreLoaded(): boolean {
  return nativeLoadedFlag
}

export function getRustCoreLoadError(): string | null {
  return loadErrorMessage
}

export function blake2s(input: Buffer, key: Buffer | null = null, outLen = 32): Buffer {
  return rustCore.blake2s(input, key, outLen)
}

export function x25519Keypair(): { privateKey: Buffer; publicKey: Buffer } {
  return rustCore.x25519Keypair()
}

export function x25519SharedSecret(privateKey: Buffer, publicKey: Buffer): Buffer {
  return rustCore.x25519SharedSecret(privateKey, publicKey)
}

export function chacha20Poly1305Seal(
  key: Buffer,
  nonce: Buffer,
  plaintext: Buffer,
  aad: Buffer | null = null
): Buffer {
  return rustCore.chacha20Poly1305Seal(key, nonce, plaintext, aad)
}

export function chacha20Poly1305Open(
  key: Buffer,
  nonce: Buffer,
  ciphertext: Buffer,
  aad: Buffer | null = null
): Buffer {
  return rustCore.chacha20Poly1305Open(key, nonce, ciphertext, aad)
}

export function aes256GcmEncrypt(
  key: Buffer,
  nonce: Buffer,
  plaintext: Buffer,
  aad: Buffer | null = null
): { ciphertext: Buffer; tag: Buffer } {
  return rustCore.aes256GcmEncrypt(key, nonce, plaintext, aad)
}

export function aes256GcmDecrypt(
  key: Buffer,
  nonce: Buffer,
  ciphertext: Buffer,
  tag: Buffer,
  aad: Buffer | null = null
): Buffer {
  return rustCore.aes256GcmDecrypt(key, nonce, ciphertext, tag, aad)
}

export function pbkdf2Sha256(
  password: Buffer,
  salt: Buffer,
  iterations: number,
  keyLen: number
): Buffer {
  return rustCore.pbkdf2Sha256(password, salt, iterations, keyLen)
}

export function sha256(data: Buffer): Buffer {
  return rustCore.sha256(data)
}

export function sha1(data: Buffer): Buffer {
  return rustCore.sha1(data)
}

export function normalizePersian(input: string): string {
  return rustCore.normalizePersian(input)
}

export function compactPersian(input: string): string {
  return rustCore.compactPersian(input)
}

export function tokenizePersian(input: string): string[] {
  return rustCore.tokenizePersian(input)
}

export function levenshteinDistance(a: string, b: string): number {
  return rustCore.levenshteinDistance(a, b)
}

export function fuzzyTokenMatch(query: string, target: string): { matched: boolean; score: number } {
  return rustCore.fuzzyTokenMatch(query, target)
}

export function redactTextSecrets(
  input: string,
  maskPhoneNumbers = false
): { text: string; redactions: number } {
  return rustCore.redactTextSecrets(input, maskPhoneNumbers)
}

export function decodeMtprotoWaveform(raw: Buffer): number[] {
  return rustCore.decodeMtprotoWaveform(raw)
}

export function encodeMtprotoWaveform(samples: number[]): Buffer {
  return rustCore.encodeMtprotoWaveform(samples)
}

export function normalizeWaveformSamples(samples: number[], targetBars = 32): number[] {
  return rustCore.normalizeWaveformSamples(samples, targetBars)
}

export function searchMtprotoSchema(
  query: string,
  category: string | null = null,
  limit = 20
): string {
  return rustCore.searchMtprotoSchema(query, category, limit)
}

export function getMtprotoSchemaCount(): number {
  return rustCore.getMtprotoSchemaCount()
}

export function gzipCompress(input: Buffer): Buffer {
  return rustCore.gzipCompress(input)
}

export function gzipDecompress(input: Buffer): Buffer {
  return rustCore.gzipDecompress(input)
}
