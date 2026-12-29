import { ipcContract } from './ipcContract'
import type {
  McpServerConfig,
} from '../../types/telegramTypes'

export const mcpApi = {
  mcpGetStatus: (): Promise<{ isRunning: boolean; port: number; enabled: boolean; activeToolsCount: number }> =>
    ipcContract.invoke('mcp:get-status'),
  mcpGetConfig: (): Promise<McpServerConfig> =>
    ipcContract.invoke('mcp:get-config'),
  mcpUpdateConfig: (config: Partial<McpServerConfig>): Promise<McpServerConfig> =>
    ipcContract.invoke('mcp:update-config', { config }),
  mcpGetConfigSnippets: (): Promise<{ claudeDesktop: string; cursor: string; sse: string; bridgePath: string; port: number }> =>
    ipcContract.invoke('mcp:get-config-snippets'),
}
