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
use crate::storage::{activity_repo::{self, ClockExclusionTracker}, config_repo, db::SqliteDb, kv_repo, locator::{self, DataPaths}};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::{HashMap, HashSet, VecDeque};
use std::io::Write;
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{Arc, Mutex, RwLock};
use std::time::Duration;
use tauri::async_runtime::JoinHandle;
use tauri::{AppHandle, Emitter, Manager};
use tokio::sync::Mutex as TokioMutex;

const MAX_IN_MEMORY_LOGS: usize = 1000;
const MAX_GUIDEGRAM_LOG_BYTES: u64 = 5 * 1024 * 1024;
const MAX_ERROR_LOG_BYTES: u64 = 2 * 1024 * 1024;
const RSS_WARNING_MB: f64 = 420.0;
const RSS_ELEVATED_MB: f64 = 520.0;
const RSS_CRITICAL_MB: f64 = 680.0;
const IDEMPOTENCY_TTL_MS: i64 = 5 * 60 * 1000;

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct DragDropTelemetry {
    pub total_drops_inspected: u64,
    pub dangerous_files_blocked: u64,
    pub executable_extensions_blocked: u64,
    pub dangerous_uris_blocked: u64,
    pub path_traversals_blocked: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct PowerLifecycleTelemetry {
    pub total_suspends: u64,
    pub total_resumes: u64,
    pub total_locks: u64,
    pub total_unlocks: u64,
    pub is_suspended: bool,
    pub last_suspend_timestamp: Option<i64>,
    pub last_resume_timestamp: Option<i64>,
    pub last_sleep_duration_ms: u64,
    pub zombie_sockets_torn_down: u64,
    pub proxy_pings_conducted: u64,
    pub reconnect_waves_triggered: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OfflineQueueEntry {
    pub id: String,
    #[serde(rename = "type")]
    pub task_type: String,
    pub account_id: String,
    pub payload: Value,
    pub attempts: u32,
    pub max_attempts: u32,
    pub created_at: i64,
    pub next_attempt_at: i64,
    pub status: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub last_error: Option<String>,
}

#[derive(Debug, Clone)]
pub struct MemoryPressureState {
    pub pressure_events_count: u64,
    pub elevated_evictions_count: u64,
    pub critical_evictions_count: u64,
    pub last_eviction_timestamp: Option<i64>,
    pub last_pressure_level: String,
}

impl Default for MemoryPressureState {
    fn default() -> Self {
        Self {
            pressure_events_count: 0,
            elevated_evictions_count: 0,
            critical_evictions_count: 0,
            last_eviction_timestamp: None,
            last_pressure_level: "normal".to_string(),
        }
    }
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
    pub log_file_lock: Mutex<()>,
    pub memory_pressure_state: Mutex<MemoryPressureState>,
    pub memory_evicting: AtomicBool,
    pub power_telemetry: Mutex<PowerLifecycleTelemetry>,
    pub vault_reads: AtomicU64,
    pub vault_writes: AtomicU64,
    pub vault_purges: AtomicU64,
    pub isolation_violations_blocked: AtomicU64,
    pub offline_queue: Mutex<Vec<OfflineQueueEntry>>,
    pub offline_flushing: AtomicBool,
    pub idempotency_cache: Mutex<HashMap<String, i64>>,
    pub integrity_report: Mutex<Value>,
    pub pending_deep_link: Mutex<Option<Value>>,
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
            log_file_lock: Mutex::new(()),
            memory_pressure_state: Mutex::new(MemoryPressureState::default()),
            memory_evicting: AtomicBool::new(false),
            power_telemetry: Mutex::new(PowerLifecycleTelemetry::default()),
            vault_reads: AtomicU64::new(0),
            vault_writes: AtomicU64::new(0),
            vault_purges: AtomicU64::new(0),
            isolation_violations_blocked: AtomicU64::new(0),
            offline_queue: Mutex::new(Vec::new()),
            offline_flushing: AtomicBool::new(false),
            idempotency_cache: Mutex::new(HashMap::new()),
            integrity_report: Mutex::new(json!({
                "isTampered": false,
                "reasons": [],
                "inspectedFlags": [],
                "detectedEnvThreats": [],
                "timestamp": chrono::Utc::now().timestamp_millis(),
            })),
            pending_deep_link: Mutex::new(None),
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
        self.append_log_internal(line, false);
    }

    pub fn push_error_log(&self, line: &str) {
        self.append_log_internal(line, true);
    }

    fn append_log_internal(&self, line: &str, is_error: bool) {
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
            logs.push_back(entry.clone());
        }

        let log_dir = self.paths.data_dir.join("logs");
        let _guard = self.log_file_lock.lock();
        if std::fs::create_dir_all(&log_dir).is_ok() {
            let main_log = log_dir.join("guidegram.log");
            append_rotated_log(&main_log, &entry, MAX_GUIDEGRAM_LOG_BYTES);
            if is_error {
                let err_log = log_dir.join("error.log");
                append_rotated_log(&err_log, &entry, MAX_ERROR_LOG_BYTES);
            }
        }
    }

    pub fn read_recent_logs(&self, limit: usize) -> Value {
        let effective_limit = if limit == 0 { 200 } else { limit.min(5000) };
        let log_path = self.paths.data_dir.join("logs").join("guidegram.log");
        let content = if log_path.is_file() {
            if let Ok(raw) = std::fs::read_to_string(&log_path) {
                let lines: Vec<&str> = raw.lines().collect();
                let start = lines.len().saturating_sub(effective_limit);
                lines[start..].join("\n")
            } else {
                String::new()
            }
        } else {
            self.renderer_logs
                .lock()
                .map(|q| {
                    let start = q.len().saturating_sub(effective_limit);
                    q.iter().skip(start).cloned().collect::<Vec<_>>().join("\n")
                })
                .unwrap_or_default()
        };
        json!({
            "logPath": log_path.to_string_lossy(),
            "content": content,
        })
    }

    pub fn set_integrity_report(&self, report: Value) {
        if let Ok(mut guard) = self.integrity_report.lock() {
            *guard = report;
        }
    }

    pub fn get_integrity_report(&self) -> Value {
        self.integrity_report
            .lock()
            .map(|g| g.clone())
            .unwrap_or_else(|_| {
                json!({
                    "isTampered": false,
                    "reasons": [],
                    "inspectedFlags": [],
                    "detectedEnvThreats": [],
                    "timestamp": chrono::Utc::now().timestamp_millis(),
                })
            })
    }

    pub fn set_pending_deep_link(&self, payload: Option<Value>) {
        if let Ok(mut guard) = self.pending_deep_link.lock() {
            *guard = payload;
        }
    }

    pub fn take_pending_deep_link(&self) -> Option<Value> {
        self.pending_deep_link
            .lock()
            .ok()
            .and_then(|mut g| g.take())
    }

    pub fn record_vault_read(&self) {
        self.vault_reads.fetch_add(1, Ordering::Relaxed);
    }

    pub fn record_vault_write(&self) {
        self.vault_writes.fetch_add(1, Ordering::Relaxed);
    }

    pub fn record_vault_purge(&self) {
        self.vault_purges.fetch_add(1, Ordering::Relaxed);
    }

    pub fn record_isolation_violation(&self) {
        self.isolation_violations_blocked
            .fetch_add(1, Ordering::Relaxed);
    }

    pub fn get_account_vault_telemetry(&self) -> Value {
        let count = config_repo::list_accounts(&self.db)
            .map(|a| a.len())
            .unwrap_or(0);
        self.vault_reads.fetch_add(1, Ordering::Relaxed);
        json!({
            "vaultBackend": "sqlite-wal",
            "accountsCount": count,
            "activeAccountCount": count,
            "totalReads": self.vault_reads.load(Ordering::Relaxed),
            "totalWrites": self.vault_writes.load(Ordering::Relaxed),
            "totalPurges": self.vault_purges.load(Ordering::Relaxed),
            "isolationViolationsBlocked": self.isolation_violations_blocked.load(Ordering::Relaxed),
        })
    }

    pub fn check_or_insert_idempotency(&self, key: &str) -> bool {
        let clean = key.trim();
        if clean.is_empty() {
            return true;
        }
        let now_ms = chrono::Utc::now().timestamp_millis();
        if let Ok(mut guard) = self.idempotency_cache.lock() {
            if guard.len() > 2048 {
                guard.retain(|_, exp| *exp > now_ms);
            }
            if let Some(&expires_at) = guard.get(clean) {
                if expires_at > now_ms {
                    return false;
                }
            }
            guard.insert(clean.to_string(), now_ms + IDEMPOTENCY_TTL_MS);
        }
        true
    }

    pub fn enqueue_offline_task(&self, task_type: &str, account_id: &str, payload: Value) -> String {
        let now = chrono::Utc::now().timestamp_millis();
        let id = format!(
            "off_{}_{}",
            now,
            rand::random::<u32>()
        );
        let entry = OfflineQueueEntry {
            id: id.clone(),
            task_type: task_type.to_string(),
            account_id: account_id.to_string(),
            payload,
            attempts: 0,
            max_attempts: 5,
            created_at: now,
            next_attempt_at: now,
            status: "queued".to_string(),
            last_error: None,
        };
        if let Ok(mut q) = self.offline_queue.lock() {
            q.push(entry);
        }
        id
    }

    pub fn get_offline_stats(&self) -> Value {
        let pending_count = self
            .offline_queue
            .lock()
            .map(|q| q.iter().filter(|e| e.status == "queued" || e.status == "processing").count())
            .unwrap_or(0);
        let dead_count = kv_repo::kv_get(&self.db, "offline_dead_letters")
            .ok()
            .flatten()
            .and_then(|s| serde_json::from_str::<Vec<Value>>(&s).ok())
            .map(|v| v.len())
            .unwrap_or(0);
        let is_online = !self.power_suspended.load(Ordering::Relaxed)
            && !self.mtproto_pool.list_connected_accounts().is_empty();
        json!({
            "pendingCount": pending_count,
            "deadLetterCount": dead_count,
            "isOnline": is_online,
            "flushing": self.offline_flushing.load(Ordering::Relaxed),
        })
    }

    pub fn retry_dead_letter(&self, id: &str) -> bool {
        let mut items = kv_repo::kv_get(&self.db, "offline_dead_letters")
            .ok()
            .flatten()
            .and_then(|s| serde_json::from_str::<Vec<Value>>(&s).ok())
            .unwrap_or_default();
        let mut found_item: Option<Value> = None;
        items.retain(|v| {
            if found_item.is_none() && v.get("id").and_then(|x| x.as_str()) == Some(id) {
                found_item = Some(v.clone());
                false
            } else {
                true
            }
        });
        let Some(item) = found_item else {
            return false;
        };

        let _ = kv_repo::kv_set(
            &self.db,
            "offline_dead_letters",
            &serde_json::to_string(&items).unwrap_or_else(|_| "[]".to_string()),
        );

        let now = chrono::Utc::now().timestamp_millis();
        let task_type = item
            .get("type")
            .and_then(|v| v.as_str())
            .unwrap_or("send-message")
            .to_string();
        let account_id = item
            .get("accountId")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string();
        let payload = item.get("payload").cloned().unwrap_or_else(|| json!({}));

        if let Ok(mut q) = self.offline_queue.lock() {
            q.push(OfflineQueueEntry {
                id: id.to_string(),
                task_type,
                account_id,
                payload,
                attempts: 0,
                max_attempts: 5,
                created_at: now,
                next_attempt_at: now,
                status: "queued".to_string(),
                last_error: None,
            });
        }
        true
    }

    pub fn evaluate_memory_pressure(&self, app: Option<&AppHandle>) -> Value {
        let rss_mb = query_process_rss_mb();
        let level = classify_rss_level(rss_mb);
        let now_ms = chrono::Utc::now().timestamp_millis();

        if let Ok(mut st) = self.memory_pressure_state.lock() {
            st.last_pressure_level = level.to_string();
            if level != "normal" {
                st.pressure_events_count += 1;
            }
        }

        if (level == "elevated" || level == "critical")
            && self
                .memory_evicting
                .compare_exchange(false, true, Ordering::SeqCst, Ordering::SeqCst)
                .is_ok()
        {
            self.trim_in_memory_buffers(if level == "critical" { 200 } else { 500 });
            if let Ok(mut st) = self.memory_pressure_state.lock() {
                if level == "critical" {
                    st.critical_evictions_count += 1;
                } else {
                    st.elevated_evictions_count += 1;
                }
                st.last_eviction_timestamp = Some(now_ms);
            }
            if let Some(handle) = app {
                let reason = if level == "critical" {
                    "critical-pressure"
                } else {
                    "elevated-pressure"
                };
                let _ = handle.emit("system:memory-trim", json!({ "reason": reason }));
            }
            self.memory_evicting.store(false, Ordering::SeqCst);
        }

        self.get_memory_pressure_telemetry()
    }

    pub fn get_memory_pressure_telemetry(&self) -> Value {
        let rss_mb = query_process_rss_mb();
        let live_level = classify_rss_level(rss_mb);
        let now_ms = chrono::Utc::now().timestamp_millis();
        let st = self
            .memory_pressure_state
            .lock()
            .map(|g| g.clone())
            .unwrap_or_default();
        json!({
            "pressureLevel": live_level,
            "pressureEventsCount": st.pressure_events_count,
            "elevatedEvictionsCount": st.elevated_evictions_count,
            "criticalEvictionsCount": st.critical_evictions_count,
            "lastEvictionTimestamp": st.last_eviction_timestamp,
            "lastPressureLevel": st.last_pressure_level,
            "currentUsage": {
                "rssMb": rss_mb,
                "level": live_level,
                "timestamp": now_ms,
            },
            "nativeShell": "tauri-v2",
        })
    }

    pub fn force_memory_cleanup(&self, app: Option<&AppHandle>) -> Value {
        let trimmed = self.trim_in_memory_buffers(200);
        let _ = self.db.checkpoint_wal_passive();
        let now_ms = chrono::Utc::now().timestamp_millis();
        if let Ok(mut st) = self.memory_pressure_state.lock() {
            st.critical_evictions_count += 1;
            st.last_eviction_timestamp = Some(now_ms);
        }
        if let Some(handle) = app {
            let _ = handle.emit("system:memory-trim", json!({ "reason": "force-cleanup" }));
        }
        json!({
            "ok": true,
            "trimmedEntries": trimmed,
            "rssMb": query_process_rss_mb(),
        })
    }

    fn trim_in_memory_buffers(&self, keep_logs: usize) -> usize {
        let mut trimmed = 0usize;
        if let Ok(mut logs) = self.renderer_logs.lock() {
            while logs.len() > keep_logs {
                logs.pop_front();
                trimmed += 1;
            }
        }
        let now_ms = chrono::Utc::now().timestamp_millis();
        if let Ok(mut cache) = self.idempotency_cache.lock() {
            let before = cache.len();
            cache.retain(|_, exp| *exp > now_ms);
            trimmed += before.saturating_sub(cache.len());
        }
        let expired_tokens: Vec<String> = self
            .ephemeral_media
            .lock()
            .map(|g| {
                g.iter()
                    .filter(|(_, e)| e.expires_at <= now_ms)
                    .map(|(k, _)| k.clone())
                    .collect()
            })
            .unwrap_or_default();
        for tok in expired_tokens {
            if self.purge_ephemeral_media(&tok) {
                trimmed += 1;
            }
        }
        trimmed
    }

    pub fn handle_power_suspend(&self, app: Option<&AppHandle>) -> Value {
        self.power_suspended.store(true, Ordering::SeqCst);
        let now_ms = chrono::Utc::now().timestamp_millis();
        let _ = self.db.checkpoint_wal_passive();

        if let Ok(mut pt) = self.power_telemetry.lock() {
            pt.total_suspends += 1;
            pt.is_suspended = true;
            pt.last_suspend_timestamp = Some(now_ms);
        }
        if let Ok(mut info) = self.last_resume_info.lock() {
            if let Some(obj) = info.as_object_mut() {
                obj.insert("suspended".to_string(), Value::Bool(true));
                obj.insert("lastSuspendAt".to_string(), Value::Number(now_ms.into()));
            }
        }
        if let Some(handle) = app {
            let _ = handle.emit(
                "system:power-suspended",
                json!({ "suspendedAt": now_ms }),
            );
        }
        json!({ "ok": true, "suspendedAt": now_ms })
    }

    pub async fn handle_power_resume(
        &self,
        app: Option<&AppHandle>,
        sleep_duration_override_ms: Option<u64>,
    ) -> Value {
        self.power_suspended.store(false, Ordering::SeqCst);
        let now_ms = chrono::Utc::now().timestamp_millis();
        self.doh_resolver.clear_cache();

        let active_proxies: Vec<ProxyConfig> = config_repo::get_config(&self.db)
            .map(|c| c.proxies.into_iter().filter(|p| p.enabled).collect())
            .unwrap_or_default();
        let mut pings = 0u64;
        if !active_proxies.is_empty() {
            let _ = crate::net::proxy::ProxyManager::benchmark_proxies(&active_proxies).await;
            pings = active_proxies.len() as u64;
        }

        let connected_count = self.mtproto_pool.list_connected_accounts().len() as u64;
        let pool_recon = Arc::clone(&self.mtproto_pool);
        tauri::async_runtime::spawn(async move {
            let _ = pool_recon.initialize_all_accounts().await;
        });

        let sleep_ms = {
            let mut pt = self
                .power_telemetry
                .lock()
                .unwrap_or_else(|e| e.into_inner());
            let computed = sleep_duration_override_ms.unwrap_or_else(|| {
                pt.last_suspend_timestamp
                    .map(|s| (now_ms - s).max(0) as u64)
                    .unwrap_or(0)
            });
            pt.total_resumes += 1;
            pt.is_suspended = false;
            pt.last_resume_timestamp = Some(now_ms);
            pt.last_sleep_duration_ms = computed;
            pt.zombie_sockets_torn_down += connected_count;
            pt.proxy_pings_conducted += pings;
            pt.reconnect_waves_triggered += 1;
            computed
        };

        if let Ok(mut info) = self.last_resume_info.lock() {
            if let Some(obj) = info.as_object_mut() {
                let prev_count = obj
                    .get("resumeCount")
                    .and_then(|v| v.as_u64())
                    .unwrap_or(0);
                obj.insert("suspended".to_string(), Value::Bool(false));
                obj.insert("resumeCount".to_string(), Value::Number((prev_count + 1).into()));
                obj.insert("lastResumeAt".to_string(), Value::Number(now_ms.into()));
                obj.insert("lastSleepDurationMs".to_string(), Value::Number(sleep_ms.into()));
            }
        }

        if let Some(handle) = app {
            let _ = handle.emit(
                "system:power-resumed",
                json!({
                    "resumedAt": now_ms,
                    "sleepDurationMs": sleep_ms,
                }),
            );
        }

        self.get_power_lifecycle_telemetry()
    }

    pub fn get_power_lifecycle_telemetry(&self) -> Value {
        let pt = self
            .power_telemetry
            .lock()
            .map(|g| g.clone())
            .unwrap_or_default();
        let legacy = self
            .last_resume_info
            .lock()
            .map(|g| g.clone())
            .unwrap_or_else(|_| json!({}));
        let resume_count = legacy
            .get("resumeCount")
            .and_then(|v| v.as_u64())
            .unwrap_or(pt.total_resumes);
        json!({
            "totalSuspends": pt.total_suspends,
            "totalResumes": pt.total_resumes,
            "totalLocks": pt.total_locks,
            "totalUnlocks": pt.total_unlocks,
            "isSuspended": pt.is_suspended,
            "lastSuspendTimestamp": pt.last_suspend_timestamp,
            "lastResumeTimestamp": pt.last_resume_timestamp,
            "lastSleepDurationMs": pt.last_sleep_duration_ms,
            "zombieSocketsTornDown": pt.zombie_sockets_torn_down,
            "proxyPingsConducted": pt.proxy_pings_conducted,
            "reconnectWavesTriggered": pt.reconnect_waves_triggered,
            "suspended": pt.is_suspended,
            "resumeCount": resume_count,
            "lastSuspendAt": pt.last_suspend_timestamp,
            "lastResumeAt": pt.last_resume_timestamp,
        })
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

        //    f) Periodic OS memory-pressure monitor (30s interval)
        let rt_mem = Arc::clone(self);
        let app_mem = app.clone();
        let mem_handle = tauri::async_runtime::spawn(async move {
            let mut interval = tokio::time::interval(Duration::from_secs(30));
            loop {
                interval.tick().await;
                if rt_mem.is_quitting.load(Ordering::Relaxed) {
                    break;
                }
                let _ = rt_mem.evaluate_memory_pressure(Some(&app_mem));
            }
        });
        self.push_background_task(mem_handle);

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

fn append_rotated_log(path: &std::path::Path, entry: &str, max_bytes: u64) {
    if let Ok(meta) = std::fs::metadata(path) {
        if meta.len() > max_bytes {
            let old_path = path.with_extension("log.old");
            let _ = std::fs::remove_file(&old_path);
            let _ = std::fs::rename(path, &old_path);
        }
    }
    if let Ok(mut f) = std::fs::OpenOptions::new()
        .create(true)
        .append(true)
        .open(path)
    {
        let _ = writeln!(f, "{entry}");
    }
}

fn classify_rss_level(rss_mb: f64) -> &'static str {
    if rss_mb >= RSS_CRITICAL_MB {
        "critical"
    } else if rss_mb >= RSS_ELEVATED_MB {
        "elevated"
    } else if rss_mb >= RSS_WARNING_MB {
        "warning"
    } else {
        "normal"
    }
}

#[cfg(target_os = "windows")]
pub fn query_process_rss_mb() -> f64 {
    #[repr(C)]
    #[allow(non_snake_case)]
    struct ProcessMemoryCounters {
        cb: u32,
        PageFaultCount: u32,
        PeakWorkingSetSize: usize,
        WorkingSetSize: usize,
        QuotaPeakPagedPoolUsage: usize,
        QuotaPagedPoolUsage: usize,
        QuotaPeakNonPagedPoolUsage: usize,
        QuotaNonPagedPoolUsage: usize,
        PagefileUsage: usize,
        PeakPagefileUsage: usize,
    }

    extern "system" {
        fn GetCurrentProcess() -> *mut core::ffi::c_void;
        fn K32GetProcessMemoryInfo(
            process: *mut core::ffi::c_void,
            ppsmem_counters: *mut ProcessMemoryCounters,
            cb: u32,
        ) -> i32;
    }

    let mut pmc = std::mem::MaybeUninit::<ProcessMemoryCounters>::zeroed();
    let cb = std::mem::size_of::<ProcessMemoryCounters>() as u32;
    unsafe {
        (*pmc.as_mut_ptr()).cb = cb;
        let handle = GetCurrentProcess();
        if K32GetProcessMemoryInfo(handle, pmc.as_mut_ptr(), cb) != 0 {
            let counters = pmc.assume_init();
            let mb = (counters.WorkingSetSize as f64) / (1024.0 * 1024.0);
            return (mb * 100.0).round() / 100.0;
        }
    }
    0.0
}

#[cfg(all(not(target_os = "windows"), target_os = "linux"))]
pub fn query_process_rss_mb() -> f64 {
    if let Ok(statm) = std::fs::read_to_string("/proc/self/statm") {
        if let Some(pages_str) = statm.split_whitespace().nth(1) {
            if let Ok(pages) = pages_str.parse::<u64>() {
                let mb = (pages as f64 * 4096.0) / (1024.0 * 1024.0);
                return (mb * 100.0).round() / 100.0;
            }
        }
    }
    0.0
}

#[cfg(all(not(target_os = "windows"), not(target_os = "linux")))]
pub fn query_process_rss_mb() -> f64 {
    0.0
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

        // Disk log & read_recent_logs
        rt.push_log("hello disk log");
        rt.push_error_log("error disk log");
        let logs = rt.read_recent_logs(20);
        assert!(logs["content"].as_str().unwrap().contains("hello disk log"));
        assert!(dir.join("logs").join("guidegram.log").is_file());
        assert!(dir.join("logs").join("error.log").is_file());

        // Memory pressure & force cleanup
        let mem = rt.get_memory_pressure_telemetry();
        assert_eq!(mem["nativeShell"], "tauri-v2");
        assert!(mem["currentUsage"]["rssMb"].as_f64().is_some());
        let cleaned = rt.force_memory_cleanup(None);
        assert_eq!(cleaned["ok"], true);

        // Power lifecycle & vault telemetry & idempotency
        let susp = rt.handle_power_suspend(None);
        assert_eq!(susp["ok"], true);
        let res = rt.handle_power_resume(None, Some(1500)).await;
        assert_eq!(res["totalSuspends"], 1);
        assert_eq!(res["totalResumes"], 1);
        assert_eq!(res["lastSleepDurationMs"], 1500);
        assert!(rt.check_or_insert_idempotency("msg_key_1"));
        assert!(!rt.check_or_insert_idempotency("msg_key_1"));
        assert_eq!(rt.get_account_vault_telemetry()["vaultBackend"], "sqlite-wal");

        let _ = std::fs::remove_dir_all(&dir);
    }
}
