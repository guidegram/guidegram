use crate::models::{AccountInfo, ExportedAccountPayload, PreparedExportResult};
use crate::storage::config_repo;
use crate::storage::db::SqliteDb;
use base64::engine::general_purpose::STANDARD as BASE64;
use base64::Engine as _;
use guidegram_core::vault_crypto::{
    aes256_gcm_decrypt_impl, aes256_gcm_encrypt_impl, pbkdf2_sha256_impl,
};
use rand::Rng;
use rand::RngCore;
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, HashMap};

const EXPORT_PBKDF2_ITERATIONS: u32 = 10_000;
const EXPORT_KEY_LEN: usize = 32;
const EXPORT_CHUNK_SIZE: usize = 280;
const EXPORT_TTL_MS: i64 = 90_000;

#[derive(Debug, Clone, Serialize, Deserialize)]
struct ExportInnerBundle {
    version: u32,
    #[serde(rename = "createdAt")]
    created_at: i64,
    accounts: Vec<ExportedAccountPayload>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
struct ExportWirePacket {
    s: String,
    i: String,
    t: String,
    c: String,
}

#[derive(Debug, Clone)]
pub struct ActiveExportSession {
    pub session_token: String,
    pub expires_at: i64,
    pub chunks: Vec<String>,
}

#[derive(Default)]
pub struct AccountExportService {
    active_session: Option<ActiveExportSession>,
}

impl AccountExportService {
    pub fn new() -> Self {
        Self {
            active_session: None,
        }
    }

    pub fn prepare_export(
        &mut self,
        db: &SqliteDb,
        selected_account_ids: Option<&[String]>,
        session_strings: &HashMap<String, String>,
    ) -> Result<PreparedExportResult, String> {
        let all_accounts = config_repo::list_accounts(db)?;
        self.prepare_export_from_accounts(&all_accounts, selected_account_ids, session_strings)
    }

    pub fn prepare_export_from_accounts(
        &mut self,
        all_accounts: &[AccountInfo],
        selected_account_ids: Option<&[String]>,
        session_strings: &HashMap<String, String>,
    ) -> Result<PreparedExportResult, String> {
        let selected_trimmed: Vec<&str> = selected_account_ids
            .unwrap_or(&[])
            .iter()
            .map(|s| s.trim())
            .filter(|s| !s.is_empty())
            .collect();

        let targets: Vec<&AccountInfo> = if !selected_trimmed.is_empty() {
            all_accounts
                .iter()
                .filter(|a| selected_trimmed.contains(&a.id.trim()))
                .collect()
        } else {
            all_accounts.iter().collect()
        };

        if targets.is_empty() {
            return Err("No accounts selected or available for export.".to_string());
        }

        let mut payload_accounts = Vec::new();
        for acc in targets {
            let trimmed_id = acc.id.trim();
            let sess = session_strings
                .get(&acc.id)
                .or_else(|| session_strings.get(trimmed_id))
                .or_else(|| {
                    session_strings
                        .iter()
                        .find(|(k, _)| k.trim() == trimmed_id)
                        .map(|(_, v)| v)
                })
                .map(|s| s.trim().to_string())
                .or_else(|| acc.session_string.as_deref().map(|s| s.trim().to_string()));
            if let Some(session_string) = sess.filter(|s| !s.is_empty()) {
                payload_accounts.push(ExportedAccountPayload {
                    id: trimmed_id.to_string(),
                    phone: if acc.phone.trim().is_empty() {
                        None
                    } else {
                        Some(acc.phone.trim().to_string())
                    },
                    first_name: if acc.first_name.trim().is_empty() {
                        None
                    } else {
                        Some(acc.first_name.trim().to_string())
                    },
                    last_name: acc
                        .last_name
                        .as_deref()
                        .map(str::trim)
                        .filter(|s| !s.is_empty())
                        .map(str::to_string),
                    username: acc
                        .username
                        .as_deref()
                        .map(str::trim)
                        .filter(|s| !s.is_empty())
                        .map(str::to_string),
                    session_string,
                    is_bot: acc.is_bot,
                    proxy: acc.proxy_config.clone(),
                });
            }
        }

        if payload_accounts.is_empty() {
            return Err("None of the selected accounts contain valid active sessions.".to_string());
        }

        let mut rng = rand::thread_rng();
        let pin_num: u32 = rng.gen_range(100_000..=999_999);
        let pin = pin_num.to_string();

        let mut token_bytes = [0u8; 16];
        rng.fill_bytes(&mut token_bytes);
        let session_token = hex::encode(token_bytes);

        let mut salt = [0u8; 16];
        rng.fill_bytes(&mut salt);

        let mut iv = [0u8; 12];
        rng.fill_bytes(&mut iv);

        let mut key = pbkdf2_sha256_impl(
            pin.as_bytes(),
            &salt,
            EXPORT_PBKDF2_ITERATIONS,
            EXPORT_KEY_LEN,
        )?;

        let now = chrono::Utc::now().timestamp_millis();
        let bundle = ExportInnerBundle {
            version: 1,
            created_at: now,
            accounts: payload_accounts,
        };
        let raw_json = serde_json::to_vec(&bundle)
            .map_err(|e| format!("Failed serializing export bundle: {e}"))?;

        let enc_res = aes256_gcm_encrypt_impl(&key, &iv, &raw_json, &[]);
        key.fill(0);
        let (ciphertext, tag) = enc_res?;

        let wire_packet = ExportWirePacket {
            s: BASE64.encode(salt),
            i: BASE64.encode(iv),
            t: BASE64.encode(tag),
            c: BASE64.encode(ciphertext),
        };
        let wire_str = serde_json::to_string(&wire_packet)
            .map_err(|e| format!("Failed serializing export wire packet: {e}"))?;

        let total_chunks = wire_str.len().div_ceil(EXPORT_CHUNK_SIZE).max(1);
        let mut chunks = Vec::with_capacity(total_chunks);
        for (idx, chunk_bytes) in wire_str.as_bytes().chunks(EXPORT_CHUNK_SIZE).enumerate() {
            let part = std::str::from_utf8(chunk_bytes)
                .map_err(|e| format!("Invalid UTF-8 in export chunk: {e}"))?;
            chunks.push(format!("GG1:{}/{}:{}", idx + 1, total_chunks, part));
        }

        let expires_at = now + EXPORT_TTL_MS;
        let account_count = bundle.accounts.len();

        self.active_session = Some(ActiveExportSession {
            session_token: session_token.clone(),
            expires_at,
            chunks: chunks.clone(),
        });

        Ok(PreparedExportResult {
            session_token,
            pin,
            expires_at,
            account_count,
            chunks,
            total_chunks,
        })
    }

    pub fn cancel_export(&mut self) {
        self.active_session = None;
    }

    pub fn get_active_session(&mut self) -> Option<&ActiveExportSession> {
        let now = chrono::Utc::now().timestamp_millis();
        if let Some(sess) = &self.active_session {
            if now >= sess.expires_at {
                self.active_session = None;
                return None;
            }
        }
        self.active_session.as_ref()
    }

    pub fn decrypt_export_package(
        chunks: &[String],
        pin: &str,
    ) -> Result<Vec<ExportedAccountPayload>, String> {
        if chunks.is_empty() {
            return Err("No export chunks provided".to_string());
        }
        if chunks.len() == 1 && !chunks[0].starts_with("GG1:") {
            return Self::decrypt_wire_packet(&chunks[0], pin);
        }

        let mut parts: BTreeMap<usize, &str> = BTreeMap::new();
        let mut expected_total: Option<usize> = None;

        for raw in chunks {
            let trimmed = raw.trim();
            let rest = trimmed
                .strip_prefix("GG1:")
                .ok_or_else(|| format!("Invalid chunk prefix in '{trimmed}'"))?;
            let (header, body) = rest
                .split_once(':')
                .ok_or_else(|| format!("Missing chunk body delimiter in '{trimmed}'"))?;
            let (idx_str, total_str) = header
                .split_once('/')
                .ok_or_else(|| format!("Invalid chunk index header '{header}'"))?;
            let idx: usize = idx_str
                .parse()
                .map_err(|_| format!("Invalid chunk index '{idx_str}'"))?;
            let total: usize = total_str
                .parse()
                .map_err(|_| format!("Invalid chunk total '{total_str}'"))?;
            if idx == 0 || total == 0 || idx > total {
                return Err(format!("Chunk index {idx}/{total} out of range"));
            }
            if let Some(prev) = expected_total {
                if prev != total {
                    return Err("Mismatched total chunk count across frames".to_string());
                }
            } else {
                expected_total = Some(total);
            }
            parts.insert(idx, body);
        }

        let total = expected_total.ok_or_else(|| "Missing chunk total".to_string())?;
        if parts.len() != total {
            return Err(format!(
                "Incomplete export package: got {} of {} chunks",
                parts.len(),
                total
            ));
        }

        let mut wire_str = String::new();
        for idx in 1..=total {
            let part = parts
                .get(&idx)
                .ok_or_else(|| format!("Missing chunk {idx}/{total}"))?;
            wire_str.push_str(part);
        }

        Self::decrypt_wire_packet(&wire_str, pin)
    }

    pub fn decrypt_wire_packet(
        wire_packet_str: &str,
        pin: &str,
    ) -> Result<Vec<ExportedAccountPayload>, String> {
        let clean_pin = pin.trim();
        if clean_pin.is_empty() {
            return Err("Export PIN must not be empty".to_string());
        }

        let packet: ExportWirePacket = serde_json::from_str(wire_packet_str.trim())
            .map_err(|e| format!("Failed to parse export wire packet: {e}"))?;

        let salt = BASE64
            .decode(packet.s.trim())
            .map_err(|e| format!("Invalid salt base64: {e}"))?;
        let iv = BASE64
            .decode(packet.i.trim())
            .map_err(|e| format!("Invalid IV base64: {e}"))?;
        let tag = BASE64
            .decode(packet.t.trim())
            .map_err(|e| format!("Invalid tag base64: {e}"))?;
        let ciphertext = BASE64
            .decode(packet.c.trim())
            .map_err(|e| format!("Invalid ciphertext base64: {e}"))?;

        let mut key = pbkdf2_sha256_impl(
            clean_pin.as_bytes(),
            &salt,
            EXPORT_PBKDF2_ITERATIONS,
            EXPORT_KEY_LEN,
        )?;
        let pt_res = aes256_gcm_decrypt_impl(&key, &iv, &ciphertext, &tag, &[]);
        key.fill(0);

        let pt = pt_res.map_err(|e| {
            format!("Failed to decrypt account payload: invalid PIN or corrupted data ({e})")
        })?;
        let bundle: ExportInnerBundle = serde_json::from_slice(&pt)
            .map_err(|e| format!("Failed parsing decrypted export bundle: {e}"))?;
        Ok(bundle.accounts)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_account_export_gg1_roundtrip() {
        let accounts = vec![
            AccountInfo {
                id: "1001".to_string(),
                phone: "+15550001".to_string(),
                first_name: "Alice".to_string(),
                username: Some("alice".to_string()),
                ..Default::default()
            },
            AccountInfo {
                id: "1002".to_string(),
                phone: "+15550002".to_string(),
                first_name: "Bob".to_string(),
                is_bot: Some(true),
                ..Default::default()
            },
        ];

        let mut sessions = HashMap::new();
        sessions.insert("1001".to_string(), "3/session-alpha-payload-12345".to_string());
        sessions.insert("1002".to_string(), "3/session-beta-payload-67890".to_string());

        let mut svc = AccountExportService::new();
        let prepared = svc
            .prepare_export_from_accounts(&accounts, None, &sessions)
            .expect("prepare export");

        assert_eq!(prepared.account_count, 2);
        assert_eq!(prepared.pin.len(), 6);
        assert_eq!(prepared.chunks.len(), prepared.total_chunks);
        assert!(prepared.chunks.iter().all(|c| c.starts_with("GG1:")));

        // Out-of-order chunk reassembly + decrypt
        let mut reversed = prepared.chunks.clone();
        reversed.reverse();
        let decrypted = AccountExportService::decrypt_export_package(&reversed, &prepared.pin)
            .expect("decrypt export");
        assert_eq!(decrypted.len(), 2);
        assert_eq!(decrypted[0].id, "1001");
        assert_eq!(decrypted[0].session_string, "3/session-alpha-payload-12345");
        assert_eq!(decrypted[1].id, "1002");

        // Wrong PIN rejected
        assert!(AccountExportService::decrypt_export_package(&prepared.chunks, "000000").is_err());

        svc.cancel_export();
        assert!(svc.get_active_session().is_none());
    }

    #[test]
    fn test_prepare_export_with_db_and_session_strings_map() {
        let db = SqliteDb::open_in_memory().expect("in-memory db");
        let cfg = crate::models::AppConfig {
            accounts: vec![AccountInfo {
                id: "2001".to_string(),
                phone: "+15550009".to_string(),
                first_name: "Charlie".to_string(),
                ..Default::default()
            }],
            ..Default::default()
        };
        config_repo::save_config(&db, &cfg).expect("save config");

        let mut svc = AccountExportService::new();
        // Empty session map fails cleanly
        assert!(svc.prepare_export(&db, None, &HashMap::new()).is_err());

        // Provided session_strings map with whitespace trims cleanly and exports
        let mut sessions = HashMap::new();
        sessions.insert(" 2001 ".to_string(), "  3/live-session-string  ".to_string());
        let prepared = svc
            .prepare_export(&db, Some(&[" 2001 ".to_string()]), &sessions)
            .expect("prepare export from db");
        assert_eq!(prepared.account_count, 1);

        let decrypted = AccountExportService::decrypt_export_package(
            &prepared.chunks,
            &format!(" {} ", prepared.pin),
        )
        .expect("decrypt");
        assert_eq!(decrypted.len(), 1);
        assert_eq!(decrypted[0].id, "2001");
        assert_eq!(decrypted[0].session_string, "3/live-session-string");
    }
}
