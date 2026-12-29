import assert from 'node:assert/strict'
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { readPreloadTree, readSettingsModalTree } from './helpers/readSourceTree.mjs'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const rootDir = path.resolve(__dirname, '..')

console.log('🧪 Starting Native Rust Guidegram MCP Server & Bridge Verification Suite...')

// 1. Verify Native Rust MCP Module Existence & Structural Contents
console.log('🔹 1. Verifying src-tauri/src/mcp/ Modules & Bridge Script...')
const mcpModPath = path.join(rootDir, 'src-tauri', 'src', 'mcp', 'mod.rs')
const mcpServerPath = path.join(rootDir, 'src-tauri', 'src', 'mcp', 'server.rs')
const mcpToolsPath = path.join(rootDir, 'src-tauri', 'src', 'mcp', 'tools.rs')
const mcpEventBusPath = path.join(rootDir, 'src-tauri', 'src', 'mcp', 'event_bus.rs')
for (const p of [mcpModPath, mcpServerPath, mcpToolsPath, mcpEventBusPath]) {
  assert.ok(fs.existsSync(p), `Missing native MCP Rust module: ${path.relative(rootDir, p)}`)
}

const mcpServerContent = fs.readFileSync(mcpServerPath, 'utf-8')
assert.ok(mcpServerContent.includes('pub struct McpServer'), 'server.rs must declare McpServer')
assert.ok(mcpServerContent.includes('"tools/list"'), 'server.rs must handle tools/list')
assert.ok(mcpServerContent.includes('"tools/call"'), 'server.rs must handle tools/call')
assert.ok(mcpServerContent.includes('"/health"'), 'server.rs must handle /health endpoint')
assert.ok(mcpServerContent.includes('"/sse"'), 'server.rs must handle /sse endpoint')
assert.ok(mcpServerContent.includes('StatusCode::NO_CONTENT'), 'server.rs must return 204 NO_CONTENT for notifications')
assert.ok(mcpServerContent.includes('is_allowed_origin'), 'server.rs must validate CORS origins')

const mcpToolsContent = fs.readFileSync(mcpToolsPath, 'utf-8')
const requiredTools = [
  'telegram_list_accounts',
  'telegram_switch_active_account',
  'telegram_get_dialogs',
  'telegram_get_chat_history',
  'telegram_send_typing',
  'telegram_send_message',
  'telegram_mark_as_read',
  'telegram_send_media',
  'telegram_forward_messages',
  'telegram_send_reaction',
  'telegram_manage_message',
  'telegram_create_poll',
  'telegram_resolve_peer',
  'telegram_list_channel_media',
  'telegram_download_file',
  'telegram_search_messages',
  'telegram_search_contacts',
  'telegram_search_dialogs',
  'telegram_manage_channel',
  'telegram_discover_methods',
  'telegram_invoke_raw_method',
  'telegram_get_recent_events',
  'telegram_wait_for_events',
  'telegram_create_watcher',
  'telegram_get_watcher_feed',
  'telegram_list_watchers',
  'telegram_delete_watcher',
]
for (const tool of requiredTools) {
  assert.ok(mcpToolsContent.includes(`"${tool}"`), `tools.rs must define and dispatch ${tool}`)
}
assert.ok(mcpToolsContent.includes('FLOOD_WAIT_'), 'tools.rs must preserve FloodWait error formatting')
assert.ok(mcpToolsContent.includes('allowed_chat_ids'), 'tools.rs must enforce allowed_chat_ids whitelist')

// Bridge script
const bridgeScriptPath = path.join(rootDir, 'scripts', 'mcp-bridge.mjs')
assert.ok(fs.existsSync(bridgeScriptPath), 'scripts/mcp-bridge.mjs must exist')
const bridgeContent = fs.readFileSync(bridgeScriptPath, 'utf-8')
assert.ok(bridgeContent.includes('readline.createInterface'), 'bridge must read lines from stdin')
assert.ok(bridgeContent.includes('sendJsonRpcToMcp'), 'bridge must forward JSON-RPC to MCP server')
assert.ok(bridgeContent.includes('res.statusCode === 204'), 'bridge must handle HTTP 204 without throwing JSON parse error')
assert.ok(!bridgeContent.includes('electron'), 'scripts/mcp-bridge.mjs must NOT reference Electron')

console.log('   ✅ Native Rust MCP modules, 27 tools, and stdio bridge verified.')

// 2. Rust Router & Platform API Integration
console.log('🔹 2. Verifying Rust IPC Router & src/platform/api/ MCP Integration...')
const routerContent = fs.readFileSync(path.join(rootDir, 'src-tauri', 'src', 'ipc', 'router.rs'), 'utf-8')
assert.ok(routerContent.includes('"mcp:get-status"'), 'router.rs must handle mcp:get-status')
assert.ok(routerContent.includes('"mcp:get-config"'), 'router.rs must handle mcp:get-config')
assert.ok(routerContent.includes('"mcp:update-config"'), 'router.rs must handle mcp:update-config')
assert.ok(routerContent.includes('"mcp:get-config-snippets"'), 'router.rs must handle mcp:get-config-snippets')

const appStateContent = fs.readFileSync(path.join(rootDir, 'src-tauri', 'src', 'app_state.rs'), 'utf-8')
assert.ok(appStateContent.includes('McpServer'), 'app_state.rs must hold McpServer runtime')

const preloadContent = readPreloadTree(rootDir)
assert.ok(preloadContent.includes('mcpGetStatus'), 'src/platform/api must expose mcpGetStatus')
assert.ok(preloadContent.includes('mcpGetConfig'), 'src/platform/api must expose mcpGetConfig')
assert.ok(preloadContent.includes('mcpUpdateConfig'), 'src/platform/api must expose mcpUpdateConfig')
assert.ok(preloadContent.includes('mcpGetConfigSnippets'), 'src/platform/api must expose mcpGetConfigSnippets')

console.log('   ✅ Rust IPC Router & Platform API MCP bindings verified.')

// 3. UI Settings Integration
console.log('🔹 3. Verifying UI Settings Modal AI & MCP Tab...')
const settingsModalContent = readSettingsModalTree(rootDir)
assert.ok(
  settingsModalContent.includes("activeTab === 'mcp'") ||
    (settingsModalContent.includes('mcp: McpAgentsTab') && settingsModalContent.includes("id: 'mcp'")),
  'SettingsModal must have mcp tab panel'
)
assert.ok(settingsModalContent.includes('AI & MCP Agents'), 'SettingsModal must have AI & MCP Agents button')
assert.ok(settingsModalContent.includes('mcpGetConfigSnippets'), 'SettingsModal must fetch config snippets')
assert.ok(settingsModalContent.includes('claude_desktop_config.json'), 'SettingsModal must render Claude Desktop snippet')
assert.ok(settingsModalContent.includes('.cursor/mcp.json'), 'SettingsModal must render Cursor snippet')
console.log('   ✅ Settings UI AI & MCP integration verified.')

// 4. Live HTTP JSON-RPC 2.0 Server & Stdio Bridge Integration
console.log('🔹 4. Running Live Stdio Bridge Integration Test...')
const TEST_PORT = 39589

const testMcpServer = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')

  if (req.method === 'OPTIONS') {
    res.writeHead(204)
    res.end()
    return
  }

  if (req.url === '/health' || req.url === '/status') {
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ status: 'ok', service: 'Guidegram MCP Test Server', version: '3.0.0' }))
    return
  }

  if (req.method === 'POST' && (req.url === '/' || req.url === '/mcp')) {
    let body = ''
    req.on('data', (c) => (body += c))
    req.on('end', () => {
      const msg = JSON.parse(body)
      const { id, method, params } = msg

      if (id === undefined || id === null) {
        res.writeHead(204)
        res.end()
        return
      }

      if (method === 'initialize') {
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({
          jsonrpc: '2.0',
          id,
          result: {
            protocolVersion: '2024-11-05',
            capabilities: { tools: { listChanged: true } },
            serverInfo: { name: 'guidegram-mcp', version: '3.0.0' }
          }
        }))
        return
      }

      if (method === 'tools/list') {
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({
          jsonrpc: '2.0',
          id,
          result: {
            tools: [
              { name: 'telegram_list_accounts', description: 'Lists accounts', inputSchema: { type: 'object' } },
              { name: 'telegram_switch_active_account', description: 'Switches account', inputSchema: { type: 'object' } },
              { name: 'telegram_get_dialogs', description: 'Gets dialogs', inputSchema: { type: 'object' } },
              { name: 'telegram_get_chat_history', description: 'Gets chat history', inputSchema: { type: 'object' } },
              { name: 'telegram_send_typing', description: 'Sends typing status', inputSchema: { type: 'object' } },
              { name: 'telegram_send_message', description: 'Sends customer message', inputSchema: { type: 'object' } },
              { name: 'telegram_mark_as_read', description: 'Marks chat read', inputSchema: { type: 'object' } },
              { name: 'telegram_resolve_peer', description: 'Resolves peer', inputSchema: { type: 'object' } },
              { name: 'telegram_list_channel_media', description: 'Lists channel media', inputSchema: { type: 'object' } },
              { name: 'telegram_download_file', description: 'Downloads file', inputSchema: { type: 'object' } },
            ]
          }
        }))
        return
      }

      if (method === 'tools/call') {
        const toolName = params?.name
        const toolArgs = params?.arguments || {}

        if (toolName === 'telegram_send_message' && toolArgs.text === 'TRIGGER_ERROR') {
          res.writeHead(200, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({
            jsonrpc: '2.0',
            id,
            result: {
              content: [{ type: 'text', text: 'Error: Rate limit hit (FLOOD_WAIT_30)' }],
              isError: true,
            }
          }))
          return
        }

        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({
          jsonrpc: '2.0',
          id,
          result: {
            content: [
              { type: 'text', text: JSON.stringify({ success: true, toolCalled: toolName, argsReceived: toolArgs }) }
            ],
            isError: false
          }
        }))
        return
      }

      if (method === 'ping') {
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ jsonrpc: '2.0', id, result: {} }))
        return
      }

      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ jsonrpc: '2.0', id, error: { code: -32601, message: 'Method not found' } }))
    })
    return
  }

  res.writeHead(404)
  res.end()
})

await new Promise((resolve) => testMcpServer.listen(TEST_PORT, '127.0.0.1', resolve))

const bridge = spawn('node', [bridgeScriptPath, '--port', String(TEST_PORT), '--no-spawn'], {
  stdio: ['pipe', 'pipe', 'pipe'],
})

function sendRpc(msg, withHeader = false) {
  return new Promise((resolve, reject) => {
    let buffer = ''
    const onData = (chunk) => {
      buffer += chunk.toString()
      if (buffer.includes('\n')) {
        bridge.stdout.removeListener('data', onData)
        try {
          resolve(JSON.parse(buffer.trim()))
        } catch (e) {
          reject(e)
        }
      }
    }
    bridge.stdout.on('data', onData)
    const jsonStr = JSON.stringify(msg)
    if (withHeader) {
      bridge.stdin.write(`Content-Length: ${Buffer.byteLength(jsonStr)}\r\n\r\n${jsonStr}\n`)
    } else {
      bridge.stdin.write(jsonStr + '\n')
    }
  })
}

await new Promise((r) => setTimeout(r, 400))

const initResp = await sendRpc({
  jsonrpc: '2.0',
  id: 1,
  method: 'initialize',
  params: { protocolVersion: '2024-11-05' }
})
assert.equal(initResp.id, 1)
assert.equal(initResp.result.serverInfo.name, 'guidegram-mcp')

bridge.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n')
await new Promise((r) => setTimeout(r, 150))

const listResp = await sendRpc({
  jsonrpc: '2.0',
  id: 2,
  method: 'tools/list',
  params: {}
})
assert.equal(listResp.id, 2)
assert.equal(listResp.result.tools.length, 10, 'All 10 test MCP tools must be returned in tools/list')

const callResp = await sendRpc({
  jsonrpc: '2.0',
  id: 3,
  method: 'tools/call',
  params: {
    name: 'telegram_send_message',
    arguments: { chatId: '12345', text: 'Hello from MCP Bridge test' }
  }
})
assert.equal(callResp.id, 3)
assert.equal(callResp.result.isError, false)
const contentData = JSON.parse(callResp.result.content[0].text)
assert.equal(contentData.toolCalled, 'telegram_send_message')
assert.equal(contentData.argsReceived.chatId, '12345')

const failResp = await sendRpc({
  jsonrpc: '2.0',
  id: 4,
  method: 'tools/call',
  params: {
    name: 'telegram_send_message',
    arguments: { chatId: '12345', text: 'TRIGGER_ERROR' }
  }
})
assert.equal(failResp.id, 4)
assert.equal(failResp.result.isError, true, 'Tool execution errors must set isError: true in JSON-RPC result')

const headerResp = await sendRpc(
  {
    jsonrpc: '2.0',
    id: 5,
    method: 'ping',
    params: {}
  },
  true
)
assert.equal(headerResp.id, 5)
assert.deepEqual(headerResp.result, {})

bridge.kill()
testMcpServer.close()

console.log('   ✅ Live Stdio Bridge relay test passed with 100% fidelity.')
console.log('\n🎉 ALL GUIDEGRAM NATIVE MCP SERVER & BRIDGE VERIFICATIONS PASSED CLEANLY!')
