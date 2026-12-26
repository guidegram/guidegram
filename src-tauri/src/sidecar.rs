use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::HashMap;
use std::path::PathBuf;
use std::process::Stdio;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::Arc;
use tauri::{AppHandle, Emitter, Manager};
use tokio::io::{AsyncBufReadExt, AsyncWriteExt, BufReader};
use tokio::process::{Child, ChildStdin, Command};
use tokio::sync::{oneshot, Mutex};
use tokio::time::{timeout, Duration};

#[derive(Debug, Serialize)]
struct SidecarRequest {
    id: u64,
    channel: String,
    args: Value,
}

#[derive(Debug, Deserialize)]
struct SidecarIncoming {
    id: Option<u64>,
    ok: Option<bool>,
    result: Option<Value>,
    error: Option<String>,
    event: Option<String>,
    payload: Option<Value>,
}

struct SidecarState {
    child: Option<Child>,
    stdin: Option<ChildStdin>,
    pending: HashMap<u64, oneshot::Sender<Result<Value, String>>>,
}

pub struct SidecarBridge {
    next_id: AtomicU64,
    running: Arc<AtomicBool>,
    state: Arc<Mutex<SidecarState>>,
}

impl SidecarBridge {
    pub fn new() -> Self {
        Self {
            next_id: AtomicU64::new(1),
            running: Arc::new(AtomicBool::new(false)),
            state: Arc::new(Mutex::new(SidecarState {
                child: None,
                stdin: None,
                pending: HashMap::new(),
            })),
        }
    }

    pub fn is_running(&self) -> bool {
        self.running.load(Ordering::Relaxed)
    }

    fn resolve_sidecar_script(app: &AppHandle) -> Option<PathBuf> {
        let mut candidates = Vec::new();
        if let Ok(res_dir) = app.path().resource_dir() {
            candidates.push(res_dir.join("sidecar").join("sidecar.mjs"));
            candidates.push(res_dir.join("dist-sidecar").join("sidecar.mjs"));
        }
        if let Ok(exe) = std::env::current_exe() {
            if let Some(exe_dir) = exe.parent() {
                candidates.push(exe_dir.join("sidecar").join("sidecar.mjs"));
                candidates.push(exe_dir.join("dist-sidecar").join("sidecar.mjs"));
                candidates.push(
                    exe_dir
                        .join("..")
                        .join("..")
                        .join("..")
                        .join("dist-sidecar")
                        .join("sidecar.mjs"),
                );
            }
        }
        if let Ok(cwd) = std::env::current_dir() {
            candidates.push(cwd.join("dist-sidecar").join("sidecar.mjs"));
            candidates.push(cwd.join("..").join("dist-sidecar").join("sidecar.mjs"));
        }
        candidates.into_iter().find(|p| p.exists())
    }

    pub async fn ensure_started(&self, app: &AppHandle) -> Result<(), String> {
        let mut guard = self.state.lock().await;
        if guard.stdin.is_some() {
            return Ok(());
        }

        let script = Self::resolve_sidecar_script(app)
            .ok_or_else(|| "Sidecar bundle dist-sidecar/sidecar.mjs not found".to_string())?;
        let app_data = app
            .path()
            .app_data_dir()
            .map_err(|e| format!("Failed to resolve app_data_dir: {e}"))?;
        let _ = std::fs::create_dir_all(&app_data);

        let mut cmd = Command::new("node");
        cmd.arg(&script)
            .env("GUIDEGRAM_TAURI", "1")
            .env("GUIDEGRAM_VERSION", env!("CARGO_PKG_VERSION"))
            .env("GUIDEGRAM_USER_DATA", &app_data)
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .kill_on_drop(true);

        #[cfg(target_os = "windows")]
        {
            // CREATE_NO_WINDOW prevents console flicker on Windows
            cmd.creation_flags(0x0800_0000);
        }

        let mut child = cmd
            .spawn()
            .map_err(|e| format!("Failed to spawn Node sidecar: {e}"))?;

        let stdin = child
            .stdin
            .take()
            .ok_or_else(|| "Failed to capture sidecar stdin".to_string())?;
        let stdout = child
            .stdout
            .take()
            .ok_or_else(|| "Failed to capture sidecar stdout".to_string())?;
        let stderr = child.stderr.take();

        guard.child = Some(child);
        guard.stdin = Some(stdin);
        self.running.store(true, Ordering::Relaxed);

        // Drain stderr concurrently so the Windows pipe buffer never fills and deadlocks Node.
        if let Some(err_stream) = stderr {
            tauri::async_runtime::spawn(async move {
                let mut err_lines = BufReader::new(err_stream).lines();
                while let Ok(Some(line)) = err_lines.next_line().await {
                    #[cfg(debug_assertions)]
                    eprintln!("[sidecar] {line}");
                    #[cfg(not(debug_assertions))]
                    let _ = line;
                }
            });
        }

        let state_ref = Arc::clone(&self.state);
        let running_ref = Arc::clone(&self.running);
        let app_clone = app.clone();

        tauri::async_runtime::spawn(async move {
            let mut lines = BufReader::new(stdout).lines();
            while let Ok(Some(line)) = lines.next_line().await {
                if line.trim().is_empty() {
                    continue;
                }
                let Ok(msg) = serde_json::from_str::<SidecarIncoming>(&line) else {
                    continue;
                };
                if let Some(id) = msg.id {
                    let tx = {
                        let mut st = state_ref.lock().await;
                        st.pending.remove(&id)
                    };
                    if let Some(sender) = tx {
                        if msg.ok.unwrap_or(false) {
                            let _ = sender.send(Ok(msg.result.unwrap_or(Value::Null)));
                        } else {
                            let _ = sender.send(Err(
                                msg.error.unwrap_or_else(|| "Sidecar IPC error".to_string()),
                            ));
                        }
                    }
                } else if let Some(event) = msg.event {
                    let payload = msg.payload.unwrap_or_else(|| json!(null));
                    let _ = app_clone.emit(&event, payload);
                }
            }

            // Sidecar exited: mark not running and fail pending requests cleanly
            running_ref.store(false, Ordering::Relaxed);
            let mut st = state_ref.lock().await;
            st.stdin = None;
            st.child = None;
            for (_, tx) in st.pending.drain() {
                let _ = tx.send(Err("Sidecar process disconnected".to_string()));
            }
        });

        Ok(())
    }

    pub async fn invoke(
        &self,
        app: &AppHandle,
        channel: String,
        args: Value,
    ) -> Result<Value, String> {
        self.ensure_started(app).await?;
        let id = self.next_id.fetch_add(1, Ordering::Relaxed);
        let (tx, rx) = oneshot::channel();
        let encoded = serde_json::to_string(&SidecarRequest { id, channel, args })
            .map_err(|e| format!("Failed to encode sidecar request: {e}"))?;

        {
            let mut guard = self.state.lock().await;
            if guard.stdin.is_none() {
                return Err("Sidecar stdin unavailable".to_string());
            }
            guard.pending.insert(id, tx);
            let write_res = if let Some(stdin) = guard.stdin.as_mut() {
                let r1 = stdin.write_all(encoded.as_bytes()).await;
                let r2 = if r1.is_ok() {
                    stdin.write_all(b"\n").await
                } else {
                    r1
                };
                let _ = stdin.flush().await;
                r2
            } else {
                Err(std::io::Error::new(
                    std::io::ErrorKind::BrokenPipe,
                    "Sidecar stdin unavailable",
                ))
            };
            if let Err(e) = write_res {
                guard.pending.remove(&id);
                return Err(format!("Sidecar write failed: {e}"));
            }
        }

        match timeout(Duration::from_secs(60), rx).await {
            Ok(Ok(res)) => res,
            Ok(Err(_)) => Err("Sidecar response channel closed".to_string()),
            Err(_) => {
                let mut guard = self.state.lock().await;
                guard.pending.remove(&id);
                Err("Sidecar IPC request timed out (60s)".to_string())
            }
        }
    }

    pub async fn shutdown(&self) {
        let mut guard = self.state.lock().await;
        guard.stdin = None;
        if let Some(mut child) = guard.child.take() {
            let _ = child.kill().await;
        }
        self.running.store(false, Ordering::Relaxed);
        for (_, tx) in guard.pending.drain() {
            let _ = tx.send(Err("Application shutting down".to_string()));
        }
    }
}
