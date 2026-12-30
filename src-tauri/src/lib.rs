pub mod app_state;
pub mod cli;
pub mod ipc;
pub mod mcp;
pub mod media;
pub mod models;
pub mod mtproto;
mod native_core;
pub mod net;
pub mod security;
pub mod services;
pub mod storage;

use app_state::AppRuntime;
use models::{AccountStatus, BootstrapPayload};
use native_core::{normalize_persian_impl, RustHealthInfo};
use security::ipc_guard::IpcSecurityFilter;
use security::safe_fs::StorageGuardrails;
use serde_json::{json, Map, Value};
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, OnceLock};
use storage::{config_repo, db::SqliteDb, dialogs_repo, kv_repo, locator, migrator};
use tauri::webview::PageLoadEvent;
use tauri::{
    menu::{Menu, MenuItem},
    tray::TrayIconBuilder,
    AppHandle, Emitter, Manager, RunEvent, State, WebviewWindow, WindowEvent,
};
use url::Url;

static CRASH_DUMPS_DIR: OnceLock<PathBuf> = OnceLock::new();

fn enforce_command_origin(
    window: &WebviewWindow,
    runtime: &Arc<AppRuntime>,
    cmd: &str,
) -> Result<(), String> {
    let caller_url = window.url().ok().map(|u| u.to_string());
    runtime
        .ipc_filter
        .check_caller_origin(window.label(), caller_url.as_deref(), cmd)
}

#[tauri::command]
async fn ipc_invoke(
    app: AppHandle,
    window: WebviewWindow,
    runtime: State<'_, Arc<AppRuntime>>,
    channel: String,
    args: Value,
) -> Result<Value, String> {
    enforce_command_origin(&window, &runtime, &channel)?;
    ipc::dispatch_ipc(&app, Some(&window), &runtime, &channel, &args).await
}

#[tauri::command]
fn window_minimize(
    window: WebviewWindow,
    runtime: State<'_, Arc<AppRuntime>>,
) -> Result<(), String> {
    enforce_command_origin(&window, &runtime, "window_minimize")?;
    window.minimize().map_err(|e| e.to_string())
}

#[tauri::command]
fn window_maximize(
    window: WebviewWindow,
    runtime: State<'_, Arc<AppRuntime>>,
) -> Result<bool, String> {
    enforce_command_origin(&window, &runtime, "window_maximize")?;
    if window.is_maximized().unwrap_or(false) {
        window.unmaximize().map_err(|e| e.to_string())?;
        Ok(false)
    } else {
        window.maximize().map_err(|e| e.to_string())?;
        Ok(true)
    }
}

#[tauri::command]
fn window_close(
    window: WebviewWindow,
    runtime: State<'_, Arc<AppRuntime>>,
) -> Result<(), String> {
    enforce_command_origin(&window, &runtime, "window_close")?;
    window.close().map_err(|e| e.to_string())
}

#[tauri::command]
fn window_is_maximized(
    window: WebviewWindow,
    runtime: State<'_, Arc<AppRuntime>>,
) -> Result<bool, String> {
    enforce_command_origin(&window, &runtime, "window_is_maximized")?;
    window.is_maximized().map_err(|e| e.to_string())
}

#[tauri::command]
fn rust_health(
    window: WebviewWindow,
    runtime: State<'_, Arc<AppRuntime>>,
) -> Result<RustHealthInfo, String> {
    enforce_command_origin(&window, &runtime, "rust_health")?;
    let entries = kv_repo::kv_count(&runtime.db).unwrap_or(0);
    Ok(RustHealthInfo {
        shell: "tauri-v2",
        version: env!("CARGO_PKG_VERSION"),
        platform: std::env::consts::OS,
        arch: std::env::consts::ARCH,
        sidecar_running: false,
        native_mtproto: true,
        sqlite_wal: true,
        kv_entries: entries,
    })
}

#[tauri::command]
fn bootstrap_state(
    window: WebviewWindow,
    runtime: State<'_, Arc<AppRuntime>>,
) -> Result<BootstrapPayload, String> {
    enforce_command_origin(&window, &runtime, "bootstrap_state")?;
    let config = config_repo::get_config(&runtime.db).unwrap_or_default();
    let accounts = if !config.accounts.is_empty() {
        config.accounts.clone()
    } else {
        config_repo::list_accounts(&runtime.db).unwrap_or_default()
    };

    let active_account_id = accounts
        .iter()
        .find(|a| a.status == AccountStatus::Connected)
        .or_else(|| accounts.first())
        .map(|a| a.id.clone());

    let cached_dialogs = match active_account_id.as_deref() {
        Some(acc_id) => {
            dialogs_repo::get_cached_dialogs(&runtime.db, acc_id, Some(200)).unwrap_or_default()
        }
        None => Vec::new(),
    };

    let passcode_status = runtime
        .passcode_guard
        .lock()
        .map(|g| g.get_status())
        .unwrap_or_default();

    Ok(BootstrapPayload {
        accounts,
        config,
        active_account_id,
        cached_dialogs,
        passcode_status,
    })
}

#[tauri::command]
fn rust_kv_get(
    window: WebviewWindow,
    runtime: State<'_, Arc<AppRuntime>>,
    key: String,
) -> Result<Option<String>, String> {
    enforce_command_origin(&window, &runtime, "rust_kv_get")?;
    kv_repo::kv_get(&runtime.db, &key)
}

#[tauri::command]
fn rust_kv_set(
    window: WebviewWindow,
    runtime: State<'_, Arc<AppRuntime>>,
    key: String,
    value_json: String,
) -> Result<(), String> {
    enforce_command_origin(&window, &runtime, "rust_kv_set")?;
    kv_repo::kv_set(&runtime.db, &key, &value_json)
}

#[tauri::command]
fn rust_kv_delete(
    window: WebviewWindow,
    runtime: State<'_, Arc<AppRuntime>>,
    key: String,
) -> Result<bool, String> {
    enforce_command_origin(&window, &runtime, "rust_kv_delete")?;
    kv_repo::kv_delete(&runtime.db, &key)
}

#[tauri::command]
fn rust_kv_list(
    window: WebviewWindow,
    runtime: State<'_, Arc<AppRuntime>>,
) -> Result<Vec<String>, String> {
    enforce_command_origin(&window, &runtime, "rust_kv_list")?;
    kv_repo::kv_list(&runtime.db)
}

#[tauri::command]
fn rust_normalize_persian(
    window: WebviewWindow,
    runtime: State<'_, Arc<AppRuntime>>,
    text: String,
) -> Result<String, String> {
    enforce_command_origin(&window, &runtime, "rust_normalize_persian")?;
    Ok(normalize_persian_impl(&text))
}

fn setup_tray(app: &AppHandle, runtime: Arc<AppRuntime>) -> tauri::Result<()> {
    let show_item = MenuItem::with_id(app, "show", "Show Guidegram", true, None::<&str>)?;
    let check_updates_item =
        MenuItem::with_id(app, "check_updates", "Check for Updates...", true, None::<&str>)?;
    let quit_item = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&show_item, &check_updates_item, &quit_item])?;

    let mut builder = TrayIconBuilder::new()
        .menu(&menu)
        .tooltip("Guidegram (Tauri v2 Native Rust)")
        .on_menu_event(move |app, event| match event.id.as_ref() {
            "show" => {
                if let Some(win) = app.get_webview_window("main") {
                    let _ = win.unminimize();
                    let _ = win.show();
                    let _ = win.set_focus();
                }
            }
            "check_updates" => {
                if let Some(win) = app.get_webview_window("main") {
                    let _ = win.unminimize();
                    let _ = win.show();
                    let _ = win.set_focus();
                }
                let app_upd = app.clone();
                let rt_upd = Arc::clone(&runtime);
                tauri::async_runtime::spawn(async move {
                    let active_proxy = config_repo::get_config(&rt_upd.db)
                        .ok()
                        .and_then(|c| c.proxies.into_iter().find(|p| p.enabled));
                    if let Some(info) = rt_upd
                        .updater
                        .check_for_updates(active_proxy.as_ref(), Some(&rt_upd.proxy_manager))
                        .await
                    {
                        if info.has_update {
                            let _ = app_upd.emit("app:update-available", &info);
                        }
                    }
                });
            }
            "quit" => {
                ipc::window::perform_app_quit(app, &runtime);
            }
            other => {
                ipc::handle_window_menu_event(app, &runtime, other);
            }
        });

    if let Some(icon) = app.default_window_icon() {
        builder = builder.icon(icon.clone());
    }

    let _tray = builder.build(app)?;
    Ok(())
}

pub fn extract_deep_link_from_argv(args: &[String]) -> Option<String> {
    for arg in args {
        let trimmed = arg.trim();
        if trimmed.is_empty()
            || trimmed.starts_with('-')
            || (trimmed.starts_with('/') && !trimmed.contains("://"))
        {
            continue;
        }
        let lower = trimmed.to_ascii_lowercase();
        if lower.starts_with("tg://") || lower.starts_with("guidegram://") {
            return Some(trimmed.to_string());
        }
    }
    None
}

pub fn parse_deep_link(raw: &str) -> Option<Value> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return None;
    }

    if trimmed.contains('\0')
        || trimmed.contains('\n')
        || trimmed.contains('\r')
        || trimmed.contains('"')
        || trimmed.contains('`')
        || trimmed.contains("--")
        || trimmed.contains(';')
        || trimmed.contains('|')
        || trimmed.contains("&&")
    {
        return None;
    }

    let parsed = Url::parse(trimmed).ok()?;
    let scheme = parsed.scheme().to_ascii_lowercase();
    if scheme != "tg" && scheme != "guidegram" {
        return None;
    }

    let raw_action = parsed
        .host_str()
        .filter(|h| !h.is_empty())
        .map(str::to_string)
        .unwrap_or_else(|| parsed.path().trim_start_matches('/').to_string())
        .to_ascii_lowercase();

    let action = match raw_action.as_str() {
        "msg_url" => "msg",
        "socks" => "proxy",
        other => other,
    };

    if !matches!(
        action,
        "resolve" | "join" | "msg" | "share" | "settings" | "login" | "proxy"
    ) {
        return None;
    }

    let mut params = Map::new();
    for (k, v) in parsed.query_pairs() {
        if !k.starts_with('-') && !v.contains('\0') {
            params.insert(k.into_owned(), Value::String(v.into_owned()));
        }
    }

    Some(json!({
        "rawUrl": trimmed,
        "scheme": scheme,
        "action": action,
        "params": params,
    }))
}

pub fn sanitize_env_and_inspect_integrity() -> Value {
    let restricted_flags = [
        "--inspect",
        "--inspect-brk",
        "--inspect-port",
        "--remote-debugging-port",
        "--allow-http-screen-capture",
        "--remote-allow-origins",
    ];
    let hostile_env_vars = [
        "NODE_OPTIONS",
        "ELECTRON_RUN_AS_NODE",
        "NODE_DEBUG",
        "LD_PRELOAD",
        "DYLD_INSERT_LIBRARIES",
        "WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS",
    ];

    let mut reasons = Vec::new();
    let mut inspected_flags = Vec::new();
    let mut detected_env_threats = Vec::new();
    let is_release = !cfg!(debug_assertions);

    for arg in std::env::args() {
        let lower = arg.to_ascii_lowercase();
        for flag in restricted_flags {
            if lower.starts_with(flag) {
                inspected_flags.push(arg.clone());
                if is_release {
                    reasons.push(format!("Forbidden debugging flag detected in release: {arg}"));
                }
            }
        }
    }

    for env_key in hostile_env_vars {
        if let Ok(val) = std::env::var(env_key) {
            if !val.is_empty() {
                detected_env_threats.push(format!("{env_key}={val}"));
                if is_release {
                    reasons.push(format!("Malicious runtime environment variable detected: {env_key}"));
                }
                std::env::remove_var(env_key);
            }
        }
    }

    json!({
        "isTampered": !reasons.is_empty(),
        "reasons": reasons,
        "inspectedFlags": inspected_flags,
        "detectedEnvThreats": detected_env_threats,
        "timestamp": chrono::Utc::now().timestamp_millis(),
    })
}

fn install_panic_crash_hook() {
    let prev = std::panic::take_hook();
    std::panic::set_hook(Box::new(move |info| {
        let crash_dir = CRASH_DUMPS_DIR
            .get()
            .cloned()
            .unwrap_or_else(|| locator::resolve_data_dir(None).join("crash_dumps"));
        let _ = write_redacted_crash_dump(&crash_dir, info);
        prev(info);
    }));
}

fn write_redacted_crash_dump(
    crash_dir: &std::path::Path,
    info: &std::panic::PanicHookInfo<'_>,
) -> Result<PathBuf, String> {
    std::fs::create_dir_all(crash_dir).map_err(|e| e.to_string())?;
    let now_ms = chrono::Utc::now().timestamp_millis();
    let crash_id = format!("crash_{now_ms}_{}", std::process::id());
    let file_path = crash_dir.join(format!("{crash_id}.json"));

    let payload_msg = if let Some(s) = info.payload().downcast_ref::<&str>() {
        (*s).to_string()
    } else if let Some(s) = info.payload().downcast_ref::<String>() {
        s.clone()
    } else {
        "Rust panic".to_string()
    };
    let location = info
        .location()
        .map(|l| format!("{}:{}:{}", l.file(), l.line(), l.column()))
        .unwrap_or_else(|| "unknown".to_string());

    let raw_report = json!({
        "id": crash_id,
        "timestamp": now_ms,
        "processType": "main",
        "reason": "rust_panic",
        "error": {
            "name": "Panic",
            "message": payload_msg,
            "stack": location,
        },
        "system": {
            "platform": std::env::consts::OS,
            "arch": std::env::consts::ARCH,
            "version": env!("CARGO_PKG_VERSION"),
        }
    });
    let redacted = IpcSecurityFilter::new().redact_value(&raw_report, false);
    let serialized = serde_json::to_string_pretty(&redacted).map_err(|e| e.to_string())?;
    std::fs::write(&file_path, serialized.as_bytes()).map_err(|e| e.to_string())?;
    rotate_crash_dumps(crash_dir, 20);
    Ok(file_path)
}

fn rotate_crash_dumps(crash_dir: &std::path::Path, max_files: usize) {
    let Ok(entries) = std::fs::read_dir(crash_dir) else {
        return;
    };
    let mut files: Vec<(std::time::SystemTime, PathBuf)> = entries
        .flatten()
        .filter_map(|e| {
            let p = e.path();
            if p.is_file() {
                let mtime = e
                    .metadata()
                    .and_then(|m| m.modified())
                    .unwrap_or(std::time::UNIX_EPOCH);
                Some((mtime, p))
            } else {
                None
            }
        })
        .collect();
    if files.len() <= max_files {
        return;
    }
    files.sort_by_key(|(t, _)| *t);
    let to_remove = files.len() - max_files;
    for (_, p) in files.into_iter().take(to_remove) {
        let _ = std::fs::remove_file(p);
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let raw_args: Vec<String> = std::env::args().collect();
    let cli_options = match cli::parse_cli_args(&raw_args) {
        Ok(cli::CliParseOutcome::PrintHelp(text)) => {
            println!("{text}");
            return;
        }
        Ok(cli::CliParseOutcome::PrintVersion(text)) => {
            println!("{text}");
            return;
        }
        Ok(cli::CliParseOutcome::RunApp(opts)) => opts,
        Err(err) => {
            eprintln!("[Guidegram CLI] {err}");
            std::process::exit(2);
        }
    };

    let integrity_report = sanitize_env_and_inspect_integrity();
    install_panic_crash_hook();

    let builder = tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, args, _cwd| {
            if let Some(raw_dl) = extract_deep_link_from_argv(&args) {
                if let Some(parsed_dl) = parse_deep_link(&raw_dl) {
                    if app.get_webview_window("main").is_some() {
                        let _ = app.emit("protocol:deep-link", &parsed_dl);
                    } else if let Some(rt) = app.try_state::<Arc<AppRuntime>>() {
                        rt.set_pending_deep_link(Some(parsed_dl));
                    }
                }
            }
            if let Some(win) = app.get_webview_window("main") {
                let _ = win.unminimize();
                let _ = win.show();
                let _ = win.set_focus();
            }
        }))
        .plugin(tauri_plugin_opener::init())
        .on_page_load(|window, payload| {
            if window.label() == "main" && matches!(payload.event(), PageLoadEvent::Finished) {
                if let Some(rt) = window.app_handle().try_state::<Arc<AppRuntime>>() {
                    if let Some(dl) = rt.take_pending_deep_link() {
                        let _ = window.app_handle().emit("protocol:deep-link", &dl);
                    }
                }
            }
        })
        .on_menu_event(move |app, event| {
            if let Some(rt) = app.try_state::<Arc<AppRuntime>>() {
                ipc::handle_window_menu_event(app, &rt, event.id().as_ref());
            }
        })
        .register_asynchronous_uri_scheme_protocol("guidegram-media", move |ctx, request, responder| {
            let (guardrails, pool) = ctx
                .app_handle()
                .try_state::<Arc<AppRuntime>>()
                .map(|rt| {
                    let g = rt
                        .storage_guardrails
                        .read()
                        .map(|g| g.clone())
                        .unwrap_or_else(|_| StorageGuardrails::from_data_paths(&rt.paths));
                    (g, Some(Arc::clone(&rt.mtproto_pool)))
                })
                .unwrap_or_else(|| {
                    let app_dir = ctx.app_handle().path().app_data_dir().ok();
                    let data_dir = locator::resolve_data_dir(app_dir.as_deref());
                    (
                        StorageGuardrails::from_data_paths(&locator::DataPaths::from_data_dir(
                            data_dir,
                        )),
                        None,
                    )
                });
            let url_str = request.uri().to_string();
            if mtproto::media_stream::parse_stream_url(&url_str).is_some() {
                tauri::async_runtime::spawn(async move {
                    let resp = media::protocol::handle_guidegram_stream_request(
                        &request,
                        &guardrails,
                        pool.as_ref(),
                    )
                    .await;
                    responder.respond(resp);
                });
            } else {
                tauri::async_runtime::spawn_blocking(move || {
                    let resp =
                        media::protocol::handle_guidegram_media_request(&request, &guardrails);
                    responder.respond(resp);
                });
            }
        })
        .register_asynchronous_uri_scheme_protocol("telegram-photo", move |ctx, request, responder| {
            let (paths, guardrails, pool) = ctx
                .app_handle()
                .try_state::<Arc<AppRuntime>>()
                .map(|rt| {
                    let g = rt
                        .storage_guardrails
                        .read()
                        .map(|g| g.clone())
                        .unwrap_or_else(|_| StorageGuardrails::from_data_paths(&rt.paths));
                    (rt.paths.clone(), g, Some(Arc::clone(&rt.mtproto_pool)))
                })
                .unwrap_or_else(|| {
                    let app_dir = ctx.app_handle().path().app_data_dir().ok();
                    let data_dir = locator::resolve_data_dir(app_dir.as_deref());
                    let p = locator::DataPaths::from_data_dir(data_dir);
                    let g = StorageGuardrails::from_data_paths(&p);
                    (p, g, None)
                });
            tauri::async_runtime::spawn_blocking(move || {
                let resp = media::protocol::handle_telegram_photo_request_with_runtime(
                    &request,
                    &paths,
                    &guardrails,
                    pool.as_ref(),
                );
                responder.respond(resp);
            });
        })
        .setup(move |app| {
            let app_data_dir = app.path().app_data_dir().ok();
            let data_dir = locator::resolve_data_dir(app_data_dir.as_deref());
            let paths = locator::DataPaths::from_data_dir(data_dir);
            if let Err(e) = paths.ensure_dirs() {
                eprintln!("[Guidegram Tauri] Failed ensuring data directories: {e}");
            }
            let _ = CRASH_DUMPS_DIR.set(paths.data_dir.join("crash_dumps"));

            if storage::backup::restore_database_if_missing(&paths.db_path, &paths.safe_backup_dir) {
                eprintln!(
                    "[Guidegram Tauri] Restored missing database from Data Shield backup at {}",
                    paths.safe_backup_dir.display()
                );
            }

            let mut db_open_error: Option<String> = None;
            let db = match SqliteDb::open(&paths.db_path) {
                Ok(opened) => Arc::new(opened),
                Err(e) => {
                    let err_msg = format!(
                        "CRITICAL: Failed to open persistent SQLite database at {}: {e}",
                        paths.db_path.display()
                    );
                    eprintln!("[Guidegram Tauri] {err_msg}");
                    db_open_error = Some(err_msg);
                    Arc::new(SqliteDb::open_in_memory().expect("in-memory SQLite DB"))
                }
            };

            if db_open_error.is_none() {
                if let Err(e) = migrator::migrate_fast_sync(&db, &paths) {
                    eprintln!("[Guidegram Tauri] Fast sync migration warning: {e}");
                }
            }

            if cli_options.has_mutations() {
                if let Err(e) = cli::apply_cli_options_to_db(&db, &cli_options) {
                    eprintln!("[Guidegram CLI] Failed applying CLI options: {e}");
                }
            }

            let runtime = AppRuntime::new(Arc::clone(&db), paths.clone());
            runtime.set_integrity_report(integrity_report.clone());

            let startup_args: Vec<String> = std::env::args().collect();
            if let Some(raw_dl) = extract_deep_link_from_argv(&startup_args) {
                if let Some(parsed_dl) = parse_deep_link(&raw_dl) {
                    runtime.set_pending_deep_link(Some(parsed_dl.clone()));
                    let app_dl = app.handle().clone();
                    let rt_dl = Arc::clone(&runtime);
                    tauri::async_runtime::spawn(async move {
                        tokio::time::sleep(std::time::Duration::from_millis(1200)).await;
                        if let Some(dl) = rt_dl.take_pending_deep_link() {
                            let _ = app_dl.emit("protocol:deep-link", &dl);
                        }
                    });
                }
            }

            app.manage(Arc::clone(&runtime));

            if let Some(err_msg) = db_open_error {
                runtime.push_log(&err_msg);
                let payload = serde_json::json!({
                    "error": err_msg,
                    "dbPath": paths.db_path.to_string_lossy(),
                    "inMemoryFallback": true,
                });
                let _ = app.emit("app:storage-error", &payload);
                let app_err = app.handle().clone();
                tauri::async_runtime::spawn(async move {
                    tokio::time::sleep(std::time::Duration::from_millis(1500)).await;
                    let _ = app_err.emit("app:storage-error", &payload);
                });
            } else {
                let db_bg = Arc::clone(&runtime.db);
                let paths_bg = runtime.paths.clone();
                tauri::async_runtime::spawn(async move {
                    if let Err(e) = migrator::migrate_background_async(db_bg, paths_bg).await {
                        eprintln!("[Guidegram Tauri] Background migration warning: {e}");
                    }
                });
            }

            runtime.start_background_services(app.handle().clone());
            let _ = setup_tray(app.handle(), Arc::clone(&runtime));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            ipc_invoke,
            bootstrap_state,
            window_minimize,
            window_maximize,
            window_close,
            window_is_maximized,
            rust_health,
            rust_kv_get,
            rust_kv_set,
            rust_kv_delete,
            rust_kv_list,
            rust_normalize_persian,
        ]);

    let app = match builder.build(tauri::generate_context!()) {
        Ok(a) => a,
        Err(e) => {
            eprintln!("[Guidegram Tauri] Failed to build app: {e}");
            return;
        }
    };

    let main_trimmed = Arc::new(AtomicBool::new(false));
    app.run(move |app_handle, event| match event {
        RunEvent::WindowEvent {
            label,
            event: WindowEvent::CloseRequested { api, .. },
            ..
        } => {
            if let (Some(win), Some(rt)) = (
                app_handle.get_webview_window(&label),
                app_handle.try_state::<Arc<AppRuntime>>(),
            ) {
                ipc::handle_close_requested(app_handle, &win, &api, &rt);
            }
        }
        RunEvent::WindowEvent {
            label,
            event: WindowEvent::Resized(_) | WindowEvent::Focused(_),
            ..
        } if label == "main" => {
            if let Some(win) = app_handle.get_webview_window("main") {
                let minimized = win.is_minimized().unwrap_or(false);
                let visible = win.is_visible().unwrap_or(true);
                if minimized || !visible {
                    if !main_trimmed.swap(true, Ordering::Relaxed) {
                        let _ = app_handle
                            .emit("system:memory-trim", json!({ "reason": "window-minimize" }));
                    }
                } else {
                    main_trimmed.store(false, Ordering::Relaxed);
                }
            }
        }
        RunEvent::Exit => {
            if let Some(rt) = app_handle.try_state::<Arc<AppRuntime>>() {
                tauri::async_runtime::block_on(rt.shutdown());
            }
        }
        _ => {}
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_deep_link_extraction_and_validation() {
        let argv = vec![
            "guidegram.exe".to_string(),
            "--some-flag".to_string(),
            "tg://proxy?server=1.2.3.4&port=443&secret=ee123".to_string(),
        ];
        let raw = extract_deep_link_from_argv(&argv).expect("extract tg link");
        let parsed = parse_deep_link(&raw).expect("parse tg link");
        assert_eq!(parsed["scheme"], "tg");
        assert_eq!(parsed["action"], "proxy");
        assert_eq!(parsed["params"]["server"], "1.2.3.4");

        // Alias normalization
        let msg = parse_deep_link("tg://msg_url?url=https://t.me/test").unwrap();
        assert_eq!(msg["action"], "msg");

        // Reject injection vectors
        assert!(parse_deep_link("tg://resolve?domain=foo;rm").is_none());
        assert!(parse_deep_link("tg://resolve?domain=foo--inspect").is_none());
        assert!(parse_deep_link("http://evil.com/resolve?domain=foo").is_none());
        assert!(parse_deep_link("tg://unknown_action?foo=bar").is_none());
    }
}
