import React from 'react'
import ReactDOM from 'react-dom/client'
import { App } from './App'
import { ErrorBoundary } from './components/ErrorBoundary'
import './index.css'
import { initTauriTransport } from './platform/transport'
import { initMobileBridge } from './services/mobileBridge'

// Install Tauri v2 Rust transport bridge first (no-op on Android / Web)
initTauriTransport()

// Ensure window.guidegram is robustly defined for Mobile/Capacitor/Web before anything else
initMobileBridge()

// Global window unhandled error listener
window.addEventListener('error', (event) => {
  console.error('[Global Error Listener]', event.error || event.message)
  try {
    window.guidegram?.logError?.(
      `[Window Error] ${event.message}`,
      event.error?.stack || `${event.filename}:${event.lineno}:${event.colno}`
    )
  } catch (_) {}
})

window.addEventListener('unhandledrejection', (event) => {
  console.error('[Global Unhandled Rejection]', event.reason)
  try {
    const reasonStr = event.reason instanceof Error ? event.reason.stack : String(event.reason)
    window.guidegram?.logError?.(
      `[Unhandled Promise Rejection] ${event.reason?.message || event.reason}`,
      reasonStr
    )
  } catch (_) {}
})

import { I18nProvider, useI18n } from './i18n'
import { initFontManager } from './utils/fontManager'
import { DesktopNotificationOverlay } from './components/DesktopNotificationOverlay'
import { FeedModal } from './components/FeedModal'
import { initWasmEngine } from './wasm'

// Initialize Rust/WASM frontend engine non-blockingly (transparent TS fallback until ready)
initWasmEngine().catch((err) => console.warn('[WASM] init failed, using TS fallback:', err))

// Initialize offline/cached font manager
initFontManager().catch((err) => console.warn('[FontManager] init failed:', err))

const urlParams =
  typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null
const isNotificationPopup = urlParams?.get('window') === 'notifications'
const isNewsWindow = urlParams?.get('view') === 'news'
const initialNewsAccountId = urlParams?.get('accountId') || ''

const DetachedNewsWindow: React.FC = () => {
  const { isRTL } = useI18n()
  const [accountId, setAccountId] = React.useState<string>(initialNewsAccountId)

  React.useEffect(() => {
    if (accountId) return
    let mounted = true
    window.guidegram
      ?.getAccounts?.()
      .then((accounts) => {
        if (!mounted || !Array.isArray(accounts) || accounts.length === 0) return
        const connected = accounts.find((a) => a.status === 'connected') || accounts[0]
        if (connected?.id) setAccountId(connected.id)
      })
      .catch(() => {})
    return () => {
      mounted = false
    }
  }, [accountId])

  React.useEffect(() => {
    const unsub = window.guidegram?.on?.('news:set-account', (payload: unknown) => {
      const acc = (payload as { accountId?: string } | null)?.accountId
      if (acc) setAccountId(acc)
    })
    return () => {
      unsub?.()
    }
  }, [])

  return (
    <FeedModal
      isOpen={true}
      standalone={true}
      accountId={accountId}
      isRtl={isRTL}
      onClose={() => {
        window.guidegram?.closeWindow?.().catch(() => window.close())
      }}
    />
  )
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <I18nProvider>
        {isNotificationPopup ? (
          <DesktopNotificationOverlay />
        ) : isNewsWindow ? (
          <DetachedNewsWindow />
        ) : (
          <App />
        )}
      </I18nProvider>
    </ErrorBoundary>
  </React.StrictMode>
)
