use crate::storage::config_repo::{self, StoredMtprotoSession};
use crate::storage::db::SqliteDb;
use grammers_session::types::{
    ChannelState, DcOption, PeerId, PeerInfo, UpdateState, UpdatesState,
};
use grammers_session::{BoxFuture, Session};
use rusqlite::params;
use std::collections::HashMap;
use std::fmt;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, RwLock};

const MAX_HOT_PEERS: usize = 8192;

#[derive(Debug, Clone)]
pub struct SqliteSessionError(pub String);

impl fmt::Display for SqliteSessionError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(&self.0)
    }
}

impl std::error::Error for SqliteSessionError {}

impl From<String> for SqliteSessionError {
    fn from(s: String) -> Self {
        Self(s)
    }
}

struct SessionHotCache {
    home_dc: i32,
    dc_options: HashMap<i32, DcOption>,
    updates_state: UpdatesState,
    peers: HashMap<PeerId, PeerInfo>,
    self_user_id: Option<i64>,
    is_bot: bool,
}

pub struct GuidegramSqliteSession {
    db: Arc<SqliteDb>,
    account_id: Arc<RwLock<String>>,
    cache: Arc<RwLock<SessionHotCache>>,
    is_persisted: Arc<AtomicBool>,
}

fn is_ephemeral_temp_id(id: &str) -> bool {
    id.starts_with("pending_auth_") || id.starts_with("qr_") || id.starts_with("bot_")
}

impl GuidegramSqliteSession {
    pub fn open_or_create(
        db: Arc<SqliteDb>,
        account_id: impl Into<String>,
    ) -> Result<Self, SqliteSessionError> {
        let account_id = account_id.into();
        let persisted = !is_ephemeral_temp_id(&account_id);
        let stored = if persisted {
            config_repo::get_mtproto_session(&db, &account_id).map_err(SqliteSessionError)?
        } else {
            None
        };

        let mut dc_options: HashMap<i32, DcOption> = config_repo::default_dc_options()
            .into_iter()
            .map(|d| (d.id, d))
            .collect();

        let (home_dc, updates_state, self_user_id, is_bot) = match stored {
            Some(sess) => {
                for opt in sess.dc_options {
                    dc_options.insert(opt.id, opt);
                }
                (
                    if sess.home_dc > 0 { sess.home_dc } else { 2 },
                    sess.updates_state,
                    sess.self_user_id,
                    sess.is_bot,
                )
            }
            None => (2, UpdatesState::default(), None, false),
        };

        let mut peers = HashMap::new();
        if let Some(uid) = self_user_id {
            if let Some(pid) = PeerId::user(uid) {
                if persisted {
                    if let Ok(Some(info)) = config_repo::get_mtproto_peer(&db, &account_id, pid) {
                        peers.insert(pid, info);
                    } else {
                        peers.insert(
                            pid,
                            PeerInfo::User {
                                id: uid,
                                auth: None,
                                bot: Some(is_bot),
                                is_self: Some(true),
                            },
                        );
                    }
                } else {
                    peers.insert(
                        pid,
                        PeerInfo::User {
                            id: uid,
                            auth: None,
                            bot: Some(is_bot),
                            is_self: Some(true),
                        },
                    );
                }
            }
        }

        Ok(Self {
            db,
            account_id: Arc::new(RwLock::new(account_id)),
            cache: Arc::new(RwLock::new(SessionHotCache {
                home_dc,
                dc_options,
                updates_state,
                peers,
                self_user_id,
                is_bot,
            })),
            is_persisted: Arc::new(AtomicBool::new(persisted)),
        })
    }

    pub fn account_id(&self) -> String {
        self.account_id
            .read()
            .unwrap_or_else(|e| e.into_inner())
            .clone()
    }

    pub fn self_user_id(&self) -> Option<i64> {
        self.cache.read().ok().and_then(|c| c.self_user_id)
    }

    pub fn is_bot(&self) -> bool {
        self.cache.read().ok().is_some_and(|c| c.is_bot)
    }

    pub fn snapshot(&self) -> StoredMtprotoSession {
        let account_id = self.account_id();
        let guard = self.cache.read().unwrap_or_else(|e| e.into_inner());
        let mut dc_options: Vec<DcOption> = guard.dc_options.values().cloned().collect();
        dc_options.sort_by_key(|d| d.id);
        StoredMtprotoSession {
            account_id,
            home_dc: guard.home_dc,
            dc_options,
            updates_state: guard.updates_state.clone(),
            self_user_id: guard.self_user_id,
            is_bot: guard.is_bot,
        }
    }

    pub fn bind_account_id(
        &self,
        new_account_id: impl Into<String>,
        self_user_id: Option<i64>,
        is_bot: bool,
    ) -> Result<Self, SqliteSessionError> {
        let next_id = new_account_id.into();
        let old_id = self.account_id();

        let (snap, peers) = {
            let mut guard = self
                .cache
                .write()
                .map_err(|_| SqliteSessionError("Session cache poisoned".to_string()))?;
            if let Some(uid) = self_user_id {
                guard.self_user_id = Some(uid);
            }
            guard.is_bot = is_bot;
            let mut dc_options: Vec<DcOption> = guard.dc_options.values().cloned().collect();
            dc_options.sort_by_key(|d| d.id);
            let snap = StoredMtprotoSession {
                account_id: next_id.clone(),
                home_dc: guard.home_dc,
                dc_options,
                updates_state: guard.updates_state.clone(),
                self_user_id: guard.self_user_id,
                is_bot: guard.is_bot,
            };
            let peers: Vec<PeerInfo> = guard.peers.values().cloned().collect();
            (snap, peers)
        };

        config_repo::upsert_mtproto_session(&self.db, &snap).map_err(SqliteSessionError)?;
        if !peers.is_empty() {
            config_repo::upsert_mtproto_peers_batch(&self.db, &next_id, &peers)
                .map_err(SqliteSessionError)?;
        }

        if old_id != next_id {
            let old_for_del = old_id.clone();
            let _ = self.db.with_writer(|conn| {
                conn.execute(
                    "DELETE FROM mtproto_peers WHERE account_id = ?1",
                    params![old_for_del],
                )
                .map_err(|e| e.to_string())?;
                conn.execute(
                    "DELETE FROM mtproto_sessions WHERE account_id = ?1",
                    params![old_for_del],
                )
                .map_err(|e| e.to_string())?;
                Ok(())
            });
        }

        {
            let mut id_guard = self
                .account_id
                .write()
                .map_err(|_| SqliteSessionError("Session account_id lock poisoned".to_string()))?;
            *id_guard = next_id;
        }
        self.is_persisted.store(true, Ordering::SeqCst);

        Ok(Self {
            db: Arc::clone(&self.db),
            account_id: Arc::clone(&self.account_id),
            cache: Arc::clone(&self.cache),
            is_persisted: Arc::clone(&self.is_persisted),
        })
    }

    pub fn resolve_cached_peer_sync(&self, peer_id: PeerId) -> Option<PeerInfo> {
        if let Ok(guard) = self.cache.read() {
            if peer_id == PeerId::self_user() {
                if let Some(uid) = guard.self_user_id {
                    if let Some(pid) = PeerId::user(uid) {
                        if let Some(info) = guard.peers.get(&pid) {
                            return Some(info.clone());
                        }
                    }
                    return Some(PeerInfo::User {
                        id: uid,
                        auth: None,
                        bot: Some(guard.is_bot),
                        is_self: Some(true),
                    });
                }
            } else if let Some(info) = guard.peers.get(&peer_id) {
                return Some(info.clone());
            }
        }
        if !self.is_persisted.load(Ordering::SeqCst) {
            return None;
        }
        let account_id = self.account_id();
        let db_hit = config_repo::get_mtproto_peer(&self.db, &account_id, peer_id)
            .ok()
            .flatten();
        if let Some(ref info) = db_hit {
            if let Ok(mut guard) = self.cache.write() {
                Self::insert_hot_peer(&mut guard, info.clone());
            }
        }
        db_hit
    }

    fn insert_hot_peer(guard: &mut SessionHotCache, peer: PeerInfo) {
        let pid = peer.id();
        if let PeerInfo::User {
            id,
            bot,
            is_self: Some(true),
            ..
        } = &peer
        {
            guard.self_user_id = Some(*id);
            if let Some(b) = bot {
                guard.is_bot = *b;
            }
        }

        if let Some(existing) = guard.peers.get_mut(&pid) {
            existing.extend_info(&peer);
            return;
        }

        if guard.peers.len() >= MAX_HOT_PEERS {
            let self_pid = guard.self_user_id.and_then(PeerId::user);
            let remove_keys: Vec<PeerId> = guard
                .peers
                .keys()
                .copied()
                .filter(|k| Some(*k) != self_pid)
                .take(MAX_HOT_PEERS / 4)
                .collect();
            for k in remove_keys {
                guard.peers.remove(&k);
            }
        }
        guard.peers.insert(pid, peer);
    }

    fn prepare_self_metadata_snapshot(&self, peers: &[PeerInfo]) -> Option<StoredMtprotoSession> {
        let self_peer = peers.iter().find_map(|p| match p {
            PeerInfo::User {
                id,
                bot,
                is_self: Some(true),
                ..
            } => Some((*id, *bot)),
            _ => None,
        });
        let (uid, bot_opt) = self_peer?;
        let mut snap = self.snapshot();
        let changed = snap.self_user_id != Some(uid)
            || bot_opt.is_some_and(|b| b != snap.is_bot);
        if !changed {
            return None;
        }
        snap.self_user_id = Some(uid);
        if let Some(b) = bot_opt {
            snap.is_bot = b;
        }
        Some(snap)
    }
}

impl Session for GuidegramSqliteSession {
    type Error = SqliteSessionError;

    fn home_dc_id(&self) -> Result<i32, Self::Error> {
        let guard = self
            .cache
            .read()
            .map_err(|_| SqliteSessionError("Session cache poisoned".to_string()))?;
        Ok(guard.home_dc)
    }

    fn set_home_dc_id(&self, dc_id: i32) -> BoxFuture<'_, Result<(), Self::Error>> {
        Box::pin(async move {
            {
                let mut guard = self
                    .cache
                    .write()
                    .map_err(|_| SqliteSessionError("Session cache poisoned".to_string()))?;
                guard.home_dc = dc_id;
            }
            if !self.is_persisted.load(Ordering::SeqCst) {
                return Ok(());
            }
            let db = Arc::clone(&self.db);
            let account_id_arc = Arc::clone(&self.account_id);
            tokio::task::spawn_blocking(move || {
                let account_id = account_id_arc
                    .read()
                    .unwrap_or_else(|e| e.into_inner())
                    .clone();
                config_repo::set_home_dc_id(&db, &account_id, dc_id)
            })
            .await
            .map_err(|e| SqliteSessionError(format!("spawn_blocking failed: {e}")))?
            .map_err(SqliteSessionError)
        })
    }

    fn dc_option(&self, dc_id: i32) -> Result<Option<DcOption>, Self::Error> {
        let guard = self
            .cache
            .read()
            .map_err(|_| SqliteSessionError("Session cache poisoned".to_string()))?;
        Ok(guard.dc_options.get(&dc_id).cloned())
    }

    fn set_dc_option(&self, dc_option: &DcOption) -> BoxFuture<'_, Result<(), Self::Error>> {
        let dc_option = dc_option.clone();
        Box::pin(async move {
            {
                let mut guard = self
                    .cache
                    .write()
                    .map_err(|_| SqliteSessionError("Session cache poisoned".to_string()))?;
                guard.dc_options.insert(dc_option.id, dc_option.clone());
            }
            if !self.is_persisted.load(Ordering::SeqCst) {
                return Ok(());
            }
            let db = Arc::clone(&self.db);
            let account_id_arc = Arc::clone(&self.account_id);
            tokio::task::spawn_blocking(move || {
                let account_id = account_id_arc
                    .read()
                    .unwrap_or_else(|e| e.into_inner())
                    .clone();
                config_repo::set_dc_option(&db, &account_id, &dc_option)
            })
            .await
            .map_err(|e| SqliteSessionError(format!("spawn_blocking failed: {e}")))?
            .map_err(SqliteSessionError)
        })
    }

    fn peer(&self, peer: PeerId) -> BoxFuture<'_, Result<Option<PeerInfo>, Self::Error>> {
        Box::pin(async move {
            {
                let guard = self
                    .cache
                    .read()
                    .map_err(|_| SqliteSessionError("Session cache poisoned".to_string()))?;
                if peer == PeerId::self_user() {
                    if let Some(uid) = guard.self_user_id {
                        if let Some(pid) = PeerId::user(uid) {
                            if let Some(info) = guard.peers.get(&pid) {
                                return Ok(Some(info.clone()));
                            }
                        }
                        return Ok(Some(PeerInfo::User {
                            id: uid,
                            auth: None,
                            bot: Some(guard.is_bot),
                            is_self: Some(true),
                        }));
                    }
                } else if let Some(info) = guard.peers.get(&peer) {
                    return Ok(Some(info.clone()));
                }
            }

            if !self.is_persisted.load(Ordering::SeqCst) {
                return Ok(None);
            }
            let db = Arc::clone(&self.db);
            let account_id_arc = Arc::clone(&self.account_id);
            let loaded = tokio::task::spawn_blocking(move || {
                let account_id = account_id_arc
                    .read()
                    .unwrap_or_else(|e| e.into_inner())
                    .clone();
                config_repo::get_mtproto_peer(&db, &account_id, peer)
            })
            .await
            .map_err(|e| SqliteSessionError(format!("spawn_blocking failed: {e}")))?
            .map_err(SqliteSessionError)?;

            if let Some(ref info) = loaded {
                if let Ok(mut guard) = self.cache.write() {
                    Self::insert_hot_peer(&mut guard, info.clone());
                }
            }
            Ok(loaded)
        })
    }

    fn cache_peer(&self, peer: PeerInfo) -> BoxFuture<'_, Result<(), Self::Error>> {
        Box::pin(async move {
            let peer_slice = [peer];
            let self_snap = self.prepare_self_metadata_snapshot(&peer_slice);
            {
                let mut guard = self
                    .cache
                    .write()
                    .map_err(|_| SqliteSessionError("Session cache poisoned".to_string()))?;
                Self::insert_hot_peer(&mut guard, peer_slice[0].clone());
            }
            if !self.is_persisted.load(Ordering::SeqCst) {
                return Ok(());
            }
            let db = Arc::clone(&self.db);
            let account_id_arc = Arc::clone(&self.account_id);
            let peer_for_db = peer_slice[0].clone();
            tokio::task::spawn_blocking(move || {
                let account_id = account_id_arc
                    .read()
                    .unwrap_or_else(|e| e.into_inner())
                    .clone();
                if let Some(snap) = self_snap {
                    config_repo::upsert_mtproto_session(&db, &snap)?;
                }
                config_repo::upsert_mtproto_peer(&db, &account_id, &peer_for_db)
            })
            .await
            .map_err(|e| SqliteSessionError(format!("spawn_blocking failed: {e}")))?
            .map_err(SqliteSessionError)
        })
    }

    fn cache_peers(&self, peers: Vec<PeerInfo>) -> BoxFuture<'_, Result<(), Self::Error>> {
        Box::pin(async move {
            if peers.is_empty() {
                return Ok(());
            }
            let self_snap = self.prepare_self_metadata_snapshot(&peers);
            {
                let mut guard = self
                    .cache
                    .write()
                    .map_err(|_| SqliteSessionError("Session cache poisoned".to_string()))?;
                for peer in &peers {
                    Self::insert_hot_peer(&mut guard, peer.clone());
                }
            }
            if !self.is_persisted.load(Ordering::SeqCst) {
                return Ok(());
            }
            let db = Arc::clone(&self.db);
            let account_id_arc = Arc::clone(&self.account_id);
            tokio::task::spawn_blocking(move || {
                let account_id = account_id_arc
                    .read()
                    .unwrap_or_else(|e| e.into_inner())
                    .clone();
                if let Some(snap) = self_snap {
                    config_repo::upsert_mtproto_session(&db, &snap)?;
                }
                config_repo::upsert_mtproto_peers_batch(&db, &account_id, &peers)
            })
            .await
            .map_err(|e| SqliteSessionError(format!("spawn_blocking failed: {e}")))?
            .map_err(SqliteSessionError)
        })
    }

    fn updates_state(&self) -> BoxFuture<'_, Result<UpdatesState, Self::Error>> {
        Box::pin(async move {
            let guard = self
                .cache
                .read()
                .map_err(|_| SqliteSessionError("Session cache poisoned".to_string()))?;
            Ok(guard.updates_state.clone())
        })
    }

    fn set_update_state(&self, update: UpdateState) -> BoxFuture<'_, Result<(), Self::Error>> {
        Box::pin(async move {
            {
                let mut guard = self
                    .cache
                    .write()
                    .map_err(|_| SqliteSessionError("Session cache poisoned".to_string()))?;
                match &update {
                    UpdateState::All(all) => guard.updates_state = all.clone(),
                    UpdateState::Primary { pts, date, seq } => {
                        guard.updates_state.pts = *pts;
                        guard.updates_state.date = *date;
                        guard.updates_state.seq = *seq;
                    }
                    UpdateState::Secondary { qts } => {
                        guard.updates_state.qts = *qts;
                    }
                    UpdateState::Channel { id, pts } => {
                        if let Some(ch) = guard
                            .updates_state
                            .channels
                            .iter_mut()
                            .find(|c| c.id == *id)
                        {
                            ch.pts = *pts;
                        } else {
                            guard
                                .updates_state
                                .channels
                                .push(ChannelState { id: *id, pts: *pts });
                        }
                    }
                }
            }

            if !self.is_persisted.load(Ordering::SeqCst) {
                return Ok(());
            }
            let db = Arc::clone(&self.db);
            let account_id_arc = Arc::clone(&self.account_id);
            tokio::task::spawn_blocking(move || {
                let account_id = account_id_arc
                    .read()
                    .unwrap_or_else(|e| e.into_inner())
                    .clone();
                config_repo::update_updates_state(&db, &account_id, update)
            })
            .await
            .map_err(|e| SqliteSessionError(format!("spawn_blocking failed: {e}")))?
            .map_err(SqliteSessionError)
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::{AccountInfo, AccountStatus};
    use grammers_session::types::PeerAuth;
    use std::net::{Ipv4Addr, Ipv6Addr, SocketAddrV4, SocketAddrV6};

    fn setup_account(db: &SqliteDb, id: &str) {
        config_repo::upsert_account(
            db,
            &AccountInfo {
                id: id.to_string(),
                first_name: "Test".to_string(),
                status: AccountStatus::Connected,
                ..Default::default()
            },
        )
        .unwrap();
    }

    #[tokio::test(flavor = "multi_thread", worker_threads = 2)]
    async fn test_sqlite_session_trait_persistence() {
        let db = Arc::new(SqliteDb::open_in_memory().unwrap());
        setup_account(&db, "76874126");

        let session = GuidegramSqliteSession::open_or_create(Arc::clone(&db), "76874126").unwrap();
        assert_eq!(session.home_dc_id().unwrap(), 2);
        assert!(session.dc_option(2).unwrap().is_some());

        session.set_home_dc_id(4).await.unwrap();
        assert_eq!(session.home_dc_id().unwrap(), 4);

        let mut dc4 = session.dc_option(4).unwrap().unwrap();
        dc4.auth_key = Some([0x42; 256]);
        session.set_dc_option(&dc4).await.unwrap();

        let self_peer = PeerInfo::User {
            id: 76874126,
            auth: Some(PeerAuth::from_hash(998877)),
            bot: Some(false),
            is_self: Some(true),
        };
        let chan_peer = PeerInfo::Channel {
            id: 1234567890,
            auth: Some(PeerAuth::from_hash(554433)),
            kind: Some(grammers_session::types::ChannelKind::Megagroup),
        };
        session.cache_peers(vec![self_peer.clone(), chan_peer.clone()]).await.unwrap();

        session
            .set_update_state(UpdateState::Primary {
                pts: 100,
                date: 1700000000,
                seq: 3,
            })
            .await
            .unwrap();
        session
            .set_update_state(UpdateState::Channel {
                id: 1234567890,
                pts: 77,
            })
            .await
            .unwrap();

        // Re-open from SQLite to verify full durability
        let reopened = GuidegramSqliteSession::open_or_create(Arc::clone(&db), "76874126").unwrap();
        assert_eq!(reopened.home_dc_id().unwrap(), 4);
        assert_eq!(reopened.dc_option(4).unwrap().unwrap().auth_key, Some([0x42; 256]));
        assert!(reopened.peer(PeerId::self_user()).await.unwrap().is_some());
        let loaded_chan = reopened
            .peer(PeerId::channel_unchecked(1234567890))
            .await
            .unwrap()
            .unwrap();
        assert_eq!(loaded_chan.auth().unwrap().hash(), 554433);
        let state = reopened.updates_state().await.unwrap();
        assert_eq!(state.pts, 100);
        assert_eq!(state.channels.len(), 1);
        assert_eq!(state.channels[0].pts, 77);

        let custom_dc = DcOption {
            id: 5,
            ipv4: SocketAddrV4::new(Ipv4Addr::new(91, 108, 56, 104), 443),
            ipv6: SocketAddrV6::new(Ipv6Addr::new(0x2001, 0xb28, 0xf23f, 0xf005, 0, 0, 0, 0xa), 443, 0, 0),
            auth_key: Some([0x11; 256]),
        };
        reopened.set_dc_option(&custom_dc).await.unwrap();
        assert_eq!(reopened.dc_option(5).unwrap().unwrap().auth_key, Some([0x11; 256]));
    }

    #[tokio::test(flavor = "multi_thread", worker_threads = 2)]
    async fn test_bind_account_id_updates_shared_session_in_place_without_orphans() {
        let db = Arc::new(SqliteDb::open_in_memory().unwrap());
        let temp_id = "pending_auth_999";
        let temp_session =
            Arc::new(GuidegramSqliteSession::open_or_create(Arc::clone(&db), temp_id).unwrap());

        // Pre-auth writes stay in hot cache without failing FK or creating orphan rows
        temp_session.set_home_dc_id(4).await.unwrap();
        let mut dc4 = temp_session.dc_option(4).unwrap().unwrap();
        dc4.auth_key = Some([0x55; 256]);
        temp_session.set_dc_option(&dc4).await.unwrap();
        assert!(config_repo::get_mtproto_session(&db, temp_id).unwrap().is_none());

        // Insert accounts row before bind (matching auth::finalize_authenticated_client)
        setup_account(&db, "88112233");
        let bound_session = Arc::new(
            temp_session
                .bind_account_id("88112233", Some(88112233), false)
                .unwrap(),
        );
        assert_eq!(temp_session.account_id(), "88112233");
        assert_eq!(bound_session.account_id(), "88112233");

        // Subsequent mutations via original Arc (as held by SenderPool) persist under new account_id
        temp_session
            .set_update_state(UpdateState::Primary {
                pts: 42,
                date: 1700001234,
                seq: 7,
            })
            .await
            .unwrap();
        temp_session
            .cache_peer(PeerInfo::User {
                id: 555666,
                auth: Some(PeerAuth::from_hash(123456)),
                bot: Some(false),
                is_self: Some(false),
            })
            .await
            .unwrap();

        assert!(config_repo::get_mtproto_session(&db, temp_id).unwrap().is_none());
        let persisted = GuidegramSqliteSession::open_or_create(Arc::clone(&db), "88112233").unwrap();
        assert_eq!(persisted.home_dc_id().unwrap(), 4);
        assert_eq!(
            persisted.dc_option(4).unwrap().unwrap().auth_key,
            Some([0x55; 256])
        );
        let st = persisted.updates_state().await.unwrap();
        assert_eq!(st.pts, 42);
        assert_eq!(st.seq, 7);
        let cached = persisted
            .peer(PeerId::user_unchecked(555666))
            .await
            .unwrap()
            .unwrap();
        assert_eq!(cached.auth().unwrap().hash(), 123456);
    }
}
