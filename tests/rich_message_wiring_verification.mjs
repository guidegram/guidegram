import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

const read = (rel) => fs.readFileSync(path.join(process.cwd(), rel), 'utf8')

console.log('🧪 Starting Rich Message Deep Wiring Verification...')

// 1. Verify camelCase RPC fields (no broken snake_case payloads in @mtcute/core calls)
const messagingSvc = read('electron/telegram/services/messagingService.ts')
assert.ok(!messagingSvc.includes("'rich_message':"), 'messagingService must use camelCase richMessage')
assert.ok(!messagingSvc.includes("'translate_to_lang':"), 'messagingService must use camelCase translateToLang')
assert.ok(!messagingSvc.includes("'reply_markup': replyMarkup"), 'messagingService editMessage/editInlineBotMessage must use camelCase replyMarkup')
console.log('  ✅ 1. messagingService.ts uses camelCase MTProto fields.')

const systemSvc = read('electron/telegram/services/systemService.ts')
assert.ok(!systemSvc.includes("'rich_message':"), 'systemService must use camelCase richMessage')
assert.ok(!systemSvc.includes("'receiver_id':"), 'systemService ephemeral methods must use camelCase receiverId')
console.log('  ✅ 2. systemService.ts ephemeral methods use camelCase MTProto fields.')

// 2. Verify translateRichMessageRaw facade parses raw MTProto result
const facade7 = read('electron/telegram/managers/rawServiceFacadesPart7.ts')
assert.ok(facade7.includes('extractRichMessagePayload'), 'rawServiceFacadesPart7 must parse translated rich message payload')
console.log('  ✅ 3. rawServiceFacadesPart7.ts parses translated rich message blocks.')

// 3. Verify lossless rich text node parsing in richBlockHelpers.ts
const helpers = read('electron/telegram/helpers/richBlockHelpers.ts')
assert.ok(helpers.includes('export function extractRichTextNodes'), 'extractRichTextNodes must be exported')
assert.ok(helpers.includes("case 'textButton':"), 'textButton must be parsed as structured node')
assert.ok(helpers.includes("case 'textFixed':"), 'textFixed must be parsed as copyable fixed node')
assert.ok(helpers.includes("inlineButtonTypeCopy"), 'inlineButtonTypeCopy must be mapped')
assert.ok(helpers.includes("mapRichInlineButton"), 'shared button mapper must exist')
assert.ok(helpers.includes("valign: c.valign_bottom || c.valignBottom || c.valBottom ? 'bottom' : (c.valign_middle || c.valignMiddle || c.valMiddle ? 'middle' : 'top')"), 'table cell valign must default to top')
console.log('  ✅ 4. richBlockHelpers.ts preserves textButton, textFixed, copy, and table cell valign.')

// 4. Verify RichMessageRenderer.tsx fixes translateRichMessageRaw signature & threads callbacks
const renderer = read('src/components/chat/RichMessageRenderer.tsx')
assert.ok(renderer.includes('peerId: String(message.chatId)'), 'translateRichMessageRaw must pass { peerId, id, toLang }')
assert.ok(renderer.includes('Show Original'), 'translateRichMessageRaw must allow toggling back to original')
assert.ok(renderer.includes('onButtonClick={onButtonClick}'), 'PageBlockRenderer must thread onButtonClick into tables & details')
console.log('  ✅ 5. RichMessageRenderer.tsx calls translateRichMessageRaw properly and threads callbacks.')

// 5. Verify RichMessageNodes.tsx has copy feedback & async callback pending lock
const nodes = read('src/components/chat/RichMessageNodes.tsx')
assert.ok(nodes.includes('copyTextToClipboard'), 'RichButtonElement must copy text to clipboard')
assert.ok(nodes.includes('aria-busy={pending || undefined}'), 'RichButtonElement must guard async callbacks with pending state')
assert.ok(nodes.includes('Loader2'), 'RichButtonElement must show spinner during async callbacks')
console.log('  ✅ 6. RichMessageNodes.tsx supports copy feedback and callback pending lock.')

// 6. Verify MessageBubble.tsx widens rich message bubbles & avoids double copy
const bubble = read('src/components/chat/MessageBubble.tsx')
assert.ok(bubble.includes("maxWidth: 'min(95%, 900px)'"), 'MessageBubble must widen rich tables')
assert.ok(bubble.includes("btn.url.startsWith('tg://user?id=')"), 'MessageBubble must open tg://user?id= links')
assert.ok(bubble.includes("if (btn.type === 'copy' || btn.copyText !== undefined) { p.onShowToast"), 'MessageBubble must toast without double-copying')
console.log('  ✅ 7. MessageBubble.tsx widens rich tables and handles button actions cleanly.')

console.log('🎉 All 7/7 Rich Message Deep Wiring checks passed!')
