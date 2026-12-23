import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import zlib from 'node:zlib'
import ts from 'typescript'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const rootDir = path.resolve(__dirname, '..')

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'guidegram-rust-bench-'))
process.on('exit', () => {
  try {
    fs.rmSync(tempDir, { recursive: true, force: true })
  } catch {
    // ignore cleanup failure on exit
  }
})

function transpileTsModule(relPath, outName, transformSource = null) {
  const fullPath = path.resolve(rootDir, relPath)
  let source = fs.readFileSync(fullPath, 'utf8')
  if (transformSource) source = transformSource(source)
  const transpiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
    fileName: fullPath,
  })
  const outPath = path.join(tempDir, outName)
  fs.writeFileSync(outPath, transpiled.outputText, 'utf8')
  return pathToFileURL(outPath).href
}

function measureOps(label, iterations, fn) {
  // Warmup
  const warmupCount = Math.min(20, Math.max(5, Math.floor(iterations / 10)))
  for (let i = 0; i < warmupCount; i++) fn(i)

  const start = process.hrtime.bigint()
  let sink = 0
  for (let i = 0; i < iterations; i++) {
    const r = fn(i)
    if (typeof r === 'number') sink ^= r
    else if (r) sink++
  }
  const elapsedNs = Number(process.hrtime.bigint() - start)
  const elapsedMs = elapsedNs / 1e6
  const opsPerSec = (iterations / elapsedNs) * 1e9
  return { label, iterations, elapsedMs, opsPerSec, sink }
}

function formatOps(ops) {
  if (ops >= 1e6) return `${(ops / 1e6).toFixed(2)}M ops/s`
  if (ops >= 1e3) return `${(ops / 1e3).toFixed(2)}k ops/s`
  return `${ops.toFixed(1)} ops/s`
}

function logBenchComparison(name, rustRes, jsRes, minSpeedup = null) {
  const ratio = rustRes.opsPerSec / Math.max(1e-9, jsRes.opsPerSec)
  console.log(
    `  [BENCH] ${name}: Rust=${formatOps(rustRes.opsPerSec)} (${rustRes.elapsedMs.toFixed(2)}ms) | ` +
      `JS=${formatOps(jsRes.opsPerSec)} (${jsRes.elapsedMs.toFixed(2)}ms) | Speedup=${ratio.toFixed(2)}x`
  )
  if (minSpeedup !== null) {
    assert.ok(
      ratio >= minSpeedup,
      `${name} speedup ${ratio.toFixed(2)}x is below required ${minSpeedup}x threshold`
    )
  }
  return ratio
}

// ---------------------------------------------------------------------------
// Load Modules Under Test
// ---------------------------------------------------------------------------
const rustCoreUrl = transpileTsModule('electron/native/rustCore.ts', 'rustCore.mjs')
const rustCore = await import(rustCoreUrl)

const wasmPath = path.resolve(rootDir, 'src', 'wasm', 'guidegram_wasm.wasm')
assert.ok(fs.existsSync(wasmPath), 'src/wasm/guidegram_wasm.wasm must exist')
const wasmBytes = fs.readFileSync(wasmPath)
const wasmUrl = transpileTsModule('src/wasm/index.ts', 'wasmIndex.mjs', (src) =>
  src.replace(
    "import wasmUrl from './guidegram_wasm.wasm?url'",
    `const wasmUrl = 'data:application/wasm;base64,${wasmBytes.toString('base64')}'`
  )
)
const wasmMod = await import(wasmUrl)

console.log('====================================================================')
console.log('Guidegram M6b: Rust N-API, Rust/WASM & Modular Architecture Benchmark')
console.log('====================================================================\n')

// ===========================================================================
// SUITE 1: Native Rust Core (N-API) Parity & Performance
// ===========================================================================
console.log('[SUITE 1] Native Rust Core (electron/native/rustCore.ts)')

assert.strictEqual(rustCore.isRustCoreLoaded(), true, 'isRustCoreLoaded() must be true')
assert.strictEqual(rustCore.getRustCoreLoadError(), null, 'getRustCoreLoadError() must be null')
console.log('  [PASS] 1.0: guidegram_core native addon loaded cleanly')

// 1.1 WARP / WireGuard Crypto: blake2s + x25519 + chacha20poly1305
{
  const rfcEmpty = rustCore.blake2s(Buffer.alloc(0), null, 32).toString('hex')
  assert.strictEqual(
    rfcEmpty,
    '69217a3079908094e11121d042354a7c1f55b6482ca1a51e1b250dfd1ed0eef9',
    'blake2s empty RFC 7693 vector mismatch'
  )

  const sampleMsg = Buffer.from('guidegram-wireguard-warp-handshake-test-payload', 'utf8')
  const nodeB2s = crypto.createHash('blake2s256').update(sampleMsg).digest()
  assert.deepStrictEqual(rustCore.blake2s(sampleMsg, null, 32), nodeB2s, 'blake2s unkeyed parity')

  const macKey = Buffer.alloc(32, 0x42)
  const mac16 = rustCore.blake2s(sampleMsg, macKey, 16)
  assert.strictEqual(mac16.length, 16, 'blake2s keyed 16-byte MAC length')
  assert.notDeepStrictEqual(mac16, rustCore.blake2s(sampleMsg, Buffer.alloc(32, 0x43), 16))

  const alice = rustCore.x25519Keypair()
  const bob = rustCore.x25519Keypair()
  assert.strictEqual(alice.privateKey.length, 32)
  assert.strictEqual(alice.publicKey.length, 32)
  const ssRustA = rustCore.x25519SharedSecret(alice.privateKey, bob.publicKey)
  const ssRustB = rustCore.x25519SharedSecret(bob.privateKey, alice.publicKey)
  assert.deepStrictEqual(ssRustA, ssRustB, 'X25519 DH symmetry')

  const PKCS8_PREFIX = Buffer.from('302e020100300506032b656e04220420', 'hex')
  const SPKI_PREFIX = Buffer.from('302a300506032b656e032100', 'hex')
  const ssNode = crypto.diffieHellman({
    privateKey: crypto.createPrivateKey({
      key: Buffer.concat([PKCS8_PREFIX, alice.privateKey]),
      format: 'der',
      type: 'pkcs8',
    }),
    publicKey: crypto.createPublicKey({
      key: Buffer.concat([SPKI_PREFIX, bob.publicKey]),
      format: 'der',
      type: 'spki',
    }),
  })
  assert.deepStrictEqual(ssRustA, ssNode, 'X25519 parity vs Node crypto.diffieHellman')

  const nonce = Buffer.alloc(12, 7)
  const aad = Buffer.from('warp-header-v1')
  const pt = Buffer.from('Secret WireGuard tunnel packet with UTF-8 سلام 🚀')
  const rustSealed = rustCore.chacha20Poly1305Seal(ssRustA, nonce, pt, aad)

  const nodeCipher = crypto.createCipheriv('chacha20-poly1305', ssRustA, nonce, { authTagLength: 16 })
  nodeCipher.setAAD(aad, { plaintextLength: pt.length })
  const nodeSealed = Buffer.concat([nodeCipher.update(pt), nodeCipher.final(), nodeCipher.getAuthTag()])
  assert.deepStrictEqual(rustSealed, nodeSealed, 'ChaCha20-Poly1305 seal parity vs Node crypto')

  const rustOpened = rustCore.chacha20Poly1305Open(ssRustB, nonce, nodeSealed, aad)
  assert.deepStrictEqual(rustOpened, pt, 'ChaCha20-Poly1305 open parity')

  const tampered = Buffer.from(rustSealed)
  tampered[tampered.length - 1] ^= 0xff
  assert.throws(() => rustCore.chacha20Poly1305Open(ssRustB, nonce, tampered, aad), /authentication failed/i)
  assert.throws(
    () => rustCore.chacha20Poly1305Open(ssRustB, nonce, rustSealed, Buffer.from('wrong-aad')),
    /authentication failed/i
  )
  console.log('  [PASS] 1.1: blake2s + x25519 + ChaCha20-Poly1305 parity & tamper rejection')
}

// 1.2 Vault / Secret Chat Crypto: aes256Gcm + pbkdf2Sha256 + sha256/sha1
{
  const key = Buffer.alloc(32, 0x11)
  const nonce = Buffer.alloc(12, 0x22)
  const aad = Buffer.from('account-vault-v2')
  const pt = Buffer.from('mtproto-session-secret-data-سلام')

  const { ciphertext, tag } = rustCore.aes256GcmEncrypt(key, nonce, pt, aad)
  const nodeCipher = crypto.createCipheriv('aes-256-gcm', key, nonce)
  nodeCipher.setAAD(aad)
  const nodeCt = Buffer.concat([nodeCipher.update(pt), nodeCipher.final()])
  const nodeTag = nodeCipher.getAuthTag()
  assert.deepStrictEqual(ciphertext, nodeCt, 'AES-256-GCM ciphertext parity')
  assert.deepStrictEqual(tag, nodeTag, 'AES-256-GCM tag parity')

  const dec = rustCore.aes256GcmDecrypt(key, nonce, ciphertext, tag, aad)
  assert.deepStrictEqual(dec, pt, 'AES-256-GCM decrypt parity')

  const badTag = Buffer.from(tag)
  badTag[0] ^= 0x01
  assert.throws(() => rustCore.aes256GcmDecrypt(key, nonce, ciphertext, badTag, aad), /authentication failed/i)

  const pw = Buffer.from('passcode-1234-جدید')
  const salt = Buffer.from('guidegram-salt-01')
  assert.deepStrictEqual(
    rustCore.pbkdf2Sha256(pw, salt, 1000, 32),
    crypto.pbkdf2Sync(pw, salt, 1000, 32, 'sha256'),
    'PBKDF2-SHA256 parity'
  )

  const hashInput = Buffer.from('abc-guidegram-digest-test')
  assert.deepStrictEqual(rustCore.sha256(hashInput), crypto.createHash('sha256').update(hashInput).digest())
  assert.deepStrictEqual(rustCore.sha1(hashInput), crypto.createHash('sha1').update(hashInput).digest())
  console.log('  [PASS] 1.2: AES-256-GCM + PBKDF2-SHA256 + SHA-256/SHA-1 parity & tamper rejection')
}

// 1.3 Persian/Arabic Normalizer & Search
{
  assert.strictEqual(rustCore.normalizePersian('  كِتابِ   يَار  ۱۲۳ '), 'کتاب یار 123')
  assert.strictEqual(rustCore.normalizePersian('می‌خواهم\u200Cبروم'), 'می خواهم بروم')
  assert.strictEqual(rustCore.compactPersian('دکتر مریم کریمی!'), 'دکترمریمکریمی')
  assert.deepStrictEqual(rustCore.tokenizePersian('مریم کریمی (پزشک)'), ['مریم', 'کریمی', 'پزشک'])
  assert.strictEqual(rustCore.levenshteinDistance('kitten', 'sitting'), 3)
  assert.strictEqual(rustCore.levenshteinDistance('سلام', 'سالم'), 2)

  const m1 = rustCore.fuzzyTokenMatch('دکتر کریمی', 'مریم کریمی (پزشک)')
  assert.ok(m1.matched && m1.score >= 0.55, `Expected fuzzy match for دکتر کریمی, got ${JSON.stringify(m1)}`)
  const m2 = rustCore.fuzzyTokenMatch('کشیک نمازی', 'کشیک بیمارستان نمازی شیراز')
  assert.ok(m2.matched && m2.score >= 0.55)
  const m3 = rustCore.fuzzyTokenMatch('فیزیک کوانتوم', 'مریم کریمی پزشک عمومی')
  assert.strictEqual(m3.matched, false)
  console.log('  [PASS] 1.3: normalizePersian, compactPersian, tokenizePersian, levenshteinDistance, fuzzyTokenMatch parity')
}

// 1.4 IPC Payload Redactor
{
  const botLog = 'bot=123456789:AABBCCDDEEFFGGHHIIJJKKLLMMNNOOPPQQ ready'
  const botRes = rustCore.redactTextSecrets(botLog, false)
  assert.strictEqual(botRes.text, 'bot=[REDACTED_BOT_TOKEN] ready')
  assert.strictEqual(botRes.redactions, 1)

  const bearerLog = 'Authorization: Bearer sk_live_1234567890abcdef123456'
  const bearerRes = rustCore.redactTextSecrets(bearerLog, false)
  assert.strictEqual(bearerRes.text, 'Authorization: Bearer [REDACTED_AUTH_TOKEN]')
  assert.strictEqual(bearerRes.redactions, 1)

  const hexApiKey = `apiKey=${'ab12cd34'.repeat(8)}`
  const hexRes = rustCore.redactTextSecrets(hexApiKey, false)
  assert.strictEqual(hexRes.text, 'apiKey=[REDACTED_HEX_KEY]')
  assert.strictEqual(hexRes.redactions, 1)

  const phoneAndPath = 'user=C:\\Users\\ersha\\session +989121234567'
  const phoneRes = rustCore.redactTextSecrets(phoneAndPath, true)
  assert.strictEqual(phoneRes.text, 'user=[LOCAL_USER_PATH]\\session [REDACTED_PHONE]')
  assert.strictEqual(phoneRes.redactions, 1)

  const cleanRes = rustCore.redactTextSecrets('hello world normal message 42', true)
  assert.strictEqual(cleanRes.text, 'hello world normal message 42')
  assert.strictEqual(cleanRes.redactions, 0)
  console.log('  [PASS] 1.4: redactTextSecrets (bot tokens, Bearer tokens, API keys, phone numbers, paths)')
}

// 1.5 Waveform Codec
{
  const samples = Array.from({ length: 32 }, (_, i) => i % 32)
  const encoded = rustCore.encodeMtprotoWaveform(samples)
  assert.strictEqual(encoded.length, 20)
  // JS reference 5-bit packer
  const jsBuf = Buffer.alloc(Math.ceil((samples.length * 5) / 8), 0)
  for (let i = 0; i < samples.length; i++) {
    const val = Math.max(0, Math.min(31, Math.round(samples[i])))
    const bitOffset = i * 5
    const byteOffset = Math.floor(bitOffset / 8)
    const bitShift = bitOffset % 8
    jsBuf[byteOffset] |= (val & 0x1f) << bitShift
    if (bitShift > 3 && byteOffset + 1 < jsBuf.length) {
      jsBuf[byteOffset + 1] |= (val & 0x1f) >> (8 - bitShift)
    }
  }
  assert.deepStrictEqual(encoded, jsBuf, 'encodeMtprotoWaveform bit-packing parity')
  assert.deepStrictEqual(rustCore.decodeMtprotoWaveform(encoded), samples, 'decodeMtprotoWaveform parity')
  assert.deepStrictEqual(rustCore.normalizeWaveformSamples([0, 0.5, 1.0, 0.5], 2), [8, 23])
  console.log('  [PASS] 1.5: decodeMtprotoWaveform, encodeMtprotoWaveform, normalizeWaveformSamples parity')
}

// 1.6 Compact MTProto Schema Index
const schemaJsonPath = path.resolve(rootDir, 'electron', 'mcp', 'data', 'mtprotoSchemaCompact.json')
const schemaRawStr = fs.readFileSync(schemaJsonPath, 'utf8')
const schemaArray = JSON.parse(schemaRawStr)
{
  const schemaCount = rustCore.getMtprotoSchemaCount()
  assert.strictEqual(
    schemaCount,
    schemaArray.length,
    `getMtprotoSchemaCount (${schemaCount}) must match mtprotoSchemaCompact.json (${schemaArray.length})`
  )
  assert.ok(schemaCount >= 800, `Expected >= 800 MTProto methods (actual=${schemaCount})`)

  const histRes = JSON.parse(rustCore.searchMtprotoSchema('messages.getHistory', null, 5))
  assert.ok(histRes.length > 0 && histRes[0].method === 'messages.getHistory')

  const chanRes = JSON.parse(rustCore.searchMtprotoSchema('', 'channels', 10))
  assert.strictEqual(chanRes.length, 10)
  assert.ok(chanRes.every((m) => m.category === 'channels'))
  console.log(
    `  [PASS] 1.6: MTProto schema index verified (${schemaCount} embedded methods; matches mtprotoSchemaCompact.json)`
  )
}

// 1.7 Compression Codec (gzip)
{
  const payload = Buffer.from(JSON.stringify(schemaArray.slice(0, 40)), 'utf8')
  const compressed = rustCore.gzipCompress(payload)
  assert.ok(compressed.length < payload.length, 'gzipCompress must shrink JSON payload')
  assert.deepStrictEqual(zlib.gunzipSync(compressed), payload, 'Rust gzip -> Node gunzip parity')
  assert.deepStrictEqual(
    rustCore.gzipDecompress(zlib.gzipSync(payload)),
    payload,
    'Node gzip -> Rust gzipDecompress parity'
  )
  assert.deepStrictEqual(rustCore.gzipDecompress(rustCore.gzipCompress(Buffer.alloc(0))), Buffer.alloc(0))
  console.log('  [PASS] 1.7: gzipCompress / gzipDecompress parity vs Node zlib')
}

// 1.8 Native Rust Core Microbenchmarks vs JS Baselines
console.log('\n[BENCH 1] Native Rust N-API vs Node/JS Baselines')
{
  // A) Persian normalization + fuzzy matching across 200 contact targets
  const PERSIAN_MAP = {
    '\u064A': '\u06CC', '\u0649': '\u06CC', '\u0626': '\u06CC', '\u06D2': '\u06CC',
    '\u0643': '\u06A9', '\u06AA': '\u06A9', '\u0629': '\u0647', '\u0622': '\u0627',
    '\u0623': '\u0627', '\u0625': '\u0627', '\u0671': '\u0627', '\u0624': '\u0648',
    '\u06C0': '\u0647', '\u06C1': '\u0647',
    '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4', '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9',
    '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9',
  }
  const PERSIAN_TITLES = new Set(['دکتر', 'خانم', 'اقای', 'آقای', 'مهندس', 'استاد', 'سید', 'سیده'])
  function jsNorm(s) {
    let out = ''
    for (let i = 0; i < s.length; i++) out += PERSIAN_MAP[s[i]] || s[i]
    return out
      .replace(/[\u064B-\u065F\u0670]/g, '')
      .replace(/[\u200B-\u200F\u202A-\u202E\uFEFF]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase()
  }
  function jsLev(a, b) {
    if (a === b) return 0
    const dp = Array.from({ length: b.length + 1 }, (_, i) => i)
    for (let i = 1; i <= a.length; i++) {
      let prev = dp[0]
      dp[0] = i
      for (let j = 1; j <= b.length; j++) {
        const tmp = dp[j]
        dp[j] = a[i - 1] === b[j - 1] ? prev : 1 + Math.min(prev, dp[j], dp[j - 1])
        prev = tmp
      }
    }
    return dp[b.length]
  }
  function jsFuzzy(q, t) {
    const nq = jsNorm(q)
    const nt = jsNorm(t)
    if (!nq || !nt) return false
    if (nt.includes(nq) || nq.includes(nt)) return true
    const qt = nq.split(/[\s\p{P}\p{S}]+/gu).filter(Boolean).filter((x) => !PERSIAN_TITLES.has(x))
    const tt = nt.split(/[\s\p{P}\p{S}]+/gu).filter(Boolean)
    let matched = 0
    let sum = 0
    for (const qk of qt) {
      let best = 0
      for (const tk of tt) {
        if (tk === qk) { best = 1; break }
        if (tk.includes(qk) || qk.includes(tk)) best = Math.max(best, 0.85)
        else best = Math.max(best, 1 - jsLev(qk, tk) / Math.max(qk.length, tk.length))
      }
      if (best >= 0.7) matched++
      sum += best
    }
    return matched > 0 && sum / Math.max(1, qt.length) >= 0.55
  }

  const contacts = Array.from({ length: 120 }, (_, i) =>
    i % 3 === 0
      ? `دکتر مریم کریمی متخصص قلب بیمارستان نمازی شماره ${i}`
      : `گروه کشیک شبانه داخلی شیراز بخش ${i}`
  )
  const queries = ['دکتر کریمی شیراز', 'کشیک نمازی', 'بخش داخلی بیمارستان']

  const rustFuzzyBench = measureOps('Rust fuzzyTokenMatch (batch)', 150, (iter) => {
    const q = queries[iter % queries.length]
    let hits = 0
    for (let i = 0; i < contacts.length; i++) {
      if (rustCore.fuzzyTokenMatch(q, contacts[i]).matched) hits++
    }
    return hits
  })
  const jsFuzzyBench = measureOps('JS fuzzyTokenMatch (batch)', 150, (iter) => {
    const q = queries[iter % queries.length]
    let hits = 0
    for (let i = 0; i < contacts.length; i++) {
      if (jsFuzzy(q, contacts[i])) hits++
    }
    return hits
  })
  logBenchComparison('Persian Fuzzy Search (120 targets/op)', rustFuzzyBench, jsFuzzyBench)

  // B) IPC Secret Redaction vs JS multi-regex baseline
  const JS_PATTERNS = [
    [/\b\d{8,12}:[A-Za-z0-9_-]{30,45}\b/g, '[REDACTED_BOT_TOKEN]'],
    [/\b[1-4]\/[A-Za-z0-9+/=_-]{40,}\b/g, '[REDACTED_SESSION_STRING]'],
    [/\b[0-9a-fA-F]{64,512}\b/g, '[REDACTED_HEX_KEY]'],
    [/\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g, '[REDACTED_JWT]'],
    [/(Bearer|Token)\s+[A-Za-z0-9._~+/-]{15,}/gi, '$1 [REDACTED_AUTH_TOKEN]'],
    [/\+?\b\d{10,15}\b/g, '[REDACTED_PHONE]'],
    [/([A-Za-z]:\\Users\\[^\\]+|(?:\/Users\/|\/home\/)[^\/]+)/gi, '[LOCAL_USER_PATH]'],
  ]
  const jsRedact = (str) => {
    let cur = str
    for (const [re, rep] of JS_PATTERNS) cur = cur.replace(re, rep)
    return cur
  }
  const redactSamples = [
    'Normal IPC message payload chat=12345 unread=2 title="گروه پزشکی شیراز"',
    'auth Bearer sk_live_1234567890abcdef123456 bot=123456789:AABBCCDDEEFFGGHHIIJJKKLLMMNNOOPPQQ path=C:\\Users\\ersha\\db',
    'session diagnostic ok latency=12ms dc=4',
  ]
  const rustRedactBench = measureOps('Rust redactTextSecrets', 20000, (i) =>
    rustCore.redactTextSecrets(redactSamples[i % redactSamples.length], true).text.length
  )
  const jsRedactBench = measureOps('JS multi-regex redact', 20000, (i) =>
    jsRedact(redactSamples[i % redactSamples.length]).length
  )
  logBenchComparison('IPC Secret Redaction', rustRedactBench, jsRedactBench)

  // C) MTProto Schema Search vs JS JSON.parse + filter baseline
  const schemaQueries = ['messages.getHistory', 'channels', 'stickers', 'auth.sendCode']
  const rustSchemaBench = measureOps('Rust searchMtprotoSchema', 500, (i) =>
    rustCore.searchMtprotoSchema(schemaQueries[i % schemaQueries.length], null, 20).length
  )
  const jsSchemaBench = measureOps('JS JSON.parse+filter schema', 500, (i) => {
    const q = schemaQueries[i % schemaQueries.length].toLowerCase()
    const parsed = JSON.parse(schemaRawStr)
    const out = parsed
      .filter(
        (m) =>
          m.method.toLowerCase().includes(q) ||
          m.action.toLowerCase().includes(q) ||
          m.description.toLowerCase().includes(q) ||
          (m.keywords && m.keywords.some((k) => k.toLowerCase().includes(q)))
      )
      .slice(0, 20)
    return JSON.stringify(out).length
  })
  logBenchComparison('MTProto Schema Search (vs cold JSON.parse+filter)', rustSchemaBench, jsSchemaBench, 3.0)

  // D) Pure-JS BLAKE2s / ChaCha20-Poly1305 / PBKDF2-SHA256 microbenchmarks (logging ops/sec & ratio)
  const cryptoBuf = Buffer.alloc(1024, 0x5a)
  const cryptoKey = Buffer.alloc(32, 0x33)
  const cryptoNonce = Buffer.alloc(12, 0x44)
  const rustB2sBench = measureOps('Rust blake2s (1KB)', 20000, () =>
    rustCore.blake2s(cryptoBuf, null, 32)[0]
  )
  const nodeB2sBench = measureOps('Node OpenSSL blake2s256 (1KB)', 20000, () =>
    crypto.createHash('blake2s256').update(cryptoBuf).digest()[0]
  )
  logBenchComparison('BLAKE2s 1KB (Rust N-API vs Node OpenSSL)', rustB2sBench, nodeB2sBench)

  const rustChachaBench = measureOps('Rust chacha20Poly1305Seal (1KB)', 20000, () =>
    rustCore.chacha20Poly1305Seal(cryptoKey, cryptoNonce, cryptoBuf, null)[0]
  )
  const nodeChachaBench = measureOps('Node OpenSSL chacha20-poly1305 (1KB)', 20000, () => {
    const c = crypto.createCipheriv('chacha20-poly1305', cryptoKey, cryptoNonce, { authTagLength: 16 })
    return Buffer.concat([c.update(cryptoBuf), c.final(), c.getAuthTag()])[0]
  })
  logBenchComparison('ChaCha20-Poly1305 1KB (Rust N-API vs Node OpenSSL)', rustChachaBench, nodeChachaBench)

  const rustPbkdf2Bench = measureOps('Rust pbkdf2Sha256 (1000 iter)', 400, () =>
    rustCore.pbkdf2Sha256(cryptoBuf, cryptoKey, 1000, 32)[0]
  )
  const nodePbkdf2Bench = measureOps('Node OpenSSL pbkdf2Sync (1000 iter)', 400, () =>
    crypto.pbkdf2Sync(cryptoBuf, cryptoKey, 1000, 32, 'sha256')[0]
  )
  logBenchComparison('PBKDF2-SHA256 1000i (Rust N-API vs Node OpenSSL)', rustPbkdf2Bench, nodePbkdf2Bench)
}

// ===========================================================================
// SUITE 2: Rust/WASM Frontend Engine (src/wasm/index.ts)
// ===========================================================================
console.log('\n[SUITE 2] Rust/WASM Frontend Engine (src/wasm/guidegram_wasm.wasm)')

const wasmSizeKb = wasmBytes.length / 1024
assert.ok(wasmBytes.length < 60 * 1024, `WASM binary must be < 60 KB (got ${wasmSizeKb.toFixed(2)} KB)`)
console.log(`  [PASS] 2.0: guidegram_wasm.wasm size = ${wasmSizeKb.toFixed(2)} KB (${wasmBytes.length} bytes < 60 KB)`)

const wasmOk = await wasmMod.initWasmEngine()
assert.strictEqual(wasmOk, true, 'initWasmEngine() must resolve true')
assert.strictEqual(wasmMod.isWasmReady(), true, 'isWasmReady() must be true')
console.log('  [PASS] 2.1: initWasmEngine() succeeded and isWasmReady() === true')

// 2.2 BiDi & Persian WASM Parity (including >= 64 byte UTF-8 strings that hit WASM!)
{
  const longRtl = 'سلام به همه دوستان عزیز در گروه تخصصی پزشکی شیراز و تهران برای بررسی پرونده های جدید'
  const longLtr = 'Hello Guidegram team! This is a long English paragraph used to test WASM BiDi path properly.'
  const longMixedRtl = 'Hello world سلام به همه دوستان عزیز در گروه پزشکی و مهندسی نرم افزار راهنما!'
  const longUrlOnly = 'https://t.me/guidegram_official/1234567890 @guidegram_bot https://example.com/path/to/page'

  assert.strictEqual(Buffer.byteLength(longRtl, 'utf8') >= 64, true)
  assert.strictEqual(Buffer.byteLength(longLtr, 'utf8') >= 64, true)

  assert.strictEqual(wasmMod.wasmIsRtl(''), false)
  assert.strictEqual(wasmMod.wasmIsRtl('Hello world'), false)
  assert.strictEqual(wasmMod.wasmIsRtl('123. سلام'), true)
  assert.strictEqual(wasmMod.wasmIsRtl(longRtl), true)
  assert.strictEqual(wasmMod.wasmIsRtl(longLtr), false)

  assert.strictEqual(wasmMod.wasmDetectDirection(''), 'auto')
  assert.strictEqual(wasmMod.wasmDetectDirection(longUrlOnly), 'auto')
  assert.strictEqual(wasmMod.wasmDetectDirection(longLtr), 'ltr')
  assert.strictEqual(wasmMod.wasmDetectDirection(longRtl), 'rtl')
  assert.strictEqual(wasmMod.wasmDetectDirection(longMixedRtl), 'rtl')

  const longPersianInput =
    '  كِتابِ   مَدرِسَة  ۱۲۳  می‌خواهم\u200Cبروم  آقای دكتر يوسفي  كتابخانه مركزي شيراز ٤٥٦  '
  assert.strictEqual(Buffer.byteLength(longPersianInput, 'utf8') >= 64, true)
  assert.strictEqual(
    wasmMod.wasmNormalizePersian(longPersianInput),
    'کتاب مدرسه 123 می خواهم بروم اقای دکتر یوسفی کتابخانه مرکزی شیراز 456'
  )
  console.log('  [PASS] 2.2: wasmIsRtl, wasmDetectDirection, wasmNormalizePersian (>= 64B WASM path) parity')
}

// 2.3 Grouped Media Layout (1..10 items) parity vs JS reference
function jsComputeGroupedMediaLayout(items, containerWidth, maxHeight = 420, spacing = 4, cornerRadius = 16) {
  const count = items.length
  if (count === 0) return []
  if (count === 1) {
    const item = items[0]
    const ratio = Math.max(0.2, Math.min(3.0, item.aspectRatio || 1))
    const h = Math.min(maxHeight, Math.round(containerWidth / ratio))
    return [{
      ...item, x: 0, y: 0, layoutWidth: containerWidth, layoutHeight: h,
      corners: { tl: cornerRadius, tr: cornerRadius, bl: cornerRadius, br: cornerRadius },
    }]
  }
  const rows = []
  if (count === 2) rows.push([items[0], items[1]])
  else if (count === 3) {
    if ((items[0].aspectRatio || 1) >= 1.2) { rows.push([items[0]]); rows.push([items[1], items[2]]) }
    else { rows.push([items[0], items[1]]); rows.push([items[2]]) }
  } else if (count === 4) { rows.push([items[0], items[1]]); rows.push([items[2], items[3]]) }
  else if (count <= 6) {
    const r1 = Math.ceil(count / 2)
    rows.push(items.slice(0, r1), items.slice(r1))
  } else {
    const r1 = Math.ceil(count / 3)
    const r2 = Math.ceil((count - r1) / 2)
    rows.push(items.slice(0, r1), items.slice(r1, r1 + r2), items.slice(r1 + r2))
  }
  const numRows = rows.length
  const maxAvailH = Math.max(100, maxHeight - (numRows - 1) * spacing)
  const targetRowH = Math.floor(maxAvailH / numRows)
  const results = []
  let currentY = 0
  rows.forEach((row, rowIndex) => {
    const availableWidth = containerWidth - (row.length - 1) * spacing
    const totalRatio = row.reduce((s, it) => s + Math.max(0.2, Math.min(3.0, it.aspectRatio || 1)), 0)
    let rowH = row.length === 1
      ? Math.min(targetRowH * 1.5, Math.round(availableWidth / totalRatio))
      : Math.min(targetRowH, Math.round(availableWidth / totalRatio))
    rowH = Math.max(60, rowH)
    let currentX = 0
    let accW = 0
    row.forEach((item, colIndex) => {
      let itemW
      if (colIndex === row.length - 1) itemW = availableWidth - accW
      else {
        const r = Math.max(0.2, Math.min(3.0, item.aspectRatio || 1))
        itemW = Math.round(availableWidth * (r / totalRatio))
        accW += itemW
      }
      results.push({
        ...item,
        x: currentX,
        y: currentY,
        layoutWidth: itemW,
        layoutHeight: rowH,
        corners: {
          tl: rowIndex === 0 && colIndex === 0 ? cornerRadius : 0,
          tr: rowIndex === 0 && colIndex === row.length - 1 ? cornerRadius : 0,
          bl: rowIndex === numRows - 1 && colIndex === 0 ? cornerRadius : 0,
          br: rowIndex === numRows - 1 && colIndex === row.length - 1 ? cornerRadius : 0,
        },
      })
      currentX += itemW + spacing
    })
    currentY += rowH + spacing
  })
  return results
}

{
  for (let count = 1; count <= 10; count++) {
    const items = Array.from({ length: count }, (_, i) => ({
      width: 400 + i * 50,
      height: 300 + (i % 3) * 100,
      aspectRatio: count === 3 && i === 0 ? 1.5 : 0.75 + (i % 4) * 0.35,
    }))
    const wasmLayout = wasmMod.wasmComputeGroupedMediaLayout(items, 400, 420, 4, 16)
    const jsLayout = jsComputeGroupedMediaLayout(items, 400, 420, 4, 16)
    assert.strictEqual(wasmLayout.length, jsLayout.length, `Layout count=${count} length`)
    for (let i = 0; i < count; i++) {
      assert.ok(Math.abs(wasmLayout[i].x - jsLayout[i].x) <= 1, `count=${count} item=${i} x`)
      assert.ok(Math.abs(wasmLayout[i].y - jsLayout[i].y) <= 1, `count=${count} item=${i} y`)
      assert.ok(
        Math.abs(wasmLayout[i].layoutWidth - jsLayout[i].layoutWidth) <= 1,
        `count=${count} item=${i} layoutWidth`
      )
      assert.ok(
        Math.abs(wasmLayout[i].layoutHeight - jsLayout[i].layoutHeight) <= 1,
        `count=${count} item=${i} layoutHeight`
      )
      assert.deepStrictEqual(wasmLayout[i].corners, jsLayout[i].corners, `count=${count} item=${i} corners`)
    }
  }
  console.log('  [PASS] 2.3: wasmComputeGroupedMediaLayout (1..10 items) parity vs JS')
}

// 2.4 Waveform Resampling (36 & 64 bars)
function jsResampleWaveform(samples, targetBars = 64) {
  if (targetBars <= 0) return []
  if (!samples || samples.length === 0) return Array(targetBars).fill(0)
  let maxSample = 0
  for (let i = 0; i < samples.length; i++) {
    const v = samples[i]
    if (Number.isFinite(v) && v > maxSample) maxSample = v
  }
  const unitScale = maxSample > 0 && maxSample <= 1.0
  if (samples.length === targetBars) {
    return samples.map((s) => {
      const v = Number.isFinite(s) && s > 0 ? s : 0
      return unitScale ? Math.min(31, v * 31) : v
    })
  }
  const out = new Array(targetBars)
  const step = samples.length / targetBars
  for (let i = 0; i < targetBars; i++) {
    const start = Math.floor(i * step)
    const end = Math.floor((i + 1) * step)
    let avg = 0
    if (end > start) {
      let sum = 0
      let count = 0
      for (let j = start; j < end && j < samples.length; j++) {
        const v = samples[j]
        if (Number.isFinite(v) && v > 0) sum += v
        count++
      }
      avg = count > 0 ? sum / count : 0
    } else {
      const v = samples[Math.min(start, samples.length - 1)]
      avg = Number.isFinite(v) && v > 0 ? v : 0
    }
    out[i] = unitScale ? Math.min(31, avg * 31) : avg
  }
  return out
}

{
  const unitSamples = Array.from({ length: 120 }, (_, i) => (Math.sin(i * 0.2) + 1) * 0.5)
  const rawSamples = Array.from({ length: 24 }, (_, i) => (i * 3) % 31)
  for (const bars of [36, 64]) {
    for (const input of [unitSamples, rawSamples]) {
      const wOut = wasmMod.wasmResampleWaveform(input, bars)
      const jOut = jsResampleWaveform(input, bars)
      assert.strictEqual(wOut.length, bars)
      for (let i = 0; i < bars; i++) {
        assert.ok(Math.abs(wOut[i] - jOut[i]) < 1e-3, `bars=${bars} idx=${i} diff: ${wOut[i]} vs ${jOut[i]}`)
      }
    }
  }
  console.log('  [PASS] 2.4: wasmResampleWaveform (36 & 64 bars, unit & 0..31 scales) parity')
}

// 2.5 Inline Token Scanner (UTF-16 + emoji offsets, all 9 token kinds)
function jsScanInlineTokens(text) {
  if (!text) return []
  const tokens = []
  const len = text.length
  const isBoundaryBefore = (idx) => idx === 0 || !/[A-Za-z0-9_\u0080-\uFFFF]/.test(text[idx - 1])
  let i = 0
  while (i < len) {
    if (i + 5 < len && text.startsWith('```', i)) {
      const close = text.indexOf('```', i + 3)
      if (close !== -1) {
        const end = close + 3
        tokens.push({ kind: 'pre', start: i, length: end - i, delimiterLength: 3 })
        i = end; continue
      }
    }
    if (text[i] === '`' && !text.startsWith('```', i)) {
      const close = text.indexOf('`', i + 1)
      if (close > i + 1 && !text.slice(i + 1, close).includes('\n')) {
        const end = close + 1
        tokens.push({ kind: 'code', start: i, length: end - i, delimiterLength: 1 })
        i = end; continue
      }
    }
    if (i + 4 < len && text.startsWith('**', i)) {
      const close = text.indexOf('**', i + 2)
      if (close > i + 2 && !text.slice(i + 2, close).includes('\n')) {
        const end = close + 2
        tokens.push({ kind: 'bold', start: i, length: end - i, delimiterLength: 2 })
        i = end; continue
      }
    }
    if (i + 4 < len && text.startsWith('__', i)) {
      const close = text.indexOf('__', i + 2)
      if (close > i + 2 && !text.slice(i + 2, close).includes('\n')) {
        const end = close + 2
        tokens.push({ kind: 'italic', start: i, length: end - i, delimiterLength: 2 })
        i = end; continue
      }
    }
    if (i + 4 < len && text.startsWith('||', i)) {
      const close = text.indexOf('||', i + 2)
      if (close > i + 2 && !text.slice(i + 2, close).includes('\n')) {
        const end = close + 2
        tokens.push({ kind: 'spoiler', start: i, length: end - i, delimiterLength: 2 })
        i = end; continue
      }
    }
    if (isBoundaryBefore(i) && /^https?:\/\//i.test(text.slice(i, i + 8))) {
      const prefixLen = text[i + 4].toLowerCase() === 's' ? 8 : 7
      let j = i + prefixLen
      while (j < len && !/[\s<>"']/.test(text[j])) j++
      while (j > i + prefixLen && /[.,;:!?)\]}]/.test(text[j - 1])) j--
      if (j > i + prefixLen) {
        tokens.push({ kind: 'url', start: i, length: j - i, delimiterLength: 0 })
        i = j; continue
      }
    }
    if (text[i] === '@' && isBoundaryBefore(i)) {
      let j = i + 1
      while (j < len && /[A-Za-z0-9_]/.test(text[j])) j++
      const unameLen = j - (i + 1)
      if (unameLen >= 3 && unameLen <= 32) {
        tokens.push({ kind: 'mention', start: i, length: j - i, delimiterLength: 0 })
        i = j; continue
      }
    }
    if (text[i] === '#' && isBoundaryBefore(i)) {
      let j = i + 1
      while (j < len && /[\p{L}\p{N}_]/u.test(text[j])) j++
      if (j > i + 1) {
        tokens.push({ kind: 'hashtag', start: i, length: j - i, delimiterLength: 0 })
        i = j; continue
      }
    }
    if (text[i] === '/' && (i === 0 || /\s/.test(text[i - 1])) && i + 1 < len && /[A-Za-z]/.test(text[i + 1])) {
      let j = i + 1
      while (j < len && /[A-Za-z0-9_]/.test(text[j])) j++
      if (j - (i + 1) <= 32) {
        if (j + 1 < len && text[j] === '@') {
          let k = j + 1
          while (k < len && /[A-Za-z0-9_]/.test(text[k])) k++
          if (k > j + 1) j = k
        }
        tokens.push({ kind: 'botcommand', start: i, length: j - i, delimiterLength: 0 })
        i = j; continue
      }
    }
    i++
  }
  return tokens
}

{
  const tokenText =
    '🚀 **سلام** __world__ `inline_code` ```const x = 1;``` ||spoiler_secret|| https://t.me/guidegram @guidegram #پزشکی /start@guidebot'
  assert.ok(Buffer.byteLength(tokenText, 'utf8') >= 64)
  const wasmTokens = wasmMod.wasmScanInlineTokens(tokenText)
  const jsTokens = jsScanInlineTokens(tokenText)
  assert.deepStrictEqual(wasmTokens, jsTokens, 'wasmScanInlineTokens UTF-16 & emoji offset parity')
  assert.deepStrictEqual(
    wasmTokens.map((t) => t.kind),
    ['bold', 'italic', 'code', 'pre', 'spoiler', 'url', 'mention', 'hashtag', 'botcommand']
  )
  // Verify UTF-16 slice alignment after surrogate-pair emoji 🚀 (2 UTF-16 units + space = 3)
  assert.strictEqual(tokenText.slice(wasmTokens[0].start, wasmTokens[0].start + wasmTokens[0].length), '**سلام**')
  console.log('  [PASS] 2.5: wasmScanInlineTokens (UTF-16 + emoji offsets, all 9 token kinds) parity')
}

// 2.6 WASM vs JS Microbenchmarks (>= 64-byte & packed linear-memory workloads)
console.log('\n[BENCH 2] Rust/WASM vs JS Baselines (>= 64B & Packed Linear Memory)')
{
  const longRichMsg =
    '🚀 **گزارش بخش اورژانس** __شیفت شب__ `ID=9042` ||محرمانه|| https://t.me/guidegram @dr_zolfi #پزشکی /status '.repeat(
      8
    )
  const wasmTokBench = measureOps('WASM wasmScanInlineTokens', 2000, () =>
    wasmMod.wasmScanInlineTokens(longRichMsg).length
  )
  const jsTokBench = measureOps('JS jsScanInlineTokens', 2000, () => jsScanInlineTokens(longRichMsg).length)
  logBenchComparison('Inline Tokenizer (~1KB UTF-16/emoji)', wasmTokBench, jsTokBench)

  const longPersian =
    '  كِتابِ   مَدرِسَة  ۱۲۳  می‌خواهم\u200Cبروم  آقای دكتر يوسفي  كتابخانه مركزي شيراز ٤٥٦  '.repeat(6)
  const PERSIAN_MAP_WASM = {
    '\u064A': '\u06CC', '\u0649': '\u06CC', '\u0626': '\u06CC', '\u06D2': '\u06CC',
    '\u0643': '\u06A9', '\u06AA': '\u06A9', '\u0629': '\u0647', '\u0622': '\u0627',
    '\u0623': '\u0627', '\u0625': '\u0627', '\u0671': '\u0627', '\u0624': '\u0648',
    '\u06C0': '\u0647', '\u06C1': '\u0647',
    '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4', '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9',
    '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9',
  }
  const jsNormWasm = (s) => {
    let out = ''
    for (let i = 0; i < s.length; i++) out += PERSIAN_MAP_WASM[s[i]] || s[i]
    return out
      .replace(/[\u064B-\u065F\u0670]/g, '')
      .replace(/[\u200B-\u200F\u202A-\u202E\uFEFF]/g, ' ')
      .replace(/[\t\r\n]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase()
  }
  const wasmNormBench = measureOps('WASM wasmNormalizePersian (~500B)', 4000, () =>
    wasmMod.wasmNormalizePersian(longPersian).length
  )
  const jsNormBench = measureOps('JS jsNormalizePersian (~500B)', 4000, () => jsNormWasm(longPersian).length)
  logBenchComparison('Persian Normalizer (~500B)', wasmNormBench, jsNormBench)

  const albumItems = Array.from({ length: 9 }, (_, i) => ({
    width: 800,
    height: 600,
    aspectRatio: 0.7 + (i % 4) * 0.3,
  }))
  const wasmLayoutBench = measureOps('WASM wasmComputeGroupedMediaLayout (9 items)', 10000, () =>
    wasmMod.wasmComputeGroupedMediaLayout(albumItems, 400, 420, 4, 16).length
  )
  const jsLayoutBench = measureOps('JS jsComputeGroupedMediaLayout (9 items)', 10000, () =>
    jsComputeGroupedMediaLayout(albumItems, 400, 420, 4, 16).length
  )
  logBenchComparison('Grouped Media Layout (9 items)', wasmLayoutBench, jsLayoutBench)

  const waveSamples = Array.from({ length: 512 }, (_, i) => (Math.sin(i * 0.1) + 1) * 0.5)
  const wasmWaveBench = measureOps('WASM wasmResampleWaveform (512->64)', 10000, () =>
    wasmMod.wasmResampleWaveform(waveSamples, 64).length
  )
  const jsWaveBench = measureOps('JS jsResampleWaveform (512->64)', 10000, () =>
    jsResampleWaveform(waveSamples, 64).length
  )
  logBenchComparison('Waveform Resample (512->64 bars)', wasmWaveBench, jsWaveBench)
}

// ===========================================================================
// SUITE 3: Static Modular Architecture Gate
// ===========================================================================
console.log('\n[SUITE 3] Static Modular Architecture Gate')

// 3.1 Former God File Entrypoints <= 300 lines
const formerGodFiles = [
  'src/components/SettingsModal.tsx',
  'src/components/ChatViewport.tsx',
  'electron/telegram/accountManager.ts',
  'electron/main.ts',
  'electron/preload.ts',
  'src/i18n/translations.ts',
]
for (const rel of formerGodFiles) {
  const full = path.resolve(rootDir, rel)
  assert.ok(fs.existsSync(full), `Missing modular entrypoint: ${rel}`)
  const lineCount = fs.readFileSync(full, 'utf8').split(/\r?\n/).length
  assert.ok(lineCount <= 300, `${rel} exceeds 300 lines (got ${lineCount})`)
  console.log(`  [PASS] 3.1: ${rel} = ${lineCount} lines (<= 300)`)
}

// 3.2 src/services/ contains ONLY mobileBridge.ts and telegramReactionEngine.ts
const servicesDir = path.resolve(rootDir, 'src', 'services')
const serviceEntries = fs.readdirSync(servicesDir).sort()
assert.deepStrictEqual(
  serviceEntries,
  ['mobileBridge.ts', 'telegramReactionEngine.ts'],
  `src/services/ must contain ONLY mobileBridge.ts & telegramReactionEngine.ts (got ${JSON.stringify(serviceEntries)})`
)
console.log('  [PASS] 3.2: src/services/ contains ONLY mobileBridge.ts and telegramReactionEngine.ts')

// 3.3 Zero circular ESM/TS dependencies across electron/ and src/
function walkTsJsFiles(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name)
    if (entry.isDirectory()) walkTsJsFiles(p, out)
    else if (/\.(ts|tsx|mts|cts|js|jsx|mjs|cjs)$/.test(entry.name) && !entry.name.endsWith('.d.ts')) {
      out.push(path.resolve(p))
    }
  }
  return out
}

function resolveModuleSpecifier(fromFile, spec) {
  let base = null
  if (spec.startsWith('./') || spec.startsWith('../')) {
    base = path.resolve(path.dirname(fromFile), spec)
  } else if (spec.startsWith('@/')) {
    base = path.resolve(rootDir, 'src', spec.slice(2))
  } else {
    return null
  }
  const exts = ['.ts', '.tsx', '.mts', '.cts', '.js', '.jsx', '.mjs', '.cjs']
  const candidates = [base, ...exts.map((e) => base + e), ...exts.map((e) => path.join(base, 'index' + e))]
  for (const c of candidates) {
    if (fs.existsSync(c) && fs.statSync(c).isFile()) return path.resolve(c)
  }
  return null
}

function detectImportCycles(scanDirRel) {
  const files = walkTsJsFiles(path.resolve(rootDir, scanDirRel))
  const graph = new Map()
  for (const f of files) {
    const src = fs.readFileSync(f, 'utf8')
    const sf = ts.createSourceFile(f, src, ts.ScriptTarget.Latest, true)
    const deps = new Set()
    const visit = (node) => {
      if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
        if (!node.importClause?.isTypeOnly) {
          const target = resolveModuleSpecifier(f, node.moduleSpecifier.text)
          if (target) deps.add(target)
        }
      } else if (ts.isExportDeclaration(node) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) {
        if (!node.isTypeOnly) {
          const target = resolveModuleSpecifier(f, node.moduleSpecifier.text)
          if (target) deps.add(target)
        }
      }
      ts.forEachChild(node, visit)
    }
    visit(sf)
    graph.set(f, Array.from(deps))
  }

  const state = new Map()
  const stack = []
  const cycles = []
  const dfs = (u) => {
    state.set(u, 1)
    stack.push(u)
    for (const v of graph.get(u) || []) {
      const s = state.get(v) || 0
      if (s === 1) {
        const idx = stack.indexOf(v)
        cycles.push(stack.slice(idx).concat(v).map((p) => path.relative(rootDir, p).replace(/\\/g, '/')))
      } else if (s === 0) {
        dfs(v)
      }
    }
    stack.pop()
    state.set(u, 2)
  }
  for (const f of graph.keys()) {
    if ((state.get(f) || 0) === 0) dfs(f)
  }
  return { fileCount: graph.size, cycles }
}

const failures = []

const electronGraph = detectImportCycles('electron')
if (electronGraph.cycles.length === 0) {
  console.log(`  [PASS] 3.3a: Zero circular dependencies in electron/ (${electronGraph.fileCount} modules scanned)`)
} else {
  const msg = `Circular dependencies detected in electron/: ${JSON.stringify(electronGraph.cycles)}`
  console.error(`  [FAIL] 3.3a: ${msg}`)
  failures.push(msg)
}

const srcGraph = detectImportCycles('src')
if (srcGraph.cycles.length === 0) {
  console.log(`  [PASS] 3.3b: Zero circular dependencies in src/ (${srcGraph.fileCount} modules scanned)`)
} else {
  const msg = `Circular dependencies detected in src/: ${JSON.stringify(srcGraph.cycles)}`
  console.error(`  [FAIL] 3.3b: ${msg}`)
  failures.push(msg)
}

// ===========================================================================
// SUITE 4: Footprint & Secret Scan Gate
// ===========================================================================
console.log('\n[SUITE 4] Footprint & Secret Scan Gate')

function getDirStats(dirPath) {
  if (!fs.existsSync(dirPath)) return null
  let totalBytes = 0
  let fileCount = 0
  const stack = [dirPath]
  while (stack.length > 0) {
    const cur = stack.pop()
    for (const entry of fs.readdirSync(cur, { withFileTypes: true })) {
      const p = path.join(cur, entry.name)
      if (entry.isDirectory()) stack.push(p)
      else if (entry.isFile()) {
        fileCount++
        totalBytes += fs.statSync(p).size
      }
    }
  }
  return { totalBytes, fileCount }
}

function formatSize(bytes) {
  const mb = bytes / (1024 * 1024)
  const kb = bytes / 1024
  return `${mb.toFixed(2)} MB (${kb.toFixed(1)} KB)`
}

const distDir = path.resolve(rootDir, 'dist')
const distElectronDir = path.resolve(rootDir, 'dist-electron')
const distStats = getDirStats(distDir)
const distElectronStats = getDirStats(distElectronDir)

console.log(
  `  [INFO] v2.7.1 Baseline: dist 5.39 MB | dist-electron 3.87 MB | node_modules 737.11 MB`
)
if (distStats) {
  console.log(`  [INFO] Current dist/: ${formatSize(distStats.totalBytes)} across ${distStats.fileCount} files`)
} else {
  console.log('  [INFO] dist/ not present yet (pre-build)')
}
if (distElectronStats) {
  console.log(
    `  [INFO] Current dist-electron/: ${formatSize(distElectronStats.totalBytes)} across ${distElectronStats.fileCount} files`
  )
} else {
  console.log('  [INFO] dist-electron/ not present yet (pre-build)')
}

if (distStats) {
  const secretPattern = /(?:AIzaSy[A-Za-z0-9_-]{10,}|\bsk-(?:proj-|ant-|live-|test-)?[A-Za-z0-9_-]{16,}|\bghp_[A-Za-z0-9]{20,}|\bAQ\.[A-Za-z0-9_-]{10,}|Bearer [A-Za-z0-9._~+/-]{12,})/
  const leaks = []
  const stack = [distDir]
  while (stack.length > 0) {
    const cur = stack.pop()
    for (const entry of fs.readdirSync(cur, { withFileTypes: true })) {
      const p = path.join(cur, entry.name)
      if (entry.isDirectory()) stack.push(p)
      else if (entry.isFile() && /\.(js|mjs|cjs|css|html|json|txt)$/i.test(entry.name)) {
        const content = fs.readFileSync(p, 'utf8')
        const m = content.match(secretPattern)
        if (m) leaks.push({ file: path.relative(rootDir, p), match: m[0] })
      }
    }
  }
  if (leaks.length === 0) {
    console.log('  [PASS] 4.1: Zero secret leaks (AIzaSy|sk-|ghp|AQ.|Bearer ) in dist/')
  } else {
    const msg = `Client bundle secret leaks detected in dist/: ${JSON.stringify(leaks)}`
    console.error(`  [FAIL] 4.1: ${msg}`)
    failures.push(msg)
  }
}

if (failures.length > 0) {
  console.error('\n====================================================================')
  console.error(`ARCHITECTURE / BENCHMARK GATE FAILED (${failures.length} error(s)):`)
  for (const f of failures) console.error(`  - ${f}`)
  console.error('====================================================================')
  process.exit(1)
}

console.log('\n====================================================================')
console.log('ALL RUST ARCHITECTURE & BENCHMARK GATES PASSED!')
console.log('====================================================================')
