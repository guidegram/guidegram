import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const repoRoot = path.resolve(__dirname, '..')

const args = new Set(process.argv.slice(2))
const buildCore = args.has('--core') || args.has('--core-only')
const buildWasm = !args.has('--core-only')

function runCargo(cargoArgs) {
  const res = spawnSync('cargo', cargoArgs, {
    cwd: repoRoot,
    stdio: 'inherit',
    shell: false,
  })
  if (res.error) {
    throw res.error
  }
  if (res.status !== 0) {
    throw new Error(`cargo ${cargoArgs.join(' ')} exited with code ${res.status}`)
  }
}

function formatKb(bytes) {
  return `${(bytes / 1024).toFixed(2)} KB (${bytes.toLocaleString()} bytes)`
}

if (buildCore) {
  const schemaPath = path.join(repoRoot, 'scripts', 'mtprotoSchemaCompact.json')
  if (!fs.existsSync(schemaPath)) {
    console.log('[build-rust] Generating scripts/mtprotoSchemaCompact.json...')
    const genRes = spawnSync('node', [path.join(repoRoot, 'scripts', 'generate-mcp-schema.mjs')], {
      cwd: repoRoot,
      stdio: 'inherit',
      shell: false,
    })
    if (genRes.error) throw genRes.error
    if (genRes.status !== 0) {
      throw new Error(`generate-mcp-schema.mjs exited with code ${genRes.status}`)
    }
  }

  let targetTriple = ''
  let srcLib = ''
  let destNode = ''

  if (process.platform === 'win32') {
    targetTriple = process.arch === 'arm64' ? 'aarch64-pc-windows-msvc' : 'x86_64-pc-windows-msvc'
    srcLib = path.join(repoRoot, 'target', targetTriple, 'release', 'guidegram_core.dll')
    destNode = path.join(
      repoRoot,
      'native',
      `guidegram_core.win32-${process.arch}-msvc.node`
    )
  } else if (process.platform === 'darwin') {
    targetTriple = process.arch === 'arm64' ? 'aarch64-apple-darwin' : 'x86_64-apple-darwin'
    srcLib = path.join(repoRoot, 'target', targetTriple, 'release', 'libguidegram_core.dylib')
    destNode = path.join(repoRoot, 'native', `guidegram_core.darwin-${process.arch}.node`)
  } else {
    targetTriple = process.arch === 'arm64' ? 'aarch64-unknown-linux-gnu' : 'x86_64-unknown-linux-gnu'
    srcLib = path.join(repoRoot, 'target', targetTriple, 'release', 'libguidegram_core.so')
    destNode = path.join(repoRoot, 'native', `guidegram_core.linux-${process.arch}.node`)
  }

  console.log(`[build-rust] Building guidegram-core (${targetTriple})...`)
  runCargo(['build', '-p', 'guidegram-core', '--release', '--target', targetTriple])

  if (!fs.existsSync(srcLib)) {
    throw new Error(`Expected compiled native binary missing at ${srcLib}`)
  }
  fs.mkdirSync(path.dirname(destNode), { recursive: true })
  fs.copyFileSync(srcLib, destNode)
  const size = fs.statSync(destNode).size
  console.log(`[build-rust] Native addon ready: ${path.relative(repoRoot, destNode)} -> ${formatKb(size)}`)
}

if (buildWasm) {
  const wasmTarget = 'wasm32-unknown-unknown'
  const srcWasm = path.join(repoRoot, 'target', wasmTarget, 'release', 'guidegram_wasm.wasm')
  const destWasm = path.join(repoRoot, 'src', 'wasm', 'guidegram_wasm.wasm')

  console.log(`[build-rust] Building guidegram-wasm (${wasmTarget})...`)
  runCargo(['build', '-p', 'guidegram-wasm', '--release', '--target', wasmTarget])

  if (!fs.existsSync(srcWasm)) {
    throw new Error(`Expected compiled WASM binary missing at ${srcWasm}`)
  }
  fs.mkdirSync(path.dirname(destWasm), { recursive: true })
  fs.copyFileSync(srcWasm, destWasm)
  const size = fs.statSync(destWasm).size
  console.log(`[build-rust] WASM binary ready: ${path.relative(repoRoot, destWasm)} -> ${formatKb(size)}`)
}
