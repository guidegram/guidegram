use crate::models::{AppConfig, ContactChangeEvent, DialogItem, MessageItem};
use crate::mtproto::client_pool::{sanitize_account_info, MtprotoPool};
use crate::mtproto::mappers::{
    self, extract_stripped_thumb_from_chat_photo, extract_stripped_thumb_from_user_photo,
    format_user_name, is_notify_settings_muted, map_reactions, map_tl_draft, map_tl_entities,
    map_tl_message_to_item, map_user_status, peer_id_from_tl_peer, TlPeerLookup,
};
use crate::mtproto::media_transfer;
use crate::storage::activity_repo::{self, UserSnapshot};
use crate::storage::{audit_repo, config_repo, dialogs_repo, messages_repo};
use grammers_client::Client;
use grammers_mtsender::UpdatesConfiguration;
use grammers_session::updates::UpdatesLike;
use grammers_tl_types as tl;
use serde_json::{json, Value};
use std::collections::HashMap;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use tokio::sync::mpsc;
use tokio::task::JoinHandle;

pub fn spawn_updates_loop(
    pool: Arc<MtprotoPool>,
    account_id: String,
    client: Client,
    updates_rx: mpsc::Receiver<UpdatesLike>,
    is_catching_up: Arc<AtomicBool>,
    intentional_disconnect: Arc<AtomicBool>,
) -> JoinHandle<()> {
    tokio::spawn(async move {
        let mut stream = match client
            .stream_updates(updates_rx, UpdatesConfiguration { catch_up: true })
            .await
        {
            Ok(s) => s,
            Err(e) => {
                is_catching_up.store(false, Ordering::Relaxed);
                if !intentional_disconnect.load(Ordering::SeqCst) {
                    pool.on_unexpected_transport_exit(
                        &account_id,
                        Some(&intentional_disconnect),
                        &format!("Updates stream init failed: {e}"),
                    )
                    .await;
                }
                return;
            }
        };

        let mut processed_since_sync = 0usize;
        let stream_err = loop {
            match stream.next_raw().await {
                Ok((raw_update, _state, peers)) => {
                    let mut users = Vec::new();
                    let mut chats = Vec::new();
                    for p in peers.iter_peers() {
                        match p {
                            grammers_client::peer::Peer::User(u) => {
                                if let tl::enums::User::User(user) = &u.raw {
                                    users.push(tl::enums::User::User(user.clone()));
                                }
                            }
                            grammers_client::peer::Peer::Group(g) => chats.push(g.raw.clone()),
                            grammers_client::peer::Peer::Channel(c) => {
                                chats.push(tl::enums::Chat::Channel(c.raw.clone()));
                            }
                            grammers_client::peer::Peer::Community(cm) => {
                                chats.push(tl::enums::Chat::Community(cm.raw.clone()));
                            }
                        }
                    }
                    let lookup = TlPeerLookup::from_vecs(users, chats);
                    pool.cache_tl_peers(&account_id, &lookup).await;

                    let is_catch_up = is_catching_up.load(Ordering::Relaxed);
                    handle_raw_update_with_pool(&pool, &account_id, &raw_update, &lookup, is_catch_up);

                    processed_since_sync += 1;
                    if processed_since_sync >= 10 {
                        processed_since_sync = 0;
                        let _ = stream.sync_update_state().await;
                    }
                }
                Err(e) => {
                    break e.to_string();
                }
            }
        };

        let _ = stream.sync_update_state().await;
        is_catching_up.store(false, Ordering::Relaxed);
        if !intentional_disconnect.load(Ordering::SeqCst) {
            pool.on_unexpected_transport_exit(
                &account_id,
                Some(&intentional_disconnect),
                &stream_err,
            )
            .await;
        }
    })
}

pub fn ensure_updates_loop_running(pool: &Arc<MtprotoPool>, account_id: &str) -> bool {
    let needs_respawn = {
        let Ok(guard) = pool.clients.read() else {
            return false;
        };
        match guard.get(account_id) {
            Some(entry) => {
                let upd_alive = entry
                    .updates_task
                    .as_ref()
                    .is_some_and(|t| !t.is_finished());
                let run_alive = entry
                    .runner_task
                    .as_ref()
                    .is_some_and(|t| !t.is_finished());
                if upd_alive && run_alive {
                    return true;
                }
                Some(entry.info.clone())
            }
            None => None,
        }
    };

    let acc_opt = needs_respawn.or_else(|| config_repo::get_account(&pool.db, account_id).ok().flatten());
    let Some(acc_info) = acc_opt else {
        return false;
    };

    let pool_bg = Arc::clone(pool);
    tokio::spawn(async move {
        let _ = pool_bg.connect_saved_account(acc_info, false, 0).await;
    });
    true
}

fn peer_id_from_dialog_peer(dp: &tl::enums::DialogPeer) -> Option<String> {
    match dp {
        tl::enums::DialogPeer::Peer(p) => Some(peer_id_from_tl_peer(&p.peer)),
        tl::enums::DialogPeer::Community(c) => Some(format!("-100{}", c.community_id)),
        tl::enums::DialogPeer::Folder(_) => None,
    }
}

fn peer_id_from_notify_peer(np: &tl::enums::NotifyPeer) -> Option<String> {
    match np {
        tl::enums::NotifyPeer::Peer(p) => Some(peer_id_from_tl_peer(&p.peer)),
        tl::enums::NotifyPeer::NotifyForumTopic(t) => Some(peer_id_from_tl_peer(&t.peer)),
        tl::enums::NotifyPeer::NotifyCommunity(c) => Some(format!("-100{}", c.community_id)),
        _ => None,
    }
}

fn send_message_action_str(action: &tl::enums::SendMessageAction) -> &'static str {
    match action {
        tl::enums::SendMessageAction::SendMessageCancelAction => "cancel",
        tl::enums::SendMessageAction::SendMessageRecordVideoAction => "record_video",
        tl::enums::SendMessageAction::SendMessageUploadVideoAction(_) => "upload_video",
        tl::enums::SendMessageAction::SendMessageRecordAudioAction => "record_audio",
        tl::enums::SendMessageAction::SendMessageUploadAudioAction(_) => "upload_audio",
        tl::enums::SendMessageAction::SendMessageUploadPhotoAction(_) => "upload_photo",
        tl::enums::SendMessageAction::SendMessageUploadDocumentAction(_) => "upload_document",
        tl::enums::SendMessageAction::SendMessageGeoLocationAction => "geo",
        tl::enums::SendMessageAction::SendMessageChooseContactAction => "contact",
        tl::enums::SendMessageAction::SendMessageGamePlayAction => "game",
        tl::enums::SendMessageAction::SendMessageRecordRoundAction => "record_round",
        tl::enums::SendMessageAction::SendMessageUploadRoundAction(_) => "upload_round",
        tl::enums::SendMessageAction::SendMessageChooseStickerAction => "choose_sticker",
        _ => "typing",
    }
}

pub fn handle_raw_update_with_pool(
    pool: &Arc<MtprotoPool>,
    account_id: &str,
    update: &tl::enums::Update,
    lookup: &TlPeerLookup,
    is_catch_up: bool,
) {
    match update {
        tl::enums::Update::NewMessage(u) => {
            if let Some(item) =
                handle_new_message_logic(pool, account_id, &u.message, lookup, is_catch_up)
            {
                if !is_catch_up {
                    maybe_spawn_auto_download(pool, account_id, &item);
                }
            }
        }
        tl::enums::Update::NewChannelMessage(u) => {
            if let Some(item) =
                handle_new_message_logic(pool, account_id, &u.message, lookup, is_catch_up)
            {
                if !is_catch_up {
                    maybe_spawn_auto_download(pool, account_id, &item);
                }
            }
        }
        other => {
            handle_raw_update_logic(pool, account_id, other, lookup, is_catch_up);
        }
    }
}

pub fn should_auto_download_incoming(
    cfg: &AppConfig,
    chat_id: &str,
    item: &MessageItem,
    is_channel_dialog: bool,
) -> bool {
    if item.is_outgoing || item.is_service.unwrap_or(false) {
        return false;
    }
    let Some(ref media_type) = item.media_type else {
        return false;
    };
    let auto = cfg.auto_download.clone().unwrap_or_default();
    if !auto.enabled {
        return false;
    }

    let is_channel = is_channel_dialog || (chat_id.starts_with("-100") && item.is_channel_post.unwrap_or(false));
    let is_group = !is_channel && chat_id.starts_with('-');
    let is_private = !is_channel && !is_group;
    let size_bytes = item.media_file_size.unwrap_or(0);

    match media_type.as_str() {
        "photo" | "image" => {
            let allowed = if is_private {
                auto.photos_in_private
            } else if is_group {
                auto.photos_in_groups
            } else {
                auto.photos_in_channels
            };
            let max_bytes = (auto.max_photo_size_mb.max(1) as u64) * 1024 * 1024;
            allowed && (size_bytes == 0 || size_bytes <= max_bytes)
        }
        "video" | "round_video" | "gif" => {
            let allowed = if is_private {
                auto.videos_in_private
            } else if is_group {
                auto.videos_in_groups
            } else {
                auto.videos_in_channels
            };
            let max_bytes = (auto.max_video_size_mb.max(1) as u64) * 1024 * 1024;
            allowed && (size_bytes == 0 || size_bytes <= max_bytes)
        }
        "document" | "file" | "audio" | "voice" => {
            let allowed = if is_private {
                auto.files_in_private
            } else if is_group {
                auto.files_in_groups
            } else {
                auto.files_in_channels
            };
            let max_bytes = (auto.max_file_size_mb.max(1) as u64) * 1024 * 1024;
            allowed && (size_bytes == 0 || size_bytes <= max_bytes)
        }
        _ => false,
    }
}

fn maybe_spawn_auto_download(pool: &Arc<MtprotoPool>, account_id: &str, item: &MessageItem) {
    let cfg = config_repo::get_config(&pool.db).unwrap_or_default();
    let is_channel_dialog = dialogs_repo::get_dialog(&pool.db, account_id, &item.chat_id)
        .ok()
        .flatten()
        .is_some_and(|d| d.is_channel && !d.is_group);
    if !should_auto_download_incoming(&cfg, &item.chat_id, item, is_channel_dialog) {
        return;
    }
    if pool.get_connected_client(account_id).is_err() {
        return;
    }
    let pool_bg = Arc::clone(pool);
    let acc_bg = account_id.to_string();
    let chat_bg = item.chat_id.clone();
    let msg_id = item.id;
    tokio::spawn(async move {
        let _ = media_transfer::download_media(&pool_bg, &acc_bg, &chat_bg, msg_id, false).await;
    });
}

pub fn handle_raw_update_logic(
    pool: &MtprotoPool,
    account_id: &str,
    update: &tl::enums::Update,
    lookup: &TlPeerLookup,
    is_catch_up: bool,
) {
    match update {
        tl::enums::Update::NewMessage(u) => {
            handle_new_message_logic(pool, account_id, &u.message, lookup, is_catch_up);
        }
        tl::enums::Update::NewChannelMessage(u) => {
            handle_new_message_logic(pool, account_id, &u.message, lookup, is_catch_up);
        }
        tl::enums::Update::EditMessage(u) => {
            handle_edit_message_logic(pool, account_id, &u.message, lookup);
        }
        tl::enums::Update::EditChannelMessage(u) => {
            handle_edit_message_logic(pool, account_id, &u.message, lookup);
        }
        tl::enums::Update::DeleteMessages(u) => {
            handle_delete_messages_logic(pool, account_id, None, &u.messages);
        }
        tl::enums::Update::DeleteChannelMessages(u) => {
            handle_delete_messages_logic(pool, account_id, Some(u.channel_id), &u.messages);
        }
        tl::enums::Update::ReadHistoryInbox(u) => {
            let chat_id = peer_id_from_tl_peer(&u.peer);
            handle_read_inbox(pool, account_id, &chat_id, u.max_id, u.still_unread_count);
        }
        tl::enums::Update::ReadChannelInbox(u) => {
            let chat_id = format!("-100{}", u.channel_id);
            handle_read_inbox(pool, account_id, &chat_id, u.max_id, u.still_unread_count);
        }
        tl::enums::Update::DialogUnreadMark(u) => {
            if let Some(chat_id) = peer_id_from_dialog_peer(&u.peer) {
                let count = if u.unread { 1 } else { 0 };
                handle_read_inbox(pool, account_id, &chat_id, 0, count);
            }
        }
        tl::enums::Update::ReadHistoryOutbox(u) => {
            let chat_id = peer_id_from_tl_peer(&u.peer);
            handle_read_outbox(pool, account_id, &chat_id, u.max_id);
        }
        tl::enums::Update::ReadChannelOutbox(u) => {
            let chat_id = format!("-100{}", u.channel_id);
            handle_read_outbox(pool, account_id, &chat_id, u.max_id);
        }
        tl::enums::Update::DialogPinned(u) => {
            if let Some(chat_id) = peer_id_from_dialog_peer(&u.peer) {
                let _ = dialogs_repo::update_dialog_pinned(&pool.db, account_id, &chat_id, u.pinned);
                if let Ok(dialogs) = dialogs_repo::get_cached_dialogs(&pool.db, account_id, Some(200)) {
                    pool.emit_event(
                        "telegram:dialogs-updated",
                        json!({ "accountId": account_id, "dialogs": dialogs }),
                    );
                }
            }
        }
        tl::enums::Update::NotifySettings(u) => {
            if let Some(chat_id) = peer_id_from_notify_peer(&u.peer) {
                if let Some(muted) = is_notify_settings_muted(&u.notify_settings) {
                    let _ = dialogs_repo::update_dialog_muted(&pool.db, account_id, &chat_id, muted);
                    let mute_payload = json!({
                        "accountId": account_id,
                        "chatId": chat_id,
                        "isMuted": muted,
                    });
                    pool.emit_event("telegram:dialog-mute", mute_payload.clone());
                    pool.emit_event("telegram:dialog-mute-updated", mute_payload.clone());
                    pool.emit_event("telegram:chat-mute-toggled", mute_payload);
                }
            }
        }
        tl::enums::Update::UserStatus(u) => {
            let uid = u.user_id.to_string();
            let user_status = map_user_status(Some(&u.status), false);
            pool.emit_event(
                "telegram:user-status",
                json!({
                    "accountId": account_id,
                    "userId": uid,
                    "userStatus": user_status,
                }),
            );
            pool.emit_event(
                "telegram:user-status-changed",
                json!({
                    "accountId": account_id,
                    "userId": uid,
                    "status": user_status.status,
                    "userStatus": user_status,
                }),
            );
            record_activity_status(pool, account_id, &uid, &user_status.status);
        }
        tl::enums::Update::UserName(u) => {
            let uid = u.user_id.to_string();
            let full_name = format!("{} {}", u.first_name, u.last_name).trim().to_string();
            let username = u
                .usernames
                .first()
                .map(|un| match un {
                    tl::enums::Username::Username(inner) => inner.username.clone(),
                });

            if uid == account_id {
                if let Ok(mut cfg) = config_repo::get_config(&pool.db) {
                    for acc in &mut cfg.accounts {
                        if acc.id == account_id {
                            acc.first_name = u.first_name.clone();
                            acc.last_name = if u.last_name.is_empty() {
                                None
                            } else {
                                Some(u.last_name.clone())
                            };
                            if let Some(ref un) = username {
                                acc.username = Some(un.clone());
                            }
                            let safe = sanitize_account_info(acc);
                            pool.emit_event("telegram:account-updated", json!({ "account": safe }));
                        }
                    }
                    let _ = config_repo::save_config(&pool.db, &cfg);
                }
            } else {
                inspect_user_name_change(pool, account_id, &uid, &full_name, username.as_deref());
            }
        }
        tl::enums::Update::User(u) => {
            let uid = u.user_id.to_string();
            if let Some(user) = lookup.users.get(&u.user_id) {
                let full_name = format_user_name(user);
                let avatar_url = user
                    .photo
                    .as_ref()
                    .and_then(extract_stripped_thumb_from_user_photo);
                if uid == account_id {
                    if let Ok(mut cfg) = config_repo::get_config(&pool.db) {
                        for acc in &mut cfg.accounts {
                            if acc.id == account_id {
                                acc.first_name = user
                                    .first_name
                                    .clone()
                                    .unwrap_or_else(|| acc.first_name.clone());
                                acc.last_name = user.last_name.clone();
                                acc.username = user.username.clone();
                                acc.is_premium = Some(user.premium);
                                if let Some(ref av) = avatar_url {
                                    acc.avatar_url = Some(av.clone());
                                }
                                let safe = sanitize_account_info(acc);
                                pool.emit_event(
                                    "telegram:account-updated",
                                    json!({ "account": safe }),
                                );
                                if let Some(ref av) = avatar_url {
                                    pool.emit_event(
                                        "telegram:user-avatar-updated",
                                        json!({
                                            "accountId": account_id,
                                            "userId": account_id,
                                            "avatarUrl": av,
                                        }),
                                    );
                                }
                            }
                        }
                        let _ = config_repo::save_config(&pool.db, &cfg);
                    }
                } else {
                    let photo_id = user.photo.as_ref().and_then(|p| match p {
                        tl::enums::UserProfilePhoto::Photo(ph) => Some(ph.photo_id.to_string()),
                        tl::enums::UserProfilePhoto::Empty => None,
                    });
                    inspect_user_name_change(
                        pool,
                        account_id,
                        &uid,
                        &full_name,
                        user.username.as_deref(),
                    );
                    if let Some(ref av) = avatar_url {
                        pool.emit_event(
                            "telegram:user-avatar-updated",
                            json!({
                                "accountId": account_id,
                                "userId": uid,
                                "avatarUrl": av,
                                "photoId": photo_id,
                            }),
                        );
                    } else if matches!(user.photo, Some(tl::enums::UserProfilePhoto::Empty)) {
                        pool.emit_event(
                            "telegram:user-avatar-updated",
                            json!({
                                "accountId": account_id,
                                "userId": uid,
                                "avatarUrl": Value::Null,
                            }),
                        );
                    }
                }
            }
        }
        tl::enums::Update::DraftMessage(u) => {
            let chat_id = peer_id_from_tl_peer(&u.peer);
            let draft = map_tl_draft(&u.draft);
            if let Ok(Some(mut dlg)) = dialogs_repo::get_dialog(&pool.db, account_id, &chat_id) {
                dlg.draft = draft.clone();
                let _ = dialogs_repo::upsert_dialogs(&pool.db, account_id, &[dlg]);
            }
            pool.emit_event(
                "telegram:draft-updated",
                json!({
                    "accountId": account_id,
                    "chatId": chat_id,
                    "draft": draft,
                }),
            );
        }
        tl::enums::Update::MessageReactions(u) => {
            let chat_id = peer_id_from_tl_peer(&u.peer);
            let reactions = map_reactions(&u.reactions).unwrap_or_default();
            pool.emit_event(
                "telegram:reaction-updated",
                json!({
                    "accountId": account_id,
                    "chatId": chat_id,
                    "messageId": u.msg_id,
                    "reactions": reactions,
                    "date": chrono::Utc::now().timestamp(),
                }),
            );
        }
        tl::enums::Update::UserTyping(u) => {
            let chat_id = u.user_id.to_string();
            emit_typing_or_draft(pool, account_id, &chat_id, &chat_id, u.top_msg_id, &u.action);
        }
        tl::enums::Update::ChatUserTyping(u) => {
            let chat_id = format!("-{}", u.chat_id);
            let user_id = peer_id_from_tl_peer(&u.from_id);
            emit_typing_or_draft(pool, account_id, &chat_id, &user_id, None, &u.action);
        }
        tl::enums::Update::ChannelUserTyping(u) => {
            let chat_id = format!("-100{}", u.channel_id);
            let user_id = peer_id_from_tl_peer(&u.from_id);
            emit_typing_or_draft(pool, account_id, &chat_id, &user_id, u.top_msg_id, &u.action);
        }
        tl::enums::Update::FolderPeers(u) => {
            for tl::enums::FolderPeer::Peer(fp) in &u.folder_peers {
                let cid = peer_id_from_tl_peer(&fp.peer);
                if let Ok(Some(mut dlg)) = dialogs_repo::get_dialog(&pool.db, account_id, &cid) {
                    dlg.folder_id = Some(fp.folder_id);
                    let _ = dialogs_repo::upsert_dialogs(&pool.db, account_id, &[dlg]);
                }
            }
            let dialogs = dialogs_repo::get_cached_dialogs(&pool.db, account_id, Some(200))
                .unwrap_or_default();
            pool.emit_event(
                "telegram:dialogs-updated",
                json!({ "accountId": account_id, "dialogs": dialogs }),
            );
        }
        tl::enums::Update::PinnedMessages(u) => {
            let chat_id = peer_id_from_tl_peer(&u.peer);
            pool.emit_event(
                "telegram:pinned-messages-updated",
                json!({
                    "accountId": account_id,
                    "chatId": chat_id,
                    "pinned": u.pinned,
                    "messageIds": u.messages,
                }),
            );
        }
        tl::enums::Update::PinnedChannelMessages(u) => {
            let chat_id = format!("-100{}", u.channel_id);
            pool.emit_event(
                "telegram:pinned-messages-updated",
                json!({
                    "accountId": account_id,
                    "chatId": chat_id,
                    "pinned": u.pinned,
                    "messageIds": u.messages,
                }),
            );
        }
        tl::enums::Update::Chat(u) => {
            let chat_id = format!("-{}", u.chat_id);
            if let Some(chat) = lookup.chats.get(&u.chat_id) {
                if let Ok(Some(mut dlg)) = dialogs_repo::get_dialog(&pool.db, account_id, &chat_id) {
                    if let tl::enums::Chat::Chat(c) = chat {
                        dlg.title = c.title.clone();
                        if let Some(av) = extract_stripped_thumb_from_chat_photo(&c.photo) {
                            dlg.avatar_url = Some(av);
                        }
                    }
                    let _ = dialogs_repo::upsert_dialogs(&pool.db, account_id, &[dlg]);
                }
            }
            let dialogs = dialogs_repo::get_cached_dialogs(&pool.db, account_id, Some(200))
                .unwrap_or_default();
            pool.emit_event(
                "telegram:dialogs-updated",
                json!({ "accountId": account_id, "dialogs": dialogs }),
            );
        }
        tl::enums::Update::Channel(u) => {
            let chat_id = format!("-100{}", u.channel_id);
            if let Some(chat) = lookup.chats.get(&u.channel_id) {
                if let Ok(Some(mut dlg)) = dialogs_repo::get_dialog(&pool.db, account_id, &chat_id) {
                    if let tl::enums::Chat::Channel(c) = chat {
                        dlg.title = c.title.clone();
                        dlg.username = c.username.clone();
                        if let Some(av) = extract_stripped_thumb_from_chat_photo(&c.photo) {
                            dlg.avatar_url = Some(av);
                        }
                    }
                    let _ = dialogs_repo::upsert_dialogs(&pool.db, account_id, &[dlg]);
                }
            }
            let dialogs = dialogs_repo::get_cached_dialogs(&pool.db, account_id, Some(200))
                .unwrap_or_default();
            pool.emit_event(
                "telegram:dialogs-updated",
                json!({ "accountId": account_id, "dialogs": dialogs }),
            );
        }
        tl::enums::Update::PhoneCall(u) => {
            pool.emit_event(
                "telegram:phone-call",
                json!({
                    "accountId": account_id,
                    "phoneCall": serde_json::to_value(&u.phone_call).ok(),
                }),
            );
        }
        tl::enums::Update::Encryption(u) => {
            pool.emit_event(
                "telegram:secret-chat-updated",
                json!({
                    "accountId": account_id,
                    "chat": serde_json::to_value(&u.chat).ok(),
                    "date": u.date,
                }),
            );
        }
        tl::enums::Update::NewEncryptedMessage(u) => {
            pool.emit_event(
                "telegram:new-encrypted-message",
                json!({
                    "accountId": account_id,
                    "message": serde_json::to_value(&u.message).ok(),
                    "qts": u.qts,
                }),
            );
        }
        _ => {}
    }
}

fn emit_typing_or_draft(
    pool: &MtprotoPool,
    account_id: &str,
    chat_id: &str,
    user_id: &str,
    thread_id: Option<i32>,
    action: &tl::enums::SendMessageAction,
) {
    match action {
        tl::enums::SendMessageAction::SendMessageTextDraftAction(d) => {
            let (text, entities) = match &d.text {
                tl::enums::TextWithEntities::Entities(t) => {
                    (t.text.clone(), map_tl_entities(&t.entities))
                }
            };
            pool.emit_event(
                "telegram:streaming-draft",
                json!({
                    "accountId": account_id,
                    "chatId": chat_id,
                    "userId": user_id,
                    "threadId": thread_id,
                    "draftId": d.random_id.to_string(),
                    "text": text,
                    "entities": entities,
                    "stopped": false,
                    "canStop": d.can_stop,
                    "keepOnStop": d.keep_on_stop,
                }),
            );
        }
        tl::enums::SendMessageAction::SendMessageStopDraftAction(d) => {
            pool.emit_event(
                "telegram:streaming-draft",
                json!({
                    "accountId": account_id,
                    "chatId": chat_id,
                    "userId": user_id,
                    "threadId": thread_id,
                    "draftId": d.random_id.to_string(),
                    "stopped": true,
                }),
            );
        }
        other => {
            pool.emit_event(
                "telegram:user-typing",
                json!({
                    "accountId": account_id,
                    "chatId": chat_id,
                    "userId": user_id,
                    "status": send_message_action_str(other),
                    "threadId": thread_id,
                }),
            );
        }
    }
}

fn resolve_message_chat_id(msg: &tl::enums::Message) -> Option<String> {
    match msg {
        tl::enums::Message::Empty(m) => m.peer_id.as_ref().map(peer_id_from_tl_peer),
        tl::enums::Message::Message(m) => Some(peer_id_from_tl_peer(&m.peer_id)),
        tl::enums::Message::Service(m) => Some(peer_id_from_tl_peer(&m.peer_id)),
    }
}

pub fn handle_new_message_logic(
    pool: &MtprotoPool,
    account_id: &str,
    raw_msg: &tl::enums::Message,
    lookup: &TlPeerLookup,
    is_catch_up: bool,
) -> Option<MessageItem> {
    let chat_id = resolve_message_chat_id(raw_msg)?;
    let is_self = chat_id == account_id;
    let empty_map = HashMap::new();
    let read_outbox = pool.get_read_outbox_max_id(account_id, &chat_id);

    let item = map_tl_message_to_item(
        raw_msg,
        account_id,
        &chat_id,
        lookup,
        &empty_map,
        is_self,
        read_outbox,
    )?;

    pool.cache_raw_message(account_id, &chat_id, raw_msg);
    pool.update_top_message_id(account_id, &chat_id, item.id);
    let _ = messages_repo::upsert_messages(&pool.db, account_id, &chat_id, std::slice::from_ref(&item));

    // Update dialogs cache while strictly enforcing the unread_sync invariant:
    // Outgoing messages NEVER increment unread_count!
    let preview_text = if !item.text.is_empty() {
        item.text.clone()
    } else if let Some(ref mt) = item.media_type {
        format!("[{mt}]")
    } else {
        String::new()
    };
    let msg_date_ms = item.date * 1000;

    if let Ok(Some(mut dlg)) = dialogs_repo::get_dialog(&pool.db, account_id, &chat_id) {
        dlg.last_message_text = Some(preview_text);
        dlg.last_message_entities = item.entities.clone();
        dlg.last_message_date = Some(msg_date_ms);
        dlg.last_message_id = Some(item.id);
        dlg.last_message_is_outgoing = Some(item.is_outgoing);
        dlg.last_message_read = item.is_read;
        if !item.is_outgoing && !is_self {
            dlg.unread_count = dlg.unread_count.saturating_add(1);
        }
        let _ = dialogs_repo::upsert_dialogs(&pool.db, account_id, &[dlg]);
    } else {
        let is_channel = chat_id.starts_with("-100");
        let is_group = chat_id.starts_with('-') && !is_channel;
        let is_user = !chat_id.starts_with('-');
        let title = item
            .sender_name
            .clone()
            .filter(|s| !s.is_empty())
            .unwrap_or_else(|| format!("Chat {chat_id}"));
        let new_dlg = DialogItem {
            id: chat_id.clone(),
            account_id: account_id.to_string(),
            title,
            unread_count: if !item.is_outgoing && !is_self { 1 } else { 0 },
            is_user,
            is_group,
            is_channel,
            is_broadcast: Some(is_channel),
            is_bot: false,
            is_pinned: false,
            last_message_text: Some(preview_text),
            last_message_entities: item.entities.clone(),
            last_message_date: Some(msg_date_ms),
            last_message_id: Some(item.id),
            last_message_is_outgoing: Some(item.is_outgoing),
            last_message_read: item.is_read,
            ..Default::default()
        };
        let _ = dialogs_repo::upsert_dialogs(&pool.db, account_id, &[new_dlg]);
    }

    pool.emit_event(
        "telegram:new-message",
        json!({
            "accountId": account_id,
            "chatId": chat_id,
            "message": item,
            "isCatchUp": is_catch_up,
        }),
    );

    if item.action_type.as_deref() == Some("message_pinned") {
        pool.emit_event(
            "telegram:pinned-messages-updated",
            json!({
                "accountId": account_id,
                "chatId": chat_id,
                "actionData": item.action_data,
            }),
        );
    }

    Some(item)
}

pub fn handle_edit_message_logic(
    pool: &MtprotoPool,
    account_id: &str,
    raw_msg: &tl::enums::Message,
    lookup: &TlPeerLookup,
) -> Option<MessageItem> {
    let chat_id = resolve_message_chat_id(raw_msg)?;
    let is_self = chat_id == account_id;
    let empty_map = HashMap::new();
    let read_outbox = pool.get_read_outbox_max_id(account_id, &chat_id);

    let mut item = map_tl_message_to_item(
        raw_msg,
        account_id,
        &chat_id,
        lookup,
        &empty_map,
        is_self,
        read_outbox,
    )?;

    let cfg = config_repo::get_config(&pool.db).unwrap_or_default();
    let edit_date = item.edit_date.unwrap_or_else(|| chrono::Utc::now().timestamp());
    if let Ok(Some(audited)) = audit_repo::record_message_edit(
        &pool.db,
        &cfg,
        account_id,
        &chat_id,
        item.id,
        &item.text,
        edit_date,
        item.entities.clone(),
        Some(item.is_outgoing),
        item.sender_name.clone(),
    ) {
        item.edit_history = audited.edit_history;
    }

    pool.cache_raw_message(account_id, &chat_id, raw_msg);
    let _ = messages_repo::upsert_messages(&pool.db, account_id, &chat_id, std::slice::from_ref(&item));

    pool.emit_event(
        "telegram:message-edited",
        json!({
            "accountId": account_id,
            "chatId": chat_id,
            "message": item,
        }),
    );

    Some(item)
}

pub fn handle_delete_messages_logic(
    pool: &MtprotoPool,
    account_id: &str,
    channel_id: Option<i64>,
    message_ids: &[i32],
) {
    if message_ids.is_empty() {
        return;
    }
    let chat_id = match channel_id {
        Some(cid) => format!("-100{cid}"),
        None => message_ids
            .iter()
            .find_map(|&mid| {
                messages_repo::find_non_channel_chat_for_message(&pool.db, account_id, mid)
                    .ok()
                    .flatten()
            })
            .unwrap_or_default(),
    };

    let cfg = config_repo::get_config(&pool.db).unwrap_or_default();
    let keep_deleted = cfg.keep_deleted_messages_locally.unwrap_or(true);
    let now_sec = chrono::Utc::now().timestamp();

    if keep_deleted {
        let _ = audit_repo::record_message_delete(&pool.db, &cfg, account_id, &chat_id, message_ids);
    }

    pool.emit_event(
        "telegram:message-deleted",
        json!({
            "accountId": account_id,
            "chatId": chat_id,
            "messageIds": message_ids,
            "isDeletedLocally": keep_deleted,
            "deletedAt": now_sec,
        }),
    );
}

fn handle_read_inbox(
    pool: &MtprotoPool,
    account_id: &str,
    chat_id: &str,
    max_id: i32,
    still_unread_count: i32,
) {
    let clean_count = still_unread_count.max(0);
    let _ = dialogs_repo::update_dialog_unread(
        &pool.db,
        account_id,
        chat_id,
        clean_count,
        if max_id > 0 { Some(max_id) } else { None },
    );
    pool.emit_event(
        "telegram:read-history",
        json!({
            "accountId": account_id,
            "chatId": chat_id,
            "maxId": max_id,
            "stillUnreadCount": clean_count,
        }),
    );
    pool.emit_event(
        "telegram:unread-count",
        json!({
            "accountId": account_id,
            "chatId": chat_id,
            "unreadCount": clean_count,
            "maxId": max_id,
        }),
    );
}

fn handle_read_outbox(pool: &MtprotoPool, account_id: &str, chat_id: &str, max_id: i32) {
    pool.set_read_outbox_max_id(account_id, chat_id, max_id);
    if let Ok(Some(mut dlg)) = dialogs_repo::get_dialog(&pool.db, account_id, chat_id) {
        dlg.read_outbox_max_id = Some(dlg.read_outbox_max_id.unwrap_or(0).max(max_id));
        if let Some(last_id) = dlg.last_message_id {
            dlg.last_message_read = Some(last_id <= max_id);
        }
        let _ = dialogs_repo::upsert_dialogs(&pool.db, account_id, &[dlg]);
    }
    pool.emit_event(
        "telegram:read-outbox",
        json!({
            "accountId": account_id,
            "chatId": chat_id,
            "maxId": max_id,
        }),
    );
}

fn record_activity_status(pool: &MtprotoPool, account_id: &str, user_id: &str, status: &str) {
    if user_id == account_id {
        return;
    }
    let cfg = config_repo::get_config(&pool.db).unwrap_or_default();
    if cfg.activity_tracker_enabled == Some(false) {
        return;
    }
    if cfg
        .ignored_user_tracking_ids
        .as_ref()
        .is_some_and(|list| list.iter().any(|id| mappers::is_peer_match(id, user_id)))
    {
        return;
    }
    let now_sec = chrono::Utc::now().timestamp();
    let _ = activity_repo::record_status_transition(&pool.db, account_id, user_id, status, now_sec);
}

fn inspect_user_name_change(
    pool: &MtprotoPool,
    account_id: &str,
    user_id: &str,
    new_name: &str,
    new_username: Option<&str>,
) {
    if user_id == account_id || new_name.is_empty() {
        return;
    }
    let cfg = config_repo::get_config(&pool.db).unwrap_or_default();
    if cfg.profile_change_auditor_enabled == Some(false) {
        return;
    }
    let now_sec = chrono::Utc::now().timestamp();
    let prev = activity_repo::get_user_snapshot(&pool.db, account_id, user_id)
        .ok()
        .flatten();

    if let Some(ref old_snap) = prev {
        if !old_snap.name.is_empty() && old_snap.name != new_name {
            let excluded = pool
                .clock_tracker
                .record_and_check(&pool.db, account_id, user_id, &old_snap.name, new_name)
                .unwrap_or(false);
            if !excluded {
                let ev = ContactChangeEvent {
                    id: format!("chg_name_{now_sec}_{user_id}"),
                    account_id: account_id.to_string(),
                    user_id: user_id.to_string(),
                    timestamp: now_sec,
                    change_type: "name_change".to_string(),
                    title: "Name Changed".to_string(),
                    old_value: Some(old_snap.name.clone()),
                    new_value: Some(new_name.to_string()),
                    user_name: Some(new_name.to_string()),
                    user_username: new_username.map(str::to_string),
                    ..Default::default()
                };
                let _ = activity_repo::record_contact_change(&pool.db, account_id, &ev);
                let payload = json!({ "accountId": account_id, "event": ev });
                pool.emit_event("telegram:contact-change-detected", payload.clone());
                pool.emit_event("telegram:contact-changes", payload);
            } else {
                pool.emit_event(
                    "telegram:user-tracking-changed",
                    json!({ "accountId": account_id, "userId": user_id, "ignored": true }),
                );
            }
        }
    }

    let snap = UserSnapshot {
        id: user_id.to_string(),
        name: new_name.to_string(),
        username: new_username.map(str::to_string),
        updated_at: now_sec,
        ..prev.unwrap_or_default()
    };
    let _ = activity_repo::upsert_user_snapshot(&pool.db, account_id, &snap);
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::Value;
    use crate::models::{AccountInfo, AccountStatus};
    use crate::net::proxy::ProxyManager;
    use crate::net::warp::WarpManager;
    use crate::security::ipc_guard::IpcSecurityFilter;
    use crate::storage::activity_repo::ClockExclusionTracker;
    use crate::storage::db::SqliteDb;
    use crate::storage::locator::DataPaths;
    use std::sync::Mutex;

    fn make_test_pool() -> (Arc<MtprotoPool>, Arc<Mutex<Vec<(String, Value)>>>) {
        let db = Arc::new(SqliteDb::open_in_memory().unwrap());
        config_repo::upsert_account(
            &db,
            &AccountInfo {
                id: "1001".to_string(),
                first_name: "Tester".to_string(),
                status: AccountStatus::Connected,
                ..Default::default()
            },
        )
        .unwrap();
        let base = std::env::temp_dir().join(format!("guidegram_upd_test_{}", std::process::id()));
        let paths = DataPaths::from_data_dir(base);
        let pool = MtprotoPool::new(
            db,
            paths,
            Arc::new(ProxyManager::new()),
            Arc::new(WarpManager::new()),
            Arc::new(IpcSecurityFilter::new()),
            Arc::new(ClockExclusionTracker::new()),
        );
        let events = Arc::new(Mutex::new(Vec::new()));
        let events_clone = Arc::clone(&events);
        pool.set_emitter(Arc::new(move |ev, val| {
            events_clone.lock().unwrap().push((ev.to_string(), val));
        }));
        (pool, events)
    }

    #[test]
    fn test_unread_sync_outgoing_never_increments_unread_count() {
        let (pool, events) = make_test_pool();
        let lookup = TlPeerLookup::from_vecs(vec![], vec![]);

        // Seed dialog with unread_count = 2
        dialogs_repo::upsert_dialogs(
            &pool.db,
            "1001",
            &[DialogItem {
                id: "555".to_string(),
                account_id: "1001".to_string(),
                title: "Peer".to_string(),
                unread_count: 2,
                is_user: true,
                ..Default::default()
            }],
        )
        .unwrap();

        // Outgoing message (out = true) must NOT increment unread_count
        let outgoing_msg = tl::enums::Message::Message(tl::types::Message {
            out: true,
            mentioned: false,
            media_unread: false,
            silent: false,
            post: false,
            from_scheduled: false,
            legacy: false,
            edit_hide: false,
            pinned: false,
            noforwards: false,
            invert_media: false,
            offline: false,
            video_processing_pending: false,
            paid_suggested_post_stars: false,
            paid_suggested_post_ton: false,
            id: 50,
            from_id: None,
            from_boosts_applied: None,
            from_rank: None,
            peer_id: tl::enums::Peer::User(tl::types::PeerUser { user_id: 555 }),
            saved_peer_id: None,
            fwd_from: None,
            via_bot_id: None,
            via_business_bot_id: None,
            guestchat_via_from: None,
            reply_to: None,
            date: 1700000000,
            message: "Outgoing reply".to_string(),
            media: None,
            reply_markup: None,
            entities: None,
            views: None,
            forwards: None,
            replies: None,
            edit_date: None,
            post_author: None,
            grouped_id: None,
            reactions: None,
            restriction_reason: None,
            ttl_period: None,
            quick_reply_shortcut_id: None,
            effect: None,
            factcheck: None,
            report_delivery_until_date: None,
            paid_message_stars: None,
            suggested_post: None,
            schedule_repeat_period: None,
            summary_from_language: None,
            rich_message: None,
            transcribed: false,
            transcription_timestamps: None,
        });

        handle_new_message_logic(&pool, "1001", &outgoing_msg, &lookup, false);
        let dlg_after_out = dialogs_repo::get_dialog(&pool.db, "1001", "555")
            .unwrap()
            .unwrap();
        assert_eq!(dlg_after_out.unread_count, 2);

        // Brand new dialog created from an outgoing message must start at unread_count = 0
        let new_out_msg = tl::enums::Message::Message(tl::types::Message {
            out: true,
            mentioned: false,
            media_unread: false,
            silent: false,
            post: false,
            from_scheduled: false,
            legacy: false,
            edit_hide: false,
            pinned: false,
            noforwards: false,
            invert_media: false,
            offline: false,
            video_processing_pending: false,
            paid_suggested_post_stars: false,
            paid_suggested_post_ton: false,
            id: 51,
            from_id: None,
            from_boosts_applied: None,
            from_rank: None,
            peer_id: tl::enums::Peer::User(tl::types::PeerUser { user_id: 777 }),
            saved_peer_id: None,
            fwd_from: None,
            via_bot_id: None,
            via_business_bot_id: None,
            guestchat_via_from: None,
            reply_to: None,
            date: 1700000001,
            message: "First outgoing".to_string(),
            media: None,
            reply_markup: None,
            entities: None,
            views: None,
            forwards: None,
            replies: None,
            edit_date: None,
            post_author: None,
            grouped_id: None,
            reactions: None,
            restriction_reason: None,
            ttl_period: None,
            quick_reply_shortcut_id: None,
            effect: None,
            factcheck: None,
            report_delivery_until_date: None,
            paid_message_stars: None,
            suggested_post: None,
            schedule_repeat_period: None,
            summary_from_language: None,
            rich_message: None,
            transcribed: false,
            transcription_timestamps: None,
        });
        handle_new_message_logic(&pool, "1001", &new_out_msg, &lookup, false);
        let new_dlg = dialogs_repo::get_dialog(&pool.db, "1001", "777")
            .unwrap()
            .unwrap();
        assert_eq!(new_dlg.unread_count, 0);

        // Incoming message increments unread_count
        let incoming_msg = tl::enums::Message::Message(tl::types::Message {
            out: false,
            mentioned: false,
            media_unread: false,
            silent: false,
            post: false,
            from_scheduled: false,
            legacy: false,
            edit_hide: false,
            pinned: false,
            noforwards: false,
            invert_media: false,
            offline: false,
            video_processing_pending: false,
            paid_suggested_post_stars: false,
            paid_suggested_post_ton: false,
            id: 52,
            from_id: None,
            from_boosts_applied: None,
            from_rank: None,
            peer_id: tl::enums::Peer::User(tl::types::PeerUser { user_id: 555 }),
            saved_peer_id: None,
            fwd_from: None,
            via_bot_id: None,
            via_business_bot_id: None,
            guestchat_via_from: None,
            reply_to: None,
            date: 1700000002,
            message: "Incoming".to_string(),
            media: None,
            reply_markup: None,
            entities: None,
            views: None,
            forwards: None,
            replies: None,
            edit_date: None,
            post_author: None,
            grouped_id: None,
            reactions: None,
            restriction_reason: None,
            ttl_period: None,
            quick_reply_shortcut_id: None,
            effect: None,
            factcheck: None,
            report_delivery_until_date: None,
            paid_message_stars: None,
            suggested_post: None,
            schedule_repeat_period: None,
            summary_from_language: None,
            rich_message: None,
            transcribed: false,
            transcription_timestamps: None,
        });
        handle_new_message_logic(&pool, "1001", &incoming_msg, &lookup, false);
        let dlg_after_in = dialogs_repo::get_dialog(&pool.db, "1001", "555")
            .unwrap()
            .unwrap();
        assert_eq!(dlg_after_in.unread_count, 3);

        // Edit + delete audit recording + emitted events
        let edited_msg = tl::enums::Message::Message(tl::types::Message {
            out: false,
            mentioned: false,
            media_unread: false,
            silent: false,
            post: false,
            from_scheduled: false,
            legacy: false,
            edit_hide: false,
            pinned: false,
            noforwards: false,
            invert_media: false,
            offline: false,
            video_processing_pending: false,
            paid_suggested_post_stars: false,
            paid_suggested_post_ton: false,
            id: 52,
            from_id: None,
            from_boosts_applied: None,
            from_rank: None,
            peer_id: tl::enums::Peer::User(tl::types::PeerUser { user_id: 555 }),
            saved_peer_id: None,
            fwd_from: None,
            via_bot_id: None,
            via_business_bot_id: None,
            guestchat_via_from: None,
            reply_to: None,
            date: 1700000002,
            message: "Incoming edited".to_string(),
            media: None,
            reply_markup: None,
            entities: None,
            views: None,
            forwards: None,
            replies: None,
            edit_date: Some(1700000010),
            post_author: None,
            grouped_id: None,
            reactions: None,
            restriction_reason: None,
            ttl_period: None,
            quick_reply_shortcut_id: None,
            effect: None,
            factcheck: None,
            report_delivery_until_date: None,
            paid_message_stars: None,
            suggested_post: None,
            schedule_repeat_period: None,
            summary_from_language: None,
            rich_message: None,
            transcribed: false,
            transcription_timestamps: None,
        });
        handle_edit_message_logic(&pool, "1001", &edited_msg, &lookup);
        handle_delete_messages_logic(&pool, "1001", None, &[52]);

        let audit = audit_repo::get_audit_log(&pool.db, "1001", "555").unwrap();
        assert_eq!(audit.len(), 1);
        assert_eq!(audit[0].is_deleted_locally, Some(true));
        assert_eq!(audit[0].edit_history.as_ref().unwrap().len(), 1);

        let emitted = events.lock().unwrap();
        assert!(emitted.iter().any(|(name, _)| name == "telegram:new-message"));
        assert!(emitted.iter().any(|(name, _)| name == "telegram:message-edited"));
        assert!(emitted.iter().any(|(name, _)| name == "telegram:message-deleted"));
    }

    #[test]
    fn test_real_time_event_parity_updates() {
        let (pool, events) = make_test_pool();
        let lookup = TlPeerLookup::from_vecs(vec![], vec![]);

        dialogs_repo::upsert_dialogs(
            &pool.db,
            "1001",
            &[DialogItem {
                id: "555".to_string(),
                account_id: "1001".to_string(),
                title: "Peer".to_string(),
                is_user: true,
                ..Default::default()
            }],
        )
        .unwrap();

        // 1. UserStatus -> emits both telegram:user-status and telegram:user-status-changed
        let status_upd = tl::enums::Update::UserStatus(tl::types::UpdateUserStatus {
            user_id: 555,
            status: tl::enums::UserStatus::Online(tl::types::UserStatusOnline {
                expires: 1_800_000_000,
            }),
        });
        handle_raw_update_logic(&pool, "1001", &status_upd, &lookup, false);

        // 2. NotifySettings -> emits telegram:dialog-mute-updated and telegram:chat-mute-toggled
        let mute_upd = tl::enums::Update::NotifySettings(tl::types::UpdateNotifySettings {
            peer: tl::enums::NotifyPeer::Peer(tl::types::NotifyPeer {
                peer: tl::enums::Peer::User(tl::types::PeerUser { user_id: 555 }),
            }),
            notify_settings: tl::enums::PeerNotifySettings::Settings(
                tl::types::PeerNotifySettings {
                    show_previews: None,
                    silent: Some(true),
                    mute_until: Some(2_000_000_000),
                    ios_sound: None,
                    android_sound: None,
                    other_sound: None,
                    stories_muted: None,
                    stories_hide_sender: None,
                    stories_ios_sound: None,
                    stories_android_sound: None,
                    stories_other_sound: None,
                },
            ),
        });
        handle_raw_update_logic(&pool, "1001", &mute_upd, &lookup, false);

        // 3. FolderPeers -> emits telegram:dialogs-updated WITH non-empty dialogs array
        let folder_upd = tl::enums::Update::FolderPeers(tl::types::UpdateFolderPeers {
            folder_peers: vec![tl::enums::FolderPeer::Peer(tl::types::FolderPeer {
                peer: tl::enums::Peer::User(tl::types::PeerUser { user_id: 555 }),
                folder_id: 1,
            })],
            pts: 1,
            pts_count: 1,
        });
        handle_raw_update_logic(&pool, "1001", &folder_upd, &lookup, false);

        // 4. PinnedMessages & PinnedChannelMessages -> emits telegram:pinned-messages-updated
        let pin_upd = tl::enums::Update::PinnedChannelMessages(
            tl::types::UpdatePinnedChannelMessages {
                pinned: true,
                channel_id: 777,
                messages: vec![10, 11],
                pts: 2,
                pts_count: 1,
            },
        );
        handle_raw_update_logic(&pool, "1001", &pin_upd, &lookup, false);

        // 5. UserName change -> emits telegram:contact-change-detected
        activity_repo::upsert_user_snapshot(
            &pool.db,
            "1001",
            &UserSnapshot {
                id: "555".to_string(),
                name: "Old Name".to_string(),
                updated_at: 1700000000,
                ..Default::default()
            },
        )
        .unwrap();
        let uname_upd = tl::enums::Update::UserName(tl::types::UpdateUserName {
            user_id: 555,
            first_name: "New".to_string(),
            last_name: "Name".to_string(),
            usernames: vec![],
        });
        handle_raw_update_logic(&pool, "1001", &uname_upd, &lookup, false);

        let emitted = events.lock().unwrap();
        assert!(emitted.iter().any(|(n, p)| n == "telegram:user-status" && p["userId"] == "555"));
        assert!(emitted.iter().any(|(n, p)| n == "telegram:user-status-changed" && p["userId"] == "555"));
        assert!(emitted.iter().any(|(n, p)| n == "telegram:dialog-mute-updated" && p["isMuted"] == true));
        assert!(emitted.iter().any(|(n, p)| n == "telegram:chat-mute-toggled" && p["chatId"] == "555" && p["isMuted"] == true));
        assert!(emitted.iter().any(|(n, p)| n == "telegram:dialogs-updated" && p["dialogs"].is_array() && !p["dialogs"].as_array().unwrap().is_empty()));
        assert!(emitted.iter().any(|(n, p)| n == "telegram:pinned-messages-updated" && p["chatId"] == "-100777"));
        assert!(emitted.iter().any(|(n, p)| n == "telegram:contact-change-detected" && p["event"]["userId"] == "555"));

        // 6. Auto-download gating check
        let cfg = AppConfig::default();
        let photo_item = MessageItem {
            id: 99,
            chat_id: "555".to_string(),
            media_type: Some("photo".to_string()),
            media_file_size: Some(1024),
            is_outgoing: false,
            ..Default::default()
        };
        assert!(should_auto_download_incoming(&cfg, "555", &photo_item, false));
        assert!(!should_auto_download_incoming(&cfg, "-100999", &photo_item, true));
    }
}
