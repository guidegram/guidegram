use crate::models::{
    AdminLogItem, AdminLogResponse, ChannelBoostStatus, ChatParticipantSummary, DialogItem,
    ForumTopicItem,
};
use crate::mtproto::client_pool::MtprotoPool;
use crate::mtproto::mappers::{
    extract_stripped_thumb_from_chat_photo, extract_stripped_thumb_from_user_photo,
    format_user_name, TlPeerLookup,
};
use crate::storage::dialogs_repo;
use grammers_tl_types as tl;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct ForumTopicInput {
    pub title: Option<String>,
    pub closed: Option<bool>,
    pub hidden: Option<bool>,
    pub icon_emoji_id: Option<String>,
    pub icon_color: Option<i32>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct AdminRightsInput {
    pub change_info: Option<bool>,
    pub post_messages: Option<bool>,
    pub edit_messages: Option<bool>,
    pub delete_messages: Option<bool>,
    pub ban_users: Option<bool>,
    pub invite_users: Option<bool>,
    pub pin_messages: Option<bool>,
    pub add_admins: Option<bool>,
    pub anonymous: Option<bool>,
    pub manage_call: Option<bool>,
    pub other: Option<bool>,
    pub manage_topics: Option<bool>,
    pub post_stories: Option<bool>,
    pub edit_stories: Option<bool>,
    pub delete_stories: Option<bool>,
    pub manage_direct_messages: Option<bool>,
    pub manage_ranks: Option<bool>,
    pub manage_linked_peers: Option<bool>,
    pub manage_welcome_messages: Option<bool>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct BannedRightsInput {
    pub view_messages: Option<bool>,
    pub send_messages: Option<bool>,
    pub send_media: Option<bool>,
    pub send_stickers: Option<bool>,
    pub send_gifs: Option<bool>,
    pub send_games: Option<bool>,
    pub send_inline: Option<bool>,
    pub embed_links: Option<bool>,
    pub send_polls: Option<bool>,
    pub change_info: Option<bool>,
    pub invite_users: Option<bool>,
    pub pin_messages: Option<bool>,
    pub manage_topics: Option<bool>,
    pub send_photos: Option<bool>,
    pub send_videos: Option<bool>,
    pub send_roundvideos: Option<bool>,
    pub send_audios: Option<bool>,
    pub send_voices: Option<bool>,
    pub send_docs: Option<bool>,
    pub send_plain: Option<bool>,
    pub edit_rank: Option<bool>,
    pub send_reactions: Option<bool>,
    pub manage_linked_peers: Option<bool>,
    pub until_date: Option<i32>,
}

fn extract_first_chat_from_updates(updates: &tl::enums::Updates) -> Option<tl::enums::Chat> {
    match updates {
        tl::enums::Updates::Updates(u) => u.chats.first().cloned(),
        tl::enums::Updates::Combined(u) => u.chats.first().cloned(),
        _ => None,
    }
}

pub async fn create_group(
    pool: &MtprotoPool,
    account_id: &str,
    title: &str,
    user_ids: &[String],
) -> Result<Option<DialogItem>, String> {
    let client = pool.get_connected_client(account_id)?;
    let mut users = Vec::with_capacity(user_ids.len());
    for uid in user_ids {
        if let Ok(iu) = pool.resolve_input_user(account_id, uid).await {
            users.push(iu);
        }
    }

    let res = client
        .invoke(&tl::functions::messages::CreateChat {
            users,
            title: title.trim().to_string(),
            ttl_period: None,
        })
        .await
        .map_err(|e| format!("messages.createChat failed: {e}"))?;

    let tl::enums::messages::InvitedUsers::Users(inv) = res;
    let Some(chat) = extract_first_chat_from_updates(&inv.updates) else {
        return Ok(None);
    };

    let lookup = TlPeerLookup::from_vecs(Vec::new(), vec![chat.clone()]);
    pool.cache_tl_peers(account_id, &lookup).await;

    let (id, chat_title_str, avatar_url) = match chat {
        tl::enums::Chat::Chat(c) => (
            format!("-{}", c.id),
            c.title,
            extract_stripped_thumb_from_chat_photo(&c.photo),
        ),
        _ => return Ok(None),
    };

    let dialog = DialogItem {
        id,
        account_id: account_id.to_string(),
        title: chat_title_str,
        is_group: true,
        is_creator: Some(true),
        is_admin: Some(true),
        can_send_messages: Some(true),
        avatar_url,
        ..Default::default()
    };
    let _ = dialogs_repo::upsert_dialogs(&pool.db, account_id, std::slice::from_ref(&dialog));
    Ok(Some(dialog))
}

pub async fn create_channel(
    pool: &MtprotoPool,
    account_id: &str,
    title: &str,
    about: &str,
    is_megagroup: bool,
) -> Result<Option<DialogItem>, String> {
    let client = pool.get_connected_client(account_id)?;
    let res = client
        .invoke(&tl::functions::channels::CreateChannel {
            broadcast: !is_megagroup,
            megagroup: is_megagroup,
            for_import: false,
            forum: false,
            title: title.trim().to_string(),
            about: about.trim().to_string(),
            geo_point: None,
            address: None,
            ttl_period: None,
        })
        .await
        .map_err(|e| format!("channels.createChannel failed: {e}"))?;

    let Some(chat) = extract_first_chat_from_updates(&res) else {
        return Ok(None);
    };

    let lookup = TlPeerLookup::from_vecs(Vec::new(), vec![chat.clone()]);
    pool.cache_tl_peers(account_id, &lookup).await;

    let tl::enums::Chat::Channel(ch) = chat else {
        return Ok(None);
    };

    let dialog = DialogItem {
        id: format!("-100{}", ch.id),
        account_id: account_id.to_string(),
        title: ch.title,
        is_group: is_megagroup,
        is_channel: !is_megagroup,
        is_broadcast: Some(!is_megagroup),
        is_creator: Some(true),
        is_admin: Some(true),
        can_send_messages: Some(true),
        username: ch.username,
        access_hash: ch.access_hash.map(|h| h.to_string()),
        avatar_url: extract_stripped_thumb_from_chat_photo(&ch.photo),
        ..Default::default()
    };
    let _ = dialogs_repo::upsert_dialogs(&pool.db, account_id, std::slice::from_ref(&dialog));
    Ok(Some(dialog))
}

pub async fn get_forum_topics(
    pool: &MtprotoPool,
    account_id: &str,
    chat_id: &str,
) -> Result<Vec<ForumTopicItem>, String> {
    let client = pool.get_connected_client(account_id)?;
    let input_peer = pool.resolve_input_peer(account_id, chat_id).await?;
    if !matches!(input_peer, tl::enums::InputPeer::Channel(_)) {
        return Ok(Vec::new());
    }

    let res = client
        .invoke(&tl::functions::messages::GetForumTopics {
            peer: input_peer,
            q: None,
            icon_emoji_id: None,
            closed: None,
            offset_date: 0,
            offset_id: 0,
            offset_topic: 0,
            limit: 100,
        })
        .await
        .map_err(|e| format!("messages.getForumTopics failed: {e}"))?;

    let tl::enums::messages::ForumTopics::Topics(ft) = res;
    let lookup = TlPeerLookup::from_vecs(ft.users, ft.chats);
    pool.cache_tl_peers(account_id, &lookup).await;

    let mut out = Vec::new();
    for topic in ft.topics {
        if let tl::enums::ForumTopic::Topic(t) = topic {
            let title = if t.title.is_empty() && t.id == 1 {
                "General".to_string()
            } else if t.title.is_empty() {
                format!("Topic {}", t.id)
            } else {
                t.title
            };
            out.push(ForumTopicItem {
                id: t.id,
                title,
                icon_color: Some(t.icon_color),
                icon_emoji_id: t.icon_emoji_id.filter(|&v| v != 0).map(|v| v.to_string()),
                top_message_id: Some(if t.top_message > 0 { t.top_message } else { t.id }),
                read_inbox_max_id: Some(t.read_inbox_max_id),
                unread_count: Some(t.unread_count),
                is_closed: Some(t.closed),
                is_hidden: Some(t.hidden),
                is_pinned: Some(t.pinned),
                date: Some(t.date as i64),
            });
        }
    }
    Ok(out)
}

pub async fn create_forum_topic(
    pool: &MtprotoPool,
    account_id: &str,
    chat_id: &str,
    title: &str,
    icon_color: Option<i32>,
    icon_emoji_id: Option<&str>,
) -> Result<Value, String> {
    let trimmed = title.trim();
    if trimmed.is_empty() {
        return Err("Topic title cannot be empty.".to_string());
    }
    if trimmed.len() > 128 {
        return Err("Topic title is too long (max 128 UTF-8 bytes).".to_string());
    }

    let client = pool.get_connected_client(account_id)?;
    let input_peer = pool.resolve_input_peer(account_id, chat_id).await?;
    let emoji_id = icon_emoji_id.and_then(|s| s.parse::<i64>().ok());
    let random_id = rand::random::<i64>().abs().max(1);

    let res = client
        .invoke(&tl::functions::messages::CreateForumTopic {
            title_missing: false,
            peer: input_peer,
            title: trimmed.to_string(),
            icon_color: Some(icon_color.unwrap_or(0x6fb9f0)),
            icon_emoji_id: emoji_id,
            random_id,
            send_as: None,
        })
        .await
        .map_err(|e| format!("messages.createForumTopic failed: {e}"))?;

    let mut topic_id: Option<i32> = None;
    let upd_list = match &res {
        tl::enums::Updates::Updates(u) => u.updates.as_slice(),
        tl::enums::Updates::Combined(u) => u.updates.as_slice(),
        _ => &[],
    };
    for upd in upd_list {
        let msg_opt = match upd {
            tl::enums::Update::NewMessage(m) => Some(&m.message),
            tl::enums::Update::NewChannelMessage(m) => Some(&m.message),
            _ => None,
        };
        if let Some(tl::enums::Message::Service(svc)) = msg_opt {
            if matches!(svc.action, tl::enums::MessageAction::TopicCreate(_)) {
                topic_id = Some(svc.id);
                break;
            }
        }
    }

    let topics = get_forum_topics(pool, account_id, chat_id)
        .await
        .unwrap_or_default();
    if topic_id.is_none() {
        topic_id = topics
            .iter()
            .filter(|t| t.title == trimmed)
            .max_by_key(|t| t.date.unwrap_or(0))
            .map(|t| t.id);
    }

    Ok(json!({
        "topicId": topic_id.unwrap_or(0),
        "topics": topics,
    }))
}

pub async fn edit_forum_topic(
    pool: &MtprotoPool,
    account_id: &str,
    chat_id: &str,
    topic_id: i32,
    input: ForumTopicInput,
) -> Result<Value, String> {
    if topic_id <= 0 {
        return Err("Invalid topic ID.".to_string());
    }
    let client = pool.get_connected_client(account_id)?;
    let input_peer = pool.resolve_input_peer(account_id, chat_id).await?;
    let icon_emoji_id = input
        .icon_emoji_id
        .as_deref()
        .map(|s| s.parse::<i64>().unwrap_or(0));

    client
        .invoke(&tl::functions::messages::EditForumTopic {
            peer: input_peer,
            topic_id,
            title: input.title.map(|t| t.trim().to_string()),
            icon_emoji_id,
            closed: input.closed,
            hidden: input.hidden,
        })
        .await
        .map_err(|e| format!("messages.editForumTopic failed: {e}"))?;

    let topics = get_forum_topics(pool, account_id, chat_id)
        .await
        .unwrap_or_default();
    Ok(json!({
        "topicId": topic_id,
        "topics": topics,
    }))
}

pub async fn set_forum_topic_pinned(
    pool: &MtprotoPool,
    account_id: &str,
    chat_id: &str,
    topic_id: i32,
    pinned: bool,
) -> Result<Value, String> {
    let client = pool.get_connected_client(account_id)?;
    let input_peer = pool.resolve_input_peer(account_id, chat_id).await?;
    client
        .invoke(&tl::functions::messages::UpdatePinnedForumTopic {
            peer: input_peer,
            topic_id,
            pinned,
        })
        .await
        .map_err(|e| format!("messages.updatePinnedForumTopic failed: {e}"))?;

    let topics = get_forum_topics(pool, account_id, chat_id)
        .await
        .unwrap_or_default();
    Ok(json!({
        "topicId": topic_id,
        "topics": topics,
    }))
}

pub async fn delete_forum_topic_history(
    pool: &MtprotoPool,
    account_id: &str,
    chat_id: &str,
    topic_id: i32,
) -> Result<Value, String> {
    if topic_id <= 1 {
        return Err("The General topic cannot be deleted.".to_string());
    }
    let client = pool.get_connected_client(account_id)?;
    let input_peer = pool.resolve_input_peer(account_id, chat_id).await?;

    loop {
        let res = client
            .invoke(&tl::functions::messages::DeleteTopicHistory {
                peer: input_peer.clone(),
                top_msg_id: topic_id,
            })
            .await
            .map_err(|e| format!("messages.deleteTopicHistory failed: {e}"))?;
        let tl::enums::messages::AffectedHistory::History(ah) = res;
        if ah.offset <= 0 {
            break;
        }
    }

    let topics = get_forum_topics(pool, account_id, chat_id)
        .await
        .unwrap_or_default();
    Ok(json!({
        "topicId": topic_id,
        "topics": topics,
    }))
}

pub async fn get_admin_log(
    pool: &MtprotoPool,
    account_id: &str,
    channel_id: &str,
    q: Option<&str>,
    limit: Option<i32>,
    max_id: Option<&str>,
) -> Result<AdminLogResponse, String> {
    let client = pool.get_connected_client(account_id)?;
    let Ok(channel) = pool.resolve_input_channel(account_id, channel_id).await else {
        return Ok(AdminLogResponse {
            events: Vec::new(),
            has_more: false,
        });
    };

    let lim = limit.unwrap_or(50).clamp(1, 100);
    let max_id_val = max_id.and_then(|s| s.parse::<i64>().ok()).unwrap_or(0);

    let res = client
        .invoke(&tl::functions::channels::GetAdminLog {
            channel,
            q: q.unwrap_or("").to_string(),
            events_filter: None,
            admins: None,
            max_id: max_id_val,
            min_id: 0,
            limit: lim,
        })
        .await
        .map_err(|e| format!("channels.getAdminLog failed: {e}"))?;

    let tl::enums::channels::AdminLogResults::Results(log) = res;
    let lookup = TlPeerLookup::from_vecs(log.users.clone(), log.chats.clone());
    pool.cache_tl_peers(account_id, &lookup).await;

    let mut events = Vec::with_capacity(log.events.len());
    for ev_enum in log.events {
        let tl::enums::ChannelAdminLogEvent::Event(ev) = ev_enum;
        let uid_str = ev.user_id.to_string();
        let user = lookup.users.get(&ev.user_id);
        let user_name = user
            .map(format_user_name)
            .unwrap_or_else(|| format!("User #{uid_str}"));
        let user_avatar_url = user
            .and_then(|u| u.photo.as_ref())
            .and_then(extract_stripped_thumb_from_user_photo);

        let (action_type, action_title, action_description, prev_value, new_value) =
            map_admin_log_action(&ev.action, &lookup);

        events.push(AdminLogItem {
            id: ev.id.to_string(),
            date: ev.date as i64,
            user_id: uid_str,
            user_name,
            user_avatar_url,
            action_type,
            action_title,
            action_description,
            prev_value,
            new_value,
        });
    }

    let has_more = events.len() >= lim as usize;
    Ok(AdminLogResponse { events, has_more })
}

fn map_admin_log_action(
    action: &tl::enums::ChannelAdminLogEventAction,
    lookup: &TlPeerLookup,
) -> (
    String,
    String,
    Option<String>,
    Option<String>,
    Option<String>,
) {
    match action {
        tl::enums::ChannelAdminLogEventAction::DeleteMessage(a) => {
            let desc = match &a.message {
                tl::enums::Message::Message(m) if !m.message.is_empty() => {
                    format!("\"{}\"", m.message)
                }
                _ => format!("Message #{}", a.message.id()),
            };
            (
                "delete_message".to_string(),
                "Deleted message".to_string(),
                Some(desc),
                None,
                None,
            )
        }
        tl::enums::ChannelAdminLogEventAction::EditMessage(a) => {
            let prev = match &a.prev_message {
                tl::enums::Message::Message(m) => m.message.clone(),
                _ => String::new(),
            };
            let next = match &a.new_message {
                tl::enums::Message::Message(m) => m.message.clone(),
                _ => String::new(),
            };
            let desc = format!("From: \"{prev}\" To: \"{next}\"");
            (
                "edit_message".to_string(),
                "Edited message".to_string(),
                Some(desc),
                Some(prev),
                Some(next),
            )
        }
        tl::enums::ChannelAdminLogEventAction::ParticipantJoin => (
            "join".to_string(),
            "Joined via invite link".to_string(),
            None,
            None,
            None,
        ),
        tl::enums::ChannelAdminLogEventAction::ParticipantLeave => (
            "leave".to_string(),
            "Left group/channel".to_string(),
            None,
            None,
            None,
        ),
        tl::enums::ChannelAdminLogEventAction::ParticipantInvite(a) => {
            let target_id = match &a.participant {
                tl::enums::ChannelParticipant::Participant(p) => Some(p.user_id),
                _ => None,
            };
            let desc = target_id.map(|uid| format!("Invited {}", lookup.resolve_user_name(uid)));
            (
                "invite".to_string(),
                "Invited member".to_string(),
                desc,
                None,
                None,
            )
        }
        tl::enums::ChannelAdminLogEventAction::ParticipantToggleBan(a) => {
            let is_banned = matches!(
                a.new_participant,
                tl::enums::ChannelParticipant::Banned(_)
            );
            let target_name = match &a.new_participant {
                tl::enums::ChannelParticipant::Banned(b) => lookup.resolve_peer_name(&b.peer),
                _ => None,
            };
            (
                if is_banned { "ban" } else { "unban" }.to_string(),
                if is_banned {
                    "Banned / Restricted member"
                } else {
                    "Unbanned member"
                }
                .to_string(),
                target_name.map(|n| format!("Target: {n}")),
                None,
                None,
            )
        }
        tl::enums::ChannelAdminLogEventAction::ParticipantToggleAdmin(a) => {
            let target_id = match &a.new_participant {
                tl::enums::ChannelParticipant::Admin(adm) => Some(adm.user_id),
                _ => None,
            };
            (
                "admin_change".to_string(),
                "Admin permissions changed".to_string(),
                target_id.map(|uid| format!("Admin: {}", lookup.resolve_user_name(uid))),
                None,
                None,
            )
        }
        tl::enums::ChannelAdminLogEventAction::UpdatePinned(a) => {
            let msg_text = match &a.message {
                tl::enums::Message::Message(m) if !m.message.is_empty() => {
                    Some(format!("\"{}\"", m.message))
                }
                _ => None,
            };
            let is_pin = !matches!(a.message, tl::enums::Message::Empty(_));
            (
                "pin_message".to_string(),
                if is_pin {
                    "Pinned message"
                } else {
                    "Unpinned message"
                }
                .to_string(),
                msg_text,
                None,
                None,
            )
        }
        tl::enums::ChannelAdminLogEventAction::ChangeTitle(a) => (
            "change_info".to_string(),
            "Changed title".to_string(),
            Some(format!("From \"{}\" to \"{}\"", a.prev_value, a.new_value)),
            Some(a.prev_value.clone()),
            Some(a.new_value.clone()),
        ),
        tl::enums::ChannelAdminLogEventAction::ChangeAbout(a) => (
            "change_info".to_string(),
            "Changed description".to_string(),
            None,
            Some(a.prev_value.clone()),
            Some(a.new_value.clone()),
        ),
        tl::enums::ChannelAdminLogEventAction::ChangePhoto(_) => (
            "change_info".to_string(),
            "Changed group/channel photo".to_string(),
            None,
            None,
            None,
        ),
        tl::enums::ChannelAdminLogEventAction::DefaultBannedRights(_) => (
            "admin_change".to_string(),
            "Changed default member permissions".to_string(),
            None,
            None,
            None,
        ),
        other => (
            "other".to_string(),
            format!("{other:?}")
                .split('(')
                .next()
                .unwrap_or("Admin action")
                .to_string(),
            None,
            None,
            None,
        ),
    }
}

pub async fn get_channel_boosts(
    pool: &MtprotoPool,
    account_id: &str,
    channel_id: &str,
) -> Result<Option<ChannelBoostStatus>, String> {
    let client = pool.get_connected_client(account_id)?;
    let input_peer = pool.resolve_input_peer(account_id, channel_id).await?;
    if !matches!(
        input_peer,
        tl::enums::InputPeer::Channel(_) | tl::enums::InputPeer::Chat(_)
    ) {
        return Ok(None);
    }

    let res = client
        .invoke(&tl::functions::premium::GetBoostsStatus { peer: input_peer })
        .await
        .map_err(|e| format!("premium.getBoostsStatus failed: {e}"))?;

    let tl::enums::premium::BoostsStatus::Status(st) = res;
    Ok(Some(ChannelBoostStatus {
        level: st.level,
        boosts: st.boosts,
        current_level_boosts: st.current_level_boosts,
        next_level_boosts: st.next_level_boosts,
        boost_url: st.boost_url,
        my_boost: Some(st.my_boost),
    }))
}

pub async fn apply_boost(
    pool: &MtprotoPool,
    account_id: &str,
    channel_id: &str,
    slots: Option<Vec<i32>>,
) -> Result<Value, String> {
    let client = pool.get_connected_client(account_id)?;
    let input_peer = pool.resolve_input_peer(account_id, channel_id).await?;
    let res = client
        .invoke(&tl::functions::premium::ApplyBoost {
            slots: slots.filter(|s| !s.is_empty()),
            peer: input_peer,
        })
        .await
        .map_err(|e| format!("premium.applyBoost failed: {e}"))?;
    serde_json::to_value(&res).map_err(|e| e.to_string())
}

pub async fn update_chat_title(
    pool: &MtprotoPool,
    account_id: &str,
    chat_id: &str,
    title: &str,
) -> Result<bool, String> {
    let client = pool.get_connected_client(account_id)?;
    let input_peer = pool.resolve_input_peer(account_id, chat_id).await?;
    match input_peer {
        tl::enums::InputPeer::Channel(ch) => {
            client
                .invoke(&tl::functions::channels::EditTitle {
                    channel: tl::enums::InputChannel::Channel(tl::types::InputChannel {
                        channel_id: ch.channel_id,
                        access_hash: ch.access_hash,
                    }),
                    title: title.trim().to_string(),
                })
                .await
                .map_err(|e| format!("channels.editTitle failed: {e}"))?;
            Ok(true)
        }
        tl::enums::InputPeer::Chat(c) => {
            client
                .invoke(&tl::functions::messages::EditChatTitle {
                    chat_id: c.chat_id,
                    title: title.trim().to_string(),
                })
                .await
                .map_err(|e| format!("messages.editChatTitle failed: {e}"))?;
            Ok(true)
        }
        _ => Err("Title cannot be edited for this peer type.".to_string()),
    }
}

pub async fn update_chat_about(
    pool: &MtprotoPool,
    account_id: &str,
    chat_id: &str,
    about: &str,
) -> Result<bool, String> {
    let client = pool.get_connected_client(account_id)?;
    let input_peer = pool.resolve_input_peer(account_id, chat_id).await?;
    client
        .invoke(&tl::functions::messages::EditChatAbout {
            peer: input_peer,
            about: about.trim().to_string(),
        })
        .await
        .map_err(|e| format!("messages.editChatAbout failed: {e}"))
}

pub async fn update_chat_username(
    pool: &MtprotoPool,
    account_id: &str,
    chat_id: &str,
    username: &str,
) -> Result<bool, String> {
    let client = pool.get_connected_client(account_id)?;
    let channel = pool.resolve_input_channel(account_id, chat_id).await?;
    let clean = username
        .trim()
        .trim_start_matches("https://t.me/")
        .trim_start_matches("http://t.me/")
        .trim_start_matches('@')
        .to_string();
    client
        .invoke(&tl::functions::channels::UpdateUsername {
            channel,
            username: clean,
        })
        .await
        .map_err(|e| format!("channels.updateUsername failed: {e}"))
}

pub async fn get_chat_participants(
    pool: &MtprotoPool,
    account_id: &str,
    chat_id: &str,
    filter_name: Option<&str>,
    query: Option<&str>,
    offset: i32,
    limit: i32,
) -> Result<Value, String> {
    let client = pool.get_connected_client(account_id)?;
    let input_peer = pool.resolve_input_peer(account_id, chat_id).await?;

    match input_peer {
        tl::enums::InputPeer::Channel(ch) => {
            let q_str = query.unwrap_or("").trim().to_string();
            let filter = match filter_name.unwrap_or("recent").to_ascii_lowercase().as_str() {
                "admins" | "admin" => tl::enums::ChannelParticipantsFilter::ChannelParticipantsAdmins,
                "kicked" | "banned" => tl::enums::ChannelParticipantsFilter::ChannelParticipantsKicked(
                    tl::types::ChannelParticipantsKicked { q: q_str },
                ),
                "restricted" => tl::enums::ChannelParticipantsFilter::ChannelParticipantsBanned(
                    tl::types::ChannelParticipantsBanned { q: q_str },
                ),
                "bots" => tl::enums::ChannelParticipantsFilter::ChannelParticipantsBots,
                "search" if !q_str.is_empty() => tl::enums::ChannelParticipantsFilter::ChannelParticipantsSearch(
                    tl::types::ChannelParticipantsSearch { q: q_str },
                ),
                _ if !q_str.is_empty() => tl::enums::ChannelParticipantsFilter::ChannelParticipantsSearch(
                    tl::types::ChannelParticipantsSearch { q: q_str },
                ),
                _ => tl::enums::ChannelParticipantsFilter::ChannelParticipantsRecent,
            };

            let res = client
                .invoke(&tl::functions::channels::GetParticipants {
                    channel: tl::enums::InputChannel::Channel(tl::types::InputChannel {
                        channel_id: ch.channel_id,
                        access_hash: ch.access_hash,
                    }),
                    filter,
                    offset: offset.max(0),
                    limit: limit.clamp(1, 200),
                    hash: 0,
                })
                .await
                .map_err(|e| format!("channels.getParticipants failed: {e}"))?;

            let tl::enums::channels::ChannelParticipants::Participants(cp) = res else {
                return Ok(json!({ "members": [], "total": 0 }));
            };

            let lookup = TlPeerLookup::from_vecs(cp.users.clone(), cp.chats.clone());
            pool.cache_tl_peers(account_id, &lookup).await;

            let members: Vec<ChatParticipantSummary> = cp
                .participants
                .into_iter()
                .filter_map(|p| {
                    let (uid, role, custom_title) = match p {
                        tl::enums::ChannelParticipant::Creator(c) => {
                            (c.user_id, "creator".to_string(), c.rank)
                        }
                        tl::enums::ChannelParticipant::Admin(a) => {
                            (a.user_id, "admin".to_string(), a.rank)
                        }
                        tl::enums::ChannelParticipant::Participant(m) => {
                            (m.user_id, "member".to_string(), m.rank)
                        }
                        tl::enums::ChannelParticipant::ParticipantSelf(s) => {
                            (s.user_id, "member".to_string(), s.rank)
                        }
                        tl::enums::ChannelParticipant::Banned(b) => {
                            if let tl::enums::Peer::User(pu) = b.peer {
                                (
                                    pu.user_id,
                                    if matches!(
                                        b.banned_rights,
                                        tl::enums::ChatBannedRights::Rights(ref r) if r.view_messages
                                    ) {
                                        "banned".to_string()
                                    } else {
                                        "restricted".to_string()
                                    },
                                    b.rank,
                                )
                            } else {
                                return None;
                            }
                        }
                        tl::enums::ChannelParticipant::Left(_) => return None,
                    };
                    let u = lookup.users.get(&uid);
                    Some(ChatParticipantSummary {
                        id: uid.to_string(),
                        name: u
                            .map(format_user_name)
                            .unwrap_or_else(|| format!("User {uid}")),
                        username: u.and_then(|usr| usr.username.clone()),
                        role,
                        custom_title,
                        avatar_url: u
                            .and_then(|usr| usr.photo.as_ref())
                            .and_then(extract_stripped_thumb_from_user_photo),
                    })
                })
                .collect();

            Ok(json!({
                "members": members,
                "total": cp.count,
            }))
        }
        tl::enums::InputPeer::Chat(c) => {
            let res = client
                .invoke(&tl::functions::messages::GetFullChat { chat_id: c.chat_id })
                .await
                .map_err(|e| format!("messages.getFullChat failed: {e}"))?;
            let tl::enums::messages::ChatFull::Full(full) = res;
            let lookup = TlPeerLookup::from_vecs(full.users, full.chats);
            pool.cache_tl_peers(account_id, &lookup).await;

            let mut members = Vec::new();
            if let tl::enums::ChatFull::Full(cf) = full.full_chat {
                if let tl::enums::ChatParticipants::Participants(cp) = cf.participants {
                    for p in cp.participants {
                        let (uid, role, custom_title) = match p {
                            tl::enums::ChatParticipant::Creator(c) => {
                                (c.user_id, "creator".to_string(), c.rank)
                            }
                            tl::enums::ChatParticipant::Admin(a) => {
                                (a.user_id, "admin".to_string(), a.rank)
                            }
                            tl::enums::ChatParticipant::Participant(m) => {
                                (m.user_id, "member".to_string(), m.rank)
                            }
                        };
                        let u = lookup.users.get(&uid);
                        members.push(ChatParticipantSummary {
                            id: uid.to_string(),
                            name: u
                                .map(format_user_name)
                                .unwrap_or_else(|| format!("User {uid}")),
                            username: u.and_then(|usr| usr.username.clone()),
                            role,
                            custom_title,
                            avatar_url: u
                                .and_then(|usr| usr.photo.as_ref())
                                .and_then(extract_stripped_thumb_from_user_photo),
                        });
                    }
                }
            }
            let total = members.len() as i32;
            Ok(json!({
                "members": members,
                "total": total,
            }))
        }
        _ => Ok(json!({ "members": [], "total": 0 })),
    }
}

pub async fn edit_admin(
    pool: &MtprotoPool,
    account_id: &str,
    channel_id: &str,
    user_id: &str,
    rights: AdminRightsInput,
    rank: Option<&str>,
) -> Result<bool, String> {
    let client = pool.get_connected_client(account_id)?;
    let channel = pool.resolve_input_channel(account_id, channel_id).await?;
    let input_user = pool.resolve_input_user(account_id, user_id).await?;

    let admin_rights = tl::enums::ChatAdminRights::Rights(tl::types::ChatAdminRights {
        change_info: rights.change_info.unwrap_or(false),
        post_messages: rights.post_messages.unwrap_or(false),
        edit_messages: rights.edit_messages.unwrap_or(false),
        delete_messages: rights.delete_messages.unwrap_or(false),
        ban_users: rights.ban_users.unwrap_or(false),
        invite_users: rights.invite_users.unwrap_or(false),
        pin_messages: rights.pin_messages.unwrap_or(false),
        add_admins: rights.add_admins.unwrap_or(false),
        anonymous: rights.anonymous.unwrap_or(false),
        manage_call: rights.manage_call.unwrap_or(false),
        other: rights.other.unwrap_or(false),
        manage_topics: rights.manage_topics.unwrap_or(false),
        post_stories: rights.post_stories.unwrap_or(false),
        edit_stories: rights.edit_stories.unwrap_or(false),
        delete_stories: rights.delete_stories.unwrap_or(false),
        manage_direct_messages: rights.manage_direct_messages.unwrap_or(false),
        manage_ranks: rights.manage_ranks.unwrap_or(false),
        manage_linked_peers: rights.manage_linked_peers.unwrap_or(false),
        manage_welcome_messages: rights.manage_welcome_messages.unwrap_or(false),
    });

    client
        .invoke(&tl::functions::channels::EditAdmin {
            channel,
            user_id: input_user,
            admin_rights,
            rank: rank.map(|s| s.trim().to_string()).filter(|s| !s.is_empty()),
        })
        .await
        .map_err(|e| format!("channels.editAdmin failed: {e}"))?;
    Ok(true)
}

pub async fn edit_banned(
    pool: &MtprotoPool,
    account_id: &str,
    channel_id: &str,
    participant_id: &str,
    rights: BannedRightsInput,
) -> Result<bool, String> {
    let client = pool.get_connected_client(account_id)?;
    let channel = pool.resolve_input_channel(account_id, channel_id).await?;
    let participant = pool.resolve_input_peer(account_id, participant_id).await?;

    let banned_rights = tl::enums::ChatBannedRights::Rights(tl::types::ChatBannedRights {
        view_messages: rights.view_messages.unwrap_or(false),
        send_messages: rights.send_messages.unwrap_or(false),
        send_media: rights.send_media.unwrap_or(false),
        send_stickers: rights.send_stickers.unwrap_or(false),
        send_gifs: rights.send_gifs.unwrap_or(false),
        send_games: rights.send_games.unwrap_or(false),
        send_inline: rights.send_inline.unwrap_or(false),
        embed_links: rights.embed_links.unwrap_or(false),
        send_polls: rights.send_polls.unwrap_or(false),
        change_info: rights.change_info.unwrap_or(false),
        invite_users: rights.invite_users.unwrap_or(false),
        pin_messages: rights.pin_messages.unwrap_or(false),
        manage_topics: rights.manage_topics.unwrap_or(false),
        send_photos: rights.send_photos.unwrap_or(false),
        send_videos: rights.send_videos.unwrap_or(false),
        send_roundvideos: rights.send_roundvideos.unwrap_or(false),
        send_audios: rights.send_audios.unwrap_or(false),
        send_voices: rights.send_voices.unwrap_or(false),
        send_docs: rights.send_docs.unwrap_or(false),
        send_plain: rights.send_plain.unwrap_or(false),
        edit_rank: rights.edit_rank.unwrap_or(false),
        send_reactions: rights.send_reactions.unwrap_or(false),
        manage_linked_peers: rights.manage_linked_peers.unwrap_or(false),
        until_date: rights.until_date.unwrap_or(0),
    });

    client
        .invoke(&tl::functions::channels::EditBanned {
            channel,
            participant,
            banned_rights,
        })
        .await
        .map_err(|e| format!("channels.editBanned failed: {e}"))?;
    Ok(true)
}

pub async fn export_invite_link(
    pool: &MtprotoPool,
    account_id: &str,
    chat_id: &str,
    title: Option<&str>,
    expire_date: Option<i32>,
    usage_limit: Option<i32>,
    request_needed: bool,
) -> Result<Value, String> {
    let client = pool.get_connected_client(account_id)?;
    let peer = pool.resolve_input_peer(account_id, chat_id).await?;
    let res = client
        .invoke(&tl::functions::messages::ExportChatInvite {
            legacy_revoke_permanent: false,
            request_needed,
            peer,
            expire_date,
            usage_limit: usage_limit.filter(|&u| u > 0),
            title: title.map(|s| s.trim().to_string()).filter(|s| !s.is_empty()),
            subscription_pricing: None,
        })
        .await
        .map_err(|e| format!("messages.exportChatInvite failed: {e}"))?;

    match res {
        tl::enums::ExportedChatInvite::ChatInviteExported(inv) => Ok(json!({
            "link": inv.link,
            "title": inv.title,
            "adminId": inv.admin_id.to_string(),
            "date": inv.date,
            "startDate": inv.start_date,
            "expireDate": inv.expire_date,
            "usageLimit": inv.usage_limit,
            "usage": inv.usage,
            "requested": inv.requested,
            "revoked": inv.revoked,
            "permanent": inv.permanent,
            "requestNeeded": inv.request_needed,
        })),
        tl::enums::ExportedChatInvite::ChatInvitePublicJoinRequests => Ok(json!({ "link": Value::Null })),
    }
}

pub async fn get_join_requests(
    pool: &MtprotoPool,
    account_id: &str,
    chat_id: &str,
    link: Option<&str>,
    query: Option<&str>,
    limit: Option<i32>,
    offset_date: Option<i32>,
) -> Result<Value, String> {
    let client = pool.get_connected_client(account_id)?;
    let peer = pool.resolve_input_peer(account_id, chat_id).await?;
    let res = client
        .invoke(&tl::functions::messages::GetChatInviteImporters {
            requested: true,
            subscription_expired: false,
            peer,
            link: link.map(str::to_string).filter(|s| !s.is_empty()),
            q: query.map(|s| s.trim().to_string()).filter(|s| !s.is_empty()),
            offset_date: offset_date.unwrap_or(0),
            offset_user: tl::enums::InputUser::Empty,
            limit: limit.unwrap_or(50).clamp(1, 100),
        })
        .await
        .map_err(|e| format!("messages.getChatInviteImporters failed: {e}"))?;

    let tl::enums::messages::ChatInviteImporters::Importers(imp) = res;
    let lookup = TlPeerLookup::from_vecs(imp.users.clone(), Vec::new());
    pool.cache_tl_peers(account_id, &lookup).await;

    let requests: Vec<Value> = imp
        .importers
        .into_iter()
        .map(|tl::enums::ChatInviteImporter::Importer(item)| {
            let u = lookup.users.get(&item.user_id);
            json!({
                "userId": item.user_id.to_string(),
                "name": u.map(format_user_name).unwrap_or_else(|| item.user_id.to_string()),
                "username": u.and_then(|usr| usr.username.clone()),
                "bio": item.about,
                "date": item.date,
                "isBot": u.is_some_and(|usr| usr.bot),
                "isPremium": u.is_some_and(|usr| usr.premium),
                "avatarUrl": u.and_then(|usr| usr.photo.as_ref()).and_then(extract_stripped_thumb_from_user_photo),
            })
        })
        .collect();

    Ok(json!({
        "requests": requests,
        "total": imp.count,
    }))
}

pub async fn hide_join_request(
    pool: &MtprotoPool,
    account_id: &str,
    chat_id: &str,
    user_id: &str,
    approved: bool,
) -> Result<Value, String> {
    let client = pool.get_connected_client(account_id)?;
    let peer = pool.resolve_input_peer(account_id, chat_id).await?;
    let input_user = pool.resolve_input_user(account_id, user_id).await?;
    client
        .invoke(&tl::functions::messages::HideChatJoinRequest {
            approved,
            peer,
            user_id: input_user,
        })
        .await
        .map_err(|e| format!("messages.hideChatJoinRequest failed: {e}"))?;

    Ok(json!({
        "userId": user_id,
        "action": if approved { "approve" } else { "decline" },
    }))
}

pub async fn toggle_anti_spam(
    pool: &MtprotoPool,
    account_id: &str,
    channel_id: &str,
    enabled: bool,
) -> Result<bool, String> {
    let client = pool.get_connected_client(account_id)?;
    let channel = pool.resolve_input_channel(account_id, channel_id).await?;
    client
        .invoke(&tl::functions::channels::ToggleAntiSpam { channel, enabled })
        .await
        .map_err(|e| format!("channels.toggleAntiSpam failed: {e}"))?;
    Ok(true)
}

pub async fn set_slow_mode(
    pool: &MtprotoPool,
    account_id: &str,
    channel_id: &str,
    seconds: i32,
) -> Result<bool, String> {
    let client = pool.get_connected_client(account_id)?;
    let channel = pool.resolve_input_channel(account_id, channel_id).await?;
    client
        .invoke(&tl::functions::channels::ToggleSlowMode { channel, seconds })
        .await
        .map_err(|e| format!("channels.toggleSlowMode failed: {e}"))?;
    Ok(true)
}

pub async fn set_chat_forum_enabled(
    pool: &MtprotoPool,
    account_id: &str,
    channel_id: &str,
    enabled: bool,
) -> Result<bool, String> {
    let client = pool.get_connected_client(account_id)?;
    let channel = pool.resolve_input_channel(account_id, channel_id).await?;
    client
        .invoke(&tl::functions::channels::ToggleForum {
            channel,
            enabled,
            tabs: false,
            sidebar: false,
        })
        .await
        .map_err(|e| format!("channels.toggleForum failed: {e}"))?;
    Ok(true)
}

pub async fn leave_chat(
    pool: &MtprotoPool,
    account_id: &str,
    chat_id: &str,
) -> Result<bool, String> {
    let client = pool.get_connected_client(account_id)?;
    let input_peer = pool.resolve_input_peer(account_id, chat_id).await?;
    let res = match input_peer {
        tl::enums::InputPeer::Channel(ch) => client
            .invoke(&tl::functions::channels::LeaveChannel {
                channel: tl::enums::InputChannel::Channel(tl::types::InputChannel {
                    channel_id: ch.channel_id,
                    access_hash: ch.access_hash,
                }),
            })
            .await
            .map(|_| ()),
        tl::enums::InputPeer::Chat(c) => client
            .invoke(&tl::functions::messages::DeleteChatUser {
                revoke_history: false,
                chat_id: c.chat_id,
                user_id: tl::enums::InputUser::UserSelf,
            })
            .await
            .map(|_| ()),
        peer => client
            .invoke(&tl::functions::messages::DeleteHistory {
                just_clear: false,
                revoke: true,
                peer,
                max_id: i32::MAX,
                min_date: None,
                max_date: None,
            })
            .await
            .map(|_| ()),
    };

    if let Err(err) = res {
        let msg = err.to_string();
        if !msg.contains("USER_NOT_PARTICIPANT")
            && !msg.contains("CHANNEL_PRIVATE")
            && !msg.contains("CHAT_ID_INVALID")
            && !msg.contains("PEER_ID_INVALID")
        {
            return Err(format!("leaveChat failed: {msg}"));
        }
    }

    let _ = dialogs_repo::delete_dialog(&pool.db, account_id, chat_id);
    Ok(true)
}

pub async fn join_chat(
    pool: &MtprotoPool,
    account_id: &str,
    target_or_invite: &str,
) -> Result<Value, String> {
    let client = pool.get_connected_client(account_id)?;
    let trimmed = target_or_invite.trim();

    if let Some(hash) = extract_invite_hash(trimmed) {
        match client
            .invoke(&tl::functions::messages::ImportChatInvite { hash: hash.to_string() })
            .await
        {
            Ok(join_res) => match join_res {
                tl::enums::messages::ChatInviteJoinResult::Ok(ok) => {
                    if let Some(chat) = extract_first_chat_from_updates(&ok.updates) {
                        let pid = match &chat {
                            tl::enums::Chat::Channel(c) => format!("-100{}", c.id),
                            tl::enums::Chat::Chat(c) => format!("-{}", c.id),
                            _ => String::new(),
                        };
                        let title = match &chat {
                            tl::enums::Chat::Channel(c) => Some(c.title.clone()),
                            tl::enums::Chat::Chat(c) => Some(c.title.clone()),
                            _ => None,
                        };
                        return Ok(json!({ "status": "ok", "chatId": pid, "title": title }));
                    }
                    return Ok(json!({ "status": "ok" }));
                }
                tl::enums::messages::ChatInviteJoinResult::WebView(wv) => {
                    return Ok(json!({
                        "status": "webview",
                        "botId": wv.bot_id.to_string(),
                        "queryId": wv.query_id.to_string(),
                    }));
                }
            }
            Err(e) => {
                let msg = e.to_string();
                if msg.contains("INVITE_REQUEST_SENT") {
                    return Ok(json!({ "status": "request_sent" }));
                }
                return Err(format!("messages.importChatInvite failed: {msg}"));
            }
        }
    }

    let channel = pool.resolve_input_channel(account_id, trimmed).await?;
    let join_res = client
        .invoke(&tl::functions::channels::JoinChannel {
            channel,
            for_news: false,
        })
        .await
        .map_err(|e| format!("channels.joinChannel failed: {e}"))?;

    match join_res {
        tl::enums::messages::ChatInviteJoinResult::Ok(ok) => {
            if let Some(tl::enums::Chat::Channel(c)) = extract_first_chat_from_updates(&ok.updates) {
                return Ok(json!({
                    "status": "ok",
                    "chatId": format!("-100{}", c.id),
                    "title": c.title,
                }));
            }
            Ok(json!({ "status": "ok", "chatId": trimmed }))
        }
        tl::enums::messages::ChatInviteJoinResult::WebView(wv) => Ok(json!({
            "status": "webview",
            "chatId": trimmed,
            "botId": wv.bot_id.to_string(),
            "queryId": wv.query_id.to_string(),
        })),
    }
}

fn extract_invite_hash(link: &str) -> Option<&str> {
    let lower = link.to_ascii_lowercase();
    for marker in ["t.me/+", "t.me/joinchat/", "telegram.me/+", "telegram.me/joinchat/"] {
        if let Some(idx) = lower.find(marker) {
            let rest = &link[idx + marker.len()..];
            let hash = rest.split(['?', '#', '/']).next().unwrap_or("").trim();
            if !hash.is_empty() {
                return Some(hash);
            }
        }
    }
    None
}
