import type { BrowserWindow, Tray } from 'electron'
import type { SessionStore } from '../telegram/sessionStore'
import type { AccountManager } from '../telegram/accountManager'
import type { UpdateManager } from '../telegram/updateManager'
import type { AccountExportService } from '../telegram/accountExportService'
import type { GuidegramMcpServer } from '../mcp/mcpServer'

export interface MainRuntimeContext {
  electronDir: string
  isDev: boolean
  portableDataDir: string
  mainWindow: BrowserWindow | null
  tray: Tray | null
  sessionStore: SessionStore
  accountManager: AccountManager
  updateManager: UpdateManager
  accountExportService: AccountExportService
  mcpServer: GuidegramMcpServer | null
  isQuitting: boolean
  notificationWindow: BrowserWindow | null
  activeMiniApps: Set<BrowserWindow>
  accountWindows: Map<string, BrowserWindow>
  createWindowFn: (() => void) | null
}

export const mainContext: MainRuntimeContext = {
  electronDir: '',
  isDev: true,
  portableDataDir: '',
  mainWindow: null,
  tray: null,
  sessionStore: undefined as unknown as SessionStore,
  accountManager: undefined as unknown as AccountManager,
  updateManager: undefined as unknown as UpdateManager,
  accountExportService: undefined as unknown as AccountExportService,
  mcpServer: null,
  isQuitting: false,
  notificationWindow: null,
  activeMiniApps: new Set<BrowserWindow>(),
  accountWindows: new Map<string, BrowserWindow>(),
  createWindowFn: null,
}
