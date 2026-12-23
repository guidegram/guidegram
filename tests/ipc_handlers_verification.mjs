import assert from 'assert'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

import { collectMainFiles, readMainTree } from './helpers/readSourceTree.mjs'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const rootDir = path.resolve(__dirname, '..')

console.log('🧪 Starting IPC Handlers Uniqueness & Resilience Verification...')

const mainTsPath = path.join(rootDir, 'electron', 'main.ts')
assert(fs.existsSync(mainTsPath), 'electron/main.ts must exist')
const mainFiles = collectMainFiles(rootDir)
assert(mainFiles.length >= 2, 'electron/main modular directory must contain handler modules')

const regex = /(?:ipcMain\.(?:handle|on)|registerUniqueIpc(?:Handle|On))\s*\(\s*['"]([^'"]+)['"]/g
const counts = {}
const locations = {}
for (const file of mainFiles) {
  if (file.relPath.endsWith('ipcRegistry.ts')) continue
  regex.lastIndex = 0
  let match
  while ((match = regex.exec(file.content)) !== null) {
    const channel = match[1]
    counts[channel] = (counts[channel] || 0) + 1
    const lineNum = file.content.substring(0, match.index).split('\n').length
    locations[channel] = locations[channel] || []
    locations[channel].push(`${file.relPath}:${lineNum}`)
  }
}

assert(
  Object.keys(counts).length >= 1200,
  `Expected >= 1200 registered IPC channels across electron/main tree, found ${Object.keys(counts).length}`
)

const duplicates = []
for (const [ch, count] of Object.entries(counts)) {
  if (count > 1) {
    duplicates.push({ channel: ch, count, locations: locations[ch] })
  }
}

assert.strictEqual(
  duplicates.length,
  0,
  `Duplicate IPC channel registrations detected across electron/main tree:\n${JSON.stringify(duplicates, null, 2)}`
)
console.log(`  ✅ All ${Object.keys(counts).length} IPC channels across ${mainFiles.length} main files are uniquely registered without collisions.`)

const entryContent = fs.readFileSync(mainTsPath, 'utf-8')
const treeContent = readMainTree(rootDir)

// Verify defensive setupIpcHandlers call and runtime unique registry
assert(
  entryContent.includes('setupIpcHandlers()'),
  'electron/main.ts must call setupIpcHandlers()'
)
assert(
  entryContent.includes('createWindow()') && entryContent.includes('createTray()'),
  'electron/main.ts must call createTray() and createWindow()'
)
assert(
  treeContent.includes('registerUniqueIpcHandle'),
  'electron/main tree must enforce runtime uniqueness via registerUniqueIpcHandle'
)

console.log('🎉 IPC Handlers Uniqueness & Resilience verification passed successfully!')
