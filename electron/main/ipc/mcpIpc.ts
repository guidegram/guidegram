import { app } from 'electron'
import path from 'path'
import { mainContext } from '../context'
import { registerUniqueIpcHandle } from '../ipcRegistry'
import type { McpServerConfig } from '../../telegram/types'

export function registerMcpIpc(): void {
  registerUniqueIpcHandle('mcp:get-status', async () => {
    return mainContext.mcpServer
      ? mainContext.mcpServer.getStatus()
      : { isRunning: false, port: 39527, enabled: false, activeToolsCount: 0 }
  })

  registerUniqueIpcHandle('mcp:get-config', async () => {
    return mainContext.mcpServer ? mainContext.mcpServer.getConfig() : mainContext.sessionStore.getConfig()?.mcp
  })

  registerUniqueIpcHandle('mcp:update-config', async (_event, { config }: { config: Partial<McpServerConfig> }) => {
    if (mainContext.mcpServer) {
      mainContext.mcpServer.updateConfig(config)
      return mainContext.mcpServer.getConfig()
    }
    const current = mainContext.sessionStore.getConfig()?.mcp || { enabled: true, port: 39527 }
    const updated = { ...current, ...config }
    mainContext.sessionStore.updateConfig({ mcp: updated })
    return updated
  })

  registerUniqueIpcHandle('mcp:get-config-snippets', async () => {
    const bridgeScriptPath = (app.isPackaged ? path.join(process.resourcesPath, 'scripts', 'mcp-bridge.mjs') : path.resolve(mainContext.electronDir, '../scripts/mcp-bridge.mjs')).replace(/\\/g, '/')
    const port = mainContext.mcpServer?.getConfig().port || 39527

    const claudeDesktop = {
      mcpServers: {
        guidegram: {
          command: 'node',
          args: [bridgeScriptPath, '--port', String(port)],
        },
      },
    }

    const cursor = {
      mcpServers: {
        guidegram: {
          command: 'node',
          args: [bridgeScriptPath, '--port', String(port)],
        },
      },
    }

    const sseConfig = {
      mcpServers: {
        guidegram: {
          url: `http://127.0.0.1:${port}/sse`,
        },
      },
    }

    return {
      claudeDesktop: JSON.stringify(claudeDesktop, null, 2),
      cursor: JSON.stringify(cursor, null, 2),
      sse: JSON.stringify(sseConfig, null, 2),
      bridgePath: bridgeScriptPath,
      port,
    }
  })
}
