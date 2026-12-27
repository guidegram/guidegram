use rusqlite::Connection;

pub const CURRENT_SCHEMA_VERSION: i32 = 1;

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
    account_id TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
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
        tx.pragma_update(None, "user_version", CURRENT_SCHEMA_VERSION)
            .map_err(|e| format!("Failed to set PRAGMA user_version: {e}"))?;
        tx.commit()
            .map_err(|e| format!("Failed to commit schema v1 migration: {e}"))?;
    }

    Ok(())
}
