# 🚀 Guidegram v3.0.0-rc.1 — Tauri v2 + Rust Shell, WASM Engine & Modular Architecture (Pre-Release)

> **Major Pre-Release (`v3.0.0-rc.1`):** Marks the transition to the **Guidegram v3** architecture — introducing the native **Tauri v2 (Rust + WebView2)** desktop shell, **Rust N-API + WASM** compute engines, **atomic Rust KV storage**, Electron-free JSON-RPC sidecar bridge (1,260 live IPC handlers), full modular decomposition of all 6 God files, and real-time draft sync + Monoforum direct messages.

---

### ✨ What's New in v3.0.0-rc.1:

* **🦀 Native Tauri v2 Desktop Shell (`src-tauri/`):**
  - Added native **Tauri v2 (`2.13.1`) + WebView2** shell (`guidegram-tauri.exe`, **3.16 MB**), single-instance enforcement, system tray, and frameless window controls.
  - Added **atomic Rust KV storage** (`rust_kv_get` / `rust_kv_set` / `rust_kv_delete` / `rust_kv_list`) with temp-file `sync_all` + atomic rename and path-traversal protection.
  - Added native **Rust Persian normalizer** (`rust_normalize_persian`) and `rust_health` diagnostics command.
  - Built zero-Electron stdio JSON-RPC sidecar (`dist-sidecar/sidecar.mjs`, **3.10 MB**) registering all **1,260 IPC handlers** with automatic cleanup on exit.

* **⚡ Rust N-API & WASM Compute Engines (`crates/`):**
  - `crates/guidegram-core` (**825 KB**): ChaCha20-Poly1305, AES-256-GCM, BLAKE2s, PBKDF2, zeroized keys, Aho-Corasick IPC redactor, waveform codec, Persian search, and compressed 859-method MTProto schema search (**13.20x faster**).
  - `crates/guidegram-wasm` (**44.74 KB**): Persian normalizer (**2.05x faster**), grouped media layout, waveform resampling, and inline UTF-16/emoji tokenizer.

* **🏗️ Modular Architecture (Zero God Files):**
  - `SettingsModal.tsx` (`32,478 → 245` lines), `accountManager.ts` (`26,431 → 193` lines), `ChatViewport.tsx` (`13,347 → 165` lines), `electron/main.ts` (`12,687 → 42` lines), `electron/preload.ts` (`3,989 → 60` lines), and `src/i18n/translations.ts` (`3,859 → 40` lines).
  - Added auto-generated Tauri IPC transport adapter (`src/platform/transport.ts` + **1,252** mapped methods from `electron/preload/*.ts`).

* **🛠️ Fixes Included:**
  - Fixed real-time cloud draft sync by unwrapping `mtcute` `RawUpdateInfo { update, peers }` in `onRawUpdate`.
  - Added channel direct messages (Monoforum) pipeline and UI.
