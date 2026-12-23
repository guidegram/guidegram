import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const DEFAULT_ROOT_DIR = path.resolve(__dirname, '..', '..')

const DEFAULT_EXTENSIONS = new Set(['.ts', '.tsx', '.mts', '.cts', '.js', '.jsx', '.mjs', '.cjs'])

const MODULAR_TREE_MAP = [
  {
    suffix: 'electron/main.ts',
    extraDirs: ['electron/main'],
  },
  {
    suffix: 'electron/preload.ts',
    extraDirs: ['electron/preload'],
  },
  {
    suffix: 'electron/telegram/accountManager.ts',
    extraDirs: ['electron/telegram/managers', 'electron/telegram/helpers'],
  },
  {
    suffix: 'src/components/SettingsModal.tsx',
    extraDirs: ['src/components/settings'],
  },
  {
    suffix: 'src/components/ChatViewport.tsx',
    extraDirs: ['src/components/chat'],
  },
  {
    suffix: 'src/i18n/translations.ts',
    extraDirs: ['src/i18n/locales'],
  },
  {
    suffix: 'src/utils/richMessageParser.ts',
    extraDirs: ['src/utils/richMessage'],
  },
]

function normalizePosix(p) {
  return p.replace(/\\/g, '/')
}

function walkDirFiles(dirPath, extensions = DEFAULT_EXTENSIONS, out = []) {
  if (!fs.existsSync(dirPath)) return out
  const entries = fs.readdirSync(dirPath, { withFileTypes: true })
  entries.sort((a, b) => a.name.localeCompare(b.name))
  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry.name)
    if (entry.isDirectory()) {
      walkDirFiles(fullPath, extensions, out)
    } else if (entry.isFile()) {
      if (!extensions || extensions.has(path.extname(entry.name))) {
        out.push(fullPath)
      }
    }
  }
  return out
}

export function resolveModularTreeSpec(entryOrPath, rootDir = DEFAULT_ROOT_DIR) {
  const absEntry = path.isAbsolute(entryOrPath)
    ? path.resolve(entryOrPath)
    : path.resolve(rootDir, entryOrPath)
  const normEntry = normalizePosix(absEntry)

  for (const spec of MODULAR_TREE_MAP) {
    if (normEntry.endsWith('/' + spec.suffix) || normEntry === spec.suffix) {
      const idx = normEntry.lastIndexOf(spec.suffix)
      const inferredRoot = idx > 0 ? absEntry.slice(0, idx) : rootDir
      return {
        entryFile: absEntry,
        extraDirs: spec.extraDirs.map((d) => path.resolve(inferredRoot, d)),
      }
    }
  }

  return {
    entryFile: absEntry,
    extraDirs: [],
  }
}

export function collectSourceFiles(entryOrPath, extraDirs = null, rootDir = DEFAULT_ROOT_DIR, extensions = DEFAULT_EXTENSIONS) {
  const spec = resolveModularTreeSpec(entryOrPath, rootDir)
  const dirsToScan = Array.isArray(extraDirs)
    ? extraDirs.map((d) => (path.isAbsolute(d) ? d : path.resolve(rootDir, d)))
    : spec.extraDirs

  const seen = new Set()
  const files = []

  if (fs.existsSync(spec.entryFile) && fs.statSync(spec.entryFile).isFile()) {
    seen.add(path.resolve(spec.entryFile))
    files.push(path.resolve(spec.entryFile))
  } else if (fs.existsSync(spec.entryFile) && fs.statSync(spec.entryFile).isDirectory()) {
    for (const f of walkDirFiles(spec.entryFile, extensions)) {
      const resolved = path.resolve(f)
      if (!seen.has(resolved)) {
        seen.add(resolved)
        files.push(resolved)
      }
    }
  }

  for (const dir of dirsToScan) {
    for (const f of walkDirFiles(dir, extensions)) {
      const resolved = path.resolve(f)
      if (!seen.has(resolved)) {
        seen.add(resolved)
        files.push(resolved)
      }
    }
  }

  return files.map((filePath) => ({
    filePath,
    relPath: normalizePosix(path.relative(rootDir, filePath)),
    content: fs.readFileSync(filePath, 'utf8'),
  }))
}

export function readSourceTree(entryOrPath, extraDirs = null, rootDir = DEFAULT_ROOT_DIR) {
  const records = collectSourceFiles(entryOrPath, extraDirs, rootDir)
  if (records.length === 0) {
    const abs = path.isAbsolute(entryOrPath) ? entryOrPath : path.resolve(rootDir, entryOrPath)
    return fs.readFileSync(abs, 'utf8')
  }
  if (records.length === 1) {
    return records[0].content
  }
  return records
    .map((r) => `// === SOURCE FILE: ${r.relPath} ===\n${r.content}`)
    .join('\n')
}

export const readMainTree = (rootDir = DEFAULT_ROOT_DIR) =>
  readSourceTree('electron/main.ts', ['electron/main'], rootDir)

export const collectMainFiles = (rootDir = DEFAULT_ROOT_DIR) =>
  collectSourceFiles('electron/main.ts', ['electron/main'], rootDir)

export const readPreloadTree = (rootDir = DEFAULT_ROOT_DIR) =>
  readSourceTree('electron/preload.ts', ['electron/preload'], rootDir)

export const collectPreloadFiles = (rootDir = DEFAULT_ROOT_DIR) =>
  collectSourceFiles('electron/preload.ts', ['electron/preload'], rootDir)

export const readAccountManagerTree = (rootDir = DEFAULT_ROOT_DIR) =>
  readSourceTree('electron/telegram/accountManager.ts', ['electron/telegram/managers', 'electron/telegram/helpers'], rootDir)

export const collectAccountManagerFiles = (rootDir = DEFAULT_ROOT_DIR) =>
  collectSourceFiles('electron/telegram/accountManager.ts', ['electron/telegram/managers', 'electron/telegram/helpers'], rootDir)

export const readSettingsModalTree = (rootDir = DEFAULT_ROOT_DIR) =>
  readSourceTree('src/components/SettingsModal.tsx', ['src/components/settings'], rootDir)

export const collectSettingsModalFiles = (rootDir = DEFAULT_ROOT_DIR) =>
  collectSourceFiles('src/components/SettingsModal.tsx', ['src/components/settings'], rootDir)

export const readChatViewportTree = (rootDir = DEFAULT_ROOT_DIR) =>
  readSourceTree('src/components/ChatViewport.tsx', ['src/components/chat'], rootDir)

export const collectChatViewportFiles = (rootDir = DEFAULT_ROOT_DIR) =>
  collectSourceFiles('src/components/ChatViewport.tsx', ['src/components/chat'], rootDir)

export const readTranslationsTree = (rootDir = DEFAULT_ROOT_DIR) =>
  readSourceTree('src/i18n/translations.ts', ['src/i18n/locales'], rootDir)

export const collectTranslationsFiles = (rootDir = DEFAULT_ROOT_DIR) =>
  collectSourceFiles('src/i18n/translations.ts', ['src/i18n/locales'], rootDir)

export const readRichMessageParserTree = (rootDir = DEFAULT_ROOT_DIR) =>
  readSourceTree('src/utils/richMessageParser.ts', ['src/utils/richMessage'], rootDir)

export const collectRichMessageParserFiles = (rootDir = DEFAULT_ROOT_DIR) =>
  collectSourceFiles('src/utils/richMessageParser.ts', ['src/utils/richMessage'], rootDir)
