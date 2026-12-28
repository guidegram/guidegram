use crate::models::{AccountInfo, AccountStatus, AppConfig, DeviceProfile, ProxyConfig};
use crate::storage::db::SqliteDb;
use grammers_session::types::{DcOption, PeerAuth, PeerId, PeerInfo, PeerKind, UpdateState, UpdatesState};
use grammers_session::SessionData;
use rusqlite::{params, OptionalExtension};
use serde::{Deserialize, Serialize};
use serde_json::Value;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct StoredMtprotoSession {
    pub account_id: String,
    pub home_dc: i32,
    pub dc_options: Vec<DcOption>,
    pub updates_state: UpdatesState,
    pub self_user_id: Option<i64>,
    pub is_bot: bool,
}

fn read_config_tx(conn: &rusqlite::Connection) -> Result<AppConfig, String> {
    let raw: Option<String> = conn
        .query_row("SELECT json FROM app_config WHERE id = 1", [], |row| {
            row.get(0)
        })
        .optional()
        .map_err(|e| format!("Failed reading app_config: {e}"))?;

    let mut cfg = match raw {
        Some(json) => serde_json::from_str::<AppConfig>(&json)
            .map_err(|e| format!("Failed parsing app_config JSON: {e}"))?,
        None => AppConfig::default(),
    };

    // Hydrate accounts from normalized accounts table if populated
    let accounts = list_accounts_tx(conn)?;
    if !accounts.is_empty() {
        cfg.accounts = accounts;
    }

    Ok(cfg)
}

fn save_config_tx(
    tx: &rusqlite::Transaction<'_>,
    config: &AppConfig,
    now: i64,
) -> Result<(), String> {
    let mut cfg_for_json = config.clone();
    // Never store raw session_string inside app_config JSON
    for acc in &mut cfg_for_json.accounts {
        acc.session_string = None;
    }
    let json = serde_json::to_string(&cfg_for_json)
        .map_err(|e| format!("Failed serializing AppConfig: {e}"))?;

    tx.execute(
        "INSERT INTO app_config (id, json, updated_at)
         VALUES (1, ?1, ?2)
         ON CONFLICT(id) DO UPDATE SET json = excluded.json, updated_at = excluded.updated_at",
        params![json, now],
    )
    .map_err(|e| format!("Failed writing app_config: {e}"))?;

    for (idx, acc) in cfg_for_json.accounts.iter().enumerate() {
        upsert_account_tx(tx, acc, idx as i32, now)?;
    }

    Ok(())
}

pub fn get_config(db: &SqliteDb) -> Result<AppConfig, String> {
    db.with_reader(read_config_tx)
}

pub fn save_config(db: &SqliteDb, config: &AppConfig) -> Result<(), String> {
    let now = chrono::Utc::now().timestamp_millis();
    db.with_writer(|conn| {
        let tx = conn
            .transaction()
            .map_err(|e| format!("Failed starting save_config tx: {e}"))?;
        save_config_tx(&tx, config, now)?;
        tx.commit()
            .map_err(|e| format!("Failed committing save_config tx: {e}"))
    })
}

pub fn update_config(db: &SqliteDb, partial: Value) -> Result<AppConfig, String> {
    let now = chrono::Utc::now().timestamp_millis();
    db.with_writer(|conn| {
        let tx = conn
            .transaction()
            .map_err(|e| format!("Failed starting update_config tx: {e}"))?;

        let current = read_config_tx(&tx)?;
        let mut merged_val = serde_json::to_value(&current)
            .map_err(|e| format!("Failed converting current config to Value: {e}"))?;

        if let (Some(base_obj), Some(patch_obj)) = (merged_val.as_object_mut(), partial.as_object()) {
            for (k, v) in patch_obj {
                base_obj.insert(k.clone(), v.clone());
            }
        }

        let mut updated: AppConfig = serde_json::from_value(merged_val)
            .map_err(|e| format!("Failed deserializing merged AppConfig: {e}"))?;
        for acc in &mut updated.accounts {
            acc.session_string = None;
        }
        save_config_tx(&tx, &updated, now)?;

        tx.commit()
            .map_err(|e| format!("Failed committing update_config tx: {e}"))?;
        Ok(updated)
    })
}

fn upsert_account_tx(
    conn: &rusqlite::Connection,
    acc: &AccountInfo,
    sort_order: i32,
    now: i64,
) -> Result<(), String> {
    let status_str = serde_json::to_string(&acc.status)
        .unwrap_or_else(|_| "\"disconnected\"".to_string())
        .trim_matches('"')
        .to_string();
    let proxy_json = acc
        .proxy_config
        .as_ref()
        .and_then(|p| serde_json::to_string(p).ok());
    let device_json = acc
        .device_profile
        .as_ref()
        .and_then(|d| serde_json::to_string(d).ok());

    conn.execute(
        "INSERT INTO accounts (
            id, phone, first_name, last_name, username, avatar_url, photo_id,
            status, unread_total, is_premium, is_bot, bot_token_enc,
            proxy_json, device_profile_json, sort_order, updated_at
        ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16)
        ON CONFLICT(id) DO UPDATE SET
            phone = excluded.phone,
            first_name = excluded.first_name,
            last_name = excluded.last_name,
            username = excluded.username,
            avatar_url = excluded.avatar_url,
            photo_id = excluded.photo_id,
            status = excluded.status,
            unread_total = excluded.unread_total,
            is_premium = excluded.is_premium,
            is_bot = excluded.is_bot,
            bot_token_enc = excluded.bot_token_enc,
            proxy_json = excluded.proxy_json,
            device_profile_json = excluded.device_profile_json,
            sort_order = excluded.sort_order,
            updated_at = excluded.updated_at",
        params![
            acc.id,
            acc.phone,
            acc.first_name,
            acc.last_name,
            acc.username,
            acc.avatar_url,
            acc.photo_id,
            status_str,
            acc.unread_total,
            acc.is_premium.unwrap_or(false) as i32,
            acc.is_bot.unwrap_or(false) as i32,
            acc.bot_token,
            proxy_json,
            device_json,
            sort_order,
            now,
        ],
    )
    .map_err(|e| format!("Failed upserting account {}: {e}", acc.id))?;
    Ok(())
}

fn row_to_account(row: &rusqlite::Row<'_>) -> rusqlite::Result<AccountInfo> {
    let status_str: Option<String> = row.get(7)?;
    let status = status_str
        .as_deref()
        .and_then(|s| serde_json::from_str::<AccountStatus>(&format!("\"{s}\"")).ok())
        .unwrap_or(AccountStatus::Disconnected);
    let proxy_json: Option<String> = row.get(12)?;
    let proxy_config = proxy_json.and_then(|s| serde_json::from_str::<ProxyConfig>(&s).ok());
    let device_json: Option<String> = row.get(13)?;
    let device_profile = device_json.and_then(|s| serde_json::from_str::<DeviceProfile>(&s).ok());
    let is_premium: i32 = row.get::<_, Option<i32>>(9)?.unwrap_or(0);
    let is_bot: i32 = row.get::<_, Option<i32>>(10)?.unwrap_or(0);

    Ok(AccountInfo {
        id: row.get(0)?,
        phone: row.get::<_, Option<String>>(1)?.unwrap_or_default(),
        first_name: row.get::<_, Option<String>>(2)?.unwrap_or_default(),
        last_name: row.get(3)?,
        username: row.get(4)?,
        avatar_url: row.get(5)?,
        photo_id: row.get(6)?,
        status,
        unread_total: row.get::<_, Option<i32>>(8)?.unwrap_or(0),
        proxy_config,
        is_premium: Some(is_premium != 0),
        is_bot: Some(is_bot != 0),
        bot_token: row.get(11)?,
        session_string: None,
        device_profile,
    })
}

fn list_accounts_tx(conn: &rusqlite::Connection) -> Result<Vec<AccountInfo>, String> {
    let mut stmt = conn
        .prepare(
            "SELECT id, phone, first_name, last_name, username, avatar_url, photo_id,
                    status, unread_total, is_premium, is_bot, bot_token_enc,
                    proxy_json, device_profile_json
             FROM accounts
             ORDER BY sort_order ASC, rowid ASC",
        )
        .map_err(|e| format!("Failed preparing list_accounts: {e}"))?;
    let rows = stmt
        .query_map([], row_to_account)
        .map_err(|e| format!("Failed querying list_accounts: {e}"))?;
    let mut out = Vec::new();
    for row in rows {
        out.push(row.map_err(|e| format!("Failed decoding account row: {e}"))?);
    }
    Ok(out)
}

pub fn list_accounts(db: &SqliteDb) -> Result<Vec<AccountInfo>, String> {
    db.with_reader(list_accounts_tx)
}

pub fn get_account(db: &SqliteDb, account_id: &str) -> Result<Option<AccountInfo>, String> {
    db.with_reader(|conn| {
        conn.query_row(
            "SELECT id, phone, first_name, last_name, username, avatar_url, photo_id,
                    status, unread_total, is_premium, is_bot, bot_token_enc,
                    proxy_json, device_profile_json
             FROM accounts WHERE id = ?1",
            params![account_id],
            row_to_account,
        )
        .optional()
        .map_err(|e| format!("Failed querying account {account_id}: {e}"))
    })
}

pub fn upsert_account(db: &SqliteDb, account: &AccountInfo) -> Result<(), String> {
    let now = chrono::Utc::now().timestamp_millis();
    db.with_writer(|conn| {
        let existing_order: Option<i32> = conn
            .query_row(
                "SELECT sort_order FROM accounts WHERE id = ?1",
                params![account.id],
                |r| r.get(0),
            )
            .optional()
            .map_err(|e| e.to_string())?;
        let sort_order = match existing_order {
            Some(o) => o,
            None => conn
                .query_row("SELECT COALESCE(MAX(sort_order) + 1, 0) FROM accounts", [], |r| {
                    r.get::<_, i32>(0)
                })
                .unwrap_or(0),
        };
        upsert_account_tx(conn, account, sort_order, now)
    })
}

pub fn update_account_status(
    db: &SqliteDb,
    account_id: &str,
    status: AccountStatus,
) -> Result<(), String> {
    let status_str = serde_json::to_string(&status)
        .unwrap_or_else(|_| "\"disconnected\"".to_string())
        .trim_matches('"')
        .to_string();
    let now = chrono::Utc::now().timestamp_millis();
    db.with_writer(|conn| {
        conn.execute(
            "UPDATE accounts SET status = ?2, updated_at = ?3 WHERE id = ?1",
            params![account_id, status_str, now],
        )
        .map_err(|e| format!("Failed updating account status: {e}"))?;
        Ok(())
    })
}

pub fn delete_account(db: &SqliteDb, account_id: &str) -> Result<bool, String> {
    db.with_writer(|conn| {
        let tx = conn
            .transaction()
            .map_err(|e| format!("Failed starting delete_account tx: {e}"))?;
        for table in [
            "mtproto_sessions",
            "mtproto_peers",
            "dialogs",
            "messages_cache",
            "audit_messages",
            "contacts",
            "activity_sessions",
            "contact_changes",
            "user_snapshots",
        ] {
            let sql = format!("DELETE FROM {table} WHERE account_id = ?1");
            tx.execute(&sql, params![account_id])
                .map_err(|e| format!("Failed deleting {table} for {account_id}: {e}"))?;
        }
        let deleted = tx
            .execute("DELETE FROM accounts WHERE id = ?1", params![account_id])
            .map_err(|e| format!("Failed deleting account {account_id}: {e}"))?;
        tx.commit()
            .map_err(|e| format!("Failed committing delete_account tx: {e}"))?;
        Ok(deleted > 0)
    })
}

pub fn reorder_accounts(db: &SqliteDb, ordered_ids: &[String]) -> Result<(), String> {
    let now = chrono::Utc::now().timestamp_millis();
    db.with_writer(|conn| {
        let tx = conn
            .transaction()
            .map_err(|e| format!("Failed starting reorder_accounts tx: {e}"))?;
        for (idx, id) in ordered_ids.iter().enumerate() {
            tx.execute(
                "UPDATE accounts SET sort_order = ?2, updated_at = ?3 WHERE id = ?1",
                params![id, idx as i32, now],
            )
            .map_err(|e| e.to_string())?;
        }
        tx.commit().map_err(|e| e.to_string())
    })
}

pub fn default_dc_options() -> Vec<DcOption> {
    let mut opts: Vec<DcOption> = SessionData::default().dc_options.into_values().collect();
    opts.sort_by_key(|d| d.id);
    opts
}

fn upsert_mtproto_session_tx(
    conn: &rusqlite::Connection,
    sess: &StoredMtprotoSession,
    now: i64,
) -> Result<(), String> {
    let dc_blob = serde_json::to_vec(&sess.dc_options)
        .map_err(|e| format!("Failed serializing dc_options: {e}"))?;
    let upd_blob = serde_json::to_vec(&sess.updates_state)
        .map_err(|e| format!("Failed serializing updates_state: {e}"))?;
    conn.execute(
        "INSERT INTO mtproto_sessions (
            account_id, home_dc, dc_options_blob, updates_state_blob,
            self_user_id, is_bot, updated_at
        ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
        ON CONFLICT(account_id) DO UPDATE SET
            home_dc = excluded.home_dc,
            dc_options_blob = excluded.dc_options_blob,
            updates_state_blob = excluded.updates_state_blob,
            self_user_id = excluded.self_user_id,
            is_bot = excluded.is_bot,
            updated_at = excluded.updated_at",
        params![
            sess.account_id,
            sess.home_dc,
            dc_blob,
            upd_blob,
            sess.self_user_id,
            sess.is_bot as i32,
            now
        ],
    )
    .map_err(|e| format!("Failed upserting mtproto_session: {e}"))?;
    Ok(())
}

pub fn upsert_mtproto_session(db: &SqliteDb, sess: &StoredMtprotoSession) -> Result<(), String> {
    let now = chrono::Utc::now().timestamp_millis();
    db.with_writer(|conn| upsert_mtproto_session_tx(conn, sess, now))
}

pub fn upsert_mtproto_sessions_batch(
    db: &SqliteDb,
    items: &[(StoredMtprotoSession, Option<PeerInfo>)],
) -> Result<(), String> {
    if items.is_empty() {
        return Ok(());
    }
    let now = chrono::Utc::now().timestamp_millis();
    let mut prepared_items = Vec::with_capacity(items.len());
    for (sess, peer_opt) in items {
        let dc_blob = serde_json::to_vec(&sess.dc_options)
            .map_err(|e| format!("Failed serializing dc_options: {e}"))?;
        let upd_blob = serde_json::to_vec(&sess.updates_state)
            .map_err(|e| format!("Failed serializing updates_state: {e}"))?;
        prepared_items.push((sess, dc_blob, upd_blob, peer_opt.as_ref()));
    }

    db.with_writer(|conn| {
        let tx = conn
            .transaction()
            .map_err(|e| format!("Failed starting upsert_mtproto_sessions_batch tx: {e}"))?;
        let mut sess_stmt = tx
            .prepare(
                "INSERT INTO mtproto_sessions (
                    account_id, home_dc, dc_options_blob, updates_state_blob,
                    self_user_id, is_bot, updated_at
                ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
                ON CONFLICT(account_id) DO UPDATE SET
                    home_dc = excluded.home_dc,
                    dc_options_blob = excluded.dc_options_blob,
                    updates_state_blob = excluded.updates_state_blob,
                    self_user_id = excluded.self_user_id,
                    is_bot = excluded.is_bot,
                    updated_at = excluded.updated_at",
            )
            .map_err(|e| format!("Failed preparing mtproto_sessions batch stmt: {e}"))?;
        let mut peer_stmt = tx
            .prepare(
                "INSERT INTO mtproto_peers (account_id, peer_id, peer_kind, access_hash, subtype, min_hash, updated_at)
                 VALUES (?1, ?2, ?3, ?4, ?5, NULL, ?6)
                 ON CONFLICT(account_id, peer_id) DO UPDATE SET
                    peer_kind = excluded.peer_kind,
                    access_hash = COALESCE(excluded.access_hash, mtproto_peers.access_hash),
                    subtype = COALESCE(excluded.subtype, mtproto_peers.subtype),
                    updated_at = excluded.updated_at",
            )
            .map_err(|e| format!("Failed preparing mtproto_peers batch stmt: {e}"))?;

        for (sess, dc_blob, upd_blob, peer_opt) in &prepared_items {
            sess_stmt
                .execute(params![
                    sess.account_id,
                    sess.home_dc,
                    dc_blob,
                    upd_blob,
                    sess.self_user_id,
                    sess.is_bot as i32,
                    now
                ])
                .map_err(|e| format!("Failed upserting mtproto_session {}: {e}", sess.account_id))?;

            if let Some(peer) = peer_opt {
                let (peer_id, peer_kind, access_hash, subtype) = encode_peer_info(peer);
                peer_stmt
                    .execute(params![
                        sess.account_id,
                        peer_id,
                        peer_kind,
                        access_hash,
                        subtype,
                        now
                    ])
                    .map_err(|e| format!("Failed upserting peer {peer_id}: {e}"))?;
            }
        }

        drop(peer_stmt);
        drop(sess_stmt);
        tx.commit()
            .map_err(|e| format!("Failed committing upsert_mtproto_sessions_batch tx: {e}"))
    })
}

fn get_mtproto_session_tx(
    conn: &rusqlite::Connection,
    account_id: &str,
) -> Result<Option<StoredMtprotoSession>, String> {
    conn.query_row(
        "SELECT account_id, home_dc, dc_options_blob, updates_state_blob, self_user_id, is_bot
         FROM mtproto_sessions WHERE account_id = ?1",
        params![account_id],
        |row| {
            let dc_blob: Vec<u8> = row.get(2)?;
            let upd_blob: Vec<u8> = row.get(3)?;
            let is_bot: i32 = row.get::<_, Option<i32>>(5)?.unwrap_or(0);
            let dc_options = serde_json::from_slice::<Vec<DcOption>>(&dc_blob)
                .unwrap_or_else(|_| default_dc_options());
            let updates_state = serde_json::from_slice::<UpdatesState>(&upd_blob)
                .unwrap_or_default();
            Ok(StoredMtprotoSession {
                account_id: row.get(0)?,
                home_dc: row.get(1)?,
                dc_options,
                updates_state,
                self_user_id: row.get(4)?,
                is_bot: is_bot != 0,
            })
        },
    )
    .optional()
    .map_err(|e| format!("Failed reading mtproto_session {account_id}: {e}"))
}

pub fn get_mtproto_session(
    db: &SqliteDb,
    account_id: &str,
) -> Result<Option<StoredMtprotoSession>, String> {
    db.with_reader(|conn| get_mtproto_session_tx(conn, account_id))
}

pub fn set_home_dc_id(db: &SqliteDb, account_id: &str, home_dc: i32) -> Result<(), String> {
    let now = chrono::Utc::now().timestamp_millis();
    db.with_writer(|conn| {
        let updated = conn
            .execute(
                "UPDATE mtproto_sessions SET home_dc = ?2, updated_at = ?3 WHERE account_id = ?1",
                params![account_id, home_dc, now],
            )
            .map_err(|e| format!("Failed updating home_dc: {e}"))?;
        if updated == 0 {
            let dc_blob = serde_json::to_vec(&default_dc_options()).map_err(|e| e.to_string())?;
            let upd_blob = serde_json::to_vec(&UpdatesState::default()).map_err(|e| e.to_string())?;
            conn.execute(
                "INSERT INTO mtproto_sessions (account_id, home_dc, dc_options_blob, updates_state_blob, self_user_id, is_bot, updated_at)
                 VALUES (?1, ?2, ?3, ?4, NULL, 0, ?5)",
                params![account_id, home_dc, dc_blob, upd_blob, now],
            )
            .map_err(|e| format!("Failed inserting default mtproto_session: {e}"))?;
        }
        Ok(())
    })
}

pub fn set_dc_option(db: &SqliteDb, account_id: &str, option: &DcOption) -> Result<(), String> {
    let now = chrono::Utc::now().timestamp_millis();
    db.with_writer(|conn| {
        let tx = conn
            .transaction()
            .map_err(|e| format!("Failed starting set_dc_option tx: {e}"))?;
        let mut sess = get_mtproto_session_tx(&tx, account_id)?.unwrap_or(StoredMtprotoSession {
            account_id: account_id.to_string(),
            home_dc: 2,
            dc_options: default_dc_options(),
            updates_state: UpdatesState::default(),
            self_user_id: None,
            is_bot: false,
        });
        if let Some(existing) = sess.dc_options.iter_mut().find(|d| d.id == option.id) {
            *existing = option.clone();
        } else {
            sess.dc_options.push(option.clone());
        }
        upsert_mtproto_session_tx(&tx, &sess, now)?;
        tx.commit()
            .map_err(|e| format!("Failed committing set_dc_option tx: {e}"))
    })
}

pub fn update_updates_state(
    db: &SqliteDb,
    account_id: &str,
    update: UpdateState,
) -> Result<(), String> {
    let now = chrono::Utc::now().timestamp_millis();
    db.with_writer(|conn| {
        let tx = conn
            .transaction()
            .map_err(|e| format!("Failed starting update_updates_state tx: {e}"))?;
        let mut sess = get_mtproto_session_tx(&tx, account_id)?.unwrap_or(StoredMtprotoSession {
            account_id: account_id.to_string(),
            home_dc: 2,
            dc_options: default_dc_options(),
            updates_state: UpdatesState::default(),
            self_user_id: None,
            is_bot: false,
        });

        match update {
            UpdateState::All(all) => sess.updates_state = all,
            UpdateState::Primary { pts, date, seq } => {
                sess.updates_state.pts = pts;
                sess.updates_state.date = date;
                sess.updates_state.seq = seq;
            }
            UpdateState::Secondary { qts } => {
                sess.updates_state.qts = qts;
            }
            UpdateState::Channel { id, pts } => {
                if let Some(ch) = sess.updates_state.channels.iter_mut().find(|c| c.id == id) {
                    ch.pts = pts;
                } else {
                    sess.updates_state
                        .channels
                        .push(grammers_session::types::ChannelState { id, pts });
                }
            }
        }

        upsert_mtproto_session_tx(&tx, &sess, now)?;
        tx.commit()
            .map_err(|e| format!("Failed committing update_updates_state tx: {e}"))
    })
}

pub fn upsert_mtproto_peer(db: &SqliteDb, account_id: &str, peer: &PeerInfo) -> Result<(), String> {
    upsert_mtproto_peers_batch(db, account_id, std::slice::from_ref(peer))
}

pub fn upsert_mtproto_peers_batch(
    db: &SqliteDb,
    account_id: &str,
    peers: &[PeerInfo],
) -> Result<(), String> {
    if peers.is_empty() {
        return Ok(());
    }
    let now = chrono::Utc::now().timestamp_millis();
    db.with_writer(|conn| {
        let tx = conn
            .transaction()
            .map_err(|e| format!("Failed starting upsert_mtproto_peers_batch tx: {e}"))?;
        let mut stmt = tx
            .prepare(
                "INSERT INTO mtproto_peers (account_id, peer_id, peer_kind, access_hash, subtype, min_hash, updated_at)
                 VALUES (?1, ?2, ?3, ?4, ?5, NULL, ?6)
                 ON CONFLICT(account_id, peer_id) DO UPDATE SET
                    peer_kind = excluded.peer_kind,
                    access_hash = COALESCE(excluded.access_hash, mtproto_peers.access_hash),
                    subtype = COALESCE(excluded.subtype, mtproto_peers.subtype),
                    updated_at = excluded.updated_at",
            )
            .map_err(|e| e.to_string())?;

        for peer in peers {
            let (peer_id, peer_kind, access_hash, subtype) = encode_peer_info(peer);
            stmt.execute(params![account_id, peer_id, peer_kind, access_hash, subtype, now])
                .map_err(|e| format!("Failed upserting peer {peer_id}: {e}"))?;
        }
        drop(stmt);
        tx.commit().map_err(|e| e.to_string())
    })
}

pub fn get_mtproto_peer(
    db: &SqliteDb,
    account_id: &str,
    peer_id: PeerId,
) -> Result<Option<PeerInfo>, String> {
    if peer_id == PeerId::self_user() {
        // Resolve self_user from mtproto_sessions
        if let Some(sess) = get_mtproto_session(db, account_id)? {
            if let Some(uid) = sess.self_user_id {
                return Ok(Some(PeerInfo::User {
                    id: uid,
                    auth: None,
                    bot: Some(sess.is_bot),
                    is_self: Some(true),
                }));
            }
        }
        return Ok(None);
    }

    let raw_id = match peer_id.bot_api_dialog_id() {
        Some(id) => id,
        None => return Ok(None),
    };

    db.with_reader(|conn| {
        conn.query_row(
            "SELECT peer_id, peer_kind, access_hash, subtype
             FROM mtproto_peers WHERE account_id = ?1 AND peer_id = ?2",
            params![account_id, raw_id],
            |row| {
                let id_val: i64 = row.get(0)?;
                let kind_val: i32 = row.get(1)?;
                let access_hash: Option<i64> = row.get(2)?;
                let subtype: Option<i32> = row.get(3)?;
                Ok(decode_peer_info(id_val, kind_val, access_hash, subtype))
            },
        )
        .optional()
        .map_err(|e| format!("Failed querying mtproto_peer: {e}"))
    })
}

fn encode_peer_info(peer: &PeerInfo) -> (i64, i32, Option<i64>, Option<i32>) {
    match peer {
        PeerInfo::User {
            id,
            auth,
            bot,
            is_self,
        } => {
            let pid = PeerId::user_unchecked(*id).bot_api_dialog_id_unchecked();
            let mut flags = 0i32;
            if bot == &Some(true) {
                flags |= 1;
            }
            if is_self == &Some(true) {
                flags |= 2;
            }
            (pid, 1, auth.map(|a| a.hash()), Some(flags))
        }
        PeerInfo::Chat { id } => {
            let pid = PeerId::chat_unchecked(*id).bot_api_dialog_id_unchecked();
            (pid, 2, None, None)
        }
        PeerInfo::Channel { id, auth, kind } => {
            let pid = PeerId::channel_unchecked(*id).bot_api_dialog_id_unchecked();
            let st = kind.map(|k| k as i32);
            (pid, 3, auth.map(|a| a.hash()), st)
        }
    }
}

fn decode_peer_info(
    bot_api_id: i64,
    peer_kind: i32,
    access_hash: Option<i64>,
    subtype: Option<i32>,
) -> PeerInfo {
    let pid = PeerId::from_bot_api_dialog_id(bot_api_id).unwrap_or_else(|| PeerId::user_unchecked(1));
    let bare = pid.bare_id().unwrap_or(bot_api_id.abs());
    let auth = access_hash.map(PeerAuth::from_hash);

    match peer_kind {
        1 => {
            let flags = subtype.unwrap_or(0);
            PeerInfo::User {
                id: bare,
                auth,
                bot: if flags & 1 != 0 { Some(true) } else { None },
                is_self: if flags & 2 != 0 { Some(true) } else { None },
            }
        }
        2 => PeerInfo::Chat { id: bare },
        3 => {
            use grammers_session::types::ChannelKind;
            let kind = match subtype {
                Some(1) => Some(ChannelKind::Broadcast),
                Some(2) => Some(ChannelKind::Megagroup),
                Some(3) => Some(ChannelKind::Gigagroup),
                Some(4) => Some(ChannelKind::Community),
                _ => None,
            };
            PeerInfo::Channel {
                id: bare,
                auth,
                kind,
            }
        }
        _ => match pid.kind() {
            PeerKind::User => PeerInfo::User {
                id: bare,
                auth,
                bot: None,
                is_self: None,
            },
            PeerKind::Chat => PeerInfo::Chat { id: bare },
            PeerKind::Channel => PeerInfo::Channel {
                id: bare,
                auth,
                kind: None,
            },
        },
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::net::{Ipv4Addr, Ipv6Addr, SocketAddrV4, SocketAddrV6};

    #[test]
    fn test_pending_session_without_fk_and_cascade_delete() {
        let db = SqliteDb::open_in_memory().unwrap();

        // 1. Temporary auth session can persist before account exists
        set_home_dc_id(&db, "pending_auth_1", 4).unwrap();
        let pending = get_mtproto_session(&db, "pending_auth_1").unwrap().unwrap();
        assert_eq!(pending.home_dc, 4);

        // 2. Account + data across all 10 tables
        let acc = AccountInfo {
            id: "1001".to_string(),
            phone: "+1001".to_string(),
            first_name: "Alice".to_string(),
            ..Default::default()
        };
        upsert_account(&db, &acc).unwrap();
        set_home_dc_id(&db, "1001", 2).unwrap();
        upsert_mtproto_peer(
            &db,
            "1001",
            &PeerInfo::User {
                id: 55,
                auth: Some(PeerAuth::from_hash(99)),
                bot: None,
                is_self: None,
            },
        )
        .unwrap();

        db.with_writer(|conn| {
            conn.execute(
                "INSERT INTO dialogs (account_id, chat_id, title, payload_json) VALUES ('1001', '55', 'Bob', '{}')",
                [],
            ).map_err(|e| e.to_string())?;
            conn.execute(
                "INSERT INTO messages_cache (account_id, chat_id, msg_id, date, payload_json) VALUES ('1001', '55', 1, 10, '{}')",
                [],
            ).map_err(|e| e.to_string())?;
            conn.execute(
                "INSERT INTO audit_messages (account_id, chat_id, msg_id, payload_json, updated_at) VALUES ('1001', '55', 1, '{}', 10)",
                [],
            ).map_err(|e| e.to_string())?;
            conn.execute(
                "INSERT INTO contacts (account_id, user_id, payload_json) VALUES ('1001', '55', '{}')",
                [],
            ).map_err(|e| e.to_string())?;
            conn.execute(
                "INSERT INTO activity_sessions (account_id, user_id, status, started_at) VALUES ('1001', '55', 'online', 10)",
                [],
            ).map_err(|e| e.to_string())?;
            conn.execute(
                "INSERT INTO contact_changes (account_id, user_id, change_type, detected_at) VALUES ('1001', '55', 'name_change', 10)",
                [],
            ).map_err(|e| e.to_string())?;
            conn.execute(
                "INSERT INTO user_snapshots (account_id, user_id, payload_json, updated_at) VALUES ('1001', '55', '{}', 10)",
                [],
            ).map_err(|e| e.to_string())?;
            Ok(())
        })
        .unwrap();

        assert!(delete_account(&db, "1001").unwrap());
        assert!(get_account(&db, "1001").unwrap().is_none());
        assert!(get_mtproto_session(&db, "1001").unwrap().is_none());
        // Unrelated pending session remains intact
        assert!(get_mtproto_session(&db, "pending_auth_1").unwrap().is_some());

        db.with_reader(|conn| {
            for table in [
                "mtproto_sessions",
                "mtproto_peers",
                "dialogs",
                "messages_cache",
                "audit_messages",
                "contacts",
                "activity_sessions",
                "contact_changes",
                "user_snapshots",
            ] {
                let sql = format!("SELECT COUNT(*) FROM {table} WHERE account_id = '1001'");
                let cnt: i64 = conn.query_row(&sql, [], |r| r.get(0)).map_err(|e| e.to_string())?;
                assert_eq!(cnt, 0, "Table {table} still has rows for deleted account");
            }
            Ok(())
        })
        .unwrap();
    }

    #[test]
    fn test_atomic_config_dc_option_and_updates_state() {
        let db = SqliteDb::open_in_memory().unwrap();
        let updated = update_config(&db, serde_json::json!({ "ghostMode": true, "theme": "midnight" })).unwrap();
        assert!(updated.ghost_mode);
        assert_eq!(updated.theme, "midnight");
        assert!(get_config(&db).unwrap().ghost_mode);

        let key = [7u8; 256];
        let opt = DcOption {
            id: 5,
            ipv4: SocketAddrV4::new(Ipv4Addr::new(91, 108, 56, 130), 443),
            ipv6: SocketAddrV6::new(Ipv6Addr::UNSPECIFIED, 443, 0, 0),
            auth_key: Some(key),
        };
        set_dc_option(&db, "pending_qr_1", &opt).unwrap();
        update_updates_state(
            &db,
            "pending_qr_1",
            UpdateState::Primary {
                pts: 123,
                date: 456,
                seq: 7,
            },
        )
        .unwrap();
        update_updates_state(&db, "pending_qr_1", UpdateState::Channel { id: 99, pts: 88 }).unwrap();

        let sess = get_mtproto_session(&db, "pending_qr_1").unwrap().unwrap();
        assert_eq!(sess.dc_options.iter().find(|d| d.id == 5).unwrap().auth_key, Some(key));
        assert_eq!(sess.updates_state.pts, 123);
        assert_eq!(sess.updates_state.date, 456);
        assert_eq!(sess.updates_state.seq, 7);
        assert_eq!(sess.updates_state.channels[0].id, 99);
        assert_eq!(sess.updates_state.channels[0].pts, 88);
    }
}
