import { ipcContract } from './ipcContract'
import type { MtprotoDynamicParams } from './ipcTypes'

export interface AgentProviderEntry {
  models_searchable?: boolean
  id: string
  title: string
  vendor: string
  key_url: string
  icon_emoji_id?: string | number | null
}

export interface AgentProvidersResponse {
  hash?: string | number
  providers?: AgentProviderEntry[]
  notModified?: boolean
  [key: string]: unknown
}

export interface AgentModelEntry {
  effort_supported?: boolean
  id: string
  name: string
  description?: string | null
  icon_emoji_id?: string | number | null
}

export interface AgentModelsResponse {
  models?: AgentModelEntry[]
  next_offset?: string | null
  [key: string]: unknown
}

export interface AgentProviderKeyEntry {
  provider: string
  key_last4: string
  date_connected: number
}

export interface AgentSettingsResponse {
  effort_supported?: boolean
  keys?: AgentProviderKeyEntry[]
  active_provider?: string | null
  model?: string | null
  model_name?: string | null
  effort?: string | null
  [key: string]: unknown
}

export interface FragmentAssignUsernameResponse {
  ok?: boolean
  assigned?: boolean
  username?: string
  [key: string]: unknown
}

export const rawRpcApiPart10 = {
  agentGetProvidersRaw: (
    accountId: string,
    hash: bigint | number | string = 0,
  ): Promise<AgentProvidersResponse> =>
    ipcContract.invoke('telegram:agent:get-providers-raw', { accountId, hash }),
  agentGetSettingsRaw: (accountId: string): Promise<AgentSettingsResponse> =>
    ipcContract.invoke('telegram:agent:get-settings-raw', { accountId }),
  agentGetModelsRaw: (
    accountId: string,
    params: {
      provider: string
      query?: string
      offset?: string
      limit?: number
    },
  ): Promise<AgentModelsResponse> =>
    ipcContract.invoke('telegram:agent:get-models-raw', {
      accountId,
      limit: 50,
      ...params,
    }),
  agentSetModelRaw: (accountId: string, model: string): Promise<AgentSettingsResponse> =>
    ipcContract.invoke('telegram:agent:set-model-raw', { accountId, model }),
  agentSetEffortRaw: (accountId: string, effort: string): Promise<AgentSettingsResponse> =>
    ipcContract.invoke('telegram:agent:set-effort-raw', { accountId, effort }),
  agentConnectRaw: (
    accountId: string,
    provider: string,
    key: string,
  ): Promise<AgentSettingsResponse> =>
    ipcContract.invoke('telegram:agent:connect-raw', { accountId, provider, key }),
  agentDisconnectRaw: (accountId: string, provider: string): Promise<AgentSettingsResponse> =>
    ipcContract.invoke('telegram:agent:disconnect-raw', { accountId, provider }),
  agentSetActiveProviderRaw: (
    accountId: string,
    provider: string,
  ): Promise<AgentSettingsResponse> =>
    ipcContract.invoke('telegram:agent:set-active-provider-raw', { accountId, provider }),
  fragmentAssignUsernameRaw: (
    accountId: string,
    params: { peer?: MtprotoDynamicParams | string; username: string },
  ): Promise<FragmentAssignUsernameResponse> =>
    ipcContract.invoke('telegram:fragment:assign-username-raw', { accountId, ...params }),
}
