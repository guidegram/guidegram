import React, { useState, useEffect } from 'react'
import { useModalStack } from '../utils/modalStack'
import {
  X,
  Shield,
  Database,
  Palette,
  KeyRound,
  Activity,
  Download,
  RefreshCw,
  Trash2,
  Fingerprint,
  Mic,
  EyeOff,
  Lock,
  Terminal,
} from 'lucide-react'

interface SystemToolsModalProps {
  isOpen: boolean
  accountId: string
  onClose: () => void
  isRtl?: boolean
}

export const SystemToolsModal: React.FC<SystemToolsModalProps> = ({
  isOpen,
  accountId,
  onClose,
  isRtl = true,
}) => {
  const [tab, setTab] = useState<'ops' | 'passport' | 'takeout' | 'themes' | 'crypto'>('ops')
  const [output, setOutput] = useState<any>(null)
  const [offlineStats, setOfflineStats] = useState<any>(null)
  const [deadLetters, setDeadLetters] = useState<any[]>([])
  const [crashReports, setCrashReports] = useState<any[]>([])
  const [themeTitle, setThemeTitle] = useState('Guidegram Custom')
  const [themeSlug, setThemeSlug] = useState('guidegram-custom')
  const [takeoutId, setTakeoutId] = useState<string>('')
  const [rpcMethod, setRpcMethod] = useState('help.getNearestDc')
  const [rpcParams, setRpcParams] = useState('{}')
  const [busy, setBusy] = useState(false)

  const api = (window as any).guidegram

  const refreshOps = async () => {
    if (!api) return
    setBusy(true)
    try {
      const [stats, dl, cr] = await Promise.all([
        api.getOfflineStats?.(),
        api.getDeadLetters?.(),
        api.getCrashReports?.(),
      ])
      setOfflineStats(stats || null)
      setDeadLetters(Array.isArray(dl) ? dl : [])
      setCrashReports(Array.isArray(cr) ? cr : [])
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    if (isOpen && tab === 'ops') {
      void refreshOps()
    }
  }, [isOpen, tab])

  if (!isOpen) return null

  const runAction = async (fn: () => Promise<any>) => {
    setBusy(true)
    try {
      const res = await fn()
      setOutput(res ?? { ok: true })
    } catch (err: any) {
      setOutput({ error: err?.message || String(err) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-[130] flex items-center justify-center bg-black/65 backdrop-blur-sm p-4" dir={isRtl ? 'rtl' : 'ltr'} onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="w-full max-w-4xl max-h-[88vh] flex flex-col rounded-2xl bg-[#111822] border border-white/10 shadow-2xl overflow-hidden text-gray-100">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <Activity className="w-5 h-5 text-cyan-400" />
            <h2 className="text-sm font-semibold">
              {isRtl ? 'ابزارهای سیستم، پاسپورت، بکاپ ابری و کریپتو' : 'System Diagnostics, Passport, Takeout & Crypto'}
            </h2>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/10 text-gray-400 hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-1.5 px-5 py-2.5 border-b border-white/10 bg-black/20 overflow-x-auto text-xs">
          {[
            { id: 'ops', label: isRtl ? 'صف آفلاین و کرش‌ها' : 'Queue & Crashes', icon: Database },
            { id: 'passport', label: isRtl ? 'پاسپورت تلگرام' : 'Passport', icon: Shield },
            { id: 'takeout', label: isRtl ? 'بکاپ ابری و Passkey' : 'Takeout & Passkey', icon: KeyRound },
            { id: 'themes', label: isRtl ? 'تم ابری، استوری و صدا' : 'Themes, Stories & Audio', icon: Palette },
            { id: 'crypto', label: isRtl ? 'سکرت‌چت، سیم و RPC' : 'Secret Chat, SIM & RPC', icon: Lock },
          ].map((t) => {
            const Icon = t.icon
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id as any)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium whitespace-nowrap cursor-pointer ${
                  tab === t.id ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30' : 'text-gray-400 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            )
          })}
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
          {tab === 'ops' && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-2">
                <button onClick={() => void refreshOps()} className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 flex items-center gap-1 cursor-pointer">
                  <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} /> Refresh
                </button>
                <button onClick={() => void runAction(() => api.purgeDeadLetters?.())} className="px-3 py-1.5 rounded-lg bg-rose-500/20 text-rose-300 cursor-pointer">
                  Purge Dead Letters ({deadLetters.length})
                </button>
                <button onClick={() => void runAction(() => api.purgeCrashReports?.())} className="px-3 py-1.5 rounded-lg bg-rose-500/20 text-rose-300 cursor-pointer">
                  Purge Crashes ({crashReports.length})
                </button>
                <button onClick={() => void runAction(() => api.forceMemoryCleanup?.())} className="px-3 py-1.5 rounded-lg bg-cyan-500/20 text-cyan-300 cursor-pointer">
                  Force Memory Cleanup
                </button>
                <button onClick={() => void runAction(() => api.enforceMediaQuota?.())} className="px-3 py-1.5 rounded-lg bg-amber-500/20 text-amber-300 cursor-pointer">
                  Enforce Media Quota
                </button>
                <button onClick={() => void runAction(() => api.pruneActivityData?.(accountId, 30))} className="px-3 py-1.5 rounded-lg bg-white/10 cursor-pointer">
                  Prune Activity (30d)
                </button>
                <button onClick={() => void runAction(() => api.getAccountVaultTelemetry?.(accountId))} className="px-3 py-1.5 rounded-lg bg-white/10 cursor-pointer">
                  Vault Telemetry
                </button>
                <button onClick={() => void runAction(() => api.resetIpcRedactionTelemetry?.())} className="px-3 py-1.5 rounded-lg bg-white/10 cursor-pointer">
                  Reset Redaction Telemetry
                </button>
                <button onClick={() => void runAction(() => api.simulatePowerSuspend?.())} className="px-3 py-1.5 rounded-lg bg-white/10 cursor-pointer">
                  Sim Power Suspend
                </button>
                <button onClick={() => void runAction(() => api.simulatePowerResume?.())} className="px-3 py-1.5 rounded-lg bg-white/10 cursor-pointer">
                  Sim Power Resume
                </button>
              </div>
              {offlineStats && (
                <div className="p-3 rounded-xl bg-black/30 border border-white/10 font-mono text-[11px]">
                  Offline Stats: {JSON.stringify(offlineStats)}
                </div>
              )}
              {deadLetters.length > 0 && (
                <div className="space-y-1.5">
                  {deadLetters.map((d: any, i: number) => (
                    <div key={d.id || i} className="flex items-center justify-between p-2.5 rounded-xl bg-black/30 border border-white/10">
                      <span className="truncate">{d.method || d.id || JSON.stringify(d)}</span>
                      <button onClick={() => void runAction(() => api.retryDeadLetter?.(d.id))} className="px-2.5 py-1 rounded bg-emerald-500/20 text-emerald-300 cursor-pointer">
                        Retry
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'passport' && (
            <div className="flex flex-wrap gap-2">
              <button onClick={() => void runAction(() => api.getAllSecureValues?.(accountId))} className="px-3 py-1.5 rounded-lg bg-cyan-500/20 text-cyan-300 cursor-pointer">
                Get All Secure Values
              </button>
              <button onClick={() => void runAction(() => api.getSecureValue?.(accountId, [{ _: 'secureValueTypePersonalDetails' }]))} className="px-3 py-1.5 rounded-lg bg-white/10 cursor-pointer">
                Get Personal Details
              </button>
              <button onClick={() => void runAction(() => api.helpGetPassportConfigRaw?.(accountId, 0))} className="px-3 py-1.5 rounded-lg bg-white/10 cursor-pointer">
                Passport Config
              </button>
              <button onClick={() => void runAction(() => api.getAuthorizationForm?.(accountId, 0, '', ''))} className="px-3 py-1.5 rounded-lg bg-white/10 cursor-pointer">
                Get Auth Form
              </button>
              <button onClick={() => void runAction(() => api.saveSecureValue?.(accountId, { type: { _: 'secureValueTypePersonalDetails' } }))} className="px-3 py-1.5 rounded-lg bg-emerald-500/20 text-emerald-300 cursor-pointer">
                Save Secure Value
              </button>
              <button onClick={() => void runAction(() => api.setSecureValueErrors?.(accountId, 'self', []))} className="px-3 py-1.5 rounded-lg bg-amber-500/20 text-amber-300 cursor-pointer">
                Clear Secure Value Errors
              </button>
              <button onClick={() => void runAction(() => api.deleteSecureValue?.(accountId, [{ _: 'secureValueTypePersonalDetails' }]))} className="px-3 py-1.5 rounded-lg bg-rose-500/20 text-rose-300 flex items-center gap-1 cursor-pointer">
                <Trash2 className="w-3.5 h-3.5" /> Delete Secure Value
              </button>
            </div>
          )}

          {tab === 'takeout' && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => void runAction(async () => {
                    const res = await api.initTakeoutSession?.(accountId, { contacts: true, messageUsers: true, messageChats: true })
                    if (res?.id) setTakeoutId(String(res.id))
                    return res
                  })}
                  className="px-3 py-1.5 rounded-lg bg-emerald-500/20 text-emerald-300 flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> Init Takeout Session
                </button>
                <button
                  onClick={() => void runAction(() => api.finishTakeoutSession?.(accountId, Number(takeoutId || 0), true))}
                  className="px-3 py-1.5 rounded-lg bg-white/10 cursor-pointer"
                >
                  Finish Takeout Session
                </button>
                <button
                  onClick={() => void runAction(async () => {
                    return await api.registerPasskey?.(accountId, { credential: null })
                  })}
                  className="px-3 py-1.5 rounded-lg bg-cyan-500/20 text-cyan-300 flex items-center gap-1 cursor-pointer"
                >
                  <Fingerprint className="w-3.5 h-3.5" /> Register Passkey
                </button>
                <button
                  onClick={() => void runAction(() => api.invalidateSignInCodes?.(accountId, []))}
                  className="px-3 py-1.5 rounded-lg bg-rose-500/20 text-rose-300 cursor-pointer"
                >
                  Invalidate Sign-In Codes
                </button>
                <button
                  onClick={() => void runAction(() => api.purgeSingleAuditMessage?.(accountId, 'self', 0))}
                  className="px-3 py-1.5 rounded-lg bg-white/10 cursor-pointer"
                >
                  Purge Audit Message
                </button>
              </div>
            </div>
          )}

          {tab === 'themes' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <input value={themeSlug} onChange={(e) => setThemeSlug(e.target.value)} placeholder="Theme slug" className="px-3 py-1.5 rounded-lg bg-black/30 border border-white/10" />
                <input value={themeTitle} onChange={(e) => setThemeTitle(e.target.value)} placeholder="Theme title" className="px-3 py-1.5 rounded-lg bg-black/30 border border-white/10" />
              </div>
              <div className="flex flex-wrap gap-2">
                <button onClick={() => void runAction(() => api.createTheme?.(accountId, themeSlug, themeTitle))} className="px-3 py-1.5 rounded-lg bg-emerald-500/20 text-emerald-300 cursor-pointer">
                  Create Cloud Theme
                </button>
                <button onClick={() => void runAction(() => api.updateTheme?.(accountId, { slug: themeSlug, title: themeTitle }))} className="px-3 py-1.5 rounded-lg bg-white/10 cursor-pointer">
                  Update Cloud Theme
                </button>
                <button onClick={() => void runAction(() => api.uploadTheme?.(accountId, { file: null }))} className="px-3 py-1.5 rounded-lg bg-white/10 cursor-pointer">
                  Upload Theme
                </button>
                <button onClick={() => void runAction(() => api.aicomposeGetToneRaw?.(accountId, {}))} className="px-3 py-1.5 rounded-lg bg-cyan-500/20 text-cyan-300 cursor-pointer">
                  Get AI Tone
                </button>
                <button onClick={() => void runAction(() => api.aicomposeUpdateToneRaw?.(accountId, { title: themeTitle }))} className="px-3 py-1.5 rounded-lg bg-cyan-500/20 text-cyan-300 cursor-pointer">
                  Update AI Tone
                </button>
                <button onClick={() => void runAction(() => api.activateStoryStealthMode?.(accountId, true, true))} className="px-3 py-1.5 rounded-lg bg-purple-500/20 text-purple-300 flex items-center gap-1 cursor-pointer">
                  <EyeOff className="w-3.5 h-3.5" /> Story Stealth Mode
                </button>
                <button onClick={() => void runAction(() => api.setStoriesPrivacy?.(accountId, [{ _: 'inputPrivacyValueAllowAll' }]))} className="px-3 py-1.5 rounded-lg bg-white/10 cursor-pointer">
                  Set Stories Privacy
                </button>
                <button onClick={() => void runAction(() => api.toggleSponsoredMessages?.(accountId, false))} className="px-3 py-1.5 rounded-lg bg-white/10 cursor-pointer">
                  Toggle Sponsored
                </button>
                <button onClick={() => void runAction(() => api.clickSponsoredMessage?.(accountId, 'self', new Uint8Array()))} className="px-3 py-1.5 rounded-lg bg-white/10 cursor-pointer">
                  Click Sponsored
                </button>
                <button onClick={() => void runAction(() => api.messagesTranscribeAudioFileRaw?.(accountId, null))} className="px-3 py-1.5 rounded-lg bg-amber-500/20 text-amber-300 flex items-center gap-1 cursor-pointer">
                  <Mic className="w-3.5 h-3.5" /> Transcribe Audio File
                </button>
              </div>
            </div>
          )}

          {tab === 'crypto' && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-2">
                <button onClick={() => void runAction(() => api.generateSecretChatDh?.(accountId))} className="px-3 py-1.5 rounded-lg bg-emerald-500/20 text-emerald-300 cursor-pointer">
                  Generate Secret Chat DH
                </button>
                <button onClick={() => void runAction(() => api.computeSecretChatAuth?.(accountId, {}))} className="px-3 py-1.5 rounded-lg bg-white/10 cursor-pointer">
                  Compute Secret Auth
                </button>
                <button onClick={() => void runAction(() => api.acceptEncryption?.(accountId, 0, new Uint8Array(), 0))} className="px-3 py-1.5 rounded-lg bg-white/10 cursor-pointer">
                  Accept Encryption
                </button>
                <button onClick={() => void runAction(() => api.registerEphemeralMedia?.(accountId, 'self', 0, 10))} className="px-3 py-1.5 rounded-lg bg-amber-500/20 text-amber-300 cursor-pointer">
                  Register Ephemeral Media
                </button>
                <button onClick={() => void runAction(() => api.markEphemeralPlayed?.(accountId, 'self', 0))} className="px-3 py-1.5 rounded-lg bg-amber-500/20 text-amber-300 cursor-pointer">
                  Mark Ephemeral Played
                </button>
                <button onClick={() => void runAction(() => api.accountReportSimStateRaw?.(accountId, { simPresent: true }))} className="px-3 py-1.5 rounded-lg bg-cyan-500/20 text-cyan-300 cursor-pointer">
                  Report SIM State
                </button>
                <button onClick={() => void runAction(() => api.accountReportSimBindDiagnosticsRaw?.(accountId, []))} className="px-3 py-1.5 rounded-lg bg-cyan-500/20 text-cyan-300 cursor-pointer">
                  Report SIM Diagnostics
                </button>
              </div>
              <div className="p-3 rounded-xl bg-black/30 border border-white/10 space-y-2">
                <div className="flex items-center gap-1.5 text-cyan-300 font-medium">
                  <Terminal className="w-3.5 h-3.5" /> Universal MTProto RPC Console
                </div>
                <div className="flex gap-2">
                  <input value={rpcMethod} onChange={(e) => setRpcMethod(e.target.value)} className="flex-1 px-2.5 py-1.5 rounded-lg bg-black/40 border border-white/10 font-mono" />
                  <input value={rpcParams} onChange={(e) => setRpcParams(e.target.value)} className="flex-1 px-2.5 py-1.5 rounded-lg bg-black/40 border border-white/10 font-mono" />
                  <button
                    onClick={() => void runAction(() => api.invokeMtprotoRpc?.(accountId, rpcMethod, JSON.parse(rpcParams || '{}')))}
                    className="px-3 py-1.5 rounded-lg bg-cyan-500 text-black font-semibold cursor-pointer"
                  >
                    Invoke
                  </button>
                </div>
              </div>
            </div>
          )}

          {output && (
            <pre className="p-3 rounded-xl bg-black/50 border border-white/10 text-[11px] text-emerald-300 overflow-x-auto max-h-56">
              {JSON.stringify(output, null, 2)}
            </pre>
          )}
        </div>
      </div>
    </div>
  )
}
