import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { collectPreloadFiles } from './helpers/readSourceTree.mjs'

test('Phase 24: Platform API IPC Strict Type Safety & Tauri Transport Verification', async (t) => {
  const apiFiles = collectPreloadFiles()
  assert.ok(apiFiles.length >= 2, 'src/platform/api modular directory must exist')
  const apiEntry = fs.readFileSync(path.resolve('src/platform/api/index.ts'), 'utf-8')
  const transportSrc = fs.readFileSync(path.resolve('src/platform/transport.ts'), 'utf-8')
  const channelMapSrc = fs.readFileSync(path.resolve('src/platform/ipcChannelMap.generated.ts'), 'utf-8')

  await t.test('1. Verify zero Promise<any> across src/platform/api/index.ts and src/platform/api/**/*.ts', () => {
    const violations = []
    for (const file of apiFiles) {
      const matches = file.content.match(/:\s*Promise<any>/g)
      if (matches?.length) {
        violations.push(`${file.relPath} (${matches.length})`)
      }
    }
    assert.deepEqual(violations, [], `Found loose Promise<any> returns in platform API tree: ${violations.join(', ')}`)
  })

  await t.test('2. Verify zero options?: any or params: any in method parameters across platform API tree', () => {
    const violations = []
    for (const file of apiFiles) {
      const matches = file.content.match(/\((options|params|invoice|settings|filter|rules)\s*\??:\s*any/g)
      if (matches?.length) {
        violations.push(`${file.relPath}: ${matches.join(', ')}`)
      }
    }
    assert.deepEqual(violations, [], `Found loose any parameters in platform API tree: ${violations.join('; ')}`)
  })

  await t.test('3. Verify src/platform/ipcChannelMap.generated.ts and transport.ts initTauriTransport exist', () => {
    assert.ok(transportSrc.includes('export function initTauriTransport'), 'transport.ts must export initTauriTransport')
    assert.ok(transportSrc.includes('TAURI_IPC_CHANNEL_MAP'), 'transport.ts must wire TAURI_IPC_CHANNEL_MAP')
    const mappedCount = (channelMapSrc.match(/channel:/g) || []).length
    assert.ok(mappedCount >= 1250, `Expected >= 1250 mapped channels in ipcChannelMap.generated.ts, got ${mappedCount}`)
  })

  await t.test('4. Verify GuidegramAPI export is derived from guidegramAPI without Electron contextBridge', () => {
    assert.ok(apiEntry.includes('export type GuidegramAPI = typeof guidegramAPI'), 'Must export GuidegramAPI type')
    assert.ok(!apiEntry.includes('contextBridge'), 'src/platform/api/index.ts must not depend on Electron contextBridge')
  })
})
