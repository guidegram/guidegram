use crate::models::{AccountInfo, AccountStatus, DeviceProfile, ProxyConfig};
use crate::mtproto::mappers;
use crate::mtproto::session::GuidegramSqliteSession;
use crate::mtproto::updates;
use crate::net::proxy::{ProxyManager, VpnProbeState};
use crate::net::warp::WarpManager;
use crate::security::ipc_guard::IpcSecurityFilter;
use crate::storage::activity_repo::ClockExclusionTracker;
use crate::storage::config_repo;
use crate::storage::db::SqliteDb;
use crate::storage::dialogs_repo;
use crate::storage::locator::DataPaths;
use grammers_client::client::{LoginToken, PasswordToken};
use grammers_client::Client;
use grammers_mtsender::{ConnectionParams, SenderPool, SenderPoolHandle};
use grammers_session::types::{PeerAuth, PeerId, PeerInfo, PeerKind, PeerRef};
use grammers_session::updates::UpdatesLike;
use grammers_session::Session;
use grammers_tl_types as tl;
use serde_json::{json, Value};
use std::collections::{HashMap, HashSet};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex, RwLock};
use std::time::Duration;
use tokio::sync::{mpsc, Mutex as TokioMutex};
use tokio::task::JoinHandle;

pub type EventEmitter = Arc<dyn Fn(&str, Value) + Send + Sync>;

pub fn emitter_from_app_handle(app: tauri::AppHandle) -> EventEmitter {
    use tauri::Emitter;
    Arc::new(move |event, payload| {
        let _ = app.emit(event, payload);
    })
}

#[derive(Debug, Clone)]
pub struct StickerDocMeta {
    pub account_id: String,
    pub dc_id: Option<i32>,
    pub mime_type: Option<String>,
    pub access_hash: Option<i64>,
    pub file_reference: Option<Vec<u8>>,
    pub set_id: Option<i64>,
    pub set_access_hash: Option<i64>,
}

pub struct AccountClientEntry {
    pub client: Client,
    pub session: Arc<GuidegramSqliteSession>,
    pub info: AccountInfo,
    pub pool_handle: SenderPoolHandle,
    pub runner_task: Option<JoinHandle<()>>,
    pub updates_task: Option<JoinHandle<()>>,
    pub is_catching_up: Arc<AtomicBool>,
    pub intentional_disconnect: Arc<AtomicBool>,
}

pub struct PendingAuthState {
    pub phone: String,
    pub login_token: Option<LoginToken>,
    pub client: Client,
    pub session: Arc<GuidegramSqliteSession>,
    pub pool_handle: SenderPoolHandle,
    pub runner_task: JoinHandle<()>,
    pub updates_rx: mpsc::Receiver<UpdatesLike>,
    pub proxy: Option<ProxyConfig>,
    pub device_profile: DeviceProfile,
    pub password_token: Option<PasswordToken>,
    pub is_2fa_needed: bool,
}

pub struct PendingQrAuth {
    pub client: Client,
    pub session: Arc<GuidegramSqliteSession>,
    pub pool_handle: SenderPoolHandle,
    pub runner_task: JoinHandle<()>,
    pub updates_rx: mpsc::Receiver<UpdatesLike>,
    pub proxy: Option<ProxyConfig>,
    pub device_profile: DeviceProfile,
    pub cancelled: Arc<AtomicBool>,
    pub latest_url: Option<String>,
    pub latest_qr_data_url: Option<String>,
    pub latest_expires: i64,
    pub password_token: Option<PasswordToken>,
    pub needs_2fa: bool,
    pub completed_account: Option<AccountInfo>,
    pub error: Option<String>,
}

pub struct MtprotoPool {
    pub db: Arc<SqliteDb>,
    pub paths: DataPaths,
    pub proxy_manager: Arc<ProxyManager>,
    pub warp_manager: Arc<WarpManager>,
    pub ipc_filter: Arc<IpcSecurityFilter>,
    pub clock_tracker: Arc<ClockExclusionTracker>,
    pub(crate) clients: RwLock<HashMap<String, AccountClientEntry>>,
    pub(crate) pending_auth: TokioMutex<HashMap<String, PendingAuthState>>,
    pub(crate) pending_qr: TokioMutex<Option<PendingQrAuth>>,
    pub(crate) active_downloads: Mutex<HashMap<String, Arc<AtomicBool>>>,
    pub(crate) manual_direct_accounts: RwLock<HashSet<String>>,
    pub(crate) read_outbox_max_ids: RwLock<HashMap<String, i32>>,
    pub(crate) top_message_ids: RwLock<HashMap<String, i32>>,
    pub(crate) peer_photo_ids: RwLock<HashMap<String, String>>,
    pub(crate) known_monoforums: RwLock<HashSet<String>>,
    pub(crate) failed_media_keys: RwLock<HashSet<String>>,
    pub(crate) raw_messages_cache: RwLock<HashMap<String, tl::enums::Message>>,
    pub(crate) rich_photo_cache: RwLock<HashMap<String, tl::enums::Photo>>,
    pub(crate) sticker_doc_meta: RwLock<HashMap<String, StickerDocMeta>>,
    pub(crate) reconnect_attempts: Mutex<HashMap<String, u32>>,
    emitter: RwLock<Option<EventEmitter>>,
}

impl MtprotoPool {
    pub fn new(
        db: Arc<SqliteDb>,
        paths: DataPaths,
        proxy_manager: Arc<ProxyManager>,
        warp_manager: Arc<WarpManager>,
        ipc_filter: Arc<IpcSecurityFilter>,
        clock_tracker: Arc<ClockExclusionTracker>,
    ) -> Arc<Self> {
        Arc::new(Self {
            db,
            paths,
            proxy_manager,
            warp_manager,
            ipc_filter,
            clock_tracker,
            clients: RwLock::new(HashMap::new()),
            pending_auth: TokioMutex::new(HashMap::new()),
            pending_qr: TokioMutex::new(None),
            active_downloads: Mutex::new(HashMap::new()),
            manual_direct_accounts: RwLock::new(HashSet::new()),
            read_outbox_max_ids: RwLock::new(HashMap::new()),
            top_message_ids: RwLock::new(HashMap::new()),
            peer_photo_ids: RwLock::new(HashMap::new()),
            known_monoforums: RwLock::new(HashSet::new()),
            failed_media_keys: RwLock::new(HashSet::new()),
            raw_messages_cache: RwLock::new(HashMap::new()),
            rich_photo_cache: RwLock::new(HashMap::new()),
            sticker_doc_meta: RwLock::new(HashMap::new()),
            reconnect_attempts: Mutex::new(HashMap::new()),
            emitter: RwLock::new(None),
        })
    }

    pub fn set_emitter(&self, emitter: EventEmitter) {
        if let Ok(mut guard) = self.emitter.write() {
            *guard = Some(emitter);
        }
    }

    pub fn get_emitter(&self) -> Option<EventEmitter> {
        self.emitter.read().ok().and_then(|g| g.clone())
    }

    pub fn emit_event(&self, event: &str, payload: Value) {
        if let Ok(guard) = self.emitter.read() {
            if let Some(ref cb) = *guard {
                cb(event, payload);
            }
        }
    }

    pub fn get_connected_client(&self, account_id: &str) -> Result<Client, String> {
        let guard = self
            .clients
            .read()
            .map_err(|_| "Client pool lock poisoned".to_string())?;
        guard
            .get(account_id)
            .map(|e| e.client.clone())
            .ok_or_else(|| format!("Account {account_id} is not connected."))
    }

    pub fn get_session(&self, account_id: &str) -> Result<Arc<GuidegramSqliteSession>, String> {
        let guard = self
            .clients
            .read()
            .map_err(|_| "Client pool lock poisoned".to_string())?;
        guard
            .get(account_id)
            .map(|e| Arc::clone(&e.session))
            .ok_or_else(|| format!("Session for account {account_id} is not active."))
    }

    pub fn get_account_info(&self, account_id: &str) -> Option<AccountInfo> {
        self.clients
            .read()
            .ok()
            .and_then(|g| g.get(account_id).map(|e| sanitize_account_info(&e.info)))
    }

    pub fn list_connected_accounts(&self) -> Vec<AccountInfo> {
        self.clients
            .read()
            .map(|g| g.values().map(|e| sanitize_account_info(&e.info)).collect())
            .unwrap_or_default()
    }

    pub fn get_any_connected_client(&self) -> Option<(String, Client)> {
        let guard = self.clients.read().ok()?;
        guard
            .values()
            .find(|e| e.info.status == AccountStatus::Connected)
            .or_else(|| guard.values().next())
            .map(|e| (e.info.id.clone(), e.client.clone()))
    }

    pub fn is_catching_up(&self, account_id: &str) -> bool {
        self.clients
            .read()
            .ok()
            .and_then(|g| {
                g.get(account_id)
                    .map(|e| e.is_catching_up.load(Ordering::Relaxed))
            })
            .unwrap_or(false)
    }

    pub fn mark_catching_up(&self, account_id: &str, active: bool) {
        if let Ok(guard) = self.clients.read() {
            if let Some(entry) = guard.get(account_id) {
                entry.is_catching_up.store(active, Ordering::Relaxed);
            }
        }
    }

    pub fn mark_known_monoforum(&self, account_id: &str, chat_id: &str) {
        let clean = chat_id
            .strip_prefix("-100")
            .or_else(|| chat_id.strip_prefix('-'))
            .unwrap_or(chat_id);
        if let Ok(mut guard) = self.known_monoforums.write() {
            guard.insert(format!("{account_id}_{chat_id}"));
            if !clean.is_empty() {
                guard.insert(format!("{account_id}_{clean}"));
            }
        }
    }

    pub fn is_known_monoforum(&self, account_id: &str, chat_id: &str) -> bool {
        let clean = chat_id
            .strip_prefix("-100")
            .or_else(|| chat_id.strip_prefix('-'))
            .unwrap_or(chat_id);
        self.known_monoforums
            .read()
            .map(|g| {
                g.contains(&format!("{account_id}_{chat_id}"))
                    || (!clean.is_empty() && g.contains(&format!("{account_id}_{clean}")))
            })
            .unwrap_or(false)
    }

    pub fn set_read_outbox_max_id(&self, account_id: &str, chat_id: &str, max_id: i32) {
        if max_id <= 0 {
            return;
        }
        if let Ok(mut guard) = self.read_outbox_max_ids.write() {
            let key = format!("{account_id}_{chat_id}");
            let prev = guard.get(&key).copied().unwrap_or(0);
            if max_id > prev {
                guard.insert(key, max_id);
            }
        }
    }

    pub fn get_read_outbox_max_id(&self, account_id: &str, chat_id: &str) -> i32 {
        self.read_outbox_max_ids
            .read()
            .ok()
            .and_then(|g| g.get(&format!("{account_id}_{chat_id}")).copied())
            .unwrap_or(0)
    }

    pub fn update_top_message_id(&self, account_id: &str, chat_id: &str, msg_id: i32) {
        if msg_id <= 0 {
            return;
        }
        if let Ok(mut guard) = self.top_message_ids.write() {
            let key = format!("{account_id}_{chat_id}");
            let prev = guard.get(&key).copied().unwrap_or(0);
            if msg_id > prev {
                guard.insert(key, msg_id);
            }
        }
    }

    pub fn get_top_message_id(&self, account_id: &str, chat_id: &str) -> i32 {
        self.top_message_ids
            .read()
            .ok()
            .and_then(|g| g.get(&format!("{account_id}_{chat_id}")).copied())
            .unwrap_or(0)
    }

    pub fn cache_raw_message(&self, account_id: &str, chat_id: &str, msg: &tl::enums::Message) {
        let msg_id = msg.id();
        if msg_id <= 0 {
            return;
        }
        if let Ok(mut guard) = self.raw_messages_cache.write() {
            if guard.len() > 3000 {
                let keys: Vec<String> = guard.keys().take(500).cloned().collect();
                for k in keys {
                    guard.remove(&k);
                }
            }
            guard.insert(format!("{account_id}_{chat_id}_{msg_id}"), msg.clone());
            let bare = chat_id
                .strip_prefix("-100")
                .or_else(|| chat_id.strip_prefix('-'))
                .unwrap_or(chat_id);
            guard.insert(format!("{account_id}_{bare}_{msg_id}"), msg.clone());
        }
    }

    pub fn get_cached_raw_message(
        &self,
        account_id: &str,
        chat_id: &str,
        msg_id: i32,
    ) -> Option<tl::enums::Message> {
        let bare = chat_id
            .strip_prefix("-100")
            .or_else(|| chat_id.strip_prefix('-'))
            .unwrap_or(chat_id);
        let guard = self.raw_messages_cache.read().ok()?;
        guard
            .get(&format!("{account_id}_{chat_id}_{msg_id}"))
            .or_else(|| guard.get(&format!("{account_id}_{bare}_{msg_id}")))
            .or_else(|| guard.get(&format!("{account_id}_-100{bare}_{msg_id}")))
            .or_else(|| guard.get(&format!("{account_id}_-{bare}_{msg_id}")))
            .cloned()
    }

    pub fn invalidate_cached_raw_message(&self, account_id: &str, chat_id: &str, msg_id: i32) {
        let bare = chat_id
            .strip_prefix("-100")
            .or_else(|| chat_id.strip_prefix('-'))
            .unwrap_or(chat_id);
        if let Ok(mut guard) = self.raw_messages_cache.write() {
            guard.remove(&format!("{account_id}_{chat_id}_{msg_id}"));
            guard.remove(&format!("{account_id}_{bare}_{msg_id}"));
            guard.remove(&format!("{account_id}_-100{bare}_{msg_id}"));
            guard.remove(&format!("{account_id}_-{bare}_{msg_id}"));
        }
    }

    pub fn cache_rich_photo(&self, account_id: &str, photo: &tl::enums::Photo) {
        let pid = match photo {
            tl::enums::Photo::Photo(p) => p.id,
            tl::enums::Photo::Empty(p) => p.id,
        };
        if let Ok(mut guard) = self.rich_photo_cache.write() {
            if guard.len() > 1000 {
                let keys: Vec<String> = guard.keys().take(250).cloned().collect();
                for k in keys {
                    guard.remove(&k);
                }
            }
            guard.insert(format!("{account_id}_{pid}"), photo.clone());
            guard.insert(pid.to_string(), photo.clone());
        }
    }

    pub fn get_rich_photo(&self, account_id: Option<&str>, photo_id: &str) -> Option<tl::enums::Photo> {
        let guard = self.rich_photo_cache.read().ok()?;
        if let Some(acc) = account_id {
            if let Some(p) = guard.get(&format!("{acc}_{photo_id}")) {
                return Some(p.clone());
            }
        }
        guard.get(photo_id).cloned()
    }

    pub fn record_sticker_doc_meta(&self, account_id: &str, doc: &tl::types::Document, set_id: Option<i64>, set_hash: Option<i64>) {
        let meta = StickerDocMeta {
            account_id: account_id.to_string(),
            dc_id: Some(doc.dc_id),
            mime_type: Some(doc.mime_type.clone()),
            access_hash: Some(doc.access_hash),
            file_reference: Some(doc.file_reference.clone()),
            set_id,
            set_access_hash: set_hash,
        };
        if let Ok(mut guard) = self.sticker_doc_meta.write() {
            if guard.len() > 3000 {
                let keys: Vec<String> = guard.keys().take(500).cloned().collect();
                for k in keys {
                    guard.remove(&k);
                }
            }
            guard.insert(format!("{account_id}_{}", doc.id), meta.clone());
            guard.insert(doc.id.to_string(), meta);
        }
    }

    pub fn get_sticker_doc_meta(&self, account_id: &str, doc_id: i64) -> Option<StickerDocMeta> {
        let guard = self.sticker_doc_meta.read().ok()?;
        guard
            .get(&format!("{account_id}_{doc_id}"))
            .or_else(|| guard.get(&doc_id.to_string()))
            .cloned()
    }

    pub fn register_download_cancel(&self, key: &str) -> Arc<AtomicBool> {
        let flag = Arc::new(AtomicBool::new(false));
        if let Ok(mut guard) = self.active_downloads.lock() {
            guard.insert(key.to_string(), Arc::clone(&flag));
        }
        flag
    }

    pub fn cancel_download(&self, key: &str) -> bool {
        if let Ok(mut guard) = self.active_downloads.lock() {
            if let Some(flag) = guard.remove(key) {
                flag.store(true, Ordering::Relaxed);
                return true;
            }
        }
        false
    }

    pub fn clear_download_cancel(&self, key: &str) {
        if let Ok(mut guard) = self.active_downloads.lock() {
            guard.remove(key);
        }
    }

    pub fn purge_account_caches(&self, account_id: &str) {
        let prefix = format!("{account_id}_");
        if let Ok(mut g) = self.read_outbox_max_ids.write() {
            g.retain(|k, _| !k.starts_with(&prefix));
        }
        if let Ok(mut g) = self.top_message_ids.write() {
            g.retain(|k, _| !k.starts_with(&prefix));
        }
        if let Ok(mut g) = self.peer_photo_ids.write() {
            g.retain(|k, _| !k.starts_with(&prefix));
        }
        if let Ok(mut g) = self.known_monoforums.write() {
            g.retain(|k| !k.starts_with(&prefix));
        }
        if let Ok(mut g) = self.failed_media_keys.write() {
            g.retain(|k| !k.starts_with(&prefix));
        }
        if let Ok(mut g) = self.raw_messages_cache.write() {
            g.retain(|k, _| !k.starts_with(&prefix));
        }
        if let Ok(mut g) = self.rich_photo_cache.write() {
            g.retain(|k, _| !k.starts_with(&prefix));
        }
        if let Ok(mut g) = self.sticker_doc_meta.write() {
            g.retain(|k, _| !k.starts_with(&prefix));
        }
        if let Ok(mut g) = self.active_downloads.lock() {
            for (k, flag) in g.iter() {
                if k.starts_with(&prefix) {
                    flag.store(true, Ordering::Relaxed);
                }
            }
            g.retain(|k, _| !k.starts_with(&prefix));
        }
    }

    pub async fn resolve_proxy_url_for_account(
        &self,
        account_id: &str,
        proxy_override: Option<&ProxyConfig>,
    ) -> Option<String> {
        if let Some(proxy) = proxy_override.filter(|p| p.enabled && !p.host.is_empty() && p.port > 0)
        {
            if let Ok(url) = self.proxy_manager.ensure_grammers_proxy_url(proxy).await {
                return Some(url);
            }
        }
        let warp_acc = self.warp_manager.get_warp_status(account_id);
        if warp_acc.enabled && warp_acc.connected {
            if let Some(port) = warp_acc.port {
                return Some(format!("socks5://127.0.0.1:{port}"));
            }
        }
        let warp_global = self.warp_manager.get_warp_status("global");
        if warp_global.enabled && warp_global.connected {
            if let Some(port) = warp_global.port {
                return Some(format!("socks5://127.0.0.1:{port}"));
            }
        }
        None
    }

    pub fn build_connection_params(
        profile: &DeviceProfile,
        proxy_url: Option<String>,
    ) -> ConnectionParams {
        ConnectionParams {
            device_model: profile.device_model.clone(),
            system_version: profile.system_version.clone(),
            app_version: profile.app_version.clone(),
            system_lang_code: profile
                .system_lang_code
                .clone()
                .unwrap_or_else(|| "en".to_string()),
            lang_code: profile
                .lang_code
                .clone()
                .unwrap_or_else(|| "en".to_string()),
            proxy_url,
            ..Default::default()
        }
    }

    pub fn build_device_profile(seed: &str, anti_fingerprinting: bool) -> DeviceProfile {
        if !anti_fingerprinting {
            return DeviceProfile {
                device_model: "Desktop".to_string(),
                system_version: "Windows 11".to_string(),
                app_version: env!("CARGO_PKG_VERSION").to_string(),
                system_lang_code: Some("en".to_string()),
                lang_code: Some("en".to_string()),
            };
        }
        let profiles = [
            ("ASUS ROG Strix G16", "Windows 11", "5.10.3 x64"),
            ("Dell XPS 15 9530", "Windows 11", "5.9.0 x64"),
            ("Lenovo ThinkPad X1 Carbon", "Windows 10", "5.10.1 x64"),
            ("HP Spectre x360", "Windows 11", "5.8.3 x64"),
            ("MacBook Pro M3", "macOS 14.6", "11.5"),
        ];
        let hash: usize = seed.bytes().fold(0usize, |acc, b| acc.wrapping_mul(31).wrapping_add(b as usize));
        let (model, sys, app) = profiles[hash % profiles.len()];
        DeviceProfile {
            device_model: model.to_string(),
            system_version: sys.to_string(),
            app_version: app.to_string(),
            system_lang_code: Some("en".to_string()),
            lang_code: Some("en".to_string()),
        }
    }

    pub async fn resolve_peer_ref(
        &self,
        account_id: &str,
        chat_id: &str,
    ) -> Result<PeerRef, String> {
        let trimmed = chat_id.trim();
        if trimmed.eq_ignore_ascii_case("me") || trimmed.eq_ignore_ascii_case("self") {
            return Ok(PeerRef {
                id: PeerId::self_user(),
                auth: PeerAuth::default(),
            });
        }

        // If username (e.g. @channel or non-numeric handle), resolve via contacts.resolveUsername
        if trimmed.starts_with('@') || trimmed.parse::<i64>().is_err() {
            let client = self.get_connected_client(account_id)?;
            let username = trimmed.trim_start_matches('@');
            if let Some(peer) = client
                .resolve_username(username)
                .await
                .map_err(|e| format!("Failed resolving @{username}: {e}"))?
            {
                if let Ok(Some(pref)) = peer.to_ref().await {
                    if let Ok(sess) = self.get_session(account_id) {
                        let _ = sess.cache_peer(PeerInfo::from(&peer)).await;
                    }
                    return Ok(pref);
                }
            }
            return Err(format!("Peer '{chat_id}' could not be resolved."));
        }

        let session = self.get_session(account_id).ok();
        let self_uid = session.as_ref().and_then(|s| s.self_user_id());
        let pid = mappers::parse_peer_id_to_grammers(trimmed, self_uid)
            .ok_or_else(|| format!("Invalid peer ID: {chat_id}"))?;

        if let Some(ref sess) = session {
            if let Some(info) = sess.resolve_cached_peer_sync(pid) {
                if let Some(auth) = info.auth() {
                    return Ok(PeerRef { id: pid, auth });
                }
            }
        }

        if let Ok(Some(dialog)) = dialogs_repo::get_dialog(&self.db, account_id, trimmed) {
            if let Some(hash_str) = dialog.access_hash {
                if let Ok(hash) = hash_str.parse::<i64>() {
                    return Ok(PeerRef {
                        id: pid,
                        auth: PeerAuth::from_hash(hash),
                    });
                }
            }
        }

        Ok(pid.to_ambient_ref())
    }

    pub async fn resolve_input_peer(
        &self,
        account_id: &str,
        chat_id: &str,
    ) -> Result<tl::enums::InputPeer, String> {
        let trimmed = chat_id.trim();
        if trimmed.eq_ignore_ascii_case("me") || trimmed.eq_ignore_ascii_case("self") {
            return Ok(tl::enums::InputPeer::PeerSelf);
        }
        let pref = self.resolve_peer_ref(account_id, trimmed).await?;
        Ok(pref.into())
    }

    pub async fn resolve_input_channel(
        &self,
        account_id: &str,
        chat_id: &str,
    ) -> Result<tl::enums::InputChannel, String> {
        let pref = self.resolve_peer_ref(account_id, chat_id).await?;
        if pref.id.kind() != PeerKind::Channel {
            return Err(format!("Peer {chat_id} is not a channel/supergroup"));
        }
        Ok(pref.into())
    }

    pub async fn resolve_input_user(
        &self,
        account_id: &str,
        user_id: &str,
    ) -> Result<tl::enums::InputUser, String> {
        let trimmed = user_id.trim();
        if trimmed.eq_ignore_ascii_case("me") || trimmed.eq_ignore_ascii_case("self") {
            return Ok(tl::enums::InputUser::UserSelf);
        }
        let pref = self.resolve_peer_ref(account_id, trimmed).await?;
        if pref.id.kind() != PeerKind::User {
            return Err(format!("Peer {user_id} is not a user"));
        }
        Ok(pref.into())
    }

    pub async fn cache_tl_peers(&self, account_id: &str, lookup: &mappers::TlPeerLookup) {
        if let Ok(sess) = self.get_session(account_id) {
            let infos = lookup.collect_peer_infos();
            if !infos.is_empty() {
                let _ = sess.cache_peers(infos).await;
            }
        }
    }

    pub async fn connect_saved_account(
        self: &Arc<Self>,
        saved_acc: AccountInfo,
        is_primary: bool,
        stagger_index: usize,
    ) -> AccountInfo {
        let cfg = config_repo::get_config(&self.db).unwrap_or_default();
        let api_id = if cfg.api_id > 0 { cfg.api_id } else { 2040 };
        let api_hash = if !cfg.api_hash.is_empty() {
            cfg.api_hash.clone()
        } else {
            "b18441a1ff607e10a989891a5462e627".to_string()
        };
        let anti_fp = cfg.anti_fingerprinting.unwrap_or(true);
        let profile = saved_acc
            .device_profile
            .clone()
            .unwrap_or_else(|| Self::build_device_profile(&saved_acc.id, anti_fp));

        let session = match GuidegramSqliteSession::open_or_create(Arc::clone(&self.db), &saved_acc.id)
        {
            Ok(s) => Arc::new(s),
            Err(_) => {
                let mut unauth = saved_acc.clone();
                unauth.status = AccountStatus::NeedsAuth;
                let _ = config_repo::update_account_status(&self.db, &unauth.id, AccountStatus::NeedsAuth);
                self.emit_event("telegram:account-updated", json!({ "account": sanitize_account_info(&unauth) }));
                return unauth;
            }
        };

        // Check if session has an auth key on home DC
        let has_auth_key = session
            .home_dc_id()
            .ok()
            .and_then(|dc| session.dc_option(dc).ok().flatten())
            .and_then(|opt| opt.auth_key)
            .is_some();
        let is_bot_acc = saved_acc.is_bot.unwrap_or(false);
        let stored_bot_token = saved_acc
            .bot_token
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(str::to_string);

        if !has_auth_key && !(is_bot_acc && stored_bot_token.is_some()) {
            let mut unauth = saved_acc.clone();
            unauth.status = AccountStatus::NeedsAuth;
            let _ = config_repo::update_account_status(&self.db, &unauth.id, AccountStatus::NeedsAuth);
            self.emit_event("telegram:account-updated", json!({ "account": sanitize_account_info(&unauth) }));
            return unauth;
        }

        let proxy_url = self
            .resolve_proxy_url_for_account(&saved_acc.id, saved_acc.proxy_config.as_ref())
            .await;
        let conn_params = Self::build_connection_params(&profile, proxy_url);

        let pool = SenderPool::with_configuration(Arc::clone(&session), api_id, conn_params);
        let pool_handle = pool.handle.thin.clone();
        let client = Client::new(pool.handle);
        let updates_rx = pool.updates;
        let runner = pool.runner;

        // Disconnect any previous client for this account
        self.disconnect_account_internal(&saved_acc.id).await;

        let intentional_disconnect = Arc::new(AtomicBool::new(false));
        let pool_sup = Arc::clone(self);
        let acc_id_sup = saved_acc.id.clone();
        let intentional_sup = Arc::clone(&intentional_disconnect);
        let runner_task = tokio::spawn(async move {
            runner.run().await;
            if !intentional_sup.load(Ordering::SeqCst) {
                pool_sup
                    .on_unexpected_transport_exit(
                        &acc_id_sup,
                        Some(&intentional_sup),
                        "MTProto transport connection closed",
                    )
                    .await;
            }
        });

        enum AuthCheckOutcome {
            Authorized,
            NeedsAuth,
            Failed(String),
            TimedOut,
        }

        let outcome = if !has_auth_key {
            if let Some(ref bot_token) = stored_bot_token {
                match tokio::time::timeout(
                    Duration::from_secs(18),
                    client.bot_sign_in(bot_token, &api_hash),
                )
                .await
                {
                    Ok(Ok(_)) => AuthCheckOutcome::Authorized,
                    Ok(Err(err)) => {
                        let msg = err.to_string();
                        if msg.contains("ACCESS_TOKEN") || msg.contains("AUTH_KEY") {
                            AuthCheckOutcome::NeedsAuth
                        } else {
                            AuthCheckOutcome::Failed(msg)
                        }
                    }
                    Err(_) => AuthCheckOutcome::TimedOut,
                }
            } else {
                AuthCheckOutcome::NeedsAuth
            }
        } else {
            match tokio::time::timeout(Duration::from_secs(18), client.is_authorized()).await {
                Ok(Ok(true)) => AuthCheckOutcome::Authorized,
                Ok(Ok(false)) => {
                    if is_bot_acc {
                        if let Some(ref bot_token) = stored_bot_token {
                            match tokio::time::timeout(
                                Duration::from_secs(18),
                                client.bot_sign_in(bot_token, &api_hash),
                            )
                            .await
                            {
                                Ok(Ok(_)) => AuthCheckOutcome::Authorized,
                                Ok(Err(err)) => {
                                    let msg = err.to_string();
                                    if msg.contains("ACCESS_TOKEN") || msg.contains("AUTH_KEY") {
                                        AuthCheckOutcome::NeedsAuth
                                    } else {
                                        AuthCheckOutcome::Failed(msg)
                                    }
                                }
                                Err(_) => AuthCheckOutcome::TimedOut,
                            }
                        } else {
                            AuthCheckOutcome::NeedsAuth
                        }
                    } else {
                        AuthCheckOutcome::NeedsAuth
                    }
                }
                Ok(Err(err)) => AuthCheckOutcome::Failed(err.to_string()),
                Err(_) => AuthCheckOutcome::TimedOut,
            }
        };

        match outcome {
            AuthCheckOutcome::Authorized => {
                let me_user = fetch_self_user(&client).await;
                let mut updated = saved_acc.clone();
                updated.status = AccountStatus::Connected;
                updated.device_profile = Some(profile);

                if let Some(u) = me_user {
                    let is_bot = u.bot || saved_acc.is_bot.unwrap_or(false);
                    updated.is_bot = Some(is_bot);
                    updated.is_premium = Some(u.premium);
                    if let Some(ref fn_name) = u.first_name {
                        if !fn_name.is_empty() {
                            updated.first_name = fn_name.clone();
                        }
                    }
                    updated.last_name = u.last_name.clone().or(saved_acc.last_name.clone());
                    updated.username = u.username.clone().or(saved_acc.username.clone());
                    if let Some(ref ph) = u.phone {
                        updated.phone = if ph.starts_with('+') {
                            ph.clone()
                        } else {
                            format!("+{ph}")
                        };
                    }
                    if let Some(tl::enums::UserProfilePhoto::Photo(ph)) = &u.photo {
                        updated.photo_id = Some(ph.photo_id.to_string());
                        if updated.avatar_url.is_none() {
                            updated.avatar_url = ph
                                .stripped_thumb
                                .as_deref()
                                .and_then(mappers::stripped_thumb_to_data_url);
                        }
                    }
                    let _ = session
                        .cache_peer(PeerInfo::User {
                            id: u.id,
                            auth: u.access_hash.map(PeerAuth::from_hash),
                            bot: Some(u.bot),
                            is_self: Some(true),
                        })
                        .await;
                }

                let is_catching_up = Arc::new(AtomicBool::new(true));
                let updates_task = updates::spawn_updates_loop(
                    Arc::clone(self),
                    updated.id.clone(),
                    client.clone(),
                    updates_rx,
                    Arc::clone(&is_catching_up),
                    Arc::clone(&intentional_disconnect),
                );

                let _ = config_repo::upsert_account(&self.db, &updated);
                if let Ok(mut guard) = self.reconnect_attempts.lock() {
                    guard.remove(&updated.id);
                }

                {
                    if let Ok(mut guard) = self.clients.write() {
                        guard.insert(
                            updated.id.clone(),
                            AccountClientEntry {
                                client: client.clone(),
                                session: Arc::clone(&session),
                                info: updated.clone(),
                                pool_handle,
                                runner_task: Some(runner_task),
                                updates_task: Some(updates_task),
                                is_catching_up: Arc::clone(&is_catching_up),
                                intentional_disconnect,
                            },
                        );
                    }
                }

                self.emit_event(
                    "telegram:account-updated",
                    json!({ "account": sanitize_account_info(&updated) }),
                );

                // Background initial dialogs sync (non-blocking)
                if !updated.is_bot.unwrap_or(false) {
                    let pool_bg = Arc::clone(self);
                    let acc_id = updated.id.clone();
                    let delay_ms = if is_primary {
                        300
                    } else {
                        5000 + (stagger_index as u64) * 2000
                    };
                    tokio::spawn(async move {
                        tokio::time::sleep(Duration::from_millis(delay_ms)).await;
                        if let Ok(fresh) = crate::mtproto::dialogs::get_dialogs(
                            &pool_bg,
                            &acc_id,
                            Some(50),
                            0,
                            0,
                            None,
                        )
                        .await
                        {
                            if !fresh.is_empty() {
                                pool_bg.emit_event(
                                    "telegram:dialogs-updated",
                                    json!({ "accountId": acc_id, "dialogs": fresh }),
                                );
                            }
                        }
                        pool_bg.mark_catching_up(&acc_id, false);
                    });
                } else {
                    self.mark_catching_up(&updated.id, false);
                }

                updated
            }
            AuthCheckOutcome::NeedsAuth => {
                intentional_disconnect.store(true, Ordering::SeqCst);
                pool_handle.quit();
                runner_task.abort();
                let mut unauth = saved_acc.clone();
                unauth.status = AccountStatus::NeedsAuth;
                let _ = config_repo::update_account_status(&self.db, &unauth.id, AccountStatus::NeedsAuth);
                self.emit_event(
                    "telegram:account-updated",
                    json!({ "account": sanitize_account_info(&unauth) }),
                );
                unauth
            }
            AuthCheckOutcome::Failed(err) => {
                intentional_disconnect.store(true, Ordering::SeqCst);
                pool_handle.quit();
                runner_task.abort();
                self.handle_connect_failure(saved_acc, &cfg, &err)
                    .await
            }
            AuthCheckOutcome::TimedOut => {
                intentional_disconnect.store(true, Ordering::SeqCst);
                pool_handle.quit();
                runner_task.abort();
                self.handle_connect_failure(saved_acc, &cfg, "Connection timed out")
                    .await
            }
        }
    }

    pub async fn on_unexpected_transport_exit(
        self: &Arc<Self>,
        account_id: &str,
        disconnect_token: Option<&Arc<AtomicBool>>,
        reason: &str,
    ) {
        let mut removed_acc: Option<AccountInfo> = None;
        if let Ok(mut guard) = self.clients.write() {
            let should_remove = match guard.get(account_id) {
                Some(entry) => {
                    let is_same_conn = disconnect_token
                        .is_none_or(|tok| Arc::ptr_eq(&entry.intentional_disconnect, tok));
                    is_same_conn && !entry.intentional_disconnect.swap(true, Ordering::SeqCst)
                }
                None => false,
            };
            if should_remove {
                if let Some(entry) = guard.remove(account_id) {
                    entry.pool_handle.quit();
                    if let Some(h) = entry.updates_task {
                        h.abort();
                    }
                    removed_acc = Some(entry.info);
                }
            }
        }
        if let Some(acc) = removed_acc {
            let cfg = config_repo::get_config(&self.db).unwrap_or_default();
            let _ = self.handle_connect_failure(acc, &cfg, reason).await;
        }
    }

    fn handle_connect_failure<'a>(
        self: &'a Arc<Self>,
        saved_acc: AccountInfo,
        cfg: &'a crate::models::AppConfig,
        err_msg: &'a str,
    ) -> std::pin::Pin<Box<dyn std::future::Future<Output = AccountInfo> + Send + 'a>> {
        Box::pin(async move {
        let mut disconnected = saved_acc.clone();
        disconnected.status = AccountStatus::Disconnected;
        let _ = config_repo::update_account_status(
            &self.db,
            &disconnected.id,
            AccountStatus::Disconnected,
        );
        self.emit_event(
            "telegram:account-updated",
            json!({
                "account": sanitize_account_info(&disconnected),
                "error": self.ipc_filter.sanitize_error(err_msg, false),
            }),
        );

        let is_manual_direct = self
            .manual_direct_accounts
            .read()
            .map(|g| g.contains(&saved_acc.id))
            .unwrap_or(false);
        let auto_connect_on_vpn_drop = cfg.auto_connect_on_vpn_drop.unwrap_or(true);

        if !saved_acc.proxy_config.as_ref().is_some_and(|p| p.enabled) {
            let probe = ProxyManager::detect_vpn_drop_vs_offline(2500).await;
            if probe == VpnProbeState::VpnDropped {
                let candidates: Vec<ProxyConfig> = cfg
                    .proxies
                    .iter()
                    .filter(|p| p.enabled && !p.host.is_empty() && p.port > 0)
                    .cloned()
                    .collect();
                if !candidates.is_empty() {
                    let bench = ProxyManager::benchmark_proxies(&candidates).await;
                    if let Some(best) = bench.into_iter().find(|p| p.ping_ms.is_some()) {
                        let auto = auto_connect_on_vpn_drop && !is_manual_direct;
                        self.emit_event(
                            "telegram:vpn-drop-detected",
                            json!({
                                "accountId": saved_acc.id,
                                "autoConnected": auto,
                                "proxy": best,
                            }),
                        );
                        if auto {
                            let pool = Arc::clone(self);
                            let acc_id = saved_acc.id.clone();
                            tokio::spawn(async move {
                                tokio::time::sleep(Duration::from_millis(500)).await;
                                let _ = pool.set_account_proxy(&acc_id, Some(best)).await;
                            });
                            return disconnected;
                        }
                    }
                }
            }
        }

        // Schedule exponential reconnect backoff
        let attempt = {
            let mut guard = self.reconnect_attempts.lock().unwrap_or_else(|e| e.into_inner());
            let entry = guard.entry(saved_acc.id.clone()).or_insert(0);
            *entry = entry.saturating_add(1);
            *entry
        };
        if attempt <= 6 {
            let (_, delay_ms) =
                ProxyManager::calculate_killswitch_guarded_delay(attempt, 50, Some(err_msg));
            let delay = delay_ms.max(1500);
            let pool = Arc::clone(self);
            let acc_retry = saved_acc.clone();
            tokio::spawn(async move {
                tokio::time::sleep(Duration::from_millis(delay)).await;
                let already_connected = pool
                    .clients
                    .read()
                    .ok()
                    .and_then(|g| g.get(&acc_retry.id).map(|e| e.info.status == AccountStatus::Connected))
                    .unwrap_or(false);
                if !already_connected {
                    let _ = pool.connect_saved_account(acc_retry, false, 0).await;
                }
            });
        }

        disconnected
        })
    }

    pub async fn initialize_all_accounts(self: &Arc<Self>) -> Vec<AccountInfo> {
        let cfg = config_repo::get_config(&self.db).unwrap_or_default();
        let accounts = cfg.accounts;
        if accounts.is_empty() {
            self.emit_event("telegram:accounts-loaded", json!({ "accounts": [] }));
            return Vec::new();
        }

        let primary_idx = accounts
            .iter()
            .position(|a| !a.is_bot.unwrap_or(false))
            .unwrap_or(0);

        let mut results: Vec<Option<AccountInfo>> = vec![None; accounts.len()];
        if let Some(primary) = accounts.get(primary_idx).cloned() {
            results[primary_idx] = Some(self.connect_saved_account(primary, true, 0).await);
        }

        let remaining: Vec<(usize, AccountInfo)> = accounts
            .into_iter()
            .enumerate()
            .filter(|(i, _)| *i != primary_idx)
            .collect();

        if !remaining.is_empty() {
            tokio::time::sleep(Duration::from_millis(1200)).await;
            let queue = Arc::new(TokioMutex::new(remaining.into_iter().enumerate().collect::<Vec<_>>()));
            let mut workers = Vec::new();
            for _ in 0..2 {
                let pool = Arc::clone(self);
                let q = Arc::clone(&queue);
                workers.push(tokio::spawn(async move {
                    let mut out = Vec::new();
                    loop {
                        let next = {
                            let mut guard = q.lock().await;
                            if guard.is_empty() {
                                None
                            } else {
                                Some(guard.remove(0))
                            }
                        };
                        let Some((order_idx, (orig_idx, acc))) = next else {
                            break;
                        };
                        if order_idx > 0 {
                            tokio::time::sleep(Duration::from_millis(400)).await;
                        }
                        let connected = pool.connect_saved_account(acc, false, order_idx).await;
                        out.push((orig_idx, connected));
                    }
                    out
                }));
            }
            for w in workers {
                if let Ok(list) = w.await {
                    for (idx, info) in list {
                        results[idx] = Some(info);
                    }
                }
            }
        }

        let final_accounts: Vec<AccountInfo> = results
            .into_iter()
            .flatten()
            .map(|a| sanitize_account_info(&a))
            .collect();
        self.emit_event(
            "telegram:accounts-loaded",
            json!({ "accounts": final_accounts }),
        );
        final_accounts
    }

    pub async fn set_account_proxy(
        self: &Arc<Self>,
        account_id: &str,
        proxy: Option<ProxyConfig>,
    ) -> Result<AccountInfo, String> {
        let effective = proxy.filter(|p| p.enabled && !p.host.trim().is_empty() && p.port > 0);
        if let Ok(mut guard) = self.manual_direct_accounts.write() {
            if effective.is_none() {
                guard.insert(account_id.to_string());
            } else {
                guard.remove(account_id);
            }
        }

        let mut cfg = config_repo::get_config(&self.db)?;
        let mut target: Option<AccountInfo> = None;
        for acc in &mut cfg.accounts {
            if acc.id == account_id {
                acc.proxy_config = effective.clone();
                acc.status = AccountStatus::Connecting;
                target = Some(acc.clone());
            }
        }
        let target_acc = target.ok_or_else(|| format!("Account {account_id} not found."))?;
        config_repo::save_config(&self.db, &cfg)?;

        self.emit_event(
            "telegram:account-updated",
            json!({ "account": sanitize_account_info(&target_acc) }),
        );

        self.disconnect_account_internal(account_id).await;
        Ok(self.connect_saved_account(target_acc, false, 0).await)
    }

    pub async fn disconnect_account_internal(&self, account_id: &str) {
        let removed = {
            self.clients
                .write()
                .ok()
                .and_then(|mut g| g.remove(account_id))
        };
        if let Some(entry) = removed {
            entry.intentional_disconnect.store(true, Ordering::SeqCst);
            entry.pool_handle.quit();
            if let Some(h) = entry.updates_task {
                h.abort();
            }
            if let Some(h) = entry.runner_task {
                h.abort();
            }
        }
    }

    pub async fn shutdown_all(&self) {
        let entries: Vec<AccountClientEntry> = {
            self.clients
                .write()
                .ok()
                .map(|mut g| g.drain().map(|(_, v)| v).collect())
                .unwrap_or_default()
        };
        for entry in entries {
            entry.intentional_disconnect.store(true, Ordering::SeqCst);
            entry.pool_handle.quit();
            if let Some(h) = entry.updates_task {
                h.abort();
            }
            if let Some(h) = entry.runner_task {
                h.abort();
            }
        }
        self.proxy_manager.stop_all_relays();
    }

    pub fn insert_connected_entry(&self, entry: AccountClientEntry) {
        let id = entry.info.id.clone();
        if let Ok(mut guard) = self.clients.write() {
            if let Some(prev) = guard.insert(id, entry) {
                prev.intentional_disconnect.store(true, Ordering::SeqCst);
                prev.pool_handle.quit();
                if let Some(h) = prev.updates_task {
                    h.abort();
                }
                if let Some(h) = prev.runner_task {
                    h.abort();
                }
            }
        }
    }
}

pub fn sanitize_account_info(info: &AccountInfo) -> AccountInfo {
    let mut safe = info.clone();
    safe.bot_token = None;
    safe.session_string = None;
    safe
}

pub async fn fetch_self_user(client: &Client) -> Option<tl::types::User> {
    let users = client
        .invoke(&tl::functions::users::GetUsers {
            id: vec![tl::enums::InputUser::UserSelf],
        })
        .await
        .ok()?;
    for u in users {
        if let tl::enums::User::User(user) = u {
            return Some(user);
        }
    }
    None
}
