use base64::engine::general_purpose::{STANDARD, URL_SAFE_NO_PAD};
use base64::Engine as _;
use flate2::write::GzEncoder;
use flate2::Compression;
use guidegram_core::vault_crypto::{aes256_gcm_encrypt_impl, sha256_impl};
use guidegram_core::warp_crypto::{x25519_keypair_impl, x25519_shared_secret_impl};
use guidegram_tauri_lib::app_state::AppRuntime;
use guidegram_tauri_lib::ipc::is_channel_supported;
use guidegram_tauri_lib::mcp::{McpEventBus, McpServer};
use guidegram_tauri_lib::media::protocol::{
    handle_guidegram_media_request, media_stream_telemetry_json,
};
use guidegram_tauri_lib::media::stickers::{
    detect_sticker_media_from_buffer, process_downloaded_sticker, validate_cached_sticker_file,
    StickerKind,
};
use guidegram_tauri_lib::models::{
    AccountInfo, AccountStatus, AppConfig, BootstrapPayload, ContactChangeEvent, DialogItem,
    McpServerConfig, MessageItem,
};
use guidegram_tauri_lib::mtproto::client_pool::MtprotoPool;
use guidegram_tauri_lib::mtproto::raw_rpc::{get_all_mtproto_methods, lookup_function_meta};
use guidegram_tauri_lib::mtproto::raw_rpc_norm::{
    normalize_rpc_params_sync, normalize_rpc_response,
};
use guidegram_tauri_lib::net::proxy::ProxyManager;
use guidegram_tauri_lib::net::warp::{WarpManager, WireGuardCrypto};
use guidegram_tauri_lib::security::account_export::AccountExportService;
use guidegram_tauri_lib::security::ipc_guard::IpcSecurityFilter;
use guidegram_tauri_lib::security::passcode::{
    pbkdf2_sha512_impl, PasscodeConfig, PasscodeGuard, MAX_FAILED_ATTEMPTS,
};
use guidegram_tauri_lib::security::privacy::PrivacyProtectionGuard;
use guidegram_tauri_lib::security::safe_fs::StorageGuardrails;
use guidegram_tauri_lib::security::secret_chat::SecretChatCrypto;
use guidegram_tauri_lib::services::updater::{GitHubAsset, GitHubRelease, UpdateManager};
use guidegram_tauri_lib::storage::activity_repo::{
    self, is_clock_name_change, ClockExclusionTracker,
};
use guidegram_tauri_lib::storage::{
    audit_repo, backup, config_repo, db::SqliteDb, dialogs_repo, kv_repo, locator::DataPaths,
    migrator, schema,
};
use serde_json::{json, Value};
use std::collections::HashMap;
use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::Arc;
use std::time::Instant;
use tauri::http::{header, Request, StatusCode};

static TEST_SEQ: AtomicU64 = AtomicU64::new(1);

struct TempDir {
    path: PathBuf,
}

impl TempDir {
    fn new(prefix: &str) -> Self {
        let seq = TEST_SEQ.fetch_add(1, Ordering::Relaxed);
        let path = std::env::temp_dir().join(format!(
            "guidegram_parity_{prefix}_{}_{}",
            std::process::id(),
            seq
        ));
        let _ = fs::remove_dir_all(&path);
        fs::create_dir_all(&path).expect("create temp test dir");
        Self { path }
    }

    fn path(&self) -> &Path {
        &self.path
    }
}

impl Drop for TempDir {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.path);
    }
}

fn isolated_data_paths(root: &Path) -> DataPaths {
    let mut paths = DataPaths::from_data_dir(root.join("data"));
    paths.safe_backup_dir = root.join("safe_backup");
    paths.locator_file = root.join("portable_locator.json");
    paths.ensure_dirs().expect("ensure data dirs");
    fs::create_dir_all(&paths.sessions_dir).expect("create sessions dir");
    fs::create_dir_all(&paths.audit_logs_dir).expect("create audit_logs dir");
    fs::create_dir_all(paths.data_dir.join("cache")).expect("create cache dir");
    paths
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
        out.resize(out.len() + (4 - padding), 0);
    }
    out
}

fn make_mtcute_v3_session(
    dc_id: u8,
    ip: &str,
    port: i32,
    self_uid: i64,
    auth_key: [u8; 256],
) -> String {
    let mut dc_buf = vec![2u8, dc_id, 0u8];
    dc_buf.extend(encode_tl_bytes(ip.as_bytes()));
    dc_buf.extend(port.to_le_bytes());

    let mut buf = Vec::new();
    buf.push(3u8);
    buf.extend((1i32).to_le_bytes()); // flags = hasSelf
    buf.extend(encode_tl_bytes(&dc_buf));
    buf.extend(self_uid.to_le_bytes());
    buf.extend(0xbc79_9737u32.to_le_bytes()); // boolFalse -> is_bot = false
    buf.extend(encode_tl_bytes(&auth_key));
    URL_SAFE_NO_PAD.encode(buf)
}

fn machine_key_for_enc_gcm() -> [u8; 32] {
    let platform = if cfg!(target_os = "windows") {
        "win32"
    } else if cfg!(target_os = "macos") {
        "darwin"
    } else {
        "linux"
    };
    let hostname = std::env::var("COMPUTERNAME")
        .or_else(|_| std::env::var("HOSTNAME"))
        .unwrap_or_default();
    let username = std::env::var("USERNAME")
        .or_else(|_| std::env::var("USER"))
        .unwrap_or_default();
    let seed = format!("{hostname}:{platform}:{username}:guidegram-secure-salt");
    sha256_impl(seed.as_bytes())
}

fn encrypt_session_gcm(plain_session: &str, nonce: [u8; 12]) -> String {
    let key = machine_key_for_enc_gcm();
    let (ct, tag) =
        aes256_gcm_encrypt_impl(&key, &nonce, plain_session.as_bytes(), &[]).expect("aes-gcm");
    format!(
        "ENC:GCM:{}:{}:{}",
        hex::encode(nonce),
        hex::encode(tag),
        STANDARD.encode(ct)
    )
}

fn gzip_bytes(input: &[u8]) -> Vec<u8> {
    let mut enc = GzEncoder::new(Vec::new(), Compression::default());
    enc.write_all(input).expect("gzip write");
    enc.finish().expect("gzip finish")
}

fn assemble_bootstrap_payload(runtime: &AppRuntime) -> BootstrapPayload {
    let config = config_repo::get_config(&runtime.db).unwrap_or_default();
    let accounts = if !config.accounts.is_empty() {
        config.accounts.clone()
    } else {
        config_repo::list_accounts(&runtime.db).unwrap_or_default()
    };
    let active_account_id = accounts
        .iter()
        .find(|a| a.status == AccountStatus::Connected)
        .or_else(|| accounts.first())
        .map(|a| a.id.clone());
    let cached_dialogs = match active_account_id.as_deref() {
        Some(acc_id) => {
            dialogs_repo::get_cached_dialogs(&runtime.db, acc_id, Some(200)).unwrap_or_default()
        }
        None => Vec::new(),
    };
    let passcode_status = runtime
        .passcode_guard
        .lock()
        .map(|g| g.get_status())
        .unwrap_or_default();

    BootstrapPayload {
        accounts,
        config,
        active_account_id,
        cached_dialogs,
        passcode_status,
    }
}

#[test]
fn test_r1_sqlite_wal_app_runtime_kv_backup_and_bootstrap_parity() {
    let tmp = TempDir::new("r1_wal");
    let paths = isolated_data_paths(tmp.path());

    let db = Arc::new(SqliteDb::open(&paths.db_path).expect("open sqlite db"));
    let (jm, sync_mode, busy_ms, cache_sz, fk, uv): (String, i64, i64, i64, i64, i32) = db
        .with_reader(|conn| {
            Ok((
                conn.query_row("PRAGMA journal_mode;", [], |r| r.get(0))
                    .map_err(|e| e.to_string())?,
                conn.query_row("PRAGMA synchronous;", [], |r| r.get(0))
                    .map_err(|e| e.to_string())?,
                conn.query_row("PRAGMA busy_timeout;", [], |r| r.get(0))
                    .map_err(|e| e.to_string())?,
                conn.query_row("PRAGMA cache_size;", [], |r| r.get(0))
                    .map_err(|e| e.to_string())?,
                conn.query_row("PRAGMA foreign_keys;", [], |r| r.get(0))
                    .map_err(|e| e.to_string())?,
                conn.query_row("PRAGMA user_version;", [], |r| r.get(0))
                    .map_err(|e| e.to_string())?,
            ))
        })
        .expect("read pragmas");

    assert_eq!(jm.to_ascii_lowercase(), "wal");
    assert_eq!(sync_mode, 1); // NORMAL
    assert_eq!(busy_ms, 5000);
    assert_eq!(cache_sz, -64000);
    assert_eq!(fk, 1);
    assert_eq!(uv, schema::CURRENT_SCHEMA_VERSION);

    let rt = AppRuntime::new(Arc::clone(&db), paths.clone());
    assert!(!rt.is_quitting.load(Ordering::Relaxed));
    assert!(!rt.power_suspended.load(Ordering::Relaxed));

    // KV CRUD + traversal rejection
    assert!(kv_repo::kv_get(&rt.db, "theme_override").unwrap().is_none());
    kv_repo::kv_set(&rt.db, "theme_override", r#"{"mode":"midnight"}"#).unwrap();
    kv_repo::kv_set(&rt.db, "last_chat", r#""1001""#).unwrap();
    assert_eq!(
        kv_repo::kv_get(&rt.db, "theme_override")
            .unwrap()
            .as_deref(),
        Some(r#"{"mode":"midnight"}"#)
    );
    assert_eq!(kv_repo::kv_count(&rt.db).unwrap(), 2);
    assert_eq!(
        kv_repo::kv_list(&rt.db).unwrap(),
        vec!["last_chat".to_string(), "theme_override".to_string()]
    );
    assert!(kv_repo::kv_delete(&rt.db, "last_chat").unwrap());
    assert!(!kv_repo::kv_delete(&rt.db, "last_chat").unwrap());
    assert!(kv_repo::kv_get(&rt.db, "../escape").is_err());

    // Backup snapshot + restore_database_if_missing
    backup::backup_database_snapshot(&rt.db, &paths.safe_backup_dir).expect("snapshot backup");
    assert!(!backup::restore_database_if_missing(
        &paths.db_path,
        &paths.safe_backup_dir
    ));

    let restored_path = tmp.path().join("restored").join("guidegram.db");
    assert!(backup::restore_database_if_missing(
        &restored_path,
        &paths.safe_backup_dir
    ));
    let restored_db = SqliteDb::open(&restored_path).expect("open restored db");
    assert_eq!(
        kv_repo::kv_get(&restored_db, "theme_override")
            .unwrap()
            .as_deref(),
        Some(r#"{"mode":"midnight"}"#)
    );

    // Bootstrap payload parity
    config_repo::upsert_account(
        &rt.db,
        &AccountInfo {
            id: "76874126".to_string(),
            phone: "+989120000000".to_string(),
            first_name: "Ershad".to_string(),
            status: AccountStatus::Connected,
            ..Default::default()
        },
    )
    .unwrap();
    dialogs_repo::upsert_dialogs(
        &rt.db,
        "76874126",
        &[DialogItem {
            id: "2020".to_string(),
            account_id: "76874126".to_string(),
            title: "Guidegram Dev".to_string(),
            unread_count: 3,
            is_group: true,
            last_message_date: Some(1_760_000_000),
            ..Default::default()
        }],
    )
    .unwrap();

    let bootstrap = assemble_bootstrap_payload(&rt);
    assert_eq!(bootstrap.accounts.len(), 1);
    assert_eq!(bootstrap.active_account_id.as_deref(), Some("76874126"));
    assert_eq!(bootstrap.cached_dialogs.len(), 1);
    assert_eq!(bootstrap.cached_dialogs[0].title, "Guidegram Dev");
    assert!(!bootstrap.passcode_status.is_passcode_set);
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
async fn test_r2_legacy_mtcute_session_dialogs_and_audit_migration() {
    let tmp = TempDir::new("r2_migrator");
    let paths = isolated_data_paths(tmp.path());

    let auth_key = [0x4Du8; 256];
    let plain_session = make_mtcute_v3_session(4, "149.154.167.92", 443, 76874126, auth_key);
    let enc_session = encrypt_session_gcm(&plain_session, [0x21u8; 12]);
    fs::write(
        paths.sessions_dir.join("session_76874126.txt"),
        &enc_session,
    )
    .unwrap();

    let mut legacy_cfg = AppConfig::default();
    legacy_cfg.accounts.push(AccountInfo {
        id: "76874126".to_string(),
        phone: "+989121234567".to_string(),
        first_name: "LegacyUser".to_string(),
        username: Some("legacy_user".to_string()),
        status: AccountStatus::Connected,
        ..Default::default()
    });
    fs::write(
        paths.data_dir.join("config.json"),
        serde_json::to_string(&legacy_cfg).unwrap(),
    )
    .unwrap();

    let dialogs_json = vec![
        DialogItem {
            id: "10001".to_string(),
            account_id: "76874126".to_string(),
            title: "Alice Parity".to_string(),
            unread_count: 2,
            is_user: true,
            last_message_date: Some(1_760_000_100),
            ..Default::default()
        },
        DialogItem {
            id: "-1001999888777".to_string(),
            account_id: "76874126".to_string(),
            title: "Rust Channel".to_string(),
            is_channel: true,
            last_message_date: Some(1_760_000_050),
            ..Default::default()
        },
    ];
    fs::write(
        paths.data_dir.join("cache").join("dialogs_76874126.json"),
        serde_json::to_string(&dialogs_json).unwrap(),
    )
    .unwrap();

    let audit_payload = json!({
        "chats": {
            "10001": {
                "555": MessageItem {
                    id: 555,
                    chat_id: "10001".to_string(),
                    account_id: "76874126".to_string(),
                    text: "recovered deleted secret".to_string(),
                    date: 1_760_000_010,
                    is_deleted_locally: Some(true),
                    deleted_at: Some(1_760_000_020),
                    ..Default::default()
                }
            }
        }
    });
    fs::write(
        paths.audit_logs_dir.join("audit_76874126.json"),
        serde_json::to_string(&audit_payload).unwrap(),
    )
    .unwrap();

    let db = Arc::new(SqliteDb::open(&paths.db_path).expect("open db"));
    let fast_report = migrator::migrate_fast_sync(&db, &paths).expect("fast sync");
    assert!(!fast_report.skipped);
    assert_eq!(fast_report.accounts_imported, 1);
    assert_eq!(fast_report.sessions_migrated, 1);
    assert_eq!(fast_report.sessions_needs_auth, 0);

    // Second fast sync skips cleanly
    let fast_report_2 = migrator::migrate_fast_sync(&db, &paths).expect("fast sync 2");
    assert!(fast_report_2.skipped);

    let bg_report = migrator::migrate_background_async(Arc::clone(&db), paths.clone())
        .await
        .expect("bg migrate");
    assert_eq!(bg_report.dialogs_imported, 2);
    assert_eq!(bg_report.audit_messages_imported, 1);

    let acc = config_repo::get_account(&db, "76874126")
        .unwrap()
        .expect("migrated account");
    assert_eq!(acc.first_name, "LegacyUser");
    assert_eq!(acc.status, AccountStatus::Connected);

    let sess = config_repo::get_mtproto_session(&db, "76874126")
        .unwrap()
        .expect("migrated mtproto session");
    assert_eq!(sess.home_dc, 4);
    assert_eq!(sess.self_user_id, Some(76874126));
    assert_eq!(sess.dc_options.len(), 5);
    for dc_id in 1..=5 {
        assert!(
            sess.dc_options.iter().any(|d| d.id == dc_id),
            "missing DC{dc_id}"
        );
    }
    let dc4 = sess.dc_options.iter().find(|d| d.id == 4).unwrap();
    assert_eq!(dc4.auth_key, Some(auth_key));

    let cached = dialogs_repo::get_cached_dialogs(&db, "76874126", Some(50)).unwrap();
    assert_eq!(cached.len(), 2);

    let audit_stats = audit_repo::get_audit_stats(&db, "76874126", None).unwrap();
    assert_eq!(audit_stats.total_deleted, 1);
    assert_eq!(audit_stats.total_chats, 1);
    let audit_msgs = audit_repo::get_audit_log(&db, "76874126", "10001").unwrap();
    assert_eq!(audit_msgs.len(), 1);
    assert_eq!(audit_msgs[0].text, "recovered deleted secret");
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
async fn test_ipc_router_parity_m1_through_m30_and_runtime_subsystems() {
    let supported_channels = [
        // Core / Window / System / MCP / Passcode / Privacy / Proxy
        "window:minimize",
        "window:maximize",
        "app:get-version",
        "web:get-link-preview",
        "mcp:get-status",
        "mcp:get-config",
        "mcp:update-config",
        "mcp:get-config-snippets",
        "passcode:get-status",
        "passcode:set",
        "passcode:remove",
        "passcode:unlock",
        "passcode:lock",
        "passcode:set-autolock-minutes",
        "privacy:set-content-protection",
        "privacy:get-content-protection-status",
        "proxy:parse-url",
        "proxy:toggle-warp",
        "proxy:get-warp-status",
        "proxy:harvest-now",
        "system:check-for-updates",
        "system:get-sqlite-status",
        "system:get-integrity-report",
        "system:get-power-lifecycle-telemetry",
        // M1-M30 Telegram / Crypto / Media / Audit / Activity / Raw RPC
        "telegram:get-config",
        "telegram:update-config",
        "telegram:get-accounts",
        "telegram:prepare-account-export",
        "telegram:decrypt-account-export",
        "telegram:resolve-doh",
        "telegram:get-cache-stats",
        "telegram:get-dialogs",
        "telegram:get-cached-dialogs",
        "telegram:get-messages",
        "telegram:send-message",
        "telegram:edit-message",
        "telegram:forward-messages",
        "telegram:mark-as-read",
        "telegram:send-reaction",
        "telegram:create-poll",
        "telegram:generate-secret-chat-dh",
        "telegram:compute-secret-chat-auth",
        "telegram:get-offline-stats",
        "telegram:get-forum-topics",
        "telegram:get-user-activity",
        "telegram:get-contact-changes",
        "telegram:get-online-timeline",
        "telegram:send-media",
        "telegram:download-media",
        "telegram:get-installed-stickers",
        "telegram:get-sticker-data",
        "telegram:get-cloud-folders",
        "telegram:get-all-stories",
        "telegram:get-business-profile",
        "telegram:get-star-gifts",
        "telegram:get-stars-status",
        "telegram:get-shield-audit-stats",
        "telegram:get-shield-vault-summary",
        "telegram:invoke-mtproto-rpc",
        "telegram:get-all-mtproto-methods",
        "telegram:messages:get-history-raw",
        "telegram:account:get-privacy-raw",
        "messages.getHistory",
        "account.getPrivacy",
    ];

    for ch in supported_channels {
        assert!(
            is_channel_supported(ch),
            "Expected IPC channel '{ch}' to be supported"
        );
    }
    assert!(!is_channel_supported("telegram:does-not-exist-parity"));
    assert!(!is_channel_supported("nonexistent:bogus"));

    // Exercise AppRuntime non-AppHandle subsystems directly
    let tmp = TempDir::new("ipc_subsystems");
    let paths = isolated_data_paths(tmp.path());
    let db = Arc::new(SqliteDb::open(&paths.db_path).unwrap());
    let rt = AppRuntime::new(Arc::clone(&db), paths.clone());

    let mut pg = PrivacyProtectionGuard::new();
    assert!(pg.set_protection("secret_chat", true, None).unwrap());
    assert!(pg.get_status().is_protected);
    assert!(!pg.set_protection("secret_chat", false, None).unwrap());

    rt.push_log("Token leak check botToken=123456789:AABBCCDDEEFFGGHHIIJJKKLLMMNNOOPPQQ");
    let logs = rt.renderer_logs.lock().unwrap();
    assert_eq!(logs.len(), 1);
    assert!(!logs[0].contains("AABBCCDDEEFFGGHHIIJJKKLLMMNNOOPPQQ"));
    drop(logs);

    let eph = paths.temp_dir.join("ephemeral_msg.ogg");
    fs::write(&eph, b"secret-audio-data").unwrap();
    rt.register_ephemeral_media("eph_1".to_string(), eph.clone(), 60, true);
    assert!(rt.purge_ephemeral_media("eph_1"));
    assert!(!eph.exists());
}

#[test]
fn test_security_and_crypto_parity_m3_m14_m18() {
    let tmp = TempDir::new("security_crypto");
    let paths = isolated_data_paths(tmp.path());

    // 1. StorageGuardrails path traversal block
    let guardrails = StorageGuardrails::from_data_paths(&paths);
    assert!(guardrails.is_path_within_authorized_bounds(paths.media_cache_dir.join("ok.webp")));
    assert!(!guardrails.is_path_within_authorized_bounds(paths.media_cache_dir.join("../secret.txt")));
    assert!(
        !guardrails.is_path_within_authorized_bounds(PathBuf::from(format!(
            "{}/bad%00.png",
            paths.media_cache_dir.display()
        )))
    );
    assert_eq!(
        StorageGuardrails::sanitize_filename("../../evil<file>?.txt", "fallback.bin"),
        "evil_file__.txt"
    );

    // 2. PasscodeGuard set/verify/lock/rate-limit
    let mut passcode = PasscodeGuard::new(Some(&paths.data_dir));
    assert!(!passcode.is_passcode_set());
    assert!(passcode.set_passcode("654321", None).success);
    assert!(passcode.verify_passcode("654321"));
    passcode.lock();
    assert!(passcode.is_locked());

    let mut now = 10_000_000u64;
    for attempt in 1..MAX_FAILED_ATTEMPTS {
        let res = passcode.unlock_at("000000", now);
        assert!(!res.success);
        assert_eq!(res.remaining_attempts, Some(MAX_FAILED_ATTEMPTS - attempt));
    }
    let locked_res = passcode.unlock_at("000000", now);
    assert!(!locked_res.success);
    assert_eq!(locked_res.remaining_attempts, Some(0));
    assert_eq!(locked_res.locked_until, Some(now + 30_000));
    assert!(!passcode.unlock_at("654321", now + 5_000).success);
    now += 31_000;
    assert!(passcode.unlock_at("654321", now).success);
    assert!(!passcode.is_locked());
    assert!(passcode.disable_passcode("654321").success);

    // 3. AccountExportService GG1 encrypt/decrypt
    let accounts = vec![AccountInfo {
        id: "76874126".to_string(),
        phone: "+989120000000".to_string(),
        first_name: "Ershad".to_string(),
        username: Some("ershad".to_string()),
        ..Default::default()
    }];
    let mut sessions = HashMap::new();
    sessions.insert(
        "76874126".to_string(),
        "3/mtcute-parity-session-payload".to_string(),
    );
    let mut export_svc = AccountExportService::new();
    let prepared = export_svc
        .prepare_export_from_accounts(&accounts, None, &sessions)
        .expect("prepare GG1 export");
    assert!(prepared.chunks.iter().all(|c| c.starts_with("GG1:")));
    let mut shuffled = prepared.chunks.clone();
    shuffled.reverse();
    let recovered =
        AccountExportService::decrypt_export_package(&shuffled, &prepared.pin).expect("decrypt GG1");
    assert_eq!(recovered.len(), 1);
    assert_eq!(recovered[0].id, "76874126");
    assert_eq!(recovered[0].session_string, "3/mtcute-parity-session-payload");
    assert!(AccountExportService::decrypt_export_package(&prepared.chunks, "999999").is_err());

    // 4. SecretChatCrypto DH Group 14 + fingerprint
    let prime = SecretChatCrypto::get_standard_group14_prime();
    assert_eq!(prime.len(), 256);
    assert!(SecretChatCrypto::validate_dh_params(&prime, 3).is_ok());
    assert!(SecretChatCrypto::validate_public_key(&[1u8], &prime).is_err());
    let kp_a = SecretChatCrypto::generate_dh_keypair(&prime, 3).expect("kp_a");
    let kp_b = SecretChatCrypto::generate_dh_keypair(&prime, 3).expect("kp_b");
    let shared_a =
        SecretChatCrypto::compute_shared_key(&kp_a.private_key, &kp_b.public_key, &prime)
            .expect("shared_a");
    let shared_b =
        SecretChatCrypto::compute_shared_key(&kp_b.private_key, &kp_a.public_key, &prime)
            .expect("shared_b");
    assert_eq!(shared_a, shared_b);
    let details =
        SecretChatCrypto::compute_auth_key_and_fingerprint(&shared_a).expect("fingerprint");
    assert_eq!(details.fingerprint_hex.len(), 16);
    assert_eq!(details.visual_fingerprint.emojis.len(), 4);
    assert_eq!(details.visual_fingerprint.identicon_matrix.len(), 8);

    // 5. IpcSecurityFilter secret redaction & rate limiting
    let ipc_filter = IpcSecurityFilter::new();
    let dirty = json!({
        "chatId": "42",
        "botToken": "123456789:AABBCCDDEEFFGGHHIIJJKKLLMMNNOOPPQQ",
        "__proto__": { "admin": true },
        "msg": "Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U"
    });
    let clean = ipc_filter.redact_value(&dirty, false);
    assert!(clean.get("botToken").is_none());
    assert!(clean.get("__proto__").is_none());
    assert!(clean["msg"].as_str().unwrap().contains("[REDACTED_JWT]"));

    for _ in 0..5 {
        assert!(ipc_filter
            .check_rate_limit("telegram:send-code", Some("acc_rl"))
            .is_ok());
    }
    assert!(ipc_filter
        .check_rate_limit("telegram:send-code", Some("acc_rl"))
        .is_err());
}

#[test]
fn test_media_protocol_and_sticker_magic_byte_recovery_m20_m30() {
    let tmp = TempDir::new("media_stickers");
    let paths = isolated_data_paths(tmp.path());
    let guardrails = StorageGuardrails::from_data_paths(&paths);

    // Sticker magic-byte detection (.tgs / .webp / .mp4)
    let valid_tgs = gzip_bytes(br#"{"v":"5.8.0","layers":[{"ty":0,"nm":"layer0"}]}"#);
    let mut valid_webp = b"RIFF\x24\x00\x00\x00WEBP".to_vec();
    valid_webp.extend_from_slice(&[0xAA; 16]);
    let mut valid_mp4 = b"\x00\x00\x00\x18ftypisom".to_vec();
    valid_mp4.extend_from_slice(&[0xBB; 16]);

    assert_eq!(
        detect_sticker_media_from_buffer(&valid_tgs)
            .unwrap()
            .kind(),
        StickerKind::Lottie
    );
    assert_eq!(
        detect_sticker_media_from_buffer(&valid_webp)
            .unwrap()
            .ext(),
        ".webp"
    );
    assert_eq!(
        detect_sticker_media_from_buffer(&valid_mp4)
            .unwrap()
            .ext(),
        ".mp4"
    );

    let tgs_path = paths.media_cache_dir.join("st_1.tgs");
    let webp_path = paths.media_cache_dir.join("st_2.webp");
    let mp4_path = paths.media_cache_dir.join("st_3.mp4");
    fs::write(&tgs_path, &valid_tgs).unwrap();
    fs::write(&webp_path, &valid_webp).unwrap();
    fs::write(&mp4_path, &valid_mp4).unwrap();
    assert!(validate_cached_sticker_file(&tgs_path, ".tgs").is_valid());
    assert!(validate_cached_sticker_file(&webp_path, ".webp").is_valid());
    assert!(validate_cached_sticker_file(&mp4_path, ".mp4").is_valid());

    // Poisoned .webp unlinked automatically
    let poisoned_webp = paths.media_cache_dir.join("poisoned.webp");
    fs::write(&poisoned_webp, b"<html>404 Not Found</html>").unwrap();
    assert!(!validate_cached_sticker_file(&poisoned_webp, ".webp").is_valid());
    assert!(!poisoned_webp.exists());

    // process_downloaded_sticker converts .tgs .bin -> .json
    let raw_tgs_bin = paths.media_cache_dir.join("sticker_500.bin");
    fs::write(&raw_tgs_bin, &valid_tgs).unwrap();
    let processed = process_downloaded_sticker(&paths.media_cache_dir, "500", &raw_tgs_bin)
        .expect("process tgs");
    assert_eq!(processed.format, "lottie");
    assert!(paths.media_cache_dir.join("sticker_500.json").exists());
    assert!(!raw_tgs_bin.exists());

    // Media protocol Range 206 Partial Content + 403 traversal block
    let sample_mp4 = paths.media_cache_dir.join("clip.mp4");
    fs::write(&sample_mp4, b"0123456789ABCDEF").unwrap();
    let norm_slash = sample_mp4.to_string_lossy().replace('\\', "/");
    let uri = format!("guidegram-media://local/{}", norm_slash.trim_start_matches('/'));
    let req_range = Request::builder()
        .uri(uri)
        .header(header::RANGE, "bytes=4-9")
        .body(Vec::new())
        .unwrap();
    let resp_range = handle_guidegram_media_request(&req_range, &guardrails);
    assert_eq!(resp_range.status(), StatusCode::PARTIAL_CONTENT);
    assert_eq!(resp_range.body(), b"456789");
    assert_eq!(
        resp_range.headers().get(header::CONTENT_RANGE).unwrap(),
        "bytes 4-9/16"
    );
    assert_eq!(
        resp_range.headers().get(header::CONTENT_TYPE).unwrap(),
        "video/mp4"
    );

    let traversal_uri = format!(
        "guidegram-media://local/{}/../../outside.mp4",
        paths
            .media_cache_dir
            .to_string_lossy()
            .replace('\\', "/")
            .trim_start_matches('/')
    );
    let req_trav = Request::builder()
        .uri(traversal_uri)
        .body(Vec::new())
        .unwrap();
    let resp_trav = handle_guidegram_media_request(&req_trav, &guardrails);
    assert_eq!(resp_trav.status(), StatusCode::FORBIDDEN);
}

#[test]
fn test_warp_updater_unread_clock_exclusion_and_raw_rpc_layer233() {
    let tmp = TempDir::new("m15_m19_m21_m28");
    let paths = isolated_data_paths(tmp.path());
    let db = SqliteDb::open(&paths.db_path).expect("open db");

    // 1. WARP & warp_crypto roundtrip
    let warp_mgr = WarpManager::new();
    let warp_status = warp_mgr.get_warp_status("global");
    assert!(!warp_status.enabled);
    assert!(!warp_status.connected);

    let (a_priv, a_pub) = x25519_keypair_impl().expect("x25519 a");
    let (b_priv, b_pub) = x25519_keypair_impl().expect("x25519 b");
    assert_eq!(
        x25519_shared_secret_impl(&a_priv, &b_pub).unwrap(),
        x25519_shared_secret_impl(&b_priv, &a_pub).unwrap()
    );

    let wg_key = [0x33u8; 32];
    let transport_pkt = WireGuardCrypto::create_transport_data_packet(
        &wg_key,
        7,
        42,
        b"guidegram-warp-payload",
        [1, 2, 3],
    )
    .expect("seal transport pkt");
    let (counter, plain) =
        WireGuardCrypto::decrypt_transport_data_packet(&wg_key, &transport_pkt)
            .expect("open transport pkt");
    assert_eq!(counter, 7);
    assert_eq!(plain, b"guidegram-warp-payload");

    let init = WireGuardCrypto::create_handshake_initiation(
        &a_priv,
        &a_pub,
        &b_pub,
        [0, 1, 2],
        Some(12345),
    )
    .expect("handshake initiation");
    assert_eq!(init.packet.len(), 148);
    assert_eq!(init.packet[0], 0x01);

    // 2. UpdateManager semver & prerelease filtering (v3.0.0-rc.4 vs v3.0.1)
    let releases = vec![
        GitHubRelease {
            tag_name: "v3.1.0-rc.1".to_string(),
            draft: false,
            prerelease: true,
            body: Some("RC prerelease".to_string()),
            published_at: None,
            assets: vec![GitHubAsset {
                name: "Guidegram.zip".to_string(),
                browser_download_url: "https://example.com/Guidegram-rc.zip".to_string(),
            }],
        },
        GitHubRelease {
            tag_name: "v3.0.1".to_string(),
            draft: false,
            prerelease: false,
            body: Some("Stable bugfix release".to_string()),
            published_at: Some("2026-12-27T00:00:00Z".to_string()),
            assets: vec![GitHubAsset {
                name: "Guidegram.zip".to_string(),
                browser_download_url: "https://example.com/Guidegram-3.0.1.zip".to_string(),
            }],
        },
    ];
    let best_stable = UpdateManager::select_best_stable_release(&releases).expect("best stable");
    assert_eq!(best_stable.tag_name, "v3.0.1");
    let updater = UpdateManager::new("3.0.0-rc.4");
    assert!(updater.evaluate_release(&releases[0]).is_none());
    let upd_info = updater.evaluate_release(best_stable).expect("eval v3.0.1");
    assert!(upd_info.has_update);
    assert_eq!(upd_info.latest_version, "3.0.1");
    assert_eq!(UpdateManager::compare_semver("3.0.1", "3.0.0"), 1);

    // 3. Unread Sync parity
    config_repo::upsert_account(
        &db,
        &AccountInfo {
            id: "1".to_string(),
            first_name: "UnreadTester".to_string(),
            ..Default::default()
        },
    )
    .unwrap();
    dialogs_repo::upsert_dialogs(
        &db,
        "1",
        &[DialogItem {
            id: "900".to_string(),
            account_id: "1".to_string(),
            title: "Inbox Chat".to_string(),
            unread_count: 5,
            is_user: true,
            ..Default::default()
        }],
    )
    .unwrap();
    dialogs_repo::update_dialog_unread(&db, "1", "900", 0, Some(888)).unwrap();
    let d900 = dialogs_repo::get_dialog(&db, "1", "900").unwrap().unwrap();
    assert_eq!(d900.unread_count, 0);
    assert_eq!(d900.read_inbox_max_id, Some(888));

    // 4. ClockExclusionTracker
    assert!(is_clock_name_change("Ershad 03:52", "Ershad 03:53"));
    assert!(is_clock_name_change("سارا ۱۲:۳۴", "سارا ۱۲:۳۵"));
    assert!(!is_clock_name_change("Ershad", "Dr. Ershad"));

    let tracker = ClockExclusionTracker::new();
    for i in 0..5 {
        let old_n = format!("ClockBot 10:0{i}");
        let new_n = format!("ClockBot 10:0{}", i + 1);
        activity_repo::record_contact_change(
            &db,
            "1",
            &ContactChangeEvent {
                id: format!("clk_{i}"),
                account_id: "1".to_string(),
                user_id: "444".to_string(),
                timestamp: 2000 + i * 60,
                change_type: "name_change".to_string(),
                title: "Name Changed".to_string(),
                old_value: Some(old_n.clone()),
                new_value: Some(new_n.clone()),
                ..Default::default()
            },
        )
        .unwrap();
        let excluded = tracker
            .record_and_check(&db, "1", "444", &old_n, &new_n)
            .unwrap();
        assert_eq!(excluded, i == 4);
    }
    assert!(
        activity_repo::get_contact_changes(&db, "1", None, None, 50)
            .unwrap()
            .is_empty()
    );

    // 5. Raw RPC Layer 233 metadata + param & response normalization
    let all_methods = get_all_mtproto_methods();
    assert!(
        all_methods.len() >= 850,
        "Expected >= 850 Layer 233 methods, got {}",
        all_methods.len()
    );
    let meta = lookup_function_meta("messages.getHistory").expect("messages.getHistory");
    assert_eq!(meta.raw_channel, "telegram:messages:get-history-raw");

    let search_meta = lookup_function_meta("messages.search").expect("messages.search");
    let norm_params = normalize_rpc_params_sync(
        None,
        search_meta,
        json!({
            "peer": "me",
            "q": "parity",
            "filter": { "_": "inputMessagesFilterPhotos" },
            "minDate": 100,
            "maxDate": "200",
            "limit": 10,
            "hash": "9876543210123"
        }),
    )
    .expect("normalize_rpc_params_sync");
    assert_eq!(norm_params["peer"], json!("PeerSelf"));
    assert_eq!(norm_params["filter"], json!("InputMessagesFilterPhotos"));
    assert_eq!(norm_params["min_date"], json!(100));
    assert_eq!(norm_params["max_date"], json!(200));
    assert_eq!(norm_params["hash"], json!(9876543210123_i64));

    let norm_resp = normalize_rpc_response(json!({
        "Slice": {
            "count": 1,
            "messages": [
                {
                    "Message": {
                        "id": 42,
                        "grouped_id": 777888999000111_i64,
                        "peer_id": { "User": { "user_id": 76874126_i64 } }
                    }
                }
            ]
        }
    }));
    assert_eq!(norm_resp["_"], json!("messages.messagesSlice"));
    assert_eq!(
        norm_resp["messages"][0]["grouped_id"],
        json!("777888999000111")
    );
    assert_eq!(norm_resp["messages"][0]["peer_id"]["user_id"], json!("76874126"));
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
async fn test_native_mcp_server_http_jsonrpc_and_event_bus() {
    let tmp = TempDir::new("mcp_http");
    let paths = isolated_data_paths(tmp.path());
    let db = Arc::new(SqliteDb::open(&paths.db_path).expect("open db"));

    config_repo::upsert_account(
        &db,
        &AccountInfo {
            id: "7001".to_string(),
            first_name: "McpParity".to_string(),
            status: AccountStatus::Connected,
            ..Default::default()
        },
    )
    .unwrap();
    config_repo::update_config(
        &db,
        json!({
            "mcp": McpServerConfig {
                enabled: true,
                port: 0,
                token: None,
                allowed_chat_ids: Some(Vec::new()),
                default_download_dir: None,
                auto_start_with_app: Some(false),
            }
        }),
    )
    .unwrap();

    let pool = MtprotoPool::new(
        Arc::clone(&db),
        paths,
        Arc::new(ProxyManager::new()),
        Arc::new(WarpManager::new()),
        Arc::new(IpcSecurityFilter::new()),
        Arc::new(ClockExclusionTracker::new()),
    );
    let event_bus = McpEventBus::new();
    let server = McpServer::new(Arc::clone(&db), pool, Arc::clone(&event_bus));

    server
        .update_config(json!({ "port": 0, "enabled": true }))
        .await
        .expect("update mcp config");
    server.start().await.expect("start mcp server");

    let status = server.get_status();
    assert_eq!(status["isRunning"], json!(true));
    let port = status["port"].as_u64().expect("bound port");
    assert!(port > 0);

    // Dispatch live event via EventBus
    let dispatched = event_bus.dispatch(
        "telegram:new-message",
        json!({
            "accountId": "7001",
            "chatId": "4242",
            "message": { "id": 101, "text": "hello parity eventbus" }
        }),
    );
    assert_eq!(dispatched.event_type, "new_message");

    let client = reqwest::Client::new();

    // 1. GET /health
    let health: Value = client
        .get(format!("http://127.0.0.1:{port}/health"))
        .send()
        .await
        .expect("GET /health")
        .json()
        .await
        .expect("health json");
    assert_eq!(health["status"], json!("ok"));
    assert_eq!(health["accountsCount"], json!(1));

    // 2. POST /mcp initialize
    let init_resp: Value = client
        .post(format!("http://127.0.0.1:{port}/mcp"))
        .json(&json!({
            "jsonrpc": "2.0",
            "id": 1,
            "method": "initialize",
            "params": {}
        }))
        .send()
        .await
        .expect("POST initialize")
        .json()
        .await
        .expect("init json");
    assert_eq!(init_resp["result"]["protocolVersion"], json!("2024-11-05"));
    assert_eq!(init_resp["result"]["serverInfo"]["name"], json!("guidegram-mcp"));

    // 3. POST /mcp tools/list -> 27 tools
    let list_resp: Value = client
        .post(format!("http://127.0.0.1:{port}/mcp"))
        .json(&json!({
            "jsonrpc": "2.0",
            "id": 2,
            "method": "tools/list"
        }))
        .send()
        .await
        .expect("POST tools/list")
        .json()
        .await
        .expect("tools/list json");
    let tools = list_resp["result"]["tools"].as_array().expect("tools array");
    assert_eq!(tools.len(), 27);

    // 4. POST /mcp tools/call -> telegram_list_accounts
    let acc_resp: Value = client
        .post(format!("http://127.0.0.1:{port}/mcp"))
        .json(&json!({
            "jsonrpc": "2.0",
            "id": 3,
            "method": "tools/call",
            "params": { "name": "telegram_list_accounts", "arguments": {} }
        }))
        .send()
        .await
        .expect("POST telegram_list_accounts")
        .json()
        .await
        .expect("accounts json");
    assert_eq!(acc_resp["result"]["isError"], json!(false));
    let acc_text = acc_resp["result"]["content"][0]["text"]
        .as_str()
        .expect("accounts text");
    assert!(acc_text.contains("7001"));

    // 5. POST /mcp tools/call -> telegram_discover_methods
    let disc_resp: Value = client
        .post(format!("http://127.0.0.1:{port}/mcp"))
        .json(&json!({
            "jsonrpc": "2.0",
            "id": 4,
            "method": "tools/call",
            "params": {
                "name": "telegram_discover_methods",
                "arguments": { "query": "messages.getHistory", "limit": 5 }
            }
        }))
        .send()
        .await
        .expect("POST telegram_discover_methods")
        .json()
        .await
        .expect("discover json");
    assert_eq!(disc_resp["result"]["isError"], json!(false));
    let disc_text = disc_resp["result"]["content"][0]["text"]
        .as_str()
        .expect("discover text");
    assert!(disc_text.contains("messages.getHistory"));

    // 6. POST /mcp tools/call -> telegram_get_recent_events
    let ev_resp: Value = client
        .post(format!("http://127.0.0.1:{port}/mcp"))
        .json(&json!({
            "jsonrpc": "2.0",
            "id": 5,
            "method": "tools/call",
            "params": {
                "name": "telegram_get_recent_events",
                "arguments": { "chatId": "4242", "limit": 10 }
            }
        }))
        .send()
        .await
        .expect("POST telegram_get_recent_events")
        .json()
        .await
        .expect("events json");
    assert_eq!(ev_resp["result"]["isError"], json!(false));
    let ev_text = ev_resp["result"]["content"][0]["text"]
        .as_str()
        .expect("events text");
    assert!(ev_text.contains("hello parity eventbus"));

    server.stop().await;
    assert_eq!(server.get_status()["isRunning"], json!(false));
}

#[test]
fn test_startup_latency_budget_under_500ms_with_14_accounts() {
    let tmp = TempDir::new("startup_budget_14");
    let paths = isolated_data_paths(tmp.path());

    let mut cfg = AppConfig::default();
    for idx in 0..14 {
        let uid = 76_874_100i64 + idx;
        let acc_id = uid.to_string();
        let auth_key = [(idx as u8).wrapping_add(1); 256];
        let plain = make_mtcute_v3_session(2, "149.154.167.50", 443, uid, auth_key);
        let enc = encrypt_session_gcm(&plain, [(idx as u8).wrapping_add(10); 12]);
        fs::write(paths.sessions_dir.join(format!("session_{acc_id}.txt")), enc).unwrap();
        cfg.accounts.push(AccountInfo {
            id: acc_id,
            phone: format!("+9891200000{idx:02}"),
            first_name: format!("User{idx}"),
            status: AccountStatus::Connected,
            ..Default::default()
        });
    }
    fs::write(
        paths.data_dir.join("config.json"),
        serde_json::to_string(&cfg).unwrap(),
    )
    .unwrap();

    let t_start = Instant::now();
    let db = Arc::new(SqliteDb::open(&paths.db_path).expect("open db"));
    let t_after_open = Instant::now();
    let report = migrator::migrate_fast_sync(&db, &paths).expect("fast migrate 14 accounts");
    let rt = AppRuntime::new(Arc::clone(&db), paths.clone());
    let dialogs = dialogs_repo::get_cached_dialogs(&rt.db, "76874100", Some(200))
        .expect("get_cached_dialogs(200)");
    let t_open_and_migrate = t_start.elapsed();
    let t_migration_and_runtime = t_after_open.elapsed();

    assert_eq!(report.accounts_imported, 14);
    assert_eq!(report.sessions_migrated, 14);
    assert!(dialogs.is_empty());
    assert!(
        t_open_and_migrate.as_millis() < 2000,
        "Cold open+migrate budget exceeded: {} ms (expected < 2000 ms)",
        t_open_and_migrate.as_millis()
    );
    assert!(
        t_migration_and_runtime.as_millis() < 500,
        "Migration+runtime budget exceeded: {} ms (expected < 500 ms)",
        t_migration_and_runtime.as_millis()
    );

    drop(rt);
    drop(db);

    let t_warm_start = Instant::now();
    let db_warm = Arc::new(SqliteDb::open(&paths.db_path).expect("reopen warm db"));
    let report_warm = migrator::migrate_fast_sync(&db_warm, &paths).expect("warm migrate check");
    let rt_warm = AppRuntime::new(Arc::clone(&db_warm), paths.clone());
    let dialogs_warm = dialogs_repo::get_cached_dialogs(&rt_warm.db, "76874100", Some(200))
        .expect("warm get_cached_dialogs(200)");
    let t_warm_startup = t_warm_start.elapsed();

    assert!(report_warm.skipped);
    assert!(dialogs_warm.is_empty());
    assert!(
        t_warm_startup.as_millis() < 150,
        "Warm startup budget exceeded: {} ms (expected < 150 ms)",
        t_warm_startup.as_millis()
    );
}

#[test]
fn test_remediation_parity_security_media_passcode_sqlite_runtime() {
    let tmp = TempDir::new("remediation_parity");
    let paths = isolated_data_paths(tmp.path());
    let guardrails = StorageGuardrails::from_data_paths(&paths);

    // 1. IpcSecurityFilter::check_caller_origin + telemetry
    let filter = IpcSecurityFilter::new();
    assert!(filter
        .check_caller_origin("miniapp-1", Some("http://tauri.localhost/"), "telegram:get-dialogs")
        .is_err());
    assert!(filter
        .check_caller_origin("main", Some("https://evil.example/steal"), "passcode:unlock")
        .is_err());
    assert!(filter
        .check_caller_origin("main", Some("http://tauri.localhost/"), "app:get-version")
        .is_ok());
    let sec_tel = filter.get_telemetry_json();
    assert_eq!(sec_tel["totalChecked"], json!(3));
    assert_eq!(sec_tel["totalAllowed"], json!(1));
    assert_eq!(sec_tel["totalBlocked"], json!(2));
    assert_eq!(
        sec_tel["violationsByChannel"]["telegram:get-dialogs"],
        json!(1)
    );
    assert_eq!(sec_tel["violationsByChannel"]["passcode:unlock"], json!(1));

    // 2. handle_guidegram_media_request with wry-reverted guidegram-media://localhost/local/<percent-encoded-path>
    let media_file = paths.media_cache_dir.join("parity clip+1.mp4");
    fs::write(&media_file, b"0123456789ABCDEF").unwrap();
    let slash_path = media_file.to_string_lossy().replace('\\', "/");
    let encoded_path: String = slash_path
        .trim_start_matches('/')
        .bytes()
        .flat_map(|b| match b {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'/' => {
                vec![b as char]
            }
            _ => format!("%{b:02X}").chars().collect(),
        })
        .collect();
    let wry_uri = format!("guidegram-media://localhost/local/{encoded_path}");

    let before_tel = media_stream_telemetry_json();
    let before_total = before_tel["totalRequests"].as_u64().unwrap_or(0);
    let before_range = before_tel["rangeRequests"].as_u64().unwrap_or(0);

    let full_req = Request::builder().uri(&wry_uri).body(Vec::new()).unwrap();
    let full_resp = handle_guidegram_media_request(&full_req, &guardrails);
    assert_eq!(full_resp.status(), StatusCode::OK);
    assert_eq!(full_resp.body(), b"0123456789ABCDEF");
    assert_eq!(
        full_resp
            .headers()
            .get("access-control-allow-origin")
            .and_then(|v| v.to_str().ok()),
        Some("*")
    );
    let expose = full_resp
        .headers()
        .get("access-control-expose-headers")
        .and_then(|v| v.to_str().ok())
        .unwrap_or("");
    assert!(
        expose.contains("Content-Range"),
        "Expected Access-Control-Expose-Headers to contain Content-Range, got: {expose}"
    );

    let range_req = Request::builder()
        .uri(&wry_uri)
        .header(header::RANGE, "bytes=2-5")
        .body(Vec::new())
        .unwrap();
    let range_resp = handle_guidegram_media_request(&range_req, &guardrails);
    assert_eq!(range_resp.status(), StatusCode::PARTIAL_CONTENT);
    assert_eq!(range_resp.body(), b"2345");

    let after_tel = media_stream_telemetry_json();
    assert!(
        after_tel["totalRequests"].as_u64().unwrap_or(0) >= before_total + 2,
        "media_stream_telemetry_json totalRequests should increment"
    );
    assert!(
        after_tel["rangeRequests"].as_u64().unwrap_or(0) >= before_range + 1,
        "media_stream_telemetry_json rangeRequests should increment"
    );

    // 3. PasscodeGuard Electron-style "algorithm": "sha512" vault compatibility
    let sha512_dir = tmp.path().join("passcode_sha512");
    fs::create_dir_all(&sha512_dir).unwrap();
    let salt = [0x5Au8; 32];
    let dk = pbkdf2_sha512_impl(b"778899", &salt, 1000, 64).expect("pbkdf2 sha512");
    let electron_vault = PasscodeConfig {
        is_enabled: true,
        salt_hex: hex::encode(salt),
        hash_hex: hex::encode(dk),
        iterations: 1000,
        algorithm: "sha512".to_string(),
        auto_lock_minutes: 5,
        updated_at: 1_766_000_000_000,
    };
    fs::write(
        sha512_dir.join("passcode_vault.json"),
        serde_json::to_string_pretty(&electron_vault).unwrap(),
    )
    .unwrap();
    let mut guard512 = PasscodeGuard::new(Some(&sha512_dir));
    assert!(guard512.is_passcode_set());
    assert!(guard512.is_locked());
    assert!(!guard512.unlock("000000").success);
    let unlock_ok = guard512.unlock("778899");
    assert!(unlock_ok.success, "sha512 Electron vault must unlock cleanly");
    assert!(!guard512.is_locked());

    // 4. SqliteDb::deadlock_telemetry_json() tracks real reads & writes
    let db = Arc::new(SqliteDb::open(&paths.db_path).expect("open db"));
    let rt = AppRuntime::new(Arc::clone(&db), paths.clone());
    kv_repo::kv_set(&rt.db, "remediation_probe", r#""ok""#).unwrap();
    assert_eq!(
        kv_repo::kv_get(&rt.db, "remediation_probe")
            .unwrap()
            .as_deref(),
        Some(r#""ok""#)
    );
    let db_tel = rt.db.deadlock_telemetry_json();
    assert!(
        db_tel["totalOperations"].as_u64().unwrap_or(0) > 0,
        "deadlock_telemetry_json totalOperations must be > 0 after reads/writes"
    );

    // 5. AppRuntime telemetry, log file writing, and idempotency dedup
    let mem_tel = rt.get_memory_pressure_telemetry();
    assert_eq!(mem_tel["nativeShell"], json!("tauri-v2"));
    assert!(mem_tel["currentUsage"]["rssMb"].is_number());

    let vault_tel = rt.get_account_vault_telemetry();
    assert_eq!(vault_tel["vaultBackend"], json!("sqlite-wal"));
    assert!(vault_tel["totalReads"].as_u64().unwrap_or(0) >= 1);

    let power_tel = rt.get_power_lifecycle_telemetry();
    assert_eq!(power_tel["isSuspended"], json!(false));

    let integrity = rt.get_integrity_report();
    assert_eq!(integrity["isTampered"], json!(false));

    rt.push_log("remediation parity log check token ghp_1234567890abcdef1234567890abcdef1234");
    let log_file = paths.data_dir.join("logs").join("guidegram.log");
    assert!(log_file.is_file(), "push_log must persist logs/guidegram.log");
    let recent_logs = rt.read_recent_logs(50);
    let log_content = recent_logs["content"].as_str().unwrap_or("");
    assert!(log_content.contains("remediation parity log check"));
    assert!(!log_content.contains("ghp_1234567890"));

    assert!(rt.check_or_insert_idempotency("msg:acc1:42"));
    assert!(!rt.check_or_insert_idempotency("msg:acc1:42"));
    assert!(rt.check_or_insert_idempotency("msg:acc1:43"));
}
