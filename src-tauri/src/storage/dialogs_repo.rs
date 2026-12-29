use crate::models::{ContactItem, DialogItem};
use crate::storage::db::SqliteDb;
use rusqlite::{params, OptionalExtension};

fn upsert_dialogs_tx(
    tx: &rusqlite::Transaction<'_>,
    account_id: &str,
    dialogs: &[DialogItem],
) -> Result<(), String> {
    let mut stmt = tx
        .prepare(
            "INSERT INTO dialogs (
                account_id, chat_id, title, unread_count, read_inbox_max_id, read_outbox_max_id,
                unread_mentions_count, is_muted, is_user, is_group, is_channel, is_broadcast,
                is_bot, is_pinned, is_saved_messages, is_contact, is_forum, folder_id,
                last_msg_id, last_msg_date, last_msg_text, access_hash, payload_json
            ) VALUES (
                ?1, ?2, ?3, ?4, ?5, ?6,
                ?7, ?8, ?9, ?10, ?11, ?12,
                ?13, ?14, ?15, ?16, ?17, ?18,
                ?19, ?20, ?21, ?22, ?23
            )
            ON CONFLICT(account_id, chat_id) DO UPDATE SET
                title = excluded.title,
                unread_count = excluded.unread_count,
                read_inbox_max_id = COALESCE(excluded.read_inbox_max_id, dialogs.read_inbox_max_id),
                read_outbox_max_id = COALESCE(excluded.read_outbox_max_id, dialogs.read_outbox_max_id),
                unread_mentions_count = COALESCE(excluded.unread_mentions_count, dialogs.unread_mentions_count),
                is_muted = COALESCE(excluded.is_muted, dialogs.is_muted),
                is_user = excluded.is_user,
                is_group = excluded.is_group,
                is_channel = excluded.is_channel,
                is_broadcast = excluded.is_broadcast,
                is_bot = excluded.is_bot,
                is_pinned = excluded.is_pinned,
                is_saved_messages = excluded.is_saved_messages,
                is_contact = excluded.is_contact,
                is_forum = excluded.is_forum,
                folder_id = excluded.folder_id,
                last_msg_id = excluded.last_msg_id,
                last_msg_date = excluded.last_msg_date,
                last_msg_text = excluded.last_msg_text,
                access_hash = COALESCE(excluded.access_hash, dialogs.access_hash),
                payload_json = excluded.payload_json",
        )
        .map_err(|e| format!("Failed preparing upsert_dialogs: {e}"))?;

    for d in dialogs {
        let mut normalized = d.clone();
        normalized.account_id = account_id.to_string();
        if normalized.id == account_id || normalized.id == "self" || normalized.id == "me" {
            normalized.title = "Saved Messages".to_string();
            normalized.is_saved_messages = Some(true);
            normalized.is_contact = Some(false);
            normalized.is_user = true;
        }
        if let Some(ref av) = normalized.avatar_url {
            if av.len() > 2048 && av.starts_with("data:image/") {
                normalized.avatar_url = None;
            }
        }
        let payload_json = serde_json::to_string(&normalized)
            .map_err(|e| format!("Failed serializing dialog {}: {e}", normalized.id))?;
        stmt.execute(params![
            account_id,
            normalized.id,
            normalized.title,
            normalized.unread_count,
            normalized.read_inbox_max_id.unwrap_or(0),
            normalized.read_outbox_max_id.unwrap_or(0),
            normalized.unread_mentions_count.unwrap_or(0),
            normalized.is_muted.map(|b| b as i32),
            normalized.is_user as i32,
            normalized.is_group as i32,
            normalized.is_channel as i32,
            normalized.is_broadcast.unwrap_or(false) as i32,
            normalized.is_bot as i32,
            normalized.is_pinned as i32,
            normalized.is_saved_messages.unwrap_or(false) as i32,
            normalized.is_contact.unwrap_or(false) as i32,
            normalized.is_forum.unwrap_or(false) as i32,
            normalized.folder_id.unwrap_or(0),
            normalized.last_message_id.unwrap_or(0),
            normalized.last_message_date.unwrap_or(0),
            normalized.last_message_text,
            normalized.access_hash,
            payload_json,
        ])
        .map_err(|e| format!("Failed upserting dialog {}: {e}", normalized.id))?;
    }
    Ok(())
}

pub fn upsert_dialogs(
    db: &SqliteDb,
    account_id: &str,
    dialogs: &[DialogItem],
) -> Result<(), String> {
    if dialogs.is_empty() {
        return Ok(());
    }
    db.with_writer(|conn| {
        let tx = conn
            .transaction()
            .map_err(|e| format!("Failed starting upsert_dialogs tx: {e}"))?;
        upsert_dialogs_tx(&tx, account_id, dialogs)?;
        tx.commit().map_err(|e| format!("Failed committing dialogs tx: {e}"))
    })
}

pub fn get_cached_dialogs(
    db: &SqliteDb,
    account_id: &str,
    limit: Option<usize>,
) -> Result<Vec<DialogItem>, String> {
    let lim = limit.unwrap_or(500).min(5000) as i64;
    db.with_reader(|conn| {
        let mut stmt = conn
            .prepare(
                "SELECT payload_json FROM dialogs
                 WHERE account_id = ?1
                 ORDER BY is_pinned DESC, last_msg_date DESC
                 LIMIT ?2",
            )
            .map_err(|e| format!("Failed preparing get_cached_dialogs: {e}"))?;
        let rows = stmt
            .query_map(params![account_id, lim], |row| row.get::<_, String>(0))
            .map_err(|e| format!("Failed querying cached dialogs: {e}"))?;
        let mut out = Vec::new();
        for row in rows {
            let json = row.map_err(|e| e.to_string())?;
            if let Ok(item) = serde_json::from_str::<DialogItem>(&json) {
                out.push(item);
            }
        }
        Ok(out)
    })
}

fn get_dialog_tx(
    conn: &rusqlite::Connection,
    account_id: &str,
    chat_id: &str,
) -> Result<Option<DialogItem>, String> {
    let raw: Option<String> = conn
        .query_row(
            "SELECT payload_json FROM dialogs WHERE account_id = ?1 AND chat_id = ?2",
            params![account_id, chat_id],
            |row| row.get(0),
        )
        .optional()
        .map_err(|e| format!("Failed reading dialog {chat_id}: {e}"))?;
    Ok(raw.and_then(|s| serde_json::from_str::<DialogItem>(&s).ok()))
}

pub fn get_dialog(
    db: &SqliteDb,
    account_id: &str,
    chat_id: &str,
) -> Result<Option<DialogItem>, String> {
    db.with_reader(|conn| get_dialog_tx(conn, account_id, chat_id))
}

pub fn update_dialog_unread(
    db: &SqliteDb,
    account_id: &str,
    chat_id: &str,
    unread_count: i32,
    read_inbox_max_id: Option<i32>,
) -> Result<(), String> {
    db.with_writer(|conn| {
        let tx = conn
            .transaction()
            .map_err(|e| format!("Failed starting update_dialog_unread tx: {e}"))?;
        if let Some(mut dialog) = get_dialog_tx(&tx, account_id, chat_id)? {
            dialog.unread_count = unread_count.max(0);
            if let Some(max_id) = read_inbox_max_id {
                dialog.read_inbox_max_id = Some(max_id);
            }
            upsert_dialogs_tx(&tx, account_id, &[dialog])?;
        }
        tx.commit()
            .map_err(|e| format!("Failed committing update_dialog_unread tx: {e}"))
    })
}

pub fn update_dialog_pinned(
    db: &SqliteDb,
    account_id: &str,
    chat_id: &str,
    is_pinned: bool,
) -> Result<(), String> {
    db.with_writer(|conn| {
        let tx = conn
            .transaction()
            .map_err(|e| format!("Failed starting update_dialog_pinned tx: {e}"))?;
        if let Some(mut dialog) = get_dialog_tx(&tx, account_id, chat_id)? {
            dialog.is_pinned = is_pinned;
            upsert_dialogs_tx(&tx, account_id, &[dialog])?;
        }
        tx.commit()
            .map_err(|e| format!("Failed committing update_dialog_pinned tx: {e}"))
    })
}

pub fn update_dialog_muted(
    db: &SqliteDb,
    account_id: &str,
    chat_id: &str,
    is_muted: bool,
) -> Result<(), String> {
    db.with_writer(|conn| {
        let tx = conn
            .transaction()
            .map_err(|e| format!("Failed starting update_dialog_muted tx: {e}"))?;
        if let Some(mut dialog) = get_dialog_tx(&tx, account_id, chat_id)? {
            dialog.is_muted = Some(is_muted);
            upsert_dialogs_tx(&tx, account_id, &[dialog])?;
        }
        tx.commit()
            .map_err(|e| format!("Failed committing update_dialog_muted tx: {e}"))
    })
}

pub fn delete_dialog(db: &SqliteDb, account_id: &str, chat_id: &str) -> Result<bool, String> {
    db.with_writer(|conn| {
        let deleted = conn
            .execute(
                "DELETE FROM dialogs WHERE account_id = ?1 AND chat_id = ?2",
                params![account_id, chat_id],
            )
            .map_err(|e| format!("Failed deleting dialog {chat_id}: {e}"))?;
        Ok(deleted > 0)
    })
}

pub fn count_dialogs(db: &SqliteDb, account_id: &str) -> Result<usize, String> {
    db.with_reader(|conn| {
        let count: i64 = conn
            .query_row(
                "SELECT COUNT(*) FROM dialogs WHERE account_id = ?1",
                params![account_id],
                |row| row.get(0),
            )
            .map_err(|e| format!("Failed counting dialogs: {e}"))?;
        Ok(count.max(0) as usize)
    })
}

pub fn upsert_contacts(
    db: &SqliteDb,
    account_id: &str,
    contacts: &[ContactItem],
) -> Result<(), String> {
    if contacts.is_empty() {
        return Ok(());
    }
    db.with_writer(|conn| {
        let tx = conn
            .transaction()
            .map_err(|e| format!("Failed starting upsert_contacts tx: {e}"))?;
        let mut stmt = tx
            .prepare(
                "INSERT INTO contacts (account_id, user_id, first_name, last_name, username, phone, is_mutual, payload_json)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, 0, ?7)
                 ON CONFLICT(account_id, user_id) DO UPDATE SET
                    first_name = excluded.first_name,
                    last_name = excluded.last_name,
                    username = excluded.username,
                    phone = excluded.phone,
                    payload_json = excluded.payload_json",
            )
            .map_err(|e| e.to_string())?;
        for c in contacts {
            let payload_json = serde_json::to_string(c).map_err(|e| e.to_string())?;
            stmt.execute(params![
                account_id,
                c.id,
                c.first_name,
                c.last_name,
                c.username,
                c.phone,
                payload_json
            ])
            .map_err(|e| e.to_string())?;
        }
        drop(stmt);
        tx.commit().map_err(|e| e.to_string())
    })
}

pub fn get_cached_contacts(db: &SqliteDb, account_id: &str) -> Result<Vec<ContactItem>, String> {
    db.with_reader(|conn| {
        let mut stmt = conn
            .prepare("SELECT payload_json FROM contacts WHERE account_id = ?1 ORDER BY first_name ASC")
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map(params![account_id], |row| row.get::<_, String>(0))
            .map_err(|e| e.to_string())?;
        let mut out = Vec::new();
        for row in rows {
            if let Ok(item) = serde_json::from_str::<ContactItem>(&row.map_err(|e| e.to_string())?) {
                out.push(item);
            }
        }
        Ok(out)
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_dialogs_and_contacts_repo() {
        let db = SqliteDb::open_in_memory().unwrap();
        let d1 = DialogItem {
            id: "100".to_string(),
            account_id: "1".to_string(),
            title: "Alice".to_string(),
            last_message_date: Some(100),
            is_user: true,
            ..Default::default()
        };
        let d2 = DialogItem {
            id: "200".to_string(),
            account_id: "1".to_string(),
            title: "Pinned Group".to_string(),
            last_message_date: Some(50),
            is_pinned: true,
            is_group: true,
            ..Default::default()
        };
        upsert_dialogs(&db, "1", &[d1, d2]).unwrap();
        let list = get_cached_dialogs(&db, "1", None).unwrap();
        assert_eq!(list.len(), 2);
        assert_eq!(list[0].id, "200");
        update_dialog_unread(&db, "1", "100", 3, Some(42)).unwrap();
        assert_eq!(get_dialog(&db, "1", "100").unwrap().unwrap().unread_count, 3);
    }

    #[test]
    fn test_dialogs_repo_retains_stripped_thumbnails_up_to_2048_bytes() {
        let db = SqliteDb::open_in_memory().unwrap();
        let small_thumb = format!("data:image/jpeg;base64,{}", "A".repeat(1500));
        let oversized_thumb = format!("data:image/jpeg;base64,{}", "B".repeat(2200));

        let d_small = DialogItem {
            id: "101".to_string(),
            account_id: "1".to_string(),
            title: "Small Thumb".to_string(),
            avatar_url: Some(small_thumb.clone()),
            is_user: true,
            ..Default::default()
        };
        let d_large = DialogItem {
            id: "102".to_string(),
            account_id: "1".to_string(),
            title: "Large Thumb".to_string(),
            avatar_url: Some(oversized_thumb),
            is_user: true,
            ..Default::default()
        };
        upsert_dialogs(&db, "1", &[d_small, d_large]).unwrap();

        let got_small = get_dialog(&db, "1", "101").unwrap().unwrap();
        assert_eq!(got_small.avatar_url.as_deref(), Some(small_thumb.as_str()));

        let got_large = get_dialog(&db, "1", "102").unwrap().unwrap();
        assert!(got_large.avatar_url.is_none());
    }
}
