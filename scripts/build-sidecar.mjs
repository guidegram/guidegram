import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { createRequire } from 'module'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const rootDir = path.resolve(__dirname, '..')
const require = createRequire(import.meta.url)

// Resolve esbuild bundled inside Vite (zero extra devDependencies)
const esbuild = require(require.resolve('esbuild', { paths: [path.dirname(require.resolve('vite'))] }))

const outDir = path.join(rootDir, 'dist-sidecar')
const shimPath = path.join(outDir, '_electron_shim.mjs')
const sqliteShimPath = path.join(outDir, '_sqlite_shim.mjs')
const entryPath = path.join(outDir, '_sidecar_entry.ts')
const outFile = path.join(outDir, 'sidecar.mjs')

fs.mkdirSync(outDir, { recursive: true })

// Electron-free shim for ipcMain/app/BrowserWindow so all 1,306 IPC handlers
// execute inside a plain Node.js sidecar controlled by Tauri v2 Rust over stdio.
const electronShimCode = `
import readline from 'readline'
import os from 'os'
import path from 'path'
import fs from 'fs'
import crypto from 'crypto'

const handlers = new Map()
const listeners = new Map()

let _protocolWrite = (line) => { try { process.stdout.write(line) } catch (_) {} }

function emitToTauri(event, payload) {
  try {
    _protocolWrite(JSON.stringify({ event, payload }) + '\\n')
  } catch (_) {}
}

export const ipcMain = {
  handle(channel, fn) {
    handlers.set(channel, fn)
  },
  on(channel, fn) {
    listeners.set(channel, fn)
  },
  removeHandler(channel) {
    handlers.delete(channel)
  },
}

const userDataDir = process.env.GUIDEGRAM_USER_DATA || path.join(os.homedir(), '.guidegram')
try { fs.mkdirSync(userDataDir, { recursive: true }) } catch (_) {}

export const app = {
  name: 'Guidegram',
  setName: () => {},
  setAppUserModelId: () => {},
  setPath: () => {},
  isPackaged: process.env.NODE_ENV === 'production',
  getVersion: () => process.env.GUIDEGRAM_VERSION || '3.0.0-rc.2',
  getName: () => 'Guidegram',
  getPath: (name) => {
    if (name === 'userData' || name === 'appData') return userDataDir
    if (name === 'temp') return os.tmpdir()
    if (name === 'home') return os.homedir()
    return userDataDir
  },
  getAppPath: () => process.cwd(),
  requestSingleInstanceLock: () => true,
  isReady: () => true,
  whenReady: () => Promise.resolve(),
  on: () => app,
  quit: () => process.exit(0),
  exit: (code = 0) => process.exit(code),
  commandLine: { appendSwitch: () => {} },
}

export class BrowserWindow {
  constructor() {
    this.webContents = {
      send: (channel, payload) => emitToTauri(channel, payload),
      isDestroyed: () => false,
      on: () => {},
      setWindowOpenHandler: () => {},
    }
  }
  isDestroyed() { return false }
  isMinimized() { return false }
  isMaximized() { return false }
  isVisible() { return true }
  show() {}
  hide() {}
  focus() {}
  minimize() {}
  maximize() {}
  unmaximize() {}
  close() {}
  setTitle() {}
  flashFrame() {}
  static getAllWindows() { return [_sidecarWindow] }
  static fromWebContents() { return _sidecarWindow }
}

const _sidecarWindow = new BrowserWindow()
export function getSidecarWindow() {
  return _sidecarWindow
}

export const Tray = class { setToolTip() {} setContextMenu() {} on() {} destroy() {} }
export const Menu = { buildFromTemplate: () => ({ popup() {} }), setApplicationMenu: () => {} }
export const nativeImage = { createFromPath: () => ({ isEmpty: () => true }), createEmpty: () => ({ isEmpty: () => true }) }
export const shell = { openExternal: async () => {}, openPath: async () => '', showItemInFolder: () => {} }
export const dialog = { showOpenDialog: async () => ({ canceled: true, filePaths: [] }), showSaveDialog: async () => ({ canceled: true }), showMessageBox: async () => ({ response: 0 }) }
export const clipboard = { readText: () => '', writeText: () => {} }
export const safeStorage = {
  isEncryptionAvailable: () => false,
  encryptString: (s) => Buffer.from(String(s), 'utf8'),
  decryptString: (b) => Buffer.from(b).toString('utf8'),
}
export const protocol = { registerSchemesAsPrivileged: () => {}, handle: () => {} }
export const net = { fetch: (...args) => globalThis.fetch(...args) }
export const session = {
  defaultSession: {
    webRequest: { onHeadersReceived: () => {}, onBeforeSendHeaders: () => {}, onBeforeRequest: () => {} },
    setPermissionRequestHandler: () => {},
    setPermissionCheckHandler: () => {},
    setDisplayMediaRequestHandler: () => {},
    setDevicePermissionHandler: () => {},
    setPreloads: () => {},
    setProxy: async () => {},
    clearCache: async () => {},
    on: () => {},
  },
}
export const powerMonitor = { on: () => {} }
export const globalShortcut = { register: () => true, unregisterAll: () => {} }
export const Notification = class { static isSupported() { return false } show() {} on() {} }
export const screen = { getPrimaryDisplay: () => ({ workAreaSize: { width: 1280, height: 820 } }) }

export function startSidecarLoop(protocolWrite) {
  if (typeof protocolWrite === 'function') {
    _protocolWrite = protocolWrite
  }
  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity })
  rl.on('line', async (line) => {
    const trimmed = line.trim()
    if (!trimmed) return
    let req
    try { req = JSON.parse(trimmed) } catch (_) { return }
    const { id, channel, args } = req
    const handler = handlers.get(channel)
    if (!handler) {
      const listener = listeners.get(channel)
      if (listener) {
        const argList = Array.isArray(args) ? args : args !== undefined ? [args] : []
        listener({ sender: { send: emitToTauri } }, ...argList)
        _protocolWrite(JSON.stringify({ id, ok: true, result: true }) + '\\n')
        return
      }
      _protocolWrite(JSON.stringify({ id, ok: false, error: 'Unhandled IPC channel: ' + channel }) + '\\n')
      return
    }
    try {
      const argList = Array.isArray(args) ? args : args !== undefined ? [args] : []
      const result = await handler({ sender: { send: emitToTauri }, senderFrame: { url: 'tauri://localhost' } }, ...argList)
      const safe = result === undefined ? null : JSON.parse(JSON.stringify(result, (_k, v) => (typeof v === 'bigint' ? v.toString() : v)))
      _protocolWrite(JSON.stringify({ id, ok: true, result: safe }) + '\\n')
    } catch (err) {
      _protocolWrite(JSON.stringify({ id, ok: false, error: String(err?.message || err) }) + '\\n')
    }
  })
  emitToTauri('sidecar:ready', { pid: process.pid, handlers: handlers.size, nonce: crypto.randomUUID() })
}
`

const entryCode = `
const _rawStdoutWrite = (globalThis as any).__ggRawStdoutWrite || process.stdout.write.bind(process.stdout)

import path from 'path'
import os from 'os'
import fs from 'fs'
import { fileURLToPath } from 'url'
import { startSidecarLoop, getSidecarWindow } from './_electron_shim.mjs'
import { mainContext } from '../electron/main/context'
import { initializeCoreServices } from '../electron/main/bootstrap'
import { setupIpcHandlers } from '../electron/main/ipc'

const dataDir = process.env.GUIDEGRAM_USER_DATA || path.join(os.homedir(), '.guidegram')
try { fs.mkdirSync(dataDir, { recursive: true }) } catch (_) {}
mainContext.portableDataDir = dataDir
mainContext.electronDir = path.dirname(fileURLToPath(import.meta.url))
mainContext.isDev = false
mainContext.mainWindow = getSidecarWindow() as any

try {
  initializeCoreServices()
} catch (err) {
  console.error('[Sidecar] initializeCoreServices warning:', err)
}

try {
  setupIpcHandlers()
} catch (err) {
  console.error('[Sidecar] setupIpcHandlers warning:', err)
}

startSidecarLoop(_rawStdoutWrite)

setTimeout(() => {
  mainContext.accountManager?.initialize().catch((err) => {
    console.error('[Sidecar] Background account init warning:', err)
  })
}, 150)
`

fs.writeFileSync(shimPath, electronShimCode, 'utf-8')
fs.writeFileSync(
  sqliteShimPath,
  `export default function BetterSqlite3Unavailable() { throw new Error('better-sqlite3 is disabled in Tauri sidecar; use Rust KV / PersistentKvStorage') }\n`,
  'utf-8'
)
fs.writeFileSync(entryPath, entryCode, 'utf-8')

try {
  await esbuild.build({
    entryPoints: [entryPath],
    outfile: outFile,
    bundle: true,
    platform: 'node',
    target: 'node22',
    format: 'esm',
    minify: true,
    keepNames: true,
    external: ['socks', 'telegram', 'telegram/*'],
    alias: {
      electron: shimPath,
      'better-sqlite3': sqliteShimPath,
    },
    banner: {
      js: `import { createRequire as __ggCreateRequire } from 'module'; const require = __ggCreateRequire(import.meta.url); globalThis.__ggRawStdoutWrite = process.stdout.write.bind(process.stdout); console.log = (...args) => console.error(...args); console.info = (...args) => console.error(...args); console.debug = (...args) => console.error(...args);`,
    },
  })
  const stat = fs.statSync(outFile)
  console.log(`[build-sidecar] Built dist-sidecar/sidecar.mjs (${(stat.size / 1024).toFixed(1)} KB)`)
} finally {
  fs.rmSync(shimPath, { force: true })
  fs.rmSync(sqliteShimPath, { force: true })
  fs.rmSync(entryPath, { force: true })
}
