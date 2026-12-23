import { app } from 'electron'
import path from 'path'
import fs from 'fs'
import { Logger } from '../telegram/logger'
import { crashRecoveryManager } from '../crashRecovery'

let locatorFilePath = ''

export function readPortableLocator(): Record<string, unknown> | null {
  try {
    if (locatorFilePath && fs.existsSync(locatorFilePath)) {
      const content = fs.readFileSync(locatorFilePath, 'utf-8')
      return JSON.parse(content) as Record<string, unknown>
    }
  } catch (_) {}
  return null
}

export function initPortableLocator(locatorDir: string, currentExe: string, currentDataDir: string): void {
  locatorFilePath = path.join(locatorDir, 'portable_locator.json')
  try {
    if (!fs.existsSync(locatorDir)) {
      fs.mkdirSync(locatorDir, { recursive: true })
    }
    const info = {
      executablePath: currentExe,
      dataPath: currentDataDir,
      version: app.getVersion() || '1.3.1',
      lastSeen: Date.now(),
    }
    fs.writeFileSync(locatorFilePath, JSON.stringify(info, null, 2), 'utf-8')
  } catch (_) {}
}

function isPipeError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false
  const record = err as { code?: string; message?: unknown }
  const code = record.code || ''
  const msg = String(record.message || '')
  return code === 'EPIPE' || code === 'ERR_STREAM_DESTROYED' || msg.includes('EPIPE') || msg.includes('broken pipe')
}

export function installProcessErrorGuards(): void {
  process.stdout?.on('error', (err) => {
    if (isPipeError(err)) return
  })
  process.stderr?.on('error', (err) => {
    if (isPipeError(err)) return
  })

  let isHandlingUncaught = false
  process.on('uncaughtException', (err) => {
    if (isPipeError(err) || isHandlingUncaught) return
    isHandlingUncaught = true
    try {
      Logger.error('[Process] Uncaught Exception in Main process:', err)
      crashRecoveryManager.recordCrash('main', err)
    } catch (_) {
    } finally {
      isHandlingUncaught = false
    }
  })

  process.on('unhandledRejection', (reason) => {
    if (isPipeError(reason)) return
    try {
      Logger.error('[Process] Unhandled Rejection in Main process:', reason)
    } catch (_) {}
  })
}
