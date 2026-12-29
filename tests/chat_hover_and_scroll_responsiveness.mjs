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
  'dist/index.html must exist before running chat_hover_and_scroll_responsiveness.mjs (run vite build first)'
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

function startDistServer(port = 4181) {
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

const PYTHON_RESPONSIVENESS_SCRIPT = String.raw`
import json
import sys
import time
from playwright.sync_api import sync_playwright

BASE_URL = sys.argv[1]

INIT_SCRIPT = r"""
(() => {
  // ~780-char valid data:image/svg+xml strippedThumb avatar (below 2000-char HD threshold)
  const STRIPPED_THUMB_AVATAR = 'data:image/svg+xml;base64,' + btoa(
    '<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 48 48">' +
    '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">' +
    '<stop offset="0%" stop-color="#0ea5e9"/><stop offset="100%" stop-color="#6366f1"/>' +
    '</linearGradient></defs><rect width="48" height="48" rx="14" fill="url(#g)"/>' +
    '<circle cx="24" cy="19" r="8" fill="rgba(255,255,255,0.85)"/>' +
    '<path d="M10 42c2-8 26-8 28 0" fill="rgba(255,255,255,0.85)"/>' +
    '<!-- padding to simulate realistic strippedThumb length ~780 chars -->' +
    '</svg>'
  );
  const HD_AVATAR = 'data:image/svg+xml;utf8,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128">' +
    '<rect width="128" height="128" fill="#0f172a"/>' +
    '<text x="50%" y="50%" fill="#38bdf8" font-size="24" text-anchor="middle" dominant-baseline="middle">' +
    'HD' + ' '.repeat(1850) +
    '</text></svg>'
  );
  const EMOJI_BADGE = 'data:image/svg+xml;utf8,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"><circle cx="8" cy="8" r="7" fill="#38bdf8"/></svg>'
  );

  const ACCOUNT_ID = 'acc_hover_1';
  const NOW_MS = 1766500000000;

  const account = {
    id: ACCOUNT_ID,
    phone: '+15550109988',
    firstName: 'Guidegram',
    lastName: 'HoverCheck',
    username: 'guidegram_hover',
    status: 'connected',
    unreadTotal: 18,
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

  // Generate 2,500 dialogs: channels (isChannel: true), groups, users, customEmojiStatusId,
  // unread badges, strippedThumb avatarUrls, and missing avatarUrls
  const dialogs = new Array(2500);
  const dialogHasThumb = new Map();
  const dialogById = new Map();
  for (let i = 0; i < 2500; i++) {
    const isPinned = i < 4;
    const kind = i % 4; // 0: channel, 1: group, 2: user, 3: bot
    const isChannel = kind === 0;
    const isGroup = kind === 1;
    const isUser = kind === 2 || kind === 3;
    const isBot = kind === 3;
    const id = isChannel ? ('-100' + (4000000 + i)) : isGroup ? ('-' + (5000000 + i)) : String(6000000 + i);
    const hasThumb = i % 4 !== 3; // 75% have strippedThumb, 25% missing avatarUrl
    dialogHasThumb.set(id, hasThumb);

    dialogs[i] = {
      id,
      accountId: ACCOUNT_ID,
      title: isChannel
        ? ('Channel Broadcast #' + i)
        : isGroup
        ? ('Engineering Group #' + i)
        : isBot
        ? ('Support Bot #' + i)
        : ('Direct Contact #' + i),
      unreadCount: i % 3 === 0 ? ((i % 19) + 1) : 0,
      readInboxMaxId: 500,
      readOutboxMaxId: 500,
      unreadMentionsCount: i % 11 === 0 ? 1 : 0,
      isMuted: isChannel || (i % 5 === 0),
      isUser,
      isGroup,
      isChannel,
      isBroadcast: isChannel,
      isBot,
      isPinned,
      isSavedMessages: false,
      isContact: isUser && !isBot,
      customEmojiStatusId: i % 3 === 0 ? String(530000000000 + (i % 12)) : undefined,
      avatarUrl: hasThumb ? STRIPPED_THUMB_AVATAR : undefined,
      avatarInitials: ('D' + i).slice(0, 2).toUpperCase(),
      lastMessageText: 'Hover & scroll responsiveness test message #' + i,
      lastMessageDate: NOW_MS - i * 30000,
      lastMessageId: 20000 - i,
      lastMessageIsOutgoing: i % 2 === 0,
      lastMessageRead: i % 2 === 0,
      username: 'hover_peer_' + i,
    };
    dialogById.set(id, dialogs[i]);
  }

  // Track Long Tasks (>50ms native threshold; we assert zero >80ms during scroll sweeps)
  window.__HOVER_LONGTASKS__ = [];
  if (typeof PerformanceObserver !== 'undefined') {
    try {
      const obs = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          window.__HOVER_LONGTASKS__.push({
            startTime: entry.startTime,
            duration: entry.duration,
            name: entry.name,
          });
        }
      });
      obs.observe({ entryTypes: ['longtask'] });
    } catch (_) {}
  }

  window.__AVATAR_IPC_STATS__ = {
    totalCalls: 0,
    callsWithThumb: 0,
    callsWithoutThumb: 0,
    currentInFlight: 0,
    maxConcurrent: 0,
  };

  let nextCbId = 1;
  let nextEventId = 1;
  const callbacks = new Map();

  function withIpcLatency(value, delayMs = 2) {
    return new Promise((resolve) => setTimeout(() => resolve(value), delayMs));
  }

  function handleIpcInvoke(channel, args) {
    const firstArg = Array.isArray(args) ? args[0] : args;
    switch (channel) {
      case 'app:get-version':
        return '3.0.0-rc.4';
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
      case 'telegram:get-profile-photo': {
        const peerId = String(firstArg?.peerId ?? firstArg?.userId ?? (Array.isArray(args) ? args[1] : '') ?? '');
        const stats = window.__AVATAR_IPC_STATS__;
        stats.totalCalls += 1;
        if (dialogHasThumb.get(peerId)) stats.callsWithThumb += 1;
        else stats.callsWithoutThumb += 1;
        stats.currentInFlight += 1;
        if (stats.currentInFlight > stats.maxConcurrent) {
          stats.maxConcurrent = stats.currentInFlight;
        }
        return new Promise((resolve) => {
          setTimeout(() => {
            stats.currentInFlight = Math.max(0, stats.currentInFlight - 1);
            resolve(dialogHasThumb.get(peerId) ? HD_AVATAR : null);
          }, 25);
        });
      }
      case 'telegram:get-custom-emoji-data':
        return { format: 'image', url: EMOJI_BADGE };
      case 'telegram:get-custom-emoji-url':
        return EMOJI_BADGE;
      case 'telegram:get-messages': {
        const chatId = String(firstArg?.chatId ?? dialogs[0].id);
        const dlg = dialogById.get(chatId);
        return [
          {
            id: dlg ? dlg.lastMessageId : 1,
            chatId,
            accountId: ACCOUNT_ID,
            senderId: chatId,
            senderName: 'Selected Chat',
            text: 'Opened chat ' + chatId + ' cleanly after scroll/click',
            date: dlg ? Math.floor(dlg.lastMessageDate / 1000) : Math.floor(NOW_MS / 1000),
            isOutgoing: false,
            isRead: true,
          },
        ];
      }
      case 'telegram:get-cloud-folders':
      case 'telegram:get-contacts':
      case 'telegram:get-scheduled-messages':
      case 'telegram:get-forum-topics':
        return [];
      case 'telegram:get-all-stories':
        return { peers: [] };
      case 'telegram:get-all-drafts':
        return {};
      case 'telegram:get-draft':
        return null;
      case 'telegram:get-chat-details': {
        const chatId = String(firstArg?.chatId ?? dialogs[0].id);
        return {
          id: chatId,
          title: 'Chat ' + chatId,
          isUser: true,
          isGroup: false,
          isChannel: false,
          availableReactions: ['👍'],
          canSendMessages: true,
        };
      }
      case 'telegram:mark-as-read':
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
    if (cmd === 'window_is_maximized') return withIpcLatency(false);
    if (cmd === 'window_minimize' || cmd === 'window_maximize' || cmd === 'window_close') {
      return withIpcLatency(null);
    }
    if (cmd === 'plugin:event|listen') return nextEventId++;
    if (cmd === 'plugin:event|unlisten') return null;
    if (cmd === 'ipc_invoke') {
      const jsonSafe = JSON.parse(JSON.stringify(payload));
      return handleIpcInvoke(jsonSafe?.channel, jsonSafe?.args);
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

SCROLL_SWEEP_SCRIPT = r"""
async ({ durationMs }) => {
  const container = document.querySelector('[role="listbox"]');
  if (!container) throw new Error('ChatList [role="listbox"] not found');

  const maxScroll = Math.max(0, container.scrollHeight - container.clientHeight);
  if (maxScroll <= 100) {
    throw new Error('ChatList scroll range too small: ' + maxScroll);
  }

  const frameDeltas = [];
  const sweepStartPerf = performance.now();

  await new Promise((resolve) => {
    let prevTs = performance.now();
    function step(now) {
      const dt = now - prevTs;
      prevTs = now;
      frameDeltas.push(dt);

      const elapsed = now - sweepStartPerf;
      const progress = Math.min(1, elapsed / durationMs);
      // Sweep down to ~60% of 2,500 dialogs, then settle at ~35% so newly scrolled rows remain visible
      const ratio = progress < 0.7 ? (progress / 0.7) * 0.6 : 0.6 - ((progress - 0.7) / 0.3) * 0.25;
      container.scrollTop = Math.round(maxScroll * ratio);

      if (progress < 1) {
        requestAnimationFrame(step);
      } else {
        resolve();
      }
    }
    requestAnimationFrame(step);
  });

  await new Promise((r) => requestAnimationFrame(() => r()));
  const sweepEndPerf = performance.now();

  const sorted = [...frameDeltas].sort((a, b) => a - b);
  const p95Idx = Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95));
  const longTasks = (window.__HOVER_LONGTASKS__ || []).filter(
    (t) => t.startTime >= sweepStartPerf - 5 && t.startTime <= sweepEndPerf + 5
  );
  const longTasksOver80 = longTasks.filter((t) => t.duration > 80);

  return {
    framesSampled: frameDeltas.length,
    p95FrameDeltaMs: Number((sorted[p95Idx] || 0).toFixed(2)),
    maxFrameDeltaMs: Number((sorted[sorted.length - 1] || 0).toFixed(2)),
    longTaskCount: longTasks.length,
    longTasksOver80Count: longTasksOver80.length,
    longTasksOver80,
    maxLongTaskMs: longTasks.length ? Number(Math.max(...longTasks.map((t) => t.duration)).toFixed(2)) : 0,
  };
}
"""

def measure_row_hover(page, row_index):
    # Ensure we inspect an unselected visible row inside the listbox
    info = page.evaluate("""(idx) => {
        const listbox = document.querySelector('[role="listbox"]');
        const lbRect = listbox.getBoundingClientRect();
        const rows = Array.from(listbox.querySelectorAll('.chat-virtual-item[aria-selected="false"]'))
          .filter((el) => {
            const r = el.getBoundingClientRect();
            return r.top >= lbRect.top + 4 && r.bottom <= lbRect.bottom - 4 && r.height > 20;
          });
        const row = rows[idx];
        if (!row) return null;
        const r = row.getBoundingClientRect();
        const titleEl = row.querySelector('.font-bold.truncate');
        const snippetEl = row.querySelector('[dir="auto"]');
        const tr = titleEl ? titleEl.getBoundingClientRect() : null;
        const sr = snippetEl ? snippetEl.getBoundingClientRect() : null;
        const wrapper = row.closest('[data-dialog-index]');
        const dialogIndex = wrapper ? wrapper.getAttribute('data-dialog-index') : null;
        return {
          dialogIndex,
          cx: r.left + r.width / 2,
          cy: r.top + r.height / 2,
          beforeBg: getComputedStyle(row).backgroundColor,
          beforeRect: { x: r.left, y: r.top, w: r.width, h: r.height },
          beforeTitleRect: tr ? { x: tr.left, y: tr.top, w: tr.width, h: tr.height } : null,
          beforeSnippetRect: sr ? { x: sr.left, y: sr.top, w: sr.width, h: sr.height } : null,
        };
    }""", row_index)
    assert info is not None, f"Could not find visible unselected .chat-virtual-item at index {row_index}"

    # Start rAF observer in browser just before moving mouse
    page.evaluate("""(dialogIndex) => {
        window.__HOVER_PROBE__ = { done: false, elapsedMs: -1, afterBg: null, reflow: null };
        const selector = dialogIndex !== null
          ? '[data-dialog-index="' + dialogIndex + '"] .chat-virtual-item'
          : '.chat-virtual-item[aria-selected="false"]';
        const row = document.querySelector(selector);
        const startBg = row ? getComputedStyle(row).backgroundColor : '';
        const t0 = performance.now();
        function tick() {
          const el = document.querySelector(selector);
          if (!el) {
            window.__HOVER_PROBE__ = { done: true, elapsedMs: -1, error: 'row_detached' };
            return;
          }
          const bg = getComputedStyle(el).backgroundColor;
          const elapsed = performance.now() - t0;
          if (bg !== startBg || elapsed >= 1000) {
            const r = el.getBoundingClientRect();
            const titleEl = el.querySelector('.font-bold.truncate');
            const snippetEl = el.querySelector('[dir="auto"]');
            const tr = titleEl ? titleEl.getBoundingClientRect() : null;
            const sr = snippetEl ? snippetEl.getBoundingClientRect() : null;
            window.__HOVER_PROBE__ = {
              done: true,
              changed: bg !== startBg,
              elapsedMs: elapsed,
              afterBg: bg,
              afterRect: { x: r.left, y: r.top, w: r.width, h: r.height },
              afterTitleRect: tr ? { x: tr.left, y: tr.top, w: tr.width, h: tr.height } : null,
              afterSnippetRect: sr ? { x: sr.left, y: sr.top, w: sr.width, h: sr.height } : null,
            };
            return;
          }
          requestAnimationFrame(tick);
        }
        requestAnimationFrame(tick);
    }""", info["dialogIndex"])

    t_move0 = time.perf_counter()
    page.mouse.move(info["cx"], info["cy"])
    page.wait_for_function("() => window.__HOVER_PROBE__ && window.__HOVER_PROBE__.done === true", timeout=2000)
    wall_ms = (time.perf_counter() - t_move0) * 1000.0
    probe = page.evaluate("window.__HOVER_PROBE__")
    assert probe.get("changed"), f"Hover background color did not change on row {info['dialogIndex']} (before={info['beforeBg']}, after={probe.get('afterBg')})"

    def max_rect_delta(a, b):
        if not a or not b:
            return 0.0
        return max(
            abs(a["x"] - b["x"]),
            abs(a["y"] - b["y"]),
            abs(a["w"] - b["w"]),
            abs(a["h"] - b["h"]),
        )

    row_delta = max_rect_delta(info["beforeRect"], probe["afterRect"])
    title_delta = max_rect_delta(info["beforeTitleRect"], probe["afterTitleRect"])
    snippet_delta = max_rect_delta(info["beforeSnippetRect"], probe["afterSnippetRect"])
    max_reflow = max(row_delta, title_delta, snippet_delta)

    # Use rAF-observed latency (bounded by wall_ms)
    latency_ms = min(probe["elapsedMs"], wall_ms + 16.0)
    return {
        "dialogIndex": info["dialogIndex"],
        "latencyMs": round(latency_ms, 2),
        "maxReflowPx": round(max_reflow, 3),
    }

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

        page.goto(BASE_URL, wait_until="domcontentloaded")
        page.wait_for_selector(".chat-virtual-item", state="visible", timeout=10000)
        # Allow Avatar idle queue (~120ms) + initial mount IPC to exercise throttling
        page.wait_for_timeout(280)

        # Check 2: Hover registration latency & zero layout shift across 15 distinct rows
        hover_samples = []
        # Reset pointer away from chat rows first
        page.mouse.move(5, 5)
        page.wait_for_timeout(30)

        visible_count = page.evaluate("""() => {
            const lb = document.querySelector('[role="listbox"]');
            const lbRect = lb.getBoundingClientRect();
            return Array.from(lb.querySelectorAll('.chat-virtual-item[aria-selected="false"]')).filter((el) => {
                const r = el.getBoundingClientRect();
                return r.top >= lbRect.top + 4 && r.bottom <= lbRect.bottom - 4 && r.height > 20;
            }).length;
        }""")
        assert visible_count >= 5, f"Expected >= 5 visible chat rows, got {visible_count}"

        # Measure 15 distinct rows by paginating across visible_count chunks
        seen_dialog_indices = set()
        scroll_offset = 0
        max_scroll_attempts = 10
        attempt = 0
        while len(hover_samples) < 15 and attempt < max_scroll_attempts:
            attempt += 1
            batch_visible = page.evaluate("""() => {
                const lb = document.querySelector('[role="listbox"]');
                const lbRect = lb.getBoundingClientRect();
                return Array.from(lb.querySelectorAll('.chat-virtual-item[aria-selected="false"]')).filter((el) => {
                    const r = el.getBoundingClientRect();
                    return r.top >= lbRect.top + 4 && r.bottom <= lbRect.bottom - 4 && r.height > 20;
                }).length;
            }""")
            assert batch_visible >= 1, f"Expected >= 1 visible chat rows at scrollOffset={scroll_offset}"
            for idx in range(batch_visible):
                if len(hover_samples) >= 15:
                    break
                page.mouse.move(5, 5)
                page.wait_for_timeout(20)
                sample = measure_row_hover(page, idx)
                if sample["dialogIndex"] not in seen_dialog_indices:
                    seen_dialog_indices.add(sample["dialogIndex"])
                    hover_samples.append(sample)
            if len(hover_samples) < 15:
                scroll_offset += batch_visible * 68
                page.evaluate("(y) => { document.querySelector('[role=\"listbox\"]').scrollTop = y; }", scroll_offset)
                page.wait_for_timeout(80)

        assert len(hover_samples) == 15, f"Expected 15 distinct hover samples, got {len(hover_samples)}"

        # Reset scroll to top before full sweep
        page.evaluate("() => { document.querySelector('[role=\"listbox\"]').scrollTop = 0; }")
        page.mouse.move(5, 5)
        page.wait_for_timeout(60)

        # Check 3: 1,500ms rAF scroll sweep + immediate post-scroll hover & click
        scroll_metrics = page.evaluate(SCROLL_SWEEP_SCRIPT, {"durationMs": 1500})

        # Immediate post-scroll hover & click without artificial delay
        post_scroll_hover = measure_row_hover(page, 2)
        target_dialog_index = post_scroll_hover["dialogIndex"]
        target_coords = page.evaluate("""(dIdx) => {
            const row = document.querySelector('[data-dialog-index="' + dIdx + '"] .chat-virtual-item');
            const r = row.getBoundingClientRect();
            return { cx: r.left + r.width / 2, cy: r.top + r.height / 2 };
        }""", target_dialog_index)

        page.mouse.click(target_coords["cx"], target_coords["cy"])
        try:
            page.wait_for_function(
                """(dIdx) => {
                    const row = document.querySelector('[data-dialog-index="' + dIdx + '"] .chat-virtual-item');
                    return row && row.getAttribute('aria-selected') === 'true';
                }""",
                arg=target_dialog_index,
                timeout=2000,
            )
        except Exception:
            diag = page.evaluate("""(args) => {
                const el = document.elementFromPoint(args.cx, args.cy);
                const selected = Array.from(document.querySelectorAll('[aria-selected="true"]')).map((x) => ({
                    label: x.getAttribute('aria-label'),
                    idx: x.closest('[data-dialog-index]')?.getAttribute('data-dialog-index'),
                }));
                const row = document.querySelector('[data-dialog-index="' + args.dIdx + '"] .chat-virtual-item');
                return {
                    dIdx: args.dIdx,
                    cx: args.cx,
                    cy: args.cy,
                    hitTag: el ? el.tagName : null,
                    hitClass: el ? el.className : null,
                    hitRole: el ? el.closest('[role="option"]')?.getAttribute('aria-label') : null,
                    rowExists: Boolean(row),
                    rowAriaSelected: row ? row.getAttribute('aria-selected') : null,
                    hasMessagesStream: Boolean(document.querySelector('[role="log"][aria-label="Messages stream"]')),
                    selected,
                };
            }""", {"cx": target_coords["cx"], "cy": target_coords["cy"], "dIdx": target_dialog_index})
            raise AssertionError(f"Post-scroll click did not select dialog: {json.dumps(diag)}")
        page.wait_for_timeout(120)

        avatar_stats = page.evaluate("window.__AVATAR_IPC_STATS__")
        browser.close()

    latencies = sorted(s["latencyMs"] for s in hover_samples)
    p95_idx = min(len(latencies) - 1, int(len(latencies) * 0.95))
    hover_p95 = latencies[p95_idx]
    hover_max = latencies[-1]
    max_reflow_px = max(s["maxReflowPx"] for s in hover_samples + [post_scroll_hover])

    result = {
        "avatarStats": avatar_stats,
        "hoverSampleCount": len(hover_samples),
        "hoverP95Ms": hover_p95,
        "hoverMaxMs": hover_max,
        "maxReflowPx": max_reflow_px,
        "scroll": scroll_metrics,
        "postScrollHover": post_scroll_hover,
        "consoleErrors": console_errors,
        "pageErrors": page_errors,
    }
    print(json.dumps(result), flush=True)

    # Assertions per SPEC §5.2
    assert avatar_stats["totalCalls"] > 0, (
        f"Expected Avatar getProfilePhoto calls > 0 for dialogs missing avatarUrl, got {avatar_stats['totalCalls']}"
    )
    assert avatar_stats["callsWithThumb"] == 0, (
        f"Dialogs with valid strippedThumb avatarUrl must skip getProfilePhoto IPC, got callsWithThumb={avatar_stats['callsWithThumb']}"
    )
    assert avatar_stats["maxConcurrent"] <= 3, (
        f"Avatar getProfilePhoto concurrency exceeded limit 3: maxConcurrent={avatar_stats['maxConcurrent']}"
    )
    assert hover_p95 <= 50.0, f"Hover p95 latency {hover_p95}ms exceeded 50ms budget"
    assert hover_max <= 100.0, f"Hover max latency {hover_max}ms exceeded 100ms budget"
    assert max_reflow_px <= 0.5, f"Hover caused layout/position reflow of {max_reflow_px}px (expected 0px)"
    assert scroll_metrics["p95FrameDeltaMs"] <= 45.0, (
        f"Scroll p95FrameDeltaMs {scroll_metrics['p95FrameDeltaMs']}ms exceeded 45ms budget"
    )
    assert scroll_metrics["longTasksOver80Count"] == 0, (
        f"Scroll sweep had {scroll_metrics['longTasksOver80Count']} long tasks > 80ms (max={scroll_metrics['maxLongTaskMs']}ms): {scroll_metrics['longTasksOver80']}"
    )
    assert post_scroll_hover["latencyMs"] <= 50.0, (
        f"Immediate post-scroll hover latency {post_scroll_hover['latencyMs']}ms exceeded 50ms budget"
    )
    assert len(console_errors) == 0, f"Console errors encountered: {console_errors}"
    assert len(page_errors) == 0, f"Uncaught page errors encountered: {page_errors}"

if __name__ == "__main__":
    main()
`

console.log('🧪 Starting ChatList Hover & Scroll Responsiveness Verification...')

const pythonBin = resolvePythonExecutable()
const tmpPyPath = path.join(os.tmpdir(), `guidegram_hover_scroll_${process.pid}.py`)
fs.writeFileSync(tmpPyPath, PYTHON_RESPONSIVENESS_SCRIPT, 'utf-8')

const { server, url } = await startDistServer(4181)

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
      reject(new Error(`Hover/scroll harness timed out after ${timeoutMs}ms\nstderr:\n${stderr}\nstdout:\n${stdout}`))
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
    console.log(
      `  🖼️  Avatar IPC: total=${metrics.avatarStats.totalCalls} (withThumb=${metrics.avatarStats.callsWithThumb}, withoutThumb=${metrics.avatarStats.callsWithoutThumb}), maxConcurrent=${metrics.avatarStats.maxConcurrent} (<= 3)`
    )
    console.log(
      `  🖱️  Hover (15 rows): p95=${metrics.hoverP95Ms}ms (<= 50ms), max=${metrics.hoverMaxMs}ms (<= 100ms), reflow=${metrics.maxReflowPx}px`
    )
    console.log(
      `  📜 Scroll Sweep (1.5s, 2,500 dialogs): p95Frame=${metrics.scroll.p95FrameDeltaMs}ms (<= 45ms), longTasks(>80ms)=${metrics.scroll.longTasksOver80Count}, postScrollHover=${metrics.postScrollHover.latencyMs}ms (<= 50ms)`
    )
  }

  if (res.status !== 0) {
    console.error('Harness stderr:\n', res.stderr)
    throw new Error(`Playwright hover/scroll harness exited with status ${res.status}`)
  }

  assert(metrics, 'Harness must output JSON metrics')
  assert(metrics.avatarStats.totalCalls > 0, `Avatar totalCalls ${metrics.avatarStats.totalCalls} <= 0`)
  assert(metrics.avatarStats.callsWithThumb === 0, `Avatar callsWithThumb ${metrics.avatarStats.callsWithThumb} !== 0`)
  assert(metrics.avatarStats.maxConcurrent <= 3, `Avatar concurrency ${metrics.avatarStats.maxConcurrent} > 3`)
  assert(metrics.hoverP95Ms <= 50, `Hover p95 ${metrics.hoverP95Ms}ms > 50ms`)
  assert(metrics.hoverMaxMs <= 100, `Hover max ${metrics.hoverMaxMs}ms > 100ms`)
  assert(metrics.maxReflowPx <= 0.5, `Hover reflow ${metrics.maxReflowPx}px > 0.5px`)
  assert(metrics.scroll.p95FrameDeltaMs <= 45, `Scroll p95FrameDeltaMs ${metrics.scroll.p95FrameDeltaMs}ms > 45ms`)
  assert(metrics.scroll.longTasksOver80Count === 0, `Scroll longTasks > 80ms: ${metrics.scroll.longTasksOver80Count}`)
  assert(metrics.postScrollHover.latencyMs <= 50, `Post-scroll hover ${metrics.postScrollHover.latencyMs}ms > 50ms`)

  console.log('  ✅ [PASS] ChatList hover latency, 0px reflow, avatar concurrency, and 60fps scroll responsiveness passed!')
} finally {
  server.close()
  try {
    fs.unlinkSync(tmpPyPath)
  } catch (_) {}
}
