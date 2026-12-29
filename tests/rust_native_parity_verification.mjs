import { strict as assert } from 'assert'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const rootDir = path.resolve(__dirname, '..')

console.log('🧪 Starting Rust Native IPC, Layer 233 TL, MCP & SQLite WAL Parity Verification...')

// ---------------------------------------------------------------------------
// 1. Parse all channels from src/platform/ipcChannelMap.generated.ts
// ---------------------------------------------------------------------------
const channelMapSrc = fs.readFileSync(
  path.join(rootDir, 'src', 'platform', 'ipcChannelMap.generated.ts'),
  'utf-8'
)
const channelSpecs = []
for (const match of channelMapSrc.matchAll(/"([^"]+)":\s*\{\s*channel:\s*"([^"]+)"/g)) {
  channelSpecs.push({ apiMethod: match[1], channel: match[2] })
}
assert(channelSpecs.length >= 1200, `Expected >= 1200 IPC channels, got ${channelSpecs.length}`)

// ---------------------------------------------------------------------------
// 2. Parse Layer 233 TL functions from src-tauri/tl/api.tl (mirroring build.rs)
// ---------------------------------------------------------------------------
const apiTlSrc = fs.readFileSync(path.join(rootDir, 'src-tauri', 'tl', 'api.tl'), 'utf-8')
const fnSectionIdx = apiTlSrc.indexOf('---functions---')
assert(fnSectionIdx !== -1, 'src-tauri/tl/api.tl must contain ---functions--- section')
const fnSection = apiTlSrc
  .slice(fnSectionIdx + '---functions---'.length)
  .replace(/\/\/[^\r\n]*/g, '')

function toKebabCase(input) {
  let out = ''
  for (let i = 0; i < input.length; i++) {
    const c = input[i]
    if (c === '_') {
      out += '-'
      continue
    }
    if (c >= 'A' && c <= 'Z') {
      const prev = i > 0 ? input[i - 1] : null
      const next = i + 1 < input.length ? input[i + 1] : null
      if (prev) {
        const prevUpper = prev >= 'A' && prev <= 'Z'
        const prevLower = prev >= 'a' && prev <= 'z'
        const prevDigit = prev >= '0' && prev <= '9'
        const nextLower = next !== null && next >= 'a' && next <= 'z'
        const splitAcronym =
          prevUpper && nextLower && !(prev === 'I' && c === 'D' && next === 's')
        if (prevLower || prevDigit || splitAcronym) {
          out += '-'
        }
      }
      out += c.toLowerCase()
    } else {
      out += c
    }
  }
  return out
}

const tlFunctions = new Map() // tl_name -> { tlName, ns, name, rawChannel }
for (const rawStmt of fnSection.split(';')) {
  const stmt = rawStmt.replace(/\s+/g, ' ').trim()
  if (!stmt || stmt.startsWith('---')) continue
  // Skip generic Type-parameter wrappers (def_has_generic_ref in build.rs)
  if (/\{[^}]*:\s*Type\}/.test(stmt) || /![A-Z]/.test(stmt)) continue
  const m = stmt.match(/^([a-zA-Z0-9_.]+)#[0-9a-fA-F]+/)
  if (!m) continue
  const tlName = m[1]
  const dotIdx = tlName.indexOf('.')
  const ns = dotIdx === -1 ? '' : tlName.slice(0, dotIdx)
  const name = dotIdx === -1 ? tlName : tlName.slice(dotIdx + 1)
  const kebab = toKebabCase(name)
  const rawChannel = ns ? `telegram:${ns}:${kebab}-raw` : `telegram:root:${kebab}-raw`
  tlFunctions.set(tlName, { tlName, ns, name, rawChannel })
}

assert(
  tlFunctions.size >= 850,
  `Expected >= 850 Layer 233 TL functions in api.tl, got ${tlFunctions.size}`
)

const tlByRawChannel = new Map()
for (const fn of tlFunctions.values()) {
  tlByRawChannel.set(fn.rawChannel, fn)
}

function normalizeLookupKey(input) {
  let body = input.trim()
  if (body.startsWith('telegram:')) body = body.slice('telegram:'.length)
  if (body.endsWith('-raw')) body = body.slice(0, -'-raw'.length)
  let ns = ''
  let name = body
  const colonIdx = body.indexOf(':')
  const dotIdx = body.indexOf('.')
  if (colonIdx !== -1) {
    ns = body.slice(0, colonIdx)
    if (ns === 'root') ns = ''
    name = body.slice(colonIdx + 1)
  } else if (dotIdx !== -1) {
    ns = body.slice(0, dotIdx)
    name = body.slice(dotIdx + 1)
  }
  return {
    normNs: ns.toLowerCase(),
    normName: name.replace(/[-_]/g, '').toLowerCase(),
  }
}

function lookupFunctionMeta(methodOrChannel) {
  if (tlFunctions.has(methodOrChannel)) return tlFunctions.get(methodOrChannel)
  if (tlByRawChannel.has(methodOrChannel)) return tlByRawChannel.get(methodOrChannel)
  const { normNs, normName } = normalizeLookupKey(methodOrChannel)
  if (!normName) return null
  for (const fn of tlFunctions.values()) {
    if (fn.ns.toLowerCase() !== normNs) continue
    if (fn.name.replace(/_/g, '').toLowerCase() === normName) return fn
  }
  return null
}

function lookupBareTlMethod(channel) {
  if (!channel.startsWith('telegram:')) return null
  const rest = channel.slice('telegram:'.length)
  if (rest.includes(':')) return null
  const norm = rest.replace(/[-_]/g, '').toLowerCase()
  if (!norm) return null
  for (const fn of tlFunctions.values()) {
    if (fn.name.replace(/_/g, '').toLowerCase() === norm) return fn
  }
  return null
}

// ---------------------------------------------------------------------------
// 3. Parse router.rs & window.rs handlers, LOCAL_AND_HIGH_LEVEL_CHANNELS, and CHANNEL_TL_ALIASES
// ---------------------------------------------------------------------------
const routerRs = fs.readFileSync(path.join(rootDir, 'src-tauri', 'src', 'ipc', 'router.rs'), 'utf-8')
const windowRs = fs.readFileSync(path.join(rootDir, 'src-tauri', 'src', 'ipc', 'window.rs'), 'utf-8')

const localBlockStart = routerRs.indexOf('const LOCAL_AND_HIGH_LEVEL_CHANNELS:')
const aliasBlockStart = routerRs.indexOf('static CHANNEL_TL_ALIASES:')
const aliasBlockEnd = routerRs.indexOf('fn lookup_tl_alias(')
assert(localBlockStart !== -1 && aliasBlockStart !== -1 && aliasBlockEnd !== -1, 'router.rs must define LOCAL_AND_HIGH_LEVEL_CHANNELS and CHANNEL_TL_ALIASES')

const localBlock = routerRs.slice(localBlockStart, aliasBlockStart)
const localChannels = new Set([...localBlock.matchAll(/"([^"]+)"/g)].map((m) => m[1]))
assert(localChannels.size >= 150, `Expected >= 150 local/high-level channels, got ${localChannels.size}`)

const aliasBlock = routerRs.slice(aliasBlockStart, aliasBlockEnd)
const channelTlAliases = new Map()
for (const m of aliasBlock.matchAll(/\(\s*"([^"]+)"\s*,\s*"([^"]+)"\s*\)/g)) {
  channelTlAliases.set(m[1], m[2])
}
assert(channelTlAliases.size >= 100, `Expected >= 100 CHANNEL_TL_ALIASES, got ${channelTlAliases.size}`)

// Verify every alias target resolves to an actual TL function in api.tl
const brokenAliases = []
for (const [ch, tlTarget] of channelTlAliases.entries()) {
  if (!tlFunctions.has(tlTarget)) {
    brokenAliases.push(`${ch} -> ${tlTarget}`)
  }
}
assert.deepEqual(brokenAliases, [], `Broken CHANNEL_TL_ALIASES targets not in api.tl: ${brokenAliases.join(', ')}`)

// Extract actual match arms in dispatch_ipc_inner (router.rs) and handle_window_ipc (window.rs)
const dispatchStart = routerRs.indexOf('async fn dispatch_ipc_inner(')
const dispatchEnd = routerRs.indexOf('// 4. Generic Raw / Alias / Bare TL RPC fallback')
assert(dispatchStart !== -1 && dispatchEnd !== -1, 'router.rs must define dispatch_ipc_inner with section 4 fallback')
const dispatchSection = routerRs.slice(dispatchStart, dispatchEnd)

const windowMatchStart = windowRs.indexOf('pub async fn handle_window_ipc(')
const windowMatchEnd = windowRs.indexOf('fn compute_notification_bounds(')
assert(windowMatchStart !== -1 && windowMatchEnd !== -1, 'window.rs must define handle_window_ipc')
const windowSection = windowRs.slice(windowMatchStart, windowMatchEnd)

const explicitMatchArms = new Set()
for (const src of [dispatchSection, windowSection]) {
  // Single or multi-pattern match arms: "a:b" | "c:d" => or matches!(channel, "a:b" | ...)
  for (const m of src.matchAll(/"([a-z0-9-]+:[a-z0-9:-]+)"/g)) {
    explicitMatchArms.add(m[1])
  }
}

// Verify every LOCAL_AND_HIGH_LEVEL_CHANNELS entry has an explicit match arm in router.rs/window.rs
// (or resolves through CHANNEL_TL_ALIASES -> api.tl)
const unimplementedLocal = []
for (const ch of localChannels) {
  const aliased = channelTlAliases.get(ch)
  if (!explicitMatchArms.has(ch) && !(aliased && tlFunctions.has(aliased))) {
    unimplementedLocal.push(ch)
  }
}
assert.deepEqual(
  unimplementedLocal,
  [],
  `LOCAL_AND_HIGH_LEVEL_CHANNELS entries without explicit dispatch arm in router.rs/window.rs: ${unimplementedLocal.join(', ')}`
)

// ---------------------------------------------------------------------------
// 4. Verify 100% of TAURI_IPC_CHANNEL_MAP channels are supported & handled
// ---------------------------------------------------------------------------
const stats = {
  total: channelSpecs.length,
  raw: 0,
  nonRaw: 0,
  byLocalHandler: 0,
  byTlAlias: 0,
  byTlFunctionMeta: 0,
  byBareTlMethod: 0,
}

const unhandledChannels = []
for (const spec of channelSpecs) {
  const ch = spec.channel
  if (ch.endsWith('-raw')) stats.raw++
  else stats.nonRaw++

  if (localChannels.has(ch) && explicitMatchArms.has(ch)) {
    stats.byLocalHandler++
    continue
  }

  const aliased = channelTlAliases.get(ch)
  if (aliased && tlFunctions.has(aliased)) {
    stats.byTlAlias++
    continue
  }

  if (lookupFunctionMeta(ch)) {
    stats.byTlFunctionMeta++
    continue
  }

  if (lookupBareTlMethod(ch)) {
    stats.byBareTlMethod++
    continue
  }

  unhandledChannels.push(`${spec.apiMethod} (${ch})`)
}

assert.equal(
  unhandledChannels.length,
  0,
  `Unhandled IPC channels (${unhandledChannels.length}): ${unhandledChannels.slice(0, 20).join(', ')}`
)

// Verify all generated TL raw channels from api.tl resolve through lookupFunctionMeta
const missingRawTl = []
for (const fn of tlFunctions.values()) {
  if (!lookupFunctionMeta(fn.rawChannel)) {
    missingRawTl.push(fn.rawChannel)
  }
}
assert.deepEqual(missingRawTl, [], `api.tl raw channels failing lookupFunctionMeta: ${missingRawTl.join(', ')}`)

// ---------------------------------------------------------------------------
// 5. Verify MCP tools (all 27 tools defined and dispatched in src-tauri/src/mcp/tools.rs)
// ---------------------------------------------------------------------------
const mcpToolsRs = fs.readFileSync(path.join(rootDir, 'src-tauri', 'src', 'mcp', 'tools.rs'), 'utf-8')
const defsStart = mcpToolsRs.indexOf('pub fn get_all_tool_definitions()')
const dispatchToolStart = mcpToolsRs.indexOf('pub async fn dispatch_tool_call(')
const loadAccountsStart = mcpToolsRs.indexOf('pub fn load_accounts(')
assert(defsStart !== -1 && dispatchToolStart !== -1 && loadAccountsStart !== -1, 'tools.rs missing expected sections')

const defsSrc = mcpToolsRs.slice(defsStart, dispatchToolStart)
const toolDispatchSrc = mcpToolsRs.slice(dispatchToolStart, loadAccountsStart)

const definedTools = [...defsSrc.matchAll(/"name":\s*"([^"]+)"/g)].map((m) => m[1])
const dispatchedTools = new Set([...toolDispatchSrc.matchAll(/"(telegram_[^"]+)"\s*=>/g)].map((m) => m[1]))

assert.equal(
  definedTools.length,
  27,
  `Expected exactly 27 MCP tools in tools.rs, got ${definedTools.length}: ${definedTools.join(', ')}`
)

const expectedMcpTools = [
  'telegram_list_accounts',
  'telegram_switch_active_account',
  'telegram_get_dialogs',
  'telegram_get_chat_history',
  'telegram_send_typing',
  'telegram_send_message',
  'telegram_mark_as_read',
  'telegram_send_media',
  'telegram_forward_messages',
  'telegram_send_reaction',
  'telegram_manage_message',
  'telegram_create_poll',
  'telegram_resolve_peer',
  'telegram_list_channel_media',
  'telegram_download_file',
  'telegram_search_messages',
  'telegram_search_contacts',
  'telegram_search_dialogs',
  'telegram_manage_channel',
  'telegram_discover_methods',
  'telegram_invoke_raw_method',
  'telegram_get_recent_events',
  'telegram_wait_for_events',
  'telegram_create_watcher',
  'telegram_get_watcher_feed',
  'telegram_list_watchers',
  'telegram_delete_watcher',
]

for (const toolName of expectedMcpTools) {
  assert(definedTools.includes(toolName), `Missing MCP tool definition: ${toolName}`)
  assert(dispatchedTools.has(toolName), `Missing MCP tool dispatch arm: ${toolName}`)
}

// ---------------------------------------------------------------------------
// 6. Verify SQLite WAL schema & pragmas in schema.rs and db.rs
// ---------------------------------------------------------------------------
const schemaRs = fs.readFileSync(path.join(rootDir, 'src-tauri', 'src', 'storage', 'schema.rs'), 'utf-8')
const dbRs = fs.readFileSync(path.join(rootDir, 'src-tauri', 'src', 'storage', 'db.rs'), 'utf-8')

const definedTables = new Set(
  [...schemaRs.matchAll(/CREATE TABLE IF NOT EXISTS\s+([a-zA-Z0-9_]+)/g)].map((m) => m[1])
)
const expectedTables = [
  'app_config',
  'accounts',
  'mtproto_sessions',
  'mtproto_peers',
  'dialogs',
  'messages_cache',
  'audit_messages',
  'contacts',
  'activity_sessions',
  'contact_changes',
  'user_snapshots',
  'app_uptime_intervals',
  'kv_store',
]
for (const table of expectedTables) {
  assert(definedTables.has(table), `Missing SQLite table in schema.rs: ${table}`)
}

const definedIndexes = [...schemaRs.matchAll(/CREATE INDEX IF NOT EXISTS\s+([a-zA-Z0-9_]+)/g)].map((m) => m[1])
for (const idx of [
  'idx_dialogs_account_sort',
  'idx_messages_chat_date',
  'idx_audit_account_chat',
  'idx_activity_lookup',
  'idx_contact_changes_lookup',
]) {
  assert(definedIndexes.includes(idx), `Missing SQLite index in schema.rs: ${idx}`)
}
assert(schemaRs.includes('PRAGMA user_version'), 'schema.rs must track PRAGMA user_version')

const expectedPragmas = [
  'PRAGMA journal_mode = WAL;',
  'PRAGMA synchronous = NORMAL;',
  'PRAGMA busy_timeout = 5000;',
  'PRAGMA cache_size =',
  'PRAGMA temp_store = MEMORY;',
  'PRAGMA mmap_size =',
  'PRAGMA foreign_keys = ON;',
  'PRAGMA query_only = ON;',
  'PRAGMA wal_checkpoint(TRUNCATE);',
]
for (const pragma of expectedPragmas) {
  assert(dbRs.includes(pragma), `db.rs missing required SQLite WAL pragma: ${pragma}`)
}

// ---------------------------------------------------------------------------
// 7. Event Producer Parity Gate: subscribed window.guidegram.on(...) events
//    must have real emit/emit_to/emit_event producers in non-test src-tauri/src/
// ---------------------------------------------------------------------------
function collectRsFiles(dir) {
  const results = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      results.push(...collectRsFiles(full))
    } else if (entry.isFile() && entry.name.endsWith('.rs')) {
      results.push(full)
    }
  }
  return results
}

const rustSrcFiles = collectRsFiles(path.join(rootDir, 'src-tauri', 'src'))
const nonTestRustCorpus = rustSrcFiles
  .map((f) => {
    const raw = fs.readFileSync(f, 'utf-8')
    const cfgTestIdx = raw.indexOf('#[cfg(test)]')
    return cfgTestIdx === -1 ? raw : raw.slice(0, cfgTestIdx)
  })
  .join('\n')

const requiredEmittedEvents = [
  'protocol:deep-link',
  'system:memory-trim',
  'telegram:media-downloaded',
  'telegram:chat-mute-toggled',
  'telegram:user-status-changed',
  'telegram:contact-change-detected',
  'telegram:pinned-messages-updated',
  'telegram:user-avatar-updated',
]

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

const missingEventProducers = []
for (const ev of requiredEmittedEvents) {
  const re = new RegExp(
    `(?:\\.emit|\\.emit_to|emit_event)\\s*\\(\\s*(?:[^,;)]*,\\s*)?"${escapeRegExp(ev)}"`,
    'm'
  )
  if (!re.test(nonTestRustCorpus)) {
    missingEventProducers.push(ev)
  }
}
assert.deepEqual(
  missingEventProducers,
  [],
  `Missing native Rust event producers (.emit/.emit_to/emit_event) for subscribed events: ${missingEventProducers.join(', ')}`
)

// ---------------------------------------------------------------------------
// 8. Anti-Stub / Inversion Gate on router.rs handlers
// ---------------------------------------------------------------------------
const reportNotSpamStart = routerRs.indexOf('"telegram:messages:report-not-spam-raw" =>')
assert(reportNotSpamStart !== -1, 'router.rs must handle telegram:messages:report-not-spam-raw')
const reportNotSpamNextArm = routerRs.indexOf(
  '"telegram:payments:get-resale-star-gifts-merged-raw" =>',
  reportNotSpamStart
)
assert(reportNotSpamNextArm !== -1, 'router.rs must contain following raw arm after report-not-spam-raw')
const reportNotSpamArm = routerRs.slice(reportNotSpamStart, reportNotSpamNextArm)

assert(
  !reportNotSpamArm.includes('messages.reportSpam'),
  'telegram:messages:report-not-spam-raw must NOT invoke messages.reportSpam (inverted logic regression)'
)
assert(
  !/Ok\s*\(\s*Value::Bool\s*\(\s*true\s*\)\s*\)/.test(reportNotSpamArm),
  'telegram:messages:report-not-spam-raw must NOT silently fall back to Ok(Value::Bool(true))'
)
assert(
  reportNotSpamArm.includes('messages.hidePeerSettingsBar'),
  'telegram:messages:report-not-spam-raw must invoke messages.hidePeerSettingsBar'
)

const forceCleanupStart = routerRs.indexOf('"system:force-memory-cleanup" =>')
assert(forceCleanupStart !== -1, 'router.rs must handle system:force-memory-cleanup')
const forceCleanupNextArm = routerRs.indexOf('"system:get-ipc-redaction-telemetry" =>', forceCleanupStart)
assert(forceCleanupNextArm !== -1, 'router.rs must contain arm after system:force-memory-cleanup')
const forceCleanupArm = routerRs.slice(forceCleanupStart, forceCleanupNextArm)

assert(
  forceCleanupArm.includes('force_memory_cleanup'),
  'system:force-memory-cleanup must delegate to runtime.force_memory_cleanup'
)
assert(
  !/json!\(\s*\{\s*"ok":\s*true\s*\}\s*\)/.test(forceCleanupArm),
  'system:force-memory-cleanup must NOT return a hardcoded { "ok": true } no-op'
)

console.log(
  `  ✅ [PASS] 100% IPC parity verified: ${stats.total} channels (${stats.nonRaw} non-raw, ${stats.raw} raw | local=${stats.byLocalHandler}, alias=${stats.byTlAlias}, tlMeta=${stats.byTlFunctionMeta}, tlBare=${stats.byBareTlMethod})`
)
console.log(
  `  ✅ [PASS] Layer 233 TL (${tlFunctions.size} functions), MCP (${definedTools.length} tools), SQLite WAL (${definedTables.size} tables, ${definedIndexes.length} indexes), ${requiredEmittedEvents.length} event producers & anti-stub gates verified`
)
