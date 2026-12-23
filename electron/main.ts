import { app } from 'electron'
import path from 'path'
import { fileURLToPath } from 'url'
import { IntegrityGuard } from './integrityGuard'
import { Logger } from './telegram/logger'
import {
  bootstrapApp,
  registerAppLifecycleHandlers,
  initializeCoreServices,
  startBackgroundServices,
} from './main/bootstrap'
import { createTray, createWindow } from './main/trayAndWindows'
import { setupIpcHandlers } from './main/ipc'

// Anti-Tampering: Sanitize hostile environment variables before runtime initialization (Layer 08)
IntegrityGuard.sanitizeEnvironment()

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

bootstrapApp(__dirname)
registerAppLifecycleHandlers(createWindow)

app.whenReady().then(async () => {
  initializeCoreServices()

  try {
    setupIpcHandlers()
  } catch (err: unknown) {
    Logger.error('[Main] setupIpcHandlers failed:', err)
  }

  const isHeadless = process.argv.includes('--headless')
  createTray()
  if (!isHeadless) {
    createWindow()
  } else {
    Logger.info('[Main] Guidegram started in HEADLESS mode (MCP Agent Server)')
  }

  startBackgroundServices(createWindow)
})
