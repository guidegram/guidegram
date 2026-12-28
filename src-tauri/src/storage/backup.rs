use crate::models::AppConfig;
use crate::storage::db::SqliteDb;
use crate::storage::locator::sanitize_account_id;
use guidegram_core::store_codec::{gzip_compress_impl, gzip_decompress_impl};
use std::fs;
use std::path::Path;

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
}
