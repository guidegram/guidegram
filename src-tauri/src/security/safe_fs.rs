use crate::storage::locator::DataPaths;
use std::fs;
use std::path::{Component, Path, PathBuf};

const WINDOWS_RESERVED_NAMES: &[&str] = &[
    "CON", "PRN", "AUX", "NUL", "COM1", "COM2", "COM3", "COM4", "COM5", "COM6", "COM7", "COM8",
    "COM9", "LPT1", "LPT2", "LPT3", "LPT4", "LPT5", "LPT6", "LPT7", "LPT8", "LPT9",
];

#[derive(Debug, Clone)]
pub struct StorageGuardrails {
    data_dir: PathBuf,
    media_cache: PathBuf,
    avatars: PathBuf,
    downloads: PathBuf,
    temp: PathBuf,
    extra_allowed: Vec<PathBuf>,
}

impl StorageGuardrails {
    pub fn from_data_paths(paths: &DataPaths) -> Self {
        Self {
            data_dir: normalize_lexically(&paths.data_dir),
            media_cache: normalize_lexically(&paths.media_cache_dir),
            avatars: normalize_lexically(&paths.avatars_dir),
            downloads: normalize_lexically(&paths.downloads_dir),
            temp: normalize_lexically(&paths.temp_dir),
            extra_allowed: Vec::new(),
        }
    }

    pub fn new(
        data_dir: PathBuf,
        media_cache: PathBuf,
        avatars: PathBuf,
        downloads: PathBuf,
        temp: PathBuf,
    ) -> Self {
        Self {
            data_dir: normalize_lexically(&data_dir),
            media_cache: normalize_lexically(&media_cache),
            avatars: normalize_lexically(&avatars),
            downloads: normalize_lexically(&downloads),
            temp: normalize_lexically(&temp),
            extra_allowed: Vec::new(),
        }
    }

    pub fn add_allowed_root(&mut self, root_path: impl AsRef<Path>) {
        let normalized = normalize_lexically(root_path.as_ref());
        if !self.extra_allowed.iter().any(|p| paths_equal(p, &normalized)) {
            self.extra_allowed.push(normalized);
        }
    }

    pub fn temp_dir(&self) -> &Path {
        &self.temp
    }

    pub fn downloads_dir(&self) -> &Path {
        &self.downloads
    }

    pub fn get_authorized_roots(&self) -> Vec<PathBuf> {
        let mut out: Vec<PathBuf> = Vec::new();
        let candidates = [
            &self.data_dir,
            &self.media_cache,
            &self.avatars,
            &self.downloads,
            &self.temp,
        ];
        for p in candidates {
            if !p.as_os_str().is_empty() && !out.iter().any(|e| paths_equal(e, p)) {
                out.push(p.clone());
            }
        }
        for p in &self.extra_allowed {
            if !p.as_os_str().is_empty() && !out.iter().any(|e| paths_equal(e, p)) {
                out.push(p.clone());
            }
        }
        out
    }

    pub fn is_path_within_authorized_bounds(&self, target_path: impl AsRef<Path>) -> bool {
        let roots = self.get_authorized_roots();
        Self::is_path_within_roots(target_path.as_ref(), &roots)
    }

    pub fn assert_path_within_authorized_bounds(
        &self,
        target_path: impl AsRef<Path>,
    ) -> Result<PathBuf, String> {
        let target = target_path.as_ref();
        if !self.is_path_within_authorized_bounds(target) {
            return Err(format!(
                "[StorageGuardrails] Access Denied: Path '{}' is outside authorized bounds.",
                target.display()
            ));
        }
        Ok(resolve_best_effort(target))
    }

    pub fn is_path_within_roots(target_path: &Path, roots: &[PathBuf]) -> bool {
        let raw = target_path.to_string_lossy();
        if raw.trim().is_empty() {
            return false;
        }
        if has_forbidden_path_tokens(&raw) {
            return false;
        }

        let resolved_target = resolve_best_effort(target_path);
        for root in roots {
            let resolved_root = resolve_best_effort(root);
            if path_starts_with_ci(&resolved_target, &resolved_root) {
                return true;
            }
        }
        false
    }

    pub fn save_temp_file(&self, filename: &str, bytes: &[u8]) -> Result<PathBuf, String> {
        Self::save_temp_file_in(&self.temp, filename, bytes)
    }

    pub fn save_temp_file_in(
        temp_dir: &Path,
        filename: &str,
        bytes: &[u8],
    ) -> Result<PathBuf, String> {
        if !temp_dir.exists() {
            fs::create_dir_all(temp_dir)
                .map_err(|e| format!("Failed to create temp directory {}: {e}", temp_dir.display()))?;
        }
        let safe_target = Self::resolve_safe_path(temp_dir, filename)?;
        let non_colliding = Self::get_non_colliding_path(&safe_target);
        fs::write(&non_colliding, bytes)
            .map_err(|e| format!("Failed to write temp file {}: {e}", non_colliding.display()))?;
        Ok(non_colliding)
    }

    pub fn sanitize_filename(raw: &str, fallback: &str) -> String {
        let mut clean: String = raw
            .chars()
            .filter(|c| !c.is_control() && *c != '\0')
            .collect();

        clean = clean.replace('\\', "/").replace("..", "");
        let base_name = clean
            .rsplit('/')
            .next()
            .unwrap_or("")
            .to_string();

        clean = base_name
            .chars()
            .map(|c| match c {
                '<' | '>' | ':' | '"' | '/' | '\\' | '|' | '?' | '*' => '_',
                _ => c,
            })
            .collect::<String>()
            .trim()
            .trim_matches('.')
            .to_string();

        if clean.is_empty() {
            return fallback.to_string();
        }

        let stem = Path::new(&clean)
            .file_stem()
            .and_then(|s| s.to_str())
            .unwrap_or("")
            .to_uppercase();
        if WINDOWS_RESERVED_NAMES.contains(&stem.as_str()) {
            clean = format!("_{clean}");
        }

        if clean.chars().count() > 255 {
            let path_obj = Path::new(&clean);
            let ext = path_obj
                .extension()
                .and_then(|e| e.to_str())
                .map(|e| format!(".{e}"))
                .unwrap_or_default();
            let max_stem = 255usize.saturating_sub(ext.chars().count());
            let truncated: String = path_obj
                .file_stem()
                .and_then(|s| s.to_str())
                .unwrap_or("file")
                .chars()
                .take(max_stem)
                .collect();
            clean = format!("{truncated}{ext}");
        }

        if clean.is_empty() {
            fallback.to_string()
        } else {
            clean
        }
    }

    pub fn resolve_safe_path(base_dir: &Path, filename: &str) -> Result<PathBuf, String> {
        if filename.trim().is_empty()
            || has_forbidden_path_tokens(filename)
            || filename.contains('/')
            || filename.contains('\\')
            || filename.contains("..")
        {
            return Err("Path traversal or forbidden filename token violation".to_string());
        }
        let sanitized = Self::sanitize_filename(filename, "file.bin");
        let base_resolved = resolve_best_effort(base_dir);
        let candidate = base_resolved.join(&sanitized);
        if !path_starts_with_ci(&candidate, &base_resolved) {
            return Err("Path traversal violation: target escapes designated storage root".to_string());
        }
        Ok(candidate)
    }

    pub fn get_non_colliding_path(target_path: &Path) -> PathBuf {
        if !target_path.exists() {
            return target_path.to_path_buf();
        }
        let parent = target_path.parent().unwrap_or_else(|| Path::new("."));
        let stem = target_path
            .file_stem()
            .and_then(|s| s.to_str())
            .unwrap_or("file");
        let ext = target_path
            .extension()
            .and_then(|e| e.to_str())
            .map(|e| format!(".{e}"))
            .unwrap_or_default();

        for counter in 1..10_000 {
            let candidate = parent.join(format!("{stem} ({counter}){ext}"));
            if !candidate.exists() {
                return candidate;
            }
        }
        parent.join(format!("{stem}_{}{ext}", chrono::Utc::now().timestamp_millis()))
    }

    pub fn is_safe_directory_for_sync(dir_path: &Path) -> bool {
        let raw = dir_path.to_string_lossy();
        if raw.trim().is_empty() || has_forbidden_path_tokens(&raw) {
            return false;
        }
        let resolved = resolve_best_effort(dir_path);
        if resolved.parent().is_none() {
            return false;
        }
        #[cfg(target_os = "windows")]
        {
            let lower = resolved.to_string_lossy().to_lowercase();
            let win_dir = std::env::var("SystemRoot")
                .unwrap_or_else(|_| "C:\\Windows".to_string())
                .to_lowercase();
            let prog_files = std::env::var("ProgramFiles")
                .unwrap_or_else(|_| "C:\\Program Files".to_string())
                .to_lowercase();
            let prog_files_x86 = std::env::var("ProgramFiles(x86)")
                .unwrap_or_else(|_| "C:\\Program Files (x86)".to_string())
                .to_lowercase();
            if lower.starts_with(&win_dir)
                || lower.starts_with(&prog_files)
                || lower.starts_with(&prog_files_x86)
            {
                return false;
            }
        }
        resolved.is_dir()
    }
}

pub fn has_forbidden_path_tokens(raw: &str) -> bool {
    if raw.contains('\0') || raw.to_ascii_lowercase().contains("%00") {
        return true;
    }
    let decoded_approx = raw.replace("%2e", ".").replace("%2E", ".");
    for part in decoded_approx.split(['/', '\\']) {
        if part == ".." {
            return true;
        }
    }
    false
}

pub fn normalize_lexically(path: &Path) -> PathBuf {
    let abs = if path.is_absolute() {
        path.to_path_buf()
    } else {
        std::env::current_dir()
            .map(|cwd| cwd.join(path))
            .unwrap_or_else(|_| path.to_path_buf())
    };
    let mut stack: Vec<Component<'_>> = Vec::new();
    for comp in abs.components() {
        match comp {
            Component::CurDir => {}
            Component::ParentDir => {
                if matches!(stack.last(), Some(Component::Normal(_))) {
                    stack.pop();
                }
            }
            other => stack.push(other),
        }
    }
    let mut out = PathBuf::new();
    for comp in stack {
        out.push(comp.as_os_str());
    }
    out
}

pub fn resolve_best_effort(path: &Path) -> PathBuf {
    let lexical = normalize_lexically(path);
    if lexical.exists() {
        if let Ok(canon) = fs::canonicalize(&lexical) {
            return strip_win_verbatim_prefix(canon);
        }
    }
    // Walk up until an existing ancestor is found to resolve symlinks on parent dirs
    let mut tail = Vec::new();
    let mut cur = lexical.as_path();
    while let Some(parent) = cur.parent() {
        if let Some(name) = cur.file_name() {
            tail.push(name.to_os_string());
        }
        if parent.exists() {
            if let Ok(canon_parent) = fs::canonicalize(parent) {
                let mut rebuilt = strip_win_verbatim_prefix(canon_parent);
                for seg in tail.into_iter().rev() {
                    rebuilt.push(seg);
                }
                return rebuilt;
            }
            break;
        }
        cur = parent;
    }
    lexical
}

fn strip_win_verbatim_prefix(path: PathBuf) -> PathBuf {
    #[cfg(target_os = "windows")]
    {
        let s = path.to_string_lossy();
        if let Some(rest) = s.strip_prefix(r"\\?\UNC\") {
            return PathBuf::from(format!(r"\\{rest}"));
        }
        if let Some(rest) = s.strip_prefix(r"\\?\") {
            return PathBuf::from(rest);
        }
    }
    path
}

fn paths_equal(a: &Path, b: &Path) -> bool {
    if cfg!(target_os = "windows") {
        a.to_string_lossy().eq_ignore_ascii_case(&b.to_string_lossy())
    } else {
        a == b
    }
}

fn path_starts_with_ci(child: &Path, root: &Path) -> bool {
    let c_comps: Vec<_> = child.components().collect();
    let r_comps: Vec<_> = root.components().collect();
    if c_comps.len() < r_comps.len() {
        return false;
    }
    c_comps.iter().zip(r_comps.iter()).all(|(c, r)| {
        if cfg!(target_os = "windows") {
            c.as_os_str()
                .to_string_lossy()
                .eq_ignore_ascii_case(&r.as_os_str().to_string_lossy())
        } else {
            c == r
        }
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_storage_guardrails_bounds_and_traversal() {
        let base = std::env::temp_dir().join(format!("guidegram_safe_fs_{}", std::process::id()));
        let _ = fs::remove_dir_all(&base);
        let data_dir = base.join("data");
        let media_cache = data_dir.join("media_cache");
        let avatars = data_dir.join("avatars");
        let downloads = data_dir.join("downloads");
        let temp = data_dir.join("temp");
        fs::create_dir_all(&media_cache).unwrap();
        fs::create_dir_all(&temp).unwrap();

        let mut guards = StorageGuardrails::new(
            data_dir.clone(),
            media_cache.clone(),
            avatars,
            downloads,
            temp.clone(),
        );

        let valid_file = media_cache.join("sticker_1.webp");
        assert!(guards.is_path_within_authorized_bounds(&valid_file));

        // Reject traversal & null byte injection
        assert!(!guards.is_path_within_authorized_bounds(media_cache.join("../outside.txt")));
        assert!(!guards.is_path_within_authorized_bounds(PathBuf::from(format!(
            "{}/bad\0.png",
            media_cache.display()
        ))));
        assert!(!guards.is_path_within_authorized_bounds(PathBuf::from(format!(
            "{}/bad%00.png",
            media_cache.display()
        ))));

        // Outside root rejected unless explicitly added
        let outside_dir = base.join("outside");
        fs::create_dir_all(&outside_dir).unwrap();
        let outside_file = outside_dir.join("photo.jpg");
        assert!(!guards.is_path_within_authorized_bounds(&outside_file));
        guards.add_allowed_root(&outside_dir);
        assert!(guards.is_path_within_authorized_bounds(&outside_file));

        // Temp file save + collision handling
        let saved1 = guards.save_temp_file("hello<world>.txt", b"one").unwrap();
        let saved2 = guards.save_temp_file("hello<world>.txt", b"two").unwrap();
        assert_ne!(saved1, saved2);
        assert!(saved1.exists() && saved2.exists());

        // resolve_safe_path must reject traversal and path separator tokens directly
        assert!(StorageGuardrails::resolve_safe_path(&temp, "../outside.txt").is_err());
        assert!(StorageGuardrails::resolve_safe_path(&temp, "sub/file.txt").is_err());
        assert!(StorageGuardrails::resolve_safe_path(&temp, r"sub\file.txt").is_err());
        assert!(StorageGuardrails::resolve_safe_path(&temp, "bad\0.txt").is_err());
        assert!(StorageGuardrails::resolve_safe_path(&temp, "bad%00.txt").is_err());
        assert!(StorageGuardrails::resolve_safe_path(&temp, "..%2foutside.txt").is_err());
        assert!(StorageGuardrails::resolve_safe_path(&temp, "valid_file.txt").is_ok());

        let _ = fs::remove_dir_all(&base);
    }
}
