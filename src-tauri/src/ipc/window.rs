use crate::app_state::AppRuntime;
use crate::ipc::args::{arg_bool, arg_opt_nonempty_str, arg_opt_str, arg_str, arg_typed, arg_val};
use crate::mtproto::messaging::SendMessageOptions;
use crate::services::notifications::NotificationItem;
use crate::storage::config_repo;
use serde_json::{json, Value};
use std::path::PathBuf;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::Arc;
use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
use tauri::{
    AppHandle, CloseRequestApi, Emitter, Manager, PhysicalPosition, PhysicalSize, Position, Size,
    UserAttentionType, WebviewUrl, WebviewWindow, WebviewWindowBuilder,
};

static MINIAPP_COUNTER: AtomicU64 = AtomicU64::new(1);

fn target_window<'a>(app: &'a AppHandle, caller: Option<&'a WebviewWindow>) -> Option<WebviewWindow> {
    caller.cloned().or_else(|| app.get_webview_window("main"))
}

pub fn perform_app_quit(app: &AppHandle, runtime: &Arc<AppRuntime>) {
    runtime.is_quitting.store(true, Ordering::SeqCst);
    for (label, win) in app.webview_windows() {
        if label == "notifications"
            || label == "news"
            || label.starts_with("account-")
            || label.starts_with("miniapp-")
        {
            let _ = win.close();
        }
    }
    app.exit(0);
}

pub fn handle_close_requested(
    app: &AppHandle,
    window: &WebviewWindow,
    api: &CloseRequestApi,
    runtime: &Arc<AppRuntime>,
) {
    if window.label() != "main" {
        return;
    }
    if runtime.is_quitting.load(Ordering::SeqCst) {
        return;
    }

    let action = config_repo::get_config(&runtime.db)
        .map(|c| c.close_action)
        .unwrap_or_else(|_| "ask".to_string());

    match action.as_str() {
        "minimize" => {
            api.prevent_close();
            let _ = window.minimize();
        }
        "quit" => {
            perform_app_quit(app, runtime);
        }
        _ => {
            api.prevent_close();
            let _ = window.show();
            let _ = window.set_focus();
            let _ = window.emit("app:request-close-confirm", Value::Null);
        }
    }
}

pub fn handle_window_menu_event(app: &AppHandle, runtime: &Arc<AppRuntime>, id: &str) {
    match id {
        "titlebar:maximize" => {
            if let Some(win) = app.get_webview_window("main") {
                if win.is_maximized().unwrap_or(false) {
                    let _ = win.unmaximize();
                } else {
                    let _ = win.maximize();
                }
            }
        }
        "titlebar:minimize" => {
            if let Some(win) = app.get_webview_window("main") {
                let _ = win.minimize();
            }
        }
        "titlebar:close" => {
            if let Some(win) = app.get_webview_window("main") {
                let _ = win.close();
            }
        }
        "titlebar:quit" => {
            perform_app_quit(app, runtime);
        }
        _ => {}
    }
}

pub async fn handle_window_ipc(
    app: &AppHandle,
    caller_win: Option<&WebviewWindow>,
    runtime: &Arc<AppRuntime>,
    channel: &str,
    args: &Value,
) -> Result<Value, String> {
    match channel {
        "window:minimize" => {
            if let Some(win) = target_window(app, caller_win) {
                win.minimize().map_err(|e| e.to_string())?;
            }
            Ok(Value::Bool(true))
        }

        "window:maximize" => {
            if let Some(win) = target_window(app, caller_win) {
                if win.is_maximized().unwrap_or(false) {
                    win.unmaximize().map_err(|e| e.to_string())?;
                    return Ok(Value::Bool(false));
                }
                win.maximize().map_err(|e| e.to_string())?;
                return Ok(Value::Bool(true));
            }
            Ok(Value::Bool(false))
        }

        "window:is-maximized" => {
            let maximized = target_window(app, caller_win)
                .and_then(|w| w.is_maximized().ok())
                .unwrap_or(false);
            Ok(Value::Bool(maximized))
        }

        "window:focus" => {
            if let Some(win) = app.get_webview_window("main") {
                let _ = win.unminimize();
                let _ = win.show();
                let _ = win.set_focus();
                let _ = win.request_user_attention(None);
            }
            Ok(Value::Bool(true))
        }

        "window:flash" => {
            let flag = arg_bool(args, &["flag"], 0).unwrap_or(true);
            if let Some(win) = app.get_webview_window("main") {
                let req = if flag {
                    Some(UserAttentionType::Informational)
                } else {
                    None
                };
                let _ = win.request_user_attention(req);
            }
            Ok(Value::Bool(true))
        }

        "window:close" => {
            let win = target_window(app, caller_win);
            if let Some(ref w) = win {
                if w.label() != "main" {
                    w.close().map_err(|e| e.to_string())?;
                    return Ok(Value::Bool(true));
                }
            }
            let close_action = config_repo::get_config(&runtime.db)
                .map(|c| c.close_action)
                .unwrap_or_else(|_| "ask".to_string());

            if let Some(main_win) = app.get_webview_window("main") {
                match close_action.as_str() {
                    "minimize" => {
                        let _ = main_win.minimize();
                    }
                    "quit" => {
                        perform_app_quit(app, runtime);
                    }
                    _ => {
                        let _ = main_win.emit("app:request-close-confirm", Value::Null);
                    }
                }
            }
            Ok(Value::Bool(true))
        }

        "window:request-close" => {
            if let Some(w) = target_window(app, caller_win) {
                if w.label() != "main" {
                    let _ = w.close();
                    return Ok(json!({ "action": "quit" }));
                }
            }
            let close_action = config_repo::get_config(&runtime.db)
                .map(|c| c.close_action)
                .unwrap_or_else(|_| "ask".to_string());

            match close_action.as_str() {
                "minimize" => {
                    if let Some(main_win) = app.get_webview_window("main") {
                        let _ = main_win.minimize();
                    }
                    Ok(json!({ "action": "minimize" }))
                }
                "quit" => {
                    perform_app_quit(app, runtime);
                    Ok(json!({ "action": "quit" }))
                }
                _ => Ok(json!({ "action": "ask" })),
            }
        }

        "window:confirm-close" => {
            if let Some(w) = target_window(app, caller_win) {
                if w.label() != "main" {
                    let _ = w.close();
                    return Ok(Value::Null);
                }
            }
            let action = arg_opt_nonempty_str(args, &["action"], 0)
                .unwrap_or_else(|| "quit".to_string());
            let remember = arg_bool(args, &["remember"], 1).unwrap_or(false);

            if remember {
                let _ = config_repo::update_config(
                    &runtime.db,
                    json!({
                        "closeAction": action,
                        "rememberCloseAction": true,
                    }),
                );
            }

            if action == "minimize" {
                if let Some(main_win) = app.get_webview_window("main") {
                    let _ = main_win.minimize();
                }
            } else {
                perform_app_quit(app, runtime);
            }
            Ok(Value::Null)
        }

        "window:show-titlebar-menu" => {
            let Some(win) = target_window(app, caller_win) else {
                return Ok(Value::Null);
            };
            let is_max = win.is_maximized().unwrap_or(false);
            let max_label = if is_max { "Restore" } else { "Maximize" };
            let item_max = MenuItem::with_id(app, "titlebar:maximize", max_label, true, None::<&str>)
                .map_err(|e| e.to_string())?;
            let item_min = MenuItem::with_id(app, "titlebar:minimize", "Minimize", true, None::<&str>)
                .map_err(|e| e.to_string())?;
            let sep1 = PredefinedMenuItem::separator(app).map_err(|e| e.to_string())?;
            let item_close =
                MenuItem::with_id(app, "titlebar:close", "Close (Alt+F4)", true, None::<&str>)
                    .map_err(|e| e.to_string())?;
            let sep2 = PredefinedMenuItem::separator(app).map_err(|e| e.to_string())?;
            let item_quit = MenuItem::with_id(
                app,
                "titlebar:quit",
                "Quit Guidegram Completely",
                true,
                None::<&str>,
            )
            .map_err(|e| e.to_string())?;

            let menu = Menu::with_items(
                app,
                &[&item_max, &item_min, &sep1, &item_close, &sep2, &item_quit],
            )
            .map_err(|e| e.to_string())?;
            win.popup_menu(&menu).map_err(|e| e.to_string())?;
            Ok(Value::Null)
        }

        "window:open-account-window" => {
            let account_id = match arg_opt_nonempty_str(args, &["accountId", "account_id"], 0) {
                Some(id) => id,
                None => return Ok(json!({ "success": false, "error": "Account ID required" })),
            };
            let safe_id: String = account_id
                .chars()
                .map(|c| {
                    if c.is_ascii_alphanumeric() || c == '_' || c == '-' {
                        c
                    } else {
                        '_'
                    }
                })
                .collect();
            let label = format!("account-{safe_id}");
            if let Some(existing) = app.get_webview_window(&label) {
                let _ = existing.unminimize();
                let _ = existing.show();
                let _ = existing.set_focus();
                return Ok(json!({ "success": true }));
            }

            let encoded: String =
                url::form_urlencoded::byte_serialize(account_id.as_bytes()).collect();
            let app_url = format!("index.html?accountId={encoded}");
            let win = WebviewWindowBuilder::new(app, &label, WebviewUrl::App(app_url.into()))
                .title(format!("Guidegram - Account {account_id}"))
                .inner_size(1260.0, 840.0)
                .min_inner_size(960.0, 640.0)
                .decorations(false)
                .center()
                .visible(true)
                .build()
                .map_err(|e| format!("Failed creating account window: {e}"))?;
            let _ = win.set_focus();
            Ok(json!({ "success": true }))
        }

        "window:open-news" => {
            let account_id = arg_opt_nonempty_str(args, &["accountId", "account_id"], 0);
            if let Some(existing) = app.get_webview_window("news") {
                let _ = existing.unminimize();
                let _ = existing.show();
                let _ = existing.set_focus();
                if let Some(ref acc) = account_id {
                    let _ = existing.emit("news:set-account", json!({ "accountId": acc }));
                }
                return Ok(json!({ "success": true, "reused": true }));
            }

            let app_url = match account_id {
                Some(ref acc) => {
                    let encoded: String =
                        url::form_urlencoded::byte_serialize(acc.as_bytes()).collect();
                    format!("index.html?view=news&accountId={encoded}")
                }
                None => "index.html?view=news".to_string(),
            };
            let win = WebviewWindowBuilder::new(app, "news", WebviewUrl::App(app_url.into()))
                .title("Guidegram News & Feed")
                .inner_size(960.0, 740.0)
                .min_inner_size(640.0, 480.0)
                .decorations(true)
                .center()
                .visible(true)
                .build()
                .map_err(|e| format!("Failed creating news window: {e}"))?;
            let _ = win.set_focus();
            Ok(json!({ "success": true, "reused": false }))
        }

        "notifications:sync" => {
            let items: Vec<NotificationItem> = arg_typed(args, &["notifications"], 0)
                .unwrap_or_default();
            let position = arg_opt_nonempty_str(args, &["position"], 1);
            let privacy_mode = arg_opt_nonempty_str(args, &["privacyMode", "privacy_mode"], 2);
            let quick_reply = arg_bool(args, &["quickReplyEnabled", "quick_reply_enabled"], 3);

            let render_payload = {
                let mut hub = runtime
                    .notification_hub
                    .lock()
                    .map_err(|_| "Notification hub lock poisoned".to_string())?;
                hub.sync(items, position, privacy_mode, quick_reply)
            };

            if render_payload.notifications.is_empty() {
                if let Ok(mut pending) = runtime.pending_notification_payload.lock() {
                    *pending = None;
                }
                if let Some(win) = app.get_webview_window("notifications") {
                    let _ = win.hide();
                }
                return Ok(Value::Bool(true));
            }

            let payload_val = serde_json::to_value(&render_payload).map_err(|e| e.to_string())?;
            if let Ok(mut pending) = runtime.pending_notification_payload.lock() {
                *pending = Some(payload_val.clone());
            }

            let existed = app.get_webview_window("notifications").is_some();
            let win = get_or_create_notification_window(app, &render_payload.position)?;
            if existed {
                let _ = win.emit("notifications:render", &payload_val);
            }
            let _ = win.show();
            Ok(Value::Bool(true))
        }

        "notifications:ready" => {
            let pending_opt = runtime
                .pending_notification_payload
                .lock()
                .ok()
                .and_then(|g| g.clone());
            if let Some(payload) = pending_opt {
                if let Some(win) = caller_win
                    .cloned()
                    .or_else(|| app.get_webview_window("notifications"))
                {
                    let _ = win.emit("notifications:render", &payload);
                }
                return Ok(payload);
            }
            Ok(Value::Null)
        }

        "notifications:dispatch-action" => {
            let action = arg_str(args, &["action"], 0)?;
            let payload = arg_val(args, &["payload"], 1)
                .cloned()
                .unwrap_or_else(|| json!({}));

            if let Ok(mut hub) = runtime.notification_hub.lock() {
                hub.enqueue_action(&action, payload.clone());
                if action == "dismiss" {
                    if let Some(nid) = payload
                        .get("id")
                        .or_else(|| payload.get("notificationId"))
                        .and_then(|v| v.as_str())
                    {
                        hub.dismiss(nid);
                    }
                }
            }

            match action.as_str() {
                "dismiss" => {
                    if let Some(main_win) = app.get_webview_window("main") {
                        let _ = main_win.emit("notification:action:dismiss", &payload);
                    }
                }
                "select" => {
                    if let Some(main_win) = app.get_webview_window("main") {
                        let _ = main_win.unminimize();
                        let _ = main_win.show();
                        let _ = main_win.set_focus();
                        let _ = main_win.emit("notification:action:select", &payload);
                    }
                }
                "read" => {
                    let account_id = payload
                        .get("accountId")
                        .and_then(|v| v.as_str())
                        .map(str::to_string);
                    let chat_id = payload
                        .get("chatId")
                        .and_then(|v| v.as_str())
                        .map(str::to_string);
                    let msg_id = payload
                        .get("messageId")
                        .and_then(|v| v.as_i64())
                        .and_then(|i| i32::try_from(i).ok());
                    if let (Some(acc), Some(cid)) = (account_id, chat_id) {
                        let _ = crate::mtproto::messaging::mark_as_read(
                            &runtime.mtproto_pool,
                            &acc,
                            &cid,
                            msg_id,
                            None,
                        )
                        .await;
                    }
                    if let Some(main_win) = app.get_webview_window("main") {
                        let _ = main_win.emit("notification:action:read", &payload);
                    }
                }
                "reply" => {
                    let account_id = payload
                        .get("accountId")
                        .and_then(|v| v.as_str())
                        .map(str::to_string);
                    let chat_id = payload
                        .get("chatId")
                        .and_then(|v| v.as_str())
                        .map(str::to_string);
                    let text = payload
                        .get("text")
                        .and_then(|v| v.as_str())
                        .map(str::to_string);
                    let reply_to = payload
                        .get("replyToMsgId")
                        .and_then(|v| v.as_i64())
                        .and_then(|i| i32::try_from(i).ok());
                    if let (Some(acc), Some(cid), Some(txt)) = (account_id, chat_id, text) {
                        if !txt.trim().is_empty() {
                            let _ = crate::mtproto::messaging::send_message(
                                &runtime.mtproto_pool,
                                &acc,
                                &cid,
                                &txt,
                                Some(SendMessageOptions {
                                    reply_to_msg_id: reply_to,
                                    ..Default::default()
                                }),
                            )
                            .await;
                        }
                    }
                    if let Some(main_win) = app.get_webview_window("main") {
                        let _ = main_win.emit("notification:action:reply", &payload);
                    }
                }
                "mute" => {
                    let account_id = payload
                        .get("accountId")
                        .and_then(|v| v.as_str())
                        .map(str::to_string);
                    let chat_id = payload
                        .get("chatId")
                        .and_then(|v| v.as_str())
                        .map(str::to_string);
                    if let (Some(acc), Some(cid)) = (account_id, chat_id) {
                        let _ = crate::mtproto::dialogs::mute_dialog(
                            &runtime.mtproto_pool,
                            &acc,
                            &cid,
                            true,
                            None,
                        )
                        .await;
                    }
                    if let Some(main_win) = app.get_webview_window("main") {
                        let _ = main_win.emit("notification:action:mute", &payload);
                    }
                }
                _ => {
                    if let Some(main_win) = app.get_webview_window("main") {
                        let _ = main_win.emit(&format!("notification:action:{action}"), &payload);
                    }
                }
            }

            Ok(Value::Bool(true))
        }

        "telegram:open-mini-app" => {
            let raw_url = arg_str(args, &["url"], 0)?;
            let parsed = url::Url::parse(&raw_url)
                .map_err(|e| format!("Invalid Mini App URL: {e}"))?;
            if !is_allowed_miniapp_navigation_url(&parsed) {
                return Err(format!(
                    "Disallowed Mini App URL: {}",
                    parsed
                ));
            }
            let title = arg_opt_nonempty_str(args, &["title"], 1)
                .unwrap_or_else(|| "Telegram Mini App".to_string());
            let seq = MINIAPP_COUNTER.fetch_add(1, Ordering::Relaxed);
            let label = format!("miniapp-{seq}");

            let init_script = r##"
                if (!window.Telegram) window.Telegram = {};
                if (!window.Telegram.WebApp) {
                    window.Telegram.WebApp = {
                        initData: "",
                        initDataUnsafe: {},
                        version: "8.0",
                        platform: "tdesktop",
                        colorScheme: "dark",
                        themeParams: {
                            bg_color: "#0F1117",
                            text_color: "#FFFFFF",
                            hint_color: "#7E8597",
                            link_color: "#6366F1",
                            button_color: "#6366F1",
                            button_text_color: "#FFFFFF",
                            secondary_bg_color: "#181B26"
                        },
                        isExpanded: true,
                        viewportHeight: window.innerHeight,
                        viewportStableHeight: window.innerHeight,
                        headerColor: "#0F1117",
                        backgroundColor: "#0F1117",
                        BackButton: { isVisible: false, show: function() { this.isVisible = true; }, hide: function() { this.isVisible = false; }, onClick: function(cb) { window.addEventListener('popstate', cb); } },
                        MainButton: { text: "CONTINUE", color: "#6366F1", textColor: "#FFFFFF", isVisible: false, isActive: true, isProgressVisible: false, setText: function(t) { this.text = t; }, onClick: function() {}, show: function() { this.isVisible = true; }, hide: function() { this.isVisible = false; }, enable: function() { this.isActive = true; }, disable: function() { this.isActive = false; } },
                        HapticFeedback: { impactOccurred: function() {}, notificationOccurred: function() {}, selectionChanged: function() {} },
                        ready: function() {},
                        expand: function() {},
                        close: function() { window.close(); },
                        openLink: function(u) { window.open(u, '_blank'); },
                        openTelegramLink: function(u) { window.open(u, '_blank'); },
                        sendData: function() {}
                    };
                }
            "##;

            WebviewWindowBuilder::new(app, &label, WebviewUrl::External(parsed))
                .title(title)
                .inner_size(480.0, 760.0)
                .min_inner_size(360.0, 520.0)
                .initialization_script(init_script)
                .on_navigation(|nav_url| is_allowed_miniapp_navigation_url(nav_url))
                .build()
                .map_err(|e| format!("Failed opening Mini App window: {e}"))?;

            Ok(Value::Bool(true))
        }

        "dialog:open-file" => {
            let file_type = arg_opt_str(args, &["type"], 0).unwrap_or_else(|| "document".to_string());
            let allow_multiple = arg_bool(args, &["allowMultiple"], 1).unwrap_or(true);
            let title = arg_opt_nonempty_str(args, &["title"], 2).unwrap_or_else(|| match file_type.as_str() {
                "media" => "Select Photo or Video".to_string(),
                "audio" => "Select Audio File".to_string(),
                _ => "Select Document or File".to_string(),
            });

            let filter_str = match file_type.as_str() {
                "media" => "Photos & Videos|*.jpg;*.jpeg;*.png;*.webp;*.gif;*.bmp;*.mp4;*.mov;*.avi;*.mkv;*.webm|Images|*.jpg;*.jpeg;*.png;*.webp;*.gif;*.bmp|Videos|*.mp4;*.mov;*.avi;*.mkv;*.webm|All Files|*.*",
                "audio" => "Audio Files|*.mp3;*.m4a;*.ogg;*.opus;*.flac;*.wav;*.aac;*.wma|All Files|*.*",
                _ => "All Files|*.*",
            };

            let paths = open_file_dialog_native(&title, filter_str, allow_multiple).await?;
            if !paths.is_empty() {
                if let Ok(mut guard) = runtime.storage_guardrails.write() {
                    for p in &paths {
                        if let Some(parent) = PathBuf::from(p).parent() {
                            guard.add_allowed_root(parent);
                        }
                    }
                }
                Ok(json!({ "canceled": false, "filePaths": paths }))
            } else {
                Ok(json!({ "canceled": true, "filePaths": [] }))
            }
        }

        "telegram:select-download-directory" => {
            let selected = select_folder_dialog_native("Select Downloads Folder").await?;
            if let Some(ref dir) = selected {
                if let Ok(mut guard) = runtime.storage_guardrails.write() {
                    guard.add_allowed_root(dir);
                }
            }
            Ok(match selected {
                Some(dir) => Value::String(dir),
                None => Value::Null,
            })
        }

        _ => Err(format!("Unhandled window IPC channel: {channel}")),
    }
}

fn compute_notification_bounds(
    app: &AppHandle,
    position: &str,
) -> (PhysicalPosition<i32>, PhysicalSize<u32>) {
    let width = 400i32;
    let height = 520i32;
    let (area_x, area_y, area_w, area_h) = app
        .primary_monitor()
        .ok()
        .flatten()
        .map(|m| {
            let wa = m.work_area();
            (
                wa.position.x,
                wa.position.y,
                wa.size.width as i32,
                wa.size.height as i32,
            )
        })
        .unwrap_or((0, 0, 1920, 1080));

    let (x, y) = match position {
        "top-right" => (area_x + area_w - width - 16, area_y + 16),
        "top-left" => (area_x + 16, area_y + 16),
        "bottom-left" => (area_x + 16, area_y + area_h - height - 16),
        _ => (area_x + area_w - width - 16, area_y + area_h - height - 16),
    };

    (
        PhysicalPosition::new(x, y),
        PhysicalSize::new(width as u32, height as u32),
    )
}

fn get_or_create_notification_window(
    app: &AppHandle,
    position: &str,
) -> Result<WebviewWindow, String> {
    let (pos, size) = compute_notification_bounds(app, position);
    if let Some(win) = app.get_webview_window("notifications") {
        let _ = win.set_size(Size::Physical(size));
        let _ = win.set_position(Position::Physical(pos));
        return Ok(win);
    }

    let win = WebviewWindowBuilder::new(
        app,
        "notifications",
        WebviewUrl::App("index.html?window=notifications".into()),
    )
    .title("Guidegram Notifications")
    .decorations(false)
    .transparent(true)
    .always_on_top(true)
    .skip_taskbar(true)
    .resizable(false)
    .visible(false)
    .inner_size(400.0, 520.0)
    .build()
    .map_err(|e| format!("Failed creating notification window: {e}"))?;

    let _ = win.set_size(Size::Physical(size));
    let _ = win.set_position(Position::Physical(pos));
    Ok(win)
}

pub async fn save_file_dialog_native(
    title: &str,
    default_name: &str,
    filter: &str,
) -> Result<Option<String>, String> {
    #[cfg(target_os = "windows")]
    {
        let esc_title = title.replace('\'', "''");
        let esc_name = default_name.replace('\'', "''");
        let esc_filter = filter.replace('\'', "''");
        let script = format!(
            r#"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
Add-Type -AssemblyName System.Windows.Forms | Out-Null
$dlg = New-Object System.Windows.Forms.SaveFileDialog
$dlg.Title = '{esc_title}'
$dlg.FileName = '{esc_name}'
$dlg.Filter = '{esc_filter}'
if ($dlg.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) {{
    Write-Output $dlg.FileName
}}
"#
        );
        return run_sta_powershell_dialog(&script)
            .await
            .map(|lines| lines.into_iter().next());
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = (title, default_name, filter);
        Ok(None)
    }
}

async fn open_file_dialog_native(
    title: &str,
    filter: &str,
    multiselect: bool,
) -> Result<Vec<String>, String> {
    #[cfg(target_os = "windows")]
    {
        let esc_title = title.replace('\'', "''");
        let esc_filter = filter.replace('\'', "''");
        let multi_flag = if multiselect { "$true" } else { "$false" };
        let script = format!(
            r#"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
Add-Type -AssemblyName System.Windows.Forms | Out-Null
$dlg = New-Object System.Windows.Forms.OpenFileDialog
$dlg.Title = '{esc_title}'
$dlg.Filter = '{esc_filter}'
$dlg.Multiselect = {multi_flag}
if ($dlg.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) {{
    foreach ($f in $dlg.FileNames) {{ Write-Output $f }}
}}
"#
        );
        return run_sta_powershell_dialog(&script).await;
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = (title, filter, multiselect);
        Ok(Vec::new())
    }
}

async fn select_folder_dialog_native(title: &str) -> Result<Option<String>, String> {
    #[cfg(target_os = "windows")]
    {
        let esc_title = title.replace('\'', "''");
        let script = format!(
            r#"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
Add-Type -AssemblyName System.Windows.Forms | Out-Null
$dlg = New-Object System.Windows.Forms.FolderBrowserDialog
$dlg.Description = '{esc_title}'
$dlg.ShowNewFolderButton = $true
if ($dlg.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) {{
    Write-Output $dlg.SelectedPath
}}
"#
        );
        return run_sta_powershell_dialog(&script)
            .await
            .map(|lines| lines.into_iter().next());
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = title;
        Ok(None)
    }
}

#[cfg(target_os = "windows")]
async fn run_sta_powershell_dialog(script: &str) -> Result<Vec<String>, String> {
    let mut cmd = tokio::process::Command::new("powershell.exe");
    cmd.args(["-NoProfile", "-STA", "-WindowStyle", "Hidden", "-Command", script])
        .stdin(std::process::Stdio::null())
        .stdout(std::process::Stdio::piped())
        .stderr(std::process::Stdio::piped());
    cmd.creation_flags(0x0800_0000);
    let output = cmd
        .output()
        .await
        .map_err(|e| format!("Failed launching native dialog: {e}"))?;
    let stdout = String::from_utf8_lossy(&output.stdout);
    Ok(stdout
        .lines()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_string)
        .collect())
}

pub fn is_allowed_miniapp_navigation_url(url: &url::Url) -> bool {
    if !matches!(url.scheme(), "http" | "https") {
        return false;
    }
    let Some(host) = url.host_str() else {
        return false;
    };
    let lower = host.trim().to_ascii_lowercase();
    let unbracketed = lower.trim_start_matches('[').trim_end_matches(']');
    if unbracketed.is_empty()
        || unbracketed == "localhost"
        || unbracketed == "127.0.0.1"
        || unbracketed == "::1"
        || unbracketed == "0.0.0.0"
        || unbracketed == "tauri.localhost"
        || unbracketed == "guidegram-media.localhost"
        || unbracketed == "telegram-photo.localhost"
        || unbracketed.ends_with(".localhost")
        || unbracketed.ends_with(".local")
    {
        return false;
    }
    true
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_miniapp_navigation_confinement() {
        assert!(is_allowed_miniapp_navigation_url(
            &url::Url::parse("https://app.example.com/").unwrap()
        ));
        assert!(!is_allowed_miniapp_navigation_url(
            &url::Url::parse("http://tauri.localhost/").unwrap()
        ));
        assert!(!is_allowed_miniapp_navigation_url(
            &url::Url::parse("http://guidegram-media.localhost/").unwrap()
        ));
        assert!(!is_allowed_miniapp_navigation_url(
            &url::Url::parse("http://telegram-photo.localhost/").unwrap()
        ));
        assert!(!is_allowed_miniapp_navigation_url(
            &url::Url::parse("http://localhost:5173/").unwrap()
        ));
        assert!(!is_allowed_miniapp_navigation_url(
            &url::Url::parse("http://127.0.0.1:5173/").unwrap()
        ));
        assert!(!is_allowed_miniapp_navigation_url(
            &url::Url::parse("http://[::1]:5173/").unwrap()
        ));
        assert!(!is_allowed_miniapp_navigation_url(
            &url::Url::parse("http://0.0.0.0:8080/").unwrap()
        ));
        assert!(!is_allowed_miniapp_navigation_url(
            &url::Url::parse("http://sub.localhost/").unwrap()
        ));
        assert!(!is_allowed_miniapp_navigation_url(
            &url::Url::parse("https://printer.local/").unwrap()
        ));
        assert!(!is_allowed_miniapp_navigation_url(
            &url::Url::parse("tauri://localhost/").unwrap()
        ));
        assert!(!is_allowed_miniapp_navigation_url(
            &url::Url::parse("file:///C:/foo").unwrap()
        ));
    }
}
