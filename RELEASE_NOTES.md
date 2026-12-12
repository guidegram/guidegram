# 🚀 Guidegram v2.6.5 — Modern Glass UI Overhaul, Media & Memory Optimization

> **Feature & Polish Release:** A comprehensive UI/UX modernization with frosted-glass surfaces, grouped toolbars, spring micro-interactions, and viewport-aware tooltips — alongside memory footprint optimizations, reliable media progress tracking, and core chat refinements.

---

### 🌟 What's New & Fixed in v2.6.5:

* **✨ Modern Glass UI & Toolbar Overhaul:**
  - Redesigned the chat header with frosted-glass surface tokens, grouped primary action clusters (`role="toolbar"`), and an animated `More actions` popover menu (`Group Stats`, `Export`, `Theme`, `Business`).
  - Added `ModernTooltip` — a portal-rendered, viewport-aware tooltip with spring animations and keyboard shortcut badges (`Ctrl+F`), replacing native browser tooltips.
  - Upgraded `AccountDock`, `ChatList`, `ChatTabs`, and the message composer with elevated glass capsules, active selection accents, and accessible `:focus-visible` states.

* **⚡ Performance & Memory Footprint:**
  - Optimized RAM usage across both Electron main and renderer processes.
  - Fixed `BotMenuDrawer` z-index/toggle behavior and eliminated default browser textarea focus rings.

* **📦 Media, Avatars & Sync Reliability:**
  - Prevented `NaN MB` progress artifacts, isolated thumbnail progress state, and wired two-way cloud auto-download synchronization.
  - Fixed `strippedThumb` cache lock-in and raw photo download target locations.

* **💬 Messaging & Dialogs:**
  - Added progressive RTL/auto text direction for streaming messages and improved `telegram-photo` protocol handling.
  - Excluded non-member discussion groups from the main dialog list and notifications.
