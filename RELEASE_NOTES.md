# 🚀 Guidegram v2.7.0 — Modern Bot RichMessage UI, Flag SVG Engine & Startup Speed

> **Feature & Polish Release:** A major visual upgrade for bot RichMessages, interactive tables, and equal-width glassmorphic button grids with full-color vector country flags — paired with global search enhancements, startup event-loop unblocking, and leaner Electron packaging.

---

### 🌟 What's New & Improved in v2.7.0:

* **✨ Modern RichMessage Tables, Button Grids & Flag Rendering:**
  - Replaced Windows missing two-letter flag fallbacks (`SE`, `RU`, `FI`) with crisp full-color **Twemoji vector SVG flags** across message bodies, headers, tables, inline keyboards, and reply keyboards (with clean ISO badge offline fallback).
  - Upgraded RichMessage `buttons` blocks from uneven flex-wrap chips to **full-width equal-column CSS Grids** matching Telegram's layout, styled with frosted-glass depth, inner top highlights, and smooth micro-interactions.
  - Redesigned `PageBlockTableView` with elevated dark-glass cards, emerald gradient headers, `tabular-nums` alignment, and distinct full-row action highlights.

* **🔍 Global Search & Message UX Polish:**
  - Enhanced global message search cards and media extraction.
  - Enabled 1-click copy on monospace `code` and `pre` blocks.
  - Allowed native text selection inside message bubbles without accidentally triggering reply gestures, and expanded inline keyboard rows to fit button labels cleanly.

* **⚡ Startup Event-Loop & Electron Bundle Optimization:**
  - Unblocked the startup event loop and deferred background hydration for noticeably faster cold starts.
  - Stripped redundant `node_modules` and unused Chromium locales from the packaged Electron build.
