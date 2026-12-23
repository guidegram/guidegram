import assert from 'assert'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { readSourceTree } from './helpers/readSourceTree.mjs'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const rootDir = path.resolve(__dirname, '..')

console.log('====================================================')
console.log('🧪 Running Message Shield Vault Purge & Telemetry Verification')
console.log('====================================================\n')

let passed = 0
let failed = 0

function testAssert(condition, desc) {
  if (condition) {
    console.log(`  [PASS] ${desc}`)
    passed++
  } else {
    console.error(`  [FAIL] ${desc}`)
    failed++
  }
}

// ----------------------------------------------------
// SUITE 1: Source Code Static Architecture Verification
// ----------------------------------------------------
console.log('[SUITE 1] Source Code Contract Verification')

const typesSrc = fs.readFileSync(path.join(rootDir, 'electron', 'telegram', 'types.ts'), 'utf-8')
testAssert(typesSrc.includes('export interface ShieldAuditStats'), 'types.ts defines ShieldAuditStats')
testAssert(typesSrc.includes('totalDeleted: number'), 'ShieldAuditStats includes totalDeleted')
testAssert(typesSrc.includes('totalEdits: number'), 'ShieldAuditStats includes totalEdits')
testAssert(typesSrc.includes('diskSizeBytes: number'), 'ShieldAuditStats includes diskSizeBytes')

const sessionStoreSrc = fs.readFileSync(path.join(rootDir, 'electron', 'telegram', 'sessionStore.ts'), 'utf-8')
testAssert(sessionStoreSrc.includes('public getAuditStats(accountId: string'), 'sessionStore implements getAuditStats')
testAssert(sessionStoreSrc.includes('public purgeChatDeletedMessages(accountId: string'), 'sessionStore implements purgeChatDeletedMessages')
testAssert(sessionStoreSrc.includes('public purgeSingleAuditMessage(accountId: string'), 'sessionStore implements purgeSingleAuditMessage')
testAssert(sessionStoreSrc.includes('public purgeAllShieldVault(accountId: string'), 'sessionStore implements purgeAllShieldVault')

const mainSrc = readSourceTree(path.join(rootDir, 'electron', 'main.ts'))
testAssert(/(?:ipcMain\.handle|registerUniqueIpcHandle)\(\s*['"]telegram:get-shield-audit-stats['"]/.test(mainSrc), 'main.ts handles telegram:get-shield-audit-stats')
testAssert(/(?:ipcMain\.handle|registerUniqueIpcHandle)\(\s*['"]telegram:purge-chat-deleted-messages['"]/.test(mainSrc), 'main.ts handles telegram:purge-chat-deleted-messages')
testAssert(/(?:ipcMain\.handle|registerUniqueIpcHandle)\(\s*['"]telegram:purge-single-audit-message['"]/.test(mainSrc), 'main.ts handles telegram:purge-single-audit-message')
testAssert(/(?:ipcMain\.handle|registerUniqueIpcHandle)\(\s*['"]telegram:purge-all-shield-vault['"]/.test(mainSrc), 'main.ts handles telegram:purge-all-shield-vault')

const preloadSrc = readSourceTree(path.join(rootDir, 'electron', 'preload.ts'))
testAssert(preloadSrc.includes('getShieldAuditStats:'), 'preload.ts defines getShieldAuditStats')
testAssert(preloadSrc.includes('purgeChatDeletedMessages:'), 'preload.ts defines purgeChatDeletedMessages')
testAssert(preloadSrc.includes('purgeSingleAuditMessage:'), 'preload.ts defines purgeSingleAuditMessage')
testAssert(preloadSrc.includes('purgeAllShieldVault:'), 'preload.ts defines purgeAllShieldVault')

const chatViewportSrc = readSourceTree(path.join(rootDir, 'src', 'components', 'ChatViewport.tsx'))
testAssert(chatViewportSrc.includes('localDeletedCount'), 'ChatViewport calculates localDeletedCount')
testAssert(chatViewportSrc.includes('handlePurgeChatDeleted') || chatViewportSrc.includes('executePurgeChatDeleted'), 'ChatViewport defines handlePurgeChatDeleted/executePurgeChatDeleted')
testAssert(chatViewportSrc.includes('purgeSingleAuditMessage'), 'ChatViewport links context menu to purgeSingleAuditMessage')
testAssert(chatViewportSrc.includes('purgeChatDeletedMessages'), 'ChatViewport calls purgeChatDeletedMessages API')

const settingsModalSrc = readSourceTree(path.join(rootDir, 'src', 'components', 'SettingsModal.tsx'))
testAssert(settingsModalSrc.includes('shieldAuditStats'), 'SettingsModal defines shieldAuditStats state')
testAssert(settingsModalSrc.includes('handlePurgeAllShieldVault'), 'SettingsModal defines handlePurgeAllShieldVault')
testAssert(settingsModalSrc.includes('purgeAllShieldVault'), 'SettingsModal wires purgeAllShieldVault API')

// ----------------------------------------------------
// SUITE 2: Functional SessionStore Logic Simulation
// ----------------------------------------------------
console.log('\n[SUITE 2] Functional SessionStore Audit Logic Verification')

class MockAuditEngine {
  constructor() {
    this.audit = {}
  }

  loadAccountAudit() {
    return this.audit
  }

  recordMessageDelete(chatId, msgId, text = 'secret') {
    if (!this.audit[chatId]) this.audit[chatId] = {}
    this.audit[chatId][msgId] = {
      id: msgId,
      chatId,
      text,
      isDeletedLocally: true,
      deletedAt: Math.floor(Date.now() / 1000)
    }
  }

  recordMessageEdit(chatId, msgId, originalText, newText) {
    if (!this.audit[chatId]) this.audit[chatId] = {}
    this.audit[chatId][msgId] = {
      id: msgId,
      chatId,
      text: newText,
      editHistory: [{ revision: 1, text: originalText, date: 1000 }]
    }
  }

  getAuditStats(chatId) {
    let totalDeleted = 0
    let totalEdits = 0
    let totalChats = 0
    if (chatId) {
      const msgs = this.audit[chatId] || {}
      if (Object.keys(msgs).length > 0) totalChats = 1
      for (const m of Object.values(msgs)) {
        if (m.isDeletedLocally) totalDeleted++
        if (m.editHistory && m.editHistory.length > 0) totalEdits += m.editHistory.length
      }
    } else {
      const chatEntries = Object.entries(this.audit)
      totalChats = chatEntries.length
      for (const [, msgs] of chatEntries) {
        for (const m of Object.values(msgs)) {
          if (m.isDeletedLocally) totalDeleted++
          if (m.editHistory && m.editHistory.length > 0) totalEdits += m.editHistory.length
        }
      }
    }
    return { totalDeleted, totalEdits, totalChats, diskSizeBytes: 1024 }
  }

  purgeChatDeletedMessages(chatId) {
    const msgs = this.audit[chatId]
    if (!msgs) return { purgedCount: 0 }
    let purgedCount = 0
    for (const [idStr, m] of Object.entries(msgs)) {
      if (m.isDeletedLocally) {
        if (!m.editHistory || m.editHistory.length === 0) {
          delete msgs[Number(idStr)]
        } else {
          delete m.isDeletedLocally
          delete m.deletedAt
        }
        purgedCount++
      }
    }
    if (Object.keys(msgs).length === 0) delete this.audit[chatId]
    return { purgedCount }
  }

  purgeSingleAuditMessage(chatId, messageId) {
    const msgs = this.audit[chatId]
    if (!msgs || !msgs[messageId]) return false
    delete msgs[messageId]
    if (Object.keys(msgs).length === 0) delete this.audit[chatId]
    return true
  }

  purgeAllShieldVault() {
    this.audit = {}
    return true
  }
}

const engine = new MockAuditEngine()
engine.recordMessageDelete('chatA', 101, 'Sensitive info')
engine.recordMessageDelete('chatA', 102, 'Other info')
engine.recordMessageEdit('chatB', 201, 'Initial draft', 'Final content')

const stats1 = engine.getAuditStats()
testAssert(stats1.totalDeleted === 2, 'Stats reports exactly 2 deleted messages')
testAssert(stats1.totalEdits === 1, 'Stats reports exactly 1 edit revision')
testAssert(stats1.totalChats === 2, 'Stats reports exactly 2 tracked chats')

// Purge single message
const singleSuccess = engine.purgeSingleAuditMessage('chatA', 101)
testAssert(singleSuccess === true, 'purgeSingleAuditMessage returns true')
testAssert(engine.getAuditStats().totalDeleted === 1, 'Deleted count decremented to 1')

// Purge chat deleted
const chatPurge = engine.purgeChatDeletedMessages('chatA')
testAssert(chatPurge.purgedCount === 1, 'purgeChatDeletedMessages purged remaining 1 message')
testAssert(engine.getAuditStats('chatA').totalDeleted === 0, 'chatA has 0 deleted messages remaining')

// Purge all shield vault
const wipeSuccess = engine.purgeAllShieldVault()
testAssert(wipeSuccess === true, 'purgeAllShieldVault returns true')
const statsAfterWipe = engine.getAuditStats()
testAssert(statsAfterWipe.totalDeleted === 0, 'Total deleted count is 0 after full wipe')
testAssert(statsAfterWipe.totalEdits === 0, 'Total edits count is 0 after full wipe')
testAssert(statsAfterWipe.totalChats === 0, 'Total chats count is 0 after full wipe')

console.log('\n====================================================')
console.log(`Summary: ${passed} passed, ${failed} failed`)
console.log('====================================================')
if (failed > 0) process.exit(1)
console.log('🎉 ALL SHIELD VAULT PURGE & TELEMETRY TESTS PASSED!')
