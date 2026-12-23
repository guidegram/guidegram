import { ipcMain, type IpcMainEvent, type IpcMainInvokeEvent } from 'electron'

const registeredHandleChannels = new Set<string>()
const registeredOnChannels = new Set<string>()

/**
 * Registers an ipcMain.handle channel while enforcing zero duplicate channel registrations at runtime.
 */
export function registerUniqueIpcHandle<Args extends unknown[], R>(
  channel: string,
  listener: (event: IpcMainInvokeEvent, ...args: Args) => Promise<R> | R
): void {
  if (registeredHandleChannels.has(channel)) {
    throw new Error(`[IpcRegistry] Duplicate ipcMain.handle registration detected for channel: "${channel}"`)
  }
  registeredHandleChannels.add(channel)
  ipcMain.handle(channel, listener as (event: IpcMainInvokeEvent, ...args: unknown[]) => unknown)
}

/**
 * Registers an ipcMain.on listener while enforcing zero duplicate channel registrations at runtime.
 */
export function registerUniqueIpcOn<Args extends unknown[]>(
  channel: string,
  listener: (event: IpcMainEvent, ...args: Args) => void
): void {
  if (registeredOnChannels.has(channel)) {
    throw new Error(`[IpcRegistry] Duplicate ipcMain.on registration detected for channel: "${channel}"`)
  }
  registeredOnChannels.add(channel)
  ipcMain.on(channel, listener as (event: IpcMainEvent, ...args: unknown[]) => void)
}

export function getRegisteredIpcCounts(): { handleCount: number; onCount: number; total: number } {
  return {
    handleCount: registeredHandleChannels.size,
    onCount: registeredOnChannels.size,
    total: registeredHandleChannels.size + registeredOnChannels.size,
  }
}

export function hasRegisteredIpcChannel(channel: string): boolean {
  return registeredHandleChannels.has(channel) || registeredOnChannels.has(channel)
}
