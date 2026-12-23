import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { collectPreloadFiles } from './helpers/readSourceTree.mjs'

test('Phase 24: Preload IPC Strict Type Safety & No any Verification', async (t) => {
  const preloadFiles = collectPreloadFiles()
  assert.ok(preloadFiles.length >= 2, 'electron/preload modular directory must exist')
  const preloadEntry = fs.readFileSync(path.resolve('electron/preload.ts'), 'utf-8')

  await t.test('1. Verify zero Promise<any> across electron/preload.ts and electron/preload/**/*.ts', () => {
    const violations = []
    for (const file of preloadFiles) {
      const matches = file.content.match(/:\s*Promise<any>/g)
      if (matches?.length) {
        violations.push(`${file.relPath} (${matches.length})`)
      }
    }
    assert.deepEqual(violations, [], `Found loose Promise<any> returns in preload tree: ${violations.join(', ')}`)
  })

  await t.test('2. Verify zero options?: any or params: any in method parameters across preload tree', () => {
    const violations = []
    for (const file of preloadFiles) {
      const matches = file.content.match(/\((options|params|invoice|settings|filter|rules)\s*\??:\s*any/g)
      if (matches?.length) {
        violations.push(`${file.relPath}: ${matches.join(', ')}`)
      }
    }
    assert.deepEqual(violations, [], `Found loose any parameters in preload tree: ${violations.join('; ')}`)
  })

  await t.test('3. Verify dist-electron/preload.cjs exists and is non-empty', () => {
    const bundlePath = path.resolve('dist-electron/preload.cjs')
    assert.ok(fs.existsSync(bundlePath), 'dist-electron/preload.cjs must exist after build')
    const stat = fs.statSync(bundlePath)
    assert.ok(stat.size > 20000, `dist-electron/preload.cjs should be > 20KB, got ${stat.size}`)
  })

  await t.test('4. Verify GuidegramAPI export is derived from guidegramAPI', () => {
    assert.ok(preloadEntry.includes('export type GuidegramAPI = typeof guidegramAPI'), 'Must export GuidegramAPI type')
    assert.ok(preloadEntry.includes("contextBridge.exposeInMainWorld('guidegram', guidegramAPI)"), 'Must expose guidegramAPI')
  })
})
