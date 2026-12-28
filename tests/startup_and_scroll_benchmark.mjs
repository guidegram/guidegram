import { strict as assert } from 'assert'
import { spawn, spawnSync } from 'child_process'
import fs from 'fs'
import http from 'http'
import os from 'os'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const rootDir = path.resolve(__dirname, '..')
const distDir = path.join(rootDir, 'dist')

assert(
  fs.existsSync(path.join(distDir, 'index.html')),
  'dist/index.html must exist before running startup_and_scroll_benchmark.mjs (run vite build first)'
)

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.wasm': 'application/wasm',
}

function startDistServer(port = 4179) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const urlPath = (req.url || '/').split('?')[0]
      let relPath = decodeURIComponent(urlPath === '/' ? '/index.html' : urlPath)
      if (relPath.startsWith('/')) relPath = relPath.slice(1)
      let fullPath = path.resolve(distDir, relPath)
      if (!fullPath.startsWith(distDir) || !fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
        fullPath = path.join(distDir, 'index.html')
      }
      const ext = path.extname(fullPath).toLowerCase()
      res.writeHead(200, {
        'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
        'Cache-Control': 'no-cache',
      })
      fs.createReadStream(fullPath).pipe(res)
    })

    server.on('error', (err) => {
      if (err.code === 'EADDRINUSE' && port !== 0) {
        startDistServer(0).then(resolve, reject)
      } else {
        reject(err)
      }
    })

    server.listen(port, '127.0.0.1', () => {
      const addr = server.address()
      resolve({ server, url: `http://127.0.0.1:${addr.port}` })
    })
  })
}

function resolvePythonExecutable() {
  const candidates = [
    process.env.PLAYWRIGHT_PYTHON,
    'X:\\Python\\Python314\\python.exe',
    'python',
    'python3',
  ].filter(Boolean)

  for (const bin of candidates) {
    const check = spawnSync(bin, ['-c', 'import playwright.sync_api; print("ok")'], {
      encoding: 'utf-8',
      timeout: 8000,
    })
    if (check.status === 0 && (check.stdout || '').trim() === 'ok') {
      return bin
    }
  }
  throw new Error('Python with playwright.sync_api not found (tried X:\\Python\\Python314\\python.exe, python, python3)')
}

const PYTHON_BENCHMARK_SCRIPT = String.raw`
import json
import sys
import time
from playwright.sync_api import sync_playwright

BASE_URL = sys.argv[1]

INIT_SCRIPT = r"""
(() => {
  const SVG_PHOTO = 'data:image/svg+xml;utf8,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180"><rect width="320" height="180" fill="#1e293b"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#94a3b8" font-size="16" font-family="sans-serif">Benchmark Photo</text></svg>'
  );

  const ACCOUNT_ID = 'acc_bench_1';
  const NOW_MS = 1766000000000;

  const account = {
    id: ACCOUNT_ID,
    phone: '+15550101234',
    firstName: 'Guidegram',
    lastName: 'Benchmark',
    username: 'guidegram_bench',
    status: 'connected',
    unreadTotal: 42,
    isPremium: true,
    isBot: false,
  };

  const config = {
    accounts: [account],
    ghostMode: false,
    showChatId: true,
    showMessageId: true,
    showSeconds: false,
    showSenderAvatar: true,
    notificationsEnabled: false,
    disableAnimations: false,
    language: 'en',
    closeAction: 'quit',
  };

  // Generate 2,500 synthetic dialogs (pinned, unread, muted, channel/group/user mix)
  const dialogs = new Array(2500);
  for (let i = 0; i < 2500; i++) {
    const isPinned = i < 5;
    const kind = i % 5; // 0,1: user, 2: group, 3: channel, 4: bot/user
    const isUser = kind === 0 || kind === 1 || kind === 4;
    const isBot = kind === 4;
    const isGroup = kind === 2;
    const isChannel = kind === 3;
    const isBroadcast = isChannel;
    const id = isChannel ? ('-100' + (1000000 + i)) : isGroup ? ('-' + (2000000 + i)) : String(3000000 + i);
    const unreadCount = i === 0 ? 0 : (i % 4 === 0 ? ((i % 25) + 1) : 0);
    const isMuted = isChannel || (i % 3 === 0);
    const title = isChannel
      ? ('Channel #' + i + ' Broadcast')
      : isGroup
      ? ('Engineering Group #' + i)
      : isBot
      ? ('Assistant Bot #' + i)
      : ('Contact User #' + i);

    dialogs[i] = {
      id,
      accountId: ACCOUNT_ID,
      title,
      unreadCount,
      readInboxMaxId: 1000,
      readOutboxMaxId: 1000,
      unreadMentionsCount: i % 17 === 0 ? 1 : 0,
      isMuted,
      isUser,
      isGroup,
      isChannel,
      isBroadcast,
      isBot,
      isPinned,
      isSavedMessages: false,
      isContact: isUser && !isBot && (i % 2 === 0),
      lastMessageText: 'Synthetic dialog preview #' + i + ' — fast virtualized scroll verification',
      lastMessageDate: NOW_MS - i * 45000,
      lastMessageId: 10000 - i,
      lastMessageIsOutgoing: i % 2 === 0,
      lastMessageRead: i % 3 !== 0,
      avatarInitials: title.slice(0, 2).toUpperCase(),
      username: 'peer_' + i,
    };
  }

  // Generate 1,000 synthetic rich messages (replies, reactions, day boundaries, media captions)
  const TARGET_CHAT_ID = dialogs[0].id;
  const messages = new Array(1000);
  const BASE_SEC = Math.floor(NOW_MS / 1000) - 1000 * 3600;
  for (let i = 0; i < 1000; i++) {
    const id = i + 1;
    // Day boundary roughly every 40 messages
    const dayOffset = Math.floor(i / 40) * 86400;
    const withinDay = (i % 40) * 900;
    const date = BASE_SEC + dayOffset + withinDay;
    const isOutgoing = i % 2 === 1;
    const hasReply = i > 0 && i % 5 === 0;
    const hasReactions = i % 4 === 0;
    const hasPhoto = i % 11 === 0;
    const hasDocument = !hasPhoto && i % 13 === 0;

    messages[i] = {
      id,
      chatId: TARGET_CHAT_ID,
      accountId: ACCOUNT_ID,
      senderId: isOutgoing ? ACCOUNT_ID : TARGET_CHAT_ID,
      senderName: isOutgoing ? 'Guidegram Benchmark' : 'Benchmark Peer',
      text: hasPhoto
        ? ('Media caption #' + id + ': high-resolution chart snapshot in virtualized stream')
        : hasDocument
        ? ('Document caption #' + id + ': quarterly telemetry report attached')
        : ('Message #' + id + ': testing 60fps virtualized scrolling with replies, reactions, and day boundaries.'),
      date,
      isOutgoing,
      isRead: true,
      replyToMsgId: hasReply ? id - 1 : undefined,
      replyTo: hasReply
        ? {
            replyToMsgId: id - 1,
            senderName: isOutgoing ? 'Benchmark Peer' : 'Guidegram Benchmark',
            text: 'Quoted message #' + (id - 1),
          }
        : undefined,
      reactions: hasReactions
        ? [
            { emoji: '👍', count: (i % 5) + 1, chosen: i % 8 === 0 },
            { emoji: '🔥', count: (i % 3) + 1, chosen: false },
          ]
        : undefined,
      mediaType: hasPhoto ? 'photo' : hasDocument ? 'document' : undefined,
      mediaUrl: hasPhoto ? SVG_PHOTO : undefined,
      mediaWidth: hasPhoto ? 320 : undefined,
      mediaHeight: hasPhoto ? 180 : undefined,
      mediaFileName: hasDocument ? ('report-' + id + '.pdf') : undefined,
      mediaFileSize: hasDocument ? 1024 * 128 : undefined,
    };
  }

  // Record Long Tasks (>50ms native threshold; we assert zero >100ms during scroll sweeps)
  window.__BENCH_LONGTASKS__ = [];
  if (typeof PerformanceObserver !== 'undefined') {
    try {
      const obs = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          window.__BENCH_LONGTASKS__.push({
            startTime: entry.startTime,
            duration: entry.duration,
            name: entry.name,
          });
        }
      });
      obs.observe({ entryTypes: ['longtask'] });
    } catch (_) {}
  }

  let nextCbId = 1;
  let nextEventId = 1;
  const callbacks = new Map();
  window.__BENCH_IPC_RECORDED__ = [];

  function withIpcLatency(value) {
    return new Promise((resolve) => setTimeout(() => resolve(value), 2));
  }

  function handleIpcInvoke(channel, args) {
    const firstArg = Array.isArray(args) ? args[0] : args;
    switch (channel) {
      case 'app:get-version':
        return '3.0.0-rc.4';
      case 'system:save-temp-file':
        return 'C:\\temp\\bench_temp.bin';
      case 'telegram:forward-messages':
        return true;
      case 'telegram:get-webpage':
      case 'telegram:messages:check-chat-invite':
        return null;
      case 'passcode:get-status':
        return { isPasscodeSet: false, isLocked: false };
      case 'privacy:get-content-protection-status':
        return { enabled: false, reasons: [] };
      case 'telegram:get-accounts':
        return [account];
      case 'telegram:get-config':
        return config;
      case 'telegram:get-cached-dialogs':
        return dialogs;
      case 'telegram:get-dialogs': {
        const hasOffset = firstArg && (firstArg.offsetDate || firstArg.offsetId || firstArg.offsetPeerId);
        return hasOffset ? [] : dialogs.slice(0, 80);
      }
      case 'telegram:get-messages':
        return messages;
      case 'telegram:get-cloud-folders':
        return [];
      case 'telegram:get-all-stories':
        return { peers: [] };
      case 'telegram:get-contacts':
        return [];
      case 'telegram:get-chat-details':
        return {
          id: TARGET_CHAT_ID,
          title: dialogs[0].title,
          isUser: true,
          isGroup: false,
          isChannel: false,
          availableReactions: ['👍', '❤️', '🔥', '🎉'],
          canSendMessages: true,
        };
      case 'telegram:get-scheduled-messages':
        return [];
      case 'telegram:get-forum-topics':
        return [];
      case 'telegram:get-all-drafts':
        return {};
      case 'telegram:get-draft':
        return null;
      case 'telegram:mark-as-read':
        return true;
      case 'system:log-renderer-error':
        return true;
      default:
        return null;
    }
  }

  async function mockInvoke(cmd, payload) {
    if (cmd === 'bootstrap_state') {
      return withIpcLatency({
        accounts: [account],
        config,
        activeAccountId: ACCOUNT_ID,
        cachedDialogs: dialogs,
        passcodeStatus: { isPasscodeSet: false, isLocked: false },
      });
    }
    if (cmd === 'rust_health') {
      return withIpcLatency({
        shell: 'tauri-v2',
        version: '3.0.0-rc.4',
        platform: 'windows',
        arch: 'x86_64',
        sidecar_running: false,
        native_mtproto: true,
        sqlite_wal: true,
        kv_entries: 12,
      });
    }
    if (cmd === 'window_is_maximized') {
      return withIpcLatency(false);
    }
    if (cmd === 'window_minimize' || cmd === 'window_maximize' || cmd === 'window_close') {
      return withIpcLatency(null);
    }
    if (cmd === 'plugin:event|listen') {
      return nextEventId++;
    }
    if (cmd === 'plugin:event|unlisten') {
      return null;
    }
    if (cmd === 'ipc_invoke') {
      // Enforce real Tauri JSON serialization parity (BigInt throws, ArrayBuffer must be byte array)
      const jsonSafe = JSON.parse(JSON.stringify(payload));
      window.__BENCH_IPC_RECORDED__.push({ channel: jsonSafe.channel, args: jsonSafe.args });
      const ch = jsonSafe && jsonSafe.channel;
      const args = jsonSafe && jsonSafe.args;
      return withIpcLatency(handleIpcInvoke(ch, args));
    }
    return withIpcLatency(null);
  }

  window.__TAURI_INTERNALS__ = {
    invoke: mockInvoke,
    transformCallback(cb) {
      const id = nextCbId++;
      callbacks.set(id, cb);
      return id;
    },
    unregisterCallback(id) {
      callbacks.delete(id);
    },
  };

  window.__TAURI__ = {
    core: { invoke: mockInvoke },
    event: {
      async listen(_event, _handler) {
        return () => {};
      },
    },
  };
})();
"""

SWEEP_SCRIPT = r"""
async ({ selector, itemSelector, durationMs }) => {
  const container = document.querySelector(selector);
  if (!container) {
    throw new Error('Scroll container not found: ' + selector);
  }

  const maxScroll = Math.max(0, container.scrollHeight - container.clientHeight);
  if (maxScroll <= 100) {
    throw new Error(
      'Container scroll range too small (' + maxScroll + 'px, scrollHeight=' + container.scrollHeight + ', clientHeight=' + container.clientHeight + ')'
    );
  }

  const frameDeltas = [];
  const domSamples = [];
  const sweepStartPerf = performance.now();
  const initialDomCount = container.querySelectorAll(itemSelector).length;
  domSamples.push(initialDomCount);

  await new Promise((resolve) => {
    let prevTs = performance.now();
    function step(now) {
      const dt = now - prevTs;
      prevTs = now;
      frameDeltas.push(dt);

      const elapsed = now - sweepStartPerf;
      const progress = Math.min(1, elapsed / durationMs);
      // Sweep: top (0) -> middle (0.5) -> bottom (1.0) -> top (0)
      let ratio;
      if (progress < 0.5) {
        ratio = progress * 2;
      } else {
        ratio = (1 - progress) * 2;
      }
      container.scrollTop = Math.round(maxScroll * ratio);

      const count = container.querySelectorAll(itemSelector).length;
      domSamples.push(count);

      if (progress < 1) {
        requestAnimationFrame(step);
      } else {
        resolve();
      }
    }
    requestAnimationFrame(step);
  });

  // Allow one final rAF settle
  await new Promise((r) => requestAnimationFrame(() => r()));
  const sweepEndPerf = performance.now();
  domSamples.push(container.querySelectorAll(itemSelector).length);

  const sortedDeltas = [...frameDeltas].sort((a, b) => a - b);
  const p95Idx = Math.min(sortedDeltas.length - 1, Math.floor(sortedDeltas.length * 0.95));
  const maxDelta = sortedDeltas.length ? sortedDeltas[sortedDeltas.length - 1] : 0;
  const p95Delta = sortedDeltas.length ? sortedDeltas[p95Idx] : 0;

  const longTasks = (window.__BENCH_LONGTASKS__ || []).filter(
    (t) => t.startTime >= sweepStartPerf - 5 && t.startTime <= sweepEndPerf + 5
  );
  const longTasksOver100 = longTasks.filter((t) => t.duration > 100);

  return {
    scrollHeight: container.scrollHeight,
    clientHeight: container.clientHeight,
    maxScroll,
    framesSampled: frameDeltas.length,
    minDomNodes: Math.min(...domSamples),
    maxDomNodes: Math.max(...domSamples),
    maxFrameDeltaMs: Number(maxDelta.toFixed(2)),
    p95FrameDeltaMs: Number(p95Delta.toFixed(2)),
    longTaskCount: longTasks.length,
    longTasksOver100Count: longTasksOver100.length,
    maxLongTaskMs: longTasks.length ? Number(Math.max(...longTasks.map((t) => t.duration)).toFixed(2)) : 0,
  };
}
"""

def main():
    console_errors = []
    page_errors = []

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context(viewport={"width": 1280, "height": 820})
        page = context.new_page()
        page.on("console", lambda msg: console_errors.append(msg.text) if msg.type == "error" else None)
        page.on("pageerror", lambda err: page_errors.append(str(err)))
        page.add_init_script(INIT_SCRIPT)

        t0 = time.perf_counter()
        page.goto(BASE_URL, wait_until="domcontentloaded")
        page.wait_for_selector(".chat-virtual-item", state="visible", timeout=10000)
        startup_wall_ms = (time.perf_counter() - t0) * 1000.0

        splash_visible = page.locator("text=Loading Guidegram...").count()
        assert splash_visible == 0, "Blocking splash 'Loading Guidegram...' must not be visible once ChatList mounts"

        # Wait briefly for any post-mount bootstrap microtasks to settle
        page.wait_for_timeout(150)

        # 1. ChatList 2,500 dialogs virtualization & frame pacing benchmark
        chat_list_metrics = page.evaluate(
            SWEEP_SCRIPT,
            {
                "selector": '[role="listbox"]',
                "itemSelector": ".chat-virtual-item",
                "durationMs": 1500,
            },
        )

        # 2. Click into first dialog and benchmark MessageList with 1,000 rich messages
        page.locator(".chat-virtual-item").first.click()
        page.wait_for_selector('[role="log"][aria-label="Messages stream"] [data-message-id]', state="visible", timeout=10000)
        # Allow useChatScrollPositioning initial scroll-to-bottom timers (80ms, 220ms) to finish
        page.wait_for_timeout(320)

        msg_list_metrics = page.evaluate(
            SWEEP_SCRIPT,
            {
                "selector": '[role="log"][aria-label="Messages stream"]',
                "itemSelector": "[data-message-id]",
                "durationMs": 1500,
            },
        )

        all_long_tasks = page.evaluate("window.__BENCH_LONGTASKS__ || []")

        # 3. Verify transport.ts IPC argument serialization (ArrayBuffer, TypedArray, BigInt, forwardMessages)
        transport_check = page.evaluate("""async () => {
            window.__BENCH_IPC_RECORDED__ = [];
            const rawBuf = new ArrayBuffer(8);
            new Uint8Array(rawBuf).set([10, 20, 30, 40, 50, 60, 70, 80]);
            const savedRaw = await window.guidegram.saveTempFile(rawBuf);
            const savedObj = await window.guidegram.saveTempFile({
                buffer: new Uint8Array([1, 2, 3, 4]),
                filename: 'bench.bin',
            });
            await window.guidegram.getWebPage('acc_bench_1', 'https://example.com', 0n);
            await window.guidegram.checkChatInvite('acc_bench_1', 98765432101234567n);
            await window.guidegram.forwardMessages('acc_bench_1', ['111', '222'], '333', [1, 2], {});
            return {
                savedRaw,
                savedObj,
                recorded: window.__BENCH_IPC_RECORDED__,
            };
        }""")
        browser.close()

    print(json.dumps({
        "startupMs": round(startup_wall_ms, 2),
        "chatList": chat_list_metrics,
        "messageList": msg_list_metrics,
        "transportCheck": transport_check,
        "allLongTasks": all_long_tasks,
        "consoleErrors": console_errors,
        "pageErrors": page_errors,
    }), flush=True)

    assert startup_wall_ms < 1500.0, f"Startup TTI {startup_wall_ms:.1f}ms exceeded 1,500ms budget"
    assert chat_list_metrics["scrollHeight"] >= 150000, (
        f"Expected 2,500 virtualized dialogs (~170,000px), got scrollHeight={chat_list_metrics['scrollHeight']}"
    )
    assert chat_list_metrics["maxDomNodes"] <= 45, (
        f"ChatList virtualization violated: max mounted .chat-virtual-item={chat_list_metrics['maxDomNodes']} > 45"
    )
    assert chat_list_metrics["minDomNodes"] >= 5, (
        f"ChatList rendered too few items: minDomNodes={chat_list_metrics['minDomNodes']}"
    )
    assert chat_list_metrics["p95FrameDeltaMs"] <= 60.0, (
        f"ChatList p95FrameDeltaMs {chat_list_metrics['p95FrameDeltaMs']}ms exceeded 60.0ms budget"
    )
    assert chat_list_metrics["longTasksOver100Count"] == 0, (
        f"ChatList scroll had {chat_list_metrics['longTasksOver100Count']} long tasks > 100ms (max={chat_list_metrics['maxLongTaskMs']}ms)"
    )

    assert msg_list_metrics["scrollHeight"] >= 25000, (
        f"Expected 1,000 virtualized messages (~40,000+px), got scrollHeight={msg_list_metrics['scrollHeight']}"
    )
    assert msg_list_metrics["maxDomNodes"] <= 45, (
        f"MessageList virtualization violated: max mounted [data-message-id]={msg_list_metrics['maxDomNodes']} > 45"
    )
    assert msg_list_metrics["minDomNodes"] >= 3, (
        f"MessageList rendered too few items: minDomNodes={msg_list_metrics['minDomNodes']}"
    )
    assert msg_list_metrics["p95FrameDeltaMs"] <= 60.0, (
        f"MessageList p95FrameDeltaMs {msg_list_metrics['p95FrameDeltaMs']}ms exceeded 60.0ms budget"
    )
    assert msg_list_metrics["longTasksOver100Count"] == 0, (
        f"MessageList scroll had {msg_list_metrics['longTasksOver100Count']} long tasks > 100ms (max={msg_list_metrics['maxLongTaskMs']}ms)"
    )

    recorded = transport_check["recorded"]
    assert len(recorded) == 5, f"Expected 5 IPC serialization checks, got {len(recorded)}"
    assert recorded[0]["channel"] == "system:save-temp-file" and recorded[0]["args"][0] == [10, 20, 30, 40, 50, 60, 70, 80], (
        f"ArrayBuffer saveTempFile serialization mismatch: {recorded[0]}"
    )
    assert recorded[1]["channel"] == "system:save-temp-file" and recorded[1]["args"][0]["buffer"] == [1, 2, 3, 4], (
        f"Uint8Array saveTempFile serialization mismatch: {recorded[1]}"
    )
    assert recorded[2]["channel"] == "telegram:get-webpage" and recorded[2]["args"][0]["hash"] == 0, (
        f"Safe BigInt 0n serialization mismatch: {recorded[2]}"
    )
    assert recorded[3]["channel"] == "telegram:messages:check-chat-invite" and recorded[3]["args"][0]["hash"] == "98765432101234567", (
        f"Large BigInt serialization mismatch: {recorded[3]}"
    )
    assert recorded[4]["channel"] == "telegram:forward-messages" and recorded[4]["args"][0]["toChatIds"] == ["111", "222"], (
        f"forwardMessages toChatIds serialization mismatch: {recorded[4]}"
    )
    assert len(page_errors) == 0, f"Uncaught page errors: {page_errors}"

if __name__ == "__main__":
    main()
`

console.log('🧪 Starting Automated Headless Chromium Startup & Scroll Virtualization Benchmark...')

const pythonBin = resolvePythonExecutable()
const tmpPyPath = path.join(os.tmpdir(), `guidegram_bench_${process.pid}.py`)
fs.writeFileSync(tmpPyPath, PYTHON_BENCHMARK_SCRIPT, 'utf-8')

const { server, url } = await startDistServer(4179)

function runAsyncProcess(bin, args, timeoutMs = 120000) {
  return new Promise((resolve, reject) => {
    const child = spawn(bin, args, { stdio: ['ignore', 'pipe', 'pipe'] })
    let stdout = ''
    let stderr = ''
    child.stdout.on('data', (chunk) => {
      stdout += chunk.toString()
    })
    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString()
    })
    const timer = setTimeout(() => {
      child.kill('SIGKILL')
      reject(new Error(`Benchmark process timed out after ${timeoutMs}ms\nstderr:\n${stderr}\nstdout:\n${stdout}`))
    }, timeoutMs)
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

try {
  const res = await runAsyncProcess(pythonBin, [tmpPyPath, url], 120000)

  const lines = (res.stdout || '').trim().split(/\r?\n/).filter(Boolean)
  const metrics = lines.length ? JSON.parse(lines[lines.length - 1]) : null

  if (metrics) {
    console.log(`  ⏱️  Startup TTI (2,500 cached dialogs via bootstrap_state): ${metrics.startupMs} ms (< 1,500 ms budget)`)
    console.log(
      `  📜 ChatList (2,500 dialogs): DOM=${metrics.chatList.minDomNodes}..${metrics.chatList.maxDomNodes} nodes (<= 45), scrollHeight=${metrics.chatList.scrollHeight}px, p95Frame=${metrics.chatList.p95FrameDeltaMs}ms, maxFrame=${metrics.chatList.maxFrameDeltaMs}ms, longTasks(>100ms)=${metrics.chatList.longTasksOver100Count} (maxLongTask=${metrics.chatList.maxLongTaskMs}ms)`
    )
    console.log(
      `  💬 MessageList (1,000 rich messages): DOM=${metrics.messageList.minDomNodes}..${metrics.messageList.maxDomNodes} nodes (<= 45), scrollHeight=${metrics.messageList.scrollHeight}px, p95Frame=${metrics.messageList.p95FrameDeltaMs}ms, maxFrame=${metrics.messageList.maxFrameDeltaMs}ms, longTasks(>100ms)=${metrics.messageList.longTasksOver100Count} (maxLongTask=${metrics.messageList.maxLongTaskMs}ms)`
    )
    if (metrics.allLongTasks && metrics.allLongTasks.length > 0) {
      console.log(`  🔍 Observed long tasks (${metrics.allLongTasks.length}):`, JSON.stringify(metrics.allLongTasks))
    }
  }

  if (res.status !== 0) {
    console.error('Benchmark stderr:\n', res.stderr)
    throw new Error(`Playwright benchmark exited with status ${res.status}`)
  }

  assert(metrics, 'Benchmark must output JSON metrics')
  assert(metrics.startupMs < 1500, `Startup TTI ${metrics.startupMs}ms >= 1500ms`)
  assert(metrics.chatList.maxDomNodes <= 45, `ChatList maxDomNodes ${metrics.chatList.maxDomNodes} > 45`)
  assert(metrics.chatList.p95FrameDeltaMs <= 60, `ChatList p95FrameDeltaMs ${metrics.chatList.p95FrameDeltaMs}ms > 60ms`)
  assert(metrics.chatList.longTasksOver100Count === 0, `ChatList longTasks > 100ms: ${metrics.chatList.longTasksOver100Count}`)
  assert(metrics.messageList.maxDomNodes <= 45, `MessageList maxDomNodes ${metrics.messageList.maxDomNodes} > 45`)
  assert(metrics.messageList.p95FrameDeltaMs <= 60, `MessageList p95FrameDeltaMs ${metrics.messageList.p95FrameDeltaMs}ms > 60ms`)
  assert(metrics.messageList.longTasksOver100Count === 0, `MessageList longTasks > 100ms: ${metrics.messageList.longTasksOver100Count}`)

  console.log('  ✅ [PASS] Startup TTI, 2,500-dialog / 1,000-message scroll virtualization, and IPC serialization checks passed!')
} finally {
  server.close()
  try {
    fs.unlinkSync(tmpPyPath)
  } catch (_) {}
}
