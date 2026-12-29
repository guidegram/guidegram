export const ipcContract = {
  invoke<T = unknown>(_channel: string, _payload?: unknown, _extra?: unknown): Promise<T> {
    return Promise.reject(
      new Error('[ipcContract] Direct invocation requires Tauri transport or MobileBridge')
    )
  },
  send(_channel: string, _payload?: unknown): void {},
  on(_channel: string, _callback: (...args: any[]) => void): () => void {
    return () => {}
  },
}
