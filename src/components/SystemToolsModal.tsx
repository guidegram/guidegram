import React, { useState, useEffect, useCallback } from 'react'
import { useModalStack } from '../utils/modalStack'
import type { DialogItem } from '../types/telegram'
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
  Calendar,
} from 'lucide-react'

interface SystemToolsModalProps {
  isOpen: boolean
  accountId: string
  onClose: () => void
  isRtl?: boolean
}

interface PasskeySummaryItem {
  id: string
  name: string
  date?: number
  lastUsageDate?: number
}

function isWebAuthnSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    typeof navigator.credentials !== 'undefined' &&
    typeof navigator.credentials.create === 'function' &&
    typeof window.PublicKeyCredential !== 'undefined'
  )
}

function base64UrlToArrayBuffer(input: string): ArrayBuffer {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/')
  const padLen = (4 - (normalized.length % 4)) % 4
  const padded = normalized + '='.repeat(padLen)
  const binary = atob(padded)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i)
  }
  return bytes.buffer
}

function bufferToBase64Url(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf)
  let binary = ''
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i])
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

function bufferToBase64(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf)
  let binary = ''
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i])
  }
  return btoa(binary)
}

function buildPublicKeyCreationOptions(rawOptions: any): PublicKeyCredentialCreationOptions {
  let payload = rawOptions
  if (typeof payload?.options?.data === 'string') {
    payload = JSON.parse(payload.options.data)
  } else if (typeof payload?.options === 'string') {
    payload = JSON.parse(payload.options)
  } else if (payload?.options && typeof payload.options === 'object') {
    payload = payload.options
  } else if (typeof payload?.data === 'string') {
    payload = JSON.parse(payload.data)
  }

  const pk = payload?.publicKey ?? payload
  if (!pk || typeof pk !== 'object' || !pk.challenge || !pk.user) {
    throw new Error('Invalid passkey registration options returned by Telegram.')
  }

  const challengeBuf =
    typeof pk.challenge === 'string'
      ? base64UrlToArrayBuffer(pk.challenge)
      : pk.challenge instanceof ArrayBuffer
      ? pk.challenge
      : new Uint8Array(pk.challenge).buffer

  const userIdBuf =
    typeof pk.user.id === 'string'
      ? base64UrlToArrayBuffer(pk.user.id)
      : pk.user.id instanceof ArrayBuffer
      ? pk.user.id
      : new Uint8Array(pk.user.id).buffer

  const excludeCredentials = Array.isArray(pk.excludeCredentials)
    ? pk.excludeCredentials
        .filter((item: any) => item && item.id)
        .map((item: any) => ({
          ...item,
          type: item.type || 'public-key',
          id:
            typeof item.id === 'string'
              ? base64UrlToArrayBuffer(item.id)
              : item.id instanceof ArrayBuffer
              ? item.id
              : new Uint8Array(item.id).buffer,
        }))
    : undefined

  return {
    ...pk,
    challenge: challengeBuf,
    user: {
      ...pk.user,
      id: userIdBuf,
    },
    ...(excludeCredentials ? { excludeCredentials } : {}),
  } as PublicKeyCredentialCreationOptions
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
  const [takeoutFromDate, setTakeoutFromDate] = useState<string>('')
  const [takeoutToDate, setTakeoutToDate] = useState<string>('')
  const [takeoutScopes, setTakeoutScopes] = useState({
    contacts: true,
    messageUsers: true,
    messageChats: true,
    messageMegagroups: true,
    messageChannels: false,
    files: false,
  })
  const [takeoutDialogs, setTakeoutDialogs] = useState<DialogItem[]>([])
  const [selectedDialogIds, setSelectedDialogIds] = useState<string[]>([])
  const [passkeys, setPasskeys] = useState<PasskeySummaryItem[]>([])
  const [passkeysLoading, setPasskeysLoading] = useState(false)
  const [rpcMethod, setRpcMethod] = useState('help.getNearestDc')
  const [rpcParams, setRpcParams] = useState('{}')
  const [busy, setBusy] = useState(false)

  useModalStack(isOpen, onClose)

  const api = typeof window !== 'undefined' ? (window as any).guidegram : undefined

  const refreshOps = useCallback(async () => {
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
  }, [api])

  const refreshTakeoutAndPasskeys = useCallback(async () => {
    if (!api || !accountId) return
    setPasskeysLoading(true)
    try {
      const [pkRes, dlgRes] = await Promise.all([
        api.getPasskeys?.(accountId).catch(() => null),
        api.getCachedDialogs?.(accountId, 100).catch(() => []),
      ])
      const rawPks = Array.isArray(pkRes?.passkeys)
        ? pkRes.passkeys
        : Array.isArray(pkRes)
        ? pkRes
        : []
      setPasskeys(
        rawPks
          .filter((pk: any) => pk && typeof pk.id === 'string' && pk.id.length > 0)
          .map((pk: any) => ({
            id: String(pk.id),
            name: String(pk.name || 'Passkey'),
            date: typeof pk.date === 'number' ? pk.date : undefined,
            lastUsageDate:
              typeof pk.lastUsageDate === 'number'
                ? pk.lastUsageDate
                : typeof pk.last_usage_date === 'number'
                ? pk.last_usage_date
                : undefined,
          }))
      )
      if (Array.isArray(dlgRes)) {
        setTakeoutDialogs(dlgRes)
      }
    } finally {
      setPasskeysLoading(false)
    }
  }, [accountId, api])

  useEffect(() => {
    if (!isOpen) return
    if (tab === 'ops') {
      void refreshOps()
    } else if (tab === 'takeout') {
      void refreshTakeoutAndPasskeys()
    }
  }, [isOpen, tab, refreshOps, refreshTakeoutAndPasskeys])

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

  const handleRegisterWebAuthnPasskey = async () => {
    if (!accountId || !api) return
    if (!isWebAuthnSupported()) {
      setOutput({
        error: isRtl
          ? 'WebAuthn در این محیط در دسترس نیست.'
          : 'WebAuthn is not supported in this environment.',
      })
      return
    }
    await runAction(async () => {
      const initRes = await api.initPasskeyRegistration?.(accountId)
      if (!initRes) {
        throw new Error('Passkey registration initialization returned empty response.')
      }
      const publicKey = buildPublicKeyCreationOptions(initRes)
      const cred = (await navigator.credentials.create({
        publicKey,
      })) as PublicKeyCredential | null
      if (!cred) {
        throw new Error('Passkey creation was cancelled.')
      }
      const attestation = cred.response as AuthenticatorAttestationResponse
      if (!attestation || !attestation.clientDataJSON || !attestation.attestationObject) {
        throw new Error('Browser did not return a valid WebAuthn attestation payload.')
      }
      const clientDataJson = new TextDecoder().decode(attestation.clientDataJSON)
      const credentialPayload = {
        _: 'inputPasskeyCredentialPublicKey',
        id: cred.id,
        rawId: bufferToBase64Url(cred.rawId),
        response: {
          _: 'inputPasskeyResponseRegister',
          clientData: {
            _: 'dataJSON',
            data: clientDataJson,
          },
          attestationData: `b64:${bufferToBase64(attestation.attestationObject)}`,
        },
      }
      const registered = await api.registerPasskey?.(accountId, credentialPayload)
      await refreshTakeoutAndPasskeys()
      return registered
    })
  }

  const handleInitTakeoutAndDateExport = async () => {
    if (!accountId || !api) return
    await runAction(async () => {
      const fromDate = takeoutFromDate
        ? Math.floor(new Date(takeoutFromDate).getTime() / 1000)
        : undefined
      const toDate = takeoutToDate
        ? Math.floor(new Date(`${takeoutToDate}T23:59:59`).getTime() / 1000)
        : undefined

      const sessionRes = await api.initTakeoutSession?.(accountId, {
        contacts: takeoutScopes.contacts,
        messageUsers: takeoutScopes.messageUsers,
        messageChats: takeoutScopes.messageChats,
        messageMegagroups: takeoutScopes.messageMegagroups,
        messageChannels: takeoutScopes.messageChannels,
        files: takeoutScopes.files,
      })
      if (sessionRes?.id) {
        setTakeoutId(String(sessionRes.id))
      }

      const targetDialogs =
        selectedDialogIds.length > 0
          ? selectedDialogIds
          : takeoutDialogs
              .filter((d) => {
                if (d.isUser && takeoutScopes.messageUsers) return true
                if (d.isGroup && (takeoutScopes.messageChats || takeoutScopes.messageMegagroups)) {
                  return true
                }
                if (d.isChannel && takeoutScopes.messageChannels) return true
                return false
              })
              .slice(0, 10)
              .map((d) => d.id)

      const dialogExports: Array<{ chatId: string; totalMessages: number }> = []
      if ((fromDate || toDate || selectedDialogIds.length > 0) && api.exportChatHistory) {
        for (const cid of targetDialogs) {
          const expRes = await api.exportChatHistory(
            accountId,
            cid,
            {
              format: 'json',
              limit: 1000,
              fromDate,
              toDate,
              includeMedia: takeoutScopes.files,
            },
            false
          )
          dialogExports.push({
            chatId: cid,
            totalMessages: Number(expRes?.totalMessages || 0),
          })
        }
      }

      return {
        takeoutSession: sessionRes,
        dateFilter: { fromDate: fromDate ?? null, toDate: toDate ?? null },
        selectedDialogCount: targetDialogs.length,
        dialogExports,
      }
    })
  }

  return (
    <div
      className="fixed inset-0 z-[130] flex items-center justify-center bg-black/65 backdrop-blur-sm p-4"
      dir={isRtl ? 'rtl' : 'ltr'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="w-full max-w-4xl max-h-[88vh] flex flex-col rounded-2xl bg-[#111822] border border-white/10 shadow-2xl overflow-hidden text-gray-100">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <Activity className="w-5 h-5 text-cyan-400" />
            <h2 className="text-sm font-semibold">
              {isRtl
                ? 'ابزارهای سیستم، پاسپورت، بکاپ ابری و کریپتو'
                : 'System Diagnostics, Passport, Takeout & Crypto'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/10 text-gray-400 hover:text-white cursor-pointer"
          >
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
                type="button"
                onClick={() => setTab(t.id as any)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium whitespace-nowrap cursor-pointer ${
                  tab === t.id
                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                    : 'text-gray-400 hover:text-white'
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
                <button
                  type="button"
                  onClick={() => void refreshOps()}
                  className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} /> Refresh
                </button>
                <button
                  type="button"
                  onClick={() => void runAction(() => api.purgeDeadLetters?.())}
                  className="px-3 py-1.5 rounded-lg bg-rose-500/20 text-rose-300 cursor-pointer"
                >
                  Purge Dead Letters ({deadLetters.length})
                </button>
                <button
                  type="button"
                  onClick={() => void runAction(() => api.purgeCrashReports?.())}
                  className="px-3 py-1.5 rounded-lg bg-rose-500/20 text-rose-300 cursor-pointer"
                >
                  Purge Crashes ({crashReports.length})
                </button>
                <button
                  type="button"
                  onClick={() => void runAction(() => api.forceMemoryCleanup?.())}
                  className="px-3 py-1.5 rounded-lg bg-cyan-500/20 text-cyan-300 cursor-pointer"
                >
                  Force Memory Cleanup
                </button>
                <button
                  type="button"
                  onClick={() => void runAction(() => api.enforceMediaQuota?.())}
                  className="px-3 py-1.5 rounded-lg bg-amber-500/20 text-amber-300 cursor-pointer"
                >
                  Enforce Media Quota
                </button>
                <button
                  type="button"
                  onClick={() => void runAction(() => api.pruneActivityData?.(accountId, 30))}
                  className="px-3 py-1.5 rounded-lg bg-white/10 cursor-pointer"
                >
                  Prune Activity (30d)
                </button>
                <button
                  type="button"
                  onClick={() => void runAction(() => api.getAccountVaultTelemetry?.(accountId))}
                  className="px-3 py-1.5 rounded-lg bg-white/10 cursor-pointer"
                >
                  Vault Telemetry
                </button>
                <button
                  type="button"
                  onClick={() => void runAction(() => api.resetIpcRedactionTelemetry?.())}
                  className="px-3 py-1.5 rounded-lg bg-white/10 cursor-pointer"
                >
                  Reset Redaction Telemetry
                </button>
                <button
                  type="button"
                  onClick={() => void runAction(() => api.simulatePowerSuspend?.())}
                  className="px-3 py-1.5 rounded-lg bg-white/10 cursor-pointer"
                >
                  Sim Power Suspend
                </button>
                <button
                  type="button"
                  onClick={() => void runAction(() => api.simulatePowerResume?.())}
                  className="px-3 py-1.5 rounded-lg bg-white/10 cursor-pointer"
                >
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
                    <div
                      key={d.id || i}
                      className="flex items-center justify-between p-2.5 rounded-xl bg-black/30 border border-white/10"
                    >
                      <span className="truncate">{d.method || d.id || JSON.stringify(d)}</span>
                      <button
                        type="button"
                        onClick={() => void runAction(() => api.retryDeadLetter?.(d.id))}
                        className="px-2.5 py-1 rounded bg-emerald-500/20 text-emerald-300 cursor-pointer"
                      >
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
              <button
                type="button"
                onClick={() => void runAction(() => api.getAllSecureValues?.(accountId))}
                className="px-3 py-1.5 rounded-lg bg-cyan-500/20 text-cyan-300 cursor-pointer"
              >
                Get All Secure Values
              </button>
              <button
                type="button"
                onClick={() =>
                  void runAction(() =>
                    api.getSecureValue?.(accountId, [{ _: 'secureValueTypePersonalDetails' }])
                  )
                }
                className="px-3 py-1.5 rounded-lg bg-white/10 cursor-pointer"
              >
                Get Personal Details
              </button>
              <button
                type="button"
                onClick={() => void runAction(() => api.helpGetPassportConfigRaw?.(accountId, 0))}
                className="px-3 py-1.5 rounded-lg bg-white/10 cursor-pointer"
              >
                Passport Config
              </button>
              <button
                type="button"
                onClick={() => void runAction(() => api.getAuthorizationForm?.(accountId, 0, '', ''))}
                className="px-3 py-1.5 rounded-lg bg-white/10 cursor-pointer"
              >
                Get Auth Form
              </button>
              <button
                type="button"
                onClick={() =>
                  void runAction(() =>
                    api.saveSecureValue?.(accountId, {
                      type: { _: 'secureValueTypePersonalDetails' },
                    })
                  )
                }
                className="px-3 py-1.5 rounded-lg bg-emerald-500/20 text-emerald-300 cursor-pointer"
              >
                Save Secure Value
              </button>
              <button
                type="button"
                onClick={() => void runAction(() => api.setSecureValueErrors?.(accountId, 'self', []))}
                className="px-3 py-1.5 rounded-lg bg-amber-500/20 text-amber-300 cursor-pointer"
              >
                Clear Secure Value Errors
              </button>
              <button
                type="button"
                onClick={() =>
                  void runAction(() =>
                    api.deleteSecureValue?.(accountId, [{ _: 'secureValueTypePersonalDetails' }])
                  )
                }
                className="px-3 py-1.5 rounded-lg bg-rose-500/20 text-rose-300 flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" /> Delete Secure Value
              </button>
            </div>
          )}

          {tab === 'takeout' && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-xl bg-black/30 border border-white/10 space-y-3">
                <div className="flex items-center gap-2 text-emerald-300 font-semibold">
                  <Calendar className="w-4 h-4" />
                  <span>
                    {isRtl
                      ? 'بازه زمانی و فیلتر گفتگوهای خروجی اکانت (Takeout)'
                      : 'Takeout Date-Range & Dialog Filters'}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-[11px] text-gray-400 block mb-1">
                      {isRtl ? 'از تاریخ' : 'From Date'}
                    </label>
                    <input
                      type="date"
                      value={takeoutFromDate}
                      onChange={(e) => setTakeoutFromDate(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-lg bg-black/40 border border-white/10 text-gray-100"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-gray-400 block mb-1">
                      {isRtl ? 'تا تاریخ' : 'To Date'}
                    </label>
                    <input
                      type="date"
                      value={takeoutToDate}
                      onChange={(e) => setTakeoutToDate(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-lg bg-black/40 border border-white/10 text-gray-100"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      ['contacts', 'Contacts'],
                      ['messageUsers', 'Private Chats'],
                      ['messageChats', 'Groups'],
                      ['messageMegagroups', 'Supergroups'],
                      ['messageChannels', 'Channels'],
                      ['files', 'Media / Files'],
                    ] as const
                  ).map(([key, label]) => (
                    <label
                      key={key}
                      className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={takeoutScopes[key]}
                        onChange={(e) =>
                          setTakeoutScopes((prev) => ({ ...prev, [key]: e.target.checked }))
                        }
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>

                {takeoutDialogs.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] text-gray-400">
                      {isRtl
                        ? `انتخاب گفتگوها (${selectedDialogIds.length} انتخاب‌شده — خالی = تطبیق با فیلتر نوع)`
                        : `Select Dialogs (${selectedDialogIds.length} selected — empty exports matching scopes)`}
                    </div>
                    <div className="max-h-32 overflow-y-auto flex flex-wrap gap-1.5 p-2 rounded-lg bg-black/30 border border-white/10">
                      {takeoutDialogs.slice(0, 30).map((dlg) => {
                        const selected = selectedDialogIds.includes(dlg.id)
                        return (
                          <button
                            key={dlg.id}
                            type="button"
                            onClick={() =>
                              setSelectedDialogIds((prev) =>
                                selected ? prev.filter((id) => id !== dlg.id) : [...prev, dlg.id]
                              )
                            }
                            className={`px-2 py-1 rounded-md text-[11px] border cursor-pointer ${
                              selected
                                ? 'bg-cyan-500/20 border-cyan-500/40 text-cyan-200'
                                : 'bg-white/5 border-white/10 text-gray-300'
                            }`}
                          >
                            {dlg.title || dlg.id}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleInitTakeoutAndDateExport()}
                    className="px-3 py-1.5 rounded-lg bg-emerald-500/20 text-emerald-300 flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <Download className="w-3.5 h-3.5" /> Init Takeout Session
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void runAction(() =>
                        api.finishTakeoutSession?.(accountId, Number(takeoutId || 0), true)
                      )
                    }
                    className="px-3 py-1.5 rounded-lg bg-white/10 cursor-pointer"
                  >
                    Finish Takeout Session
                  </button>
                  <button
                    type="button"
                    onClick={() => void runAction(() => api.invalidateSignInCodes?.(accountId, []))}
                    className="px-3 py-1.5 rounded-lg bg-rose-500/20 text-rose-300 cursor-pointer"
                  >
                    Invalidate Sign-In Codes
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void runAction(() => api.purgeSingleAuditMessage?.(accountId, 'self', 0))
                    }
                    className="px-3 py-1.5 rounded-lg bg-white/10 cursor-pointer"
                  >
                    Purge Audit Message
                  </button>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-black/30 border border-white/10 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-cyan-300 font-semibold">
                    <Fingerprint className="w-4 h-4" />
                    <span>{isRtl ? 'مدیریت Passkeyهای WebAuthn' : 'WebAuthn Passkeys'}</span>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleRegisterWebAuthnPasskey()}
                    className="px-3 py-1.5 rounded-lg bg-cyan-500/20 text-cyan-300 flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <Fingerprint className="w-3.5 h-3.5" /> Register Passkey
                  </button>
                </div>
                {passkeysLoading ? (
                  <div className="text-gray-400">Loading passkeys...</div>
                ) : passkeys.length === 0 ? (
                  <div className="text-gray-400">No passkeys registered on this account.</div>
                ) : (
                  <div className="space-y-1.5">
                    {passkeys.map((pk) => (
                      <div
                        key={pk.id}
                        className="flex items-center justify-between p-2 rounded-lg bg-black/40 border border-white/10"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-gray-200 truncate">{pk.name}</div>
                          <div className="text-[10px] text-gray-500 font-mono truncate">{pk.id}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            void runAction(async () => {
                              const res = await api.deletePasskey?.(accountId, pk.id)
                              await refreshTakeoutAndPasskeys()
                              return res
                            })
                          }
                          className="p-1.5 rounded bg-rose-500/15 text-rose-300 hover:bg-rose-500/25 cursor-pointer"
                          title="Delete Passkey"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'themes' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <input
                  value={themeSlug}
                  onChange={(e) => setThemeSlug(e.target.value)}
                  placeholder="Theme slug"
                  className="px-3 py-1.5 rounded-lg bg-black/30 border border-white/10"
                />
                <input
                  value={themeTitle}
                  onChange={(e) => setThemeTitle(e.target.value)}
                  placeholder="Theme title"
                  className="px-3 py-1.5 rounded-lg bg-black/30 border border-white/10"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    void runAction(() => api.createTheme?.(accountId, themeSlug, themeTitle))
                  }
                  className="px-3 py-1.5 rounded-lg bg-emerald-500/20 text-emerald-300 cursor-pointer"
                >
                  Create Cloud Theme
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void runAction(() =>
                      api.updateTheme?.(accountId, { slug: themeSlug, title: themeTitle })
                    )
                  }
                  className="px-3 py-1.5 rounded-lg bg-white/10 cursor-pointer"
                >
                  Update Cloud Theme
                </button>
                <button
                  type="button"
                  onClick={() => void runAction(() => api.uploadTheme?.(accountId, { file: null }))}
                  className="px-3 py-1.5 rounded-lg bg-white/10 cursor-pointer"
                >
                  Upload Theme
                </button>
                <button
                  type="button"
                  onClick={() => void runAction(() => api.aicomposeGetToneRaw?.(accountId, {}))}
                  className="px-3 py-1.5 rounded-lg bg-cyan-500/20 text-cyan-300 cursor-pointer"
                >
                  Get AI Tone
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void runAction(() =>
                      api.aicomposeUpdateToneRaw?.(accountId, { title: themeTitle })
                    )
                  }
                  className="px-3 py-1.5 rounded-lg bg-cyan-500/20 text-cyan-300 cursor-pointer"
                >
                  Update AI Tone
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void runAction(() => api.activateStoryStealthMode?.(accountId, true, true))
                  }
                  className="px-3 py-1.5 rounded-lg bg-purple-500/20 text-purple-300 flex items-center gap-1 cursor-pointer"
                >
                  <EyeOff className="w-3.5 h-3.5" /> Story Stealth Mode
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void runAction(() =>
                      api.setStoriesPrivacy?.(accountId, [{ _: 'inputPrivacyValueAllowAll' }])
                    )
                  }
                  className="px-3 py-1.5 rounded-lg bg-white/10 cursor-pointer"
                >
                  Set Stories Privacy
                </button>
                <button
                  type="button"
                  onClick={() => void runAction(() => api.toggleSponsoredMessages?.(accountId, false))}
                  className="px-3 py-1.5 rounded-lg bg-white/10 cursor-pointer"
                >
                  Toggle Sponsored
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void runAction(() =>
                      api.clickSponsoredMessage?.(accountId, 'self', new Uint8Array())
                    )
                  }
                  className="px-3 py-1.5 rounded-lg bg-white/10 cursor-pointer"
                >
                  Click Sponsored
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void runAction(() => api.messagesTranscribeAudioFileRaw?.(accountId, null))
                  }
                  className="px-3 py-1.5 rounded-lg bg-amber-500/20 text-amber-300 flex items-center gap-1 cursor-pointer"
                >
                  <Mic className="w-3.5 h-3.5" /> Transcribe Audio File
                </button>
              </div>
            </div>
          )}

          {tab === 'crypto' && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void runAction(() => api.generateSecretChatDh?.(accountId))}
                  className="px-3 py-1.5 rounded-lg bg-emerald-500/20 text-emerald-300 cursor-pointer"
                >
                  Generate Secret Chat DH
                </button>
                <button
                  type="button"
                  onClick={() => void runAction(() => api.computeSecretChatAuth?.(accountId, {}))}
                  className="px-3 py-1.5 rounded-lg bg-white/10 cursor-pointer"
                >
                  Compute Secret Auth
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void runAction(() => api.acceptEncryption?.(accountId, 0, new Uint8Array(), 0))
                  }
                  className="px-3 py-1.5 rounded-lg bg-white/10 cursor-pointer"
                >
                  Accept Encryption
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void runAction(() => api.registerEphemeralMedia?.(accountId, 'self', 0, 10))
                  }
                  className="px-3 py-1.5 rounded-lg bg-amber-500/20 text-amber-300 cursor-pointer"
                >
                  Register Ephemeral Media
                </button>
                <button
                  type="button"
                  onClick={() => void runAction(() => api.markEphemeralPlayed?.(accountId, 'self', 0))}
                  className="px-3 py-1.5 rounded-lg bg-amber-500/20 text-amber-300 cursor-pointer"
                >
                  Mark Ephemeral Played
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void runAction(() =>
                      api.accountReportSimStateRaw?.(accountId, { simPresent: true })
                    )
                  }
                  className="px-3 py-1.5 rounded-lg bg-cyan-500/20 text-cyan-300 cursor-pointer"
                >
                  Report SIM State
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void runAction(() => api.accountReportSimBindDiagnosticsRaw?.(accountId, []))
                  }
                  className="px-3 py-1.5 rounded-lg bg-cyan-500/20 text-cyan-300 cursor-pointer"
                >
                  Report SIM Diagnostics
                </button>
              </div>
              <div className="p-3 rounded-xl bg-black/30 border border-white/10 space-y-2">
                <div className="flex items-center gap-1.5 text-cyan-300 font-medium">
                  <Terminal className="w-3.5 h-3.5" /> Universal MTProto RPC Console
                </div>
                <div className="flex gap-2">
                  <input
                    value={rpcMethod}
                    onChange={(e) => setRpcMethod(e.target.value)}
                    className="flex-1 px-2.5 py-1.5 rounded-lg bg-black/40 border border-white/10 font-mono"
                  />
                  <input
                    value={rpcParams}
                    onChange={(e) => setRpcParams(e.target.value)}
                    className="flex-1 px-2.5 py-1.5 rounded-lg bg-black/40 border border-white/10 font-mono"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      void runAction(() =>
                        api.invokeMtprotoRpc?.(accountId, rpcMethod, JSON.parse(rpcParams || '{}'))
                      )
                    }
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
