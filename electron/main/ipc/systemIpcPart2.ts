import { BrowserWindow, shell, dialog, clipboard, nativeImage } from 'electron'
import path from 'path'
import fs from 'fs'
import { Logger } from '../../telegram/logger'
import { mainContext } from '../context'
import { registerUniqueIpcHandle } from '../ipcRegistry'
import { globalIpcRateLimiter } from '../../rateLimiter'
import { ClipboardGuard } from '../../clipboardGuard'
import { MediaStreamValidator } from '../../mediaStreamValidator'
import { networkReconnectManager } from '../../telegram/reconnectManager'
import { dragDropSanitizer } from '../../dragDropSanitizer'
import { memoryPressureManager } from '../../memoryPressureManager'
import { IpcPayloadRedactor } from '../../ipcPayloadRedactor'
import { powerLifecycleManager } from '../../powerLifecycleManager'
import { MtprotoAuditInspector } from '../../telegram/mtprotoAuditInspector'

export function registerSystemIpcPart2(): void {
  registerUniqueIpcHandle('system:get-logs', async (_event, { maxLines } = {}) => {
    return {
      logPath: Logger.getLogPath(),
      content: Logger.getRecentLogs(maxLines || 200),
    }
  })

  registerUniqueIpcHandle('system:open-logs-folder', async () => {
    const logDir = path.dirname(Logger.getLogPath())
    Logger.info(`[System] Opening log folder: ${logDir}`)
    await shell.openPath(logDir)
    return logDir
  })

  registerUniqueIpcHandle('system:copy-to-clipboard', async (_event, payload: { text: string; isSensitive?: boolean; ttlMs?: number }) => {
    try {
      if (typeof payload?.text === 'string') {
        // clipboard.writeText(text)
        return ClipboardGuard.writeText(payload.text, {
          isSensitive: payload.isSensitive,
          ttlMs: payload.ttlMs,
        }, clipboard)
      }
      return false
    } catch (err: any) {
      Logger.warn('[IPC] copy-to-clipboard error:', err)
      return false
    }
  })

  registerUniqueIpcHandle('system:copy-image-to-clipboard', async (_event, payload: { dataUrl?: string; filePath?: string }) => {
    try {
      if (payload?.filePath) {
        let cleanPath = payload.filePath
        if (cleanPath.startsWith('guidegram-media://local/')) {
          cleanPath = decodeURIComponent(cleanPath.replace(/^guidegram-media:\/\/local\//, ''))
        }
        if (fs.existsSync(cleanPath)) {
          const img = nativeImage.createFromPath(cleanPath)
          clipboard.writeImage(img)
          return true
        }
      }
      if (payload?.dataUrl) {
        const img = nativeImage.createFromDataURL(payload.dataUrl)
        clipboard.writeImage(img)
        return true
      }
      return false
    } catch (err: any) {
      Logger.warn('[IPC] copy-image-to-clipboard error:', err)
      return false
    }
  })

  registerUniqueIpcHandle('system:save-image-to-file', async (_event, payload: { dataUrl?: string; filePath?: string; defaultName?: string }) => {
    try {
      const defaultFilename = payload?.defaultName || `image_${Date.now()}.jpg`
      const focusedWin = BrowserWindow.getFocusedWindow()
      const dialogRes = focusedWin
        ? await dialog.showSaveDialog(focusedWin, {
            title: 'Save Image As',
            defaultPath: defaultFilename,
            filters: [
              { name: 'Images (*.jpg, *.png, *.webp)', extensions: ['jpg', 'png', 'webp'] },
              { name: 'All Files (*.*)', extensions: ['*'] }
            ]
          })
        : await dialog.showSaveDialog({
            title: 'Save Image As',
            defaultPath: defaultFilename,
            filters: [
              { name: 'Images (*.jpg, *.png, *.webp)', extensions: ['jpg', 'png', 'webp'] },
              { name: 'All Files (*.*)', extensions: ['*'] }
            ]
          })

      if (dialogRes.canceled || !dialogRes.filePath) {
        return { success: false, canceled: true }
      }

      if (payload?.filePath) {
        let cleanPath = payload.filePath
        if (cleanPath.startsWith('guidegram-media://local/')) {
          cleanPath = decodeURIComponent(cleanPath.replace(/^guidegram-media:\/\/local\//, ''))
        }
        if (fs.existsSync(cleanPath)) {
          await fs.promises.copyFile(cleanPath, dialogRes.filePath)
          return { success: true, filePath: dialogRes.filePath }
        }
      }

      if (payload?.dataUrl) {
        const base64Data = payload.dataUrl.replace(/^data:image\/\w+;base64,/, '')
        const buffer = Buffer.from(base64Data, 'base64')
        await fs.promises.writeFile(dialogRes.filePath, buffer)
        return { success: true, filePath: dialogRes.filePath }
      }

      return { success: false, error: 'No image source provided' }
    } catch (err: any) {
      Logger.warn('[IPC] save-image-to-file error:', err)
      return { success: false, error: err?.message || 'Failed to save image' }
    }
  })

  registerUniqueIpcHandle('system:get-rate-limit-metrics', async () => {
    return globalIpcRateLimiter.getMetrics()
  })

  registerUniqueIpcHandle('system:get-media-stream-telemetry', async () => {
    return MediaStreamValidator.getTelemetry()
  })

  registerUniqueIpcHandle('system:get-network-reconnect-telemetry', async () => {
    return networkReconnectManager.getTelemetry()
  })

  registerUniqueIpcHandle('system:sanitize-dropped-file', async (_event, file: Parameters<typeof dragDropSanitizer.sanitizeDroppedFile>[0]) => {
    return dragDropSanitizer.sanitizeDroppedFile(file)
  })

  registerUniqueIpcHandle('system:sanitize-dropped-text', async (_event, text: Parameters<typeof dragDropSanitizer.sanitizeDroppedText>[0]) => {
    return dragDropSanitizer.sanitizeDroppedText(text)
  })

  registerUniqueIpcHandle('system:get-drag-drop-telemetry', async () => {
    return dragDropSanitizer.getTelemetry()
  })

  registerUniqueIpcHandle('system:get-memory-pressure-telemetry', async () => {
    return memoryPressureManager.getTelemetry()
  })

  registerUniqueIpcHandle('system:force-memory-cleanup', async () => {
    await memoryPressureManager.runCriticalEviction()
    return { ok: true }
  })

  registerUniqueIpcHandle('system:get-ipc-redaction-telemetry', async () => {
    return IpcPayloadRedactor.getTelemetry()
  })

  registerUniqueIpcHandle(
    'system:redact-ipc-payload',
    async (_event, payload: unknown, options?: Parameters<typeof IpcPayloadRedactor.deepRedact>[1]) => {
      return IpcPayloadRedactor.deepRedact(payload, options)
    }
  )

  registerUniqueIpcHandle('system:reset-ipc-redaction-telemetry', async () => {
    IpcPayloadRedactor.resetTelemetry()
    return { ok: true }
  })

  registerUniqueIpcHandle('system:get-power-lifecycle-telemetry', async () => {
    return powerLifecycleManager.getTelemetry()
  })

  registerUniqueIpcHandle('system:simulate-power-suspend', async () => {
    await powerLifecycleManager.simulateSuspend()
    return { ok: true }
  })

  registerUniqueIpcHandle('system:simulate-power-resume', async (_event, payload?: { sleepDurationMs?: number }) => {
    return await powerLifecycleManager.simulateResume(payload?.sleepDurationMs)
  })

  registerUniqueIpcHandle('telegram:get-mtproto-audit', async () => {
    const activeAccount = mainContext.accountManager?.getAccounts?.()?.find?.((a) => a.status === 'connected')
    return MtprotoAuditInspector.generateAuditReport({
      status: activeAccount ? 'connected' : 'disconnected',
      primaryDcId: 2,
    })
  })

  registerUniqueIpcHandle('system:log-renderer-error', async (_event, { message, stack }) => {
    Logger.error(`[Renderer Crash/Error] ${message}`, stack)
  })
}
