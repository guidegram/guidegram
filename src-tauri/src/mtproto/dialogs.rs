use crate::models::DialogItem;
use crate::mtproto::client_pool::MtprotoPool;
use crate::mtproto::mappers::{
    extract_stripped_thumb_from_chat_photo, extract_stripped_thumb_from_user_photo,
    format_user_name, map_tl_dialog_to_item, peer_id_from_tl_peer, TlPeerLookup,
};
use crate::storage::dialogs_repo;
use grammers_session::types::UpdateState;
use grammers_session::Session;
use grammers_tl_types as tl;
use serde::{Deserialize, Serialize};
use std::collections::{HashMap, HashSet};

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct SavedDialogItem {
    pub id: String,
    pub title: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub username: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub avatar_url: Option<String>,
    pub pinned: bool,
    pub unread_count: i32,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub read_inbox_max_id: Option<i32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub read_outbox_max_id: Option<i32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub unread_mark: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub top_message: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub last_message_text: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub last_message_date: Option<i64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub date: Option<i64>,
    pub peer_type: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct SavedReactionTagItem {
    pub emoji: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub title: Option<String>,
    pub count: i32,
}

pub fn get_cached_dialogs(
    pool: &MtprotoPool,
    account_id: &str,
    limit: Option<usize>,
) -> Result<Vec<DialogItem>, String> {
    dialogs_repo::get_cached_dialogs(&pool.db, account_id, limit)
}

fn is_left_or_forbidden_chat(chat: &tl::enums::Chat) -> bool {
    match chat {
        tl::enums::Chat::Empty(_) | tl::enums::Chat::Forbidden(_) => true,
        tl::enums::Chat::Chat(c) => c.left || c.deactivated,
        tl::enums::Chat::Channel(c) => c.left,
        tl::enums::Chat::ChannelForbidden(_) => true,
        tl::enums::Chat::Community(c) => c.left,
        tl::enums::Chat::CommunityForbidden(_) => true,
    }
}

pub async fn get_dialogs(
    pool: &MtprotoPool,
    account_id: &str,
    limit: Option<usize>,
    offset_date: i64,
    offset_id: i32,
    offset_peer_id: Option<&str>,
) -> Result<Vec<DialogItem>, String> {
    let acc_info = pool.get_account_info(account_id);
    if acc_info.as_ref().and_then(|a| a.is_bot).unwrap_or(false) {
        return dialogs_repo::get_cached_dialogs(&pool.db, account_id, limit);
    }

    let client = pool.get_connected_client(account_id)?;
    let target_limit = limit.unwrap_or(350).clamp(1, 2000);
    let mut cur_offset_date = if offset_date > 10_000_000_000 {
        (offset_date / 1000) as i32
    } else {
        offset_date as i32
    };
    let mut cur_offset_id = offset_id;
    let mut cur_offset_peer = if let Some(pid) = offset_peer_id.filter(|s| !s.trim().is_empty()) {
        pool.resolve_input_peer(account_id, pid)
            .await
            .unwrap_or(tl::enums::InputPeer::Empty)
    } else {
        tl::enums::InputPeer::Empty
    };

    let mut out = Vec::new();
    let mut seen = HashSet::new();
    let is_initial = cur_offset_date == 0 && cur_offset_id == 0;

    while out.len() < target_limit {
        let batch_limit = (target_limit - out.len()).min(100) as i32;
        let exclude_pinned = !is_initial || !out.is_empty();

        let res = client
            .invoke(&tl::functions::messages::GetDialogs {
                exclude_pinned,
                folder_id: None,
                offset_date: cur_offset_date,
                offset_id: cur_offset_id,
                offset_peer: cur_offset_peer.clone(),
                limit: batch_limit,
                hash: 0,
            })
            .await
            .map_err(|e| format!("messages.getDialogs failed: {e}"))?;

        let (raw_dialogs, raw_messages, raw_users, raw_chats, is_last) = match res {
            tl::enums::messages::Dialogs::Dialogs(d) => {
                (d.dialogs, d.messages, d.users, d.chats, true)
            }
            tl::enums::messages::Dialogs::Slice(d) => {
                let last = d.dialogs.len() < batch_limit as usize;
                (d.dialogs, d.messages, d.users, d.chats, last)
            }
            tl::enums::messages::Dialogs::NotModified(_) => break,
        };

        if raw_dialogs.is_empty() {
            break;
        }

        let lookup = TlPeerLookup::from_vecs(raw_users, raw_chats);
        pool.cache_tl_peers(account_id, &lookup).await;

        let mut msg_by_id: HashMap<i32, &tl::enums::Message> =
            HashMap::with_capacity(raw_messages.len());
        for m in &raw_messages {
            msg_by_id.insert(m.id(), m);
        }

        if let Ok(sess) = pool.get_session(account_id) {
            for dlg in &raw_dialogs {
                if let tl::enums::Dialog::Dialog(d) = dlg {
                    if let (tl::enums::Peer::Channel(ch), Some(pts)) = (&d.peer, d.pts) {
                        let _ = sess
                            .set_update_state(UpdateState::Channel {
                                id: ch.channel_id,
                                pts,
                            })
                            .await;
                    }
                }
            }
        }

        let mut last_item: Option<DialogItem> = None;
        for dlg in &raw_dialogs {
            let Some(item) = map_tl_dialog_to_item(dlg, account_id, &lookup, &msg_by_id) else {
                continue;
            };
            if let tl::enums::Dialog::Dialog(d) = dlg {
                let left = match &d.peer {
                    tl::enums::Peer::Chat(c) => lookup
                        .chats
                        .get(&c.chat_id)
                        .is_some_and(is_left_or_forbidden_chat),
                    tl::enums::Peer::Channel(ch) => lookup
                        .chats
                        .get(&ch.channel_id)
                        .is_some_and(is_left_or_forbidden_chat),
                    _ => false,
                };
                if left {
                    continue;
                }
            }
            if !seen.insert(item.id.clone()) {
                continue;
            }
            if item.is_monoforum.unwrap_or(false) {
                pool.mark_known_monoforum(account_id, &item.id);
            }
            if let Some(ro) = item.read_outbox_max_id {
                pool.set_read_outbox_max_id(account_id, &item.id, ro);
            }
            if let Some(top_id) = item.last_message_id {
                pool.update_top_message_id(account_id, &item.id, top_id);
            }
            last_item = Some(item.clone());
            out.push(item);
        }

        if is_last {
            break;
        }
        if let Some(last) = last_item {
            cur_offset_date = last
                .last_message_date
                .map(|ms| (ms / 1000) as i32)
                .unwrap_or(cur_offset_date);
            cur_offset_id = last.last_message_id.unwrap_or(0);
            cur_offset_peer = pool
                .resolve_input_peer(account_id, &last.id)
                .await
                .unwrap_or(tl::enums::InputPeer::Empty);
        } else {
            break;
        }
    }

    if is_initial && !out.is_empty() {
        let _ = dialogs_repo::upsert_dialogs(&pool.db, account_id, &out);
    }

    Ok(out)
}

pub async fn get_saved_dialogs(
    pool: &MtprotoPool,
    account_id: &str,
    limit: Option<usize>,
    parent_peer_id: Option<&str>,
) -> Result<Vec<SavedDialogItem>, String> {
    let client = pool.get_connected_client(account_id)?;
    let parent_peer = match parent_peer_id.filter(|s| !s.trim().is_empty()) {
        Some(pid) => Some(pool.resolve_input_peer(account_id, pid).await?),
        None => None,
    };

    let res = client
        .invoke(&tl::functions::messages::GetSavedDialogs {
            exclude_pinned: false,
            parent_peer,
            offset_date: 0,
            offset_id: 0,
            offset_peer: tl::enums::InputPeer::Empty,
            limit: limit.unwrap_or(50).clamp(1, 100) as i32,
            hash: 0,
        })
        .await
        .map_err(|e| format!("messages.getSavedDialogs failed: {e}"))?;

    let (dialogs, messages, chats, users) = match res {
        tl::enums::messages::SavedDialogs::Dialogs(d) => (d.dialogs, d.messages, d.chats, d.users),
        tl::enums::messages::SavedDialogs::Slice(d) => (d.dialogs, d.messages, d.chats, d.users),
        tl::enums::messages::SavedDialogs::NotModified(_) => return Ok(Vec::new()),
    };

    let lookup = TlPeerLookup::from_vecs(users, chats);
    pool.cache_tl_peers(account_id, &lookup).await;

    let mut msg_map: HashMap<i32, &tl::enums::Message> = HashMap::new();
    for m in &messages {
        msg_map.insert(m.id(), m);
    }

    let mut out = Vec::with_capacity(dialogs.len());
    for sd in dialogs {
        let (peer, top_msg, pinned, unread_count, read_in, read_out, unread_mark) = match sd {
            tl::enums::SavedDialog::Dialog(d) => {
                (d.peer, d.top_message, d.pinned, 0, None, None, None)
            }
            tl::enums::SavedDialog::MonoForumDialog(d) => (
                d.peer,
                d.top_message,
                false,
                d.unread_count,
                Some(d.read_inbox_max_id),
                Some(d.read_outbox_max_id),
                Some(d.unread_mark),
            ),
        };

        let peer_id = peer_id_from_tl_peer(&peer);
        let (title, username, avatar_url, peer_type) = match &peer {
            tl::enums::Peer::User(u) => {
                if let Some(user) = lookup.users.get(&u.user_id) {
                    (
                        format_user_name(user),
                        user.username.clone(),
                        user.photo
                            .as_ref()
                            .and_then(extract_stripped_thumb_from_user_photo),
                        "user".to_string(),
                    )
                } else {
                    ("User".to_string(), None, None, "user".to_string())
                }
            }
            tl::enums::Peer::Channel(ch) => {
                if let Some(tl::enums::Chat::Channel(c)) = lookup.chats.get(&ch.channel_id) {
                    (
                        c.title.clone(),
                        c.username.clone(),
                        extract_stripped_thumb_from_chat_photo(&c.photo),
                        "channel".to_string(),
                    )
                } else {
                    ("Channel".to_string(), None, None, "channel".to_string())
                }
            }
            tl::enums::Peer::Chat(c) => {
                if let Some(tl::enums::Chat::Chat(ch)) = lookup.chats.get(&c.chat_id) {
                    (
                        ch.title.clone(),
                        None,
                        extract_stripped_thumb_from_chat_photo(&ch.photo),
                        "chat".to_string(),
                    )
                } else {
                    ("Group".to_string(), None, None, "chat".to_string())
                }
            }
        };

        let (last_message_text, last_message_date) = match msg_map.get(&top_msg) {
            Some(tl::enums::Message::Message(m)) => (
                Some(if !m.message.is_empty() {
                    m.message.clone()
                } else if m.media.is_some() {
                    "[Media]".to_string()
                } else {
                    String::new()
                }),
                Some((m.date as i64) * 1000),
            ),
            _ => (None, None),
        };

        out.push(SavedDialogItem {
            id: peer_id,
            title,
            username,
            avatar_url,
            pinned,
            unread_count,
            read_inbox_max_id: read_in,
            read_outbox_max_id: read_out,
            unread_mark,
            top_message: Some(top_msg.to_string()),
            last_message_text,
            last_message_date,
            date: last_message_date,
            peer_type,
        });
    }

    Ok(out)
}

pub async fn get_saved_reaction_tags(
    pool: &MtprotoPool,
    account_id: &str,
    peer_id: Option<&str>,
) -> Result<Vec<SavedReactionTagItem>, String> {
    let client = pool.get_connected_client(account_id)?;
    let peer = match peer_id.filter(|s| !s.trim().is_empty()) {
        Some(pid) => Some(pool.resolve_input_peer(account_id, pid).await?),
        None => None,
    };

    let res = client
        .invoke(&tl::functions::messages::GetSavedReactionTags { peer, hash: 0 })
        .await
        .map_err(|e| format!("messages.getSavedReactionTags failed: {e}"))?;

    match res {
        tl::enums::messages::SavedReactionTags::NotModified => Ok(Vec::new()),
        tl::enums::messages::SavedReactionTags::Tags(t) => Ok(t
            .tags
            .into_iter()
            .map(|tag| {
                let tl::enums::SavedReactionTag::Tag(inner) = tag;
                let emoji = match inner.reaction {
                    tl::enums::Reaction::Emoji(e) => e.emoticon,
                    tl::enums::Reaction::CustomEmoji(_) => "🔖".to_string(),
                    _ => "⭐️".to_string(),
                };
                SavedReactionTagItem {
                    emoji,
                    title: inner.title,
                    count: inner.count,
                }
            })
            .collect()),
    }
}

pub async fn pin_dialog(
    pool: &MtprotoPool,
    account_id: &str,
    chat_id: &str,
    pinned: bool,
) -> Result<bool, String> {
    let client = pool.get_connected_client(account_id)?;
    let input_peer = pool.resolve_input_peer(account_id, chat_id).await?;
    let res = client
        .invoke(&tl::functions::messages::ToggleDialogPin {
            pinned,
            peer: tl::enums::InputDialogPeer::Peer(tl::types::InputDialogPeer {
                peer: input_peer,
            }),
        })
        .await
        .map_err(|e| format!("messages.toggleDialogPin failed: {e}"))?;
    let _ = dialogs_repo::update_dialog_pinned(&pool.db, account_id, chat_id, pinned);
    Ok(res)
}

pub async fn mute_dialog(
    pool: &MtprotoPool,
    account_id: &str,
    chat_id: &str,
    muted: bool,
    mute_seconds: Option<i32>,
) -> Result<bool, String> {
    let client = pool.get_connected_client(account_id)?;
    let input_peer = pool.resolve_input_peer(account_id, chat_id).await?;
    let mute_until = if muted {
        match mute_seconds {
            Some(secs) if secs > 0 => (chrono::Utc::now().timestamp() as i32).saturating_add(secs),
            _ => i32::MAX,
        }
    } else {
        0
    };
    let res = client
        .invoke(&tl::functions::account::UpdateNotifySettings {
            peer: tl::enums::InputNotifyPeer::Peer(tl::types::InputNotifyPeer {
                peer: input_peer,
            }),
            settings: tl::enums::InputPeerNotifySettings::Settings(
                tl::types::InputPeerNotifySettings {
                    show_previews: None,
                    silent: Some(muted),
                    mute_until: Some(mute_until),
                    sound: None,
                    stories_muted: None,
                    stories_hide_sender: None,
                    stories_sound: None,
                },
            ),
        })
        .await
        .map_err(|e| format!("account.updateNotifySettings failed: {e}"))?;
    let _ = dialogs_repo::update_dialog_muted(&pool.db, account_id, chat_id, muted);
    Ok(res)
}

pub async fn delete_dialog(
    pool: &MtprotoPool,
    account_id: &str,
    chat_id: &str,
) -> Result<bool, String> {
    let client = pool.get_connected_client(account_id)?;
    let pref = pool.resolve_peer_ref(account_id, chat_id).await?;
    client
        .delete_dialog(pref)
        .await
        .map_err(|e| format!("delete_dialog failed: {e}"))?;
    let _ = dialogs_repo::delete_dialog(&pool.db, account_id, chat_id);
    Ok(true)
}

pub async fn mark_dialog_read(
    pool: &MtprotoPool,
    account_id: &str,
    chat_id: &str,
    max_id: Option<i32>,
) -> Result<bool, String> {
    crate::mtproto::messaging::mark_as_read(pool, account_id, chat_id, max_id, None).await?;
    Ok(true)
}

pub async fn get_dialog_by_id(
    pool: &MtprotoPool,
    account_id: &str,
    chat_id: &str,
) -> Result<Option<DialogItem>, String> {
    if let Ok(Some(cached)) = dialogs_repo::get_dialog(&pool.db, account_id, chat_id) {
        return Ok(Some(cached));
    }
    let client = pool.get_connected_client(account_id)?;
    let input_peer = pool.resolve_input_peer(account_id, chat_id).await?;
    let res = client
        .invoke(&tl::functions::messages::GetPeerDialogs {
            peers: vec![tl::enums::InputDialogPeer::Peer(tl::types::InputDialogPeer {
                peer: input_peer,
            })],
        })
        .await
        .map_err(|e| format!("messages.getPeerDialogs failed: {e}"))?;

    let tl::enums::messages::PeerDialogs::Dialogs(pd) = res;
    let lookup = TlPeerLookup::from_vecs(pd.users, pd.chats);
    pool.cache_tl_peers(account_id, &lookup).await;
    let mut msg_by_id = HashMap::new();
    for m in &pd.messages {
        msg_by_id.insert(m.id(), m);
    }
    let item = pd
        .dialogs
        .first()
        .and_then(|d| map_tl_dialog_to_item(d, account_id, &lookup, &msg_by_id));
    if let Some(ref dlg) = item {
        let _ = dialogs_repo::upsert_dialogs(&pool.db, account_id, std::slice::from_ref(dlg));
    }
    Ok(item)
}
