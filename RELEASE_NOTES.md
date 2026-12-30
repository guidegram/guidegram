# Guidegram v3.0.0-rc.6 — Layer 239, Progressive Video Streaming, WASM Engines & Offline NLP (Pre-Release)

> **Pre-Release (`v3.0.0-rc.6`):** Brings Guidegram to full **MTProto Layer 239** parity (`926` functions, `1,832` constructors), fixes progressive video playback ([#1](https://github.com/guidegram/guidegram/issues/1)), ships native WASM rendering engines (`tmarkdown`, `libprisma`, `tmath`, `gg_detect_text_lang`), adds AI Agent + encrypted BYOK vault + hardened Bot Widgets, and adds Linux ARM64 Debian packaging.

---

### What's New & Fixed in v3.0.0-rc.6

* **Progressive MTProto HTTP Range Video Streaming ([#1](https://github.com/guidegram/guidegram/issues/1)):**
  - Added `src-tauri/src/mtproto/media_stream.rs` serving `guidegram-media://stream/<account>/<chat>/<message_id>` with `HTTP 206 Partial Content` responses using 512 KB aligned MTProto `upload.getFile` chunks, a 2 MB per-response cap for instant startup, file-reference refresh retry, and a 24 MB in-memory LRU chunk cache.
  - Updated `VideoAndAudioMediaCards.tsx` to open the player immediately using the stream URL (or local cached file when available) with a buffering indicator in `VideoPlayer.tsx`.

* **MTProto Layer 239 & Vendored `grammers` `0.12.0`:**
  - Upgraded `src-tauri/tl/api.tl` and vendored `crates/grammers-{tl-types,client,session}` (`0.12.0`) to Layer 239 (`926` functions, `1,832` constructors, `915` raw-RPC-eligible; `0` missing functions vs live `tdesktop`).
  - Regenerated `scripts/mtprotoSchemaCompact.json` and `src/platform/ipcChannelMap.generated.ts` (`1,305` IPC channels) and added missing TS wrappers (`rawRpcApiPart9.ts`, `rawRpcApiPart10.ts`).

* **AI Agents, Encrypted BYOK Vault, Bot Widgets & Passkeys:**
  - Added `src-tauri/src/mtproto/agent.rs` (`agent.*` + `aicompose.setChatStyle`), SQLite schema v2 `vault_repo.rs` (AES-256-GCM BYOK vault), `AiComposeTab.tsx`, `McpAgentsTab.tsx`, and MCP bridge updates.
  - Added `MessageMedia::Widget` & `bot_forum_sidebar` mappers plus hardened `widgetSandbox.ts` (`default-src 'none'` CSP, depth/SVG `<use>` caps, `sandbox="allow-scripts"`).
  - Wired real WebAuthn `navigator.credentials.create` passkeys in `PrivacySubModals.tsx` and `SystemToolsModal.tsx`.

* **Gifts, TON Staking, Wallet, Safety & Desktop UX:**
  - Wired `fragment.assignUsername`, on-chain Star Gifts, TON staking, Gift Crafting, pure-Rust `ton_wallet.rs` (BIP39/Ed25519/v4R2-v3R2/BOC), and conference E2E fingerprints (`secret_chat.rs`).
  - Added 5-second deferred `undoActionQueue.ts` + `UndoToastBar.tsx`, public-to-private `@username` confirmation, multi-select chats, cross-account triage (`UnifiedInbox.tsx`), CLI flags (`cli.rs`), detached News window, `Plain` chat style, Markdown expandable quotes, topic/Takeout date-range export, call hotkeys, `pauseAnimatedAvatars`, and WebAudio pre-roll voice recorder.

* **WASM Engines, Offline ASR/LID & WebRTC Calls:**
  - Upgraded `crates/guidegram-wasm` (`tmarkdown`, `libprisma`, `tmath`, `gg_detect_text_lang`; `42.84 KB` gzipped) and added `lottieWorker.ts`.
  - Added `asr_engine.rs` (on-demand `TinyASR` INT4 model pipeline with SHA-256 verification and consent gating), `text_lid.rs`, SQLite FTS5 `voice_transcripts_fts` (`voice_repo.rs`), `offline_nlp.rs`, AES-256-GCM `./data` backups (`backup.rs`), proxy failover telemetry, and WebView `webrtcCallEngine.ts` + MTProto `phone.*` signaling.

* **Upstream Tracking & Packaging:**
  - Added `scripts/telegram_upstream_tracker.py` (20 upstream Telegram source groups) and `scripts/telegram_tracker_mcp.mjs` (stdio JSON-RPC 2.0 MCP server) plus Linux ARM64 Debian build job in `.github/workflows/build-release.yml`.

---

### Notes
- `TinyASR`/`tinylid` model weights are downloaded on demand under `./data/models/` and return `MODEL_NOT_DOWNLOADED` (`consentRequired: true`) until approved.
- Native C++ `tgcalls`/`tg_owt` and `tde2e` remain external toolchain dependencies; operational WebView WebRTC calls and pure-Rust wallet/E2E fingerprints are included.
