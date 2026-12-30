use rusqlite::Connection;

pub const CURRENT_SCHEMA_VERSION: i32 = 2;

const SCHEMA_V1_SQL: &str = r#"
CREATE TABLE IF NOT EXISTS app_config (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    json TEXT NOT NULL,
    updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS accounts (
    id TEXT PRIMARY KEY,
    phone TEXT,
    first_name TEXT,
    last_name TEXT,
    username TEXT,
    avatar_url TEXT,
    photo_id TEXT,
    status TEXT,
    unread_total INTEGER DEFAULT 0,
    is_premium INTEGER DEFAULT 0,
    is_bot INTEGER DEFAULT 0,
    bot_token_enc TEXT,
    proxy_json TEXT,
    device_profile_json TEXT,
    sort_order INTEGER DEFAULT 0,
    updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS mtproto_sessions (
    account_id TEXT PRIMARY KEY,
    home_dc INTEGER NOT NULL,
    dc_options_blob BLOB NOT NULL,
    updates_state_blob BLOB NOT NULL,
    self_user_id INTEGER,
    is_bot INTEGER DEFAULT 0,
    updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS mtproto_peers (
    account_id TEXT NOT NULL,
    peer_id INTEGER NOT NULL,
    peer_kind INTEGER NOT NULL,
    access_hash INTEGER,
    subtype INTEGER,
    min_hash INTEGER,
    updated_at INTEGER NOT NULL,
    PRIMARY KEY (account_id, peer_id)
);

CREATE TABLE IF NOT EXISTS dialogs (
    account_id TEXT NOT NULL,
    chat_id TEXT NOT NULL,
    title TEXT NOT NULL,
    unread_count INTEGER DEFAULT 0,
    read_inbox_max_id INTEGER DEFAULT 0,
    read_outbox_max_id INTEGER DEFAULT 0,
    unread_mentions_count INTEGER DEFAULT 0,
    is_muted INTEGER,
    is_user INTEGER DEFAULT 0,
    is_group INTEGER DEFAULT 0,
    is_channel INTEGER DEFAULT 0,
    is_broadcast INTEGER DEFAULT 0,
    is_bot INTEGER DEFAULT 0,
    is_pinned INTEGER DEFAULT 0,
    is_saved_messages INTEGER DEFAULT 0,
    is_contact INTEGER DEFAULT 0,
    is_forum INTEGER DEFAULT 0,
    folder_id INTEGER DEFAULT 0,
    last_msg_id INTEGER DEFAULT 0,
    last_msg_date INTEGER DEFAULT 0,
    last_msg_text TEXT,
    access_hash TEXT,
    payload_json TEXT NOT NULL,
    PRIMARY KEY (account_id, chat_id)
);

CREATE INDEX IF NOT EXISTS idx_dialogs_account_sort
    ON dialogs(account_id, is_pinned DESC, last_msg_date DESC);

CREATE TABLE IF NOT EXISTS messages_cache (
    account_id TEXT NOT NULL,
    chat_id TEXT NOT NULL,
    msg_id INTEGER NOT NULL,
    date INTEGER NOT NULL,
    sender_id TEXT,
    text TEXT,
    grouped_id TEXT,
    media_type TEXT,
    payload_json TEXT NOT NULL,
    PRIMARY KEY (account_id, chat_id, msg_id)
);

CREATE INDEX IF NOT EXISTS idx_messages_chat_date
    ON messages_cache(account_id, chat_id, msg_id DESC);

CREATE TABLE IF NOT EXISTS audit_messages (
    account_id TEXT NOT NULL,
    chat_id TEXT NOT NULL,
    msg_id INTEGER NOT NULL,
    is_deleted INTEGER DEFAULT 0,
    deleted_at INTEGER,
    is_edited INTEGER DEFAULT 0,
    edit_history_json TEXT,
    payload_json TEXT NOT NULL,
    updated_at INTEGER NOT NULL,
    PRIMARY KEY (account_id, chat_id, msg_id)
);

CREATE INDEX IF NOT EXISTS idx_audit_account_chat
    ON audit_messages(account_id, chat_id, is_deleted, deleted_at DESC);

CREATE TABLE IF NOT EXISTS contacts (
    account_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    first_name TEXT,
    last_name TEXT,
    username TEXT,
    phone TEXT,
    is_mutual INTEGER DEFAULT 0,
    payload_json TEXT NOT NULL,
    PRIMARY KEY (account_id, user_id)
);

CREATE TABLE IF NOT EXISTS activity_sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    account_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    status TEXT NOT NULL,
    started_at INTEGER NOT NULL,
    ended_at INTEGER
);

CREATE INDEX IF NOT EXISTS idx_activity_lookup
    ON activity_sessions(account_id, user_id, started_at DESC);

CREATE TABLE IF NOT EXISTS contact_changes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    account_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    change_type TEXT NOT NULL,
    old_value TEXT,
    new_value TEXT,
    detected_at INTEGER NOT NULL,
    payload_json TEXT
);

CREATE INDEX IF NOT EXISTS idx_contact_changes_lookup
    ON contact_changes(account_id, detected_at DESC);

CREATE TABLE IF NOT EXISTS user_snapshots (
    account_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    payload_json TEXT NOT NULL,
    updated_at INTEGER NOT NULL,
    PRIMARY KEY (account_id, user_id)
);

CREATE TABLE IF NOT EXISTS app_uptime_intervals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    start_ts INTEGER NOT NULL,
    end_ts INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS kv_store (
    key TEXT PRIMARY KEY,
    value_json TEXT NOT NULL,
    updated_at INTEGER NOT NULL
);
"#;

const SCHEMA_V2_SQL: &str = r#"
CREATE TABLE IF NOT EXISTS voice_transcripts (
    account_id TEXT NOT NULL,
    chat_id TEXT NOT NULL,
    msg_id INTEGER NOT NULL,
    lang TEXT NOT NULL DEFAULT '',
    text TEXT NOT NULL,
    normalized_text TEXT NOT NULL DEFAULT '',
    engine TEXT NOT NULL DEFAULT 'tinyasr',
    updated_at INTEGER NOT NULL,
    PRIMARY KEY (account_id, chat_id, msg_id)
);

CREATE INDEX IF NOT EXISTS idx_voice_transcripts_updated
    ON voice_transcripts(account_id, updated_at DESC);

CREATE VIRTUAL TABLE IF NOT EXISTS voice_transcripts_fts USING fts5(
    account_id UNINDEXED,
    chat_id UNINDEXED,
    msg_id UNINDEXED,
    text,
    normalized_text,
    content='voice_transcripts',
    content_rowid='rowid'
);

CREATE TRIGGER IF NOT EXISTS voice_transcripts_ai AFTER INSERT ON voice_transcripts BEGIN
    INSERT INTO voice_transcripts_fts(rowid, account_id, chat_id, msg_id, text, normalized_text)
    VALUES (new.rowid, new.account_id, new.chat_id, new.msg_id, new.text, new.normalized_text);
END;

CREATE TRIGGER IF NOT EXISTS voice_transcripts_ad AFTER DELETE ON voice_transcripts BEGIN
    INSERT INTO voice_transcripts_fts(voice_transcripts_fts, rowid, account_id, chat_id, msg_id, text, normalized_text)
    VALUES ('delete', old.rowid, old.account_id, old.chat_id, old.msg_id, old.text, old.normalized_text);
END;

CREATE TRIGGER IF NOT EXISTS voice_transcripts_au AFTER UPDATE ON voice_transcripts BEGIN
    INSERT INTO voice_transcripts_fts(voice_transcripts_fts, rowid, account_id, chat_id, msg_id, text, normalized_text)
    VALUES ('delete', old.rowid, old.account_id, old.chat_id, old.msg_id, old.text, old.normalized_text);
    INSERT INTO voice_transcripts_fts(rowid, account_id, chat_id, msg_id, text, normalized_text)
    VALUES (new.rowid, new.account_id, new.chat_id, new.msg_id, new.text, new.normalized_text);
END;

CREATE TABLE IF NOT EXISTS byok_keys (
    id TEXT PRIMARY KEY,
    provider TEXT NOT NULL,
    label TEXT NOT NULL,
    key_hint TEXT NOT NULL,
    secret_enc TEXT NOT NULL,
    model_default TEXT NOT NULL DEFAULT '',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_byok_keys_provider
    ON byok_keys(provider, updated_at DESC);

CREATE TABLE IF NOT EXISTS translation_memory (
    src_lang TEXT NOT NULL,
    dst_lang TEXT NOT NULL,
    src_hash TEXT NOT NULL,
    src_text TEXT NOT NULL,
    translated_text TEXT NOT NULL,
    updated_at INTEGER NOT NULL,
    PRIMARY KEY (src_lang, dst_lang, src_hash)
);

CREATE INDEX IF NOT EXISTS idx_translation_memory_updated
    ON translation_memory(updated_at DESC);
"#;

pub fn migrate(conn: &mut Connection) -> Result<(), String> {
    let user_version: i32 = conn
        .query_row("PRAGMA user_version;", [], |row| row.get(0))
        .map_err(|e| format!("Failed to read PRAGMA user_version: {e}"))?;

    if user_version < 1 {
        let tx = conn
            .transaction()
            .map_err(|e| format!("Failed to begin schema v1 migration tx: {e}"))?;
        tx.execute_batch(SCHEMA_V1_SQL)
            .map_err(|e| format!("Failed to execute schema v1 SQL: {e}"))?;
        tx.pragma_update(None, "user_version", 1)
            .map_err(|e| format!("Failed to set PRAGMA user_version=1: {e}"))?;
        tx.commit()
            .map_err(|e| format!("Failed to commit schema v1 migration: {e}"))?;
    }

    if user_version < 2 {
        let tx = conn
            .transaction()
            .map_err(|e| format!("Failed to begin schema v2 migration tx: {e}"))?;
        tx.execute_batch(SCHEMA_V2_SQL)
            .map_err(|e| format!("Failed to execute schema v2 SQL: {e}"))?;
        tx.pragma_update(None, "user_version", CURRENT_SCHEMA_VERSION)
            .map_err(|e| format!("Failed to set PRAGMA user_version=2: {e}"))?;
        tx.commit()
            .map_err(|e| format!("Failed to commit schema v2 migration: {e}"))?;
    }

    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_schema_v2_migration_and_fts5_idempotency() {
        let mut conn = Connection::open_in_memory().expect("open in-memory db");
        migrate(&mut conn).expect("initial migrate v0 -> v2");
        migrate(&mut conn).expect("idempotent re-migrate");

        let uv: i32 = conn
            .query_row("PRAGMA user_version;", [], |r| r.get(0))
            .expect("read user_version");
        assert_eq!(uv, CURRENT_SCHEMA_VERSION);
        assert_eq!(CURRENT_SCHEMA_VERSION, 2);

        for table in [
            "voice_transcripts",
            "voice_transcripts_fts",
            "byok_keys",
            "translation_memory",
        ] {
            let exists: i64 = conn
                .query_row(
                    "SELECT COUNT(*) FROM sqlite_master WHERE name = ?1;",
                    [table],
                    |r| r.get(0),
                )
                .expect("query sqlite_master");
            assert_eq!(exists, 1, "Expected table {table} to exist");
        }

        conn.execute(
            "INSERT INTO voice_transcripts (account_id, chat_id, msg_id, lang, text, normalized_text, engine, updated_at)
             VALUES ('acc1', 'chat1', 42, 'fa', 'سلام دنیا', 'سلام دنیا', 'tinyasr', 1700000000);",
            [],
        )
        .expect("insert voice_transcript");

        let matched_msg_id: i64 = conn
            .query_row(
                "SELECT msg_id FROM voice_transcripts_fts WHERE voice_transcripts_fts MATCH 'سلام';",
                [],
                |r| r.get(0),
            )
            .expect("fts5 match query");
        assert_eq!(matched_msg_id, 42);
    }

    #[test]
    fn test_schema_v1_to_v2_upgrade_preserves_existing_data() {
        let mut conn = Connection::open_in_memory().expect("open in-memory db");
        conn.execute_batch(SCHEMA_V1_SQL).expect("apply v1 sql");
        conn.pragma_update(None, "user_version", 1)
            .expect("set user_version=1");
        conn.execute(
            "INSERT INTO kv_store (key, value_json, updated_at) VALUES ('k1', '\"v1\"', 100);",
            [],
        )
        .expect("seed v1 row");

        migrate(&mut conn).expect("migrate v1 -> v2");
        let uv: i32 = conn
            .query_row("PRAGMA user_version;", [], |r| r.get(0))
            .expect("read user_version");
        assert_eq!(uv, 2);

        let val: String = conn
            .query_row(
                "SELECT value_json FROM kv_store WHERE key = 'k1';",
                [],
                |r| r.get(0),
            )
            .expect("read preserved v1 row");
        assert_eq!(val, "\"v1\"");
    }
}
