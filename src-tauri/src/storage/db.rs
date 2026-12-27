use crate::storage::schema;
use rusqlite::{Connection, OpenFlags};
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};

const MAX_READ_POOL_SIZE: usize = 4;

#[derive(Clone)]
pub struct SqliteDb {
    db_path: Option<PathBuf>,
    writer: Arc<Mutex<Connection>>,
    readers: Arc<Mutex<Vec<Connection>>>,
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

        let mut pool = Vec::with_capacity(2);
        for _ in 0..2 {
            if let Ok(reader) = Self::open_reader_connection(db_path) {
                pool.push(reader);
            }
        }

        Ok(Self {
            db_path: Some(db_path.to_path_buf()),
            writer: Arc::new(Mutex::new(writer_conn)),
            readers: Arc::new(Mutex::new(pool)),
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
        })
    }

    fn apply_writer_pragmas(conn: &Connection) -> Result<(), String> {
        conn.execute_batch(
            "PRAGMA journal_mode = WAL;
             PRAGMA synchronous = NORMAL;
             PRAGMA busy_timeout = 5000;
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
            "PRAGMA busy_timeout = 5000;
             PRAGMA cache_size = -32000;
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

    pub fn with_writer<F, R>(&self, f: F) -> Result<R, String>
    where
        F: FnOnce(&mut Connection) -> Result<R, String>,
    {
        let mut guard = self
            .writer
            .lock()
            .map_err(|_| "SQLite writer mutex poisoned".to_string())?;
        f(&mut guard)
    }

    pub fn with_reader<F, R>(&self, f: F) -> Result<R, String>
    where
        F: FnOnce(&Connection) -> Result<R, String>,
    {
        // In-memory DBs share the single connection
        if self.db_path.is_none() {
            let guard = self
                .writer
                .lock()
                .map_err(|_| "SQLite mutex poisoned".to_string())?;
            return f(&guard);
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

        if let Ok(mut pool) = self.readers.lock() {
            if pool.len() < MAX_READ_POOL_SIZE {
                pool.push(conn);
            }
        }

        res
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
        self.with_writer(|conn| {
            conn.execute_batch("PRAGMA wal_checkpoint(TRUNCATE);")
                .map_err(|e| format!("WAL checkpoint failed: {e}"))
        })
    }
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
}
