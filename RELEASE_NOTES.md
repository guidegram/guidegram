# Guidegram v3.0.0-rc.4 — Sticker/Emoji Picker Hardening, Core Flow Fixes & Rich Messages (Pre-Release)

> **Stability Pre-Release (`v3.0.0-rc.4`):** Fixes custom emoji/sticker/GIF picker loading, dismissal, and caching; hardens core chat/media/auth flows; aligns rich message RPCs and buttons; and stabilizes macOS universal Rust builds.

---

### What's Fixed in v3.0.0-rc.4

* **Emoji, Stickers & GIFs Picker + Media Caching (`93d8bbc`):**
  - Eliminated concurrent download races with single-flight deduplication (`inFlightStickerDownloads`, `inFlightCustomEmojiDownloads`), stopped corrupt/failed `.tgs` files from falling through to `.webp`, and cleaned up poisoned cache files.
  - Added `dcId` propagation, `FILE_REFERENCE_EXPIRED` refresh handling, `.mp4`/`.gif` disk cache hits, `onError` image fallback, cloned Lottie animation data, and `PackCoverIcon` resilience.
  - Fixed picker dismissal via outside `pointerdown` (excluding the toggle button), close button (`X` no longer clipped under `TitleBar`), and unified LIFO `Escape` handling via `src/utils/modalStack.ts`.
  - Kept `MediaPickerDrawer` mounted while closed with bounded account-keyed LRU caches, `IntersectionObserver` lazy-loading (unblocking packs 7+), `system:memory-trim` cleanup, and `SessionStore` `media_cache` quota tracking.

* **Core Platform Flows (80/20 Audit) (`93d8bbc`, `1af9956`, `122c853`):**
  - Hardened startup/auth/reconnect (`authSessionManager`, `eventConnectionHandlers`, `authLoginManager`, `authQrManager`).
  - Fixed unread sync / Ghost Mode handling, chat list scroll preservation during pagination and sync, and message list scroll/pagination/real-time updates.
  - Plugged event listener leaks, cleared scroll timers, normalized `offsetDate`, and hardened composer/send/media download/streaming pipelines.

* **Rich Messages & Platform Builds (`af8ca3d`, `7c70c86`, `3dc34de`):**
  - Aligned rich message RPC fields, translation wiring, and button states; rendered interactive rich message buttons and copy nodes with wider bubbles.
  - Resolved macOS universal build issues with native Rust addons.
