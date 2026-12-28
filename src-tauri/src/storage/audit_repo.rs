use crate::models::{
    AppConfig, MessageEditRevision, MessageEntityItem, MessageItem, ShieldAuditStats,
    ShieldVaultChatSummary, ShieldVaultDeletedSummary, ShieldVaultSummary,
};
use crate::storage::db::SqliteDb;
use crate::storage::messages_repo;
use rusqlite::{params, OptionalExtension};
use std::collections::{HashMap, HashSet};

pub fn should_audit_chat(
    db: &SqliteDb,
    cfg: &AppConfig,
    account_id: &str,
    chat_id: &str,
    is_edit: bool,
) -> bool {
    if chat_id.is_empty() {
        return false;
    }
    let is_channel = chat_id.starts_with("-100");
    let is_group = chat_id.starts_with('-') && !is_channel;
    let is_private = !chat_id.starts_with('-');

    if is_private {
        return if is_edit {
            cfg.audit_track_edited_private.unwrap_or(true)
        } else {
            cfg.audit_track_deleted_private.unwrap_or(true)
        };
    }

    let already_tracked: bool = db
        .with_reader(|conn| {
            let exists: Option<i32> = conn
                .query_row(
                    "SELECT 1 FROM audit_messages WHERE account_id = ?1 AND chat_id = ?2 LIMIT 1",
                    params![account_id, chat_id],
                    |r| r.get(0),
                )
                .optional()
                .map_err(|e| e.to_string())?;
            Ok(exists.is_some())
        })
        .unwrap_or(false);

    if is_group {
        let allowed = if is_edit {
            cfg.audit_track_edited_groups.unwrap_or(true)
        } else {
            cfg.audit_track_deleted_groups.unwrap_or(true)
        };
        if !allowed {
            return false;
        }
        if already_tracked {
            return true;
        }
        let max_groups = cfg.audit_max_tracked_groups.unwrap_or(25) as i64;
        let current_groups: i64 = db
            .with_reader(|conn| {
                conn.query_row(
                    "SELECT COUNT(DISTINCT chat_id) FROM audit_messages
                     WHERE account_id = ?1 AND chat_id LIKE '-%' AND chat_id NOT LIKE '-100%'",
                    params![account_id],
                    |r| r.get(0),
                )
                .map_err(|e| e.to_string())
            })
            .unwrap_or(0);
        return current_groups < max_groups;
    }

    if is_channel {
        let allowed = if is_edit {
            cfg.audit_track_edited_channels.unwrap_or(false)
        } else {
            cfg.audit_track_deleted_channels.unwrap_or(false)
        };
        if !allowed {
            return false;
        }
        if already_tracked {
            return true;
        }
        let max_channels = cfg.audit_max_tracked_channels.unwrap_or(10) as i64;
        let current_channels: i64 = db
            .with_reader(|conn| {
                conn.query_row(
                    "SELECT COUNT(DISTINCT chat_id) FROM audit_messages
                     WHERE account_id = ?1 AND chat_id LIKE '-100%'",
                    params![account_id],
                    |r| r.get(0),
                )
                .map_err(|e| e.to_string())
            })
            .unwrap_or(0);
        return current_channels < max_channels;
    }

    true
}

fn sanitize_audit_item(item: &mut MessageItem) -> bool {
    let is_deleted = item.is_deleted_locally.unwrap_or(false);
    let has_edits = item
        .edit_history
        .as_ref()
        .is_some_and(|h| !h.is_empty());
    if !is_deleted && !has_edits {
        return false;
    }
    let is_ghost = (item.text.is_empty() || item.text == "[Message deleted]")
        && item.media_type.is_none()
        && !has_edits;
    if is_ghost {
        return false;
    }
    if let Some(ref av) = item.sender_avatar_url {
        if av.starts_with("data:") {
            item.sender_avatar_url = None;
        }
    }
    if let Some(ref mut revs) = item.edit_history {
        for rev in revs.iter_mut() {
            if let Some(ref st) = rev.stripped_thumb {
                if item.stripped_thumb.as_deref() == Some(st.as_str()) || st.len() > 500 {
                    rev.stripped_thumb = None;
                }
            }
        }
    }
    true
}

pub fn upsert_audit_items(
    db: &SqliteDb,
    account_id: &str,
    items: &[MessageItem],
) -> Result<usize, String> {
    if items.is_empty() {
        return Ok(0);
    }
    let now = chrono::Utc::now().timestamp_millis();
    db.with_writer(|conn| {
        let tx = conn
            .transaction()
            .map_err(|e| format!("Failed starting upsert_audit_items tx: {e}"))?;
        let mut check_stmt = tx
            .prepare(
                "SELECT is_deleted, deleted_at, edit_history_json
                 FROM audit_messages
                 WHERE account_id = ?1 AND chat_id = ?2 AND msg_id = ?3",
            )
            .map_err(|e| e.to_string())?;
        let mut stmt = tx
            .prepare(
                "INSERT INTO audit_messages (
                    account_id, chat_id, msg_id, is_deleted, deleted_at, is_edited,
                    edit_history_json, payload_json, updated_at
                ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)
                ON CONFLICT(account_id, chat_id, msg_id) DO UPDATE SET
                    is_deleted = MAX(audit_messages.is_deleted, excluded.is_deleted),
                    deleted_at = COALESCE(audit_messages.deleted_at, excluded.deleted_at),
                    is_edited = MAX(audit_messages.is_edited, excluded.is_edited),
                    edit_history_json = COALESCE(excluded.edit_history_json, audit_messages.edit_history_json),
                    payload_json = excluded.payload_json,
                    updated_at = excluded.updated_at",
            )
            .map_err(|e| e.to_string())?;
        let mut inserted = 0usize;
        for raw in items {
            let mut item = raw.clone();
            item.account_id = account_id.to_string();
            if !sanitize_audit_item(&mut item) {
                continue;
            }
            let existing: Option<(i32, Option<i64>, Option<String>)> = check_stmt
                .query_row(params![account_id, item.chat_id, item.id], |r| {
                    Ok((r.get(0)?, r.get(1)?, r.get(2)?))
                })
                .optional()
                .map_err(|e| e.to_string())?;
            if let Some((prev_deleted, prev_deleted_at, prev_edit_hist)) = existing {
                if prev_deleted != 0 {
                    item.is_deleted_locally = Some(true);
                    if item.deleted_at.is_none() {
                        item.deleted_at = prev_deleted_at;
                    }
                }
                if !item.edit_history.as_ref().is_some_and(|h| !h.is_empty()) {
                    if let Some(hist_json) = prev_edit_hist {
                        if let Ok(revs) =
                            serde_json::from_str::<Vec<MessageEditRevision>>(&hist_json)
                        {
                            if !revs.is_empty() {
                                item.edit_history = Some(revs);
                            }
                        }
                    }
                }
            }
            let is_deleted = item.is_deleted_locally.unwrap_or(false) as i32;
            let is_edited = item
                .edit_history
                .as_ref()
                .is_some_and(|h| !h.is_empty()) as i32;
            let edit_hist_json = item
                .edit_history
                .as_ref()
                .and_then(|h| serde_json::to_string(h).ok());
            let payload_json = serde_json::to_string(&item).map_err(|e| e.to_string())?;
            stmt.execute(params![
                account_id,
                item.chat_id,
                item.id,
                is_deleted,
                item.deleted_at,
                is_edited,
                edit_hist_json,
                payload_json,
                now
            ])
            .map_err(|e| e.to_string())?;
            inserted += 1;
        }
        drop(stmt);
        drop(check_stmt);
        tx.commit().map_err(|e| e.to_string())?;
        Ok(inserted)
    })
}

fn get_audit_item(
    db: &SqliteDb,
    account_id: &str,
    chat_id: &str,
    msg_id: i32,
) -> Result<Option<MessageItem>, String> {
    db.with_reader(|conn| {
        let raw: Option<String> = conn
            .query_row(
                "SELECT payload_json FROM audit_messages WHERE account_id = ?1 AND chat_id = ?2 AND msg_id = ?3",
                params![account_id, chat_id, msg_id],
                |r| r.get(0),
            )
            .optional()
            .map_err(|e| e.to_string())?;
        Ok(raw.and_then(|s| serde_json::from_str::<MessageItem>(&s).ok()))
    })
}

fn find_audit_chat_for_message(
    db: &SqliteDb,
    account_id: &str,
    msg_id: i32,
) -> Result<Option<String>, String> {
    db.with_reader(|conn| {
        let non_chan: Option<String> = conn
            .query_row(
                "SELECT chat_id FROM audit_messages
                 WHERE account_id = ?1 AND msg_id = ?2 AND chat_id NOT LIKE '-100%'
                 LIMIT 1",
                params![account_id, msg_id],
                |r| r.get(0),
            )
            .optional()
            .map_err(|e| e.to_string())?;
        if non_chan.is_some() {
            return Ok(non_chan);
        }
        conn.query_row(
            "SELECT chat_id FROM audit_messages WHERE account_id = ?1 AND msg_id = ?2 LIMIT 1",
            params![account_id, msg_id],
            |r| r.get(0),
        )
        .optional()
        .map_err(|e| e.to_string())
    })
}

#[allow(clippy::too_many_arguments)]
pub fn record_message_edit(
    db: &SqliteDb,
    cfg: &AppConfig,
    account_id: &str,
    chat_id: &str,
    msg_id: i32,
    new_text: &str,
    edit_date: i64,
    entities: Option<Vec<MessageEntityItem>>,
    is_outgoing: Option<bool>,
    sender_name: Option<String>,
) -> Result<Option<MessageItem>, String> {
    if account_id.is_empty() || msg_id <= 0 {
        return Ok(None);
    }
    let target_chat_id = if !chat_id.is_empty() {
        chat_id.to_string()
    } else if let Some(cid) = messages_repo::find_non_channel_chat_for_message(db, account_id, msg_id)? {
        cid
    } else if let Some(cid) = find_audit_chat_for_message(db, account_id, msg_id)? {
        cid
    } else {
        return Ok(None);
    };

    if !should_audit_chat(db, cfg, account_id, &target_chat_id, true) {
        return Ok(None);
    }

    let now_sec = chrono::Utc::now().timestamp();
    let existing = get_audit_item(db, account_id, &target_chat_id, msg_id)?;
    let item = if let Some(mut ex) = existing {
        let mut prior_history = ex.edit_history.clone().unwrap_or_default();
        let prior_text = ex.text.clone();
        let last_same = prior_history
            .last()
            .is_some_and(|r| r.text == prior_text);
        if !prior_text.is_empty() && prior_text != new_text && !last_same {
            prior_history.push(MessageEditRevision {
                text: prior_text,
                date: ex.edit_date.unwrap_or(if ex.date > 0 { ex.date } else { now_sec }),
                entities: ex.entities.clone(),
                media_type: ex.media_type.clone(),
                media_meta: None,
                media_thumbnail_url: ex.media_thumbnail_url.clone(),
                stripped_thumb: None,
            });
        }
        ex.text = new_text.to_string();
        ex.edit_date = Some(edit_date);
        if let Some(ents) = entities {
            ex.entities = Some(ents);
        }
        if let Some(out) = is_outgoing {
            ex.is_outgoing = out;
        }
        if ex.sender_name.is_none() {
            ex.sender_name = sender_name;
        }
        ex.edit_history = Some(prior_history);
        ex
    } else {
        let recent = messages_repo::get_cached_message(db, account_id, &target_chat_id, msg_id)?;
        let mut prior_history = Vec::new();
        if let Some(ref r) = recent {
            if !r.text.is_empty() && r.text != new_text {
                prior_history.push(MessageEditRevision {
                    text: r.text.clone(),
                    date: r.edit_date.unwrap_or(if r.date > 0 { r.date } else { now_sec }),
                    entities: r.entities.clone(),
                    media_type: r.media_type.clone(),
                    media_meta: None,
                    media_thumbnail_url: r.media_thumbnail_url.clone(),
                    stripped_thumb: None,
                });
            }
        }
        let mut base = recent.unwrap_or_default();
        base.id = msg_id;
        base.chat_id = target_chat_id.clone();
        base.account_id = account_id.to_string();
        base.text = new_text.to_string();
        if base.date == 0 {
            base.date = edit_date;
        }
        base.edit_date = Some(edit_date);
        if let Some(out) = is_outgoing {
            base.is_outgoing = out;
        }
        if sender_name.is_some() && base.sender_name.is_none() {
            base.sender_name = sender_name;
        }
        if let Some(ents) = entities {
            base.entities = Some(ents);
        }
        base.edit_history = Some(prior_history);
        base
    };

    upsert_audit_items(db, account_id, std::slice::from_ref(&item))?;
    let _ = messages_repo::upsert_messages(db, account_id, &target_chat_id, std::slice::from_ref(&item));
    Ok(Some(item))
}

pub fn record_message_delete(
    db: &SqliteDb,
    cfg: &AppConfig,
    account_id: &str,
    chat_id: &str,
    msg_ids: &[i32],
) -> Result<Vec<MessageItem>, String> {
    if account_id.is_empty() || msg_ids.is_empty() {
        return Ok(Vec::new());
    }
    let now = chrono::Utc::now().timestamp();
    let mut deleted_items = Vec::new();
    let mut to_persist = Vec::new();

    for &msg_id in msg_ids {
        let target_chat_id = if !chat_id.is_empty() {
            chat_id.to_string()
        } else if let Some(cid) =
            messages_repo::find_non_channel_chat_for_message(db, account_id, msg_id)?
        {
            cid
        } else if let Some(cid) = find_audit_chat_for_message(db, account_id, msg_id)? {
            cid
        } else {
            continue;
        };

        if !should_audit_chat(db, cfg, account_id, &target_chat_id, false) {
            continue;
        }

        if let Some(mut existing) = get_audit_item(db, account_id, &target_chat_id, msg_id)? {
            existing.is_deleted_locally = Some(true);
            if existing.deleted_at.is_none() {
                existing.deleted_at = Some(now);
            }
            to_persist.push(existing.clone());
            deleted_items.push(existing);
        } else if let Some(mut recent) =
            messages_repo::get_cached_message(db, account_id, &target_chat_id, msg_id)?
        {
            recent.is_deleted_locally = Some(true);
            recent.deleted_at = Some(now);
            to_persist.push(recent.clone());
            deleted_items.push(recent);
        } else {
            // Do NOT persist empty ghost tombstones to disk/DB!
            deleted_items.push(MessageItem {
                id: msg_id,
                chat_id: target_chat_id,
                account_id: account_id.to_string(),
                text: "[Message deleted]".to_string(),
                date: now,
                is_outgoing: false,
                is_deleted_locally: Some(true),
                deleted_at: Some(now),
                ..Default::default()
            });
        }
    }

    if !to_persist.is_empty() {
        upsert_audit_items(db, account_id, &to_persist)?;
    }

    Ok(deleted_items)
}

pub fn get_audit_log(
    db: &SqliteDb,
    account_id: &str,
    chat_id: &str,
) -> Result<Vec<MessageItem>, String> {
    db.with_reader(|conn| {
        let mut stmt = conn
            .prepare(
                "SELECT payload_json FROM audit_messages
                 WHERE account_id = ?1 AND chat_id = ?2
                 ORDER BY msg_id ASC",
            )
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map(params![account_id, chat_id], |r| r.get::<_, String>(0))
            .map_err(|e| e.to_string())?;
        let mut out = Vec::new();
        for r in rows {
            if let Ok(item) = serde_json::from_str::<MessageItem>(&r.map_err(|e| e.to_string())?) {
                out.push(item);
            }
        }
        out.sort_by_key(|m| (m.date, m.id));
        Ok(out)
    })
}

pub fn merge_audit_into_messages(
    db: &SqliteDb,
    account_id: &str,
    chat_id: &str,
    live_messages: &[MessageItem],
    keep_deleted: bool,
) -> Result<Vec<MessageItem>, String> {
    if account_id.is_empty() || chat_id.is_empty() {
        return Ok(live_messages.to_vec());
    }
    let audit_items = get_audit_log(db, account_id, chat_id)?;
    if audit_items.is_empty() {
        return Ok(live_messages.to_vec());
    }

    let mut map: HashMap<i32, MessageItem> = live_messages
        .iter()
        .cloned()
        .map(|m| (m.id, m))
        .collect();

    for audit_msg in audit_items {
        if let Some(live) = map.get_mut(&audit_msg.id) {
            if audit_msg
                .edit_history
                .as_ref()
                .is_some_and(|h| !h.is_empty())
            {
                live.edit_history = audit_msg.edit_history;
            }
            if audit_msg.edit_date.is_some() {
                live.edit_date = audit_msg.edit_date;
            }
            if audit_msg.is_deleted_locally.unwrap_or(false) {
                live.is_deleted_locally = Some(true);
                live.deleted_at = audit_msg.deleted_at;
            }
        } else if keep_deleted && audit_msg.is_deleted_locally.unwrap_or(false) {
            let is_ghost = (audit_msg.text.is_empty() || audit_msg.text == "[Message deleted]")
                && audit_msg.media_type.is_none();
            if !is_ghost {
                map.insert(audit_msg.id, audit_msg);
            }
        }
    }

    let mut out: Vec<MessageItem> = map.into_values().collect();
    out.sort_by_key(|m| (m.date, m.id));
    Ok(out)
}

pub fn get_audit_stats(
    db: &SqliteDb,
    account_id: &str,
    chat_id: Option<&str>,
) -> Result<ShieldAuditStats, String> {
    if account_id.is_empty() {
        return Ok(ShieldAuditStats::default());
    }
    db.with_reader(|conn| {
        let mut total_deleted = 0u64;
        let mut total_edits = 0u64;
        let mut chats_seen = HashSet::new();
        let mut approx_bytes = 0u64;

        let query = if chat_id.is_some() {
            "SELECT chat_id, payload_json FROM audit_messages WHERE account_id = ?1 AND chat_id = ?2"
        } else {
            "SELECT chat_id, payload_json FROM audit_messages WHERE account_id = ?1"
        };
        let mut stmt = conn.prepare(query).map_err(|e| e.to_string())?;
        let mut rows = if let Some(cid) = chat_id {
            stmt.query(params![account_id, cid]).map_err(|e| e.to_string())?
        } else {
            stmt.query(params![account_id]).map_err(|e| e.to_string())?
        };
        while let Some(row) = rows.next().map_err(|e| e.to_string())? {
            let cid: String = row.get(0).map_err(|e| e.to_string())?;
            let json: String = row.get(1).map_err(|e| e.to_string())?;
            approx_bytes += json.len() as u64;
            chats_seen.insert(cid);
            if let Ok(m) = serde_json::from_str::<MessageItem>(&json) {
                if m.is_deleted_locally.unwrap_or(false) {
                    total_deleted += 1;
                }
                if let Some(ref revs) = m.edit_history {
                    total_edits += revs.len() as u64;
                }
            }
        }
        Ok(ShieldAuditStats {
            total_deleted,
            total_edits,
            total_chats: chats_seen.len() as u64,
            disk_size_bytes: approx_bytes,
        })
    })
}

pub fn get_shield_vault_summary(
    db: &SqliteDb,
    account_id: &str,
) -> Result<ShieldVaultSummary, String> {
    if account_id.is_empty() {
        return Ok(ShieldVaultSummary::default());
    }
    db.with_reader(|conn| {
        let mut stmt = conn
            .prepare("SELECT chat_id, payload_json FROM audit_messages WHERE account_id = ?1")
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map(params![account_id], |r| {
                Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?))
            })
            .map_err(|e| e.to_string())?;

        let mut per_chat: HashMap<String, (u64, u64, u64, Vec<ShieldVaultDeletedSummary>)> =
            HashMap::new();
        let mut total_deleted_count = 0u64;
        let mut total_edited_count = 0u64;
        let mut estimated_disk_bytes = 0u64;

        for row in rows {
            let (chat_id, json) = row.map_err(|e| e.to_string())?;
            let bytes = json.len() as u64;
            estimated_disk_bytes += bytes;
            let entry = per_chat
                .entry(chat_id)
                .or_insert_with(|| (0, 0, 0, Vec::new()));
            entry.2 += bytes;
            if let Ok(m) = serde_json::from_str::<MessageItem>(&json) {
                if m.is_deleted_locally.unwrap_or(false) {
                    entry.0 += 1;
                    total_deleted_count += 1;
                    let truncated: String = m.text.chars().take(160).collect();
                    entry.3.push(ShieldVaultDeletedSummary {
                        id: m.id,
                        text: truncated,
                        date: m.date,
                        deleted_at: m.deleted_at,
                        sender_name: m.sender_name,
                        media_type: m.media_type,
                    });
                }
                if m.edit_history.as_ref().is_some_and(|h| !h.is_empty()) {
                    entry.1 += 1;
                    total_edited_count += 1;
                }
            }
        }

        let mut chats: Vec<ShieldVaultChatSummary> = per_chat
            .into_iter()
            .filter(|(_, (d, e, _, _))| *d > 0 || *e > 0)
            .map(|(chat_id, (deleted_count, edited_count, estimated_bytes, mut deleted_messages))| {
                deleted_messages.sort_by(|a, b| {
                    b.deleted_at
                        .unwrap_or(b.date)
                        .cmp(&a.deleted_at.unwrap_or(a.date))
                });
                ShieldVaultChatSummary {
                    chat_id,
                    deleted_count,
                    edited_count,
                    estimated_bytes,
                    deleted_messages,
                }
            })
            .collect();

        chats.sort_by(|a, b| {
            b.deleted_count
                .cmp(&a.deleted_count)
                .then_with(|| b.estimated_bytes.cmp(&a.estimated_bytes))
        });

        let estimated_ram_bytes = ((estimated_disk_bytes as f64) * 2.5).round() as u64;
        Ok(ShieldVaultSummary {
            total_deleted_count,
            total_edited_count,
            estimated_disk_bytes,
            estimated_ram_bytes,
            chats,
        })
    })
}

pub fn purge_chat_deleted_messages(
    db: &SqliteDb,
    account_id: &str,
    chat_id: &str,
) -> Result<usize, String> {
    if account_id.is_empty() || chat_id.is_empty() {
        return Ok(0);
    }
    let items = get_audit_log(db, account_id, chat_id)?;
    let now = chrono::Utc::now().timestamp_millis();
    let mut purged = 0usize;

    db.with_writer(|conn| {
        let tx = conn.transaction().map_err(|e| e.to_string())?;
        for mut item in items {
            if !item.is_deleted_locally.unwrap_or(false) {
                continue;
            }
            purged += 1;
            let has_edits = item.edit_history.as_ref().is_some_and(|h| !h.is_empty());
            if !has_edits {
                tx.execute(
                    "DELETE FROM audit_messages WHERE account_id = ?1 AND chat_id = ?2 AND msg_id = ?3",
                    params![account_id, chat_id, item.id],
                )
                .map_err(|e| e.to_string())?;
            } else {
                item.is_deleted_locally = None;
                item.deleted_at = None;
                let json = serde_json::to_string(&item).map_err(|e| e.to_string())?;
                tx.execute(
                    "UPDATE audit_messages SET is_deleted = 0, deleted_at = NULL, payload_json = ?4, updated_at = ?5
                     WHERE account_id = ?1 AND chat_id = ?2 AND msg_id = ?3",
                    params![account_id, chat_id, item.id, json, now],
                )
                .map_err(|e| e.to_string())?;
            }
        }
        tx.commit().map_err(|e| e.to_string())?;
        Ok(purged)
    })
}

pub fn purge_single_audit_message(
    db: &SqliteDb,
    account_id: &str,
    chat_id: &str,
    msg_id: i32,
) -> Result<bool, String> {
    db.with_writer(|conn| {
        let count = conn
            .execute(
                "DELETE FROM audit_messages WHERE account_id = ?1 AND chat_id = ?2 AND msg_id = ?3",
                params![account_id, chat_id, msg_id],
            )
            .map_err(|e| e.to_string())?;
        Ok(count > 0)
    })
}

pub fn remove_audit_chat(
    db: &SqliteDb,
    account_id: &str,
    chat_id: &str,
) -> Result<bool, String> {
    let bare = chat_id.trim_start_matches("-100").trim_start_matches('-');
    let c1 = chat_id.to_string();
    let c2 = bare.to_string();
    let c3 = format!("-{bare}");
    let c4 = format!("-100{bare}");
    db.with_writer(|conn| {
        let count = conn
            .execute(
                "DELETE FROM audit_messages WHERE account_id = ?1 AND chat_id IN (?2, ?3, ?4, ?5)",
                params![account_id, c1, c2, c3, c4],
            )
            .map_err(|e| e.to_string())?;
        Ok(count > 0)
    })
}

pub fn purge_all_shield_vault(db: &SqliteDb, account_id: &str) -> Result<bool, String> {
    db.with_writer(|conn| {
        conn.execute(
            "DELETE FROM audit_messages WHERE account_id = ?1",
            params![account_id],
        )
        .map_err(|e| e.to_string())?;
        Ok(true)
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_audit_edit_delete_merge_and_purge() {
        let db = SqliteDb::open_in_memory().unwrap();
        let cfg = AppConfig::default();

        let orig = MessageItem {
            id: 42,
            chat_id: "999".to_string(),
            account_id: "1".to_string(),
            text: "Original text".to_string(),
            date: 1000,
            ..Default::default()
        };
        messages_repo::upsert_messages(&db, "1", "999", &[orig]).unwrap();

        let edited = record_message_edit(&db, &cfg, "1", "999", 42, "Edited text", 1010, None, Some(false), None)
            .unwrap()
            .unwrap();
        assert_eq!(edited.edit_history.as_ref().unwrap().len(), 1);
        assert_eq!(edited.edit_history.as_ref().unwrap()[0].text, "Original text");

        let deleted = record_message_delete(&db, &cfg, "1", "999", &[42]).unwrap();
        assert_eq!(deleted.len(), 1);
        assert_eq!(deleted[0].is_deleted_locally, Some(true));

        let merged = merge_audit_into_messages(&db, "1", "999", &[], true).unwrap();
        assert_eq!(merged.len(), 1);
        assert_eq!(merged[0].text, "Edited text");

        let summary = get_shield_vault_summary(&db, "1").unwrap();
        assert_eq!(summary.total_deleted_count, 1);
        assert_eq!(summary.total_edited_count, 1);

        // Purging deleted preserves edit history!
        let purged = purge_chat_deleted_messages(&db, "1", "999").unwrap();
        assert_eq!(purged, 1);
        let after = get_audit_log(&db, "1", "999").unwrap();
        assert_eq!(after.len(), 1);
        assert!(after[0].is_deleted_locally.is_none());
        assert_eq!(after[0].edit_history.as_ref().unwrap().len(), 1);
    }

    #[test]
    fn test_upsert_audit_items_preserves_deleted_flag_in_payload_json() {
        let db = SqliteDb::open_in_memory().unwrap();
        let deleted_item = MessageItem {
            id: 77,
            chat_id: "888".to_string(),
            account_id: "1".to_string(),
            text: "Deleted secret".to_string(),
            date: 1000,
            is_deleted_locally: Some(true),
            deleted_at: Some(2000),
            ..Default::default()
        };
        assert_eq!(upsert_audit_items(&db, "1", &[deleted_item]).unwrap(), 1);

        // Re-upsert as edited item WITHOUT is_deleted_locally / deleted_at set
        let re_upserted_edit = MessageItem {
            id: 77,
            chat_id: "888".to_string(),
            account_id: "1".to_string(),
            text: "Edited text".to_string(),
            date: 1000,
            is_deleted_locally: None,
            deleted_at: None,
            edit_history: Some(vec![MessageEditRevision {
                text: "Deleted secret".to_string(),
                date: 1000,
                ..Default::default()
            }]),
            ..Default::default()
        };
        assert_eq!(upsert_audit_items(&db, "1", &[re_upserted_edit]).unwrap(), 1);

        let log = get_audit_log(&db, "1", "888").unwrap();
        assert_eq!(log.len(), 1);
        assert_eq!(log[0].is_deleted_locally, Some(true));
        assert_eq!(log[0].deleted_at, Some(2000));
        assert_eq!(log[0].edit_history.as_ref().unwrap().len(), 1);

        let raw_payload: String = db
            .with_reader(|conn| {
                conn.query_row(
                    "SELECT payload_json FROM audit_messages WHERE account_id = '1' AND chat_id = '888' AND msg_id = 77",
                    [],
                    |r| r.get(0),
                )
                .map_err(|e| e.to_string())
            })
            .unwrap();
        let val: serde_json::Value = serde_json::from_str(&raw_payload).unwrap();
        assert_eq!(val.get("isDeletedLocally").and_then(|v| v.as_bool()), Some(true));
        assert_eq!(val.get("deletedAt").and_then(|v| v.as_i64()), Some(2000));
    }
}
