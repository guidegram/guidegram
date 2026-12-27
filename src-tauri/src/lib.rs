pub mod models;
mod native_core;
mod sidecar;
pub mod storage;

use models::{AccountStatus, BootstrapPayload, PasscodeStatus};
use native_core::{normalize_persian_impl, RustHealthInfo};
use serde_json::Value;
use sidecar::SidecarBridge;
use std::sync::Arc;
use storage::{
    config_repo, db::SqliteDb, dialogs_repo, kv_repo, locator, migrator,
};
use tauri::{
    menu::{Menu, MenuItem},
    tray::TrayIconBuilder,
    AppHandle, Manager, RunEvent, State, WebviewWindow,
};

#[tauri::command]
async fn ipc_invoke(
    app: AppHandle,
    bridge: State<'_, Arc<SidecarBridge>>,
    channel: String,
    args: Value,
) -> Result<Value, String> {
    match channel.as_str() {
        "window:minimize" => {
            if let Some(win) = app.get_webview_window("main") {
                win.minimize().map_err(|e| e.to_string())?;
            }
            return Ok(Value::Bool(true));
        }
        "window:maximize" => {
            if let Some(win) = app.get_webview_window("main") {
                if win.is_maximized().unwrap_or(false) {
                    win.unmaximize().map_err(|e| e.to_string())?;
                } else {
                    win.maximize().map_err(|e| e.to_string())?;
                }
            }
            return Ok(Value::Bool(true));
        }
        "window:is-maximized" => {
            let maximized = app
                .get_webview_window("main")
                .and_then(|w| w.is_maximized().ok())
                .unwrap_or(false);
            return Ok(Value::Bool(maximized));
        }
        "window:close" => {
            if let Some(win) = app.get_webview_window("main") {
                win.close().map_err(|e| e.to_string())?;
            }
            return Ok(Value::Bool(true));
        }
        "window:focus" => {
            if let Some(win) = app.get_webview_window("main") {
                let _ = win.show();
                let _ = win.set_focus();
            }
            return Ok(Value::Bool(true));
        }
        "window:request-close" => {
            return Ok(serde_json::json!({ "action": "quit" }));
        }
        "app:get-version" => {
            return Ok(Value::String(env!("CARGO_PKG_VERSION").to_string()));
        }
        _ => {}
    }

    bridge.invoke(&app, channel, args).await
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
fn rust_health(
    db: State<'_, Arc<SqliteDb>>,
    bridge: State<'_, Arc<SidecarBridge>>,
) -> Result<RustHealthInfo, String> {
    let entries = kv_repo::kv_count(&db).unwrap_or(0);
    Ok(RustHealthInfo {
        shell: "tauri-v2",
        version: env!("CARGO_PKG_VERSION"),
        platform: std::env::consts::OS,
        arch: std::env::consts::ARCH,
        sidecar_running: bridge.is_running(),
        kv_entries: entries,
    })
}

#[tauri::command]
fn bootstrap_state(db: State<'_, Arc<SqliteDb>>) -> Result<BootstrapPayload, String> {
    let config = config_repo::get_config(&db).unwrap_or_default();
    let accounts = if !config.accounts.is_empty() {
        config.accounts.clone()
    } else {
        config_repo::list_accounts(&db).unwrap_or_default()
    };

    let active_account_id = accounts
        .iter()
        .find(|a| a.status == AccountStatus::Connected)
        .or_else(|| accounts.first())
        .map(|a| a.id.clone());

    let cached_dialogs = match active_account_id.as_deref() {
        Some(acc_id) => dialogs_repo::get_cached_dialogs(&db, acc_id, Some(200)).unwrap_or_default(),
        None => Vec::new(),
    };

    Ok(BootstrapPayload {
        accounts,
        config,
        active_account_id,
        cached_dialogs,
        passcode_status: PasscodeStatus::default(),
    })
}

#[tauri::command]
fn rust_kv_get(db: State<'_, Arc<SqliteDb>>, key: String) -> Result<Option<String>, String> {
    kv_repo::kv_get(&db, &key)
}

#[tauri::command]
fn rust_kv_set(
    db: State<'_, Arc<SqliteDb>>,
    key: String,
    value_json: String,
) -> Result<(), String> {
    kv_repo::kv_set(&db, &key, &value_json)
}

#[tauri::command]
fn rust_kv_delete(db: State<'_, Arc<SqliteDb>>, key: String) -> Result<bool, String> {
    kv_repo::kv_delete(&db, &key)
}

#[tauri::command]
fn rust_kv_list(db: State<'_, Arc<SqliteDb>>) -> Result<Vec<String>, String> {
    kv_repo::kv_list(&db)
}

#[tauri::command]
fn rust_normalize_persian(text: String) -> String {
    normalize_persian_impl(&text)
}

fn setup_tray(app: &AppHandle) -> tauri::Result<()> {
    let show_item = MenuItem::with_id(app, "show", "Show Guidegram", true, None::<&str>)?;
    let quit_item = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&show_item, &quit_item])?;

    let mut builder = TrayIconBuilder::new()
        .menu(&menu)
        .tooltip("Guidegram (Tauri v2 + Rust)")
        .on_menu_event(|app, event| match event.id.as_ref() {
            "show" => {
                if let Some(win) = app.get_webview_window("main") {
                    let _ = win.show();
                    let _ = win.set_focus();
                }
            }
            "quit" => {
                app.exit(0);
            }
            _ => {}
        });

    if let Some(icon) = app.default_window_icon() {
        builder = builder.icon(icon.clone());
    }

    let _tray = builder.build(app)?;
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let bridge = Arc::new(SidecarBridge::new());
    let bridge_for_setup = Arc::clone(&bridge);
    let bridge_for_exit = Arc::clone(&bridge);

    let builder = tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if let Some(win) = app.get_webview_window("main") {
                let _ = win.show();
                let _ = win.set_focus();
            }
        }))
        .plugin(tauri_plugin_opener::init())
        .manage(bridge)
        .setup(move |app| {
            let app_data_dir = app.path().app_data_dir().ok();
            let data_dir = locator::resolve_data_dir(app_data_dir.as_deref());
            let paths = locator::DataPaths::from_data_dir(data_dir);
            let _ = paths.ensure_dirs();

            let db = match SqliteDb::open(&paths.db_path) {
                Ok(opened) => Arc::new(opened),
                Err(e) => {
                    eprintln!("[Guidegram Tauri] Failed to open SQLite DB ({e}); falling back to in-memory");
                    Arc::new(SqliteDb::open_in_memory().expect("in-memory SQLite DB"))
                }
            };

            if let Err(e) = migrator::migrate_fast_sync(&db, &paths) {
                eprintln!("[Guidegram Tauri] Fast sync migration warning: {e}");
            }
            app.manage(Arc::clone(&db));

            // Background migration of legacy JSON caches (non-blocking)
            let db_bg = Arc::clone(&db);
            let paths_bg = paths.clone();
            tauri::async_runtime::spawn(async move {
                if let Err(e) = migrator::migrate_background_async(db_bg, paths_bg).await {
                    eprintln!("[Guidegram Tauri] Background migration warning: {e}");
                }
            });

            // Pre-warm sidecar concurrently so first Telegram IPC doesn't stall
            let app_handle_warm = app.handle().clone();
            let bridge_warm = Arc::clone(&bridge_for_setup);
            tauri::async_runtime::spawn(async move {
                if let Err(e) = bridge_warm.ensure_started(&app_handle_warm).await {
                    eprintln!("[Guidegram Tauri] Sidecar pre-warm warning: {e}");
                }
            });

            let _ = setup_tray(app.handle());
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

    app.run(move |_app_handle, event| {
        if let RunEvent::Exit = event {
            tauri::async_runtime::block_on(bridge_for_exit.shutdown());
        }
    });
}
