import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const REPO_ROOT = path.resolve(__dirname, '..')

const AUDIT_JSON_PATH = path.join(REPO_ROOT, '_internal', 'reports', 'guidegram_capability_audit.json')
const AUDIT_MD_PATH = path.join(REPO_ROOT, '_internal', 'reports', 'guidegram_capability_audit.md')
const ROADMAP_MD_PATH = path.join(REPO_ROOT, '_internal', 'strategy', 'GUIDEGRAM_UPSTREAM_PLAYBOOK_ROADMAP.md')

const VALID_STATUSES = new Set(['Present', 'Partial', 'Missing', 'Guidegram-Leads'])
const VALID_DOMAINS = new Set([
  'client-ml',
  'media-rendering',
  'tdesktop-ui',
  'mtproto-protocol',
  'bot-api',
  'calls-webrtc',
  'guidegram-leads',
])
const VALID_PRIORITIES = new Set(['P0', 'P1', 'P2', 'Leapfrog'])

const RC6_BASELINE_HASHES = {
  'RELEASE_NOTES.md': 'F18CC0A1088D07DEAD473A10CB9611DA1AB1D4994691B699956A2EB1C30E27E9',
  'package.json': '2AC33389FD2190D0A444EA89EB45EFF8CB191017AFAF49565AEA53E9D97E77AA',
  'src-tauri/tauri.conf.json': 'BE6FCEF76C5B23EF64AD749C13342244B83DBEF1639A82C8F798784B13C83661',
  'crates/guidegram-wasm/Cargo.toml': 'D0A1DE22D5FB564FB2F24F4E3097D1A7C29546494C3F5EF9B7A2F8265D3240E7',
}

const RC6_VERSION_MANIFESTS = [
  'RELEASE_NOTES.md',
  'package.json',
  'src-tauri/tauri.conf.json',
  'src-tauri/Cargo.toml',
  'crates/guidegram-core/Cargo.toml',
  'crates/guidegram-wasm/Cargo.toml',
]

console.log('🧪 Starting Capability Audit, Declaration AST & Scope Verification...')

function isInsideRepo(relPath) {
  if (!relPath || typeof relPath !== 'string' || path.isAbsolute(relPath)) return false
  const resolved = path.resolve(REPO_ROOT, relPath)
  const rel = path.relative(REPO_ROOT, resolved)
  return rel !== '' && !rel.startsWith('..') && !path.isAbsolute(rel)
}

function stripCommentsPreserveStrings(source, isRust) {
  let out = ''
  let i = 0
  const n = source.length
  while (i < n) {
    const ch = source[i]
    const next = source[i + 1]
    // Line comment
    if (ch === '/' && next === '/') {
      while (i < n && source[i] !== '\n') i++
      continue
    }
    // Block comment
    if (ch === '/' && next === '*') {
      i += 2
      while (i < n && !(source[i] === '*' && source[i + 1] === '/')) {
        if (source[i] === '\n') out += '\n'
        i++
      }
      i += 2
      continue
    }
    // Strings
    if (ch === '"' || ch === "'" || (!isRust && ch === '`')) {
      // Avoid treating Rust lifetime 'a as a char literal
      if (isRust && ch === "'") {
        const rest = source.slice(i, i + 6)
        if (!/^'(?:\\.|[^'\\])'/.test(rest)) {
          out += ch
          i++
          continue
        }
      }
      const quote = ch
      out += ch
      i++
      while (i < n) {
        const c = source[i]
        out += c
        if (c === '\\' && i + 1 < n) {
          out += source[i + 1]
          i += 2
          continue
        }
        i++
        if (c === quote) break
      }
      continue
    }
    out += ch
    i++
  }
  return out
}

function escapeRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function hasSymbolDeclaration(filePath, rawContent, symbol) {
  const ext = path.extname(filePath).toLowerCase()
  const isRust = ext === '.rs'
  const content = stripCommentsPreserveStrings(rawContent, isRust)
  const sym = escapeRegex(symbol)

  if (isRust) {
    const vis = String.raw`(?:pub(?:\s*\([^)]+\))?\s+)?`
    const mods = String.raw`(?:(?:async|unsafe|const|extern(?:\s+"[^"]+")?)\s+)*`
    const patterns = [
      new RegExp(String.raw`(?:^|[\n;{])\s*${vis}${mods}(?:fn|struct|enum|mod|trait|type|const|static)\s+${sym}\b`),
      new RegExp(String.raw`(?:^|[\n;])\s*macro_rules!\s+${sym}\b`),
      new RegExp(String.raw`(?:^|[\n;])\s*impl(?:\s*<[^>]*>)?\s+(?:[A-Za-z0-9_:<>,\s]+?\s+for\s+)?${sym}\b`),
      new RegExp(String.raw`(?:^|[\n;])\s*pub\s+use\s+[^;]*\b${sym}\b`),
    ]
    return patterns.some((re) => re.test(content))
  }

  // TypeScript / JavaScript declarations
  const tsPatterns = [
    new RegExp(
      String.raw`(?:^|[\n;])\s*(?:export\s+(?:default\s+)?)?(?:declare\s+)?(?:async\s+)?(?:function\*?|const|let|var|class|abstract\s+class|interface|type|enum)\s+${sym}\b`
    ),
    new RegExp(String.raw`(?:^|[\n;])\s*export\s*\{[^}]*\b${sym}\b[^}]*\}`),
    new RegExp(String.raw`(?:^|[\n;])\s*export\s+default\s+${sym}\b`),
  ]
  return tsPatterns.some((re) => re.test(content))
}

function verifyCapabilityAuditSchemaAndSymbols() {
  console.log('  [1/4] Audit JSON schema & independent symbol declaration check...')
  assert.ok(fs.existsSync(AUDIT_JSON_PATH), 'guidegram_capability_audit.json must exist')
  const audit = JSON.parse(fs.readFileSync(AUDIT_JSON_PATH, 'utf-8'))

  assert.equal(typeof audit.generated_at, 'string')
  assert.equal(audit.guidegram_version, '3.0.0-rc.6')
  assert.equal(typeof audit.guidegram_tl_layer, 'number')
  assert.equal(typeof audit.upstream_tl_layer, 'number')
  assert.ok(Array.isArray(audit.items) && audit.items.length > 0, 'audit.items must be a non-empty array')

  const seenIds = new Set()
  const statusCounts = { Present: 0, Partial: 0, Missing: 0, 'Guidegram-Leads': 0 }
  const fileCache = new Map()
  let totalRefsChecked = 0
  let totalSymbolsChecked = 0

  for (const item of audit.items) {
    assert.match(item.id, /^CAP-\d{3}$/, `Invalid CAP id: ${item.id}`)
    assert.ok(!seenIds.has(item.id), `Duplicate CAP id: ${item.id}`)
    seenIds.add(item.id)

    assert.ok(VALID_DOMAINS.has(item.domain), `Invalid domain for ${item.id}: ${item.domain}`)
    assert.ok(typeof item.feature === 'string' && item.feature.trim().length > 0, `Empty feature in ${item.id}`)
    assert.ok(VALID_STATUSES.has(item.status), `Invalid status for ${item.id}: ${item.status}`)
    statusCounts[item.status]++

    assert.ok(Array.isArray(item.upstream_refs) && item.upstream_refs.length > 0, `${item.id} needs non-empty upstream_refs`)
    for (const uref of item.upstream_refs) {
      assert.ok(uref.repo && uref.ref_type && uref.ref_value && uref.detail, `${item.id} has incomplete upstream_ref`)
    }

    assert.ok(typeof item.gap_summary === 'string' && item.gap_summary.trim().length > 0, `${item.id} needs gap_summary`)
    assert.ok(VALID_PRIORITIES.has(item.priority_hint), `Invalid priority_hint for ${item.id}: ${item.priority_hint}`)

    assert.ok(Array.isArray(item.guidegram_refs) && item.guidegram_refs.length > 0, `${item.id} needs guidegram_refs`)
    for (const gref of item.guidegram_refs) {
      assert.ok(isInsideRepo(gref.path), `${item.id} guidegram_ref path escapes repo: ${gref.path}`)
      const absPath = path.resolve(REPO_ROOT, gref.path)
      assert.ok(fs.existsSync(absPath) && fs.statSync(absPath).isFile(), `${item.id} missing cited file: ${gref.path}`)
      totalRefsChecked++

      assert.ok(Array.isArray(gref.symbols) && gref.symbols.length > 0, `${item.id} (${gref.path}) needs symbols[]`)
      let content = fileCache.get(absPath)
      if (content === undefined) {
        content = fs.readFileSync(absPath, 'utf-8')
        fileCache.set(absPath, content)
      }

      for (const sym of gref.symbols) {
        assert.match(
          sym,
          /^[A-Za-z_][A-Za-z0-9_]*$/,
          `${item.id} (${gref.path}) symbol '${sym}' must be a bare identifier (no ::, ., /)`
        )
        assert.ok(
          hasSymbolDeclaration(absPath, content, sym),
          `${item.id} (${gref.path}) symbol '${sym}' is NOT declared in that file!`
        )
        totalSymbolsChecked++
      }
    }
  }

  for (const st of VALID_STATUSES) {
    assert.ok(statusCounts[st] > 0, `Status '${st}' must have at least 1 item in audit`)
  }

  console.log(
    `    Verified ${audit.items.length} CAP items, ${totalRefsChecked} file refs, ${totalSymbolsChecked} declared symbols.`
  )
  return { audit, statusCounts }
}

function verifyJsonMdParity({ audit, statusCounts }) {
  console.log('  [2/4] Audit JSON <-> Markdown parity check...')
  assert.ok(fs.existsSync(AUDIT_MD_PATH), 'guidegram_capability_audit.md must exist')
  const md = fs.readFileSync(AUDIT_MD_PATH, 'utf-8')

  // Verify summary table counts in MD match JSON counts
  for (const [status, count] of Object.entries(statusCounts)) {
    const countRe = new RegExp(`\\*\\*${escapeRegex(status)}\\*\\*\\s*\\|\\s*\`${count}\``)
    assert.match(md, countRe, `MD summary table count mismatch for ${status} (expected ${count})`)
  }
  const totalRe = new RegExp(`\\*\\*Total Audited\\*\\*\\s*\\|\\s*\\*\\*\`${audit.items.length}\`\\*\\*`)
  assert.match(md, totalRe, `MD summary total count mismatch (expected ${audit.items.length})`)

  // Verify every CAP-xxx ID and its status/priority appear in MD table rows
  const mdCaps = new Set()
  for (const line of md.splitlines ? md.splitlines() : md.split(/\r?\n/)) {
    const m = line.match(/^\|\s*\*\*(CAP-\d{3})\*\*\s*\|/)
    if (m) mdCaps.add(m[1])
  }

  for (const item of audit.items) {
    assert.ok(mdCaps.has(item.id), `${item.id} missing from guidegram_capability_audit.md table`)
    const rowRe = new RegExp(
      `\\|\\s*\\*\\*${escapeRegex(item.id)}\\*\\*\\s*\\|[^|]+\\|\\s*\`${escapeRegex(item.status)}\`\\s*\\|\\s*\`${escapeRegex(item.priority_hint)}\`\\s*\\|`
    )
    assert.match(md, rowRe, `MD row status/priority mismatch for ${item.id} (${item.status} / ${item.priority_hint})`)
  }

  const jsonIds = new Set(audit.items.map((x) => x.id))
  for (const mdId of mdCaps) {
    assert.ok(jsonIds.has(mdId), `MD contains extra ${mdId} missing from JSON`)
  }
}

function verifyRoadmapRubric() {
  console.log('  [3/4] Implementation Playbook & Roadmap rubric check...')
  assert.ok(fs.existsSync(ROADMAP_MD_PATH), 'GUIDEGRAM_UPSTREAM_PLAYBOOK_ROADMAP.md must exist')
  const roadmap = fs.readFileSync(ROADMAP_MD_PATH, 'utf-8')
  assert.ok(roadmap.trim().length > 2000, 'Roadmap must be substantive')

  // Scoring formula components
  assert.match(roadmap, /Impact/, 'Roadmap must specify Impact dimension')
  assert.match(roadmap, /StrategicLeverage/, 'Roadmap must specify StrategicLeverage dimension')
  assert.match(roadmap, /Effort/, 'Roadmap must specify Effort dimension')
  assert.match(
    roadmap,
    /Impact\}?\s*(?:\\times|\*)\s*2[\s\S]*StrategicLeverage[\s\S]*6\s*-\s*(?:\\text\{)?Effort/,
    'Roadmap must define weighted Score formula'
  )

  // Tiers
  for (const tier of ['P0', 'P1', 'P2', 'Leapfrog']) {
    assert.ok(roadmap.includes(tier), `Roadmap missing tier ${tier}`)
  }

  // Dependency DAG & Phases
  assert.match(roadmap, /Dependency DAG/i, 'Roadmap must include Dependency DAG')
  for (const phase of ['Phase A', 'Phase B', 'Phase C', 'Phase D']) {
    assert.ok(roadmap.includes(phase), `Roadmap missing ${phase}`)
  }

  // Rust crate placement
  assert.ok(roadmap.includes('guidegram-core'), 'Roadmap must cover crates/guidegram-core placement')
  assert.ok(roadmap.includes('guidegram-wasm'), 'Roadmap must cover crates/guidegram-wasm placement')

  // Leapfrog section non-empty
  const leapIdx = roadmap.search(/##\s+4\.\s+Leapfrog/i)
  assert.ok(leapIdx !== -1, 'Roadmap must include Leapfrog Differentiator Blueprints section')
  assert.ok(roadmap.slice(leapIdx).trim().length > 400, 'Leapfrog section must be detailed and non-empty')
}

function verifyScopeBoundaryAndRc6Hashes() {
  console.log('  [4/4] RC6 version identity, untouched RC6 SHA-256 & Phase A–D scope verification...')
  const gitRes = spawnSync('git', ['status', '--short'], {
    cwd: REPO_ROOT,
    encoding: 'utf-8',
  })
  assert.equal(gitRes.status, 0, `git status --short failed: ${gitRes.stderr}`)

  const lines = gitRes.stdout
    .split(/\r?\n/)
    .map((l) => l.trimEnd())
    .filter(Boolean)

  for (const line of lines) {
    const statusCode = line.slice(0, 2)
    const rawPath = line.slice(3).trim()
    const pathsToCheck = rawPath.includes(' -> ') ? rawPath.split(' -> ').map((p) => p.trim()) : [rawPath]
    for (const p of pathsToCheck) {
      const norm = p.replace(/\\/g, '/')
      // Forbid accidental temp/backup/Electron files in workspace
      assert.ok(
        !/(?:\.tmp|\.bak|\.orig|\.swp|electron-main\.cjs)$/i.test(norm),
        `Scope hygiene violation: disallowed artifact '${norm}' (status line: '${line}')`
      )
      if ((norm.startsWith('src/') || norm.startsWith('src-tauri/') || norm.startsWith('crates/')) && statusCode.includes('D')) {
        assert.fail(`Scope violation: unexpected deletion under app source tree: '${norm}'`)
      }
    }
  }

  for (const relPath of RC6_VERSION_MANIFESTS) {
    const absPath = path.resolve(REPO_ROOT, relPath)
    assert.ok(fs.existsSync(absPath), `RC6 manifest missing: ${relPath}`)
    const raw = fs.readFileSync(absPath, 'utf-8')
    if (relPath.endsWith('.json')) {
      const parsed = JSON.parse(raw)
      assert.equal(parsed.version, '3.0.0-rc.6', `${relPath} must retain version "3.0.0-rc.6"`)
    } else if (relPath.endsWith('Cargo.toml')) {
      assert.match(raw, /^version\s*=\s*"3\.0\.0-rc\.6"/m, `${relPath} must retain version = "3.0.0-rc.6"`)
    } else {
      assert.ok(raw.includes('3.0.0-rc.6'), `${relPath} must retain 3.0.0-rc.6 release header`)
    }
  }

  for (const [relPath, expectedSha] of Object.entries(RC6_BASELINE_HASHES)) {
    const absPath = path.resolve(REPO_ROOT, relPath)
    assert.ok(fs.existsSync(absPath), `Protected RC6 file missing: ${relPath}`)
    const bytes = fs.readFileSync(absPath)
    const actualSha = crypto.createHash('sha256').update(bytes).digest('hex').toUpperCase()
    assert.equal(
      actualSha,
      expectedSha,
      `RC6 immutability violation for ${relPath}: expected ${expectedSha}, got ${actualSha}`
    )
  }
}

function main() {
  const auditInfo = verifyCapabilityAuditSchemaAndSymbols()
  verifyJsonMdParity(auditInfo)
  verifyRoadmapRubric()
  verifyScopeBoundaryAndRc6Hashes()
  console.log('✅ All Capability Audit, Declaration AST & Scope Boundary checks passed!')
}

main()
