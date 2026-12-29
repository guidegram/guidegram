import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import ts from 'typescript'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const rootDir = path.resolve(__dirname, '..')
const apiDir = path.join(rootDir, 'src', 'platform', 'api')
const outFile = path.join(rootDir, 'src', 'platform', 'ipcChannelMap.generated.ts')

/**
 * Generates src/platform/ipcChannelMap.generated.ts from src/platform/api/*.ts
 * so Tauri v2's transport Proxy keeps 100% parity with all GuidegramAPI methods,
 * including positional-to-named IPC argument packing and default parameter values.
 */
const files = fs
  .readdirSync(apiDir)
  .filter(
    (f) =>
      f.endsWith('.ts') &&
      f !== 'index.ts' &&
      f !== 'ipcContract.ts' &&
      f !== 'ipcTypes.ts'
  )
  .sort()

/**
 * Safely evaluates simple default parameter literal AST nodes to JSON-compatible values.
 * Returns `{ ok: true, value }` when representable, or `{ ok: false }` otherwise.
 */
function evalDefaultLiteral(node) {
  if (!node) return { ok: false }

  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
    return { ok: true, value: node.text }
  }
  if (ts.isNumericLiteral(node)) {
    return { ok: true, value: Number(node.text) }
  }
  if (ts.isPrefixUnaryExpression(node) && node.operator === ts.SyntaxKind.MinusToken && ts.isNumericLiteral(node.operand)) {
    return { ok: true, value: -Number(node.operand.text) }
  }
  if (node.kind === ts.SyntaxKind.TrueKeyword) {
    return { ok: true, value: true }
  }
  if (node.kind === ts.SyntaxKind.FalseKeyword) {
    return { ok: true, value: false }
  }
  if (node.kind === ts.SyntaxKind.NullKeyword) {
    return { ok: true, value: null }
  }
  if (ts.isBigIntLiteral(node)) {
    // Tauri JSON transport cannot serialize native BigInt; normalize 0n -> 0
    const raw = node.text.slice(0, -1)
    const num = Number(raw)
    return { ok: true, value: Number.isSafeInteger(num) ? num : raw }
  }
  if (ts.isArrayLiteralExpression(node)) {
    const arr = []
    for (const elem of node.elements) {
      const evaluated = evalDefaultLiteral(elem)
      if (!evaluated.ok) return { ok: false }
      arr.push(evaluated.value)
    }
    return { ok: true, value: arr }
  }
  if (ts.isObjectLiteralExpression(node)) {
    const obj = {}
    for (const prop of node.properties) {
      if (!ts.isPropertyAssignment(prop)) return { ok: false }
      const key =
        ts.isIdentifier(prop.name) || ts.isStringLiteral(prop.name)
          ? prop.name.text
          : null
      if (!key) return { ok: false }
      const evaluated = evalDefaultLiteral(prop.initializer)
      if (!evaluated.ok) return { ok: false }
      obj[key] = evaluated.value
    }
    return { ok: true, value: obj }
  }

  return { ok: false }
}

function findIpcCall(body, sf) {
  let found = null
  function visit(node) {
    if (found) return
    if (
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      ts.isIdentifier(node.expression.expression) &&
      node.expression.expression.text === 'ipcContract'
    ) {
      const methodName = node.expression.name.text
      if (methodName === 'invoke' || methodName === 'send') {
        found = node
        return
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(body)
  return found
}

/**
 * @type {Record<string, {
 *   channel: string;
 *   mode: 'invoke' | 'send';
 *   pack?: 'none' | 'first' | 'raw';
 *   argKeys?: Array<string | [string, number]>;
 *   spreadIdx?: number;
 *   spreadKey?: string;
 *   defaults?: Record<string, unknown>;
 * }>}
 */
const map = {}

for (const file of files) {
  const src = fs.readFileSync(path.join(apiDir, file), 'utf-8')
  const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true)

  for (const stmt of sf.statements) {
    if (!ts.isVariableStatement(stmt)) continue
    for (const decl of stmt.declarationList.declarations) {
      if (!decl.initializer || !ts.isObjectLiteralExpression(decl.initializer)) continue

      for (const prop of decl.initializer.properties) {
        if (!ts.isPropertyAssignment(prop) || !ts.isIdentifier(prop.name)) continue
        const method = prop.name.text

        // Nested namespaces (passcode, privacy) are implemented as exact nested objects
        // in transport.ts `nativeDirect` so they do not collide as flat keys.
        if (ts.isObjectLiteralExpression(prop.initializer)) continue

        if (!ts.isArrowFunction(prop.initializer) && !ts.isFunctionExpression(prop.initializer)) {
          continue
        }

        const fn = prop.initializer
        const ipcCall = findIpcCall(fn.body, sf)
        if (!ipcCall) continue

        const channelArg = ipcCall.arguments[0]
        if (!channelArg || !ts.isStringLiteral(channelArg)) continue

        const mode = ipcCall.expression.name.text === 'send' ? 'send' : 'invoke'
        const channel = channelArg.text

        const params = fn.parameters.map((p, index) => ({
          name: ts.isIdentifier(p.name) ? p.name.text : p.name.getText(sf),
          index,
          defaultInfo: evalDefaultLiteral(p.initializer),
        }))

        const spec = { channel, mode }

        if (ipcCall.arguments.length <= 1) {
          // No payload argument -> omit `pack` (equivalent to 'none')
        } else if (ipcCall.arguments.length > 2) {
          // Multi-argument IPC call (e.g. redactIpcPayload(payload, options))
          spec.pack = 'raw'
        } else {
          const payloadExpr = ipcCall.arguments[1]
          if (ts.isIdentifier(payloadExpr)) {
            spec.pack = 'first'
            const param = params.find((p) => p.name === payloadExpr.text)
            if (param && param.defaultInfo.ok) {
              spec.defaults = { [String(param.index)]: param.defaultInfo.value }
            }
          } else if (ts.isObjectLiteralExpression(payloadExpr)) {
            const argKeys = []
            const defaults = {}
            let hasDefaults = false
            let spreadIdx
            let spreadKey

            for (const item of payloadExpr.properties) {
              if (ts.isShorthandPropertyAssignment(item)) {
                const key = item.name.text
                const param = params.find((p) => p.name === key)
                if (param) {
                  argKeys.push(param.index === argKeys.length ? key : [key, param.index])
                  if (param.defaultInfo.ok) {
                    defaults[key] = param.defaultInfo.value
                    hasDefaults = true
                  }
                }
              } else if (ts.isPropertyAssignment(item)) {
                const key =
                  ts.isIdentifier(item.name) || ts.isStringLiteral(item.name)
                    ? item.name.text
                    : item.name.getText(sf)
                if (ts.isIdentifier(item.initializer)) {
                  const param = params.find((p) => p.name === item.initializer.text)
                  if (param) {
                    argKeys.push(param.index === argKeys.length ? key : [key, param.index])
                    if (param.defaultInfo.ok) {
                      defaults[key] = param.defaultInfo.value
                      hasDefaults = true
                    }
                  }
                } else {
                  // Computed expression (e.g. forwardMessages): preserve positional fallback
                  let param = params.find((p) => p.name === key)
                  if (!param) {
                    const refIds = new Set()
                    function collectIdentifiers(n) {
                      if (ts.isIdentifier(n)) refIds.add(n.text)
                      ts.forEachChild(n, collectIdentifiers)
                    }
                    collectIdentifiers(item.initializer)
                    param = params.find((p) => refIds.has(p.name))
                  }
                  if (param) {
                    argKeys.push(param.index === argKeys.length ? key : [key, param.index])
                  }
                }
              } else if (ts.isSpreadAssignment(item)) {
                const spreadName = item.expression.getText(sf)
                const param = params.find((p) => p.name === spreadName)
                if (param) {
                  spreadIdx = param.index
                  spreadKey = spreadName
                }
              }
            }

            if (argKeys.length > 0) spec.argKeys = argKeys
            if (spreadIdx !== undefined) {
              spec.spreadIdx = spreadIdx
              spec.spreadKey = spreadKey
            }
            if (hasDefaults) spec.defaults = defaults
          } else {
            spec.pack = 'raw'
          }
        }

        if (!map[method]) {
          map[method] = spec
        }
      }
    }
  }
}

function formatSpec(spec) {
  const parts = [
    `channel: ${JSON.stringify(spec.channel)}`,
    `mode: ${JSON.stringify(spec.mode)}`,
  ]
  if (spec.pack) {
    parts.push(`pack: ${JSON.stringify(spec.pack)}`)
  }
  if (spec.argKeys) {
    parts.push(`argKeys: ${JSON.stringify(spec.argKeys)}`)
  }
  if (spec.spreadIdx !== undefined) {
    parts.push(`spreadIdx: ${spec.spreadIdx}`)
  }
  if (spec.spreadKey) {
    parts.push(`spreadKey: ${JSON.stringify(spec.spreadKey)}`)
  }
  if (spec.defaults) {
    parts.push(`defaults: ${JSON.stringify(spec.defaults)}`)
  }
  return `{ ${parts.join(', ')} }`
}

const keys = Object.keys(map).sort()
const lines = [
  '// AUTO-GENERATED by scripts/generate-tauri-channel-map.mjs — do not edit manually.',
  '// Single source of truth: src/platform/api/*.ts',
  '',
  'export interface IpcChannelSpec {',
  '  channel: string',
  "  mode: 'invoke' | 'send'",
  "  pack?: 'none' | 'first' | 'raw'",
  '  argKeys?: Array<string | [string, number]>',
  '  spreadIdx?: number',
  '  spreadKey?: string',
  '  defaults?: Record<string, unknown>',
  '}',
  '',
  'export const TAURI_IPC_CHANNEL_MAP: Record<string, IpcChannelSpec> = {',
]

for (const k of keys) {
  lines.push(`  ${JSON.stringify(k)}: ${formatSpec(map[k])},`)
}

lines.push('}')
lines.push('')

fs.mkdirSync(path.dirname(outFile), { recursive: true })
fs.writeFileSync(outFile, lines.join('\n'), 'utf-8')
console.log(`[generate-tauri-channel-map] Generated ${keys.length} method mappings -> ${path.relative(rootDir, outFile)}`)
