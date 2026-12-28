use crate::models::PortableLocatorInfo;
use std::fs;
use std::path::{Path, PathBuf};

#[derive(Debug, Clone)]
pub struct DataPaths {
    pub data_dir: PathBuf,
    pub db_path: PathBuf,
    pub sessions_dir: PathBuf,
    pub audit_logs_dir: PathBuf,
    pub avatars_dir: PathBuf,
    pub media_cache_dir: PathBuf,
    pub downloads_dir: PathBuf,
    pub temp_dir: PathBuf,
    pub safe_backup_dir: PathBuf,
    pub locator_file: PathBuf,
}

impl DataPaths {
    pub fn from_data_dir(data_dir: PathBuf) -> Self {
        let app_config_root = system_guidegram_config_dir();
        let safe_backup_dir = app_config_root.join("safe_backup");
        let locator_file = app_config_root.join("portable_locator.json");
        let db_path = data_dir.join("guidegram.db");
        let sessions_dir = data_dir.join("sessions");
        let audit_logs_dir = data_dir.join("audit_logs");
        let avatars_dir = data_dir.join("avatars");
        let media_cache_dir = data_dir.join("media_cache");
        let downloads_dir = data_dir.join("downloads");
        let temp_dir = data_dir.join("temp");

        Self {
            data_dir,
            db_path,
            sessions_dir,
            audit_logs_dir,
            avatars_dir,
            media_cache_dir,
            downloads_dir,
            temp_dir,
            safe_backup_dir,
            locator_file,
        }
    }

    pub fn ensure_dirs(&self) -> Result<(), String> {
        for dir in [
            &self.data_dir,
            &self.avatars_dir,
            &self.media_cache_dir,
            &self.downloads_dir,
            &self.temp_dir,
        ] {
            if !dir.exists() {
                fs::create_dir_all(dir)
                    .map_err(|e| format!("Failed to create dir {}: {e}", dir.display()))?;
            }
        }
        if let Some(parent) = self.safe_backup_dir.parent() {
            let _ = fs::create_dir_all(parent);
        }
        let _ = fs::create_dir_all(&self.safe_backup_dir);
        Ok(())
    }
}

pub fn system_guidegram_config_dir() -> PathBuf {
    #[cfg(target_os = "windows")]
    {
        if let Ok(appdata) = std::env::var("APPDATA") {
            let trimmed = appdata.trim();
            if !trimmed.is_empty() {
                return PathBuf::from(trimmed).join("Guidegram");
            }
        }
    }
    dirs::config_dir()
        .unwrap_or_else(|| std::env::temp_dir().join("GuidegramConfig"))
        .join("Guidegram")
}

/// Resolves the portable data directory with exact Electron parity:
/// 1. `GUIDEGRAM_DATA_DIR` environment variable
/// 2. Dev `<repo>/data` (when debug_assertions and `<cwd>/data` or `../data` exists)
///    or packaged `<exe_dir>/data` (when `<exe_dir>/data` exists & is writable, or `<exe_dir>` is writable)
/// 3. `%APPDATA%/Guidegram/portable_locator.json` (`dataPath`)
/// 4. Tauri `app_data_dir` fallback (or system config dir / `<exe_dir>/data`)
pub fn resolve_data_dir(app_data_dir: Option<&Path>) -> PathBuf {
    let exe_dir = std::env::current_exe()
        .ok()
        .and_then(|p| p.parent().map(Path::to_path_buf));
    let locator_path = system_guidegram_config_dir().join("portable_locator.json");
    resolve_data_dir_with_context(
        cfg!(debug_assertions),
        exe_dir.as_deref(),
        &locator_path,
        app_data_dir,
    )
}

fn resolve_data_dir_with_context(
    is_debug: bool,
    exe_dir: Option<&Path>,
    locator_path: &Path,
    app_data_dir: Option<&Path>,
) -> PathBuf {
    if let Ok(env_dir) = std::env::var("GUIDEGRAM_DATA_DIR") {
        let trimmed = env_dir.trim();
        if !trimmed.is_empty() {
            let p = PathBuf::from(trimmed);
            return absolutize_path(&p);
        }
    }

    if is_debug {
        if let Ok(cwd) = std::env::current_dir() {
            let direct = cwd.join("data");
            if direct.exists() {
                return direct;
            }
            if let Some(parent) = cwd.parent() {
                let parent_data = parent.join("data");
                if parent_data.exists() {
                    return parent_data;
                }
            }
        }
        if let Some(dir) = exe_dir {
            let portable = dir.join("data");
            if portable.exists() {
                return portable;
            }
        }
    } else if let Some(dir) = exe_dir {
        let portable = dir.join("data");
        if portable.exists() && is_dir_writable(&portable) {
            return portable;
        }
    }

    if let Some(locator) = read_portable_locator_at(locator_path) {
        let candidate = PathBuf::from(locator.data_path.trim());
        if !locator.data_path.trim().is_empty() && candidate.exists() && is_dir_writable(&candidate) {
            return candidate;
        }
    }

    if !is_debug {
        if let Some(dir) = exe_dir {
            let portable = dir.join("data");
            if !portable.exists() && is_dir_writable(dir) {
                return portable;
            }
        }
    }

    if let Some(app_dir) = app_data_dir {
        return app_dir.to_path_buf();
    }

    if !is_debug {
        if let Some(dir) = exe_dir {
            if is_dir_writable(dir) {
                return dir.join("data");
            }
        }
    }

    system_guidegram_config_dir().join("data")
}

fn is_dir_writable(dir: &Path) -> bool {
    if !dir.is_dir() {
        return false;
    }
    let nanos = chrono::Utc::now().timestamp_nanos_opt().unwrap_or(0);
    let probe = dir.join(format!(
        ".guidegram_write_probe_{}_{}",
        std::process::id(),
        nanos
    ));
    match fs::OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(&probe)
    {
        Ok(_) => {
            let _ = fs::remove_file(&probe);
            true
        }
        Err(_) => false,
    }
}

fn absolutize_path(p: &Path) -> PathBuf {
    if p.is_absolute() {
        return p.to_path_buf();
    }
    std::env::current_dir()
        .map(|cwd| cwd.join(p))
        .unwrap_or_else(|_| p.to_path_buf())
}

pub fn read_portable_locator_at(locator_path: &Path) -> Option<PortableLocatorInfo> {
    let raw = fs::read_to_string(locator_path).ok()?;
    serde_json::from_str::<PortableLocatorInfo>(&raw).ok()
}

pub fn write_portable_locator(
    paths: &DataPaths,
    exe_path: Option<&Path>,
    version: &str,
) -> Result<PortableLocatorInfo, String> {
    if let Some(parent) = paths.locator_file.parent() {
        fs::create_dir_all(parent)
            .map_err(|e| format!("Failed to create locator dir {}: {e}", parent.display()))?;
    }
    let resolved_exe = exe_path
        .map(Path::to_path_buf)
        .or_else(|| std::env::current_exe().ok())
        .unwrap_or_default();
    let info = PortableLocatorInfo {
        executable_path: resolved_exe.to_string_lossy().to_string(),
        data_path: paths.data_dir.to_string_lossy().to_string(),
        version: version.to_string(),
        last_seen: chrono::Utc::now().timestamp_millis(),
    };
    let json = serde_json::to_string_pretty(&info)
        .map_err(|e| format!("Failed to serialize portable_locator: {e}"))?;
    fs::write(&paths.locator_file, json)
        .map_err(|e| format!("Failed to write portable_locator.json: {e}"))?;
    Ok(info)
}

/// Sanitizes an account ID to enforce strict path/tenant isolation parity with `SecureStorage.sanitizeAccountId`.
pub fn sanitize_account_id(account_id: &str) -> Result<String, String> {
    let trimmed = account_id.trim();
    if trimmed.is_empty() {
        return Err("Invalid accountId: must be a non-empty string".to_string());
    }
    if trimmed.contains("..") || trimmed.contains('/') || trimmed.contains('\\') {
        return Err(format!(
            "Invalid accountId: '{account_id}' violates isolation bounds"
        ));
    }
    let clean: String = trimmed
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '_' || *c == '-')
        .collect();
    if clean.is_empty() {
        return Err(format!(
            "Invalid accountId: '{account_id}' violates isolation bounds"
        ));
    }
    Ok(clean)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::Mutex;

    static ENV_LOCK: Mutex<()> = Mutex::new(());

    #[test]
    fn test_resolve_data_dir_env_override() {
        let _guard = ENV_LOCK.lock().expect("env lock");
        let temp = std::env::temp_dir().join("guidegram_locator_env_test");
        std::env::set_var("GUIDEGRAM_DATA_DIR", &temp);
        let resolved = resolve_data_dir(None);
        std::env::remove_var("GUIDEGRAM_DATA_DIR");
        assert_eq!(resolved, temp);
    }

    #[test]
    fn test_sanitize_account_id() {
        assert_eq!(sanitize_account_id("76874126").unwrap(), "76874126");
        assert_eq!(sanitize_account_id("acc_1-test").unwrap(), "acc_1-test");
        assert!(sanitize_account_id("../etc").is_err());
        assert!(sanitize_account_id("a/b").is_err());
        assert!(sanitize_account_id("   ").is_err());
    }

    #[test]
    fn test_release_resolve_data_dir_portable_and_fallback() {
        let _guard = ENV_LOCK.lock().expect("env lock");
        std::env::remove_var("GUIDEGRAM_DATA_DIR");

        let root = std::env::temp_dir().join(format!("guidegram_rel_loc_{}", std::process::id()));
        let _ = fs::remove_dir_all(&root);
        let exe_dir = root.join("portable_app");
        let exe_data = exe_dir.join("data");
        fs::create_dir_all(&exe_data).unwrap();
        let locator_path = root.join("portable_locator.json");
        let app_data = root.join("app_data");

        // 1. Existing writable <exe_dir>/data wins
        let resolved = resolve_data_dir_with_context(
            false,
            Some(&exe_dir),
            &locator_path,
            Some(&app_data),
        );
        assert_eq!(resolved, exe_data);

        // 2. Non-existent exe_dir falls back to portable_locator.json if present & writable
        let located_data = root.join("located_data");
        fs::create_dir_all(&located_data).unwrap();
        let loc_info = PortableLocatorInfo {
            executable_path: String::new(),
            data_path: located_data.to_string_lossy().to_string(),
            version: "3.0.0".to_string(),
            last_seen: 0,
        };
        fs::write(&locator_path, serde_json::to_string(&loc_info).unwrap()).unwrap();
        let missing_exe_dir = root.join("non_existent_program_files");
        let resolved_loc = resolve_data_dir_with_context(
            false,
            Some(&missing_exe_dir),
            &locator_path,
            Some(&app_data),
        );
        assert_eq!(resolved_loc, located_data);

        // 3. No locator & non-writable/non-existent exe_dir falls back to app_data_dir
        let _ = fs::remove_file(&locator_path);
        let resolved_app = resolve_data_dir_with_context(
            false,
            Some(&missing_exe_dir),
            &locator_path,
            Some(&app_data),
        );
        assert_eq!(resolved_app, app_data);

        let _ = fs::remove_dir_all(&root);
    }
}
