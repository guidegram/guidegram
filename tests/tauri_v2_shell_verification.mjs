import { strict as assert } from 'assert'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const rootDir = path.resolve(__dirname, '..')

console.log('🧪 Starting Tauri v2 Native Shell & Transport Verification...')

// 1. Workspace & Tauri v2 config files
const cargoToml = fs.readFileSync(path.join(rootDir, 'Cargo.toml'), 'utf-8')
assert(cargoToml.includes('"src-tauri"'), 'Cargo.toml workspace must include src-tauri')

const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf-8'))
const tauriCargo = fs.readFileSync(path.join(rootDir, 'src-tauri', 'Cargo.toml'), 'utf-8')
assert(tauriCargo.includes('tauri = { version = "2.'), 'src-tauri must target Tauri v2')
assert(tauriCargo.includes('tauri-plugin-single-instance'), 'src-tauri must enforce single instance')
assert(tauriCargo.includes(`version = "${pkg.version}"`), `src-tauri version must match ${pkg.version}`)

const tauriConfRaw = fs.readFileSync(path.join(rootDir, 'src-tauri', 'tauri.conf.json'), 'utf-8')
const tauriConf = JSON.parse(tauriConfRaw)
assert.equal(tauriConf.app.withGlobalTauri, true, 'withGlobalTauri must be true for zero-dep bridge')
assert.equal(tauriConf.build.frontendDist, '../dist', 'frontendDist must point to ../dist')
assert.equal(tauriConf.version, pkg.version, `tauri.conf.json version must match ${pkg.version}`)
assert(!tauriConfRaw.includes('dist-sidecar'), 'tauri.conf.json must NOT bundle dist-sidecar')
assert(!tauriConfRaw.includes('sidecar/'), 'tauri.conf.json must NOT bundle sidecar/')
assert(!tauriConf?.bundle?.externalBin?.length, 'tauri.conf.json must NOT declare sidecar externalBin')

// 2. Native Rust core assertions (sidecar completely removed)
const sidecarPath = path.join(rootDir, 'src-tauri', 'src', 'sidecar.rs')
assert(!fs.existsSync(sidecarPath), 'src-tauri/src/sidecar.rs must NOT exist in pure native Rust architecture')

const libRs = fs.readFileSync(path.join(rootDir, 'src-tauri', 'src', 'lib.rs'), 'utf-8')
assert(!/\bmod\s+sidecar\b/.test(libRs), 'lib.rs must NOT declare mod sidecar')
assert(!libRs.includes('SidecarBridge'), 'lib.rs must NOT reference SidecarBridge')
assert(!libRs.includes('sidecar::'), 'lib.rs must NOT reference sidecar::')
assert(!/sidecar_running:\s*true/.test(libRs), 'lib.rs must report sidecar_running: false')

const requiredLibTokens = [
  'pub mod app_state',
  'pub mod ipc',
  'pub mod mcp',
  'pub mod mtproto',
  'pub mod storage',
  'pub mod security',
  'pub mod media',
  'pub mod net',
  'pub mod services',
  'bootstrap_state',
  'guidegram-media',
  'telegram-photo',
  'ipc_invoke',
  'rust_kv_get',
  'rust_kv_set',
  'rust_normalize_persian',
]
for (const token of requiredLibTokens) {
  assert(libRs.includes(token), `lib.rs must declare/expose "${token}"`)
}

// 3. Least-privilege Tauri v2 capabilities
const capabilitiesRaw = fs.readFileSync(path.join(rootDir, 'src-tauri', 'capabilities', 'default.json'), 'utf-8')
const capabilities = JSON.parse(capabilitiesRaw)
assert(Array.isArray(capabilities.windows), 'capabilities/default.json must define windows array')
for (const winPattern of ['main', 'notifications', 'account-*']) {
  assert(
    capabilities.windows.includes(winPattern),
    `capabilities/default.json must grant capabilities to window "${winPattern}"`
  )
}
assert(
  !capabilities.windows.includes('miniapp-*'),
  'capabilities/default.json must NOT grant core:default/opener:default to untrusted miniapp-* windows (GAP-A06)'
)

// 4. Renderer transport adapter & generated channel map parity
const transportTs = fs.readFileSync(path.join(rootDir, 'src', 'platform', 'transport.ts'), 'utf-8')
for (const symbol of [
  'initTauriTransport',
  'rustCoreApi',
  'bootstrapState',
  'passcode',
  'privacy',
  'tauri://drag-drop',
  'packTauriArgs',
  'toPlatformMediaUrl',
  'isPlatformMediaUrl',
]) {
  assert(transportTs.includes(symbol), `transport.ts must include "${symbol}"`)
}

const mainTsx = fs.readFileSync(path.join(rootDir, 'src', 'main.tsx'), 'utf-8')
assert(mainTsx.includes('initTauriTransport()'), 'src/main.tsx must initialize Tauri transport before React mounts')

const channelMapSrc = fs.readFileSync(path.join(rootDir, 'src', 'platform', 'ipcChannelMap.generated.ts'), 'utf-8')
const mappedCount = (channelMapSrc.match(/channel:/g) || []).length
assert(mappedCount >= 1000, `Expected >= 1000 generated Tauri IPC channel mappings, got ${mappedCount}`)

console.log(`  ✅ [PASS] Tauri v2 native shell, zero-sidecar checks, capabilities, transport, and ${mappedCount} IPC mappings verified`)
