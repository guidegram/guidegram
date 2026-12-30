use crate::models::{
    DialogItem, MessageEntityItem, MessageItem, SharedMediaItem, SharedMediaResponse,
};
use crate::mtproto::client_pool::MtprotoPool;
use crate::mtproto::mappers::{
    chat_title, extract_stripped_thumb_from_user_photo, format_user_name, is_peer_match,
    map_tl_message_to_item, peer_id_from_input_peer, peer_id_from_tl_peer, split_message_text,
    text_with_entities_str, to_tl_entities, TlPeerLookup,
};
use crate::storage::{audit_repo, config_repo, dialogs_repo, messages_repo};
use grammers_session::types::PeerKind;
use grammers_tl_types as tl;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::{HashMap, HashSet};

pub const TELEGRAM_MAX_MESSAGE_CHARS: usize = 4096;

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct SendMessageOptions {
    pub reply_to_msg_id: Option<i32>,
    pub silent: Option<bool>,
    pub schedule_date: Option<i64>,
    pub schedule_when_online: Option<bool>,
    pub entities: Option<Vec<MessageEntityItem>>,
    pub monoforum_peer_id: Option<String>,
    pub no_webpage: Option<bool>,
    pub clear_draft: Option<bool>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct ForwardOptions {
    pub silent: Option<bool>,
    pub without_quote: Option<bool>,
    pub drop_media_captions: Option<bool>,
    pub new_caption: Option<String>,
    pub caption: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct ScheduledMessageItem {
    pub id: i32,
    pub text: String,
    pub date: i32,
    pub scheduled_date: i64,
    pub is_outgoing: bool,
    pub is_when_online: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub reply_to_msg_id: Option<i32>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct CreatePollOptions {
    pub multiple_choice: Option<bool>,
    pub quiz: Option<bool>,
    pub correct_option_index: Option<i32>,
    pub solution: Option<String>,
    pub anonymous: Option<bool>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct SearchMessagesOptions {
    pub filter_type: Option<String>,
    pub saved_source_id: Option<String>,
    pub saved_tag: Option<String>,
    pub limit: Option<usize>,
    pub offset_id: Option<i32>,
    pub min_date: Option<i32>,
    pub max_date: Option<i32>,
    pub from_id: Option<String>,
    pub top_msg_id: Option<i32>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct ExportHistoryFilter {
    pub limit: usize,
    pub topic_id: Option<i32>,
    pub from_date: Option<i64>,
    pub to_date: Option<i64>,
    pub selected_types: Vec<String>,
}

pub fn normalize_export_epoch_secs(v: i64) -> i64 {
    if v > 10_000_000_000 {
        v / 1000
    } else {
        v
    }
}

pub fn filter_cached_topic_messages(
    messages: Vec<MessageItem>,
    topic_id: i32,
) -> Vec<MessageItem> {
    if topic_id <= 0 {
        return messages;
    }
    messages
        .into_iter()
        .filter(|m| m.id == topic_id || m.reply_to_msg_id == Some(topic_id))
        .collect()
}

pub fn filter_messages_for_export(
    messages: Vec<MessageItem>,
    filter: &ExportHistoryFilter,
) -> Vec<MessageItem> {
    let from_date = filter.from_date.map(normalize_export_epoch_secs);
    let to_date = filter.to_date.map(normalize_export_epoch_secs);
    let limit = filter.limit.clamp(1, 10_000);
    let mut out: Vec<MessageItem> = messages
        .into_iter()
        .filter(|m| {
            if let Some(fd) = from_date {
                if m.date < fd {
                    return false;
                }
            }
            if let Some(td) = to_date {
                if m.date > td {
                    return false;
                }
            }
            if !filter.selected_types.is_empty() {
                let m_type = m
                    .media_type
                    .as_deref()
                    .unwrap_or("text")
                    .to_ascii_lowercase();
                if !filter.selected_types.iter().any(|t| t == &m_type) {
                    return false;
                }
            }
            true
        })
        .take(limit)
        .collect();
    out.sort_by(|a, b| a.date.cmp(&b.date).then_with(|| a.id.cmp(&b.id)));
    out
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct TranslatedTextResult {
    pub text: String,
    pub to_lang: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct ReadParticipantItem {
    pub user_id: String,
    pub date: i64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub name: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct ReactionInput {
    pub emoji: Option<String>,
    pub custom_emoji_id: Option<String>,
}

pub fn resolve_messages_filter(filter_type: Option<&str>) -> tl::enums::MessagesFilter {
    match filter_type
        .unwrap_or("all")
        .trim()
        .to_ascii_lowercase()
        .as_str()
    {
        "media" | "photos_videos" => tl::enums::MessagesFilter::InputMessagesFilterPhotoVideo,
        "photo" | "photos" => tl::enums::MessagesFilter::InputMessagesFilterPhotos,
        "video" | "videos" => tl::enums::MessagesFilter::InputMessagesFilterVideo,
        "links" | "url" => tl::enums::MessagesFilter::InputMessagesFilterUrl,
        "files" | "documents" | "document" => {
            tl::enums::MessagesFilter::InputMessagesFilterDocument
        }
        "audio" | "music" => tl::enums::MessagesFilter::InputMessagesFilterMusic,
        "voice" | "round" => tl::enums::MessagesFilter::InputMessagesFilterRoundVoice,
        "gif" | "gifs" => tl::enums::MessagesFilter::InputMessagesFilterGif,
        "pinned" => tl::enums::MessagesFilter::InputMessagesFilterPinned,
        "poll" | "polls" => tl::enums::MessagesFilter::InputMessagesFilterPoll,
        _ => tl::enums::MessagesFilter::InputMessagesFilterEmpty,
    }
}

fn unpack_messages_response(
    res: tl::enums::messages::Messages,
) -> (
    Vec<tl::enums::Message>,
    Vec<tl::enums::User>,
    Vec<tl::enums::Chat>,
    i32,
) {
    match res {
        tl::enums::messages::Messages::Messages(m) => {
            let count = m.messages.len() as i32;
            (m.messages, m.users, m.chats, count)
        }
        tl::enums::messages::Messages::Slice(m) => (m.messages, m.users, m.chats, m.count),
        tl::enums::messages::Messages::ChannelMessages(m) => {
            (m.messages, m.users, m.chats, m.count)
        }
        tl::enums::messages::Messages::NotModified(m) => {
            (Vec::new(), Vec::new(), Vec::new(), m.count)
        }
    }
}

fn extract_msg_ids_from_updates(updates: &tl::enums::Updates) -> Vec<i32> {
    let mut ids = Vec::new();
    match updates {
        tl::enums::Updates::UpdateShortSentMessage(u) => ids.push(u.id),
        tl::enums::Updates::UpdateShortMessage(u) => ids.push(u.id),
        tl::enums::Updates::UpdateShortChatMessage(u) => ids.push(u.id),
        tl::enums::Updates::Updates(u) => {
            for upd in &u.updates {
                match upd {
                    tl::enums::Update::MessageId(m) => ids.push(m.id),
                    tl::enums::Update::NewMessage(m) => ids.push(m.message.id()),
                    tl::enums::Update::NewChannelMessage(m) => ids.push(m.message.id()),
                    tl::enums::Update::NewScheduledMessage(m) => ids.push(m.message.id()),
                    _ => {}
                }
            }
        }
        tl::enums::Updates::Combined(u_comb) => {
            for upd in &u_comb.updates {
                match upd {
                    tl::enums::Update::MessageId(m) => ids.push(m.id),
                    tl::enums::Update::NewMessage(m) => ids.push(m.message.id()),
                    tl::enums::Update::NewChannelMessage(m) => ids.push(m.message.id()),
                    tl::enums::Update::NewScheduledMessage(m) => ids.push(m.message.id()),
                    _ => {}
                }
            }
        }
        _ => {}
    }
    ids
}

fn raw_message_peer_id(msg: &tl::enums::Message) -> Option<String> {
    match msg {
        tl::enums::Message::Empty(m) => m.peer_id.as_ref().map(peer_id_from_tl_peer),
        tl::enums::Message::Message(m) => Some(peer_id_from_tl_peer(&m.peer_id)),
        tl::enums::Message::Service(m) => Some(peer_id_from_tl_peer(&m.peer_id)),
    }
}

fn filter_bot_messages_for_peer(
    messages: Vec<tl::enums::Message>,
    account_id: &str,
    chat_id: &str,
) -> Vec<tl::enums::Message> {
    let target_id = if chat_id.eq_ignore_ascii_case("me") || chat_id.eq_ignore_ascii_case("self") {
        account_id
    } else {
        chat_id
    };
    messages
        .into_iter()
        .filter(|raw| {
            if matches!(raw, tl::enums::Message::Empty(_)) {
                return false;
            }
            raw_message_peer_id(raw)
                .is_some_and(|raw_chat_id| is_peer_match(&raw_chat_id, target_id))
        })
        .collect()
}

#[allow(clippy::too_many_arguments)]
pub async fn get_messages(
    pool: &MtprotoPool,
    account_id: &str,
    chat_id: &str,
    limit: Option<usize>,
    offset_id: i32,
    add_offset: i32,
    saved_peer_id: Option<&str>,
) -> Result<Vec<MessageItem>, String> {
    let client = pool.get_connected_client(account_id)?;
    let lim = limit.unwrap_or(50).clamp(1, 100) as i32;
    let is_self = chat_id.eq_ignore_ascii_case("me")
        || chat_id.eq_ignore_ascii_case("self")
        || chat_id == account_id;

    let input_peer = pool.resolve_input_peer(account_id, chat_id).await?;
    let canonical_chat_id = peer_id_from_input_peer(&input_peer)
        .map(|p| if p == "self" { account_id.to_string() } else { p })
        .unwrap_or_else(|| chat_id.to_string());
    let acc_info = pool.get_account_info(account_id);
    let is_bot = acc_info.as_ref().and_then(|a| a.is_bot).unwrap_or(false);

    let (raw_messages, mut raw_users, mut raw_chats) = if is_bot {
        let mut top_id = pool.get_top_message_id(account_id, chat_id);
        if let Ok(cached) = messages_repo::get_cached_messages(&pool.db, account_id, chat_id, None, 100) {
            if let Some(max_c) = cached.iter().map(|m| m.id).max() {
                top_id = top_id.max(max_c);
            }
        }
        let candidate_ids: Vec<tl::enums::InputMessage> = if offset_id > 0 {
            let start = (offset_id - lim).max(1);
            (start..offset_id)
                .map(|id| tl::enums::InputMessage::Id(tl::types::InputMessageId { id }))
                .collect()
        } else if top_id > 0 {
            let start = (top_id - lim + 1).max(1);
            (start..=top_id)
                .map(|id| tl::enums::InputMessage::Id(tl::types::InputMessageId { id }))
                .collect()
        } else {
            (1..=lim.min(50))
                .map(|id| tl::enums::InputMessage::Id(tl::types::InputMessageId { id }))
                .collect()
        };

        let res = if let tl::enums::InputPeer::Channel(ch) = &input_peer {
            client
                .invoke(&tl::functions::channels::GetMessages {
                    channel: tl::enums::InputChannel::Channel(tl::types::InputChannel {
                        channel_id: ch.channel_id,
                        access_hash: ch.access_hash,
                    }),
                    id: candidate_ids,
                })
                .await
        } else {
            client
                .invoke(&tl::functions::messages::GetMessages { id: candidate_ids })
                .await
        };

        match res {
            Ok(r) => {
                let (m, u, c, _) = unpack_messages_response(r);
                let filtered = filter_bot_messages_for_peer(m, account_id, &canonical_chat_id);
                (filtered, u, c)
            }
            Err(_) => (Vec::new(), Vec::new(), Vec::new()),
        }
    } else if let Some(sp) = saved_peer_id.filter(|s| !s.trim().is_empty()) {
        let topic_peer = pool.resolve_input_peer(account_id, sp).await?;
        let res = client
            .invoke(&tl::functions::messages::GetSavedHistory {
                parent_peer: Some(input_peer.clone()),
                peer: topic_peer,
                offset_id,
                offset_date: 0,
                add_offset,
                limit: lim,
                max_id: 0,
                min_id: 0,
                hash: 0,
            })
            .await
            .map_err(|e| format!("messages.getSavedHistory failed: {e}"))?;
        let (m, u, c, _) = unpack_messages_response(res);
        (m, u, c)
    } else {
        let hist_res = client
            .invoke(&tl::functions::messages::GetHistory {
                peer: input_peer.clone(),
                offset_id,
                offset_date: 0,
                add_offset,
                limit: lim,
                max_id: 0,
                min_id: 0,
                hash: 0,
            })
            .await;

        match hist_res {
            Ok(res) => {
                let (m, u, c, _) = unpack_messages_response(res);
                if m.is_empty() && pool.is_known_monoforum(account_id, chat_id) {
                    fetch_monoforum_messages(pool, account_id, &client, &input_peer, lim).await
                } else {
                    (m, u, c)
                }
            }
            Err(err) => {
                let err_str = err.to_string();
                if err_str.contains("MONOFORUM") || pool.is_known_monoforum(account_id, chat_id) {
                    fetch_monoforum_messages(pool, account_id, &client, &input_peer, lim).await
                } else {
                    return Err(format!("messages.getHistory failed: {err_str}"));
                }
            }
        }
    };

    // Build initial raw message map and find missing reply targets (m12)
    let mut raw_msg_map: HashMap<i32, tl::enums::Message> =
        HashMap::with_capacity(raw_messages.len());
    let mut missing_reply_ids = HashSet::new();
    for m in &raw_messages {
        raw_msg_map.insert(m.id(), m.clone());
    }
    for m in &raw_messages {
        if let tl::enums::Message::Message(msg) = m {
            if let Some(tl::enums::MessageReplyHeader::Header(hdr)) = &msg.reply_to {
                if let Some(rid) = hdr.reply_to_msg_id {
                    if rid > 0 && !raw_msg_map.contains_key(&rid) {
                        missing_reply_ids.insert(rid);
                    }
                }
            }
        }
    }

    if !missing_reply_ids.is_empty() {
        let reply_input_ids: Vec<tl::enums::InputMessage> = missing_reply_ids
            .into_iter()
            .map(|id| tl::enums::InputMessage::Id(tl::types::InputMessageId { id }))
            .collect();
        let extra = if let tl::enums::InputPeer::Channel(ch) = &input_peer {
            client
                .invoke(&tl::functions::channels::GetMessages {
                    channel: tl::enums::InputChannel::Channel(tl::types::InputChannel {
                        channel_id: ch.channel_id,
                        access_hash: ch.access_hash,
                    }),
                    id: reply_input_ids,
                })
                .await
                .ok()
        } else {
            client
                .invoke(&tl::functions::messages::GetMessages { id: reply_input_ids })
                .await
                .ok()
        };
        if let Some(res) = extra {
            let (em, eu, ec, _) = unpack_messages_response(res);
            raw_users.extend(eu);
            raw_chats.extend(ec);
            let em_filtered = if is_bot {
                filter_bot_messages_for_peer(em, account_id, &canonical_chat_id)
            } else {
                em
            };
            for msg in em_filtered {
                raw_msg_map.insert(msg.id(), msg);
            }
        }
    }

    let lookup = TlPeerLookup::from_vecs(raw_users, raw_chats);
    pool.cache_tl_peers(account_id, &lookup).await;

    let read_outbox = pool.get_read_outbox_max_id(account_id, chat_id);
    let mut items = Vec::with_capacity(raw_messages.len());
    for raw in &raw_messages {
        pool.cache_raw_message(account_id, chat_id, raw);
        if let Some(item) = map_tl_message_to_item(
            raw,
            account_id,
            chat_id,
            &lookup,
            &raw_msg_map,
            is_self,
            read_outbox,
        ) {
            if item.id > pool.get_top_message_id(account_id, chat_id) {
                pool.update_top_message_id(account_id, chat_id, item.id);
            }
            items.push(item);
        }
    }

    if !items.is_empty() {
        let _ = messages_repo::upsert_messages(&pool.db, account_id, chat_id, &items);
    }

    let cfg = config_repo::get_config(&pool.db).unwrap_or_default();
    let keep_deleted = cfg.keep_deleted_messages_locally.unwrap_or(true);
    let mut merged = if offset_id == 0 && add_offset == 0 {
        audit_repo::merge_audit_into_messages(&pool.db, account_id, chat_id, &items, keep_deleted)
            .unwrap_or(items)
    } else {
        items
    };
    merged.sort_by_key(|m| (m.date, m.id));
    Ok(merged)
}

async fn fetch_monoforum_messages(
    pool: &MtprotoPool,
    account_id: &str,
    client: &grammers_client::Client,
    input_peer: &tl::enums::InputPeer,
    limit: i32,
) -> (
    Vec<tl::enums::Message>,
    Vec<tl::enums::User>,
    Vec<tl::enums::Chat>,
) {
    let Ok(res) = client
        .invoke(&tl::functions::messages::GetSavedDialogs {
            exclude_pinned: false,
            parent_peer: Some(input_peer.clone()),
            offset_date: 0,
            offset_id: 0,
            offset_peer: tl::enums::InputPeer::Empty,
            limit: limit.clamp(1, 100),
            hash: 0,
        })
        .await
    else {
        return (Vec::new(), Vec::new(), Vec::new());
    };
    let (dialogs, mut msgs, mut users, mut chats) = match res {
        tl::enums::messages::SavedDialogs::Dialogs(d) => (d.dialogs, d.messages, d.users, d.chats),
        tl::enums::messages::SavedDialogs::Slice(d) => (d.dialogs, d.messages, d.users, d.chats),
        tl::enums::messages::SavedDialogs::NotModified(_) => return (Vec::new(), Vec::new(), Vec::new()),
    };
    if msgs.is_empty() {
        if let Some(first) = dialogs.first() {
            let pid = peer_id_from_tl_peer(&first.peer());
            if let Ok(topic_peer) = pool.resolve_input_peer(account_id, &pid).await {
                if let Ok(top_res) = client
                    .invoke(&tl::functions::messages::GetSavedHistory {
                        parent_peer: Some(input_peer.clone()),
                        peer: topic_peer,
                        offset_id: 0,
                        offset_date: 0,
                        add_offset: 0,
                        limit: limit.clamp(1, 50),
                        max_id: 0,
                        min_id: 0,
                        hash: 0,
                    })
                    .await
                {
                    let (tm, tu, tc, _) = unpack_messages_response(top_res);
                    msgs.extend(tm);
                    users.extend(tu);
                    chats.extend(tc);
                }
            }
        }
    }
    (msgs, users, chats)
}

pub async fn send_message(
    pool: &MtprotoPool,
    account_id: &str,
    chat_id: &str,
    text: &str,
    options: Option<SendMessageOptions>,
) -> Result<MessageItem, String> {
    let client = pool.get_connected_client(account_id)?;
    let opts = options.unwrap_or_default();
    let input_peer = pool.resolve_input_peer(account_id, chat_id).await?;

    let monoforum_peer = match opts.monoforum_peer_id.as_deref() {
        Some(mp) if !mp.trim().is_empty() => Some(pool.resolve_input_peer(account_id, mp).await?),
        _ => None,
    };

    let schedule_date = if opts.schedule_when_online.unwrap_or(false) {
        Some(0x7fff_fffe_i32)
    } else {
        opts.schedule_date.map(|d| {
            if d > 10_000_000_000 {
                (d / 1000) as i32
            } else {
                d as i32
            }
        })
    };

    let chunks = split_message_text(text, TELEGRAM_MAX_MESSAGE_CHARS);
    let mut last_item: Option<MessageItem> = None;
    let mut sent_items = Vec::with_capacity(chunks.len());

    for (idx, chunk) in chunks.iter().enumerate() {
        let is_first = idx == 0;
        let reply_to = if is_first {
            match (opts.reply_to_msg_id, monoforum_peer.clone()) {
                (Some(rid), mp) if rid > 0 => {
                    Some(tl::enums::InputReplyTo::Message(tl::types::InputReplyToMessage {
                        reply_to_msg_id: rid,
                        top_msg_id: None,
                        reply_to_peer_id: None,
                        quote_text: None,
                        quote_entities: None,
                        quote_offset: None,
                        monoforum_peer_id: mp,
                        todo_item_id: None,
                        poll_option: None,
                        quote_rich: None,
                    }))
                }
                (_, Some(mp)) => Some(tl::enums::InputReplyTo::MonoForum(
                    tl::types::InputReplyToMonoForum {
                        monoforum_peer_id: mp,
                    },
                )),
                _ => None,
            }
        } else {
            None
        };

        let tl_entities = if chunks.len() == 1 {
            opts.entities
                .as_deref()
                .map(to_tl_entities)
                .filter(|v| !v.is_empty())
        } else {
            None
        };

        let random_id: i64 = rand::random::<i64>().abs().max(1);
        let res = client
            .invoke(&tl::functions::messages::SendMessage {
                no_webpage: opts.no_webpage.unwrap_or(false),
                silent: opts.silent.unwrap_or(false),
                background: false,
                clear_draft: opts.clear_draft.unwrap_or(true),
                noforwards: false,
                update_stickersets_order: false,
                invert_media: false,
                allow_paid_floodskip: false,
                peer: input_peer.clone(),
                reply_to,
                message: chunk.clone(),
                random_id,
                reply_markup: None,
                entities: tl_entities,
                schedule_date,
                schedule_repeat_period: None,
                send_as: None,
                quick_reply_shortcut: None,
                effect: None,
                allow_paid_stars: None,
                suggested_post: None,
                rich_message: None,
            })
            .await
            .map_err(|e| format!("messages.sendMessage failed: {e}"))?;

        let now_sec = chrono::Utc::now().timestamp();
        let msg_id = extract_msg_ids_from_updates(&res)
            .into_iter()
            .next()
            .unwrap_or_else(|| now_sec as i32);

        let item = MessageItem {
            id: msg_id,
            chat_id: chat_id.to_string(),
            account_id: account_id.to_string(),
            text: chunk.clone(),
            date: now_sec,
            is_outgoing: true,
            is_read: Some(false),
            reply_to_msg_id: if is_first { opts.reply_to_msg_id } else { None },
            saved_peer_id: opts.monoforum_peer_id.clone(),
            entities: if chunks.len() == 1 {
                opts.entities.clone()
            } else {
                None
            },
            is_silent: opts.silent,
            ..Default::default()
        };

        pool.update_top_message_id(account_id, chat_id, msg_id);
        sent_items.push(item.clone());
        last_item = Some(item);
    }

    if !sent_items.is_empty() {
        let _ = messages_repo::upsert_messages(&pool.db, account_id, chat_id, &sent_items);
    }

    if let Some(ref last) = last_item {
        if let Ok(Some(mut dlg)) = dialogs_repo::get_dialog(&pool.db, account_id, chat_id) {
            dlg.last_message_text = Some(last.text.clone());
            dlg.last_message_date = Some(chrono::Utc::now().timestamp_millis());
            dlg.last_message_id = Some(last.id);
            dlg.last_message_is_outgoing = Some(true);
            dlg.last_message_read = Some(false);
            let _ = dialogs_repo::upsert_dialogs(&pool.db, account_id, &[dlg]);
        }
    }

    Ok(last_item.unwrap_or_default())
}

pub async fn forward_messages(
    pool: &MtprotoPool,
    account_id: &str,
    from_chat_id: &str,
    to_chat_ids: &[String],
    message_ids: &[i32],
    options: Option<ForwardOptions>,
) -> Result<bool, String> {
    if to_chat_ids.is_empty() || message_ids.is_empty() {
        return Ok(true);
    }
    let client = pool.get_connected_client(account_id)?;
    let from_peer = pool.resolve_input_peer(account_id, from_chat_id).await?;
    let opts = options.unwrap_or_default();
    let custom_caption = opts
        .new_caption
        .as_deref()
        .or(opts.caption.as_deref())
        .map(str::trim)
        .filter(|s| !s.is_empty());

    let mut first_err: Option<String> = None;
    let mut successes = 0usize;

    for (idx, target_id) in to_chat_ids.iter().enumerate() {
        match pool.resolve_input_peer(account_id, target_id).await {
            Ok(to_peer) => {
                let random_ids: Vec<i64> = message_ids
                    .iter()
                    .map(|_| rand::random::<i64>().abs().max(1))
                    .collect();
                let res = client
                    .invoke(&tl::functions::messages::ForwardMessages {
                        silent: opts.silent.unwrap_or(false),
                        background: false,
                        with_my_score: false,
                        drop_author: opts.without_quote.unwrap_or(false),
                        drop_media_captions: opts.drop_media_captions.unwrap_or(false),
                        noforwards: false,
                        from_ephemeral: false,
                        allow_paid_floodskip: false,
                        from_peer: from_peer.clone(),
                        id: message_ids.to_vec(),
                        random_id: random_ids,
                        to_peer: to_peer.clone(),
                        top_msg_id: None,
                        reply_to: None,
                        schedule_date: None,
                        schedule_repeat_period: None,
                        send_as: None,
                        quick_reply_shortcut: None,
                        effect: None,
                        video_timestamp: None,
                        allow_paid_stars: None,
                        suggested_post: None,
                    })
                    .await;

                match res {
                    Ok(_) => {
                        successes += 1;
                        if let Some(cap) = custom_caption {
                            let _ = client
                                .invoke(&tl::functions::messages::SendMessage {
                                    no_webpage: false,
                                    silent: opts.silent.unwrap_or(false),
                                    background: false,
                                    clear_draft: false,
                                    noforwards: false,
                                    update_stickersets_order: false,
                                    invert_media: false,
                                    allow_paid_floodskip: false,
                                    peer: to_peer,
                                    reply_to: None,
                                    message: cap.to_string(),
                                    random_id: rand::random::<i64>().abs().max(1),
                                    reply_markup: None,
                                    entities: None,
                                    schedule_date: None,
                                    schedule_repeat_period: None,
                                    send_as: None,
                                    quick_reply_shortcut: None,
                                    effect: None,
                                    allow_paid_stars: None,
                                    suggested_post: None,
                                    rich_message: None,
                                })
                                .await;
                        }
                    }
                    Err(e) => {
                        if first_err.is_none() {
                            first_err = Some(e.to_string());
                        }
                    }
                }
            }
            Err(e) => {
                if first_err.is_none() {
                    first_err = Some(e);
                }
            }
        }
        if idx + 1 < to_chat_ids.len() {
            tokio::time::sleep(std::time::Duration::from_millis(50)).await;
        }
    }

    if successes == 0 {
        if let Some(err) = first_err {
            return Err(err);
        }
    }
    Ok(true)
}

pub async fn edit_message(
    pool: &MtprotoPool,
    account_id: &str,
    chat_id: &str,
    message_id: i32,
    text: &str,
    entities: Option<&[MessageEntityItem]>,
) -> Result<MessageItem, String> {
    let client = pool.get_connected_client(account_id)?;
    let input_peer = pool.resolve_input_peer(account_id, chat_id).await?;
    let tl_entities = entities.map(to_tl_entities).filter(|v| !v.is_empty());

    client
        .invoke(&tl::functions::messages::EditMessage {
            no_webpage: false,
            invert_media: false,
            peer: input_peer,
            id: message_id,
            message: Some(text.to_string()),
            media: None,
            reply_markup: None,
            entities: tl_entities,
            schedule_date: None,
            schedule_repeat_period: None,
            quick_reply_shortcut_id: None,
            rich_message: None,
            transcribed: false,
            transcription_timestamps: None,
        })
        .await
        .map_err(|e| format!("messages.editMessage failed: {e}"))?;

    let now_sec = chrono::Utc::now().timestamp();
    let cfg = config_repo::get_config(&pool.db).unwrap_or_default();
    let stored = audit_repo::record_message_edit(
        &pool.db,
        &cfg,
        account_id,
        chat_id,
        message_id,
        text,
        now_sec,
        entities.map(|e| e.to_vec()),
        Some(true),
        None,
    )?;

    Ok(stored.unwrap_or(MessageItem {
        id: message_id,
        chat_id: chat_id.to_string(),
        account_id: account_id.to_string(),
        text: text.to_string(),
        date: now_sec,
        edit_date: Some(now_sec),
        is_outgoing: true,
        entities: entities.map(|e| e.to_vec()),
        ..Default::default()
    }))
}

pub async fn delete_messages(
    pool: &MtprotoPool,
    account_id: &str,
    chat_id: &str,
    message_ids: &[i32],
    revoke: bool,
) -> Result<bool, String> {
    if message_ids.is_empty() {
        return Ok(true);
    }
    let client = pool.get_connected_client(account_id)?;
    let input_peer = pool.resolve_input_peer(account_id, chat_id).await?;

    if let tl::enums::InputPeer::Channel(ch) = input_peer {
        client
            .invoke(&tl::functions::channels::DeleteMessages {
                channel: tl::enums::InputChannel::Channel(tl::types::InputChannel {
                    channel_id: ch.channel_id,
                    access_hash: ch.access_hash,
                }),
                id: message_ids.to_vec(),
            })
            .await
            .map_err(|e| format!("channels.deleteMessages failed: {e}"))?;
    } else {
        client
            .invoke(&tl::functions::messages::DeleteMessages {
                revoke,
                id: message_ids.to_vec(),
            })
            .await
            .map_err(|e| format!("messages.deleteMessages failed: {e}"))?;
    }

    let _ = messages_repo::delete_messages(&pool.db, account_id, chat_id, message_ids);
    Ok(true)
}

pub async fn mark_as_read(
    pool: &MtprotoPool,
    account_id: &str,
    chat_id: &str,
    max_id: Option<i32>,
    saved_peer_id: Option<&str>,
) -> Result<(), String> {
    let client = pool.get_connected_client(account_id)?;
    let input_peer = pool.resolve_input_peer(account_id, chat_id).await?;
    let target_max_id = max_id.filter(|&id| id > 0).unwrap_or(i32::MAX);

    if let Some(sp) = saved_peer_id.filter(|s| !s.trim().is_empty()) {
        let topic_peer = pool.resolve_input_peer(account_id, sp).await?;
        client
            .invoke(&tl::functions::messages::ReadSavedHistory {
                parent_peer: input_peer,
                peer: topic_peer,
                max_id: target_max_id,
            })
            .await
            .map_err(|e| format!("messages.readSavedHistory failed: {e}"))?;
        return Ok(());
    }

    if let tl::enums::InputPeer::Channel(ch) = input_peer {
        client
            .invoke(&tl::functions::channels::ReadHistory {
                channel: tl::enums::InputChannel::Channel(tl::types::InputChannel {
                    channel_id: ch.channel_id,
                    access_hash: ch.access_hash,
                }),
                max_id: target_max_id,
            })
            .await
            .map_err(|e| format!("channels.readHistory failed: {e}"))?;
    } else {
        client
            .invoke(&tl::functions::messages::ReadHistory {
                peer: input_peer,
                max_id: target_max_id,
            })
            .await
            .map_err(|e| format!("messages.readHistory failed: {e}"))?;
    }

    let _ = dialogs_repo::update_dialog_unread(&pool.db, account_id, chat_id, 0, Some(target_max_id));
    Ok(())
}

pub async fn send_reaction(
    pool: &MtprotoPool,
    account_id: &str,
    chat_id: &str,
    message_id: i32,
    reactions: &[ReactionInput],
    big: bool,
    add_to_recent: bool,
) -> Result<bool, String> {
    let client = pool.get_connected_client(account_id)?;
    let input_peer = pool.resolve_input_peer(account_id, chat_id).await?;

    let mut tl_reactions = Vec::new();
    for r in reactions {
        if let Some(cid) = r.custom_emoji_id.as_deref().and_then(|s| s.parse::<i64>().ok()) {
            tl_reactions.push(tl::enums::Reaction::CustomEmoji(
                tl::types::ReactionCustomEmoji { document_id: cid },
            ));
        } else if let Some(ref emoji) = r.emoji {
            let trimmed = emoji.trim();
            if !trimmed.is_empty() {
                tl_reactions.push(tl::enums::Reaction::Emoji(tl::types::ReactionEmoji {
                    emoticon: trimmed.to_string(),
                }));
            }
        }
    }

    client
        .invoke(&tl::functions::messages::SendReaction {
            big,
            add_to_recent,
            peer: input_peer,
            msg_id: message_id,
            reaction: Some(tl_reactions),
        })
        .await
        .map_err(|e| format!("messages.sendReaction failed: {e}"))?;
    Ok(true)
}

pub async fn pin_message(
    pool: &MtprotoPool,
    account_id: &str,
    chat_id: &str,
    message_id: i32,
    notify: bool,
    both_sides: bool,
) -> Result<bool, String> {
    let client = pool.get_connected_client(account_id)?;
    let input_peer = pool.resolve_input_peer(account_id, chat_id).await?;
    client
        .invoke(&tl::functions::messages::UpdatePinnedMessage {
            silent: !notify,
            unpin: false,
            pm_oneside: !both_sides,
            peer: input_peer,
            id: message_id,
        })
        .await
        .map_err(|e| format!("messages.updatePinnedMessage failed: {e}"))?;
    Ok(true)
}

pub async fn unpin_message(
    pool: &MtprotoPool,
    account_id: &str,
    chat_id: &str,
    message_id: i32,
) -> Result<bool, String> {
    let client = pool.get_connected_client(account_id)?;
    let input_peer = pool.resolve_input_peer(account_id, chat_id).await?;
    client
        .invoke(&tl::functions::messages::UpdatePinnedMessage {
            silent: true,
            unpin: true,
            pm_oneside: false,
            peer: input_peer,
            id: message_id,
        })
        .await
        .map_err(|e| format!("messages.updatePinnedMessage (unpin) failed: {e}"))?;
    Ok(true)
}

pub async fn translate_message(
    pool: &MtprotoPool,
    account_id: &str,
    chat_id: &str,
    message_id: i32,
    to_lang: &str,
) -> Result<TranslatedTextResult, String> {
    let client = pool.get_connected_client(account_id)?;
    let input_peer = pool.resolve_input_peer(account_id, chat_id).await?;
    let res = client
        .invoke(&tl::functions::messages::TranslateText {
            peer: Some(input_peer),
            id: Some(vec![message_id]),
            text: None,
            to_lang: to_lang.to_string(),
            tone: None,
            r#ref: None,
        })
        .await
        .map_err(|e| format!("messages.translateText failed: {e}"))?;

    let tl::enums::messages::TranslatedText::TranslateResult(tr) = res;
    let text = tr
        .result
        .first()
        .map(text_with_entities_str)
        .unwrap_or("")
        .to_string();
    Ok(TranslatedTextResult {
        text,
        to_lang: to_lang.to_string(),
    })
}

pub async fn get_scheduled_messages(
    pool: &MtprotoPool,
    account_id: &str,
    chat_id: &str,
) -> Result<Vec<ScheduledMessageItem>, String> {
    let client = pool.get_connected_client(account_id)?;
    let input_peer = pool.resolve_input_peer(account_id, chat_id).await?;
    let res = client
        .invoke(&tl::functions::messages::GetScheduledHistory {
            peer: input_peer,
            hash: 0,
        })
        .await
        .map_err(|e| format!("messages.getScheduledHistory failed: {e}"))?;

    let (msgs, _, _, _) = unpack_messages_response(res);
    let mut out = Vec::new();
    for m in msgs {
        if let tl::enums::Message::Message(msg) = m {
            let reply_to_msg_id = msg.reply_to.as_ref().and_then(|rt| match rt {
                tl::enums::MessageReplyHeader::Header(h) => h.reply_to_msg_id,
                _ => None,
            });
            out.push(ScheduledMessageItem {
                id: msg.id,
                text: msg.message,
                date: msg.date,
                scheduled_date: (msg.date as i64) * 1000,
                is_outgoing: msg.out,
                is_when_online: msg.date == 0x7fff_fffe,
                reply_to_msg_id,
            });
        }
    }
    Ok(out)
}

pub async fn send_scheduled_message_now(
    pool: &MtprotoPool,
    account_id: &str,
    chat_id: &str,
    message_id: i32,
) -> Result<bool, String> {
    let client = pool.get_connected_client(account_id)?;
    let input_peer = pool.resolve_input_peer(account_id, chat_id).await?;
    client
        .invoke(&tl::functions::messages::SendScheduledMessages {
            peer: input_peer,
            id: vec![message_id],
        })
        .await
        .map_err(|e| format!("messages.sendScheduledMessages failed: {e}"))?;
    Ok(true)
}

pub async fn delete_scheduled_messages(
    pool: &MtprotoPool,
    account_id: &str,
    chat_id: &str,
    message_ids: &[i32],
) -> Result<bool, String> {
    let client = pool.get_connected_client(account_id)?;
    let input_peer = pool.resolve_input_peer(account_id, chat_id).await?;
    client
        .invoke(&tl::functions::messages::DeleteScheduledMessages {
            peer: input_peer,
            id: message_ids.to_vec(),
        })
        .await
        .map_err(|e| format!("messages.deleteScheduledMessages failed: {e}"))?;
    Ok(true)
}

pub async fn create_poll(
    pool: &MtprotoPool,
    account_id: &str,
    chat_id: &str,
    question: &str,
    answers: &[String],
    options: Option<CreatePollOptions>,
) -> Result<bool, String> {
    let client = pool.get_connected_client(account_id)?;
    let input_peer = pool.resolve_input_peer(account_id, chat_id).await?;
    let opts = options.unwrap_or_default();
    let is_quiz = opts.quiz.unwrap_or(false);
    let correct_answers = if is_quiz {
        Some(vec![opts.correct_option_index.unwrap_or(0)])
    } else {
        opts.correct_option_index.map(|i| vec![i])
    };

    let tl_answers: Vec<tl::enums::PollAnswer> = answers
        .iter()
        .enumerate()
        .map(|(idx, text)| {
            tl::enums::PollAnswer::Answer(tl::types::PollAnswer {
                text: tl::enums::TextWithEntities::Entities(tl::types::TextWithEntities {
                    text: text.clone(),
                    entities: Vec::new(),
                }),
                option: vec![idx as u8],
                media: None,
                added_by: None,
                date: None,
            })
        })
        .collect();

    let solution_entities = opts.solution.as_ref().map(|_| Vec::new());

    client
        .invoke(&tl::functions::messages::SendMedia {
            silent: false,
            background: false,
            clear_draft: false,
            noforwards: false,
            update_stickersets_order: false,
            invert_media: false,
            allow_paid_floodskip: false,
            peer: input_peer,
            reply_to: None,
            media: tl::enums::InputMedia::Poll(Box::new(tl::types::InputMediaPoll {
                poll: tl::enums::Poll::Poll(tl::types::Poll {
                    id: 0,
                    closed: false,
                    public_voters: !opts.anonymous.unwrap_or(true),
                    multiple_choice: opts.multiple_choice.unwrap_or(false),
                    quiz: is_quiz,
                    open_answers: false,
                    revoting_disabled: false,
                    shuffle_answers: false,
                    hide_results_until_close: false,
                    creator: false,
                    subscribers_only: false,
                    question: tl::enums::TextWithEntities::Entities(tl::types::TextWithEntities {
                        text: question.to_string(),
                        entities: Vec::new(),
                    }),
                    answers: tl_answers,
                    close_period: None,
                    close_date: None,
                    countries_iso2: None,
                    hash: 0,
                }),
                correct_answers,
                attached_media: None,
                solution: opts.solution,
                solution_entities,
                solution_media: None,
            })),
            message: String::new(),
            random_id: rand::random::<i64>().abs().max(1),
            reply_markup: None,
            entities: None,
            schedule_date: None,
            schedule_repeat_period: None,
            send_as: None,
            quick_reply_shortcut: None,
            effect: None,
            allow_paid_stars: None,
            suggested_post: None,
            transcribed: false,
            transcription_timestamps: None,
        })
        .await
        .map_err(|e| format!("createPoll failed: {e}"))?;
    Ok(true)
}

pub async fn send_vote(
    pool: &MtprotoPool,
    account_id: &str,
    chat_id: &str,
    message_id: i32,
    options: &[String],
) -> Result<bool, String> {
    let client = pool.get_connected_client(account_id)?;
    let input_peer = pool.resolve_input_peer(account_id, chat_id).await?;
    let tl_opts: Vec<Vec<u8>> = options
        .iter()
        .map(|opt| hex::decode(opt).unwrap_or_else(|_| opt.as_bytes().to_vec()))
        .collect();

    client
        .invoke(&tl::functions::messages::SendVote {
            peer: input_peer,
            msg_id: message_id,
            options: tl_opts,
        })
        .await
        .map_err(|e| format!("messages.sendVote failed: {e}"))?;
    Ok(true)
}

pub async fn stop_poll(
    pool: &MtprotoPool,
    account_id: &str,
    chat_id: &str,
    message_id: i32,
) -> Result<bool, String> {
    let client = pool.get_connected_client(account_id)?;
    let input_peer = pool.resolve_input_peer(account_id, chat_id).await?;

    let raw_msg = if let Some(cached) = pool.get_cached_raw_message(account_id, chat_id, message_id) {
        Some(cached)
    } else {
        let id = vec![tl::enums::InputMessage::Id(tl::types::InputMessageId {
            id: message_id,
        })];
        let res = if let tl::enums::InputPeer::Channel(ch) = &input_peer {
            client
                .invoke(&tl::functions::channels::GetMessages {
                    channel: tl::enums::InputChannel::Channel(tl::types::InputChannel {
                        channel_id: ch.channel_id,
                        access_hash: ch.access_hash,
                    }),
                    id,
                })
                .await
                .ok()
        } else {
            client
                .invoke(&tl::functions::messages::GetMessages { id })
                .await
                .ok()
        };
        res.and_then(|r| unpack_messages_response(r).0.into_iter().next())
    };

    let Some(tl::enums::Message::Message(msg)) = raw_msg else {
        return Err("Poll message not found.".to_string());
    };
    let Some(tl::enums::MessageMedia::Poll(poll_media)) = msg.media else {
        return Err("Target message does not contain a poll.".to_string());
    };

    let tl::enums::Poll::Poll(mut poll) = poll_media.poll;
    poll.closed = true;

    client
        .invoke(&tl::functions::messages::EditMessage {
            no_webpage: false,
            invert_media: false,
            peer: input_peer,
            id: message_id,
            message: None,
            media: Some(tl::enums::InputMedia::Poll(Box::new(tl::types::InputMediaPoll {
                poll: tl::enums::Poll::Poll(poll),
                correct_answers: None,
                attached_media: None,
                solution: None,
                solution_entities: None,
                solution_media: None,
            }))),
            reply_markup: None,
            entities: None,
            schedule_date: None,
            schedule_repeat_period: None,
            quick_reply_shortcut_id: None,
            rich_message: None,
            transcribed: false,
            transcription_timestamps: None,
        })
        .await
        .map_err(|e| format!("stopPoll failed: {e}"))?;
    Ok(true)
}

pub async fn search_messages(
    pool: &MtprotoPool,
    account_id: &str,
    chat_id: &str,
    query: &str,
    options: Option<SearchMessagesOptions>,
) -> Result<Vec<MessageItem>, String> {
    let client = pool.get_connected_client(account_id)?;
    let opts = options.unwrap_or_default();
    let is_self = chat_id.eq_ignore_ascii_case("me")
        || chat_id.eq_ignore_ascii_case("self")
        || chat_id == account_id;
    let input_peer = pool.resolve_input_peer(account_id, chat_id).await?;
    let filter = resolve_messages_filter(opts.filter_type.as_deref());

    let saved_peer_id = match opts.saved_source_id.as_deref() {
        Some(sp) if !sp.trim().is_empty() => pool.resolve_input_peer(account_id, sp).await.ok(),
        _ => None,
    };
    let from_id = match opts.from_id.as_deref() {
        Some(fid) if !fid.trim().is_empty() => pool.resolve_input_peer(account_id, fid).await.ok(),
        _ => None,
    };
    let saved_reaction = opts.saved_tag.as_deref().map(|tag| {
        vec![tl::enums::Reaction::Emoji(tl::types::ReactionEmoji {
            emoticon: tag.trim().to_string(),
        })]
    });

    let res = client
        .invoke(&tl::functions::messages::Search {
            peer: input_peer,
            q: query.to_string(),
            from_id,
            saved_peer_id,
            saved_reaction,
            top_msg_id: opts.top_msg_id,
            filter,
            min_date: opts.min_date.unwrap_or(0),
            max_date: opts.max_date.unwrap_or(0),
            offset_id: opts.offset_id.unwrap_or(0),
            add_offset: 0,
            limit: opts.limit.unwrap_or(50).clamp(1, 100) as i32,
            max_id: 0,
            min_id: 0,
            hash: 0,
        })
        .await
        .map_err(|e| format!("messages.search failed: {e}"))?;

    let (raw_msgs, users, chats, _) = unpack_messages_response(res);
    let lookup = TlPeerLookup::from_vecs(users, chats);
    pool.cache_tl_peers(account_id, &lookup).await;

    let mut raw_map = HashMap::with_capacity(raw_msgs.len());
    for m in &raw_msgs {
        raw_map.insert(m.id(), m.clone());
    }
    let read_outbox = pool.get_read_outbox_max_id(account_id, chat_id);
    Ok(raw_msgs
        .iter()
        .filter_map(|m| {
            map_tl_message_to_item(
                m,
                account_id,
                chat_id,
                &lookup,
                &raw_map,
                is_self,
                read_outbox,
            )
        })
        .collect())
}

#[allow(clippy::too_many_arguments)]
pub async fn search_global(
    pool: &MtprotoPool,
    account_id: &str,
    query: &str,
    filter_type: Option<&str>,
    limit: Option<usize>,
    min_date: i32,
    max_date: i32,
    chat_type_scope: Option<&str>,
) -> Result<Vec<MessageItem>, String> {
    let acc_info = pool.get_account_info(account_id);
    if acc_info.as_ref().and_then(|a| a.is_bot).unwrap_or(false) {
        return Ok(Vec::new());
    }
    let client = pool.get_connected_client(account_id)?;
    let scope = chat_type_scope.unwrap_or("all");
    let res = client
        .invoke(&tl::functions::messages::SearchGlobal {
            broadcasts_only: scope == "channels",
            groups_only: scope == "groups",
            users_only: scope == "private",
            community: None,
            folder_id: None,
            q: query.to_string(),
            filter: resolve_messages_filter(filter_type),
            min_date,
            max_date,
            offset_rate: 0,
            offset_peer: tl::enums::InputPeer::Empty,
            offset_id: 0,
            limit: limit.unwrap_or(40).clamp(1, 100) as i32,
        })
        .await
        .map_err(|e| format!("messages.searchGlobal failed: {e}"))?;

    let (raw_msgs, users, chats, _) = unpack_messages_response(res);
    let lookup = TlPeerLookup::from_vecs(users, chats);
    pool.cache_tl_peers(account_id, &lookup).await;

    let empty_map = HashMap::new();
    let mut items = Vec::new();
    for m in &raw_msgs {
        let peer_id = match m {
            tl::enums::Message::Message(inner) => peer_id_from_tl_peer(&inner.peer_id),
            _ => continue,
        };
        let chat_title = match m {
            tl::enums::Message::Message(inner) => lookup.resolve_peer_name(&inner.peer_id),
            _ => None,
        };
        if let Some(mut item) = map_tl_message_to_item(
            m,
            account_id,
            &peer_id,
            &lookup,
            &empty_map,
            false,
            0,
        ) {
            item.chat_title = chat_title.clone();
            if item.sender_name.is_none() {
                item.sender_name = chat_title;
            }
            if !item.text.is_empty() || item.media_type.is_some() {
                items.push(item);
            }
        }
    }
    Ok(items)
}

pub async fn search_public_peers(
    pool: &MtprotoPool,
    account_id: &str,
    query: &str,
) -> Result<Vec<DialogItem>, String> {
    let client = pool.get_connected_client(account_id)?;
    let res = client
        .invoke(&tl::functions::contacts::Search {
            broadcasts: false,
            bots: false,
            q: query.to_string(),
            limit: 30,
        })
        .await
        .map_err(|e| format!("contacts.search failed: {e}"))?;

    let tl::enums::contacts::Found::Found(found) = res;
    let lookup = TlPeerLookup::from_vecs(found.users, found.chats);
    pool.cache_tl_peers(account_id, &lookup).await;

    let mut out = Vec::new();
    let mut seen = HashSet::new();

    let convert_peer = |peer: &tl::enums::Peer, is_my: bool| -> Option<DialogItem> {
        let pid = peer_id_from_tl_peer(peer);
        match peer {
            tl::enums::Peer::User(u) => {
                let user = lookup.users.get(&u.user_id)?;
                Some(DialogItem {
                    id: pid,
                    account_id: account_id.to_string(),
                    title: format_user_name(user),
                    is_user: true,
                    is_bot: user.bot,
                    username: user.username.clone(),
                    access_hash: user.access_hash.map(|h| h.to_string()),
                    is_my_peer: Some(is_my),
                    ..Default::default()
                })
            }
            tl::enums::Peer::Channel(ch) => {
                let chat = lookup.chats.get(&ch.channel_id)?;
                let (title, is_broadcast, username, access_hash) = match chat {
                    tl::enums::Chat::Channel(c) => (
                        c.title.clone(),
                        c.broadcast,
                        c.username.clone(),
                        c.access_hash.map(|h| h.to_string()),
                    ),
                    _ => (chat_title(chat)?, false, None, None),
                };
                Some(DialogItem {
                    id: pid,
                    account_id: account_id.to_string(),
                    title,
                    is_group: !is_broadcast,
                    is_channel: is_broadcast,
                    is_broadcast: Some(is_broadcast),
                    username,
                    access_hash,
                    is_my_peer: Some(is_my),
                    ..Default::default()
                })
            }
            tl::enums::Peer::Chat(c) => {
                let chat = lookup.chats.get(&c.chat_id)?;
                Some(DialogItem {
                    id: pid,
                    account_id: account_id.to_string(),
                    title: chat_title(chat)?,
                    is_group: true,
                    is_my_peer: Some(is_my),
                    ..Default::default()
                })
            }
        }
    };

    for p in &found.my_results {
        if let Some(item) = convert_peer(p, true) {
            if seen.insert(item.id.clone()) {
                out.push(item);
            }
        }
    }
    for p in &found.results {
        if let Some(item) = convert_peer(p, false) {
            if seen.insert(item.id.clone()) {
                out.push(item);
            }
        }
    }
    Ok(out)
}

pub async fn get_shared_media(
    pool: &MtprotoPool,
    account_id: &str,
    chat_id: &str,
    media_type: &str,
    offset_id: i32,
    limit: usize,
) -> Result<SharedMediaResponse, String> {
    let client = pool.get_connected_client(account_id)?;
    let input_peer = pool.resolve_input_peer(account_id, chat_id).await?;
    let lim = limit.clamp(1, 100) as i32;

    let res = client
        .invoke(&tl::functions::messages::Search {
            peer: input_peer,
            q: String::new(),
            from_id: None,
            saved_peer_id: None,
            saved_reaction: None,
            top_msg_id: None,
            filter: resolve_messages_filter(Some(media_type)),
            min_date: 0,
            max_date: 0,
            offset_id,
            add_offset: 0,
            limit: lim,
            max_id: 0,
            min_id: 0,
            hash: 0,
        })
        .await
        .map_err(|e| format!("getSharedMedia failed: {e}"))?;

    let (raw_msgs, users, chats, total_count) = unpack_messages_response(res);
    let lookup = TlPeerLookup::from_vecs(users, chats);
    let empty_map = HashMap::new();
    let is_self = chat_id.eq_ignore_ascii_case("me") || chat_id == account_id;

    let mut items = Vec::new();
    for raw in &raw_msgs {
        if let Some(msg) = map_tl_message_to_item(raw, account_id, chat_id, &lookup, &empty_map, is_self, 0) {
            let item_type = msg
                .media_type
                .clone()
                .unwrap_or_else(|| media_type.to_string());
            items.push(SharedMediaItem {
                id: msg.id,
                chat_id: chat_id.to_string(),
                account_id: account_id.to_string(),
                date: msg.date,
                item_type,
                caption: if msg.text.is_empty() {
                    None
                } else {
                    Some(msg.text.clone())
                },
                text: Some(msg.text),
                file_name: msg.media_file_name,
                file_size: msg.media_file_size,
                mime_type: msg.media_mime_type,
                thumbnail_url: msg.stripped_thumb.or(msg.media_thumbnail_url),
                url: msg.media_url,
                title: msg.media_title,
                description: None,
                performer: msg.media_performer,
                duration: msg.media_duration,
                media_obj: None,
            });
        }
    }

    let next_offset_id = items.last().map(|i| i.id).unwrap_or(0);
    let has_more = items.len() >= lim as usize;
    Ok(SharedMediaResponse {
        items,
        total_count,
        next_offset_id,
        has_more,
    })
}

pub async fn get_message_read_participants(
    pool: &MtprotoPool,
    account_id: &str,
    chat_id: &str,
    message_id: i32,
) -> Result<Vec<ReadParticipantItem>, String> {
    let client = pool.get_connected_client(account_id)?;
    let input_peer = pool.resolve_input_peer(account_id, chat_id).await?;
    let res = client
        .invoke(&tl::functions::messages::GetMessageReadParticipants {
            peer: input_peer,
            msg_id: message_id,
        })
        .await
        .map_err(|e| format!("messages.getMessageReadParticipants failed: {e}"))?;

    Ok(res
        .into_iter()
        .map(|rp| {
            let tl::enums::ReadParticipantDate::Date(d) = rp;
            ReadParticipantItem {
                user_id: d.user_id.to_string(),
                date: (d.date as i64) * 1000,
                name: None,
            }
        })
        .collect())
}

pub async fn send_typing(
    pool: &MtprotoPool,
    account_id: &str,
    chat_id: &str,
    status: &str,
) -> Result<bool, String> {
    let client = pool.get_connected_client(account_id)?;
    let input_peer = pool.resolve_input_peer(account_id, chat_id).await?;
    let action = match status.trim().to_ascii_lowercase().as_str() {
        "cancel" => tl::enums::SendMessageAction::SendMessageCancelAction,
        "record_video" | "recording_video" => {
            tl::enums::SendMessageAction::SendMessageRecordVideoAction
        }
        "upload_video" => tl::enums::SendMessageAction::SendMessageUploadVideoAction(
            tl::types::SendMessageUploadVideoAction { progress: 0 },
        ),
        "record_audio" | "record_voice" | "recording_voice" => {
            tl::enums::SendMessageAction::SendMessageRecordAudioAction
        }
        "upload_audio" | "upload_voice" => {
            tl::enums::SendMessageAction::SendMessageUploadAudioAction(
                tl::types::SendMessageUploadAudioAction { progress: 0 },
            )
        }
        "upload_photo" => tl::enums::SendMessageAction::SendMessageUploadPhotoAction(
            tl::types::SendMessageUploadPhotoAction { progress: 0 },
        ),
        "upload_document" => tl::enums::SendMessageAction::SendMessageUploadDocumentAction(
            tl::types::SendMessageUploadDocumentAction { progress: 0 },
        ),
        "choose_sticker" => tl::enums::SendMessageAction::SendMessageChooseStickerAction,
        _ => tl::enums::SendMessageAction::SendMessageTypingAction,
    };

    client
        .invoke(&tl::functions::messages::SetTyping {
            peer: input_peer,
            top_msg_id: None,
            action,
        })
        .await
        .map_err(|e| format!("messages.setTyping failed: {e}"))
}

pub async fn get_call_log(
    pool: &MtprotoPool,
    account_id: &str,
    limit: i32,
    offset_id: i32,
    missed_only: bool,
) -> Result<Value, String> {
    let client = pool.get_connected_client(account_id)?;
    let lim = limit.clamp(1, 100);
    let res = client
        .invoke(&tl::functions::messages::Search {
            peer: tl::enums::InputPeer::Empty,
            q: String::new(),
            from_id: None,
            saved_peer_id: None,
            saved_reaction: None,
            top_msg_id: None,
            filter: tl::enums::MessagesFilter::InputMessagesFilterPhoneCalls(
                tl::types::InputMessagesFilterPhoneCalls {
                    missed: missed_only,
                },
            ),
            min_date: 0,
            max_date: 0,
            offset_id: offset_id.max(0),
            add_offset: 0,
            limit: lim,
            max_id: 0,
            min_id: 0,
            hash: 0,
        })
        .await
        .map_err(|e| format!("messages.search (call log) failed: {e}"))?;

    let (raw_msgs, users, chats, total_count) = unpack_messages_response(res);
    let lookup = TlPeerLookup::from_vecs(users, chats);
    pool.cache_tl_peers(account_id, &lookup).await;

    let mut items = Vec::new();
    for raw in &raw_msgs {
        let tl::enums::Message::Service(svc) = raw else {
            continue;
        };
        let tl::enums::MessageAction::PhoneCall(call) = &svc.action else {
            continue;
        };
        let peer_id = peer_id_from_tl_peer(&svc.peer_id);
        let user = match &svc.peer_id {
            tl::enums::Peer::User(pu) => lookup.users.get(&pu.user_id),
            _ => None,
        };
        let title = user
            .map(format_user_name)
            .or_else(|| lookup.resolve_peer_name(&svc.peer_id))
            .unwrap_or_else(|| peer_id.clone());
        let username = user.and_then(|u| u.username.clone());
        let avatar_url = user
            .and_then(|u| u.photo.as_ref())
            .and_then(extract_stripped_thumb_from_user_photo);
        let reason = match &call.reason {
            Some(tl::enums::PhoneCallDiscardReason::Missed) => "missed",
            Some(tl::enums::PhoneCallDiscardReason::Busy) => "busy",
            Some(tl::enums::PhoneCallDiscardReason::Hangup) => "hangup",
            Some(tl::enums::PhoneCallDiscardReason::Disconnect) => "disconnect",
            _ => "unknown",
        };
        items.push(json!({
            "id": svc.id,
            "peerId": peer_id,
            "title": title,
            "username": username,
            "avatarUrl": avatar_url,
            "date": svc.date,
            "duration": call.duration.unwrap_or(0),
            "isOutgoing": svc.out,
            "isMissed": !svc.out && reason == "missed",
            "isVideo": call.video,
            "reason": reason,
        }));
    }

    let total = if total_count > 0 {
        total_count
    } else {
        items.len() as i32
    };
    Ok(json!({
        "items": items,
        "total": total,
    }))
}

pub async fn get_discussion_message(
    pool: &MtprotoPool,
    account_id: &str,
    chat_id: &str,
    msg_id: i32,
) -> Result<Value, String> {
    let client = pool.get_connected_client(account_id)?;
    let input_peer = pool.resolve_input_peer(account_id, chat_id).await?;
    let res = client
        .invoke(&tl::functions::messages::GetDiscussionMessage {
            peer: input_peer,
            msg_id,
        })
        .await
        .map_err(|e| format!("messages.getDiscussionMessage failed: {e}"))?;

    let tl::enums::messages::DiscussionMessage::Message(dm) = res;
    let lookup = TlPeerLookup::from_vecs(dm.users, dm.chats.clone());
    pool.cache_tl_peers(account_id, &lookup).await;

    let (discussion_chat_id, discussion_chat_title) = match dm.chats.first() {
        Some(tl::enums::Chat::Channel(c)) => (format!("-100{}", c.id), Some(c.title.clone())),
        Some(tl::enums::Chat::Chat(c)) => (format!("-{}", c.id), Some(c.title.clone())),
        Some(other) => (String::new(), chat_title(other)),
        None => (String::new(), None),
    };

    let target_chat = if discussion_chat_id.is_empty() {
        chat_id
    } else {
        discussion_chat_id.as_str()
    };
    let empty_map = HashMap::new();
    let messages: Vec<MessageItem> = dm
        .messages
        .iter()
        .filter_map(|m| {
            map_tl_message_to_item(m, account_id, target_chat, &lookup, &empty_map, false, 0)
        })
        .collect();

    Ok(json!({
        "channelId": chat_id,
        "channelPostId": msg_id,
        "discussionChatId": discussion_chat_id,
        "discussionChatTitle": discussion_chat_title,
        "topMsgId": dm.max_id,
        "readInboxMaxId": dm.read_inbox_max_id,
        "readOutboxMaxId": dm.read_outbox_max_id,
        "unreadCount": dm.unread_count,
        "messages": messages,
    }))
}

pub async fn get_topic_messages_for_export(
    pool: &MtprotoPool,
    account_id: &str,
    chat_id: &str,
    topic_id: i32,
    limit: Option<usize>,
    offset_id: i32,
    from_date: Option<i64>,
    to_date: Option<i64>,
) -> Result<Vec<MessageItem>, String> {
    let client = pool.get_connected_client(account_id)?;
    let input_peer = pool.resolve_input_peer(account_id, chat_id).await?;
    let lim = limit.unwrap_or(100).clamp(1, 100) as i32;
    let is_self = chat_id.eq_ignore_ascii_case("me")
        || chat_id.eq_ignore_ascii_case("self")
        || chat_id == account_id;

    let replies_res = client
        .invoke(&tl::functions::messages::GetReplies {
            peer: input_peer.clone(),
            msg_id: topic_id,
            offset_id,
            offset_date: 0,
            add_offset: 0,
            limit: lim,
            max_id: 0,
            min_id: 0,
            hash: 0,
        })
        .await;

    let (raw_msgs, users, chats) = match replies_res {
        Ok(res) => {
            let (m, u, c, _) = unpack_messages_response(res);
            if !m.is_empty() {
                (m, u, c)
            } else {
                let search_res = client
                    .invoke(&tl::functions::messages::Search {
                        peer: input_peer,
                        q: String::new(),
                        from_id: None,
                        saved_peer_id: None,
                        saved_reaction: None,
                        top_msg_id: Some(topic_id),
                        filter: tl::enums::MessagesFilter::InputMessagesFilterEmpty,
                        min_date: from_date.map(normalize_export_epoch_secs).unwrap_or(0) as i32,
                        max_date: to_date.map(normalize_export_epoch_secs).unwrap_or(0) as i32,
                        offset_id,
                        add_offset: 0,
                        limit: lim,
                        max_id: 0,
                        min_id: 0,
                        hash: 0,
                    })
                    .await
                    .map_err(|e| format!("messages.search (topic export) failed: {e}"))?;
                let (sm, su, sc, _) = unpack_messages_response(search_res);
                (sm, su, sc)
            }
        }
        Err(_) => {
            let search_res = client
                .invoke(&tl::functions::messages::Search {
                    peer: input_peer,
                    q: String::new(),
                    from_id: None,
                    saved_peer_id: None,
                    saved_reaction: None,
                    top_msg_id: Some(topic_id),
                    filter: tl::enums::MessagesFilter::InputMessagesFilterEmpty,
                    min_date: from_date.map(normalize_export_epoch_secs).unwrap_or(0) as i32,
                    max_date: to_date.map(normalize_export_epoch_secs).unwrap_or(0) as i32,
                    offset_id,
                    add_offset: 0,
                    limit: lim,
                    max_id: 0,
                    min_id: 0,
                    hash: 0,
                })
                .await
                .map_err(|e| format!("messages.search (topic export) failed: {e}"))?;
            let (sm, su, sc, _) = unpack_messages_response(search_res);
            (sm, su, sc)
        }
    };

    let lookup = TlPeerLookup::from_vecs(users, chats);
    pool.cache_tl_peers(account_id, &lookup).await;
    let mut raw_map = HashMap::with_capacity(raw_msgs.len());
    for m in &raw_msgs {
        raw_map.insert(m.id(), m.clone());
    }
    let read_outbox = pool.get_read_outbox_max_id(account_id, chat_id);
    let mut items: Vec<MessageItem> = raw_msgs
        .iter()
        .filter_map(|m| {
            map_tl_message_to_item(
                m,
                account_id,
                chat_id,
                &lookup,
                &raw_map,
                is_self,
                read_outbox,
            )
        })
        .collect();
    items.sort_by_key(|m| (m.date, m.id));
    Ok(items)
}

#[allow(dead_code)]
fn _peer_kind_check(k: PeerKind) -> bool {
    matches!(k, PeerKind::User | PeerKind::Chat | PeerKind::Channel)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_message_splitting_over_4096_boundary() {
        let mut text = String::new();
        for i in 0..300 {
            text.push_str(&format!("Line {i}: clinical telemetry check passed.\n"));
        }
        assert!(text.chars().count() > 4096);
        let chunks = split_message_text(&text, TELEGRAM_MAX_MESSAGE_CHARS);
        assert!(chunks.len() >= 3);
        for chunk in &chunks {
            assert!(!chunk.is_empty());
            assert!(chunk.chars().count() <= TELEGRAM_MAX_MESSAGE_CHARS);
        }
        let rejoined_len: usize = chunks.iter().map(|c| c.len()).sum();
        assert!(rejoined_len > 9000);
    }

    #[test]
    fn test_resolve_messages_filter_mapping() {
        assert!(matches!(
            resolve_messages_filter(Some("media")),
            tl::enums::MessagesFilter::InputMessagesFilterPhotoVideo
        ));
        assert!(matches!(
            resolve_messages_filter(Some("files")),
            tl::enums::MessagesFilter::InputMessagesFilterDocument
        ));
        assert!(matches!(
            resolve_messages_filter(Some("links")),
            tl::enums::MessagesFilter::InputMessagesFilterUrl
        ));
        assert!(matches!(
            resolve_messages_filter(Some("voice")),
            tl::enums::MessagesFilter::InputMessagesFilterRoundVoice
        ));
        assert!(matches!(
            resolve_messages_filter(Some("audio")),
            tl::enums::MessagesFilter::InputMessagesFilterMusic
        ));
    }

    fn make_test_msg(id: i32, peer: tl::enums::Peer, text: &str) -> tl::enums::Message {
        tl::enums::Message::Message(tl::types::Message {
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
            id,
            from_id: None,
            from_boosts_applied: None,
            from_rank: None,
            peer_id: peer,
            saved_peer_id: None,
            fwd_from: None,
            via_bot_id: None,
            via_business_bot_id: None,
            guestchat_via_from: None,
            reply_to: None,
            date: 1700000000,
            message: text.to_string(),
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
        })
    }

    #[test]
    fn test_bot_get_messages_excludes_cross_chat_peers() {
        let target_msg = make_test_msg(
            10,
            tl::enums::Peer::User(tl::types::PeerUser { user_id: 111222 }),
            "Target user message",
        );
        let other_user_msg = make_test_msg(
            11,
            tl::enums::Peer::User(tl::types::PeerUser { user_id: 999888 }),
            "Leaked other user message",
        );
        let other_group_msg = make_test_msg(
            12,
            tl::enums::Peer::Chat(tl::types::PeerChat { chat_id: 111222 }),
            "Leaked group with same numeric id",
        );
        let empty_msg = tl::enums::Message::Empty(tl::types::MessageEmpty {
            id: 13,
            peer_id: Some(tl::enums::Peer::User(tl::types::PeerUser { user_id: 111222 })),
        });

        let filtered = filter_bot_messages_for_peer(
            vec![target_msg, other_user_msg, other_group_msg, empty_msg],
            "5000",
            "111222",
        );
        assert_eq!(filtered.len(), 1);
        assert_eq!(filtered[0].id(), 10);

        // Also verify channel -100 prefix matching
        let chan_msg = make_test_msg(
            20,
            tl::enums::Peer::Channel(tl::types::PeerChannel { channel_id: 777666 }),
            "Channel post",
        );
        let wrong_chan = make_test_msg(
            21,
            tl::enums::Peer::Channel(tl::types::PeerChannel { channel_id: 555444 }),
            "Wrong channel",
        );
        let filtered_chan = filter_bot_messages_for_peer(
            vec![chan_msg, wrong_chan],
            "5000",
            "-100777666",
        );
        assert_eq!(filtered_chan.len(), 1);
        assert_eq!(filtered_chan[0].id(), 20);
    }

    #[test]
    fn test_export_topic_and_date_range_filtering() {
        assert_eq!(normalize_export_epoch_secs(1_700_000_000_000), 1_700_000_000);
        assert_eq!(normalize_export_epoch_secs(1_700_000_000), 1_700_000_000);

        let msgs = vec![
            MessageItem {
                id: 10,
                date: 1_700_000_100,
                reply_to_msg_id: Some(42),
                media_type: None,
                text: "Topic 42 early".to_string(),
                ..Default::default()
            },
            MessageItem {
                id: 42,
                date: 1_700_000_200,
                reply_to_msg_id: None,
                media_type: Some("photo".to_string()),
                text: "Topic 42 root".to_string(),
                ..Default::default()
            },
            MessageItem {
                id: 99,
                date: 1_700_000_300,
                reply_to_msg_id: Some(77),
                media_type: Some("photo".to_string()),
                text: "Other topic".to_string(),
                ..Default::default()
            },
        ];

        let topic_msgs = filter_cached_topic_messages(msgs.clone(), 42);
        assert_eq!(topic_msgs.len(), 2);

        let filtered = filter_messages_for_export(
            topic_msgs,
            &ExportHistoryFilter {
                limit: 100,
                topic_id: Some(42),
                from_date: Some(1_700_000_150_000),
                to_date: Some(1_700_000_250),
                selected_types: vec!["photo".to_string()],
            },
        );
        assert_eq!(filtered.len(), 1);
        assert_eq!(filtered[0].id, 42);
    }
}
