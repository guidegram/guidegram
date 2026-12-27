use crate::storage::db::SqliteDb;
use rusqlite::{params, OptionalExtension};

pub fn kv_get(db: &SqliteDb, key: &str) -> Result<Option<String>, String> {
    let key = sanitize_kv_key(key)?;
    db.with_reader(|conn| {
        conn.query_row(
            "SELECT value_json FROM kv_store WHERE key = ?1",
            params![key],
            |row| row.get::<_, String>(0),
        )
        .optional()
        .map_err(|e| format!("kv_get failed: {e}"))
    })
}

pub fn kv_set(db: &SqliteDb, key: &str, value_json: &str) -> Result<(), String> {
    let key = sanitize_kv_key(key)?;
    let now = chrono::Utc::now().timestamp_millis();
    db.with_writer(|conn| {
        conn.execute(
            "INSERT INTO kv_store (key, value_json, updated_at)
             VALUES (?1, ?2, ?3)
             ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at",
            params![key, value_json, now],
        )
        .map_err(|e| format!("kv_set failed: {e}"))?;
        Ok(())
    })
}

pub fn kv_delete(db: &SqliteDb, key: &str) -> Result<bool, String> {
    let key = sanitize_kv_key(key)?;
    db.with_writer(|conn| {
        let count = conn
            .execute("DELETE FROM kv_store WHERE key = ?1", params![key])
            .map_err(|e| format!("kv_delete failed: {e}"))?;
        Ok(count > 0)
    })
}

pub fn kv_list(db: &SqliteDb) -> Result<Vec<String>, String> {
    db.with_reader(|conn| {
        let mut stmt = conn
            .prepare("SELECT key FROM kv_store ORDER BY key ASC")
            .map_err(|e| format!("kv_list prepare failed: {e}"))?;
        let rows = stmt
            .query_map([], |row| row.get::<_, String>(0))
            .map_err(|e| format!("kv_list query failed: {e}"))?;
        let mut keys = Vec::new();
        for row in rows {
            keys.push(row.map_err(|e| format!("kv_list row failed: {e}"))?);
        }
        Ok(keys)
    })
}

pub fn kv_count(db: &SqliteDb) -> Result<usize, String> {
    db.with_reader(|conn| {
        let count: i64 = conn
            .query_row("SELECT COUNT(*) FROM kv_store", [], |row| row.get(0))
            .map_err(|e| format!("kv_count failed: {e}"))?;
        Ok(count.max(0) as usize)
    })
}

fn sanitize_kv_key(key: &str) -> Result<String, String> {
    let trimmed = key.trim();
    if trimmed.is_empty() || trimmed.len() > 200 {
        return Err("Invalid KV key length".to_string());
    }
    if trimmed.contains("..") || trimmed.contains('/') || trimmed.contains('\\') {
        return Err("Invalid characters in KV key".to_string());
    }
    Ok(trimmed.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_kv_repo_crud() {
        let db = SqliteDb::open_in_memory().expect("in-memory db");
        assert!(kv_get(&db, "k1").unwrap().is_none());
        kv_set(&db, "k1", r#"{"a":1}"#).unwrap();
        assert_eq!(kv_get(&db, "k1").unwrap().as_deref(), Some(r#"{"a":1}"#));
        assert_eq!(kv_list(&db).unwrap(), vec!["k1".to_string()]);
        assert!(kv_delete(&db, "k1").unwrap());
        assert!(!kv_delete(&db, "k1").unwrap());
        assert!(kv_get(&db, "../bad").is_err());
    }
}
