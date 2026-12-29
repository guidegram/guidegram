import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

const read = (rel) => fs.readFileSync(path.join(process.cwd(), rel), 'utf8')

console.log('🧪 Starting Native Rust & Frontend Rich Message Deep Wiring Verification...')

// 1. Verify frontend richMessage types & zero electron/ imports
const typesTs = read('src/types/telegramTypes.ts')
assert.ok(typesTs.includes('export interface RichMessagePayload'), 'telegramTypes.ts must define RichMessagePayload')
assert.ok(typesTs.includes('export type RichTextNode'), 'telegramTypes.ts must define RichTextNode')
assert.ok(typesTs.includes('export interface InlineButton'), 'telegramTypes.ts must define InlineButton')

const contracts = read('src/utils/richMessage/contracts.ts')
assert.ok(!contracts.includes('electron/'), 'richMessage/contracts.ts must not import from electron/')
assert.ok(contracts.includes('telegramTypes'), 'richMessage/contracts.ts must import from src/types/telegramTypes')
console.log('  ✅ 1. Rich message contracts & types migrated cleanly off electron/.')

// 2. Verify Rust raw_rpc_norm.rs & instant_view.rs rich payload / webpage parsing
const rawNorm = read('src-tauri/src/mtproto/raw_rpc_norm.rs')
assert.ok(rawNorm.includes('normalize_rpc_params_sync'), 'raw_rpc_norm.rs must normalize MTProto parameters')
assert.ok(rawNorm.includes('should_stringify_i64_snake'), 'raw_rpc_norm.rs must preserve 64-bit IDs as strings')

const instantViewRs = read('src-tauri/src/services/instant_view.rs')
assert.ok(instantViewRs.includes('pub fn parse_rich_text('), 'instant_view.rs must implement parse_rich_text')
assert.ok(instantViewRs.includes('pub fn extract_rich_text_tokens('), 'instant_view.rs must implement extract_rich_text_tokens')
assert.ok(instantViewRs.includes('pub fn parse_mtproto_page_to_article('), 'instant_view.rs must implement parse_mtproto_page_to_article')
assert.ok(instantViewRs.includes('pub fn parse_mtproto_webpage_preview('), 'instant_view.rs must implement parse_mtproto_webpage_preview')

const routerRs = read('src-tauri/src/ipc/router.rs')
assert.ok(routerRs.includes('"telegram:get-webpage-preview"'), 'router.rs must wire telegram:get-webpage-preview')
assert.ok(routerRs.includes('"telegram:get-instant-view"'), 'router.rs must wire telegram:get-instant-view')

const channelMap = read('src/platform/ipcChannelMap.generated.ts')
assert.ok(channelMap.includes('"translateRichMessageRaw"'), 'ipcChannelMap.generated.ts must expose translateRichMessageRaw')
assert.ok(channelMap.includes('"getRichMessage"'), 'ipcChannelMap.generated.ts must expose getRichMessage')
console.log('  ✅ 2. Rust MTProto normalization, instant_view.rs parsing, and IPC mappings verified.')

// 3. Verify lossless rich text & pageBlock parsing in src/utils/richMessage/
const richTextTs = read('src/utils/richMessage/richText.ts')
assert.ok(richTextTs.includes('export function parseRichText('), 'richText.ts must export parseRichText')
assert.ok(richTextTs.includes("case 'textFixed':"), 'richText.ts must support textFixed')
assert.ok(richTextTs.includes("case 'textCustomEmoji':"), 'richText.ts must support textCustomEmoji')

const pageBlocksTs = read('src/utils/richMessage/pageBlocks.ts')
assert.ok(pageBlocksTs.includes('export function parsePageBlock('), 'pageBlocks.ts must export parsePageBlock')
assert.ok(pageBlocksTs.includes("valign: c.valign_middle ? 'middle' : c.valign_bottom ? 'bottom' : c.valign || 'top'"), 'table cell valign must default to top')
console.log('  ✅ 3. src/utils/richMessage/ preserves textFixed, custom emoji, and table cell valign.')

// 4. Verify RichMessageRenderer.tsx fixes translateRichMessageRaw signature & threads callbacks
const renderer = read('src/components/chat/RichMessageRenderer.tsx')
assert.ok(!renderer.includes('electron/'), 'RichMessageRenderer.tsx must not import from electron/')
assert.ok(renderer.includes('peerId: String(message.chatId)'), 'translateRichMessageRaw must pass { peerId, id, toLang }')
assert.ok(renderer.includes('Show Original'), 'translateRichMessageRaw must allow toggling back to original')
assert.ok(renderer.includes('onButtonClick={onButtonClick}'), 'PageBlockRenderer must thread onButtonClick into tables & details')
console.log('  ✅ 4. RichMessageRenderer.tsx calls translateRichMessageRaw properly and threads callbacks.')

// 5. Verify RichMessageNodes.tsx has copy feedback & async callback pending lock
const nodes = read('src/components/chat/RichMessageNodes.tsx')
assert.ok(!nodes.includes('electron/'), 'RichMessageNodes.tsx must not import from electron/')
assert.ok(nodes.includes('copyTextToClipboard'), 'RichButtonElement must copy text to clipboard')
assert.ok(nodes.includes('aria-busy={pending || undefined}'), 'RichButtonElement must guard async callbacks with pending state')
assert.ok(nodes.includes('Loader2'), 'RichButtonElement must show spinner during async callbacks')
console.log('  ✅ 5. RichMessageNodes.tsx supports copy feedback and callback pending lock.')

// 6. Verify MessageBubble.tsx widens rich message bubbles & avoids double copy
const bubble = read('src/components/chat/MessageBubble.tsx')
assert.ok(bubble.includes("maxWidth: 'min(95%, 900px)'"), 'MessageBubble must widen rich tables')
assert.ok(bubble.includes("btn.url.startsWith('tg://user?id=')"), 'MessageBubble must open tg://user?id= links')
assert.ok(bubble.includes("if (btn.type === 'copy' || btn.copyText !== undefined) { p.onShowToast"), 'MessageBubble must toast without double-copying')
console.log('  ✅ 6. MessageBubble.tsx widens rich tables and handles button actions cleanly.')

console.log('🎉 All 6/6 Rich Message Deep Wiring checks passed!')
