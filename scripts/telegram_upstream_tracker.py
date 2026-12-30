#!/usr/bin/env python3
"""
Guidegram Multi-Source Upstream Telegram Tracker (R1 / R2)

Tracks upstream Telegram protocol, client-side ML/rendering/widget/call modules,
Desktop UI changelogs, Web clients (WebA/WebK), TDLib, mobile/UWP repos, Bot API docs,
and Rust crates.io dependencies without cloning large repositories.
"""

from __future__ import annotations

import argparse
import concurrent.futures
import datetime as dt
import html
import json
import os
import re
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from collections import defaultdict
from pathlib import Path
from typing import Any

# Ensure clean UTF-8 output on Windows consoles and MCP stdio bridges
if hasattr(sys.stdout, "reconfigure"):
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass
if hasattr(sys.stderr, "reconfigure"):
    try:
        sys.stderr.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass

DEFAULT_TIMEOUT_SEC = 15
DEFAULT_GIT_TIMEOUT_SEC = 15
USER_AGENT = "Guidegram-Upstream-Tracker/1.0"
CRITICAL_SOURCES = {"tdesktop_api_tl", "tdesktop_releases", "tdesktop_submodules"}

# Curated upstream source registry (SPEC.md §4.1)
SOURCE_REGISTRY: list[dict[str, Any]] = [
    {
        "id": "tdesktop_releases",
        "category": "desktop",
        "repo": "telegramdesktop/tdesktop",
        "url": "https://github.com/telegramdesktop/tdesktop/releases.atom",
        "api_url": "/repos/telegramdesktop/tdesktop/releases?per_page=10",
        "mechanism": "releases.atom + GitHub REST /releases fallback",
        "rationale": "Canonical desktop feature/UI release baseline",
    },
    {
        "id": "tdesktop_changelog",
        "category": "desktop",
        "repo": "telegramdesktop/tdesktop",
        "url": "https://raw.githubusercontent.com/telegramdesktop/tdesktop/dev/changelog.txt",
        "mechanism": "raw.githubusercontent.com",
        "rationale": "Concise human-curated UI/UX delta per release",
    },
    {
        "id": "tdesktop_api_tl",
        "category": "protocol",
        "repo": "telegramdesktop/tdesktop",
        "url": "https://raw.githubusercontent.com/telegramdesktop/tdesktop/dev/Telegram/SourceFiles/mtproto/scheme/api.tl",
        "mechanism": "raw.githubusercontent.com",
        "rationale": "Direct MTProto TL-Schema diff vs src-tauri/tl/api.tl",
    },
    {
        "id": "tdesktop_submodules",
        "category": "desktop-deps",
        "repo": "telegramdesktop/tdesktop",
        "gitmodules_url": "https://raw.githubusercontent.com/telegramdesktop/tdesktop/dev/.gitmodules",
        "dockerfile_url": "https://raw.githubusercontent.com/telegramdesktop/tdesktop/dev/Telegram/build/docker/centos_env/Dockerfile",
        "mechanism": "raw .gitmodules + centos_env/Dockerfile",
        "rationale": "Catches non-TL client modules + exact pinned commit SHAs",
    },
    {
        "id": "module_tinyasr",
        "category": "client-module",
        "repos": [
            {"repo": "dkaraush/tinyasr", "git_url": "https://github.com/dkaraush/tinyasr.git", "dockerfile_key": "tinyasr"},
            {"repo": "desktop-app/tinyasr-source", "git_url": "https://github.com/desktop-app/tinyasr-source.git"},
        ],
        "mechanism": "git ls-remote --symref + dynamic branch commits.atom",
        "rationale": "On-device INT4 speech-to-text (75 langs, Rust/WASM)",
    },
    {
        "id": "module_tinylid_cld3",
        "category": "client-module",
        "repos": [
            {"repo": "dkaraush/tinylid", "git_url": "https://github.com/dkaraush/tinylid.git", "dockerfile_key": "tinylid"},
            {"repo": "google/cld3", "git_url": "https://github.com/google/cld3.git"},
        ],
        "mechanism": "git ls-remote --symref + dynamic branch commits.atom",
        "rationale": "On-device spoken language ID (tinylid) & text LID (cld3)",
    },
    {
        "id": "module_tmath",
        "category": "client-module",
        "repos": [
            {"repo": "desktop-app/tmath", "git_url": "https://github.com/desktop-app/tmath.git", "dockerfile_key": "tmath"},
        ],
        "mechanism": "git ls-remote --symref + dynamic branch commits.atom",
        "rationale": "Native LaTeX/math rendering (tmath_c Rust crate)",
    },
    {
        "id": "module_tmarkdown",
        "category": "client-module",
        "repos": [
            {"repo": "desktop-app/tmarkdown", "git_url": "https://github.com/desktop-app/tmarkdown.git", "dockerfile_key": "tmarkdown"},
        ],
        "mechanism": "git ls-remote --symref + dynamic branch commits.atom",
        "rationale": "Markdown parsing/rendering (tmarkdown_c Rust crate)",
    },
    {
        "id": "module_libprisma",
        "category": "client-module",
        "repos": [
            {"repo": "TelegramMessenger/libprisma", "git_url": "https://github.com/TelegramMessenger/libprisma.git"},
        ],
        "mechanism": "git ls-remote --symref + dynamic branch commits.atom",
        "rationale": "Code syntax highlight tokenizer",
    },
    {
        "id": "module_tlottie",
        "category": "client-module",
        "repos": [
            {"repo": "dkaraush/tlottie", "git_url": "https://github.com/dkaraush/tlottie.git", "dockerfile_key": "tlottie"},
            {"repo": "desktop-app/lib_lottie", "git_url": "https://github.com/desktop-app/lib_lottie.git"},
        ],
        "mechanism": "git ls-remote --symref + dynamic branch commits.atom",
        "rationale": "Sticker/emoji vector rendering (Rust vs lottie-web)",
    },
    {
        "id": "module_widgets_webview",
        "category": "client-module",
        "repos": [
            {"repo": "TelegramMessenger/twidget", "git_url": "https://github.com/TelegramMessenger/twidget.git"},
            {"repo": "TelegramMessenger/widget-sandbox", "git_url": "https://github.com/TelegramMessenger/widget-sandbox.git"},
            {"repo": "TelegramMessenger/nova-safe", "git_url": "https://github.com/TelegramMessenger/nova-safe.git"},
            {"repo": "desktop-app/lib_webview", "git_url": "https://github.com/desktop-app/lib_webview.git"},
        ],
        "mechanism": "git ls-remote --symref + dynamic branch commits.atom",
        "rationale": "Bot API 10.4+ HTML Widgets (sendWidget), sandbox & webview bridge",
    },
    {
        "id": "module_tgcalls_webrtc",
        "category": "client-module",
        "repos": [
            {"repo": "TelegramMessenger/tgcalls", "git_url": "https://github.com/TelegramMessenger/tgcalls.git"},
            {"repo": "desktop-app/tg_owt", "git_url": "https://github.com/desktop-app/tg_owt.git", "dockerfile_key": "tg_owt"},
            {"repo": "desktop-app/lib_webrtc", "git_url": "https://github.com/desktop-app/lib_webrtc.git"},
        ],
        "mechanism": "git ls-remote --symref + dynamic branch commits.atom",
        "rationale": "Voice/video call engine, WebRTC transport & noise suppression",
    },
    {
        "id": "module_e2e_wallet",
        "category": "client-module",
        "repos": [
            {"repo": "tdlib/td", "git_url": "https://github.com/tdlib/td.git", "dockerfile_key": "tde2e"},
            {"repo": "i582/wallet-engine", "git_url": "https://github.com/i582/wallet-engine.git", "dockerfile_key": "wallet-engine"},
        ],
        "mechanism": "git ls-remote --symref + Dockerfile pin diff",
        "rationale": "Secret-chat/E2E crypto (tde2e) & TON wallet engine",
    },
    {
        "id": "module_translate_spell",
        "category": "client-module",
        "repos": [
            {"repo": "desktop-app/lib_translate", "git_url": "https://github.com/desktop-app/lib_translate.git"},
            {"repo": "desktop-app/lib_spellcheck", "git_url": "https://github.com/desktop-app/lib_spellcheck.git"},
        ],
        "mechanism": "git ls-remote --symref + dynamic branch commits.atom",
        "rationale": "Translation & spellcheck module drift",
    },
    {
        "id": "client_weba",
        "category": "web-client",
        "repo": "Ajaxy/telegram-tt",
        "git_url": "https://github.com/Ajaxy/telegram-tt.git",
        "releases_atom_url": "https://github.com/Ajaxy/telegram-tt/releases.atom",
        "mechanism": "releases.atom + git ls-remote --symref + raw package.json",
        "rationale": "Closest TypeScript/React/WASM UI architecture peer",
    },
    {
        "id": "client_webk",
        "category": "web-client",
        "repo": "morethanwords/tweb",
        "git_url": "https://github.com/morethanwords/tweb.git",
        "mechanism": "git ls-remote --symref + raw package.json + commits.atom",
        "rationale": "No GitHub releases; high-signal Web/WASM/Canvas updates",
    },
    {
        "id": "engine_tdlib",
        "category": "engine",
        "repo": "tdlib/td",
        "git_url": "https://github.com/tdlib/td.git",
        "mechanism": "git ls-remote --symref + raw version.h + td_api.tl + commits.atom",
        "rationale": "Early cross-platform API/feature parity indicator",
    },
    {
        "id": "clients_mobile_uwp",
        "category": "other-clients",
        "repos": [
            {"repo": "TelegramMessenger/Telegram-iOS", "git_url": "https://github.com/TelegramMessenger/Telegram-iOS.git"},
            {"repo": "DrKLO/Telegram", "git_url": "https://github.com/DrKLO/Telegram.git"},
            {"repo": "UnigramDev/Unigram", "git_url": "https://github.com/UnigramDev/Unigram.git"},
            {"repo": "TelegramMessenger/Telegram-macOS", "git_url": "https://github.com/TelegramMessenger/Telegram-macOS.git"},
        ],
        "mechanism": "git ls-remote --symref + releases.atom (metadata only)",
        "rationale": "Low-noise early feature radar across iOS/Android/WinUI/macOS",
    },
    {
        "id": "bot_api_docs",
        "category": "bot-api",
        "url": "https://core.telegram.org/bots/api",
        "mechanism": "HTTP GET + HTML parse (div#dev_page_content)",
        "rationale": "Tracks Bot/MiniApp/RichMessage/sendWidget updates",
    },
    {
        "id": "crates_grammers",
        "category": "rust-deps",
        "crates": ["grammers-client", "grammers-tl-types"],
        "mechanism": "crates.io JSON API",
        "rationale": "Tracks Rust MTProto stack drift vs src-tauri/Cargo.toml",
    },
]


def utc_now_iso() -> str:
    return dt.datetime.now(dt.timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")


def atomic_write_text(path: Path, content: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = path.with_name(f"{path.name}.tmp.{os.getpid()}")
    with open(tmp_path, "w", encoding="utf-8", newline="\n") as f:
        f.write(content)
    os.replace(tmp_path, path)


def atomic_write_json(path: Path, data: Any) -> None:
    atomic_write_text(path, json.dumps(data, indent=2, ensure_ascii=False) + "\n")


def load_json_with_recovery(path: Path, warnings: list[str]) -> tuple[dict[str, Any] | None, bool]:
    """Load JSON safely; if corrupt, back up to <file>.corrupt.<timestamp> and return (None, True)."""
    if not path.exists():
        return None, False
    try:
        raw = path.read_text(encoding="utf-8")
        parsed = json.loads(raw)
        if not isinstance(parsed, dict):
            raise ValueError("Top-level JSON value must be an object")
        return parsed, False
    except Exception as exc:
        ts = dt.datetime.now(dt.timezone.utc).strftime("%Y%m%dT%H%M%SZ")
        backup_path = path.with_name(f"{path.name}.corrupt.{ts}")
        try:
            os.replace(path, backup_path)
            warnings.append(f"Corrupt JSON at {path.name} backed up to {backup_path.name}: {exc}")
        except Exception as move_exc:
            warnings.append(f"Corrupt JSON at {path.name} (backup failed: {move_exc}): {exc}")
        return None, True


class HttpFetcher:
    """ETag/Last-Modified-aware HTTP fetcher with stale-401 fallback and bounded 403/429 backoff."""

    def __init__(
        self,
        state: dict[str, Any],
        use_auth: bool = True,
        timeout: int = DEFAULT_TIMEOUT_SEC,
    ) -> None:
        self.state = state
        self.http_cache: dict[str, dict[str, str]] = state.setdefault("http_cache", {})
        self.github_api_base = os.environ.get("GITHUB_API_URL", "https://api.github.com").rstrip("/")
        raw_token = os.environ.get("GITHUB_TOKEN") or os.environ.get("GH_TOKEN") or ""
        self._token = raw_token.strip() if (use_auth and raw_token.strip()) else ""
        self.auth_disabled = not bool(self._token)
        self.auth_fallback: str | None = None
        self.timeout = timeout
        self.stats = {"requests": 0, "not_modified_304": 0, "retries": 0}

    def _is_github_api(self, url: str) -> bool:
        return url.startswith(self.github_api_base) or "api.github.com" in urllib.parse.urlparse(url).netloc

    def get(
        self,
        url: str,
        accept: str | None = None,
        allow_cond: bool = True,
    ) -> dict[str, Any]:
        """Return dict: {ok, status, text, from_cache, error, headers}."""
        cached_meta = self.http_cache.get(url, {})
        max_attempts = 3
        attempt = 0

        while attempt < max_attempts:
            attempt += 1
            headers: dict[str, str] = {"User-Agent": USER_AGENT}
            if accept:
                headers["Accept"] = accept
            if allow_cond:
                if cached_meta.get("etag"):
                    headers["If-None-Match"] = cached_meta["etag"]
                if cached_meta.get("last_modified"):
                    headers["If-Modified-Since"] = cached_meta["last_modified"]

            sent_auth = False
            if self._is_github_api(url) and not self.auth_disabled and self._token:
                headers["Authorization"] = f"Bearer {self._token}"
                sent_auth = True

            req = urllib.request.Request(url, headers=headers, method="GET")
            self.stats["requests"] += 1
            try:
                with urllib.request.urlopen(req, timeout=self.timeout) as resp:
                    status = getattr(resp, "status", 200)
                    body_bytes = resp.read()
                    text = body_bytes.decode("utf-8", errors="replace")
                    resp_headers = {k.lower(): v for k, v in resp.headers.items()}
                    self._update_cache_headers(url, resp_headers)
                    return {
                        "ok": True,
                        "status": status,
                        "text": text,
                        "from_cache": False,
                        "error": None,
                        "headers": resp_headers,
                    }
            except urllib.error.HTTPError as err:
                status = err.code
                resp_headers = {k.lower(): v for k, v in err.headers.items()} if err.headers else {}
                if status == 304:
                    self.stats["not_modified_304"] += 1
                    return {
                        "ok": True,
                        "status": 304,
                        "text": None,
                        "from_cache": True,
                        "error": None,
                        "headers": resp_headers,
                    }
                if status == 401 and sent_auth:
                    # Stale-token 401 fallback: strip token for the remainder of the run and retry once unauthenticated
                    self.auth_disabled = True
                    self._token = ""
                    self.auth_fallback = "unauthenticated_after_401"
                    self.stats["retries"] += 1
                    continue
                if status in (403, 429) and attempt < max_attempts:
                    retry_after = resp_headers.get("retry-after")
                    try:
                        delay = float(retry_after) if retry_after else (0.6 * (2 ** (attempt - 1)))
                    except ValueError:
                        delay = 0.6 * (2 ** (attempt - 1))
                    delay = min(max(delay, 0.2), 5.0)
                    self.stats["retries"] += 1
                    time.sleep(delay)
                    continue
                return {
                    "ok": False,
                    "status": status,
                    "text": None,
                    "from_cache": False,
                    "error": f"HTTP {status}: {err.reason}",
                    "headers": resp_headers,
                }
            except Exception as exc:
                if attempt < max_attempts:
                    self.stats["retries"] += 1
                    time.sleep(0.4 * attempt)
                    continue
                return {
                    "ok": False,
                    "status": 0,
                    "text": None,
                    "from_cache": False,
                    "error": str(exc),
                    "headers": {},
                }

        return {
            "ok": False,
            "status": 0,
            "text": None,
            "from_cache": False,
            "error": "Exceeded retry attempts",
            "headers": {},
        }

    def _update_cache_headers(self, url: str, resp_headers: dict[str, str]) -> None:
        entry: dict[str, str] = {}
        if resp_headers.get("etag"):
            entry["etag"] = resp_headers["etag"]
        if resp_headers.get("last-modified"):
            entry["last_modified"] = resp_headers["last-modified"]
        if entry:
            self.http_cache[url] = entry


def git_ls_remote_symref(git_url: str, timeout: int = DEFAULT_GIT_TIMEOUT_SEC) -> dict[str, Any]:
    """Run git ls-remote --symref <url> HEAD with prompt disabled and strict timeout."""
    env = os.environ.copy()
    env["GIT_TERMINAL_PROMPT"] = "0"
    env["GCM_INTERACTIVE"] = "never"
    t0 = time.perf_counter()
    try:
        proc = subprocess.run(
            ["git", "ls-remote", "--symref", git_url, "HEAD"],
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            env=env,
            timeout=timeout,
            check=False,
        )
        elapsed_ms = round((time.perf_counter() - t0) * 1000, 1)
        if proc.returncode != 0:
            err_msg = (proc.stderr or proc.stdout or f"exit {proc.returncode}").strip()
            return {
                "ok": False,
                "default_branch": None,
                "head_sha": None,
                "elapsed_ms": elapsed_ms,
                "error": err_msg[:240],
            }
        default_branch = None
        head_sha = None
        for line in proc.stdout.splitlines():
            line = line.strip()
            if line.startswith("ref:") and "\tHEAD" in line:
                ref_part = line.split("\t")[0].replace("ref:", "").strip()
                if ref_part.startswith("refs/heads/"):
                    default_branch = ref_part[len("refs/heads/") :]
                else:
                    default_branch = ref_part
            else:
                parts = line.split()
                if len(parts) >= 2 and parts[1] == "HEAD":
                    head_sha = parts[0]
        if not head_sha:
            return {
                "ok": False,
                "default_branch": default_branch,
                "head_sha": None,
                "elapsed_ms": elapsed_ms,
                "error": "No HEAD SHA returned by git ls-remote",
            }
        return {
            "ok": True,
            "default_branch": default_branch or "master",
            "head_sha": head_sha,
            "elapsed_ms": elapsed_ms,
            "error": None,
        }
    except subprocess.TimeoutExpired:
        return {
            "ok": False,
            "default_branch": None,
            "head_sha": None,
            "elapsed_ms": round((time.perf_counter() - t0) * 1000, 1),
            "error": f"git ls-remote timed out after {timeout}s",
        }
    except Exception as exc:
        return {
            "ok": False,
            "default_branch": None,
            "head_sha": None,
            "elapsed_ms": round((time.perf_counter() - t0) * 1000, 1),
            "error": str(exc),
        }


# ---------------------------------------------------------------------------
# Parsers
# ---------------------------------------------------------------------------

def _is_generic_tl_line(line: str) -> bool:
    """Mirror src-tauri/build.rs def_has_generic_ref: detects {X:Type} / !X generic defs."""
    return bool(re.search(r"\{[A-Za-z0-9_]+:Type\}|![A-Za-z0-9_]+", line))


def parse_api_tl(content: str) -> dict[str, Any]:
    layer = None
    m_layer = re.search(r"//\s*LAYER\s+(\d+)", content, re.IGNORECASE)
    if m_layer:
        layer = int(m_layer.group(1))

    in_functions = False
    constructors: dict[str, str] = {}
    functions: dict[str, str] = {}
    namespaces: dict[str, list[str]] = defaultdict(list)
    generic_filtered_functions: list[str] = []

    for raw_line in content.splitlines():
        line = raw_line.strip()
        if line == "---functions---":
            in_functions = True
            continue
        if line == "---types---":
            in_functions = False
            continue
        if not line or line.startswith("//"):
            continue
        m = re.match(r"^([a-zA-Z0-9_.]+)#([0-9a-fA-F]+)", line)
        if not m:
            continue
        name, tl_id = m.group(1), m.group(2).lower()
        if in_functions:
            functions[name] = tl_id
            ns = name.split(".", 1)[0] if "." in name else "root"
            namespaces[ns].append(name)
            if _is_generic_tl_line(line):
                generic_filtered_functions.append(name)
        else:
            constructors[name] = tl_id

    ns_counts = {k: len(v) for k, v in sorted(namespaces.items())}
    return {
        "layer": layer,
        "total_constructors": len(constructors),
        "total_functions": len(functions),
        "generic_filtered_count": len(generic_filtered_functions),
        "raw_rpc_eligible_count": len(functions) - len(generic_filtered_functions),
        "generic_filtered_functions": generic_filtered_functions,
        "namespaces": ns_counts,
        "functions": functions,
        "constructors": constructors,
    }


def parse_atom_entries(xml_text: str, limit: int = 10) -> list[dict[str, str]]:
    entries: list[dict[str, str]] = []
    try:
        root = ET.fromstring(xml_text)
    except ET.ParseError:
        return entries

    ns = {"atom": "http://www.w3.org/2005/Atom"}
    for entry in root.findall("atom:entry", ns)[:limit]:
        title_el = entry.find("atom:title", ns)
        updated_el = entry.find("atom:updated", ns)
        link_el = entry.find("atom:link", ns)
        id_el = entry.find("atom:id", ns)
        content_el = entry.find("atom:content", ns)

        raw_content = (content_el.text or "") if content_el is not None else ""
        clean_summary = re.sub(r"<[^>]+>", " ", html.unescape(raw_content))
        clean_summary = re.sub(r"\s+", " ", clean_summary).strip()[:400]

        href = link_el.attrib.get("href", "") if link_el is not None else ""
        tag = ""
        if "/releases/tag/" in href:
            tag = href.rsplit("/releases/tag/", 1)[-1]
        elif id_el is not None and id_el.text:
            if "/" in id_el.text:
                tag = id_el.text.rsplit("/", 1)[-1]

        entries.append(
            {
                "title": (title_el.text or "").strip() if title_el is not None else "",
                "tag": tag,
                "updated": (updated_el.text or "").strip() if updated_el is not None else "",
                "url": href,
                "summary": clean_summary,
            }
        )
    return entries


def parse_tdesktop_changelog(text: str, max_blocks: int = 8) -> list[dict[str, Any]]:
    blocks: list[dict[str, Any]] = []
    current: dict[str, Any] | None = None
    header_re = re.compile(
        r"^v?\s*([0-9]+\.[0-9]+(?:\.[0-9]+)?)\s*(?:\(([^)]+)\)|[-—]\s*(.+))?$",
        re.IGNORECASE,
    )

    for raw_line in text.splitlines():
        line = raw_line.rstrip()
        stripped = line.strip()
        if not stripped:
            continue
        m = header_re.match(stripped)
        if m and not stripped.startswith(("-", "*")):
            if current is not None:
                blocks.append(current)
                if len(blocks) >= max_blocks:
                    break
            current = {
                "version": m.group(1).strip(),
                "date_or_note": (m.group(2) or m.group(3) or "").strip(),
                "bullets": [],
            }
        elif current is not None:
            bullet = stripped.lstrip("-*• ").strip()
            if bullet:
                current["bullets"].append(bullet)

    if current is not None and len(blocks) < max_blocks:
        blocks.append(current)
    return blocks


def parse_gitmodules(text: str) -> list[dict[str, str]]:
    modules: list[dict[str, str]] = []
    current: dict[str, str] | None = None
    for raw_line in text.splitlines():
        line = raw_line.strip()
        m_sec = re.match(r'^\[submodule\s+"([^"]+)"\]$', line)
        if m_sec:
            if current:
                modules.append(current)
            current = {"name": m_sec.group(1), "path": "", "url": ""}
        elif current and "=" in line:
            k, v = [p.strip() for p in line.split("=", 1)]
            if k in ("path", "url"):
                current[k] = v
    if current:
        modules.append(current)
    return modules


def parse_dockerfile_pins(text: str) -> dict[str, dict[str, str]]:
    """Extract shallow/pinned git checkouts & tag clones from tdesktop centos_env/Dockerfile."""
    pins: dict[str, dict[str, str]] = {}
    lines = text.splitlines()

    # 1. git init <name> ... git remote add origin <url> ... git fetch ... origin <sha_or_ref>
    i = 0
    while i < len(lines):
        line = lines[i].strip()
        m_init = re.match(r"^git init\s+([A-Za-z0-9_.-]+)$", line)
        if m_init:
            mod_name = m_init.group(1)
            origin_url = ""
            pinned_ref = ""
            for j in range(i + 1, min(i + 10, len(lines))):
                sub = lines[j].strip()
                m_rem = re.match(r"^git remote add origin\s+(\S+)$", sub)
                if m_rem:
                    origin_url = m_rem.group(1)
                m_fetch = re.match(r"^git fetch\b.*\borigin\s+([0-9a-fA-F]{7,40}|[^\s]+)$", sub)
                if m_fetch:
                    pinned_ref = m_fetch.group(1)
                    break
                if sub.startswith("git init "):
                    break
            if origin_url and pinned_ref:
                pins[mod_name] = {
                    "module": mod_name,
                    "origin_url": origin_url,
                    "pinned_ref": pinned_ref,
                    "pin_type": "commit" if re.fullmatch(r"[0-9a-fA-F]{7,40}", pinned_ref) else "tag_or_ref",
                }
        else:
            m_clone = re.match(r"^git clone\s+-b\s+(\S+)\s+--depth=1\s+(?:--[^\s]+\s+)*(\S+?)(?:\s*\\)?$", line)
            if m_clone:
                tag_ref = m_clone.group(1)
                url = m_clone.group(2)
                if url.startswith("http"):
                    repo_name = url.rstrip("/").rsplit("/", 1)[-1].removesuffix(".git")
                    pins[repo_name] = {
                        "module": repo_name,
                        "origin_url": url,
                        "pinned_ref": tag_ref,
                        "pin_type": "tag_or_branch",
                    }
        i += 1

    return pins


def parse_bot_api_html(html_text: str) -> dict[str, Any]:
    m_dev = re.search(r'<div[^>]+id=["\']dev_page_content["\'][^>]*>([\s\S]*?)</div>\s*</div>', html_text, re.IGNORECASE)
    region = m_dev.group(1) if m_dev else html_text

    # Extract recent changes blocks (h4 date headings + Bot API X.Y + bullets)
    headings = re.findall(r"<h4[^>]*>([\s\S]*?)</h4>", region, re.IGNORECASE)
    clean_headings = [re.sub(r"<[^>]+>", "", html.unescape(h)).strip() for h in headings]

    # Locate "Recent changes" and capture Bot API version markers
    plain = re.sub(r"<(h[1-6]|li|p|tr)[^>]*>", "\n", region, flags=re.IGNORECASE)
    plain = re.sub(r"<[^>]+>", " ", plain)
    plain = html.unescape(plain)

    versions: list[dict[str, Any]] = []
    lines = [re.sub(r"\s+", " ", l).strip() for l in plain.splitlines() if l.strip()]
    for idx, line in enumerate(lines):
        m_ver = re.fullmatch(r"Bot API\s+([0-9]+\.[0-9]+(?:\.[0-9]+)?)", line)
        if m_ver:
            date_str = ""
            if idx > 0 and re.match(r"^[A-Z][a-z]+\s+\d{1,2},\s+\d{4}$", lines[idx - 1]):
                date_str = lines[idx - 1]
            bullets = []
            for j in range(idx + 1, min(idx + 25, len(lines))):
                if re.fullmatch(r"Bot API\s+[0-9]+\.[0-9]+(?:\.[0-9]+)?", lines[j]) or re.match(
                    r"^[A-Z][a-z]+\s+\d{1,2},\s+\d{4}$", lines[j]
                ):
                    break
                if len(lines[j]) > 8:
                    bullets.append(lines[j][:220])
            versions.append(
                {
                    "version": m_ver.group(1),
                    "date": date_str,
                    "highlights": bullets[:8],
                }
            )
            if len(versions) >= 5:
                break

    latest = versions[0] if versions else {"version": None, "date": None, "highlights": []}
    return {
        "latest_version": latest["version"],
        "latest_date": latest["date"],
        "recent_versions": versions,
        "section_count": len(clean_headings),
    }


def parse_tdlib_version_h(text: str) -> str | None:
    m = re.search(r'#define\s+TDLIB_VERSION\s+"([^"]+)"', text)
    if m:
        return m.group(1)
    # Fallback CMakeLists / version.h style
    m2 = re.search(r"TDLib\s+VERSION\s+([0-9]+\.[0-9]+\.[0-9]+)", text)
    return m2.group(1) if m2 else None


def parse_td_api_tl_stats(text: str) -> dict[str, int]:
    in_funcs = False
    funcs = 0
    types = 0
    for raw in text.splitlines():
        s = raw.strip()
        if s == "---functions---":
            in_funcs = True
            continue
        if s == "---types---":
            in_funcs = False
            continue
        if not s or s.startswith("//"):
            continue
        if re.match(r"^[a-zA-Z0-9_.]+", s) and "=" in s:
            if in_funcs:
                funcs += 1
            else:
                types += 1
    return {"functions": funcs, "constructors": types}


# ---------------------------------------------------------------------------
# Source Collectors (Live & Offline-Fixtures)
# ---------------------------------------------------------------------------

def _read_fixture(fixtures_dir: Path, *candidates: str) -> str | None:
    for rel in candidates:
        p = fixtures_dir / rel
        if p.exists():
            return p.read_text(encoding="utf-8", errors="replace")
    return None


def collect_all_sources(
    mode: str,
    fetcher: HttpFetcher,
    prev_snapshot: dict[str, Any] | None,
    fixtures_dir: Path | None,
) -> dict[str, Any]:
    prev_sources = (prev_snapshot or {}).get("sources", {})
    results: dict[str, Any] = {}

    def prev_data(source_id: str) -> dict[str, Any] | None:
        entry = prev_sources.get(source_id)
        if isinstance(entry, dict) and isinstance(entry.get("data"), dict):
            return entry["data"]
        return None

    def make_degraded(source_id: str, error: str, extra: dict[str, Any] | None = None) -> dict[str, Any]:
        cached = prev_data(source_id)
        res = {
            "id": source_id,
            "status": "degraded",
            "stale_cached": cached is not None,
            "error": error,
            "data": cached if cached is not None else {},
        }
        if extra:
            res.update(extra)
        return res

    # 1. tdesktop_releases
    if mode == "offline-fixtures":
        assert fixtures_dir is not None
        atom_txt = _read_fixture(fixtures_dir, "tdesktop_releases.atom", "releases.atom")
        rest_txt = _read_fixture(fixtures_dir, "tdesktop_releases.json")
        releases = parse_atom_entries(atom_txt, limit=10) if atom_txt else []
        if not releases and rest_txt:
            raw_list = json.loads(rest_txt)
            releases = [
                {
                    "title": r.get("name") or r.get("tag_name", ""),
                    "tag": r.get("tag_name", ""),
                    "updated": r.get("published_at", ""),
                    "url": r.get("html_url", ""),
                    "summary": (r.get("body") or "")[:400],
                }
                for r in raw_list[:10]
            ]
        if releases:
            results["tdesktop_releases"] = {
                "id": "tdesktop_releases",
                "status": "ok",
                "stale_cached": False,
                "data": {"latest_tag": releases[0]["tag"], "releases": releases},
            }
        else:
            results["tdesktop_releases"] = make_degraded("tdesktop_releases", "Missing tdesktop_releases fixture")
    else:
        atom_res = fetcher.get("https://github.com/telegramdesktop/tdesktop/releases.atom")
        api_url = f"{fetcher.github_api_base}/repos/telegramdesktop/tdesktop/releases?per_page=8"
        api_res = fetcher.get(api_url, accept="application/vnd.github+json")
        releases: list[dict[str, str]] = []
        if api_res["ok"] and api_res["status"] == 200 and api_res["text"]:
            try:
                raw_list = json.loads(api_res["text"])
                if isinstance(raw_list, list):
                    for r in raw_list[:8]:
                        releases.append(
                            {
                                "title": r.get("name") or r.get("tag_name", ""),
                                "tag": r.get("tag_name", ""),
                                "updated": r.get("published_at", ""),
                                "url": r.get("html_url", ""),
                                "summary": re.sub(r"\s+", " ", (r.get("body") or "")).strip()[:400],
                            }
                        )
            except Exception:
                releases = []
        elif api_res["ok"] and api_res["status"] == 304:
            cached = prev_data("tdesktop_releases")
            if cached and cached.get("releases"):
                releases = cached["releases"]

        if not releases and atom_res["ok"]:
            if atom_res["status"] == 304:
                cached = prev_data("tdesktop_releases")
                if cached and cached.get("releases"):
                    releases = cached["releases"]
            elif atom_res["text"]:
                releases = parse_atom_entries(atom_res["text"], limit=8)

        if releases:
            results["tdesktop_releases"] = {
                "id": "tdesktop_releases",
                "status": "ok",
                "stale_cached": False,
                "not_modified": bool(
                    (api_res.get("status") == 304) or (atom_res.get("status") == 304)
                ),
                "data": {"latest_tag": releases[0]["tag"], "releases": releases},
            }
        else:
            err = api_res.get("error") or atom_res.get("error") or "Failed to fetch tdesktop releases"
            results["tdesktop_releases"] = make_degraded("tdesktop_releases", err)

    # 2. tdesktop_changelog
    if mode == "offline-fixtures":
        assert fixtures_dir is not None
        txt = _read_fixture(fixtures_dir, "changelog.txt", "tdesktop_changelog.txt")
        if txt is not None:
            blocks = parse_tdesktop_changelog(txt)
            results["tdesktop_changelog"] = {
                "id": "tdesktop_changelog",
                "status": "ok",
                "stale_cached": False,
                "data": {"latest_version": blocks[0]["version"] if blocks else None, "blocks": blocks},
            }
        else:
            results["tdesktop_changelog"] = make_degraded("tdesktop_changelog", "Missing changelog fixture")
    else:
        has_cached_changelog = bool((prev_data("tdesktop_changelog") or {}).get("blocks"))
        res = fetcher.get(
            "https://raw.githubusercontent.com/telegramdesktop/tdesktop/dev/changelog.txt",
            allow_cond=has_cached_changelog,
        )
        if res["ok"] and res["status"] == 304 and has_cached_changelog:
            results["tdesktop_changelog"] = {
                "id": "tdesktop_changelog",
                "status": "ok",
                "stale_cached": False,
                "not_modified": True,
                "data": prev_data("tdesktop_changelog"),
            }
        elif res["ok"] and res["text"]:
            blocks = parse_tdesktop_changelog(res["text"])
            results["tdesktop_changelog"] = {
                "id": "tdesktop_changelog",
                "status": "ok",
                "stale_cached": False,
                "data": {"latest_version": blocks[0]["version"] if blocks else None, "blocks": blocks},
            }
        else:
            results["tdesktop_changelog"] = make_degraded("tdesktop_changelog", res.get("error") or "Fetch failed")

    # 3. tdesktop_api_tl
    if mode == "offline-fixtures":
        assert fixtures_dir is not None
        tl_txt = _read_fixture(fixtures_dir, "upstream_api.tl", "api.tl")
        if tl_txt is not None:
            parsed_tl = parse_api_tl(tl_txt)
            results["tdesktop_api_tl"] = {
                "id": "tdesktop_api_tl",
                "status": "ok",
                "stale_cached": False,
                "data": parsed_tl,
            }
        else:
            results["tdesktop_api_tl"] = make_degraded("tdesktop_api_tl", "Missing upstream_api.tl fixture")
    else:
        res = fetcher.get(
            "https://raw.githubusercontent.com/telegramdesktop/tdesktop/dev/Telegram/SourceFiles/mtproto/scheme/api.tl"
        )
        if res["ok"] and res["status"] == 304 and prev_data("tdesktop_api_tl"):
            results["tdesktop_api_tl"] = {
                "id": "tdesktop_api_tl",
                "status": "ok",
                "stale_cached": False,
                "not_modified": True,
                "data": prev_data("tdesktop_api_tl"),
            }
        elif res["ok"] and res["text"]:
            results["tdesktop_api_tl"] = {
                "id": "tdesktop_api_tl",
                "status": "ok",
                "stale_cached": False,
                "data": parse_api_tl(res["text"]),
            }
        else:
            results["tdesktop_api_tl"] = make_degraded("tdesktop_api_tl", res.get("error") or "Fetch failed")

    # 4. tdesktop_submodules (.gitmodules + Dockerfile)
    dockerfile_pins: dict[str, dict[str, str]] = {}
    if mode == "offline-fixtures":
        assert fixtures_dir is not None
        gm_txt = _read_fixture(fixtures_dir, ".gitmodules", "gitmodules")
        df_txt = _read_fixture(fixtures_dir, "Dockerfile", "centos_env_Dockerfile")
        if gm_txt is not None and df_txt is not None:
            submodules = parse_gitmodules(gm_txt)
            dockerfile_pins = parse_dockerfile_pins(df_txt)
            results["tdesktop_submodules"] = {
                "id": "tdesktop_submodules",
                "status": "ok",
                "stale_cached": False,
                "data": {
                    "submodule_count": len(submodules),
                    "submodules": submodules,
                    "dockerfile_pins": dockerfile_pins,
                },
            }
        else:
            results["tdesktop_submodules"] = make_degraded("tdesktop_submodules", "Missing .gitmodules/Dockerfile fixture")
    else:
        gm_res = fetcher.get("https://raw.githubusercontent.com/telegramdesktop/tdesktop/dev/.gitmodules")
        df_res = fetcher.get(
            "https://raw.githubusercontent.com/telegramdesktop/tdesktop/dev/Telegram/build/docker/centos_env/Dockerfile"
        )
        prev_sub = prev_data("tdesktop_submodules")
        submodules = None
        if gm_res["ok"] and gm_res["status"] == 304 and prev_sub:
            submodules = prev_sub.get("submodules")
        elif gm_res["ok"] and gm_res["text"]:
            submodules = parse_gitmodules(gm_res["text"])

        pins = None
        if df_res["ok"] and df_res["status"] == 304 and prev_sub:
            pins = prev_sub.get("dockerfile_pins")
        elif df_res["ok"] and df_res["text"]:
            pins = parse_dockerfile_pins(df_res["text"])

        if submodules is not None and pins is not None:
            dockerfile_pins = pins
            results["tdesktop_submodules"] = {
                "id": "tdesktop_submodules",
                "status": "ok",
                "stale_cached": False,
                "data": {
                    "submodule_count": len(submodules),
                    "submodules": submodules,
                    "dockerfile_pins": pins,
                },
            }
        else:
            err = gm_res.get("error") or df_res.get("error") or "Failed to fetch submodules/Dockerfile"
            degraded = make_degraded("tdesktop_submodules", err)
            dockerfile_pins = (degraded.get("data") or {}).get("dockerfile_pins", {})
            results["tdesktop_submodules"] = degraded

    # Helper for git-based repos (module_* + clients_mobile_uwp + weba/webk/tdlib git head)
    git_targets: list[tuple[str, dict[str, Any]]] = []
    for src in SOURCE_REGISTRY:
        if src["id"].startswith("module_") or src["id"] == "clients_mobile_uwp":
            for repo_spec in src["repos"]:
                git_targets.append((src["id"], repo_spec))
        elif src["id"] in ("client_weba", "client_webk", "engine_tdlib"):
            git_targets.append((src["id"], {"repo": src["repo"], "git_url": src["git_url"]}))

    git_heads: dict[str, dict[str, Any]] = {}
    if mode == "offline-fixtures":
        assert fixtures_dir is not None
        heads_txt = _read_fixture(fixtures_dir, "git_heads.json")
        if heads_txt:
            git_heads = json.loads(heads_txt)
    else:
        with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
            fut_map = {
                pool.submit(git_ls_remote_symref, spec["git_url"]): spec["repo"]
                for _, spec in git_targets
            }
            for fut in concurrent.futures.as_completed(fut_map):
                repo_name = fut_map[fut]
                try:
                    git_heads[repo_name] = fut.result()
                except Exception as exc:
                    git_heads[repo_name] = {"ok": False, "error": str(exc)}

    # 5-14 & 18. module_* and clients_mobile_uwp
    for src in SOURCE_REGISTRY:
        sid = src["id"]
        if not (sid.startswith("module_") or sid == "clients_mobile_uwp"):
            continue
        repo_entries: list[dict[str, Any]] = []
        any_ok = False
        errors: list[str] = []
        prev_repos_by_name = {
            r.get("repo"): r
            for r in ((prev_data(sid) or {}).get("repos") or [])
            if isinstance(r, dict)
        }

        for rspec in src["repos"]:
            rname = rspec["repo"]
            gh_info = git_heads.get(rname, {"ok": False, "error": "Missing git_heads entry"})
            df_key = rspec.get("dockerfile_key")
            pin_info = dockerfile_pins.get(df_key) if df_key else None
            pinned_ref = pin_info.get("pinned_ref") if pin_info else None

            if gh_info.get("ok"):
                any_ok = True
                branch = gh_info.get("default_branch") or "master"
                head_sha = gh_info.get("head_sha")
                recent_commits: list[dict[str, str]] = []
                if mode == "offline-fixtures" and fixtures_dir is not None:
                    safe_slug = rname.replace("/", "__")
                    atom_txt = _read_fixture(fixtures_dir, f"commits_{safe_slug}.atom")
                    if atom_txt:
                        recent_commits = parse_atom_entries(atom_txt, limit=3)
                elif sid.startswith("module_"):
                    atom_url = f"https://github.com/{rname}/commits/{branch}.atom"
                    c_res = fetcher.get(atom_url)
                    if c_res["ok"] and c_res["status"] == 304:
                        recent_commits = prev_repos_by_name.get(rname, {}).get("recent_commits", [])
                    elif c_res["ok"] and c_res["text"]:
                        recent_commits = parse_atom_entries(c_res["text"], limit=3)

                ahead_of_pin = bool(pinned_ref and head_sha and pinned_ref != head_sha)
                repo_entries.append(
                    {
                        "repo": rname,
                        "status": "ok",
                        "default_branch": branch,
                        "head_sha": head_sha,
                        "dockerfile_pin": pinned_ref,
                        "ahead_of_tdesktop_pin": ahead_of_pin,
                        "recent_commits": recent_commits,
                    }
                )
            else:
                errors.append(f"{rname}: {gh_info.get('error')}")
                prev_repo = prev_repos_by_name.get(rname, {})
                repo_entries.append(
                    {
                        "repo": rname,
                        "status": "degraded",
                        "default_branch": prev_repo.get("default_branch"),
                        "head_sha": prev_repo.get("head_sha"),
                        "dockerfile_pin": pinned_ref or prev_repo.get("dockerfile_pin"),
                        "ahead_of_tdesktop_pin": prev_repo.get("ahead_of_tdesktop_pin"),
                        "recent_commits": prev_repo.get("recent_commits", []),
                        "error": gh_info.get("error"),
                    }
                )

        if any_ok:
            results[sid] = {
                "id": sid,
                "status": "ok" if not errors else "partial",
                "stale_cached": False,
                "errors": errors,
                "data": {"repos": repo_entries},
            }
        else:
            results[sid] = make_degraded(sid, "; ".join(errors) or "All module repos failed")

    # 15. client_weba
    weba_head = git_heads.get("Ajaxy/telegram-tt", {})
    weba_branch = weba_head.get("default_branch") or "master"
    if mode == "offline-fixtures":
        assert fixtures_dir is not None
        atom_txt = _read_fixture(fixtures_dir, "weba_releases.atom")
        pkg_txt = _read_fixture(fixtures_dir, "weba_package.json")
        releases = parse_atom_entries(atom_txt, limit=5) if atom_txt else []
        pkg_ver = json.loads(pkg_txt).get("version") if pkg_txt else None
        if releases or pkg_ver or weba_head.get("ok"):
            results["client_weba"] = {
                "id": "client_weba",
                "status": "ok",
                "stale_cached": False,
                "data": {
                    "repo": "Ajaxy/telegram-tt",
                    "default_branch": weba_branch,
                    "head_sha": weba_head.get("head_sha"),
                    "package_version": pkg_ver,
                    "latest_tag": releases[0]["tag"] if releases else None,
                    "releases": releases,
                },
            }
        else:
            results["client_weba"] = make_degraded("client_weba", "Missing client_weba fixtures")
    else:
        rel_res = fetcher.get("https://github.com/Ajaxy/telegram-tt/releases.atom")
        pkg_res = fetcher.get(f"https://raw.githubusercontent.com/Ajaxy/telegram-tt/{weba_branch}/package.json")
        prev_weba = prev_data("client_weba") or {}
        releases = (
            prev_weba.get("releases", [])
            if rel_res["ok"] and rel_res["status"] == 304
            else (parse_atom_entries(rel_res["text"], limit=5) if rel_res["ok"] and rel_res["text"] else [])
        )
        pkg_ver = prev_weba.get("package_version")
        if pkg_res["ok"] and pkg_res["status"] == 200 and pkg_res["text"]:
            try:
                pkg_ver = json.loads(pkg_res["text"]).get("version")
            except Exception:
                pass
        if releases or pkg_ver or weba_head.get("ok"):
            results["client_weba"] = {
                "id": "client_weba",
                "status": "ok",
                "stale_cached": False,
                "data": {
                    "repo": "Ajaxy/telegram-tt",
                    "default_branch": weba_branch,
                    "head_sha": weba_head.get("head_sha"),
                    "package_version": pkg_ver,
                    "latest_tag": releases[0]["tag"] if releases else prev_weba.get("latest_tag"),
                    "releases": releases,
                },
            }
        else:
            results["client_weba"] = make_degraded("client_weba", rel_res.get("error") or "Failed client_weba")

    # 16. client_webk
    webk_head = git_heads.get("morethanwords/tweb", {})
    webk_branch = webk_head.get("default_branch") or "master"
    if mode == "offline-fixtures":
        assert fixtures_dir is not None
        pkg_txt = _read_fixture(fixtures_dir, "webk_package.json")
        atom_txt = _read_fixture(fixtures_dir, "webk_commits.atom")
        pkg_ver = json.loads(pkg_txt).get("version") if pkg_txt else None
        commits = parse_atom_entries(atom_txt, limit=6) if atom_txt else []
        if webk_head.get("ok") or pkg_ver or commits:
            results["client_webk"] = {
                "id": "client_webk",
                "status": "ok",
                "stale_cached": False,
                "data": {
                    "repo": "morethanwords/tweb",
                    "default_branch": webk_branch,
                    "head_sha": webk_head.get("head_sha"),
                    "package_version": pkg_ver,
                    "recent_commits": commits,
                },
            }
        else:
            results["client_webk"] = make_degraded("client_webk", "Missing client_webk fixtures")
    else:
        pkg_res = fetcher.get(f"https://raw.githubusercontent.com/morethanwords/tweb/{webk_branch}/package.json")
        com_res = fetcher.get(f"https://github.com/morethanwords/tweb/commits/{webk_branch}.atom")
        prev_webk = prev_data("client_webk") or {}
        pkg_ver = prev_webk.get("package_version")
        if pkg_res["ok"] and pkg_res["status"] == 200 and pkg_res["text"]:
            try:
                pkg_ver = json.loads(pkg_res["text"]).get("version")
            except Exception:
                pass
        commits = (
            prev_webk.get("recent_commits", [])
            if com_res["ok"] and com_res["status"] == 304
            else (parse_atom_entries(com_res["text"], limit=6) if com_res["ok"] and com_res["text"] else [])
        )
        if webk_head.get("ok") or pkg_ver or commits:
            results["client_webk"] = {
                "id": "client_webk",
                "status": "ok",
                "stale_cached": False,
                "data": {
                    "repo": "morethanwords/tweb",
                    "default_branch": webk_branch,
                    "head_sha": webk_head.get("head_sha"),
                    "package_version": pkg_ver,
                    "recent_commits": commits,
                },
            }
        else:
            results["client_webk"] = make_degraded("client_webk", com_res.get("error") or "Failed client_webk")

    # 17. engine_tdlib
    td_head = git_heads.get("tdlib/td", {})
    td_branch = td_head.get("default_branch") or "master"
    if mode == "offline-fixtures":
        assert fixtures_dir is not None
        ver_txt = _read_fixture(fixtures_dir, "td_version.h")
        td_api_txt = _read_fixture(fixtures_dir, "td_api.tl")
        atom_txt = _read_fixture(fixtures_dir, "td_commits.atom")
        td_ver = parse_tdlib_version_h(ver_txt) if ver_txt else None
        td_stats = parse_td_api_tl_stats(td_api_txt) if td_api_txt else {}
        commits = parse_atom_entries(atom_txt, limit=5) if atom_txt else []
        if td_head.get("ok") or td_ver:
            results["engine_tdlib"] = {
                "id": "engine_tdlib",
                "status": "ok",
                "stale_cached": False,
                "data": {
                    "repo": "tdlib/td",
                    "default_branch": td_branch,
                    "head_sha": td_head.get("head_sha"),
                    "tdlib_version": td_ver,
                    "td_api_stats": td_stats,
                    "recent_commits": commits,
                },
            }
        else:
            results["engine_tdlib"] = make_degraded("engine_tdlib", "Missing engine_tdlib fixtures")
    else:
        ver_res = fetcher.get(f"https://raw.githubusercontent.com/tdlib/td/{td_branch}/td/td/version.h")
        cm_res = fetcher.get(f"https://raw.githubusercontent.com/tdlib/td/{td_branch}/CMakeLists.txt")
        tl_res = fetcher.get(f"https://raw.githubusercontent.com/tdlib/td/{td_branch}/td/generate/scheme/td_api.tl")
        com_res = fetcher.get(f"https://github.com/tdlib/td/commits/{td_branch}.atom")
        prev_td = prev_data("engine_tdlib") or {}

        td_ver = prev_td.get("tdlib_version")
        if ver_res["ok"] and ver_res["status"] == 200 and ver_res["text"]:
            td_ver = parse_tdlib_version_h(ver_res["text"]) or td_ver
        elif cm_res["ok"] and cm_res["status"] == 200 and cm_res["text"]:
            td_ver = parse_tdlib_version_h(cm_res["text"]) or td_ver

        td_stats = prev_td.get("td_api_stats", {})
        if tl_res["ok"] and tl_res["status"] == 200 and tl_res["text"]:
            td_stats = parse_td_api_tl_stats(tl_res["text"])

        commits = (
            prev_td.get("recent_commits", [])
            if com_res["ok"] and com_res["status"] == 304
            else (parse_atom_entries(com_res["text"], limit=5) if com_res["ok"] and com_res["text"] else [])
        )
        if td_head.get("ok") or td_ver:
            results["engine_tdlib"] = {
                "id": "engine_tdlib",
                "status": "ok",
                "stale_cached": False,
                "data": {
                    "repo": "tdlib/td",
                    "default_branch": td_branch,
                    "head_sha": td_head.get("head_sha"),
                    "tdlib_version": td_ver,
                    "td_api_stats": td_stats,
                    "recent_commits": commits,
                },
            }
        else:
            results["engine_tdlib"] = make_degraded("engine_tdlib", "Failed engine_tdlib")

    # 19. bot_api_docs
    if mode == "offline-fixtures":
        assert fixtures_dir is not None
        bot_html = _read_fixture(fixtures_dir, "bot_api.html", "bots_api.html")
        if bot_html is not None:
            results["bot_api_docs"] = {
                "id": "bot_api_docs",
                "status": "ok",
                "stale_cached": False,
                "data": parse_bot_api_html(bot_html),
            }
        else:
            results["bot_api_docs"] = make_degraded("bot_api_docs", "Missing bot_api.html fixture")
    else:
        bot_res = fetcher.get("https://core.telegram.org/bots/api")
        if bot_res["ok"] and bot_res["status"] == 304 and prev_data("bot_api_docs"):
            results["bot_api_docs"] = {
                "id": "bot_api_docs",
                "status": "ok",
                "stale_cached": False,
                "not_modified": True,
                "data": prev_data("bot_api_docs"),
            }
        elif bot_res["ok"] and bot_res["text"]:
            results["bot_api_docs"] = {
                "id": "bot_api_docs",
                "status": "ok",
                "stale_cached": False,
                "data": parse_bot_api_html(bot_res["text"]),
            }
        else:
            results["bot_api_docs"] = make_degraded("bot_api_docs", bot_res.get("error") or "Fetch failed")

    # 20. crates_grammers
    crates_data: dict[str, Any] = {}
    crate_errors: list[str] = []
    if mode == "offline-fixtures":
        assert fixtures_dir is not None
        cr_txt = _read_fixture(fixtures_dir, "crates_grammers.json")
        if cr_txt:
            crates_data = json.loads(cr_txt)
    else:
        for crate_name in ("grammers-client", "grammers-tl-types"):
            c_res = fetcher.get(f"https://crates.io/api/v1/crates/{crate_name}")
            prev_crates = prev_data("crates_grammers") or {}
            if c_res["ok"] and c_res["status"] == 304 and crate_name in prev_crates:
                crates_data[crate_name] = prev_crates[crate_name]
            elif c_res["ok"] and c_res["text"]:
                try:
                    c_json = json.loads(c_res["text"]).get("crate", {})
                    crates_data[crate_name] = {
                        "max_stable_version": c_json.get("max_stable_version"),
                        "newest_version": c_json.get("newest_version"),
                        "updated_at": c_json.get("updated_at"),
                    }
                except Exception as exc:
                    crate_errors.append(f"{crate_name}: {exc}")
            else:
                crate_errors.append(f"{crate_name}: {c_res.get('error')}")

    if crates_data:
        results["crates_grammers"] = {
            "id": "crates_grammers",
            "status": "ok" if not crate_errors else "partial",
            "stale_cached": False,
            "errors": crate_errors,
            "data": crates_data,
        }
    else:
        results["crates_grammers"] = make_degraded("crates_grammers", "; ".join(crate_errors) or "Failed crates.io")

    return results


# ---------------------------------------------------------------------------
# Local Guidegram Inspection & Dual Diff
# ---------------------------------------------------------------------------

def inspect_guidegram_local(repo_root: Path, skills_dir: Path | None) -> dict[str, Any]:
    tl_path = repo_root / "src-tauri" / "tl" / "api.tl"
    build_rs_path = repo_root / "src-tauri" / "build.rs"
    compact_path = repo_root / "scripts" / "mtprotoSchemaCompact.json"
    cargo_path = repo_root / "src-tauri" / "Cargo.toml"

    local_tl = parse_api_tl(tl_path.read_text(encoding="utf-8", errors="replace")) if tl_path.exists() else {}

    build_rs_info = {"exists": build_rs_path.exists(), "has_def_has_generic_ref": False, "has_invoke_generated_raw_rpc": False}
    if build_rs_path.exists():
        btxt = build_rs_path.read_text(encoding="utf-8", errors="replace")
        build_rs_info["has_def_has_generic_ref"] = "def_has_generic_ref" in btxt
        build_rs_info["has_invoke_generated_raw_rpc"] = "invoke_generated_raw_rpc" in btxt

    compact_info: dict[str, Any] = {"exists": compact_path.exists(), "method_count": 0, "methods": []}
    if compact_path.exists():
        try:
            cdata = json.loads(compact_path.read_text(encoding="utf-8"))
            if isinstance(cdata, list):
                compact_info["method_count"] = len(cdata)
                compact_info["methods"] = [x.get("method") for x in cdata if isinstance(x, dict) and x.get("method")]
        except Exception as exc:
            compact_info["error"] = str(exc)

    cargo_versions: dict[str, str] = {}
    if cargo_path.exists():
        ctxt = cargo_path.read_text(encoding="utf-8", errors="replace")
        for pkg in ("grammers-client", "grammers-mtsender", "grammers-session", "grammers-tl-types", "tauri", "rusqlite"):
            m = re.search(rf'{re.escape(pkg)}\s*=\s*\{{[^}}]*version\s*=\s*"([^"]+)"', ctxt)
            if m:
                cargo_versions[pkg] = m.group(1)

    skills_info: dict[str, Any] = {"available": False}
    if skills_dir and skills_dir.exists():
        skills_info["available"] = True
        skills_info["skills_dir"] = str(skills_dir)

        mt_schema_path = skills_dir / "telegram-mtproto-api" / "references" / "tl_schema_latest.json"
        if mt_schema_path.exists():
            try:
                mt_json = json.loads(mt_schema_path.read_text(encoding="utf-8"))
                skills_info["mtproto_skill"] = {
                    "layer": mt_json.get("layer"),
                    "total_functions": mt_json.get("total_functions"),
                    "total_constructors": mt_json.get("total_constructors"),
                    "updated_at": mt_json.get("updated_at"),
                }
            except Exception as exc:
                skills_info["mtproto_skill_error"] = str(exc)

        analyze_cov_path = skills_dir / "telegram-mtproto-api" / "scripts" / "analyze_coverage.py"
        if analyze_cov_path.exists():
            ac_txt = analyze_cov_path.read_text(encoding="utf-8", errors="replace")
            has_legacy_electron = "electron/telegram" in ac_txt or 'os.path.join(workspace, "electron"' in ac_txt
            skills_info["analyze_coverage_legacy_electron_paths"] = has_legacy_electron

        bot_md_path = skills_dir / "telegram-bot-api" / "references" / "telegram_api_latest.md"
        if bot_md_path.exists():
            bhead = bot_md_path.read_text(encoding="utf-8", errors="replace")[:4000]
            m_bver = re.search(r"Bot API\s+([0-9]+\.[0-9]+(?:\.[0-9]+)?)", bhead)
            skills_info["bot_api_skill"] = {
                "latest_version": m_bver.group(1) if m_bver else None,
            }

    return {
        "api_tl": local_tl,
        "build_rs": build_rs_info,
        "compact_schema": {
            "exists": compact_info["exists"],
            "method_count": compact_info["method_count"],
            "methods_set_sample": compact_info["methods"][:10],
            "_all_methods": compact_info["methods"],
        },
        "cargo_versions": cargo_versions,
        "skills_cross_reference": skills_info,
    }


def compute_dual_diff(
    current: dict[str, Any],
    previous: dict[str, Any] | None,
    local_info: dict[str, Any],
) -> dict[str, Any]:
    curr_sources = current.get("sources", {})

    # 1. upstream_vs_previous
    if not previous:
        vs_prev: dict[str, Any] = {
            "baseline_initialized": True,
            "has_changes": False,
            "summary": "Initial baseline snapshot captured; no previous snapshot to diff.",
            "changes": {},
        }
    else:
        prev_sources = previous.get("sources", {})
        changes: dict[str, Any] = {}

        # Releases
        c_rel = (curr_sources.get("tdesktop_releases", {}).get("data") or {}).get("latest_tag")
        p_rel = (prev_sources.get("tdesktop_releases", {}).get("data") or {}).get("latest_tag")
        if c_rel and p_rel and c_rel != p_rel:
            changes["tdesktop_releases"] = {"previous": p_rel, "current": c_rel}

        # Changelog
        c_chg = (curr_sources.get("tdesktop_changelog", {}).get("data") or {}).get("latest_version")
        p_chg = (prev_sources.get("tdesktop_changelog", {}).get("data") or {}).get("latest_version")
        if c_chg and p_chg and c_chg != p_chg:
            changes["tdesktop_changelog"] = {"previous": p_chg, "current": c_chg}

        # API TL
        c_tl = curr_sources.get("tdesktop_api_tl", {}).get("data") or {}
        p_tl = prev_sources.get("tdesktop_api_tl", {}).get("data") or {}
        c_funcs = set((c_tl.get("functions") or {}).keys())
        p_funcs = set((p_tl.get("functions") or {}).keys())
        c_cons = set((c_tl.get("constructors") or {}).keys())
        p_cons = set((p_tl.get("constructors") or {}).keys())
        added_f = sorted(c_funcs - p_funcs)
        removed_f = sorted(p_funcs - c_funcs)
        added_c = sorted(c_cons - p_cons)
        removed_c = sorted(p_cons - c_cons)
        if (c_tl.get("layer") != p_tl.get("layer")) or added_f or removed_f or added_c or removed_c:
            changes["tdesktop_api_tl"] = {
                "previous_layer": p_tl.get("layer"),
                "current_layer": c_tl.get("layer"),
                "added_functions": added_f,
                "removed_functions": removed_f,
                "added_constructors_count": len(added_c),
                "removed_constructors_count": len(removed_c),
            }

        # Dockerfile pins
        c_pins = (curr_sources.get("tdesktop_submodules", {}).get("data") or {}).get("dockerfile_pins") or {}
        p_pins = (prev_sources.get("tdesktop_submodules", {}).get("data") or {}).get("dockerfile_pins") or {}
        pin_deltas = {}
        for k in sorted(set(c_pins.keys()) | set(p_pins.keys())):
            cv = (c_pins.get(k) or {}).get("pinned_ref")
            pv = (p_pins.get(k) or {}).get("pinned_ref")
            if cv != pv:
                pin_deltas[k] = {"previous": pv, "current": cv}
        if pin_deltas:
            changes["dockerfile_pins"] = pin_deltas

        # Git HEAD changes across modules, web clients, tdlib, mobile
        repo_deltas: dict[str, Any] = {}
        for sid, src_obj in curr_sources.items():
            cdata = src_obj.get("data") or {}
            pdata = (prev_sources.get(sid, {}) or {}).get("data") or {}
            if "repos" in cdata and "repos" in pdata:
                p_by_r = {r.get("repo"): r.get("head_sha") for r in pdata["repos"] if isinstance(r, dict)}
                for r in cdata["repos"]:
                    rname = r.get("repo")
                    if rname in p_by_r and p_by_r[rname] != r.get("head_sha"):
                        repo_deltas[f"{sid}:{rname}"] = {"previous": p_by_r[rname], "current": r.get("head_sha")}
            elif "head_sha" in cdata and "head_sha" in pdata and cdata.get("head_sha") != pdata.get("head_sha"):
                repo_deltas[sid] = {"previous": pdata.get("head_sha"), "current": cdata.get("head_sha")}
        if repo_deltas:
            changes["git_heads"] = repo_deltas

        # Bot API & Crates
        c_bot = (curr_sources.get("bot_api_docs", {}).get("data") or {}).get("latest_version")
        p_bot = (prev_sources.get("bot_api_docs", {}).get("data") or {}).get("latest_version")
        if c_bot and p_bot and c_bot != p_bot:
            changes["bot_api_docs"] = {"previous": p_bot, "current": c_bot}

        c_gr = ((curr_sources.get("crates_grammers", {}).get("data") or {}).get("grammers-client") or {}).get("max_stable_version")
        p_gr = ((prev_sources.get("crates_grammers", {}).get("data") or {}).get("grammers-client") or {}).get("max_stable_version")
        if c_gr and p_gr and c_gr != p_gr:
            changes["crates_grammers_client"] = {"previous": p_gr, "current": c_gr}

        vs_prev = {
            "baseline_initialized": False,
            "has_changes": bool(changes),
            "summary": f"{len(changes)} upstream category delta(s) detected." if changes else "No upstream deltas vs previous snapshot (idempotent).",
            "changes": changes,
        }

    # 2. upstream_vs_guidegram_local
    up_tl = curr_sources.get("tdesktop_api_tl", {}).get("data") or {}
    loc_tl = local_info.get("api_tl") or {}

    up_funcs: dict[str, str] = up_tl.get("functions") or {}
    loc_funcs: dict[str, str] = loc_tl.get("functions") or {}
    up_cons: dict[str, str] = up_tl.get("constructors") or {}
    loc_cons: dict[str, str] = loc_tl.get("constructors") or {}

    missing_funcs = sorted(set(up_funcs.keys()) - set(loc_funcs.keys()))
    extra_funcs = sorted(set(loc_funcs.keys()) - set(up_funcs.keys()))
    changed_func_ids = sorted(
        k for k in (set(up_funcs.keys()) & set(loc_funcs.keys())) if up_funcs[k] != loc_funcs[k]
    )

    missing_by_ns: dict[str, list[str]] = defaultdict(list)
    for fn in missing_funcs:
        ns = fn.split(".", 1)[0] if "." in fn else "root"
        missing_by_ns[ns].append(fn)

    up_ns_set = set((up_tl.get("namespaces") or {}).keys())
    loc_ns_set = set((loc_tl.get("namespaces") or {}).keys())
    missing_namespaces = sorted(up_ns_set - loc_ns_set)

    missing_cons_count = len(set(up_cons.keys()) - set(loc_cons.keys()))
    extra_cons_count = len(set(loc_cons.keys()) - set(up_cons.keys()))
    changed_cons_count = sum(1 for k in (set(up_cons.keys()) & set(loc_cons.keys())) if up_cons[k] != loc_cons[k])

    compact_methods = set(local_info.get("compact_schema", {}).get("_all_methods") or [])
    compact_missing_vs_local = sorted(set(loc_funcs.keys()) - compact_methods)
    compact_missing_vs_upstream = sorted(set(up_funcs.keys()) - compact_methods)

    pinned_grammers = (local_info.get("cargo_versions") or {}).get("grammers-client")
    upstream_grammers = ((curr_sources.get("crates_grammers", {}).get("data") or {}).get("grammers-client") or {}).get(
        "max_stable_version"
    )

    # Module pin drift summary (tdesktop Dockerfile pin vs upstream HEAD)
    module_drift: list[dict[str, Any]] = []
    for sid, src_obj in curr_sources.items():
        if not sid.startswith("module_"):
            continue
        for r in (src_obj.get("data") or {}).get("repos") or []:
            if r.get("dockerfile_pin") and r.get("head_sha"):
                module_drift.append(
                    {
                        "source_id": sid,
                        "repo": r["repo"],
                        "tdesktop_dockerfile_pin": r["dockerfile_pin"],
                        "upstream_head_sha": r["head_sha"],
                        "ahead_of_tdesktop_pin": r.get("ahead_of_tdesktop_pin", False),
                    }
                )

    skills_xref = local_info.get("skills_cross_reference") or {}

    vs_local = {
        "tl_schema": {
            "guidegram_layer": loc_tl.get("layer"),
            "upstream_layer": up_tl.get("layer"),
            "layer_delta": (up_tl.get("layer") - loc_tl.get("layer"))
            if (isinstance(up_tl.get("layer"), int) and isinstance(loc_tl.get("layer"), int))
            else None,
            "guidegram_functions": loc_tl.get("total_functions"),
            "upstream_functions": up_tl.get("total_functions"),
            "guidegram_constructors": loc_tl.get("total_constructors"),
            "upstream_constructors": up_tl.get("total_constructors"),
            "missing_namespaces_in_guidegram": missing_namespaces,
            "missing_functions_count": len(missing_funcs),
            "missing_functions_by_namespace": dict(sorted(missing_by_ns.items())),
            "extra_functions_in_guidegram": extra_funcs,
            "changed_function_crc_count": len(changed_func_ids),
            "changed_function_crc_sample": changed_func_ids[:25],
            "missing_constructors_count": missing_cons_count,
            "extra_constructors_count": extra_cons_count,
            "changed_constructor_crc_count": changed_cons_count,
        },
        "build_rs_codegen": {
            "def_has_generic_ref_active": local_info.get("build_rs", {}).get("has_def_has_generic_ref"),
            "invoke_generated_raw_rpc_active": local_info.get("build_rs", {}).get("has_invoke_generated_raw_rpc"),
            "guidegram_generic_filtered_count": loc_tl.get("generic_filtered_count"),
            "guidegram_raw_rpc_eligible_count": loc_tl.get("raw_rpc_eligible_count"),
            "upstream_generic_filtered_count": up_tl.get("generic_filtered_count"),
            "upstream_raw_rpc_eligible_count": up_tl.get("raw_rpc_eligible_count"),
            "note": (
                "src-tauri/build.rs filters generic_ref TL defs and emits match arms onto "
                "grammers_tl_types::functions::*; updating api.tl alone fails compilation unless "
                "grammers-tl-types matches the target TL layer."
            ),
        },
        "compact_schema_staleness": {
            "path": "scripts/mtprotoSchemaCompact.json",
            "compact_method_count": local_info.get("compact_schema", {}).get("method_count"),
            "missing_vs_local_api_tl": len(compact_missing_vs_local),
            "missing_vs_upstream_api_tl": len(compact_missing_vs_upstream),
            "is_stale_vs_upstream": len(compact_missing_vs_upstream) > 0,
        },
        "rust_crates": {
            "pinned_versions": local_info.get("cargo_versions"),
            "crates_io_grammers_client_latest": upstream_grammers,
            "grammers_client_drift": bool(pinned_grammers and upstream_grammers and pinned_grammers != upstream_grammers),
        },
        "tdesktop_latest_release": (curr_sources.get("tdesktop_releases", {}).get("data") or {}).get("latest_tag"),
        "bot_api_latest": (curr_sources.get("bot_api_docs", {}).get("data") or {}).get("latest_version"),
        "module_pin_vs_head_drift": module_drift,
        "skills_cross_reference": skills_xref,
    }

    return {
        "generated_at": utc_now_iso(),
        "upstream_vs_previous": vs_prev,
        "upstream_vs_guidegram_local": vs_local,
    }


def render_diff_markdown(snapshot: dict[str, Any], diff: dict[str, Any]) -> str:
    vs_prev = diff["upstream_vs_previous"]
    vs_loc = diff["upstream_vs_guidegram_local"]
    tl = vs_loc["tl_schema"]
    build_rs = vs_loc["build_rs_codegen"]
    compact = vs_loc["compact_schema_staleness"]
    crates = vs_loc["rust_crates"]
    sources = snapshot.get("sources", {})

    lines: list[str] = [
        "# Guidegram Upstream Telegram Tracking & Diff Report",
        "",
        f"- **Generated:** `{snapshot.get('generated_at')}`",
        f"- **Mode:** `{snapshot.get('mode')}`",
        f"- **Run Status:** `{snapshot.get('run_status')}`",
        f"- **Auth Fallback:** `{snapshot.get('auth_fallback') or 'none'}`",
        f"- **HTTP Stats:** `{json.dumps(snapshot.get('http_stats', {}))}`",
        "",
        "## 1. Upstream vs Previous Snapshot",
        "",
        f"- **Summary:** {vs_prev.get('summary')}",
    ]
    if vs_prev.get("has_changes"):
        lines.append("")
        lines.append("```json")
        lines.append(json.dumps(vs_prev.get("changes", {}), indent=2))
        lines.append("```")

    lines.extend(
        [
            "",
            "## 2. Upstream vs Guidegram Local Baseline",
            "",
            "| Layer / Artifact | Guidegram Local | Upstream Latest | Delta / Notes |",
            "|---|---|---|---|",
            f"| `api.tl` Layer | `Layer {tl.get('guidegram_layer')}` ({tl.get('guidegram_functions')} fns / {tl.get('guidegram_constructors')} types) | `Layer {tl.get('upstream_layer')}` ({tl.get('upstream_functions')} fns / {tl.get('upstream_constructors')} types) | `+{tl.get('layer_delta')}` layers; `{tl.get('missing_functions_count')}` missing fns, `{tl.get('changed_function_crc_count')}` changed CRCs |",
            f"| `build.rs` raw RPC | `{build_rs.get('guidegram_raw_rpc_eligible_count')}` eligible (`{build_rs.get('guidegram_generic_filtered_count')}` generic filtered) | `{build_rs.get('upstream_raw_rpc_eligible_count')}` eligible (`{build_rs.get('upstream_generic_filtered_count')}` generic filtered) | `def_has_generic_ref={build_rs.get('def_has_generic_ref_active')}` (requires `grammers-tl-types` sync) |",
            f"| `mtprotoSchemaCompact.json` | `{compact.get('compact_method_count')}` methods | `{tl.get('upstream_functions')}` upstream fns | Stale vs upstream by `{compact.get('missing_vs_upstream_api_tl')}` methods |",
            f"| `grammers-client` | `{crates.get('pinned_versions', {}).get('grammers-client')}` | `{crates.get('crates_io_grammers_client_latest')}` | Drift: `{crates.get('grammers_client_drift')}` |",
            f"| `tdesktop` Release | `Guidegram 3.0.0-rc.6` | `{vs_loc.get('tdesktop_latest_release')}` | See desktop changelog & client modules below |",
            f"| Bot API Docs | — | `Bot API {vs_loc.get('bot_api_latest')}` | HTML widgets (`sendWidget`), `setMySettings`, `BotFullInfo` |",
            "",
        ]
    )

    if tl.get("missing_namespaces_in_guidegram"):
        lines.append(f"- **Missing TL Namespaces in Guidegram:** `{', '.join(tl['missing_namespaces_in_guidegram'])}`")
    if tl.get("missing_functions_by_namespace"):
        lines.append("- **Missing TL Functions by Namespace:**")
        for ns, fns in tl["missing_functions_by_namespace"].items():
            sample = ", ".join(fns[:6]) + (" ..." if len(fns) > 6 else "")
            lines.append(f"  - `{ns}` ({len(fns)}): `{sample}`")

    skills_xref = vs_loc.get("skills_cross_reference") or {}
    if skills_xref.get("available"):
        lines.extend(["", "### Skills Cross-Reference (`--skills-dir`)", ""])
        if "mtproto_skill" in skills_xref:
            ms = skills_xref["mtproto_skill"]
            lines.append(
                f"- `telegram-mtproto-api`: Layer `{ms.get('layer')}`, `{ms.get('total_functions')}` functions, `{ms.get('total_constructors')}` constructors"
            )
        if "analyze_coverage_legacy_electron_paths" in skills_xref:
            lines.append(
                f"- `analyze_coverage.py` legacy `electron/` path dependency: `{skills_xref['analyze_coverage_legacy_electron_paths']}` (misses Tauri v2 `src-tauri/src/` & `src/platform/api/`)"
            )
        if "bot_api_skill" in skills_xref:
            lines.append(f"- `telegram-bot-api` reference version: `Bot API {skills_xref['bot_api_skill'].get('latest_version')}`")

    # Non-TL Desktop Changelog & Client Modules
    chg_blocks = ((sources.get("tdesktop_changelog") or {}).get("data") or {}).get("blocks") or []
    if chg_blocks:
        lines.extend(["", "## 3. Recent `tdesktop` Changelog Highlights", ""])
        for blk in chg_blocks[:4]:
            lines.append(f"### v{blk.get('version')} ({blk.get('date_or_note')})")
            for b in blk.get("bullets", [])[:12]:
                lines.append(f"- {b}")
            lines.append("")

    lines.extend(["## 4. Client Modules (`tdesktop` Dockerfile Pins vs Upstream `HEAD`)", ""])
    lines.append("| Source | Repo | Default Branch | `tdesktop` Pin | Upstream `HEAD` | Ahead of Pin? |")
    lines.append("|---|---|---|---|---|---|")
    for sid, sobj in sources.items():
        if not sid.startswith("module_"):
            continue
        for r in (sobj.get("data") or {}).get("repos") or []:
            pin_short = (r.get("dockerfile_pin") or "—")[:10]
            head_short = (r.get("head_sha") or "—")[:10]
            lines.append(
                f"| `{sid}` | `{r.get('repo')}` | `{r.get('default_branch')}` | `{pin_short}` | `{head_short}` | `{r.get('ahead_of_tdesktop_pin')}` |"
            )

    lines.extend(["", "## 5. Peer Clients, TDLib & Mobile/UWP Radar", ""])
    weba = (sources.get("client_weba") or {}).get("data") or {}
    webk = (sources.get("client_webk") or {}).get("data") or {}
    tdlib = (sources.get("engine_tdlib") or {}).get("data") or {}
    lines.append(
        f"- **WebA (`Ajaxy/telegram-tt`):** tag `{weba.get('latest_tag')}`, pkg `{weba.get('package_version')}`, branch `{weba.get('default_branch')}` (`{(weba.get('head_sha') or '')[:10]}`)"
    )
    lines.append(
        f"- **WebK (`morethanwords/tweb`):** pkg `{webk.get('package_version')}`, branch `{webk.get('default_branch')}` (`{(webk.get('head_sha') or '')[:10]}`)"
    )
    lines.append(
        f"- **TDLib (`tdlib/td`):** v`{tdlib.get('tdlib_version')}`, `td_api.tl` `{tdlib.get('td_api_stats')}`, branch `{tdlib.get('default_branch')}` (`{(tdlib.get('head_sha') or '')[:10]}`)"
    )
    for r in ((sources.get("clients_mobile_uwp") or {}).get("data") or {}).get("repos") or []:
        lines.append(f"- **`{r.get('repo')}`:** branch `{r.get('default_branch')}` (`{(r.get('head_sha') or '')[:10]}`)")

    return "\n".join(lines) + "\n"


def _compact_snapshot_for_write(snapshot: dict[str, Any]) -> dict[str, Any]:
    """Keep full parsed functions/constructors in snapshot for 304 cache & diffing."""
    return snapshot


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Guidegram multi-source upstream Telegram tracker")
    parser.add_argument("--mode", choices=["live", "offline-fixtures"], default="live")
    parser.add_argument("--fixtures-dir", type=str, default=None)
    parser.add_argument("--state", type=str, default="_internal/reports/telegram_tracker_state.json")
    parser.add_argument("--out-dir", type=str, default="_internal/reports")
    parser.add_argument(
        "--skills-dir",
        type=str,
        default=r"C:\Users\ersha\.gemini\config\skills",
        help="Optional skills directory for cross-referencing",
    )
    parser.add_argument("--no-auth", action="store_true", help="Skip GITHUB_TOKEN/GH_TOKEN entirely")
    parser.add_argument("--json", action="store_true", help="Print compact JSON summary to stdout")
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    t_start = time.perf_counter()
    args = parse_args(argv)
    repo_root = Path(__file__).resolve().parent.parent

    state_path = Path(args.state)
    if not state_path.is_absolute():
        state_path = repo_root / state_path

    out_dir = Path(args.out_dir)
    if not out_dir.is_absolute():
        out_dir = repo_root / out_dir
    out_dir.mkdir(parents=True, exist_ok=True)

    fixtures_dir = Path(args.fixtures_dir) if args.fixtures_dir else None
    if fixtures_dir and not fixtures_dir.is_absolute():
        fixtures_dir = repo_root / fixtures_dir

    skills_dir = Path(args.skills_dir) if args.skills_dir else None

    warnings: list[str] = []

    state, state_recovered = load_json_with_recovery(state_path, warnings)
    if state is None:
        state = {"version": 1, "http_cache": {}, "last_run_at": None, "last_run_status": None}

    snapshot_path = out_dir / "telegram_upstream_snapshot.json"
    prev_snapshot_path = out_dir / "telegram_upstream_snapshot.prev.json"
    diff_json_path = out_dir / "telegram_upstream_diff.json"
    diff_md_path = out_dir / "telegram_upstream_diff.md"

    existing_snapshot, snap_recovered = load_json_with_recovery(snapshot_path, warnings)
    existing_prev, prev_recovered = load_json_with_recovery(prev_snapshot_path, warnings)

    fetcher = HttpFetcher(state=state, use_auth=not args.no_auth)
    sources = collect_all_sources(
        mode=args.mode,
        fetcher=fetcher,
        prev_snapshot=existing_snapshot,
        fixtures_dir=fixtures_dir,
    )

    critical_failed = all(sources.get(cid, {}).get("status") == "degraded" for cid in CRITICAL_SOURCES)
    degraded_sources = [sid for sid, sobj in sources.items() if sobj.get("status") == "degraded"]
    partial_sources = [sid for sid, sobj in sources.items() if sobj.get("status") == "partial"]

    if critical_failed:
        run_status = "degraded_critical"
    elif degraded_sources or partial_sources:
        run_status = "degraded_partial"
    else:
        run_status = "ok"

    # Rotate snapshot -> .prev.json ONLY when critical sources did NOT all fail
    prev_for_diff = existing_prev
    if existing_snapshot is not None and not critical_failed:
        atomic_write_json(prev_snapshot_path, existing_snapshot)
        prev_for_diff = existing_snapshot

    elapsed_ms = round((time.perf_counter() - t_start) * 1000, 1)
    snapshot = {
        "schema_version": 1,
        "generated_at": utc_now_iso(),
        "mode": args.mode,
        "run_status": run_status,
        "elapsed_ms": elapsed_ms,
        "auth_fallback": fetcher.auth_fallback,
        "http_stats": fetcher.stats,
        "warnings": warnings,
        "recovered_corrupt_files": {
            "state": state_recovered,
            "snapshot": snap_recovered,
            "prev_snapshot": prev_recovered,
        },
        "source_count": len(sources),
        "degraded_sources": degraded_sources,
        "partial_sources": partial_sources,
        "sources": sources,
    }

    local_info = inspect_guidegram_local(repo_root, skills_dir)
    diff = compute_dual_diff(snapshot, prev_for_diff, local_info)

    # Atomic persistence
    atomic_write_json(snapshot_path, _compact_snapshot_for_write(snapshot))
    atomic_write_json(diff_json_path, diff)
    atomic_write_text(diff_md_path, render_diff_markdown(snapshot, diff))

    state["last_run_at"] = snapshot["generated_at"]
    state["last_run_status"] = run_status
    state["last_auth_fallback"] = fetcher.auth_fallback
    atomic_write_json(state_path, state)

    compact_summary = {
        "run_status": run_status,
        "mode": args.mode,
        "generated_at": snapshot["generated_at"],
        "elapsed_ms": elapsed_ms,
        "auth_fallback": fetcher.auth_fallback,
        "http_stats": fetcher.stats,
        "source_count": len(sources),
        "degraded_sources": degraded_sources,
        "partial_sources": partial_sources,
        "warnings": warnings,
        "upstream_vs_previous": {
            "baseline_initialized": diff["upstream_vs_previous"]["baseline_initialized"],
            "has_changes": diff["upstream_vs_previous"]["has_changes"],
            "summary": diff["upstream_vs_previous"]["summary"],
        },
        "upstream_vs_guidegram_local": {
            "guidegram_layer": diff["upstream_vs_guidegram_local"]["tl_schema"]["guidegram_layer"],
            "upstream_layer": diff["upstream_vs_guidegram_local"]["tl_schema"]["upstream_layer"],
            "missing_functions_count": diff["upstream_vs_guidegram_local"]["tl_schema"]["missing_functions_count"],
            "tdesktop_latest_release": diff["upstream_vs_guidegram_local"]["tdesktop_latest_release"],
            "bot_api_latest": diff["upstream_vs_guidegram_local"]["bot_api_latest"],
            "grammers_client_pinned": diff["upstream_vs_guidegram_local"]["rust_crates"]["pinned_versions"].get(
                "grammers-client"
            ),
            "grammers_client_latest": diff["upstream_vs_guidegram_local"]["rust_crates"][
                "crates_io_grammers_client_latest"
            ],
        },
        "outputs": {
            "state": str(state_path),
            "snapshot": str(snapshot_path),
            "prev_snapshot": str(prev_snapshot_path) if prev_snapshot_path.exists() else None,
            "diff_json": str(diff_json_path),
            "diff_md": str(diff_md_path),
        },
    }

    if args.json:
        print(json.dumps(compact_summary, indent=2, ensure_ascii=False))
    else:
        print(
            f"[telegram_upstream_tracker] status={run_status} elapsed={elapsed_ms}ms "
            f"layer={compact_summary['upstream_vs_guidegram_local']['guidegram_layer']}->"
            f"{compact_summary['upstream_vs_guidegram_local']['upstream_layer']} "
            f"tdesktop={compact_summary['upstream_vs_guidegram_local']['tdesktop_latest_release']} "
            f"bot_api={compact_summary['upstream_vs_guidegram_local']['bot_api_latest']}"
        )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
