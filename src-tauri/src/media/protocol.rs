use crate::mtproto::client_pool::MtprotoPool;
use crate::security::safe_fs::StorageGuardrails;
use crate::storage::locator::DataPaths;
use serde_json::{json, Value};
use std::collections::HashMap;
use std::fs::File;
use std::io::{Read, Seek, SeekFrom};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Arc, Mutex as StdMutex, OnceLock};
use std::time::{Duration, Instant, SystemTime};
use tauri::http::{header, Method, Request, Response, StatusCode};
use url::Url;

const MAX_INDEXED_AVATAR_DIRS: usize = 16;
const AVATAR_DIR_RESCAN_TTL: Duration = Duration::from_secs(30);

struct AvatarDirIndex {
    dir_mtime: Option<SystemTime>,
    built_at: Instant,
    by_clean_id: HashMap<String, PathBuf>,
}

static AVATAR_DIR_INDEXES: OnceLock<StdMutex<HashMap<PathBuf, AvatarDirIndex>>> = OnceLock::new();

fn avatar_dir_indexes() -> &'static StdMutex<HashMap<PathBuf, AvatarDirIndex>> {
    AVATAR_DIR_INDEXES.get_or_init(|| StdMutex::new(HashMap::new()))
}

fn build_avatar_dir_index(avatars_dir: &Path, dir_mtime: Option<SystemTime>) -> AvatarDirIndex {
    let exts = [".jpg", ".jpeg", ".png", ".webp", ".mp4", ""];
    let mut by_clean_id = HashMap::new();
    if let Ok(entries) = std::fs::read_dir(avatars_dir) {
        for entry in entries.flatten() {
            let path = entry.path();
            if !path.is_file() {
                continue;
            }
            let Some(name) = path.file_name().and_then(|n| n.to_str()) else {
                continue;
            };
            let Some(rest) = name.strip_prefix("avatar_") else {
                continue;
            };
            let mut stem = rest;
            for ext in &exts {
                if !ext.is_empty() && rest.ends_with(ext) {
                    stem = &rest[..rest.len() - ext.len()];
                    break;
                }
            }
            for (idx, ch) in stem.char_indices() {
                if ch == '_' && idx > 0 {
                    let clean_suffix = &stem[idx + 1..];
                    if !clean_suffix.is_empty() {
                        by_clean_id
                            .entry(clean_suffix.to_string())
                            .or_insert_with(|| path.clone());
                    }
                }
            }
        }
    }
    AvatarDirIndex {
        dir_mtime,
        built_at: Instant::now(),
        by_clean_id,
    }
}

pub fn register_avatar_cache_entry(avatars_dir: &Path, clean_id: &str, file_path: &Path) {
    let clean = StorageGuardrails::sanitize_filename(clean_id, "");
    if clean.is_empty() {
        return;
    }
    if let Ok(mut guard) = avatar_dir_indexes().lock() {
        if let Some(index) = guard.get_mut(avatars_dir) {
            index.by_clean_id.insert(clean, file_path.to_path_buf());
        }
    }
}

fn lookup_indexed_avatar(avatars_dir: &Path, clean_id: &str) -> Option<PathBuf> {
    let current_mtime = std::fs::metadata(avatars_dir)
        .ok()
        .and_then(|m| m.modified().ok());

    {
        if let Ok(guard) = avatar_dir_indexes().lock() {
            if let Some(index) = guard.get(avatars_dir) {
                let mtime_matches = current_mtime.is_some() && index.dir_mtime == current_mtime;
                let within_ttl = index.built_at.elapsed() < AVATAR_DIR_RESCAN_TTL;
                if mtime_matches || (current_mtime.is_none() && within_ttl) {
                    if let Some(path) = index.by_clean_id.get(clean_id) {
                        if path.is_file() {
                            return Some(path.clone());
                        }
                    } else {
                        return None;
                    }
                }
            }
        }
    }

    let rebuilt = build_avatar_dir_index(avatars_dir, current_mtime);
    let found = rebuilt.by_clean_id.get(clean_id).cloned();
    if let Ok(mut guard) = avatar_dir_indexes().lock() {
        if guard.len() >= MAX_INDEXED_AVATAR_DIRS && !guard.contains_key(avatars_dir) {
            guard.clear();
        }
        guard.insert(avatars_dir.to_path_buf(), rebuilt);
    }
    found.filter(|p| p.is_file())
}

static MEDIA_TOTAL_REQUESTS: AtomicU64 = AtomicU64::new(0);
static MEDIA_RANGE_REQUESTS: AtomicU64 = AtomicU64::new(0);
static MEDIA_FULL_REQUESTS: AtomicU64 = AtomicU64::new(0);
static MEDIA_UNSATISFIABLE_RANGES: AtomicU64 = AtomicU64::new(0);
static MEDIA_ACTIVE_STREAMS: AtomicU64 = AtomicU64::new(0);

struct ActiveStreamGuard;

impl ActiveStreamGuard {
    fn enter() -> Self {
        MEDIA_ACTIVE_STREAMS.fetch_add(1, Ordering::Relaxed);
        Self
    }
}

impl Drop for ActiveStreamGuard {
    fn drop(&mut self) {
        MEDIA_ACTIVE_STREAMS.fetch_sub(1, Ordering::Relaxed);
    }
}

pub fn media_stream_telemetry_json() -> Value {
    json!({
        "protocol": "guidegram-media",
        "rangeRequestsSupported": true,
        "totalRequests": MEDIA_TOTAL_REQUESTS.load(Ordering::Relaxed),
        "rangeRequests": MEDIA_RANGE_REQUESTS.load(Ordering::Relaxed),
        "fullRequests": MEDIA_FULL_REQUESTS.load(Ordering::Relaxed),
        "unsatisfiableRanges": MEDIA_UNSATISFIABLE_RANGES.load(Ordering::Relaxed),
        "activeStreams": MEDIA_ACTIVE_STREAMS.load(Ordering::Relaxed),
    })
}

fn with_cors_headers(builder: tauri::http::response::Builder) -> tauri::http::response::Builder {
    builder
        .header(header::ACCESS_CONTROL_ALLOW_ORIGIN, "*")
        .header(header::ACCESS_CONTROL_ALLOW_METHODS, "GET, HEAD, OPTIONS")
        .header(
            header::ACCESS_CONTROL_ALLOW_HEADERS,
            "Range, Content-Type, Accept",
        )
        .header(
            header::ACCESS_CONTROL_EXPOSE_HEADERS,
            "Content-Range, Content-Length, Accept-Ranges, Content-Type",
        )
}

fn cors_preflight_response() -> Response<Vec<u8>> {
    with_cors_headers(Response::builder().status(StatusCode::NO_CONTENT))
        .body(Vec::new())
        .unwrap_or_else(|_| Response::new(Vec::new()))
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct RangeBounds {
    pub start: u64,
    pub end: u64,
    pub chunk_size: u64,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum RangeParseResult {
    FullContent,
    PartialContent(RangeBounds),
    Unsatisfiable { reason: String },
}

pub fn get_mime_type(file_path: &Path) -> &'static str {
    let ext = file_path
        .extension()
        .and_then(|e| e.to_str())
        .map(|s| s.to_ascii_lowercase())
        .unwrap_or_default();

    match ext.as_str() {
        "mp4" | "m4v" => "video/mp4",
        "webm" => "video/webm",
        "mkv" => "video/x-matroska",
        "mov" => "video/quicktime",
        "ogg" => "audio/ogg",
        "opus" => "audio/ogg; codecs=opus",
        "mp3" => "audio/mpeg",
        "m4a" => "audio/mp4",
        "aac" => "audio/aac",
        "flac" => "audio/flac",
        "wav" => "audio/wav",
        "jpg" | "jpeg" => "image/jpeg",
        "png" => "image/png",
        "webp" => "image/webp",
        "gif" => "image/gif",
        "svg" => "image/svg+xml",
        "tgs" => "application/x-tgsticker",
        "pdf" => "application/pdf",
        "json" => "application/json",
        "txt" => "text/plain; charset=utf-8",
        "zip" => "application/zip",
        _ => "application/octet-stream",
    }
}

pub fn parse_range_header(range_header: Option<&str>, total_size: u64) -> RangeParseResult {
    let Some(raw) = range_header else {
        return RangeParseResult::FullContent;
    };
    let trimmed = raw.trim();
    if trimmed.is_empty() || !trimmed.starts_with("bytes=") {
        return RangeParseResult::FullContent;
    }
    if total_size == 0 {
        return RangeParseResult::Unsatisfiable {
            reason: "File is empty".to_string(),
        };
    }

    let byte_range_set = trimmed[6..].trim();
    let first_range = byte_range_set.split(',').next().unwrap_or("").trim();
    let Some((start_raw, end_raw)) = first_range.split_once('-') else {
        return RangeParseResult::Unsatisfiable {
            reason: "Malformed range format".to_string(),
        };
    };
    let start_str = start_raw.trim();
    let end_str = end_raw.trim();

    let (start, end) = if start_str.is_empty() && !end_str.is_empty() {
        let Ok(suffix_len) = end_str.parse::<u64>() else {
            return RangeParseResult::Unsatisfiable {
                reason: "Invalid suffix length".to_string(),
            };
        };
        if suffix_len == 0 {
            return RangeParseResult::Unsatisfiable {
                reason: "Zero suffix length".to_string(),
            };
        }
        let s = total_size.saturating_sub(suffix_len);
        (s, total_size - 1)
    } else if !start_str.is_empty() && end_str.is_empty() {
        let Ok(s) = start_str.parse::<u64>() else {
            return RangeParseResult::Unsatisfiable {
                reason: "Invalid start offset".to_string(),
            };
        };
        (s, total_size - 1)
    } else if !start_str.is_empty() && !end_str.is_empty() {
        let (Ok(s), Ok(e)) = (start_str.parse::<u64>(), end_str.parse::<u64>()) else {
            return RangeParseResult::Unsatisfiable {
                reason: "Non-numeric range offsets".to_string(),
            };
        };
        (s, e)
    } else {
        return RangeParseResult::Unsatisfiable {
            reason: "Empty range specifier".to_string(),
        };
    };

    if start >= total_size || start > end {
        return RangeParseResult::Unsatisfiable {
            reason: format!("Range out of bounds: start={start}, end={end}, total={total_size}"),
        };
    }

    let bounded_end = end.min(total_size - 1);
    let chunk_size = bounded_end - start + 1;
    RangeParseResult::PartialContent(RangeBounds {
        start,
        end: bounded_end,
        chunk_size,
    })
}

/// Decodes custom protocol URLs across all Electron/WebView2 conventions:
/// - `guidegram-media://local/<path>`
/// - `guidegram-media://<drive>:/<path>` or `guidegram-media://<drive>/<path>`
/// - `guidegram-media://host?path=<encoded>`
/// - `http(s)://guidegram-media.localhost/...` (Windows WebView2 custom scheme rewrite)
pub fn resolve_media_url_to_path(url_str: &str) -> Result<PathBuf, String> {
    // Normalize Windows WebView2 rewritten URLs (`http(s)://guidegram-media.localhost/...`)
    let normalized_url = if let Ok(parsed) = Url::parse(url_str) {
        if let Some(host) = parsed.host_str() {
            if host.eq_ignore_ascii_case("guidegram-media.localhost") {
                let path_part = parsed.path().trim_start_matches('/');
                let query_part = parsed
                    .query()
                    .map(|q| format!("?{q}"))
                    .unwrap_or_default();
                format!("guidegram-media://{path_part}{query_part}")
            } else {
                url_str.to_string()
            }
        } else {
            url_str.to_string()
        }
    } else {
        url_str.to_string()
    };

    let parsed =
        Url::parse(&normalized_url).map_err(|e| format!("Invalid media URL '{url_str}': {e}"))?;

    let query_path = parsed.query().and_then(|q| {
        q.split('&').find_map(|pair| {
            let (k, v) = pair.split_once('=')?;
            if k == "path" {
                Some(percent_decode(v))
            } else {
                None
            }
        })
    });

    let mut decoded_path = if let Some(path_val) = query_path {
        path_val
    } else {
        let host = parsed.host_str().unwrap_or("");
        let raw_path = percent_decode(parsed.path());

        if parsed.path().is_empty() && !host.is_empty() {
            // Handles `guidegram-media://<percent_encoded_full_path>` (e.g. `guidegram-media://C%3A%2F...`)
            let after_scheme = normalized_url
                .split_once("://")
                .map(|(_, rest)| rest)
                .unwrap_or("");
            let raw_authority = after_scheme.split(['?', '#']).next().unwrap_or("");
            let decoded_auth = percent_decode(raw_authority);
            if decoded_auth.contains('/') || decoded_auth.contains('\\') || decoded_auth.contains(':') {
                decoded_auth
            } else {
                percent_decode(host)
            }
        } else if host.eq_ignore_ascii_case("local") {
            if cfg!(target_os = "windows") {
                raw_path.trim_start_matches('/').to_string()
            } else {
                raw_path
            }
        } else if host.eq_ignore_ascii_case("localhost") {
            let trimmed = raw_path.trim_start_matches('/');
            let stripped = if let Some(rest) = trimmed.strip_prefix("local/") {
                rest
            } else if trimmed.eq_ignore_ascii_case("local") {
                ""
            } else {
                trimmed
            };
            if cfg!(target_os = "windows") {
                stripped.trim_start_matches('/').to_string()
            } else if stripped.starts_with('/') || stripped.is_empty() {
                stripped.to_string()
            } else {
                format!("/{stripped}")
            }
        } else if host.len() == 1 && host.chars().all(|c| c.is_ascii_alphabetic()) {
            format!("{host}:{raw_path}")
        } else if host.len() == 2
            && host.chars().next().is_some_and(|c| c.is_ascii_alphabetic())
            && host.ends_with(':')
        {
            format!("{host}{raw_path}")
        } else if !host.is_empty() && raw_path.starts_with('/') {
            // Handles e.g. guidegram-media://C:/... where URL parsed host/path differently
            if host.contains(':') {
                format!("{host}{raw_path}")
            } else if cfg!(target_os = "windows") {
                raw_path.trim_start_matches('/').to_string()
            } else {
                raw_path
            }
        } else if cfg!(target_os = "windows") {
            raw_path.trim_start_matches('/').to_string()
        } else {
            // Preserve leading '/' on POSIX for e.g. `guidegram-media:///abs/path`
            raw_path
        }
    };

    if cfg!(target_os = "windows") {
        let trimmed = decoded_path.trim_start_matches('/');
        let bytes = trimmed.as_bytes();
        if bytes.len() >= 2 && bytes[0].is_ascii_alphabetic() && bytes[1] == b':' {
            decoded_path = trimmed.to_string();
        } else if bytes.len() >= 2 && bytes[0].is_ascii_alphabetic() && bytes[1] == b'/' {
            decoded_path = format!("{}:/{}", bytes[0] as char, &trimmed[2..]);
        }
    } else if !decoded_path.starts_with('/') && !decoded_path.is_empty() {
        // Keep POSIX absolute paths rooted when coming from guidegram-media://local/var/...
        if normalized_url.starts_with("guidegram-media://local/") || normalized_url.contains("localhost/") {
            decoded_path = format!("/{decoded_path}");
        }
    }

    if decoded_path.trim().is_empty() {
        return Err("Empty resolved media path".to_string());
    }

    Ok(PathBuf::from(decoded_path))
}

fn hex_nibble(b: u8) -> Option<u8> {
    match b {
        b'0'..=b'9' => Some(b - b'0'),
        b'a'..=b'f' => Some(b - b'a' + 10),
        b'A'..=b'F' => Some(b - b'A' + 10),
        _ => None,
    }
}

fn percent_decode(input: &str) -> String {
    let bytes = input.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%' && i + 2 < bytes.len() {
            if let (Some(hi), Some(lo)) = (hex_nibble(bytes[i + 1]), hex_nibble(bytes[i + 2])) {
                out.push((hi << 4) | lo);
                i += 3;
                continue;
            }
        }
        out.push(bytes[i]);
        i += 1;
    }
    String::from_utf8_lossy(&out).into_owned()
}

pub fn build_media_file_response(
    file_path: &Path,
    range_header: Option<&str>,
) -> Response<Vec<u8>> {
    let Ok(meta) = std::fs::metadata(file_path) else {
        return simple_text_response(StatusCode::NOT_FOUND, "Media file not found");
    };
    if !meta.is_file() {
        return simple_text_response(StatusCode::NOT_FOUND, "Media file not found");
    }

    let total_size = meta.len();
    let content_type = get_mime_type(file_path);

    match parse_range_header(range_header, total_size) {
        RangeParseResult::Unsatisfiable { .. } => {
            MEDIA_UNSATISFIABLE_RANGES.fetch_add(1, Ordering::Relaxed);
            with_cors_headers(
                Response::builder()
                    .status(StatusCode::RANGE_NOT_SATISFIABLE)
                    .header(header::CONTENT_RANGE, format!("bytes */{total_size}"))
                    .header(header::ACCEPT_RANGES, "bytes"),
            )
            .body(b"Requested Range Not Satisfiable".to_vec())
            .unwrap_or_else(|_| Response::new(Vec::new()))
        }

        RangeParseResult::PartialContent(bounds) => {
            MEDIA_RANGE_REQUESTS.fetch_add(1, Ordering::Relaxed);
            let mut file = match File::open(file_path) {
                Ok(f) => f,
                Err(_) => return simple_text_response(StatusCode::NOT_FOUND, "Media file not found"),
            };
            if file.seek(SeekFrom::Start(bounds.start)).is_err() {
                return simple_text_response(StatusCode::INTERNAL_SERVER_ERROR, "Media seek failed");
            }
            let mut buf = vec![0u8; bounds.chunk_size as usize];
            if file.read_exact(&mut buf).is_err() {
                return simple_text_response(StatusCode::INTERNAL_SERVER_ERROR, "Media read failed");
            }
            with_cors_headers(
                Response::builder()
                    .status(StatusCode::PARTIAL_CONTENT)
                    .header(header::CONTENT_TYPE, content_type)
                    .header(
                        header::CONTENT_RANGE,
                        format!("bytes {}-{}/{}", bounds.start, bounds.end, total_size),
                    )
                    .header(header::ACCEPT_RANGES, "bytes")
                    .header(header::CONTENT_LENGTH, bounds.chunk_size.to_string())
                    .header(header::CACHE_CONTROL, "private, max-age=3600"),
            )
            .body(buf)
            .unwrap_or_else(|_| Response::new(Vec::new()))
        }

        RangeParseResult::FullContent => {
            MEDIA_FULL_REQUESTS.fetch_add(1, Ordering::Relaxed);
            let Ok(bytes) = std::fs::read(file_path) else {
                return simple_text_response(StatusCode::NOT_FOUND, "Media file not found");
            };
            with_cors_headers(
                Response::builder()
                    .status(StatusCode::OK)
                    .header(header::CONTENT_TYPE, content_type)
                    .header(header::CONTENT_LENGTH, total_size.to_string())
                    .header(header::ACCEPT_RANGES, "bytes")
                    .header(header::CACHE_CONTROL, "private, max-age=3600"),
            )
            .body(bytes)
            .unwrap_or_else(|_| Response::new(Vec::new()))
        }
    }
}

pub fn handle_guidegram_media_request(
    request: &Request<Vec<u8>>,
    guardrails: &StorageGuardrails,
) -> Response<Vec<u8>> {
    if request.method() == Method::OPTIONS {
        return cors_preflight_response();
    }
    MEDIA_TOTAL_REQUESTS.fetch_add(1, Ordering::Relaxed);
    let _stream_guard = ActiveStreamGuard::enter();

    let url_str = request.uri().to_string();
    let Ok(decoded_path) = resolve_media_url_to_path(&url_str) else {
        return simple_text_response(StatusCode::BAD_REQUEST, "Invalid media URL");
    };

    if !guardrails.is_path_within_authorized_bounds(&decoded_path) {
        return simple_text_response(
            StatusCode::FORBIDDEN,
            "Access Denied: Path outside authorized storage bounds",
        );
    }

    if !decoded_path.exists() {
        return simple_text_response(StatusCode::NOT_FOUND, "Media file not found");
    }

    let range_header = request
        .headers()
        .get(header::RANGE)
        .and_then(|v| v.to_str().ok());

    build_media_file_response(&decoded_path, range_header)
}

pub async fn handle_guidegram_stream_request(
    request: &Request<Vec<u8>>,
    guardrails: &StorageGuardrails,
    pool: Option<&Arc<MtprotoPool>>,
) -> Response<Vec<u8>> {
    if request.method() == Method::OPTIONS {
        return cors_preflight_response();
    }
    MEDIA_TOTAL_REQUESTS.fetch_add(1, Ordering::Relaxed);
    let _stream_guard = ActiveStreamGuard::enter();

    let url_str = request.uri().to_string();
    let Some(target) = crate::mtproto::media_stream::parse_stream_url(&url_str) else {
        return simple_text_response(StatusCode::BAD_REQUEST, "Invalid stream URL");
    };
    let Some(pool) = pool else {
        return simple_text_response(StatusCode::SERVICE_UNAVAILABLE, "MTProto runtime unavailable");
    };

    let range_header = request
        .headers()
        .get(header::RANGE)
        .and_then(|v| v.to_str().ok());

    match crate::mtproto::media_stream::resolve_media_stream_range(pool, &target, range_header).await
    {
        crate::mtproto::media_stream::StreamResolveOutcome::CachedFile(local_path) => {
            if !guardrails.is_path_within_authorized_bounds(&local_path) {
                return simple_text_response(StatusCode::FORBIDDEN, "Access Denied");
            }
            build_media_file_response(&local_path, range_header)
        }
        crate::mtproto::media_stream::StreamResolveOutcome::RangeNotSatisfiable { total_size } => {
            MEDIA_UNSATISFIABLE_RANGES.fetch_add(1, Ordering::Relaxed);
            with_cors_headers(
                Response::builder()
                    .status(StatusCode::RANGE_NOT_SATISFIABLE)
                    .header(header::CONTENT_RANGE, format!("bytes */{total_size}"))
                    .header(header::ACCEPT_RANGES, "bytes"),
            )
            .body(b"Requested Range Not Satisfiable".to_vec())
            .unwrap_or_else(|_| Response::new(Vec::new()))
        }
        crate::mtproto::media_stream::StreamResolveOutcome::RangeSlice {
            bytes,
            start,
            end,
            total_size,
            mime_type,
            is_partial,
        } => {
            if is_partial {
                MEDIA_RANGE_REQUESTS.fetch_add(1, Ordering::Relaxed);
            } else {
                MEDIA_FULL_REQUESTS.fetch_add(1, Ordering::Relaxed);
            }
            let status = if is_partial {
                StatusCode::PARTIAL_CONTENT
            } else {
                StatusCode::OK
            };
            let mut builder = with_cors_headers(
                Response::builder()
                    .status(status)
                    .header(header::CONTENT_TYPE, mime_type)
                    .header(header::ACCEPT_RANGES, "bytes")
                    .header(header::CONTENT_LENGTH, bytes.len().to_string())
                    .header(header::CACHE_CONTROL, "private, max-age=3600"),
            );
            if is_partial {
                builder = builder.header(
                    header::CONTENT_RANGE,
                    format!("bytes {start}-{end}/{total_size}"),
                );
            }
            builder
                .body(bytes)
                .unwrap_or_else(|_| Response::new(Vec::new()))
        }
        crate::mtproto::media_stream::StreamResolveOutcome::NotFound(msg) => {
            simple_text_response(StatusCode::NOT_FOUND, &msg)
        }
        crate::mtproto::media_stream::StreamResolveOutcome::Error(msg) => {
            simple_text_response(StatusCode::BAD_GATEWAY, &msg)
        }
    }
}

pub fn resolve_telegram_photo_path(photo_id: &str, paths: &DataPaths) -> Option<PathBuf> {
    let clean_id = StorageGuardrails::sanitize_filename(photo_id, "");
    if clean_id.is_empty() {
        return None;
    }

    let candidate_dirs = [&paths.avatars_dir, &paths.media_cache_dir, &paths.data_dir];
    let exts = ["", ".jpg", ".jpeg", ".png", ".webp", ".mp4"];

    for dir in candidate_dirs {
        for ext in exts {
            let candidate = dir.join(format!("{clean_id}{ext}"));
            if candidate.is_file() {
                return Some(candidate);
            }
            let prefixed = dir.join(format!("avatar_{clean_id}{ext}"));
            if prefixed.is_file() {
                return Some(prefixed);
            }
            let rich = dir.join(format!("rich_photo_{clean_id}{ext}"));
            if rich.is_file() {
                return Some(rich);
            }
        }
    }

    // Lookup `avatar_*_{clean_id}{ext}` via cached directory index (avoids O(N) read_dir scan per cache miss)
    lookup_indexed_avatar(&paths.avatars_dir, &clean_id)
}

pub fn handle_telegram_photo_request(
    request: &Request<Vec<u8>>,
    paths: &DataPaths,
    guardrails: &StorageGuardrails,
) -> Response<Vec<u8>> {
    handle_telegram_photo_request_with_runtime(request, paths, guardrails, None)
}

pub fn handle_telegram_photo_request_with_runtime(
    request: &Request<Vec<u8>>,
    paths: &DataPaths,
    guardrails: &StorageGuardrails,
    pool: Option<&Arc<MtprotoPool>>,
) -> Response<Vec<u8>> {
    if request.method() == Method::OPTIONS {
        return cors_preflight_response();
    }
    MEDIA_TOTAL_REQUESTS.fetch_add(1, Ordering::Relaxed);
    let _stream_guard = ActiveStreamGuard::enter();

    let uri_str = request.uri().to_string();
    let Ok(parsed) = Url::parse(&uri_str) else {
        return simple_text_response(StatusCode::NOT_FOUND, "Photo not found");
    };

    let path_id = percent_decode(parsed.path().trim_start_matches('/'))
        .trim()
        .to_string();
    let host_id = parsed
        .host_str()
        .filter(|h| {
            !h.eq_ignore_ascii_case("telegram-photo.localhost")
                && !h.eq_ignore_ascii_case("localhost")
        })
        .map(|h| percent_decode(h).trim().to_string())
        .unwrap_or_default();

    let target_id = if !host_id.is_empty() {
        host_id.clone()
    } else {
        path_id.clone()
    };

    let file_path = if !host_id.is_empty() {
        resolve_telegram_photo_path(&host_id, paths).or_else(|| {
            if !path_id.is_empty() {
                resolve_telegram_photo_path(&path_id, paths)
            } else {
                None
            }
        })
    } else if !path_id.is_empty() {
        resolve_telegram_photo_path(&path_id, paths)
    } else {
        None
    };

    if let Some(file_path) = file_path {
        if !guardrails.is_path_within_authorized_bounds(&file_path) {
            return simple_text_response(StatusCode::FORBIDDEN, "Access Denied");
        }
        let range_header = request
            .headers()
            .get(header::RANGE)
            .and_then(|v| v.to_str().ok());
        return build_media_file_response(&file_path, range_header);
    }

    if let Some(pool) = pool {
        if !target_id.is_empty() {
            let query_account = parsed.query().and_then(|q| {
                q.split('&').find_map(|pair| {
                    let (k, v) = pair.split_once('=')?;
                    if k == "accountId" || k == "account_id" {
                        Some(percent_decode(v))
                    } else {
                        None
                    }
                })
            });

            let mut candidate_accounts = Vec::new();
            if let Some(acc) = query_account.filter(|s| !s.trim().is_empty()) {
                candidate_accounts.push(acc);
            }
            for acc in pool.list_connected_accounts() {
                if !candidate_accounts.contains(&acc.id) {
                    candidate_accounts.push(acc.id);
                }
            }

            for acc_id in candidate_accounts {
                if let Ok(Some(bytes)) = tauri::async_runtime::block_on(
                    crate::mtproto::media_transfer::resolve_rich_photo(pool, &acc_id, &target_id),
                ) {
                    if !bytes.is_empty() {
                        let clean_id = StorageGuardrails::sanitize_filename(&target_id, "");
                        if !clean_id.is_empty() {
                            let cache_path = paths.avatars_dir.join(format!("rich_photo_{clean_id}.jpg"));
                            if guardrails.is_path_within_authorized_bounds(&cache_path) {
                                if let Some(parent) = cache_path.parent() {
                                    let _ = std::fs::create_dir_all(parent);
                                }
                                if std::fs::write(&cache_path, &bytes).is_ok() {
                                    register_avatar_cache_entry(&paths.avatars_dir, &clean_id, &cache_path);
                                }
                            }
                        }
                        MEDIA_FULL_REQUESTS.fetch_add(1, Ordering::Relaxed);
                        return with_cors_headers(
                            Response::builder()
                                .status(StatusCode::OK)
                                .header(header::CONTENT_TYPE, "image/jpeg")
                                .header(header::CONTENT_LENGTH, bytes.len().to_string())
                                .header(header::ACCEPT_RANGES, "bytes")
                                .header(header::CACHE_CONTROL, "private, max-age=3600"),
                        )
                        .body(bytes)
                        .unwrap_or_else(|_| Response::new(Vec::new()));
                    }
                }
            }
        }
    }

    simple_text_response(StatusCode::NOT_FOUND, "Photo not found")
}

fn simple_text_response(status: StatusCode, body: &str) -> Response<Vec<u8>> {
    with_cors_headers(
        Response::builder()
            .status(status)
            .header(header::CONTENT_TYPE, "text/plain; charset=utf-8"),
    )
    .body(body.as_bytes().to_vec())
    .unwrap_or_else(|_| Response::new(Vec::new()))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_media_protocol_url_decoding_and_range_slicing() {
        let p1 = resolve_media_url_to_path("guidegram-media://local/C:/Guidegram/data/media_cache/a%20b.mp4").unwrap();
        assert!(p1.to_string_lossy().contains("a b.mp4"));

        let p2 = resolve_media_url_to_path("guidegram-media://C:/Guidegram/data/avatars/u1.jpg").unwrap();
        assert!(p2.to_string_lossy().starts_with("C:") || p2.to_string_lossy().contains("u1.jpg"));

        let p3 = resolve_media_url_to_path("http://guidegram-media.localhost/C:/Guidegram/data/test.webp").unwrap();
        assert!(p3.to_string_lossy().contains("test.webp"));

        let p4 = resolve_media_url_to_path("guidegram-media://local?path=C%3A%2Ftmp%2Fvideo.mp4").unwrap();
        assert!(p4.to_string_lossy().contains("video.mp4"));

        // RFC 9110 Range parsing & slicing
        assert_eq!(parse_range_header(None, 100), RangeParseResult::FullContent);
        assert_eq!(
            parse_range_header(Some("bytes=0-9"), 100),
            RangeParseResult::PartialContent(RangeBounds {
                start: 0,
                end: 9,
                chunk_size: 10
            })
        );
        assert_eq!(
            parse_range_header(Some("bytes=90-"), 100),
            RangeParseResult::PartialContent(RangeBounds {
                start: 90,
                end: 99,
                chunk_size: 10
            })
        );
        assert_eq!(
            parse_range_header(Some("bytes=-15"), 100),
            RangeParseResult::PartialContent(RangeBounds {
                start: 85,
                end: 99,
                chunk_size: 15
            })
        );
        assert!(matches!(
            parse_range_header(Some("bytes=100-110"), 100),
            RangeParseResult::Unsatisfiable { .. }
        ));

        // End-to-end file Range response
        let tmp_dir = std::env::temp_dir().join(format!("guidegram_proto_test_{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&tmp_dir);
        std::fs::create_dir_all(&tmp_dir).unwrap();
        let file = tmp_dir.join("sample.mp4");
        std::fs::write(&file, b"0123456789ABCDEF").unwrap();

        let guardrails = StorageGuardrails::new(
            tmp_dir.clone(),
            tmp_dir.clone(),
            tmp_dir.clone(),
            tmp_dir.clone(),
            tmp_dir.clone(),
        );
        let url_path = file.to_string_lossy().replace('\\', "/");
        let req = Request::builder()
            .uri(format!("guidegram-media://local/{url_path}"))
            .header(header::RANGE, "bytes=4-9")
            .body(Vec::new())
            .unwrap();
        let resp = handle_guidegram_media_request(&req, &guardrails);
        assert_eq!(resp.status(), StatusCode::PARTIAL_CONTENT);
        assert_eq!(resp.body(), b"456789");
        assert_eq!(
            resp.headers().get(header::CONTENT_RANGE).unwrap(),
            "bytes 4-9/16"
        );
        assert_eq!(
            resp.headers().get(header::CONTENT_TYPE).unwrap(),
            "video/mp4"
        );

        let _ = std::fs::remove_dir_all(&tmp_dir);
    }

    #[test]
    fn test_percent_decode_preserves_plus_and_ampersand_and_encoded_full_path() {
        // Literal '+' and '&' must not be mangled or truncated
        let p_plus = resolve_media_url_to_path(
            "guidegram-media://local/C:/Guidegram/data/Track+1&2%20Mix.mp3",
        )
        .unwrap();
        assert!(p_plus.to_string_lossy().ends_with("Track+1&2 Mix.mp3"));

        // SharedMediaDrawer.tsx:246 format: `guidegram-media://${encodeURIComponent(filePath)}`
        let encoded = resolve_media_url_to_path(
            "guidegram-media://C%3A%2FGuidegram%2Fdata%2FA%2BB%26C%20file.mp4",
        )
        .unwrap();
        assert_eq!(
            encoded.to_string_lossy().replace('\\', "/"),
            "C:/Guidegram/data/A+B&C file.mp4"
        );

        #[cfg(not(target_os = "windows"))]
        {
            let posix_abs = resolve_media_url_to_path("guidegram-media:///var/lib/guidegram/a+b&c.mp4")
                .unwrap();
            assert_eq!(posix_abs.to_string_lossy(), "/var/lib/guidegram/a+b&c.mp4");
        }
    }

    #[test]
    fn test_resolve_telegram_photo_rich_and_avatar_wildcards() {
        let tmp_dir = std::env::temp_dir().join(format!("guidegram_tg_photo_test_{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&tmp_dir);
        let paths = DataPaths::from_data_dir(tmp_dir.clone());
        paths.ensure_dirs().unwrap();
        let guardrails = StorageGuardrails::from_data_paths(&paths);

        let rich_file = paths.avatars_dir.join("rich_photo_98765.jpg");
        std::fs::write(&rich_file, b"RICH_JPEG").unwrap();
        let av_file = paths.avatars_dir.join("avatar_acc1_54321.webp");
        std::fs::write(&av_file, b"AVATAR_WEBP").unwrap();

        assert_eq!(
            resolve_telegram_photo_path("98765", &paths).as_deref(),
            Some(rich_file.as_path())
        );
        assert_eq!(
            resolve_telegram_photo_path("54321", &paths).as_deref(),
            Some(av_file.as_path())
        );

        // Request via non-localhost host with path fallback (`telegram-photo://local/98765`)
        let req = Request::builder()
            .uri("telegram-photo://local/98765")
            .body(Vec::new())
            .unwrap();
        let resp = handle_telegram_photo_request(&req, &paths, &guardrails);
        assert_eq!(resp.status(), StatusCode::OK);
        assert_eq!(resp.body(), b"RICH_JPEG");

        // Request via direct host (`telegram-photo://54321`)
        let req2 = Request::builder()
            .uri("telegram-photo://54321")
            .body(Vec::new())
            .unwrap();
        let resp2 = handle_telegram_photo_request(&req2, &paths, &guardrails);
        assert_eq!(resp2.status(), StatusCode::OK);
        assert_eq!(resp2.body(), b"AVATAR_WEBP");

        // Request via wry-reverted localhost (`telegram-photo://localhost/98765`)
        let req3 = Request::builder()
            .uri("telegram-photo://localhost/98765")
            .body(Vec::new())
            .unwrap();
        let resp3 = handle_telegram_photo_request(&req3, &paths, &guardrails);
        assert_eq!(resp3.status(), StatusCode::OK);
        assert_eq!(resp3.body(), b"RICH_JPEG");
        assert_eq!(
            resp3.headers().get(header::ACCESS_CONTROL_ALLOW_ORIGIN).unwrap(),
            "*"
        );
        assert!(resp3
            .headers()
            .get(header::ACCESS_CONTROL_EXPOSE_HEADERS)
            .unwrap()
            .to_str()
            .unwrap()
            .contains("Content-Range"));

        let _ = std::fs::remove_dir_all(&tmp_dir);
    }

    #[test]
    fn test_wry_reverted_localhost_media_urls_and_cors_preflight() {
        let p_wry = resolve_media_url_to_path(
            "guidegram-media://localhost/local/C%3A%2FGuidegram%2Fdata%2Fsample%2B1.mp4",
        )
        .unwrap();
        assert_eq!(
            p_wry.to_string_lossy().replace('\\', "/"),
            if cfg!(target_os = "windows") {
                "C:/Guidegram/data/sample+1.mp4"
            } else {
                "/C:/Guidegram/data/sample+1.mp4"
            }
        );

        let p_http = resolve_media_url_to_path(
            "http://guidegram-media.localhost/local/C:/Guidegram/data/clip.webm",
        )
        .unwrap();
        assert!(p_http.to_string_lossy().contains("clip.webm"));

        let p_https = resolve_media_url_to_path(
            "https://guidegram-media.localhost/local/C:/Guidegram/data/clip2.webm",
        )
        .unwrap();
        assert!(p_https.to_string_lossy().contains("clip2.webm"));

        let tmp_dir = std::env::temp_dir().join(format!("guidegram_cors_test_{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&tmp_dir);
        std::fs::create_dir_all(&tmp_dir).unwrap();
        let file = tmp_dir.join("sticker.tgs");
        std::fs::write(&file, b"TGS_BYTES").unwrap();
        let guardrails = StorageGuardrails::new(
            tmp_dir.clone(),
            tmp_dir.clone(),
            tmp_dir.clone(),
            tmp_dir.clone(),
            tmp_dir.clone(),
        );

        let opt_req = Request::builder()
            .method(Method::OPTIONS)
            .uri("guidegram-media://localhost/local/sticker.tgs")
            .body(Vec::new())
            .unwrap();
        let opt_resp = handle_guidegram_media_request(&opt_req, &guardrails);
        assert_eq!(opt_resp.status(), StatusCode::NO_CONTENT);
        assert_eq!(
            opt_resp.headers().get(header::ACCESS_CONTROL_ALLOW_ORIGIN).unwrap(),
            "*"
        );

        let enc_path = percent_encode_for_test(&file.to_string_lossy().replace('\\', "/"));
        let get_req = Request::builder()
            .uri(format!("guidegram-media://localhost/local/{enc_path}"))
            .body(Vec::new())
            .unwrap();
        let get_resp = handle_guidegram_media_request(&get_req, &guardrails);
        assert_eq!(get_resp.status(), StatusCode::OK);
        assert_eq!(get_resp.body(), b"TGS_BYTES");
        assert_eq!(
            get_resp.headers().get(header::ACCESS_CONTROL_ALLOW_ORIGIN).unwrap(),
            "*"
        );
        assert!(media_stream_telemetry_json()["totalRequests"].as_u64().unwrap() >= 1);

        let _ = std::fs::remove_dir_all(&tmp_dir);
    }

    fn percent_encode_for_test(raw: &str) -> String {
        raw.replace(':', "%3A").replace('/', "%2F")
    }
}
