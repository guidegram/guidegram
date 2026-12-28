use crate::mcp::event_bus::McpEventBus;
use crate::mcp::tools::{dispatch_tool_call, download_file_impl, get_all_tool_definitions, load_accounts};
use crate::models::McpServerConfig;
use crate::mtproto::client_pool::MtprotoPool;
use crate::mtproto::messaging::send_typing;
use crate::storage::{config_repo, db::SqliteDb};
use axum::body::{Body, Bytes};
use axum::extract::rejection::BytesRejection;
use axum::extract::{DefaultBodyLimit, State};
use axum::http::{header, HeaderMap, HeaderValue, Method, Request, StatusCode};
use axum::middleware::{self, Next};
use axum::response::sse::{Event, KeepAlive, Sse};
use axum::response::{IntoResponse, Response};
use axum::routing::{get, post};
use axum::{Json, Router};
use futures_util::future::join_all;
use futures_util::stream::{self, Stream, StreamExt};
use serde_json::{json, Value};
use std::convert::Infallible;
use std::sync::atomic::{AtomicBool, AtomicU16, Ordering};
use std::sync::{Arc, RwLock};
use tokio::net::TcpListener;
use tokio::sync::{oneshot, watch, Mutex as TokioMutex};
use tokio::task::JoinHandle;
use tokio::time::{timeout, Duration};

const MAX_BODY_BYTES: usize = 10 * 1024 * 1024; // 10MB
const DEFAULT_MCP_PORT: u16 = 39527;

struct RuntimeState {
    shutdown_tx: Option<oneshot::Sender<()>>,
    sse_shutdown_tx: Option<watch::Sender<bool>>,
    task_handle: Option<JoinHandle<()>>,
}

pub struct McpServer {
    db: Arc<SqliteDb>,
    pool: Arc<MtprotoPool>,
    event_bus: Arc<McpEventBus>,
    config: RwLock<McpServerConfig>,
    is_running: AtomicBool,
    bound_port: AtomicU16,
    runtime: TokioMutex<RuntimeState>,
}

impl McpServer {
    pub fn new(
        db: Arc<SqliteDb>,
        pool: Arc<MtprotoPool>,
        event_bus: Arc<McpEventBus>,
    ) -> Arc<Self> {
        let mut cfg = config_repo::get_config(&db)
            .ok()
            .and_then(|c| c.mcp)
            .unwrap_or_default();
        if cfg.port == 0 {
            cfg.port = DEFAULT_MCP_PORT;
        }

        let server = Arc::new(Self {
            db: Arc::clone(&db),
            pool: Arc::clone(&pool),
            event_bus: Arc::clone(&event_bus),
            config: RwLock::new(cfg.clone()),
            is_running: AtomicBool::new(false),
            bound_port: AtomicU16::new(cfg.port),
            runtime: TokioMutex::new(RuntimeState {
                shutdown_tx: None,
                sse_shutdown_tx: None,
                task_handle: None,
            }),
        });

        // Wire typing indicator callback for wait_for_events
        let pool_typing = Arc::clone(&pool);
        let db_typing = Arc::clone(&db);
        event_bus.set_send_typing_callback(Arc::new(move |account_id: String, chat_id: String| {
            let pool = Arc::clone(&pool_typing);
            let db = Arc::clone(&db_typing);
            Box::pin(async move {
                let target_acc = if !account_id.trim().is_empty() {
                    Some(account_id)
                } else {
                    load_accounts(&pool, &db).into_iter().next().map(|a| a.id)
                };
                if let Some(acc) = target_acc {
                    if !chat_id.trim().is_empty() {
                        let _ = send_typing(&pool, &acc, &chat_id, "typing").await;
                    }
                }
            })
        }));

        // Wire auto-download callback for background watchers
        let server_weak = Arc::downgrade(&server);
        event_bus.set_auto_download_callback(Arc::new(
            move |account_id: String, chat_id: String, message_id: i32, download_dir: Option<String>| {
                let server_weak = server_weak.clone();
                Box::pin(async move {
                    let server = server_weak.upgrade()?;
                    let default_dir = server.get_config().default_download_dir;
                    let args = json!({
                        "accountId": account_id,
                        "chatId": chat_id,
                        "messageId": message_id,
                        "targetDirectory": download_dir.or(default_dir),
                    });
                    let res = download_file_impl(&server.pool, &server.db, None, &args)
                        .await
                        .ok()?;
                    if res.get("success").and_then(|v| v.as_bool()) == Some(true) {
                        res.get("filePath")
                            .and_then(|v| v.as_str())
                            .filter(|s| !s.is_empty())
                            .map(str::to_string)
                    } else {
                        None
                    }
                })
            },
        ));

        server
    }

    pub async fn start(self: &Arc<Self>) -> Result<(), String> {
        let cfg = self.get_config();
        if !cfg.enabled {
            return Ok(());
        }

        let mut rt = self.runtime.lock().await;
        if self.is_running.load(Ordering::Relaxed) {
            return Ok(());
        }

        let listen_port = cfg.port;
        let listener = TcpListener::bind(("127.0.0.1", listen_port))
            .await
            .map_err(|e| format!("Failed to bind MCP server to 127.0.0.1:{listen_port}: {e}"))?;

        let actual_port = listener
            .local_addr()
            .map(|addr| addr.port())
            .unwrap_or(listen_port);

        let (shutdown_tx, shutdown_rx) = oneshot::channel::<()>();
        let (sse_shutdown_tx, _) = watch::channel(false);

        let state = Arc::new(HttpServerState {
            server: Arc::clone(self),
            sse_shutdown_tx: sse_shutdown_tx.clone(),
        });

        let app = build_router(state);

        let handle = tokio::spawn(async move {
            let srv = axum::serve(listener, app).with_graceful_shutdown(async move {
                let _ = shutdown_rx.await;
            });
            let _ = srv.await;
        });

        rt.shutdown_tx = Some(shutdown_tx);
        rt.sse_shutdown_tx = Some(sse_shutdown_tx);
        rt.task_handle = Some(handle);

        self.bound_port.store(actual_port, Ordering::Relaxed);
        self.is_running.store(true, Ordering::Relaxed);
        Ok(())
    }

    pub async fn stop(&self) {
        let (shutdown_tx, sse_tx, handle) = {
            let mut rt = self.runtime.lock().await;
            (
                rt.shutdown_tx.take(),
                rt.sse_shutdown_tx.take(),
                rt.task_handle.take(),
            )
        };

        self.is_running.store(false, Ordering::Relaxed);

        if let Some(tx) = sse_tx {
            let _ = tx.send(true);
        }
        if let Some(tx) = shutdown_tx {
            let _ = tx.send(());
        }
        if let Some(mut h) = handle {
            if timeout(Duration::from_secs(2), &mut h).await.is_err() {
                h.abort();
            }
        }
    }

    pub fn get_status(&self) -> Value {
        let cfg = self.get_config();
        let running = self.is_running.load(Ordering::Relaxed);
        let port = if running {
            self.bound_port.load(Ordering::Relaxed)
        } else if cfg.port > 0 {
            cfg.port
        } else {
            DEFAULT_MCP_PORT
        };

        json!({
            "isRunning": running,
            "port": port,
            "enabled": cfg.enabled,
            "activeToolsCount": get_all_tool_definitions().len(),
        })
    }

    pub fn get_config(&self) -> McpServerConfig {
        self.config
            .read()
            .map(|g| g.clone())
            .unwrap_or_default()
    }

    pub async fn update_config(
        self: &Arc<Self>,
        partial: Value,
    ) -> Result<McpServerConfig, String> {
        let prev_cfg = self.get_config();
        let prev_port = prev_cfg.port;
        let prev_enabled = prev_cfg.enabled;

        let mut merged_val = serde_json::to_value(&prev_cfg)
            .map_err(|e| format!("Failed serializing current McpServerConfig: {e}"))?;

        if let (Some(base_obj), Some(patch_obj)) = (merged_val.as_object_mut(), partial.as_object()) {
            for (k, v) in patch_obj {
                base_obj.insert(k.clone(), v.clone());
            }
        }

        let mut updated: McpServerConfig = serde_json::from_value(merged_val)
            .map_err(|e| format!("Failed parsing updated McpServerConfig: {e}"))?;

        let port_explicit = partial.as_object().is_some_and(|o| o.contains_key("port"));
        if !port_explicit && updated.port == 0 {
            updated.port = DEFAULT_MCP_PORT;
        }

        if let Ok(mut guard) = self.config.write() {
            *guard = updated.clone();
        }
        if !self.is_running.load(Ordering::Relaxed) && updated.port > 0 {
            self.bound_port.store(updated.port, Ordering::Relaxed);
        }

        // Persist to SQLite config repository
        let _ = config_repo::update_config(&self.db, json!({ "mcp": updated }));

        let currently_running = self.is_running.load(Ordering::Relaxed);
        if currently_running && (!updated.enabled || updated.port != prev_port) {
            self.stop().await;
            if updated.enabled {
                self.start().await?;
            }
        } else if !currently_running && updated.enabled && !prev_enabled {
            self.start().await?;
        }

        Ok(updated)
    }

    pub fn get_config_snippets(&self, bridge_path: &str) -> Value {
        let normalized_bridge = bridge_path.replace('\\', "/");
        let cfg = self.get_config();
        let port = if self.is_running.load(Ordering::Relaxed) {
            self.bound_port.load(Ordering::Relaxed)
        } else if cfg.port > 0 {
            cfg.port
        } else {
            DEFAULT_MCP_PORT
        };

        let claude_desktop = json!({
            "mcpServers": {
                "guidegram": {
                    "command": "node",
                    "args": [normalized_bridge, "--port", port.to_string()],
                }
            }
        });

        let cursor = json!({
            "mcpServers": {
                "guidegram": {
                    "command": "node",
                    "args": [normalized_bridge, "--port", port.to_string()],
                }
            }
        });

        let sse = json!({
            "mcpServers": {
                "guidegram": {
                    "url": format!("http://127.0.0.1:{port}/sse"),
                }
            }
        });

        json!({
            "claudeDesktop": serde_json::to_string_pretty(&claude_desktop).unwrap_or_default(),
            "cursor": serde_json::to_string_pretty(&cursor).unwrap_or_default(),
            "sse": serde_json::to_string_pretty(&sse).unwrap_or_default(),
            "bridgePath": normalized_bridge,
            "port": port,
        })
    }

    async fn handle_json_rpc_message(&self, message: Value) -> Option<Value> {
        let id = message.get("id").cloned().filter(|v| !v.is_null());
        let method = message
            .get("method")
            .and_then(|v| v.as_str())
            .unwrap_or("");
        let params = message.get("params").cloned().unwrap_or(Value::Null);

        // Notifications (no id)
        if id.is_none() {
            return None;
        }
        let req_id = id.unwrap();

        match method {
            "initialize" => Some(json!({
                "jsonrpc": "2.0",
                "id": req_id,
                "result": {
                    "protocolVersion": "2024-11-05",
                    "capabilities": {
                        "tools": {
                            "listChanged": true
                        }
                    },
                    "serverInfo": {
                        "name": "guidegram-mcp",
                        "version": env!("CARGO_PKG_VERSION"),
                    },
                    "instructions": concat!(
                        "You are an intelligent generative AI agent directly connected to Guidegram, ",
                        "a high-performance Telegram desktop client powered by native MTProto Layer 229+. ",
                        "Guidegram is already authenticated with live Telegram accounts. ",
                        "Do not search for external API keys, bot tokens, or credentials. ",
                        "You have full direct access to user accounts, dialogs, media, and MTProto methods. ",
                        "For real-time interactive 2-way dialogs, call `telegram_wait_for_events` ",
                        "(which automatically supports typing simulation and smart burst message debouncing). ",
                        "For asynchronous background monitoring, keyword triggers, or file auto-downloads, ",
                        "call `telegram_create_watcher` and `telegram_get_watcher_feed`."
                    )
                }
            })),

            "ping" => Some(json!({
                "jsonrpc": "2.0",
                "id": req_id,
                "result": {}
            })),

            "tools/list" => Some(json!({
                "jsonrpc": "2.0",
                "id": req_id,
                "result": {
                    "tools": get_all_tool_definitions()
                }
            })),

            "tools/call" => {
                let tool_name = params
                    .get("name")
                    .and_then(|v| v.as_str())
                    .unwrap_or("");
                let tool_args = params
                    .get("arguments")
                    .cloned()
                    .unwrap_or_else(|| json!({}));

                let cfg = self.get_config();
                match dispatch_tool_call(
                    &self.pool,
                    &self.db,
                    &self.event_bus,
                    &cfg,
                    tool_name,
                    tool_args,
                )
                .await
                {
                    Ok(call_result) => {
                        let is_error = call_result.as_object().is_some_and(|obj| {
                            obj.get("success").and_then(|v| v.as_bool()) == Some(false)
                                || obj.get("error").is_some_and(|v| !v.is_null() && v.as_str() != Some(""))
                        });
                        let text = match &call_result {
                            Value::String(s) => s.clone(),
                            other => serde_json::to_string_pretty(other)
                                .unwrap_or_else(|_| other.to_string()),
                        };
                        Some(json!({
                            "jsonrpc": "2.0",
                            "id": req_id,
                            "result": {
                                "content": [
                                    {
                                        "type": "text",
                                        "text": text,
                                    }
                                ],
                                "isError": is_error,
                            }
                        }))
                    }
                    Err(err_msg) => Some(json!({
                        "jsonrpc": "2.0",
                        "id": req_id,
                        "result": {
                            "content": [
                                {
                                    "type": "text",
                                    "text": format!("Error executing tool '{tool_name}': {err_msg}"),
                                }
                            ],
                            "isError": true,
                        }
                    })),
                }
            }

            other => Some(json!({
                "jsonrpc": "2.0",
                "id": req_id,
                "error": {
                    "code": -32601,
                    "message": format!("Method not found: {other}"),
                }
            })),
        }
    }
}

struct HttpServerState {
    server: Arc<McpServer>,
    sse_shutdown_tx: watch::Sender<bool>,
}

fn build_router(state: Arc<HttpServerState>) -> Router {
    Router::new()
        .route("/health", get(health_handler))
        .route("/status", get(health_handler))
        .route("/sse", get(sse_handler))
        .route("/", post(json_rpc_handler))
        .route("/mcp", post(json_rpc_handler))
        .fallback(not_found_handler)
        .layer(DefaultBodyLimit::max(MAX_BODY_BYTES))
        .layer(middleware::from_fn_with_state(
            Arc::clone(&state),
            cors_and_auth_middleware,
        ))
        .with_state(state)
}

async fn cors_and_auth_middleware(
    State(state): State<Arc<HttpServerState>>,
    req: Request<Body>,
    next: Next,
) -> Response {
    let origin = req
        .headers()
        .get(header::ORIGIN)
        .and_then(|v| v.to_str().ok())
        .map(str::to_string);
    let allowed_origin = origin.as_deref().is_some_and(is_allowed_origin);

    if req.method() == Method::OPTIONS {
        let status = if allowed_origin {
            StatusCode::NO_CONTENT
        } else {
            StatusCode::FORBIDDEN
        };
        let mut resp = status.into_response();
        if allowed_origin {
            if let Some(ref orig) = origin {
                apply_cors_headers(resp.headers_mut(), orig);
            }
        }
        return resp;
    }

    let cfg = state.server.get_config();
    if let Some(ref expected_token) = cfg.token {
        let expected = expected_token.trim();
        if !expected.is_empty() && !is_request_authorized(&req, expected) {
            let mut resp = (
                StatusCode::UNAUTHORIZED,
                Json(json!({ "error": "Unauthorized: Invalid MCP token" })),
            )
                .into_response();
            if allowed_origin {
                if let Some(ref orig) = origin {
                    apply_cors_headers(resp.headers_mut(), orig);
                }
            }
            return resp;
        }
    }

    let mut resp = next.run(req).await;
    if allowed_origin {
        if let Some(ref orig) = origin {
            apply_cors_headers(resp.headers_mut(), orig);
        }
    }
    resp
}

fn apply_cors_headers(headers: &mut HeaderMap, origin: &str) {
    if let Ok(val) = HeaderValue::from_str(origin) {
        headers.insert(header::ACCESS_CONTROL_ALLOW_ORIGIN, val);
    }
    headers.insert(header::VARY, HeaderValue::from_static("Origin"));
    headers.insert(
        header::ACCESS_CONTROL_ALLOW_METHODS,
        HeaderValue::from_static("GET, POST, OPTIONS"),
    );
    headers.insert(
        header::ACCESS_CONTROL_ALLOW_HEADERS,
        HeaderValue::from_static("Content-Type, Authorization"),
    );
}

fn is_allowed_origin(origin: &str) -> bool {
    if let Some(rest) = origin.strip_prefix("vscode-webview://") {
        return !rest.is_empty()
            && rest
                .chars()
                .all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '-');
    }

    let rest = origin
        .strip_prefix("http://")
        .or_else(|| origin.strip_prefix("https://"));
    let Some(host_port) = rest else {
        return false;
    };

    let host = if let Some((h, port)) = host_port.split_once(':') {
        if port.is_empty() || !port.chars().all(|c| c.is_ascii_digit()) {
            return false;
        }
        h
    } else {
        host_port
    };

    host == "localhost" || host == "127.0.0.1"
}

fn is_request_authorized(req: &Request<Body>, expected_token: &str) -> bool {
    if let Some(auth_val) = req
        .headers()
        .get(header::AUTHORIZATION)
        .and_then(|v| v.to_str().ok())
    {
        let trimmed = auth_val.trim();
        let candidate = trimmed
            .strip_prefix("Bearer ")
            .map(str::trim)
            .unwrap_or(trimmed);
        if constant_time_eq(candidate.as_bytes(), expected_token.as_bytes()) {
            return true;
        }
    }

    if let Some(query) = req.uri().query() {
        for (k, v) in url::form_urlencoded::parse(query.as_bytes()) {
            if k == "token" && constant_time_eq(v.as_bytes(), expected_token.as_bytes()) {
                return true;
            }
        }
    }

    false
}

fn constant_time_eq(a: &[u8], b: &[u8]) -> bool {
    if a.len() != b.len() {
        return false;
    }
    let mut diff = 0u8;
    for (&x, &y) in a.iter().zip(b.iter()) {
        diff |= x ^ y;
    }
    diff == 0
}

async fn health_handler(State(state): State<Arc<HttpServerState>>) -> Json<Value> {
    let cfg = state.server.get_config();
    let running = state.server.is_running.load(Ordering::Relaxed);
    let port = if running {
        state.server.bound_port.load(Ordering::Relaxed)
    } else if cfg.port > 0 {
        cfg.port
    } else {
        DEFAULT_MCP_PORT
    };
    let accounts_count = load_accounts(&state.server.pool, &state.server.db).len();

    Json(json!({
        "status": "ok",
        "service": "Guidegram MCP Server",
        "version": env!("CARGO_PKG_VERSION"),
        "port": port,
        "isRunning": running,
        "accountsCount": accounts_count,
    }))
}

async fn sse_handler(
    State(state): State<Arc<HttpServerState>>,
) -> Sse<impl Stream<Item = Result<Event, Infallible>>> {
    let rx = state.sse_shutdown_tx.subscribe();
    let initial = stream::once(async {
        Ok::<Event, Infallible>(Event::default().event("endpoint").data("/mcp"))
    });
    let tail = stream::unfold(rx, |mut rx| async move {
        loop {
            if *rx.borrow() {
                return None::<(Result<Event, Infallible>, watch::Receiver<bool>)>;
            }
            if rx.changed().await.is_err() {
                return None;
            }
        }
    });
    Sse::new(initial.chain(tail)).keep_alive(KeepAlive::default())
}

async fn json_rpc_handler(
    State(state): State<Arc<HttpServerState>>,
    body_res: Result<Bytes, BytesRejection>,
) -> Response {
    let bytes = match body_res {
        Ok(b) => b,
        Err(rej) => {
            if rej.status() == StatusCode::PAYLOAD_TOO_LARGE {
                return (
                    StatusCode::PAYLOAD_TOO_LARGE,
                    Json(json!({
                        "jsonrpc": "2.0",
                        "id": null,
                        "error": {
                            "code": -32600,
                            "message": "Payload too large (max 10MB)"
                        }
                    })),
                )
                    .into_response();
            }
            return (
                StatusCode::BAD_REQUEST,
                Json(json!({
                    "jsonrpc": "2.0",
                    "id": null,
                    "error": {
                        "code": -32700,
                        "message": format!("Body read error: {}", rej.body_text())
                    }
                })),
            )
                .into_response();
        }
    };

    if bytes.len() > MAX_BODY_BYTES {
        return (
            StatusCode::PAYLOAD_TOO_LARGE,
            Json(json!({
                "jsonrpc": "2.0",
                "id": null,
                "error": {
                    "code": -32600,
                    "message": "Payload too large (max 10MB)"
                }
            })),
        )
            .into_response();
    }

    let payload: Value = match serde_json::from_slice(&bytes) {
        Ok(v) => v,
        Err(e) => {
            return (
                StatusCode::BAD_REQUEST,
                Json(json!({
                    "jsonrpc": "2.0",
                    "id": null,
                    "error": {
                        "code": -32700,
                        "message": format!("Parse error: {e}")
                    }
                })),
            )
                .into_response();
        }
    };

    if let Value::Array(items) = payload {
        let futs = items
            .into_iter()
            .map(|msg| state.server.handle_json_rpc_message(msg));
        let responses: Vec<Value> = join_all(futs).await.into_iter().flatten().collect();
        if responses.is_empty() {
            return StatusCode::NO_CONTENT.into_response();
        }
        return (StatusCode::OK, Json(Value::Array(responses))).into_response();
    }

    match state.server.handle_json_rpc_message(payload).await {
        Some(resp) => (StatusCode::OK, Json(resp)).into_response(),
        None => StatusCode::NO_CONTENT.into_response(),
    }
}

async fn not_found_handler() -> (StatusCode, Json<Value>) {
    (
        StatusCode::NOT_FOUND,
        Json(json!({ "error": "Endpoint not found" })),
    )
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::{AccountInfo, AccountStatus};
    use crate::net::proxy::ProxyManager;
    use crate::net::warp::WarpManager;
    use crate::security::ipc_guard::IpcSecurityFilter;
    use crate::storage::activity_repo::ClockExclusionTracker;
    use crate::storage::locator::DataPaths;

    fn make_test_server(token: Option<&str>) -> Arc<McpServer> {
        let db = Arc::new(SqliteDb::open_in_memory().unwrap());
        config_repo::upsert_account(
            &db,
            &AccountInfo {
                id: "7001".to_string(),
                first_name: "McpTester".to_string(),
                status: AccountStatus::Connected,
                ..Default::default()
            },
        )
        .unwrap();
        let mcp_cfg = McpServerConfig {
            enabled: true,
            port: 39527,
            token: token.map(str::to_string),
            allowed_chat_ids: Some(Vec::new()),
            default_download_dir: None,
            auto_start_with_app: Some(true),
        };
        config_repo::update_config(&db, json!({ "mcp": mcp_cfg })).unwrap();

        let paths = DataPaths::from_data_dir(
            std::env::temp_dir().join(format!("guidegram_mcp_srv_test_{}", std::process::id())),
        );
        let pool = MtprotoPool::new(
            Arc::clone(&db),
            paths,
            Arc::new(ProxyManager::new()),
            Arc::new(WarpManager::new()),
            Arc::new(IpcSecurityFilter::new()),
            Arc::new(ClockExclusionTracker::new()),
        );
        let event_bus = McpEventBus::new();
        McpServer::new(db, pool, event_bus)
    }

    #[tokio::test(flavor = "multi_thread", worker_threads = 2)]
    async fn test_mcp_server_health_jsonrpc_and_sse() {
        let server = make_test_server(None);
        server
            .update_config(json!({ "port": 0, "enabled": true }))
            .await
            .unwrap();
        server.start().await.unwrap();

        let status = server.get_status();
        assert_eq!(status["isRunning"], json!(true));
        assert_eq!(status["activeToolsCount"], json!(27));
        let port = status["port"].as_u64().unwrap();
        assert!(port > 0);

        let client = reqwest::Client::new();

        // /health
        let health: Value = client
            .get(format!("http://127.0.0.1:{port}/health"))
            .send()
            .await
            .unwrap()
            .json()
            .await
            .unwrap();
        assert_eq!(health["status"], json!("ok"));
        assert_eq!(health["accountsCount"], json!(1));

        // initialize
        let init_resp: Value = client
            .post(format!("http://127.0.0.1:{port}/mcp"))
            .json(&json!({
                "jsonrpc": "2.0",
                "id": 1,
                "method": "initialize",
                "params": {}
            }))
            .send()
            .await
            .unwrap()
            .json()
            .await
            .unwrap();
        assert_eq!(init_resp["result"]["protocolVersion"], json!("2024-11-05"));
        assert_eq!(init_resp["result"]["serverInfo"]["name"], json!("guidegram-mcp"));

        // tools/list
        let list_resp: Value = client
            .post(format!("http://127.0.0.1:{port}/"))
            .json(&json!({
                "jsonrpc": "2.0",
                "id": 2,
                "method": "tools/list"
            }))
            .send()
            .await
            .unwrap()
            .json()
            .await
            .unwrap();
        let tools = list_resp["result"]["tools"].as_array().unwrap();
        assert_eq!(tools.len(), 27);

        // notifications/initialized -> 204
        let notif_resp = client
            .post(format!("http://127.0.0.1:{port}/mcp"))
            .json(&json!({
                "jsonrpc": "2.0",
                "method": "notifications/initialized"
            }))
            .send()
            .await
            .unwrap();
        assert_eq!(notif_resp.status(), reqwest::StatusCode::NO_CONTENT);

        // batch JSON-RPC
        let batch_resp: Value = client
            .post(format!("http://127.0.0.1:{port}/mcp"))
            .json(&json!([
                { "jsonrpc": "2.0", "id": 10, "method": "ping" },
                { "jsonrpc": "2.0", "method": "notifications/initialized" },
                { "jsonrpc": "2.0", "id": 11, "method": "tools/call", "params": { "name": "telegram_list_accounts", "arguments": {} } }
            ]))
            .send()
            .await
            .unwrap()
            .json()
            .await
            .unwrap();
        let batch_arr = batch_resp.as_array().unwrap();
        assert_eq!(batch_arr.len(), 2);
        assert_eq!(batch_arr[0]["id"], json!(10));
        assert_eq!(batch_arr[1]["id"], json!(11));
        assert_eq!(batch_arr[1]["result"]["isError"], json!(false));

        // /sse initial endpoint event
        let mut sse_resp = client
            .get(format!("http://127.0.0.1:{port}/sse"))
            .send()
            .await
            .unwrap();
        assert_eq!(sse_resp.status(), reqwest::StatusCode::OK);
        let first_chunk = sse_resp.chunk().await.unwrap().unwrap();
        let sse_text = String::from_utf8_lossy(&first_chunk);
        assert!(sse_text.contains("event: endpoint"));
        assert!(sse_text.contains("data: /mcp"));

        // config snippets
        let snippets = server.get_config_snippets(r"C:\Guidegram\scripts\mcp-bridge.mjs");
        assert_eq!(
            snippets["bridgePath"],
            json!("C:/Guidegram/scripts/mcp-bridge.mjs")
        );
        assert!(snippets["sse"].as_str().unwrap().contains(&format!(":{port}/sse")));

        server.stop().await;
        assert_eq!(server.get_status()["isRunning"], json!(false));
    }

    #[tokio::test(flavor = "multi_thread", worker_threads = 2)]
    async fn test_mcp_server_token_auth_and_cors() {
        let server = make_test_server(Some("secret-token-123"));
        server
            .update_config(json!({ "port": 0, "enabled": true }))
            .await
            .unwrap();
        server.start().await.unwrap();
        let port = server.get_status()["port"].as_u64().unwrap();

        let client = reqwest::Client::new();

        // Missing token -> 401
        let unauth = client
            .get(format!("http://127.0.0.1:{port}/health"))
            .send()
            .await
            .unwrap();
        assert_eq!(unauth.status(), reqwest::StatusCode::UNAUTHORIZED);

        // Bearer token -> 200
        let bearer = client
            .get(format!("http://127.0.0.1:{port}/health"))
            .header("Authorization", "Bearer secret-token-123")
            .send()
            .await
            .unwrap();
        assert_eq!(bearer.status(), reqwest::StatusCode::OK);

        // Query token -> 200
        let query_tok = client
            .get(format!("http://127.0.0.1:{port}/status?token=secret-token-123"))
            .send()
            .await
            .unwrap();
        assert_eq!(query_tok.status(), reqwest::StatusCode::OK);

        // Allowed CORS OPTIONS
        let cors_ok = client
            .request(reqwest::Method::OPTIONS, format!("http://127.0.0.1:{port}/mcp"))
            .header("Origin", "http://localhost:5173")
            .send()
            .await
            .unwrap();
        assert_eq!(cors_ok.status(), reqwest::StatusCode::NO_CONTENT);
        assert_eq!(
            cors_ok.headers().get("access-control-allow-origin").unwrap(),
            "http://localhost:5173"
        );

        // Disallowed CORS OPTIONS -> 403
        let cors_bad = client
            .request(reqwest::Method::OPTIONS, format!("http://127.0.0.1:{port}/mcp"))
            .header("Origin", "https://evil.example.com")
            .send()
            .await
            .unwrap();
        assert_eq!(cors_bad.status(), reqwest::StatusCode::FORBIDDEN);

        server.stop().await;
    }

    #[test]
    fn test_origin_validation() {
        assert!(is_allowed_origin("http://localhost"));
        assert!(is_allowed_origin("http://localhost:5173"));
        assert!(is_allowed_origin("https://127.0.0.1:39527"));
        assert!(is_allowed_origin("vscode-webview://1a2b3c-def"));
        assert!(!is_allowed_origin("https://localhost.evil.com"));
        assert!(!is_allowed_origin("http://127.0.0.1:abc"));
        assert!(!is_allowed_origin("vscode-webview://"));
        assert!(!is_allowed_origin("https://example.com"));
    }
}
