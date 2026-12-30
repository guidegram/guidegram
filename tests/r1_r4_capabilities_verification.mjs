import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import zlib from 'node:zlib'
import ts from 'typescript'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const REPO_ROOT = path.resolve(__dirname, '..')

function readRepoFile(relPath) {
  const abs = path.join(REPO_ROOT, relPath)
  assert.ok(fs.existsSync(abs), `Missing expected file: ${relPath}`)
  return fs.readFileSync(abs, 'utf-8')
}

async function importTsModule(relPath, tmpDir) {
  const source = readRepoFile(relPath)
  const transpiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
    fileName: path.basename(relPath),
  })
  const outPath = path.join(tmpDir, `${path.basename(relPath, '.ts')}.mjs`)
  fs.writeFileSync(outPath, transpiled.outputText, 'utf-8')
  return import(pathToFileURL(outPath).href)
}

function parseApiTlStats(apiTlSrc) {
  const layerMatch = apiTlSrc.match(/\/\/\s*LAYER\s+(\d+)/)
  const layer = layerMatch ? Number(layerMatch[1]) : null
  const fnIdx = apiTlSrc.indexOf('---functions---')
  assert.notEqual(fnIdx, -1, 'api.tl must contain ---functions--- section')

  const typeSection = apiTlSrc.slice(0, fnIdx).replace(/\/\/[^\r\n]*/g, '')
  const fnSection = apiTlSrc.slice(fnIdx + '---functions---'.length).replace(/\/\/[^\r\n]*/g, '')

  const ctors = new Set()
  for (const rawStmt of typeSection.split(';')) {
    const stmt = rawStmt.replace(/\s+/g, ' ').trim()
    if (!stmt || stmt.startsWith('---')) continue
    const m = stmt.match(/^([a-zA-Z0-9_.]+)#[0-9a-fA-F]+/)
    if (m) ctors.add(m[1])
  }

  const fns = new Set()
  const nonGenericFns = new Set()
  for (const rawStmt of fnSection.split(';')) {
    const stmt = rawStmt.replace(/\s+/g, ' ').trim()
    if (!stmt || stmt.startsWith('---')) continue
    const m = stmt.match(/^([a-zA-Z0-9_.]+)#[0-9a-fA-F]+/)
    if (!m) continue
    fns.add(m[1])
    if (!/\{[^}]*:\s*Type\}/.test(stmt) && !/![A-Z]/.test(stmt)) {
      nonGenericFns.add(m[1])
    }
  }

  return { layer, ctorCount: ctors.size, fnCount: fns.size, fns, nonGenericFns }
}

async function verifyA1ProtocolAndIpc() {
  console.log('  [1/9] A1: Layer 239 api.tl, compact schema, IPC map & raw RPC parity...')
  const apiTl = readRepoFile('src-tauri/tl/api.tl')
  const gramTl = readRepoFile('crates/grammers-tl-types/tl/api.tl')
  assert.equal(apiTl, gramTl, 'crates/grammers-tl-types/tl/api.tl must stay byte-identical to src-tauri/tl/api.tl')

  const tlStats = parseApiTlStats(apiTl)
  assert.equal(tlStats.layer, 239, `Expected Layer 239 in api.tl, got ${tlStats.layer}`)
  assert.equal(tlStats.fnCount, 926, `Expected 926 functions in Layer 239 api.tl, got ${tlStats.fnCount}`)
  assert.equal(tlStats.ctorCount, 1832, `Expected 1832 constructors in Layer 239 api.tl, got ${tlStats.ctorCount}`)

  for (const requiredFn of [
    'messages.reportNotSpam',
    'account.requestSimBindNative',
    'account.confirmSimBindNative',
    'account.reportSimStatus',
    'payments.getUnlistedStarGifts',
    'payments.craftStarGift',
    'fragment.assignUsername',
    'agent.getProviders',
    'agent.getModels',
    'agent.getSettings',
    'agent.connect',
    'agent.disconnect',
    'agent.setActiveProvider',
    'agent.setModel',
    'agent.setEffort',
    'aicompose.setChatStyle',
    'feed.getFeed',
    'wallet.stake',
    'wallet.unstake',
    'wallet.getStakingInfo',
  ]) {
    assert.ok(tlStats.fns.has(requiredFn), `Layer 239 api.tl missing required function: ${requiredFn}`)
  }

  const schemaCompact = JSON.parse(readRepoFile('scripts/mtprotoSchemaCompact.json'))
  assert.ok(Array.isArray(schemaCompact), 'mtprotoSchemaCompact.json must be a method array')
  assert.equal(schemaCompact.length, 926, `Expected 926 methods in mtprotoSchemaCompact.json, got ${schemaCompact.length}`)
  const compactMethods = new Set(schemaCompact.map((m) => m.method))
  for (const m of ['messages.reportNotSpam', 'agent.getProviders', 'fragment.assignUsername', 'payments.getUnlistedStarGifts']) {
    assert.ok(compactMethods.has(m), `mtprotoSchemaCompact.json missing Layer 239 method: ${m}`)
  }

  const part9 = readRepoFile('src/platform/api/rawRpcApiPart9.ts')
  for (const sym of [
    'accountRequestSimBindNativeRaw',
    'accountConfirmSimBindNativeRaw',
    'accountReportSimStatusRaw',
    'paymentsGetUnlistedStarGiftsRaw',
  ]) {
    assert.ok(part9.includes(sym), `rawRpcApiPart9.ts missing ${sym}`)
  }

  const part10 = readRepoFile('src/platform/api/rawRpcApiPart10.ts')
  for (const sym of [
    'agentGetProvidersRaw',
    'agentGetModelsRaw',
    'agentGetSettingsRaw',
    'agentConnectRaw',
    'agentDisconnectRaw',
    'agentSetActiveProviderRaw',
    'agentSetModelRaw',
    'agentSetEffortRaw',
    'fragmentAssignUsernameRaw',
  ]) {
    assert.ok(part10.includes(sym), `rawRpcApiPart10.ts missing ${sym}`)
  }

  const channelMap = readRepoFile('src/platform/ipcChannelMap.generated.ts')
  for (const ch of [
    'telegram:account:request-sim-bind-native-raw',
    'telegram:account:confirm-sim-bind-native-raw',
    'telegram:payments:get-unlisted-star-gifts-raw',
    'telegram:fragment:assign-username-raw',
    'telegram:agent:get-providers-raw',
    'telegram:agent:connect-raw',
    'telegram:aicompose:set-chat-style-raw',
  ]) {
    assert.ok(channelMap.includes(`"${ch}"`), `ipcChannelMap.generated.ts missing ${ch}`)
  }

  const routerRs = readRepoFile('src-tauri/src/ipc/router.rs')
  assert.ok(
    /const\s+LAYER_234_COMPAT_RAW_CHANNELS\s*:\s*&\[&str\]\s*=\s*&\[\s*\];/.test(routerRs),
    'LAYER_234_COMPAT_RAW_CHANNELS must be cleared to &[] on Layer 239'
  )
}

function verifyA2AndL2AgentByok() {
  console.log('  [2/9] A2 + L2: agent.rs, AES-256-GCM BYOK vault_repo.rs, AiComposeTab & McpAgentsTab...')
  const agentRs = readRepoFile('src-tauri/src/mtproto/agent.rs')
  for (const fnName of [
    'build_input_ai_compose_tone',
    'build_input_ai_compose_style',
    'get_providers',
    'get_models',
    'get_settings',
    'connect',
    'disconnect',
    'set_active_provider',
    'set_model',
    'set_effort',
    'set_chat_style',
  ]) {
    assert.ok(agentRs.includes(`pub async fn ${fnName}`) || agentRs.includes(`pub fn ${fnName}`), `agent.rs missing ${fnName}`)
  }
  assert.ok(agentRs.includes('tl::functions::aicompose::SetChatStyle'), 'agent.rs must dispatch aicompose::SetChatStyle')

  const vaultRs = readRepoFile('src-tauri/src/storage/vault_repo.rs')
  assert.ok(vaultRs.includes('aes256_gcm_encrypt_impl'), 'vault_repo.rs must encrypt BYOK keys with AES-256-GCM')
  assert.ok(vaultRs.includes('aes256_gcm_decrypt_impl'), 'vault_repo.rs must decrypt BYOK keys with AES-256-GCM')
  assert.ok(vaultRs.includes('mask_api_key'), 'vault_repo.rs must expose mask_api_key')
  assert.ok(vaultRs.includes('scrub_secret_text'), 'vault_repo.rs must expose scrub_secret_text')
  assert.ok(vaultRs.includes('ENC:GCM:'), 'vault_repo.rs must store versioned ENC:GCM envelope')

  const aiTab = readRepoFile('src/components/settings/tabs/AiComposeTab.tsx')
  assert.ok(aiTab.includes('aicomposeSetChatStyle') || aiTab.includes('setChatStyle'), 'AiComposeTab.tsx must wire aicompose.setChatStyle')
  assert.ok(aiTab.includes('agentConnect') || aiTab.includes('agentSaveByokKey'), 'AiComposeTab.tsx must wire BYOK / agent provider connection')

  const mcpTab = readRepoFile('src/components/settings/tabs/McpAgentsTab.tsx')
  assert.ok(mcpTab.includes('byok') || mcpTab.includes('Byok'), 'McpAgentsTab.tsx must expose BYOK / MCP agent controls')
}

async function verifyA3C5Passkeys(tmpDir) {
  console.log('  [3/9] A3 + C5 + CAP-050: widgetSandbox runtime, MessageMedia::Widget, bot_forum_sidebar & WebAuthn...')
  const sandbox = await importTsModule('src/utils/widgetSandbox.ts', tmpDir)

  assert.ok(sandbox.WIDGET_STRICT_CSP.includes("default-src 'none'"), 'Strict widget CSP must deny default-src')
  assert.equal(sandbox.WIDGET_SANDBOX_ATTR, 'allow-scripts', 'Iframe sandbox must be allow-scripts without allow-same-origin')
  assert.equal(sandbox.WIDGET_MAX_DOM_DEPTH, 1024)
  assert.equal(sandbox.WIDGET_MAX_SVG_USE_EXPANSION, 10_000)

  // Stripping dangerous escapes & URIs
  const dirty = '<meta http-equiv="refresh" content="0;url=https://evil.test"><base href="https://evil.test"><a href="javascript:alert(1)">x</a><script>window.top.location="x";</script>'
  const cleanRes = sandbox.validateAndSanitizeWidgetHtml(dirty)
  assert.equal(cleanRes.ok, true)
  assert.equal(cleanRes.html.includes('http-equiv'), false)
  assert.equal(cleanRes.html.includes('<base'), false)
  assert.equal(cleanRes.html.includes('javascript:'), false)
  assert.equal(cleanRes.html.includes('window.top'), false)

  // Reject DOM depth > 1024
  const deepHtml = '<div>'.repeat(1026) + 'x' + '</div>'.repeat(1026)
  const deepRes = sandbox.validateAndSanitizeWidgetHtml(deepHtml)
  assert.equal(deepRes.ok, false, 'DOM nesting depth > 1024 must be rejected')
  assert.match(deepRes.reason || '', /1024/)

  // Reject SVG <use> expansion > 10_000 (cycle + large fan-out)
  const cycleSvg = '<svg><defs><g id="a"><use href="#b"/></g><g id="b"><use href="#a"/></g></defs><use href="#a"/></svg>'
  const cycleRes = sandbox.validateAndSanitizeWidgetHtml(cycleSvg)
  assert.equal(cycleRes.ok, false, 'Cyclic SVG <use> expansion must be rejected')

  const bigFanout = '<svg><defs><g id="leaf"><rect/></g>' +
    '<g id="mid">' + '<use href="#leaf"/>'.repeat(200) + '</g></defs>' +
    '<use href="#mid"/>'.repeat(60) + '</svg>'
  const fanoutRes = sandbox.validateAndSanitizeWidgetHtml(bigFanout)
  assert.equal(fanoutRes.ok, false, 'SVG <use> fan-out > 10,000 must be rejected')

  const docRes = sandbox.buildWidgetSrcDoc({ html: '<button id="btn">Hi</button>', publicData: '{"ok":true}' })
  assert.equal(docRes.ok, true)
  assert.ok(docRes.srcDoc.includes("default-src 'none'"))
  assert.ok(docRes.srcDoc.includes('guidegram_widget_query'))

  // Regression probes: publicData script/line-separator escaping & lossless roundtrip
  const hostilePublicData = '</script><script>alert(1)</script>&\u2028\u2029'
  const hostileDoc = sandbox.buildWidgetSrcDoc({
    html: '<div id="x">ok</div>',
    publicData: hostilePublicData,
    scriptTimeoutMs: NaN,
  })
  assert.equal(hostileDoc.ok, true)
  assert.equal(hostileDoc.srcDoc.includes('</script><script>alert(1)</script>'), false)
  assert.equal(hostileDoc.srcDoc.includes('\u2028'), false)
  assert.equal(hostileDoc.srcDoc.includes('\u2029'), false)
  assert.ok(hostileDoc.srcDoc.includes('timeoutMs: 1500'), 'NaN timeoutMs must default to 1500ms')
  const initDataMatch = hostileDoc.srcDoc.match(/initData:\s*("(?:[^"\\]|\\.)*")/)
  assert.ok(initDataMatch, 'initData JSON literal must exist in widget srcDoc')
  assert.equal(JSON.parse(initDataMatch[1]), hostilePublicData)

  // Extreme/negative/Infinite timeoutMs clamping [100..10000]
  assert.ok(sandbox.buildWidgetSrcDoc({ html: '<p>a</p>', scriptTimeoutMs: -500 }).srcDoc.includes('timeoutMs: 100'))
  assert.ok(sandbox.buildWidgetSrcDoc({ html: '<p>a</p>', scriptTimeoutMs: 999999 }).srcDoc.includes('timeoutMs: 10000'))
  assert.ok(sandbox.buildWidgetSrcDoc({ html: '<p>a</p>', scriptTimeoutMs: Infinity }).srcDoc.includes('timeoutMs: 1500'))

  // Exact DOM depth boundary: 1024 passes, 1025 fails, void tags do not accumulate depth
  const depth1024 = '<div>'.repeat(1024) + 'ok' + '</div>'.repeat(1024)
  assert.equal(sandbox.validateAndSanitizeWidgetHtml(depth1024).ok, true, 'DOM depth 1024 must pass')
  const depth1025 = '<div>'.repeat(1025) + 'fail' + '</div>'.repeat(1025)
  assert.equal(sandbox.validateAndSanitizeWidgetHtml(depth1025).ok, false, 'DOM depth 1025 must fail')
  const manyVoidImgs = '<img src="a">'.repeat(2000)
  const voidRes = sandbox.validateAndSanitizeWidgetHtml(manyVoidImgs)
  assert.equal(voidRes.ok, true)
  assert.equal(voidRes.stats.maxDomDepth, 1)

  // SVG <use> billion-laughs DAG (> 10,000) & nested unnamed <g> cycle rejection
  const billionLaughsSvg = '<svg><defs>' +
    '<g id="g0"><rect width="1" height="1"/></g>' +
    '<g id="g1">' + '<use href="#g0"/>'.repeat(10) + '</g>' +
    '<g id="g2">' + '<use href="#g1"/>'.repeat(10) + '</g>' +
    '<g id="g3">' + '<use href="#g2"/>'.repeat(10) + '</g>' +
    '<g id="g4">' + '<use href="#g3"/>'.repeat(10) + '</g>' +
    '<g id="g5">' + '<use href="#g4"/>'.repeat(10) + '</g>' +
    '</defs><use href="#g5"/></svg>'
  assert.equal(sandbox.validateAndSanitizeWidgetHtml(billionLaughsSvg).ok, false, 'Billion-laughs SVG DAG > 10,000 must fail')
  const unnamedGroupCycle = '<svg><defs><g id="a"><g><use href="#b"/></g></g><g id="b"><use href="#a"/></g></defs><use href="#a"/></svg>'
  assert.equal(sandbox.validateAndSanitizeWidgetHtml(unnamedGroupCycle).ok, false, 'Cycle via unnamed <g> must fail')

  // Quoted, unquoted, mixed-case, whitespace-prefixed javascript: & parent/top escapes
  for (const vector of [
    '<a href="javascript:alert(1)">x</a>',
    '<a href=javascript:alert(1)>x</a>',
    '<a href="  \t\nJaVaScRiPt:alert(1)">x</a>',
    '<svg><use href="javascript:alert(1)"/></svg>',
    '<img src="data:text/html,<script>alert(1)</script>">',
    '<script>parent.location="https://evil.test"; window.top.location="x";</script>',
  ]) {
    const sanitized = sandbox.validateAndSanitizeWidgetHtml(vector)
    assert.equal(sanitized.ok, true)
    assert.equal(/javascript:/i.test(sanitized.html), false, `javascript: survived in ${vector}`)
    assert.equal(/parent\.location|window\.top/i.test(sanitized.html), false, `frame escape survived in ${vector}`)
  }

  const richRenderer = readRepoFile('src/components/chat/RichMessageRenderer.tsx')
  assert.ok(richRenderer.includes('HtmlWidgetRenderer'), 'RichMessageRenderer.tsx must export HtmlWidgetRenderer')
  assert.ok(richRenderer.includes('WIDGET_SANDBOX_ATTR'), 'RichMessageRenderer.tsx must bind WIDGET_SANDBOX_ATTR')

  const modelsRs = readRepoFile('src-tauri/src/models.rs')
  assert.ok(modelsRs.includes('bot_forum_sidebar'), 'models.rs must include bot_forum_sidebar')
  const mappersRs = readRepoFile('src-tauri/src/mtproto/mappers.rs')
  assert.ok(mappersRs.includes('tl::enums::MessageMedia::Widget'), 'mappers.rs must map MessageMedia::Widget')
  assert.ok(mappersRs.includes('bot_forum_sidebar'), 'mappers.rs must map bot_forum_sidebar')

  const privacySub = readRepoFile('src/components/settings/tabs/PrivacySubModals.tsx')
  const sysTools = readRepoFile('src/components/SystemToolsModal.tsx')
  assert.ok(privacySub.includes('navigator.credentials.create'), 'PrivacySubModals.tsx must invoke real WebAuthn navigator.credentials.create')
  assert.ok(sysTools.includes('navigator.credentials.create'), 'SystemToolsModal.tsx must invoke real WebAuthn navigator.credentials.create')
}

function verifyA4GiftsAndWalletUi() {
  console.log('  [4/9] A4: StarGiftsModal.tsx & TonWalletModal.tsx (Fragment assign, on-chain, staking, craft)...')
  const giftsModal = readRepoFile('src/components/StarGiftsModal.tsx')
  for (const needle of ['craftStarGift', 'getUnlistedStarGifts', 'Onchain', 'fragment']) {
    assert.ok(giftsModal.toLowerCase().includes(needle.toLowerCase()), `StarGiftsModal.tsx missing ${needle} integration`)
  }

  const tonModal = readRepoFile('src/components/TonWalletModal.tsx')
  for (const needle of ['stake', 'unstake', 'getStakingInfo', 'assignUsername']) {
    assert.ok(tonModal.toLowerCase().includes(needle.toLowerCase()), `TonWalletModal.tsx missing ${needle} integration`)
  }
}

async function verifyB1ToB3AndL3(tmpDir) {
  console.log('  [5/9] B1–B3 + L3: undoActionQueue runtime unit checks, public->private confirm, multi-select...')
  const undoMod = await importTsModule('src/utils/undoActionQueue.ts', tmpDir)
  assert.equal(undoMod.DEFAULT_UNDO_GRACE_MS, 5000, 'UndoActionQueue default grace window must be 5000ms')

  let scheduledCbs = []
  let nextHandle = 1
  const queue = undoMod.createUndoActionQueue({
    defaultGraceMs: 5000,
    scheduleTimer: (cb, ms) => {
      const h = nextHandle++
      scheduledCbs.push({ h, cb, ms, cancelled: false })
      return h
    },
    cancelTimer: (h) => {
      const item = scheduledCbs.find((x) => x.h === h)
      if (item) item.cancelled = true
    },
  })

  // 1. Enqueue & undo rolls back without committing
  let committed1 = 0
  let rolledBack1 = 0
  const e1 = queue.enqueue({
    id: 'act1',
    kind: 'delete_chat',
    accountId: 'acc1',
    label: 'Delete Chat',
    onCommit: () => { committed1++ },
    onRollback: () => { rolledBack1++ },
  })
  assert.equal(e1.graceMs, 5000)
  assert.equal(queue.size(), 1)
  const undone = queue.undo('act1')
  assert.equal(undone?.status, 'cancelled')
  assert.equal(committed1, 0)
  assert.equal(rolledBack1, 1)
  assert.equal(queue.size(), 0)
  assert.equal(scheduledCbs[0].cancelled, true)

  // 2. flushAccount only commits actions for target account
  let committedA = 0
  let committedB = 0
  queue.enqueue({ id: 'a1', kind: 'archive', accountId: 'accA', label: 'Archive A', onCommit: () => { committedA++ } })
  queue.enqueue({ id: 'b1', kind: 'unpin', accountId: 'accB', label: 'Unpin B', onCommit: () => { committedB++ } })
  const flushedA = await queue.flushAccount('accA')
  assert.equal(flushedA, 1)
  assert.equal(committedA, 1)
  assert.equal(committedB, 0)
  assert.equal(queue.size(), 1)

  // 3. flushAll commits remaining pending items
  const flushedAll = await queue.flushAll()
  assert.equal(flushedAll, 1)
  assert.equal(committedB, 1)
  assert.equal(queue.hasPending(), false)

  // 3b. Concurrency & idempotency regression: async commitNow + flushAccount + flushAll + undo
  let slowCommitCount = 0
  queue.enqueue({
    id: 'slow_async',
    kind: 'delete_chat',
    accountId: 'accSlow',
    label: 'Slow Delete',
    onCommit: async () => {
      slowCommitCount++
      await new Promise((r) => setTimeout(r, 25))
    },
  })
  const [fAcc, fAll, cNow] = await Promise.all([
    queue.flushAccount('accSlow'),
    queue.flushAll(),
    queue.commitNow('slow_async'),
  ])
  assert.equal(queue.undo('slow_async'), null, 'Cannot undo already-committed action')
  assert.equal(slowCommitCount, 1, 'onCommit must never double-fire under concurrent flush')
  assert.equal(fAcc + fAll + (cNow ? 1 : 0), 1)
  assert.equal(await queue.flushAll(), 0)

  // 3c. Timer firing after undo & double undo & NaN/negative graceMs
  let raceCommit = 0
  const raceEntry = queue.enqueue({
    id: 'race_undo',
    kind: 'archive',
    accountId: 'accRace',
    label: 'Race Archive',
    graceMs: Number.NaN,
    onCommit: () => { raceCommit++ },
  })
  assert.equal(raceEntry.graceMs, 5000, 'NaN graceMs must fall back to default 5000ms')
  const raceTimer = scheduledCbs[scheduledCbs.length - 1]
  assert.equal(queue.undo('race_undo')?.status, 'cancelled')
  assert.equal(queue.undo('race_undo'), null, 'Double undo must return null')
  await raceTimer.cb()
  await queue.flushAll()
  assert.equal(raceCommit, 0, 'Undone action must never commit even if timer callback runs')

  // 3d. Shift-range computeShiftRangeIds bounds regression (from VirtualDialogList.tsx)
  const vdlSrc = readRepoFile('src/components/virtual/VirtualDialogList.tsx')
  const vdlAst = ts.createSourceFile('VirtualDialogList.tsx', vdlSrc, ts.ScriptTarget.ES2022, true)
  let shiftFnSrc = ''
  vdlAst.forEachChild((node) => {
    if (ts.isFunctionDeclaration(node) && node.name?.text === 'computeShiftRangeIds') {
      shiftFnSrc = vdlSrc.slice(node.pos, node.end)
    }
  })
  assert.ok(shiftFnSrc.includes('computeShiftRangeIds'), 'VirtualDialogList.tsx must export computeShiftRangeIds')
  const shiftTranspiled = ts.transpileModule(shiftFnSrc, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  })
  const shiftPath = path.join(tmpDir, 'computeShiftRangeIds.mjs')
  fs.writeFileSync(shiftPath, shiftTranspiled.outputText, 'utf-8')
  const { computeShiftRangeIds } = await import(pathToFileURL(shiftPath).href)
  const mockItems = [{ id: 'd0' }, { id: 'd1' }, { id: 'd2' }, { id: 'd3' }]
  assert.deepEqual(computeShiftRangeIds([], 0, 2), [])
  assert.deepEqual(computeShiftRangeIds(mockItems, -1, 2), ['d2'])
  assert.deepEqual(computeShiftRangeIds(mockItems, 99, 1), ['d1'])
  assert.deepEqual(computeShiftRangeIds(mockItems, 1, 99), ['d1', 'd2', 'd3'])
  assert.deepEqual(computeShiftRangeIds(mockItems, 3, 1), ['d1', 'd2', 'd3'])
  assert.deepEqual(computeShiftRangeIds(mockItems, 2, -5), ['d0', 'd1', 'd2'])

  // 4. UI gates for B1-B3 + L3
  const chatSettings = readRepoFile('src/components/ChatSettingsModal.tsx')
  assert.ok(
    chatSettings.includes('confirmPrivate') || /public.*private/i.test(chatSettings),
    'ChatSettingsModal.tsx must prompt confirmation before making a public channel private'
  )

  const chatList = readRepoFile('src/components/ChatList.tsx')
  assert.ok(
    chatList.includes('selectedChatIds') || chatList.includes('multiSelect'),
    'ChatList.tsx must support multi-select bulk chat actions'
  )

  const unifiedInbox = readRepoFile('src/components/UnifiedInbox.tsx')
  assert.ok(
    unifiedInbox.includes('selectedIds') || unifiedInbox.includes('bulk'),
    'UnifiedInbox.tsx must support cross-account bulk triage'
  )
}

function verifyB4ToB9() {
  console.log('  [6/9] B4–B9: CLI flags, detached News window, Plain style, blockquotes/GIF edit, exports, hotkeys, power, pre-roll & video shapes...')
  const cliRs = readRepoFile('src-tauri/src/cli.rs')
  for (const flag of ['--proxy-set', '--proxy-enable', '--proxy-disable', '--theme', '--notifications']) {
    assert.ok(cliRs.includes(flag), `cli.rs missing flag ${flag}`)
  }

  const windowRs = readRepoFile('src-tauri/src/ipc/window.rs')
  assert.ok(windowRs.includes('"window:open-news"'), 'window.rs must handle window:open-news')
  const mainTsx = readRepoFile('src/main.tsx')
  assert.ok(mainTsx.includes('news') && mainTsx.includes('FeedModal'), 'main.tsx must render detached FeedModal for ?view=news')
  const windowApi = readRepoFile('src/platform/api/windowApi.ts')
  assert.ok(windowApi.includes('openNewsWindow'), 'windowApi.ts must expose openNewsWindow')
  const feedModal = readRepoFile('src/components/FeedModal.tsx')
  assert.ok(feedModal.includes('standalone') || feedModal.includes('openNewsWindow'), 'FeedModal.tsx must support standalone/detached news window')

  const appearanceTab = readRepoFile('src/components/settings/tabs/ChatAppearanceTab.tsx')
  assert.ok(appearanceTab.includes('plain') || appearanceTab.includes('Plain'), 'ChatAppearanceTab.tsx must expose Plain chat style')

  const composer = readRepoFile('src/components/chat/ChatComposer.tsx')
  assert.ok(composer.includes('parseComposerMarkdownBlockquotes'), 'ChatComposer.tsx must use parseComposerMarkdownBlockquotes')
  const sendActions = readRepoFile('src/components/chat/hooks/useChatSendActions.ts')
  assert.ok(sendActions.includes('parseComposerMarkdownBlockquotes'), 'useChatSendActions.ts must export parseComposerMarkdownBlockquotes')

  const forumTopics = readRepoFile('src/components/ForumTopicsModal.tsx')
  const exportModal = readRepoFile('src/components/ExportChatModal.tsx')
  const sysTools = readRepoFile('src/components/SystemToolsModal.tsx')
  assert.ok(forumTopics.toLowerCase().includes('export'), 'ForumTopicsModal.tsx must support topic export')
  assert.ok(exportModal.includes('topic') || exportModal.includes('topMsgId'), 'ExportChatModal.tsx must filter by topic')
  assert.ok(sysTools.includes('takeout') || sysTools.includes('Takeout'), 'SystemToolsModal.tsx must wire Takeout date-range export')

  const shortcuts = readRepoFile('src/components/KeyboardShortcutsModal.tsx')
  const groupCall = readRepoFile('src/components/GroupCallModal.tsx')
  assert.ok(shortcuts.toLowerCase().includes('mute') || shortcuts.toLowerCase().includes('camera'), 'KeyboardShortcutsModal.tsx must document call hotkeys')
  assert.ok(groupCall.includes('keydown') || groupCall.includes('KeyM') || groupCall.includes('hotkey'), 'GroupCallModal.tsx must handle call hotkeys')

  const generalTab = readRepoFile('src/components/settings/tabs/GeneralTab.tsx')
  assert.ok(generalTab.includes('pauseAnimatedAvatars'), 'GeneralTab.tsx must expose pauseAnimatedAvatars Power Usage toggle')

  const voiceRec = readRepoFile('src/components/chat/hooks/useVoiceRecorder.ts')
  assert.ok(voiceRec.includes('PreRollPcmRingBuffer'), 'useVoiceRecorder.ts must implement PreRollPcmRingBuffer')
  const mediaRenderer = readRepoFile('src/components/chat/MessageMediaRenderer.tsx')
  assert.ok(mediaRenderer.includes('VIDEO_NOTE_SHAPES'), 'MessageMediaRenderer.tsx must support VIDEO_NOTE_SHAPES')
}

async function verifyC1C3C4WasmRuntime() {
  console.log('  [7/9] C1, C3, C4: Live WASM binary size (<350KB gz) + instantiation & execution + lottieWorker.ts...')
  const wasmPath = path.join(REPO_ROOT, 'src', 'wasm', 'guidegram_wasm.wasm')
  assert.ok(fs.existsSync(wasmPath), 'src/wasm/guidegram_wasm.wasm must exist')
  const wasmBytes = fs.readFileSync(wasmPath)
  const gzipBytes = zlib.gzipSync(wasmBytes)
  const gzipKb = gzipBytes.byteLength / 1024
  assert.ok(
    gzipBytes.byteLength < 350 * 1024,
    `guidegram_wasm.wasm gzipped size (${gzipKb.toFixed(2)} KB) must be < 350 KB`
  )
  console.log(`    WASM size: raw=${(wasmBytes.byteLength / 1024).toFixed(2)} KB, gzip=${gzipKb.toFixed(2)} KB (< 350 KB)`)

  const { instance } = await WebAssembly.instantiate(wasmBytes, {})
  const w = instance.exports
  const enc = new TextEncoder()
  const dec = new TextDecoder()

  const writeStr = (str) => {
    const bytes = enc.encode(str)
    const ptr = w.gg_alloc(bytes.byteLength)
    assert.ok(ptr > 0, 'gg_alloc must return non-zero pointer')
    new Uint8Array(w.memory.buffer, ptr, bytes.byteLength).set(bytes)
    return { ptr, len: bytes.byteLength }
  }

  // 1. gg_scan_markdown_entities_packed
  const mdInput = '**bold** __under__ ~~strike~~ [link](https://telegram.org) `code`\n> quoted line'
  const mdAlloc = writeStr(mdInput)
  try {
    const outPtr = w.gg_scan_markdown_entities_packed(mdAlloc.ptr, mdAlloc.len)
    const outLen = w.gg_last_len()
    assert.ok(outPtr > 0 && outLen >= 7 && outLen % 7 === 0, `Expected packed 7-u32 tokens, got outLen=${outLen}`)
    const view = new Uint32Array(w.memory.buffer, outPtr, outLen)
    const kinds = []
    for (let i = 0; i < outLen; i += 7) kinds.push(view[i])
    assert.ok(kinds.includes(1), 'Markdown scanner must detect bold (1)')
    assert.ok(kinds.includes(10), 'Markdown scanner must detect underline (10)')
    assert.ok(kinds.includes(11), 'Markdown scanner must detect strike (11)')
    assert.ok(kinds.includes(12), 'Markdown scanner must detect text_url (12)')
    assert.ok(kinds.includes(3), 'Markdown scanner must detect code (3)')
    assert.ok(kinds.includes(13), 'Markdown scanner must detect blockquote (13)')
  } finally {
    w.gg_dealloc(mdAlloc.ptr, mdAlloc.len)
  }

  // 2. gg_highlight_code_packed
  const codeAlloc = writeStr('pub fn hello(x: i32) -> bool { return x > 0; }')
  const langAlloc = writeStr('rust')
  try {
    const outPtr = w.gg_highlight_code_packed(codeAlloc.ptr, codeAlloc.len, langAlloc.ptr, langAlloc.len)
    const outLen = w.gg_last_len()
    assert.ok(outPtr > 0 && outLen >= 3 && outLen % 3 === 0, `Expected packed 3-u32 highlight tokens, got ${outLen}`)
    const view = new Uint32Array(w.memory.buffer, outPtr, outLen)
    const kinds = []
    for (let i = 0; i < outLen; i += 3) kinds.push(view[i])
    assert.ok(kinds.includes(1), 'Code highlighter must emit keyword (1) tokens for Rust')
  } finally {
    w.gg_dealloc(codeAlloc.ptr, codeAlloc.len)
    w.gg_dealloc(langAlloc.ptr, langAlloc.len)
  }

  // 2b. gg_highlight_code_packed UTF-16 surrogate pairs in strings/comments
  const hlEmojiCode = 'const s = "🚀"; // 🧬 comment\nlet x = 42;'
  const hlCodeAlloc = writeStr(hlEmojiCode)
  const hlLangAlloc = writeStr('ts')
  try {
    const outPtr = w.gg_highlight_code_packed(hlCodeAlloc.ptr, hlCodeAlloc.len, hlLangAlloc.ptr, hlLangAlloc.len)
    const outLen = w.gg_last_len()
    const view = new Uint32Array(w.memory.buffer, outPtr, outLen)
    const hlSpans = []
    for (let i = 0; i < outLen; i += 3) {
      hlSpans.push({ kind: view[i], text: hlEmojiCode.slice(view[i + 1], view[i + 1] + view[i + 2]) })
    }
    assert.ok(hlSpans.some((t) => t.kind === 2 && t.text === '"🚀"'))
    assert.ok(hlSpans.some((t) => t.kind === 3 && t.text === '// 🧬 comment'))
    assert.ok(hlSpans.some((t) => t.kind === 4 && t.text === '42'))
  } finally {
    w.gg_dealloc(hlCodeAlloc.ptr, hlCodeAlloc.len)
    w.gg_dealloc(hlLangAlloc.ptr, hlLangAlloc.len)
  }

  // 2c. gg_scan_markdown_entities_packed UTF-16 surrogate pairs + overlapping/nested spans + inline code shielding
  const emojiMd = '👨‍👩‍👧‍👦 **bold 🚀 __under 🧬 ~~strike~~__** [link 🩺](https://t.me/guidegram?a=(1))\n> quote 🚀\n**> exp _ital_||'
  const emojiAlloc = writeStr(emojiMd)
  try {
    const outPtr = w.gg_scan_markdown_entities_packed(emojiAlloc.ptr, emojiAlloc.len)
    const outLen = w.gg_last_len()
    assert.ok(outLen >= 7 && outLen % 7 === 0)
    const view = new Uint32Array(w.memory.buffer, outPtr, outLen)
    const toks = []
    for (let i = 0; i < outLen; i += 7) {
      toks.push({
        kind: view[i],
        slice: emojiMd.slice(view[i + 1], view[i + 1] + view[i + 2]),
        inner: emojiMd.slice(view[i + 3], view[i + 3] + view[i + 4]),
        meta: emojiMd.slice(view[i + 5], view[i + 5] + view[i + 6]),
        metaLen: view[i + 6],
      })
    }
    assert.equal(toks.find((t) => t.kind === 1)?.slice, '**bold 🚀 __under 🧬 ~~strike~~__**')
    assert.equal(toks.find((t) => t.kind === 10)?.slice, '__under 🧬 ~~strike~~__')
    assert.equal(toks.find((t) => t.kind === 11)?.slice, '~~strike~~')
    assert.equal(toks.find((t) => t.kind === 12)?.meta, 'https://t.me/guidegram?a=(1)')
    assert.equal(toks.find((t) => t.kind === 13)?.inner, 'quote 🚀')
    const expTok = toks.find((t) => t.kind === 14)
    assert.equal(expTok?.metaLen, 1)
    assert.equal(expTok?.inner, 'exp _ital_')
  } finally {
    w.gg_dealloc(emojiAlloc.ptr, emojiAlloc.len)
  }

  const shieldMd = '**bold `code with ** inside` end** and **unclosed\nnext line**'
  const shieldAlloc = writeStr(shieldMd)
  try {
    const outPtr = w.gg_scan_markdown_entities_packed(shieldAlloc.ptr, shieldAlloc.len)
    const outLen = w.gg_last_len()
    const view = new Uint32Array(w.memory.buffer, outPtr, outLen)
    const boldSpans = []
    for (let i = 0; i < outLen; i += 7) {
      if (view[i] === 1) boldSpans.push(shieldMd.slice(view[i + 1], view[i + 1] + view[i + 2]))
    }
    assert.deepEqual(boldSpans, ['**bold `code with ** inside` end**'])
  } finally {
    w.gg_dealloc(shieldAlloc.ptr, shieldAlloc.len)
  }

  // 3. gg_render_math_html + XSS escaping check
  const mathAlloc = writeStr('\\frac{\\alpha + 1}{2}')
  try {
    const outPtr = w.gg_render_math_html(mathAlloc.ptr, mathAlloc.len, 1)
    const outLen = w.gg_last_len()
    const html = dec.decode(new Uint8Array(w.memory.buffer, outPtr, outLen))
    assert.ok(html.includes('<math'), 'gg_render_math_html must render MathML <math> element')
    assert.ok(html.includes('α') || html.includes('alpha'), 'gg_render_math_html must render alpha')
  } finally {
    w.gg_dealloc(mathAlloc.ptr, mathAlloc.len)
  }

  const xssAlloc = writeStr('<script>alert(1)</script><img src=x onerror=alert(1)>')
  try {
    const outPtr = w.gg_render_math_html(xssAlloc.ptr, xssAlloc.len, 0)
    const outLen = w.gg_last_len()
    const html = dec.decode(new Uint8Array(w.memory.buffer, outPtr, outLen))
    assert.equal(html.includes('<script'), false, 'gg_render_math_html MUST escape <script> tags')
    assert.equal(html.includes('<img'), false, 'gg_render_math_html MUST escape <img> tags')
    assert.equal(/\bonerror\s*=/i.test(html), false, 'gg_render_math_html MUST NOT emit raw onerror attributes')
    assert.ok(html.includes('&lt;') && html.includes('&gt;'), 'gg_render_math_html must HTML-escape < and > as &lt; / &gt;')
  } finally {
    w.gg_dealloc(xssAlloc.ptr, xssAlloc.len)
  }

  // 3b. gg_render_math_html: \left\& x \right\& (no &amp;amp; double-escape), \text{<script>}, \mathrm{" onclick="...}, deep nesting & large inputs
  const ampAlloc = writeStr('\\left\\& x \\right\\&')
  try {
    const outPtr = w.gg_render_math_html(ampAlloc.ptr, ampAlloc.len, 0)
    const html = dec.decode(new Uint8Array(w.memory.buffer, outPtr, w.gg_last_len()))
    assert.equal(html.includes('&amp;amp;'), false, 'gg_render_math_html MUST NOT double-escape & as &amp;amp;')
    assert.ok(html.includes('<mo>&amp;</mo>'))
  } finally {
    w.gg_dealloc(ampAlloc.ptr, ampAlloc.len)
  }

  for (const xssTex of [
    '\\text{<script>alert(1)</script>}',
    '\\mathrm{" onclick="alert(1)}',
    '\\begin{pmatrix} a & <img src=x onerror=alert(1)> \\\\ c & d \\end{pmatrix}',
  ]) {
    const alloc = writeStr(xssTex)
    try {
      const outPtr = w.gg_render_math_html(alloc.ptr, alloc.len, 0)
      const html = dec.decode(new Uint8Array(w.memory.buffer, outPtr, w.gg_last_len()))
      assert.equal(html.includes('<script'), false)
      assert.equal(html.includes('<img'), false)
      assert.equal(html.includes('onclick="'), false)
      assert.equal(html.includes('onerror='), false)
    } finally {
      w.gg_dealloc(alloc.ptr, alloc.len)
    }
  }

  const deepFracAlloc = writeStr('\\frac{1}{'.repeat(120) + 'x' + '}'.repeat(120))
  try {
    const outPtr = w.gg_render_math_html(deepFracAlloc.ptr, deepFracAlloc.len, 1)
    const html = dec.decode(new Uint8Array(w.memory.buffer, outPtr, w.gg_last_len()))
    assert.ok(html.startsWith('<math') && html.endsWith('</math>'))
  } finally {
    w.gg_dealloc(deepFracAlloc.ptr, deepFracAlloc.len)
  }

  const largeMathAlloc = writeStr('α'.repeat(9000))
  try {
    const outPtr = w.gg_render_math_html(largeMathAlloc.ptr, largeMathAlloc.len, 0)
    const html = dec.decode(new Uint8Array(w.memory.buffer, outPtr, w.gg_last_len()))
    assert.ok(html.startsWith('<math') && html.endsWith('</math>'))
  } finally {
    w.gg_dealloc(largeMathAlloc.ptr, largeMathAlloc.len)
  }

  // 4. gg_detect_text_lang
  for (const [sample, expectedLang] of [
    ['سلام دکتر ارشاد، گزارش آزمایش آماده است.', 'fa'],
    ['Привет мир, это тестовое сообщение на русском языке.', 'ru'],
    ['Hello world, this is a native WebAssembly language test.', 'en'],
  ]) {
    const alloc = writeStr(sample)
    try {
      const outPtr = w.gg_detect_text_lang(alloc.ptr, alloc.len)
      const outLen = w.gg_last_len()
      const detected = dec.decode(new Uint8Array(w.memory.buffer, outPtr, outLen))
      assert.equal(detected, expectedLang, `Expected lang '${expectedLang}' for '${sample}', got '${detected}'`)
    } finally {
      w.gg_dealloc(alloc.ptr, alloc.len)
    }
  }

  // 5. lottieWorker.ts
  const lottieWorker = readRepoFile('src/workers/lottieWorker.ts')
  assert.ok(lottieWorker.includes("DecompressionStream('gzip')"), 'lottieWorker.ts must decompress .tgs via DecompressionStream("gzip")')
  assert.ok(lottieWorker.includes('OffscreenCanvas'), 'lottieWorker.ts must render via OffscreenCanvas')
}

function verifyC2L1L4() {
  console.log('  [8/9] C2 + L1 + L4: asr_engine.rs, text_lid.rs, SQLite FTS5 voice_transcripts_fts, offline_nlp.rs, backup.rs & ProxySettingsModal...')
  const asrRs = readRepoFile('crates/guidegram-core/src/asr_engine.rs')
  assert.ok(asrRs.includes('MODEL_NOT_DOWNLOADED'), 'asr_engine.rs must return graceful MODEL_NOT_DOWNLOADED fallback')
  assert.ok(asrRs.includes('validate_wav_pcm'), 'asr_engine.rs must validate WAV PCM frames')

  const lidRs = readRepoFile('crates/guidegram-core/src/text_lid.rs')
  assert.ok(lidRs.includes('detect_text_language_impl'), 'text_lid.rs must expose detect_text_language_impl')

  const schemaRs = readRepoFile('src-tauri/src/storage/schema.rs')
  assert.ok(schemaRs.includes('voice_transcripts_fts'), 'schema.rs must migrate voice_transcripts_fts FTS5 table')
  assert.ok(schemaRs.includes('byok_keys'), 'schema.rs must migrate byok_keys table')
  assert.ok(schemaRs.includes('translation_memory'), 'schema.rs must migrate translation_memory table')

  const voiceRepo = readRepoFile('src-tauri/src/storage/voice_repo.rs')
  assert.ok(voiceRepo.includes('search_voice_transcripts_fts'), 'voice_repo.rs must query voice_transcripts_fts')
  assert.ok(voiceRepo.includes('build_safe_fts5_match_query'), 'voice_repo.rs must sanitize FTS5 boolean operators')

  const offlineNlp = readRepoFile('src-tauri/src/services/offline_nlp.rs')
  assert.ok(offlineNlp.includes('lookup_translation_memory'), 'offline_nlp.rs must provide offline translation memory lookup')
  assert.ok(offlineNlp.includes('SpellcheckResult'), 'offline_nlp.rs must provide offline spellcheck')

  const backupRs = readRepoFile('src-tauri/src/storage/backup.rs')
  assert.ok(backupRs.includes('GGBK0001'), 'backup.rs must implement encrypted portable backup format GGBK0001')
  assert.ok(backupRs.includes('aes256_gcm_encrypt_impl'), 'backup.rs must encrypt backups with AES-256-GCM')
  assert.ok(backupRs.includes('validate_archive_rel_path'), 'backup.rs must validate archive paths against traversal')
  assert.ok(backupRs.includes('Component::Normal'), 'backup.rs must only allow Component::Normal archive paths')

  const routerRs = readRepoFile('src-tauri/src/ipc/router.rs')
  assert.ok(
    routerRs.includes('"backup:export-encrypted-data"') &&
      routerRs.includes('is_path_within_authorized_bounds'),
    'router.rs must enforce StorageGuardrails bounds on backup:* paths'
  )

  const proxyModal = readRepoFile('src/components/ProxySettingsModal.tsx')
  assert.ok(proxyModal.toLowerCase().includes('warp') || proxyModal.toLowerCase().includes('doh') || proxyModal.toLowerCase().includes('failover'), 'ProxySettingsModal.tsx must expose L4 network telemetry / failover')
}

function verifyD1AndExternalBlockers() {
  console.log('  [9/9] D1: ton_wallet.rs, webrtcCallEngine.ts, secret_chat.rs conference fingerprint & documented C++ blockers...')
  const tonWallet = readRepoFile('crates/guidegram-core/src/ton_wallet.rs')
  assert.ok(tonWallet.includes('Ed25519KeyPair'), 'ton_wallet.rs must derive/sign via ring::signature::Ed25519KeyPair')
  assert.ok(tonWallet.includes('0xb5ee_9c72'), 'ton_wallet.rs must serialize standard TON BOC (0xb5ee9c72)')
  assert.ok(tonWallet.includes('tde2e'), 'ton_wallet.rs must document external C++ tde2e blocker')

  const webrtc = readRepoFile('src/utils/webrtcCallEngine.ts')
  assert.ok(webrtc.includes('RTCPeerConnection'), 'webrtcCallEngine.ts must provide RTCPeerConnection transport')
  assert.ok(webrtc.includes('tgcalls') && webrtc.includes('tg_owt'), 'webrtcCallEngine.ts must document external C++ tgcalls/tg_owt blocker')

  const secretChat = readRepoFile('src-tauri/src/security/secret_chat.rs')
  assert.ok(secretChat.includes('ConferenceFingerprintDetails'), 'secret_chat.rs must compute conference E2E fingerprints')
  assert.ok(secretChat.includes('tde2e'), 'secret_chat.rs must document external C++ tde2e blocker')

  // Zero plaintext secret persistence in localStorage for new BYOK / TON wallet UIs
  for (const uiPath of [
    'src/components/settings/tabs/AiComposeTab.tsx',
    'src/components/settings/tabs/McpAgentsTab.tsx',
    'src/components/TonWalletModal.tsx',
  ]) {
    const src = readRepoFile(uiPath)
    assert.equal(/localStorage\.(setItem|getItem)/.test(src), false, `${uiPath} must NOT persist secrets in localStorage`)
  }
}

async function main() {
  console.log('🧪 Starting R1–R4 Comprehensive Black-Box Acceptance Verification...')
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gg-r1r4-verify-'))
  try {
    await verifyA1ProtocolAndIpc()
    verifyA2AndL2AgentByok()
    await verifyA3C5Passkeys(tmpDir)
    verifyA4GiftsAndWalletUi()
    await verifyB1ToB3AndL3(tmpDir)
    verifyB4ToB9()
    await verifyC1C3C4WasmRuntime()
    verifyC2L1L4()
    verifyD1AndExternalBlockers()
    console.log('✅ All R1–R4 comprehensive black-box acceptance checks passed!')
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true })
  }
}

main().catch((err) => {
  console.error('❌ R1–R4 verification failed:', err)
  process.exit(1)
})
