use crate::media::stickers::{
    process_downloaded_sticker, validate_cached_sticker_file, ProcessedSticker,
};
use crate::models::{MessageItem, StickerItem};
use crate::mtproto::client_pool::MtprotoPool;
use crate::mtproto::mappers;
use crate::storage::messages_repo;
use grammers_client::{Client, InvocationError};
use grammers_session::Session;
use grammers_tl_types as tl;
use serde::{Deserialize, Serialize};
use serde_json::json;
use std::collections::{HashMap, HashSet};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, AtomicUsize, Ordering};
use std::sync::{Arc, Mutex as StdMutex, OnceLock};
use std::time::{Duration, Instant};
use tokio::io::{AsyncReadExt, AsyncSeekExt, AsyncWriteExt};
use tokio::sync::{Mutex as TokioMutex, OnceCell, Semaphore};

const DOWNLOAD_CHUNK_SIZE: i32 = 512 * 1024;
const BIG_FILE_THRESHOLD: u64 = 10 * 1024 * 1024;
const TURBO_DOWNLOAD_THRESHOLD: u64 = 2 * 1024 * 1024;
const DOWNLOAD_WORKERS: usize = 6;
const MAX_DC_RETRY_ATTEMPTS: u8 = 3;
const AVATAR_DOWNLOAD_MAX_CONCURRENCY: usize = 4;
const AVATAR_NEGATIVE_CACHE_TTL: Duration = Duration::from_secs(300);
const MAX_AVATAR_NEGATIVE_CACHE_ENTRIES: usize = 4096;

type DownloadCell = Arc<OnceCell<Result<Option<String>, String>>>;

static IN_FLIGHT_DOWNLOADS: OnceLock<StdMutex<HashMap<String, DownloadCell>>> = OnceLock::new();
static IN_FLIGHT_AVATARS: OnceLock<StdMutex<HashMap<String, DownloadCell>>> = OnceLock::new();
static AVATAR_DOWNLOAD_SEMAPHORE: OnceLock<Semaphore> = OnceLock::new();
static AVATAR_NEGATIVE_CACHE: OnceLock<StdMutex<HashMap<String, Instant>>> = OnceLock::new();

fn in_flight_downloads() -> &'static StdMutex<HashMap<String, DownloadCell>> {
    IN_FLIGHT_DOWNLOADS.get_or_init(|| StdMutex::new(HashMap::new()))
}

fn in_flight_avatars() -> &'static StdMutex<HashMap<String, DownloadCell>> {
    IN_FLIGHT_AVATARS.get_or_init(|| StdMutex::new(HashMap::new()))
}

fn avatar_download_semaphore() -> &'static Semaphore {
    AVATAR_DOWNLOAD_SEMAPHORE.get_or_init(|| Semaphore::new(AVATAR_DOWNLOAD_MAX_CONCURRENCY))
}

fn avatar_negative_cache() -> &'static StdMutex<HashMap<String, Instant>> {
    AVATAR_NEGATIVE_CACHE.get_or_init(|| StdMutex::new(HashMap::new()))
}

fn is_avatar_negatively_cached(key: &str) -> bool {
    if let Ok(mut guard) = avatar_negative_cache().lock() {
        if let Some(ts) = guard.get(key) {
            if ts.elapsed() < AVATAR_NEGATIVE_CACHE_TTL {
                return true;
            }
            guard.remove(key);
        }
    }
    false
}

fn mark_avatar_negative(key: &str) {
    if let Ok(mut guard) = avatar_negative_cache().lock() {
        if guard.len() >= MAX_AVATAR_NEGATIVE_CACHE_ENTRIES {
            guard.retain(|_, ts| ts.elapsed() < AVATAR_NEGATIVE_CACHE_TTL);
            if guard.len() >= MAX_AVATAR_NEGATIVE_CACHE_ENTRIES {
                guard.clear();
            }
        }
        guard.insert(key.to_string(), Instant::now());
    }
}

fn clear_avatar_negative(key: &str) {
    if let Ok(mut guard) = avatar_negative_cache().lock() {
        guard.remove(key);
    }
}

struct AvatarInFlightCleanup<'a> {
    key: &'a str,
    cell: &'a DownloadCell,
}

impl Drop for AvatarInFlightCleanup<'_> {
    fn drop(&mut self) {
        if let Ok(mut guard) = in_flight_avatars().lock() {
            if let Some(existing) = guard.get(self.key) {
                if Arc::ptr_eq(existing, self.cell)
                    && (self.cell.initialized() || Arc::strong_count(self.cell) <= 2)
                {
                    guard.remove(self.key);
                }
            }
        }
    }
}

struct InFlightCleanup<'a> {
    key: &'a str,
    cell: &'a DownloadCell,
}

impl Drop for InFlightCleanup<'_> {
    fn drop(&mut self) {
        if let Ok(mut guard) = in_flight_downloads().lock() {
            if let Some(existing) = guard.get(self.key) {
                if Arc::ptr_eq(existing, self.cell)
                    && (self.cell.initialized() || Arc::strong_count(self.cell) <= 2)
                {
                    guard.remove(self.key);
                }
            }
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct SendMediaOptions {
    pub file_path: String,
    pub media_type: Option<String>,
    pub caption: Option<String>,
    pub reply_to_msg_id: Option<i32>,
    pub silent: Option<bool>,
    pub duration: Option<f64>,
    pub width: Option<i32>,
    pub height: Option<i32>,
    pub waveform: Option<Vec<f64>>,
    pub file_name: Option<String>,
    pub mime_type: Option<String>,
    pub is_voice: Option<bool>,
    pub force_document: Option<bool>,
    pub is_spoiler: Option<bool>,
    pub monoforum_peer_id: Option<String>,
    pub schedule_date: Option<i64>,
    pub schedule_when_online: Option<bool>,
    pub upload_id: Option<String>,
}

struct DownloadTarget {
    ext: &'static str,
    location: tl::enums::InputFileLocation,
    file_size: u64,
    dc_id: i32,
}

pub(crate) async fn ensure_dc_authorized(client: &Client, target_dc: i32) -> Result<(), String> {
    let exported = client
        .invoke(&tl::functions::auth::ExportAuthorization { dc_id: target_dc })
        .await
        .map_err(|e| format!("auth.exportAuthorization failed for DC {target_dc}: {e}"))?;
    let tl::enums::auth::ExportedAuthorization::Authorization(auth) = exported;
    client
        .invoke_in_dc(
            target_dc,
            &tl::functions::auth::ImportAuthorization {
                id: auth.id,
                bytes: auth.bytes,
            },
        )
        .await
        .map_err(|e| format!("auth.importAuthorization failed for DC {target_dc}: {e}"))?;
    Ok(())
}

async fn download_location_to_bytes(
    client: &Client,
    location: tl::enums::InputFileLocation,
    mut dc_id: i32,
    cancel_flag: Option<&AtomicBool>,
) -> Result<Vec<u8>, String> {
    let mut offset: i64 = 0;
    let mut out = Vec::new();
    let mut auth_retries: u8 = 0;
    let mut migrate_retries: u8 = 0;
    loop {
        if cancel_flag.is_some_and(|f| f.load(Ordering::Relaxed)) {
            return Err("Download cancelled".to_string());
        }
        let req = tl::functions::upload::GetFile {
            precise: false,
            cdn_supported: false,
            location: location.clone(),
            offset,
            limit: DOWNLOAD_CHUNK_SIZE,
        };
        match client.invoke_in_dc(dc_id, &req).await {
            Ok(tl::enums::upload::File::File(f)) => {
                let len = f.bytes.len();
                out.extend_from_slice(&f.bytes);
                if len < DOWNLOAD_CHUNK_SIZE as usize || len == 0 {
                    break;
                }
                offset += len as i64;
            }
            Ok(tl::enums::upload::File::CdnRedirect(_)) => {
                return Err("CDN redirect is not supported directly".to_string());
            }
            Err(InvocationError::Rpc(err)) if err.name == "AUTH_KEY_UNREGISTERED" => {
                auth_retries += 1;
                if auth_retries > MAX_DC_RETRY_ATTEMPTS {
                    return Err(format!("AUTH_KEY_UNREGISTERED retry limit exceeded for DC {dc_id}"));
                }
                ensure_dc_authorized(client, dc_id).await?;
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
    }
    Ok(out)
}

#[allow(clippy::too_many_arguments)]
async fn download_location_to_file(
    pool: &MtprotoPool,
    client: &Client,
    account_id: &str,
    chat_id: &str,
    message_id: i32,
    is_thumb: bool,
    location: tl::enums::InputFileLocation,
    file_size: u64,
    initial_dc: i32,
    dest_path: &Path,
    cancel_flag: Arc<AtomicBool>,
) -> Result<(), String> {
    if let Some(parent) = dest_path.parent() {
        let _ = tokio::fs::create_dir_all(parent).await;
    }
    let tmp_path = dest_path.with_extension(format!(
        "part.{}",
        chrono::Utc::now().timestamp_millis()
    ));

    if !is_thumb && file_size > TURBO_DOWNLOAD_THRESHOLD {
        let res = download_parallel_chunks(
            pool,
            client,
            account_id,
            chat_id,
            message_id,
            location,
            file_size,
            initial_dc,
            &tmp_path,
            Arc::clone(&cancel_flag),
        )
        .await;
        if let Err(e) = res {
            let _ = tokio::fs::remove_file(&tmp_path).await;
            return Err(e);
        }
    } else {
        let mut file = tokio::fs::File::create(&tmp_path)
            .await
            .map_err(|e| format!("Failed creating temp file: {e}"))?;
        let mut dc_id = initial_dc;
        let mut offset: i64 = 0;
        let mut received: u64 = 0;
        let mut auth_retries: u8 = 0;
        let mut migrate_retries: u8 = 0;

        loop {
            if cancel_flag.load(Ordering::Relaxed) {
                drop(file);
                let _ = tokio::fs::remove_file(&tmp_path).await;
                return Err("Download cancelled".to_string());
            }
            let req = tl::functions::upload::GetFile {
                precise: false,
                cdn_supported: false,
                location: location.clone(),
                offset,
                limit: DOWNLOAD_CHUNK_SIZE,
            };
            match client.invoke_in_dc(dc_id, &req).await {
                Ok(tl::enums::upload::File::File(f)) => {
                    let len = f.bytes.len();
                    if len > 0 {
                        if let Err(e) = file.write_all(&f.bytes).await {
                            drop(file);
                            let _ = tokio::fs::remove_file(&tmp_path).await;
                            return Err(format!("Failed writing media chunk: {e}"));
                        }
                        received += len as u64;
                        offset += len as i64;
                    }
                    let total = if file_size > 0 { file_size } else { received };
                    let progress = if total > 0 {
                        ((received as f64 / total as f64) * 100.0).round().min(100.0) as u32
                    } else {
                        0
                    };
                    pool.emit_event(
                        "telegram:download-progress",
                        json!({
                            "accountId": account_id,
                            "chatId": chat_id,
                            "messageId": message_id,
                            "isThumb": is_thumb,
                            "progress": progress,
                            "bytesReceived": received,
                            "totalBytes": total,
                        }),
                    );
                    if len < DOWNLOAD_CHUNK_SIZE as usize || len == 0 {
                        break;
                    }
                }
                Ok(tl::enums::upload::File::CdnRedirect(_)) => {
                    drop(file);
                    let _ = tokio::fs::remove_file(&tmp_path).await;
                    return Err("CDN redirect not supported".to_string());
                }
                Err(InvocationError::Rpc(err)) if err.name == "AUTH_KEY_UNREGISTERED" => {
                    auth_retries += 1;
                    if auth_retries > MAX_DC_RETRY_ATTEMPTS {
                        drop(file);
                        let _ = tokio::fs::remove_file(&tmp_path).await;
                        return Err(format!("AUTH_KEY_UNREGISTERED retry limit exceeded for DC {dc_id}"));
                    }
                    if let Err(e) = ensure_dc_authorized(client, dc_id).await {
                        drop(file);
                        let _ = tokio::fs::remove_file(&tmp_path).await;
                        return Err(e);
                    }
                }
                Err(InvocationError::Rpc(err)) if err.code == 303 => {
                    migrate_retries += 1;
                    if migrate_retries > MAX_DC_RETRY_ATTEMPTS {
                        drop(file);
                        let _ = tokio::fs::remove_file(&tmp_path).await;
                        return Err("FILE_MIGRATE retry limit exceeded".to_string());
                    }
                    dc_id = err.value.unwrap_or(dc_id as u32) as i32;
                }
                Err(e) => {
                    drop(file);
                    let _ = tokio::fs::remove_file(&tmp_path).await;
                    return Err(e.to_string());
                }
            }
        }
        let _ = file.flush().await;
    }

    if dest_path.exists() {
        let _ = tokio::fs::remove_file(dest_path).await;
    }
    tokio::fs::rename(&tmp_path, dest_path)
        .await
        .map_err(|e| format!("Failed finalizing downloaded file: {e}"))?;
    Ok(())
}

#[allow(clippy::too_many_arguments)]
async fn download_parallel_chunks(
    pool: &MtprotoPool,
    client: &Client,
    account_id: &str,
    chat_id: &str,
    message_id: i32,
    location: tl::enums::InputFileLocation,
    file_size: u64,
    initial_dc: i32,
    tmp_path: &Path,
    cancel_flag: Arc<AtomicBool>,
) -> Result<(), String> {
    let mut file = tokio::fs::File::create(tmp_path)
        .await
        .map_err(|e| format!("Failed creating parallel temp file: {e}"))?;
    file.set_len(file_size)
        .await
        .map_err(|e| format!("Failed preallocating temp file: {e}"))?;

    let (tx, mut rx) = tokio::sync::mpsc::unbounded_channel::<(u64, Vec<u8>)>();
    let part_index = Arc::new(AtomicUsize::new(0));
    let downloaded_bytes = Arc::new(AtomicUsize::new(0));
    let dc_auth_guard = Arc::new(TokioMutex::new(HashSet::<i32>::new()));

    let mut handles = Vec::with_capacity(DOWNLOAD_WORKERS);
    for _ in 0..DOWNLOAD_WORKERS {
        let c = client.clone();
        let loc = location.clone();
        let tx = tx.clone();
        let idx = Arc::clone(&part_index);
        let dl_bytes = Arc::clone(&downloaded_bytes);
        let cancel = Arc::clone(&cancel_flag);
        let auth_guard = Arc::clone(&dc_auth_guard);
        let pool_ref = pool.get_emitter();
        let acc = account_id.to_string();
        let cid = chat_id.to_string();

        handles.push(tokio::spawn(async move {
            let mut dc_id = initial_dc;
            let mut retry_offset: Option<u64> = None;
            let mut auth_retries: u8 = 0;
            let mut migrate_retries: u8 = 0;

            let res: Result<(), String> = async {
                loop {
                    if cancel.load(Ordering::Relaxed) {
                        return Err("Download cancelled".to_string());
                    }
                    let offset = match retry_offset.take() {
                        Some(off) => off,
                        None => {
                            let i = idx.fetch_add(1, Ordering::Relaxed);
                            (i as u64) * (DOWNLOAD_CHUNK_SIZE as u64)
                        }
                    };
                    if offset >= file_size {
                        break;
                    }

                    let req = tl::functions::upload::GetFile {
                        precise: true,
                        cdn_supported: false,
                        location: loc.clone(),
                        offset: offset as i64,
                        limit: DOWNLOAD_CHUNK_SIZE,
                    };
                    match c.invoke_in_dc(dc_id, &req).await {
                        Ok(tl::enums::upload::File::File(f)) => {
                            let len = f.bytes.len();
                            let total_so_far = dl_bytes.fetch_add(len, Ordering::Relaxed) + len;
                            let pct = ((total_so_far as f64 / file_size as f64) * 100.0)
                                .round()
                                .min(100.0) as u32;
                            if let Some(ref emit) = pool_ref {
                                emit(
                                    "telegram:download-progress",
                                    json!({
                                        "accountId": acc,
                                        "chatId": cid,
                                        "messageId": message_id,
                                        "isThumb": false,
                                        "progress": pct,
                                        "bytesReceived": total_so_far,
                                        "totalBytes": file_size,
                                    }),
                                );
                            }
                            if tx.send((offset, f.bytes)).is_err() {
                                return Err("Writer closed".to_string());
                            }
                        }
                        Ok(tl::enums::upload::File::CdnRedirect(_)) => {
                            return Err("CDN redirect not supported".to_string());
                        }
                        Err(InvocationError::Rpc(err)) if err.name == "AUTH_KEY_UNREGISTERED" => {
                            auth_retries += 1;
                            if auth_retries > MAX_DC_RETRY_ATTEMPTS {
                                return Err(format!(
                                    "AUTH_KEY_UNREGISTERED retry limit exceeded for DC {dc_id}"
                                ));
                            }
                            let mut authed = auth_guard.lock().await;
                            if !authed.contains(&dc_id) || auth_retries > 1 {
                                ensure_dc_authorized(&c, dc_id).await?;
                                authed.insert(dc_id);
                            }
                            retry_offset = Some(offset);
                        }
                        Err(InvocationError::Rpc(err)) if err.code == 303 => {
                            migrate_retries += 1;
                            if migrate_retries > MAX_DC_RETRY_ATTEMPTS {
                                return Err("FILE_MIGRATE retry limit exceeded".to_string());
                            }
                            dc_id = err.value.unwrap_or(dc_id as u32) as i32;
                            retry_offset = Some(offset);
                        }
                        Err(e) => return Err(e.to_string()),
                    }
                }
                Ok(())
            }
            .await;

            if res.is_err() {
                cancel.store(true, Ordering::Relaxed);
            }
            res
        }));
    }
    drop(tx);

    let mut cur_pos = 0u64;
    while let Some((offset, bytes)) = rx.recv().await {
        if offset != cur_pos {
            if let Err(e) = file.seek(std::io::SeekFrom::Start(offset)).await {
                cancel_flag.store(true, Ordering::Relaxed);
                return Err(format!("Seek error: {e}"));
            }
        }
        if let Err(e) = file.write_all(&bytes).await {
            cancel_flag.store(true, Ordering::Relaxed);
            return Err(format!("Write error: {e}"));
        }
        cur_pos = offset + bytes.len() as u64;
    }
    let _ = file.flush().await;

    for h in handles {
        h.await.map_err(|e| {
            cancel_flag.store(true, Ordering::Relaxed);
            format!("Worker panic: {e}")
        })??;
    }
    Ok(())
}

fn resolve_download_target(msg: &tl::enums::Message, thumb: bool, home_dc: i32) -> Option<DownloadTarget> {
    let tl::enums::Message::Message(m) = msg else {
        return None;
    };
    let media = m.media.as_ref()?;
    match media {
        tl::enums::MessageMedia::Photo(p) => {
            let Some(tl::enums::Photo::Photo(photo)) = &p.photo else {
                return None;
            };
            let downloadable: Vec<&tl::enums::PhotoSize> = photo
                .sizes
                .iter()
                .filter(|s| {
                    !matches!(
                        s,
                        tl::enums::PhotoSize::Empty(_)
                            | tl::enums::PhotoSize::PhotoStrippedSize(_)
                            | tl::enums::PhotoSize::PhotoPathSize(_)
                    )
                })
                .collect();

            let thumb_size = if thumb {
                if downloadable.is_empty() {
                    return None;
                }
                downloadable
                    .iter()
                    .find(|s| photo_size_type(s) == Some("m"))
                    .or_else(|| downloadable.iter().find(|s| photo_size_type(s) == Some("s")))
                    .or_else(|| downloadable.first())
                    .and_then(|s| photo_size_type(s))
                    .unwrap_or("m")
                    .to_string()
            } else {
                downloadable
                    .iter()
                    .max_by_key(|s| photo_size_bytes(s))
                    .and_then(|s| photo_size_type(s))
                    .unwrap_or("y")
                    .to_string()
            };

            Some(DownloadTarget {
                ext: ".jpg",
                location: tl::enums::InputFileLocation::InputPhotoFileLocation(
                    tl::types::InputPhotoFileLocation {
                        id: photo.id,
                        access_hash: photo.access_hash,
                        file_reference: photo.file_reference.clone(),
                        thumb_size,
                    },
                ),
                file_size: 0,
                dc_id: if photo.dc_id > 0 { photo.dc_id } else { home_dc },
            })
        }
        tl::enums::MessageMedia::Document(d) => {
            let Some(tl::enums::Document::Document(doc)) = &d.document else {
                return None;
            };
            let ext = if thumb {
                ".jpg"
            } else {
                ext_from_doc(doc)
            };
            let thumb_size = if thumb {
                let thumbs = doc.thumbs.as_deref().unwrap_or(&[]);
                let valid_thumb = thumbs.iter().find_map(|s| match s {
                    tl::enums::PhotoSize::Size(sz) => Some(sz.r#type.clone()),
                    tl::enums::PhotoSize::Progressive(sz) => Some(sz.r#type.clone()),
                    _ => None,
                })?;
                valid_thumb
            } else {
                String::new()
            };
            Some(DownloadTarget {
                ext,
                location: tl::enums::InputFileLocation::InputDocumentFileLocation(
                    tl::types::InputDocumentFileLocation {
                        id: doc.id,
                        access_hash: doc.access_hash,
                        file_reference: doc.file_reference.clone(),
                        thumb_size,
                    },
                ),
                file_size: if thumb { 0 } else { doc.size.max(0) as u64 },
                dc_id: if doc.dc_id > 0 { doc.dc_id } else { home_dc },
            })
        }
        _ => None,
    }
}

fn photo_size_type(s: &tl::enums::PhotoSize) -> Option<&str> {
    match s {
        tl::enums::PhotoSize::Size(sz) => Some(sz.r#type.as_str()),
        tl::enums::PhotoSize::Progressive(sz) => Some(sz.r#type.as_str()),
        tl::enums::PhotoSize::PhotoCachedSize(sz) => Some(sz.r#type.as_str()),
        _ => None,
    }
}

fn photo_size_bytes(s: &tl::enums::PhotoSize) -> i32 {
    match s {
        tl::enums::PhotoSize::Size(sz) => sz.size,
        tl::enums::PhotoSize::Progressive(sz) => sz.sizes.last().copied().unwrap_or(0),
        tl::enums::PhotoSize::PhotoCachedSize(sz) => sz.bytes.len() as i32,
        _ => 0,
    }
}

fn ext_from_doc(doc: &tl::types::Document) -> &'static str {
    let mime = doc.mime_type.as_str();
    if mime == "application/x-tgsticker" || mime.contains("tgsticker") {
        ".tgs"
    } else if mime.contains("video/mp4") || mime.contains("mp4") {
        ".mp4"
    } else if mime.contains("webm") {
        ".webm"
    } else if mime.contains("webp") {
        ".webp"
    } else if mime.contains("gif") {
        ".gif"
    } else if mime.contains("ogg") {
        ".ogg"
    } else if mime.contains("mpeg") || mime.contains("mp3") {
        ".mp3"
    } else if mime.contains("jpeg") {
        ".jpg"
    } else if mime.contains("png") {
        ".png"
    } else if mime.contains("pdf") {
        ".pdf"
    } else {
        ".bin"
    }
}

fn percent_encode_media_path(raw: &str) -> String {
    let mut out = String::with_capacity(raw.len() + 16);
    let bytes = raw.as_bytes();
    for (idx, &b) in bytes.iter().enumerate() {
        let is_unreserved =
            b.is_ascii_alphanumeric() || matches!(b, b'-' | b'_' | b'.' | b'~' | b'/');
        let is_windows_drive_colon = idx == 1 && b == b':' && bytes[0].is_ascii_alphabetic();
        if is_unreserved || is_windows_drive_colon {
            out.push(b as char);
        } else {
            out.push_str(&format!("%{b:02X}"));
        }
    }
    out
}

fn to_media_scheme_url(path: &Path) -> String {
    let normalized = path.to_string_lossy().replace('\\', "/");
    let encoded = percent_encode_media_path(&normalized);
    format!("guidegram-media://local/{encoded}")
}

pub(crate) async fn fetch_single_message(
    pool: &MtprotoPool,
    client: &Client,
    account_id: &str,
    chat_id: &str,
    message_id: i32,
) -> Result<Option<tl::enums::Message>, String> {
    let input_peer = pool.resolve_input_peer(account_id, chat_id).await?;
    let id = vec![tl::enums::InputMessage::Id(tl::types::InputMessageId {
        id: message_id,
    })];

    let res = if let tl::enums::InputPeer::Channel(ch) = input_peer {
        client
            .invoke(&tl::functions::channels::GetMessages {
                channel: tl::enums::InputChannel::Channel(tl::types::InputChannel {
                    channel_id: ch.channel_id,
                    access_hash: ch.access_hash,
                }),
                id,
            })
            .await
            .map_err(|e| e.to_string())?
    } else {
        client
            .invoke(&tl::functions::messages::GetMessages { id })
            .await
            .map_err(|e| e.to_string())?
    };

    let msg = match res {
        tl::enums::messages::Messages::Messages(m) => m.messages.into_iter().next(),
        tl::enums::messages::Messages::Slice(m) => m.messages.into_iter().next(),
        tl::enums::messages::Messages::ChannelMessages(m) => m.messages.into_iter().next(),
        tl::enums::messages::Messages::NotModified(_) => None,
    };
    if let Some(ref m) = msg {
        pool.cache_raw_message(account_id, chat_id, m);
    }
    Ok(msg)
}

pub(crate) fn find_cached_media_file(
    cache_dir: &Path,
    account_id: &str,
    chat_id: &str,
    message_id: i32,
    thumb: bool,
) -> Option<PathBuf> {
    let prefixes = [
        format!(
            "media_{account_id}_{chat_id}_{message_id}{}",
            if thumb { "_thumb" } else { "" }
        ),
        format!(
            "{account_id}_{chat_id}_{message_id}{}",
            if thumb { "_thumb" } else { "" }
        ),
    ];
    let exts = [
        ".jpg", ".png", ".webp", ".tgs", ".mp4", ".mp3", ".ogg", ".pdf", ".webm", ".gif", ".bin", "",
    ];
    for prefix in &prefixes {
        for ext in &exts {
            let candidate = cache_dir.join(format!("{prefix}{ext}"));
            if let Ok(meta) = std::fs::metadata(&candidate) {
                if meta.is_file() && meta.len() > 0 {
                    return Some(candidate);
                }
            }
        }
    }
    None
}

pub async fn download_media(
    pool: &MtprotoPool,
    account_id: &str,
    chat_id: &str,
    message_id: i32,
    thumb: bool,
) -> Result<Option<String>, String> {
    // Check existing cached file on disk before deduplicating
    if let Some(candidate) = find_cached_media_file(
        &pool.paths.media_cache_dir,
        account_id,
        chat_id,
        message_id,
        thumb,
    ) {
        return Ok(Some(to_media_scheme_url(&candidate)));
    }

    let base_key = format!("{account_id}_{chat_id}_{message_id}");
    let cache_key = if thumb {
        format!("{base_key}_thumb")
    } else {
        base_key.clone()
    };

    let cell = {
        let mut guard = in_flight_downloads()
            .lock()
            .map_err(|_| "In-flight downloads lock poisoned".to_string())?;
        guard
            .entry(cache_key.clone())
            .or_insert_with(|| Arc::new(OnceCell::new()))
            .clone()
    };
    let _cleanup = InFlightCleanup {
        key: &cache_key,
        cell: &cell,
    };

    let res = cell
        .get_or_init(|| async {
            download_media_inner(pool, account_id, chat_id, message_id, thumb, &cache_key).await
        })
        .await;
    res.clone()
}

async fn download_media_inner(
    pool: &MtprotoPool,
    account_id: &str,
    chat_id: &str,
    message_id: i32,
    thumb: bool,
    cache_key: &str,
) -> Result<Option<String>, String> {
    let client = pool.get_connected_client(account_id)?;
    let home_dc = pool
        .get_session(account_id)
        .and_then(|s| s.home_dc_id().map_err(|e| e.to_string()))
        .unwrap_or(2);

    let mut used_cache = false;
    let mut raw_msg = match pool.get_cached_raw_message(account_id, chat_id, message_id) {
        Some(m) => {
            used_cache = true;
            m
        }
        None => match fetch_single_message(pool, &client, account_id, chat_id, message_id).await? {
            Some(m) => m,
            None => return Ok(None),
        },
    };

    let mut target = match resolve_download_target(&raw_msg, thumb, home_dc) {
        Some(t) => t,
        None => return Ok(None),
    };

    let dest_path = pool.paths.media_cache_dir.join(format!(
        "media_{account_id}_{chat_id}_{message_id}{}{}",
        if thumb { "_thumb" } else { "" },
        target.ext
    ));

    let cancel_flag = pool.register_download_cancel(cache_key);
    let dl_res = download_location_to_file(
        pool,
        &client,
        account_id,
        chat_id,
        message_id,
        thumb,
        target.location,
        target.file_size,
        target.dc_id,
        &dest_path,
        Arc::clone(&cancel_flag),
    )
    .await;

    if let Err(ref err_msg) = dl_res {
        if used_cache && err_msg.contains("FILE_REFERENCE_") {
            pool.invalidate_cached_raw_message(account_id, chat_id, message_id);
            if let Some(fresh) =
                fetch_single_message(pool, &client, account_id, chat_id, message_id).await?
            {
                raw_msg = fresh;
                if let Some(fresh_target) = resolve_download_target(&raw_msg, thumb, home_dc) {
                    target = fresh_target;
                    let retry_res = download_location_to_file(
                        pool,
                        &client,
                        account_id,
                        chat_id,
                        message_id,
                        thumb,
                        target.location,
                        target.file_size,
                        target.dc_id,
                        &dest_path,
                        Arc::clone(&cancel_flag),
                    )
                    .await;
                    pool.clear_download_cancel(cache_key);
                    retry_res?;
                    let media_url = to_media_scheme_url(&dest_path);
                    if !thumb {
                        pool.emit_event(
                            "telegram:media-downloaded",
                            json!({
                                "accountId": account_id,
                                "chatId": chat_id,
                                "messageId": message_id,
                                "mediaUrl": media_url,
                            }),
                        );
                    }
                    return Ok(Some(media_url));
                }
            }
        }
        pool.clear_download_cancel(cache_key);
        return Err(err_msg.clone());
    }

    pool.clear_download_cancel(cache_key);
    let media_url = to_media_scheme_url(&dest_path);
    if !thumb {
        pool.emit_event(
            "telegram:media-downloaded",
            json!({
                "accountId": account_id,
                "chatId": chat_id,
                "messageId": message_id,
                "mediaUrl": media_url,
            }),
        );
    }
    Ok(Some(media_url))
}

pub(crate) async fn download_photo_to_cache(
    pool: &MtprotoPool,
    account_id: &str,
    photo: &tl::types::Photo,
    dest_path: &Path,
) -> Result<Option<String>, String> {
    if let Ok(meta) = tokio::fs::metadata(dest_path).await {
        if meta.is_file() && meta.len() > 500 {
            return Ok(Some(to_media_scheme_url(dest_path)));
        }
    }
    let client = pool.get_connected_client(account_id)?;
    let home_dc = pool
        .get_session(account_id)
        .and_then(|s| s.home_dc_id().map_err(|e| e.to_string()))
        .unwrap_or(2);
    let thumb_size = photo
        .sizes
        .iter()
        .filter(|s| {
            !matches!(
                s,
                tl::enums::PhotoSize::Empty(_)
                    | tl::enums::PhotoSize::PhotoStrippedSize(_)
                    | tl::enums::PhotoSize::PhotoPathSize(_)
            )
        })
        .max_by_key(|s| photo_size_bytes(s))
        .and_then(|s| photo_size_type(s))
        .unwrap_or("x")
        .to_string();
    let dc_id = if photo.dc_id > 0 { photo.dc_id } else { home_dc };
    let loc = tl::enums::InputFileLocation::InputPhotoFileLocation(
        tl::types::InputPhotoFileLocation {
            id: photo.id,
            access_hash: photo.access_hash,
            file_reference: photo.file_reference.clone(),
            thumb_size,
        },
    );
    let bytes = download_location_to_bytes(&client, loc, dc_id, None).await?;
    if bytes.len() <= 100 {
        return Ok(None);
    }
    if let Some(parent) = dest_path.parent() {
        let _ = tokio::fs::create_dir_all(parent).await;
    }
    tokio::fs::write(dest_path, &bytes)
        .await
        .map_err(|e| format!("Failed writing cached photo: {e}"))?;
    Ok(Some(to_media_scheme_url(dest_path)))
}

pub fn cancel_download(
    pool: &MtprotoPool,
    account_id: &str,
    chat_id: &str,
    message_id: i32,
) -> bool {
    let key = format!("{account_id}_{chat_id}_{message_id}");
    pool.cancel_download(&key)
}

pub async fn send_media(
    pool: &MtprotoPool,
    account_id: &str,
    chat_id: &str,
    options: SendMediaOptions,
) -> Result<MessageItem, String> {
    let client = pool.get_connected_client(account_id)?;
    let input_peer = pool.resolve_input_peer(account_id, chat_id).await?;
    let path = PathBuf::from(&options.file_path);

    let mut file = tokio::fs::File::open(&path)
        .await
        .map_err(|e| format!("Failed opening file {}: {e}", path.display()))?;
    let file_size = file
        .metadata()
        .await
        .map_err(|e| format!("Failed reading file metadata: {e}"))?
        .len();

    let file_name = options
        .file_name
        .clone()
        .filter(|s| !s.is_empty())
        .or_else(|| {
            path.file_name()
                .and_then(|n| n.to_str())
                .map(str::to_string)
        })
        .unwrap_or_else(|| "file.bin".to_string());

    let file_id: i64 = rand::random::<i64>().abs().max(1);
    let chunk_size = DOWNLOAD_CHUNK_SIZE as usize;
    let total_parts = (file_size as usize).div_ceil(chunk_size).max(1) as i32;
    let is_big = file_size > BIG_FILE_THRESHOLD;

    let mut md5_hasher = StreamingMd5::new();
    let mut part_idx = 0i32;
    let mut bytes_sent = 0u64;

    loop {
        let mut buf = vec![0u8; chunk_size];
        let mut read_total = 0usize;
        while read_total < chunk_size {
            let n = file
                .read(&mut buf[read_total..])
                .await
                .map_err(|e| format!("Failed reading upload chunk: {e}"))?;
            if n == 0 {
                break;
            }
            read_total += n;
        }
        if read_total == 0 && part_idx > 0 {
            break;
        }
        buf.truncate(read_total);
        if !is_big {
            md5_hasher.update(&buf);
        }

        if is_big {
            client
                .invoke(&tl::functions::upload::SaveBigFilePart {
                    file_id,
                    file_part: part_idx,
                    file_total_parts: total_parts,
                    bytes: buf,
                })
                .await
                .map_err(|e| format!("upload.saveBigFilePart failed: {e}"))?;
        } else {
            client
                .invoke(&tl::functions::upload::SaveFilePart {
                    file_id,
                    file_part: part_idx,
                    bytes: buf,
                })
                .await
                .map_err(|e| format!("upload.saveFilePart failed: {e}"))?;
        }

        bytes_sent += read_total as u64;
        part_idx += 1;
        let progress = if file_size > 0 {
            ((bytes_sent as f64 / file_size as f64) * 100.0)
                .round()
                .min(100.0) as u32
        } else {
            100
        };
        pool.emit_event(
            "telegram:upload-progress",
            json!({
                "accountId": account_id,
                "chatId": chat_id,
                "uploadId": options.upload_id,
                "progress": progress,
                "bytesSent": bytes_sent,
                "totalBytes": file_size,
                "fileName": file_name,
                "filePath": options.file_path,
            }),
        );
        if bytes_sent >= file_size {
            break;
        }
    }

    let input_file = if is_big {
        tl::enums::InputFile::Big(tl::types::InputFileBig {
            id: file_id,
            parts: part_idx,
            name: file_name.clone(),
        })
    } else {
        let md5_hex = md5_hasher.finalize_hex();
        tl::enums::InputFile::File(tl::types::InputFile {
            id: file_id,
            parts: part_idx,
            name: file_name.clone(),
            md5_checksum: md5_hex,
        })
    };

    let media_kind = if options.force_document == Some(true) {
        "document".to_string()
    } else if options.is_voice == Some(true) {
        "voice".to_string()
    } else if let Some(explicit) = options
        .media_type
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty() && !s.eq_ignore_ascii_case("auto"))
    {
        explicit.to_ascii_lowercase()
    } else {
        let ext = path
            .extension()
            .and_then(|e| e.to_str())
            .map(|s| s.to_ascii_lowercase())
            .unwrap_or_default();
        match ext.as_str() {
            "jpg" | "jpeg" | "png" | "webp" | "bmp" | "heic" => "photo".to_string(),
            "mp4" | "mov" | "mkv" | "webm" | "avi" | "m4v" => "video".to_string(),
            "mp3" | "m4a" | "flac" | "wav" | "aac" | "ogg" | "opus" => "audio".to_string(),
            "gif" => "gif".to_string(),
            _ => "document".to_string(),
        }
    };

    let spoiler = options.is_spoiler.unwrap_or(false);

    let input_media = if media_kind == "photo" || media_kind == "image" {
        tl::enums::InputMedia::UploadedPhoto(tl::types::InputMediaUploadedPhoto {
            spoiler,
            live_photo: false,
            file: input_file,
            stickers: None,
            ttl_seconds: None,
            video: None,
        })
    } else {
        let mut attributes = vec![tl::enums::DocumentAttribute::Filename(
            tl::types::DocumentAttributeFilename {
                file_name: file_name.clone(),
            },
        )];
        let mime_type = options.mime_type.clone().unwrap_or_else(|| {
            if media_kind == "voice" {
                "audio/ogg".to_string()
            } else if media_kind == "video" {
                "video/mp4".to_string()
            } else if media_kind == "audio" {
                "audio/mpeg".to_string()
            } else if media_kind == "gif" {
                "image/gif".to_string()
            } else {
                "application/octet-stream".to_string()
            }
        });

        if media_kind == "voice" {
            let wf = options
                .waveform
                .as_deref()
                .map(mappers::encode_waveform)
                .filter(|b| !b.is_empty());
            attributes.push(tl::enums::DocumentAttribute::Audio(
                tl::types::DocumentAttributeAudio {
                    voice: true,
                    duration: options.duration.unwrap_or(0.0).round() as i32,
                    title: None,
                    performer: None,
                    waveform: wf,
                },
            ));
        } else if media_kind == "video" {
            attributes.push(tl::enums::DocumentAttribute::Video(
                tl::types::DocumentAttributeVideo {
                    round_message: false,
                    supports_streaming: true,
                    nosound: false,
                    duration: options.duration.unwrap_or(0.0),
                    w: options.width.unwrap_or(640),
                    h: options.height.unwrap_or(480),
                    preload_prefix_size: None,
                    video_start_ts: None,
                    video_codec: None,
                    display_metadata: None,
                },
            ));
        } else if media_kind == "audio" {
            attributes.push(tl::enums::DocumentAttribute::Audio(
                tl::types::DocumentAttributeAudio {
                    voice: false,
                    duration: options.duration.unwrap_or(0.0).round() as i32,
                    title: Some(file_name.clone()),
                    performer: None,
                    waveform: None,
                },
            ));
        }

        tl::enums::InputMedia::UploadedDocument(tl::types::InputMediaUploadedDocument {
            nosound_video: false,
            force_file: options.force_document == Some(true)
                || media_kind == "document"
                || media_kind == "file",
            spoiler,
            file: input_file,
            thumb: None,
            mime_type,
            attributes,
            stickers: None,
            video_cover: None,
            video_timestamp: None,
            ttl_seconds: None,
        })
    };

    let monoforum_peer = match options.monoforum_peer_id.as_deref() {
        Some(mp) if !mp.trim().is_empty() => Some(pool.resolve_input_peer(account_id, mp).await?),
        _ => None,
    };

    let reply_to = match (options.reply_to_msg_id, monoforum_peer) {
        (Some(rid), mp) if rid > 0 => {
            Some(tl::enums::InputReplyTo::Message(tl::types::InputReplyToMessage {
                reply_to_msg_id: rid,
                top_msg_id: None,
                reply_to_peer_id: None,
                quote_text: None,
                quote_entities: None,
                quote_offset: None,
                monoforum_peer_id: mp,
                todo_item_id: None,
                poll_option: None,
                quote_rich: None,
            }))
        }
        (_, Some(mp)) => Some(tl::enums::InputReplyTo::MonoForum(
            tl::types::InputReplyToMonoForum {
                monoforum_peer_id: mp,
            },
        )),
        _ => None,
    };

    let schedule_date = if options.schedule_when_online.unwrap_or(false) {
        Some(0x7fff_fffe_i32)
    } else {
        options.schedule_date.map(|d| {
            if d > 10_000_000_000 {
                (d / 1000) as i32
            } else {
                d as i32
            }
        })
    };

    let caption = options.caption.unwrap_or_default();
    let res = client
        .invoke(&tl::functions::messages::SendMedia {
            silent: options.silent.unwrap_or(false),
            background: false,
            clear_draft: false,
            noforwards: false,
            update_stickersets_order: false,
            invert_media: false,
            allow_paid_floodskip: false,
            peer: input_peer,
            reply_to,
            media: input_media,
            message: caption.clone(),
            random_id: rand::random::<i64>().abs().max(1),
            reply_markup: None,
            entities: None,
            schedule_date,
            schedule_repeat_period: None,
            send_as: None,
            quick_reply_shortcut: None,
            effect: None,
            allow_paid_stars: None,
            suggested_post: None,
            transcribed: false,
            transcription_timestamps: None,
        })
        .await
        .map_err(|e| format!("messages.sendMedia failed: {e}"))?;

    let now_sec = chrono::Utc::now().timestamp();
    let msg_id = match res {
        tl::enums::Updates::UpdateShortSentMessage(u) => u.id,
        tl::enums::Updates::UpdateShortMessage(u) => u.id,
        tl::enums::Updates::UpdateShortChatMessage(u) => u.id,
        tl::enums::Updates::Updates(u) => u
            .updates
            .iter()
            .find_map(|upd| match upd {
                tl::enums::Update::MessageId(m) => Some(m.id),
                tl::enums::Update::NewMessage(m) => Some(m.message.id()),
                tl::enums::Update::NewChannelMessage(m) => Some(m.message.id()),
                tl::enums::Update::NewScheduledMessage(m) => Some(m.message.id()),
                _ => None,
            })
            .unwrap_or(now_sec as i32),
        tl::enums::Updates::Combined(u) => u
            .updates
            .iter()
            .find_map(|upd| match upd {
                tl::enums::Update::MessageId(m) => Some(m.id),
                tl::enums::Update::NewMessage(m) => Some(m.message.id()),
                tl::enums::Update::NewChannelMessage(m) => Some(m.message.id()),
                tl::enums::Update::NewScheduledMessage(m) => Some(m.message.id()),
                _ => None,
            })
            .unwrap_or(now_sec as i32),
        _ => now_sec as i32,
    };

    let item = MessageItem {
        id: msg_id,
        chat_id: chat_id.to_string(),
        account_id: account_id.to_string(),
        text: caption,
        date: now_sec,
        is_outgoing: true,
        is_read: Some(false),
        is_voice: if media_kind == "voice" { Some(true) } else { None },
        media_type: Some(media_kind),
        media_file_name: Some(file_name),
        media_file_size: Some(file_size),
        media_duration: options.duration,
        reply_to_msg_id: options.reply_to_msg_id,
        saved_peer_id: options.monoforum_peer_id,
        ..Default::default()
    };
    let _ = messages_repo::upsert_messages(&pool.db, account_id, chat_id, std::slice::from_ref(&item));
    Ok(item)
}

pub async fn get_custom_emoji_data(
    pool: &MtprotoPool,
    account_id: &str,
    document_id: &str,
) -> Result<Option<ProcessedSticker>, String> {
    let doc_id: i64 = document_id
        .trim()
        .parse()
        .map_err(|_| format!("Invalid custom emoji ID: {document_id}"))?;

    if let Some(cached) = check_cached_sticker_variants(&pool.paths.media_cache_dir, document_id) {
        return Ok(Some(cached));
    }

    let client = pool.get_connected_client(account_id)?;
    let docs = client
        .invoke(&tl::functions::messages::GetCustomEmojiDocuments {
            document_id: vec![doc_id],
        })
        .await
        .map_err(|e| format!("messages.getCustomEmojiDocuments failed: {e}"))?;

    let Some(tl::enums::Document::Document(doc)) = docs.into_iter().next() else {
        return Ok(None);
    };
    pool.record_sticker_doc_meta(account_id, &doc, None, None);

    let loc = tl::enums::InputFileLocation::InputDocumentFileLocation(
        tl::types::InputDocumentFileLocation {
            id: doc.id,
            access_hash: doc.access_hash,
            file_reference: doc.file_reference,
            thumb_size: String::new(),
        },
    );
    let bytes = download_location_to_bytes(&client, loc, doc.dc_id, None).await?;
    let raw_tmp = pool
        .paths
        .media_cache_dir
        .join(format!("sticker_{document_id}.bin"));
    tokio::fs::write(&raw_tmp, &bytes)
        .await
        .map_err(|e| format!("Failed writing sticker temp file: {e}"))?;

    Ok(process_downloaded_sticker(
        &pool.paths.media_cache_dir,
        document_id,
        &raw_tmp,
    ))
}

pub async fn get_sticker_data(
    pool: &MtprotoPool,
    account_id: &str,
    document_id: &str,
    access_hash: Option<&str>,
    file_reference_hex: Option<&str>,
    dc_id: Option<i32>,
) -> Result<Option<ProcessedSticker>, String> {
    if let Some(cached) = check_cached_sticker_variants(&pool.paths.media_cache_dir, document_id) {
        return Ok(Some(cached));
    }

    let doc_id: i64 = document_id
        .trim()
        .parse()
        .map_err(|_| format!("Invalid sticker document ID: {document_id}"))?;

    let cached_meta = pool.get_sticker_doc_meta(account_id, doc_id);
    let resolved_hash = access_hash
        .and_then(|s| s.parse::<i64>().ok())
        .or_else(|| cached_meta.as_ref().and_then(|m| m.access_hash))
        .unwrap_or(0);
    let resolved_ref = file_reference_hex
        .and_then(|h| hex::decode(h).ok())
        .or_else(|| cached_meta.as_ref().and_then(|m| m.file_reference.clone()))
        .unwrap_or_default();
    let resolved_dc = dc_id
        .or_else(|| cached_meta.as_ref().and_then(|m| m.dc_id))
        .unwrap_or(2);

    let client = pool.get_connected_client(account_id)?;
    let loc = tl::enums::InputFileLocation::InputDocumentFileLocation(
        tl::types::InputDocumentFileLocation {
            id: doc_id,
            access_hash: resolved_hash,
            file_reference: resolved_ref,
            thumb_size: String::new(),
        },
    );
    let bytes = match download_location_to_bytes(&client, loc, resolved_dc, None).await {
        Ok(b) => b,
        Err(err_msg) if err_msg.contains("FILE_REFERENCE_") => {
            if let Some(set_id) = cached_meta.as_ref().and_then(|m| m.set_id) {
                let set_hash = cached_meta
                    .as_ref()
                    .and_then(|m| m.set_access_hash)
                    .unwrap_or(0);
                let ss_res = client
                    .invoke(&tl::functions::messages::GetStickerSet {
                        stickerset: tl::enums::InputStickerSet::Id(tl::types::InputStickerSetId {
                            id: set_id,
                            access_hash: set_hash,
                        }),
                        hash: 0,
                    })
                    .await
                    .map_err(|e| format!("messages.getStickerSet refresh failed: {e}"))?;

                if let tl::enums::messages::StickerSet::Set(ss) = ss_res {
                    let fresh_doc = ss.documents.iter().find_map(|d| match d {
                        tl::enums::Document::Document(doc) if doc.id == doc_id => Some(doc),
                        _ => None,
                    });
                    if let Some(doc) = fresh_doc {
                        pool.record_sticker_doc_meta(account_id, doc, Some(set_id), Some(set_hash));
                        let fresh_loc = tl::enums::InputFileLocation::InputDocumentFileLocation(
                            tl::types::InputDocumentFileLocation {
                                id: doc.id,
                                access_hash: doc.access_hash,
                                file_reference: doc.file_reference.clone(),
                                thumb_size: String::new(),
                            },
                        );
                        download_location_to_bytes(&client, fresh_loc, doc.dc_id, None).await?
                    } else {
                        return Err(err_msg);
                    }
                } else {
                    return Err(err_msg);
                }
            } else {
                return Err(err_msg);
            }
        }
        Err(err_msg) => return Err(err_msg),
    };
    let raw_tmp = pool
        .paths
        .media_cache_dir
        .join(format!("sticker_{document_id}.bin"));
    tokio::fs::write(&raw_tmp, &bytes)
        .await
        .map_err(|e| format!("Failed writing sticker temp file: {e}"))?;

    Ok(process_downloaded_sticker(
        &pool.paths.media_cache_dir,
        document_id,
        &raw_tmp,
    ))
}

fn check_cached_sticker_variants(media_dir: &Path, sticker_id: &str) -> Option<ProcessedSticker> {
    let json_path = media_dir.join(format!("sticker_{sticker_id}.json"));
    if let crate::media::stickers::StickerValidationResult::Valid { data, .. } =
        validate_cached_sticker_file(&json_path, ".json")
    {
        return Some(ProcessedSticker {
            format: "lottie".to_string(),
            data,
            url: None,
        });
    }
    for (ext, fmt_name) in [
        (".webp", "image"),
        (".png", "image"),
        (".jpg", "image"),
        (".gif", "image"),
        (".webm", "video"),
        (".mp4", "video"),
    ] {
        let p = media_dir.join(format!("sticker_{sticker_id}{ext}"));
        if validate_cached_sticker_file(&p, ext).is_valid() {
            return Some(ProcessedSticker {
                format: fmt_name.to_string(),
                data: None,
                url: Some(to_media_scheme_url(&p)),
            });
        }
    }
    None
}

pub async fn get_saved_gifs(
    pool: &MtprotoPool,
    account_id: &str,
) -> Result<Vec<StickerItem>, String> {
    let client = pool.get_connected_client(account_id)?;
    let res = client
        .invoke(&tl::functions::messages::GetSavedGifs { hash: 0 })
        .await
        .map_err(|e| format!("messages.getSavedGifs failed: {e}"))?;

    let tl::enums::messages::SavedGifs::Gifs(gifs) = res else {
        return Ok(Vec::new());
    };

    let mut out = Vec::new();
    for doc_enum in gifs.gifs {
        if let tl::enums::Document::Document(doc) = doc_enum {
            pool.record_sticker_doc_meta(account_id, &doc, None, None);
            let mut width = None;
            let mut height = None;
            for attr in &doc.attributes {
                if let tl::enums::DocumentAttribute::Video(v) = attr {
                    width = Some(v.w as u32);
                    height = Some(v.h as u32);
                } else if let tl::enums::DocumentAttribute::ImageSize(s) = attr {
                    width = Some(s.w as u32);
                    height = Some(s.h as u32);
                }
            }
            out.push(StickerItem {
                id: doc.id.to_string(),
                access_hash: doc.access_hash.to_string(),
                file_reference_hex: hex::encode(&doc.file_reference),
                mime_type: doc.mime_type,
                dc_id: Some(doc.dc_id),
                emoticon: String::new(),
                is_animated: false,
                is_video: true,
                width,
                height,
                thumbnail_url: None,
            });
        }
    }
    Ok(out)
}

pub async fn send_saved_gif(
    pool: &MtprotoPool,
    account_id: &str,
    chat_id: &str,
    document_id: &str,
    access_hash: &str,
    file_reference_hex: &str,
    reply_to_msg_id: Option<i32>,
) -> Result<bool, String> {
    let client = pool.get_connected_client(account_id)?;
    let input_peer = pool.resolve_input_peer(account_id, chat_id).await?;
    let id: i64 = document_id
        .trim()
        .parse()
        .map_err(|_| format!("Invalid GIF document ID: {document_id}"))?;
    let hash: i64 = access_hash.trim().parse().unwrap_or(0);
    let file_reference = hex::decode(file_reference_hex.trim()).unwrap_or_default();

    let reply_to = reply_to_msg_id.filter(|&r| r > 0).map(|r| {
        tl::enums::InputReplyTo::Message(tl::types::InputReplyToMessage {
            reply_to_msg_id: r,
            top_msg_id: None,
            reply_to_peer_id: None,
            quote_text: None,
            quote_entities: None,
            quote_offset: None,
            monoforum_peer_id: None,
            todo_item_id: None,
            poll_option: None,
            quote_rich: None,
        })
    });

    client
        .invoke(&tl::functions::messages::SendMedia {
            silent: false,
            background: false,
            clear_draft: false,
            noforwards: false,
            update_stickersets_order: false,
            invert_media: false,
            allow_paid_floodskip: false,
            peer: input_peer,
            reply_to,
            media: tl::enums::InputMedia::Document(tl::types::InputMediaDocument {
                spoiler: false,
                id: tl::enums::InputDocument::Document(tl::types::InputDocument {
                    id,
                    access_hash: hash,
                    file_reference,
                }),
                video_cover: None,
                video_timestamp: None,
                ttl_seconds: None,
                query: None,
            }),
            message: String::new(),
            random_id: rand::random::<i64>().abs().max(1),
            reply_markup: None,
            entities: None,
            schedule_date: None,
            schedule_repeat_period: None,
            send_as: None,
            quick_reply_shortcut: None,
            effect: None,
            allow_paid_stars: None,
            suggested_post: None,
            transcribed: false,
            transcription_timestamps: None,
        })
        .await
        .map_err(|e| format!("sendSavedGif failed: {e}"))?;
    Ok(true)
}

pub async fn resolve_rich_photo(
    pool: &MtprotoPool,
    account_id: &str,
    photo_id: &str,
) -> Result<Option<Vec<u8>>, String> {
    let Some(tl::enums::Photo::Photo(photo)) = pool.get_rich_photo(Some(account_id), photo_id)
    else {
        return Ok(None);
    };
    let client = pool.get_connected_client(account_id)?;
    let thumb_size = photo
        .sizes
        .iter()
        .max_by_key(|s| photo_size_bytes(s))
        .and_then(|s| photo_size_type(s))
        .unwrap_or("y")
        .to_string();

    let loc = tl::enums::InputFileLocation::InputPhotoFileLocation(
        tl::types::InputPhotoFileLocation {
            id: photo.id,
            access_hash: photo.access_hash,
            file_reference: photo.file_reference,
            thumb_size,
        },
    );
    let bytes = download_location_to_bytes(&client, loc, photo.dc_id, None).await?;
    Ok(Some(bytes))
}

pub async fn download_avatar(
    pool: &MtprotoPool,
    account_id: &str,
    peer_id: &str,
    big: bool,
) -> Result<Option<String>, String> {
    let suffix = if big { "_big" } else { "" };
    let file_path = pool
        .paths
        .avatars_dir
        .join(format!("avatar_{account_id}_{peer_id}{suffix}.jpg"));
    if let Ok(meta) = tokio::fs::metadata(&file_path).await {
        if meta.is_file() && meta.len() > 500 {
            return Ok(Some(to_media_scheme_url(&file_path)));
        }
    }

    let neg_key = format!("{account_id}_{peer_id}");
    if is_avatar_negatively_cached(&neg_key) {
        return Ok(None);
    }

    let req_key = format!("{account_id}_{peer_id}{suffix}");
    let cell = {
        let mut guard = in_flight_avatars()
            .lock()
            .map_err(|_| "In-flight avatars lock poisoned".to_string())?;
        guard
            .entry(req_key.clone())
            .or_insert_with(|| Arc::new(OnceCell::new()))
            .clone()
    };
    let _cleanup = AvatarInFlightCleanup {
        key: &req_key,
        cell: &cell,
    };

    cell.get_or_init(|| async {
        // Re-check disk & negative cache after acquiring deduplication slot
        if let Ok(meta) = tokio::fs::metadata(&file_path).await {
            if meta.is_file() && meta.len() > 500 {
                return Ok(Some(to_media_scheme_url(&file_path)));
            }
        }
        if is_avatar_negatively_cached(&neg_key) {
            return Ok(None);
        }

        let _permit = avatar_download_semaphore()
            .acquire()
            .await
            .map_err(|_| "Avatar download semaphore closed".to_string())?;

        // Re-check disk once permit is granted in case another variant populated it
        if let Ok(meta) = tokio::fs::metadata(&file_path).await {
            if meta.is_file() && meta.len() > 500 {
                return Ok(Some(to_media_scheme_url(&file_path)));
            }
        }

        let res = download_avatar_inner(pool, account_id, peer_id, big, &file_path).await;
        match &res {
            Ok(None) => mark_avatar_negative(&neg_key),
            Ok(Some(_)) => {
                clear_avatar_negative(&neg_key);
                crate::media::protocol::register_avatar_cache_entry(
                    &pool.paths.avatars_dir,
                    peer_id,
                    &file_path,
                );
            }
            Err(_) => {}
        }
        res
    })
    .await
    .clone()
}

async fn download_avatar_inner(
    pool: &MtprotoPool,
    account_id: &str,
    peer_id: &str,
    big: bool,
    file_path: &Path,
) -> Result<Option<String>, String> {
    let client = pool.get_connected_client(account_id)?;
    let input_peer = pool.resolve_input_peer(account_id, peer_id).await?;

    let photo_id: i64 = match &input_peer {
        tl::enums::InputPeer::User(_) | tl::enums::InputPeer::PeerSelf => {
            let input_user = match &input_peer {
                tl::enums::InputPeer::PeerSelf => tl::enums::InputUser::UserSelf,
                tl::enums::InputPeer::User(u) => tl::enums::InputUser::User(tl::types::InputUser {
                    user_id: u.user_id,
                    access_hash: u.access_hash,
                }),
                _ => unreachable!(),
            };
            let users = client
                .invoke(&tl::functions::users::GetUsers {
                    id: vec![input_user],
                })
                .await
                .map_err(|e| format!("users.getUsers failed: {e}"))?;
            let Some(tl::enums::User::User(u)) = users.into_iter().next() else {
                return Ok(None);
            };
            let Some(tl::enums::UserProfilePhoto::Photo(ph)) = u.photo else {
                return Ok(None);
            };
            ph.photo_id
        }
        tl::enums::InputPeer::Channel(ch) => {
            let res = client
                .invoke(&tl::functions::channels::GetChannels {
                    id: vec![tl::enums::InputChannel::Channel(tl::types::InputChannel {
                        channel_id: ch.channel_id,
                        access_hash: ch.access_hash,
                    })],
                })
                .await
                .map_err(|e| format!("channels.getChannels failed: {e}"))?;
            let chats = match res {
                tl::enums::messages::Chats::Chats(c) => c.chats,
                tl::enums::messages::Chats::Slice(c) => c.chats,
            };
            let Some(tl::enums::Chat::Channel(c)) = chats.into_iter().next() else {
                return Ok(None);
            };
            let tl::enums::ChatPhoto::Photo(ph) = c.photo else {
                return Ok(None);
            };
            ph.photo_id
        }
        tl::enums::InputPeer::Chat(c) => {
            let res = client
                .invoke(&tl::functions::messages::GetChats {
                    id: vec![c.chat_id],
                })
                .await
                .map_err(|e| format!("messages.getChats failed: {e}"))?;
            let chats = match res {
                tl::enums::messages::Chats::Chats(ch) => ch.chats,
                tl::enums::messages::Chats::Slice(ch) => ch.chats,
            };
            let Some(tl::enums::Chat::Chat(ch)) = chats.into_iter().next() else {
                return Ok(None);
            };
            let tl::enums::ChatPhoto::Photo(ph) = ch.photo else {
                return Ok(None);
            };
            ph.photo_id
        }
        _ => return Ok(None),
    };

    let home_dc = pool
        .get_session(account_id)
        .and_then(|s| s.home_dc_id().map_err(|e| e.to_string()))
        .unwrap_or(2);
    let loc = tl::enums::InputFileLocation::InputPeerPhotoFileLocation(
        tl::types::InputPeerPhotoFileLocation {
            big,
            peer: input_peer,
            photo_id,
        },
    );
    let bytes = download_location_to_bytes(&client, loc, home_dc, None).await?;
    if bytes.is_empty() {
        return Ok(None);
    }
    if let Some(parent) = file_path.parent() {
        let _ = tokio::fs::create_dir_all(parent).await;
    }
    tokio::fs::write(file_path, &bytes)
        .await
        .map_err(|e| format!("Failed writing avatar file: {e}"))?;
    Ok(Some(to_media_scheme_url(file_path)))
}

struct StreamingMd5 {
    state: [u32; 4],
    count: u64,
    buffer: [u8; 64],
}

impl StreamingMd5 {
    fn new() -> Self {
        Self {
            state: [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476],
            count: 0,
            buffer: [0u8; 64],
        }
    }

    fn update(&mut self, input: &[u8]) {
        let mut idx = (self.count % 64) as usize;
        self.count += input.len() as u64;
        let mut pos = 0usize;
        if idx > 0 {
            let take = (64 - idx).min(input.len());
            self.buffer[idx..idx + take].copy_from_slice(&input[..take]);
            pos += take;
            idx += take;
            if idx == 64 {
                let block = self.buffer;
                Self::transform(&mut self.state, &block);
            }
        }
        while pos + 64 <= input.len() {
            let block: [u8; 64] = input[pos..pos + 64].try_into().unwrap();
            Self::transform(&mut self.state, &block);
            pos += 64;
        }
        if pos < input.len() {
            let rem = input.len() - pos;
            self.buffer[..rem].copy_from_slice(&input[pos..]);
        }
    }

    fn finalize_hex(mut self) -> String {
        let bit_len = self.count.wrapping_mul(8);
        let idx = (self.count % 64) as usize;
        let pad_len = if idx < 56 { 56 - idx } else { 120 - idx };
        let mut padding = vec![0u8; pad_len];
        padding[0] = 0x80;
        self.update(&padding);
        self.update(&bit_len.to_le_bytes());

        let mut out = [0u8; 16];
        for (i, &w) in self.state.iter().enumerate() {
            out[i * 4..i * 4 + 4].copy_from_slice(&w.to_le_bytes());
        }
        hex::encode(out)
    }

    fn transform(state: &mut [u32; 4], block: &[u8; 64]) {
        const S: [u32; 64] = [
            7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 5, 9, 14, 20, 5, 9, 14,
            20, 5, 9, 14, 20, 5, 9, 14, 20, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11,
            16, 23, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
        ];
        const K: [u32; 64] = [
            0xd76aa478, 0xe8c7b756, 0x242070db, 0xc1bdceee, 0xf57c0faf, 0x4787c62a, 0xa8304613,
            0xfd469501, 0x698098d8, 0x8b44f7af, 0xffff5bb1, 0x895cd7be, 0x6b901122, 0xfd987193,
            0xa679438e, 0x49b40821, 0xf61e2562, 0xc040b340, 0x265e5a51, 0xe9b6c7aa, 0xd62f105d,
            0x02441453, 0xd8a1e681, 0xe7d3fbc8, 0x21e1cde6, 0xc33707d6, 0xf4d50d87, 0x455a14ed,
            0xa9e3e905, 0xfcefa3f8, 0x676f02d9, 0x8d2a4c8a, 0xfffa3942, 0x8771f681, 0x6d9d6122,
            0xfde5380c, 0xa4beea44, 0x4bdecfa9, 0xf6bb4b60, 0xbebfbc70, 0x289b7ec6, 0xeaa127fa,
            0xd4ef3085, 0x04881d05, 0xd9d4d039, 0xe6db99e5, 0x1fa27cf8, 0xc4ac5665, 0xf4292244,
            0x432aff97, 0xab9423a7, 0xfc93a039, 0x655b59c3, 0x8f0ccc92, 0xffeff47d, 0x85845dd1,
            0x6fa87e4f, 0xfe2ce6e0, 0xa3014314, 0x4e0811a1, 0xf7537e82, 0xbd3af235, 0x2ad7d2bb,
            0xeb86d391,
        ];

        let mut m = [0u32; 16];
        for i in 0..16 {
            m[i] = u32::from_le_bytes(block[i * 4..i * 4 + 4].try_into().unwrap());
        }
        let [mut a, mut b, mut c, mut d] = *state;
        for i in 0..64 {
            let (f, g) = match i {
                0..=15 => ((b & c) | (!b & d), i),
                16..=31 => ((d & b) | (!d & c), (5 * i + 1) % 16),
                32..=47 => (b ^ c ^ d, (3 * i + 5) % 16),
                _ => (c ^ (b | !d), (7 * i) % 16),
            };
            let temp = d;
            d = c;
            c = b;
            let sum = a.wrapping_add(f).wrapping_add(K[i]).wrapping_add(m[g]);
            b = b.wrapping_add(sum.rotate_left(S[i]));
            a = temp;
        }
        state[0] = state[0].wrapping_add(a);
        state[1] = state[1].wrapping_add(b);
        state[2] = state[2].wrapping_add(c);
        state[3] = state[3].wrapping_add(d);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_to_media_scheme_url_special_chars_and_roots() {
        let win_url = to_media_scheme_url(Path::new(r"C:\Guidegram\cache\a+b&c#d?e.mp4"));
        assert_eq!(
            win_url,
            "guidegram-media://local/C:/Guidegram/cache/a%2Bb%26c%23d%3Fe.mp4"
        );
        let decoded = crate::media::protocol::resolve_media_url_to_path(&win_url).unwrap();
        assert_eq!(
            decoded.to_string_lossy().replace('\\', "/"),
            "C:/Guidegram/cache/a+b&c#d?e.mp4"
        );

        let posix_url = to_media_scheme_url(Path::new("/var/tmp/photo+1 #2?.jpg"));
        assert_eq!(
            posix_url,
            "guidegram-media://local//var/tmp/photo%2B1%20%232%3F.jpg"
        );
    }

    #[test]
    fn test_send_media_options_camel_case_fields() {
        let opts: SendMediaOptions = serde_json::from_value(json!({
            "filePath": "/tmp/voice.ogg",
            "isVoice": true,
            "forceDocument": false,
            "isSpoiler": true,
            "monoforumPeerId": "123456",
            "scheduleDate": 1766900000000_i64,
            "scheduleWhenOnline": false,
            "uploadId": "up_1"
        }))
        .unwrap();
        assert_eq!(opts.is_voice, Some(true));
        assert_eq!(opts.force_document, Some(false));
        assert_eq!(opts.is_spoiler, Some(true));
        assert_eq!(opts.monoforum_peer_id.as_deref(), Some("123456"));
        assert_eq!(opts.schedule_date, Some(1766900000000_i64));
        assert_eq!(opts.schedule_when_online, Some(false));
        assert_eq!(opts.upload_id.as_deref(), Some("up_1"));
    }

    #[test]
    fn test_avatar_negative_cache_and_semaphore_bounds() {
        let key = "test_acc_999999_neg";
        assert!(!is_avatar_negatively_cached(key));
        mark_avatar_negative(key);
        assert!(is_avatar_negatively_cached(key));
        clear_avatar_negative(key);
        assert!(!is_avatar_negatively_cached(key));
        assert_eq!(
            avatar_download_semaphore().available_permits(),
            AVATAR_DOWNLOAD_MAX_CONCURRENCY
        );
    }
}
