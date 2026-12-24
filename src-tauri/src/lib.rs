mod native_core;
mod sidecar;

use native_core::{
    kv_delete_impl, kv_dir, kv_get_impl, kv_list_impl, kv_set_impl, normalize_persian_impl,
    RustHealthInfo,
};
use serde_json::Value;
use sidecar::SidecarBridge;
use std::sync::Arc;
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
    app: AppHandle,
    bridge: State<'_, Arc<SidecarBridge>>,
) -> Result<RustHealthInfo, String> {
    let entries = kv_dir(&app)
        .and_then(|d| kv_list_impl(&d))
        .map(|v| v.len())
        .unwrap_or(0);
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
fn rust_kv_get(app: AppHandle, key: String) -> Result<Option<String>, String> {
    let dir = kv_dir(&app)?;
    kv_get_impl(&dir, &key)
}

#[tauri::command]
fn rust_kv_set(app: AppHandle, key: String, value_json: String) -> Result<(), String> {
    let dir = kv_dir(&app)?;
    kv_set_impl(&dir, &key, &value_json)
}

#[tauri::command]
fn rust_kv_delete(app: AppHandle, key: String) -> Result<bool, String> {
    let dir = kv_dir(&app)?;
    kv_delete_impl(&dir, &key)
}

#[tauri::command]
fn rust_kv_list(app: AppHandle) -> Result<Vec<String>, String> {
    let dir = kv_dir(&app)?;
    kv_list_impl(&dir)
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
        .setup(|app| {
            let _ = setup_tray(app.handle());
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            ipc_invoke,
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
