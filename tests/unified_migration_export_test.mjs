import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { readSettingsModalTree } from './helpers/readSourceTree.mjs'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const rootDir = path.resolve(__dirname, '..')

console.log('--- Testing Guidegram Native Rust & Tauri v2 Architectural Upgrades ---')

// 1. Verify src/types/telegramTypes.ts and src-tauri/src/models.rs
const tsTypes = fs.readFileSync(path.join(rootDir, 'src', 'types', 'telegramTypes.ts'), 'utf8')
assert.ok(tsTypes.includes('migratedFromChatId?: string'), 'telegramTypes.ts missing migratedFromChatId')
assert.ok(tsTypes.includes('migratedFromMaxId?: number'), 'telegramTypes.ts missing migratedFromMaxId')
assert.ok(tsTypes.includes('composerSendAnimation?: boolean'), 'telegramTypes.ts missing composerSendAnimation')

const modelsRs = fs.readFileSync(path.join(rootDir, 'src-tauri', 'src', 'models.rs'), 'utf8')
assert.ok(modelsRs.includes('pub migrated_from_chat_id: Option<String>'), 'models.rs missing migrated_from_chat_id')
assert.ok(modelsRs.includes('pub migrated_from_max_id: Option<i32>'), 'models.rs missing migrated_from_max_id')
assert.ok(modelsRs.includes('pub composer_send_animation: Option<bool>'), 'models.rs missing composer_send_animation')
console.log('✓ Check 1 passed: telegramTypes.ts & models.rs define migratedFromChatId, migratedFromMaxId, and composerSendAnimation')

// 2. Verify models.rs AppConfig default for composer_send_animation
assert.ok(
  modelsRs.includes('composer_send_animation: Some(true)'),
  'models.rs AppConfig::default() must set composer_send_animation: Some(true)'
)
console.log('✓ Check 2 passed: models.rs configures composer_send_animation: Some(true) by default')

// 3. Verify Rust MTProto migrated_from_* population & chat export pipeline
const usersRs = fs.readFileSync(path.join(rootDir, 'src-tauri', 'src', 'mtproto', 'users.rs'), 'utf8')
assert.ok(
  usersRs.includes('migrated_from_chat_id: full.migrated_from_chat_id'),
  'users.rs missing migrated_from_chat_id assignment in get_chat_details'
)
assert.ok(
  usersRs.includes('migrated_from_max_id: full.migrated_from_max_id'),
  'users.rs missing migrated_from_max_id assignment in get_chat_details'
)

const routerRs = fs.readFileSync(path.join(rootDir, 'src-tauri', 'src', 'ipc', 'router.rs'), 'utf8')
assert.ok(routerRs.includes('async fn export_chat_history_impl('), 'router.rs missing export_chat_history_impl')
assert.ok(routerRs.includes('"telegram:export-chat-history"'), 'router.rs missing telegram:export-chat-history handler')
console.log('✓ Check 3 passed: users.rs & router.rs implement migrated_from_* metadata and chat history export')

// 4. Verify SettingsModal.tsx tree
const settingsContent = readSettingsModalTree(rootDir)
assert.ok(
  settingsContent.includes('composerSendAnimation') && settingsContent.includes('Composer Send Animation'),
  'SettingsModal tree missing Composer Send Animation toggle'
)
console.log('✓ Check 4 passed: SettingsModal tree exposes decoupled Composer Send Animation setting')

console.log('ALL ARCHITECTURAL UPGRADE VERIFICATION CHECKS PASSED!')
