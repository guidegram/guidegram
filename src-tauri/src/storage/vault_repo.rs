use crate::storage::db::SqliteDb;
use base64::engine::general_purpose::STANDARD as BASE64;
use base64::Engine as _;
use guidegram_core::ipc_redactor::redact_text_secrets_impl;
use guidegram_core::vault_crypto::{
    aes256_gcm_decrypt_impl, aes256_gcm_encrypt_impl, sha256_impl,
};
use rand::RngCore;
use rusqlite::{params, OptionalExtension};
use serde::{Deserialize, Serialize};
use std::ops::Deref;
use std::sync::atomic::{compiler_fence, Ordering};

/// In-memory secret string that wipes its UTF-8 buffer on drop without requiring extra crate deps.
pub struct ZeroizedSecret(String);

impl ZeroizedSecret {
    pub fn new(value: String) -> Self {
        Self(value)
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

impl Deref for ZeroizedSecret {
    type Target = str;

    fn deref(&self) -> &Self::Target {
        &self.0
    }
}

impl Drop for ZeroizedSecret {
    fn drop(&mut self) {
        // SAFETY: clearing the underlying UTF-8 byte buffer before deallocation; buffer is immediately dropped.
        unsafe {
            let bytes = self.0.as_bytes_mut();
            for b in bytes.iter_mut() {
                std::ptr::write_volatile(b, 0);
            }
        }
        compiler_fence(Ordering::SeqCst);
    }
}

fn wipe_bytes(buf: &mut [u8]) {
    for b in buf.iter_mut() {
        unsafe {
            std::ptr::write_volatile(b, 0);
        }
    }
    compiler_fence(Ordering::SeqCst);
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ByokKeySummary {
    pub id: String,
    pub provider: String,
    pub label: String,
    pub key_hint: String,
    pub model_default: String,
    pub created_at: i64,
    pub updated_at: i64,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SaveByokKeyInput {
    pub id: Option<String>,
    pub provider: String,
    pub label: Option<String>,
    pub api_key: String,
    pub model_default: Option<String>,
}

fn derive_vault_key() -> [u8; 32] {
    let hostname = std::env::var("COMPUTERNAME")
        .or_else(|_| std::env::var("HOSTNAME"))
        .unwrap_or_default();
    let username = std::env::var("USERNAME")
        .or_else(|_| std::env::var("USER"))
        .unwrap_or_default();
    let platform = if cfg!(target_os = "windows") {
        "win32"
    } else if cfg!(target_os = "macos") {
        "darwin"
    } else {
        "linux"
    };
    sha256_impl(format!("{hostname}:{platform}:{username}:guidegram-byok-vault-v1").as_bytes())
}

fn build_aad(id: &str, provider: &str) -> Vec<u8> {
    format!("byok:{id}:{provider}").into_bytes()
}

pub fn mask_api_key(raw: &str) -> String {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return String::new();
    }
    let chars: Vec<char> = trimmed.chars().collect();
    if chars.len() <= 8 {
        return "****".to_string();
    }

    let prefix = if trimmed.starts_with("sk-") {
        "sk-".to_string()
    } else {
        let head: String = chars.iter().take(3).collect();
        head
    };
    let tail: String = chars[chars.len().saturating_sub(4)..].iter().collect();
    format!("{prefix}...****{tail}")
}

pub fn scrub_secret_text(input: &str, extra_secret: Option<&str>) -> String {
    let (mut cleaned, _) = redact_text_secrets_impl(input, false);
    if let Some(secret) = extra_secret {
        let s = secret.trim();
        if s.len() >= 4 && cleaned.contains(s) {
            cleaned = cleaned.replace(s, "[REDACTED_BYOK_KEY]");
        }
    }
    for prefix in ["sk-ant-", "sk-proj-", "sk-", "AIza", "xai-", "gsk_"] {
        cleaned = redact_prefixed_token(&cleaned, prefix);
    }
    cleaned
}

fn redact_prefixed_token(input: &str, prefix: &str) -> String {
    let mut out = String::with_capacity(input.len());
    let mut rest = input;
    while let Some(idx) = rest.find(prefix) {
        out.push_str(&rest[..idx]);
        let after = &rest[idx..];
        let tok_len = after
            .bytes()
            .take_while(|b| b.is_ascii_alphanumeric() || *b == b'-' || *b == b'_')
            .count();
        if tok_len >= prefix.len() + 8 {
            out.push_str("[REDACTED_BYOK_KEY]");
            rest = &after[tok_len..];
        } else {
            out.push_str(prefix);
            rest = &after[prefix.len()..];
        }
    }
    out.push_str(rest);
    out
}

fn encrypt_secret(id: &str, provider: &str, plaintext: &str) -> Result<String, String> {
    let mut key = derive_vault_key();
    let mut iv = [0u8; 12];
    rand::thread_rng().fill_bytes(&mut iv);
    let aad = build_aad(id, provider);
    let enc_res = aes256_gcm_encrypt_impl(&key, &iv, plaintext.as_bytes(), &aad);
    wipe_bytes(&mut key);
    let (ct, tag) = enc_res.map_err(|e| scrub_secret_text(&e, Some(plaintext)))?;
    Ok(format!(
        "ENC:GCM:{}:{}:{}",
        hex::encode(iv),
        hex::encode(tag),
        BASE64.encode(&ct)
    ))
}

fn decrypt_secret(
    id: &str,
    provider: &str,
    envelope: &str,
) -> Result<ZeroizedSecret, String> {
    let rest = envelope
        .trim()
        .strip_prefix("ENC:GCM:")
        .ok_or_else(|| "Malformed BYOK vault envelope".to_string())?;
    let parts: Vec<&str> = rest.split(':').collect();
    if parts.len() != 3 {
        return Err("Malformed BYOK vault envelope segments".to_string());
    }
    let iv = hex::decode(parts[0]).map_err(|e| format!("Invalid vault IV: {e}"))?;
    let tag = hex::decode(parts[1]).map_err(|e| format!("Invalid vault tag: {e}"))?;
    let ct = BASE64
        .decode(parts[2])
        .map_err(|e| format!("Invalid vault ciphertext: {e}"))?;

    let mut key = derive_vault_key();
    let aad = build_aad(id, provider);
    let dec_res = aes256_gcm_decrypt_impl(&key, &iv, &ct, &tag, &aad);
    wipe_bytes(&mut key);
    let pt_bytes = dec_res?;
    let pt_str = String::from_utf8(pt_bytes)
        .map_err(|e| format!("Decrypted BYOK secret is not valid UTF-8: {e}"))?;
    Ok(ZeroizedSecret::new(pt_str))
}

fn normalize_provider(raw: &str) -> Result<String, String> {
    let clean = raw.trim().to_ascii_lowercase();
    if clean.is_empty() || clean.len() > 64 {
        return Err("Provider identifier must be 1..=64 characters".to_string());
    }
    if !clean
        .chars()
        .all(|c| c.is_ascii_alphanumeric() || matches!(c, '_' | '-' | '.'))
    {
        return Err("Provider identifier contains invalid characters".to_string());
    }
    Ok(clean)
}

pub fn save_byok_key(db: &SqliteDb, input: SaveByokKeyInput) -> Result<ByokKeySummary, String> {
    let provider = normalize_provider(&input.provider)?;
    let raw_key = ZeroizedSecret::new(input.api_key.trim().to_string());
    if raw_key.is_empty() {
        return Err("API key cannot be empty".to_string());
    }

    let now = chrono::Utc::now().timestamp_millis();
    let id = input
        .id
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_string)
        .unwrap_or_else(|| format!("byok_{}_{}", provider, rand::random::<u32>()));

    let label = input
        .label
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_string)
        .unwrap_or_else(|| format!("{} Key", provider));

    let model_default = input
        .model_default
        .as_deref()
        .map(str::trim)
        .unwrap_or("")
        .to_string();

    let key_hint = mask_api_key(&raw_key);
    let secret_enc = encrypt_secret(&id, &provider, &raw_key)?;

    db.with_writer(|conn| {
        let existing_created_at: Option<i64> = conn
            .query_row(
                "SELECT created_at FROM byok_keys WHERE id = ?1",
                params![id],
                |row| row.get(0),
            )
            .optional()
            .map_err(|e| format!("Failed checking existing BYOK key: {e}"))?;
        let created_at = existing_created_at.unwrap_or(now);

        conn.execute(
            "INSERT INTO byok_keys (id, provider, label, key_hint, secret_enc, model_default, created_at, updated_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)
             ON CONFLICT(id) DO UPDATE SET
                provider = excluded.provider,
                label = excluded.label,
                key_hint = excluded.key_hint,
                secret_enc = excluded.secret_enc,
                model_default = excluded.model_default,
                updated_at = excluded.updated_at",
            params![id, provider, label, key_hint, secret_enc, model_default, created_at, now],
        )
        .map_err(|e| scrub_secret_text(&format!("Failed saving BYOK key: {e}"), Some(&raw_key)))?;

        Ok(ByokKeySummary {
            id,
            provider,
            label,
            key_hint,
            model_default,
            created_at,
            updated_at: now,
        })
    })
}

pub fn list_byok_keys(
    db: &SqliteDb,
    provider_filter: Option<&str>,
) -> Result<Vec<ByokKeySummary>, String> {
    let filter_norm = provider_filter
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(|s| s.to_ascii_lowercase());

    db.with_reader(|conn| {
        let mut stmt = conn
            .prepare(
                "SELECT id, provider, label, key_hint, model_default, created_at, updated_at
                 FROM byok_keys
                 WHERE (?1 IS NULL OR provider = ?1)
                 ORDER BY updated_at DESC, created_at DESC",
            )
            .map_err(|e| format!("list_byok_keys prepare failed: {e}"))?;

        let rows = stmt
            .query_map(params![filter_norm], |row| {
                Ok(ByokKeySummary {
                    id: row.get(0)?,
                    provider: row.get(1)?,
                    label: row.get(2)?,
                    key_hint: row.get(3)?,
                    model_default: row.get(4)?,
                    created_at: row.get(5)?,
                    updated_at: row.get(6)?,
                })
            })
            .map_err(|e| format!("list_byok_keys query failed: {e}"))?;

        let mut out = Vec::new();
        for r in rows {
            out.push(r.map_err(|e| format!("list_byok_keys row decode failed: {e}"))?);
        }
        Ok(out)
    })
}

pub fn delete_byok_key(db: &SqliteDb, id: &str) -> Result<bool, String> {
    let clean_id = id.trim();
    if clean_id.is_empty() {
        return Err("BYOK key id cannot be empty".to_string());
    }
    db.with_writer(|conn| {
        let affected = conn
            .execute("DELETE FROM byok_keys WHERE id = ?1", params![clean_id])
            .map_err(|e| format!("delete_byok_key failed: {e}"))?;
        Ok(affected > 0)
    })
}

pub fn update_byok_default_model(
    db: &SqliteDb,
    id: &str,
    model_default: &str,
) -> Result<Option<ByokKeySummary>, String> {
    let clean_id = id.trim();
    if clean_id.is_empty() {
        return Err("BYOK key id cannot be empty".to_string());
    }
    let clean_model = model_default.trim().to_string();
    let now = chrono::Utc::now().timestamp_millis();

    db.with_writer(|conn| {
        let affected = conn
            .execute(
                "UPDATE byok_keys SET model_default = ?1, updated_at = ?2 WHERE id = ?3",
                params![clean_model, now, clean_id],
            )
            .map_err(|e| format!("update_byok_default_model failed: {e}"))?;
        if affected == 0 {
            return Ok(None);
        }
        conn.query_row(
            "SELECT id, provider, label, key_hint, model_default, created_at, updated_at
             FROM byok_keys WHERE id = ?1",
            params![clean_id],
            |row| {
                Ok(ByokKeySummary {
                    id: row.get(0)?,
                    provider: row.get(1)?,
                    label: row.get(2)?,
                    key_hint: row.get(3)?,
                    model_default: row.get(4)?,
                    created_at: row.get(5)?,
                    updated_at: row.get(6)?,
                })
            },
        )
        .optional()
        .map_err(|e| format!("update_byok_default_model fetch failed: {e}"))
    })
}

/// Internal Rust-only resolver for forwarding a stored key to Telegram's `agent.connect`.
/// Never expose the returned secret over IPC or logs.
pub fn resolve_byok_secret_internal(
    db: &SqliteDb,
    id: &str,
) -> Result<Option<(ByokKeySummary, ZeroizedSecret)>, String> {
    let clean_id = id.trim();
    if clean_id.is_empty() {
        return Err("BYOK key id cannot be empty".to_string());
    }
    let row: Option<(ByokKeySummary, String)> = db.with_reader(|conn| {
        conn.query_row(
            "SELECT id, provider, label, key_hint, model_default, created_at, updated_at, secret_enc
             FROM byok_keys WHERE id = ?1",
            params![clean_id],
            |r| {
                let summary = ByokKeySummary {
                    id: r.get(0)?,
                    provider: r.get(1)?,
                    label: r.get(2)?,
                    key_hint: r.get(3)?,
                    model_default: r.get(4)?,
                    created_at: r.get(5)?,
                    updated_at: r.get(6)?,
                };
                let secret_enc: String = r.get(7)?;
                Ok((summary, secret_enc))
            },
        )
        .optional()
        .map_err(|e| format!("resolve_byok_secret_internal failed: {e}"))
    })?;

    match row {
        Some((summary, enc)) => {
            let pt = decrypt_secret(&summary.id, &summary.provider, &enc)?;
            Ok(Some((summary, pt)))
        }
        None => Ok(None),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_mask_and_scrub_secrets() {
        assert_eq!(mask_api_key("sk-proj-1234567890abcdef"), "sk-...****cdef");
        assert_eq!(mask_api_key("AIzaSyD1234567890xyz"), "AIz...****0xyz");
        assert_eq!(mask_api_key("short"), "****");

        let leaked = "connect failed with key sk-proj-supersecret12345 and AIzaSyAbCdEfGhIjKlMnOpQrStUv";
        let scrubbed = scrub_secret_text(leaked, Some("custom-secret-value"));
        assert!(!scrubbed.contains("supersecret12345"));
        assert!(!scrubbed.contains("AIzaSyAbCdEf"));
        assert!(scrubbed.contains("[REDACTED_BYOK_KEY]"));

        let custom = scrub_secret_text("err: my-raw-api-token-999", Some("my-raw-api-token-999"));
        assert!(!custom.contains("my-raw-api-token-999"));
    }

    #[test]
    fn test_byok_vault_crud_and_aad_tamper_detection() {
        let db = SqliteDb::open_in_memory().expect("open in-memory db");
        let saved = save_byok_key(
            &db,
            SaveByokKeyInput {
                id: Some("k_openai_1".to_string()),
                provider: "OpenAI".to_string(),
                label: Some("Work Key".to_string()),
                api_key: "sk-live-very-secret-9876".to_string(),
                model_default: Some("gpt-4o".to_string()),
            },
        )
        .expect("save key");

        assert_eq!(saved.provider, "openai");
        assert_eq!(saved.key_hint, "sk-...****9876");
        assert!(!saved.key_hint.contains("very-secret"));

        let listed = list_byok_keys(&db, None).expect("list keys");
        assert_eq!(listed.len(), 1);
        let serialized = serde_json::to_string(&listed).unwrap();
        assert!(!serialized.contains("very-secret"));
        assert!(!serialized.contains("ENC:GCM:"));

        let resolved = resolve_byok_secret_internal(&db, "k_openai_1")
            .expect("resolve secret")
            .expect("row exists");
        assert_eq!(resolved.1.as_str(), "sk-live-very-secret-9876");

        // Tampering provider on ciphertext must fail AES-GCM AAD check
        db.with_writer(|conn| {
            conn.execute(
                "UPDATE byok_keys SET provider = 'anthropic' WHERE id = 'k_openai_1'",
                [],
            )
            .map_err(|e| e.to_string())?;
            Ok(())
        })
        .unwrap();
        assert!(resolve_byok_secret_internal(&db, "k_openai_1").is_err());

        let updated = update_byok_default_model(&db, "k_openai_1", "claude-sonnet-4")
            .expect("update model")
            .expect("updated summary");
        assert_eq!(updated.model_default, "claude-sonnet-4");

        assert!(delete_byok_key(&db, "k_openai_1").expect("delete key"));
        assert!(list_byok_keys(&db, None).unwrap().is_empty());
    }
}
