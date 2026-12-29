import { TAURI_IPC_CHANNEL_MAP, type IpcChannelSpec } from './ipcChannelMap.generated'

interface TauriCore {
  invoke: <T = unknown>(cmd: string, args?: Record<string, unknown>) => Promise<T>
}

interface TauriInternals extends TauriCore {
  transformCallback?: (callback: (data: unknown) => void, once?: boolean) => number
  unregisterCallback?: (id: number) => void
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

interface TauriEventPluginInternals {
  unregisterListener?: (event: string, eventId: number) => void
}

export interface RustHealthInfo {
  shell: string
  version: string
  platform: string
  arch: string
  sidecar_running: boolean
  kv_entries: number
  native_mtproto?: boolean
  sqlite_wal?: boolean
}

export function packTauriArgs(spec: IpcChannelSpec, args: unknown[]): unknown[] {
  if (spec.pack === 'raw') {
    return args
  }

  if (spec.pack === 'first') {
    if (args.length > 0 && args[0] !== undefined) {
      return [args[0]]
    }
    if (spec.defaults && '0' in spec.defaults) {
      return [spec.defaults['0']]
    }
    return []
  }

  if (spec.argKeys || spec.spreadIdx !== undefined) {
    const packed: Record<string, unknown> = {}

    if (spec.argKeys) {
      const argKeys: Array<string | [string, number]> = spec.argKeys
      for (let i = 0; i < argKeys.length; i++) {
        const entry: string | [string, number] = argKeys[i]
        const key: string = Array.isArray(entry) ? entry[0] : entry
        const paramIdx: number = Array.isArray(entry) ? entry[1] : i
        let val = paramIdx < args.length ? args[paramIdx] : undefined
        if (val === undefined && spec.defaults && key in spec.defaults) {
          val = spec.defaults[key]
        }
        if (val !== undefined) {
          packed[key] = val
        }
      }
    }

    if (spec.spreadIdx !== undefined) {
      const spreadArg = spec.spreadIdx < args.length ? args[spec.spreadIdx] : undefined
      if (spreadArg && typeof spreadArg === 'object' && !Array.isArray(spreadArg)) {
        Object.assign(packed, spreadArg as Record<string, unknown>)
      }
    }

    return [packed]
  }

  if (!spec.pack || spec.pack === 'none') {
    return []
  }

  return args
}

interface CachedDropEntry {
  path: string
  baseName: string
  lowerName: string
  size?: number
  cachedAt: number
}

const DROP_PATH_TTL_MS = 15_000
const MAX_CACHED_DROP_PATHS = 64
let recentDropPaths: CachedDropEntry[] = []

function pruneExpiredDropPaths(now: number = Date.now()): void {
  if (recentDropPaths.length === 0) return
  recentDropPaths = recentDropPaths
    .filter((entry) => now - entry.cachedAt <= DROP_PATH_TTL_MS)
    .slice(-MAX_CACHED_DROP_PATHS)
}

function recordDroppedPaths(paths: unknown): void {
  if (!Array.isArray(paths) || paths.length === 0) return
  const now = Date.now()
  pruneExpiredDropPaths(now)

  for (const raw of paths) {
    if (typeof raw !== 'string') continue
    const trimmed = raw.trim()
    if (!trimmed) continue
    const baseName = trimmed.split(/[\\/]/).pop() || ''
    if (!baseName) continue
    const existingIdx = recentDropPaths.findIndex((e) => e.path === trimmed)
    if (existingIdx !== -1) {
      recentDropPaths.splice(existingIdx, 1)
    }
    recentDropPaths.push({
      path: trimmed,
      baseName,
      lowerName: baseName.toLowerCase(),
      cachedAt: now,
    })
  }

  if (recentDropPaths.length > MAX_CACHED_DROP_PATHS) {
    recentDropPaths = recentDropPaths.slice(-MAX_CACHED_DROP_PATHS)
  }
}

function resolveTauriPathForFile(file: File): string | null {
  if (!file || typeof file !== 'object') return null

  const directPath = (file as unknown as { path?: unknown }).path
  if (typeof directPath === 'string' && directPath.trim().length > 0) {
    return directPath
  }

  pruneExpiredDropPaths()
  if (recentDropPaths.length === 0 || !file.name) return null

  const targetName = file.name
  const targetLower = targetName.toLowerCase()
  const hasSize = typeof file.size === 'number' && Number.isFinite(file.size)

  // Search newest drops first; match size if metadata is present on cached entries
  for (let i = recentDropPaths.length - 1; i >= 0; i--) {
    const entry = recentDropPaths[i]
    if (entry.baseName === targetName && (!hasSize || entry.size === undefined || entry.size === file.size)) {
      return entry.path
    }
  }

  for (let i = recentDropPaths.length - 1; i >= 0; i--) {
    const entry = recentDropPaths[i]
    if (entry.lowerName === targetLower && (!hasSize || entry.size === undefined || entry.size === file.size)) {
      return entry.path
    }
  }

  return null
}

function createInternalsEventApi(
  internals: TauriInternals,
  coreInvoke?: TauriCore['invoke']
): TauriEvent | undefined {
  if (typeof internals.transformCallback !== 'function') return undefined
  const invokeFn = coreInvoke || internals.invoke?.bind(internals)
  if (typeof invokeFn !== 'function') return undefined
  const transformCallback = internals.transformCallback.bind(internals)

  return {
    listen: async <T = unknown>(
      event: string,
      handler: (event: { payload: T }) => void
    ): Promise<() => void> => {
      const callbackId = transformCallback((eventData: unknown) => {
        if (eventData && typeof eventData === 'object' && 'payload' in eventData) {
          handler(eventData as { payload: T })
        } else {
          handler({ payload: eventData as T })
        }
      })

      const eventId = await invokeFn<number>('plugin:event|listen', {
        event,
        target: { kind: 'Any' },
        handler: callbackId,
      })

      return () => {
        try {
          const eventInternals = (
            window as unknown as {
              __TAURI_EVENT_PLUGIN_INTERNALS__?: TauriEventPluginInternals
            }
          ).__TAURI_EVENT_PLUGIN_INTERNALS__
          eventInternals?.unregisterListener?.(event, eventId)
        } catch {
          // ignore
        }
        try {
          internals.unregisterCallback?.(callbackId)
        } catch {
          // ignore
        }
        invokeFn('plugin:event|unlisten', { event, eventId }).catch(() => {})
      }
    },
  }
}

function getTauriGlobal(): TauriGlobal | null {
  if (typeof window === 'undefined') return null
  const w = window as unknown as {
    __TAURI__?: TauriGlobal
    __TAURI_INTERNALS__?: TauriInternals
  }
  if (w.__TAURI__?.core?.invoke) {
    if (w.__TAURI__.event?.listen) return w.__TAURI__
    const fallbackEvent = w.__TAURI_INTERNALS__
      ? createInternalsEventApi(w.__TAURI_INTERNALS__, w.__TAURI__.core.invoke.bind(w.__TAURI__.core))
      : undefined
    return fallbackEvent ? { core: w.__TAURI__.core, event: fallbackEvent } : w.__TAURI__
  }
  if (w.__TAURI_INTERNALS__?.invoke) {
    return {
      core: w.__TAURI_INTERNALS__,
      event: createInternalsEventApi(w.__TAURI_INTERNALS__),
    }
  }
  return null
}

export function isTauriRuntime(): boolean {
  return getTauriGlobal() !== null
}

function isWindowsPlatform(): boolean {
  if (typeof navigator === 'undefined') return false
  const uaData = (navigator as { userAgentData?: { platform?: string } }).userAgentData
  if (uaData?.platform) {
    return uaData.platform.toLowerCase().includes('win')
  }
  return /windows/i.test(navigator.userAgent || '')
}

function shouldRewriteCustomMediaUrls(): boolean {
  return isTauriRuntime() && isWindowsPlatform()
}

export function isPlatformMediaUrl(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return false
  return (
    url.startsWith('guidegram-media://') ||
    url.startsWith('telegram-photo://') ||
    url.startsWith('http://guidegram-media.localhost/') ||
    url.startsWith('https://guidegram-media.localhost/') ||
    url.startsWith('http://telegram-photo.localhost/') ||
    url.startsWith('https://telegram-photo.localhost/')
  )
}

export function toPlatformMediaUrl(urlOrPath?: string | null): string {
  if (!urlOrPath || typeof urlOrPath !== 'string') return ''
  const trimmed = urlOrPath.trim()
  if (!trimmed) return ''
  if (trimmed.startsWith('data:') || trimmed.startsWith('blob:')) {
    return trimmed
  }

  let customUrl = trimmed
  if (
    !trimmed.startsWith('guidegram-media://') &&
    !trimmed.startsWith('telegram-photo://') &&
    !trimmed.startsWith('http://') &&
    !trimmed.startsWith('https://')
  ) {
    customUrl = `guidegram-media://local/${encodeURIComponent(trimmed)}`
  }

  if (shouldRewriteCustomMediaUrls()) {
    if (customUrl.startsWith('guidegram-media://')) {
      return `http://guidegram-media.localhost/${customUrl.slice('guidegram-media://'.length)}`
    }
    if (customUrl.startsWith('telegram-photo://')) {
      return `http://telegram-photo.localhost/${customUrl.slice('telegram-photo://'.length)}`
    }
  }

  return customUrl
}

function normalizePlatformMediaInValue<T>(val: T, depth = 0): T {
  if (val === null || val === undefined || depth > MAX_IPC_ARG_DEPTH) return val
  if (typeof val === 'string') {
    if (val.startsWith('guidegram-media://') || val.startsWith('telegram-photo://')) {
      return toPlatformMediaUrl(val) as unknown as T
    }
    return val
  }
  if (typeof val !== 'object') return val

  if (Array.isArray(val)) {
    for (let i = 0; i < val.length; i++) {
      const item = val[i]
      if (typeof item === 'string') {
        if (item.startsWith('guidegram-media://') || item.startsWith('telegram-photo://')) {
          val[i] = toPlatformMediaUrl(item)
        }
      } else if (item && typeof item === 'object') {
        normalizePlatformMediaInValue(item, depth + 1)
      }
    }
    return val
  }

  const record = val as Record<string, unknown>
  for (const key of Object.keys(record)) {
    const child = record[key]
    if (typeof child === 'string') {
      if (child.startsWith('guidegram-media://') || child.startsWith('telegram-photo://')) {
        record[key] = toPlatformMediaUrl(child)
      }
    } else if (child && typeof child === 'object') {
      normalizePlatformMediaInValue(child, depth + 1)
    }
  }
  return val
}

export function getRuntimeShell(): 'tauri' | 'web' {
  if (isTauriRuntime()) return 'tauri'
  return 'web'
}

const MAX_IPC_ARG_DEPTH = 24
const MAX_SAFE_BIGINT = 9007199254740991n
const MIN_SAFE_BIGINT = -9007199254740991n

export function normalizeIpcArg(
  val: unknown,
  seen: WeakSet<object> = new WeakSet<object>(),
  depth = 0
): unknown {
  if (val === null || val === undefined) return val
  if (typeof val === 'bigint') {
    return val >= MIN_SAFE_BIGINT && val <= MAX_SAFE_BIGINT ? Number(val) : String(val)
  }
  if (typeof val === 'function' || typeof val === 'symbol') return undefined
  if (typeof val !== 'object') return val
  if (depth > MAX_IPC_ARG_DEPTH) return undefined

  if (val instanceof ArrayBuffer) {
    return Array.from(new Uint8Array(val))
  }
  if (ArrayBuffer.isView(val)) {
    return Array.from(new Uint8Array(val.buffer, val.byteOffset, val.byteLength))
  }
  if (typeof File !== 'undefined' && val instanceof File) {
    return {
      name: val.name,
      size: val.size,
      type: val.type,
      path: resolveTauriPathForFile(val) || undefined,
    }
  }
  if (val instanceof Date) {
    return val.toISOString()
  }

  const obj = val as object
  if (seen.has(obj)) return undefined
  seen.add(obj)

  try {
    if (Array.isArray(val)) {
      const out: unknown[] = new Array(val.length)
      for (let i = 0; i < val.length; i++) {
        const normalized = normalizeIpcArg(val[i], seen, depth + 1)
        out[i] = normalized === undefined ? null : normalized
      }
      return out
    }

    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      const normalized = normalizeIpcArg(v, seen, depth + 1)
      if (normalized !== undefined) {
        out[k] = normalized
      }
    }
    return out
  } finally {
    seen.delete(obj)
  }
}

export async function invokeRust<T = unknown>(
  command: string,
  args: Record<string, unknown> = {}
): Promise<T> {
  const tauri = getTauriGlobal()
  if (!tauri?.core?.invoke) {
    throw new Error(`[TauriTransport] Tauri runtime unavailable for command: ${command}`)
  }
  const normalizedArgs =
    command === 'ipc_invoke'
      ? (normalizeIpcArg(args) as Record<string, unknown>)
      : args
  const result = await tauri.core.invoke<T>(command, normalizedArgs)
  if (
    (command === 'ipc_invoke' || command === 'bootstrap_state') &&
    shouldRewriteCustomMediaUrls()
  ) {
    return normalizePlatformMediaInValue(result)
  }
  return result
}

export const rustCoreApi = {
  health: () => invokeRust<RustHealthInfo>('rust_health'),
  bootstrapState: <T = unknown>() => invokeRust<T>('bootstrap_state'),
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
      const payload = shouldRewriteCustomMediaUrls()
        ? normalizePlatformMediaInValue(evt.payload)
        : evt.payload
      callback(payload)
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
 * Complete no-op on Android / Web.
 */
export function initTauriTransport(): boolean {
  if (!isTauriRuntime()) return false
  const win = window as unknown as { guidegram?: Record<string, unknown> }
  if (win.guidegram && (win.guidegram as { __tauriBridge?: boolean }).__tauriBridge) {
    return true
  }

  const dispatchTauriDrag = (type: 'enter' | 'drop' | 'leave', payload?: unknown) => {
    const rawPaths =
      payload && typeof payload === 'object' && 'paths' in payload
        ? (payload as { paths?: unknown }).paths
        : undefined
    const paths = Array.isArray(rawPaths)
      ? rawPaths.filter((p): p is string => typeof p === 'string' && p.trim().length > 0)
      : []
    if (paths.length > 0) {
      recordDroppedPaths(paths)
    }
    window.dispatchEvent(
      new CustomEvent('guidegram:tauri-drag', {
        detail: { type, paths },
      })
    )
  }

  createTauriEventSubscription('tauri://drag-enter', (payload) => {
    dispatchTauriDrag('enter', payload)
  })
  createTauriEventSubscription('tauri://drag-drop', (payload) => {
    dispatchTauriDrag('drop', payload)
  })
  createTauriEventSubscription('tauri://drag-leave', (payload) => {
    dispatchTauriDrag('leave', payload)
  })

  const nativeDirect: Record<string, unknown> = {
    minimizeWindow: () => invokeRust('window_minimize'),
    maximizeWindow: () => invokeRust('window_maximize'),
    closeWindow: () => invokeRust('window_close'),
    isMaximized: () => invokeRust<boolean>('window_is_maximized'),
    getPathForFile: (file: unknown) => resolveTauriPathForFile(file as File),
    copyToClipboard: (text: unknown, options?: unknown) =>
      invokeRust('ipc_invoke', {
        channel: 'system:copy-to-clipboard',
        args: [{ text, ...(typeof options === 'object' && options ? options : {}) }],
      }),
    forwardMessages: (
      accountId: unknown,
      toChatId: unknown,
      fromChatId: unknown,
      messageIds: unknown,
      options: unknown
    ) =>
      invokeRust('ipc_invoke', {
        channel: 'telegram:forward-messages',
        args: [
          {
            accountId,
            toChatId: Array.isArray(toChatId) ? toChatId[0] : toChatId,
            toChatIds: Array.isArray(toChatId) ? toChatId : [toChatId],
            fromChatId,
            messageIds,
            options,
          },
        ],
      }),
    passcode: {
      getStatus: () =>
        invokeRust('ipc_invoke', {
          channel: 'passcode:get-status',
          args: [],
        }),
      setPasscode: (newPasscode: unknown, currentPasscode?: unknown) =>
        invokeRust('ipc_invoke', {
          channel: 'passcode:set',
          args: [
            currentPasscode !== undefined
              ? { newPasscode, currentPasscode }
              : { newPasscode },
          ],
        }),
      removePasscode: (currentPasscode: unknown) =>
        invokeRust('ipc_invoke', {
          channel: 'passcode:remove',
          args: [{ currentPasscode }],
        }),
      unlock: (passcode: unknown) =>
        invokeRust('ipc_invoke', {
          channel: 'passcode:unlock',
          args: [{ passcode }],
        }),
      lock: () =>
        invokeRust('ipc_invoke', {
          channel: 'passcode:lock',
          args: [],
        }),
      setAutoLockMinutes: (minutes: unknown) =>
        invokeRust('ipc_invoke', {
          channel: 'passcode:set-autolock-minutes',
          args: [{ minutes }],
        }),
    },
    privacy: {
      setContentProtection: (reason: unknown, enable: unknown) =>
        invokeRust('ipc_invoke', {
          channel: 'privacy:set-content-protection',
          args: [{ reason, enable }],
        }),
      getContentProtectionStatus: () =>
        invokeRust('ipc_invoke', {
          channel: 'privacy:get-content-protection-status',
          args: [],
        }),
    },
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
            args: packTauriArgs(spec, args),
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
