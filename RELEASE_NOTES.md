# Guidegram v3.0.0-rc.3 — Cross-Stack Alignment, Sidecar Stability & Installer Safety (Pre-Release)

> **Stability Pre-Release (`v3.0.0-rc.3`):** Aligns Tauri v2, Rust crates, Node.js sidecar, and frontend IPC bridges, resolves sidecar lifecycle and stdout isolation bugs, and hardens backup/memory behavior.

---

### What's Fixed in v3.0.0-rc.3

* **Tauri v2 <-> Frontend IPC Parity:**
  - Switched `scripts/generate-tauri-channel-map.mjs` to block-scoped method parsing so non-IPC helpers (`getPathForFile`, `onHarvestedProxiesUpdated`) no longer mis-map adjacent channels (1,251 exact mappings, 0 backend gaps, 0 mode mismatches).
  - Wired `copyToClipboard` (argument-object forwarding) and `onHarvestedProxiesUpdated` (event subscription) directly in `src/platform/transport.ts`.

* **Rust & Node.js Sidecar Stability:**
  - Reset `SidecarBridge.running` cleanly on sidecar EOF/exit and forwarded `GUIDEGRAM_VERSION` from `CARGO_PKG_VERSION` to the Node.js sidecar (`src-tauri/src/sidecar.rs`).
  - Moved `console.log`/`info`/`debug` redirection into the esbuild ESM banner in `scripts/build-sidecar.mjs` so hoisted imports cannot pollute the JSON-RPC stdio stream.
  - Upgraded `native_core::kv_set_impl` to unique temp file names per write with cleanup on failure, and aligned `normalize_persian_impl` with `guidegram-core` and `guidegram-wasm` (`src-tauri/src/native_core.rs`).
  - Aligned `crates/guidegram-wasm` version with the workspace (`3.0.0-rc.3`).

* **Performance, Leaks & Installer Safety:**
  - Prioritized primary account startup, fixed resource leaks, Lottie handling, and sidecar stability (`eca3594`).
  - Updated installer backup logic to preserve only config and sessions instead of copying the entire `data` directory (`9083a03`).
