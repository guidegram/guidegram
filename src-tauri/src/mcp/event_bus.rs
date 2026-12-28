use crate::mtproto::mappers::is_peer_match;
use futures_util::future::BoxFuture;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::{HashMap, HashSet, VecDeque};
use std::sync::{Arc, Mutex, RwLock};
use tokio::sync::broadcast;
use tokio::time::{Duration, Instant};

const DEFAULT_MAX_BUFFER_SIZE: usize = 5000;
const DEFAULT_MAX_AGE_MS: i64 = 24 * 60 * 60 * 1000;
const MAX_WATCHER_BUFFER_SIZE: usize = 1000;
const BROADCAST_CAPACITY: usize = 1024;

pub type SendTypingCallback =
    Arc<dyn Fn(String, String) -> BoxFuture<'static, ()> + Send + Sync>;

pub type AutoDownloadCallback =
    Arc<dyn Fn(String, String, i32, Option<String>) -> BoxFuture<'static, Option<String>> + Send + Sync>;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct McpLiveEvent {
    pub id: u64,
    pub timestamp: i64,
    #[serde(rename = "type")]
    pub event_type: String,
    pub raw_event: String,
    pub account_id: String,
    pub chat_id: String,
    pub payload: Value,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub message: Option<Value>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_burst_merged: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub merged_count: Option<usize>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub merged_text: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct McpWatcherFilter {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub chat_ids: Option<Vec<String>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub chat_id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub account_ids: Option<Vec<String>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub account_id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub event_types: Option<Vec<String>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub keywords: Option<Vec<String>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub regex: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub media_types: Option<Vec<String>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub extensions: Option<Vec<String>>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct McpWatcherCapturedItem {
    pub cursor: u64,
    pub event: McpLiveEvent,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub downloaded_path: Option<String>,
    pub captured_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum McpWatcherAction {
    Buffer,
    AutoDownload,
}

impl Default for McpWatcherAction {
    fn default() -> Self {
        Self::Buffer
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum McpWatcherStatus {
    Active,
    Expired,
    Stopped,
}

#[derive(Debug, Clone)]
struct McpWatcher {
    id: String,
    name: String,
    created_at: i64,
    expires_at: i64,
    duration_seconds: u64,
    filter: McpWatcherFilter,
    action: McpWatcherAction,
    download_dir: Option<String>,
    status: McpWatcherStatus,
    buffer: VecDeque<McpWatcherCapturedItem>,
    cursor_counter: u64,
    total_captured: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct McpWatcherSummary {
    pub watcher_id: String,
    pub name: String,
    pub status: McpWatcherStatus,
    pub duration_seconds: u64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub created_at: Option<i64>,
    pub expires_at: i64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub total_captured: Option<u64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub filter: Option<McpWatcherFilter>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub action: Option<McpWatcherAction>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub buffer_size: Option<usize>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct McpWatcherFeedResult {
    pub watcher_id: String,
    pub items: Vec<McpWatcherCapturedItem>,
    pub total_captured: u64,
    pub is_active: bool,
    pub expires_at: i64,
}

#[derive(Debug, Clone, Default)]
pub struct EventQueryOptions {
    pub since_event_id: Option<u64>,
    pub chat_id: Option<String>,
    pub account_id: Option<String>,
    pub types: Option<Vec<String>>,
    pub limit: Option<usize>,
}

#[derive(Debug, Clone)]
pub struct McpWaiterOptions {
    pub chat_id: Option<String>,
    pub account_id: Option<String>,
    pub event_types: Vec<String>,
    pub timeout_seconds: u64,
    pub indicate_typing: bool,
    pub since_event_id: Option<u64>,
    pub debounce_burst_ms: u64,
}

impl Default for McpWaiterOptions {
    fn default() -> Self {
        Self {
            chat_id: None,
            account_id: None,
            event_types: vec!["new_message".to_string()],
            timeout_seconds: 30,
            indicate_typing: false,
            since_event_id: None,
            debounce_burst_ms: 2500,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct McpWaitResult {
    pub timed_out: bool,
    pub events: Vec<McpLiveEvent>,
}

#[derive(Debug, Clone)]
pub struct CreateWatcherParams {
    pub name: String,
    pub duration_seconds: Option<u64>,
    pub filter: Option<McpWatcherFilter>,
    pub action: McpWatcherAction,
    pub download_dir: Option<String>,
}

struct BusState {
    ring_buffer: VecDeque<McpLiveEvent>,
    next_event_id: u64,
    watchers: HashMap<String, McpWatcher>,
}

pub struct McpEventBus {
    max_buffer_size: usize,
    max_age_ms: i64,
    state: Mutex<BusState>,
    tx: broadcast::Sender<McpLiveEvent>,
    send_typing_cb: RwLock<Option<SendTypingCallback>>,
    auto_download_cb: RwLock<Option<AutoDownloadCallback>>,
}

impl McpEventBus {
    pub fn new() -> Arc<Self> {
        Self::with_limits(DEFAULT_MAX_BUFFER_SIZE, DEFAULT_MAX_AGE_MS)
    }

    pub fn with_limits(max_buffer_size: usize, max_age_ms: i64) -> Arc<Self> {
        let (tx, _) = broadcast::channel(BROADCAST_CAPACITY);
        Arc::new(Self {
            max_buffer_size: max_buffer_size.max(1),
            max_age_ms: max_age_ms.max(1),
            state: Mutex::new(BusState {
                ring_buffer: VecDeque::with_capacity(max_buffer_size.min(512)),
                next_event_id: 1,
                watchers: HashMap::new(),
            }),
            tx,
            send_typing_cb: RwLock::new(None),
            auto_download_cb: RwLock::new(None),
        })
    }

    pub fn set_send_typing_callback(&self, cb: SendTypingCallback) {
        if let Ok(mut guard) = self.send_typing_cb.write() {
            *guard = Some(cb);
        }
    }

    pub fn set_auto_download_callback(&self, cb: AutoDownloadCallback) {
        if let Ok(mut guard) = self.auto_download_cb.write() {
            *guard = Some(cb);
        }
    }

    pub fn dispatch(self: &Arc<Self>, raw_event: &str, payload: Value) -> McpLiveEvent {
        let now_ms = chrono::Utc::now().timestamp_millis();
        let normalized_type = normalize_event_type(raw_event);

        let account_id = extract_str_field(&payload, &["accountId", "account_id"])
            .or_else(|| {
                payload
                    .get("message")
                    .and_then(|m| extract_str_field(m, &["accountId", "account_id"]))
            })
            .unwrap_or_default();

        let chat_id = extract_str_field(&payload, &["chatId", "chat_id", "peerId", "peer_id", "userId", "user_id"])
            .or_else(|| {
                payload
                    .get("message")
                    .and_then(|m| extract_str_field(m, &["chatId", "chat_id"]))
            })
            .unwrap_or_default();

        let message = payload.get("message").cloned().filter(|v| !v.is_null());

        let mut auto_downloads: Vec<(String, u64, String, String, i32, Option<String>)> = Vec::new();

        let live_event = {
            let mut guard = self.state.lock().unwrap_or_else(|e| e.into_inner());
            let id = guard.next_event_id;
            guard.next_event_id = guard.next_event_id.saturating_add(1);

            let live_event = McpLiveEvent {
                id,
                timestamp: now_ms,
                event_type: normalized_type,
                raw_event: raw_event.to_string(),
                account_id,
                chat_id,
                payload,
                message,
                is_burst_merged: None,
                merged_count: None,
                merged_text: None,
            };

            guard.ring_buffer.push_back(live_event.clone());
            enforce_buffer_limits(&mut guard.ring_buffer, self.max_buffer_size, self.max_age_ms, now_ms);

            // Process active watchers
            let has_auto_dl = self
                .auto_download_cb
                .read()
                .ok()
                .is_some_and(|g| g.is_some());

            for watcher in guard.watchers.values_mut() {
                if now_ms > watcher.expires_at {
                    watcher.status = McpWatcherStatus::Expired;
                    continue;
                }
                if watcher.status != McpWatcherStatus::Active {
                    continue;
                }
                if matches_watcher_filter(&live_event, &watcher.filter) {
                    watcher.cursor_counter = watcher.cursor_counter.saturating_add(1);
                    let cursor = watcher.cursor_counter;
                    watcher.total_captured = watcher.total_captured.saturating_add(1);
                    watcher.buffer.push_back(McpWatcherCapturedItem {
                        cursor,
                        event: live_event.clone(),
                        downloaded_path: None,
                        captured_at: now_ms,
                    });
                    while watcher.buffer.len() > MAX_WATCHER_BUFFER_SIZE {
                        watcher.buffer.pop_front();
                    }

                    if watcher.action == McpWatcherAction::AutoDownload && has_auto_dl {
                        let msg_id = live_event
                            .message
                            .as_ref()
                            .and_then(|m| m.get("id"))
                            .and_then(|v| v.as_i64())
                            .or_else(|| {
                                live_event
                                    .payload
                                    .get("messageId")
                                    .and_then(|v| v.as_i64())
                            })
                            .and_then(|id| i32::try_from(id).ok());

                        if let Some(mid) = msg_id {
                            if !live_event.chat_id.is_empty() {
                                auto_downloads.push((
                                    watcher.id.clone(),
                                    cursor,
                                    live_event.account_id.clone(),
                                    live_event.chat_id.clone(),
                                    mid,
                                    watcher.download_dir.clone(),
                                ));
                            }
                        }
                    }
                }
            }

            live_event
        };

        // Spawn any async auto-downloads outside the bus mutex
        if !auto_downloads.is_empty() {
            let cb_opt = self.auto_download_cb.read().ok().and_then(|g| g.clone());
            if let Some(cb) = cb_opt {
                for (watcher_id, cursor, acc_id, chat_id, msg_id, dl_dir) in auto_downloads {
                    let bus = Arc::clone(self);
                    let cb = Arc::clone(&cb);
                    if let Ok(handle) = tokio::runtime::Handle::try_current() {
                        handle.spawn(async move {
                            if let Some(path) = cb(acc_id, chat_id, msg_id, dl_dir).await {
                                bus.set_watcher_downloaded_path(&watcher_id, cursor, path);
                            }
                        });
                    }
                }
            }
        }

        // Notify live waiters
        let _ = self.tx.send(live_event.clone());
        live_event
    }

    fn set_watcher_downloaded_path(&self, watcher_id: &str, cursor: u64, path: String) {
        let mut guard = self.state.lock().unwrap_or_else(|e| e.into_inner());
        if let Some(watcher) = guard.watchers.get_mut(watcher_id) {
            if let Some(item) = watcher.buffer.iter_mut().find(|i| i.cursor == cursor) {
                item.downloaded_path = Some(path);
            }
        }
    }

    pub fn get_recent_events(&self, options: &EventQueryOptions) -> Vec<McpLiveEvent> {
        let now_ms = chrono::Utc::now().timestamp_millis();
        let mut guard = self.state.lock().unwrap_or_else(|e| e.into_inner());
        enforce_buffer_limits(
            &mut guard.ring_buffer,
            self.max_buffer_size,
            self.max_age_ms,
            now_ms,
        );

        let mut filtered: Vec<McpLiveEvent> = guard
            .ring_buffer
            .iter()
            .filter(|ev| {
                if let Some(since_id) = options.since_event_id {
                    if ev.id <= since_id {
                        return false;
                    }
                }
                if let Some(ref target_chat) = options.chat_id {
                    let trimmed = target_chat.trim();
                    if !trimmed.is_empty() && !is_chat_match(&ev.chat_id, trimmed) {
                        return false;
                    }
                }
                if let Some(ref target_acc) = options.account_id {
                    let trimmed = target_acc.trim();
                    if !trimmed.is_empty() && ev.account_id != trimmed {
                        return false;
                    }
                }
                if let Some(ref types) = options.types {
                    if !matches_event_types(&ev.event_type, types) {
                        return false;
                    }
                }
                true
            })
            .cloned()
            .collect();

        if let Some(limit) = options.limit {
            if limit > 0 && filtered.len() > limit {
                let start = filtered.len() - limit;
                filtered = filtered.split_off(start);
            }
        }

        filtered
    }

    pub async fn wait_for_events(
        self: &Arc<Self>,
        options: McpWaiterOptions,
    ) -> McpWaitResult {
        let bounded_timeout = options.timeout_seconds.clamp(1, 120);
        let event_types = if options.event_types.is_empty() {
            vec!["new_message".to_string()]
        } else {
            options.event_types.clone()
        };

        // Subscribe BEFORE checking the ring buffer so no events are missed
        let mut rx = self.tx.subscribe();

        if let Some(since_id) = options.since_event_id {
            let existing = self.get_recent_events(&EventQueryOptions {
                since_event_id: Some(since_id),
                chat_id: options.chat_id.clone(),
                account_id: options.account_id.clone(),
                types: Some(event_types.clone()),
                limit: None,
            });
            if !existing.is_empty() {
                let mut merged = existing;
                merge_burst_events(&mut merged);
                return McpWaitResult {
                    timed_out: false,
                    events: merged,
                };
            }
        }

        let min_event_id = options.since_event_id.unwrap_or_else(|| {
            let guard = self.state.lock().unwrap_or_else(|e| e.into_inner());
            guard.next_event_id.saturating_sub(1)
        });

        let target_chat = options
            .chat_id
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(str::to_string);
        let target_acc = options
            .account_id
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(str::to_string);

        // Optional typing indicator background loop
        struct TypingGuard(Option<tokio::task::JoinHandle<()>>);
        impl Drop for TypingGuard {
            fn drop(&mut self) {
                if let Some(handle) = self.0.take() {
                    handle.abort();
                }
            }
        }

        let typing_handle = if options.indicate_typing {
            if let Some(ref chat) = target_chat {
                let cb_opt = self.send_typing_cb.read().ok().and_then(|g| g.clone());
                if let Some(cb) = cb_opt {
                    let acc = target_acc.clone().unwrap_or_default();
                    let ch = chat.clone();
                    Some(tokio::spawn(async move {
                        cb(acc.clone(), ch.clone()).await;
                        let mut interval = tokio::time::interval(Duration::from_millis(4500));
                        interval.tick().await;
                        loop {
                            interval.tick().await;
                            cb(acc.clone(), ch.clone()).await;
                        }
                    }))
                } else {
                    None
                }
            } else {
                None
            }
        } else {
            None
        };
        let _typing_guard = TypingGuard(typing_handle);

        let overall_deadline = Instant::now() + Duration::from_secs(bounded_timeout);
        let mut burst_deadline: Option<Instant> = None;
        let mut collected: Vec<McpLiveEvent> = Vec::new();
        let mut last_seen_id = min_event_id;

        loop {
            let sleep_until_overall = tokio::time::sleep_until(overall_deadline);
            let sleep_until_burst = async {
                match burst_deadline {
                    Some(d) => tokio::time::sleep_until(d).await,
                    None => std::future::pending::<()>().await,
                }
            };

            tokio::select! {
                biased;
                _ = sleep_until_burst => {
                    break;
                }
                _ = sleep_until_overall => {
                    break;
                }
                recv = rx.recv() => {
                    match recv {
                        Ok(ev) => {
                            if ev.id <= last_seen_id {
                                continue;
                            }
                            last_seen_id = ev.id;
                            if !matches_waiter_scope(&ev, target_acc.as_deref(), target_chat.as_deref()) {
                                continue;
                            }

                            if matches_event_types(&ev.event_type, &event_types) {
                                let is_burst_msg = ev.event_type == "new_message" && options.debounce_burst_ms > 0;
                                collected.push(ev);
                                if is_burst_msg {
                                    burst_deadline = Some(
                                        (Instant::now() + Duration::from_millis(options.debounce_burst_ms))
                                            .min(overall_deadline)
                                    );
                                } else if burst_deadline.is_none() {
                                    break;
                                }
                            } else if ev.event_type == "typing" && burst_deadline.is_some() && options.debounce_burst_ms > 0 {
                                burst_deadline = Some(
                                    (Instant::now() + Duration::from_millis(options.debounce_burst_ms))
                                        .min(overall_deadline)
                                );
                            }
                        }
                        Err(broadcast::error::RecvError::Lagged(_)) => {
                            let missed = self.get_recent_events(&EventQueryOptions {
                                since_event_id: Some(last_seen_id),
                                chat_id: target_chat.clone(),
                                account_id: target_acc.clone(),
                                types: Some(event_types.clone()),
                                limit: None,
                            });
                            for ev in missed {
                                last_seen_id = last_seen_id.max(ev.id);
                                let is_burst_msg = ev.event_type == "new_message" && options.debounce_burst_ms > 0;
                                collected.push(ev);
                                if is_burst_msg {
                                    burst_deadline = Some(
                                        (Instant::now() + Duration::from_millis(options.debounce_burst_ms))
                                            .min(overall_deadline)
                                    );
                                }
                            }
                            if !collected.is_empty() && burst_deadline.is_none() {
                                break;
                            }
                        }
                        Err(broadcast::error::RecvError::Closed) => break,
                    }
                }
            }
        }

        let timed_out = collected.is_empty();
        merge_burst_events(&mut collected);
        McpWaitResult {
            timed_out,
            events: collected,
        }
    }

    pub fn create_watcher(&self, params: CreateWatcherParams) -> McpWatcherSummary {
        let duration = params.duration_seconds.unwrap_or(1800).clamp(1, 7200);
        let now_ms = chrono::Utc::now().timestamp_millis();
        let expires_at = now_ms + (duration as i64) * 1000;
        let rand_suffix: u32 = rand::random::<u32>() & 0x00ff_ffff;
        let watcher_id = format!("watcher_{now_ms}_{rand_suffix:06x}");
        let name = if params.name.trim().is_empty() {
            "Watcher".to_string()
        } else {
            params.name.trim().to_string()
        };

        let watcher = McpWatcher {
            id: watcher_id.clone(),
            name: name.clone(),
            created_at: now_ms,
            expires_at,
            duration_seconds: duration,
            filter: params.filter.unwrap_or_default(),
            action: params.action,
            download_dir: params.download_dir,
            status: McpWatcherStatus::Active,
            buffer: VecDeque::new(),
            cursor_counter: 0,
            total_captured: 0,
        };

        let mut guard = self.state.lock().unwrap_or_else(|e| e.into_inner());
        guard.watchers.insert(watcher_id.clone(), watcher);

        McpWatcherSummary {
            watcher_id,
            name,
            status: McpWatcherStatus::Active,
            duration_seconds: duration,
            created_at: Some(now_ms),
            expires_at,
            total_captured: None,
            filter: None,
            action: None,
            buffer_size: None,
        }
    }

    pub fn get_watcher_feed(
        &self,
        watcher_id: &str,
        since_cursor: Option<u64>,
        clear_after_read: bool,
    ) -> Result<McpWatcherFeedResult, String> {
        let now_ms = chrono::Utc::now().timestamp_millis();
        let mut guard = self.state.lock().unwrap_or_else(|e| e.into_inner());
        let watcher = guard
            .watchers
            .get_mut(watcher_id)
            .ok_or_else(|| format!("Watcher not found with ID '{watcher_id}'"))?;

        if now_ms > watcher.expires_at && watcher.status == McpWatcherStatus::Active {
            watcher.status = McpWatcherStatus::Expired;
        }

        let items: Vec<McpWatcherCapturedItem> = watcher
            .buffer
            .iter()
            .filter(|item| match since_cursor {
                Some(c) => item.cursor > c,
                None => true,
            })
            .cloned()
            .collect();

        if clear_after_read && !items.is_empty() {
            let returned: HashSet<u64> = items.iter().map(|i| i.cursor).collect();
            watcher.buffer.retain(|i| !returned.contains(&i.cursor));
        }

        let is_active =
            watcher.status == McpWatcherStatus::Active && now_ms <= watcher.expires_at;

        Ok(McpWatcherFeedResult {
            watcher_id: watcher_id.to_string(),
            items,
            total_captured: watcher.total_captured,
            is_active,
            expires_at: watcher.expires_at,
        })
    }

    pub fn list_watchers(&self) -> Vec<McpWatcherSummary> {
        let now_ms = chrono::Utc::now().timestamp_millis();
        let mut guard = self.state.lock().unwrap_or_else(|e| e.into_inner());
        let mut out = Vec::with_capacity(guard.watchers.len());
        for w in guard.watchers.values_mut() {
            if now_ms > w.expires_at && w.status == McpWatcherStatus::Active {
                w.status = McpWatcherStatus::Expired;
            }
            out.push(McpWatcherSummary {
                watcher_id: w.id.clone(),
                name: w.name.clone(),
                status: w.status.clone(),
                duration_seconds: w.duration_seconds,
                created_at: Some(w.created_at),
                expires_at: w.expires_at,
                total_captured: Some(w.total_captured),
                filter: Some(w.filter.clone()),
                action: Some(w.action.clone()),
                buffer_size: Some(w.buffer.len()),
            });
        }
        out
    }

    pub fn delete_watcher(&self, watcher_id: &str) -> bool {
        let mut guard = self.state.lock().unwrap_or_else(|e| e.into_inner());
        guard.watchers.remove(watcher_id).is_some()
    }

    pub fn clear(&self) {
        let mut guard = self.state.lock().unwrap_or_else(|e| e.into_inner());
        guard.ring_buffer.clear();
        guard.watchers.clear();
        guard.next_event_id = 1;
    }
}

pub fn normalize_event_type(raw_event: &str) -> String {
    match raw_event {
        "telegram:new-message" => "new_message".to_string(),
        "telegram:user-typing" => "typing".to_string(),
        "telegram:message-edited" => "message_edited".to_string(),
        "telegram:reaction-updated" => "reaction".to_string(),
        "telegram:message-deleted" => "message_deleted".to_string(),
        "telegram:read-outbox" | "telegram:read-history" => "read_history".to_string(),
        other => other
            .strip_prefix("telegram:")
            .unwrap_or(other)
            .replace('-', "_"),
    }
}

fn matches_event_types(event_type: &str, requested: &[String]) -> bool {
    if requested.is_empty() || requested.iter().any(|t| t == "all") {
        return true;
    }
    requested.iter().any(|req| {
        let r = req.trim();
        if r == event_type {
            return true;
        }
        // Compatibility alias between "read" (TS enum) and "read_history"
        (r == "read" || r == "read_history")
            && (event_type == "read" || event_type == "read_history")
    })
}

fn matches_waiter_scope(
    ev: &McpLiveEvent,
    target_account: Option<&str>,
    target_chat: Option<&str>,
) -> bool {
    if let Some(acc) = target_account {
        if !ev.account_id.is_empty() && ev.account_id != acc {
            return false;
        }
    }
    if let Some(chat) = target_chat {
        if !is_chat_match(&ev.chat_id, chat) {
            return false;
        }
    }
    true
}

fn enforce_buffer_limits(
    buf: &mut VecDeque<McpLiveEvent>,
    max_size: usize,
    max_age_ms: i64,
    now_ms: i64,
) {
    while buf.len() > max_size {
        buf.pop_front();
    }
    let cutoff = now_ms - max_age_ms;
    while let Some(front) = buf.front() {
        if front.timestamp < cutoff {
            buf.pop_front();
        } else {
            break;
        }
    }
}

fn merge_burst_events(events: &mut [McpLiveEvent]) {
    if events.len() <= 1 {
        return;
    }
    let mut texts: Vec<String> = Vec::new();
    let mut first_idx: Option<usize> = None;

    for (idx, ev) in events.iter().enumerate() {
        if ev.event_type == "new_message" {
            let txt = ev
                .message
                .as_ref()
                .and_then(|m| m.get("text"))
                .and_then(|v| v.as_str())
                .or_else(|| {
                    ev.payload
                        .get("message")
                        .and_then(|m| m.get("text"))
                        .and_then(|v| v.as_str())
                })
                .unwrap_or("");
            if !txt.is_empty() {
                if first_idx.is_none() {
                    first_idx = Some(idx);
                }
                texts.push(txt.to_string());
            }
        }
    }

    if texts.len() > 1 {
        if let Some(idx) = first_idx {
            events[idx].is_burst_merged = Some(true);
            events[idx].merged_count = Some(texts.len());
            events[idx].merged_text = Some(texts.join("\n"));
        }
    }
}

pub fn matches_watcher_filter(event: &McpLiveEvent, filter: &McpWatcherFilter) -> bool {
    // 1. Account IDs
    let mut acc_filters: Vec<&str> = Vec::new();
    if let Some(ref ids) = filter.account_ids {
        for id in ids {
            let t = id.trim();
            if !t.is_empty() {
                acc_filters.push(t);
            }
        }
    }
    if let Some(ref single) = filter.account_id {
        let t = single.trim();
        if !t.is_empty() {
            acc_filters.push(t);
        }
    }
    if !acc_filters.is_empty() && !acc_filters.iter().any(|a| *a == event.account_id) {
        return false;
    }

    // 2. Event Types
    if let Some(ref ev_types) = filter.event_types {
        if !ev_types.is_empty() && !matches_event_types(&event.event_type, ev_types) {
            return false;
        }
    }

    // 3. Chat IDs
    let mut chat_filters: Vec<&str> = Vec::new();
    if let Some(ref ids) = filter.chat_ids {
        for id in ids {
            let t = id.trim();
            if !t.is_empty() {
                chat_filters.push(t);
            }
        }
    }
    if let Some(ref single) = filter.chat_id {
        let t = single.trim();
        if !t.is_empty() {
            chat_filters.push(t);
        }
    }
    if !chat_filters.is_empty() && !chat_filters.iter().any(|c| is_chat_match(&event.chat_id, c)) {
        return false;
    }

    let msg_obj = event.message.as_ref().unwrap_or(&event.payload);
    let text = msg_obj
        .get("text")
        .or_else(|| msg_obj.get("caption"))
        .or_else(|| event.payload.get("text"))
        .and_then(|v| v.as_str())
        .unwrap_or("");

    // 4. Keywords (case-insensitive)
    if let Some(ref keywords) = filter.keywords {
        if !keywords.is_empty() {
            let lower_text = text.to_lowercase();
            let matched = keywords.iter().any(|kw| {
                let needle = kw.trim().to_lowercase();
                !needle.is_empty() && lower_text.contains(&needle)
            });
            if !matched {
                return false;
            }
        }
    }

    // 5. Regex (zero-dep case-insensitive pattern matcher)
    if let Some(ref pat) = filter.regex {
        let trimmed = pat.trim();
        if !trimmed.is_empty() && !regex_is_match_ci(trimmed, text) {
            return false;
        }
    }

    // 6. Media Types
    if let Some(ref media_types) = filter.media_types {
        if !media_types.is_empty() {
            let ev_media = msg_obj
                .get("mediaType")
                .or_else(|| event.payload.get("mediaType"))
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .to_lowercase();
            let matched = media_types
                .iter()
                .any(|mt| mt.trim().to_lowercase() == ev_media);
            if !matched {
                return false;
            }
        }
    }

    // 7. Extensions
    if let Some(ref extensions) = filter.extensions {
        if !extensions.is_empty() {
            let file_name = msg_obj
                .get("mediaFileName")
                .or_else(|| msg_obj.get("fileName"))
                .or_else(|| msg_obj.get("filePath"))
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .to_lowercase();
            let matched = extensions.iter().any(|ext| {
                let clean = ext.trim().trim_start_matches('.').to_lowercase();
                !clean.is_empty() && file_name.ends_with(&format!(".{clean}"))
            });
            if !matched {
                return false;
            }
        }
    }

    true
}

fn is_chat_match(chat_id_1: &str, chat_id_2: &str) -> bool {
    let s1 = chat_id_1.trim();
    let s2 = chat_id_2.trim();
    if s1.is_empty() || s2.is_empty() {
        return false;
    }
    if s1 == s2 {
        return true;
    }
    is_peer_match(s1, s2)
}

fn extract_str_field(val: &Value, keys: &[&str]) -> Option<String> {
    let obj = val.as_object()?;
    for key in keys {
        if let Some(v) = obj.get(*key) {
            match v {
                Value::String(s) if !s.is_empty() => return Some(s.clone()),
                Value::Number(n) => return Some(n.to_string()),
                _ => {}
            }
        }
    }
    None
}

// Lightweight, zero-dependency case-insensitive regex matcher supporting:
// literals, '.', '^', '$', '|', '*', '+', '?', '[...]', escapes (\d, \w, \s, \., etc.), and '(...)' groups.
fn regex_is_match_ci(pattern: &str, text: &str) -> bool {
    let mut pat = pattern;
    if let Some(rest) = pat.strip_prefix("(?i)") {
        pat = rest;
    }
    let text_chars: Vec<char> = text.chars().flat_map(|c| c.to_lowercase()).collect();
    let alts = split_top_level_alternations(pat);
    for alt in alts {
        let Some(tokens) = compile_regex_tokens(&alt) else {
            return false;
        };
        if match_alt(&tokens, &text_chars) {
            return true;
        }
    }
    false
}

#[derive(Clone)]
enum RegexAtom {
    Any,
    Literal(char),
    Digit,
    Word,
    Space,
    Class { negated: bool, chars: Vec<(char, char)> },
    Group(Vec<Vec<RegexToken>>),
}

#[derive(Clone)]
enum Quantifier {
    One,
    ZeroOrOne,
    ZeroOrMore,
    OneOrMore,
}

#[derive(Clone)]
struct RegexToken {
    atom: RegexAtom,
    quant: Quantifier,
}

fn split_top_level_alternations(pat: &str) -> Vec<String> {
    let mut out = Vec::new();
    let mut cur = String::new();
    let mut depth = 0usize;
    let mut in_class = false;
    let mut escaped = false;

    for ch in pat.chars() {
        if escaped {
            cur.push(ch);
            escaped = false;
            continue;
        }
        if ch == '\\' {
            cur.push(ch);
            escaped = true;
            continue;
        }
        if in_class {
            cur.push(ch);
            if ch == ']' {
                in_class = false;
            }
            continue;
        }
        match ch {
            '[' => {
                in_class = true;
                cur.push(ch);
            }
            '(' => {
                depth += 1;
                cur.push(ch);
            }
            ')' => {
                depth = depth.saturating_sub(1);
                cur.push(ch);
            }
            '|' if depth == 0 => {
                out.push(std::mem::take(&mut cur));
            }
            _ => cur.push(ch),
        }
    }
    out.push(cur);
    out
}

#[derive(Clone)]
struct CompiledBranch {
    anchor_start: bool,
    anchor_end: bool,
    tokens: Vec<RegexToken>,
}

fn compile_regex_tokens(pat: &str) -> Option<CompiledBranch> {
    let mut chars: Vec<char> = pat.chars().collect();
    let mut anchor_start = false;
    let mut anchor_end = false;
    if chars.first() == Some(&'^') {
        anchor_start = true;
        chars.remove(0);
    }
    if chars.last() == Some(&'$') && !(chars.len() >= 2 && chars[chars.len() - 2] == '\\') {
        anchor_end = true;
        chars.pop();
    }

    let mut tokens = Vec::new();
    let mut i = 0usize;
    while i < chars.len() {
        let atom = match chars[i] {
            '.' => {
                i += 1;
                RegexAtom::Any
            }
            '\\' => {
                i += 1;
                if i >= chars.len() {
                    return None;
                }
                let esc = chars[i];
                i += 1;
                match esc {
                    'd' => RegexAtom::Digit,
                    'w' => RegexAtom::Word,
                    's' => RegexAtom::Space,
                    other => RegexAtom::Literal(other.to_lowercase().next().unwrap_or(other)),
                }
            }
            '[' => {
                i += 1;
                let mut negated = false;
                if i < chars.len() && chars[i] == '^' {
                    negated = true;
                    i += 1;
                }
                let mut ranges = Vec::new();
                while i < chars.len() && chars[i] != ']' {
                    let start = if chars[i] == '\\' && i + 1 < chars.len() {
                        i += 1;
                        let c = chars[i];
                        i += 1;
                        c
                    } else {
                        let c = chars[i];
                        i += 1;
                        c
                    };
                    if i + 1 < chars.len() && chars[i] == '-' && chars[i + 1] != ']' {
                        i += 1;
                        let end = chars[i];
                        i += 1;
                        ranges.push((
                            start.to_lowercase().next().unwrap_or(start),
                            end.to_lowercase().next().unwrap_or(end),
                        ));
                    } else {
                        let lc = start.to_lowercase().next().unwrap_or(start);
                        ranges.push((lc, lc));
                    }
                }
                if i >= chars.len() || chars[i] != ']' {
                    return None;
                }
                i += 1;
                RegexAtom::Class {
                    negated,
                    chars: ranges,
                }
            }
            '(' => {
                i += 1;
                let start = i;
                let mut depth = 1usize;
                let mut in_cls = false;
                let mut esc = false;
                while i < chars.len() && depth > 0 {
                    if esc {
                        esc = false;
                    } else if chars[i] == '\\' {
                        esc = true;
                    } else if in_cls {
                        if chars[i] == ']' {
                            in_cls = false;
                        }
                    } else if chars[i] == '[' {
                        in_cls = true;
                    } else if chars[i] == '(' {
                        depth += 1;
                    } else if chars[i] == ')' {
                        depth -= 1;
                        if depth == 0 {
                            break;
                        }
                    }
                    i += 1;
                }
                if depth != 0 {
                    return None;
                }
                let inner: String = chars[start..i].iter().collect();
                i += 1;
                let mut group_branches = Vec::new();
                for alt in split_top_level_alternations(&inner) {
                    let b = compile_regex_tokens(&alt)?;
                    group_branches.push(b.tokens);
                }
                RegexAtom::Group(group_branches)
            }
            c => {
                i += 1;
                RegexAtom::Literal(c.to_lowercase().next().unwrap_or(c))
            }
        };

        let quant = if i < chars.len() {
            match chars[i] {
                '?' => {
                    i += 1;
                    Quantifier::ZeroOrOne
                }
                '*' => {
                    i += 1;
                    Quantifier::ZeroOrMore
                }
                '+' => {
                    i += 1;
                    Quantifier::OneOrMore
                }
                _ => Quantifier::One,
            }
        } else {
            Quantifier::One
        };

        tokens.push(RegexToken { atom, quant });
    }

    Some(CompiledBranch {
        anchor_start,
        anchor_end,
        tokens,
    })
}

fn atom_matches_char(atom: &RegexAtom, ch: char) -> bool {
    match atom {
        RegexAtom::Any => ch != '\n',
        RegexAtom::Literal(c) => *c == ch,
        RegexAtom::Digit => ch.is_ascii_digit(),
        RegexAtom::Word => ch.is_alphanumeric() || ch == '_',
        RegexAtom::Space => ch.is_whitespace(),
        RegexAtom::Class { negated, chars } => {
            let hit = chars.iter().any(|(a, b)| ch >= *a && ch <= *b);
            if *negated { !hit } else { hit }
        }
        RegexAtom::Group(_) => false,
    }
}

fn match_tokens_at(
    tokens: &[RegexToken],
    pos: usize,
    text: &[char],
    require_end: bool,
    budget: &mut usize,
) -> bool {
    if *budget == 0 {
        return false;
    }
    *budget -= 1;

    let Some((first, rest)) = tokens.split_first() else {
        return !require_end || pos == text.len();
    };

    if let RegexAtom::Group(branches) = &first.atom {
        match first.quant {
            Quantifier::One => {
                for br in branches {
                    let mut combined = br.clone();
                    combined.extend_from_slice(rest);
                    if match_tokens_at(&combined, pos, text, require_end, budget) {
                        return true;
                    }
                }
                return false;
            }
            Quantifier::ZeroOrOne => {
                for br in branches {
                    let mut combined = br.clone();
                    combined.extend_from_slice(rest);
                    if match_tokens_at(&combined, pos, text, require_end, budget) {
                        return true;
                    }
                }
                return match_tokens_at(rest, pos, text, require_end, budget);
            }
            Quantifier::ZeroOrMore => {
                if match_tokens_at(rest, pos, text, require_end, budget) {
                    return true;
                }
                for br in branches {
                    if br.is_empty() {
                        continue;
                    }
                    let mut combined = br.clone();
                    combined.push(first.clone());
                    combined.extend_from_slice(rest);
                    if match_tokens_at(&combined, pos, text, require_end, budget) {
                        return true;
                    }
                }
                return false;
            }
            Quantifier::OneOrMore => {
                for br in branches {
                    let mut combined = br.clone();
                    combined.push(RegexToken {
                        atom: first.atom.clone(),
                        quant: Quantifier::ZeroOrMore,
                    });
                    combined.extend_from_slice(rest);
                    if match_tokens_at(&combined, pos, text, require_end, budget) {
                        return true;
                    }
                }
                return false;
            }
        }
    }

    match first.quant {
        Quantifier::One => {
            pos < text.len()
                && atom_matches_char(&first.atom, text[pos])
                && match_tokens_at(rest, pos + 1, text, require_end, budget)
        }
        Quantifier::ZeroOrOne => {
            (pos < text.len()
                && atom_matches_char(&first.atom, text[pos])
                && match_tokens_at(rest, pos + 1, text, require_end, budget))
                || match_tokens_at(rest, pos, text, require_end, budget)
        }
        Quantifier::ZeroOrMore => {
            let mut end = pos;
            while end < text.len() && atom_matches_char(&first.atom, text[end]) {
                end += 1;
            }
            for k in (pos..=end).rev() {
                if match_tokens_at(rest, k, text, require_end, budget) {
                    return true;
                }
            }
            false
        }
        Quantifier::OneOrMore => {
            if pos >= text.len() || !atom_matches_char(&first.atom, text[pos]) {
                return false;
            }
            let mut end = pos + 1;
            while end < text.len() && atom_matches_char(&first.atom, text[end]) {
                end += 1;
            }
            for k in ((pos + 1)..=end).rev() {
                if match_tokens_at(rest, k, text, require_end, budget) {
                    return true;
                }
            }
            false
        }
    }
}

fn match_alt(branch: &CompiledBranch, text: &[char]) -> bool {
    let mut budget = 20_000usize;
    if branch.anchor_start {
        return match_tokens_at(&branch.tokens, 0, text, branch.anchor_end, &mut budget);
    }
    for start in 0..=text.len() {
        if match_tokens_at(&branch.tokens, start, text, branch.anchor_end, &mut budget) {
            return true;
        }
    }
    false
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn test_ring_buffer_monotonic_ids_and_eviction() {
        let bus = McpEventBus::with_limits(3, 60_000);
        let e1 = bus.dispatch(
            "telegram:new-message",
            json!({ "accountId": "1", "chatId": "10", "message": { "id": 1, "text": "a" } }),
        );
        let e2 = bus.dispatch(
            "telegram:message-edited",
            json!({ "accountId": "1", "chatId": "10", "message": { "id": 2, "text": "b" } }),
        );
        let e3 = bus.dispatch(
            "telegram:message-deleted",
            json!({ "accountId": "1", "chatId": "10" }),
        );
        let e4 = bus.dispatch(
            "telegram:user-status",
            json!({ "accountId": "1", "userId": "22" }),
        );

        assert_eq!(e1.id, 1);
        assert_eq!(e1.event_type, "new_message");
        assert_eq!(e2.id, 2);
        assert_eq!(e2.event_type, "message_edited");
        assert_eq!(e3.id, 3);
        assert_eq!(e3.event_type, "message_deleted");
        assert_eq!(e4.id, 4);
        assert_eq!(e4.event_type, "user_status");
        assert_eq!(e4.chat_id, "22");

        let all = bus.get_recent_events(&EventQueryOptions::default());
        assert_eq!(all.len(), 3);
        assert_eq!(all[0].id, 2);
        assert_eq!(all[2].id, 4);

        let since = bus.get_recent_events(&EventQueryOptions {
            since_event_id: Some(2),
            ..Default::default()
        });
        assert_eq!(since.len(), 2);
        assert_eq!(since[0].id, 3);
    }

    #[test]
    fn test_watchers_filters_and_feed_cursor() {
        let bus = McpEventBus::new();
        let summary = bus.create_watcher(CreateWatcherParams {
            name: "Invoices".to_string(),
            duration_seconds: Some(300),
            filter: Some(McpWatcherFilter {
                chat_ids: Some(vec!["-100999".to_string()]),
                keywords: Some(vec!["invoice".to_string()]),
                extensions: Some(vec!["pdf".to_string()]),
                ..Default::default()
            }),
            action: McpWatcherAction::Buffer,
            download_dir: None,
        });

        // Non-matching chat
        bus.dispatch(
            "telegram:new-message",
            json!({
                "accountId": "1",
                "chatId": "555",
                "message": { "id": 10, "text": "Invoice #1", "mediaFileName": "inv.pdf" }
            }),
        );
        // Matching chat, keyword, and extension (with normalized chat id -999)
        bus.dispatch(
            "telegram:new-message",
            json!({
                "accountId": "1",
                "chatId": "-100999",
                "message": { "id": 11, "text": "Here is INVOICE #2", "mediaFileName": "inv2.PDF" }
            }),
        );
        bus.dispatch(
            "telegram:new-message",
            json!({
                "accountId": "1",
                "chatId": "-100999",
                "message": { "id": 12, "text": "Invoice #3", "mediaFileName": "inv3.pdf" }
            }),
        );

        let feed1 = bus
            .get_watcher_feed(&summary.watcher_id, None, false)
            .unwrap();
        assert_eq!(feed1.items.len(), 2);
        assert_eq!(feed1.items[0].cursor, 1);
        assert_eq!(feed1.items[1].cursor, 2);
        assert!(feed1.is_active);

        let feed2 = bus
            .get_watcher_feed(&summary.watcher_id, Some(1), true)
            .unwrap();
        assert_eq!(feed2.items.len(), 1);
        assert_eq!(feed2.items[0].cursor, 2);

        let feed3 = bus
            .get_watcher_feed(&summary.watcher_id, None, false)
            .unwrap();
        assert_eq!(feed3.items.len(), 1);
        assert_eq!(feed3.items[0].cursor, 1);

        let listed = bus.list_watchers();
        assert_eq!(listed.len(), 1);
        assert_eq!(listed[0].total_captured, Some(2));
        assert!(bus.delete_watcher(&summary.watcher_id));
        assert!(bus.list_watchers().is_empty());
    }

    #[tokio::test(flavor = "multi_thread", worker_threads = 2)]
    async fn test_wait_for_events_burst_merge_and_typing_callback() {
        let bus = McpEventBus::new();
        let typing_hits = Arc::new(Mutex::new(0usize));
        let hits_clone = Arc::clone(&typing_hits);
        bus.set_send_typing_callback(Arc::new(move |_acc, _chat| {
            let hits = Arc::clone(&hits_clone);
            Box::pin(async move {
                *hits.lock().unwrap() += 1;
            })
        }));

        let bus_sender = Arc::clone(&bus);
        tokio::spawn(async move {
            tokio::time::sleep(Duration::from_millis(30)).await;
            bus_sender.dispatch(
                "telegram:new-message",
                json!({ "accountId": "1", "chatId": "42", "message": { "id": 1, "text": "Hello" } }),
            );
            tokio::time::sleep(Duration::from_millis(25)).await;
            bus_sender.dispatch(
                "telegram:new-message",
                json!({ "accountId": "1", "chatId": "42", "message": { "id": 2, "text": "World" } }),
            );
        });

        let res = bus
            .wait_for_events(McpWaiterOptions {
                chat_id: Some("42".to_string()),
                account_id: Some("1".to_string()),
                event_types: vec!["new_message".to_string()],
                timeout_seconds: 5,
                indicate_typing: true,
                since_event_id: None,
                debounce_burst_ms: 120,
            })
            .await;

        assert!(!res.timed_out);
        assert_eq!(res.events.len(), 2);
        assert_eq!(res.events[0].is_burst_merged, Some(true));
        assert_eq!(res.events[0].merged_count, Some(2));
        assert_eq!(res.events[0].merged_text.as_deref(), Some("Hello\nWorld"));
        assert!(*typing_hits.lock().unwrap() >= 1);
    }

    #[test]
    fn test_regex_matcher_in_watcher_filter() {
        let bus = McpEventBus::new();
        let w = bus.create_watcher(CreateWatcherParams {
            name: "Regex".to_string(),
            duration_seconds: Some(60),
            filter: Some(McpWatcherFilter {
                regex: Some(r"(urgent|alert).*#\d+".to_string()),
                ..Default::default()
            }),
            action: McpWatcherAction::Buffer,
            download_dir: None,
        });
        bus.dispatch(
            "telegram:new-message",
            json!({ "accountId": "1", "chatId": "1", "message": { "id": 1, "text": "URGENT ticket #404" } }),
        );
        bus.dispatch(
            "telegram:new-message",
            json!({ "accountId": "1", "chatId": "1", "message": { "id": 2, "text": "regular hello" } }),
        );
        let feed = bus.get_watcher_feed(&w.watcher_id, None, false).unwrap();
        assert_eq!(feed.items.len(), 1);
    }
}
