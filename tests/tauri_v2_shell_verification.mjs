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

const tauriConf = JSON.parse(fs.readFileSync(path.join(rootDir, 'src-tauri', 'tauri.conf.json'), 'utf-8'))
assert.equal(tauriConf.app.withGlobalTauri, true, 'withGlobalTauri must be true for zero-dep bridge')
assert.equal(tauriConf.build.frontendDist, '../dist', 'frontendDist must point to ../dist')
assert.equal(tauriConf.version, pkg.version, `tauri.conf.json version must match ${pkg.version}`)

// 2. Native Rust core & sidecar safety checks
const libRs = fs.readFileSync(path.join(rootDir, 'src-tauri', 'src', 'lib.rs'), 'utf-8')
assert(libRs.includes('ipc_invoke'), 'lib.rs must expose ipc_invoke')
assert(libRs.includes('rust_kv_get') && libRs.includes('rust_kv_set'), 'lib.rs must expose native Rust KV commands')
assert(libRs.includes('rust_normalize_persian'), 'lib.rs must expose native Persian normalizer')

const sidecarRs = fs.readFileSync(path.join(rootDir, 'src-tauri', 'src', 'sidecar.rs'), 'utf-8')
assert(sidecarRs.includes('CREATE_NO_WINDOW') || sidecarRs.includes('0x0800_0000'), 'Windows sidecar must suppress console window')
assert(sidecarRs.includes('kill_on_drop(true)'), 'Sidecar must terminate cleanly on drop')

// 3. Renderer transport adapter & generated channel map parity
const transportTs = fs.readFileSync(path.join(rootDir, 'src', 'platform', 'transport.ts'), 'utf-8')
assert(transportTs.includes('initTauriTransport'), 'transport.ts must export initTauriTransport')
assert(transportTs.includes('rustCoreApi'), 'transport.ts must expose rustCoreApi')

const mainTsx = fs.readFileSync(path.join(rootDir, 'src', 'main.tsx'), 'utf-8')
assert(mainTsx.includes('initTauriTransport()'), 'src/main.tsx must initialize Tauri transport before React mounts')

const channelMapSrc = fs.readFileSync(path.join(rootDir, 'src', 'platform', 'ipcChannelMap.generated.ts'), 'utf-8')
const mappedCount = (channelMapSrc.match(/channel:/g) || []).length
assert(mappedCount >= 1000, `Expected >= 1000 generated Tauri IPC channel mappings, got ${mappedCount}`)

console.log(`  ✅ [PASS] Tauri v2 shell, Rust KV, sidecar safety, and ${mappedCount} IPC mappings verified`)
