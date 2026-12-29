# Guidegram v3.0.0-rc.5 — Native Rust & Tauri v2 Desktop, NSIS Installer & Hover/Scroll Fixes (Pre-Release)

> **Native Migration Pre-Release (`v3.0.0-rc.5`):** Completes the full migration from Electron/sidecar to native **Rust + Tauri v2**, ships a single Windows NSIS `Setup.exe` installer with automatic WebView2 bootstrap and legacy Electron cleanup, and eliminates main-screen chat hover delay and scroll jank.

---

### What's New & Fixed in v3.0.0-rc.5

* **Native Rust & Tauri v2 Migration (Zero Electron / Sidecar):**
  - Removed `electron/`, sidecar build scripts, `electron-builder.json`, `@mtcute/*`, `electron`, and legacy Node runtime paths.
  - Migrated all 25 preload API modules and Telegram contracts to pure TypeScript under `src/platform/api/` and `src/types/telegramTypes.ts` with `1,250` native Tauri channel mappings.
  - Retained Capacitor Android (`android/` + `capacitor.config.ts`) cleanly alongside the native desktop shell.

* **Single-File Windows NSIS Installer (`Setup.exe`):**
  - Configured Tauri v2 `webviewInstallMode: downloadBootstrapper` so Windows WebView2 is silently downloaded and installed on first run only if missing.
  - Added Tauri v2 NSIS lifecycle hooks (`NSIS_HOOK_PREINSTALL`, `NSIS_HOOK_POSTINSTALL`, `NSIS_HOOK_PREUNINSTALL`) in `resources/installer.nsh` to stop running instances, preserve `data/` and sessions via Data Shield backup/restore, and clean up legacy Electron runtime files (`locales/`, `resources/`, `*.dll`, `*.pak`, `*.bin`, `icudtl.dat`, `LICENSES.chromium.html`).
  - Updated GitHub Actions release workflow to build and attach the Windows NSIS `*-setup.exe` installer alongside the portable archive.

* **Chat List Hover, Scroll & Keyboard Navigation Fixes:**
  - Eliminated hover layout reflow and slow hover transitions in `ChatList.tsx`, switched compact custom emoji and sticker mini thumbnails to deferred canvas rendering, and removed heavy avatar SVG filters.
  - Added a bounded `getProfilePhoto` queue (`maxConcurrent = 3`, scroll-idle deferral) and Rust-side avatar download deduplication, semaphore throttling, negative cache, and indexed lookups.
  - Guarded continuous `ArrowDown`/`ArrowUp`/`Home`/`End` keyboard navigation inside the virtual dialog list against composer auto-focus steal.
