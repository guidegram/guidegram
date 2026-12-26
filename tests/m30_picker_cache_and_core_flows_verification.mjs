import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import zlib from 'node:zlib'
import { fileURLToPath } from 'node:url'
import { MediaCacheManager } from '../electron/mediaCacheManager.ts'
import {
  detectStickerMediaFromBuffer,
  isValidLottieJson,
  recordStickerDocMeta,
  stickersEditSendManagerPart2Methods,
  validateCachedStickerFile,
} from '../electron/telegram/managers/stickersEditSendManagerPart2.ts'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const rootDir = path.resolve(__dirname, '..')

const read = (relPath) => fs.readFileSync(path.join(rootDir, relPath), 'utf8')
const hasAll = (src, needles, label) => {
  for (const needle of needles) {
    assert.ok(src.includes(needle), `${label}: missing "${needle}"`)
  }
}

console.log('====================================================')
console.log('Running Milestone 30: Picker Cache, Corrupt Media Recovery & Core Flows Verification')
console.log('====================================================\n')

// =========================================================================
// SUITE 1 (Runtime): Corrupt/Poisoned Sticker & Media Cache Recovery
// =========================================================================
console.log('[SUITE 1] Runtime: Sticker/Lottie Validation, Poisoned Cache Cleanup & Media Quota')

assert.equal(isValidLottieJson({ layers: [{ ty: 0 }] }), true, 'valid Lottie JSON accepted')
assert.equal(isValidLottieJson({ layers: [] }), false, 'empty layers Lottie JSON rejected')
assert.equal(isValidLottieJson(null), false, 'null Lottie JSON rejected')

const validLottieStr = JSON.stringify({ v: '5.7.0', layers: [{ ty: 0, nm: 'test' }] })
const validTgsBuf = zlib.gzipSync(Buffer.from(validLottieStr, 'utf8'))
const validWebpBuf = Buffer.concat([Buffer.from('RIFF\x20\x00\x00\x00WEBP', 'binary'), Buffer.alloc(16, 0x11)])
const validMp4Buf = Buffer.concat([Buffer.from('\x00\x00\x00\x18ftypmp42', 'binary'), Buffer.alloc(16, 0x22)])
const validGifBuf = Buffer.concat([Buffer.from('GIF89a', 'ascii'), Buffer.alloc(16, 0x33)])
const validPngBuf = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(16)])
const validJpgBuf = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(16)])
const validWebmBuf = Buffer.concat([Buffer.from([0x1a, 0x45, 0xdf, 0xa3]), Buffer.alloc(16)])

const magicCases = [
  ['.tgs', validTgsBuf, 'lottie', '.json'],
  ['.webp', validWebpBuf, 'image', '.webp'],
  ['.mp4', validMp4Buf, 'video', '.mp4'],
  ['.gif', validGifBuf, 'image', '.gif'],
  ['.png', validPngBuf, 'image', '.png'],
  ['.jpg', validJpgBuf, 'image', '.jpg'],
  ['.webm', validWebmBuf, 'video', '.webm'],
]
for (const [label, buf, expectedKind, expectedExt] of magicCases) {
  const detected = detectStickerMediaFromBuffer(buf)
  assert.ok(detected, `detectStickerMediaFromBuffer detects ${label}`)
  assert.equal(detected.kind, expectedKind, `${label} kind`)
  assert.equal(detected.ext, expectedExt, `${label} ext`)
}

for (const badBuf of [
  Buffer.alloc(0),
  Buffer.from('<html>502 Bad Gateway</html>', 'utf8'),
  zlib.gzipSync(Buffer.from('{"layers":[]}', 'utf8')),
  Buffer.from([0x1f, 0x8b, 0x08, 0x00, 0xff, 0xff]),
]) {
  assert.equal(detectStickerMediaFromBuffer(badBuf), null, 'corrupt/poisoned buffer rejected')
}

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'guidegram_m30_'))
try {
  // 1A: Poisoned files on disk must be unlinked by validateCachedStickerFile
  const poisonedWebp = path.join(tmpDir, 'sticker_poison.webp')
  fs.writeFileSync(poisonedWebp, '<html>corrupt webp</html>', 'utf8')
  assert.equal(validateCachedStickerFile(poisonedWebp, '.webp').valid, false)
  assert.equal(fs.existsSync(poisonedWebp), false, 'poisoned .webp must be unlinked')

  const gzippedDisguisedAsWebp = path.join(tmpDir, 'sticker_disguised.webp')
  fs.writeFileSync(gzippedDisguisedAsWebp, validTgsBuf)
  assert.equal(validateCachedStickerFile(gzippedDisguisedAsWebp, '.webp').valid, false)
  assert.equal(fs.existsSync(gzippedDisguisedAsWebp), false, 'mismatched .tgs in .webp must be unlinked')

  const poisonedJson = path.join(tmpDir, 'sticker_bad.json')
  fs.writeFileSync(poisonedJson, '{"layers":[]}', 'utf8')
  assert.equal(validateCachedStickerFile(poisonedJson, '.json').valid, false)
  assert.equal(fs.existsSync(poisonedJson), false, 'empty-layers .json must be unlinked')

  const emptyFile = path.join(tmpDir, 'sticker_empty.tgs')
  fs.writeFileSync(emptyFile, Buffer.alloc(0))
  assert.equal(validateCachedStickerFile(emptyFile, '.tgs').valid, false)
  assert.equal(fs.existsSync(emptyFile), false, 'zero-byte .tgs must be unlinked')

  // 1B: Valid cached files pass validation and stay on disk
  const goodTgs = path.join(tmpDir, 'sticker_good.tgs')
  fs.writeFileSync(goodTgs, validTgsBuf)
  const tgsRes = validateCachedStickerFile(goodTgs, '.tgs')
  assert.equal(tgsRes.valid, true)
  assert.equal(tgsRes.format, 'lottie')
  assert.ok(fs.existsSync(goodTgs), 'valid .tgs preserved')

  const goodMp4 = path.join(tmpDir, 'sticker_good.mp4')
  fs.writeFileSync(goodMp4, validMp4Buf)
  const mp4Res = validateCachedStickerFile(goodMp4, '.mp4')
  assert.equal(mp4Res.valid, true)
  assert.equal(mp4Res.format, 'video')

  // 1C: processDownloadedSticker must never poison .webp on corrupt .bin
  const mockCtx = {
    mediaDir: tmpDir,
    stickerDocMetaCache: new Map(),
    trimMapToLimit: (map, _max, keep) => {
      while (map.size > keep) {
        const k = map.keys().next().value
        if (k === undefined) break
        map.delete(k)
      }
    },
  }
  const corruptBin = path.join(tmpDir, 'sticker_9001.bin')
  fs.writeFileSync(corruptBin, Buffer.from([0x1f, 0x8b, 0x08, 0xde, 0xad, 0xbe, 0xef]))
  const corruptProcessed = stickersEditSendManagerPart2Methods.processDownloadedSticker.call(mockCtx, '9001', corruptBin)
  assert.equal(corruptProcessed, null, 'corrupt .bin returns null')
  assert.equal(fs.existsSync(corruptBin), false, 'corrupt .bin unlinked')
  assert.equal(
    fs.existsSync(path.join(tmpDir, 'sticker_9001.webp')),
    false,
    'corrupt .bin must NOT fall through into poisoned .webp'
  )

  const tgsBin = path.join(tmpDir, 'sticker_9002.bin')
  fs.writeFileSync(tgsBin, validTgsBuf)
  const tgsProcessed = stickersEditSendManagerPart2Methods.processDownloadedSticker.call(mockCtx, '9002', tgsBin)
  assert.equal(tgsProcessed?.format, 'lottie')
  assert.ok(fs.existsSync(path.join(tmpDir, 'sticker_9002.json')), 'valid .tgs writes .json cache')
  assert.equal(fs.existsSync(tgsBin), false, 'raw .bin removed after .json write')

  const mp4Bin = path.join(tmpDir, 'sticker_9003.bin')
  fs.writeFileSync(mp4Bin, validMp4Buf)
  const mp4Processed = stickersEditSendManagerPart2Methods.processDownloadedSticker.call(mockCtx, '9003', mp4Bin)
  assert.equal(mp4Processed?.format, 'video')
  assert.ok(mp4Processed?.url?.endsWith('/sticker_9003.mp4'), 'valid .mp4 returns guidegram-media:// .mp4 URL')

  // 1D: recordStickerDocMeta retains dcId & set metadata across partial updates
  recordStickerDocMeta(mockCtx, 'acc1', { id: '555', dcId: 4, mimeType: 'application/x-tgsticker', accessHash: '777' }, '10', '20')
  recordStickerDocMeta(mockCtx, 'acc1', { id: '555' })
  const savedMeta = mockCtx.stickerDocMetaCache.get('acc1_555')
  assert.equal(savedMeta?.dcId, 4, 'recordStickerDocMeta preserves dcId')
  assert.equal(savedMeta?.setId, '10', 'recordStickerDocMeta preserves setId')

  // 1E: MediaCacheManager.enforceQuota on media_cache directory
  const mediaCacheDir = path.join(tmpDir, 'media_cache')
  fs.mkdirSync(mediaCacheDir, { recursive: true })
  const oldFile = path.join(mediaCacheDir, 'old.webp')
  const newFile = path.join(mediaCacheDir, 'new.webp')
  fs.writeFileSync(oldFile, Buffer.alloc(1200, 0xaa))
  fs.writeFileSync(newFile, Buffer.alloc(1200, 0xbb))
  const nowSec = Date.now() / 1000
  fs.utimesSync(oldFile, nowSec - 600, nowSec - 600)
  fs.utimesSync(newFile, nowSec - 10, nowSec - 10)
  const quotaRes = MediaCacheManager.enforceQuota(mediaCacheDir, 1500)
  assert.equal(quotaRes.evictedFiles, 1, 'media_cache oldest file evicted under quota')
  assert.equal(fs.existsSync(oldFile), false)
  assert.equal(fs.existsSync(newFile), true)
} finally {
  try {
    fs.rmSync(tmpDir, { recursive: true, force: true })
  } catch {}
}
console.log('  [PASS] Suite 1 runtime checks passed')

// =========================================================================
// SUITE 2 (R1): telegram-mtproto-api Skill & Coverage Integrity
// =========================================================================
console.log('[SUITE 2] R1: telegram-mtproto-api Skill & analyze_coverage.py Integrity')
const skillDir = path.join(os.homedir(), '.gemini', 'config', 'skills', 'telegram-mtproto-api')
if (fs.existsSync(skillDir)) {
  const skillMd = fs.readFileSync(path.join(skillDir, 'SKILL.md'), 'utf8')
  hasAll(
    skillMd,
    ['@mtcute/core', '@mtcute/node', '29 namespaces', '913 functions', '1,792 constructors', 'dcId', 'telegram_discover_methods'],
    'SKILL.md'
  )
  assert.ok(!skillMd.includes('Api.messages.GetCustomEmojiDocuments'), 'SKILL.md removed GramJS examples')

  const nsJson = JSON.parse(fs.readFileSync(path.join(skillDir, 'references', 'mtproto_namespaces.json'), 'utf8'))
  assert.equal(nsJson.total_namespaces, 29, 'mtproto_namespaces.json total_namespaces === 29')
  assert.equal(nsJson.total_functions, 913, 'mtproto_namespaces.json total_functions === 913')
  assert.equal(nsJson.total_constructors, 1792, 'mtproto_namespaces.json total_constructors === 1792')
  assert.equal(Object.keys(nsJson.namespaces || {}).length, 29, 'mtproto_namespaces.json has 29 namespace keys')

  const covRun = spawnSync('python', [path.join(skillDir, 'scripts', 'analyze_coverage.py'), '--workspace', rootDir, '--json'], {
    encoding: 'utf8',
    timeout: 20000,
  })
  assert.equal(covRun.status, 0, `analyze_coverage.py exited cleanly (${covRun.stderr || ''})`)
  const cov = JSON.parse(covRun.stdout)
  assert.equal(cov.total_namespaces, 29)
  assert.equal(cov.total_functions, 913)
  assert.equal(cov.total_constructors, 1792)
  assert.ok(cov.tier1a_feature_call_sites > 0 && cov.tier1a_feature_call_sites < cov.total_functions, 'tier1a call-sites non-inflated')
  assert.ok(cov.tier3_ipc_exposed > 0 && cov.tier3_ui_call_sites > 0, 'tier3 IPC/UI telemetry present')
  console.log(`  [PASS] Suite 2 skill + coverage passed (Tier1A=${cov.tier1a_feature_call_sites}/${cov.total_functions})`)
} else {
  console.log('  [SKIP] Suite 2 skipped (global skill directory not present in this environment)')
}

// =========================================================================
// SUITE 3 (R2 Backend): Deduplication, dcId, File Validation & media_cache Quota
// =========================================================================
console.log('[SUITE 3] R2 Backend: Dedup, dcId Propagation, Retry & SessionStore media_cache')

const stickerPart1 = read('electron/telegram/managers/stickersEditSendManagerPart1.ts')
hasAll(
  stickerPart1,
  [
    'this.inFlightStickerDownloads.get(stickerId)',
    'this.stickerDataCache.get(stickerId)',
    "'.mp4'",
    "'.gif'",
    'validateCachedStickerFile(',
    'this.stickerDocMetaCache.get',
    'parseHexRef',
    "errMsg.includes('FILE_REFERENCE')",
    "errMsg.includes('FILE_MIGRATE')",
    'extractStrippedThumb',
  ],
  'stickersEditSendManagerPart1.ts'
)

const botEmojiMgr = read('electron/telegram/managers/botInfoEmojiManager.ts')
hasAll(
  botEmojiMgr,
  [
    'this.inFlightCustomEmojiDownloads.get(documentId)',
    'fs.existsSync(localPath)',
    'validateCachedStickerFile(filePath, expectedExt)',
    'isValidLottieJson(',
    'extractStrippedThumb(doc)',
  ],
  'botInfoEmojiManager.ts'
)
assert.ok(
  botEmojiMgr.includes("localPath.endsWith('.tgs') && cached.format !== 'lottie'"),
  'botInfoEmojiManager.ts rejects corrupt .tgs cached as non-lottie'
)

const mediaMgr = read('electron/telegram/managers/mediaManager.ts')
hasAll(mediaMgr, ['fs.existsSync(localPath)', 'this.mediaCache.delete(cacheKey)'], 'mediaManager.ts')

const mediaDlHelpers = read('electron/telegram/managers/mediaDownloadHelpers.ts')
assert.ok(mediaDlHelpers.includes("mime === 'application/x-tgsticker'"), 'mediaDownloadHelpers maps application/x-tgsticker to .tgs')

const sessionStore = read('electron/telegram/sessionStore.ts')
const mediaCacheOccurrences = sessionStore.match(/path\.join\(this\.dataDir,\s*'media_cache'\)/g) || []
assert.ok(mediaCacheOccurrences.length >= 2, 'sessionStore.ts scans media_cache in getCacheStats and enforceMediaQuota')
console.log('  [PASS] Suite 3 R2 backend contracts passed')

// =========================================================================
// SUITE 4 (R2 Frontend): MediaPickerDrawer, StickerPickerDrawer, CustomEmoji, Composer & Modals
// =========================================================================
console.log('[SUITE 4] R2 Frontend: Picker Cache, Fallbacks, Dismissal & Offset Tracking')

const mediaPicker = read('src/components/MediaPickerDrawer.tsx')
hasAll(
  mediaPicker,
  [
    'class BoundedLruCache',
    'installedEmojiSetsCache',
    'stickerPayloadCache',
    'pickerUiStateCache',
    'clearMediaPickerCaches',
    "guidegram.on('system:memory-trim'",
    'IntersectionObserver',
    "rootMargin: '120px'",
    'cloneLottieData',
    'isValidLottieData',
    'useModalStack(isOpen, onClose)',
    "document.addEventListener('pointerdown'",
    '[data-media-picker-toggle="true"]',
    'h-[min(480px,calc(100%-5.5rem))]',
    'max-h-[calc(100%-5.5rem)]',
    "payload.format === 'video'",
    'attemptedStickerSetKeys',
    'EmojiPackSection',
    'interactive={false}',
    '}, [isOpen, accountId, activeStickerSetId, stickerSets])',
  ],
  'MediaPickerDrawer.tsx'
)
assert.ok(!mediaPicker.includes('item.isAnimated ? (<div ref={containerRef}'), 'MediaPickerDrawer no longer traps failed animated items in blank div')
assert.ok(!mediaPicker.includes('onClick={() => {\n                                onSelectSticker(') && !mediaPicker.includes('onSelectSticker(stk); onClose()'), 'MediaPickerDrawer does not unconditionally close on sticker click before send succeeds')
assert.ok(!/\[isOpen,\s*accountId,\s*activeStickerSetId,\s*stickerSets,\s*cachedStickerSetDetails\]/.test(mediaPicker), 'MediaPickerDrawer active sticker pack effect omits cachedStickerSetDetails from deps')

const stickerPicker = read('src/components/StickerPickerDrawer.tsx')
hasAll(stickerPicker, ['useModalStack(isOpen, onClose)', "document.addEventListener('pointerdown'", '[data-media-picker-toggle="true"]'], 'StickerPickerDrawer.tsx')

const customEmojiView = read('src/components/chat/CustomEmojiView.tsx')
hasAll(customEmojiView, ['isValidLottieData', 'cloneLottieData', 'setHasError(true)', 'onError={() => setHasError(true)}'], 'CustomEmojiView.tsx')

const simpleMediaCards = read('src/components/chat/SimpleMediaCards.tsx')
hasAll(simpleMediaCards, ['decodeTgsFromUrl', 'StickerMessageCard', 'isTgsUrl', 'isVideoUrl', 'setMediaError(true)'], 'SimpleMediaCards.tsx')

const chatComposer = read('src/components/chat/ChatComposer.tsx')
assert.ok(chatComposer.includes('data-media-picker-toggle="true"'), 'ChatComposer toggle button carries data-media-picker-toggle')

const modalStackSrc = read('src/utils/modalStack.ts')
hasAll(
  modalStackSrc,
  [
    'if (e.defaultPrevented || modalStack.length === 0) return false',
    'e.stopImmediatePropagation?.()',
    'useModalStack',
  ],
  'src/utils/modalStack.ts'
)

const shortcutsModals = read('src/components/chat/hooks/useChatShortcutsAndModals.ts')
hasAll(
  shortcutsModals,
  [
    'useModalStack(p.isSelectionMode, () => p.clearSelection(), { closeOnBackspace: false })',
    'useModalStack(Boolean(p.lightboxUrl), () => p.setLightboxUrl(null), { closeOnBackspace: false })',
    "if (e.defaultPrevented || e.key === 'Escape') return",
    'setIsStickerDrawerOpen(false); setIsSendMenuOpen(false)',
    'setIsScheduleModalOpen(false)',
  ],
  'useChatShortcutsAndModals.ts'
)
assert.ok(!shortcutsModals.includes("e.key === 'Escape') {\n"), 'useChatShortcutsAndModals delegates Escape handling to useModalStack without duplicate Escape listeners')

const sendActions = read('src/components/chat/hooks/useChatSendActions.ts')
hasAll(
  sendActions,
  [
    'const adjOffset = ce.offset - leadingTrim',
    'p.setIsStickerDrawerOpen(false)',
    'const delta = emoji.length - (end - start)',
  ],
  'useChatSendActions.ts'
)

const viewportController = read('src/components/chat/hooks/useChatViewportController.ts')
assert.ok(viewportController.includes('useChatComposerEffects('), 'useChatViewportController delegates composer effects cleanly')
console.log('  [PASS] Suite 4 R2 frontend contracts passed')

// =========================================================================
// SUITE 5 (R3 Core Flows): App.tsx, ChatList, Scroll/Media Hooks & Auth/Msg Managers
// =========================================================================
console.log('[SUITE 5] R3 Core Flows: Stale Closures, Ghost Mode, Cache Isolation & Reconnect')

const appTsx = read('src/App.tsx')
hasAll(
  appTsx,
  [
    'accountsRef.current.find',
    'activeChatIdRef.current',
    'isPeerMatch(String(chatId), String(activeChatIdRef.current))',
    '!ghostModeRef.current && !ghostMode && unreadCount === 0',
    'ACTIVE_CHAT_REALTIME_TAIL_LIMIT',
    'pruneMessagesByChat',
  ],
  'src/App.tsx'
)

const chatListTsx = read('src/components/ChatList.tsx')
hasAll(
  chatListTsx,
  [
    'el.scrollTop + el.clientHeight >= el.scrollHeight - 240',
    'MAX_STICKER_THUMB_CACHE',
    'stickerThumbCache.clear()',
    "guidegram.on('system:memory-trim'",
  ],
  'src/components/ChatList.tsx'
)

const mediaLoader = read('src/components/chat/hooks/useMediaLoader.ts')
hasAll(
  mediaLoader,
  [
    '`${accountId}_${chatId}_${msgId}`',
    'mediaLruRef',
    'projectChatMediaMap',
    'setLoadingMediaIds({})',
    'if (!force)',
    'failedScopedKeysRef',
    'failedMediaKeysRef',
    'syncFailedMediaKeys',
  ],
  'useMediaLoader.ts'
)

const chatScroll = read('src/components/chat/hooks/useChatScroll.ts')
const chatScrollPos = read('src/components/chat/hooks/useChatScrollPositioning.ts')
assert.ok(chatScroll.includes('[chat?.accountId, chat?.id]'), 'useChatScroll resets on accountId or chat id change')
assert.ok(chatScrollPos.includes('[p.chat?.accountId, p.chat?.id]'), 'useChatScrollPositioning resets on accountId or chat id change')

const msgMapper = read('electron/telegram/managers/messageItemMapper.ts')
assert.ok(msgMapper.includes("senderId = chStr.startsWith('-100') ? chStr : `-100${chStr}`"), 'messageItemMapper formats peerChannel senderId with -100 prefix')

const msgQuery = read('electron/telegram/managers/messageQueryManager.ts')
hasAll(msgQuery, ['let topRaw: any = null', 'mDateMs > topRawDateMs'], 'messageQueryManager selects max (date, id) message')

const msgMediaSend = read('electron/telegram/managers/messageMediaSendManager.ts')
hasAll(msgMediaSend, ['formatMtprotoEntities(rawEntities)', 'this.store.saveDialogsCache(accountId, cached)'], 'messageMediaSendManager forwards caption entities and updates dialogsCache')

const authSession = read('electron/telegram/managers/authSessionManager.ts')
hasAll(authSession, ["existing?.info?.status === 'connecting'", 'oldClient.destroy?.()'], 'authSessionManager guards reconnectAccount')

const eventConn = read('electron/telegram/managers/eventConnectionHandlers.ts')
assert.ok(eventConn.includes("existing.info?.status === 'connecting'"), 'eventConnectionHandlers ignores offline while connecting')

const authQr = read('electron/telegram/managers/authQrManager.ts')
hasAll(
  authQr,
  ['settleInitialSuccess', 'settleInitialError', 'qrAuthSeqMap', 'QR_AUTH_CANCELLED'],
  'authQrManager settles initialPayloadPromise on error/cancel with monotonic sequence and QR_AUTH_CANCELLED'
)

const authLogin = read('electron/telegram/managers/authLoginManager.ts')
assert.ok(authLogin.includes('existing.client.destroy?.()'), 'authLoginManager destroys replaced pendingAuthClients')

const eventMsgLifecycle = read('electron/telegram/managers/eventMessageLifecycleHandlers.ts')
assert.ok(eventMsgLifecycle.includes('isPeerMatch(d.id, peerId)'), 'eventMessageLifecycleHandlers uses isPeerMatch')

const msgPinRead = read('electron/telegram/managers/messagePinReadManager.ts')
assert.ok(msgPinRead.includes('isPeerMatch(d.id, chatId)'), 'messagePinReadManager uses isPeerMatch')

console.log('  [PASS] Suite 5 R3 core flow contracts passed')
console.log('\n====================================================')
console.log('ALL MILESTONE 30 VERIFICATION CHECKS PASSED!')
console.log('====================================================')
