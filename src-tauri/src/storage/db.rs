use crate::storage::schema;
use rusqlite::{Connection, OpenFlags};
use serde_json::{json, Value};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Duration;

const MAX_READ_POOL_SIZE: usize = 4;
const MAX_LOCK_RETRIES: u32 = 5;

#[derive(Default)]
struct SqliteDeadlockCounters {
    total_operations: AtomicU64,
    deadlocks_encountered: AtomicU64,
    retries_succeeded: AtomicU64,
    operations_failed: AtomicU64,
    max_retries_observed: AtomicU64,
}

#[derive(Clone)]
pub struct SqliteDb {
    db_path: Option<PathBuf>,
    writer: Arc<Mutex<Connection>>,
    readers: Arc<Mutex<Vec<Connection>>>,
    telemetry: Arc<SqliteDeadlockCounters>,
}

impl SqliteDb {
    pub fn open(db_path: &Path) -> Result<Self, String> {
        if let Some(parent) = db_path.parent() {
            if !parent.exists() {
                std::fs::create_dir_all(parent)
                    .map_err(|e| format!("Failed to create DB parent dir {}: {e}", parent.display()))?;
            }
        }

        let mut writer_conn = Connection::open_with_flags(
            db_path,
            OpenFlags::SQLITE_OPEN_READ_WRITE
                | OpenFlags::SQLITE_OPEN_CREATE
                | OpenFlags::SQLITE_OPEN_NO_MUTEX,
        )
        .map_err(|e| format!("Failed to open SQLite DB {}: {e}", db_path.display()))?;

        Self::apply_writer_pragmas(&writer_conn)?;
        schema::migrate(&mut writer_conn)?;

        let pool = Vec::with_capacity(2);

        Ok(Self {
            db_path: Some(db_path.to_path_buf()),
            writer: Arc::new(Mutex::new(writer_conn)),
            readers: Arc::new(Mutex::new(pool)),
            telemetry: Arc::new(SqliteDeadlockCounters::default()),
        })
    }

    pub fn open_in_memory() -> Result<Self, String> {
        let mut conn = Connection::open_in_memory()
            .map_err(|e| format!("Failed to open in-memory SQLite DB: {e}"))?;
        let _ = conn.execute_batch(
            "PRAGMA synchronous = NORMAL;
             PRAGMA busy_timeout = 5000;
             PRAGMA cache_size = -64000;
             PRAGMA temp_store = MEMORY;
             PRAGMA foreign_keys = ON;",
        );
        schema::migrate(&mut conn)?;
        Ok(Self {
            db_path: None,
            writer: Arc::new(Mutex::new(conn)),
            readers: Arc::new(Mutex::new(Vec::new())),
            telemetry: Arc::new(SqliteDeadlockCounters::default()),
        })
    }

    fn apply_writer_pragmas(conn: &Connection) -> Result<(), String> {
        conn.execute_batch(
            "PRAGMA busy_timeout = 5000;
             PRAGMA synchronous = NORMAL;
             PRAGMA journal_mode = WAL;
             PRAGMA cache_size = -64000;
             PRAGMA temp_store = MEMORY;
             PRAGMA mmap_size = 268435456;
             PRAGMA foreign_keys = ON;",
        )
        .map_err(|e| format!("Failed to apply SQLite WAL pragmas: {e}"))
    }

    fn open_reader_connection(db_path: &Path) -> Result<Connection, String> {
        let conn = Connection::open_with_flags(
            db_path,
            OpenFlags::SQLITE_OPEN_READ_ONLY | OpenFlags::SQLITE_OPEN_NO_MUTEX,
        )
        .map_err(|e| format!("Failed to open SQLite reader connection: {e}"))?;
        conn.execute_batch(
            "PRAGMA synchronous = NORMAL;
             PRAGMA busy_timeout = 5000;
             PRAGMA cache_size = -64000;
             PRAGMA temp_store = MEMORY;
             PRAGMA mmap_size = 268435456;
             PRAGMA query_only = ON;
             PRAGMA foreign_keys = ON;",
        )
        .map_err(|e| format!("Failed to apply SQLite reader pragmas: {e}"))?;
        Ok(conn)
    }

    pub fn db_path(&self) -> Option<&Path> {
        self.db_path.as_deref()
    }

    pub fn deadlock_telemetry_json(&self) -> Value {
        json!({
            "totalOperations": self.telemetry.total_operations.load(Ordering::Relaxed),
            "deadlocksEncountered": self.telemetry.deadlocks_encountered.load(Ordering::Relaxed),
            "retriesSucceeded": self.telemetry.retries_succeeded.load(Ordering::Relaxed),
            "operationsFailed": self.telemetry.operations_failed.load(Ordering::Relaxed),
            "maxRetriesObserved": self.telemetry.max_retries_observed.load(Ordering::Relaxed),
            "walEnabled": self.db_path.is_some(),
        })
    }

    fn record_max_retries(&self, attempts: u32) {
        let val = u64::from(attempts);
        let mut cur = self.telemetry.max_retries_observed.load(Ordering::Relaxed);
        while val > cur {
            match self.telemetry.max_retries_observed.compare_exchange_weak(
                cur,
                val,
                Ordering::Relaxed,
                Ordering::Relaxed,
            ) {
                Ok(_) => break,
                Err(actual) => cur = actual,
            }
        }
    }

    pub fn with_writer<F, R>(&self, f: F) -> Result<R, String>
    where
        F: FnOnce(&mut Connection) -> Result<R, String>,
    {
        self.telemetry.total_operations.fetch_add(1, Ordering::Relaxed);
        let mut guard = self
            .writer
            .lock()
            .map_err(|_| "SQLite writer mutex poisoned".to_string())?;
        let res = f(&mut guard);
        if let Err(ref err) = res {
            if is_sqlite_busy_or_locked(err) {
                self.telemetry
                    .deadlocks_encountered
                    .fetch_add(1, Ordering::Relaxed);
                self.telemetry
                    .operations_failed
                    .fetch_add(1, Ordering::Relaxed);
            }
        }
        res
    }

    pub fn with_writer_retry<F, R>(&self, mut f: F) -> Result<R, String>
    where
        F: FnMut(&mut Connection) -> Result<R, String>,
    {
        self.telemetry.total_operations.fetch_add(1, Ordering::Relaxed);
        for attempt in 0..=MAX_LOCK_RETRIES {
            let res = {
                let mut guard = self
                    .writer
                    .lock()
                    .map_err(|_| "SQLite writer mutex poisoned".to_string())?;
                f(&mut guard)
            };
            match res {
                Ok(val) => {
                    if attempt > 0 {
                        self.telemetry
                            .retries_succeeded
                            .fetch_add(1, Ordering::Relaxed);
                        self.record_max_retries(attempt);
                    }
                    return Ok(val);
                }
                Err(err) if is_sqlite_busy_or_locked(&err) && attempt < MAX_LOCK_RETRIES => {
                    self.telemetry
                        .deadlocks_encountered
                        .fetch_add(1, Ordering::Relaxed);
                    self.record_max_retries(attempt + 1);
                    std::thread::sleep(Duration::from_millis(jittered_backoff_ms(attempt)));
                }
                Err(err) => {
                    if is_sqlite_busy_or_locked(&err) {
                        self.telemetry
                            .deadlocks_encountered
                            .fetch_add(1, Ordering::Relaxed);
                        self.telemetry
                            .operations_failed
                            .fetch_add(1, Ordering::Relaxed);
                    }
                    return Err(err);
                }
            }
        }
        Err("SQLite writer retry loop exhausted".to_string())
    }

    pub fn with_immediate_tx<F, R>(&self, mut f: F) -> Result<R, String>
    where
        F: FnMut(&mut Connection) -> Result<R, String>,
    {
        self.with_writer_retry(|conn| {
            conn.execute_batch("BEGIN IMMEDIATE;")
                .map_err(|e| format!("BEGIN IMMEDIATE failed: {e}"))?;
            match f(conn) {
                Ok(val) => {
                    conn.execute_batch("COMMIT;")
                        .map_err(|e| format!("COMMIT failed: {e}"))?;
                    Ok(val)
                }
                Err(err) => {
                    let _ = conn.execute_batch("ROLLBACK;");
                    Err(err)
                }
            }
        })
    }

    pub fn with_reader<F, R>(&self, f: F) -> Result<R, String>
    where
        F: FnOnce(&Connection) -> Result<R, String>,
    {
        self.telemetry.total_operations.fetch_add(1, Ordering::Relaxed);
        // In-memory DBs share the single connection
        if self.db_path.is_none() {
            let guard = self
                .writer
                .lock()
                .map_err(|_| "SQLite mutex poisoned".to_string())?;
            let res = f(&guard);
            if let Err(ref err) = res {
                if is_sqlite_busy_or_locked(err) {
                    self.telemetry
                        .deadlocks_encountered
                        .fetch_add(1, Ordering::Relaxed);
                    self.telemetry
                        .operations_failed
                        .fetch_add(1, Ordering::Relaxed);
                }
            }
            return res;
        }

        let maybe_conn = {
            let mut pool = self
                .readers
                .lock()
                .map_err(|_| "SQLite reader pool mutex poisoned".to_string())?;
            pool.pop()
        };

        let conn = match maybe_conn {
            Some(c) => c,
            None => {
                let path = self
                    .db_path
                    .as_deref()
                    .ok_or_else(|| "Missing db_path".to_string())?;
                Self::open_reader_connection(path)?
            }
        };

        let res = f(&conn);
        if let Err(ref err) = res {
            if is_sqlite_busy_or_locked(err) {
                self.telemetry
                    .deadlocks_encountered
                    .fetch_add(1, Ordering::Relaxed);
                self.telemetry
                    .operations_failed
                    .fetch_add(1, Ordering::Relaxed);
            }
        }

        if let Ok(mut pool) = self.readers.lock() {
            if pool.len() < MAX_READ_POOL_SIZE {
                pool.push(conn);
            }
        }

        res
    }

    pub fn with_reader_retry<F, R>(&self, mut f: F) -> Result<R, String>
    where
        F: FnMut(&Connection) -> Result<R, String>,
    {
        self.telemetry.total_operations.fetch_add(1, Ordering::Relaxed);
        for attempt in 0..=MAX_LOCK_RETRIES {
            let res = if self.db_path.is_none() {
                let guard = self
                    .writer
                    .lock()
                    .map_err(|_| "SQLite mutex poisoned".to_string())?;
                f(&guard)
            } else {
                let maybe_conn = {
                    let mut pool = self
                        .readers
                        .lock()
                        .map_err(|_| "SQLite reader pool mutex poisoned".to_string())?;
                    pool.pop()
                };
                let conn = match maybe_conn {
                    Some(c) => c,
                    None => {
                        let path = self
                            .db_path
                            .as_deref()
                            .ok_or_else(|| "Missing db_path".to_string())?;
                        Self::open_reader_connection(path)?
                    }
                };
                let r = f(&conn);
                if let Ok(mut pool) = self.readers.lock() {
                    if pool.len() < MAX_READ_POOL_SIZE {
                        pool.push(conn);
                    }
                }
                r
            };

            match res {
                Ok(val) => {
                    if attempt > 0 {
                        self.telemetry
                            .retries_succeeded
                            .fetch_add(1, Ordering::Relaxed);
                        self.record_max_retries(attempt);
                    }
                    return Ok(val);
                }
                Err(err) if is_sqlite_busy_or_locked(&err) && attempt < MAX_LOCK_RETRIES => {
                    self.telemetry
                        .deadlocks_encountered
                        .fetch_add(1, Ordering::Relaxed);
                    self.record_max_retries(attempt + 1);
                    std::thread::sleep(Duration::from_millis(jittered_backoff_ms(attempt)));
                }
                Err(err) => {
                    if is_sqlite_busy_or_locked(&err) {
                        self.telemetry
                            .deadlocks_encountered
                            .fetch_add(1, Ordering::Relaxed);
                        self.telemetry
                            .operations_failed
                            .fetch_add(1, Ordering::Relaxed);
                    }
                    return Err(err);
                }
            }
        }
        Err("SQLite reader retry loop exhausted".to_string())
    }

    pub async fn read_async<F, R>(&self, f: F) -> Result<R, String>
    where
        F: FnOnce(&Connection) -> Result<R, String> + Send + 'static,
        R: Send + 'static,
    {
        let db = self.clone();
        tokio::task::spawn_blocking(move || db.with_reader(f))
            .await
            .map_err(|e| format!("SQLite async read task failed: {e}"))?
    }

    pub async fn write_async<F, R>(&self, f: F) -> Result<R, String>
    where
        F: FnOnce(&mut Connection) -> Result<R, String> + Send + 'static,
        R: Send + 'static,
    {
        let db = self.clone();
        tokio::task::spawn_blocking(move || db.with_writer(f))
            .await
            .map_err(|e| format!("SQLite async write task failed: {e}"))?
    }

    pub fn checkpoint_wal(&self) -> Result<(), String> {
        self.with_writer_retry(|conn| {
            conn.execute_batch("PRAGMA wal_checkpoint(TRUNCATE);")
                .map_err(|e| format!("WAL checkpoint failed: {e}"))
        })
    }

    pub fn checkpoint_wal_passive(&self) -> Result<(), String> {
        self.with_writer_retry(|conn| {
            conn.execute_batch("PRAGMA wal_checkpoint(PASSIVE);")
                .map_err(|e| format!("WAL passive checkpoint failed: {e}"))
        })
    }
}

pub fn is_sqlite_busy_or_locked(err_msg: &str) -> bool {
    let lower = err_msg.to_ascii_lowercase();
    lower.contains("sqlite_busy")
        || lower.contains("sqlite_locked")
        || lower.contains("database is locked")
        || lower.contains("table is locked")
        || lower.contains("database table is locked")
        || lower.contains("database is busy")
        || lower.contains("cannot start a transaction within a transaction")
}

fn jittered_backoff_ms(attempt: u32) -> u64 {
    let exp = 25u64.saturating_mul(1u64 << attempt.min(6));
    let jitter: u64 = rand::random::<u64>() % 17;
    (exp + jitter).min(1500)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_wal_pragmas_and_schema_version() {
        let dir = std::env::temp_dir().join(format!("guidegram_db_test_{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        let db_path = dir.join("guidegram.db");

        let db = SqliteDb::open(&db_path).expect("open sqlite db");
        let (mode, uv, fk): (String, i32, i32) = db
            .with_reader(|conn| {
                let mode: String = conn
                    .query_row("PRAGMA journal_mode;", [], |r| r.get(0))
                    .map_err(|e| e.to_string())?;
                let uv: i32 = conn
                    .query_row("PRAGMA user_version;", [], |r| r.get(0))
                    .map_err(|e| e.to_string())?;
                let fk: i32 = conn
                    .query_row("PRAGMA foreign_keys;", [], |r| r.get(0))
                    .map_err(|e| e.to_string())?;
                Ok((mode, uv, fk))
            })
            .expect("query pragmas");

        assert_eq!(mode.to_lowercase(), "wal");
        assert_eq!(uv, schema::CURRENT_SCHEMA_VERSION);
        assert_eq!(fk, 1);

        drop(db);
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn test_sqlite_deadlock_retry_and_telemetry() {
        let db = SqliteDb::open_in_memory().expect("open in-memory db");
        let mut attempts = 0u32;
        let out = db
            .with_immediate_tx(|_conn| {
                attempts += 1;
                if attempts < 3 {
                    return Err("SQLITE_BUSY: database is locked".to_string());
                }
                Ok(42)
            })
            .expect("should succeed after retries");
        assert_eq!(out, 42);
        assert_eq!(attempts, 3);

        let tel = db.deadlock_telemetry_json();
        assert_eq!(tel["totalOperations"], 1);
        assert_eq!(tel["deadlocksEncountered"], 2);
        assert_eq!(tel["retriesSucceeded"], 1);
        assert_eq!(tel["operationsFailed"], 0);
        assert_eq!(tel["maxRetriesObserved"], 2);
    }
}
