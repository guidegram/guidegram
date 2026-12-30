import React, { useCallback, useEffect, useState } from 'react'
import {
  Bot,
  Check,
  Cpu,
  Info,
  KeyRound,
  Link2,
  Loader2,
  MessageSquare,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Unlink,
} from 'lucide-react'
import { useI18n } from '../../../i18n'
import type {
  AgentModelInfo,
  AgentProviderInfo,
  AgentSettingsInfo,
  AiComposeStyleConfig,
  ByokKeySummary,
} from '../../../platform/api/agentApi'
import type { DialogItem } from '../../../types/telegramTypes'
import { useAiComposeTones } from '../hooks/useAiComposeTones'
import { SettingsTabProps } from '../types'

const EFFORT_LEVELS = ['low', 'medium', 'high'] as const

const AiComposeTab: React.FC<SettingsTabProps> = ({ targetAccountId, onOpenSystemTools }) => {
  const { language } = useI18n()
  const isPersian = language === 'fa'
  const a = useAiComposeTones(targetAccountId, isPersian)

  // Chat style (aicompose.setChatStyle)
  const [dialogs, setDialogs] = useState<DialogItem[]>([])
  const [stylePeerId, setStylePeerId] = useState('')
  const [styleToneSlug, setStyleToneSlug] = useState('')
  const [styleCustomPrompt, setStyleCustomPrompt] = useState('')
  const [styleToLang, setStyleToLang] = useState('')
  const [styleEmojify, setStyleEmojify] = useState(false)
  const [styleProofread, setStyleProofread] = useState(true)
  const [savingStyle, setSavingStyle] = useState(false)

  // Agent & BYOK Vault state
  const [providers, setProviders] = useState<AgentProviderInfo[]>([])
  const [agentSettings, setAgentSettings] = useState<AgentSettingsInfo | null>(null)
  const [selectedProvider, setSelectedProvider] = useState('')
  const [models, setModels] = useState<AgentModelInfo[]>([])
  const [modelQuery, setModelQuery] = useState('')
  const [loadingAgent, setLoadingAgent] = useState(false)
  const [loadingModels, setLoadingModels] = useState(false)
  const [agentError, setAgentError] = useState<string | null>(null)
  const [agentToast, setAgentToast] = useState<string | null>(null)

  const [vaultKeys, setVaultKeys] = useState<ByokKeySummary[]>([])
  const [vaultProvider, setVaultProvider] = useState('openai')
  const [vaultLabel, setVaultLabel] = useState('')
  const [vaultApiKey, setVaultApiKey] = useState('')
  const [vaultModelDefault, setVaultModelDefault] = useState('')
  const [savingVaultKey, setSavingVaultKey] = useState(false)

  const notifyAgent = useCallback((msg: string) => {
    setAgentToast(msg)
    setTimeout(() => setAgentToast(null), 3500)
  }, [])

  const loadAgentAndVault = useCallback(async () => {
    if (!targetAccountId) return
    setLoadingAgent(true)
    setAgentError(null)
    try {
      const [keysRes, provRes, settingsRes] = await Promise.all([
        window.guidegram?.byokListKeys?.() ?? Promise.resolve([]),
        window.guidegram?.agentGetProviders?.(targetAccountId, 0).catch(() => null),
        window.guidegram?.agentGetSettings?.(targetAccountId).catch(() => null),
      ])
      setVaultKeys(Array.isArray(keysRes) ? keysRes : [])
      if (provRes?.providers) {
        setProviders(provRes.providers)
        if (!selectedProvider && provRes.providers.length > 0) {
          setSelectedProvider(settingsRes?.activeProvider || provRes.providers[0].id)
        }
      }
      if (settingsRes) {
        setAgentSettings(settingsRes)
        if (settingsRes.activeProvider) {
          setSelectedProvider(settingsRes.activeProvider)
        }
      }
    } catch (err: unknown) {
      setAgentError(err instanceof Error ? err.message : 'Failed to load AI Agent & BYOK settings')
    } finally {
      setLoadingAgent(false)
    }
  }, [targetAccountId, selectedProvider])

  useEffect(() => {
    void loadAgentAndVault()
  }, [loadAgentAndVault])

  useEffect(() => {
    if (!targetAccountId) return
    window.guidegram
      ?.getDialogs?.(targetAccountId, 25)
      .then((list) => {
        if (Array.isArray(list)) {
          setDialogs(list)
          if (!stylePeerId && list.length > 0) setStylePeerId(list[0].id)
        }
      })
      .catch(() => {})
  }, [targetAccountId, stylePeerId])

  const loadModelsForProvider = useCallback(
    async (providerId: string, queryText?: string) => {
      if (!targetAccountId || !providerId) return
      setLoadingModels(true)
      try {
        const res = await window.guidegram?.agentGetModels?.(targetAccountId, {
          provider: providerId,
          query: queryText?.trim() || undefined,
          limit: 50,
        })
        setModels(res?.models || [])
      } catch (err: unknown) {
        notifyAgent(err instanceof Error ? err.message : 'Failed to fetch models')
      } finally {
        setLoadingModels(false)
      }
    },
    [targetAccountId, notifyAgent]
  )

  const handleApplyChatStyle = async (reset = false) => {
    if (!targetAccountId || !stylePeerId.trim()) return
    setSavingStyle(true)
    try {
      let style: AiComposeStyleConfig | null = null
      if (!reset) {
        const matchedTone = (a.aiTonesList || []).find(
          (t: { slug?: string; title?: string; id?: number; access_hash?: number }) =>
            t.slug === styleToneSlug || t.title === styleToneSlug
        )
        style = {
          emojify: styleEmojify,
          proofread: styleProofread,
          toLang: styleToLang.trim() || undefined,
          tone: styleCustomPrompt.trim()
            ? { kind: 'single_use', customPrompt: styleCustomPrompt.trim() }
            : matchedTone?.id
              ? { kind: 'id', id: Number(matchedTone.id), accessHash: Number(matchedTone.access_hash || 0) }
              : styleToneSlug.trim()
                ? { kind: 'slug', slug: styleToneSlug.trim() }
                : null,
        }
      }
      await window.guidegram?.aicomposeSetChatStyle?.(targetAccountId, stylePeerId.trim(), style)
      a.setAiToneToast(
        reset
          ? isPersian
            ? 'استایل هوشمند چت بازنشانی شد'
            : 'Chat AI compose style reset'
          : isPersian
            ? 'استایل هوشمند برای چت انتخاب‌شده ذخیره شد'
            : 'Chat AI compose style updated'
      )
    } catch (err: unknown) {
      a.setAiToneToast(err instanceof Error ? err.message : 'Failed to update chat style')
    } finally {
      setSavingStyle(false)
      setTimeout(() => a.setAiToneToast(null), 3000)
    }
  }

  const handleSaveVaultKey = async () => {
    const cleanKey = vaultApiKey.trim()
    if (!vaultProvider.trim() || !cleanKey) return
    setSavingVaultKey(true)
    try {
      const saved = await window.guidegram?.byokSaveKey?.({
        provider: vaultProvider.trim(),
        label: vaultLabel.trim() || undefined,
        apiKey: cleanKey,
        modelDefault: vaultModelDefault.trim() || undefined,
      })
      setVaultApiKey('')
      setVaultLabel('')
      await loadAgentAndVault()
      if (saved) {
        notifyAgent(
          isPersian
            ? `کلید رمزنگاری‌شده ذخیره شد (${saved.keyHint})`
            : `Encrypted key saved (${saved.keyHint})`
        )
      }
    } catch (err: unknown) {
      notifyAgent(err instanceof Error ? err.message : 'Failed to save encrypted key')
    } finally {
      setSavingVaultKey(false)
    }
  }

  const handleConnectVaultKeyToAgent = async (keyRow: ByokKeySummary) => {
    if (!targetAccountId) return
    setLoadingAgent(true)
    try {
      const updated = await window.guidegram?.agentConnect?.(targetAccountId, {
        provider: keyRow.provider,
        useVaultKeyId: keyRow.id,
      })
      if (updated) setAgentSettings(updated)
      if (keyRow.modelDefault) {
        const withModel = await window.guidegram?.agentSetModel?.(targetAccountId, keyRow.modelDefault)
        if (withModel) setAgentSettings(withModel)
      }
      notifyAgent(
        isPersian
          ? `کلید ${keyRow.keyHint} با امنیت کامل به ایجنت تلگرام متصل شد`
          : `Connected ${keyRow.provider} (${keyRow.keyHint}) to Telegram Agent`
      )
    } catch (err: unknown) {
      notifyAgent(err instanceof Error ? err.message : 'Agent connect failed')
    } finally {
      setLoadingAgent(false)
    }
  }

  return (
    <div className="space-y-5 animate-in fade-in duration-100">
      <div className="p-4 rounded-2xl bg-dark-800 border border-white/5 space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-400">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs font-bold text-gray-200">
                {isPersian ? 'لحن، استایل چت و ایجنت هوش مصنوعی (BYOK)' : 'Telegram AI Compose, Chat Style & BYOK Agent'}
              </div>
              <div className="text-[11px] text-gray-400">
                {isPersian
                  ? 'مدیریت لحن‌های تلگرام، استایل هر گفتگو (Layer 239) و خزانه رمزنگاری‌شده کلیدهای BYOK'
                  : 'Manage Telegram AI tones, per-chat compose styles (Layer 239) & AES-256-GCM BYOK vault'}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              void a.loadAiTones()
              void loadAgentAndVault()
            }}
            disabled={a.loadingAiTones || loadingAgent}
            className="p-2 rounded-lg bg-dark-900 border border-white/10 text-gray-300 hover:text-white transition-all disabled:opacity-50 cursor-pointer"
            title={isPersian ? 'بروزرسانی' : 'Refresh'}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${a.loadingAiTones || loadingAgent ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {(a.aiToneToast || agentToast) && (
          <div className="mt-2 p-2.5 rounded-xl bg-purple-500/10 border border-purple-500/20 text-purple-300 text-xs flex items-center gap-2">
            <Info className="w-3.5 h-3.5 shrink-0" />
            <span>{agentToast || a.aiToneToast}</span>
          </div>
        )}

        <div className="pt-2 border-t border-white/5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={async () => {
              const langs = await (window as unknown as { guidegram?: { messagesGetTranscriptionLangsRaw?: (id: string) => Promise<string[]> } }).guidegram?.messagesGetTranscriptionLangsRaw?.(targetAccountId)
              a.setAiToneToast(
                `Transcription Langs (${Array.isArray(langs) ? langs.length : 0}): ${
                  Array.isArray(langs) ? langs.slice(0, 8).join(', ') : 'none'
                }`
              )
            }}
            className="px-2.5 py-1.5 rounded-lg bg-dark-900 border border-white/10 text-[11px] text-gray-200 hover:text-white cursor-pointer"
          >
            {isPersian ? 'زبان‌های تبدیل ویس' : 'Transcription Langs'}
          </button>
          <button
            type="button"
            onClick={async () => {
              const modelsList = await (window as unknown as { guidegram?: { messagesGetTranscriptionModelsRaw?: (id: string, hash: number) => Promise<unknown[]> } }).guidegram?.messagesGetTranscriptionModelsRaw?.(targetAccountId, 0)
              a.setAiToneToast(`Transcription Models: ${Array.isArray(modelsList) ? modelsList.length : 0}`)
            }}
            className="px-2.5 py-1.5 rounded-lg bg-dark-900 border border-white/10 text-[11px] text-gray-200 hover:text-white cursor-pointer"
          >
            {isPersian ? 'مدل‌های ترنسکریپشن' : 'Transcription Models'}
          </button>
          <button
            type="button"
            onClick={async () => {
              const voip = await (window as unknown as { guidegram?: { messagesGetVoipModelsRaw?: (id: string, hash: number) => Promise<unknown[]> } }).guidegram?.messagesGetVoipModelsRaw?.(targetAccountId, 0)
              a.setAiToneToast(`VoIP Models: ${Array.isArray(voip) ? voip.length : 0}`)
            }}
            className="px-2.5 py-1.5 rounded-lg bg-dark-900 border border-white/10 text-[11px] text-gray-200 hover:text-white cursor-pointer"
          >
            {isPersian ? 'مدل‌های تماس VoIP' : 'VoIP Models'}
          </button>
          <button
            type="button"
            onClick={onOpenSystemTools}
            className="px-2.5 py-1.5 rounded-lg bg-cyan-500/20 border border-cyan-500/30 text-[11px] text-cyan-300 hover:bg-cyan-500/30 cursor-pointer"
          >
            {isPersian ? 'ابزارهای سیستم، پاسپورت و بکاپ' : 'System, Passport & Takeout'}
          </button>
        </div>
      </div>

      {/* Per-Chat AI Compose Style (aicompose.setChatStyle) */}
      <div className="p-4 rounded-2xl bg-dark-800 border border-white/5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-bold text-gray-200">
            <MessageSquare className="w-4 h-4 text-purple-400" />
            <span>{isPersian ? 'استایل هوشمند برای هر گفتگو' : 'Per-Chat AI Compose Style'}</span>
          </div>
          <span className="text-[10px] text-purple-400 font-mono">aicompose.setChatStyle</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label className="text-[11px] text-gray-400 block mb-1">
              {isPersian ? 'انتخاب گفتگو یا شناسه Peer' : 'Target Chat / Peer ID'}
            </label>
            <select
              value={stylePeerId}
              onChange={(e) => setStylePeerId(e.target.value)}
              className="w-full bg-dark-900 border border-white/10 rounded-xl px-3 py-2 text-xs text-gray-200 focus:outline-none focus:border-purple-500"
            >
              {dialogs.length === 0 && <option value="">{isPersian ? 'وارد کردن دستی...' : 'Enter manually below...'}</option>}
              {dialogs.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.title || d.username || d.id}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={stylePeerId}
              onChange={(e) => setStylePeerId(e.target.value)}
              placeholder="@username or chatId"
              className="mt-1.5 w-full bg-dark-900 border border-white/10 rounded-xl px-3 py-1.5 text-[11px] text-gray-200 font-mono focus:outline-none focus:border-purple-500"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] text-gray-400 block">
              {isPersian ? 'لحن پیش‌فرض یا زبان ترجمه' : 'Tone & Target Language'}
            </label>
            <select
              value={styleToneSlug}
              onChange={(e) => setStyleToneSlug(e.target.value)}
              className="w-full bg-dark-900 border border-white/10 rounded-xl px-3 py-2 text-xs text-gray-200 focus:outline-none focus:border-purple-500"
            >
              <option value="">{isPersian ? 'بدون لحن مشخص' : 'Default / None'}</option>
              {(a.aiTonesList || []).map((t: { slug?: string; title?: string; id?: number }, idx: number) => (
                <option key={t.id || idx} value={t.slug || t.title || ''}>
                  {t.title || t.slug}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={styleToLang}
              onChange={(e) => setStyleToLang(e.target.value)}
              placeholder={isPersian ? 'کد زبان ترجمه (مثلاً fa یا en)' : 'Target lang code (e.g. en, fa, ar)'}
              className="w-full bg-dark-900 border border-white/10 rounded-xl px-3 py-1.5 text-[11px] text-gray-200 font-mono focus:outline-none focus:border-purple-500"
            />
          </div>
        </div>

        <input
          type="text"
          value={styleCustomPrompt}
          onChange={(e) => setStyleCustomPrompt(e.target.value)}
          placeholder={isPersian ? 'یا دستور پرامپت اختصاصی برای این چت...' : 'Optional custom single-use prompt for this chat...'}
          className="w-full bg-dark-900 border border-white/10 rounded-xl px-3 py-2 text-xs text-gray-200 focus:outline-none focus:border-purple-500"
        />

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-4 text-xs text-gray-300">
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={styleProofread}
                onChange={(e) => setStyleProofread(e.target.checked)}
                className="rounded bg-dark-900 border-white/15 text-purple-500"
              />
              <span>{isPersian ? 'غلط‌گیری املایی (Proofread)' : 'Proofread'}</span>
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={styleEmojify}
                onChange={(e) => setStyleEmojify(e.target.checked)}
                className="rounded bg-dark-900 border-white/15 text-purple-500"
              />
              <span>{isPersian ? 'افزودن ایموجی (Emojify)' : 'Emojify'}</span>
            </label>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleApplyChatStyle(true)}
              disabled={savingStyle || !stylePeerId.trim()}
              className="px-3 py-1.5 rounded-xl bg-dark-900 border border-white/10 text-gray-300 hover:text-white text-xs cursor-pointer disabled:opacity-50"
            >
              {isPersian ? 'بازنشانی' : 'Reset'}
            </button>
            <button
              type="button"
              onClick={() => void handleApplyChatStyle(false)}
              disabled={savingStyle || !stylePeerId.trim()}
              className="px-3.5 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {savingStyle ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
              <span>{isPersian ? 'اعمال استایل چت' : 'Apply Chat Style'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* AI Agent Providers, Models, Effort & Encrypted BYOK Vault */}
      <div className="p-4 rounded-2xl bg-dark-800 border border-emerald-500/20 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-emerald-500/15 text-emerald-400 flex items-center justify-center">
              <Bot className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs font-bold text-gray-100">
                {isPersian ? 'ایجنت هوش مصنوعی و خزانه رمزنگاری‌شده BYOK' : 'AI Agent Control & Encrypted BYOK Key Vault'}
              </div>
              <div className="text-[10px] text-gray-400 font-mono">
                agent.* (Layer 239) · AES-256-GCM SQLite Vault
              </div>
            </div>
          </div>
          {agentSettings?.activeProvider && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
              {agentSettings.activeProvider} · {agentSettings.modelName || agentSettings.model || 'default'}
            </span>
          )}
        </div>

        {agentError && (
          <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs flex items-center justify-between">
            <span>{agentError}</span>
            <button
              type="button"
              onClick={() => void loadAgentAndVault()}
              className="px-2 py-1 rounded bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 font-semibold cursor-pointer"
            >
              {isPersian ? 'تلاش مجدد' : 'Retry'}
            </button>
          </div>
        )}

        {/* Active Provider / Model / Effort Selector */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 p-3 rounded-xl bg-dark-900/70 border border-white/5">
          <div>
            <label className="text-[10px] text-gray-400 block mb-1">Provider (agent.getProviders)</label>
            <select
              value={selectedProvider}
              onChange={(e) => {
                setSelectedProvider(e.target.value)
                void loadModelsForProvider(e.target.value, modelQuery)
              }}
              className="w-full bg-dark-950 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-gray-200 focus:outline-none focus:border-emerald-500"
            >
              {providers.length === 0 ? (
                <>
                  <option value="openai">OpenAI</option>
                  <option value="anthropic">Anthropic</option>
                  <option value="google">Google Gemini</option>
                </>
              ) : (
                providers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title} ({p.vendor})
                  </option>
                ))
              )}
            </select>
            <div className="flex gap-1.5 mt-1.5">
              <button
                type="button"
                onClick={async () => {
                  if (!selectedProvider) return
                  const st = await window.guidegram?.agentSetActiveProvider?.(targetAccountId, selectedProvider)
                  if (st) setAgentSettings(st)
                  notifyAgent(`Active provider set to ${selectedProvider}`)
                }}
                className="flex-1 px-2 py-1 rounded bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 text-[10px] font-semibold cursor-pointer"
              >
                Set Active
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (!selectedProvider) return
                  const st = await window.guidegram?.agentDisconnect?.(targetAccountId, selectedProvider)
                  if (st) setAgentSettings(st)
                  notifyAgent(`Disconnected ${selectedProvider}`)
                }}
                className="px-2 py-1 rounded bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 text-[10px] cursor-pointer"
                title="Disconnect provider"
              >
                <Unlink className="w-3 h-3" />
              </button>
            </div>
          </div>

          <div>
            <label className="text-[10px] text-gray-400 block mb-1">Model (agent.getModels / setModel)</label>
            <div className="flex gap-1">
              <input
                type="text"
                value={modelQuery}
                onChange={(e) => setModelQuery(e.target.value)}
                placeholder="Search models..."
                className="flex-1 bg-dark-950 border border-white/10 rounded-lg px-2 py-1.5 text-[11px] text-gray-200 focus:outline-none focus:border-emerald-500"
              />
              <button
                type="button"
                onClick={() => void loadModelsForProvider(selectedProvider, modelQuery)}
                disabled={loadingModels || !selectedProvider}
                className="px-2 py-1.5 rounded-lg bg-dark-800 border border-white/10 text-gray-300 text-[10px] cursor-pointer"
              >
                {loadingModels ? <Loader2 className="w-3 h-3 animate-spin" /> : <Cpu className="w-3 h-3" />}
              </button>
            </div>
            <select
              value={agentSettings?.model || ''}
              onChange={async (e) => {
                if (!e.target.value) return
                const st = await window.guidegram?.agentSetModel?.(targetAccountId, e.target.value)
                if (st) setAgentSettings(st)
                notifyAgent(`Model set to ${e.target.value}`)
              }}
              className="mt-1.5 w-full bg-dark-950 border border-white/10 rounded-lg px-2.5 py-1.5 text-[11px] text-gray-200 focus:outline-none focus:border-emerald-500"
            >
              <option value="">{agentSettings?.model || 'Select model...'}</option>
              {models.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} {m.effortSupported ? '⚡' : ''}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[10px] text-gray-400 block mb-1">Reasoning Effort (agent.setEffort)</label>
            <div className="flex gap-1.5">
              {EFFORT_LEVELS.map((lvl) => {
                const active = agentSettings?.effort === lvl
                return (
                  <button
                    key={lvl}
                    type="button"
                    onClick={async () => {
                      const st = await window.guidegram?.agentSetEffort?.(targetAccountId, lvl)
                      if (st) setAgentSettings(st)
                      notifyAgent(`Effort set to ${lvl}`)
                    }}
                    className={`flex-1 py-1.5 rounded-lg text-[11px] font-medium border cursor-pointer capitalize ${
                      active
                        ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                        : 'bg-dark-950 border-white/10 text-gray-400 hover:text-gray-200'
                    }`}
                  >
                    {lvl}
                  </button>
                )
              })}
            </div>
            <div className="mt-1.5 text-[10px] text-gray-500">
              {agentSettings?.effortSupported ? 'Effort control supported by model' : 'Effort applies when supported'}
            </div>
          </div>
        </div>

        {/* Local Encrypted BYOK Key Vault */}
        <div className="p-3 rounded-xl bg-dark-900/70 border border-white/5 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-gray-200">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>{isPersian ? 'افزودن کلید BYOK به خزانه رمزنگاری‌شده' : 'Save BYOK Key to AES-256-GCM Vault'}</span>
            </div>
            <span className="text-[10px] text-gray-400">Zero plaintext in IPC / localStorage</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
            <input
              type="text"
              value={vaultProvider}
              onChange={(e) => setVaultProvider(e.target.value)}
              placeholder="provider (openai)"
              className="bg-dark-950 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-gray-200 font-mono"
            />
            <input
              type="text"
              value={vaultLabel}
              onChange={(e) => setVaultLabel(e.target.value)}
              placeholder={isPersian ? 'برچسب (اختیاری)' : 'Label (optional)'}
              className="bg-dark-950 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-gray-200"
            />
            <input
              type="text"
              value={vaultModelDefault}
              onChange={(e) => setVaultModelDefault(e.target.value)}
              placeholder="Default model (gpt-4o)"
              className="bg-dark-950 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-gray-200 font-mono"
            />
            <input
              type="password"
              value={vaultApiKey}
              onChange={(e) => setVaultApiKey(e.target.value)}
              placeholder="sk-..."
              autoComplete="off"
              className="bg-dark-950 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-gray-200 font-mono"
            />
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => void handleSaveVaultKey()}
              disabled={savingVaultKey || !vaultProvider.trim() || !vaultApiKey.trim()}
              className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {savingVaultKey ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <KeyRound className="w-3.5 h-3.5" />}
              <span>{isPersian ? 'رمزنگاری و ذخیره کلید' : 'Encrypt & Store Key'}</span>
            </button>
          </div>

          {vaultKeys.length === 0 ? (
            <div className="p-3 text-center text-[11px] text-gray-500 rounded-lg bg-dark-950/60 border border-white/5">
              {isPersian ? 'هنوز کلیدی در خزانه BYOK ذخیره نشده است.' : 'No BYOK keys stored in encrypted vault yet.'}
            </div>
          ) : (
            <div className="space-y-1.5">
              {vaultKeys.map((k) => (
                <div
                  key={k.id}
                  className="p-2.5 rounded-xl bg-dark-950 border border-white/5 flex flex-wrap items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2 text-xs">
                    <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-300 font-mono text-[10px]">
                      {k.provider}
                    </span>
                    <span className="font-semibold text-gray-200">{k.label}</span>
                    <span className="font-mono text-[11px] text-gray-400">{k.keyHint}</span>
                    {k.modelDefault && (
                      <span className="text-[10px] text-purple-300 font-mono">({k.modelDefault})</span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleConnectVaultKeyToAgent(k)}
                      className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 text-[11px] font-medium flex items-center gap-1 cursor-pointer"
                    >
                      <Link2 className="w-3 h-3" />
                      <span>{isPersian ? 'اتصال به ایجنت' : 'Connect to Agent'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await window.guidegram?.byokDeleteKey?.(k.id)
                        await loadAgentAndVault()
                      }}
                      className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 cursor-pointer"
                      title="Delete BYOK key"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Existing Custom AI Tone Creation & Tones List */}
      <div className="p-4 rounded-2xl bg-dark-800 border border-white/5 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-gray-200">
            {isPersian ? 'ساخت لحن جدید (Create Custom AI Tone)' : 'Create Custom AI Tone'}
          </span>
          <span className="text-[10px] text-purple-400 font-mono">aicompose.createTone</span>
        </div>
        <div className="space-y-2">
          <input
            type="text"
            value={a.aiNewToneTitle}
            onChange={(e) => a.setAiNewToneTitle(e.target.value)}
            placeholder={
              isPersian ? 'عنوان لحن (مثلاً: اداری و رسمی، طنزآمیز، خلاصه و تلگرافی)' : 'Tone Title (e.g. Formal, Casual, Concise)'
            }
            className="w-full bg-dark-900 border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-purple-500"
          />
          <textarea
            value={a.aiNewTonePrompt}
            onChange={(e) => a.setAiNewTonePrompt(e.target.value)}
            rows={2}
            placeholder={
              isPersian
                ? 'دستور پرامپت هوش مصنوعی تلگرام (مثلاً: پاسخ‌ها را کوتاه و صریح بنویس)'
                : 'System prompt instruction for Telegram AI'
            }
            className="w-full bg-dark-900 border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-purple-500 resize-none font-mono text-[11px]"
          />
          <div className="flex justify-end">
            <button
              type="button"
              onClick={a.handleCreateAiTone}
              disabled={a.aiCreatingTone || !a.aiNewToneTitle.trim() || !a.aiNewTonePrompt.trim()}
              className="px-4 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-all shadow-glow disabled:opacity-50 cursor-pointer"
            >
              {a.aiCreatingTone ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
              <span>{isPersian ? 'ثبت و ساخت لحن' : 'Create Tone'}</span>
            </button>
          </div>
        </div>
      </div>

      {a.selectedAiTone && (
        <div className="p-4 rounded-2xl bg-dark-800 border border-purple-500/30 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <div className="flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-purple-400" />
              <span className="font-semibold text-gray-200">
                {isPersian ? 'نمونه خروجی لحن:' : 'Sample Tone Output:'}{' '}
                {a.selectedAiTone.title || a.selectedAiTone.name || 'Selected Tone'}
              </span>
            </div>
            <span className="text-[10px] text-gray-400 font-mono">aicompose.getToneExample</span>
          </div>
          <div className="p-3 rounded-xl bg-dark-900 border border-white/5 text-xs text-gray-200">
            {a.loadingAiExample ? (
              <div className="flex items-center gap-2 text-gray-400 py-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-purple-400" />
                <span>
                  {isPersian ? 'در حال دریافت نمونه نگارش از سرور تلگرام...' : 'Generating sample from Telegram...'}
                </span>
              </div>
            ) : (
              <div className="whitespace-pre-wrap font-sans leading-relaxed">
                {a.aiToneExample || (isPersian ? 'نمونه‌ای یافت نشد.' : 'No example returned.')}
              </div>
            )}
          </div>
        </div>
      )}

      <div className="p-4 rounded-2xl bg-dark-800 border border-white/5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-gray-200">
              {isPersian ? 'لحن‌های موجود (Available AI Tones)' : 'Available AI Tones'}
            </span>
            {a.aiTonesList && (
              <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-purple-500/10 text-purple-300">
                {a.aiTonesList.length}
              </span>
            )}
          </div>
          <span className="text-[10px] text-gray-400 font-mono">aicompose.getTones</span>
        </div>

        {a.loadingAiTones ? (
          <div className="p-6 text-center text-xs text-gray-400 flex flex-col items-center justify-center gap-2">
            <Loader2 className="w-5 h-5 animate-spin text-purple-400" />
            <span>{isPersian ? 'در حال بارگذاری لحن‌های هوش مصنوعی...' : 'Loading AI tones...'}</span>
          </div>
        ) : a.aiTonesError ? (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs flex items-center justify-between">
            <span>{a.aiTonesError}</span>
            <button
              type="button"
              onClick={a.loadAiTones}
              className="px-2 py-1 rounded bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 font-semibold cursor-pointer"
            >
              {isPersian ? 'تلاش مجدد' : 'Retry'}
            </button>
          </div>
        ) : !a.aiTonesList || a.aiTonesList.length === 0 ? (
          <div className="p-6 text-center rounded-xl bg-dark-900/60 border border-white/5 text-gray-400 text-xs space-y-1">
            <Sparkles className="w-6 h-6 mx-auto text-gray-500 mb-1" />
            <div>{isPersian ? 'هیچ لحن هوش مصنوعی هنوز ثبت نشده است' : 'No AI tones registered yet'}</div>
            <div className="text-[11px] text-gray-500">
              {isPersian ? 'می‌توانید با فرم بالا لحن سفارشی جدیدی ایجاد کنید.' : 'Create a custom tone above to start.'}
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            {a.aiTonesList.map((tone: { id?: string | number; title?: string; name?: string; prompt?: string; description?: string; saved?: boolean }, idx: number) => {
              const toneTitle = tone?.title || tone?.name || `Tone #${idx + 1}`
              const tonePrompt = tone?.prompt || tone?.description || ''
              const isSaved = Boolean(tone?.saved)
              return (
                <div
                  key={tone?.id || idx}
                  className="p-3 rounded-xl bg-dark-900 border border-white/5 hover:border-purple-500/30 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-xs text-gray-200">{toneTitle}</span>
                      {isSaved && (
                        <span className="px-1.5 py-0.5 rounded text-[9px] bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-medium">
                          {isPersian ? 'ذخیره‌شده' : 'Saved'}
                        </span>
                      )}
                    </div>
                    {tonePrompt && <p className="text-[11px] text-gray-400 line-clamp-1 font-mono">{tonePrompt}</p>}
                  </div>
                  <div className="flex items-center gap-1.5 self-end sm:self-auto shrink-0">
                    <button
                      type="button"
                      onClick={() => a.handleGetAiToneExample(tone)}
                      disabled={a.loadingAiExample}
                      className="px-2.5 py-1 rounded-lg bg-purple-600/20 hover:bg-purple-600/30 text-purple-300 border border-purple-500/30 text-[11px] font-medium flex items-center gap-1 transition-all cursor-pointer"
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>{isPersian ? 'نمونه' : 'Sample'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => a.handleSaveToggleAiTone(tone, isSaved)}
                      disabled={a.aiSavingDeleting}
                      className="px-2.5 py-1 rounded-lg bg-dark-800 hover:bg-dark-700 text-gray-300 text-[11px] font-medium border border-white/5 transition-all cursor-pointer"
                    >
                      {isSaved ? (isPersian ? 'حذف ذخیره' : 'Unsave') : isPersian ? 'ذخیره' : 'Save'}
                    </button>
                    <button
                      type="button"
                      onClick={() => a.handleDeleteAiTone(tone)}
                      disabled={a.aiSavingDeleting}
                      className="p-1 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 transition-all cursor-pointer"
                      title={isPersian ? 'حذف لحن' : 'Delete tone'}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

export default AiComposeTab
