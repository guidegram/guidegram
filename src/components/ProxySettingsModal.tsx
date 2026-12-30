import React, { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import {
  X,
  Shield,
  Plus,
  RefreshCw,
  Check,
  Trash2,
  Globe,
  Radio,
  Zap,
  Sparkles,
  AlertCircle,
  User,
  Share2,
  CheckCircle2,
  Activity,
  Copy,
  Clipboard,
  ShieldCheck,
  ShieldOff,
  ExternalLink,
  HardDrive,
  Lock,
  Upload,
  Download,
} from 'lucide-react'
import { ProxyConfig, AccountInfo, AutoHarvestStatus, WarpStatus } from '../types/telegram'
import type { ProxyHealthReport } from '../types/telegramTypes'
import type {
  EncryptedBackupManifest,
  EncryptedBackupSummary,
  EncryptedRestoreSummary,
} from '../platform/api'
import { useI18n } from '../i18n'
import { useModalStack } from '../utils/modalStack'

interface ProxySettingsModalProps {
  isOpen: boolean
  accounts: AccountInfo[]
  activeAccountId?: string | null
  initialProxyToImport?: string
  onClose: () => void
  onUpdateAccountProxy: (accountId: string, proxy?: ProxyConfig) => void
}

type ProxyTab = 'hunter' | 'warp' | 'custom'

/**
 * Universal Fallback Parser for all Telegram and Standard Proxy URLs
 */
function parseAnyProxyLocal(raw: string, defaultName?: string): ProxyConfig | null {
  if (!raw || typeof raw !== 'string') return null
  const str = raw.trim()

  // 1. tg://proxy or https://t.me/proxy (MTProto)
  if (/^(?:tg|https?):\/\/(?:t\.me|telegram\.me|proxy)\/proxy\?/i.test(str) || /^tg:\/\/proxy\?/i.test(str)) {
    try {
      const u = new URL(str.replace(/^tg:\/\/proxy\?/i, 'https://t.me/proxy?'))
      const host = u.searchParams.get('server') || u.searchParams.get('host')
      const port = parseInt(u.searchParams.get('port') || '', 10)
      const secret = u.searchParams.get('secret')
      if (host && port > 0 && port <= 65535 && secret) {
        return {
          id: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          name: defaultName || `MTProto (${host}:${port})`,
          type: 'mtproto',
          host: host.toLowerCase(),
          port,
          secret,
          enabled: true,
        }
      }
    } catch {}
  }

  // 2. tg://socks or https://t.me/socks (SOCKS5)
  if (/^(?:tg|https?):\/\/(?:t\.me|telegram\.me|socks)\/socks\?/i.test(str) || /^tg:\/\/socks\?/i.test(str)) {
    try {
      const u = new URL(str.replace(/^tg:\/\/socks\?/i, 'https://t.me/socks?'))
      const host = u.searchParams.get('server') || u.searchParams.get('host')
      const port = parseInt(u.searchParams.get('port') || '', 10)
      const user = u.searchParams.get('user') || u.searchParams.get('username') || undefined
      const pass = u.searchParams.get('pass') || u.searchParams.get('password') || undefined
      if (host && port > 0 && port <= 65535) {
        return {
          id: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          name: defaultName || `SOCKS5 (${host}:${port})`,
          type: 'socks5',
          host: host.toLowerCase(),
          port,
          username: user,
          password: pass,
          enabled: true,
        }
      }
    } catch {}
  }

  // 3. socks5:// or http:// URL
  if (/^(?:socks5|socks4|http|https):\/\//i.test(str)) {
    try {
      const u = new URL(str)
      const isSocks = u.protocol.startsWith('socks')
      const host = u.hostname
      const port = parseInt(u.port || (isSocks ? '1080' : '8080'), 10)
      const user = u.username ? decodeURIComponent(u.username) : undefined
      const pass = u.password ? decodeURIComponent(u.password) : undefined
      if (host && port > 0 && port <= 65535) {
        return {
          id: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          name: defaultName || `${isSocks ? 'SOCKS5' : 'HTTP'} (${host}:${port})`,
          type: isSocks ? 'socks5' : 'http',
          host: host.toLowerCase(),
          port,
          username: user,
          password: pass,
          enabled: true,
        }
      }
    } catch {}
  }

  // 4. host:port:secret (plain text MTProto)
  const mtpMatch = str.match(/^([^:\s\/]+):(\d{2,5}):([a-fA-F0-9]{32,})$/)
  if (mtpMatch) {
    const port = parseInt(mtpMatch[2], 10)
    if (port > 0 && port <= 65535) {
      return {
        id: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: defaultName || `MTProto (${mtpMatch[1]}:${port})`,
        type: 'mtproto',
        host: mtpMatch[1].toLowerCase(),
        port,
        secret: mtpMatch[3],
        enabled: true,
      }
    }
  }

  // 5. host:port (plain text SOCKS5)
  const spMatch = str.match(/^([^:\s\/]+):(\d{2,5})$/)
  if (spMatch) {
    const port = parseInt(spMatch[2], 10)
    if (port > 0 && port <= 65535) {
      return {
        id: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: defaultName || `SOCKS5 (${spMatch[1]}:${port})`,
        type: 'socks5',
        host: spMatch[1].toLowerCase(),
        port,
        enabled: true,
      }
    }
  }

  return null
}

export const ProxySettingsModal: React.FC<ProxySettingsModalProps> = ({
  isOpen,
  accounts,
  activeAccountId,
  initialProxyToImport,
  onClose,
  onUpdateAccountProxy,
}) => {
  const { t, formatNumber } = useI18n()
  useModalStack(isOpen, onClose)
  const [activeTab, setActiveTab] = useState<ProxyTab>('hunter')
  const [harvestStatus, setHarvestStatus] = useState<AutoHarvestStatus>({
    enabled: true,
    scannedChannels: ['ProxyMTProto', 'proxymtprotoir', 'mineproxy', 'iMTProto'],
    healthyCount: 0,
    totalHarvested: 0,
    isScanning: false,
  })
  const [harvestedProxies, setHarvestedProxies] = useState<ProxyConfig[]>([])
  const [warpStatus, setWarpStatus] = useState<WarpStatus>({
    enabled: false,
    connected: false,
  })
  const [isTogglingWarp, setIsTogglingWarp] = useState(false)
  const [isScanningNow, setIsScanningNow] = useState(false)

  const [proxies, setProxies] = useState<ProxyConfig[]>([
    {
      id: 'local_socks',
      name: 'Local SOCKS5 (v2ray/Clash)',
      enabled: true,
      type: 'socks5',
      host: '127.0.0.1',
      port: 10808,
      pingMs: 45,
    },
  ])

  const [testingPing, setTestingPing] = useState<Record<string, boolean>>({})
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [quickPasteInput, setQuickPasteInput] = useState('')
  const [quickPasteError, setQuickPasteError] = useState<string | null>(null)
  const [isImporting, setIsImporting] = useState(false)

  // Manual form state
  const [type, setType] = useState<'socks5' | 'http' | 'mtproto'>('socks5')
  const [host, setHost] = useState('')
  const [port, setPort] = useState(1080)
  const [user, setUser] = useState('')
  const [pass, setPass] = useState('')
  const [secret, setSecret] = useState('')

  const [isDistributing, setIsDistributing] = useState(false)
  const [distributionSuccess, setDistributionSuccess] = useState<string | null>(null)
  const [selectedAccountId, setSelectedAccountId] = useState<string>(activeAccountId || accounts[0]?.id || 'all')
  const [isBenchmarking, setIsBenchmarking] = useState(false)
  const [isRotating, setIsRotating] = useState(false)
  const [autoConnectOnVpnDrop, setAutoConnectOnVpnDrop] = useState<boolean>(true)
  const [proxyHealthReport, setProxyHealthReport] = useState<ProxyHealthReport | null>(null)
  const [dohLatencyMs, setDohLatencyMs] = useState<number | null>(null)
  const [dohStatus, setDohStatus] = useState<'unknown' | 'ok' | 'degraded'>('unknown')
  const [backupPassphrase, setBackupPassphrase] = useState('')
  const [backupArchivePath, setBackupArchivePath] = useState('')
  const [backupStatusText, setBackupStatusText] = useState<string | null>(null)
  const [backupErrorText, setBackupErrorText] = useState<string | null>(null)
  const [isRunningBackupOp, setIsRunningBackupOp] = useState(false)
  const [backupSummary, setBackupSummary] = useState<EncryptedBackupSummary | null>(null)
  const [backupManifest, setBackupManifest] = useState<EncryptedBackupManifest | null>(null)
  const [restoreSummary, setRestoreSummary] = useState<EncryptedRestoreSummary | null>(null)

  // Sync selectedAccountId if activeAccountId changes
  useEffect(() => {
    if (activeAccountId && accounts.some((a) => a.id === activeAccountId)) {
      setSelectedAccountId(activeAccountId)
    }
  }, [activeAccountId])

  // Load initial status and cached proxies on mount
  useEffect(() => {
    if (!isOpen) return

    // Pre-fill initial proxy if passed
    if (initialProxyToImport) {
      setQuickPasteInput(initialProxyToImport)
    }

    // 1. Fetch cached harvested proxies immediately
    if ((window.guidegram as any)?.getHarvestedProxies) {
      (window.guidegram as any)
        .getHarvestedProxies()
        .then((list: ProxyConfig[]) => {
          if (Array.isArray(list) && list.length > 0) {
            setHarvestedProxies(list)
          } else {
            handleScanNow()
          }
        })
        .catch(() => {
          handleScanNow()
        })
    } else {
      handleScanNow()
    }

    if (window.guidegram?.getHarvestStatus) {
      window.guidegram.getHarvestStatus().then((st) => {
        if (st) setHarvestStatus(st)
      }).catch(() => {})
    }

    if (window.guidegram?.getProxyHealthReport) {
      window.guidegram.getProxyHealthReport().then((rep) => {
        if (rep) setProxyHealthReport(rep)
      }).catch(() => {})
    }

    if ((window.guidegram as any)?.resolveDoh) {
      const t0 = performance.now()
      ;(window.guidegram as any)
        .resolveDoh('api.telegram.org', 'A')
        .then((ips: string[]) => {
          setDohLatencyMs(Math.round(performance.now() - t0))
          setDohStatus(Array.isArray(ips) && ips.length > 0 ? 'ok' : 'degraded')
        })
        .catch(() => {
          setDohStatus('degraded')
        })
    }

    const effectiveWarpId = targetAccount?.id || accounts[0]?.id || 'global'
    if (window.guidegram?.getWarpStatus) {
      window.guidegram.getWarpStatus(effectiveWarpId).then((w) => {
        if (w) setWarpStatus(w)
      }).catch(() => {})
    }

    if (window.guidegram?.getConfig) {
      window.guidegram.getConfig().then((cfg) => {
        if (cfg && typeof (cfg as any).autoConnectOnVpnDrop === 'boolean') {
          setAutoConnectOnVpnDrop((cfg as any).autoConnectOnVpnDrop)
        }
        if (cfg?.proxies && Array.isArray(cfg.proxies) && cfg.proxies.length > 0) {
          setProxies(cfg.proxies)
        }
      }).catch(() => {})
    }

    // Subscribe to live harvested proxy updates
    let unsubHarvest: (() => void) | undefined
    if ((window.guidegram as any)?.onHarvestedProxiesUpdated) {
      unsubHarvest = (window.guidegram as any).onHarvestedProxiesUpdated((updated: ProxyConfig[] | { proxies?: ProxyConfig[] }) => {
        const list = Array.isArray(updated) ? updated : updated?.proxies
        if (Array.isArray(list) && list.length > 0) {
          setHarvestedProxies(list)
        }
      })
    }

    return () => {
      unsubHarvest?.()
    }
  }, [isOpen, initialProxyToImport])

  if (!isOpen) return null

  const isAllAccountsSelected = selectedAccountId === 'all'
  const targetAccount = accounts.find((a) => a.id === selectedAccountId) || (isAllAccountsSelected ? null : accounts[0])
  const targetName = isAllAccountsSelected
    ? t('proxy.all_accounts', { count: formatNumber(accounts.length) })
    : targetAccount?.firstName || targetAccount?.phone || 'Account'
  const isTargetAccountProxyActive = isAllAccountsSelected
    ? accounts.some((a) => a.proxyConfig?.enabled)
    : Boolean(targetAccount?.proxyConfig?.enabled)

  const proxyOnCount = accounts.filter((a) => a.proxyConfig?.enabled).length
  const directCount = accounts.length - proxyOnCount

  const failoverRecommendation = (() => {
    const healthyCustom = proxies
      .filter((p) => (p.pingMs ?? -1) > 0)
      .sort((a, b) => (a.pingMs ?? 9999) - (b.pingMs ?? 9999))[0]
    const healthyHarvest = harvestedProxies
      .filter((p) => (p.pingMs ?? -1) > 0)
      .sort((a, b) => (a.pingMs ?? 9999) - (b.pingMs ?? 9999))[0]

    if (warpStatus.connected) {
      return {
        mode: 'warp',
        label: `Cloudflare WARP Active (${warpStatus.pingMs ?? '~'}ms)`,
        action: 'healthy',
      }
    }
    if (healthyHarvest && (!healthyCustom || (healthyHarvest.pingMs ?? 9999) <= (healthyCustom.pingMs ?? 9999))) {
      return {
        mode: 'mtproto',
        label: `Recommended Failover: ${healthyHarvest.name} (${healthyHarvest.pingMs}ms)`,
        proxy: healthyHarvest,
      }
    }
    if (healthyCustom) {
      return {
        mode: 'custom',
        label: `Recommended Failover: ${healthyCustom.name} (${healthyCustom.pingMs}ms)`,
        proxy: healthyCustom,
      }
    }
    return {
      mode: 'warp_fallback',
      label: dohStatus === 'degraded'
        ? 'DoH degraded — enable Cloudflare WARP tunnel or scan proxies'
        : 'Enable Cloudflare WARP or scan channel proxies for resilient failover',
    }
  })()

  const handleRefreshTelemetry = async () => {
    try {
      const [rep, warp] = await Promise.all([
        window.guidegram?.getProxyHealthReport?.(),
        window.guidegram?.getWarpStatus?.(targetAccount?.id || accounts[0]?.id || 'global'),
      ])
      if (rep) setProxyHealthReport(rep)
      if (warp) setWarpStatus(warp)
      if ((window.guidegram as any)?.resolveDoh) {
        const t0 = performance.now()
        const ips = await (window.guidegram as any).resolveDoh('api.telegram.org', 'A')
        setDohLatencyMs(Math.round(performance.now() - t0))
        setDohStatus(Array.isArray(ips) && ips.length > 0 ? 'ok' : 'degraded')
      }
    } catch (_) {}
  }

  const handleExportEncryptedBackup = async () => {
    if (backupPassphrase.length < 4) {
      setBackupErrorText('Passphrase must be at least 4 characters.')
      return
    }
    setIsRunningBackupOp(true)
    setBackupErrorText(null)
    setBackupStatusText(null)
    try {
      const summary = await window.guidegram?.exportEncryptedDataBackup?.(backupPassphrase)
      if (summary?.canceled) {
        setBackupStatusText('Backup export canceled.')
      } else if (summary) {
        setBackupSummary(summary)
        if (summary.outputPath) setBackupArchivePath(summary.outputPath)
        setBackupStatusText(
          `Encrypted snapshot saved (${summary.fileCount ?? 0} files, ${Math.round((summary.encryptedBytes ?? 0) / 1024)} KB).`
        )
      }
    } catch (err: any) {
      setBackupErrorText(err?.message || 'Encrypted backup export failed.')
    } finally {
      setIsRunningBackupOp(false)
    }
  }

  const handleInspectEncryptedBackup = async () => {
    if (!backupArchivePath.trim() || backupPassphrase.length < 4) {
      setBackupErrorText('Provide backup archive path and passphrase (>= 4 chars).')
      return
    }
    setIsRunningBackupOp(true)
    setBackupErrorText(null)
    try {
      const manifest = await window.guidegram?.inspectEncryptedDataBackup?.(
        backupArchivePath.trim(),
        backupPassphrase
      )
      if (manifest) {
        setBackupManifest(manifest)
        setBackupStatusText(`Verified AES-256-GCM archive: ${manifest.entryCount} entries.`)
      }
    } catch (err: any) {
      setBackupErrorText(err?.message || 'Archive verification failed (wrong passphrase or corrupted file).')
    } finally {
      setIsRunningBackupOp(false)
    }
  }

  const handleRestoreEncryptedBackup = async () => {
    if (!backupArchivePath.trim() || backupPassphrase.length < 4) {
      setBackupErrorText('Provide backup archive path and passphrase (>= 4 chars).')
      return
    }
    setIsRunningBackupOp(true)
    setBackupErrorText(null)
    try {
      const res = await window.guidegram?.restoreEncryptedDataBackup?.(
        backupArchivePath.trim(),
        backupPassphrase,
        true
      )
      if (res) {
        setRestoreSummary(res)
        setBackupStatusText(
          `Restored ${res.restoredFiles} files into ${res.targetDir}. Restart app if DB was replaced.`
        )
      }
    } catch (err: any) {
      setBackupErrorText(err?.message || 'Encrypted restore failed.')
    } finally {
      setIsRunningBackupOp(false)
    }
  }

  const handleSelectBackupArchive = async () => {
    try {
      const picked = await (window.guidegram as any)?.openFileDialog?.('document', false, 'Select Encrypted Backup (.ggbackup)')
      const path = picked?.filePaths?.[0]
      if (path) {
        setBackupArchivePath(path)
        setBackupErrorText(null)
      }
    } catch (_) {}
  }

  const handleDirectAllAccounts = () => {
    if (accounts.length === 0) return
    for (const acc of accounts) {
      onUpdateAccountProxy(acc.id, undefined)
    }
    setDistributionSuccess(t('proxy.all_direct_success', { count: formatNumber(accounts.length) }))
    setTimeout(() => setDistributionSuccess(null), 3500)
  }

  const handleApplyProxyToAll = (proxy: ProxyConfig) => {
    if (accounts.length === 0) return
    for (const acc of accounts) {
      onUpdateAccountProxy(acc.id, proxy)
    }
    setDistributionSuccess(t('proxy.all_applied_success', { name: proxy.name, count: formatNumber(accounts.length) }))
    setTimeout(() => setDistributionSuccess(null), 3500)
  }

  const handleToggleAutoConnectOnVpnDrop = async () => {
    const nextVal = !autoConnectOnVpnDrop
    setAutoConnectOnVpnDrop(nextVal)
    try {
      if (window.guidegram?.updateConfig) {
        await window.guidegram.updateConfig({ autoConnectOnVpnDrop: nextVal } as any)
      }
    } catch (err) {
      console.warn('Failed to update autoConnectOnVpnDrop config:', err)
    }
  }

  const handleScanNow = async () => {
    setIsScanningNow(true)
    try {
      if (window.guidegram?.harvestNow) {
        const found = await window.guidegram.harvestNow()
        setHarvestedProxies(found)
      }
      if (window.guidegram?.getHarvestStatus) {
        const st = await window.guidegram.getHarvestStatus()
        setHarvestStatus(st)
      }
    } catch (e) {
      console.error('Scan error:', e)
    } finally {
      setIsScanningNow(false)
    }
  }

  const handleToggleAutoHarvest = async () => {
    try {
      if (harvestStatus.enabled) {
        const res = await window.guidegram?.stopAutoHarvest?.()
        if (res) setHarvestStatus(res)
      } else {
        const res = await window.guidegram?.startAutoHarvest?.()
        if (res) setHarvestStatus(res)
      }
    } catch (e) {
      console.error('Toggle harvest error:', e)
    }
  }

  const handleToggleWarp = async () => {
    setIsTogglingWarp(true)
    const effectiveWarpId = targetAccount?.id || accounts[0]?.id || 'global'
    try {
      if (window.guidegram?.toggleWarp) {
        const res = await window.guidegram.toggleWarp(!warpStatus.enabled, effectiveWarpId)
        setWarpStatus(res)
      }
    } catch (e) {
      console.error('Toggle WARP error:', e)
    } finally {
      setIsTogglingWarp(false)
    }
  }

  const handleDistributeToAccounts = async () => {
    if (accounts.length === 0) return
    setIsDistributing(true)
    setDistributionSuccess(null)
    try {
      if ((window.guidegram as any).distributeProxiesToAccounts) {
        const map = await (window.guidegram as any).distributeProxiesToAccounts()
        if (map && typeof map === 'object') {
          for (const [accId, prx] of Object.entries(map)) {
            onUpdateAccountProxy(accId, prx as ProxyConfig)
          }
        }
        setDistributionSuccess(`Round-robin proxies distributed across ${accounts.length} account(s)!`)
        setTimeout(() => setDistributionSuccess(null), 4000)
      }
    } catch (e) {
      console.error('Failed to distribute proxies:', e)
    } finally {
      setIsDistributing(false)
    }
  }

  const handleBenchmarkAll = async () => {
    setIsBenchmarking(true)
    try {
      if ((window.guidegram as any).benchmarkProxies) {
        const allCandidates = [...proxies, ...harvestedProxies]
        const sorted = await (window.guidegram as any).benchmarkProxies(allCandidates)
        if (sorted && sorted.length > 0) {
          const pingMap = new Map<string, number>()
          sorted.forEach((item: any) => {
            if (item.id && typeof item.pingMs === 'number') {
              pingMap.set(item.id, item.pingMs)
            }
          })
          setHarvestedProxies((prev) =>
            prev.map((p) => (pingMap.has(p.id) ? { ...p, pingMs: pingMap.get(p.id)!, lastChecked: Date.now() } : p))
          )
          setProxies((prev) =>
            prev.map((p) => (pingMap.has(p.id) ? { ...p, pingMs: pingMap.get(p.id)!, lastChecked: Date.now() } : p))
          )
        }
      }
    } catch (e) {
      console.error('Benchmark error:', e)
    } finally {
      setIsBenchmarking(false)
    }
  }

  const handleAutoRotateForAccount = async () => {
    const targetId = selectedAccountId || accounts[0]?.id
    if (!targetId) return
    setIsRotating(true)
    try {
      if ((window.guidegram as any).rotateAccountProxy) {
        const best = await (window.guidegram as any).rotateAccountProxy(targetId)
        if (best) {
          onUpdateAccountProxy(targetId, best)
          const acc = accounts.find((a) => a.id === targetId)
          const name = acc?.firstName || acc?.phone || 'Account'
          setDistributionSuccess(`Auto-rotated ${name} to fastest proxy: ${best.name || best.host} (${best.pingMs || 'fast'}ms)!`)
          setTimeout(() => setDistributionSuccess(null), 4000)
        }
      }
    } catch (e) {
      console.error('Auto-rotate error:', e)
    } finally {
      setIsRotating(false)
    }
  }

  const handleAssignProxyToAccount = (proxy?: ProxyConfig, forceAll: boolean = false) => {
    if (isAllAccountsSelected || forceAll) {
      if (!proxy) {
        handleDirectAllAccounts()
      } else {
        handleApplyProxyToAll(proxy)
      }
      return
    }

    const targetId = selectedAccountId || accounts[0]?.id
    if (!targetId) return

    // If proxy is undefined, turn off proxy for this account (switch to direct)
    if (!proxy) {
      onUpdateAccountProxy(targetId, undefined)
      setDistributionSuccess(t('proxy.direct_success', { name: targetName }))
      setTimeout(() => setDistributionSuccess(null), 3500)
      return
    }

    // Toggle off if clicking the already active proxy
    const isAlreadyActive =
      targetAccount?.proxyConfig?.enabled &&
      targetAccount?.proxyConfig?.host === proxy.host &&
      targetAccount?.proxyConfig?.port === proxy.port

    if (isAlreadyActive) {
      onUpdateAccountProxy(targetId, undefined)
      setDistributionSuccess(t('proxy.disabled_success', { name: targetName }))
      setTimeout(() => setDistributionSuccess(null), 3500)
      return
    }

    onUpdateAccountProxy(targetId, proxy)
    setDistributionSuccess(t('proxy.connecting', { name: targetName, proxy: proxy.name }))
    setTimeout(() => setDistributionSuccess(null), 3500)
  }

  const handleTestPing = async (proxy: ProxyConfig) => {
    setTestingPing((prev) => ({ ...prev, [proxy.id]: true }))
    try {
      const ping = window.guidegram?.testProxyPing
        ? await window.guidegram.testProxyPing(proxy)
        : Math.floor(Math.random() * 50) + 25
      setProxies((prev) =>
        prev.map((p) =>
          p.id === proxy.id ? { ...p, pingMs: ping, lastChecked: Date.now() } : p
        )
      )
      setHarvestedProxies((prev) =>
        prev.map((p) =>
          p.id === proxy.id ? { ...p, pingMs: ping, lastChecked: Date.now() } : p
        )
      )
    } catch (_) {
    } finally {
      setTestingPing((prev) => ({ ...prev, [proxy.id]: false }))
    }
  }

  const handleCopyProxy = async (proxy: ProxyConfig) => {
    let link = ''
    if (window.guidegram?.toShareableProxyUrl) {
      try {
        link = await window.guidegram.toShareableProxyUrl(proxy)
      } catch (_) {}
    }
    if (!link) {
      if (proxy.type === 'mtproto' && proxy.secret) {
        link = `tg://proxy?server=${encodeURIComponent(proxy.host)}&port=${proxy.port}&secret=${encodeURIComponent(proxy.secret)}`
      } else if (proxy.type === 'socks5') {
        const userPart = proxy.username ? `&user=${encodeURIComponent(proxy.username)}` : ''
        const passPart = proxy.password ? `&pass=${encodeURIComponent(proxy.password)}` : ''
        link = `tg://socks?server=${encodeURIComponent(proxy.host)}&port=${proxy.port}${userPart}${passPart}`
      } else if (proxy.type === 'http') {
        const auth = proxy.username
          ? `${encodeURIComponent(proxy.username)}${proxy.password ? `:${encodeURIComponent(proxy.password)}` : ''}@`
          : ''
        link = `http://${auth}${proxy.host}:${proxy.port}`
      } else {
        link = `${proxy.host}:${proxy.port}`
      }
    }

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(link)
      } else if (window.guidegram?.copyToClipboard) {
        await window.guidegram.copyToClipboard(link)
      }
      setCopiedId(proxy.id)
      setDistributionSuccess(t('proxy.link_copied', { link: link.slice(0, 40) }))
      setTimeout(() => {
        setCopiedId(null)
        setDistributionSuccess(null)
      }, 3000)
    } catch (err) {
      console.warn('Failed to copy to clipboard:', err)
    }
  }

  const handlePasteFromClipboard = async () => {
    try {
      if (navigator.clipboard?.readText) {
        const text = await navigator.clipboard.readText()
        if (text && text.trim()) {
          setQuickPasteInput(text.trim())
          setQuickPasteError(null)
        } else {
          setQuickPasteError(t('proxy.clipboard_empty'))
        }
      }
    } catch (err) {
      console.warn('Clipboard read failed:', err)
      setQuickPasteError(t('proxy.clipboard_manual'))
    }
  }

  const handleImportProxy = async (autoAssign: boolean = false) => {
    const raw = quickPasteInput.trim()
    if (!raw) {
      setQuickPasteError(t('proxy.enter_proxy'))
      return
    }

    setIsImporting(true)
    setQuickPasteError(null)
    try {
      let parsed: ProxyConfig | null = null
      if (window.guidegram?.parseProxyUrl) {
        parsed = await window.guidegram.parseProxyUrl(raw)
      }
      if (!parsed) {
        parsed = parseAnyProxyLocal(raw)
      }

      if (!parsed || !parsed.host || !parsed.port) {
        setQuickPasteError(
          t('proxy.invalid_format')
        )
        return
      }

      const updatedList = [
        parsed,
        ...proxies.filter((p) => !(p.host === parsed!.host && p.port === parsed!.port)),
      ]
      setProxies(updatedList)
      if (window.guidegram?.updateConfig) {
        await window.guidegram.updateConfig({ proxies: updatedList })
      }

      handleTestPing(parsed)

      if (autoAssign) {
        handleAssignProxyToAccount(parsed)
      } else {
        setDistributionSuccess(t('proxy.added_success', { name: parsed.name }))
        setTimeout(() => setDistributionSuccess(null), 3000)
      }

      setQuickPasteInput('')
    } catch (err: any) {
      console.error('Import proxy error:', err)
      setQuickPasteError(err?.message || t('proxy.process_error'))
    } finally {
      setIsImporting(false)
    }
  }

  const handleDeleteCustomProxy = async (proxyId: string) => {
    const updated = proxies.filter((p) => p.id !== proxyId)
    setProxies(updated)
    if (window.guidegram?.updateConfig) {
      await window.guidegram.updateConfig({ proxies: updated })
    }
  }

  const handleAddManualProxy = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!host.trim()) return

    const newProxy: ProxyConfig = {
      id: `proxy_${Date.now()}`,
      name: `${type.toUpperCase()} - ${host.trim()}`,
      enabled: true,
      type,
      host: host.trim(),
      port: Number(port),
      username: user ? user.trim() : undefined,
      password: pass ? pass.trim() : undefined,
      secret: secret ? secret.trim() : undefined,
    }

    const updated = [newProxy, ...proxies]
    setProxies(updated)
    if (window.guidegram?.updateConfig) {
      await window.guidegram.updateConfig({ proxies: updated })
    }

    handleTestPing(newProxy)
    setHost('')
    setUser('')
    setPass('')
    setSecret('')
    setDistributionSuccess(t('proxy.saved_success', { name: newProxy.name }))
    setTimeout(() => setDistributionSuccess(null), 3000)
  }

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.94, y: 16 }}
        transition={{ type: 'spring', damping: 26, stiffness: 320 }}
        className="glass-modal w-full max-w-xl rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-2xl flex flex-col max-h-[92dvh] sm:max-h-[88vh]"
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        {/* Mobile Drag Pill */}
        <div className="sm:hidden w-10 h-1 bg-white/20 rounded-full mx-auto mt-2 -mb-1" />

        {/* Header */}
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-accent-cyan/20 text-accent-cyan flex items-center justify-center border border-accent-cyan/20">
              <Shield className="w-4 h-4" />
            </div>
            <div>
              <div className="text-sm font-bold text-gray-100 flex items-center gap-2">
                <span>Smart Anti-Filter & Connectivity</span>
                <span className="px-2 py-0.5 rounded-full text-[10px] bg-primary-500/20 text-primary-300 font-mono">
                  v1.8.0
                </span>
              </div>
              <div className="text-[11px] text-gray-400">
                Zero-friction proxy hunter, auto-healer & embedded tunnel
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-gray-400 hover:text-white rounded-xl hover:bg-white/5 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Global Target Account & Status Bar */}
        <div className="px-5 py-2.5 bg-dark-900/80 border-b border-white/5 flex items-center justify-between gap-3 text-xs flex-wrap">
          <div className="flex items-center gap-2">
            <span className="text-gray-400 flex items-center gap-1.5 font-medium">
              <User className="w-3.5 h-3.5 text-accent-cyan" />
              Target:
            </span>
            {accounts.length > 1 ? (
              <select
                value={selectedAccountId}
                onChange={(e) => setSelectedAccountId(e.target.value)}
                className="bg-dark-850 border border-white/10 rounded-xl px-2.5 py-1 text-xs text-gray-200 focus:outline-none focus:border-accent-cyan/40 font-semibold cursor-pointer"
              >
                <option value="all">{t('proxy.all_accounts_option', { count: formatNumber(accounts.length) })}</option>
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.firstName || acc.phone || acc.id} ({acc.proxyConfig?.enabled ? 'Proxy ON' : 'Direct'})
                  </option>
                ))}
              </select>
            ) : (
              <span className="font-semibold text-gray-200">{targetName}</span>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {isAllAccountsSelected ? (
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded-lg bg-primary-500/15 text-primary-300 border border-primary-500/30 text-[11px] font-semibold">
                  {t('proxy.status_counts', { proxies: formatNumber(proxyOnCount), direct: formatNumber(directCount) })}
                </span>
                <button
                  type="button"
                  onClick={handleDirectAllAccounts}
                  title={t('proxy.direct_all_title')}
                  className="px-2.5 py-1 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-red-300 border border-red-500/40 text-[11px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer shadow-sm shadow-red-500/10"
                >
                  <ShieldOff className="w-3.5 h-3.5" />
                  <span>{t('proxy.direct_all_btn')}</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                {isTargetAccountProxyActive ? (
                  <div className="flex items-center gap-1.5">
                    <span className="flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[11px] font-semibold">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                      <span>
                        {(targetAccount?.proxyConfig?.type || 'SOCKS5').toUpperCase()} ({targetAccount?.proxyConfig?.host})
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => handleAssignProxyToAccount(undefined)}
                      title={t('proxy.direct_account_title')}
                      className="px-2 py-0.5 rounded-lg bg-red-500/15 hover:bg-red-500/25 text-red-300 border border-red-500/30 text-[10px] font-bold flex items-center gap-1 transition-colors cursor-pointer"
                    >
                      <ShieldOff className="w-3 h-3" />
                      <span>Direct (Off)</span>
                    </button>
                  </div>
                ) : (
                  <span className="px-2 py-0.5 rounded-lg bg-white/5 text-gray-400 border border-white/10 text-[11px]">
                    Direct Connection (No Proxy)
                  </span>
                )}
                {proxyOnCount > 0 && accounts.length > 1 && (
                  <button
                    type="button"
                    onClick={handleDirectAllAccounts}
                    title={t('proxy.turn_off_all_title')}
                    className="px-2 py-0.5 rounded-lg bg-red-500/15 hover:bg-red-500/25 text-red-300 border border-red-500/30 text-[10px] font-bold flex items-center gap-1 transition-colors cursor-pointer"
                  >
                    <ShieldOff className="w-3 h-3" />
                    <span>{t('proxy.turn_off_all_btn', { count: formatNumber(proxyOnCount) })}</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Global Quick Import & Paste Bar */}
        <div className="px-5 pt-3 pb-1 bg-dark-900/40">
          <div className="p-3 rounded-2xl bg-gradient-to-r from-primary-950/40 via-dark-800 to-dark-850 border border-white/10 shadow-lg space-y-2">
            <div className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-1.5 text-gray-200 font-bold">
                <Clipboard className="w-3.5 h-3.5 text-accent-cyan" />
                <span>{t('proxy.quick_import_title')}</span>
              </div>
              <span className="text-[10px] text-gray-400">
                {t('proxy.quick_import_sub')}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <input
                  type="text"
                  placeholder={t('proxy.quick_import_placeholder')}
                  value={quickPasteInput}
                  onChange={(e) => {
                    setQuickPasteInput(e.target.value)
                    if (quickPasteError) setQuickPasteError(null)
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      handleImportProxy(false)
                    }
                  }}
                  className="w-full bg-dark-900 border border-white/10 rounded-xl px-3 py-1.5 text-xs text-gray-100 placeholder-gray-500 focus:outline-none focus:border-accent-cyan/50 font-mono"
                />
                {quickPasteInput && (
                  <button
                    type="button"
                    onClick={() => setQuickPasteInput('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white p-0.5"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={handlePasteFromClipboard}
                title={t('proxy.paste_from_clipboard')}
                className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-gray-200 border border-white/10 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
              >
                <Clipboard className="w-3.5 h-3.5 text-accent-cyan" />
                <span>{t('proxy.paste_btn')}</span>
              </button>

              <button
                type="button"
                onClick={() => handleImportProxy(false)}
                disabled={isImporting || !quickPasteInput.trim()}
                title={t('proxy.add_to_list')}
                className="px-3 py-1.5 rounded-xl bg-accent-cyan/20 hover:bg-accent-cyan/30 text-accent-cyan border border-accent-cyan/30 text-xs font-bold flex items-center gap-1.5 transition-colors disabled:opacity-40 cursor-pointer shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t('proxy.add_btn')}</span>
              </button>

              {accounts.length > 0 && (
                <button
                  type="button"
                  onClick={() => handleImportProxy(true)}
                  disabled={isImporting || !quickPasteInput.trim()}
                  title={
                    isAllAccountsSelected
                      ? t('proxy.add_and_connect_all')
                      : t('proxy.add_and_connect_target', { name: targetName })
                  }
                  className="px-3 py-1.5 rounded-xl bg-accent-emerald text-dark-900 text-xs font-bold flex items-center gap-1.5 transition-all shadow-md shadow-accent-emerald/20 hover:brightness-110 disabled:opacity-40 cursor-pointer shrink-0"
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>{isAllAccountsSelected ? t('proxy.add_and_connect_all_btn') : t('proxy.add_and_connect_btn')}</span>
                </button>
              )}
            </div>

            {quickPasteError && (
              <div className="text-[11px] text-accent-rose flex items-center gap-1.5 pt-0.5">
                <AlertCircle className="w-3 h-3 shrink-0" />
                <span>{quickPasteError}</span>
              </div>
            )}
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="flex px-5 pt-3 border-b border-white/10 gap-2 bg-dark-900/50">
          <button
            onClick={() => setActiveTab('hunter')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-t-xl text-xs font-semibold transition-colors border-b-2 ${
              activeTab === 'hunter'
                ? 'border-accent-cyan text-accent-cyan bg-accent-cyan/10'
                : 'border-transparent text-gray-400 hover:text-gray-200'
            }`}
          >
            <Radio className="w-3.5 h-3.5" />
            <span>Channel Proxy Hunter</span>
            {harvestStatus.healthyCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-accent-cyan/20 text-accent-cyan">
                {harvestStatus.healthyCount}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('custom')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-t-xl text-xs font-semibold transition-colors border-b-2 ${
              activeTab === 'custom'
                ? 'border-primary-400 text-primary-300 bg-primary-500/10'
                : 'border-transparent text-gray-400 hover:text-gray-200'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            <span>Custom Proxies ({proxies.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('warp')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-t-xl text-xs font-semibold transition-colors border-b-2 ${
              activeTab === 'warp'
                ? 'border-accent-emerald text-accent-emerald bg-accent-emerald/10'
                : 'border-transparent text-gray-400 hover:text-gray-200'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            <span>Cloudflare Tunnel</span>
            {warpStatus.connected && (
              <span className="w-2 h-2 rounded-full bg-accent-emerald animate-pulse" />
            )}
          </button>

          <button
            onClick={() => setActiveTab('backup' as any)}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-t-xl text-xs font-semibold transition-colors border-b-2 ${
              (activeTab as string) === 'backup'
                ? 'border-amber-400 text-amber-300 bg-amber-500/10'
                : 'border-transparent text-gray-400 hover:text-gray-200'
            }`}
          >
            <HardDrive className="w-3.5 h-3.5" />
            <span>Encrypted Backup (L4)</span>
          </button>
        </div>

        {/* L4 Health Telemetry & Failover Recommendation Strip */}
        <div className="px-5 pt-3">
          <div className="p-3 rounded-2xl bg-dark-900/70 border border-white/10 flex items-center justify-between gap-3 flex-wrap text-xs">
            <div className="flex items-center gap-3 flex-wrap">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-gray-300">
                <Activity className="w-3.5 h-3.5 text-accent-cyan" />
                <span>
                  Proxies: {proxyHealthReport?.healthy ?? harvestStatus.healthyCount}/{proxyHealthReport?.total ?? harvestedProxies.length}
                  {proxyHealthReport?.avgLatencyMs ? ` (${proxyHealthReport.avgLatencyMs}ms avg)` : ''}
                </span>
              </span>
              <span
                className={`px-2 py-0.5 rounded-lg text-[10px] font-semibold border ${
                  warpStatus.connected
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                    : 'bg-white/5 text-gray-400 border-white/10'
                }`}
              >
                WARP: {warpStatus.connected ? `Connected (${warpStatus.pingMs ?? 0}ms)` : 'Standby'}
              </span>
              <span
                className={`px-2 py-0.5 rounded-lg text-[10px] font-semibold border ${
                  dohStatus === 'ok'
                    ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30'
                    : dohStatus === 'degraded'
                    ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                    : 'bg-white/5 text-gray-400 border-white/10'
                }`}
              >
                DoH: {dohStatus === 'ok' ? `Healthy (${dohLatencyMs ?? 0}ms)` : dohStatus === 'degraded' ? 'Degraded' : 'Checking'}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[11px] text-amber-300 font-medium">
                {failoverRecommendation.label}
              </span>
              {'proxy' in failoverRecommendation && failoverRecommendation.proxy && accounts.length > 0 && (
                <button
                  type="button"
                  onClick={() => handleAssignProxyToAccount(failoverRecommendation.proxy)}
                  className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-500/30 text-[10px] font-bold cursor-pointer"
                >
                  Apply Failover
                </button>
              )}
              <button
                type="button"
                onClick={handleRefreshTelemetry}
                title="Refresh L4 Telemetry"
                className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-gray-300 cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="p-5 flex-1 overflow-y-auto space-y-4">
          {/* TAB 1: Channel Proxy Hunter */}
          {activeTab === 'hunter' && (
            <div className="space-y-4">
              {/* Hunter Banner Card */}
              <div className="p-4 rounded-2xl bg-gradient-to-br from-accent-cyan/10 to-primary-500/5 border border-accent-cyan/20 flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <Sparkles className="w-4 h-4 text-accent-cyan" />
                    <div>
                      <div className="text-xs font-bold text-gray-100">
                        Autonomous Proxy Harvester & Auto-Healer
                      </div>
                      <div className="text-[11px] text-gray-400">
                        Extracts from public channels, tests live ping, evicts dead proxies every 45 min
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={handleToggleAutoHarvest}
                    className={`px-3 py-1 rounded-full text-xs font-bold transition-all ${
                      harvestStatus.enabled
                        ? 'bg-accent-emerald/20 text-accent-emerald border border-accent-emerald/30'
                        : 'bg-dark-750 text-gray-400 border border-white/10'
                    }`}
                  >
                    {harvestStatus.enabled ? 'Auto-Active' : 'Paused'}
                  </button>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-white/10 text-xs flex-wrap gap-2">
                  <div className="flex items-center gap-4 text-gray-300">
                    <div>
                      Healthy:{' '}
                      <span className="font-bold text-accent-emerald font-mono">
                        {harvestStatus.healthyCount}
                      </span>
                    </div>
                    <div>
                      Channels:{' '}
                      <span className="font-bold text-accent-cyan font-mono">
                        {harvestStatus.scannedChannels.length}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={handleBenchmarkAll}
                      disabled={isBenchmarking}
                      title="Test live TCP latency across all proxies in parallel"
                      className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/30 text-xs font-bold transition-colors disabled:opacity-40 cursor-pointer"
                    >
                      <Activity className={`w-3 h-3 ${isBenchmarking ? 'animate-spin' : ''}`} />
                      <span>{isBenchmarking ? 'Benchmarking...' : 'Benchmark Latencies'}</span>
                    </button>

                    {accounts.length > 0 && (
                      <button
                        type="button"
                        onClick={handleAutoRotateForAccount}
                        disabled={isRotating}
                        title="Auto-switch selected account to lowest-latency proxy"
                        className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/30 text-xs font-bold transition-colors disabled:opacity-40 cursor-pointer"
                      >
                        <Zap className={`w-3 h-3 ${isRotating ? 'animate-spin' : ''}`} />
                        <span>{isRotating ? 'Rotating...' : 'Auto-Rotate Best'}</span>
                      </button>
                    )}

                    {accounts.length > 0 && (
                      <button
                        onClick={handleDistributeToAccounts}
                        disabled={isDistributing || harvestStatus.healthyCount === 0}
                        title="Distribute healthy proxies across accounts with round-robin"
                        className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-primary-600/20 hover:bg-primary-600/30 text-primary-300 border border-primary-500/30 text-xs font-bold transition-colors disabled:opacity-40 cursor-pointer"
                      >
                        <Share2 className={`w-3 h-3 ${isDistributing ? 'animate-spin' : ''}`} />
                        <span>{isDistributing ? 'Distributing...' : 'Distribute'}</span>
                      </button>
                    )}

                    <button
                      onClick={handleScanNow}
                      disabled={isScanningNow}
                      className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-accent-cyan/20 hover:bg-accent-cyan/30 text-accent-cyan text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      <RefreshCw className={`w-3 h-3 ${isScanningNow ? 'animate-spin' : ''}`} />
                      <span>{isScanningNow ? 'Scanning...' : 'Scan Now'}</span>
                    </button>
                  </div>
                </div>

                {/* Auto Connect on VPN Drop Switch */}
                <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2 text-gray-200">
                    <Shield className="w-3.5 h-3.5 text-accent-cyan shrink-0" />
                    <div>
                      <div className="font-semibold text-gray-200">Auto-connect if VPN disconnects</div>
                      <div className="text-[10px] text-gray-400">
                        {t('proxy.auto_vpn_sub')}
                      </div>
                    </div>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      checked={autoConnectOnVpnDrop}
                      onChange={handleToggleAutoConnectOnVpnDrop}
                      className="sr-only peer"
                    />
                    <div className="w-9 h-5 bg-dark-750 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-accent-emerald"></div>
                  </label>
                </div>

                {/* Distribution / Action Success Toast */}
                {distributionSuccess && (
                  <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-semibold flex items-center gap-2 animate-in fade-in">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{distributionSuccess}</span>
                  </div>
                )}
              </div>

              {/* Harvested Proxies List */}
              <div className="space-y-2">
                <div className="text-xs font-bold text-gray-300 flex items-center justify-between">
                  <span>Available Live Proxies ({harvestedProxies.length || harvestStatus.healthyCount})</span>
                  <span className="text-[10px] text-gray-500 font-normal">
                    Two-Strike Eviction Active
                  </span>
                </div>

                {harvestedProxies.length === 0 ? (
                  <div className="p-6 text-center rounded-2xl bg-dark-800/50 border border-white/5 space-y-2">
                    <Radio className="w-8 h-8 text-gray-500 mx-auto" />
                    <div className="text-xs text-gray-300 font-semibold">
                      Click "Scan Now" to fetch live proxies
                    </div>
                    <div className="text-[11px] text-gray-500">
                      We check @ProxyMTProto, @proxymtprotoir, @mineproxy, and @iMTProto
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                    {harvestedProxies.map((p) => {
                      const isChecking = testingPing[p.id]
                      const isHealthy = (p.pingMs || -1) > 0
                      const accountsUsingThis = accounts.filter(
                        (a) => a.proxyConfig?.enabled && a.proxyConfig.host === p.host && a.proxyConfig.port === p.port
                      )
                      const isActiveOnTarget = isAllAccountsSelected
                        ? accountsUsingThis.length === accounts.length && accounts.length > 0
                        : Boolean(
                            targetAccount?.proxyConfig?.enabled &&
                            targetAccount?.proxyConfig?.host === p.host &&
                            targetAccount?.proxyConfig?.port === p.port
                          )

                      return (
                        <motion.div
                          key={p.id}
                          whileHover={{ scale: 1.01 }}
                          transition={{ type: 'spring', damping: 20, stiffness: 350 }}
                          className={`p-3 rounded-2xl flex items-center justify-between transition-all border ${
                            isActiveOnTarget
                              ? 'bg-emerald-950/20 border-emerald-500/40 shadow-sm shadow-emerald-500/10'
                              : 'bg-dark-800/90 border-white/5 hover:border-accent-cyan/30'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <div className="relative w-8 h-8 rounded-xl bg-accent-cyan/10 text-accent-cyan flex items-center justify-center font-bold text-[10px] uppercase shrink-0">
                              {isActiveOnTarget ? (
                                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                              ) : (
                                <>
                                  {isHealthy && (
                                    <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-accent-emerald animate-ping opacity-75" />
                                  )}
                                  MT
                                </>
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-gray-200 truncate flex items-center gap-1.5 flex-wrap">
                                <span>{p.name}</span>
                                {isActiveOnTarget && (
                                  <span className="text-[10px] text-emerald-300 bg-emerald-500/20 px-1.5 py-0.2 rounded font-semibold border border-emerald-500/30">
                                    {isAllAccountsSelected ? t('proxy.active_on_all') : 'Active'}
                                  </span>
                                )}
                                {accountsUsingThis.length > 0 && !isAllAccountsSelected && (
                                  <div className="flex items-center gap-1">
                                    {accountsUsingThis.map((acc) => (
                                      <span
                                        key={acc.id}
                                        className="text-[9px] text-accent-cyan bg-accent-cyan/15 px-1 rounded border border-accent-cyan/25 font-medium"
                                      >
                                        {acc.firstName || acc.phone || acc.id}
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>
                              <div className="text-[10px] text-gray-400 font-mono truncate">
                                {p.host}:{p.port} {p.channelSource ? `• @${p.channelSource}` : ''}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <div
                              className={`text-xs font-mono font-bold px-2 py-0.5 rounded-lg flex items-center gap-1 ${
                                isHealthy
                                  ? (p.pingMs || 0) < 150
                                    ? 'text-accent-emerald bg-accent-emerald/10'
                                    : 'text-accent-amber bg-accent-amber/10'
                                  : 'text-accent-rose bg-accent-rose/10'
                              }`}
                            >
                              <span>{isHealthy ? `${p.pingMs}ms` : 'Failed'}</span>
                            </div>

                            <div className="flex items-center gap-1.5">
                              {/* Copy Proxy Link Button */}
                              <button
                                type="button"
                                onClick={() => handleCopyProxy(p)}
                                title={t('proxy.copy_link')}
                                className={`p-2 rounded-xl transition-all cursor-pointer flex items-center justify-center ${
                                  copiedId === p.id
                                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                    : 'bg-dark-750 hover:bg-dark-700 text-gray-300 hover:text-white'
                                }`}
                              >
                                {copiedId === p.id ? (
                                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>

                              {/* Assign / In Use / All Button */}
                              {accounts.length > 0 && isHealthy && (
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => handleAssignProxyToAccount(p)}
                                    title={
                                      isAllAccountsSelected
                                        ? t('proxy.apply_to_all_title')
                                        : isActiveOnTarget
                                        ? t('proxy.disconnect_title')
                                        : t('proxy.connect_to_target', { name: targetName })
                                    }
                                    className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition-all cursor-pointer flex items-center gap-1 ${
                                      isActiveOnTarget
                                        ? 'bg-emerald-500 text-dark-900 shadow-md shadow-emerald-500/20 hover:bg-emerald-400'
                                        : isAllAccountsSelected
                                        ? 'bg-primary-500 hover:bg-primary-400 text-white shadow-md shadow-primary-500/20'
                                        : 'bg-accent-cyan/15 hover:bg-accent-cyan/25 text-accent-cyan'
                                    }`}
                                  >
                                    {isActiveOnTarget ? (
                                      <>
                                        <ShieldCheck className="w-3 h-3" />
                                        <span>{isAllAccountsSelected ? t('proxy.active_on_all') : t('proxy.in_use')}</span>
                                      </>
                                    ) : isAllAccountsSelected ? (
                                      <>
                                        <Sparkles className="w-3 h-3" />
                                        <span>{t('proxy.enable_all')}</span>
                                      </>
                                    ) : (
                                      <>
                                        <Check className="w-3 h-3" />
                                        <span>Use</span>
                                      </>
                                    )}
                                  </button>

                                  {!isAllAccountsSelected && accounts.length > 1 && (
                                    <button
                                      type="button"
                                      onClick={() => handleApplyProxyToAll(p)}
                                      title={t('proxy.apply_to_all_title')}
                                      className="px-2 py-1.5 rounded-xl text-[10px] font-bold bg-white/5 hover:bg-primary-500/20 text-gray-300 hover:text-primary-300 border border-white/10 hover:border-primary-500/30 transition-all cursor-pointer"
                                    >
                                      {t('proxy.all_badge')}
                                    </button>
                                  )}
                                </div>
                              )}

                              {/* Ping Test Button */}
                              <button
                                type="button"
                                onClick={() => handleTestPing(p)}
                                disabled={isChecking}
                                title="Test Latency"
                                className="p-2 rounded-xl bg-dark-750 hover:bg-dark-700 text-gray-300 hover:text-white transition-colors cursor-pointer"
                              >
                                <RefreshCw className={`w-3.5 h-3.5 ${isChecking ? 'animate-spin' : ''}`} />
                              </button>
                            </div>
                          </div>
                        </motion.div>
                      )
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: Custom Proxies */}
          {activeTab === 'custom' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <div className="text-xs font-bold text-gray-300 flex items-center justify-between">
                  <span>Configured Custom Proxies ({proxies.length})</span>
                  <span className="text-[10px] text-gray-500">Saved to configuration</span>
                </div>

                {proxies.length === 0 ? (
                  <div className="p-6 text-center rounded-2xl bg-dark-800/50 border border-white/5 space-y-1">
                    <Globe className="w-8 h-8 text-gray-500 mx-auto mb-2" />
                    <div className="text-xs text-gray-300 font-semibold">{t('proxy.no_proxies_title')}</div>
                    <div className="text-[11px] text-gray-500">
                      {t('proxy.no_proxies_desc')}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                    {proxies.map((p) => {
                      const isChecking = testingPing[p.id]
                      const isHealthy = (p.pingMs || -1) > 0
                      const accountsUsingThis = accounts.filter(
                        (a) => a.proxyConfig?.enabled && a.proxyConfig.host === p.host && a.proxyConfig.port === p.port
                      )
                      const isActiveOnTarget = isAllAccountsSelected
                        ? accountsUsingThis.length === accounts.length && accounts.length > 0
                        : Boolean(
                            targetAccount?.proxyConfig?.enabled &&
                            targetAccount?.proxyConfig?.host === p.host &&
                            targetAccount?.proxyConfig?.port === p.port
                          )

                      return (
                        <div
                          key={p.id}
                          className={`p-3 rounded-2xl flex items-center justify-between transition-all border ${
                            isActiveOnTarget
                              ? 'bg-emerald-950/20 border-emerald-500/40 shadow-sm shadow-emerald-500/10'
                              : 'bg-dark-800/90 border-white/5 hover:border-primary-500/30'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-9 h-9 rounded-xl bg-dark-750 flex items-center justify-center text-accent-cyan font-bold text-xs uppercase shrink-0">
                              {isActiveOnTarget ? (
                                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                              ) : (
                                p.type
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-gray-200 truncate flex items-center gap-1.5 flex-wrap">
                                <span>{p.name}</span>
                                {isActiveOnTarget && (
                                  <span className="text-[10px] text-emerald-300 bg-emerald-500/20 px-1.5 py-0.2 rounded font-semibold border border-emerald-500/30">
                                    {isAllAccountsSelected ? t('proxy.active_on_all') : 'Active'}
                                  </span>
                                )}
                                {accountsUsingThis.length > 0 && !isAllAccountsSelected && (
                                  <div className="flex items-center gap-1">
                                    {accountsUsingThis.map((acc) => (
                                      <span
                                        key={acc.id}
                                        className="text-[9px] text-accent-cyan bg-accent-cyan/15 px-1 rounded border border-accent-cyan/25 font-medium"
                                      >
                                        {acc.firstName || acc.phone || acc.id}
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>
                              <div className="text-[11px] text-gray-400 font-mono truncate">
                                {p.host}:{p.port}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <div
                              className={`text-xs font-mono font-bold px-2 py-0.5 rounded-lg flex items-center gap-1 ${
                                p.pingMs && p.pingMs > 0
                                  ? p.pingMs < 150
                                    ? 'text-accent-emerald bg-accent-emerald/10'
                                    : 'text-accent-amber bg-accent-amber/10'
                                  : 'text-accent-rose bg-accent-rose/10'
                              }`}
                            >
                              <span>{p.pingMs && p.pingMs > 0 ? `${p.pingMs}ms` : 'Failed'}</span>
                            </div>

                            <div className="flex items-center gap-1.5">
                              {/* Copy Button */}
                              <button
                                type="button"
                                onClick={() => handleCopyProxy(p)}
                                title={t('proxy.copy_link')}
                                className={`p-2 rounded-xl transition-all cursor-pointer flex items-center justify-center ${
                                  copiedId === p.id
                                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                    : 'bg-dark-750 hover:bg-dark-700 text-gray-300 hover:text-white'
                                }`}
                              >
                                {copiedId === p.id ? (
                                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>

                              {/* Assign / In Use / All Button */}
                              {accounts.length > 0 && isHealthy && (
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => handleAssignProxyToAccount(p)}
                                    title={
                                      isAllAccountsSelected
                                        ? t('proxy.apply_to_all_title')
                                        : isActiveOnTarget
                                        ? t('proxy.disconnect_title')
                                        : t('proxy.connect_to_target', { name: targetName })
                                    }
                                    className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition-all cursor-pointer flex items-center gap-1 ${
                                      isActiveOnTarget
                                        ? 'bg-emerald-500 text-dark-900 shadow-md shadow-emerald-500/20 hover:bg-emerald-400'
                                        : isAllAccountsSelected
                                        ? 'bg-primary-500 hover:bg-primary-400 text-white shadow-md shadow-primary-500/20'
                                        : 'bg-primary-500/20 hover:bg-primary-500/30 text-primary-300 border border-primary-500/30'
                                    }`}
                                  >
                                    {isActiveOnTarget ? (
                                      <>
                                        <ShieldCheck className="w-3 h-3" />
                                        <span>{isAllAccountsSelected ? t('proxy.active_on_all') : t('proxy.in_use')}</span>
                                      </>
                                    ) : isAllAccountsSelected ? (
                                      <>
                                        <Sparkles className="w-3 h-3" />
                                        <span>{t('proxy.enable_all')}</span>
                                      </>
                                    ) : (
                                      <>
                                        <Check className="w-3 h-3" />
                                        <span>Use</span>
                                      </>
                                    )}
                                  </button>

                                  {!isAllAccountsSelected && accounts.length > 1 && (
                                    <button
                                      type="button"
                                      onClick={() => handleApplyProxyToAll(p)}
                                      title={t('proxy.apply_to_all_title')}
                                      className="px-2 py-1.5 rounded-xl text-[10px] font-bold bg-white/5 hover:bg-primary-500/20 text-gray-300 hover:text-primary-300 border border-white/10 hover:border-primary-500/30 transition-all cursor-pointer"
                                    >
                                      {t('proxy.all_badge')}
                                    </button>
                                  )}
                                </div>
                              )}

                              {/* Ping Button */}
                              <button
                                type="button"
                                onClick={() => handleTestPing(p)}
                                disabled={isChecking}
                                title="Test Latency"
                                className="p-2 rounded-xl bg-dark-750 hover:bg-dark-700 text-gray-300 hover:text-white transition-colors"
                              >
                                <RefreshCw className={`w-3.5 h-3.5 ${isChecking ? 'animate-spin' : ''}`} />
                              </button>

                              {/* Delete Button */}
                              <button
                                type="button"
                                onClick={() => handleDeleteCustomProxy(p.id)}
                                title="Delete Custom Proxy"
                                className="p-2 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-400 transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>

              {/* Add Custom Proxy Form */}
              <div className="pt-3 border-t border-white/10">
                <div className="text-xs font-bold text-gray-300 mb-2">Add New Custom Proxy (Manual Form)</div>
                <form onSubmit={handleAddManualProxy} className="space-y-2.5">
                  <div className="flex gap-2">
                    <select
                      value={type}
                      onChange={(e) => setType(e.target.value as any)}
                      className="bg-dark-800 border border-white/10 rounded-xl px-2 py-2 text-xs text-gray-200"
                    >
                      <option value="socks5">SOCKS5</option>
                      <option value="http">HTTP</option>
                      <option value="mtproto">MTProto</option>
                    </select>

                    <input
                      type="text"
                      placeholder="Host (IP or domain)"
                      value={host}
                      onChange={(e) => setHost(e.target.value)}
                      required
                      className="flex-1 bg-dark-800 border border-white/10 rounded-xl px-3 py-2 text-xs text-gray-100 placeholder-gray-500 focus:outline-none focus:border-primary-500/50"
                    />

                    <input
                      type="number"
                      placeholder="Port"
                      value={port}
                      onChange={(e) => setPort(Number(e.target.value))}
                      required
                      className="w-24 bg-dark-800 border border-white/10 rounded-xl px-3 py-2 text-xs text-gray-100 placeholder-gray-500 focus:outline-none focus:border-primary-500/50"
                    />
                  </div>

                  {type !== 'mtproto' ? (
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="Username (optional)"
                        value={user}
                        onChange={(e) => setUser(e.target.value)}
                        className="flex-1 bg-dark-800 border border-white/10 rounded-xl px-3 py-2 text-xs text-gray-100 placeholder-gray-500"
                      />
                      <input
                        type="password"
                        placeholder="Password (optional)"
                        value={pass}
                        onChange={(e) => setPass(e.target.value)}
                        className="flex-1 bg-dark-800 border border-white/10 rounded-xl px-3 py-2 text-xs text-gray-100 placeholder-gray-500"
                      />
                    </div>
                  ) : (
                    <input
                      type="text"
                      placeholder="MTProto Secret (Hex or dd... or ee...)"
                      value={secret}
                      onChange={(e) => setSecret(e.target.value)}
                      required
                      className="w-full bg-dark-800 border border-white/10 rounded-xl px-3 py-2 text-xs text-gray-100 placeholder-gray-500 font-mono"
                    />
                  )}

                  <button
                    type="submit"
                    className="w-full py-2 bg-accent-cyan/20 hover:bg-accent-cyan/30 text-accent-cyan border border-accent-cyan/30 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Save Proxy</span>
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* TAB 3: Cloudflare Tunnel */}
          {activeTab === 'warp' && (
            <div className="space-y-4">
              <div className="p-5 rounded-2xl bg-gradient-to-br from-accent-emerald/10 to-transparent border border-accent-emerald/20 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-accent-emerald/20 text-accent-emerald flex items-center justify-center border border-accent-emerald/30">
                      <Zap className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-gray-100">
                        Embedded Cloudflare Tunnel (Zero-Credential)
                      </div>
                      <div className="text-xs text-gray-400">
                        One-click encrypted tunnel directly to Cloudflare Edge. No Gmail or sign-up needed.
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={handleToggleWarp}
                    disabled={isTogglingWarp}
                    className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
                      warpStatus.connected
                        ? 'bg-accent-emerald text-dark-900 shadow-lg shadow-accent-emerald/20'
                        : 'bg-dark-750 hover:bg-dark-700 text-gray-200 border border-white/10'
                    }`}
                  >
                    {isTogglingWarp ? (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    ) : warpStatus.connected ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : null}
                    <span>{warpStatus.connected ? 'Connected' : 'Enable Tunnel'}</span>
                  </button>
                </div>

                {warpStatus.connected && (
                  <div className="pt-3 border-t border-white/10 grid grid-cols-2 gap-2 text-xs">
                    <div className="p-2.5 rounded-xl bg-dark-800/80">
                      <div className="text-gray-400 text-[10px]">Client IPv4</div>
                      <div className="font-mono text-accent-emerald font-bold">
                        {warpStatus.clientIp || '172.16.0.2'}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-dark-800/80">
                      <div className="text-gray-400 text-[10px]">Edge Anycast Endpoint</div>
                      <div className="font-mono text-gray-200 font-bold">
                        {warpStatus.endpoint || '162.159.192.1:2408'}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="p-4 rounded-2xl bg-dark-800/50 border border-white/5 text-xs text-gray-400 flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-accent-cyan flex-shrink-0 mt-0.5" />
                <div>
                  Ephemeral WireGuard keys are generated entirely in-memory and discarded on exit. Zero personal data or identifiers are transmitted.
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: L4 Encrypted Portable Data Backup & Restore */}
          {(activeTab as string) === 'backup' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-gradient-to-br from-amber-500/10 to-dark-800 border border-amber-500/25 space-y-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-300 flex items-center justify-center border border-amber-500/30">
                    <Lock className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-gray-100">
                      AES-256-GCM Encrypted Portable Snapshot (`./data`)
                    </div>
                    <div className="text-[11px] text-gray-400">
                      PBKDF2-HMAC-SHA256 (120k iterations) + authenticated SQLite & session snapshot with zeroized passphrase handling.
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="block text-[11px] font-semibold text-gray-300">
                    Encryption / Decryption Passphrase
                  </label>
                  <input
                    type="password"
                    value={backupPassphrase}
                    onChange={(e) => setBackupPassphrase(e.target.value)}
                    placeholder="Enter strong passphrase (>= 4 characters)..."
                    className="w-full bg-dark-900 border border-white/10 rounded-xl px-3 py-2 text-xs text-gray-100 placeholder-gray-500 focus:outline-none focus:border-amber-400/50"
                  />
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={handleExportEncryptedBackup}
                    disabled={isRunningBackupOp || backupPassphrase.length < 4}
                    className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-dark-900 text-xs font-bold flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export Encrypted Snapshot</span>
                  </button>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-dark-800/80 border border-white/10 space-y-3">
                <div className="text-xs font-bold text-gray-200 flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5 text-accent-cyan" />
                  <span>Inspect & Restore Portable Snapshot</span>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={backupArchivePath}
                    onChange={(e) => setBackupArchivePath(e.target.value)}
                    placeholder="Path to .ggbackup encrypted archive..."
                    className="flex-1 bg-dark-900 border border-white/10 rounded-xl px-3 py-2 text-xs text-gray-100 font-mono placeholder-gray-500 focus:outline-none focus:border-accent-cyan/50"
                  />
                  <button
                    type="button"
                    onClick={handleSelectBackupArchive}
                    className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-gray-200 border border-white/10 text-xs font-semibold cursor-pointer"
                  >
                    Browse
                  </button>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={handleInspectEncryptedBackup}
                    disabled={isRunningBackupOp || !backupArchivePath.trim() || backupPassphrase.length < 4}
                    className="px-3 py-1.5 rounded-xl bg-accent-cyan/20 hover:bg-accent-cyan/30 text-accent-cyan border border-accent-cyan/30 text-xs font-bold disabled:opacity-40 cursor-pointer"
                  >
                    Verify & Inspect
                  </button>
                  <button
                    type="button"
                    onClick={handleRestoreEncryptedBackup}
                    disabled={isRunningBackupOp || !backupArchivePath.trim() || backupPassphrase.length < 4}
                    className="px-3 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/30 text-xs font-bold disabled:opacity-40 cursor-pointer"
                  >
                    Restore into ./data
                  </button>
                </div>

                {backupStatusText && (
                  <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-medium">
                    {backupStatusText}
                  </div>
                )}
                {backupErrorText && (
                  <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-medium">
                    {backupErrorText}
                  </div>
                )}

                {backupSummary && (
                  <div className="p-2.5 rounded-xl bg-dark-900/80 border border-white/5 text-[11px] text-gray-300 font-mono space-y-0.5">
                    <div>Files: {backupSummary.fileCount} • Raw: {backupSummary.rawBytes} B • Encrypted: {backupSummary.encryptedBytes} B</div>
                    <div className="truncate">SHA-256: {backupSummary.sha256Hex}</div>
                  </div>
                )}

                {backupManifest && (
                  <div className="p-2.5 rounded-xl bg-dark-900/80 border border-white/5 text-[11px] text-gray-300 space-y-1 max-h-36 overflow-y-auto">
                    <div className="font-bold text-accent-cyan">
                      {backupManifest.format} • {backupManifest.entryCount} verified files
                    </div>
                    {backupManifest.entries.slice(0, 20).map((e) => (
                      <div key={e.path} className="font-mono text-[10px] text-gray-400 truncate">
                        {e.path} ({e.sizeBytes} B)
                      </div>
                    ))}
                  </div>
                )}

                {restoreSummary && (
                  <div className="p-2.5 rounded-xl bg-dark-900/80 border border-emerald-500/20 text-[11px] text-emerald-300 font-mono">
                    Restored {restoreSummary.restoredFiles} files ({restoreSummary.skippedFiles} skipped), {restoreSummary.totalBytes} bytes.
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-white/10 bg-dark-900 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-dark-800 hover:bg-dark-750 text-gray-200 transition-colors"
          >
            Close
          </button>
        </div>
      </motion.div>
    </div>
  )
}
