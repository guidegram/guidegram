use crate::models::CacheStats;
use crate::security::safe_fs::StorageGuardrails;
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};
use std::time::SystemTime;

pub const DEFAULT_MAX_QUOTA_BYTES: u64 = 1024 * 1024 * 1024; // 1 GB

#[derive(Debug, Clone)]
pub struct CachedFileItem {
    pub file_path: PathBuf,
    pub size: u64,
    pub last_accessed_ms: u128,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct ClearCacheResult {
    pub cleared_bytes: u64,
    pub cleared_files: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct QuotaEnforcementResult {
    pub evicted_files: u64,
    pub freed_bytes: u64,
    pub remaining_bytes: u64,
    pub total_files: u64,
}

pub struct MediaCacheManager;

impl MediaCacheManager {
    fn cache_dirs(data_dir: &Path) -> [PathBuf; 3] {
        [
            data_dir.join("media"),
            data_dir.join("media_cache"),
            data_dir.join("temp"),
        ]
    }

    pub fn scan_cache_files(dir_path: &Path) -> Vec<CachedFileItem> {
        let mut items = Vec::new();
        if !dir_path.exists() {
            return items;
        }
        scan_dir_recursive(dir_path, &mut items);
        items
    }

    pub fn get_cache_stats(data_dir: &Path) -> CacheStats {
        let mut total_bytes = 0u64;
        let mut files_count = 0u64;

        for dir in Self::cache_dirs(data_dir) {
            for item in Self::scan_cache_files(&dir) {
                total_bytes = total_bytes.saturating_add(item.size);
                files_count = files_count.saturating_add(1);
            }
        }

        let formatted_size = if total_bytes < 1024 * 1024 {
            format!("{:.1} KB", total_bytes as f64 / 1024.0)
        } else {
            format!("{:.1} MB", total_bytes as f64 / (1024.0 * 1024.0))
        };

        CacheStats {
            total_bytes,
            formatted_size,
            files_count,
        }
    }

    pub fn clear_cache(data_dir: &Path) -> ClearCacheResult {
        let mut cleared_bytes = 0u64;
        let mut cleared_files = 0u64;

        for dir in Self::cache_dirs(data_dir) {
            clean_dir_recursive(&dir, &mut cleared_bytes, &mut cleared_files, false);
        }

        ClearCacheResult {
            cleared_bytes,
            cleared_files,
        }
    }

    pub fn enforce_media_quota(
        data_dir: &Path,
        max_bytes: Option<u64>,
    ) -> QuotaEnforcementResult {
        let quota_limit = max_bytes.unwrap_or(DEFAULT_MAX_QUOTA_BYTES);
        let mut all_files = Vec::new();
        for dir in Self::cache_dirs(data_dir) {
            all_files.extend(Self::scan_cache_files(&dir));
        }

        let mut total_bytes: u64 = all_files.iter().map(|f| f.size).sum();
        let total_files = all_files.len() as u64;

        if total_bytes <= quota_limit {
            return QuotaEnforcementResult {
                evicted_files: 0,
                freed_bytes: 0,
                remaining_bytes: total_bytes,
                total_files,
            };
        }

        // Oldest accessed/modified first (LRU)
        all_files.sort_by_key(|f| f.last_accessed_ms);

        let target_ceiling = (quota_limit as f64 * 0.8) as u64;
        let mut evicted_files = 0u64;
        let mut freed_bytes = 0u64;

        for file in &all_files {
            if total_bytes <= target_ceiling {
                break;
            }
            if fs::remove_file(&file.file_path).is_ok() {
                evicted_files += 1;
                freed_bytes = freed_bytes.saturating_add(file.size);
                total_bytes = total_bytes.saturating_sub(file.size);
            }
        }

        QuotaEnforcementResult {
            evicted_files,
            freed_bytes,
            remaining_bytes: total_bytes,
            total_files: total_files.saturating_sub(evicted_files),
        }
    }

    pub fn resolve_cached_media_path(
        data_dir: &Path,
        subdir: &str,
        filename: &str,
    ) -> Result<PathBuf, String> {
        let clean_sub = StorageGuardrails::sanitize_filename(subdir, "media_cache");
        let base = data_dir.join(clean_sub);
        if !base.exists() {
            fs::create_dir_all(&base)
                .map_err(|e| format!("Failed to create cache dir {}: {e}", base.display()))?;
        }
        StorageGuardrails::resolve_safe_path(&base, filename)
    }
}

fn system_time_ms(t: SystemTime) -> u128 {
    t.duration_since(SystemTime::UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or(0)
}

fn scan_dir_recursive(dir: &Path, out: &mut Vec<CachedFileItem>) {
    let Ok(entries) = fs::read_dir(dir) else {
        return;
    };
    for entry in entries.flatten() {
        let path = entry.path();
        let Ok(ft) = entry.file_type() else {
            continue;
        };
        if ft.is_dir() {
            let name = entry.file_name();
            let name_str = name.to_string_lossy();
            if name_str != "sessions" && name_str != "audit_logs" {
                scan_dir_recursive(&path, out);
            }
        } else if ft.is_file() {
            if let Ok(meta) = entry.metadata() {
                let atime = meta.accessed().map(system_time_ms).unwrap_or(0);
                let mtime = meta.modified().map(system_time_ms).unwrap_or(0);
                out.push(CachedFileItem {
                    file_path: path,
                    size: meta.len(),
                    last_accessed_ms: atime.max(mtime),
                });
            }
        }
    }
}

fn clean_dir_recursive(
    dir: &Path,
    cleared_bytes: &mut u64,
    cleared_files: &mut u64,
    remove_self: bool,
) {
    if !dir.exists() {
        return;
    }
    let Ok(entries) = fs::read_dir(dir) else {
        return;
    };
    for entry in entries.flatten() {
        let path = entry.path();
        let Ok(ft) = entry.file_type() else {
            continue;
        };
        if ft.is_dir() {
            let name = entry.file_name();
            let name_str = name.to_string_lossy();
            if name_str != "sessions" && name_str != "audit_logs" {
                clean_dir_recursive(&path, cleared_bytes, cleared_files, true);
            }
        } else if ft.is_file() {
            let size = entry.metadata().map(|m| m.len()).unwrap_or(0);
            if fs::remove_file(&path).is_ok() {
                *cleared_bytes = cleared_bytes.saturating_add(size);
                *cleared_files = cleared_files.saturating_add(1);
            }
        }
    }
    if remove_self {
        let _ = fs::remove_dir(dir);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_media_cache_stats_lru_eviction_and_clear() {
        let base = std::env::temp_dir().join(format!("guidegram_cache_test_{}", std::process::id()));
        let _ = fs::remove_dir_all(&base);
        let media_cache = base.join("media_cache");
        fs::create_dir_all(&media_cache).unwrap();

        let old_file = media_cache.join("old.webp");
        fs::write(&old_file, vec![0xaa; 1200]).unwrap();
        std::thread::sleep(std::time::Duration::from_millis(30));
        let new_file = media_cache.join("new.webp");
        fs::write(&new_file, vec![0xbb; 1200]).unwrap();

        let stats = MediaCacheManager::get_cache_stats(&base);
        assert_eq!(stats.files_count, 2);
        assert_eq!(stats.total_bytes, 2400);

        let quota = MediaCacheManager::enforce_media_quota(&base, Some(1500));
        assert_eq!(quota.evicted_files, 1);
        assert!(!old_file.exists());
        assert!(new_file.exists());

        let cleared = MediaCacheManager::clear_cache(&base);
        assert_eq!(cleared.cleared_files, 1);
        assert_eq!(cleared.cleared_bytes, 1200);
        assert!(!new_file.exists());

        let _ = fs::remove_dir_all(&base);
    }
}
