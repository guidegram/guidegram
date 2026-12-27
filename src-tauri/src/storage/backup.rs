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

pub fn mirror_config(safe_backup_dir: &Path, config: &AppConfig) -> Result<(), String> {
    if config.accounts.is_empty() {
        return Ok(());
    }
    ensure_safe_backup_dirs(safe_backup_dir)?;
    let target = safe_backup_dir.join("config.json");
    let tmp = safe_backup_dir.join(format!(".config.json.{}.tmp", std::process::id()));
    let json = serde_json::to_string(config)
        .map_err(|e| format!("Failed to serialize backup config: {e}"))?;
    fs::write(&tmp, json.as_bytes())
        .map_err(|e| format!("Failed to write safe_backup config tmp: {e}"))?;
    fs::rename(&tmp, &target).or_else(|_| {
        let _ = fs::remove_file(&tmp);
        fs::write(&target, json.as_bytes())
    }).map_err(|e| format!("Failed to commit safe_backup config: {e}"))?;
    Ok(())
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
    let safe_id = sanitize_account_id(account_id)?;
    ensure_safe_backup_dirs(safe_backup_dir)?;
    let target = safe_backup_dir
        .join("sessions")
        .join(format!("session_{safe_id}.txt"));
    fs::write(&target, payload.as_bytes())
        .map_err(|e| format!("Failed to mirror session {safe_id}: {e}"))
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
    if target.exists() {
        fs::remove_file(&target)
            .map_err(|e| format!("Failed to remove mirrored session {safe_id}: {e}"))?;
    }
    Ok(())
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
    fs::write(&json_path, audit_json.as_bytes())
        .map_err(|e| format!("Failed to mirror audit JSON {safe_id}: {e}"))?;
    let gz_bytes = gzip_compress_impl(audit_json.as_bytes())?;
    fs::write(&gz_path, gz_bytes)
        .map_err(|e| format!("Failed to mirror audit gz {safe_id}: {e}"))?;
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
    let tmp = safe_backup_dir.join(format!("guidegram.db.bak.{}.tmp", std::process::id()));
    let _ = fs::remove_file(&tmp);

    db.with_writer(|conn| {
        let mut dst_conn = rusqlite::Connection::open(&tmp)
            .map_err(|e| format!("Failed to open backup destination DB: {e}"))?;
        {
            let backup = rusqlite::backup::Backup::new(conn, &mut dst_conn)
                .map_err(|e| format!("Failed to init SQLite backup: {e}"))?;
            backup
                .run_to_completion(100, std::time::Duration::from_millis(5), None)
                .map_err(|e| format!("Failed running SQLite backup: {e}"))?;
        }
        Ok(())
    })?;

    fs::rename(&tmp, &dest).or_else(|_| {
        let _ = fs::remove_file(&dest);
        fs::rename(&tmp, &dest)
    }).map_err(|e| {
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
        let _ = fs::create_dir_all(parent);
    }
    fs::copy(&bak, db_path).is_ok()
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
