use crate::models::{AccountInfo, AccountStatus, DeviceProfile, ProxyConfig};
use crate::mtproto::client_pool::{
    fetch_self_user, sanitize_account_info, AccountClientEntry, MtprotoPool, PendingAuthState,
    PendingQrAuth,
};
use crate::mtproto::mappers;
use crate::mtproto::session::GuidegramSqliteSession;
use crate::mtproto::updates;
use crate::storage::backup;
use crate::storage::config_repo;
use crate::storage::locator::sanitize_account_id;
use base64::engine::general_purpose::{STANDARD as BASE64, URL_SAFE_NO_PAD};
use base64::Engine as _;
use grammers_client::client::{PasswordToken, SignInError};
use grammers_client::{Client, InvocationError};
use grammers_mtsender::SenderPool;
use grammers_session::types::{PeerAuth, PeerInfo, UpdateState, UpdatesState};
use grammers_session::updates::UpdatesLike;
use grammers_session::Session;
use grammers_tl_types as tl;
use guidegram_core::vault_crypto::{aes256_gcm_encrypt_impl, sha256_impl};
use image::codecs::png::PngEncoder;
use image::{ExtendedColorType, ImageEncoder, Luma};
use qrcode::QrCode;
use rand::RngCore;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::time::Duration;
use tokio::sync::mpsc;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct QrTokenPayload {
    pub url: String,
    pub qr_data_url: String,
    pub expires: i64,
}

fn render_qr_png_data_url(url: &str) -> Result<String, String> {
    let code = QrCode::new(url.as_bytes()).map_err(|e| format!("QR encoding failed: {e}"))?;
    let img = code.render::<Luma<u8>>().min_dimensions(280, 280).build();
    let mut png_bytes = Vec::new();
    PngEncoder::new(&mut png_bytes)
        .write_image(
            img.as_raw(),
            img.width(),
            img.height(),
            ExtendedColorType::L8,
        )
        .map_err(|e| format!("QR PNG encoding failed: {e}"))?;
    Ok(format!("data:image/png;base64,{}", BASE64.encode(&png_bytes)))
}

async fn resolve_proxy_url_for_new_auth(
    pool: &MtprotoPool,
    proxy: Option<&ProxyConfig>,
) -> Option<String> {
    if let Some(p) = proxy.filter(|p| p.enabled && !p.host.is_empty() && p.port > 0) {
        if let Ok(url) = pool.proxy_manager.ensure_grammers_proxy_url(p).await {
            return Some(url);
        }
    }
    let warp_global = pool.warp_manager.get_warp_status("global");
    if warp_global.enabled && warp_global.connected {
        if let Some(port) = warp_global.port {
            return Some(format!("socks5://127.0.0.1:{port}"));
        }
    }
    None
}

fn write_tl_bytes(buf: &mut Vec<u8>, data: &[u8]) {
    let len = data.len();
    if len < 254 {
        buf.push(len as u8);
        buf.extend_from_slice(data);
        let rem = (len + 1) % 4;
        if rem != 0 {
            buf.resize(buf.len() + (4 - rem), 0);
        }
    } else {
        buf.push(254);
        buf.push((len & 0xff) as u8);
        buf.push(((len >> 8) & 0xff) as u8);
        buf.push(((len >> 16) & 0xff) as u8);
        buf.extend_from_slice(data);
        let rem = len % 4;
        if rem != 0 {
            buf.resize(buf.len() + (4 - rem), 0);
        }
    }
}

fn encode_session_for_backup(snap: &config_repo::StoredMtprotoSession) -> Option<String> {
    let dc = snap
        .dc_options
        .iter()
        .find(|d| d.id == snap.home_dc && d.auth_key.is_some())
        .or_else(|| snap.dc_options.iter().find(|d| d.auth_key.is_some()))?;
    let auth_key = dc.auth_key?;

    let mut dc_buf = Vec::with_capacity(32);
    dc_buf.push(2u8); // BasicDcOption v2
    dc_buf.push(dc.id as u8);
    dc_buf.push(0u8); // flags (IPv4 primary)
    let ip_str = dc.ipv4.ip().to_string();
    write_tl_bytes(&mut dc_buf, ip_str.as_bytes());
    dc_buf.extend_from_slice(&(dc.ipv4.port() as i32).to_le_bytes());

    let mut buf = Vec::with_capacity(360);
    buf.push(3u8); // @mtcute session v3
    let has_self = snap.self_user_id.is_some();
    let flags: i32 = (if has_self { 1 } else { 0 }) | 4; // has_self | has_media
    buf.extend_from_slice(&flags.to_le_bytes());
    write_tl_bytes(&mut buf, &dc_buf);
    write_tl_bytes(&mut buf, &dc_buf);
    if let Some(uid) = snap.self_user_id {
        buf.extend_from_slice(&uid.to_le_bytes());
        let bool_val: u32 = if snap.is_bot { 0x9972_75b5 } else { 0xbc79_9737 };
        buf.extend_from_slice(&bool_val.to_le_bytes());
    }
    write_tl_bytes(&mut buf, &auth_key);

    let plain_b64 = URL_SAFE_NO_PAD.encode(&buf);

    let hostname = std::env::var("COMPUTERNAME")
        .or_else(|_| std::env::var("HOSTNAME"))
        .unwrap_or_default();
    let username = std::env::var("USERNAME")
        .or_else(|_| std::env::var("USER"))
        .unwrap_or_default();
    let platform = if cfg!(target_os = "windows") {
        "win32"
    } else if cfg!(target_os = "macos") {
        "darwin"
    } else {
        "linux"
    };
    let key = sha256_impl(format!("{hostname}:{platform}:{username}:guidegram-secure-salt").as_bytes());
    let mut iv = [0u8; 12];
    rand::thread_rng().fill_bytes(&mut iv);
    if let Ok((ct, tag)) = aes256_gcm_encrypt_impl(&key, &iv, plain_b64.as_bytes(), &[]) {
        Some(format!(
            "ENC:GCM:{}:{}:{}",
            hex::encode(iv),
            hex::encode(tag),
            BASE64.encode(&ct)
        ))
    } else {
        Some(plain_b64)
    }
}

#[allow(clippy::too_many_arguments)]
async fn finalize_authenticated_client(
    pool: &Arc<MtprotoPool>,
    temp_session: Arc<GuidegramSqliteSession>,
    client: Client,
    pool_handle: grammers_mtsender::SenderPoolHandle,
    runner_task: tokio::task::JoinHandle<()>,
    updates_rx: mpsc::Receiver<UpdatesLike>,
    proxy: Option<ProxyConfig>,
    device_profile: DeviceProfile,
    phone_hint: &str,
    bot_token: Option<String>,
) -> Result<AccountInfo, String> {
    let me_user = fetch_self_user(&client)
        .await
        .ok_or_else(|| "Authenticated successfully, but failed fetching self profile".to_string())?;

    let account_id = me_user.id.to_string();
    let is_bot = me_user.bot || bot_token.is_some();

    let phone = me_user
        .phone
        .as_deref()
        .map(|p| {
            if p.starts_with('+') {
                p.to_string()
            } else {
                format!("+{p}")
            }
        })
        .unwrap_or_else(|| {
            if !phone_hint.is_empty() {
                phone_hint.to_string()
            } else if let Some(ref u) = me_user.username {
                format!("@{u}")
            } else {
                format!("User {}", me_user.id)
            }
        });

    let mut photo_id = None;
    let mut avatar_url = None;
    if let Some(tl::enums::UserProfilePhoto::Photo(ph)) = &me_user.photo {
        photo_id = Some(ph.photo_id.to_string());
        avatar_url = ph
            .stripped_thumb
            .as_deref()
            .and_then(mappers::stripped_thumb_to_data_url);
    }

    let info = AccountInfo {
        id: account_id.clone(),
        phone,
        first_name: me_user
            .first_name
            .clone()
            .filter(|s| !s.is_empty())
            .unwrap_or_else(|| if is_bot { "Bot".to_string() } else { "User".to_string() }),
        last_name: me_user.last_name.clone(),
        username: me_user.username.clone(),
        avatar_url,
        status: AccountStatus::Connected,
        unread_total: 0,
        proxy_config: proxy,
        is_premium: Some(me_user.premium),
        is_bot: Some(is_bot),
        bot_token,
        photo_id,
        session_string: None,
        device_profile: Some(device_profile),
    };

    // Persist account row in `accounts` BEFORE binding `mtproto_sessions` (FK constraint).
    let mut cfg = config_repo::get_config(&pool.db).unwrap_or_default();
    cfg.accounts.retain(|a| a.id != account_id);
    cfg.accounts.push(info.clone());
    config_repo::save_config(&pool.db, &cfg)?;

    temp_session
        .bind_account_id(&account_id, Some(me_user.id), is_bot)
        .map_err(|e| format!("Failed persisting session for {account_id}: {e}"))?;
    let bound_session = Arc::clone(&temp_session);

    let _ = bound_session
        .cache_peer(PeerInfo::User {
            id: me_user.id,
            auth: me_user.access_hash.map(PeerAuth::from_hash),
            bot: Some(is_bot),
            is_self: Some(true),
        })
        .await;

    if let Ok(tl::enums::updates::State::State(st)) =
        client.invoke(&tl::functions::updates::GetState {}).await
    {
        let _ = bound_session
            .set_update_state(UpdateState::All(UpdatesState {
                pts: st.pts,
                qts: st.qts,
                date: st.date,
                seq: st.seq,
                channels: Vec::new(),
            }))
            .await;
    }

    // Data Shield backup mirror (config + encrypted v3 session string)
    let _ = backup::mirror_config(&pool.paths.safe_backup_dir, &cfg);
    if let Some(encoded_session) = encode_session_for_backup(&bound_session.snapshot()) {
        let _ = backup::mirror_session_string(
            &pool.paths.safe_backup_dir,
            &account_id,
            &encoded_session,
        );
    }

    let intentional_disconnect = Arc::new(AtomicBool::new(false));
    let pool_sup = Arc::clone(pool);
    let acc_sup = account_id.clone();
    let intentional_sup = Arc::clone(&intentional_disconnect);
    let supervised_runner = tokio::spawn(async move {
        let _ = runner_task.await;
        if !intentional_sup.load(Ordering::SeqCst) {
            pool_sup
                .on_unexpected_transport_exit(
                    &acc_sup,
                    Some(&intentional_sup),
                    "MTProto transport connection closed",
                )
                .await;
        }
    });

    let is_catching_up = Arc::new(AtomicBool::new(!is_bot));
    let updates_task = updates::spawn_updates_loop(
        Arc::clone(pool),
        account_id.clone(),
        client.clone(),
        updates_rx,
        Arc::clone(&is_catching_up),
        Arc::clone(&intentional_disconnect),
    );

    pool.insert_connected_entry(AccountClientEntry {
        client: client.clone(),
        session: Arc::clone(&bound_session),
        info: info.clone(),
        pool_handle,
        runner_task: Some(supervised_runner),
        updates_task: Some(updates_task),
        is_catching_up,
        intentional_disconnect,
    });

    // Refresh dialogs in background for user accounts and clear catching-up flag when done.
    if !is_bot {
        let pool_bg = Arc::clone(pool);
        let acc_bg = account_id.clone();
        tokio::spawn(async move {
            if let Ok(fresh) =
                crate::mtproto::dialogs::get_dialogs(&pool_bg, &acc_bg, Some(50), 0, 0, None).await
            {
                if !fresh.is_empty() {
                    pool_bg.emit_event(
                        "telegram:dialogs-updated",
                        json!({ "accountId": acc_bg, "dialogs": fresh }),
                    );
                }
            }
            pool_bg.mark_catching_up(&acc_bg, false);
        });
    }

    let safe = sanitize_account_info(&info);
    pool.emit_event("telegram:account-updated", json!({ "account": safe }));
    Ok(safe)
}

pub async fn send_code(
    pool: &Arc<MtprotoPool>,
    phone: &str,
    proxy: Option<ProxyConfig>,
) -> Result<Value, String> {
    let clean_phone = phone.trim().to_string();
    if clean_phone.is_empty() {
        return Err("Phone number is required.".to_string());
    }

    // Cancel any existing pending auth for this phone
    if let Some(prev) = pool.pending_auth.lock().await.remove(&clean_phone) {
        prev.pool_handle.quit();
        prev.runner_task.abort();
    }

    let cfg = config_repo::get_config(&pool.db).unwrap_or_default();
    let api_id = if cfg.api_id > 0 { cfg.api_id } else { 2040 };
    let api_hash = if !cfg.api_hash.is_empty() {
        cfg.api_hash.clone()
    } else {
        "b18441a1ff607e10a989891a5462e627".to_string()
    };

    let anti_fp = cfg.anti_fingerprinting.unwrap_or(true);
    let profile = MtprotoPool::build_device_profile(&clean_phone, anti_fp);
    let proxy_url = resolve_proxy_url_for_new_auth(pool, proxy.as_ref()).await;
    let conn_params = MtprotoPool::build_connection_params(&profile, proxy_url);

    let temp_id = format!("pending_auth_{}", chrono::Utc::now().timestamp_millis());
    let temp_session = Arc::new(
        GuidegramSqliteSession::open_or_create(Arc::clone(&pool.db), &temp_id)
            .map_err(|e| format!("Failed creating pending session: {e}"))?,
    );

    let sender_pool = SenderPool::with_configuration(Arc::clone(&temp_session), api_id, conn_params);
    let pool_handle = sender_pool.handle.thin.clone();
    let client = Client::new(sender_pool.handle);
    let updates_rx = sender_pool.updates;
    let runner_task = tokio::spawn(sender_pool.runner.run());

    match client.request_login_code(&clean_phone, &api_hash).await {
        Ok(login_token) => {
            let state = PendingAuthState {
                phone: clean_phone.clone(),
                login_token: Some(login_token),
                client,
                session: temp_session,
                pool_handle,
                runner_task,
                updates_rx,
                proxy,
                device_profile: profile,
                password_token: None,
                is_2fa_needed: false,
            };
            pool.pending_auth.lock().await.insert(clean_phone, state);
            Ok(json!({ "phoneCodeHash": "pending" }))
        }
        Err(err) => {
            pool_handle.quit();
            runner_task.abort();
            Err(format!("Failed sending verification code: {err}"))
        }
    }
}

pub async fn verify_code(
    pool: &Arc<MtprotoPool>,
    phone: &str,
    code: &str,
    password: Option<&str>,
) -> Result<Value, String> {
    let clean_phone = phone.trim().to_string();
    let mut pending = pool
        .pending_auth
        .lock()
        .await
        .remove(&clean_phone)
        .ok_or_else(|| "No pending authentication found for this phone number.".to_string())?;

    if pending.is_2fa_needed {
        if let Some(pwd) = password.filter(|s| !s.is_empty()) {
            let pwd_token = match pending.password_token.take() {
                Some(t) => t,
                None => {
                    let raw = pending
                        .client
                        .invoke(&tl::functions::account::GetPassword {})
                        .await
                        .map_err(|e| format!("Failed getting 2FA parameters: {e}"))?;
                    let tl::enums::account::Password::Password(p) = raw;
                    PasswordToken::new(p)
                }
            };
            match pending.client.check_password(pwd_token, pwd.as_bytes()).await {
                Ok(_) => {
                    let info = finalize_authenticated_client(
                        pool,
                        pending.session,
                        pending.client,
                        pending.pool_handle,
                        pending.runner_task,
                        pending.updates_rx,
                        pending.proxy,
                        pending.device_profile,
                        &clean_phone,
                        None,
                    )
                    .await?;
                    return serde_json::to_value(info).map_err(|e| e.to_string());
                }
                Err(SignInError::InvalidPassword(t)) => {
                    pending.password_token = Some(t);
                    pool.pending_auth.lock().await.insert(clean_phone, pending);
                    return Err("PASSWORD_HASH_INVALID".to_string());
                }
                Err(e) => {
                    pool.pending_auth.lock().await.insert(clean_phone, pending);
                    return Err(format!("2FA verification failed: {e}"));
                }
            }
        } else {
            let hint = pending
                .password_token
                .as_ref()
                .and_then(|t| t.hint())
                .unwrap_or("")
                .to_string();
            pool.pending_auth.lock().await.insert(clean_phone, pending);
            return Ok(json!({ "need2fa": true, "hint": hint }));
        }
    }

    let login_token = pending
        .login_token
        .take()
        .ok_or_else(|| "Missing login token for verification.".to_string())?;

    match pending.client.sign_in(&login_token, code.trim()).await {
        Ok(_) => {
            let info = finalize_authenticated_client(
                pool,
                pending.session,
                pending.client,
                pending.pool_handle,
                pending.runner_task,
                pending.updates_rx,
                pending.proxy,
                pending.device_profile,
                &clean_phone,
                None,
            )
            .await?;
            serde_json::to_value(info).map_err(|e| e.to_string())
        }
        Err(SignInError::PasswordRequired(pwd_token)) => {
            let hint = pwd_token.hint().unwrap_or("").to_string();
            if let Some(pwd) = password.filter(|s| !s.is_empty()) {
                match pending.client.check_password(pwd_token, pwd.as_bytes()).await {
                    Ok(_) => {
                        let info = finalize_authenticated_client(
                            pool,
                            pending.session,
                            pending.client,
                            pending.pool_handle,
                            pending.runner_task,
                            pending.updates_rx,
                            pending.proxy,
                            pending.device_profile,
                            &clean_phone,
                            None,
                        )
                        .await?;
                        serde_json::to_value(info).map_err(|e| e.to_string())
                    }
                    Err(SignInError::InvalidPassword(t)) => {
                        pending.is_2fa_needed = true;
                        pending.password_token = Some(t);
                        pool.pending_auth.lock().await.insert(clean_phone, pending);
                        Err("PASSWORD_HASH_INVALID".to_string())
                    }
                    Err(e) => {
                        pending.pool_handle.quit();
                        pending.runner_task.abort();
                        Err(format!("2FA verification failed: {e}"))
                    }
                }
            } else {
                pending.is_2fa_needed = true;
                pending.password_token = Some(pwd_token);
                pool.pending_auth.lock().await.insert(clean_phone, pending);
                Ok(json!({ "need2fa": true, "hint": hint }))
            }
        }
        Err(SignInError::InvalidCode) => {
            pending.login_token = Some(login_token);
            pool.pending_auth.lock().await.insert(clean_phone, pending);
            Err("PHONE_CODE_INVALID".to_string())
        }
        Err(SignInError::SignUpRequired) => {
            pending.pool_handle.quit();
            pending.runner_task.abort();
            Err("Sign up with an official Telegram client is required.".to_string())
        }
        Err(e) => {
            pending.pool_handle.quit();
            pending.runner_task.abort();
            Err(format!("Sign-in failed: {e}"))
        }
    }
}

pub async fn verify_password(
    pool: &Arc<MtprotoPool>,
    phone: &str,
    password: &str,
) -> Result<AccountInfo, String> {
    let val = verify_code(pool, phone, "", Some(password)).await?;
    serde_json::from_value(val).map_err(|e| format!("Unexpected 2FA response: {e}"))
}

pub async fn cancel_qr_login(pool: &Arc<MtprotoPool>) -> Result<(), String> {
    if let Some(qr) = pool.pending_qr.lock().await.take() {
        qr.cancelled.store(true, Ordering::Relaxed);
        qr.pool_handle.quit();
        qr.runner_task.abort();
    }
    Ok(())
}

pub async fn start_qr_login(
    pool: &Arc<MtprotoPool>,
    proxy: Option<ProxyConfig>,
) -> Result<QrTokenPayload, String> {
    cancel_qr_login(pool).await?;

    let cfg = config_repo::get_config(&pool.db).unwrap_or_default();
    let api_id = if cfg.api_id > 0 { cfg.api_id } else { 2040 };
    let api_hash = if !cfg.api_hash.is_empty() {
        cfg.api_hash.clone()
    } else {
        "b18441a1ff607e10a989891a5462e627".to_string()
    };

    let anti_fp = cfg.anti_fingerprinting.unwrap_or(true);
    let seed = format!("qr_{}", chrono::Utc::now().timestamp_millis());
    let profile = MtprotoPool::build_device_profile(&seed, anti_fp);
    let proxy_url = resolve_proxy_url_for_new_auth(pool, proxy.as_ref()).await;
    let conn_params = MtprotoPool::build_connection_params(&profile, proxy_url);

    let temp_session = Arc::new(
        GuidegramSqliteSession::open_or_create(Arc::clone(&pool.db), &seed)
            .map_err(|e| format!("Failed creating QR session: {e}"))?,
    );

    let sender_pool = SenderPool::with_configuration(Arc::clone(&temp_session), api_id, conn_params);
    let pool_handle = sender_pool.handle.thin.clone();
    let client = Client::new(sender_pool.handle);
    let updates_rx = sender_pool.updates;
    let runner_task = tokio::spawn(sender_pool.runner.run());
    let cancelled = Arc::new(AtomicBool::new(false));

    let res = client
        .invoke(&tl::functions::auth::ExportLoginToken {
            api_id,
            api_hash: api_hash.clone(),
            except_ids: Vec::new(),
        })
        .await
        .map_err(|e| {
            pool_handle.quit();
            runner_task.abort();
            format!("Failed exporting QR login token: {e}")
        })?;

    let payload = match res {
        tl::enums::auth::LoginToken::Token(tok) => {
            let b64 = URL_SAFE_NO_PAD.encode(&tok.token);
            let url = format!("tg://login?token={b64}");
            let qr_data_url = render_qr_png_data_url(&url)?;
            QrTokenPayload {
                url,
                qr_data_url,
                expires: tok.expires as i64,
            }
        }
        tl::enums::auth::LoginToken::MigrateTo(mig) => {
            let _ = temp_session.set_home_dc_id(mig.dc_id).await;
            let _ = client
                .invoke_in_dc(
                    mig.dc_id,
                    &tl::functions::auth::ImportLoginToken { token: mig.token },
                )
                .await;
            let next = client
                .invoke(&tl::functions::auth::ExportLoginToken {
                    api_id,
                    api_hash: api_hash.clone(),
                    except_ids: Vec::new(),
                })
                .await
                .map_err(|e| format!("QR DC migrate export failed: {e}"))?;
            match next {
                tl::enums::auth::LoginToken::Token(tok) => {
                    let b64 = URL_SAFE_NO_PAD.encode(&tok.token);
                    let url = format!("tg://login?token={b64}");
                    let qr_data_url = render_qr_png_data_url(&url)?;
                    QrTokenPayload {
                        url,
                        qr_data_url,
                        expires: tok.expires as i64,
                    }
                }
                _ => {
                    pool_handle.quit();
                    runner_task.abort();
                    return Err("Unexpected QR token state during DC migration".to_string());
                }
            }
        }
        tl::enums::auth::LoginToken::Success(_) => {
            let info = finalize_authenticated_client(
                pool,
                temp_session,
                client,
                pool_handle,
                runner_task,
                updates_rx,
                proxy,
                profile,
                "QR User",
                None,
            )
            .await?;
            pool.emit_event("telegram:qr-success", json!({ "account": info }));
            return Ok(QrTokenPayload {
                url: String::new(),
                qr_data_url: String::new(),
                expires: 0,
            });
        }
    };

    {
        let mut guard = pool.pending_qr.lock().await;
        *guard = Some(PendingQrAuth {
            client: client.clone(),
            session: Arc::clone(&temp_session),
            pool_handle: pool_handle.clone(),
            runner_task,
            updates_rx,
            proxy: proxy.clone(),
            device_profile: profile.clone(),
            cancelled: Arc::clone(&cancelled),
            latest_url: Some(payload.url.clone()),
            latest_qr_data_url: Some(payload.qr_data_url.clone()),
            latest_expires: payload.expires,
            password_token: None,
            needs_2fa: false,
            completed_account: None,
            error: None,
        });
    }

    pool.emit_event("telegram:qr-token", json!(&payload));

    // Background poller matching @mtcute signInQr behavior
    let pool_bg = Arc::clone(pool);
    tokio::spawn(async move {
        let mut attempts = 0u32;
        while !cancelled.load(Ordering::Relaxed) && attempts < 120 {
            tokio::time::sleep(Duration::from_millis(1500)).await;
            if cancelled.load(Ordering::Relaxed) {
                break;
            }
            attempts += 1;

            let res = client
                .invoke(&tl::functions::auth::ExportLoginToken {
                    api_id,
                    api_hash: api_hash.clone(),
                    except_ids: Vec::new(),
                })
                .await;

            match res {
                Ok(tl::enums::auth::LoginToken::Token(tok)) => {
                    let b64 = URL_SAFE_NO_PAD.encode(&tok.token);
                    let url = format!("tg://login?token={b64}");
                    let prev_url = {
                        pool_bg
                            .pending_qr
                            .lock()
                            .await
                            .as_ref()
                            .and_then(|q| q.latest_url.clone())
                    };
                    if prev_url.as_deref() != Some(url.as_str()) {
                        if let Ok(qr_data_url) = render_qr_png_data_url(&url) {
                            let next_payload = QrTokenPayload {
                                url: url.clone(),
                                qr_data_url: qr_data_url.clone(),
                                expires: tok.expires as i64,
                            };
                            if let Some(ref mut q) = *pool_bg.pending_qr.lock().await {
                                q.latest_url = Some(url);
                                q.latest_qr_data_url = Some(qr_data_url);
                                q.latest_expires = tok.expires as i64;
                            }
                            pool_bg.emit_event("telegram:qr-token", json!(next_payload));
                        }
                    }
                }
                Ok(tl::enums::auth::LoginToken::MigrateTo(mig)) => {
                    pool_bg.emit_event("telegram:qr-scanned", json!({}));
                    let _ = temp_session.set_home_dc_id(mig.dc_id).await;
                    match client
                        .invoke_in_dc(
                            mig.dc_id,
                            &tl::functions::auth::ImportLoginToken { token: mig.token },
                        )
                        .await
                    {
                        Ok(tl::enums::auth::LoginToken::Success(_)) => {
                            if let Some(pending) = pool_bg.pending_qr.lock().await.take() {
                                match finalize_authenticated_client(
                                    &pool_bg,
                                    pending.session,
                                    pending.client,
                                    pending.pool_handle,
                                    pending.runner_task,
                                    pending.updates_rx,
                                    pending.proxy,
                                    pending.device_profile,
                                    "QR User",
                                    None,
                                )
                                .await
                                {
                                    Ok(acc) => {
                                        pool_bg.emit_event(
                                            "telegram:qr-success",
                                            json!({ "account": acc }),
                                        );
                                    }
                                    Err(e) => {
                                        pool_bg.emit_event(
                                            "telegram:qr-error",
                                            json!({ "message": e }),
                                        );
                                    }
                                }
                            }
                            break;
                        }
                        Err(InvocationError::Rpc(err)) if err.name == "SESSION_PASSWORD_NEEDED" => {
                            let hint = fetch_2fa_hint_and_store(&pool_bg, &client).await;
                            pool_bg.emit_event("telegram:qr-2fa", json!({ "hint": hint }));
                            break;
                        }
                        Err(e) => {
                            pool_bg.emit_event(
                                "telegram:qr-error",
                                json!({ "message": e.to_string() }),
                            );
                            break;
                        }
                        _ => {}
                    }
                }
                Ok(tl::enums::auth::LoginToken::Success(_)) => {
                    pool_bg.emit_event("telegram:qr-scanned", json!({}));
                    if let Some(pending) = pool_bg.pending_qr.lock().await.take() {
                        match finalize_authenticated_client(
                            &pool_bg,
                            pending.session,
                            pending.client,
                            pending.pool_handle,
                            pending.runner_task,
                            pending.updates_rx,
                            pending.proxy,
                            pending.device_profile,
                            "QR User",
                            None,
                        )
                        .await
                        {
                            Ok(acc) => {
                                pool_bg.emit_event(
                                    "telegram:qr-success",
                                    json!({ "account": acc }),
                                );
                            }
                            Err(e) => {
                                pool_bg.emit_event(
                                    "telegram:qr-error",
                                    json!({ "message": e }),
                                );
                            }
                        }
                    }
                    break;
                }
                Err(InvocationError::Rpc(err)) if err.name == "SESSION_PASSWORD_NEEDED" => {
                    let hint = fetch_2fa_hint_and_store(&pool_bg, &client).await;
                    pool_bg.emit_event("telegram:qr-2fa", json!({ "hint": hint }));
                    break;
                }
                Err(e) => {
                    if !cancelled.load(Ordering::Relaxed) {
                        if let Some(ref mut q) = *pool_bg.pending_qr.lock().await {
                            q.error = Some(e.to_string());
                        }
                        pool_bg.emit_event("telegram:qr-error", json!({ "message": e.to_string() }));
                    }
                    break;
                }
            }
        }
    });

    Ok(payload)
}

async fn fetch_2fa_hint_and_store(pool: &MtprotoPool, client: &Client) -> String {
    let mut hint = String::new();
    let mut token = None;
    if let Ok(tl::enums::account::Password::Password(p)) =
        client.invoke(&tl::functions::account::GetPassword {}).await
    {
        hint = p.hint.clone().unwrap_or_default();
        token = Some(PasswordToken::new(p));
    }
    if let Some(ref mut q) = *pool.pending_qr.lock().await {
        q.needs_2fa = true;
        q.password_token = token;
    }
    hint
}

pub async fn poll_qr_login(pool: &Arc<MtprotoPool>) -> Result<Value, String> {
    let guard = pool.pending_qr.lock().await;
    let Some(ref q) = *guard else {
        return Ok(json!({ "status": "idle" }));
    };
    if let Some(ref acc) = q.completed_account {
        return Ok(json!({ "status": "success", "account": acc }));
    }
    if q.needs_2fa {
        let hint = q
            .password_token
            .as_ref()
            .and_then(|t| t.hint())
            .unwrap_or("");
        return Ok(json!({ "status": "needs_2fa", "hint": hint }));
    }
    if let Some(ref err) = q.error {
        return Ok(json!({ "status": "error", "message": err }));
    }
    Ok(json!({
        "status": "pending",
        "url": q.latest_url,
        "qrDataUrl": q.latest_qr_data_url,
        "expires": q.latest_expires,
    }))
}

pub async fn submit_qr_password(
    pool: &Arc<MtprotoPool>,
    password: &str,
) -> Result<AccountInfo, String> {
    let mut pending = pool
        .pending_qr
        .lock()
        .await
        .take()
        .ok_or_else(|| "No active QR login session in progress.".to_string())?;

    let pwd_token = match pending.password_token.take() {
        Some(t) => t,
        None => {
            let tl::enums::account::Password::Password(p) = pending
                .client
                .invoke(&tl::functions::account::GetPassword {})
                .await
                .map_err(|e| format!("Failed getting 2FA password info: {e}"))?;
            PasswordToken::new(p)
        }
    };

    match pending
        .client
        .check_password(pwd_token, password.as_bytes())
        .await
    {
        Ok(_) => {
            let info = finalize_authenticated_client(
                pool,
                pending.session,
                pending.client,
                pending.pool_handle,
                pending.runner_task,
                pending.updates_rx,
                pending.proxy,
                pending.device_profile,
                "QR User",
                None,
            )
            .await?;
            pool.emit_event("telegram:qr-success", json!({ "account": info }));
            Ok(info)
        }
        Err(SignInError::InvalidPassword(t)) => {
            pending.password_token = Some(t);
            *pool.pending_qr.lock().await = Some(pending);
            Err("PASSWORD_HASH_INVALID".to_string())
        }
        Err(e) => {
            pending.pool_handle.quit();
            pending.runner_task.abort();
            Err(format!("QR 2FA login failed: {e}"))
        }
    }
}

pub async fn accept_qr_login(
    pool: &Arc<MtprotoPool>,
    account_id: &str,
    token_or_url: &str,
) -> Result<bool, String> {
    let client = pool.get_connected_client(account_id)?;
    let raw_b64 = token_or_url
        .trim()
        .strip_prefix("tg://login?token=")
        .unwrap_or_else(|| token_or_url.trim());
    let token_bytes = URL_SAFE_NO_PAD
        .decode(raw_b64)
        .or_else(|_| BASE64.decode(raw_b64))
        .map_err(|e| format!("Invalid QR login token: {e}"))?;

    client
        .invoke(&tl::functions::auth::AcceptLoginToken { token: token_bytes })
        .await
        .map_err(|e| format!("Failed accepting QR login token: {e}"))?;
    Ok(true)
}

pub async fn login_bot(
    pool: &Arc<MtprotoPool>,
    token: &str,
    proxy: Option<ProxyConfig>,
) -> Result<AccountInfo, String> {
    let clean_token = token.trim().to_string();
    let Some((prefix, secret)) = clean_token.split_once(':') else {
        return Err(
            "Invalid Bot Token format. It should look like: 123456789:ABCdefGHI...".to_string(),
        );
    };
    if prefix.is_empty()
        || !prefix.chars().all(|c| c.is_ascii_digit())
        || secret.is_empty()
        || !secret
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '-')
    {
        return Err(
            "Invalid Bot Token format. It should look like: 123456789:ABCdefGHI...".to_string(),
        );
    }

    let cfg = config_repo::get_config(&pool.db).unwrap_or_default();
    let api_id = if cfg.api_id > 0 { cfg.api_id } else { 2040 };
    let api_hash = if !cfg.api_hash.is_empty() {
        cfg.api_hash.clone()
    } else {
        "b18441a1ff607e10a989891a5462e627".to_string()
    };

    let anti_fp = cfg.anti_fingerprinting.unwrap_or(true);
    let seed = format!("bot_{prefix}");
    let profile = MtprotoPool::build_device_profile(&seed, anti_fp);
    let proxy_url = resolve_proxy_url_for_new_auth(pool, proxy.as_ref()).await;
    let conn_params = MtprotoPool::build_connection_params(&profile, proxy_url);

    let temp_session = Arc::new(
        GuidegramSqliteSession::open_or_create(Arc::clone(&pool.db), &seed)
            .map_err(|e| format!("Failed creating bot session: {e}"))?,
    );

    let sender_pool = SenderPool::with_configuration(Arc::clone(&temp_session), api_id, conn_params);
    let pool_handle = sender_pool.handle.thin.clone();
    let client = Client::new(sender_pool.handle);
    let updates_rx = sender_pool.updates;
    let runner_task = tokio::spawn(sender_pool.runner.run());

    if let Err(err) = client.bot_sign_in(&clean_token, &api_hash).await {
        pool_handle.quit();
        runner_task.abort();
        return Err(format!("Bot sign-in failed: {err}"));
    }

    finalize_authenticated_client(
        pool,
        temp_session,
        client,
        pool_handle,
        runner_task,
        updates_rx,
        proxy,
        profile,
        "",
        Some(clean_token),
    )
    .await
}

pub async fn logout_account(pool: &Arc<MtprotoPool>, account_id: &str) -> Result<(), String> {
    let safe_id = sanitize_account_id(account_id)?;
    if let Ok(client) = pool.get_connected_client(&safe_id) {
        let _ = client.sign_out().await;
    }
    remove_account(pool, &safe_id).await?;
    pool.emit_event("account:logged-out", json!({ "accountId": safe_id }));
    Ok(())
}

pub async fn remove_account(pool: &Arc<MtprotoPool>, account_id: &str) -> Result<(), String> {
    let safe_id = sanitize_account_id(account_id)?;
    pool.disconnect_account_internal(&safe_id).await;
    pool.purge_account_caches(&safe_id);

    let mut cfg = config_repo::get_config(&pool.db).unwrap_or_default();
    cfg.accounts.retain(|a| a.id != safe_id);
    let _ = config_repo::save_config(&pool.db, &cfg);
    let _ = config_repo::delete_account(&pool.db, &safe_id);

    Ok(())
}

pub async fn refresh_account_profile(
    pool: &Arc<MtprotoPool>,
    account_id: &str,
) -> Result<AccountInfo, String> {
    let client = pool.get_connected_client(account_id)?;
    let me = fetch_self_user(&client)
        .await
        .ok_or_else(|| "Failed fetching account profile from Telegram.".to_string())?;

    let mut cfg = config_repo::get_config(&pool.db)?;
    let mut updated = cfg
        .accounts
        .iter()
        .find(|a| a.id == account_id)
        .cloned()
        .unwrap_or_else(|| AccountInfo {
            id: account_id.to_string(),
            status: AccountStatus::Connected,
            ..Default::default()
        });

    let old_photo_id = updated.photo_id.clone();
    updated.first_name = me
        .first_name
        .clone()
        .filter(|s| !s.is_empty())
        .unwrap_or(updated.first_name);
    updated.last_name = me.last_name.clone();
    updated.username = me.username.clone();
    updated.is_premium = Some(me.premium);
    updated.is_bot = Some(me.bot);
    if let Some(ref ph) = me.phone {
        updated.phone = if ph.starts_with('+') {
            ph.clone()
        } else {
            format!("+{ph}")
        };
    }
    if let Some(tl::enums::UserProfilePhoto::Photo(ph)) = &me.photo {
        updated.photo_id = Some(ph.photo_id.to_string());
        if old_photo_id.as_deref() != updated.photo_id.as_deref() || updated.avatar_url.is_none() {
            updated.avatar_url = ph
                .stripped_thumb
                .as_deref()
                .and_then(mappers::stripped_thumb_to_data_url);
        }
    } else {
        updated.photo_id = None;
        updated.avatar_url = None;
    }

    cfg.accounts.retain(|a| a.id != account_id);
    cfg.accounts.push(updated.clone());
    config_repo::save_config(&pool.db, &cfg)?;

    let safe = sanitize_account_info(&updated);
    pool.emit_event("telegram:account-updated", json!({ "account": safe }));
    if old_photo_id != updated.photo_id {
        pool.emit_event(
            "telegram:user-avatar-updated",
            json!({
                "accountId": account_id,
                "userId": account_id,
                "avatarUrl": updated.avatar_url.clone().unwrap_or_default(),
            }),
        );
    }

    // Re-attach updates loop if missing
    let _ = updates::ensure_updates_loop_running(pool, account_id);

    Ok(safe)
}
