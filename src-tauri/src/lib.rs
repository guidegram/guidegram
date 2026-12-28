pub mod app_state;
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
use security::safe_fs::StorageGuardrails;
use serde_json::Value;
use std::sync::Arc;
use storage::{config_repo, db::SqliteDb, dialogs_repo, kv_repo, locator, migrator};
use tauri::{
    menu::{Menu, MenuItem},
    tray::TrayIconBuilder,
    AppHandle, Emitter, Manager, RunEvent, State, WebviewWindow, WindowEvent,
};

#[tauri::command]
async fn ipc_invoke(
    app: AppHandle,
    window: WebviewWindow,
    runtime: State<'_, Arc<AppRuntime>>,
    channel: String,
    args: Value,
) -> Result<Value, String> {
    ipc::dispatch_ipc(&app, Some(&window), &runtime, &channel, &args).await
}

#[tauri::command]
fn window_minimize(window: WebviewWindow) -> Result<(), String> {
    window.minimize().map_err(|e| e.to_string())
}

#[tauri::command]
fn window_maximize(window: WebviewWindow) -> Result<(), String> {
    if window.is_maximized().unwrap_or(false) {
        window.unmaximize().map_err(|e| e.to_string())
    } else {
        window.maximize().map_err(|e| e.to_string())
    }
}

#[tauri::command]
fn window_close(window: WebviewWindow) -> Result<(), String> {
    window.close().map_err(|e| e.to_string())
}

#[tauri::command]
fn window_is_maximized(window: WebviewWindow) -> Result<bool, String> {
    window.is_maximized().map_err(|e| e.to_string())
}

#[tauri::command]
fn rust_health(runtime: State<'_, Arc<AppRuntime>>) -> Result<RustHealthInfo, String> {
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
fn bootstrap_state(runtime: State<'_, Arc<AppRuntime>>) -> Result<BootstrapPayload, String> {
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
fn rust_kv_get(runtime: State<'_, Arc<AppRuntime>>, key: String) -> Result<Option<String>, String> {
    kv_repo::kv_get(&runtime.db, &key)
}

#[tauri::command]
fn rust_kv_set(
    runtime: State<'_, Arc<AppRuntime>>,
    key: String,
    value_json: String,
) -> Result<(), String> {
    kv_repo::kv_set(&runtime.db, &key, &value_json)
}

#[tauri::command]
fn rust_kv_delete(runtime: State<'_, Arc<AppRuntime>>, key: String) -> Result<bool, String> {
    kv_repo::kv_delete(&runtime.db, &key)
}

#[tauri::command]
fn rust_kv_list(runtime: State<'_, Arc<AppRuntime>>) -> Result<Vec<String>, String> {
    kv_repo::kv_list(&runtime.db)
}

#[tauri::command]
fn rust_normalize_persian(text: String) -> String {
    normalize_persian_impl(&text)
}

fn setup_tray(app: &AppHandle, runtime: Arc<AppRuntime>) -> tauri::Result<()> {
    let show_item = MenuItem::with_id(app, "show", "Show Guidegram", true, None::<&str>)?;
    let quit_item = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&show_item, &quit_item])?;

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

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if let Some(win) = app.get_webview_window("main") {
                let _ = win.unminimize();
                let _ = win.show();
                let _ = win.set_focus();
            }
        }))
        .plugin(tauri_plugin_opener::init())
        .on_menu_event(move |app, event| {
            if let Some(rt) = app.try_state::<Arc<AppRuntime>>() {
                ipc::handle_window_menu_event(app, &rt, event.id().as_ref());
            }
        })
        .register_asynchronous_uri_scheme_protocol("guidegram-media", move |ctx, request, responder| {
            let guardrails = ctx
                .app_handle()
                .try_state::<Arc<AppRuntime>>()
                .and_then(|rt| rt.storage_guardrails.read().ok().map(|g| g.clone()))
                .unwrap_or_else(|| {
                    let app_dir = ctx.app_handle().path().app_data_dir().ok();
                    let data_dir = locator::resolve_data_dir(app_dir.as_deref());
                    StorageGuardrails::from_data_paths(&locator::DataPaths::from_data_dir(data_dir))
                });
            tauri::async_runtime::spawn_blocking(move || {
                let resp = media::protocol::handle_guidegram_media_request(&request, &guardrails);
                responder.respond(resp);
            });
        })
        .register_asynchronous_uri_scheme_protocol("telegram-photo", move |ctx, request, responder| {
            let (paths, guardrails) = ctx
                .app_handle()
                .try_state::<Arc<AppRuntime>>()
                .map(|rt| {
                    let g = rt
                        .storage_guardrails
                        .read()
                        .map(|g| g.clone())
                        .unwrap_or_else(|_| StorageGuardrails::from_data_paths(&rt.paths));
                    (rt.paths.clone(), g)
                })
                .unwrap_or_else(|| {
                    let app_dir = ctx.app_handle().path().app_data_dir().ok();
                    let data_dir = locator::resolve_data_dir(app_dir.as_deref());
                    let p = locator::DataPaths::from_data_dir(data_dir);
                    let g = StorageGuardrails::from_data_paths(&p);
                    (p, g)
                });
            tauri::async_runtime::spawn_blocking(move || {
                let resp =
                    media::protocol::handle_telegram_photo_request(&request, &paths, &guardrails);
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

            let runtime = AppRuntime::new(Arc::clone(&db), paths.clone());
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
        RunEvent::Exit => {
            if let Some(rt) = app_handle.try_state::<Arc<AppRuntime>>() {
                tauri::async_runtime::block_on(rt.shutdown());
            }
        }
        _ => {}
    });
}
