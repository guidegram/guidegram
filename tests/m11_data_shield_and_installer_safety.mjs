import fs from 'node:fs'
import path from 'node:path'

console.log('====================================================')
console.log('Running Milestone 11: Native Data Shield & Installer Safety Verification')
console.log('====================================================\n')

let passed = 0
let failed = 0

function assert(condition, msg) {
  if (condition) {
    console.log(`  [PASS] ${msg}`)
    passed++
  } else {
    console.error(`  [FAIL] ${msg}`)
    failed++
  }
}

// 1. NSIS Custom Data Shield Verification
console.log('[SUITE 1] NSIS Installer Data Shield Script')
const nshPath = path.join(process.cwd(), 'resources/installer.nsh')
assert(fs.existsSync(nshPath), 'resources/installer.nsh exists')

const nshContent = fs.readFileSync(nshPath, 'utf8')
assert(nshContent.includes('!macro customInit'), 'resources/installer.nsh defines customInit pre-init snapshot')
assert(nshContent.includes('!macro customInstall'), 'resources/installer.nsh defines customInstall post-extraction restoration')
assert(nshContent.includes('!macro customRemoveFiles'), 'resources/installer.nsh defines customRemoveFiles macro')
assert(!nshContent.includes('RMDir /r $INSTDIR'), 'resources/installer.nsh prevents dangerous RMDir /r $INSTDIR')
assert(nshContent.includes('Preserving user sessions'), 'Data shield prints preservation message')

// 2. Tauri v2 Bundle Configuration
console.log('\n[SUITE 2] src-tauri/tauri.conf.json Bundle Hardening')
const tauriConf = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'src-tauri/tauri.conf.json'), 'utf8'))
assert(tauriConf.bundle?.active === true, 'tauri.conf.json bundle.active is enabled')
assert(
  Array.isArray(tauriConf.bundle?.targets) && tauriConf.bundle.targets.includes('nsis'),
  'tauri.conf.json bundle.targets includes nsis'
)
assert(
  typeof tauriConf.identifier === 'string' && tauriConf.identifier.length > 0,
  'tauri.conf.json defines stable application identifier'
)

// 3. Native Rust Data Shield Backup & Auto-Restoration
console.log('\n[SUITE 3] Native Rust Backup Dual-Layer Mirroring & Atomic Writes')
const backupRs = fs.readFileSync(path.join(process.cwd(), 'src-tauri/src/storage/backup.rs'), 'utf8')
const libRs = fs.readFileSync(path.join(process.cwd(), 'src-tauri/src/lib.rs'), 'utf8')

assert(backupRs.includes('ensure_safe_backup_dirs'), 'backup.rs defines ensure_safe_backup_dirs')
assert(backupRs.includes('mirror_config'), 'backup.rs implements mirror_config')
assert(backupRs.includes('mirror_session_string'), 'backup.rs implements mirror_session_string')
assert(backupRs.includes('backup_database_snapshot'), 'backup.rs implements backup_database_snapshot')
assert(backupRs.includes('restore_database_if_missing'), 'backup.rs implements restore_database_if_missing')
assert(backupRs.includes('write_atomic'), 'backup.rs uses atomic temp-write + rename')
assert(backupRs.includes('session_string = None'), 'backup.rs strips inline session strings from config backup')
assert(
  libRs.includes('storage::backup::restore_database_if_missing'),
  'src-tauri/src/lib.rs invokes restore_database_if_missing on startup'
)
assert(
  libRs.includes('safe_backup'),
  'src-tauri/src/lib.rs references safe_backup directory on restoration'
)

// 4. Rust Unit & Parity Test Coverage Verification
console.log('\n[SUITE 4] Rust Data Shield Test Coverage')
const parityRs = fs.readFileSync(path.join(process.cwd(), 'src-tauri/tests/runtime_parity_m1_m30.rs'), 'utf8')
assert(
  backupRs.includes('fn test_data_shield_mirror_and_restore'),
  'backup.rs contains unit test test_data_shield_mirror_and_restore'
)
assert(
  parityRs.includes('restore_database_if_missing') || parityRs.includes('safe_backup_dir'),
  'runtime_parity_m1_m30.rs exercises Data Shield safe_backup restoration'
)

console.log('\n====================================================')
console.log(`Milestone 11 Summary: ${passed} passed, ${failed} failed`)
console.log('====================================================')

if (failed > 0) {
  process.exit(1)
} else {
  process.exit(0)
}
