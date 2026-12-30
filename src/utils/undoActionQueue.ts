export type UndoActionKind =
  | 'delete_chat'
  | 'delete_message'
  | 'archive'
  | 'unpin'
  | 'ban'

export type UndoActionStatus =
  | 'pending'
  | 'cancelled'
  | 'committing'
  | 'committed'
  | 'failed'

export interface UndoActionInput {
  id?: string
  kind: UndoActionKind
  accountId?: string
  label: string
  detail?: string
  graceMs?: number
  onCommit: () => Promise<void> | void
  onRollback?: () => Promise<void> | void
  onError?: (err: unknown) => void
}

export interface UndoActionEntry {
  id: string
  kind: UndoActionKind
  accountId?: string
  label: string
  detail?: string
  createdAt: number
  expiresAt: number
  graceMs: number
  status: UndoActionStatus
  error?: string
}

export interface UndoActionQueueOptions {
  defaultGraceMs?: number
  now?: () => number
  scheduleTimer?: (cb: () => void, ms: number) => ReturnType<typeof setTimeout>
  cancelTimer?: (handle: ReturnType<typeof setTimeout>) => void
}

interface InternalRecord {
  entry: UndoActionEntry
  onCommit: () => Promise<void> | void
  onRollback?: () => Promise<void> | void
  onError?: (err: unknown) => void
  timer: ReturnType<typeof setTimeout> | null
}

export const DEFAULT_UNDO_GRACE_MS = 5000

export class UndoActionQueue {
  private readonly defaultGraceMs: number
  private readonly now: () => number
  private readonly scheduleTimer: (
    cb: () => void,
    ms: number
  ) => ReturnType<typeof setTimeout>
  private readonly cancelTimer: (handle: ReturnType<typeof setTimeout>) => void
  private readonly records = new Map<string, InternalRecord>()
  private readonly listeners = new Set<(pending: UndoActionEntry[]) => void>()
  private seq = 0

  constructor(options: UndoActionQueueOptions = {}) {
    this.defaultGraceMs =
      typeof options.defaultGraceMs === 'number' && options.defaultGraceMs >= 0
        ? options.defaultGraceMs
        : DEFAULT_UNDO_GRACE_MS
    this.now = options.now ?? (() => Date.now())
    this.scheduleTimer =
      options.scheduleTimer ?? ((cb, ms) => globalThis.setTimeout(cb, ms))
    this.cancelTimer =
      options.cancelTimer ?? ((handle) => globalThis.clearTimeout(handle))
  }

  enqueue(input: UndoActionInput): UndoActionEntry {
    const id = input.id?.trim() || `undo_${++this.seq}_${this.now()}`
    const existing = this.records.get(id)
    if (existing && existing.entry.status === 'pending') {
      if (existing.timer !== null) {
        this.cancelTimer(existing.timer)
        existing.timer = null
      }
      this.records.delete(id)
    }

    const graceMs =
      typeof input.graceMs === 'number' && input.graceMs >= 0
        ? input.graceMs
        : this.defaultGraceMs
    const createdAt = this.now()
    const entry: UndoActionEntry = {
      id,
      kind: input.kind,
      accountId: input.accountId,
      label: input.label,
      detail: input.detail,
      createdAt,
      expiresAt: createdAt + graceMs,
      graceMs,
      status: 'pending',
    }

    const record: InternalRecord = {
      entry,
      onCommit: input.onCommit,
      onRollback: input.onRollback,
      onError: input.onError,
      timer: null,
    }

    if (graceMs === 0) {
      this.records.set(id, record)
      this.notify()
      void this.commitNow(id)
      return { ...record.entry }
    }

    record.timer = this.scheduleTimer(() => {
      void this.commitNow(id)
    }, graceMs)

    this.records.set(id, record)
    this.notify()
    return { ...entry }
  }

  undo(id: string): UndoActionEntry | null {
    const record = this.records.get(id)
    if (!record || record.entry.status !== 'pending') {
      return null
    }

    if (record.timer !== null) {
      this.cancelTimer(record.timer)
      record.timer = null
    }

    record.entry = {
      ...record.entry,
      status: 'cancelled',
    }
    this.records.delete(id)
    this.notify()

    if (record.onRollback) {
      try {
        const res = record.onRollback()
        if (res && typeof (res as Promise<void>).then === 'function') {
          void (res as Promise<void>).catch((err) => {
            record.onError?.(err)
          })
        }
      } catch (err) {
        record.onError?.(err)
      }
    }

    return { ...record.entry }
  }

  undoLatest(): UndoActionEntry | null {
    let latest: UndoActionEntry | null = null
    for (const record of this.records.values()) {
      if (record.entry.status === 'pending') {
        latest = record.entry
      }
    }
    if (!latest) return null
    return this.undo(latest.id)
  }

  async commitNow(id: string): Promise<boolean> {
    const record = this.records.get(id)
    if (!record || record.entry.status !== 'pending') {
      return false
    }

    if (record.timer !== null) {
      this.cancelTimer(record.timer)
      record.timer = null
    }

    record.entry = {
      ...record.entry,
      status: 'committing',
    }
    this.notify()

    try {
      await record.onCommit()
      record.entry = {
        ...record.entry,
        status: 'committed',
      }
      this.records.delete(id)
      this.notify()
      return true
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      record.entry = {
        ...record.entry,
        status: 'failed',
        error: msg,
      }
      this.records.delete(id)
      this.notify()
      record.onError?.(err)
      if (record.onRollback) {
        try {
          await record.onRollback()
        } catch (rbErr) {
          record.onError?.(rbErr)
        }
      }
      return false
    }
  }

  async flushAll(predicate?: (entry: UndoActionEntry) => boolean): Promise<number> {
    const idsToCommit: string[] = []
    for (const record of this.records.values()) {
      if (record.entry.status !== 'pending') continue
      if (predicate && !predicate(record.entry)) continue
      idsToCommit.push(record.entry.id)
    }

    if (idsToCommit.length === 0) return 0

    // Trigger commits immediately in parallel (critical for synchronous beforeunload dispatch)
    const results = await Promise.all(idsToCommit.map((id) => this.commitNow(id)))
    return results.filter(Boolean).length
  }

  async flushAccount(accountId: string): Promise<number> {
    if (!accountId) return 0
    return this.flushAll((entry) => entry.accountId === accountId)
  }

  getPending(): UndoActionEntry[] {
    const pending: UndoActionEntry[] = []
    for (const record of this.records.values()) {
      if (record.entry.status === 'pending') {
        pending.push({ ...record.entry })
      }
    }
    return pending
  }

  getEntry(id: string): UndoActionEntry | undefined {
    const record = this.records.get(id)
    return record ? { ...record.entry } : undefined
  }

  hasPending(): boolean {
    for (const record of this.records.values()) {
      if (record.entry.status === 'pending') return true
    }
    return false
  }

  size(): number {
    let count = 0
    for (const record of this.records.values()) {
      if (record.entry.status === 'pending') count++
    }
    return count
  }

  clear(): void {
    for (const record of this.records.values()) {
      if (record.timer !== null) {
        this.cancelTimer(record.timer)
        record.timer = null
      }
    }
    this.records.clear()
    this.notify()
  }

  subscribe(listener: (pending: UndoActionEntry[]) => void): () => void {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  private notify(): void {
    if (this.listeners.size === 0) return
    const snapshot = this.getPending()
    for (const listener of this.listeners) {
      try {
        listener(snapshot)
      } catch {
        // Ignore subscriber errors to keep queue state deterministic
      }
    }
  }
}

export function createUndoActionQueue(
  options?: UndoActionQueueOptions
): UndoActionQueue {
  return new UndoActionQueue(options)
}

export const undoActionQueue = new UndoActionQueue()
