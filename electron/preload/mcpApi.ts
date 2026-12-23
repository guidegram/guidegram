import { ipcRenderer } from 'electron'
import type {
  McpServerConfig,
} from '../telegram/types'

export const mcpApi = {
  mcpGetStatus: (): Promise<{ isRunning: boolean; port: number; enabled: boolean; activeToolsCount: number }> =>
    ipcRenderer.invoke('mcp:get-status'),
  mcpGetConfig: (): Promise<McpServerConfig> =>
    ipcRenderer.invoke('mcp:get-config'),
  mcpUpdateConfig: (config: Partial<McpServerConfig>): Promise<McpServerConfig> =>
    ipcRenderer.invoke('mcp:update-config', { config }),
  mcpGetConfigSnippets: (): Promise<{ claudeDesktop: string; cursor: string; sse: string; bridgePath: string; port: number }> =>
    ipcRenderer.invoke('mcp:get-config-snippets'),
}
