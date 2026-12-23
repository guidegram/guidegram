import { app, BrowserWindow, nativeImage } from 'electron'
import path from 'path'
import fs from 'fs'
import { mainContext } from './context'

let cachedAppIcon: InstanceType<typeof nativeImage> | null = null
let cachedTrayIcon: InstanceType<typeof nativeImage> | null = null

export function getResourcesPath(): string {
  const baseDir = mainContext.electronDir
  const candidates = [
    path.join(process.resourcesPath, 'resources'),
    process.resourcesPath,
    path.join(app.getAppPath(), 'resources'),
    path.resolve(baseDir, '../resources'),
    path.resolve(baseDir, '../../resources'),
    path.resolve(process.cwd(), 'resources'),
  ]
  for (const c of candidates) {
    try {
      if (fs.existsSync(path.join(c, 'icon32.png')) || fs.existsSync(path.join(c, 'icon.ico'))) {
        return c
      }
    } catch (_) {}
  }
  return path.resolve(baseDir, '../resources')
}

export function getAppIconPath(): string {
  const base = getResourcesPath()
  const iconIco = path.join(base, 'icon.ico')
  const iconPng = path.join(base, 'icon256.png')
  if (fs.existsSync(iconIco)) return iconIco
  if (fs.existsSync(iconPng)) return iconPng
  return ''
}

export function getAppIcon(): InstanceType<typeof nativeImage> {
  if (cachedAppIcon && !cachedAppIcon.isEmpty()) return cachedAppIcon
  const iconPath = getAppIconPath()
  if (iconPath && fs.existsSync(iconPath)) {
    const img = nativeImage.createFromPath(iconPath)
    if (!img.isEmpty()) {
      cachedAppIcon = img
      return img
    }
  }
  return nativeImage.createEmpty()
}

export function getTrayIconPath(): string {
  const base = getResourcesPath()
  const icon32 = path.join(base, 'icon32.png')
  const icon16 = path.join(base, 'icon16.png')
  if (fs.existsSync(icon32)) return icon32
  if (fs.existsSync(icon16)) return icon16
  const iconPng = path.join(base, 'icon256.png')
  if (fs.existsSync(iconPng)) return iconPng
  return ''
}

export function getTrayIcon(): InstanceType<typeof nativeImage> {
  if (cachedTrayIcon && !cachedTrayIcon.isEmpty()) return cachedTrayIcon
  const iconPath = getTrayIconPath()
  if (iconPath && fs.existsSync(iconPath)) {
    let img = nativeImage.createFromPath(iconPath)
    if (!img.isEmpty()) {
      if (process.platform === 'win32') {
        img = img.resize({ width: 16, height: 16 })
      }
      cachedTrayIcon = img
      return img
    }
  }
  return nativeImage.createEmpty()
}

export function broadcastToAllWindows(event: string, payload: unknown): void {
  for (const win of BrowserWindow.getAllWindows()) {
    if (!win.isDestroyed()) {
      try {
        win.webContents.send(event, payload)
      } catch (_) {}
    }
  }
}
