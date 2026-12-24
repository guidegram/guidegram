use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};
use tauri::{AppHandle, Manager};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RustHealthInfo {
    pub shell: &'static str,
    pub version: &'static str,
    pub platform: &'static str,
    pub arch: &'static str,
    pub sidecar_running: bool,
    pub kv_entries: usize,
}

pub fn kv_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let base = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Failed to resolve app_data_dir: {e}"))?;
    let dir = base.join("rust_kv");
    if !dir.exists() {
        fs::create_dir_all(&dir).map_err(|e| format!("Failed to create rust_kv dir: {e}"))?;
    }
    Ok(dir)
}

fn sanitize_key(key: &str) -> Result<String, String> {
    let trimmed = key.trim();
    if trimmed.is_empty() || trimmed.len() > 160 {
        return Err("Invalid KV key length".to_string());
    }
    if trimmed.contains("..") || trimmed.contains('/') || trimmed.contains('\\') {
        return Err("Invalid characters in KV key".to_string());
    }
    let clean: String = trimmed
        .chars()
        .map(|c| {
            if c.is_ascii_alphanumeric() || matches!(c, '_' | '-' | '.') {
                c
            } else {
                '_'
            }
        })
        .collect();
    Ok(clean)
}

fn key_path(dir: &Path, key: &str) -> Result<PathBuf, String> {
    Ok(dir.join(format!("{}.json", sanitize_key(key)?)))
}

pub fn kv_get_impl(dir: &Path, key: &str) -> Result<Option<String>, String> {
    let path = key_path(dir, key)?;
    if !path.exists() {
        return Ok(None);
    }
    let content = fs::read_to_string(&path).map_err(|e| format!("KV read failed: {e}"))?;
    Ok(Some(content))
}

pub fn kv_set_impl(dir: &Path, key: &str, value_json: &str) -> Result<(), String> {
    let path = key_path(dir, key)?;
    let tmp_path = path.with_extension("json.tmp");
    {
        use std::io::Write;
        let mut f = fs::File::create(&tmp_path).map_err(|e| format!("KV tmp create failed: {e}"))?;
        f.write_all(value_json.as_bytes())
            .map_err(|e| format!("KV tmp write failed: {e}"))?;
        f.sync_all()
            .map_err(|e| format!("KV tmp sync failed: {e}"))?;
    }
    fs::rename(&tmp_path, &path).map_err(|e| format!("KV atomic rename failed: {e}"))?;
    Ok(())
}

pub fn kv_delete_impl(dir: &Path, key: &str) -> Result<bool, String> {
    let path = key_path(dir, key)?;
    if !path.exists() {
        return Ok(false);
    }
    fs::remove_file(&path).map_err(|e| format!("KV delete failed: {e}"))?;
    Ok(true)
}

pub fn kv_list_impl(dir: &Path) -> Result<Vec<String>, String> {
    let mut keys = Vec::new();
    let entries = fs::read_dir(dir).map_err(|e| format!("KV list failed: {e}"))?;
    for entry in entries.flatten() {
        let path = entry.path();
        if path.extension().and_then(|e| e.to_str()) == Some("json") {
            if let Some(stem) = path.file_stem().and_then(|s| s.to_str()) {
                keys.push(stem.to_string());
            }
        }
    }
    keys.sort();
    Ok(keys)
}

/// Normalizes Arabic/Persian text variants for fast search and matching.
pub fn normalize_persian_impl(input: &str) -> String {
    let mut out = String::with_capacity(input.len());
    let mut prev_space = true;
    for ch in input.chars() {
        let mapped = match ch {
            '\u{064A}' | '\u{0649}' => '\u{06CC}', // ي / ى -> ی
            '\u{0643}' => '\u{06A9}',              // ك -> ک
            '\u{0622}' | '\u{0623}' | '\u{0625}' => '\u{0627}', // آ أ إ -> ا
            '\u{0624}' => '\u{0648}',              // ؤ -> و
            '\u{0626}' => '\u{06CC}',              // ئ -> ی
            '\u{0629}' => '\u{0647}',              // ة -> ه
            '\u{064B}'..='\u{065F}' | '\u{0670}' | '\u{0640}' => continue, // diacritics & tatweel
            '\u{06F0}'..='\u{06F9}' => char::from_u32(('0' as u32) + (ch as u32 - 0x06F0)).unwrap_or(ch),
            '\u{0660}'..='\u{0669}' => char::from_u32(('0' as u32) + (ch as u32 - 0x0660)).unwrap_or(ch),
            '\u{200C}' => ' ', // ZWNJ -> space
            c if c.is_whitespace() => ' ',
            c => c,
        };
        if mapped == ' ' {
            if !prev_space {
                out.push(' ');
                prev_space = true;
            }
        } else {
            for lc in mapped.to_lowercase() {
                out.push(lc);
            }
            prev_space = false;
        }
    }
    if out.ends_with(' ') {
        out.pop();
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_normalize_persian() {
        assert_eq!(normalize_persian_impl("كِتابِ يادگيري ۱۲۳"), "کتاب یادگیری 123");
        assert_eq!(normalize_persian_impl("دکتر\u{200C}ارشاد"), "دکتر ارشاد");
    }

    #[test]
    fn test_kv_atomic_lifecycle() {
        let dir = std::env::temp_dir().join(format!("guidegram_kv_test_{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).expect("create temp dir");

        kv_set_impl(&dir, "draft:test_1", r#"{"text":"hello"}"#).expect("kv set");
        let got = kv_get_impl(&dir, "draft:test_1").expect("kv get");
        assert_eq!(got.as_deref(), Some(r#"{"text":"hello"}"#));
        assert_eq!(kv_list_impl(&dir).expect("kv list").len(), 1);
        assert!(kv_delete_impl(&dir, "draft:test_1").expect("kv delete"));
        assert!(kv_get_impl(&dir, "draft:test_1").expect("kv get after delete").is_none());
        assert!(sanitize_key("../escape").is_err());

        let _ = fs::remove_dir_all(&dir);
    }
}
