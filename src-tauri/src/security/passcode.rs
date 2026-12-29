use crate::models::PasscodeStatus;
use guidegram_core::vault_crypto::pbkdf2_sha256_impl;
use rand::RngCore;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha512};
use std::fs;
use std::path::{Path, PathBuf};

pub const PASSCODE_ITERATIONS: u32 = 100_000;
pub const PASSCODE_KEY_LENGTH: usize = 32;
pub const PASSCODE_SALT_LENGTH: usize = 32;
pub const MIN_PASSCODE_LEN: usize = 4;
pub const MAX_PASSCODE_LEN: usize = 64;
pub const MAX_FAILED_ATTEMPTS: u32 = 5;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PasscodeConfig {
    pub is_enabled: bool,
    pub salt_hex: String,
    pub hash_hex: String,
    pub iterations: u32,
    pub algorithm: String,
    pub auto_lock_minutes: u32,
    pub updated_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PasscodeActionResult {
    pub success: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PasscodeUnlockResult {
    pub success: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub remaining_attempts: Option<u32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub locked_until: Option<u64>,
}

pub struct PasscodeGuard {
    config_file_path: Option<PathBuf>,
    config: Option<PasscodeConfig>,
    session_locked: bool,
    failed_attempts: u32,
    rate_limited_until_ms: u64,
    last_activity_ms: u64,
}

impl Default for PasscodeGuard {
    fn default() -> Self {
        Self::new(None)
    }
}

impl PasscodeGuard {
    pub fn new(config_dir: Option<&Path>) -> Self {
        let mut guard = Self {
            config_file_path: None,
            config: None,
            session_locked: false,
            failed_attempts: 0,
            rate_limited_until_ms: 0,
            last_activity_ms: now_ms(),
        };
        if let Some(dir) = config_dir {
            guard.init(dir);
        }
        guard
    }

    pub fn init(&mut self, config_dir: &Path) {
        if !config_dir.exists() {
            let _ = fs::create_dir_all(config_dir);
        }
        self.config_file_path = Some(config_dir.join("passcode_vault.json"));
        self.load_config();
    }

    fn load_config(&mut self) {
        let Some(path) = &self.config_file_path else {
            self.config = None;
            self.session_locked = false;
            return;
        };
        if !path.exists() {
            self.config = None;
            self.session_locked = false;
            return;
        }
        match fs::read_to_string(path)
            .ok()
            .and_then(|raw| serde_json::from_str::<PasscodeConfig>(&raw).ok())
        {
            Some(parsed)
                if parsed.is_enabled
                    && !parsed.salt_hex.is_empty()
                    && !parsed.hash_hex.is_empty() =>
            {
                self.config = Some(parsed);
                self.session_locked = true;
            }
            _ => {
                self.config = None;
                self.session_locked = false;
            }
        }
    }

    fn save_config(&self) -> Result<(), String> {
        let Some(path) = &self.config_file_path else {
            return Ok(());
        };
        if let Some(cfg) = &self.config {
            if let Some(parent) = path.parent() {
                if !parent.exists() {
                    fs::create_dir_all(parent)
                        .map_err(|e| format!("Failed creating passcode dir: {e}"))?;
                }
            }
            let tmp_path = path.with_extension(format!("json.{}.tmp", std::process::id()));
            let json = serde_json::to_string_pretty(cfg)
                .map_err(|e| format!("Failed serializing passcode config: {e}"))?;
            fs::write(&tmp_path, json.as_bytes())
                .map_err(|e| format!("Failed writing passcode tmp: {e}"))?;
            fs::rename(&tmp_path, path)
                .or_else(|_| {
                    let _ = fs::remove_file(path);
                    fs::rename(&tmp_path, path)
                })
                .map_err(|e| {
                    let _ = fs::remove_file(&tmp_path);
                    format!("Failed committing passcode vault: {e}")
                })?;
        } else if path.exists() {
            fs::remove_file(path).map_err(|e| format!("Failed removing passcode vault: {e}"))?;
        }
        Ok(())
    }

    pub fn is_passcode_set(&self) -> bool {
        self.config.as_ref().is_some_and(|c| c.is_enabled)
    }

    pub fn is_locked(&self) -> bool {
        if !self.is_passcode_set() {
            return false;
        }
        self.session_locked
    }

    pub fn lock(&mut self) {
        if self.is_passcode_set() {
            self.session_locked = true;
        }
    }

    pub fn check_auto_lock(&mut self) -> bool {
        self.check_auto_lock_at(now_ms())
    }

    pub fn check_auto_lock_at(&mut self, current_ms: u64) -> bool {
        if !self.is_passcode_set() || self.session_locked {
            return self.is_locked();
        }
        let minutes = self
            .config
            .as_ref()
            .map(|c| c.auto_lock_minutes)
            .unwrap_or(5);
        if minutes == 0 {
            return false;
        }
        let elapsed_ms = current_ms.saturating_sub(self.last_activity_ms);
        if elapsed_ms >= (minutes as u64) * 60_000 {
            self.session_locked = true;
        }
        self.session_locked
    }

    pub fn record_activity(&mut self) {
        self.last_activity_ms = now_ms();
    }

    pub fn record_activity_at(&mut self, current_ms: u64) {
        self.last_activity_ms = current_ms;
    }

    pub fn verify_passcode(&self, input: &str) -> bool {
        let Some(cfg) = &self.config else {
            return false;
        };
        if cfg.salt_hex.is_empty() || cfg.hash_hex.is_empty() {
            return false;
        }
        let Ok(salt) = hex::decode(&cfg.salt_hex) else {
            return false;
        };
        let Ok(expected) = hex::decode(&cfg.hash_hex) else {
            return false;
        };
        if expected.is_empty() {
            return false;
        }
        let iterations = if cfg.iterations > 0 {
            cfg.iterations
        } else {
            PASSCODE_ITERATIONS
        };
        let algo = cfg.algorithm.trim().to_ascii_lowercase();
        let mut computed = if algo == "sha512" || algo == "pbkdf2-sha512" || algo == "pbkdf2-hmac-sha512"
        {
            match pbkdf2_sha512_impl(input.as_bytes(), &salt, iterations, expected.len()) {
                Ok(dk) => dk,
                Err(_) => return false,
            }
        } else {
            match pbkdf2_sha256_impl(input.as_bytes(), &salt, iterations, expected.len()) {
                Ok(dk) => dk,
                Err(_) => return false,
            }
        };
        let matched = constant_time_eq(&computed, &expected);
        computed.fill(0);
        matched
    }

    pub fn unlock(&mut self, passcode: &str) -> PasscodeUnlockResult {
        self.unlock_at(passcode, now_ms())
    }

    pub fn unlock_at(&mut self, passcode: &str, now: u64) -> PasscodeUnlockResult {
        if !self.is_passcode_set() {
            self.session_locked = false;
            return PasscodeUnlockResult {
                success: true,
                error: None,
                remaining_attempts: None,
                locked_until: None,
            };
        }

        if self.rate_limited_until_ms > now {
            let remaining_sec = (self.rate_limited_until_ms - now).div_ceil(1000);
            return PasscodeUnlockResult {
                success: false,
                error: Some(format!(
                    "Too many failed attempts. Try again in {remaining_sec} seconds."
                )),
                remaining_attempts: Some(0),
                locked_until: Some(self.rate_limited_until_ms),
            };
        }

        if self.verify_passcode(passcode) {
            self.session_locked = false;
            self.failed_attempts = 0;
            self.rate_limited_until_ms = 0;
            self.last_activity_ms = now;
            return PasscodeUnlockResult {
                success: true,
                error: None,
                remaining_attempts: None,
                locked_until: None,
            };
        }

        self.failed_attempts = self.failed_attempts.saturating_add(1);
        if self.failed_attempts >= MAX_FAILED_ATTEMPTS {
            let lock_duration_ms = if self.failed_attempts == MAX_FAILED_ATTEMPTS {
                30_000u64
            } else {
                u64::from(self.failed_attempts - 4) * 60_000u64
            };
            self.rate_limited_until_ms = now.saturating_add(lock_duration_ms);
            return PasscodeUnlockResult {
                success: false,
                error: Some(format!(
                    "Invalid passcode. Locked for {} seconds.",
                    lock_duration_ms / 1000
                )),
                remaining_attempts: Some(0),
                locked_until: Some(self.rate_limited_until_ms),
            };
        }

        PasscodeUnlockResult {
            success: false,
            error: Some("Invalid passcode.".to_string()),
            remaining_attempts: Some(MAX_FAILED_ATTEMPTS - self.failed_attempts),
            locked_until: None,
        }
    }

    pub fn set_passcode(
        &mut self,
        new_passcode: &str,
        current_passcode: Option<&str>,
    ) -> PasscodeActionResult {
        let len = new_passcode.chars().count();
        if !(MIN_PASSCODE_LEN..=MAX_PASSCODE_LEN).contains(&len) {
            return PasscodeActionResult {
                success: false,
                error: Some(format!(
                    "Passcode length must be between {MIN_PASSCODE_LEN} and {MAX_PASSCODE_LEN} characters"
                )),
            };
        }

        if self.is_passcode_set() {
            let valid_cur = current_passcode
                .map(|c| self.verify_passcode(c))
                .unwrap_or(false);
            if !valid_cur {
                return PasscodeActionResult {
                    success: false,
                    error: Some("Current passcode is incorrect".to_string()),
                };
            }
        }

        let mut salt = [0u8; PASSCODE_SALT_LENGTH];
        rand::thread_rng().fill_bytes(&mut salt);

        let mut hash = match pbkdf2_sha256_impl(
            new_passcode.as_bytes(),
            &salt,
            PASSCODE_ITERATIONS,
            PASSCODE_KEY_LENGTH,
        ) {
            Ok(h) => h,
            Err(e) => {
                return PasscodeActionResult {
                    success: false,
                    error: Some(e),
                };
            }
        };

        let prev_auto_lock = self
            .config
            .as_ref()
            .map(|c| c.auto_lock_minutes)
            .unwrap_or(5);

        let cfg = PasscodeConfig {
            is_enabled: true,
            salt_hex: hex::encode(salt),
            hash_hex: hex::encode(&hash),
            iterations: PASSCODE_ITERATIONS,
            algorithm: "sha256".to_string(),
            auto_lock_minutes: prev_auto_lock,
            updated_at: chrono::Utc::now().timestamp_millis(),
        };
        hash.fill(0);

        self.config = Some(cfg);
        self.session_locked = false;
        self.failed_attempts = 0;
        self.rate_limited_until_ms = 0;
        self.last_activity_ms = now_ms();

        if let Err(e) = self.save_config() {
            return PasscodeActionResult {
                success: false,
                error: Some(e),
            };
        }

        PasscodeActionResult {
            success: true,
            error: None,
        }
    }

    pub fn disable_passcode(&mut self, current_passcode: &str) -> PasscodeActionResult {
        if !self.is_passcode_set() {
            return PasscodeActionResult {
                success: true,
                error: None,
            };
        }
        if !self.verify_passcode(current_passcode) {
            return PasscodeActionResult {
                success: false,
                error: Some("Current passcode is incorrect".to_string()),
            };
        }
        self.config = None;
        self.session_locked = false;
        self.failed_attempts = 0;
        self.rate_limited_until_ms = 0;
        if let Err(e) = self.save_config() {
            return PasscodeActionResult {
                success: false,
                error: Some(e),
            };
        }
        PasscodeActionResult {
            success: true,
            error: None,
        }
    }

    pub fn set_auto_lock_minutes(&mut self, minutes: u32) -> PasscodeActionResult {
        let Some(cfg) = self.config.as_mut() else {
            return PasscodeActionResult {
                success: false,
                error: Some("Cannot set auto-lock delay when passcode is not enabled".to_string()),
            };
        };
        cfg.auto_lock_minutes = minutes.min(1440);
        if let Err(e) = self.save_config() {
            return PasscodeActionResult {
                success: false,
                error: Some(e),
            };
        }
        PasscodeActionResult {
            success: true,
            error: None,
        }
    }

    pub fn get_status(&self) -> PasscodeStatus {
        let now = now_ms();
        let is_rate_limited = self.rate_limited_until_ms > now;
        PasscodeStatus {
            is_passcode_set: self.is_passcode_set(),
            is_locked: self.is_locked(),
            auto_lock_minutes: self
                .config
                .as_ref()
                .map(|c| c.auto_lock_minutes)
                .unwrap_or(0),
            failed_attempts: self.failed_attempts,
            is_rate_limited,
            rate_limited_until_ms: if is_rate_limited {
                Some(self.rate_limited_until_ms)
            } else {
                None
            },
        }
    }
}

fn hmac_sha512(key: &[u8], data: &[u8]) -> [u8; 64] {
    const BLOCK_SIZE: usize = 128;
    let mut k_pad = [0u8; BLOCK_SIZE];
    if key.len() > BLOCK_SIZE {
        let digest = Sha512::digest(key);
        k_pad[..64].copy_from_slice(&digest);
    } else {
        k_pad[..key.len()].copy_from_slice(key);
    }

    let mut ipad = [0x36u8; BLOCK_SIZE];
    let mut opad = [0x5cu8; BLOCK_SIZE];
    for i in 0..BLOCK_SIZE {
        ipad[i] ^= k_pad[i];
        opad[i] ^= k_pad[i];
    }

    let mut inner = Sha512::new();
    inner.update(&ipad);
    inner.update(data);
    let inner_hash = inner.finalize();

    let mut outer = Sha512::new();
    outer.update(&opad);
    outer.update(&inner_hash);
    let outer_hash = outer.finalize();

    k_pad.fill(0);
    ipad.fill(0);
    opad.fill(0);

    let mut out = [0u8; 64];
    out.copy_from_slice(&outer_hash);
    out
}

pub fn pbkdf2_sha512_impl(
    password: &[u8],
    salt: &[u8],
    iterations: u32,
    key_len: usize,
) -> Result<Vec<u8>, String> {
    if iterations == 0 {
        return Err("PBKDF2 iterations must be >= 1".to_string());
    }
    if key_len == 0 || key_len > 1024 * 1024 {
        return Err(format!("PBKDF2 key_len out of range: {key_len}"));
    }

    let blocks = key_len.div_ceil(64);
    let mut out = Vec::with_capacity(blocks * 64);
    for block_idx in 1..=(blocks as u32) {
        let mut salt_block = Vec::with_capacity(salt.len() + 4);
        salt_block.extend_from_slice(salt);
        salt_block.extend_from_slice(&block_idx.to_be_bytes());

        let mut u = hmac_sha512(password, &salt_block);
        let mut t = u;
        for _ in 1..iterations {
            u = hmac_sha512(password, &u);
            for (ti, ui) in t.iter_mut().zip(u.iter()) {
                *ti ^= *ui;
            }
        }
        out.extend_from_slice(&t);
    }
    out.truncate(key_len);
    Ok(out)
}

fn constant_time_eq(a: &[u8], b: &[u8]) -> bool {
    if a.len() != b.len() {
        return false;
    }
    let mut diff = 0u8;
    for (x, y) in a.iter().zip(b.iter()) {
        diff |= x ^ y;
    }
    diff == 0
}

fn now_ms() -> u64 {
    chrono::Utc::now().timestamp_millis().max(0) as u64
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_passcode_set_verify_lock_and_rate_limit_backoff() {
        let dir = std::env::temp_dir().join(format!("guidegram_passcode_{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);

        let mut guard = PasscodeGuard::new(Some(&dir));
        assert!(!guard.is_passcode_set());
        assert!(!guard.is_locked());

        // Short passcode rejected
        assert!(!guard.set_passcode("12", None).success);

        // Set passcode
        let res = guard.set_passcode("123456", None);
        assert!(res.success, "{:?}", res.error);
        assert!(guard.is_passcode_set());
        assert!(!guard.is_locked());

        // Vault persisted on disk and reloads locked
        let reloaded = PasscodeGuard::new(Some(&dir));
        assert!(reloaded.is_passcode_set());
        assert!(reloaded.is_locked());

        // Manual lock + unlock
        guard.lock();
        assert!(guard.is_locked());
        let mut t = 1_000_000u64;
        for attempt in 1..=4 {
            let bad = guard.unlock_at("wrong", t);
            assert!(!bad.success);
            assert_eq!(bad.remaining_attempts, Some(MAX_FAILED_ATTEMPTS - attempt));
        }

        // 5th failed attempt triggers 30s backoff
        let fifth = guard.unlock_at("wrong", t);
        assert!(!fifth.success);
        assert_eq!(fifth.remaining_attempts, Some(0));
        assert_eq!(fifth.locked_until, Some(t + 30_000));
        assert!(guard.unlock_at("123456", t + 5_000).error.is_some());

        // After backoff expires, valid passcode unlocks and clears failed attempts
        t += 31_000;
        let ok = guard.unlock_at("123456", t);
        assert!(ok.success);
        assert!(!guard.is_locked());
        assert_eq!(guard.get_status().failed_attempts, 0);

        // Auto-lock after 5 minutes
        guard.record_activity_at(t);
        assert!(!guard.check_auto_lock_at(t + 4 * 60_000));
        assert!(guard.check_auto_lock_at(t + 5 * 60_000));

        // Disable passcode requires current passcode
        assert!(!guard.disable_passcode("bad").success);
        assert!(guard.disable_passcode("123456").success);
        assert!(!guard.is_passcode_set());

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn test_electron_sha512_passcode_vault_unlock_compatibility() {
        let dir = std::env::temp_dir().join(format!("guidegram_passcode_sha512_{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();

        let salt = [0x42u8; 32];
        let hash = pbkdf2_sha512_impl(b"ElectronPass!99", &salt, 10_000, 64).unwrap();
        assert_eq!(hash.len(), 64);

        let vault = PasscodeConfig {
            is_enabled: true,
            salt_hex: hex::encode(salt),
            hash_hex: hex::encode(&hash),
            iterations: 10_000,
            algorithm: "sha512".to_string(),
            auto_lock_minutes: 5,
            updated_at: 1_766_900_000_000,
        };
        fs::write(
            dir.join("passcode_vault.json"),
            serde_json::to_string_pretty(&vault).unwrap(),
        )
        .unwrap();

        let mut guard = PasscodeGuard::new(Some(&dir));
        assert!(guard.is_passcode_set());
        assert!(guard.is_locked());

        let bad = guard.unlock("wrong-pass");
        assert!(!bad.success);
        assert!(guard.is_locked());

        let ok = guard.unlock("ElectronPass!99");
        assert!(ok.success, "{:?}", ok.error);
        assert!(!guard.is_locked());

        let _ = fs::remove_dir_all(&dir);
    }
}
