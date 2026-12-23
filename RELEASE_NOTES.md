# 🚀 Guidegram v2.7.1 — Multi-Account Isolation, Video Streaming & Tooltip Clamping

> **Stability & Bugfix Release:** Fixes multi-account message/unread isolation, video streaming stale file references, inline callback reliability, updater stable-semver filtering, and viewport-clamped AccountDock tooltips.

---

### 🛠️ What's Fixed in v2.7.1:

* **🪟 UI & Viewport Clamping:**
  - Fixed `AccountDock` hover tooltip (e.g., Guidegram Settings) overflowing below the viewport bottom edge by rendering it in a `document.body` portal and clamping vertical placement.

* **🔄 Multi-Account Isolation & Unread Sync:**
  - Isolated `messagesByChat` and message listeners per `accountId` to prevent cross-account bleed.
  - Reconciled background unread counts and added in-memory dialog caching.
  - Synced global mute defaults and cross-client read notifications.

* **🎬 Media & Bot Callback Reliability:**
  - Resolved video stream failures caused by stale file references and thumbnail cache mismatches.
  - Fixed inline callback `DATA_INVALID` errors and added bot-to-user callback relay support.

* **📦 Updater Reliability:**
  - Selected the highest stable SemVer release and excluded prereleases during update checks.
