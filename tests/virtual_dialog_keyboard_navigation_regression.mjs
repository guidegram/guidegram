import { strict as assert } from 'node:assert'
import { spawn, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const rootDir = path.resolve(__dirname, '..')
const distDir = path.join(rootDir, 'dist')

assert(
  fs.existsSync(path.join(distDir, 'index.html')),
  'dist/index.html must exist before running virtual_dialog_keyboard_navigation_regression.mjs (run vite build first)'
)

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.wasm': 'application/wasm',
}

function startDistServer(port = 0) {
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
    server.on('error', reject)
    server.listen(port, '127.0.0.1', () => {
      const addr = server.address()
      resolve({ server, url: `http://127.0.0.1:${addr.port}` })
    })
  })
}

function resolvePythonExecutable() {
  for (const bin of [process.env.PLAYWRIGHT_PYTHON, 'X:\\Python\\Python314\\python.exe', 'python', 'python3'].filter(Boolean)) {
    const check = spawnSync(bin, ['-c', 'import playwright.sync_api; print("ok")'], {
      encoding: 'utf-8',
      timeout: 8000,
    })
    if (check.status === 0 && (check.stdout || '').trim() === 'ok') return bin
  }
  throw new Error('Python with playwright.sync_api not found')
}

const PYTHON_REGRESSION_SCRIPT = String.raw`
import json
import sys
from playwright.sync_api import sync_playwright

BASE_URL = sys.argv[1]

INIT_SCRIPT = r"""
(() => {
  const ACCOUNT_ID = 'acc_kb_1';
  const NOW_MS = 1766500000000;
  const account = {
    id: ACCOUNT_ID,
    phone: '+15550101234',
    firstName: 'KB',
    lastName: 'Tester',
    username: 'kb_tester',
    status: 'connected',
    unreadTotal: 0,
    isPremium: false,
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
  const dialogs = [];
  const dialogById = new Map();
  for (let i = 0; i < 60; i++) {
    const id = String(100000 + i);
    const d = {
      id,
      accountId: ACCOUNT_ID,
      title: 'Dialog-' + String(i).padStart(2, '0'),
      unreadCount: 0,
      readInboxMaxId: 10,
      readOutboxMaxId: 10,
      isMuted: false,
      isUser: true,
      isGroup: false,
      isChannel: false,
      isBot: false,
      isPinned: false,
      isSavedMessages: false,
      isContact: true,
      lastMessageText: 'Hello #' + i,
      lastMessageDate: NOW_MS - i * 10000,
      lastMessageId: 1000 - i,
      lastMessageIsOutgoing: false,
      lastMessageRead: true,
    };
    dialogs.push(d);
    dialogById.set(id, d);
  }

  function handleIpcInvoke(channel, args) {
    const firstArg = Array.isArray(args) ? args[0] : args;
    switch (channel) {
      case 'app:get-version': return '3.0.0-rc.4';
      case 'passcode:get-status': return { isPasscodeSet: false, isLocked: false };
      case 'privacy:get-content-protection-status': return { enabled: false, reasons: [] };
      case 'telegram:get-accounts': return [account];
      case 'telegram:get-config': return config;
      case 'telegram:get-cached-dialogs': return dialogs;
      case 'telegram:get-dialogs': return [];
      case 'telegram:get-messages': {
        const chatId = String(firstArg?.chatId ?? dialogs[0].id);
        const dlg = dialogById.get(chatId);
        return [{
          id: dlg ? dlg.lastMessageId : 1,
          chatId,
          accountId: ACCOUNT_ID,
          senderId: chatId,
          senderName: dlg ? dlg.title : 'Peer',
          text: 'Opened ' + chatId,
          date: dlg ? Math.floor(dlg.lastMessageDate / 1000) : Math.floor(NOW_MS / 1000),
          isOutgoing: false,
          isRead: true,
        }];
      }
      case 'telegram:get-chat-details': {
        const chatId = String(firstArg?.chatId ?? dialogs[0].id);
        return { id: chatId, title: 'Dialog', isUser: true, availableReactions: [], canSendMessages: true };
      }
      case 'telegram:get-cloud-folders':
      case 'telegram:get-contacts':
      case 'telegram:get-scheduled-messages':
      case 'telegram:get-forum-topics':
        return [];
      case 'telegram:get-all-stories': return { peers: [] };
      case 'telegram:get-all-drafts': return {};
      case 'telegram:get-draft': return null;
      default: return null;
    }
  }

  async function mockInvoke(cmd, payload) {
    if (cmd === 'bootstrap_state') {
      return { accounts: [account], config, activeAccountId: ACCOUNT_ID, cachedDialogs: dialogs, passcodeStatus: { isPasscodeSet: false, isLocked: false } };
    }
    if (cmd === 'ipc_invoke') {
      return handleIpcInvoke(payload?.channel, payload?.args);
    }
    return null;
  }

  window.__TAURI__ = {
    core: { invoke: mockInvoke },
    event: { async listen() { return () => {}; } },
  };
})();
"""

def main():
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context(viewport={"width": 1280, "height": 820})
        page = context.new_page()
        page.add_init_script(INIT_SCRIPT)
        page.goto(BASE_URL, wait_until="domcontentloaded")
        page.wait_for_selector(".chat-virtual-item", state="visible", timeout=10000)

        # Focus first dialog row in VirtualDialogList and start keyboard navigation
        first_row = page.locator('[data-dialog-index="0"] .chat-virtual-item')
        first_row.focus()
        page.wait_for_timeout(50)

        # ArrowDown -> selects index 0 (when none selected) or index 1, then wait > 60ms (composer focus timer window)
        page.keyboard.press("ArrowDown")
        page.wait_for_timeout(150)
        step1 = page.evaluate("""() => ({
            selectedIdx: document.querySelector('.chat-virtual-item[aria-selected="true"]')?.closest('[data-dialog-index]')?.getAttribute('data-dialog-index'),
            activeTag: document.activeElement?.tagName,
            inListbox: Boolean(document.activeElement?.closest?.('[role="listbox"]')),
        })""")

        # Consecutive ArrowDown must continue advancing inside VirtualDialogList without focus being stolen to <textarea>
        page.keyboard.press("ArrowDown")
        page.wait_for_timeout(150)
        step2 = page.evaluate("""() => ({
            selectedIdx: document.querySelector('.chat-virtual-item[aria-selected="true"]')?.closest('[data-dialog-index]')?.getAttribute('data-dialog-index'),
            activeTag: document.activeElement?.tagName,
            inListbox: Boolean(document.activeElement?.closest?.('[role="listbox"]')),
        })""")

        # ArrowUp must return to previous dialog
        page.keyboard.press("ArrowUp")
        page.wait_for_timeout(150)
        step3 = page.evaluate("""() => ({
            selectedIdx: document.querySelector('.chat-virtual-item[aria-selected="true"]')?.closest('[data-dialog-index]')?.getAttribute('data-dialog-index'),
            activeTag: document.activeElement?.tagName,
            inListbox: Boolean(document.activeElement?.closest?.('[role="listbox"]')),
        })""")

        # End must jump to index 59, Home must jump back to index 0
        page.keyboard.press("End")
        page.wait_for_timeout(150)
        step_end = page.evaluate("""() => document.querySelector('.chat-virtual-item[aria-selected="true"]')?.closest('[data-dialog-index]')?.getAttribute('data-dialog-index')""")

        page.keyboard.press("Home")
        page.wait_for_timeout(150)
        step_home = page.evaluate("""() => document.querySelector('.chat-virtual-item[aria-selected="true"]')?.closest('[data-dialog-index]')?.getAttribute('data-dialog-index')""")

        browser.close()

    print(json.dumps({"step1": step1, "step2": step2, "step3": step3, "end": step_end, "home": step_home}))
    assert step1["selectedIdx"] == "0", f"Expected first ArrowDown to select index 0, got {step1}"
    assert step1["inListbox"], f"Focus escaped VirtualDialogList after first ArrowDown: {step1}"
    assert step2["selectedIdx"] == "1", f"Expected consecutive ArrowDown to advance to index 1, got {step2}"
    assert step3["selectedIdx"] == "0", f"Expected ArrowUp to return to index 0, got {step3}"
    assert step_end == "59", f"Expected End to select index 59, got {step_end}"
    assert step_home == "0", f"Expected Home to select index 0, got {step_home}"

if __name__ == "__main__":
    main()
`

console.log('🧪 Starting VirtualDialogList Continuous Keyboard Navigation Regression Test...')
const pythonBin = resolvePythonExecutable()
const tmpPyPath = path.join(os.tmpdir(), `guidegram_kb_reg_${process.pid}.py`)
fs.writeFileSync(tmpPyPath, PYTHON_REGRESSION_SCRIPT, 'utf-8')
const { server, url } = await startDistServer(0)

try {
  const res = await new Promise((resolve, reject) => {
    const child = spawn(pythonBin, [tmpPyPath, url], { stdio: ['ignore', 'pipe', 'pipe'] })
    let stdout = ''
    let stderr = ''
    child.stdout.on('data', (c) => { stdout += c.toString() })
    child.stderr.on('data', (c) => { stderr += c.toString() })
    child.on('close', (status) => resolve({ status, stdout, stderr }))
    child.on('error', reject)
  })
  if (res.stdout) console.log(res.stdout.trim())
  if (res.status !== 0) {
    console.error(res.stderr)
    process.exitCode = 1
  } else {
    console.log('  ✅ [PASS] VirtualDialogList continuous keyboard navigation (ArrowDown/ArrowUp/End/Home) passed!')
  }
} finally {
  server.close()
  try { fs.unlinkSync(tmpPyPath) } catch {}
}
