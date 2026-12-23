import assert from 'assert'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { readSourceTree } from './helpers/readSourceTree.mjs'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const rootDir = path.resolve(__dirname, '..')

console.log('🧪 Starting M30: Full 913 MTProto Layer 232+ Native Parity Audit...')

const servicesDir = path.join(rootDir, 'electron', 'telegram', 'services')
const expectedServices = [
  { file: 'contactsService.ts', minMethods: 37 },
  { file: 'channelsService.ts', minMethods: 59 },
  { file: 'botsService.ts', minMethods: 45 },
  { file: 'paymentsService.ts', minMethods: 85 },
  { file: 'accountSecurityService.ts', minMethods: 165 },
  { file: 'messagingService.ts', minMethods: 307 },
  { file: 'systemService.ts', minMethods: 215 },
]

let totalMethodsFound = 0
for (const svc of expectedServices) {
  const content = fs.readFileSync(path.join(servicesDir, svc.file), 'utf-8')
  const methodRegex = /public\s+async\s+([a-zA-Z0-9_]+)\s*\(/g
  let count = 0
  while (methodRegex.exec(content) !== null) count++
  console.log(`  🔹 [${svc.file}]: ${count} methods (expected >= ${svc.minMethods})`)
  assert(count >= svc.minMethods, `Expected >= ${svc.minMethods} in ${svc.file}, got ${count}`)
  totalMethodsFound += count
}
assert(totalMethodsFound >= 913, `Total methods must be >= 913, got ${totalMethodsFound}`)

const registry = fs.readFileSync(path.join(rootDir, 'electron', 'telegram', 'mtprotoRegistry.ts'), 'utf-8')
const requiredNewRpcs = [
  'channels.editChannelNews',
  'bots.setBotSettings',
  'bots.editProfileWidgetData',
  'account.requestSimBind',
  'account.getSimBindState',
  'payments.getResaleStarGiftsMerged',
  'payments.buyStarGiftOnchain',
  'payments.withdrawStarsRevenueToWallet',
  'messages.editMessageWidgetData',
  'messages.getBotWidgetQueryAnswer',
  'messages.inviteUsersToBot',
  'messages.getTranscriptionModels',
  'messages.getVoipModels',
  'wallet.getStakingInfo',
  'wallet.stake',
  'wallet.unstake',
  'aicompose.setChatStyle',
  'feed.getFeed',
  'feed.getForYou',
  'feed.likePost',
  'feed.translatePosts',
]

for (const rpc of requiredNewRpcs) {
  assert(registry.includes(`"${rpc}"`), `mtprotoRegistry.ts missing ${rpc}`)
}

const preload = readSourceTree(path.join(rootDir, 'electron', 'preload.ts'))
const mainTs = readSourceTree(path.join(rootDir, 'electron', 'main.ts'))
for (const apiName of [
  'channelsEditChannelNewsRaw',
  'botsSetBotSettingsRaw',
  'accountGetSimBindStateRaw',
  'paymentsBuyStarGiftOnchainRaw',
  'messagesEditMessageWidgetDataRaw',
  'walletStakeRaw',
  'feedGetFeedRaw',
  'feedGetForYouRaw',
]) {
  assert(preload.includes(apiName), `preload.ts missing ${apiName}`)
  assert(mainTs.includes(apiName), `main.ts missing ${apiName}`)
}

const feedModalPath = path.join(rootDir, 'src', 'components', 'FeedModal.tsx')
assert(fs.existsSync(feedModalPath), 'FeedModal.tsx must exist')

console.log(`🎉 M30 Full 913 MTProto Layer 232+ Native Parity Audit PASSED (${totalMethodsFound} service methods)!`)
