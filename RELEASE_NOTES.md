# 🚀 Guidegram v3.0.0-rc.2 — Anti-Hang, Smooth 60fps Scrolling & Tauri v2 Sidecar Fixes (Pre-Release)

> **Stability Pre-Release (`v3.0.0-rc.2`):** Fixes the startup freeze/deadlock in the Tauri v2 sidecar and eliminates scroll jank/reflow storms across both Tauri v2 and Electron builds.

---

### 🛠️ What's Fixed in v3.0.0-rc.2:

* **🦀 Tauri v2 Sidecar Deadlock Fix (`src-tauri/src/sidecar.rs`):**
  - Drained the sidecar `stderr` pipe concurrently so Windows pipe buffers can never fill up and freeze Node/IPC at startup.
  - Fixed single-array IPC argument passing in `src/platform/transport.ts` so array parameters are never unwrapped across the bridge.

* **⚡ 60fps Scroll & Render Performance:**
  - Throttled `useChatScroll` date-divider DOM lookups (`120ms`) and guarded `setState` updates with refs to eliminate forced synchronous layout thrashing on every frame.
  - Removed GPU-heavy `backdrop-blur-md` inside the scrolling message stream and removed `will-change: transform` / `scroll-behavior: smooth` from `.smooth-scroll-physics`.
  - Isolated scroll-only props in `MessageList` so `MessageBubble` stops re-rendering during scroll, and added `contain: layout style` to `.message-bubble-container`.
