use crate::models::MessageItem;
use crate::storage::db::SqliteDb;
use rusqlite::{params, OptionalExtension};

pub fn upsert_messages(
    db: &SqliteDb,
    account_id: &str,
    chat_id: &str,
    messages: &[MessageItem],
) -> Result<(), String> {
    if messages.is_empty() {
        return Ok(());
    }
    db.with_writer(|conn| {
        let tx = conn
            .transaction()
            .map_err(|e| format!("Failed starting upsert_messages tx: {e}"))?;
        let mut stmt = tx
            .prepare(
                "INSERT INTO messages_cache (
                    account_id, chat_id, msg_id, date, sender_id, text, grouped_id, media_type, payload_json
                ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)
                ON CONFLICT(account_id, chat_id, msg_id) DO UPDATE SET
                    date = excluded.date,
                    sender_id = COALESCE(excluded.sender_id, messages_cache.sender_id),
                    text = excluded.text,
                    grouped_id = COALESCE(excluded.grouped_id, messages_cache.grouped_id),
                    media_type = COALESCE(excluded.media_type, messages_cache.media_type),
                    payload_json = excluded.payload_json",
            )
            .map_err(|e| format!("Failed preparing upsert_messages: {e}"))?;

        for msg in messages {
            if msg.id <= 0 {
                continue;
            }
            let mut clean = msg.clone();
            clean.account_id = account_id.to_string();
            clean.chat_id = chat_id.to_string();
            if let Some(ref av) = clean.sender_avatar_url {
                if av.starts_with("data:") {
                    clean.sender_avatar_url = None;
                }
            }
            let payload_json = serde_json::to_string(&clean)
                .map_err(|e| format!("Failed serializing message {}: {e}", clean.id))?;
            stmt.execute(params![
                account_id,
                chat_id,
                clean.id,
                clean.date,
                clean.sender_id,
                clean.text,
                clean.grouped_id,
                clean.media_type,
                payload_json
            ])
            .map_err(|e| format!("Failed upserting message {}: {e}", clean.id))?;
        }
        drop(stmt);
        tx.commit().map_err(|e| format!("Failed committing messages tx: {e}"))
    })
}

pub fn get_cached_messages(
    db: &SqliteDb,
    account_id: &str,
    chat_id: &str,
    offset_id: Option<i32>,
    limit: usize,
) -> Result<Vec<MessageItem>, String> {
    let lim = limit.clamp(1, 500) as i64;
    db.with_reader(|conn| {
        let mut out = Vec::new();
        if let Some(offset) = offset_id.filter(|&id| id > 0) {
            let mut stmt = conn
                .prepare(
                    "SELECT payload_json FROM messages_cache
                     WHERE account_id = ?1 AND chat_id = ?2 AND msg_id < ?3
                     ORDER BY msg_id DESC
                     LIMIT ?4",
                )
                .map_err(|e| e.to_string())?;
            let rows = stmt
                .query_map(params![account_id, chat_id, offset, lim], |row| {
                    row.get::<_, String>(0)
                })
                .map_err(|e| e.to_string())?;
            for row in rows {
                if let Ok(item) = serde_json::from_str::<MessageItem>(&row.map_err(|e| e.to_string())?) {
                    out.push(item);
                }
            }
        } else {
            let mut stmt = conn
                .prepare(
                    "SELECT payload_json FROM messages_cache
                     WHERE account_id = ?1 AND chat_id = ?2
                     ORDER BY msg_id DESC
                     LIMIT ?3",
                )
                .map_err(|e| e.to_string())?;
            let rows = stmt
                .query_map(params![account_id, chat_id, lim], |row| {
                    row.get::<_, String>(0)
                })
                .map_err(|e| e.to_string())?;
            for row in rows {
                if let Ok(item) = serde_json::from_str::<MessageItem>(&row.map_err(|e| e.to_string())?) {
                    out.push(item);
                }
            }
        }
        out.sort_by_key(|m| (m.date, m.id));
        Ok(out)
    })
}

pub fn get_cached_message(
    db: &SqliteDb,
    account_id: &str,
    chat_id: &str,
    msg_id: i32,
) -> Result<Option<MessageItem>, String> {
    db.with_reader(|conn| {
        let raw: Option<String> = conn
            .query_row(
                "SELECT payload_json FROM messages_cache
                 WHERE account_id = ?1 AND chat_id = ?2 AND msg_id = ?3",
                params![account_id, chat_id, msg_id],
                |row| row.get(0),
            )
            .optional()
            .map_err(|e| e.to_string())?;
        Ok(raw.and_then(|s| serde_json::from_str::<MessageItem>(&s).ok()))
    })
}

/// Resolves chat_id for a non-channel message ID when Telegram omits peer_id on UpdateDeleteMessages.
/// Channels/supergroups (-100*) use an independent per-channel ID space and are excluded.
pub fn find_non_channel_chat_for_message(
    db: &SqliteDb,
    account_id: &str,
    msg_id: i32,
) -> Result<Option<String>, String> {
    db.with_reader(|conn| {
        conn.query_row(
            "SELECT chat_id FROM messages_cache
             WHERE account_id = ?1 AND msg_id = ?2 AND chat_id NOT LIKE '-100%'
             ORDER BY date DESC
             LIMIT 1",
            params![account_id, msg_id],
            |row| row.get::<_, String>(0),
        )
        .optional()
        .map_err(|e| e.to_string())
    })
}

pub fn delete_messages(
    db: &SqliteDb,
    account_id: &str,
    chat_id: &str,
    msg_ids: &[i32],
) -> Result<usize, String> {
    if msg_ids.is_empty() {
        return Ok(0);
    }
    db.with_writer(|conn| {
        let tx = conn.transaction().map_err(|e| e.to_string())?;
        let mut count = 0usize;
        {
            let mut stmt = tx
                .prepare("DELETE FROM messages_cache WHERE account_id = ?1 AND chat_id = ?2 AND msg_id = ?3")
                .map_err(|e| e.to_string())?;
            for &id in msg_ids {
                count += stmt.execute(params![account_id, chat_id, id]).map_err(|e| e.to_string())?;
            }
        }
        tx.commit().map_err(|e| e.to_string())?;
        Ok(count)
    })
}

fn escape_like_pattern(input: &str) -> String {
    let mut out = String::with_capacity(input.len());
    for ch in input.chars() {
        match ch {
            '\\' | '%' | '_' => {
                out.push('\\');
                out.push(ch);
            }
            _ => out.push(ch),
        }
    }
    out
}

pub fn search_cached_messages(
    db: &SqliteDb,
    account_id: &str,
    chat_id: Option<&str>,
    query: &str,
    limit: usize,
) -> Result<Vec<MessageItem>, String> {
    let q = query.trim();
    if q.is_empty() {
        return Ok(Vec::new());
    }
    let pattern = format!("%{}%", escape_like_pattern(q));
    let lim = limit.clamp(1, 200) as i64;
    db.with_reader(|conn| {
        let mut out = Vec::new();
        if let Some(cid) = chat_id {
            let mut stmt = conn
                .prepare(
                    "SELECT payload_json FROM messages_cache
                     WHERE account_id = ?1 AND chat_id = ?2 AND text LIKE ?3 ESCAPE '\\' COLLATE NOCASE
                     ORDER BY msg_id DESC LIMIT ?4",
                )
                .map_err(|e| e.to_string())?;
            let rows = stmt
                .query_map(params![account_id, cid, pattern, lim], |row| {
                    row.get::<_, String>(0)
                })
                .map_err(|e| e.to_string())?;
            for row in rows {
                if let Ok(item) = serde_json::from_str::<MessageItem>(&row.map_err(|e| e.to_string())?) {
                    out.push(item);
                }
            }
        } else {
            let mut stmt = conn
                .prepare(
                    "SELECT payload_json FROM messages_cache
                     WHERE account_id = ?1 AND text LIKE ?2 ESCAPE '\\' COLLATE NOCASE
                     ORDER BY date DESC LIMIT ?3",
                )
                .map_err(|e| e.to_string())?;
            let rows = stmt
                .query_map(params![account_id, pattern, lim], |row| {
                    row.get::<_, String>(0)
                })
                .map_err(|e| e.to_string())?;
            for row in rows {
                if let Ok(item) = serde_json::from_str::<MessageItem>(&row.map_err(|e| e.to_string())?) {
                    out.push(item);
                }
            }
        }
        Ok(out)
    })
}

pub fn prune_chat_messages(
    db: &SqliteDb,
    account_id: &str,
    chat_id: &str,
    keep_latest: usize,
) -> Result<usize, String> {
    let keep = keep_latest as i64;
    db.with_writer(|conn| {
        conn.execute(
            "DELETE FROM messages_cache
             WHERE account_id = ?1 AND chat_id = ?2
               AND msg_id NOT IN (
                   SELECT msg_id FROM messages_cache
                   WHERE account_id = ?1 AND chat_id = ?2
                   ORDER BY msg_id DESC
                   LIMIT ?3
               )",
            params![account_id, chat_id, keep],
        )
        .map_err(|e| e.to_string())
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_messages_repo_crud_and_search() {
        let db = SqliteDb::open_in_memory().unwrap();
        let m1 = MessageItem {
            id: 10,
            chat_id: "555".to_string(),
            account_id: "1".to_string(),
            text: "Hello patient report".to_string(),
            date: 1000,
            ..Default::default()
        };
        let m2 = MessageItem {
            id: 11,
            chat_id: "555".to_string(),
            account_id: "1".to_string(),
            text: "Follow up tomorrow".to_string(),
            date: 1005,
            ..Default::default()
        };
        upsert_messages(&db, "1", "555", &[m1, m2]).unwrap();
        let msgs = get_cached_messages(&db, "1", "555", None, 50).unwrap();
        assert_eq!(msgs.len(), 2);
        let found = search_cached_messages(&db, "1", Some("555"), "patient", 10).unwrap();
        assert_eq!(found.len(), 1);
        assert_eq!(found[0].id, 10);
        assert_eq!(
            find_non_channel_chat_for_message(&db, "1", 10).unwrap().as_deref(),
            Some("555")
        );

        let m3 = MessageItem {
            id: 12,
            chat_id: "555".to_string(),
            account_id: "1".to_string(),
            text: "100% pure_test\\path".to_string(),
            date: 1010,
            ..Default::default()
        };
        upsert_messages(&db, "1", "555", &[m3]).unwrap();

        let pct = search_cached_messages(&db, "1", Some("555"), "100%", 10).unwrap();
        assert_eq!(pct.len(), 1);
        assert_eq!(pct[0].id, 12);

        let underscore = search_cached_messages(&db, "1", None, "pure_test", 10).unwrap();
        assert_eq!(underscore.len(), 1);
        assert_eq!(underscore[0].id, 12);

        let slash = search_cached_messages(&db, "1", None, "test\\path", 10).unwrap();
        assert_eq!(slash.len(), 1);
        assert_eq!(slash[0].id, 12);
    }
}
