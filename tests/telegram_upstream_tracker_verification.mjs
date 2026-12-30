import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const REPO_ROOT = path.resolve(__dirname, '..')
const TRACKER_SCRIPT = path.join(REPO_ROOT, 'scripts', 'telegram_upstream_tracker.py')
const MCP_SCRIPT = path.join(REPO_ROOT, 'scripts', 'telegram_tracker_mcp.mjs')
const MCP_CONFIG_PATH = path.join(REPO_ROOT, '_internal', 'research', 'telegram_tracker_mcp.config.json')
const REPORTS_DIR = path.join(REPO_ROOT, '_internal', 'reports')

const SKIP_LIVE = process.argv.includes('--skip-live')
const PYTHON_BIN = process.env.PYTHON_BIN || 'python'

console.log('🧪 Starting Telegram Upstream Tracker & MCP Verification...')

function runPython(args, envOverrides = {}) {
  const res = spawnSync(PYTHON_BIN, args, {
    cwd: REPO_ROOT,
    encoding: 'utf-8',
    env: {
      ...process.env,
      PYTHONIOENCODING: 'utf-8',
      ...envOverrides,
    },
    timeout: 120000,
  })
  if (res.error) throw res.error
  return res
}

function runPythonAsync(args, envOverrides = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(PYTHON_BIN, args, {
      cwd: REPO_ROOT,
      env: {
        ...process.env,
        PYTHONIOENCODING: 'utf-8',
        ...envOverrides,
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    let stdout = ''
    let stderr = ''
    const timer = setTimeout(() => {
      child.kill('SIGTERM')
      reject(new Error('Python async subprocess timed out'))
    }, 30000)
    child.stdout.setEncoding('utf-8')
    child.stderr.setEncoding('utf-8')
    child.stdout.on('data', (d) => {
      stdout += d
    })
    child.stderr.on('data', (d) => {
      stderr += d
    })
    child.on('error', (err) => {
      clearTimeout(timer)
      reject(err)
    })
    child.on('close', (status) => {
      clearTimeout(timer)
      resolve({ status, stdout, stderr })
    })
  })
}

function writeFixtures(dir, opts = {}) {
  const {
    layer = 240,
    releaseTag = 'v7.6.0',
    changelogVer = '7.6',
    walletPin = 'e59e0d89d7000000000000000000000000000001',
    tinyasrHead = 'c2e03f26442ab2e4b9e14c3919a85eede2f86d84',
    botApiVer = 'Bot API 10.5',
    grammersVer = '0.13.0',
    extraFunction = null,
  } = opts

  fs.mkdirSync(dir, { recursive: true })

  fs.writeFileSync(
    path.join(dir, 'tdesktop_releases.atom'),
    `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <entry>
    <id>tag:github.com,2008:Repository/1/${releaseTag}</id>
    <updated>2026-12-29T20:12:04Z</updated>
    <link rel="alternate" href="https://github.com/telegramdesktop/tdesktop/releases/tag/${releaseTag}" />
    <title>${releaseTag}</title>
    <content type="html">- Undo deleting chats and messages. - Plain chat style.</content>
  </entry>
  <entry>
    <id>tag:github.com,2008:Repository/1/v7.5.4</id>
    <updated>2026-12-22T10:12:34Z</updated>
    <link rel="alternate" href="https://github.com/telegramdesktop/tdesktop/releases/tag/v7.5.4" />
    <title>v7.5.4</title>
    <content type="html">- Multi-select chats.</content>
  </entry>
</feed>
`,
    'utf-8'
  )

  fs.writeFileSync(
    path.join(dir, 'changelog.txt'),
    `${changelogVer} (29.12.26)
- Undo deleting chats and messages, archiving, unpinning, bans and more.
- Show chats without bubbles using the Plain style in Chat Settings.

7.5.4 (22.12.26)
- Select several chats in the list to archive, mute or delete together.
- Ask for confirmation before making a public channel private.
`,
    'utf-8'
  )

  const extraFnLine = extraFunction ? `${extraFunction}#deadbeef flags:# = Bool;\n` : ''
  fs.writeFileSync(
    path.join(dir, 'upstream_api.tl'),
    `// LAYER ${layer}
---types---
boolFalse#bc799737 = Bool;
boolTrue#997275b5 = Bool;
agent.provider#11112222 id:string = agent.Provider;
---functions---
help.getConfig#c4f9186b = Config;
invokeWithLayer#da9b0d0d {X:Type} layer:int query:!X = X;
agent.getProviders#aaaa0001 = Vector<agent.Provider>;
agent.setModel#aaaa0002 model:string = Bool;
${extraFnLine}`,
    'utf-8'
  )

  fs.writeFileSync(
    path.join(dir, '.gitmodules'),
    `[submodule "Telegram/ThirdParty/libprisma"]
\tpath = Telegram/ThirdParty/libprisma
\turl = https://github.com/TelegramMessenger/libprisma.git
[submodule "Telegram/ThirdParty/cld3"]
\tpath = Telegram/ThirdParty/cld3
\turl = https://github.com/google/cld3.git
`,
    'utf-8'
  )

  fs.writeFileSync(
    path.join(dir, 'Dockerfile'),
    `RUN <<EOF
git init tinyasr
git remote add origin https://github.com/dkaraush/tinyasr.git
git fetch --depth=1 origin bd8e59900d000000000000000000000000000001
git init wallet-engine
git remote add origin https://github.com/i582/wallet-engine.git
git fetch --depth=1 origin ${walletPin}
git init tmath
git remote add origin https://github.com/desktop-app/tmath.git
git fetch --depth=1 origin 07d318749f000000000000000000000000000001
git init tmarkdown
git remote add origin https://github.com/desktop-app/tmarkdown.git
git fetch --depth=1 origin dd7cf4866b000000000000000000000000000001
EOF
`,
    'utf-8'
  )

  const gitHeads = {
    'dkaraush/tinyasr': { ok: true, default_branch: 'main', head_sha: tinyasrHead },
    'desktop-app/tinyasr-source': { ok: true, default_branch: 'main', head_sha: '1111111111111111111111111111111111111111' },
    'dkaraush/tinylid': { ok: true, default_branch: 'main', head_sha: '2222222222222222222222222222222222222222' },
    'google/cld3': { ok: true, default_branch: 'master', head_sha: '3333333333333333333333333333333333333333' },
    'desktop-app/tmath': { ok: true, default_branch: 'main', head_sha: '4444444444444444444444444444444444444444' },
    'desktop-app/tmarkdown': { ok: true, default_branch: 'main', head_sha: '5555555555555555555555555555555555555555' },
    'TelegramMessenger/libprisma': { ok: true, default_branch: 'main', head_sha: '6666666666666666666666666666666666666666' },
    'dkaraush/tlottie': { ok: true, default_branch: 'main', head_sha: '7777777777777777777777777777777777777777' },
    'desktop-app/lib_lottie': { ok: true, default_branch: 'master', head_sha: '8888888888888888888888888888888888888888' },
    'TelegramMessenger/twidget': { ok: true, default_branch: 'main', head_sha: '9999999999999999999999999999999999999999' },
    'TelegramMessenger/widget-sandbox': { ok: true, default_branch: 'main', head_sha: 'aaaa111111111111111111111111111111111111' },
    'TelegramMessenger/nova-safe': { ok: true, default_branch: 'main', head_sha: 'bbbb111111111111111111111111111111111111' },
    'desktop-app/lib_webview': { ok: true, default_branch: 'master', head_sha: 'cccc111111111111111111111111111111111111' },
    'TelegramMessenger/tgcalls': { ok: true, default_branch: 'master', head_sha: 'dddd111111111111111111111111111111111111' },
    'desktop-app/tg_owt': { ok: true, default_branch: 'master', head_sha: 'eeee111111111111111111111111111111111111' },
    'desktop-app/lib_webrtc': { ok: true, default_branch: 'master', head_sha: 'ffff111111111111111111111111111111111111' },
    'tdlib/td': { ok: true, default_branch: 'master', head_sha: '1212121212121212121212121212121212121212' },
    'i582/wallet-engine': { ok: true, default_branch: 'master', head_sha: '88df18f89229e1dd6da624ada8fef66906211830' },
    'desktop-app/lib_translate': { ok: true, default_branch: 'master', head_sha: '1313131313131313131313131313131313131313' },
    'desktop-app/lib_spellcheck': { ok: true, default_branch: 'master', head_sha: '1414141414141414141414141414141414141414' },
    'Ajaxy/telegram-tt': { ok: true, default_branch: 'master', head_sha: '1515151515151515151515151515151515151515' },
    'morethanwords/tweb': { ok: true, default_branch: 'master', head_sha: '1616161616161616161616161616161616161616' },
    'TelegramMessenger/Telegram-iOS': { ok: true, default_branch: 'master', head_sha: '1717171717171717171717171717171717171717' },
    'DrKLO/Telegram': { ok: true, default_branch: 'master', head_sha: '1818181818181818181818181818181818181818' },
    'UnigramDev/Unigram': { ok: true, default_branch: 'develop', head_sha: '1919191919191919191919191919191919191919' },
    'TelegramMessenger/Telegram-macOS': { ok: true, default_branch: 'master', head_sha: '1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a' },
  }
  fs.writeFileSync(path.join(dir, 'git_heads.json'), JSON.stringify(gitHeads, null, 2), 'utf-8')

  fs.writeFileSync(
    path.join(dir, 'weba_releases.atom'),
    `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <entry>
    <title>air_v2.13.1</title>
    <updated>2026-12-19T12:00:00Z</updated>
    <link rel="alternate" href="https://github.com/Ajaxy/telegram-tt/releases/tag/air_v2.13.1" />
  </entry>
</feed>`,
    'utf-8'
  )
  fs.writeFileSync(path.join(dir, 'weba_package.json'), JSON.stringify({ version: '2.13.1' }), 'utf-8')
  fs.writeFileSync(path.join(dir, 'webk_package.json'), JSON.stringify({ version: '2.2.0' }), 'utf-8')
  fs.writeFileSync(
    path.join(dir, 'webk_commits.atom'),
    `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <entry><title>Fix undo queue</title><updated>2026-12-29T00:00:00Z</updated></entry>
</feed>`,
    'utf-8'
  )
  fs.writeFileSync(path.join(dir, 'td_version.h'), '#define TDLIB_VERSION "1.8.73"\n', 'utf-8')
  fs.writeFileSync(path.join(dir, 'td_api.tl'), '---types---\nok = Ok;\n---functions---\ngetOption name:string = OptionValue;\n', 'utf-8')
  fs.writeFileSync(
    path.join(dir, 'td_commits.atom'),
    `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <entry><title>Improve SimBindingState</title><updated>2026-12-28T00:00:00Z</updated></entry>
</feed>`,
    'utf-8'
  )
  fs.writeFileSync(
    path.join(dir, 'bot_api.html'),
    `<div id="dev_page_content">
      <h4>November 22, 2026</h4>
      <h4>${botApiVer}</h4>
      <ul><li>Added BotFullInfo and setMySettings.</li></ul>
    </div></div>`,
    'utf-8'
  )
  fs.writeFileSync(
    path.join(dir, 'crates_grammers.json'),
    JSON.stringify({
      'grammers-client': { max_stable_version: grammersVer, newest_version: grammersVer },
      'grammers-tl-types': { max_stable_version: grammersVer, newest_version: grammersVer },
    }),
    'utf-8'
  )
}

async function testOfflineFixturesAndDualDiff(tmpRoot) {
  console.log('  [1/8] Offline-fixtures parsers, generic filtering, and dual diffing...')
  const fixturesDir = path.join(tmpRoot, 'fixtures1')
  const outDir = path.join(tmpRoot, 'out1')
  const statePath = path.join(tmpRoot, 'state1.json')
  writeFixtures(fixturesDir)

  // Run 1: baseline initialized
  const r1 = runPython([
    TRACKER_SCRIPT,
    '--mode',
    'offline-fixtures',
    '--fixtures-dir',
    fixturesDir,
    '--state',
    statePath,
    '--out-dir',
    outDir,
    '--json',
  ])
  assert.equal(r1.status, 0, `Run 1 failed: ${r1.stderr}`)
  const sum1 = JSON.parse(r1.stdout)
  assert.equal(sum1.run_status, 'ok')
  assert.equal(sum1.source_count, 20)
  assert.equal(sum1.upstream_vs_previous.baseline_initialized, true)
  assert.equal(sum1.upstream_vs_previous.has_changes, false)
  assert.equal(sum1.upstream_vs_guidegram_local.guidegram_layer, 239)
  assert.equal(sum1.upstream_vs_guidegram_local.upstream_layer, 240)

  const snap1 = JSON.parse(fs.readFileSync(path.join(outDir, 'telegram_upstream_snapshot.json'), 'utf-8'))
  const tlData = snap1.sources.tdesktop_api_tl.data
  assert.equal(tlData.layer, 240)
  assert.equal(tlData.total_functions, 4)
  assert.equal(tlData.generic_filtered_count, 1, 'invokeWithLayer {X:Type}/!X must be filtered')
  assert.deepEqual(tlData.generic_filtered_functions, ['invokeWithLayer'])
  assert.equal(tlData.raw_rpc_eligible_count, 3)

  const chgData = snap1.sources.tdesktop_changelog.data
  assert.equal(chgData.latest_version, '7.6')
  assert.equal(chgData.blocks.length, 2)
  assert.equal(chgData.blocks[1].version, '7.5.4')

  const subData = snap1.sources.tdesktop_submodules.data
  assert.equal(subData.submodule_count, 2)
  assert.ok(subData.dockerfile_pins['wallet-engine'])
  assert.ok(subData.dockerfile_pins.tinyasr)
  assert.ok(subData.dockerfile_pins.tmath)
  assert.ok(subData.dockerfile_pins.tmarkdown)

  // Run 2: bumped upstream fixture
  writeFixtures(fixturesDir, {
    layer: 241,
    releaseTag: 'v7.7.0',
    changelogVer: '7.7',
    walletPin: 'e59e0d89d7000000000000000000000000000002',
    tinyasrHead: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
    botApiVer: 'Bot API 10.6',
    grammersVer: '0.14.0',
    extraFunction: 'agent.ping',
  })
  const r2 = runPython([
    TRACKER_SCRIPT,
    '--mode',
    'offline-fixtures',
    '--fixtures-dir',
    fixturesDir,
    '--state',
    statePath,
    '--out-dir',
    outDir,
    '--json',
  ])
  assert.equal(r2.status, 0, `Run 2 failed: ${r2.stderr}`)
  const diff2 = JSON.parse(fs.readFileSync(path.join(outDir, 'telegram_upstream_diff.json'), 'utf-8'))
  assert.equal(diff2.upstream_vs_previous.baseline_initialized, false)
  assert.equal(diff2.upstream_vs_previous.has_changes, true)
  const chg = diff2.upstream_vs_previous.changes
  assert.deepEqual(chg.tdesktop_releases, { previous: 'v7.6.0', current: 'v7.7.0' })
  assert.deepEqual(chg.tdesktop_changelog, { previous: '7.6', current: '7.7' })
  assert.equal(chg.tdesktop_api_tl.previous_layer, 240)
  assert.equal(chg.tdesktop_api_tl.current_layer, 241)
  assert.deepEqual(chg.tdesktop_api_tl.added_functions, ['agent.ping'])
  assert.ok(chg.dockerfile_pins['wallet-engine'])
  assert.ok(chg.git_heads['module_tinyasr:dkaraush/tinyasr'])
  assert.deepEqual(chg.bot_api_docs, { previous: '10.5', current: '10.6' })
  assert.deepEqual(chg.crates_grammers_client, { previous: '0.13.0', current: '0.14.0' })
  assert.equal(diff2.upstream_vs_guidegram_local.tl_schema.layer_delta, 241 - 239)

  // Run 3: unchanged -> idempotent
  const r3 = runPython([
    TRACKER_SCRIPT,
    '--mode',
    'offline-fixtures',
    '--fixtures-dir',
    fixturesDir,
    '--state',
    statePath,
    '--out-dir',
    outDir,
    '--json',
  ])
  assert.equal(r3.status, 0, `Run 3 failed: ${r3.stderr}`)
  const diff3 = JSON.parse(fs.readFileSync(path.join(outDir, 'telegram_upstream_diff.json'), 'utf-8'))
  assert.equal(diff3.upstream_vs_previous.baseline_initialized, false)
  assert.equal(diff3.upstream_vs_previous.has_changes, false)
}

async function testStaleToken401Fallback(tmpRoot) {
  console.log('  [2/8] HTTP 401 stale-token fallback & zero token leak...')
  const SECRET_TOKEN = 'stale_invalid_token_xyz_do_not_leak'
  let authAttempts = 0
  let unauthAttempts = 0

  const server = http.createServer((req, res) => {
    const auth = req.headers.authorization || ''
    if (req.url?.startsWith('/repos/telegramdesktop/tdesktop/releases')) {
      if (auth) {
        authAttempts++
        res.writeHead(401, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ message: 'Bad credentials' }))
        return
      }
      unauthAttempts++
      if (req.headers['if-none-match'] === '"mock-etag-v760"') {
        res.writeHead(304, { ETag: '"mock-etag-v760"' })
        res.end()
        return
      }
      res.writeHead(200, {
        'Content-Type': 'application/json',
        ETag: '"mock-etag-v760"',
      })
      res.end(
        JSON.stringify([
          {
            name: 'v7.6.0',
            tag_name: 'v7.6.0',
            published_at: '2026-12-29T20:12:04Z',
            html_url: 'https://github.com/telegramdesktop/tdesktop/releases/tag/v7.6.0',
            body: 'Mock release notes',
          },
        ])
      )
      return
    }
    res.writeHead(404)
    res.end('Not found')
  })

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const port = server.address().port

  try {
    const outDir = path.join(tmpRoot, 'out_401')
    const statePath = path.join(tmpRoot, 'state_401.json')
    const fixturesDir = path.join(tmpRoot, 'fixtures_401')
    writeFixtures(fixturesDir)

    // Exercise HttpFetcher + main persistence against the local ephemeral mock GitHub API
    const pyDriver = `
import json, os, sys
from pathlib import Path
sys.path.insert(0, ${JSON.stringify(path.join(REPO_ROOT, 'scripts'))})
import telegram_upstream_tracker as tracker

state = {"version": 1, "http_cache": {}, "last_run_at": None, "last_run_status": None}
fetcher = tracker.HttpFetcher(state=state, use_auth=True, timeout=5)
res1 = fetcher.get(f"{fetcher.github_api_base}/repos/telegramdesktop/tdesktop/releases?per_page=8", accept="application/vnd.github+json")
assert res1["ok"] and res1["status"] == 200, f"Expected 200 after 401 retry, got {res1}"
assert fetcher.auth_fallback == "unauthenticated_after_401", f"Unexpected auth_fallback: {fetcher.auth_fallback}"

# Second call should stay unauthenticated without hitting 401 again
res2 = fetcher.get(f"{fetcher.github_api_base}/repos/telegramdesktop/tdesktop/releases?per_page=8", accept="application/vnd.github+json")
assert res2["ok"] and res2["status"] == 304, f"Expected 304 on ETag cache, got {res2}"

# Also verify full tracker run records auth_fallback cleanly with zero token leak
orig_collect = tracker.collect_all_sources
def wrapped_collect(mode, fetcher, prev_snapshot, fixtures_dir):
    r = orig_collect("offline-fixtures", fetcher, prev_snapshot, Path(${JSON.stringify(fixturesDir)}))
    api_r = fetcher.get(f"{fetcher.github_api_base}/repos/telegramdesktop/tdesktop/releases?per_page=8")
    assert api_r["ok"]
    return r
tracker.collect_all_sources = wrapped_collect
rc = tracker.main(["--mode", "offline-fixtures", "--fixtures-dir", ${JSON.stringify(fixturesDir)}, "--state", ${JSON.stringify(statePath)}, "--out-dir", ${JSON.stringify(outDir)}, "--json"])
assert rc == 0
`
    const res = await runPythonAsync(['-c', pyDriver], {
      GITHUB_TOKEN: SECRET_TOKEN,
      GH_TOKEN: SECRET_TOKEN,
      GITHUB_API_URL: `http://127.0.0.1:${port}`,
      NO_PROXY: '127.0.0.1,localhost',
      no_proxy: '127.0.0.1,localhost',
    })
    assert.equal(res.status, 0, `401 fallback driver failed: ${res.stderr}\n${res.stdout}`)
    assert.equal(
      authAttempts,
      2,
      'Each tracker HttpFetcher run should attempt authenticated request exactly once before disabling token on 401'
    )
    assert.ok(unauthAttempts >= 2, 'Should retry unauthenticated after 401 and reuse unauthenticated mode')

    // Verify auth_fallback recorded and token never leaked anywhere
    const snap = JSON.parse(fs.readFileSync(path.join(outDir, 'telegram_upstream_snapshot.json'), 'utf-8'))
    const state = JSON.parse(fs.readFileSync(statePath, 'utf-8'))
    assert.equal(snap.auth_fallback, 'unauthenticated_after_401')
    assert.equal(state.last_auth_fallback, 'unauthenticated_after_401')

    const inspectTargets = [
      res.stdout,
      res.stderr,
      fs.readFileSync(statePath, 'utf-8'),
      fs.readFileSync(path.join(outDir, 'telegram_upstream_snapshot.json'), 'utf-8'),
      fs.readFileSync(path.join(outDir, 'telegram_upstream_diff.json'), 'utf-8'),
      fs.readFileSync(path.join(outDir, 'telegram_upstream_diff.md'), 'utf-8'),
    ]
    for (const blob of inspectTargets) {
      assert.equal(blob.includes(SECRET_TOKEN), false, 'GITHUB_TOKEN leaked into output or state!')
    }
  } finally {
    await new Promise((resolve) => server.close(resolve))
  }
}

async function testCorruptStateRecovery(tmpRoot) {
  console.log('  [3/8] Corrupt state & snapshot backup/recovery...')
  const fixturesDir = path.join(tmpRoot, 'fixtures_corrupt')
  const outDir = path.join(tmpRoot, 'out_corrupt')
  const statePath = path.join(tmpRoot, 'state_corrupt.json')
  writeFixtures(fixturesDir)
  fs.mkdirSync(outDir, { recursive: true })

  fs.writeFileSync(statePath, '{ broken json !!!', 'utf-8')
  const snapPath = path.join(outDir, 'telegram_upstream_snapshot.json')
  fs.writeFileSync(snapPath, 'not valid json [', 'utf-8')

  const res = runPython([
    TRACKER_SCRIPT,
    '--mode',
    'offline-fixtures',
    '--fixtures-dir',
    fixturesDir,
    '--state',
    statePath,
    '--out-dir',
    outDir,
    '--json',
  ])
  assert.equal(res.status, 0, `Corrupt recovery failed: ${res.stderr}`)
  const summary = JSON.parse(res.stdout)
  assert.equal(summary.run_status, 'ok')
  assert.ok(summary.warnings.length >= 2, 'Expected recovery warnings for corrupt state & snapshot')

  const rootFiles = fs.readdirSync(tmpRoot)
  assert.ok(
    rootFiles.some((f) => f.startsWith('state_corrupt.json.corrupt.')),
    'Corrupt state backup file must exist'
  )
  const outFiles = fs.readdirSync(outDir)
  assert.ok(
    outFiles.some((f) => f.startsWith('telegram_upstream_snapshot.json.corrupt.')),
    'Corrupt snapshot backup file must exist'
  )

  const recoveredState = JSON.parse(fs.readFileSync(statePath, 'utf-8'))
  assert.equal(recoveredState.last_run_status, 'ok')
  const recoveredSnap = JSON.parse(fs.readFileSync(snapPath, 'utf-8'))
  assert.equal(recoveredSnap.recovered_corrupt_files.state, true)
  assert.equal(recoveredSnap.recovered_corrupt_files.snapshot, true)
}

async function testDegradedRunSnapshotPreservation(tmpRoot) {
  console.log('  [4/8] Degraded-run snapshot & .prev.json preservation...')
  const fixturesGood = path.join(tmpRoot, 'fixtures_deg_good')
  const fixturesEmpty = path.join(tmpRoot, 'fixtures_deg_empty')
  const outDir = path.join(tmpRoot, 'out_deg')
  const statePath = path.join(tmpRoot, 'state_deg.json')
  writeFixtures(fixturesGood, { releaseTag: 'v7.6.0', layer: 240 })
  fs.mkdirSync(fixturesEmpty, { recursive: true })

  // Two good runs so .prev.json exists and has known v7.6.0 baseline
  assert.equal(
    runPython([
      TRACKER_SCRIPT,
      '--mode',
      'offline-fixtures',
      '--fixtures-dir',
      fixturesGood,
      '--state',
      statePath,
      '--out-dir',
      outDir,
    ]).status,
    0
  )
  assert.equal(
    runPython([
      TRACKER_SCRIPT,
      '--mode',
      'offline-fixtures',
      '--fixtures-dir',
      fixturesGood,
      '--state',
      statePath,
      '--out-dir',
      outDir,
    ]).status,
    0
  )

  const prevPath = path.join(outDir, 'telegram_upstream_snapshot.prev.json')
  const prevBefore = fs.readFileSync(prevPath, 'utf-8')

  // Degraded run: all critical sources fail (empty fixtures dir)
  const rDeg = runPython([
    TRACKER_SCRIPT,
    '--mode',
    'offline-fixtures',
    '--fixtures-dir',
    fixturesEmpty,
    '--state',
    statePath,
    '--out-dir',
    outDir,
    '--json',
  ])
  assert.equal(rDeg.status, 0, `Degraded run crashed: ${rDeg.stderr}`)
  const degSum = JSON.parse(rDeg.stdout)
  assert.equal(degSum.run_status, 'degraded_critical')

  const snapAfter = JSON.parse(fs.readFileSync(path.join(outDir, 'telegram_upstream_snapshot.json'), 'utf-8'))
  assert.equal(snapAfter.sources.tdesktop_releases.status, 'degraded')
  assert.equal(snapAfter.sources.tdesktop_releases.stale_cached, true)
  assert.equal(snapAfter.sources.tdesktop_releases.data.latest_tag, 'v7.6.0')
  assert.equal(snapAfter.sources.tdesktop_api_tl.status, 'degraded')
  assert.equal(snapAfter.sources.tdesktop_api_tl.stale_cached, true)
  assert.equal(snapAfter.sources.tdesktop_api_tl.data.layer, 240)

  const prevAfter = fs.readFileSync(prevPath, 'utf-8')
  assert.equal(prevAfter, prevBefore, '.prev.json must NOT be overwritten during degraded_critical run')
}

async function testGitLsRemoteSymrefAndTimeoutSafety(tmpRoot) {
  console.log('  [5/8] git ls-remote --symref & timeout/env safety...')
  // Create a local git repo with non-master default branch "dev"
  const localRepo = path.join(tmpRoot, 'mock_git_repo')
  fs.mkdirSync(localRepo, { recursive: true })
  const gitEnv = {
    ...process.env,
    GIT_AUTHOR_NAME: 'Test',
    GIT_AUTHOR_EMAIL: 'test@example.com',
    GIT_COMMITTER_NAME: 'Test',
    GIT_COMMITTER_EMAIL: 'test@example.com',
  }
  const initRes = spawnSync('git', ['init', '-b', 'dev', localRepo], { encoding: 'utf-8', env: gitEnv })
  assert.equal(initRes.status, 0, `git init failed: ${initRes.stderr}`)
  fs.writeFileSync(path.join(localRepo, 'README.md'), 'hello\n', 'utf-8')
  assert.equal(spawnSync('git', ['-C', localRepo, 'add', 'README.md'], { env: gitEnv }).status, 0)
  assert.equal(spawnSync('git', ['-C', localRepo, 'commit', '-m', 'init'], { env: gitEnv }).status, 0)

  const expectedSha = spawnSync('git', ['-C', localRepo, 'rev-parse', 'HEAD'], { encoding: 'utf-8' }).stdout.trim()
  const missingRepo = path.join(tmpRoot, 'nonexistent_repo.git')

  // Verify tracker source enforces GIT_TERMINAL_PROMPT=0 and GCM_INTERACTIVE=never
  const trackerSrc = fs.readFileSync(TRACKER_SCRIPT, 'utf-8')
  assert.ok(trackerSrc.includes('GIT_TERMINAL_PROMPT'), 'Tracker must set GIT_TERMINAL_PROMPT=0')
  assert.ok(trackerSrc.includes('GCM_INTERACTIVE'), 'Tracker must set GCM_INTERACTIVE=never')

  const pyGitDriver = `
import os, subprocess, sys
sys.path.insert(0, ${JSON.stringify(path.join(REPO_ROOT, 'scripts'))})
import telegram_upstream_tracker as tracker

# 1. Dynamic branch resolution on local repo
ok_res = tracker.git_ls_remote_symref(${JSON.stringify(localRepo)}, timeout=5)
assert ok_res["ok"] is True, f"Expected ok on local repo: {ok_res}"
assert ok_res["default_branch"] == "dev", f"Expected branch dev, got {ok_res['default_branch']}"
assert ok_res["head_sha"] == ${JSON.stringify(expectedSha)}, f"SHA mismatch: {ok_res}"

# 2. Failing / non-existent remote returns promptly without hanging
fail_res = tracker.git_ls_remote_symref(${JSON.stringify(missingRepo)}, timeout=5)
assert fail_res["ok"] is False
assert fail_res["elapsed_ms"] < 5000

# 3. Verify env vars + timeout path via controlled subprocess.run interception
captured_env = {}
orig_run = subprocess.run
def fake_run(*args, **kwargs):
    captured_env.update(kwargs.get("env", {}))
    raise subprocess.TimeoutExpired(cmd=args[0], timeout=kwargs.get("timeout", 1))
subprocess.run = fake_run
try:
    t_res = tracker.git_ls_remote_symref("https://example.com/slow.git", timeout=2)
finally:
    subprocess.run = orig_run

assert t_res["ok"] is False
assert "timed out" in (t_res["error"] or "")
assert captured_env.get("GIT_TERMINAL_PROMPT") == "0"
assert captured_env.get("GCM_INTERACTIVE") == "never"
`
  const rGit = runPython(['-c', pyGitDriver])
  assert.equal(rGit.status, 0, `git_ls_remote_symref check failed: ${rGit.stderr}\n${rGit.stdout}`)
}

async function runMcpSession(framing, messages) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [MCP_SCRIPT], {
      cwd: REPO_ROOT,
      stdio: ['pipe', 'pipe', 'pipe'],
    })

    let stdoutBuf = Buffer.alloc(0)
    let stderrText = ''
    const responses = []

    const timer = setTimeout(() => {
      child.kill('SIGTERM')
      reject(new Error(`MCP session (${framing}) timed out; stderr=${stderrText}`))
    }, 20000)

    child.stderr.on('data', (d) => {
      stderrText += d.toString('utf-8')
    })

    function drainResponses() {
      if (framing === 'content-length' || framing === 'multi-header-content-length') {
        while (stdoutBuf.length > 0) {
          const sep = stdoutBuf.indexOf('\r\n\r\n')
          if (sep === -1) break
          const header = stdoutBuf.subarray(0, sep).toString('ascii')
          const m = header.match(/Content-Length:\s*(\d+)/i)
          assert.ok(m, `Missing Content-Length header in: ${header}`)
          const len = parseInt(m[1], 10)
          const bodyStart = sep + 4
          if (stdoutBuf.length < bodyStart + len) break
          const body = stdoutBuf.subarray(bodyStart, bodyStart + len).toString('utf-8')
          stdoutBuf = stdoutBuf.subarray(bodyStart + len)
          responses.push(JSON.parse(body))
        }
      } else {
        while (true) {
          const nl = stdoutBuf.indexOf('\n')
          if (nl === -1) break
          const line = stdoutBuf.subarray(0, nl).toString('utf-8').trim()
          stdoutBuf = stdoutBuf.subarray(nl + 1)
          if (line) responses.push(JSON.parse(line))
        }
      }
    }

    child.stdout.on('data', (chunk) => {
      stdoutBuf = Buffer.concat([stdoutBuf, Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)])
      drainResponses()
    })

    child.on('error', (err) => {
      clearTimeout(timer)
      reject(err)
    })

    child.on('close', (code) => {
      clearTimeout(timer)
      drainResponses()
      resolve({ code, responses, stderrText })
    })

    for (const msg of messages) {
      const json = JSON.stringify(msg)
      if (framing === 'content-length') {
        const bytes = Buffer.byteLength(json, 'utf-8')
        child.stdin.write(`Content-Length: ${bytes}\r\n\r\n${json}`)
      } else if (framing === 'multi-header-content-length') {
        const bytes = Buffer.byteLength(json, 'utf-8')
        child.stdin.write(`Content-Type: application/vscode-jsonrpc; charset=utf-8\r\nContent-Length: ${bytes}\r\n\r\n${json}`)
      } else {
        child.stdin.write(`${json}\n`)
      }
    }
    child.stdin.end()
  })
}

async function testMcpServerBothFramings() {
  console.log('  [6/8] telegram_tracker_mcp.mjs stdio JSON-RPC (newline, Content-Length & multi-header)...')
  const messages = [
    { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2024-11-05', capabilities: {} } },
    { jsonrpc: '2.0', method: 'notifications/initialized' },
    { jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} },
    { jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'telegram_tracker_status', arguments: { include_sources: true } } },
    { jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'telegram_tracker_diff', arguments: { format: 'json' } } },
    { jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'telegram_tracker_sources', arguments: {} } },
    { jsonrpc: '2.0', id: 6, method: 'tools/call', params: { name: 'telegram_tracker_run', arguments: { out_dir: '../outside' } } },
    { jsonrpc: '2.0', id: 7, method: 'tools/call', params: { name: 'telegram_tracker_run', arguments: { mode: 'invalid' } } },
  ]

  for (const framing of ['newline', 'content-length', 'multi-header-content-length']) {
    const { code, responses, stderrText } = await runMcpSession(framing, messages)
    assert.equal(code, 0, `MCP (${framing}) exited with ${code}: ${stderrText}`)
    assert.equal(responses.length, 7, `MCP (${framing}) expected 7 responses (notification has none), got ${responses.length}`)

    const byId = Object.fromEntries(responses.map((r) => [r.id, r]))
    assert.equal(byId[1].result.serverInfo.name, 'guidegram-telegram-upstream-tracker')
    const toolNames = byId[2].result.tools.map((t) => t.name).sort()
    assert.deepEqual(toolNames, [
      'telegram_tracker_diff',
      'telegram_tracker_run',
      'telegram_tracker_sources',
      'telegram_tracker_status',
    ])

    const statusPayload = JSON.parse(byId[3].result.content[0].text)
    assert.ok(statusPayload.source_count === 20 || statusPayload.status === 'not_initialized')

    const diffResult = byId[4].result
    assert.ok(!diffResult.isError, 'telegram_tracker_diff should succeed when live diff exists')
    const diffPayload = JSON.parse(diffResult.content[0].text)
    assert.ok('upstream_vs_previous' in diffPayload && 'upstream_vs_guidegram_local' in diffPayload)

    const sourcesPayload = JSON.parse(byId[5].result.content[0].text)
    assert.equal(sourcesPayload.length, 20)

    const pathLockRes = byId[6].result
    assert.equal(pathLockRes.isError, true, `Path lock must reject ../outside in ${framing} mode`)
    assert.ok(pathLockRes.content[0].text.includes('Path lock violation'))

    const unknownArgRes = byId[7].result
    assert.equal(unknownArgRes.isError, true, `Unknown argument { mode: 'invalid' } must be rejected in ${framing} mode`)
    assert.ok(unknownArgRes.content[0].text.includes('additionalProperties: false'))
  }
}

function testMcpConfigArtifact() {
  console.log('  [7/8] Validating _internal/research/telegram_tracker_mcp.config.json...')
  assert.ok(fs.existsSync(MCP_CONFIG_PATH), 'telegram_tracker_mcp.config.json must exist')
  const cfg = JSON.parse(fs.readFileSync(MCP_CONFIG_PATH, 'utf-8'))
  assert.ok(cfg && typeof cfg.mcpServers === 'object', 'Config must have mcpServers object')
  const entry = cfg.mcpServers['guidegram-telegram-tracker']
  assert.ok(entry, 'mcpServers must define guidegram-telegram-tracker')
  assert.equal(entry.command, 'node')
  assert.ok(Array.isArray(entry.args) && entry.args.length >= 1)
  const resolvedScript = path.resolve(REPO_ROOT, entry.args[0])
  const norm = (p) => (process.platform === 'win32' ? p.toLowerCase() : p)
  assert.equal(norm(resolvedScript), norm(MCP_SCRIPT), 'MCP config args[0] must resolve to scripts/telegram_tracker_mcp.mjs')
  assert.ok(fs.existsSync(resolvedScript), 'Referenced MCP script must exist')
}

function testLiveSnapshotAndIdempotency() {
  console.log('  [8/8] Live output sanity & idempotency check...')
  const snapPath = path.join(REPORTS_DIR, 'telegram_upstream_snapshot.json')
  const diffJsonPath = path.join(REPORTS_DIR, 'telegram_upstream_diff.json')
  const diffMdPath = path.join(REPORTS_DIR, 'telegram_upstream_diff.md')
  assert.ok(fs.existsSync(snapPath), 'Live snapshot must exist')
  assert.ok(fs.existsSync(diffJsonPath), 'Live diff JSON must exist')
  assert.ok(fs.existsSync(diffMdPath), 'Live diff MD must exist')

  const snap = JSON.parse(fs.readFileSync(snapPath, 'utf-8'))
  assert.equal(snap.source_count, 20)
  assert.ok(['ok', 'degraded_partial'].includes(snap.run_status), `Unexpected snapshot run_status: ${snap.run_status}`)
  assert.ok(snap.sources.tdesktop_api_tl?.data?.layer >= 239)

  const diff = JSON.parse(fs.readFileSync(diffJsonPath, 'utf-8'))
  assert.equal(diff.upstream_vs_guidegram_local.tl_schema.guidegram_layer, 239)
  assert.ok(diff.upstream_vs_guidegram_local.tl_schema.upstream_layer >= 239)

  if (SKIP_LIVE) {
    console.log('    (--skip-live specified: skipping live network re-run)')
    return
  }

  const run1 = runPython([TRACKER_SCRIPT, '--json'])
  assert.equal(run1.status, 0, `Live tracker run failed: ${run1.stderr}`)
  const sum1 = JSON.parse(run1.stdout)
  assert.ok(['ok', 'degraded_partial'].includes(sum1.run_status), `Live run status unexpected: ${sum1.run_status}`)

  // If upstream happened to commit between Milestone 1 and now, run once more to assert consecutive idempotency
  if (sum1.upstream_vs_previous.has_changes) {
    const run2 = runPython([TRACKER_SCRIPT, '--json'])
    assert.equal(run2.status, 0, `Second live idempotency run failed: ${run2.stderr}`)
    const sum2 = JSON.parse(run2.stdout)
    assert.equal(sum2.upstream_vs_previous.has_changes, false, 'Consecutive live run must be idempotent')
  }
}

async function main() {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'gg-tracker-verify-'))
  try {
    await testOfflineFixturesAndDualDiff(tmpRoot)
    await testStaleToken401Fallback(tmpRoot)
    await testCorruptStateRecovery(tmpRoot)
    await testDegradedRunSnapshotPreservation(tmpRoot)
    await testGitLsRemoteSymrefAndTimeoutSafety(tmpRoot)
    await testMcpServerBothFramings()
    testMcpConfigArtifact()
    testLiveSnapshotAndIdempotency()
    console.log('✅ All Telegram Upstream Tracker & MCP verification checks passed!')
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true })
  }
}

main().catch((err) => {
  console.error('❌ Verification failed:', err)
  process.exit(1)
})
