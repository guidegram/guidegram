import { ipcContract } from './ipcContract'

export interface AgentProviderInfo {
  id: string
  title: string
  vendor: string
  keyUrl: string
  modelsSearchable: boolean
  iconEmojiId: string | null
}

export interface AgentProvidersListResult {
  hash: string
  notModified: boolean
  providers: AgentProviderInfo[]
}

export interface AgentModelInfo {
  id: string
  name: string
  description: string | null
  effortSupported: boolean
  iconEmojiId: string | null
}

export interface AgentModelsListResult {
  models: AgentModelInfo[]
  nextOffset: string | null
}

export interface AgentProviderKeyInfo {
  provider: string
  keyLast4: string
  dateConnected: number
}

export interface AgentSettingsInfo {
  effortSupported: boolean
  keys: AgentProviderKeyInfo[]
  activeProvider: string | null
  model: string | null
  modelName: string | null
  effort: string | null
}

export interface AgentGetModelsParams {
  provider: string
  query?: string
  offset?: string
  limit?: number
}

export interface AgentConnectParams {
  provider: string
  key?: string
  useVaultKeyId?: string
}

export interface AiComposeToneInput {
  kind?: 'default' | 'id' | 'slug' | 'single_use'
  tone?: string
  id?: number
  accessHash?: number
  slug?: string
  customPrompt?: string
}

export interface AiComposeStyleConfig {
  emojify: boolean
  proofread: boolean
  toLang?: string
  tone?: AiComposeToneInput | null
}

export interface ByokKeySummary {
  id: string
  provider: string
  label: string
  keyHint: string
  modelDefault: string
  createdAt: number
  updatedAt: number
}

export interface SaveByokKeyParams {
  id?: string
  provider: string
  label?: string
  apiKey: string
  modelDefault?: string
}

export type ByokWorkflowKind =
  | 'unified_inbox_triage'
  | 'contact_changes_summary'
  | 'anti_delete_audit'

export interface ByokWorkflowDescriptor {
  id: ByokWorkflowKind
  title: string
  description: string
}

export interface ByokBridgeMcpStatus {
  isRunning: boolean
  port: number
  enabled: boolean
  activeToolsCount: number
}

export interface ByokBridgeStatus {
  mcp: ByokBridgeMcpStatus
  byokKeysCount: number
  byokProviders: string[]
  byokKeys: ByokKeySummary[]
  accountsCount: number
  connectedAccountsCount: number
  activeAccountId: string | null
  availableWorkflows: ByokWorkflowDescriptor[]
}

export interface ByokWorkflowItem {
  accountId: string
  chatId?: string
  title?: string
  unreadCount?: number
  isMuted?: boolean
  lastMessageText?: string
  lastMessageDate?: number
  id?: string
  userId?: string
  changeType?: string
  oldValue?: string | null
  newValue?: string | null
  timestamp?: number
  totalDeleted?: number
  totalEdited?: number
}

export interface ByokWorkflowResult {
  workflow: ByokWorkflowKind
  accountScope: string[]
  activeByok: ByokKeySummary | null
  totalMatched: number
  items: ByokWorkflowItem[]
}

export const agentApi = {
  agentGetProviders: (accountId: string, hash = 0): Promise<AgentProvidersListResult> =>
    ipcContract.invoke('agent:get-providers', { accountId, hash }),

  agentGetModels: (
    accountId: string,
    params: AgentGetModelsParams
  ): Promise<AgentModelsListResult> =>
    ipcContract.invoke('agent:get-models', { accountId, ...params }),

  agentGetSettings: (accountId: string): Promise<AgentSettingsInfo> =>
    ipcContract.invoke('agent:get-settings', { accountId }),

  agentConnect: (accountId: string, params: AgentConnectParams): Promise<AgentSettingsInfo> =>
    ipcContract.invoke('agent:connect', { accountId, ...params }),

  agentDisconnect: (accountId: string, provider: string): Promise<AgentSettingsInfo> =>
    ipcContract.invoke('agent:disconnect', { accountId, provider }),

  agentSetActiveProvider: (accountId: string, provider: string): Promise<AgentSettingsInfo> =>
    ipcContract.invoke('agent:set-active-provider', { accountId, provider }),

  agentSetModel: (accountId: string, model: string): Promise<AgentSettingsInfo> =>
    ipcContract.invoke('agent:set-model', { accountId, model }),

  agentSetEffort: (accountId: string, effort: string): Promise<AgentSettingsInfo> =>
    ipcContract.invoke('agent:set-effort', { accountId, effort }),

  aicomposeSetChatStyle: (
    accountId: string,
    peerId: string,
    style?: AiComposeStyleConfig | null
  ): Promise<boolean> =>
    ipcContract.invoke('aicompose:set-chat-style', { accountId, peerId, style }),

  byokListKeys: (provider?: string): Promise<ByokKeySummary[]> =>
    ipcContract.invoke('byok:list-keys', { provider }),

  byokSaveKey: (params: SaveByokKeyParams): Promise<ByokKeySummary> =>
    ipcContract.invoke('byok:save-key', params),

  byokDeleteKey: (id: string): Promise<boolean> =>
    ipcContract.invoke('byok:delete-key', { id }),

  byokSetDefaultModel: (id: string, modelDefault: string): Promise<ByokKeySummary | null> =>
    ipcContract.invoke('byok:set-default-model', { id, modelDefault }),

  byokGetBridgeStatus: (accountId?: string): Promise<ByokBridgeStatus> =>
    ipcContract.invoke('byok:get-bridge-status', { accountId }),

  byokRunWorkflow: (
    workflow: ByokWorkflowKind,
    accountId?: string,
    limit = 20
  ): Promise<ByokWorkflowResult> =>
    ipcContract.invoke('byok:run-workflow', { workflow, accountId, limit }),
}
