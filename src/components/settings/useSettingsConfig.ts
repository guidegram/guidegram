import { useState, useEffect, useCallback } from 'react'
import {
  AccountInfo,
  AppConfig,
  PortableLocatorInfo,
  UpdateInfo,
  UpdateProgress,
} from '../../types/telegram'
import { MtprotoStatusSummary, SettingsDraft } from './types'
import {
  buildConfigUpdatePayload,
  INITIAL_SETTINGS_DRAFT,
  mergeConfigIntoDraft,
  syncAutoDownloadCloud,
} from './configHelpers'

export function useSettingsConfig(
  isOpen: boolean,
  accounts: AccountInfo[],
  onConfigUpdated?: (config: AppConfig) => void,
  onUpdateFound?: (info: UpdateInfo) => void
) {
  const [config, setConfig] = useState<AppConfig | null>(null)
  const [draft, setDraft] = useState<SettingsDraft>(INITIAL_SETTINGS_DRAFT)
  const [portablePath, setPortablePath] = useState('')
  const [portableLocator, setPortableLocator] = useState<PortableLocatorInfo | null>(null)
  const [appVersion, setAppVersion] = useState<string>(__APP_VERSION__)
  const [mtprotoStatus, setMtprotoStatus] = useState<MtprotoStatusSummary | null>(null)
  const [checkingUpdate, setCheckingUpdate] = useState(false)
  const [updateCheckResult, setUpdateCheckResult] = useState<string | null>(null)
  const [availableUpdate, setAvailableUpdate] = useState<UpdateInfo | null>(null)
  const [isInstallingUpdate, setIsInstallingUpdate] = useState(false)
  const [updateProgress, setUpdateProgress] = useState<UpdateProgress | null>(null)
  const [updateError, setUpdateError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  const updateDraft = useCallback((patch: Partial<SettingsDraft>) => {
    setDraft((prev) => ({ ...prev, ...patch }))
  }, [])

  useEffect(() => {
    if (!window.guidegram?.on) return
    const cleanup = window.guidegram.on('app:update-progress', (p: UpdateProgress) => {
      setUpdateProgress(p)
    })
    return () => {
      cleanup?.()
    }
  }, [])

  useEffect(() => {
    if (!isOpen) return
    window.guidegram?.getAppVersion?.().then((ver) => {
      if (ver) setAppVersion(ver)
    })
    window.guidegram?.getMtprotoStatus?.().then((st) => {
      if (st) setMtprotoStatus(st)
    })
    window.guidegram?.getConfig?.().then((cfg) => {
      if (!cfg) return
      setConfig(cfg)
      setDraft((prev) => mergeConfigIntoDraft(prev, cfg))
    })
    window.guidegram?.getPortableDataPath?.().then((p) => {
      if (p) {
        setPortablePath(p)
        setDraft((prev) => (prev.downloadsPath ? prev : { ...prev, downloadsPath: p }))
      }
    })
    window.guidegram?.getPortableLocator?.().then((info) => {
      if (info) setPortableLocator(info)
    })
  }, [isOpen])

  const handleManualCheckUpdates = useCallback(async () => {
    if (!window.guidegram?.checkForUpdates) return
    setCheckingUpdate(true)
    setUpdateCheckResult(null)
    setUpdateError(null)
    try {
      const res = await window.guidegram.checkForUpdates()
      if (res?.currentVersion) setAppVersion(res.currentVersion)
      if (res?.hasUpdate) {
        setAvailableUpdate(res)
        setUpdateCheckResult(`Update v${res.latestVersion} available`)
        onUpdateFound?.(res)
      } else {
        setAvailableUpdate(null)
        setUpdateCheckResult(`Guidegram is up to date (v${res?.currentVersion || appVersion}).`)
      }
    } catch {
      setUpdateError('Could not check for updates.')
    } finally {
      setCheckingUpdate(false)
    }
  }, [appVersion, onUpdateFound])

  const handleInstallUpdate = useCallback(async () => {
    if (!availableUpdate) return
    if (!availableUpdate.downloadUrl) {
      window.guidegram?.openExternal?.('https://github.com/guidegram/guidegram/releases/latest')
      return
    }
    if (!window.guidegram?.installUpdate) return
    setIsInstallingUpdate(true)
    setUpdateError(null)
    try {
      const res = await window.guidegram.installUpdate(availableUpdate.downloadUrl)
      if (!res?.success) {
        setUpdateError(res?.error || 'Failed to install update')
        setIsInstallingUpdate(false)
      }
    } catch (err: any) {
      setUpdateError(err?.message || 'Update failed')
      setIsInstallingUpdate(false)
    }
  }, [availableUpdate])

  const handleSave = useCallback(async () => {
    if (!window.guidegram) return
    const updated = await window.guidegram.updateConfig(buildConfigUpdatePayload(draft))
    setConfig(updated)
    onConfigUpdated?.(updated)
    syncAutoDownloadCloud(draft, accounts)
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }, [draft, accounts, onConfigUpdated])

  return {
    config,
    draft,
    updateDraft,
    portablePath,
    portableLocator,
    appVersion,
    mtprotoStatus,
    checkingUpdate,
    updateCheckResult,
    availableUpdate,
    isInstallingUpdate,
    updateProgress,
    updateError,
    saved,
    handleManualCheckUpdates,
    handleInstallUpdate,
    handleSave,
  }
}
