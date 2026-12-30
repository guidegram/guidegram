use crate::models::AppConfig;
use crate::storage::db::SqliteDb;
use crate::storage::locator::sanitize_account_id;
use guidegram_core::store_codec::{gzip_compress_impl, gzip_decompress_impl};
use guidegram_core::vault_crypto::{
    aes256_gcm_decrypt_impl, aes256_gcm_encrypt_impl, pbkdf2_sha256_impl, sha256_impl,
};
use rand::RngCore;
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Component, Path, PathBuf};
use std::sync::atomic::{compiler_fence, Ordering};

const ENCRYPTED_BACKUP_MAGIC: &[u8; 8] = b"GGBK0001";
const ARCHIVE_PAYLOAD_MAGIC: &[u8; 8] = b"GGAR0001";
const ENCRYPTED_BACKUP_AAD: &[u8] = b"guidegram-portable-backup-v1";
const BACKUP_PBKDF2_ITERS: u32 = 120_000;
const MAX_ARCHIVE_ENTRIES: usize = 50_000;
const MAX_ARCHIVE_UNCOMPRESSED_BYTES: usize = 1024 * 1024 * 1024;

pub fn ensure_safe_backup_dirs(safe_backup_dir: &Path) -> Result<(), String> {
    for sub in [
        safe_backup_dir.to_path_buf(),
        safe_backup_dir.join("sessions"),
        safe_backup_dir.join("audit_logs"),
    ] {
        if !sub.exists() {
            fs::create_dir_all(&sub)
                .map_err(|e| format!("Failed to create safe_backup dir {}: {e}", sub.display()))?;
        }
    }
    Ok(())
}

fn write_atomic(target: &Path, data: &[u8]) -> Result<(), String> {
    let parent = target
        .parent()
        .ok_or_else(|| format!("Invalid target path without parent: {}", target.display()))?;
    let file_name = target
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("backup");
    let nanos = chrono::Utc::now().timestamp_nanos_opt().unwrap_or(0);
    let tmp = parent.join(format!(".{file_name}.{}.{nanos}.tmp", std::process::id()));

    if let Err(e) = fs::write(&tmp, data) {
        let _ = fs::remove_file(&tmp);
        return Err(format!("Failed writing temp backup {}: {e}", tmp.display()));
    }

    if let Err(rename_err) = fs::rename(&tmp, target) {
        let _ = fs::remove_file(target);
        if let Err(retry_err) = fs::rename(&tmp, target) {
            let _ = fs::remove_file(&tmp);
            return Err(format!(
                "Failed committing atomic backup {} ({rename_err}; {retry_err})",
                target.display()
            ));
        }
    }
    Ok(())
}

pub fn mirror_config(safe_backup_dir: &Path, config: &AppConfig) -> Result<(), String> {
    if config.accounts.is_empty() {
        return Ok(());
    }
    ensure_safe_backup_dirs(safe_backup_dir)?;
    let mut sanitized = config.clone();
    for acc in &mut sanitized.accounts {
        acc.session_string = None;
    }
    let target = safe_backup_dir.join("config.json");
    let json = serde_json::to_string(&sanitized)
        .map_err(|e| format!("Failed to serialize backup config: {e}"))?;
    write_atomic(&target, json.as_bytes())
}

pub fn read_backup_config(safe_backup_dir: &Path) -> Option<AppConfig> {
    let target = safe_backup_dir.join("config.json");
    let raw = fs::read_to_string(target).ok()?;
    serde_json::from_str::<AppConfig>(&raw).ok()
}

pub fn mirror_session_string(
    safe_backup_dir: &Path,
    account_id: &str,
    payload: &str,
) -> Result<(), String> {
    let trimmed = payload.trim();
    if trimmed.is_empty() {
        return Err(format!("Refusing to mirror empty session for {account_id}"));
    }
    let safe_id = sanitize_account_id(account_id)?;
    ensure_safe_backup_dirs(safe_backup_dir)?;
    let target = safe_backup_dir
        .join("sessions")
        .join(format!("session_{safe_id}.txt"));
    write_atomic(&target, trimmed.as_bytes())
}

pub fn read_backup_session_string(safe_backup_dir: &Path, account_id: &str) -> Option<String> {
    let safe_id = sanitize_account_id(account_id).ok()?;
    let target = safe_backup_dir
        .join("sessions")
        .join(format!("session_{safe_id}.txt"));
    let raw = fs::read_to_string(target).ok()?;
    let trimmed = raw.trim().to_string();
    if trimmed.is_empty() {
        None
    } else {
        Some(trimmed)
    }
}

pub fn remove_mirrored_session(safe_backup_dir: &Path, account_id: &str) -> Result<(), String> {
    let safe_id = sanitize_account_id(account_id)?;
    let target = safe_backup_dir
        .join("sessions")
        .join(format!("session_{safe_id}.txt"));
    match fs::remove_file(&target) {
        Ok(()) => Ok(()),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(()),
        Err(e) => Err(format!("Failed to remove mirrored session {safe_id}: {e}")),
    }
}

pub fn mirror_audit_snapshot(
    safe_backup_dir: &Path,
    account_id: &str,
    audit_json: &str,
) -> Result<(), String> {
    let safe_id = sanitize_account_id(account_id)?;
    ensure_safe_backup_dirs(safe_backup_dir)?;
    let audit_dir = safe_backup_dir.join("audit_logs");
    let json_path = audit_dir.join(format!("audit_{safe_id}.json"));
    let gz_path = audit_dir.join(format!("audit_{safe_id}.json.gz"));
    write_atomic(&json_path, audit_json.as_bytes())?;
    let gz_bytes = gzip_compress_impl(audit_json.as_bytes())?;
    write_atomic(&gz_path, &gz_bytes)?;
    Ok(())
}

pub fn read_audit_file_text(path: &Path) -> Result<String, String> {
    let bytes = fs::read(path)
        .map_err(|e| format!("Failed to read audit file {}: {e}", path.display()))?;
    if bytes.len() >= 2 && bytes[0] == 0x1f && bytes[1] == 0x8b {
        let decompressed = gzip_decompress_impl(&bytes)?;
        String::from_utf8(decompressed)
            .map_err(|e| format!("Invalid UTF-8 in gzipped audit file: {e}"))
    } else {
        String::from_utf8(bytes)
            .map_err(|e| format!("Invalid UTF-8 in audit file: {e}"))
    }
}

pub fn backup_database_snapshot(db: &SqliteDb, safe_backup_dir: &Path) -> Result<(), String> {
    ensure_safe_backup_dirs(safe_backup_dir)?;
    let dest = safe_backup_dir.join("guidegram.db.bak");
    let nanos = chrono::Utc::now().timestamp_nanos_opt().unwrap_or(0);
    let tmp = safe_backup_dir.join(format!(
        "guidegram.db.bak.{}.{nanos}.tmp",
        std::process::id()
    ));
    let _ = fs::remove_file(&tmp);

    if let Err(err) = db.with_writer(|conn| {
        let mut dst_conn = rusqlite::Connection::open(&tmp)
            .map_err(|e| format!("Failed to open backup destination DB: {e}"))?;
        let backup = rusqlite::backup::Backup::new(conn, &mut dst_conn)
            .map_err(|e| format!("Failed to init SQLite backup: {e}"))?;
        backup
            .run_to_completion(100, std::time::Duration::from_millis(5), None)
            .map_err(|e| format!("Failed running SQLite backup: {e}"))?;
        Ok(())
    }) {
        let _ = fs::remove_file(&tmp);
        return Err(err);
    }

    fs::rename(&tmp, &dest)
        .or_else(|_| {
            let _ = fs::remove_file(&dest);
            fs::rename(&tmp, &dest)
        })
        .map_err(|e| {
            let _ = fs::remove_file(&tmp);
            format!("Failed committing SQLite backup snapshot: {e}")
        })?;
    Ok(())
}

pub fn restore_database_if_missing(db_path: &Path, safe_backup_dir: &Path) -> bool {
    if db_path.exists() {
        return false;
    }
    let bak = safe_backup_dir.join("guidegram.db.bak");
    if !bak.exists() {
        return false;
    }
    if let Some(parent) = db_path.parent() {
        if fs::create_dir_all(parent).is_err() {
            return false;
        }
    }
    let tmp = db_path.with_extension(format!("restore.{}.tmp", std::process::id()));
    let _ = fs::remove_file(&tmp);
    if fs::copy(&bak, &tmp).is_err() {
        let _ = fs::remove_file(&tmp);
        return false;
    }
    if fs::rename(&tmp, db_path).is_err() {
        let _ = fs::remove_file(&tmp);
        return false;
    }
    true
}

// --- L4: AES-256-GCM Encrypted Portable `./data` Snapshot Export & Restore ---

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EncryptedBackupSummary {
    pub output_path: String,
    pub file_count: usize,
    pub raw_bytes: u64,
    pub compressed_bytes: u64,
    pub encrypted_bytes: u64,
    pub sha256_hex: String,
    pub created_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EncryptedBackupEntryMeta {
    pub path: String,
    pub size_bytes: u64,
    pub sha256_hex: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EncryptedBackupManifest {
    pub format: String,
    pub entry_count: usize,
    pub total_raw_bytes: u64,
    pub entries: Vec<EncryptedBackupEntryMeta>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EncryptedRestoreSummary {
    pub target_dir: String,
    pub restored_files: usize,
    pub skipped_files: usize,
    pub total_bytes: u64,
}

fn wipe_slice(buf: &mut [u8]) {
    for b in buf.iter_mut() {
        unsafe {
            std::ptr::write_volatile(b, 0);
        }
    }
    compiler_fence(Ordering::SeqCst);
}

fn sha256_hex_slice(data: &[u8]) -> String {
    let d = sha256_impl(data);
    let mut out = String::with_capacity(64);
    for b in d {
        use std::fmt::Write as _;
        let _ = write!(out, "{b:02x}");
    }
    out
}

fn validate_archive_rel_path(raw: &str) -> Result<PathBuf, String> {
    if raw.is_empty()
        || raw.len() > 512
        || raw.starts_with('/')
        || raw.starts_with('\\')
        || raw.contains(':')
        || raw.contains('\0')
        || raw.contains("..")
        || raw.chars().any(|c| c.is_control())
    {
        return Err(format!("Unsafe archive entry path rejected: '{raw}'"));
    }
    let rel = Path::new(raw);
    let mut normalized = PathBuf::new();
    for comp in rel.components() {
        match comp {
            Component::Normal(part) => normalized.push(part),
            _ => return Err(format!("Path traversal component rejected in '{raw}'")),
        }
    }
    if normalized.as_os_str().is_empty() {
        return Err("Empty archive entry path rejected".to_string());
    }
    Ok(normalized)
}

fn collect_portable_data_entries(
    db: Option<&SqliteDb>,
    data_dir: &Path,
) -> Result<Vec<(String, Vec<u8>)>, String> {
    if !data_dir.is_dir() {
        return Err(format!(
            "Portable data directory does not exist: {}",
            data_dir.display()
        ));
    }

    let mut entries: Vec<(String, Vec<u8>)> = Vec::new();
    let mut total_bytes = 0usize;

    // 1. Consistent SQLite DB snapshot if available
    if let Some(sqlite_db) = db {
        if sqlite_db.db_path().is_some() {
            let tmp_bak = std::env::temp_dir().join(format!(
                "gg_l4_db_snap_{}_{}.db",
                std::process::id(),
                chrono::Utc::now().timestamp_nanos_opt().unwrap_or(0)
            ));
            let _ = fs::remove_file(&tmp_bak);
            let snap_res = sqlite_db.with_writer(|conn| {
                let mut dst = rusqlite::Connection::open(&tmp_bak)
                    .map_err(|e| format!("Failed creating SQLite backup snapshot: {e}"))?;
                let b = rusqlite::backup::Backup::new(conn, &mut dst)
                    .map_err(|e| format!("Failed initializing SQLite backup: {e}"))?;
                b.run_to_completion(100, std::time::Duration::from_millis(2), None)
                    .map_err(|e| format!("Failed running SQLite backup: {e}"))?;
                Ok(())
            });
            if let Ok(()) = snap_res {
                if let Ok(db_bytes) = fs::read(&tmp_bak) {
                    total_bytes = total_bytes
                        .checked_add(db_bytes.len())
                        .ok_or_else(|| "Archive size overflow".to_string())?;
                    entries.push(("guidegram.db".to_string(), db_bytes));
                }
            }
            let _ = fs::remove_file(&tmp_bak);
        }
    }

    // 2. Walk ./data tree excluding transient dirs/WAL sidecars
    let mut stack = vec![data_dir.to_path_buf()];
    while let Some(dir) = stack.pop() {
        let read_dir = fs::read_dir(&dir)
            .map_err(|e| format!("Failed reading directory {}: {e}", dir.display()))?;
        for item in read_dir.flatten() {
            let p = item.path();
            let file_type = match item.file_type() {
                Ok(ft) => ft,
                Err(_) => continue,
            };
            if file_type.is_symlink() {
                continue;
            }
            let rel = match p.strip_prefix(data_dir) {
                Ok(r) => r,
                Err(_) => continue,
            };
            let rel_posix = rel.to_string_lossy().replace('\\', "/");
            if rel_posix.is_empty() {
                continue;
            }
            if file_type.is_dir() {
                if matches!(
                    rel_posix.as_str(),
                    "temp" | "logs" | "crash_dumps" | "media_cache"
                ) {
                    continue;
                }
                stack.push(p);
                continue;
            }
            if !file_type.is_file() {
                continue;
            }
            if rel_posix == "guidegram.db" && entries.iter().any(|(k, _)| k == "guidegram.db") {
                continue;
            }
            if rel_posix.ends_with(".tmp")
                || rel_posix.ends_with("-wal")
                || rel_posix.ends_with("-shm")
                || rel_posix.ends_with(".ggbackup")
            {
                continue;
            }
            if entries.len() >= MAX_ARCHIVE_ENTRIES {
                return Err("Portable data exceeds max archive entry count".to_string());
            }
            let bytes = fs::read(&p)
                .map_err(|e| format!("Failed reading data file {}: {e}", p.display()))?;
            total_bytes = total_bytes
                .checked_add(bytes.len())
                .ok_or_else(|| "Archive size overflow".to_string())?;
            if total_bytes > MAX_ARCHIVE_UNCOMPRESSED_BYTES {
                return Err("Portable data exceeds 1 GiB uncompressed archive limit".to_string());
            }
            entries.push((rel_posix, bytes));
        }
    }

    entries.sort_by(|a, b| a.0.cmp(&b.0));
    Ok(entries)
}

fn pack_archive_entries(entries: &[(String, Vec<u8>)]) -> Result<(Vec<u8>, u64), String> {
    let mut raw = Vec::with_capacity(64 + entries.len() * 64);
    raw.extend_from_slice(ARCHIVE_PAYLOAD_MAGIC);
    let count = u32::try_from(entries.len()).map_err(|_| "Too many archive entries".to_string())?;
    raw.extend_from_slice(&count.to_le_bytes());

    let mut total_raw = 0u64;
    for (rel_path, data) in entries {
        let _ = validate_archive_rel_path(rel_path)?;
        let path_bytes = rel_path.as_bytes();
        let path_len =
            u16::try_from(path_bytes.len()).map_err(|_| "Archive path too long".to_string())?;
        let digest = sha256_impl(data);
        let data_len = data.len() as u64;
        total_raw = total_raw.saturating_add(data_len);

        raw.extend_from_slice(&path_len.to_le_bytes());
        raw.extend_from_slice(path_bytes);
        raw.extend_from_slice(&digest);
        raw.extend_from_slice(&data_len.to_le_bytes());
        raw.extend_from_slice(data);
    }

    Ok((raw, total_raw))
}

fn unpack_archive_entries(raw: &[u8]) -> Result<Vec<(String, [u8; 32], Vec<u8>)>, String> {
    if raw.len() < 12 || &raw[0..8] != ARCHIVE_PAYLOAD_MAGIC {
        return Err("Invalid decrypted archive payload header".to_string());
    }
    let count = u32::from_le_bytes([raw[8], raw[9], raw[10], raw[11]]) as usize;
    if count > MAX_ARCHIVE_ENTRIES {
        return Err("Archive entry count exceeds safety limit".to_string());
    }

    let mut pos = 12usize;
    let mut total_bytes = 0usize;
    let mut out = Vec::with_capacity(count.min(1024));

    for _ in 0..count {
        let plen_slice = raw
            .get(pos..pos + 2)
            .ok_or_else(|| "Truncated archive path length".to_string())?;
        pos += 2;
        let path_len = u16::from_le_bytes([plen_slice[0], plen_slice[1]]) as usize;

        let path_slice = raw
            .get(pos..pos + path_len)
            .ok_or_else(|| "Truncated archive path".to_string())?;
        pos += path_len;
        let rel_path = String::from_utf8(path_slice.to_vec())
            .map_err(|_| "Archive entry path is not valid UTF-8".to_string())?;
        let _ = validate_archive_rel_path(&rel_path)?;

        let sha_slice = raw
            .get(pos..pos + 32)
            .ok_or_else(|| "Truncated archive entry checksum".to_string())?;
        pos += 32;
        let mut expected_sha = [0u8; 32];
        expected_sha.copy_from_slice(sha_slice);

        let dlen_slice = raw
            .get(pos..pos + 8)
            .ok_or_else(|| "Truncated archive entry size".to_string())?;
        pos += 8;
        let data_len = u64::from_le_bytes([
            dlen_slice[0],
            dlen_slice[1],
            dlen_slice[2],
            dlen_slice[3],
            dlen_slice[4],
            dlen_slice[5],
            dlen_slice[6],
            dlen_slice[7],
        ]) as usize;

        total_bytes = total_bytes
            .checked_add(data_len)
            .ok_or_else(|| "Archive uncompressed size overflow".to_string())?;
        if total_bytes > MAX_ARCHIVE_UNCOMPRESSED_BYTES {
            return Err("Archive uncompressed payload exceeds 1 GiB limit".to_string());
        }

        let data = raw
            .get(pos..pos + data_len)
            .ok_or_else(|| "Truncated archive entry bytes".to_string())?
            .to_vec();
        pos += data_len;

        if sha256_impl(&data) != expected_sha {
            return Err(format!("Checksum mismatch inside backup entry '{rel_path}'"));
        }

        out.push((rel_path, expected_sha, data));
    }

    Ok(out)
}

fn decrypt_archive_envelope(
    archive_path: &Path,
    passphrase: &str,
) -> Result<Vec<(String, [u8; 32], Vec<u8>)>, String> {
    let mut pass_bytes = passphrase.as_bytes().to_vec();
    if pass_bytes.len() < 4 {
        wipe_slice(&mut pass_bytes);
        return Err("Backup passphrase must be at least 4 characters".to_string());
    }

    let blob = fs::read(archive_path)
        .map_err(|e| format!("Failed reading encrypted backup {}: {e}", archive_path.display()))?;
    // Header: magic(8) + iters(4) + salt(16) + nonce(12) + tag(16) = 56 bytes
    if blob.len() < 56 || &blob[0..8] != ENCRYPTED_BACKUP_MAGIC {
        wipe_slice(&mut pass_bytes);
        return Err("Invalid encrypted backup file magic header".to_string());
    }

    let iters = u32::from_le_bytes([blob[8], blob[9], blob[10], blob[11]]);
    if !(10_000..=2_000_000).contains(&iters) {
        wipe_slice(&mut pass_bytes);
        return Err("Unsupported PBKDF2 iteration count in backup header".to_string());
    }
    let salt = &blob[12..28];
    let nonce = &blob[28..40];
    let tag = &blob[40..56];
    let ciphertext = &blob[56..];

    let mut key = match pbkdf2_sha256_impl(&pass_bytes, salt, iters, 32) {
        Ok(k) => k,
        Err(e) => {
            wipe_slice(&mut pass_bytes);
            return Err(e);
        }
    };
    wipe_slice(&mut pass_bytes);

    let dec_res = aes256_gcm_decrypt_impl(&key, nonce, ciphertext, tag, ENCRYPTED_BACKUP_AAD);
    wipe_slice(&mut key);

    let gz_bytes = dec_res.map_err(|_| {
        "Decryption failed: wrong passphrase or tampered encrypted backup archive".to_string()
    })?;
    let raw = gzip_decompress_impl(&gz_bytes)?;
    unpack_archive_entries(&raw)
}

pub fn export_encrypted_data_snapshot(
    db: Option<&SqliteDb>,
    data_dir: &Path,
    output_path: &Path,
    passphrase: &str,
) -> Result<EncryptedBackupSummary, String> {
    let mut pass_bytes = passphrase.as_bytes().to_vec();
    if pass_bytes.len() < 4 {
        wipe_slice(&mut pass_bytes);
        return Err("Backup passphrase must be at least 4 characters".to_string());
    }

    let entries = match collect_portable_data_entries(db, data_dir) {
        Ok(e) => e,
        Err(err) => {
            wipe_slice(&mut pass_bytes);
            return Err(err);
        }
    };
    let (raw_payload, total_raw) = match pack_archive_entries(&entries) {
        Ok(v) => v,
        Err(err) => {
            wipe_slice(&mut pass_bytes);
            return Err(err);
        }
    };
    let compressed = match gzip_compress_impl(&raw_payload) {
        Ok(c) => c,
        Err(err) => {
            wipe_slice(&mut pass_bytes);
            return Err(err);
        }
    };

    let mut salt = [0u8; 16];
    let mut nonce = [0u8; 12];
    rand::thread_rng().fill_bytes(&mut salt);
    rand::thread_rng().fill_bytes(&mut nonce);

    let mut key = match pbkdf2_sha256_impl(&pass_bytes, &salt, BACKUP_PBKDF2_ITERS, 32) {
        Ok(k) => k,
        Err(err) => {
            wipe_slice(&mut pass_bytes);
            return Err(err);
        }
    };
    wipe_slice(&mut pass_bytes);

    let enc_res = aes256_gcm_encrypt_impl(&key, &nonce, &compressed, ENCRYPTED_BACKUP_AAD);
    wipe_slice(&mut key);
    let (ciphertext, tag) = enc_res?;

    let mut out_blob = Vec::with_capacity(56 + ciphertext.len());
    out_blob.extend_from_slice(ENCRYPTED_BACKUP_MAGIC);
    out_blob.extend_from_slice(&BACKUP_PBKDF2_ITERS.to_le_bytes());
    out_blob.extend_from_slice(&salt);
    out_blob.extend_from_slice(&nonce);
    out_blob.extend_from_slice(&tag);
    out_blob.extend_from_slice(&ciphertext);

    if let Some(parent) = output_path.parent() {
        fs::create_dir_all(parent)
            .map_err(|e| format!("Failed creating backup output dir {}: {e}", parent.display()))?;
    }
    write_atomic(output_path, &out_blob)?;

    Ok(EncryptedBackupSummary {
        output_path: output_path.to_string_lossy().to_string(),
        file_count: entries.len(),
        raw_bytes: total_raw,
        compressed_bytes: compressed.len() as u64,
        encrypted_bytes: out_blob.len() as u64,
        sha256_hex: sha256_hex_slice(&out_blob),
        created_at: chrono::Utc::now().timestamp_millis(),
    })
}

pub fn inspect_encrypted_data_snapshot(
    archive_path: &Path,
    passphrase: &str,
) -> Result<EncryptedBackupManifest, String> {
    let entries = decrypt_archive_envelope(archive_path, passphrase)?;
    let mut total_raw = 0u64;
    let mut metas = Vec::with_capacity(entries.len());
    for (rel_path, digest, data) in entries {
        let size = data.len() as u64;
        total_raw = total_raw.saturating_add(size);
        let mut hex_str = String::with_capacity(64);
        for b in digest {
            use std::fmt::Write as _;
            let _ = write!(hex_str, "{b:02x}");
        }
        metas.push(EncryptedBackupEntryMeta {
            path: rel_path,
            size_bytes: size,
            sha256_hex: hex_str,
        });
    }
    Ok(EncryptedBackupManifest {
        format: "GGBK0001/AES-256-GCM".to_string(),
        entry_count: metas.len(),
        total_raw_bytes: total_raw,
        entries: metas,
    })
}

pub fn restore_encrypted_data_snapshot(
    archive_path: &Path,
    target_data_dir: &Path,
    passphrase: &str,
    overwrite: bool,
) -> Result<EncryptedRestoreSummary, String> {
    let entries = decrypt_archive_envelope(archive_path, passphrase)?;
    fs::create_dir_all(target_data_dir).map_err(|e| {
        format!(
            "Failed creating restore directory {}: {e}",
            target_data_dir.display()
        )
    })?;

    let mut restored_files = 0usize;
    let mut skipped_files = 0usize;
    let mut total_bytes = 0u64;

    for (rel_path, _digest, data) in entries {
        let safe_rel = validate_archive_rel_path(&rel_path)?;
        let dest = target_data_dir.join(&safe_rel);
        if !dest.starts_with(target_data_dir) {
            return Err(format!("Path traversal blocked for '{rel_path}'"));
        }
        if dest.exists() && !overwrite {
            skipped_files += 1;
            continue;
        }
        if let Some(parent) = dest.parent() {
            fs::create_dir_all(parent)
                .map_err(|e| format!("Failed creating dir {}: {e}", parent.display()))?;
        }
        write_atomic(&dest, &data)?;
        restored_files += 1;
        total_bytes = total_bytes.saturating_add(data.len() as u64);
    }

    Ok(EncryptedRestoreSummary {
        target_dir: target_data_dir.to_string_lossy().to_string(),
        restored_files,
        skipped_files,
        total_bytes,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_data_shield_mirror_and_restore() {
        let dir = std::env::temp_dir().join(format!("guidegram_backup_test_{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        let safe_dir = dir.join("safe_backup");

        let mut cfg = AppConfig::default();
        cfg.accounts.push(crate::models::AccountInfo {
            id: "12345".to_string(),
            phone: "+10000000000".to_string(),
            first_name: "Test".to_string(),
            ..Default::default()
        });

        mirror_config(&safe_dir, &cfg).expect("mirror config");
        let restored = read_backup_config(&safe_dir).expect("read backup config");
        assert_eq!(restored.accounts.len(), 1);
        assert_eq!(restored.accounts[0].id, "12345");

        mirror_session_string(&safe_dir, "12345", "ENC:GCM:abc").expect("mirror session");
        assert_eq!(
            read_backup_session_string(&safe_dir, "12345").as_deref(),
            Some("ENC:GCM:abc")
        );

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn test_l4_encrypted_portable_snapshot_roundtrip_and_security() {
        let root = std::env::temp_dir().join(format!("guidegram_l4_enc_bak_{}", std::process::id()));
        let _ = fs::remove_dir_all(&root);
        let src_data = root.join("src_data");
        let dst_data = root.join("dst_data");
        let archive_path = root.join("portable_snap.ggbackup");

        fs::create_dir_all(src_data.join("sessions")).unwrap();
        fs::create_dir_all(src_data.join("temp")).unwrap();
        fs::write(src_data.join("sessions/acc1.txt"), b"session_secret_payload").unwrap();
        fs::write(src_data.join("temp/ignored.tmp"), b"transient").unwrap();

        let db = SqliteDb::open(&src_data.join("guidegram.db")).unwrap();
        crate::storage::kv_repo::kv_set(&db, "l4_test_key", "\"l4_ok\"").unwrap();

        let summary = export_encrypted_data_snapshot(
            Some(&db),
            &src_data,
            &archive_path,
            "StrongPassphrase!2026",
        )
        .expect("export encrypted snapshot");
        assert!(summary.file_count >= 2);
        assert!(archive_path.is_file());

        // Raw archive must not leak plaintext
        let raw_archive = fs::read(&archive_path).unwrap();
        assert!(!raw_archive
            .windows(b"session_secret_payload".len())
            .any(|w| w == b"session_secret_payload"));

        // Wrong passphrase must fail
        assert!(inspect_encrypted_data_snapshot(&archive_path, "WrongPass").is_err());

        let manifest =
            inspect_encrypted_data_snapshot(&archive_path, "StrongPassphrase!2026").unwrap();
        assert!(manifest.entries.iter().any(|e| e.path == "guidegram.db"));
        assert!(manifest.entries.iter().any(|e| e.path == "sessions/acc1.txt"));
        assert!(!manifest.entries.iter().any(|e| e.path.contains("ignored.tmp")));

        let restored = restore_encrypted_data_snapshot(
            &archive_path,
            &dst_data,
            "StrongPassphrase!2026",
            true,
        )
        .expect("restore encrypted snapshot");
        assert!(restored.restored_files >= 2);
        assert_eq!(
            fs::read(dst_data.join("sessions/acc1.txt")).unwrap(),
            b"session_secret_payload"
        );

        let restored_db = SqliteDb::open(&dst_data.join("guidegram.db")).unwrap();
        assert_eq!(
            crate::storage::kv_repo::kv_get(&restored_db, "l4_test_key")
                .unwrap()
                .as_deref(),
            Some("\"l4_ok\"")
        );

        // Path traversal must be rejected
        assert!(validate_archive_rel_path("../../evil.txt").is_err());
        assert!(validate_archive_rel_path("C:\\Windows\\system32").is_err());
        assert!(validate_archive_rel_path("/etc/passwd").is_err());

        drop(db);
        drop(restored_db);
        let _ = fs::remove_dir_all(&root);
    }
}
