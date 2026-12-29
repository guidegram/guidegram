import { strict as assert } from 'node:assert'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const rootDir = path.resolve(__dirname, '..')

console.log('🧪 Starting Tauri v2 Migration Completeness Verification...')

// 1. Legacy Electron & Sidecar files/directories must be completely removed
const forbiddenPaths = [
  'electron',
  'scripts/build-sidecar.mjs',
  'scripts/deploy_local.cjs',
  'electron-builder.json',
  'build_and_release.bat',
  'dist-electron',
  'dist-sidecar',
]

for (const rel of forbiddenPaths) {
  const full = path.join(rootDir, rel)
  assert.equal(
    fs.existsSync(full),
    false,
    `Legacy Electron/sidecar path must NOT exist: ${rel}`
  )
}
console.log('  ✅ 1. Legacy Electron and sidecar files/directories are absent.')

// 2. package.json must have zero Electron/@mtcute/ws dependencies while preserving Capacitor Android
const pkgRaw = fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8')
const pkg = JSON.parse(pkgRaw)
const allDeps = {
  ...(pkg.dependencies || {}),
  ...(pkg.devDependencies || {}),
}

const forbiddenDeps = [
  '@mtcute/convert',
  '@mtcute/core',
  '@mtcute/node',
  '@mtcute/wasm',
  'electron',
  'electron-builder',
  'vite-plugin-electron',
  'ws',
]
for (const dep of forbiddenDeps) {
  assert.equal(
    Object.prototype.hasOwnProperty.call(allDeps, dep),
    false,
    `package.json must NOT depend on legacy package "${dep}"`
  )
}
assert.equal(pkg.main, undefined, 'package.json must NOT declare Electron "main" entry')

for (const scriptName of ['build:sidecar', 'build:portable', 'build:installer', 'build:dist']) {
  assert.equal(
    pkg.scripts?.[scriptName],
    undefined,
    `package.json scripts must NOT declare legacy script "${scriptName}"`
  )
}
assert.ok(
  !pkgRaw.includes('dist-electron'),
  'package.json must NOT reference dist-electron'
)

for (const capDep of ['@capacitor/android', '@capacitor/core', '@capacitor/cli']) {
  assert.ok(
    Object.prototype.hasOwnProperty.call(allDeps, capDep),
    `package.json must retain Capacitor Android dependency "${capDep}"`
  )
}
assert.ok(
  typeof pkg.scripts?.['build:android'] === 'string' &&
    pkg.scripts['build:android'].includes('cap sync android'),
  'package.json must retain build:android script'
)
console.log('  ✅ 2. package.json is free of Electron/@mtcute/ws deps and retains Capacitor Android.')

// 3. vite.config.ts, tsconfig.json, src-tauri/build.rs, and src/ must have zero electron/ imports
const viteConfig = fs.readFileSync(path.join(rootDir, 'vite.config.ts'), 'utf8')
assert.ok(!viteConfig.includes('vite-plugin-electron'), 'vite.config.ts must NOT reference vite-plugin-electron')
assert.ok(!viteConfig.includes('electron/'), 'vite.config.ts must NOT reference electron/')

const tsconfigRaw = fs.readFileSync(path.join(rootDir, 'tsconfig.json'), 'utf8')
const parsedTsconfig = ts.parseConfigFileTextToJson('tsconfig.json', tsconfigRaw)
assert.ok(!parsedTsconfig.error, 'tsconfig.json must parse cleanly')
const tsconfig = parsedTsconfig.config
assert.ok(!tsconfigRaw.includes('electron'), 'tsconfig.json must NOT include or reference electron')
assert.ok(
  Array.isArray(tsconfig?.include) && tsconfig.include.includes('src'),
  'tsconfig.json must include "src"'
)

const buildRs = fs.readFileSync(path.join(rootDir, 'src-tauri', 'build.rs'), 'utf8')
assert.ok(
  !buildRs.includes('../electron') && !buildRs.includes('electron/'),
  'src-tauri/build.rs must NOT watch or reference ../electron/'
)

function walkSrcFiles(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      walkSrcFiles(full, out)
    } else if (entry.isFile() && /\.(ts|tsx|mts|cts|js|jsx|mjs|cjs)$/.test(entry.name)) {
      out.push(full)
    }
  }
  return out
}

const srcFiles = walkSrcFiles(path.join(rootDir, 'src'))
const electronImportViolations = []
for (const file of srcFiles) {
  const content = fs.readFileSync(file, 'utf8')
  if (/from\s+['"][^'"]*electron\/|import\s*\(\s*['"][^'"]*electron\/|require\s*\(\s*['"][^'"]*electron\//.test(content)) {
    electronImportViolations.push(path.relative(rootDir, file))
  }
  if (content.includes('vite-plugin-electron')) {
    electronImportViolations.push(path.relative(rootDir, file))
  }
}
assert.deepEqual(
  electronImportViolations,
  [],
  `src/ files must have zero electron/ or vite-plugin-electron imports: ${electronImportViolations.join(', ')}`
)
console.log(`  ✅ 3. Checked ${srcFiles.length} src/ files + vite.config.ts + tsconfig.json + build.rs (zero electron/ imports).`)

// 4. scripts/generate-tauri-channel-map.mjs and src/platform/ipcChannelMap.generated.ts
const genScript = fs.readFileSync(path.join(rootDir, 'scripts', 'generate-tauri-channel-map.mjs'), 'utf8')
assert.ok(
  !genScript.includes('electron/preload') && !genScript.includes("'electron'"),
  'scripts/generate-tauri-channel-map.mjs must NOT read from electron/preload'
)
assert.ok(
  genScript.includes('src') && genScript.includes('platform') && genScript.includes('api'),
  'scripts/generate-tauri-channel-map.mjs must scan src/platform/api/'
)
assert.ok(
  genScript.includes('ipcContract'),
  'scripts/generate-tauri-channel-map.mjs must match ipcContract.(invoke|send)'
)

const apiDir = path.join(rootDir, 'src', 'platform', 'api')
assert.ok(fs.existsSync(path.join(apiDir, 'index.ts')), 'src/platform/api/index.ts must exist')
assert.ok(fs.existsSync(path.join(apiDir, 'ipcContract.ts')), 'src/platform/api/ipcContract.ts must exist')
assert.ok(fs.existsSync(path.join(rootDir, 'src', 'types', 'telegramTypes.ts')), 'src/types/telegramTypes.ts must exist')

const channelMap = fs.readFileSync(path.join(rootDir, 'src', 'platform', 'ipcChannelMap.generated.ts'), 'utf8')
const channelCount = (channelMap.match(/channel:/g) || []).length
assert.ok(
  channelCount >= 1250,
  `src/platform/ipcChannelMap.generated.ts must define >= 1,250 channels, got ${channelCount}`
)
assert.ok(
  channelMap.includes('"saveImportedAccounts"') && channelMap.includes('telegram:save-imported-accounts'),
  'src/platform/ipcChannelMap.generated.ts must map saveImportedAccounts -> telegram:save-imported-accounts'
)
console.log(`  ✅ 4. Channel map generator & generated map verified (${channelCount} channels including saveImportedAccounts).`)

// 5. Native Rust instant_view.rs wiring & router integration
const instantViewRsPath = path.join(rootDir, 'src-tauri', 'src', 'services', 'instant_view.rs')
assert.ok(fs.existsSync(instantViewRsPath), 'src-tauri/src/services/instant_view.rs must exist')

const servicesModRs = fs.readFileSync(path.join(rootDir, 'src-tauri', 'src', 'services', 'mod.rs'), 'utf8')
assert.ok(servicesModRs.includes('pub mod instant_view;'), 'services/mod.rs must declare pub mod instant_view;')

const linkPreviewRs = fs.readFileSync(path.join(rootDir, 'src-tauri', 'src', 'services', 'link_preview.rs'), 'utf8')
assert.ok(linkPreviewRs.includes('has_instant_view'), 'link_preview.rs must expose has_instant_view')
assert.ok(linkPreviewRs.includes('instant_view_article'), 'link_preview.rs must expose instant_view_article')

const routerRs = fs.readFileSync(path.join(rootDir, 'src-tauri', 'src', 'ipc', 'router.rs'), 'utf8')
for (const ch of [
  'telegram:get-webpage-preview',
  'telegram:get-webpage',
  'telegram:get-instant-view',
  'telegram:save-imported-accounts',
]) {
  assert.ok(routerRs.includes(`"${ch}"`), `router.rs must wire "${ch}"`)
}
assert.ok(
  routerRs.includes('instant_view::parse_mtproto_webpage_preview') ||
    routerRs.includes('instant_view::parse_mtproto_page_to_article'),
  'router.rs must delegate webpage/instant-view parsing to services::instant_view'
)
console.log('  ✅ 5. instant_view.rs & router.rs wiring verified.')

// 6. download_avatar bounded concurrency & in-flight deduplication
const mediaTransferRs = fs.readFileSync(
  path.join(rootDir, 'src-tauri', 'src', 'mtproto', 'media_transfer.rs'),
  'utf8'
)
const avatarFnIdx = mediaTransferRs.indexOf('pub async fn download_avatar(')
assert.ok(avatarFnIdx !== -1, 'media_transfer.rs must define download_avatar')
const avatarSection = mediaTransferRs.slice(Math.max(0, avatarFnIdx - 1200), avatarFnIdx + 4000)

assert.ok(
  mediaTransferRs.includes('Semaphore') &&
    (avatarSection.includes('acquire') || avatarSection.includes('semaphore') || avatarSection.includes('AVATAR_SEMAPHORE')),
  'download_avatar must enforce bounded concurrency via tokio::sync::Semaphore'
)
assert.ok(
  avatarSection.includes('OnceCell') ||
    avatarSection.includes('IN_FLIGHT_AVATARS') ||
    avatarSection.includes('in_flight') ||
    avatarSection.includes('get_or_init'),
  'download_avatar must enforce in-flight deduplication'
)
assert.ok(
  !avatarSection.includes('std::fs::metadata(&file_path)'),
  'download_avatar must use async tokio::fs::metadata instead of blocking std::fs::metadata'
)
console.log('  ✅ 6. download_avatar bounded concurrency, deduplication, and async fs verified.')

console.log('🎉 Tauri v2 Migration Completeness Verification passed!')
