import React, { useCallback, useEffect, useState } from 'react'
import { AlertCircle, Check, Eye, FolderLock, Globe, Key, Laptop, Lock, Monitor, RefreshCw, ShieldCheck, Trash2, Users, X } from 'lucide-react'
import { PrivacySecuritySettings } from '../../../types/telegram'

interface PasskeyItem {
  id: string
  name: string
  date?: number
  lastUsageDate?: number
  softwareEmojiId?: string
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

interface PrivacySubModalsProps {
  activeSubModal: string | null
  onClose: () => void
  targetAccountId: string
  privacyData: PrivacySecuritySettings | null
  setPrivacyData: React.Dispatch<React.SetStateAction<PrivacySecuritySettings | null>>
  showToast: (msg: string) => void
  twoFactorPassword: string
  setTwoFactorPassword: (v: string) => void
  twoFactorHint: string
  setTwoFactorHint: (v: string) => void
  twoFactorEmail: string
  setTwoFactorEmail: (v: string) => void
  twoFactorResetStatus: any
  isResettingTwoFactor: boolean
  onResetTwoFactor: () => void
  onDeclineResetTwoFactor: () => void
  localPasscodeEnabled: boolean
  setLocalPasscodeEnabled: (v: boolean) => void
  localPasscodeVal: string
  setLocalPasscodeVal: (v: string) => void
  passcodeTimeout: string
  setPasscodeTimeout: (v: string) => void
  isRegisteringPasskey: boolean
  setIsRegisteringPasskey: (v: boolean) => void
  blockedSearchQuery: string
  setBlockedSearchQuery: (v: string) => void
  webAuthorizationsList: any[]
  isLoadingWebAuths: boolean
  isResettingWebAuths: boolean
  onResetWebAuthorization: (hash: string | number) => void
  onResetAllWebAuthorizations: () => void
  connectedBotsList: any[]
  setConnectedBotsList: React.Dispatch<React.SetStateAction<any[]>>
  isLoadingConnectedBots: boolean
  selectedPrivacyRule: { key: keyof PrivacySecuritySettings; title: string; subtitle: string; currentValue: string } | null
  onUpdatePrivacyRule: (val: string) => void
  isPersian: boolean
}

export const PrivacySubModals: React.FC<PrivacySubModalsProps> = ({
  activeSubModal,
  onClose,
  targetAccountId,
  privacyData,
  setPrivacyData,
  showToast,
  twoFactorPassword,
  setTwoFactorPassword,
  twoFactorHint,
  setTwoFactorHint,
  twoFactorEmail,
  setTwoFactorEmail,
  twoFactorResetStatus,
  isResettingTwoFactor,
  onResetTwoFactor,
  onDeclineResetTwoFactor,
  localPasscodeEnabled,
  setLocalPasscodeEnabled,
  localPasscodeVal,
  setLocalPasscodeVal,
  passcodeTimeout,
  setPasscodeTimeout,
  isRegisteringPasskey,
  setIsRegisteringPasskey,
  blockedSearchQuery,
  setBlockedSearchQuery,
  webAuthorizationsList,
  isLoadingWebAuths,
  isResettingWebAuths,
  onResetWebAuthorization,
  onResetAllWebAuthorizations,
  connectedBotsList,
  setConnectedBotsList,
  isLoadingConnectedBots,
  selectedPrivacyRule,
  onUpdatePrivacyRule,
  isPersian,
}) => {
  const [passkeysList, setPasskeysList] = useState<PasskeyItem[]>([])
  const [isLoadingPasskeys, setIsLoadingPasskeys] = useState(false)
  const [deletingPasskeyId, setDeletingPasskeyId] = useState<string | null>(null)
  const [passkeyError, setPasskeyError] = useState<string | null>(null)

  const loadPasskeys = useCallback(async () => {
    if (!targetAccountId || !window.guidegram?.getPasskeys) return
    setIsLoadingPasskeys(true)
    setPasskeyError(null)
    try {
      const res = await window.guidegram.getPasskeys(targetAccountId)
      const rawList = Array.isArray(res?.passkeys) ? res.passkeys : Array.isArray(res) ? res : []
      const mapped: PasskeyItem[] = rawList
        .filter((pk: any) => pk && typeof pk.id === 'string' && pk.id.length > 0)
        .map((pk: any) => ({
          id: String(pk.id),
          name: String(pk.name || 'Passkey'),
          date: typeof pk.date === 'number' ? pk.date : undefined,
          lastUsageDate: typeof pk.lastUsageDate === 'number' ? pk.lastUsageDate : typeof pk.last_usage_date === 'number' ? pk.last_usage_date : undefined,
          softwareEmojiId: pk.softwareEmojiId ?? pk.software_emoji_id,
        }))
      setPasskeysList(mapped)
      setPrivacyData((p) => (p ? { ...p, passkeys: mapped.length > 0 } : null))
    } catch (err: any) {
      setPasskeyError(err?.message || (isPersian ? 'خطا در دریافت فهرست Passkeyها' : 'Failed to load passkeys'))
    } finally {
      setIsLoadingPasskeys(false)
    }
  }, [targetAccountId, setPrivacyData, isPersian])

  useEffect(() => {
    if (activeSubModal === 'passkeys') {
      void loadPasskeys()
    }
  }, [activeSubModal, loadPasskeys])

  const handleRegisterPasskey = async () => {
    if (!targetAccountId) return
    setPasskeyError(null)

    if (!isWebAuthnSupported()) {
      const msg = isPersian
        ? 'Passkey در این محیط پشتیبانی نمی‌شود (WebAuthn در دسترس نیست).'
        : 'Passkeys are not supported in this environment (WebAuthn unavailable).'
      setPasskeyError(msg)
      showToast(msg)
      return
    }

    setIsRegisteringPasskey(true)
    try {
      const initRes = await window.guidegram?.initPasskeyRegistration?.(targetAccountId)
      if (!initRes) {
        throw new Error('Passkey registration initialization returned empty response.')
      }

      const publicKey = buildPublicKeyCreationOptions(initRes)
      const cred = (await navigator.credentials.create({ publicKey })) as PublicKeyCredential | null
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

      const registered = await window.guidegram?.registerPasskey?.(targetAccountId, credentialPayload)
      if (registered && typeof registered.id === 'string') {
        setPasskeysList((prev) => [
          ...prev.filter((pk) => pk.id !== registered.id),
          {
            id: String(registered.id),
            name: String(registered.name || 'Passkey'),
            date: typeof registered.date === 'number' ? registered.date : Math.floor(Date.now() / 1000),
            lastUsageDate:
              typeof registered.lastUsageDate === 'number'
                ? registered.lastUsageDate
                : typeof registered.last_usage_date === 'number'
                ? registered.last_usage_date
                : undefined,
          },
        ])
      } else {
        await loadPasskeys()
      }

      setPrivacyData((p) => (p ? { ...p, passkeys: true } : null))
      showToast(isPersian ? 'Passkey با موفقیت ثبت شد' : 'Passkey registered')
    } catch (err: any) {
      const msg = err?.message || (isPersian ? 'ثبت Passkey ناموفق بود' : 'Passkey registration failed')
      setPasskeyError(msg)
      showToast(msg)
    } finally {
      setIsRegisteringPasskey(false)
    }
  }

  const handleDeletePasskey = async (passkeyId: string) => {
    if (!targetAccountId || !passkeyId) return
    setPasskeyError(null)
    setDeletingPasskeyId(passkeyId)
    try {
      await window.guidegram?.deletePasskey?.(targetAccountId, passkeyId)
      setPasskeysList((prev) => {
        const next = prev.filter((pk) => pk.id !== passkeyId)
        setPrivacyData((p) => (p ? { ...p, passkeys: next.length > 0 } : null))
        return next
      })
      showToast(isPersian ? 'Passkey حذف شد' : 'Passkey removed')
    } catch (err: any) {
      const msg = err?.message || (isPersian ? 'حذف Passkey ناموفق بود' : 'Failed to remove passkey')
      setPasskeyError(msg)
      showToast(msg)
    } finally {
      setDeletingPasskeyId(null)
    }
  }

  if (!activeSubModal) return null

  return (
    <div className="fixed inset-0 z-[60] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      {activeSubModal === 'twoFactor' && (
        <div className="w-full max-w-md bg-dark-850 rounded-2xl border border-white/10 shadow-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-gray-100"><ShieldCheck className="w-4 h-4 text-accent-cyan" /><span>Two-Step Verification (Cloud Password)</span></div>
            <button type="button" onClick={onClose} className="p-1 rounded-lg text-gray-400 hover:text-white cursor-pointer"><X className="w-4 h-4" /></button>
          </div>
          <div className="space-y-3 text-xs">
            <input type="password" value={twoFactorPassword} onChange={(e) => setTwoFactorPassword(e.target.value)} placeholder="New cloud password" className="w-full px-3 py-2 rounded-xl bg-dark-900 border border-white/10 text-gray-100" />
            <input type="text" value={twoFactorHint} onChange={(e) => setTwoFactorHint(e.target.value)} placeholder="Password Hint (Optional)" className="w-full px-3 py-2 rounded-xl bg-dark-900 border border-white/10 text-gray-100" />
            <input type="email" value={twoFactorEmail} onChange={(e) => setTwoFactorEmail(e.target.value)} placeholder="Recovery Email (Optional)" className="w-full px-3 py-2 rounded-xl bg-dark-900 border border-white/10 text-gray-100" />
          </div>
          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs flex items-center justify-between">
            <span className="font-bold text-amber-300">Forgot Cloud Password?</span>
            {twoFactorResetStatus?.status === 'wait' ? (
              <button type="button" onClick={onDeclineResetTwoFactor} className="text-rose-400 hover:underline font-semibold cursor-pointer">Cancel Pending Reset</button>
            ) : (
              <button type="button" onClick={onResetTwoFactor} disabled={isResettingTwoFactor} className="text-amber-400 font-semibold cursor-pointer">{isResettingTwoFactor ? 'Initiating...' : 'Request 2FA Reset'}</button>
            )}
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-white/5">
            {privacyData?.twoStepVerification && (
              <button type="button" onClick={() => { setPrivacyData((p) => (p ? { ...p, twoStepVerification: false } : null)); showToast('Two-step verification disabled'); onClose() }} className="text-xs text-rose-400 hover:underline mr-auto cursor-pointer">Turn Off</button>
            )}
            <button type="button" onClick={onClose} className="px-4 py-1.5 rounded-xl text-xs text-gray-400 hover:text-white cursor-pointer">Cancel</button>
            <button type="button" onClick={() => { setPrivacyData((p) => (p ? { ...p, twoStepVerification: true } : null)); showToast('Cloud password updated successfully'); onClose() }} className="px-4 py-1.5 rounded-xl text-xs font-semibold bg-primary-600 text-white cursor-pointer">Save Password</button>
          </div>
        </div>
      )}

      {activeSubModal === 'autoDelete' && (
        <div className="w-full max-w-sm bg-dark-850 rounded-2xl border border-white/10 shadow-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-gray-100"><FolderLock className="w-4 h-4 text-accent-cyan" /><span>Auto-Delete Messages</span></div>
            <button type="button" onClick={onClose} className="p-1 rounded-lg text-gray-400 hover:text-white cursor-pointer"><X className="w-4 h-4" /></button>
          </div>
          <div className="space-y-1.5">
            {([
              { id: 'off', label: 'Off', desc: 'Messages will not be deleted automatically' },
              { id: '1d', label: 'After 1 Day (24 Hours)', desc: 'Delete messages 24 hours after sending' },
              { id: '1w', label: 'After 1 Week (7 Days)', desc: 'Delete messages 7 days after sending' },
              { id: '1m', label: 'After 1 Month', desc: 'Delete messages 30 days after sending' },
            ]).map((opt) => (
              <div key={opt.id} onClick={() => { setPrivacyData((p) => (p ? { ...p, autoDeleteMessages: opt.id as any } : null)); showToast(`Auto-delete set to ${opt.label}`); onClose() }} className={`p-3 rounded-xl border flex items-center justify-between cursor-pointer ${((privacyData?.autoDeleteMessages || 'off') === opt.id) ? 'bg-primary-600/15 border-primary-500/30 text-white' : 'bg-dark-900 border-white/5 text-gray-300'}`}>
                <div><div className="text-xs font-semibold">{opt.label}</div><div className="text-[11px] text-gray-400">{opt.desc}</div></div>
                {(privacyData?.autoDeleteMessages || 'off') === opt.id && <Check className="w-4 h-4 text-primary-400" />}
              </div>
            ))}
          </div>
        </div>
      )}

      {activeSubModal === 'localPasscode' && (
        <div className="w-full max-w-sm bg-dark-850 rounded-2xl border border-white/10 shadow-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-gray-100"><Lock className="w-4 h-4 text-accent-cyan" /><span>Local Passcode Lock</span></div>
            <button type="button" onClick={onClose} className="p-1 rounded-lg text-gray-400 hover:text-white cursor-pointer"><X className="w-4 h-4" /></button>
          </div>
          <div onClick={() => setLocalPasscodeEnabled(!localPasscodeEnabled)} className="p-3 rounded-xl bg-dark-900 border border-white/5 flex items-center justify-between cursor-pointer text-xs">
            <span className="font-semibold text-gray-200">Enable Passcode Lock</span>
            <span className={localPasscodeEnabled ? 'text-primary-400 font-bold' : 'text-gray-500'}>{localPasscodeEnabled ? 'ON' : 'OFF'}</span>
          </div>
          {localPasscodeEnabled && (
            <div className="space-y-3 text-xs">
              <input type="password" value={localPasscodeVal} onChange={(e) => setLocalPasscodeVal(e.target.value)} placeholder="Enter 4-digit PIN" className="w-full px-3 py-2 rounded-xl bg-dark-900 border border-white/10 text-gray-100 text-center tracking-widest" />
              <div className="grid grid-cols-4 gap-1.5">
                {(['1min', '5min', '1hour', '5hours']).map((tItem) => (
                  <button key={tItem} type="button" onClick={() => setPasscodeTimeout(tItem)} className={`py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${passcodeTimeout === tItem ? 'bg-primary-600 text-white' : 'bg-dark-900 text-gray-400 border border-white/5'}`}>{tItem}</button>
                ))}
              </div>
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2 border-t border-white/5">
            <button type="button" onClick={onClose} className="px-4 py-1.5 rounded-xl text-xs text-gray-400 cursor-pointer">Cancel</button>
            <button type="button" onClick={async () => { if (localPasscodeEnabled && localPasscodeVal) { localStorage.setItem('guidegram_local_passcode', localPasscodeVal); localStorage.setItem('guidegram_passcode_timeout', passcodeTimeout); await window.guidegram?.passcode?.setPasscode?.(localPasscodeVal); setPrivacyData((p) => (p ? { ...p, localPasscode: true } : null)); showToast('Passcode lock activated') } else { const oldPass = localStorage.getItem('guidegram_local_passcode') || ''; localStorage.removeItem('guidegram_local_passcode'); await window.guidegram?.passcode?.removePasscode?.(oldPass); setPrivacyData((p) => (p ? { ...p, localPasscode: false } : null)); showToast('Passcode lock disabled') } onClose() }} className="px-4 py-1.5 rounded-xl text-xs font-semibold bg-primary-600 text-white cursor-pointer">Save</button>
          </div>
        </div>
      )}

      {activeSubModal === 'passkeys' && (
        <div className="w-full max-w-md bg-dark-850 rounded-2xl border border-white/10 shadow-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-gray-100"><Key className="w-4 h-4 text-accent-cyan" /><span>Passkeys &amp; Biometrics</span></div>
            <button type="button" onClick={onClose} className="p-1 rounded-lg text-gray-400 hover:text-white cursor-pointer"><X className="w-4 h-4" /></button>
          </div>
          <div className="text-xs text-gray-400">Passkeys allow signing in using Windows Hello, Touch ID, or FIDO2 hardware keys.</div>

          {passkeyError && (
            <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
              <span>{passkeyError}</span>
            </div>
          )}

          <div className="space-y-2 max-h-56 overflow-y-auto text-xs">
            {isLoadingPasskeys ? (
              <div className="p-3 rounded-xl bg-dark-900 text-gray-400 flex items-center gap-2">
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>{isPersian ? 'در حال بارگذاری Passkeyها...' : 'Loading passkeys...'}</span>
              </div>
            ) : passkeysList.length === 0 ? (
              <div className="py-4 text-center text-gray-400 bg-dark-900/60 rounded-xl border border-white/5">
                {isPersian ? 'هنوز هیچ Passkey ثبت نشده است' : 'No passkeys registered on this account'}
              </div>
            ) : (
              passkeysList.map((pk) => (
                <div key={pk.id} className="p-2.5 rounded-xl bg-dark-900 border border-white/5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-semibold text-gray-100 truncate">{pk.name}</div>
                    <div className="text-[10px] text-gray-500 font-mono truncate">
                      ID: {pk.id}
                      {pk.date ? ` • ${new Date(pk.date * 1000).toLocaleDateString()}` : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={deletingPasskeyId === pk.id}
                    onClick={() => void handleDeletePasskey(pk.id)}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-rose-500/15 border border-rose-500/20 text-rose-300 hover:bg-rose-500/25 cursor-pointer shrink-0 disabled:opacity-50"
                    title={isPersian ? 'حذف Passkey' : 'Remove Passkey'}
                  >
                    {deletingPasskeyId === pk.id ? '...' : <Trash2 className="w-3.5 h-3.5" />}
                  </button>
                </div>
              ))
            )}
          </div>

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/5">
            <button
              type="button"
              disabled={isRegisteringPasskey}
              onClick={() => void handleRegisterPasskey()}
              className="flex-1 py-2 rounded-xl text-xs font-semibold bg-primary-600 hover:bg-primary-500 text-white cursor-pointer disabled:opacity-50"
            >
              {isRegisteringPasskey
                ? isPersian ? 'در حال ثبت...' : 'Registering...'
                : isPersian ? 'افزودن Passkey جدید' : 'Register Passkey'}
            </button>
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl text-xs text-gray-400 hover:text-white cursor-pointer">
              {isPersian ? 'بستن' : 'Close'}
            </button>
          </div>
        </div>
      )}

      {activeSubModal === 'blockedUsers' && (
        <div className="w-full max-w-md bg-dark-850 rounded-2xl border border-white/10 shadow-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-gray-100"><Users className="w-4 h-4 text-accent-cyan" /><span>Blocked Users ({privacyData?.blockedUsersCount ?? 0})</span></div>
            <button type="button" onClick={onClose} className="p-1 rounded-lg text-gray-400 hover:text-white cursor-pointer"><X className="w-4 h-4" /></button>
          </div>
          <input type="text" value={blockedSearchQuery} onChange={(e) => setBlockedSearchQuery(e.target.value)} placeholder="Search blocked users..." className="w-full px-3 py-1.5 rounded-xl bg-dark-900 border border-white/10 text-xs text-gray-100" />
          <div className="flex justify-end"><button type="button" onClick={onClose} className="px-4 py-1.5 rounded-xl text-xs font-semibold bg-primary-600 text-white cursor-pointer">Done</button></div>
        </div>
      )}

      {activeSubModal === 'connectedWebsites' && (
        <div className="w-full max-w-md bg-dark-850 rounded-2xl border border-white/10 shadow-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-gray-100"><Globe className="w-4 h-4 text-accent-cyan" /><span>Connected Websites &amp; Mini Apps</span></div>
            <button type="button" onClick={onClose} className="p-1 rounded-lg text-gray-400 hover:text-white cursor-pointer"><X className="w-4 h-4" /></button>
          </div>
          <div className="space-y-2 max-h-64 overflow-y-auto text-xs">
            {isLoadingWebAuths || isLoadingConnectedBots ? (
              <div className="p-3 rounded-xl bg-dark-900 text-gray-400 flex items-center gap-2"><RefreshCw className="w-3.5 h-3.5 animate-spin" /><span>Loading...</span></div>
            ) : webAuthorizationsList.length === 0 && connectedBotsList.length === 0 ? (
              <div className="py-6 text-center text-gray-400">{isPersian ? 'هیچ وب‌سایت یا ربات متصلی یافت نشد' : 'No connected websites or business bots active'}</div>
            ) : (
              <>
                {webAuthorizationsList.map((auth: any, idx: number) => (
                  <div key={auth.hash || idx} className="p-2.5 rounded-xl bg-dark-900 border border-white/5 flex items-center justify-between">
                    <div><div className="font-semibold text-gray-200">{auth.domain || 'External Website'}</div><div className="text-[10px] text-gray-500 font-mono">{auth.browser} • {auth.platform}</div></div>
                    <button type="button" onClick={() => onResetWebAuthorization(auth.hash)} className="text-[10px] px-2 py-0.5 rounded bg-rose-500/10 text-rose-400 cursor-pointer">Disconnect</button>
                  </div>
                ))}
                {connectedBotsList.map((bot: any, idx: number) => (
                  <div key={bot?.botId || idx} className="p-2.5 rounded-xl bg-dark-900 border border-white/5 flex items-center justify-between">
                    <span className="font-semibold text-gray-200">Bot #{bot?.botId || idx}</span>
                    <button type="button" onClick={async () => { await window.guidegram?.disablePeerConnectedBot?.(targetAccountId, String(bot.botId)); setConnectedBotsList((p) => p.filter((b) => String(b.botId) !== String(bot.botId))) }} className="text-rose-400 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                ))}
              </>
            )}
          </div>
          <div className="flex justify-between items-center pt-2 border-t border-white/5">
            <button type="button" onClick={onResetAllWebAuthorizations} disabled={isResettingWebAuths} className="text-xs text-rose-400 hover:underline cursor-pointer">Disconnect All Websites</button>
            <button type="button" onClick={onClose} className="px-4 py-1.5 rounded-xl text-xs font-semibold bg-primary-600 text-white cursor-pointer">Done</button>
          </div>
        </div>
      )}

      {activeSubModal === 'privacyRule' && selectedPrivacyRule && (
        <div className="w-full max-w-sm bg-dark-850 rounded-2xl border border-white/10 shadow-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-gray-100"><Eye className="w-4 h-4 text-accent-cyan" /><span>{selectedPrivacyRule.title}</span></div>
            <button type="button" onClick={onClose} className="p-1 rounded-lg text-gray-400 hover:text-white cursor-pointer"><X className="w-4 h-4" /></button>
          </div>
          <div className="text-xs text-gray-300">{selectedPrivacyRule.subtitle}</div>
          <div className="space-y-1.5">
            {([
              { id: 'Everybody', label: 'Everybody', desc: 'Anyone on Telegram' },
              { id: 'My contacts', label: 'My contacts', desc: 'Only people in your contact list' },
              { id: 'Nobody', label: 'Nobody', desc: 'No one unless added as exception' },
            ]).map((item) => {
              const isSelected = selectedPrivacyRule.currentValue.toLowerCase().startsWith(item.id.toLowerCase())
              return (
                <div key={item.id} onClick={() => { onUpdatePrivacyRule(item.label); onClose() }} className={`p-3 rounded-xl border flex items-center justify-between cursor-pointer ${isSelected ? 'bg-primary-600/15 border-primary-500/30 text-white' : 'bg-dark-900 border-white/5 text-gray-300'}`}>
                  <div><div className="text-xs font-semibold">{item.label}</div><div className="text-[11px] text-gray-400">{item.desc}</div></div>
                  {isSelected && <Check className="w-4 h-4 text-primary-400" />}
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
