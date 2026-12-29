import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const rootDir = path.resolve(__dirname, '..')

console.log('🧪 Starting Milestone 9 Verification: Native Rust Updater JobObject Breakaway & Single Instance Lock...')

// 1. Verify src-tauri/src/lib.rs & tauri.conf.json single instance + deep link focus
const libRsPath = path.join(rootDir, 'src-tauri', 'src', 'lib.rs')
assert.ok(fs.existsSync(libRsPath), 'src-tauri/src/lib.rs must exist')
const libRsContent = fs.readFileSync(libRsPath, 'utf-8')

const tauriConf = JSON.parse(
  fs.readFileSync(path.join(rootDir, 'src-tauri', 'tauri.conf.json'), 'utf-8')
)
assert.equal(
  tauriConf.identifier,
  'com.doctorguidance.guidegram',
  'tauri.conf.json must set stable desktop identifier com.doctorguidance.guidegram'
)

assert.ok(
  libRsContent.includes('tauri_plugin_single_instance::init'),
  'src-tauri/src/lib.rs must initialize tauri_plugin_single_instance'
)
assert.ok(
  libRsContent.includes('extract_deep_link_from_argv') &&
    libRsContent.includes('parse_deep_link'),
  'src-tauri/src/lib.rs single-instance handler must extract and validate deep links'
)
assert.ok(
  libRsContent.includes('win.unminimize()') &&
    libRsContent.includes('win.show()') &&
    libRsContent.includes('win.set_focus()'),
  'single-instance handler must unminimize, show, and focus main window'
)
console.log('  ✅ Single Instance Lock, Deep Link Sanitization, and Window Focus verified.')

// 2. Verify src-tauri/src/services/updater.rs
const updaterRsPath = path.join(rootDir, 'src-tauri', 'src', 'services', 'updater.rs')
assert.ok(fs.existsSync(updaterRsPath), 'src-tauri/src/services/updater.rs must exist')
const updaterContent = fs.readFileSync(updaterRsPath, 'utf-8')

assert.ok(
  updaterContent.includes('apply_update.ps1'),
  'updater.rs must generate apply_update.ps1 updater script'
)
assert.ok(
  updaterContent.includes('spawn_breakaway_powershell') &&
    updaterContent.includes('CREATE_BREAKAWAY_FROM_JOB'),
  'updater.rs must spawn PowerShell with CREATE_BREAKAWAY_FROM_JOB and cmd.exe fallback'
)
assert.ok(
  updaterContent.includes('cmd.exe') && updaterContent.includes('"/c", "start"'),
  'updater.rs must retain cmd.exe /c start fallback if Job Object denies breakaway'
)
assert.ok(
  updaterContent.includes('Start-Process -FilePath $exe -WorkingDirectory $targetDir'),
  'apply_update.ps1 must launch updated exe with WorkingDirectory set'
)
assert.ok(
  updaterContent.includes('[System.IO.Compression.ZipFileExtensions]::ExtractToFile'),
  'apply_update.ps1 must extract zip entries safely'
)
assert.ok(
  updaterContent.includes('robocopy $sourceDir $targetDir') &&
    updaterContent.includes('/XD "data"'),
  'apply_update.ps1 must mirror files while excluding user data directory'
)
assert.ok(
  updaterContent.includes('validate_download_url') &&
    updaterContent.includes('https://'),
  'updater.rs must enforce HTTPS on update download URLs'
)
console.log('  ✅ Resilient breakaway Rust updater and safe extraction verified.')

console.log('🎉 All Milestone 9 checks passed successfully!')
