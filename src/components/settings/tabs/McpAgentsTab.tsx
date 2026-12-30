import React, { useCallback, useEffect, useState } from 'react'
import {
  Activity,
  Bot,
  Check,
  Copy,
  Download,
  Folder,
  KeyRound,
  Loader2,
  MessageSquare,
  Play,
  RefreshCw,
  Save,
  ShieldAlert,
  Users,
  Zap,
} from 'lucide-react'
import type {
  ByokBridgeStatus,
  ByokWorkflowKind,
  ByokWorkflowResult,
} from '../../../platform/api/agentApi'
import { copyTextToClipboard } from '../../../utils/clipboard'
import { SettingsTabProps } from '../types'

const McpAgentsTab: React.FC<SettingsTabProps> = ({ draft, updateDraft, targetAccountId }) => {
  const [mcpStatus, setMcpStatus] = useState<{
    isRunning: boolean
    port: number
    enabled: boolean
    activeToolsCount: number
  } | null>(null)
  const [mcpSnippets, setMcpSnippets] = useState<{
    claudeDesktop: string
    cursor: string
    sse: string
    bridgePath: string
    port: number
  } | null>(null)
  const [mcpCopiedTarget, setMcpCopiedTarget] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  // L2 Unified BYOK + MCP Control Plane state
  const [bridgeStatus, setBridgeStatus] = useState<ByokBridgeStatus | null>(null)
  const [loadingBridge, setLoadingBridge] = useState(false)
  const [bridgeError, setBridgeError] = useState<string | null>(null)
  const [runningWorkflow, setRunningWorkflow] = useState<ByokWorkflowKind | null>(null)
  const [workflowResult, setWorkflowResult] = useState<ByokWorkflowResult | null>(null)
  const [workflowError, setWorkflowError] = useState<string | null>(null)

  const loadBridgeAndMcp = useCallback(async () => {
    setLoadingBridge(true)
    setBridgeError(null)
    try {
      const [st, sn, br] = await Promise.all([
        window.guidegram?.mcpGetStatus?.() ?? Promise.resolve(null),
        window.guidegram?.mcpGetConfigSnippets?.() ?? Promise.resolve(null),
        window.guidegram?.byokGetBridgeStatus?.(targetAccountId) ?? Promise.resolve(null),
      ])
      if (st) setMcpStatus(st)
      if (sn) setMcpSnippets(sn)
      if (br) setBridgeStatus(br)
    } catch (err: unknown) {
      setBridgeError(err instanceof Error ? err.message : 'Failed to load MCP & BYOK bridge')
    } finally {
      setLoadingBridge(false)
    }
  }, [targetAccountId])

  useEffect(() => {
    void loadBridgeAndMcp()
  }, [loadBridgeAndMcp])

  const handleRunWorkflow = async (wf: ByokWorkflowKind) => {
    setRunningWorkflow(wf)
    setWorkflowError(null)
    try {
      const res = await window.guidegram?.byokRunWorkflow?.(wf, targetAccountId, 20)
      if (res) setWorkflowResult(res)
    } catch (err: unknown) {
      setWorkflowError(err instanceof Error ? err.message : 'Workflow execution failed')
    } finally {
      setRunningWorkflow(null)
    }
  }

  return (
    <div className="space-y-5 animate-in fade-in duration-100">
      <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-500/10 via-primary-500/10 to-transparent border border-amber-500/20 space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-amber-500/20 text-amber-400">
              <Zap className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-gray-100">Model Context Protocol (MCP) Server</h3>
              <p className="text-[11px] text-gray-400">
                Autonomous AI Agent control for Claude Desktop, Cursor &amp; Antigravity
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                mcpStatus?.isRunning
                  ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                  : 'bg-rose-500/15 text-rose-400 border-rose-500/30'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${mcpStatus?.isRunning ? 'bg-emerald-400 animate-pulse' : 'bg-rose-400'}`}
              />
              {mcpStatus?.isRunning ? `Online (Port ${mcpStatus.port || draft.mcpPort})` : 'Offline'}
            </span>
          </div>
        </div>
        <div className="text-[11px] text-gray-400 leading-relaxed pt-1">
          Enables AI agents to query dialogs, respond to customer messages, resolve channels, and download files at turbo
          speeds using Guidegrams 24-worker parallel engine.
        </div>
      </div>

      {/* L2 Unified BYOK + MCP Control Plane */}
      <div className="p-4 rounded-2xl bg-dark-800 border border-emerald-500/20 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bot className="w-4 h-4 text-emerald-400" />
            <div>
              <div className="text-xs font-bold text-gray-100">
                Unified BYOK + MCP Automation Bridge (L2)
              </div>
              <div className="text-[11px] text-gray-400">
                Encrypted local BYOK keys routed alongside {mcpStatus?.activeToolsCount ?? 27} local MCP tools
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void loadBridgeAndMcp()}
            disabled={loadingBridge}
            className="p-1.5 rounded-lg bg-dark-900 border border-white/10 text-gray-300 hover:text-white cursor-pointer"
            title="Refresh L2 Bridge Status"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingBridge ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {bridgeError && (
          <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs flex items-center justify-between">
            <span>{bridgeError}</span>
            <button
              type="button"
              onClick={() => void loadBridgeAndMcp()}
              className="px-2 py-1 rounded bg-rose-500/20 text-rose-200 font-semibold cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
          <div className="p-2.5 rounded-xl bg-dark-900 border border-white/5">
            <div className="text-gray-400 text-[10px]">BYOK Vault Keys</div>
            <div className="text-sm font-bold text-emerald-300 font-mono">
              {bridgeStatus?.byokKeysCount ?? 0}
            </div>
          </div>
          <div className="p-2.5 rounded-xl bg-dark-900 border border-white/5">
            <div className="text-gray-400 text-[10px]">MCP Tools</div>
            <div className="text-sm font-bold text-amber-300 font-mono">
              {bridgeStatus?.mcp.activeToolsCount ?? mcpStatus?.activeToolsCount ?? 27}
            </div>
          </div>
          <div className="p-2.5 rounded-xl bg-dark-900 border border-white/5">
            <div className="text-gray-400 text-[10px]">Connected Accounts</div>
            <div className="text-sm font-bold text-cyan-300 font-mono">
              {bridgeStatus ? `${bridgeStatus.connectedAccountsCount}/${bridgeStatus.accountsCount}` : '0/0'}
            </div>
          </div>
          <div className="p-2.5 rounded-xl bg-dark-900 border border-white/5">
            <div className="text-gray-400 text-[10px]">Providers</div>
            <div className="text-xs font-semibold text-gray-200 truncate">
              {bridgeStatus?.byokProviders.length ? bridgeStatus.byokProviders.join(', ') : 'None'}
            </div>
          </div>
        </div>

        {bridgeStatus && bridgeStatus.byokKeys.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {bridgeStatus.byokKeys.map((k) => (
              <span
                key={k.id}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-dark-900 border border-white/10 text-[11px] text-gray-300 font-mono"
              >
                <KeyRound className="w-3 h-3 text-emerald-400" />
                <span>{k.provider}</span>
                <span className="text-gray-500">{k.keyHint}</span>
              </span>
            ))}
          </div>
        ) : (
          <div className="text-[11px] text-gray-500 bg-dark-900/60 border border-white/5 rounded-xl px-3 py-2">
            No BYOK keys registered yet. Add an AES-256-GCM key in the AI Compose &amp; Tones tab to bind it here.
          </div>
        )}

        <div className="pt-2 border-t border-white/5 space-y-2">
          <div className="text-[11px] font-semibold text-gray-300">
            Cross-Account Local Workflows (Zero Secret Exposure)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => void handleRunWorkflow('unified_inbox_triage')}
              disabled={runningWorkflow !== null}
              className="px-3 py-2 rounded-xl bg-dark-900 hover:bg-dark-750 border border-white/10 text-left text-xs text-gray-200 flex items-center justify-between cursor-pointer disabled:opacity-50"
            >
              <span className="flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5 text-cyan-400" />
                <span>Unified Inbox Triage</span>
              </span>
              {runningWorkflow === 'unified_inbox_triage' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-cyan-400" />
              ) : (
                <Play className="w-3 h-3 text-gray-400" />
              )}
            </button>
            <button
              type="button"
              onClick={() => void handleRunWorkflow('contact_changes_summary')}
              disabled={runningWorkflow !== null}
              className="px-3 py-2 rounded-xl bg-dark-900 hover:bg-dark-750 border border-white/10 text-left text-xs text-gray-200 flex items-center justify-between cursor-pointer disabled:opacity-50"
            >
              <span className="flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-amber-400" />
                <span>Contact Changes Digest</span>
              </span>
              {runningWorkflow === 'contact_changes_summary' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-400" />
              ) : (
                <Play className="w-3 h-3 text-gray-400" />
              )}
            </button>
            <button
              type="button"
              onClick={() => void handleRunWorkflow('anti_delete_audit')}
              disabled={runningWorkflow !== null}
              className="px-3 py-2 rounded-xl bg-dark-900 hover:bg-dark-750 border border-white/10 text-left text-xs text-gray-200 flex items-center justify-between cursor-pointer disabled:opacity-50"
            >
              <span className="flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
                <span>Anti-Delete Audit</span>
              </span>
              {runningWorkflow === 'anti_delete_audit' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-rose-400" />
              ) : (
                <Play className="w-3 h-3 text-gray-400" />
              )}
            </button>
          </div>

          {workflowError && (
            <div className="p-2 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-[11px]">
              {workflowError}
            </div>
          )}

          {workflowResult && (
            <div className="p-3 rounded-xl bg-dark-950 border border-white/10 space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-mono text-emerald-300">{workflowResult.workflow}</span>
                <span className="text-gray-400">
                  {workflowResult.totalMatched} item(s) · Scope: {workflowResult.accountScope.length} account(s)
                </span>
              </div>
              {workflowResult.items.length === 0 ? (
                <div className="text-[11px] text-gray-500 py-1">No matching items found in local cache.</div>
              ) : (
                <pre className="text-[10px] text-gray-300 font-mono overflow-x-auto max-h-36">
                  {JSON.stringify(workflowResult.items.slice(0, 8), null, 2)}
                </pre>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="p-4 rounded-2xl bg-dark-800 border border-white/5 space-y-4">
        <div className="text-xs font-bold text-accent-cyan">Server Configuration</div>

        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-gray-200">Enable Local MCP Server</div>
            <div className="text-[11px] text-gray-400">Allow AI tools to communicate with Guidegram locally</div>
          </div>
          <button
            type="button"
            onClick={() => updateDraft({ mcpEnabled: !draft.mcpEnabled })}
            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer ${
              draft.mcpEnabled ? 'bg-primary-500' : 'bg-dark-900 border border-white/10'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                draft.mcpEnabled ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
          <div>
            <label className="text-[11px] font-medium text-gray-300 block mb-1">Local Port</label>
            <input
              type="number"
              value={draft.mcpPort}
              onChange={(e) => updateDraft({ mcpPort: Number(e.target.value) || 39527 })}
              className="w-full px-3 py-2 text-xs bg-dark-900 border border-white/10 rounded-xl text-gray-200 focus:outline-none focus:border-primary-500 font-mono"
              placeholder="39527"
            />
          </div>
          <div>
            <label className="text-[11px] font-medium text-gray-300 block mb-1">
              Allowed Chat IDs (Security Whitelist)
            </label>
            <input
              type="text"
              value={draft.mcpAllowedChats}
              onChange={(e) => updateDraft({ mcpAllowedChats: e.target.value })}
              className="w-full px-3 py-2 text-xs bg-dark-900 border border-white/10 rounded-xl text-gray-200 focus:outline-none focus:border-primary-500 font-mono"
              placeholder="Leave empty for all chats, or e.g. 123456, -10098765"
            />
          </div>
        </div>

        <div>
          <label className="text-[11px] font-medium text-gray-300 block mb-1">Default AI Downloads Directory</label>
          <div className="flex gap-2">
            <input
              type="text"
              value={draft.mcpDownloadDir}
              onChange={(e) => updateDraft({ mcpDownloadDir: e.target.value })}
              className="flex-1 px-3 py-2 text-xs bg-dark-900 border border-white/10 rounded-xl text-gray-200 focus:outline-none focus:border-primary-500 font-mono text-[11px]"
              placeholder="Default system downloads / Guidegram"
            />
            <button
              type="button"
              onClick={async () => {
                const dir = await window.guidegram?.selectDownloadDirectory?.()
                if (dir) updateDraft({ mcpDownloadDir: dir })
              }}
              className="px-3 py-2 text-xs font-semibold bg-dark-750 hover:bg-dark-700 text-gray-200 rounded-xl border border-white/10 transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <Folder className="w-3.5 h-3.5" />
              <span>Browse...</span>
            </button>
          </div>
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="button"
            onClick={async () => {
              const allowedList = draft.mcpAllowedChats
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean)
              await window.guidegram?.mcpUpdateConfig?.({
                enabled: draft.mcpEnabled,
                port: draft.mcpPort,
                allowedChatIds: allowedList,
                defaultDownloadDir: draft.mcpDownloadDir,
              })
              await loadBridgeAndMcp()
              setSaved(true)
              setTimeout(() => setSaved(false), 2000)
            }}
            className="px-4 py-2 rounded-xl text-xs font-bold bg-primary-600 hover:bg-primary-500 text-white shadow-sm flex items-center gap-2 cursor-pointer transition-all"
          >
            {saved ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
            <span>{saved ? 'Saved Successfully' : 'Apply & Restart MCP'}</span>
          </button>
        </div>
      </div>

      <div className="p-4 rounded-2xl bg-dark-800 border border-white/5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="text-xs font-bold text-accent-cyan">AI Host Connection Snippets</div>
          <span className="text-[10px] text-gray-400">Copy to your AI tool configuration</span>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-gray-300">
              Claude Desktop (claude_desktop_config.json)
            </span>
            <button
              type="button"
              onClick={async () => {
                if (mcpSnippets?.claudeDesktop) {
                  await copyTextToClipboard(mcpSnippets.claudeDesktop)
                  setMcpCopiedTarget('claude')
                  setTimeout(() => setMcpCopiedTarget(null), 2000)
                }
              }}
              className="px-2.5 py-1 text-[10px] font-bold rounded-lg bg-dark-900 hover:bg-dark-750 text-gray-200 border border-white/10 flex items-center gap-1 cursor-pointer transition-colors"
            >
              {mcpCopiedTarget === 'claude' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
              <span>{mcpCopiedTarget === 'claude' ? 'Copied!' : 'Copy JSON'}</span>
            </button>
          </div>
          <pre className="p-3 bg-dark-950 rounded-xl text-[10px] text-amber-200/90 font-mono overflow-x-auto border border-white/5 max-h-36">
            {mcpSnippets?.claudeDesktop || 'Loading snippet...'}
          </pre>
        </div>

        <div className="space-y-1.5 pt-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-gray-300">
              Cursor (.cursor/mcp.json or Settings &gt; MCP)
            </span>
            <button
              type="button"
              onClick={async () => {
                if (mcpSnippets?.cursor) {
                  await copyTextToClipboard(mcpSnippets.cursor)
                  setMcpCopiedTarget('cursor')
                  setTimeout(() => setMcpCopiedTarget(null), 2000)
                }
              }}
              className="px-2.5 py-1 text-[10px] font-bold rounded-lg bg-dark-900 hover:bg-dark-750 text-gray-200 border border-white/10 flex items-center gap-1 cursor-pointer transition-colors"
            >
              {mcpCopiedTarget === 'cursor' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
              <span>{mcpCopiedTarget === 'cursor' ? 'Copied!' : 'Copy JSON'}</span>
            </button>
          </div>
          <pre className="p-3 bg-dark-950 rounded-xl text-[10px] text-primary-200/90 font-mono overflow-x-auto border border-white/5 max-h-36">
            {mcpSnippets?.cursor || 'Loading snippet...'}
          </pre>
        </div>
      </div>

      <div className="p-4 rounded-2xl bg-dark-800 border border-white/5 space-y-3">
        <div className="text-xs font-bold text-accent-cyan">
          Active MCP Tools in Guidegram ({mcpStatus?.activeToolsCount ?? 27} Built-in Tools)
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-[11px]">
          <div className="p-3 rounded-xl bg-dark-900 border border-white/5 space-y-1">
            <div className="font-bold text-gray-200 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-primary-400" />
              <span>Accounts &amp; Context</span>
            </div>
            <p className="text-gray-400 text-[10px]">telegram_list_accounts, telegram_switch_active_account</p>
          </div>
          <div className="p-3 rounded-xl bg-dark-900 border border-white/5 space-y-1">
            <div className="font-bold text-gray-200 flex items-center gap-1.5">
              <MessageSquare className="w-3.5 h-3.5 text-emerald-400" />
              <span>Customer Messaging</span>
            </div>
            <p className="text-gray-400 text-[10px]">
              telegram_get_dialogs, telegram_get_chat_history, telegram_send_message, telegram_send_typing,
              telegram_mark_as_read
            </p>
          </div>
          <div className="p-3 rounded-xl bg-dark-900 border border-white/5 space-y-1">
            <div className="font-bold text-gray-200 flex items-center gap-1.5">
              <Download className="w-3.5 h-3.5 text-amber-400" />
              <span>Media &amp; Channels</span>
            </div>
            <p className="text-gray-400 text-[10px]">
              telegram_resolve_peer, telegram_list_channel_media, telegram_download_file (24-worker parallel turbo)
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

export default McpAgentsTab
