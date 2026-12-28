use crate::mcp::{McpEventBus, McpServer};
use crate::models::ProxyConfig;
use crate::mtproto::client_pool::MtprotoPool;
use crate::net::doh::DohResolver;
use crate::net::proxy::ProxyManager;
use crate::net::proxy_harvester::ProxyHarvester;
use crate::net::warp::WarpManager;
use crate::security::account_export::AccountExportService;
use crate::security::ipc_guard::IpcSecurityFilter;
use crate::security::passcode::PasscodeGuard;
use crate::security::privacy::PrivacyProtectionGuard;
use crate::security::safe_fs::StorageGuardrails;
use crate::services::link_preview::{self, WebPagePreview};
use crate::services::notifications::NotificationHub;
use crate::services::updater::UpdateManager;
use crate::storage::activity_repo::{self, ClockExclusionTracker};
use crate::storage::config_repo;
use crate::storage::db::SqliteDb;
use crate::storage::locator::{self, DataPaths};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::{HashMap, HashSet, VecDeque};
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex, RwLock};
use std::time::Duration;
use tauri::async_runtime::JoinHandle;
use tauri::{AppHandle, Emitter, Manager};
use tokio::sync::Mutex as TokioMutex;

const MAX_IN_MEMORY_LOGS: usize = 1000;

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct DragDropTelemetry {
    pub total_drops_inspected: u64,
    pub dangerous_files_blocked: u64,
    pub executable_extensions_blocked: u64,
    pub dangerous_uris_blocked: u64,
    pub path_traversals_blocked: u64,
}

#[derive(Debug, Clone)]
pub struct EphemeralMediaEntry {
    pub token: String,
    pub file_path: PathBuf,
    pub ttl_seconds: u64,
    pub view_once: bool,
    pub expires_at: i64,
}

#[derive(Debug, Default)]
pub struct LinkPreviewService;

impl LinkPreviewService {
    pub fn new() -> Self {
        Self
    }

    pub async fn get_preview(&self, target_url: &str) -> Option<WebPagePreview> {
        link_preview::scrape_link_preview(target_url).await
    }
}

pub struct AppRuntime {
    pub db: Arc<SqliteDb>,
    pub paths: DataPaths,
    pub doh_resolver: Arc<DohResolver>,
    pub proxy_manager: Arc<ProxyManager>,
    pub warp_manager: Arc<WarpManager>,
    pub proxy_harvester: Arc<ProxyHarvester>,
    pub ipc_filter: Arc<IpcSecurityFilter>,
    pub clock_tracker: Arc<ClockExclusionTracker>,
    pub passcode_guard: Arc<Mutex<PasscodeGuard>>,
    pub privacy_guard: Arc<Mutex<PrivacyProtectionGuard>>,
    pub storage_guardrails: Arc<RwLock<StorageGuardrails>>,
    pub account_export: Arc<Mutex<AccountExportService>>,
    pub updater: Arc<UpdateManager>,
    pub link_preview: Arc<LinkPreviewService>,
    pub notification_hub: Arc<Mutex<NotificationHub>>,
    pub mtproto_pool: Arc<MtprotoPool>,
    pub mcp_event_bus: Arc<McpEventBus>,
    pub mcp_server: Arc<McpServer>,
    pub power_suspended: AtomicBool,
    pub last_resume_info: Mutex<Value>,
    pub drag_drop_telemetry: Mutex<DragDropTelemetry>,
    pub is_quitting: AtomicBool,
    pub auto_harvest_task: TokioMutex<Option<JoinHandle<()>>>,
    pub background_tasks: Mutex<Vec<JoinHandle<()>>>,
    pub pending_notification_payload: Mutex<Option<Value>>,
    pub ephemeral_media: Mutex<HashMap<String, EphemeralMediaEntry>>,
    pub tracked_users: Mutex<HashSet<String>>,
    pub renderer_logs: Mutex<VecDeque<String>>,
}

impl AppRuntime {
    pub fn new(db: Arc<SqliteDb>, paths: DataPaths) -> Arc<Self> {
        let doh_resolver = Arc::new(DohResolver::new());
        let proxy_manager = Arc::new(ProxyManager::new());
        let warp_manager = Arc::new(WarpManager::new());
        let proxy_harvester = Arc::new(ProxyHarvester::new(Arc::clone(&doh_resolver)));
        let ipc_filter = Arc::new(IpcSecurityFilter::new());
        let clock_tracker = Arc::new(ClockExclusionTracker::new());

        let passcode_guard = Arc::new(Mutex::new(PasscodeGuard::new(Some(&paths.data_dir))));
        let privacy_guard = Arc::new(Mutex::new(PrivacyProtectionGuard::new()));
        let mut guardrails = StorageGuardrails::from_data_paths(&paths);
        if let Ok(cfg) = config_repo::get_config(&db) {
            if let Some(ref dl) = cfg.downloads_path {
                if !dl.trim().is_empty() {
                    guardrails.add_allowed_root(dl);
                }
            }
            let harvested_seed: Vec<ProxyConfig> = cfg
                .proxies
                .iter()
                .filter(|p| p.is_auto_harvested.unwrap_or(false))
                .cloned()
                .collect();
            if !harvested_seed.is_empty() {
                proxy_harvester.seed_cached_proxies(harvested_seed);
            }
        }
        let storage_guardrails = Arc::new(RwLock::new(guardrails));
        let account_export = Arc::new(Mutex::new(AccountExportService::new()));
        let updater = Arc::new(UpdateManager::new(env!("CARGO_PKG_VERSION")));
        let link_preview = Arc::new(LinkPreviewService::new());
        let notification_hub = Arc::new(Mutex::new(NotificationHub::new()));

        let mtproto_pool = MtprotoPool::new(
            Arc::clone(&db),
            paths.clone(),
            Arc::clone(&proxy_manager),
            Arc::clone(&warp_manager),
            Arc::clone(&ipc_filter),
            Arc::clone(&clock_tracker),
        );

        let mcp_event_bus = McpEventBus::new();
        let mcp_server = McpServer::new(
            Arc::clone(&db),
            Arc::clone(&mtproto_pool),
            Arc::clone(&mcp_event_bus),
        );

        Arc::new(Self {
            db,
            paths,
            doh_resolver,
            proxy_manager,
            warp_manager,
            proxy_harvester,
            ipc_filter,
            clock_tracker,
            passcode_guard,
            privacy_guard,
            storage_guardrails,
            account_export,
            updater,
            link_preview,
            notification_hub,
            mtproto_pool,
            mcp_event_bus,
            mcp_server,
            power_suspended: AtomicBool::new(false),
            last_resume_info: Mutex::new(json!({
                "suspended": false,
                "resumeCount": 0,
                "lastSuspendAt": null,
                "lastResumeAt": null,
                "lastSleepDurationMs": 0
            })),
            drag_drop_telemetry: Mutex::new(DragDropTelemetry::default()),
            is_quitting: AtomicBool::new(false),
            auto_harvest_task: TokioMutex::new(None),
            background_tasks: Mutex::new(Vec::new()),
            pending_notification_payload: Mutex::new(None),
            ephemeral_media: Mutex::new(HashMap::new()),
            tracked_users: Mutex::new(HashSet::new()),
            renderer_logs: Mutex::new(VecDeque::with_capacity(256)),
        })
    }

    pub fn attach_event_bridges(self: &Arc<Self>, app: &AppHandle) {
        let app_emit = app.clone();
        let bus_emit = Arc::clone(&self.mcp_event_bus);
        self.mtproto_pool.set_emitter(Arc::new(move |event, payload| {
            let _ = app_emit.emit(event, payload.clone());
            let _ = bus_emit.dispatch(event, payload);
        }));
    }

    pub fn push_log(&self, line: &str) {
        let sanitized = self.ipc_filter.sanitize_error(line, false);
        let entry = format!(
            "[{}] {}",
            chrono::Utc::now().to_rfc3339_opts(chrono::SecondsFormat::Secs, true),
            sanitized
        );
        if let Ok(mut logs) = self.renderer_logs.lock() {
            if logs.len() >= MAX_IN_MEMORY_LOGS {
                logs.pop_front();
            }
            logs.push_back(entry);
        }
    }

    pub fn start_background_services(self: &Arc<Self>, app: AppHandle) {
        self.attach_event_bridges(&app);

        // Record portable locator in background
        let paths_loc = self.paths.clone();
        tauri::async_runtime::spawn(async move {
            let _ = locator::write_portable_locator(&paths_loc, None, env!("CARGO_PKG_VERSION"));
        });

        // 1. Connect primary account immediately, then stagger secondary accounts (concurrency=2, 400-1200ms)
        let pool_connect = Arc::clone(&self.mtproto_pool);
        let connect_handle = tauri::async_runtime::spawn(async move {
            let _ = pool_connect.initialize_all_accounts().await;
        });
        self.push_background_task(connect_handle);

        // 2. Start MCP Server if enabled
        let mcp_srv = Arc::clone(&self.mcp_server);
        let mcp_cfg = mcp_srv.get_config();
        if mcp_cfg.enabled && mcp_cfg.auto_start_with_app.unwrap_or(true) {
            let mcp_handle = tauri::async_runtime::spawn(async move {
                if let Err(e) = mcp_srv.start().await {
                    eprintln!("[Guidegram MCP] Startup warning: {e}");
                }
            });
            self.push_background_task(mcp_handle);
        }

        // 3. Delayed background timers:
        //    a) Proxy auto-harvest (8s delay)
        let rt_harvest = Arc::clone(self);
        let app_harvest = app.clone();
        let harvest_handle = tauri::async_runtime::spawn(async move {
            tokio::time::sleep(Duration::from_secs(8)).await;
            if rt_harvest.is_quitting.load(Ordering::Relaxed) {
                return;
            }
            let proxies = rt_harvest.proxy_harvester.harvest_now(None).await;
            let _ = app_harvest.emit(
                "proxy:harvested-updated",
                json!({ "proxies": proxies }),
            );
        });
        self.push_background_task(harvest_handle);

        //    b) Update check (15s delay + hourly)
        let rt_update = Arc::clone(self);
        let app_update = app.clone();
        let update_handle = tauri::async_runtime::spawn(async move {
            tokio::time::sleep(Duration::from_secs(15)).await;
            let mut interval = tokio::time::interval(Duration::from_secs(3600));
            loop {
                interval.tick().await;
                if rt_update.is_quitting.load(Ordering::Relaxed) {
                    break;
                }
                let active_proxy = config_repo::get_config(&rt_update.db)
                    .ok()
                    .and_then(|c| c.proxies.into_iter().find(|p| p.enabled));
                if let Some(info) = rt_update
                    .updater
                    .check_for_updates(active_proxy.as_ref(), Some(&rt_update.proxy_manager))
                    .await
                {
                    if info.has_update {
                        let _ = app_update.emit("app:update-available", &info);
                    }
                }
            }
        });
        self.push_background_task(update_handle);

        //    c) Contact audit sync & uptime heartbeat (12s delay + 90s interval)
        let rt_audit = Arc::clone(self);
        let audit_handle = tauri::async_runtime::spawn(async move {
            tokio::time::sleep(Duration::from_secs(12)).await;
            let mut interval = tokio::time::interval(Duration::from_secs(90));
            loop {
                interval.tick().await;
                if rt_audit.is_quitting.load(Ordering::Relaxed) {
                    break;
                }
                let now_sec = chrono::Utc::now().timestamp();
                let _ = activity_repo::record_uptime_heartbeat(&rt_audit.db, now_sec);

                let cfg = config_repo::get_config(&rt_audit.db).unwrap_or_default();
                if !cfg.profile_change_auditor_enabled.unwrap_or(true) {
                    continue;
                }
                let connected = rt_audit.mtproto_pool.list_connected_accounts();
                for acc in connected {
                    if acc.is_bot.unwrap_or(false) {
                        continue;
                    }
                    let _ = crate::mtproto::contacts::get_contacts(&rt_audit.mtproto_pool, &acc.id)
                        .await;
                }
            }
        });
        self.push_background_task(audit_handle);

        //    d) Passcode auto-lock periodic check (15s interval)
        let rt_passcode = Arc::clone(self);
        let app_passcode = app.clone();
        let passcode_handle = tauri::async_runtime::spawn(async move {
            let mut interval = tokio::time::interval(Duration::from_secs(15));
            loop {
                interval.tick().await;
                if rt_passcode.is_quitting.load(Ordering::Relaxed) {
                    break;
                }
                let newly_locked = if let Ok(mut guard) = rt_passcode.passcode_guard.lock() {
                    let was_locked = guard.is_locked();
                    let now_locked = guard.check_auto_lock();
                    !was_locked && now_locked
                } else {
                    false
                };
                if newly_locked {
                    let main_win = app_passcode.get_webview_window("main");
                    if let Ok(mut pg) = rt_passcode.privacy_guard.lock() {
                        let _ = pg.set_protection("passcode_lock", true, main_win.as_ref());
                    }
                    let _ = app_passcode.emit("passcode:locked", json!({ "autoLocked": true }));
                }
            }
        });
        self.push_background_task(passcode_handle);

        //    e) Periodic Data Shield SQLite backup snapshot (60s delay + 10m interval)
        let rt_backup = Arc::clone(self);
        let backup_handle = tauri::async_runtime::spawn(async move {
            tokio::time::sleep(Duration::from_secs(60)).await;
            let mut interval = tokio::time::interval(Duration::from_secs(600));
            loop {
                interval.tick().await;
                if rt_backup.is_quitting.load(Ordering::Relaxed) {
                    break;
                }
                if rt_backup.db.db_path().is_some() {
                    let db_b = Arc::clone(&rt_backup.db);
                    let dir_b = rt_backup.paths.safe_backup_dir.clone();
                    let _ = tauri::async_runtime::spawn_blocking(move || {
                        if let Err(e) =
                            crate::storage::backup::backup_database_snapshot(&db_b, &dir_b)
                        {
                            eprintln!("[Guidegram Backup] Periodic snapshot warning: {e}");
                        }
                    })
                    .await;
                }
            }
        });
        self.push_background_task(backup_handle);

        // 4. Emit update_completed marker if present
        let marker_path = self.paths.temp_dir.join("update_completed.json");
        if marker_path.exists() {
            if let Ok(raw) = std::fs::read_to_string(&marker_path) {
                let clean = raw.trim_start_matches('\u{feff}').trim();
                if let Ok(marker) = serde_json::from_str::<Value>(clean) {
                    let _ = std::fs::remove_file(&marker_path);
                    let _ = app.emit("app:update-installed", marker);
                }
            }
        }
    }

    fn push_background_task(&self, handle: JoinHandle<()>) {
        if let Ok(mut guard) = self.background_tasks.lock() {
            guard.push(handle);
        }
    }

    pub async fn start_auto_harvest_loop(self: &Arc<Self>, app: AppHandle, interval_ms: u64) {
        self.proxy_harvester.set_auto_harvest_enabled(true);
        let bounded_ms = interval_ms.clamp(30_000, 3_600_000);
        let mut guard = self.auto_harvest_task.lock().await;
        if let Some(prev) = guard.take() {
            prev.abort();
        }
        let rt = Arc::clone(self);
        let handle = tauri::async_runtime::spawn(async move {
            let mut interval = tokio::time::interval(Duration::from_millis(bounded_ms));
            loop {
                interval.tick().await;
                if rt.is_quitting.load(Ordering::Relaxed) {
                    break;
                }
                let proxies = rt.proxy_harvester.harvest_now(None).await;
                let _ = app.emit("proxy:harvested-updated", json!({ "proxies": proxies }));
            }
        });
        *guard = Some(handle);
    }

    pub async fn stop_auto_harvest_loop(&self) {
        self.proxy_harvester.set_auto_harvest_enabled(false);
        let mut guard = self.auto_harvest_task.lock().await;
        if let Some(h) = guard.take() {
            h.abort();
        }
    }

    pub fn resolve_default_account_id(&self, explicit: Option<String>) -> Result<String, String> {
        if let Some(id) = explicit.filter(|s| !s.trim().is_empty()) {
            return Ok(id);
        }
        if let Some((id, _)) = self.mtproto_pool.get_any_connected_client() {
            return Ok(id);
        }
        let accounts = config_repo::list_accounts(&self.db).unwrap_or_default();
        accounts
            .into_iter()
            .next()
            .map(|a| a.id)
            .ok_or_else(|| "No active or configured Telegram account found.".to_string())
    }

    pub fn register_ephemeral_media(
        self: &Arc<Self>,
        token: String,
        file_path: PathBuf,
        ttl_seconds: u64,
        view_once: bool,
    ) {
        let ttl = ttl_seconds.clamp(1, 86_400);
        let expires_at = chrono::Utc::now().timestamp_millis() + (ttl as i64) * 1000;
        let entry = EphemeralMediaEntry {
            token: token.clone(),
            file_path: file_path.clone(),
            ttl_seconds: ttl,
            view_once,
            expires_at,
        };
        if let Ok(mut guard) = self.ephemeral_media.lock() {
            guard.insert(token.clone(), entry);
        }
        let rt = Arc::clone(self);
        tauri::async_runtime::spawn(async move {
            tokio::time::sleep(Duration::from_secs(ttl)).await;
            rt.purge_ephemeral_media(&token);
        });
    }

    pub fn purge_ephemeral_media(&self, token: &str) -> bool {
        let removed = {
            self.ephemeral_media
                .lock()
                .ok()
                .and_then(|mut g| g.remove(token))
        };
        if let Some(entry) = removed {
            shred_and_unlink(&entry.file_path);
            return true;
        }
        false
    }

    pub async fn shutdown(&self) {
        self.is_quitting.store(true, Ordering::SeqCst);
        self.stop_auto_harvest_loop().await;
        if let Ok(mut guard) = self.background_tasks.lock() {
            for h in guard.drain(..) {
                h.abort();
            }
        }
        self.mcp_server.stop().await;
        self.mtproto_pool.shutdown_all().await;
        if self.db.db_path().is_some() {
            if let Err(e) =
                crate::storage::backup::backup_database_snapshot(&self.db, &self.paths.safe_backup_dir)
            {
                eprintln!("[Guidegram Backup] Shutdown snapshot warning: {e}");
            }
        }
    }
}

pub fn shred_and_unlink(path: &std::path::Path) {
    if !path.is_file() {
        return;
    }
    if let Ok(meta) = std::fs::metadata(path) {
        let len = meta.len() as usize;
        if len > 0 {
            let chunk = vec![0u8; len.min(65536)];
            if let Ok(mut f) = std::fs::OpenOptions::new().write(true).open(path) {
                use std::io::Write;
                let mut written = 0usize;
                while written < len {
                    let to_write = (len - written).min(chunk.len());
                    if f.write_all(&chunk[..to_write]).is_err() {
                        break;
                    }
                    written += to_write;
                }
                let _ = f.flush();
            }
        }
    }
    let _ = std::fs::remove_file(path);
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn test_app_runtime_init_and_ephemeral_shredding() {
        let dir = std::env::temp_dir().join(format!("guidegram_rt_test_{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        let paths = DataPaths::from_data_dir(dir.clone());
        paths.ensure_dirs().unwrap();

        let db = Arc::new(SqliteDb::open_in_memory().unwrap());
        let rt = AppRuntime::new(db, paths);

        assert!(!rt.is_quitting.load(Ordering::Relaxed));
        assert!(!rt.power_suspended.load(Ordering::Relaxed));
        assert_eq!(rt.mcp_server.get_status()["enabled"], json!(true));

        let secret_file = dir.join("temp").join("ephemeral_voice.ogg");
        std::fs::write(&secret_file, b"sensitive-audio-bytes").unwrap();
        assert!(secret_file.exists());

        rt.register_ephemeral_media("tok_1".to_string(), secret_file.clone(), 60, true);
        assert!(rt.purge_ephemeral_media("tok_1"));
        assert!(!secret_file.exists());
        assert!(!rt.purge_ephemeral_media("tok_1"));

        let _ = std::fs::remove_dir_all(&dir);
    }
}
