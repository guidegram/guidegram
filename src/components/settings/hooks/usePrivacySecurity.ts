import { useCallback, useEffect, useState } from 'react'
import { PrivacySecuritySettings } from '../../../types/telegram'

export function usePrivacySecurity(targetAccountId: string, activeSubModal: string | null) {
  const [privacyData, setPrivacyData] = useState<PrivacySecuritySettings | null>(null)
  const [isLoadingPrivacy, setIsLoadingPrivacy] = useState(false)
  const [accountTTL, setAccountTTL] = useState<number>(180)
  const [isLoadingTTL, setIsLoadingTTL] = useState(false)
  const [isUpdatingTTL, setIsUpdatingTTL] = useState(false)
  const [ttlToast, setTtlToast] = useState<string | null>(null)
  const [passkeysList, setPasskeysList] = useState<any[]>([])
  const [isLoadingPasskeys, setIsLoadingPasskeys] = useState(false)
  const [notifyExceptionsCount, setNotifyExceptionsCount] = useState<number | null>(null)
  const [isLoadingNotifyExceptions, setIsLoadingNotifyExceptions] = useState(false)
  const [isResettingNotifySettings, setIsResettingNotifySettings] = useState(false)
  const [sensitiveContentEnabled, setSensitiveContentEnabled] = useState(false)
  const [archiveAndMuteNonContacts, setArchiveAndMuteNonContacts] = useState(false)
  const [webAuthorizationsList, setWebAuthorizationsList] = useState<any[]>([])
  const [isLoadingWebAuths, setIsLoadingWebAuths] = useState(false)
  const [isResettingWebAuths, setIsResettingWebAuths] = useState(false)
  const [connectedBotsList, setConnectedBotsList] = useState<any[]>([])
  const [isLoadingConnectedBots, setIsLoadingConnectedBots] = useState(false)
  const [twoFactorResetStatus, setTwoFactorResetStatus] = useState<any>(null)
  const [isResettingTwoFactor, setIsResettingTwoFactor] = useState(false)
  const [toast, setToast] = useState<string | null>(null)

  const showToast = useCallback((msg: string) => {
    setToast(msg)
    setTimeout(() => setToast(null), 2600)
  }, [])

  const loadPrivacySettings = useCallback(async () => {
    if (!targetAccountId || !window.guidegram?.getPrivacySettings) return
    setIsLoadingPrivacy(true)
    try {
      const data = await window.guidegram.getPrivacySettings(targetAccountId)
      setPrivacyData(data)
      if (window.guidegram?.getAccountTTL) {
        setIsLoadingTTL(true)
        window.guidegram.getAccountTTL(targetAccountId).then((res: any) => {
          if (typeof res?.days === 'number') setAccountTTL(res.days)
        }).catch(() => {}).finally(() => setIsLoadingTTL(false))
      }
      if (window.guidegram?.getPasskeys) {
        setIsLoadingPasskeys(true)
        window.guidegram.getPasskeys(targetAccountId).then((pk: any) => {
          if (Array.isArray(pk?.passkeys)) setPasskeysList(pk.passkeys)
        }).catch(() => {}).finally(() => setIsLoadingPasskeys(false))
      }
      if (window.guidegram?.getNotifyExceptions) {
        setIsLoadingNotifyExceptions(true)
        window.guidegram.getNotifyExceptions(targetAccountId).then((exc: any) => {
          const list = Array.isArray(exc?.updates) ? exc.updates : Array.isArray(exc?.chats) ? exc.chats : []
          setNotifyExceptionsCount(list.length)
        }).catch(() => {}).finally(() => setIsLoadingNotifyExceptions(false))
      }
    } catch {} finally { setIsLoadingPrivacy(false) }
  }, [targetAccountId])

  useEffect(() => {
    void loadPrivacySettings()
  }, [loadPrivacySettings])

  useEffect(() => {
    if (activeSubModal === 'connectedWebsites' && targetAccountId) {
      if (window.guidegram?.getWebAuthorizations) {
        setIsLoadingWebAuths(true)
        window.guidegram.getWebAuthorizations(targetAccountId)
          .then((res: any) => { if (Array.isArray(res?.authorizations)) setWebAuthorizationsList(res.authorizations) })
          .catch(() => {})
          .finally(() => setIsLoadingWebAuths(false))
      }
      if (window.guidegram?.getConnectedBots) {
        setIsLoadingConnectedBots(true)
        window.guidegram.getConnectedBots(targetAccountId)
          .then((res: any) => { if (Array.isArray(res)) setConnectedBotsList(res) })
          .catch(() => {})
          .finally(() => setIsLoadingConnectedBots(false))
      }
    }
  }, [activeSubModal, targetAccountId])

  const handleUpdateAccountTTL = useCallback(async (days: number) => {
    if (!targetAccountId || !window.guidegram?.setAccountTTL) return
    setIsUpdatingTTL(true)
    try {
      const ok = await window.guidegram.setAccountTTL(targetAccountId, days)
      if (ok) {
        setAccountTTL(days)
        setTtlToast(`Account self-destruct set to ${days} days`)
        setTimeout(() => setTtlToast(null), 2500)
      }
    } finally { setIsUpdatingTTL(false) }
  }, [targetAccountId])

  const handleResetTwoFactor = useCallback(async () => {
    if (!targetAccountId || !window.guidegram?.resetPassword) return
    setIsResettingTwoFactor(true)
    try {
      const res = await window.guidegram.resetPassword(targetAccountId)
      setTwoFactorResetStatus(res)
      showToast(res?.message || 'Two-factor password reset initiated')
    } catch (e: any) { showToast(e?.message || 'Failed to initiate reset') }
    finally { setIsResettingTwoFactor(false) }
  }, [targetAccountId, showToast])

  const handleDeclineResetTwoFactor = useCallback(async () => {
    if (!targetAccountId || !window.guidegram?.accountDeclinePasswordReset) return
    await window.guidegram.accountDeclinePasswordReset(targetAccountId)
    setTwoFactorResetStatus(null)
    showToast('Pending password reset cancelled')
  }, [targetAccountId, showToast])

  const handleResetNotifySettings = useCallback(async () => {
    if (!targetAccountId || !window.guidegram?.resetNotifySettings) return
    setIsResettingNotifySettings(true)
    try {
      await window.guidegram.resetNotifySettings(targetAccountId)
      setNotifyExceptionsCount(0)
      showToast('Notification settings reset')
    } finally { setIsResettingNotifySettings(false) }
  }, [targetAccountId, showToast])

  const handleResetWebAuthorization = useCallback(async (hash: string | number) => {
    if (!targetAccountId || !window.guidegram?.resetWebAuthorization) return
    await window.guidegram.resetWebAuthorization(targetAccountId, hash)
    setWebAuthorizationsList((p) => p.filter((a) => a.hash !== hash))
    showToast('Website session disconnected')
  }, [targetAccountId, showToast])

  const handleResetAllWebAuthorizations = useCallback(async () => {
    if (!targetAccountId || !window.guidegram?.resetWebAuthorizations) return
    setIsResettingWebAuths(true)
    try {
      await window.guidegram.resetWebAuthorizations(targetAccountId)
      setWebAuthorizationsList([])
      showToast('All website sessions disconnected')
    } finally { setIsResettingWebAuths(false) }
  }, [targetAccountId, showToast])

  return {
    privacyData, setPrivacyData, isLoadingPrivacy, loadPrivacySettings,
    accountTTL, isLoadingTTL, isUpdatingTTL, ttlToast, handleUpdateAccountTTL,
    passkeysList, isLoadingPasskeys, notifyExceptionsCount, isLoadingNotifyExceptions,
    isResettingNotifySettings, handleResetNotifySettings,
    sensitiveContentEnabled, setSensitiveContentEnabled,
    archiveAndMuteNonContacts, setArchiveAndMuteNonContacts,
    webAuthorizationsList, isLoadingWebAuths, isResettingWebAuths,
    handleResetWebAuthorization, handleResetAllWebAuthorizations,
    connectedBotsList, setConnectedBotsList, isLoadingConnectedBots,
    twoFactorResetStatus, isResettingTwoFactor, handleResetTwoFactor, handleDeclineResetTwoFactor,
    toast, showToast,
  }
}
