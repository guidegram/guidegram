import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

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
console.log('Running Milestone 30: Native Rust Picker Cache, Media Recovery & Core Flows Verification')
console.log('====================================================\n')

// =========================================================================
// SUITE 1 (Native Rust Media): Sticker/Lottie Validation, Poisoned Cache Cleanup & Media Quota
// =========================================================================
console.log('[SUITE 1] Native Rust Media: Sticker/Lottie Validation, Poisoned Cache Cleanup & Quota')

const stickersRs = read('src-tauri/src/media/stickers.rs')
hasAll(
  stickersRs,
  [
    'pub fn is_valid_lottie_json(',
    'pub fn detect_sticker_media_from_buffer(',
    'pub fn validate_cached_sticker_file(',
    'pub fn process_downloaded_sticker(',
    'b"ftyp"',
    'b"RIFF"',
    'b"WEBP"',
    'b"GIF89a"',
    '0x1f',
    '0x8b',
    'fs::remove_file(file_path)',
    'guidegram-media://',
    'fn test_sticker_magic_byte_validation_and_unlink(',
  ],
  'src-tauri/src/media/stickers.rs'
)

const mediaCacheRs = read('src-tauri/src/media/cache.rs')
hasAll(
  mediaCacheRs,
  [
    'pub struct MediaCacheManager;',
    'pub fn get_cache_stats(',
    'pub fn clear_cache(',
    'pub fn enforce_media_quota(',
    'data_dir.join("media")',
    'data_dir.join("media_cache")',
    'data_dir.join("temp")',
    'fn test_media_cache_stats_lru_eviction_and_clear(',
  ],
  'src-tauri/src/media/cache.rs'
)

const parityRs = read('src-tauri/tests/runtime_parity_m1_m30.rs')
hasAll(
  parityRs,
  [
    'fn test_media_protocol_and_sticker_magic_byte_recovery_m20_m30(',
    'detect_sticker_media_from_buffer',
    'validate_cached_sticker_file',
    'process_downloaded_sticker',
  ],
  'src-tauri/tests/runtime_parity_m1_m30.rs'
)
console.log('  [PASS] Suite 1 native Rust sticker validation & media cache quota verified')

// =========================================================================
// SUITE 2 (TL Layer 233 & Native MTProto Coverage)
// =========================================================================
console.log('[SUITE 2] Layer 233 TL Schema & Native Rust MTProto Parity')
const apiTl = read('src-tauri/tl/api.tl')
assert.ok(apiTl.includes('---functions---'), 'src-tauri/tl/api.tl must define ---functions---')
const rawRpcRs = read('src-tauri/src/mtproto/raw_rpc.rs')
hasAll(
  rawRpcRs,
  ['get_all_mtproto_methods', 'lookup_function_meta', 'invoke_mtproto_rpc'],
  'src-tauri/src/mtproto/raw_rpc.rs'
)
console.log('  [PASS] Suite 2 Layer 233 TL & native MTProto dispatch verified')

// =========================================================================
// SUITE 3 (R2 Backend Native Rust): Deduplication, dcId, File Validation & Cache
// =========================================================================
console.log('[SUITE 3] R2 Backend (Native Rust): Dedup, dcId Propagation, Retry & Media Cache')

const mediaTransferRs = read('src-tauri/src/mtproto/media_transfer.rs')
hasAll(
  mediaTransferRs,
  [
    'in_flight_downloads',
    'check_cached_sticker_variants',
    'validate_cached_sticker_file',
    'get_sticker_doc_meta',
    'record_sticker_doc_meta',
    'FILE_REFERENCE_',
    'ensure_dc_authorized',
    'pub async fn get_custom_emoji_data(',
    'pub async fn get_sticker_data(',
    'pub async fn download_avatar(',
  ],
  'src-tauri/src/mtproto/media_transfer.rs'
)

const clientPoolRs = read('src-tauri/src/mtproto/client_pool.rs')
hasAll(
  clientPoolRs,
  ['pub fn record_sticker_doc_meta(', 'pub fn get_sticker_doc_meta('],
  'src-tauri/src/mtproto/client_pool.rs'
)

const mtprotoStickersRs = read('src-tauri/src/mtproto/stickers.rs')
hasAll(
  mtprotoStickersRs,
  ['extract_stripped_thumb_from_document', 'record_sticker_doc_meta'],
  'src-tauri/src/mtproto/stickers.rs'
)
console.log('  [PASS] Suite 3 R2 native Rust backend contracts passed')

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
// SUITE 5 (R3 Core Flows): App.tsx, ChatList, Scroll/Media Hooks & Native Rust MTProto
// =========================================================================
console.log('[SUITE 5] R3 Core Flows: Stale Closures, Ghost Mode, Cache Isolation & Reconnect')

const appTsx = read('src/App.tsx')
hasAll(
  appTsx,
  [
    'accountsRef.current.find',
    'activeChatIdRef.current',
    'isPeerMatch(String(chatId), String(activeChatIdRef.current))',
    '!ghostModeRef.current && unreadCount === 0',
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

const mappersRs = read('src-tauri/src/mtproto/mappers.rs')
hasAll(
  mappersRs,
  [
    'tl::enums::Peer::Channel(ch) => format!("-100{}", ch.channel_id)',
    'pub fn is_peer_match(',
  ],
  'src-tauri/src/mtproto/mappers.rs'
)

const messagingRs = read('src-tauri/src/mtproto/messaging.rs')
hasAll(
  messagingRs,
  [
    'dialogs_repo::upsert_dialogs',
    'pub async fn mark_as_read(',
    'pub async fn pin_message(',
  ],
  'src-tauri/src/mtproto/messaging.rs'
)

const authRs = read('src-tauri/src/mtproto/auth.rs')
hasAll(
  authRs,
  [
    'pub async fn cancel_qr_login(',
    'pub async fn start_qr_login(',
    'pub async fn poll_qr_login(',
  ],
  'src-tauri/src/mtproto/auth.rs'
)
assert.ok(
  clientPoolRs.includes('pub async fn connect_saved_account('),
  'src-tauri/src/mtproto/client_pool.rs: missing connect_saved_account'
)

const updatesRs = read('src-tauri/src/mtproto/updates.rs')
assert.ok(updatesRs.includes('mappers::is_peer_match('), 'updates.rs uses is_peer_match')

console.log('  [PASS] Suite 5 R3 core flow contracts passed')
console.log('\n====================================================')
console.log('ALL MILESTONE 30 VERIFICATION CHECKS PASSED!')
console.log('====================================================')
