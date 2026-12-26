import { TAURI_IPC_CHANNEL_MAP } from './ipcChannelMap.generated'

interface TauriCore {
  invoke: <T = unknown>(cmd: string, args?: Record<string, unknown>) => Promise<T>
}

interface TauriEvent {
  listen: <T = unknown>(
    event: string,
    handler: (event: { payload: T }) => void
  ) => Promise<() => void>
}

interface TauriGlobal {
  core?: TauriCore
  event?: TauriEvent
}

export interface RustHealthInfo {
  shell: string
  version: string
  platform: string
  arch: string
  sidecar_running: boolean
  kv_entries: number
}

function getTauriGlobal(): TauriGlobal | null {
  if (typeof window === 'undefined') return null
  const w = window as unknown as {
    __TAURI__?: TauriGlobal
    __TAURI_INTERNALS__?: TauriCore
  }
  if (w.__TAURI__?.core?.invoke) return w.__TAURI__
  if (w.__TAURI_INTERNALS__?.invoke) {
    return { core: w.__TAURI_INTERNALS__ }
  }
  return null
}

export function isTauriRuntime(): boolean {
  return getTauriGlobal() !== null
}

export function getRuntimeShell(): 'tauri' | 'electron' | 'web' {
  if (isTauriRuntime()) return 'tauri'
  if (typeof window !== 'undefined' && (window as unknown as { guidegram?: unknown }).guidegram) {
    return 'electron'
  }
  return 'web'
}

export async function invokeRust<T = unknown>(
  command: string,
  args: Record<string, unknown> = {}
): Promise<T> {
  const tauri = getTauriGlobal()
  if (!tauri?.core?.invoke) {
    throw new Error(`[TauriTransport] Tauri runtime unavailable for command: ${command}`)
  }
  return tauri.core.invoke<T>(command, args)
}

export const rustCoreApi = {
  health: () => invokeRust<RustHealthInfo>('rust_health'),
  kvGet: (key: string) => invokeRust<string | null>('rust_kv_get', { key }),
  kvSet: (key: string, valueJson: string) =>
    invokeRust<void>('rust_kv_set', { key, valueJson }),
  kvDelete: (key: string) => invokeRust<boolean>('rust_kv_delete', { key }),
  kvList: () => invokeRust<string[]>('rust_kv_list'),
  normalizePersian: (text: string) =>
    invokeRust<string>('rust_normalize_persian', { text }),
}

function createTauriEventSubscription(
  channel: string,
  callback: (...args: unknown[]) => void
): () => void {
  const tauri = getTauriGlobal()
  if (!tauri?.event?.listen) {
    return () => {}
  }

  let disposed = false
  let unlistenFn: (() => void) | null = null

  tauri.event
    .listen<unknown>(channel, (evt) => {
      if (disposed) return
      callback(evt.payload)
    })
    .then((fn) => {
      if (disposed) {
        fn()
      } else {
        unlistenFn = fn
      }
    })
    .catch((err) => {
      console.warn(`[TauriTransport] Failed to listen on "${channel}":`, err)
    })

  return () => {
    disposed = true
    if (unlistenFn) {
      unlistenFn()
      unlistenFn = null
    }
  }
}

/**
 * Installs the Tauri v2 transport proxy on window.guidegram when running inside WebView2/Tauri.
 * Complete no-op inside Electron or Capacitor/Android.
 */
export function initTauriTransport(): boolean {
  if (!isTauriRuntime()) return false
  const win = window as unknown as { guidegram?: Record<string, unknown> }
  if (win.guidegram && (win.guidegram as { __tauriBridge?: boolean }).__tauriBridge) {
    return true
  }

  const nativeDirect: Record<string, (...args: unknown[]) => unknown> = {
    minimizeWindow: () => invokeRust('window_minimize'),
    maximizeWindow: () => invokeRust('window_maximize'),
    closeWindow: () => invokeRust('window_close'),
    isMaximized: () => invokeRust<boolean>('window_is_maximized'),
    copyToClipboard: (text: unknown, options?: unknown) =>
      invokeRust('ipc_invoke', {
        channel: 'system:copy-to-clipboard',
        args: [{ text, ...(typeof options === 'object' && options ? options : {}) }],
      }),
    onHarvestedProxiesUpdated: (callback: unknown) => {
      if (typeof callback !== 'function') return () => {}
      return createTauriEventSubscription('proxy:harvested-updated', callback as (...a: unknown[]) => void)
    },
    on: (channel: unknown, callback: unknown) => {
      if (typeof channel !== 'string' || typeof callback !== 'function') return () => {}
      return createTauriEventSubscription(channel, callback as (...a: unknown[]) => void)
    },
  }

  const target: Record<string, unknown> = {
    __tauriBridge: true,
    runtimeShell: 'tauri',
    rustCore: rustCoreApi,
  }

  const proxy = new Proxy(target, {
    get(obj, prop) {
      if (typeof prop !== 'string') return undefined
      if (prop in obj) return obj[prop]
      if (prop in nativeDirect) return nativeDirect[prop]

      const spec = TAURI_IPC_CHANNEL_MAP[prop]
      if (spec) {
        return (...args: unknown[]) =>
          invokeRust('ipc_invoke', {
            channel: spec.channel,
            args,
          })
      }

      // Direct fallback for dynamic or newly added IPC channels
      return undefined
    },
    has(obj, prop) {
      if (typeof prop !== 'string') return false
      return prop in obj || prop in nativeDirect || prop in TAURI_IPC_CHANNEL_MAP
    },
  })

  win.guidegram = proxy
  return true
}
