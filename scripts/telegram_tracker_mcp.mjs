#!/usr/bin/env node
/**
 * Guidegram Upstream Telegram Tracker — Stdio MCP Server (R2)
 *
 * Exposes cached upstream snapshot, dual diff, source registry, and locked
 * on-demand refresh over stdio JSON-RPC 2.0 (supporting both newline-delimited
 * JSON-RPC and Content-Length LSP-style framing).
 */

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawn } from 'node:child_process'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const REPO_ROOT = path.resolve(__dirname, '..')
const REPORTS_DIR = path.resolve(REPO_ROOT, '_internal', 'reports')
const TRACKER_SCRIPT = path.resolve(REPO_ROOT, 'scripts', 'telegram_upstream_tracker.py')
const DEFAULT_STATE_PATH = path.resolve(REPORTS_DIR, 'telegram_tracker_state.json')
const SNAPSHOT_PATH = path.resolve(REPORTS_DIR, 'telegram_upstream_snapshot.json')
const DIFF_JSON_PATH = path.resolve(REPORTS_DIR, 'telegram_upstream_diff.json')
const DIFF_MD_PATH = path.resolve(REPORTS_DIR, 'telegram_upstream_diff.md')

const SERVER_INFO = {
  name: 'guidegram-telegram-upstream-tracker',
  version: '1.0.0',
}

const SUPPORTED_PROTOCOL_VERSION = '2024-11-05'
const MAX_HEADER_BYTES = 16 * 1024
const MAX_FRAME_BYTES = 16 * 1024 * 1024

const TOOLS = [
  {
    name: 'telegram_tracker_status',
    description:
      'Read the latest cached upstream Telegram snapshot status, per-source health, auth fallback state, and tracker checkpoint metadata.',
    inputSchema: {
      type: 'object',
      properties: {
        include_sources: {
          type: 'boolean',
          description: 'Include per-source status summary (default true).',
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'telegram_tracker_diff',
    description:
      'Read the latest upstream Telegram diff (upstream_vs_previous and upstream_vs_guidegram_local) in JSON or Markdown.',
    inputSchema: {
      type: 'object',
      properties: {
        format: {
          type: 'string',
          enum: ['json', 'markdown'],
          description: 'Output format: json (default) or markdown.',
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'telegram_tracker_sources',
    description:
      'List all curated upstream Telegram sources tracked by the pipeline (desktop, TL schema, client modules, web clients, TDLib, mobile/UWP, Bot API, crates.io).',
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: 'telegram_tracker_run',
    description:
      'Execute an on-demand upstream Telegram tracker sweep locked to _internal/reports/ and return the structured run summary.',
    inputSchema: {
      type: 'object',
      properties: {
        no_auth: {
          type: 'boolean',
          description: 'Skip GITHUB_TOKEN/GH_TOKEN authentication.',
        },
        out_dir: {
          type: 'string',
          description: 'Optional output directory (strictly locked inside _internal/reports/).',
        },
        state: {
          type: 'string',
          description: 'Optional state file path (strictly locked inside _internal/reports/).',
        },
      },
      additionalProperties: false,
    },
  },
]

function isInsideDir(candidatePath, allowedRoot) {
  const resolved = path.resolve(REPO_ROOT, candidatePath)
  const rel = path.relative(allowedRoot, resolved)
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel))
}

function readJsonSafe(filePath) {
  if (!fs.existsSync(filePath)) return null
  return JSON.parse(fs.readFileSync(filePath, 'utf-8'))
}

function runPython(args, timeoutMs = 120000) {
  return new Promise((resolve, reject) => {
    const pyCmd = process.env.PYTHON_BIN || 'python'
    const child = spawn(pyCmd, args, {
      cwd: REPO_ROOT,
      env: {
        ...process.env,
        PYTHONIOENCODING: 'utf-8',
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    })

    let stdout = ''
    let stderr = ''
    let timedOut = false

    const timer = setTimeout(() => {
      timedOut = true
      child.kill('SIGTERM')
    }, timeoutMs)

    child.stdout.setEncoding('utf-8')
    child.stderr.setEncoding('utf-8')
    child.stdout.on('data', (chunk) => {
      stdout += chunk
    })
    child.stderr.on('data', (chunk) => {
      stderr += chunk
    })

    child.on('error', (err) => {
      clearTimeout(timer)
      reject(err)
    })

    child.on('close', (code) => {
      clearTimeout(timer)
      if (timedOut) {
        reject(new Error(`Python tracker timed out after ${timeoutMs}ms`))
        return
      }
      resolve({ code, stdout, stderr })
    })
  })
}

function validateToolArgs(toolDef, rawArgs) {
  if (rawArgs === undefined || rawArgs === null) {
    return { ok: true, args: {} }
  }
  if (typeof rawArgs !== 'object' || Array.isArray(rawArgs)) {
    return { ok: false, error: `Invalid arguments for '${toolDef.name}': expected a JSON object.` }
  }
  const props = toolDef.inputSchema?.properties || {}
  const unknownKeys = Object.keys(rawArgs).filter((k) => !Object.prototype.hasOwnProperty.call(props, k))
  if (unknownKeys.length > 0) {
    return {
      ok: false,
      error: `Invalid argument(s) for '${toolDef.name}': unknown key(s) [${unknownKeys.join(', ')}] (additionalProperties: false).`,
    }
  }
  for (const [key, val] of Object.entries(rawArgs)) {
    if (val === undefined) continue
    const spec = props[key]
    if (!spec) continue
    if (spec.type === 'boolean' && typeof val !== 'boolean') {
      return { ok: false, error: `Invalid argument '${key}' for '${toolDef.name}': expected boolean.` }
    }
    if (spec.type === 'string' && typeof val !== 'string') {
      return { ok: false, error: `Invalid argument '${key}' for '${toolDef.name}': expected string.` }
    }
    if (Array.isArray(spec.enum) && !spec.enum.includes(val)) {
      return {
        ok: false,
        error: `Invalid argument '${key}' for '${toolDef.name}': expected one of [${spec.enum.join(', ')}].`,
      }
    }
  }
  return { ok: true, args: rawArgs }
}

async function handleToolCall(name, rawArgs) {
  const toolDef = TOOLS.find((t) => t.name === name)
  if (!toolDef) {
    return {
      isError: true,
      content: [{ type: 'text', text: `Unknown tool: ${name}` }],
    }
  }

  const validation = validateToolArgs(toolDef, rawArgs)
  if (!validation.ok) {
    return {
      isError: true,
      content: [{ type: 'text', text: validation.error }],
    }
  }
  const args = validation.args

  if (name === 'telegram_tracker_status') {
    const snapshot = readJsonSafe(SNAPSHOT_PATH)
    const state = readJsonSafe(DEFAULT_STATE_PATH)
    if (!snapshot) {
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(
              {
                status: 'not_initialized',
                message: 'No cached snapshot found. Run telegram_tracker_run first.',
                state_exists: Boolean(state),
              },
              null,
              2
            ),
          },
        ],
      }
    }

    const includeSources = args.include_sources !== false
    const sourcesSummary = {}
    if (includeSources && snapshot.sources) {
      for (const [sid, sobj] of Object.entries(snapshot.sources)) {
        const d = sobj?.data || {}
        sourcesSummary[sid] = {
          status: sobj?.status,
          stale_cached: Boolean(sobj?.stale_cached),
          latest:
            d.latest_tag ||
            d.latest_version ||
            (d.layer ? `Layer ${d.layer}` : null) ||
            d.tdlib_version ||
            d.package_version ||
            (Array.isArray(d.repos) ? `${d.repos.length} repos` : null),
        }
      }
    }

    const payload = {
      run_status: snapshot.run_status,
      generated_at: snapshot.generated_at,
      mode: snapshot.mode,
      elapsed_ms: snapshot.elapsed_ms,
      auth_fallback: snapshot.auth_fallback,
      http_stats: snapshot.http_stats,
      source_count: snapshot.source_count,
      degraded_sources: snapshot.degraded_sources || [],
      partial_sources: snapshot.partial_sources || [],
      state_last_run_at: state?.last_run_at || null,
      cached_http_urls: state?.http_cache ? Object.keys(state.http_cache).length : 0,
      ...(includeSources ? { sources: sourcesSummary } : {}),
    }

    return {
      content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }],
    }
  }

  if (name === 'telegram_tracker_diff') {
    const format = args.format === 'markdown' ? 'markdown' : 'json'
    if (format === 'markdown') {
      if (!fs.existsSync(DIFF_MD_PATH)) {
        return {
          isError: true,
          content: [{ type: 'text', text: 'Diff markdown not found. Run telegram_tracker_run first.' }],
        }
      }
      return {
        content: [{ type: 'text', text: fs.readFileSync(DIFF_MD_PATH, 'utf-8') }],
      }
    }
    const diffJson = readJsonSafe(DIFF_JSON_PATH)
    if (!diffJson) {
      return {
        isError: true,
        content: [{ type: 'text', text: 'Diff JSON not found. Run telegram_tracker_run first.' }],
      }
    }
    return {
      content: [{ type: 'text', text: JSON.stringify(diffJson, null, 2) }],
    }
  }

  if (name === 'telegram_tracker_sources') {
    const res = await runPython([
      '-c',
      'import json, sys; sys.path.insert(0, "scripts"); import telegram_upstream_tracker as t; print(json.dumps(t.SOURCE_REGISTRY, ensure_ascii=False))',
    ])
    if (res.code !== 0) {
      return {
        isError: true,
        content: [{ type: 'text', text: `Failed to load source registry: ${res.stderr || res.stdout}` }],
      }
    }
    return {
      content: [{ type: 'text', text: res.stdout.trim() }],
    }
  }

  if (name === 'telegram_tracker_run') {
    // Strict path-locking: reject any path argument escaping _internal/reports/
    for (const [key, val] of [
      ['out_dir', args.out_dir],
      ['state', args.state],
    ]) {
      if (val !== undefined && val !== null) {
        if (typeof val !== 'string' || !val.trim() || !isInsideDir(val, REPORTS_DIR)) {
          return {
            isError: true,
            content: [
              {
                type: 'text',
                text: `Path lock violation: '${key}' must resolve inside _internal/reports/ (received '${String(val)}').`,
              },
            ],
          }
        }
      }
    }

    const outDir = args.out_dir ? path.resolve(REPO_ROOT, args.out_dir) : REPORTS_DIR
    const statePath = args.state ? path.resolve(REPO_ROOT, args.state) : DEFAULT_STATE_PATH

    const pyArgs = [
      TRACKER_SCRIPT,
      '--mode',
      'live',
      '--out-dir',
      outDir,
      '--state',
      statePath,
      '--json',
    ]
    if (args.no_auth === true) {
      pyArgs.push('--no-auth')
    }

    const res = await runPython(pyArgs)
    if (res.code !== 0) {
      return {
        isError: true,
        content: [
          {
            type: 'text',
            text: `Tracker failed (exit ${res.code}): ${res.stderr || res.stdout}`,
          },
        ],
      }
    }
    return {
      content: [{ type: 'text', text: res.stdout.trim() }],
    }
  }

  return {
    isError: true,
    content: [{ type: 'text', text: `Unknown tool: ${name}` }],
  }
}

function sendResponse(obj, framing) {
  const json = JSON.stringify(obj)
  if (framing === 'content-length') {
    const byteLen = Buffer.byteLength(json, 'utf-8')
    process.stdout.write(`Content-Length: ${byteLen}\r\n\r\n${json}`)
  } else {
    process.stdout.write(`${json}\n`)
  }
}

async function handleJsonRpcMessage(msg, framing) {
  if (!msg || typeof msg !== 'object') {
    return
  }
  const { id, method, params } = msg

  // Notifications have no id and expect no response
  if (method === 'notifications/initialized' || id === undefined) {
    return
  }

  try {
    if (method === 'initialize') {
      sendResponse(
        {
          jsonrpc: '2.0',
          id,
          result: {
            protocolVersion: SUPPORTED_PROTOCOL_VERSION,
            capabilities: {
              tools: { listChanged: false },
            },
            serverInfo: SERVER_INFO,
          },
        },
        framing
      )
      return
    }

    if (method === 'ping') {
      sendResponse({ jsonrpc: '2.0', id, result: {} }, framing)
      return
    }

    if (method === 'tools/list') {
      sendResponse(
        {
          jsonrpc: '2.0',
          id,
          result: { tools: TOOLS },
        },
        framing
      )
      return
    }

    if (method === 'tools/call') {
      const toolName = params?.name
      const toolArgs = params?.arguments
      if (!toolName || typeof toolName !== 'string') {
        sendResponse(
          {
            jsonrpc: '2.0',
            id,
            error: { code: -32602, message: 'Invalid params: missing tool name' },
          },
          framing
        )
        return
      }
      const result = await handleToolCall(toolName, toolArgs)
      sendResponse({ jsonrpc: '2.0', id, result }, framing)
      return
    }

    sendResponse(
      {
        jsonrpc: '2.0',
        id,
        error: { code: -32601, message: `Method not found: ${method}` },
      },
      framing
    )
  } catch (err) {
    sendResponse(
      {
        jsonrpc: '2.0',
        id,
        error: { code: -32603, message: err instanceof Error ? err.message : String(err) },
      },
      framing
    )
  }
}

// Dual-framing stdio parser: supports both Content-Length headers and newline-delimited JSON-RPC
let buffer = Buffer.alloc(0)
let processing = Promise.resolve()

function enqueueProtocolError(code, message, framing) {
  processing = processing.then(() => {
    sendResponse({ jsonrpc: '2.0', id: null, error: { code, message } }, framing)
  })
}

function enqueueMessage(rawJson, framing) {
  processing = processing.then(async () => {
    let parsed
    try {
      parsed = JSON.parse(rawJson)
    } catch {
      sendResponse(
        {
          jsonrpc: '2.0',
          id: null,
          error: { code: -32700, message: 'Parse error' },
        },
        framing
      )
      return
    }
    await handleJsonRpcMessage(parsed, framing)
  })
}

function parseContentLengthHeaders(headerText) {
  const lines = headerText.split(/\r?\n/)
  let contentLength = null
  for (const rawLine of lines) {
    const line = rawLine.trim()
    if (!line) continue
    const colonIdx = line.indexOf(':')
    if (colonIdx <= 0) {
      return { ok: false, error: `Malformed header line: '${line.slice(0, 64)}'` }
    }
    const headerName = line.slice(0, colonIdx).trim().toLowerCase()
    const headerVal = line.slice(colonIdx + 1).trim()
    if (headerName === 'content-length') {
      if (!/^\d+$/.test(headerVal)) {
        return { ok: false, error: `Invalid Content-Length value: '${headerVal}'` }
      }
      const parsed = Number.parseInt(headerVal, 10)
      if (!Number.isSafeInteger(parsed) || parsed < 0 || parsed > MAX_FRAME_BYTES) {
        return { ok: false, error: `Content-Length out of bounds: ${headerVal}` }
      }
      if (contentLength !== null && contentLength !== parsed) {
        return { ok: false, error: 'Conflicting Content-Length headers' }
      }
      contentLength = parsed
    }
  }
  if (contentLength === null) {
    return { ok: false, error: 'Missing Content-Length header' }
  }
  return { ok: true, contentLength }
}

function drainBuffer(isEof = false) {
  while (buffer.length > 0) {
    // Strip leading CR/LF whitespace between messages
    let start = 0
    while (start < buffer.length && (buffer[start] === 0x0d || buffer[start] === 0x0a)) {
      start++
    }
    if (start > 0) {
      buffer = buffer.subarray(start)
    }
    if (buffer.length === 0) break

    // Peek past leading horizontal whitespace to detect newline-delimited JSON vs header-framed MCP
    let peek = 0
    while (peek < buffer.length && (buffer[peek] === 0x20 || buffer[peek] === 0x09)) {
      peek++
    }
    const firstByte = peek < buffer.length ? buffer[peek] : 0
    const looksLikeJson = firstByte === 0x7b /* { */ || firstByte === 0x5b /* [ */

    if (looksLikeJson) {
      const nlIdx = buffer.indexOf('\n')
      if (nlIdx === -1) {
        if (!isEof) break
        const line = buffer.toString('utf-8').trim()
        buffer = Buffer.alloc(0)
        if (line) enqueueMessage(line, 'newline')
        break
      }
      const line = buffer.subarray(0, nlIdx).toString('utf-8').trim()
      buffer = buffer.subarray(nlIdx + 1)
      if (line) {
        enqueueMessage(line, 'newline')
      }
      continue
    }

    const sepCRLF = buffer.indexOf('\r\n\r\n')
    const sepLF = buffer.indexOf('\n\n')
    let sepIdx = -1
    let sepLen = 0
    if (sepCRLF !== -1 && (sepLF === -1 || sepCRLF < sepLF)) {
      sepIdx = sepCRLF
      sepLen = 4
    } else if (sepLF !== -1) {
      sepIdx = sepLF
      sepLen = 2
    }

    if (sepIdx === -1) {
      // Check if first complete line is malformed non-header input (not Header: value)
      const firstNl = buffer.indexOf('\n')
      if (firstNl !== -1) {
        const firstLine = buffer.subarray(0, firstNl).toString('ascii').trim()
        if (firstLine && !/^[A-Za-z0-9-]+:\s*/.test(firstLine)) {
          buffer = buffer.subarray(firstNl + 1)
          enqueueMessage(firstLine, 'newline')
          continue
        }
      }
      if (buffer.length > MAX_HEADER_BYTES || isEof) {
        const framing = /^[A-Za-z0-9-]+:\s*/.test(buffer.toString('ascii', 0, Math.min(buffer.length, 64)))
          ? 'content-length'
          : 'newline'
        buffer = Buffer.alloc(0)
        enqueueProtocolError(-32600, 'Invalid or incomplete frame header', framing)
      }
      break
    }

    if (sepIdx > MAX_HEADER_BYTES) {
      buffer = Buffer.alloc(0)
      enqueueProtocolError(-32600, 'Header block exceeds maximum size', 'content-length')
      break
    }

    const headerText = buffer.subarray(0, sepIdx).toString('ascii')
    const headerCheck = parseContentLengthHeaders(headerText)
    if (!headerCheck.ok) {
      buffer = buffer.subarray(sepIdx + sepLen)
      enqueueProtocolError(-32600, `Invalid Request: ${headerCheck.error}`, 'content-length')
      continue
    }

    const contentLen = headerCheck.contentLength
    const bodyStart = sepIdx + sepLen
    if (buffer.length < bodyStart + contentLen) {
      if (isEof) {
        buffer = Buffer.alloc(0)
        enqueueProtocolError(-32600, 'Truncated message body before EOF', 'content-length')
      }
      break
    }

    const body = buffer.subarray(bodyStart, bodyStart + contentLen).toString('utf-8')
    buffer = buffer.subarray(bodyStart + contentLen)
    enqueueMessage(body, 'content-length')
  }
}

process.stdin.on('data', (chunk) => {
  const bufChunk = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, 'utf-8')
  buffer = Buffer.concat([buffer, bufChunk])
  drainBuffer(false)
})

process.stdin.on('end', () => {
  drainBuffer(true)
  processing.finally(() => process.exit(0))
})
