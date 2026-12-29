import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { collectRustIpcFiles, readRustIpcTree } from './helpers/readSourceTree.mjs'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const rootDir = path.resolve(__dirname, '..')

console.log('🧪 Starting Native Rust IPC Handlers Uniqueness & Resilience Verification...')

const routerRsPath = path.join(rootDir, 'src-tauri', 'src', 'ipc', 'router.rs')
const windowRsPath = path.join(rootDir, 'src-tauri', 'src', 'ipc', 'window.rs')
assert.ok(fs.existsSync(routerRsPath), 'src-tauri/src/ipc/router.rs must exist')
assert.ok(fs.existsSync(windowRsPath), 'src-tauri/src/ipc/window.rs must exist')

const ipcFiles = collectRustIpcFiles(rootDir)
assert.ok(ipcFiles.length >= 3, 'src-tauri/src/ipc must contain router.rs, window.rs, and args.rs')

const routerContent = fs.readFileSync(routerRsPath, 'utf-8')
const windowContent = fs.readFileSync(windowRsPath, 'utf-8')
const ipcTreeContent = readRustIpcTree(rootDir)

// 1. Check LOCAL_AND_HIGH_LEVEL_CHANNELS and LAYER_234_COMPAT_RAW_CHANNELS uniqueness
const localStart = routerContent.indexOf('const LOCAL_AND_HIGH_LEVEL_CHANNELS:')
const localEnd = routerContent.indexOf('];', localStart)
const compatStart = routerContent.indexOf('const LAYER_234_COMPAT_RAW_CHANNELS:')
const compatEnd = routerContent.indexOf('];', compatStart)
const aliasStart = routerContent.indexOf('static CHANNEL_TL_ALIASES:')
const aliasEnd = routerContent.indexOf('fn lookup_tl_alias(')
assert.ok(
  localStart !== -1 && localEnd !== -1 && compatStart !== -1 && compatEnd !== -1 && aliasStart !== -1 && aliasEnd !== -1,
  'router.rs must define channel registries'
)

const localBlock = routerContent.slice(localStart, localEnd)
const localChannels = [...localBlock.matchAll(/"([^"]+)"/g)].map((m) => m[1])
const localSeen = new Set()
const localDupes = []
for (const ch of localChannels) {
  if (localSeen.has(ch)) localDupes.push(ch)
  localSeen.add(ch)
}
assert.deepEqual(localDupes, [], `Duplicate entries in LOCAL_AND_HIGH_LEVEL_CHANNELS: ${localDupes.join(', ')}`)
assert.ok(localSeen.size >= 150, `Expected >= 150 local/high-level channels, found ${localSeen.size}`)

const compatBlock = routerContent.slice(compatStart, compatEnd)
const compatChannels = [...compatBlock.matchAll(/"([^"]+)"/g)].map((m) => m[1])
const compatSeen = new Set()
const compatDupes = []
for (const ch of compatChannels) {
  if (compatSeen.has(ch)) compatDupes.push(ch)
  compatSeen.add(ch)
}
assert.deepEqual(compatDupes, [], `Duplicate entries in LAYER_234_COMPAT_RAW_CHANNELS: ${compatDupes.join(', ')}`)

// 2. Check CHANNEL_TL_ALIASES uniqueness
const aliasBlock = routerContent.slice(aliasStart, aliasEnd)
const aliasSeen = new Set()
const aliasDupes = []
for (const m of aliasBlock.matchAll(/\(\s*"([^"]+)"\s*,\s*"([^"]+)"\s*\)/g)) {
  if (aliasSeen.has(m[1])) aliasDupes.push(m[1])
  aliasSeen.add(m[1])
}
assert.deepEqual(aliasDupes, [], `Duplicate keys in CHANNEL_TL_ALIASES: ${aliasDupes.join(', ')}`)
assert.ok(aliasSeen.size >= 100, `Expected >= 100 CHANNEL_TL_ALIASES, found ${aliasSeen.size}`)

// 3. Check explicit match arms across router.rs (sections 2..4) and window.rs (handle_window_ipc) have zero collisions
const dispatchStart = routerContent.indexOf('// 2. App / Web / MCP')
const dispatchEnd = routerContent.indexOf('// 4. Generic Raw / Alias / Bare TL RPC fallback')
assert.ok(dispatchStart !== -1 && dispatchEnd !== -1, 'router.rs must define sections 2..4 in dispatch_ipc_inner')
const dispatchSection = routerContent.slice(dispatchStart, dispatchEnd)

const windowMatchStart = windowContent.indexOf('pub async fn handle_window_ipc(')
const windowMatchEnd = windowContent.indexOf('fn compute_notification_bounds(')
assert.ok(windowMatchStart !== -1 && windowMatchEnd !== -1, 'window.rs must define handle_window_ipc')
const windowSection = windowContent.slice(windowMatchStart, windowMatchEnd)

const armCounts = new Map()
for (const [label, src] of [
  ['router.rs', dispatchSection],
  ['window.rs', windowSection],
]) {
  for (const line of src.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed.startsWith('"') && !trimmed.startsWith('| "')) continue
    if (!trimmed.includes('=>') && !trimmed.startsWith('|')) continue
    for (const m of trimmed.matchAll(/"([a-z0-9-]+:[a-z0-9:-]+)"/g)) {
      const ch = m[1]
      const list = armCounts.get(ch) || []
      list.push(label)
      armCounts.set(ch, list)
    }
  }
}

const armCollisions = []
for (const [ch, locs] of armCounts.entries()) {
  if (locs.length > 1) {
    armCollisions.push(`${ch} (${locs.join(', ')})`)
  }
}
assert.deepEqual(armCollisions, [], `Duplicate IPC dispatch arms detected: ${armCollisions.join('; ')}`)

// 4. Verify generated channel map >= 1250 unique API methods and core runtime dispatch hooks
const channelMapSrc = fs.readFileSync(
  path.join(rootDir, 'src', 'platform', 'ipcChannelMap.generated.ts'),
  'utf-8'
)
const mappedMethods = [...channelMapSrc.matchAll(/"([^"]+)":\s*\{\s*channel:\s*"([^"]+)"/g)]
assert.ok(
  mappedMethods.length >= 1250,
  `Expected >= 1250 generated IPC channels in ipcChannelMap.generated.ts, found ${mappedMethods.length}`
)

assert.ok(ipcTreeContent.includes('pub async fn dispatch_ipc('), 'ipc module must expose dispatch_ipc')
assert.ok(ipcTreeContent.includes('handle_window_ipc('), 'ipc module must delegate window channels to handle_window_ipc')
assert.ok(ipcTreeContent.includes('is_channel_supported('), 'ipc module must expose is_channel_supported')

console.log(
  `  ✅ Verified ${mappedMethods.length} generated channels, ${localSeen.size} local/high-level channels, ${aliasSeen.size} TL aliases, and ${armCounts.size} unique dispatch arms with zero collisions.`
)
console.log('🎉 Native Rust IPC Handlers Uniqueness & Resilience verification passed successfully!')
