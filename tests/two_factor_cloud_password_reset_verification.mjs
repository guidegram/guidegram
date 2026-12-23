import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { readSourceTree } from './helpers/readSourceTree.mjs'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const rootDir = path.resolve(__dirname, '..')

console.log('🧪 Starting Telegram Account Cloud Password 2FA Reset & Recovery Protocol Verification...\n')

let passed = 0
let total = 0

function assert(condition, message) {
  total++
  if (condition) {
    passed++
    console.log(`✓ [${passed}/${total}] ${message}`)
  } else {
    console.error(`✗ [FAIL] ${message}`)
    process.exit(1)
  }
}

// 1. accountSecurityService.ts verification
const securityServicePath = path.join(rootDir, 'electron', 'telegram', 'services', 'accountSecurityService.ts')
const securityServiceContent = fs.readFileSync(securityServicePath, 'utf-8')

assert(
  /(?:public\s+)?async\s+resetPassword\(/.test(securityServiceContent) &&
  securityServiceContent.includes('account.resetPassword'),
  'AccountSecurityService implements resetPassword invoking account.resetPassword'
)

assert(
  /(?:public\s+)?async\s+declinePasswordReset\(/.test(securityServiceContent) &&
  securityServiceContent.includes('account.declinePasswordReset'),
  'AccountSecurityService implements declinePasswordReset invoking account.declinePasswordReset'
)

// 2. accountManager.ts verification
const accountManagerPath = path.join(rootDir, 'electron', 'telegram', 'accountManager.ts')
const accountManagerContent = readSourceTree(accountManagerPath)

assert(
  /(?:public\s+)?async\s+accountResetPassword\(/.test(accountManagerContent) &&
  accountManagerContent.includes('account.resetPasswordOk'),
  'AccountManager implements accountResetPassword parsing ok/wait/failed results'
)

assert(
  /(?:public\s+)?async\s+accountDeclinePasswordReset\(/.test(accountManagerContent) &&
  accountManagerContent.includes('account.declinePasswordReset'),
  'AccountManager implements accountDeclinePasswordReset'
)

// 3. main.ts IPC registration verification
const mainPath = path.join(rootDir, 'electron', 'main.ts')
const mainContent = readSourceTree(mainPath)

assert(
  /(?:ipcMain\.handle|registerUniqueIpcHandle)\(\s*['"]telegram:account-reset-password['"]/.test(mainContent) &&
  mainContent.includes('accountManager.accountResetPassword'),
  'main.ts registers telegram:account-reset-password IPC handler'
)

assert(
  /(?:ipcMain\.handle|registerUniqueIpcHandle)\(\s*['"]telegram:account-decline-password-reset['"]/.test(mainContent) &&
  mainContent.includes('accountManager.accountDeclinePasswordReset'),
  'main.ts registers telegram:account-decline-password-reset IPC handler'
)

// 4. preload.ts API exposure verification
const preloadPath = path.join(rootDir, 'electron', 'preload.ts')
const preloadContent = readSourceTree(preloadPath)

assert(
  preloadContent.includes('accountResetPassword:') &&
  preloadContent.includes("'telegram:account-reset-password'"),
  'preload.ts exposes accountResetPassword'
)

assert(
  preloadContent.includes('accountDeclinePasswordReset:') &&
  preloadContent.includes("'telegram:account-decline-password-reset'"),
  'preload.ts exposes accountDeclinePasswordReset'
)

// 5. SettingsModal.tsx verification
const settingsModalPath = path.join(rootDir, 'src', 'components', 'SettingsModal.tsx')
const settingsModalContent = readSourceTree(settingsModalPath)

assert(
  settingsModalContent.includes('handleResetTwoFactor') &&
    (settingsModalContent.includes('accountResetPassword') || settingsModalContent.includes('resetPassword')),
  'SettingsModal implements handleResetTwoFactor calling accountResetPassword/resetPassword'
)

assert(
  settingsModalContent.includes('handleDeclineResetTwoFactor') &&
  settingsModalContent.includes('accountDeclinePasswordReset'),
  'SettingsModal implements handleDeclineResetTwoFactor calling accountDeclinePasswordReset'
)

assert(
  settingsModalContent.includes('Request 2FA Reset') &&
  settingsModalContent.includes('Forgot Cloud Password?'),
  'SettingsModal renders 2FA Reset and Recovery protocol UI card'
)

console.log(`\n🎉 All ${passed}/${total} checks passed successfully for Phase 98!\n`)
