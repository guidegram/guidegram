use crate::models::{
    AccountStatus, AppConfig, ContactChangeEvent, ContactItem, DialogItem,
    MessageItem,
};
use crate::storage::activity_repo::{self, UserSnapshot};
use crate::storage::audit_repo;
use crate::storage::backup;
use crate::storage::config_repo::{self, StoredMtprotoSession};
use crate::storage::db::SqliteDb;
use crate::storage::dialogs_repo;
use crate::storage::kv_repo;
use crate::storage::locator::{sanitize_account_id, DataPaths};
use base64::engine::general_purpose::{STANDARD, STANDARD_NO_PAD, URL_SAFE, URL_SAFE_NO_PAD};
use base64::Engine as _;
use grammers_session::types::{DcOption, PeerAuth, PeerId, PeerInfo, UpdatesState};
use guidegram_core::vault_crypto::{aes256_gcm_decrypt_impl, sha256_impl};
use std::collections::HashMap;
use std::fs;
use std::net::{Ipv4Addr, Ipv6Addr, SocketAddrV4, SocketAddrV6};
use std::path::Path;
use std::sync::Arc;

#[derive(Debug, Clone)]
pub struct DecodedMtcuteDc {
    pub id: i32,
    pub ip_address: String,
    pub port: u16,
    pub ipv6: bool,
    pub media_only: bool,
    pub test_mode: bool,
}

#[derive(Debug, Clone)]
pub struct DecodedMtcuteSession {
    pub version: u8,
    pub primary_dc: DecodedMtcuteDc,
    pub media_dc: DecodedMtcuteDc,
    pub self_user_id: Option<i64>,
    pub is_bot: bool,
    pub auth_key: [u8; 256],
}

#[derive(Debug, Clone, Default)]
pub struct FastMigrationReport {
    pub skipped: bool,
    pub accounts_imported: usize,
    pub sessions_migrated: usize,
    pub sessions_needs_auth: usize,
}

#[derive(Debug, Clone, Default)]
pub struct BackgroundMigrationReport {
    pub dialogs_imported: usize,
    pub audit_messages_imported: usize,
    pub contacts_imported: usize,
    pub peer_hashes_imported: usize,
    pub kv_entries_imported: usize,
    pub activity_records_imported: usize,
}

struct TlCursor<'a> {
    buf: &'a [u8],
    pos: usize,
}

impl<'a> TlCursor<'a> {
    fn new(buf: &'a [u8], pos: usize) -> Self {
        Self { buf, pos }
    }

    fn read_u8(&mut self) -> Result<u8, String> {
        let b = *self
            .buf
            .get(self.pos)
            .ok_or_else(|| "Unexpected EOF reading u8".to_string())?;
        self.pos += 1;
        Ok(b)
    }

    fn read_i32(&mut self) -> Result<i32, String> {
        let end = self.pos + 4;
        let slice = self
            .buf
            .get(self.pos..end)
            .ok_or_else(|| "Unexpected EOF reading i32".to_string())?;
        self.pos = end;
        Ok(i32::from_le_bytes(slice.try_into().unwrap()))
    }

    fn read_u32(&mut self) -> Result<u32, String> {
        let end = self.pos + 4;
        let slice = self
            .buf
            .get(self.pos..end)
            .ok_or_else(|| "Unexpected EOF reading u32".to_string())?;
        self.pos = end;
        Ok(u32::from_le_bytes(slice.try_into().unwrap()))
    }

    fn read_i64(&mut self) -> Result<i64, String> {
        let end = self.pos + 8;
        let slice = self
            .buf
            .get(self.pos..end)
            .ok_or_else(|| "Unexpected EOF reading i64".to_string())?;
        self.pos = end;
        Ok(i64::from_le_bytes(slice.try_into().unwrap()))
    }

    fn read_bool(&mut self) -> Result<bool, String> {
        let val = self.read_u32()?;
        match val {
            0x9972_75b5 => Ok(true),  // boolTrue (2574415285)
            0xbc79_9737 => Ok(false), // boolFalse (3162085175)
            other => Err(format!("Expected TL bool, got 0x{other:08x}")),
        }
    }

    fn read_bytes(&mut self) -> Result<&'a [u8], String> {
        let first = self.read_u8()? as usize;
        let (len, padding) = if first == 254 {
            let b0 = self.read_u8()? as usize;
            let b1 = self.read_u8()? as usize;
            let b2 = self.read_u8()? as usize;
            let len = b0 | (b1 << 8) | (b2 << 16);
            (len, len % 4)
        } else {
            (first, (first + 1) % 4)
        };
        let end = self.pos + len;
        let data = self
            .buf
            .get(self.pos..end)
            .ok_or_else(|| format!("Unexpected EOF reading {len} TL bytes"))?;
        self.pos = end;
        if padding > 0 {
            let pad_len = 4 - padding;
            if self.pos + pad_len <= self.buf.len() {
                self.pos += pad_len;
            }
        }
        Ok(data)
    }

    fn read_string(&mut self) -> Result<String, String> {
        let bytes = self.read_bytes()?;
        String::from_utf8(bytes.to_vec())
            .map_err(|e| format!("Invalid UTF-8 in TL string: {e}"))
    }
}

fn parse_basic_dc_option(data: &[u8]) -> Result<DecodedMtcuteDc, String> {
    let mut cur = TlCursor::new(data, 0);
    let version = cur.read_u8()?;
    if version != 1 && version != 2 {
        return Err(format!("Unsupported BasicDcOption version: {version}"));
    }
    let id = cur.read_u8()? as i32;
    let flags = cur.read_u8()?;
    let ip_address = cur.read_string()?;
    let port_i32 = cur.read_i32()?;
    let port = u16::try_from(port_i32)
        .map_err(|_| format!("Invalid DC port: {port_i32}"))?;

    Ok(DecodedMtcuteDc {
        id,
        ip_address,
        port,
        ipv6: (flags & 1) != 0,
        media_only: (flags & 2) != 0,
        test_mode: version == 2 && (flags & 4) != 0,
    })
}

fn decode_base64_flexible(input: &str) -> Result<Vec<u8>, String> {
    let trimmed = input.trim();
    URL_SAFE_NO_PAD
        .decode(trimmed)
        .or_else(|_| URL_SAFE.decode(trimmed))
        .or_else(|_| STANDARD_NO_PAD.decode(trimmed))
        .or_else(|_| STANDARD.decode(trimmed))
        .map_err(|e| format!("Invalid base64 session string: {e}"))
}

pub fn decode_mtcute_v3_session(session_str: &str) -> Result<DecodedMtcuteSession, String> {
    let buf = decode_base64_flexible(session_str)?;
    if buf.len() < 8 {
        return Err("Session buffer too short".to_string());
    }
    let version = buf[0];
    if version != 3 && version != 2 {
        return Err(format!("Unsupported @mtcute session version: {version}"));
    }
    let mut reader = TlCursor::new(&buf, 1);
    let flags = reader.read_i32()?;
    let has_self = (flags & 1) != 0;
    let test_mode_old = (flags & 2) != 0;
    let has_media = version >= 2 && (flags & 4) != 0;

    let mut primary_dc = parse_basic_dc_option(reader.read_bytes()?)?;
    let mut media_dc = if has_media {
        parse_basic_dc_option(reader.read_bytes()?)?
    } else {
        primary_dc.clone()
    };
    if test_mode_old {
        primary_dc.test_mode = true;
        media_dc.test_mode = true;
    }

    let (self_user_id, is_bot) = if has_self {
        let uid = reader.read_i64()?;
        let bot = reader.read_bool()?;
        (Some(uid), bot)
    } else {
        (None, false)
    };

    let key_slice = reader.read_bytes()?;
    let auth_key: [u8; 256] = key_slice.try_into().map_err(|_| {
        format!(
            "Expected 256-byte MTProto auth_key, got {}",
            key_slice.len()
        )
    })?;

    Ok(DecodedMtcuteSession {
        version,
        primary_dc,
        media_dc,
        self_user_id,
        is_bot,
        auth_key,
    })
}

fn encode_tl_bytes(data: &[u8]) -> Vec<u8> {
    let mut out = Vec::new();
    let len = data.len();
    let padding = if len >= 254 {
        out.push(254);
        out.push((len & 0xff) as u8);
        out.push(((len >> 8) & 0xff) as u8);
        out.push(((len >> 16) & 0xff) as u8);
        len % 4
    } else {
        out.push(len as u8);
        (len + 1) % 4
    };
    out.extend_from_slice(data);
    if padding > 0 {
        out.resize(out.len() + (4 - padding), 0u8);
    }
    out
}

fn encode_basic_dc_option(id: u8, ip: &str, port: u16, media_only: bool) -> Vec<u8> {
    let mut dc_buf = Vec::new();
    dc_buf.push(2u8); // BasicDcOption version 2
    dc_buf.push(id);
    dc_buf.push(if media_only { 2u8 } else { 0u8 });
    dc_buf.extend(encode_tl_bytes(ip.as_bytes()));
    dc_buf.extend((port as i32).to_le_bytes());
    dc_buf
}

pub fn encode_mtcute_v3_session_from_stored(sess: &StoredMtprotoSession) -> Result<String, String> {
    let dc = sess
        .dc_options
        .iter()
        .find(|d| d.id == sess.home_dc)
        .ok_or_else(|| format!("Missing DC option for home DC {}", sess.home_dc))?;
    let auth_key = dc
        .auth_key
        .ok_or_else(|| format!("Missing auth_key for home DC {}", sess.home_dc))?;
    let dc_id = u8::try_from(dc.id)
        .map_err(|_| format!("DC id {} out of range for @mtcute v3", dc.id))?;

    let ip_str = dc.ipv4.ip().to_string();
    let port = dc.ipv4.port();
    let primary_dc_buf = encode_basic_dc_option(dc_id, &ip_str, port, false);
    let media_dc_buf = encode_basic_dc_option(dc_id, &ip_str, port, true);

    let has_self = sess.self_user_id.is_some();
    let flags: i32 = (if has_self { 1 } else { 0 }) | 4; // has_self | has_media

    let mut buf = Vec::with_capacity(384);
    buf.push(3u8); // @mtcute session version 3
    buf.extend(flags.to_le_bytes());
    buf.extend(encode_tl_bytes(&primary_dc_buf));
    buf.extend(encode_tl_bytes(&media_dc_buf));

    if let Some(uid) = sess.self_user_id {
        buf.extend(uid.to_le_bytes());
        let tl_bool: u32 = if sess.is_bot {
            0x9972_75b5
        } else {
            0xbc79_9737
        };
        buf.extend(tl_bool.to_le_bytes());
    }

    buf.extend(encode_tl_bytes(&auth_key));
    Ok(URL_SAFE_NO_PAD.encode(buf))
}

pub fn build_grammers_dc_options(decoded: &DecodedMtcuteSession) -> Vec<DcOption> {
    let mut dc_map: HashMap<i32, DcOption> = config_repo::default_dc_options()
        .into_iter()
        .map(|d| (d.id, d))
        .collect();

    let fallback_v4 = dc_map
        .get(&decoded.primary_dc.id)
        .map(|d| d.ipv4)
        .unwrap_or_else(|| SocketAddrV4::new(Ipv4Addr::new(149, 154, 167, 41), 443));

    let (ipv4, ipv6) = if let Ok(ip4) = decoded.primary_dc.ip_address.parse::<Ipv4Addr>() {
        let v4 = SocketAddrV4::new(ip4, decoded.primary_dc.port);
        // Synthesize IPv4-mapped IPv6 address (::ffff:a.b.c.d) as required by grammers_session::DcOption
        let v6 = SocketAddrV6::new(ip4.to_ipv6_mapped(), decoded.primary_dc.port, 0, 0);
        (v4, v6)
    } else if let Ok(ip6) = decoded.primary_dc.ip_address.parse::<Ipv6Addr>() {
        let v6 = SocketAddrV6::new(ip6, decoded.primary_dc.port, 0, 0);
        (fallback_v4, v6)
    } else {
        let v6 = SocketAddrV6::new(fallback_v4.ip().to_ipv6_mapped(), fallback_v4.port(), 0, 0);
        (fallback_v4, v6)
    };

    dc_map.insert(
        decoded.primary_dc.id,
        DcOption {
            id: decoded.primary_dc.id,
            ipv4,
            ipv6,
            auth_key: Some(decoded.auth_key),
        },
    );

    let mut out: Vec<DcOption> = dc_map.into_values().collect();
    out.sort_by_key(|d| d.id);
    out
}

fn node_platform_str() -> &'static str {
    if cfg!(target_os = "windows") {
        "win32"
    } else if cfg!(target_os = "macos") {
        "darwin"
    } else {
        "linux"
    }
}

#[cfg(target_os = "windows")]
fn win32_dns_hostname() -> Option<String> {
    use windows_sys::Win32::System::SystemInformation::{
        ComputerNameDnsHostname, GetComputerNameExW,
    };

    let mut size: u32 = 0;
    unsafe {
        GetComputerNameExW(ComputerNameDnsHostname, std::ptr::null_mut(), &mut size);
    }
    if size == 0 {
        return None;
    }
    let mut buf = vec![0u16; size as usize];
    let ok = unsafe { GetComputerNameExW(ComputerNameDnsHostname, buf.as_mut_ptr(), &mut size) };
    if ok == 0 {
        return None;
    }
    let n = (size as usize).min(buf.len());
    let s = String::from_utf16_lossy(&buf[..n])
        .trim_end_matches('\0')
        .trim()
        .to_string();
    if s.is_empty() {
        None
    } else {
        Some(s)
    }
}

#[cfg(not(target_os = "windows"))]
fn win32_dns_hostname() -> Option<String> {
    None
}

fn get_hostname_and_username() -> (String, String) {
    let hostname = std::env::var("COMPUTERNAME")
        .or_else(|_| std::env::var("HOSTNAME"))
        .unwrap_or_default();
    let username = std::env::var("USERNAME")
        .or_else(|_| std::env::var("USER"))
        .unwrap_or_default();
    (hostname, username)
}

fn candidate_machine_keys() -> Vec<[u8; 32]> {
    let (env_hostname, username) = get_hostname_and_username();
    let platform = node_platform_str();

    let mut hostnames = Vec::new();
    if let Some(dns_host) = win32_dns_hostname() {
        let dns_lc = dns_host.to_lowercase();
        hostnames.push(dns_host);
        if !hostnames.contains(&dns_lc) {
            hostnames.push(dns_lc);
        }
    }
    if !env_hostname.is_empty() {
        let env_lc = env_hostname.to_lowercase();
        if !hostnames.contains(&env_hostname) {
            hostnames.push(env_hostname);
        }
        if !hostnames.contains(&env_lc) {
            hostnames.push(env_lc);
        }
    }
    if hostnames.is_empty() {
        hostnames.push(String::new());
    }

    let mut usernames = vec![username.clone()];
    let user_lc = username.to_lowercase();
    if !usernames.contains(&user_lc) {
        usernames.push(user_lc);
    }

    let mut keys = Vec::new();
    for h in &hostnames {
        for u in &usernames {
            let seed = format!("{h}:{platform}:{u}:guidegram-secure-salt");
            let k = sha256_impl(seed.as_bytes());
            if !keys.contains(&k) {
                keys.push(k);
            }
        }
    }
    keys
}

#[cfg(target_os = "windows")]
fn crypt_unprotect_data(encrypted: &[u8]) -> Result<Vec<u8>, String> {
    use windows_sys::Win32::Foundation::LocalFree;
    use windows_sys::Win32::Security::Cryptography::{
        CryptUnprotectData, CRYPT_INTEGER_BLOB,
    };

    if encrypted.is_empty() {
        return Err("Empty DPAPI payload".to_string());
    }

    let mut in_blob = CRYPT_INTEGER_BLOB {
        cbData: encrypted.len() as u32,
        pbData: encrypted.as_ptr() as *mut u8,
    };
    let mut out_blob = CRYPT_INTEGER_BLOB {
        cbData: 0,
        pbData: std::ptr::null_mut(),
    };

    let ok = unsafe {
        CryptUnprotectData(
            &mut in_blob,
            std::ptr::null_mut(),
            std::ptr::null(),
            std::ptr::null_mut(),
            std::ptr::null(),
            0,
            &mut out_blob,
        )
    };
    if ok == 0 || out_blob.pbData.is_null() {
        return Err("Windows CryptUnprotectData failed".to_string());
    }

    let plain = unsafe {
        std::slice::from_raw_parts(out_blob.pbData, out_blob.cbData as usize).to_vec()
    };
    unsafe {
        LocalFree(out_blob.pbData as _);
    }
    Ok(plain)
}

#[cfg(not(target_os = "windows"))]
fn crypt_unprotect_data(_encrypted: &[u8]) -> Result<Vec<u8>, String> {
    Err("DPAPI CryptUnprotectData is only supported on Windows".to_string())
}

fn unwrap_electron_safe_storage(b64_payload: &str, local_state_path: Option<&Path>) -> Result<String, String> {
    let raw = STANDARD
        .decode(b64_payload.trim())
        .map_err(|e| format!("Invalid ENC:SAFE base64: {e}"))?;

    // Chromium/Electron v10/v11 AES-256-GCM envelope using DPAPI-wrapped master key in Local State
    if raw.len() > 3 + 12 + 16 && (&raw[..3] == b"v10" || &raw[..3] == b"v11") {
        if let Some(ls_path) = local_state_path {
            if ls_path.exists() {
                if let Ok(ls_raw) = fs::read_to_string(ls_path) {
                    if let Ok(ls_json) = serde_json::from_str::<serde_json::Value>(&ls_raw) {
                        if let Some(enc_key_b64) = ls_json
                            .pointer("/os_crypt/encrypted_key")
                            .and_then(|v| v.as_str())
                        {
                            if let Ok(enc_key) = STANDARD.decode(enc_key_b64) {
                                if enc_key.starts_with(b"DPAPI") {
                                    let master_key = crypt_unprotect_data(&enc_key[5..])?;
                                    if master_key.len() == 32 {
                                        let nonce = &raw[3..15];
                                        let ct_and_tag = &raw[15..];
                                        let split = ct_and_tag.len() - 16;
                                        let pt = aes256_gcm_decrypt_impl(
                                            &master_key,
                                            nonce,
                                            &ct_and_tag[..split],
                                            &ct_and_tag[split..],
                                            &[],
                                        )?;
                                        return String::from_utf8(pt).map_err(|e| {
                                            format!("Invalid UTF-8 in ENC:SAFE v10 payload: {e}")
                                        });
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    // Fallback: direct DPAPI blob
    let plain = crypt_unprotect_data(&raw)?;
    String::from_utf8(plain).map_err(|e| format!("Invalid UTF-8 in DPAPI payload: {e}"))
}

pub fn decrypt_session_payload(
    raw: &str,
    local_state_path: Option<&Path>,
) -> Result<String, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Err("Empty session payload".to_string());
    }

    if let Some(rest) = trimmed.strip_prefix("ENC:GCM:") {
        let parts: Vec<&str> = rest.split(':').collect();
        if parts.len() != 3 {
            return Err("Malformed ENC:GCM payload format".to_string());
        }
        let iv = hex::decode(parts[0]).map_err(|e| format!("Invalid ENC:GCM IV hex: {e}"))?;
        let tag = hex::decode(parts[1]).map_err(|e| format!("Invalid ENC:GCM tag hex: {e}"))?;
        let ct = STANDARD
            .decode(parts[2])
            .map_err(|e| format!("Invalid ENC:GCM ciphertext base64: {e}"))?;

        let mut last_err = String::from("AES-256-GCM decryption failed");
        for key in candidate_machine_keys() {
            match aes256_gcm_decrypt_impl(&key, &iv, &ct, &tag, &[]) {
                Ok(pt) => {
                    return String::from_utf8(pt)
                        .map_err(|e| format!("Decrypted session is not UTF-8: {e}"));
                }
                Err(e) => last_err = e,
            }
        }
        return Err(last_err);
    }

    if let Some(rest) = trimmed.strip_prefix("ENC:SAFE:") {
        return unwrap_electron_safe_storage(rest, local_state_path);
    }

    // Legacy plaintext @mtcute session string
    Ok(trimmed.to_string())
}

fn load_legacy_config_with_backup(paths: &DataPaths) -> Option<AppConfig> {
    let primary = paths.data_dir.join("config.json");
    if primary.exists() {
        if let Ok(raw) = fs::read_to_string(&primary) {
            if let Ok(cfg) = serde_json::from_str::<AppConfig>(&raw) {
                if !cfg.accounts.is_empty() {
                    return Some(cfg);
                }
                if let Some(bak) = backup::read_backup_config(&paths.safe_backup_dir) {
                    if !bak.accounts.is_empty() {
                        return Some(bak);
                    }
                }
                return Some(cfg);
            }
        }
    }
    backup::read_backup_config(&paths.safe_backup_dir)
}

fn read_legacy_session_file(paths: &DataPaths, safe_id: &str) -> Option<String> {
    let primary = paths.sessions_dir.join(format!("session_{safe_id}.txt"));
    if primary.exists() {
        if let Ok(raw) = fs::read_to_string(&primary) {
            let trimmed = raw.trim().to_string();
            if !trimmed.is_empty() {
                return Some(trimmed);
            }
        }
    }
    backup::read_backup_session_string(&paths.safe_backup_dir, safe_id)
}

/// Fast synchronous phase (< 15ms) run on startup when `accounts` table is empty.
/// Imports `config.json` and `sessions/session_*.txt` into SQLite WAL.
pub fn migrate_fast_sync(db: &SqliteDb, paths: &DataPaths) -> Result<FastMigrationReport, String> {
    let existing_accounts = config_repo::list_accounts(db)?;
    if !existing_accounts.is_empty() {
        return Ok(FastMigrationReport {
            skipped: true,
            ..Default::default()
        });
    }

    let Some(mut cfg) = load_legacy_config_with_backup(paths) else {
        return Ok(FastMigrationReport::default());
    };

    let local_state_primary = paths.data_dir.join("Local State");
    let local_state_fallback = paths
        .safe_backup_dir
        .parent()
        .map(|p| p.join("Local State"));
    let resolved_local_state = if local_state_primary.exists() {
        Some(local_state_primary)
    } else {
        local_state_fallback.filter(|p| p.exists())
    };
    let local_state_opt = resolved_local_state.as_deref();

    let mut report = FastMigrationReport::default();
    let mut sessions_to_store: Vec<(StoredMtprotoSession, Option<PeerInfo>)> = Vec::new();

    for acc in &mut cfg.accounts {
        let Ok(safe_id) = sanitize_account_id(&acc.id) else {
            acc.status = AccountStatus::NeedsAuth;
            report.sessions_needs_auth += 1;
            continue;
        };

        let raw_payload = acc
            .session_string
            .take()
            .or_else(|| read_legacy_session_file(paths, &safe_id));

        let Some(raw) = raw_payload else {
            acc.status = AccountStatus::NeedsAuth;
            report.sessions_needs_auth += 1;
            continue;
        };

        match decrypt_session_payload(&raw, local_state_opt)
            .and_then(|plain| decode_mtcute_v3_session(&plain))
        {
            Ok(decoded) => {
                let dc_options = build_grammers_dc_options(&decoded);
                let self_uid = decoded
                    .self_user_id
                    .or_else(|| acc.id.parse::<i64>().ok());
                let is_bot = decoded.is_bot || acc.is_bot.unwrap_or(false);
                let stored = StoredMtprotoSession {
                    account_id: acc.id.clone(),
                    home_dc: decoded.primary_dc.id,
                    dc_options,
                    updates_state: UpdatesState::default(),
                    self_user_id: self_uid,
                    is_bot,
                };
                let self_peer = self_uid.map(|uid| PeerInfo::User {
                    id: uid,
                    auth: Some(PeerAuth::default()),
                    bot: Some(is_bot),
                    is_self: Some(true),
                });
                sessions_to_store.push((stored, self_peer));
                report.sessions_migrated += 1;
            }
            Err(_) => {
                acc.status = AccountStatus::NeedsAuth;
                report.sessions_needs_auth += 1;
            }
        }
    }

    report.accounts_imported = cfg.accounts.len();
    config_repo::save_config(db, &cfg)?;
    config_repo::upsert_mtproto_sessions_batch(db, &sessions_to_store)?;

    Ok(report)
}

/// Asynchronous background migration for large legacy JSON caches (`dialogs_*.json`, `audit_*.json`,
/// `contacts_*.json`, `peer_hashes.json`, `rust_kv/*.json`, `activity_tracker/*.json`).
pub async fn migrate_background_async(
    db: Arc<SqliteDb>,
    paths: DataPaths,
) -> Result<BackgroundMigrationReport, String> {
    let accounts = config_repo::list_accounts(&db)?;
    let mut report = BackgroundMigrationReport::default();

    for acc in &accounts {
        let Ok(safe_id) = sanitize_account_id(&acc.id) else {
            continue;
        };

        // 1. Dialogs cache
        if dialogs_repo::count_dialogs(&db, &acc.id).unwrap_or(0) == 0 {
            let dialogs_file = paths.data_dir.join("cache").join(format!("dialogs_{safe_id}.json"));
            if dialogs_file.exists() {
                let db_c = Arc::clone(&db);
                let acc_id = acc.id.clone();
                let count = tokio::task::spawn_blocking(move || -> usize {
                    let Ok(raw) = fs::read_to_string(&dialogs_file) else {
                        return 0;
                    };
                    let Ok(list) = serde_json::from_str::<Vec<DialogItem>>(&raw) else {
                        return 0;
                    };
                    let len = list.len();
                    let _ = dialogs_repo::upsert_dialogs(&db_c, &acc_id, &list);
                    len
                })
                .await
                .unwrap_or(0);
                report.dialogs_imported += count;
            }
        }
        tokio::task::yield_now().await;

        // 2. Contacts cache
        let contacts_file = paths
            .data_dir
            .join("cache")
            .join(format!("contacts_{safe_id}.json"));
        if contacts_file.exists() {
            let db_c = Arc::clone(&db);
            let acc_id = acc.id.clone();
            let count = tokio::task::spawn_blocking(move || -> usize {
                let existing = dialogs_repo::get_cached_contacts(&db_c, &acc_id).unwrap_or_default();
                if !existing.is_empty() {
                    return 0;
                }
                let Ok(raw) = fs::read_to_string(&contacts_file) else {
                    return 0;
                };
                let Ok(list) = serde_json::from_str::<Vec<ContactItem>>(&raw) else {
                    return 0;
                };
                let len = list.len();
                let _ = dialogs_repo::upsert_contacts(&db_c, &acc_id, &list);
                len
            })
            .await
            .unwrap_or(0);
            report.contacts_imported += count;
        }
        tokio::task::yield_now().await;

        // 3. Audit log
        let audit_stats = audit_repo::get_audit_stats(&db, &acc.id, None).unwrap_or_default();
        if audit_stats.total_chats == 0 {
            let primary_audit = paths.audit_logs_dir.join(format!("audit_{safe_id}.json"));
            let backup_audit = paths
                .safe_backup_dir
                .join("audit_logs")
                .join(format!("audit_{safe_id}.json"));
            let backup_gz = paths
                .safe_backup_dir
                .join("audit_logs")
                .join(format!("audit_{safe_id}.json.gz"));
            let chosen = if primary_audit.exists() {
                Some(primary_audit)
            } else if backup_audit.exists() {
                Some(backup_audit)
            } else if backup_gz.exists() {
                Some(backup_gz)
            } else {
                None
            };
            if let Some(audit_path) = chosen {
                let db_c = Arc::clone(&db);
                let acc_id = acc.id.clone();
                let imported = tokio::task::spawn_blocking(move || -> usize {
                    let Ok(text) = backup::read_audit_file_text(&audit_path) else {
                        return 0;
                    };
                    let Ok(val) = serde_json::from_str::<serde_json::Value>(&text) else {
                        return 0;
                    };
                    let chats_val = val.get("chats").unwrap_or(&val);
                    let Ok(chats) = serde_json::from_value::<
                        HashMap<String, HashMap<String, MessageItem>>,
                    >(chats_val.clone()) else {
                        return 0;
                    };
                    let mut items = Vec::new();
                    for (chat_id, msgs) in chats {
                        for (_, mut msg) in msgs {
                            if msg.chat_id.is_empty() {
                                msg.chat_id = chat_id.clone();
                            }
                            items.push(msg);
                        }
                    }
                    audit_repo::upsert_audit_items(&db_c, &acc_id, &items).unwrap_or(0)
                })
                .await
                .unwrap_or(0);
                report.audit_messages_imported += imported;
            }
        }
        tokio::task::yield_now().await;

        // 4. Activity tracker changes & snapshots
        let activity_dir = paths.data_dir.join("activity_tracker");
        if activity_dir.exists() {
            let db_c = Arc::clone(&db);
            let acc_id = acc.id.clone();
            let dir_c = activity_dir.clone();
            let imported = tokio::task::spawn_blocking(move || -> usize {
                let mut count = 0usize;
                let existing_changes =
                    activity_repo::get_contact_changes(&db_c, &acc_id, None, None, 1)
                        .unwrap_or_default();
                if existing_changes.is_empty() {
                    let changes_path = dir_c.join(format!("changes_{safe_id}.json"));
                    if let Ok(raw) = fs::read_to_string(&changes_path) {
                        if let Ok(events) = serde_json::from_str::<Vec<ContactChangeEvent>>(&raw) {
                            for ev in events.into_iter().take(500) {
                                if activity_repo::record_contact_change(&db_c, &acc_id, &ev).is_ok()
                                {
                                    count += 1;
                                }
                            }
                        }
                    }
                }
                let snap_path = dir_c.join(format!("snapshots_{safe_id}.json"));
                if let Ok(raw) = fs::read_to_string(&snap_path) {
                    if let Ok(snaps) = serde_json::from_str::<HashMap<String, UserSnapshot>>(&raw)
                    {
                        for (_, snap) in snaps {
                            if activity_repo::upsert_user_snapshot(&db_c, &acc_id, &snap).is_ok() {
                                count += 1;
                            }
                        }
                    }
                }
                count
            })
            .await
            .unwrap_or(0);
            report.activity_records_imported += imported;
        }
    }

    // 5. peer_hashes.json (format: { "<accountId>:<peerId>": "<hash>" } or { "<peerId>": "<hash>" })
    let peer_hashes_path = paths.data_dir.join("peer_hashes.json");
    if peer_hashes_path.exists() {
        let db_c = Arc::clone(&db);
        let accs_c = accounts.clone();
        let count = tokio::task::spawn_blocking(move || -> usize {
            let Ok(raw) = fs::read_to_string(&peer_hashes_path) else {
                return 0;
            };
            let Ok(map) = serde_json::from_str::<HashMap<String, String>>(&raw) else {
                return 0;
            };
            let default_acc = accs_c.first().map(|a| a.id.clone()).unwrap_or_default();
            let mut per_acc: HashMap<String, Vec<PeerInfo>> = HashMap::new();
            for (k, v) in map {
                let Ok(hash) = v.parse::<i64>() else {
                    continue;
                };
                let (acc_id, peer_str) = if let Some((a, p)) = k.split_once(':') {
                    (a.to_string(), p)
                } else {
                    (default_acc.clone(), k.as_str())
                };
                if acc_id.is_empty() {
                    continue;
                }
                let Ok(dialog_id) = peer_str.parse::<i64>() else {
                    continue;
                };
                let Some(pid) = PeerId::from_bot_api_dialog_id(dialog_id) else {
                    continue;
                };
                let Some(bare) = pid.bare_id() else {
                    continue;
                };
                let info = match pid.kind() {
                    grammers_session::types::PeerKind::User => PeerInfo::User {
                        id: bare,
                        auth: Some(PeerAuth::from_hash(hash)),
                        bot: None,
                        is_self: None,
                    },
                    grammers_session::types::PeerKind::Chat => PeerInfo::Chat { id: bare },
                    grammers_session::types::PeerKind::Channel => PeerInfo::Channel {
                        id: bare,
                        auth: Some(PeerAuth::from_hash(hash)),
                        kind: None,
                    },
                };
                per_acc.entry(acc_id).or_default().push(info);
            }
            let mut total = 0usize;
            for (acc_id, peers) in per_acc {
                total += peers.len();
                let _ = config_repo::upsert_mtproto_peers_batch(&db_c, &acc_id, &peers);
            }
            total
        })
        .await
        .unwrap_or(0);
        report.peer_hashes_imported += count;
    }

    // 6. rust_kv/*.json
    let rust_kv_dir = paths.data_dir.join("rust_kv");
    if rust_kv_dir.exists() {
        let db_c = Arc::clone(&db);
        let count = tokio::task::spawn_blocking(move || -> usize {
            let Ok(entries) = fs::read_dir(&rust_kv_dir) else {
                return 0;
            };
            let mut imported = 0usize;
            for entry in entries.flatten() {
                let p = entry.path();
                if p.extension().and_then(|e| e.to_str()) != Some("json") {
                    continue;
                }
                let Some(stem) = p.file_stem().and_then(|s| s.to_str()) else {
                    continue;
                };
                if kv_repo::kv_get(&db_c, stem).ok().flatten().is_some() {
                    continue;
                }
                if let Ok(val) = fs::read_to_string(&p) {
                    if kv_repo::kv_set(&db_c, stem, &val).is_ok() {
                        imported += 1;
                    }
                }
            }
            imported
        })
        .await
        .unwrap_or(0);
        report.kv_entries_imported += count;
    }

    Ok(report)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::AccountInfo;
    use guidegram_core::vault_crypto::aes256_gcm_encrypt_impl;

    fn make_mtcute_v3_session(dc_id: u8, ip: &str, port: i32, self_uid: i64, auth_key: [u8; 256]) -> String {
        let mut dc_buf = vec![2u8, dc_id, 0u8];
        dc_buf.extend(encode_tl_bytes(ip.as_bytes()));
        dc_buf.extend(port.to_le_bytes());

        let mut buf = Vec::new();
        buf.push(3u8); // version 3
        buf.extend((1i32).to_le_bytes()); // flags = hasSelf
        buf.extend(encode_tl_bytes(&dc_buf));
        buf.extend(self_uid.to_le_bytes());
        buf.extend(0xbc79_9737u32.to_le_bytes()); // is_bot = false
        buf.extend(encode_tl_bytes(&auth_key));
        URL_SAFE_NO_PAD.encode(buf)
    }

    #[test]
    fn test_decode_mtcute_v3_and_ipv4_mapped_ipv6() {
        let key = [0xABu8; 256];
        let s = make_mtcute_v3_session(2, "149.154.167.50", 443, 76874126, key);
        let decoded = decode_mtcute_v3_session(&s).expect("decode mtcute v3");
        assert_eq!(decoded.version, 3);
        assert_eq!(decoded.primary_dc.id, 2);
        assert_eq!(decoded.primary_dc.ip_address, "149.154.167.50");
        assert_eq!(decoded.primary_dc.port, 443);
        assert_eq!(decoded.self_user_id, Some(76874126));
        assert!(!decoded.is_bot);
        assert_eq!(decoded.auth_key, key);

        let dc_opts = build_grammers_dc_options(&decoded);
        assert_eq!(dc_opts.len(), 5);
        let dc2 = dc_opts.iter().find(|d| d.id == 2).unwrap();
        assert_eq!(dc2.auth_key, Some(key));
        assert_eq!(
            *dc2.ipv6.ip(),
            Ipv4Addr::new(149, 154, 167, 50).to_ipv6_mapped()
        );
    }

    #[test]
    fn test_enc_gcm_session_decrypt_and_fast_migrate() {
        let dir = std::env::temp_dir().join(format!("guidegram_migrator_test_{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        let paths = DataPaths::from_data_dir(dir.clone());
        fs::create_dir_all(&paths.sessions_dir).unwrap();

        let key_256 = [0x55u8; 256];
        let plain_session = make_mtcute_v3_session(4, "149.154.167.92", 443, 99887766, key_256);

        let machine_key = candidate_machine_keys()[0];
        let nonce = [0x12u8; 12];
        let (ct, tag) = aes256_gcm_encrypt_impl(&machine_key, &nonce, plain_session.as_bytes(), &[]).unwrap();
        let enc_payload = format!(
            "ENC:GCM:{}:{}:{}",
            hex::encode(nonce),
            hex::encode(tag),
            STANDARD.encode(ct)
        );

        fs::write(paths.sessions_dir.join("session_99887766.txt"), &enc_payload).unwrap();

        let mut cfg = AppConfig::default();
        cfg.accounts.push(AccountInfo {
            id: "99887766".to_string(),
            phone: "+989120000000".to_string(),
            first_name: "Ershad".to_string(),
            status: AccountStatus::Connected,
            ..Default::default()
        });
        fs::write(dir.join("config.json"), serde_json::to_string(&cfg).unwrap()).unwrap();

        let db = SqliteDb::open(&paths.db_path).unwrap();
        let report = migrate_fast_sync(&db, &paths).unwrap();
        assert!(!report.skipped);
        assert_eq!(report.accounts_imported, 1);
        assert_eq!(report.sessions_migrated, 1);
        assert_eq!(report.sessions_needs_auth, 0);

        let sess = config_repo::get_mtproto_session(&db, "99887766")
            .unwrap()
            .unwrap();
        assert_eq!(sess.home_dc, 4);
        assert_eq!(sess.self_user_id, Some(99887766));
        let dc4 = sess.dc_options.iter().find(|d| d.id == 4).unwrap();
        assert_eq!(dc4.auth_key, Some(key_256));

        // Second run must be a no-op (< 1ms)
        let report2 = migrate_fast_sync(&db, &paths).unwrap();
        assert!(report2.skipped);

        drop(db);
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn test_unrecoverable_enc_safe_falls_back_to_needs_auth() {
        let dir = std::env::temp_dir().join(format!("guidegram_safe_fallback_{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        let paths = DataPaths::from_data_dir(dir.clone());
        fs::create_dir_all(&paths.sessions_dir).unwrap();

        fs::write(
            paths.sessions_dir.join("session_112233.txt"),
            "ENC:SAFE:bm90LWEtdmFsaWQtZHBhcGktYmxvYg==",
        )
        .unwrap();

        let mut cfg = AppConfig::default();
        cfg.accounts.push(AccountInfo {
            id: "112233".to_string(),
            phone: "+1".to_string(),
            first_name: "Fallback".to_string(),
            status: AccountStatus::Connected,
            ..Default::default()
        });
        fs::write(dir.join("config.json"), serde_json::to_string(&cfg).unwrap()).unwrap();

        let db = SqliteDb::open(&paths.db_path).unwrap();
        let report = migrate_fast_sync(&db, &paths).unwrap();
        assert_eq!(report.sessions_needs_auth, 1);
        let acc = config_repo::get_account(&db, "112233").unwrap().unwrap();
        assert_eq!(acc.status, AccountStatus::NeedsAuth);

        drop(db);
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn test_fast_migrate_14_accounts_batch() {
        let dir = std::env::temp_dir().join(format!("guidegram_migrator_14_{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        let paths = DataPaths::from_data_dir(dir.clone());
        fs::create_dir_all(&paths.sessions_dir).unwrap();

        let machine_key = candidate_machine_keys()[0];
        let mut cfg = AppConfig::default();
        for idx in 0..14 {
            let uid = 76_874_100i64 + idx;
            let acc_id = uid.to_string();
            let auth_key = [(idx as u8).wrapping_add(1); 256];
            let plain_session = make_mtcute_v3_session(2, "149.154.167.50", 443, uid, auth_key);
            let nonce = [(idx as u8).wrapping_add(10); 12];
            let (ct, tag) = aes256_gcm_encrypt_impl(&machine_key, &nonce, plain_session.as_bytes(), &[]).unwrap();
            let enc_payload = format!(
                "ENC:GCM:{}:{}:{}",
                hex::encode(nonce),
                hex::encode(tag),
                STANDARD.encode(ct)
            );
            fs::write(paths.sessions_dir.join(format!("session_{acc_id}.txt")), &enc_payload).unwrap();
            cfg.accounts.push(AccountInfo {
                id: acc_id,
                phone: format!("+9891200000{idx:02}"),
                first_name: format!("User{idx}"),
                status: AccountStatus::Connected,
                ..Default::default()
            });
        }
        fs::write(dir.join("config.json"), serde_json::to_string(&cfg).unwrap()).unwrap();

        let db = SqliteDb::open(&paths.db_path).unwrap();
        let report = migrate_fast_sync(&db, &paths).unwrap();
        assert_eq!(report.accounts_imported, 14);
        assert_eq!(report.sessions_migrated, 14);
        assert_eq!(report.sessions_needs_auth, 0);

        for idx in 0..14 {
            let uid = 76_874_100i64 + idx;
            let acc_id = uid.to_string();
            let sess = config_repo::get_mtproto_session(&db, &acc_id).unwrap().unwrap();
            assert_eq!(sess.home_dc, 2);
            assert_eq!(sess.self_user_id, Some(uid));
            let peer = config_repo::get_mtproto_peer(&db, &acc_id, PeerId::user_unchecked(uid))
                .unwrap()
                .unwrap();
            match peer {
                PeerInfo::User { id, is_self, .. } => {
                    assert_eq!(id, uid);
                    assert_eq!(is_self, Some(true));
                }
                other => panic!("Unexpected peer variant: {other:?}"),
            }
        }

        drop(db);
        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn test_encode_mtcute_v3_session_from_stored_roundtrip() {
        let user_key = [0x3Cu8; 256];
        let mut user_dcs = config_repo::default_dc_options();
        if let Some(dc2) = user_dcs.iter_mut().find(|d| d.id == 2) {
            dc2.auth_key = Some(user_key);
        }
        let user_sess = StoredMtprotoSession {
            account_id: "76874126".to_string(),
            home_dc: 2,
            dc_options: user_dcs,
            updates_state: UpdatesState::default(),
            self_user_id: Some(76874126),
            is_bot: false,
        };
        let encoded = encode_mtcute_v3_session_from_stored(&user_sess).expect("encode user v3");
        let decoded = decode_mtcute_v3_session(&encoded).expect("decode user v3");
        assert_eq!(decoded.version, 3);
        assert_eq!(decoded.primary_dc.id, 2);
        assert_eq!(decoded.media_dc.id, 2);
        assert!(decoded.media_dc.media_only);
        assert_eq!(decoded.self_user_id, Some(76874126));
        assert!(!decoded.is_bot);
        assert_eq!(decoded.auth_key, user_key);

        let bot_key = [0x9Au8; 256];
        let mut bot_dcs = config_repo::default_dc_options();
        if let Some(dc4) = bot_dcs.iter_mut().find(|d| d.id == 4) {
            dc4.auth_key = Some(bot_key);
        }
        let bot_sess = StoredMtprotoSession {
            account_id: "9001".to_string(),
            home_dc: 4,
            dc_options: bot_dcs,
            updates_state: UpdatesState::default(),
            self_user_id: Some(9001),
            is_bot: true,
        };
        let bot_encoded = encode_mtcute_v3_session_from_stored(&bot_sess).expect("encode bot v3");
        let bot_decoded = decode_mtcute_v3_session(&bot_encoded).expect("decode bot v3");
        assert_eq!(bot_decoded.primary_dc.id, 4);
        assert_eq!(bot_decoded.self_user_id, Some(9001));
        assert!(bot_decoded.is_bot);
        assert_eq!(bot_decoded.auth_key, bot_key);
    }
}
