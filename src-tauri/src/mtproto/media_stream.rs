use crate::media::protocol::{parse_range_header, RangeParseResult};
use crate::mtproto::client_pool::MtprotoPool;
use crate::mtproto::media_transfer::{
    ensure_dc_authorized, fetch_single_message, find_cached_media_file,
};
use grammers_client::InvocationError;
use grammers_session::Session;
use grammers_tl_types as tl;
use std::collections::{HashMap, VecDeque};
use std::path::PathBuf;
use std::sync::{Arc, Mutex as StdMutex, OnceLock};
use std::time::{Duration, Instant};

/// Telegram `upload.getFile` chunk size (512 KB, power-of-two, divisor of 1 MB, multiple of 4 KB).
pub const STREAM_CHUNK_SIZE: u64 = 512 * 1024;
/// Maximum bytes returned per HTTP 206 stream response so open-ended `bytes=0-` starts immediately.
pub const MAX_STREAM_RESPONSE_BYTES: u64 = 2 * 1024 * 1024;
const STREAM_META_TTL: Duration = Duration::from_secs(300);
const MAX_STREAM_META_ENTRIES: usize = 256;
/// Max cached 512 KB chunks in RAM across active streams (48 * 512 KB = 24 MB).
const MAX_CACHED_CHUNKS: usize = 48;
const MAX_DC_RETRY_ATTEMPTS: u8 = 3;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct StreamTarget {
    pub account_id: String,
    pub chat_id: String,
    pub message_id: i32,
}

#[derive(Debug, Clone)]
pub struct StreamMeta {
    pub location: tl::enums::InputFileLocation,
    pub file_size: u64,
    pub dc_id: i32,
    pub mime_type: String,
    pub cached_at: Instant,
    pub from_cached_msg: bool,
}

pub enum StreamResolveOutcome {
    CachedFile(PathBuf),
    RangeSlice {
        bytes: Vec<u8>,
        start: u64,
        end: u64,
        total_size: u64,
        mime_type: String,
        is_partial: bool,
    },
    RangeNotSatisfiable {
        total_size: u64,
    },
    NotFound(String),
    Error(String),
}

struct ChunkCache {
    entries: HashMap<(String, u64), Vec<u8>>,
    order: VecDeque<(String, u64)>,
}

impl ChunkCache {
    fn new() -> Self {
        Self {
            entries: HashMap::new(),
            order: VecDeque::new(),
        }
    }

    fn get(&mut self, key: &(String, u64)) -> Option<Vec<u8>> {
        let data = self.entries.get(key).cloned()?;
        if let Some(pos) = self.order.iter().position(|k| k == key) {
            self.order.remove(pos);
        }
        self.order.push_back(key.clone());
        Some(data)
    }

    fn insert(&mut self, key: (String, u64), bytes: Vec<u8>) {
        if self.entries.contains_key(&key) {
            if let Some(pos) = self.order.iter().position(|k| k == &key) {
                self.order.remove(pos);
            }
        } else if self.entries.len() >= MAX_CACHED_CHUNKS {
            if let Some(oldest) = self.order.pop_front() {
                self.entries.remove(&oldest);
            }
        }
        self.entries.insert(key.clone(), bytes);
        self.order.push_back(key);
    }
}

static STREAM_META_CACHE: OnceLock<StdMutex<HashMap<String, StreamMeta>>> = OnceLock::new();
static STREAM_CHUNK_CACHE: OnceLock<StdMutex<ChunkCache>> = OnceLock::new();

fn meta_cache() -> &'static StdMutex<HashMap<String, StreamMeta>> {
    STREAM_META_CACHE.get_or_init(|| StdMutex::new(HashMap::new()))
}

fn chunk_cache() -> &'static StdMutex<ChunkCache> {
    STREAM_CHUNK_CACHE.get_or_init(|| StdMutex::new(ChunkCache::new()))
}

fn stream_key(target: &StreamTarget) -> String {
    format!("{}_{}_{}", target.account_id, target.chat_id, target.message_id)
}

/// Parses `guidegram-media://stream/<account>/<chat>/<message_id>` or
/// `http(s)://guidegram-media.localhost/stream/<account>/<chat>/<message_id>`.
pub fn parse_stream_url(url_str: &str) -> Option<StreamTarget> {
    let parsed = url::Url::parse(url_str).ok()?;
    let host = parsed.host_str().unwrap_or("");
    let path = parsed.path().trim_matches('/');

    let tail = if host.eq_ignore_ascii_case("stream") {
        path
    } else if host.eq_ignore_ascii_case("guidegram-media.localhost")
        || host.eq_ignore_ascii_case("localhost")
    {
        path.strip_prefix("stream/")?
    } else {
        return None;
    };

    let mut parts = tail.split('/');
    let account_id = parts.next()?.trim();
    let chat_id = parts.next()?.trim();
    let msg_raw = parts.next()?.trim();
    if account_id.is_empty() || chat_id.is_empty() || msg_raw.is_empty() {
        return None;
    }
    let message_id = msg_raw.parse::<i32>().ok()?;
    if message_id <= 0 {
        return None;
    }
    Some(StreamTarget {
        account_id: account_id.to_string(),
        chat_id: chat_id.to_string(),
        message_id,
    })
}

/// Clamps an HTTP byte range to at most `max_bytes` starting at `start`.
pub fn clamp_stream_range(start: u64, requested_end: u64, total_size: u64, max_bytes: u64) -> (u64, u64) {
    if total_size == 0 {
        return (0, 0);
    }
    let last_byte = total_size - 1;
    let clamped_start = start.min(last_byte);
    let max_end = clamped_start.saturating_add(max_bytes.saturating_sub(1));
    let final_end = requested_end.min(max_end).min(last_byte);
    (clamped_start, final_end)
}

fn extract_stream_meta_from_message(msg: &tl::enums::Message, home_dc: i32, from_cached_msg: bool) -> Option<StreamMeta> {
    let tl::enums::Message::Message(m) = msg else {
        return None;
    };
    let media = m.media.as_ref()?;
    let tl::enums::MessageMedia::Document(d) = media else {
        return None;
    };
    let Some(tl::enums::Document::Document(doc)) = &d.document else {
        return None;
    };
    let file_size = doc.size.max(0) as u64;
    if file_size == 0 {
        return None;
    }
    let mime_type = if doc.mime_type.trim().is_empty() {
        "video/mp4".to_string()
    } else {
        doc.mime_type.trim().to_string()
    };
    Some(StreamMeta {
        location: tl::enums::InputFileLocation::InputDocumentFileLocation(
            tl::types::InputDocumentFileLocation {
                id: doc.id,
                access_hash: doc.access_hash,
                file_reference: doc.file_reference.clone(),
                thumb_size: String::new(),
            },
        ),
        file_size,
        dc_id: if doc.dc_id > 0 { doc.dc_id } else { home_dc },
        mime_type,
        cached_at: Instant::now(),
        from_cached_msg,
    })
}

fn get_cached_meta(key: &str) -> Option<StreamMeta> {
    let mut guard = meta_cache().lock().ok()?;
    let entry = guard.get(key)?;
    if entry.cached_at.elapsed() < STREAM_META_TTL {
        return Some(entry.clone());
    }
    guard.remove(key);
    None
}

fn put_cached_meta(key: &str, meta: StreamMeta) {
    if let Ok(mut guard) = meta_cache().lock() {
        if guard.len() >= MAX_STREAM_META_ENTRIES && !guard.contains_key(key) {
            guard.retain(|_, v| v.cached_at.elapsed() < STREAM_META_TTL);
            if guard.len() >= MAX_STREAM_META_ENTRIES {
                guard.clear();
            }
        }
        guard.insert(key.to_string(), meta);
    }
}

fn invalidate_cached_meta(key: &str) {
    if let Ok(mut guard) = meta_cache().lock() {
        guard.remove(key);
    }
}

async fn resolve_stream_meta(
    pool: &MtprotoPool,
    target: &StreamTarget,
    force_refresh: bool,
) -> Result<Option<StreamMeta>, String> {
    let key = stream_key(target);
    if !force_refresh {
        if let Some(meta) = get_cached_meta(&key) {
            return Ok(Some(meta));
        }
    }

    let client = pool.get_connected_client(&target.account_id)?;
    let home_dc = pool
        .get_session(&target.account_id)
        .and_then(|s| s.home_dc_id().map_err(|e| e.to_string()))
        .unwrap_or(2);

    if !force_refresh {
        if let Some(raw) =
            pool.get_cached_raw_message(&target.account_id, &target.chat_id, target.message_id)
        {
            if let Some(meta) = extract_stream_meta_from_message(&raw, home_dc, true) {
                put_cached_meta(&key, meta.clone());
                return Ok(Some(meta));
            }
        }
    } else {
        pool.invalidate_cached_raw_message(&target.account_id, &target.chat_id, target.message_id);
        invalidate_cached_meta(&key);
    }

    let fresh = fetch_single_message(
        pool,
        &client,
        &target.account_id,
        &target.chat_id,
        target.message_id,
    )
    .await?;
    let Some(raw) = fresh else {
        return Ok(None);
    };
    let meta = extract_stream_meta_from_message(&raw, home_dc, false);
    if let Some(ref m) = meta {
        put_cached_meta(&key, m.clone());
    }
    Ok(meta)
}

async fn fetch_aligned_chunk(
    pool: &MtprotoPool,
    target: &StreamTarget,
    meta: &StreamMeta,
    aligned_offset: u64,
) -> Result<Vec<u8>, String> {
    let cache_key = (stream_key(target), aligned_offset);
    if let Ok(mut guard) = chunk_cache().lock() {
        if let Some(hit) = guard.get(&cache_key) {
            return Ok(hit);
        }
    }

    let client = pool.get_connected_client(&target.account_id)?;
    let mut dc_id = meta.dc_id;
    let mut auth_retries: u8 = 0;
    let mut migrate_retries: u8 = 0;

    let bytes = loop {
        let req = tl::functions::upload::GetFile {
            precise: false,
            cdn_supported: false,
            location: meta.location.clone(),
            offset: aligned_offset as i64,
            limit: STREAM_CHUNK_SIZE as i32,
        };
        match client.invoke_in_dc(dc_id, &req).await {
            Ok(tl::enums::upload::File::File(f)) => break f.bytes,
            Ok(tl::enums::upload::File::CdnRedirect(_)) => {
                return Err("CDN redirect not supported for streaming".to_string());
            }
            Err(InvocationError::Rpc(err)) if err.name == "AUTH_KEY_UNREGISTERED" => {
                auth_retries += 1;
                if auth_retries > MAX_DC_RETRY_ATTEMPTS {
                    return Err(format!("AUTH_KEY_UNREGISTERED retry limit exceeded for DC {dc_id}"));
                }
                ensure_dc_authorized(&client, dc_id).await?;
            }
            Err(InvocationError::Rpc(err)) if err.code == 303 => {
                migrate_retries += 1;
                if migrate_retries > MAX_DC_RETRY_ATTEMPTS {
                    return Err("FILE_MIGRATE retry limit exceeded".to_string());
                }
                dc_id = err.value.unwrap_or(dc_id as u32) as i32;
            }
            Err(e) => return Err(e.to_string()),
        }
    };

    if !bytes.is_empty() {
        if let Ok(mut guard) = chunk_cache().lock() {
            guard.insert(cache_key, bytes.clone());
        }
    }
    Ok(bytes)
}

async fn read_range_bytes(
    pool: &MtprotoPool,
    target: &StreamTarget,
    meta: &StreamMeta,
    start: u64,
    end: u64,
) -> Result<Vec<u8>, String> {
    let total_needed = (end - start + 1) as usize;
    let mut out = Vec::with_capacity(total_needed);
    let mut cursor = start;

    while cursor <= end {
        let aligned_offset = (cursor / STREAM_CHUNK_SIZE) * STREAM_CHUNK_SIZE;
        let chunk = fetch_aligned_chunk(pool, target, meta, aligned_offset).await?;
        if chunk.is_empty() {
            break;
        }
        let slice_start = (cursor - aligned_offset) as usize;
        if slice_start >= chunk.len() {
            break;
        }
        let remaining = (end - cursor + 1) as usize;
        let slice_end = (slice_start + remaining).min(chunk.len());
        out.extend_from_slice(&chunk[slice_start..slice_end]);
        cursor += (slice_end - slice_start) as u64;
    }

    Ok(out)
}

pub async fn resolve_media_stream_range(
    pool: &Arc<MtprotoPool>,
    target: &StreamTarget,
    range_header: Option<&str>,
) -> StreamResolveOutcome {
    // Fast path: full file already cached on disk
    if let Some(local_path) = find_cached_media_file(
        &pool.paths.media_cache_dir,
        &target.account_id,
        &target.chat_id,
        target.message_id,
        false,
    ) {
        return StreamResolveOutcome::CachedFile(local_path);
    }

    let mut meta = match resolve_stream_meta(pool, target, false).await {
        Ok(Some(m)) => m,
        Ok(None) => return StreamResolveOutcome::NotFound("Stream media not found".to_string()),
        Err(e) => return StreamResolveOutcome::Error(e),
    };

    let (start, end, is_partial) = match parse_range_header(range_header, meta.file_size) {
        RangeParseResult::Unsatisfiable { .. } => {
            return StreamResolveOutcome::RangeNotSatisfiable {
                total_size: meta.file_size,
            };
        }
        RangeParseResult::PartialContent(bounds) => {
            let (s, e) = clamp_stream_range(
                bounds.start,
                bounds.end,
                meta.file_size,
                MAX_STREAM_RESPONSE_BYTES,
            );
            (s, e, true)
        }
        RangeParseResult::FullContent => {
            if meta.file_size <= MAX_STREAM_RESPONSE_BYTES {
                (0, meta.file_size - 1, false)
            } else {
                let (s, e) = clamp_stream_range(
                    0,
                    meta.file_size - 1,
                    meta.file_size,
                    MAX_STREAM_RESPONSE_BYTES,
                );
                (s, e, true)
            }
        }
    };

    let mut range_res = read_range_bytes(pool, target, &meta, start, end).await;
    if let Err(ref err_msg) = range_res {
        if err_msg.contains("FILE_REFERENCE_") {
            if let Ok(Some(fresh)) = resolve_stream_meta(pool, target, true).await {
                meta = fresh;
                range_res = read_range_bytes(pool, target, &meta, start, end).await;
            }
        }
    }

    match range_res {
        Ok(bytes) => {
            if bytes.is_empty() {
                return StreamResolveOutcome::NotFound("Empty media stream response".to_string());
            }
            let actual_end = start + bytes.len() as u64 - 1;
            StreamResolveOutcome::RangeSlice {
                bytes,
                start,
                end: actual_end,
                total_size: meta.file_size,
                mime_type: meta.mime_type,
                is_partial,
            }
        }
        Err(e) => StreamResolveOutcome::Error(e),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_parse_stream_url_variants() {
        let t1 = parse_stream_url("guidegram-media://stream/acc1/-100123456/42").unwrap();
        assert_eq!(t1.account_id, "acc1");
        assert_eq!(t1.chat_id, "-100123456");
        assert_eq!(t1.message_id, 42);

        let t2 = parse_stream_url("http://guidegram-media.localhost/stream/acc2/999/7").unwrap();
        assert_eq!(t2.account_id, "acc2");
        assert_eq!(t2.chat_id, "999");
        assert_eq!(t2.message_id, 7);

        assert!(parse_stream_url("guidegram-media://local/C:/cache/a.mp4").is_none());
        assert!(parse_stream_url("guidegram-media://stream/acc1/999/notanumber").is_none());
        assert!(parse_stream_url("guidegram-media://stream/acc1/999/0").is_none());
    }

    #[test]
    fn test_clamp_stream_range_caps_large_open_ended_requests() {
        assert_eq!(clamp_stream_range(0, 50_000_000, 50_000_001, 1024), (0, 1023));
        assert_eq!(clamp_stream_range(500, 600, 1000, 1024), (500, 600));
        assert_eq!(clamp_stream_range(900, 5000, 1000, 1024), (900, 999));
    }

    #[test]
    fn test_chunk_cache_eviction_lru() {
        let mut cache = ChunkCache::new();
        for i in 0..(MAX_CACHED_CHUNKS as u64 + 5) {
            cache.insert(("vid".to_string(), i * STREAM_CHUNK_SIZE), vec![i as u8]);
        }
        assert!(cache.get(&("vid".to_string(), 0)).is_none());
        assert!(cache
            .get(&("vid".to_string(), (MAX_CACHED_CHUNKS as u64 + 4) * STREAM_CHUNK_SIZE))
            .is_some());
    }
}
