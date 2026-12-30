use crate::models::{
    ChatBotInfo, ChatDetails, ChatPermissionsMatrix, DialogItem, MyFullProfile, PinnedMessageItem,
};
use crate::mtproto::client_pool::{sanitize_account_info, MtprotoPool};
use crate::mtproto::media_transfer;
use crate::mtproto::mappers::{
    chat_title, extract_emoji_status_id, extract_stripped_thumb_from_chat_photo,
    extract_stripped_thumb_from_photo, extract_stripped_thumb_from_user_photo, format_user_name,
    is_notify_settings_muted, map_tl_message_to_item, map_user_status, TlPeerLookup,
};
use crate::storage::config_repo;
use grammers_tl_types as tl;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::HashMap;

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct BirthdayInput {
    pub day: i32,
    pub month: i32,
    pub year: Option<i32>,
}

fn format_birthday(b: &tl::enums::Birthday) -> String {
    let tl::enums::Birthday::Birthday(bd) = b;
    match bd.year {
        Some(y) => format!("{}.{}.{}", bd.day, bd.month, y),
        None => format!("{}.{}", bd.day, bd.month),
    }
}

fn map_permissions_matrix(
    is_creator: bool,
    admin_rights: Option<&tl::enums::ChatAdminRights>,
    default_banned: Option<&tl::enums::ChatBannedRights>,
    can_post: bool,
) -> ChatPermissionsMatrix {
    let (adm_invite, adm_pin, adm_info) = match admin_rights {
        Some(tl::enums::ChatAdminRights::Rights(ar)) => {
            (ar.invite_users, ar.pin_messages, ar.change_info)
        }
        None => (false, false, false),
    };
    let (ban_media, ban_stickers, ban_polls, ban_links, ban_invite, ban_pin, ban_info) =
        match default_banned {
            Some(tl::enums::ChatBannedRights::Rights(br)) => (
                br.send_media,
                br.send_stickers,
                br.send_polls,
                br.embed_links,
                br.invite_users,
                br.pin_messages,
                br.change_info,
            ),
            None => (false, false, false, false, false, false, false),
        };
    ChatPermissionsMatrix {
        send_messages: can_post,
        send_media: !ban_media,
        send_stickers: !ban_stickers,
        send_polls: !ban_polls,
        embed_links: !ban_links,
        invite_users: is_creator || adm_invite || !ban_invite,
        pin_messages: is_creator || adm_pin || !ban_pin,
        change_info: is_creator || adm_info || !ban_info,
    }
}

fn parse_available_reactions(
    reactions: Option<&tl::enums::ChatReactions>,
) -> (Option<Vec<String>>, bool) {
    match reactions {
        Some(tl::enums::ChatReactions::None) => (Some(Vec::new()), false),
        Some(tl::enums::ChatReactions::Some(s)) => {
            let mut list = Vec::new();
            for r in &s.reactions {
                if let tl::enums::Reaction::Emoji(e) = r {
                    list.push(e.emoticon.clone());
                }
            }
            (Some(list), true)
        }
        Some(tl::enums::ChatReactions::All(_)) => (None, true),
        None => (None, true),
    }
}

pub fn build_user_details_from_tl(
    chat_id: &str,
    user_opt: Option<&tl::types::User>,
    full: &tl::types::UserFull,
    chats: &[tl::enums::Chat],
) -> ChatDetails {
    let mut personal_channel_id = None;
    let mut personal_channel_title = None;
    if let Some(pc_id) = full.personal_channel_id {
        personal_channel_id = Some(format!("-100{pc_id}"));
        for c in chats {
            if c.id() == pc_id {
                personal_channel_title = chat_title(c);
                break;
            }
        }
    }

    let birthday = full.birthday.as_ref().map(format_birthday);
    let stargifts_count = full.stargifts_count;

    let bot_info = if full.bot_info.is_some() || user_opt.is_some_and(|u| u.bot) {
        let commands = full.bot_info.as_ref().and_then(|bi| {
            let tl::enums::BotInfo::Info(info) = bi;
            info.commands.as_ref().map(|cmds| {
                cmds.iter()
                    .map(|tl::enums::BotCommand::Command(c)| {
                        json!({
                            "command": c.command,
                            "description": c.description,
                        })
                    })
                    .collect()
            })
        });
        let menu_button = full.bot_info.as_ref().and_then(|bi| {
            let tl::enums::BotInfo::Info(info) = bi;
            info.menu_button.as_ref().map(|mb| match mb {
                tl::enums::BotMenuButton::Commands => json!({ "type": "commands", "text": "Commands" }),
                tl::enums::BotMenuButton::Button(b) => json!({
                    "type": "web_app",
                    "text": b.text,
                    "url": b.url,
                }),
                tl::enums::BotMenuButton::Default => json!({ "type": "default" }),
            })
        });
        Some(ChatBotInfo {
            is_bot: true,
            privacy_mode: false,
            commands,
            menu_button,
        })
    } else {
        None
    };

    let (title, first_name, last_name, username, phone, avatar_url, verified, is_premium, is_bot, emoji_status, user_status, is_contact, is_mutual) =
        match user_opt {
            Some(u) => (
                format_user_name(u),
                u.first_name.clone(),
                u.last_name.clone(),
                u.username.clone(),
                u.phone.clone(),
                u.photo
                    .as_ref()
                    .and_then(extract_stripped_thumb_from_user_photo),
                Some(u.verified),
                Some(u.premium),
                u.bot,
                extract_emoji_status_id(u.emoji_status.as_ref()),
                Some(map_user_status(u.status.as_ref(), u.bot)),
                Some(u.contact),
                Some(u.mutual_contact),
            ),
            None => (
                format!("User {chat_id}"),
                None,
                None,
                None,
                None,
                None,
                None,
                None,
                false,
                None,
                None,
                None,
                None,
            ),
        };

    let profile_photo_fallback = avatar_url.or_else(|| {
        full.profile_photo
            .as_ref()
            .and_then(extract_stripped_thumb_from_photo)
    });

    ChatDetails {
        id: chat_id.to_string(),
        title,
        first_name,
        last_name,
        phone,
        username,
        about: full.about.clone(),
        is_channel: false,
        is_group: false,
        is_user: true,
        is_bot,
        is_contact,
        is_mutual_contact: is_mutual,
        is_blocked: Some(full.blocked),
        avatar_url: profile_photo_fallback,
        verified,
        bot_info,
        custom_emoji_status_id: emoji_status,
        is_premium,
        personal_channel_id,
        personal_channel_title,
        stargifts_count,
        birthday,
        user_status,
        ..Default::default()
    }
}

pub async fn get_user_details(
    pool: &MtprotoPool,
    account_id: &str,
    user_id: &str,
) -> Result<ChatDetails, String> {
    let client = pool.get_connected_client(account_id)?;
    let input_user = pool.resolve_input_user(account_id, user_id).await?;
    let res = client
        .invoke(&tl::functions::users::GetFullUser { id: input_user })
        .await
        .map_err(|e| format!("users.getFullUser failed: {e}"))?;

    let tl::enums::users::UserFull::Full(uf) = res;
    let lookup = TlPeerLookup::from_vecs(uf.users.clone(), uf.chats.clone());
    pool.cache_tl_peers(account_id, &lookup).await;

    let tl::enums::UserFull::Full(full) = uf.full_user;
    let target_user = uf.users.iter().find_map(|u| match u {
        tl::enums::User::User(usr) if usr.id == full.id => Some(usr),
        _ => None,
    }).or_else(|| uf.users.first().and_then(|u| match u {
        tl::enums::User::User(usr) => Some(usr),
        _ => None,
    }));

    Ok(build_user_details_from_tl(
        user_id,
        target_user,
        &full,
        &uf.chats,
    ))
}

pub async fn get_my_full_profile(
    pool: &MtprotoPool,
    account_id: &str,
) -> Result<MyFullProfile, String> {
    let client = pool.get_connected_client(account_id)?;
    let res = client
        .invoke(&tl::functions::users::GetFullUser {
            id: tl::enums::InputUser::UserSelf,
        })
        .await
        .map_err(|e| format!("users.getFullUser (self) failed: {e}"))?;

    let tl::enums::users::UserFull::Full(uf) = res;
    let lookup = TlPeerLookup::from_vecs(uf.users.clone(), uf.chats.clone());
    pool.cache_tl_peers(account_id, &lookup).await;

    let tl::enums::UserFull::Full(full) = uf.full_user;
    let me = uf
        .users
        .iter()
        .find_map(|u| match u {
            tl::enums::User::User(usr) if usr.is_self || usr.id == full.id => Some(usr),
            _ => None,
        })
        .ok_or_else(|| "Self user not found in users.getFullUser response".to_string())?;

    let mut personal_channel_title = None;
    let mut personal_channel_username = None;
    if let Some(pc_id) = full.personal_channel_id {
        for c in &uf.chats {
            if let tl::enums::Chat::Channel(ch) = c {
                if ch.id == pc_id {
                    personal_channel_title = Some(ch.title.clone());
                    personal_channel_username = ch.username.clone();
                    break;
                }
            }
        }
    }

    let chat_automation_bot = full.bot_manager_id.and_then(|bid| {
        lookup
            .users
            .get(&bid)
            .and_then(|u| u.username.as_ref().map(|un| format!("@{un}")))
    });

    let name_color = me.color.as_ref().and_then(|c| match c {
        tl::enums::PeerColor::Color(pc) => pc.color,
        _ => None,
    });

    let avatar_url = me
        .photo
        .as_ref()
        .and_then(extract_stripped_thumb_from_user_photo);

    if let Ok(mut cfg) = config_repo::get_config(&pool.db) {
        let mut changed = false;
        for acc in &mut cfg.accounts {
            if acc.id == account_id {
                if let Some(ref fn_name) = me.first_name {
                    if !fn_name.is_empty() && acc.first_name != *fn_name {
                        acc.first_name = fn_name.clone();
                        changed = true;
                    }
                }
                if acc.last_name != me.last_name {
                    acc.last_name = me.last_name.clone();
                    changed = true;
                }
                if acc.username != me.username {
                    acc.username = me.username.clone();
                    changed = true;
                }
                if changed {
                    let safe = sanitize_account_info(acc);
                    pool.emit_event("telegram:account-updated", json!({ "account": safe }));
                }
            }
        }
        if changed {
            let _ = config_repo::save_config(&pool.db, &cfg);
        }
    }

    let (pwd_res, blocked_res, auths_res) = tokio::join!(
        client.invoke(&tl::functions::account::GetPassword {}),
        client.invoke(&tl::functions::contacts::GetBlocked {
            my_stories_from: false,
            offset: 0,
            limit: 1,
        }),
        client.invoke(&tl::functions::account::GetAuthorizations {}),
    );

    let has_two_step_auth = match pwd_res {
        Ok(tl::enums::account::Password::Password(p)) => {
            Some(p.has_password || p.current_algo.is_some())
        }
        Err(_) => None,
    };

    let blocked_count = match blocked_res {
        Ok(tl::enums::contacts::Blocked::Blocked(b)) => Some(b.blocked.len() as i32),
        Ok(tl::enums::contacts::Blocked::Slice(b)) => Some(b.count),
        Err(_) => None,
    };

    let active_sessions_count = match auths_res {
        Ok(tl::enums::account::Authorizations::Authorizations(a)) => {
            Some(a.authorizations.len() as i32)
        }
        Err(_) => None,
    };

    Ok(MyFullProfile {
        id: me.id.to_string(),
        first_name: me.first_name.clone().unwrap_or_default(),
        last_name: me.last_name.clone(),
        username: me.username.clone(),
        phone: me.phone.clone(),
        bio: full.about,
        avatar_url,
        is_premium: Some(me.premium),
        custom_emoji_status_id: extract_emoji_status_id(me.emoji_status.as_ref()),
        personal_channel_id: full.personal_channel_id.map(|id| format!("-100{id}")),
        personal_channel_title,
        personal_channel_username,
        chat_automation_bot,
        stargifts_count: Some(full.stargifts_count.unwrap_or(0)),
        birthday: full.birthday.as_ref().map(format_birthday),
        name_color,
        blocked_count,
        active_sessions_count,
        has_two_step_auth,
    })
}

pub async fn update_profile(
    pool: &MtprotoPool,
    account_id: &str,
    first_name: Option<&str>,
    last_name: Option<&str>,
    about: Option<&str>,
) -> Result<Value, String> {
    let client = pool.get_connected_client(account_id)?;
    let res = client
        .invoke(&tl::functions::account::UpdateProfile {
            first_name: first_name.map(str::to_string),
            last_name: last_name.map(str::to_string),
            about: about.map(str::to_string),
        })
        .await
        .map_err(|e| format!("account.updateProfile failed: {e}"))?;

    if let tl::enums::User::User(u) = &res {
        if let Ok(mut cfg) = config_repo::get_config(&pool.db) {
            for acc in &mut cfg.accounts {
                if acc.id == account_id {
                    if let Some(ref f) = u.first_name {
                        acc.first_name = f.clone();
                    }
                    acc.last_name = u.last_name.clone();
                    let safe = sanitize_account_info(acc);
                    pool.emit_event("telegram:account-updated", json!({ "account": safe }));
                }
            }
            let _ = config_repo::save_config(&pool.db, &cfg);
        }
    }

    serde_json::to_value(&res).map_err(|e| e.to_string())
}

pub async fn update_username(
    pool: &MtprotoPool,
    account_id: &str,
    username: &str,
) -> Result<Value, String> {
    let client = pool.get_connected_client(account_id)?;
    let clean = username.trim().trim_start_matches('@').to_string();
    let res = client
        .invoke(&tl::functions::account::UpdateUsername {
            username: clean.clone(),
        })
        .await
        .map_err(|e| format!("account.updateUsername failed: {e}"))?;

    if let tl::enums::User::User(u) = &res {
        if let Ok(mut cfg) = config_repo::get_config(&pool.db) {
            for acc in &mut cfg.accounts {
                if acc.id == account_id {
                    acc.username = u.username.clone();
                    let safe = sanitize_account_info(acc);
                    pool.emit_event("telegram:account-updated", json!({ "account": safe }));
                }
            }
            let _ = config_repo::save_config(&pool.db, &cfg);
        }
    }

    serde_json::to_value(&res).map_err(|e| e.to_string())
}

pub async fn update_emoji_status(
    pool: &MtprotoPool,
    account_id: &str,
    document_id: Option<&str>,
    collectible_id: Option<&str>,
    until: Option<i32>,
) -> Result<bool, String> {
    let client = pool.get_connected_client(account_id)?;
    let emoji_status = match (
        collectible_id.and_then(|s| s.trim().parse::<i64>().ok()),
        document_id.and_then(|s| s.trim().parse::<i64>().ok()),
    ) {
        (Some(cid), _) => tl::enums::EmojiStatus::InputEmojiStatusCollectible(
            tl::types::InputEmojiStatusCollectible {
                collectible_id: cid,
                until,
            },
        ),
        (None, Some(did)) => tl::enums::EmojiStatus::Status(tl::types::EmojiStatus {
            document_id: did,
            until,
        }),
        (None, None) => tl::enums::EmojiStatus::Empty,
    };

    client
        .invoke(&tl::functions::account::UpdateEmojiStatus { emoji_status })
        .await
        .map_err(|e| format!("account.updateEmojiStatus failed: {e}"))
}

pub async fn update_birthday(
    pool: &MtprotoPool,
    account_id: &str,
    birthday: Option<BirthdayInput>,
) -> Result<bool, String> {
    let client = pool.get_connected_client(account_id)?;
    let tl_bd = birthday.map(|b| {
        tl::enums::Birthday::Birthday(tl::types::Birthday {
            day: b.day,
            month: b.month,
            year: b.year,
        })
    });

    client
        .invoke(&tl::functions::account::UpdateBirthday { birthday: tl_bd })
        .await
        .map_err(|e| format!("account.updateBirthday failed: {e}"))
}

pub async fn get_chat_details(
    pool: &MtprotoPool,
    account_id: &str,
    chat_id: &str,
) -> Result<ChatDetails, String> {
    let client = pool.get_connected_client(account_id)?;
    let input_peer = pool.resolve_input_peer(account_id, chat_id).await?;

    let mut details = match input_peer {
        tl::enums::InputPeer::User(u) => {
            let res = client
                .invoke(&tl::functions::users::GetFullUser {
                    id: tl::enums::InputUser::User(tl::types::InputUser {
                        user_id: u.user_id,
                        access_hash: u.access_hash,
                    }),
                })
                .await
                .map_err(|e| format!("users.getFullUser failed: {e}"))?;
            let tl::enums::users::UserFull::Full(uf) = res;
            let lookup = TlPeerLookup::from_vecs(uf.users.clone(), uf.chats.clone());
            pool.cache_tl_peers(account_id, &lookup).await;
            let tl::enums::UserFull::Full(full) = uf.full_user;
            let usr = uf.users.iter().find_map(|x| match x {
                tl::enums::User::User(usr) if usr.id == u.user_id => Some(usr),
                _ => None,
            });
            build_user_details_from_tl(chat_id, usr, &full, &uf.chats)
        }
        tl::enums::InputPeer::PeerSelf => get_user_details(pool, account_id, "self").await?,
        tl::enums::InputPeer::Channel(ch) => {
            let res = client
                .invoke(&tl::functions::channels::GetFullChannel {
                    channel: tl::enums::InputChannel::Channel(tl::types::InputChannel {
                        channel_id: ch.channel_id,
                        access_hash: ch.access_hash,
                    }),
                })
                .await
                .map_err(|e| format!("channels.getFullChannel failed: {e}"))?;

            let tl::enums::messages::ChatFull::Full(cf) = res;
            let lookup = TlPeerLookup::from_vecs(cf.users.clone(), cf.chats.clone());
            pool.cache_tl_peers(account_id, &lookup).await;

            let c = cf.chats.iter().find_map(|x| match x {
                tl::enums::Chat::Channel(c) if c.id == ch.channel_id => Some(c),
                _ => None,
            });
            let tl::enums::ChatFull::ChannelFull(full) = cf.full_chat else {
                return Err("Unexpected ChatFull variant for channel".to_string());
            };

            let (available_reactions, can_react_with_stars) =
                parse_available_reactions(full.available_reactions.as_ref());
            let is_muted = is_notify_settings_muted(&full.notify_settings);

            let is_creator = c.is_some_and(|x| x.creator);
            let admin_rights = c.and_then(|x| x.admin_rights.as_ref());
            let default_banned = c.and_then(|x| x.default_banned_rights.as_ref());
            let is_admin = is_creator || admin_rights.is_some();
            let is_monoforum = c.is_some_and(|x| x.monoforum);
            let is_broadcast = c.is_some_and(|x| x.broadcast && !x.monoforum);
            let is_supergroup = c.is_some_and(|x| !x.broadcast && !is_monoforum);

            let (adm_call, adm_topics, adm_info, adm_ban, adm_invite, adm_promote, adm_post, adm_dm) =
                match admin_rights {
                    Some(tl::enums::ChatAdminRights::Rights(ar)) => (
                        ar.manage_call,
                        ar.manage_topics,
                        ar.change_info,
                        ar.ban_users,
                        ar.invite_users,
                        ar.add_admins,
                        ar.post_messages,
                        ar.manage_direct_messages,
                    ),
                    None => (false, false, false, false, false, false, false, false),
                };

            let ban_send_msg = match default_banned {
                Some(tl::enums::ChatBannedRights::Rights(br)) => br.send_messages,
                None => false,
            };

            let can_post = if is_monoforum {
                is_creator || adm_dm || !ban_send_msg
            } else if is_broadcast {
                is_creator || adm_post
            } else {
                is_creator || admin_rights.is_some() || !ban_send_msg
            };

            let linked_chat_id = full.linked_chat_id.filter(|&id| id != 0).map(|id| format!("-100{id}"));
            let linked_chat_title = full.linked_chat_id.and_then(|lid| {
                cf.chats
                    .iter()
                    .find(|x| x.id() == lid)
                    .and_then(chat_title)
            });

            let (has_group_call, group_call_id, group_call_access_hash) = match &full.call {
                Some(tl::enums::InputGroupCall::Call(gc)) => (
                    c.is_some_and(|x| x.call_active),
                    Some(gc.id.to_string()),
                    Some(gc.access_hash.to_string()),
                ),
                _ => (false, None, None),
            };

            if is_monoforum {
                pool.mark_known_monoforum(account_id, chat_id);
            }

            ChatDetails {
                id: chat_id.to_string(),
                title: c.map(|x| x.title.clone()).unwrap_or_else(|| "Channel".to_string()),
                username: c.and_then(|x| x.username.clone()),
                about: Some(full.about),
                members_count: full.participants_count,
                is_channel: is_broadcast || is_monoforum,
                is_broadcast: Some(is_broadcast),
                is_group: is_supergroup,
                is_supergroup: Some(is_supergroup),
                is_user: false,
                is_bot: false,
                is_muted,
                avatar_url: c.and_then(|x| extract_stripped_thumb_from_chat_photo(&x.photo)),
                verified: c.map(|x| x.verified),
                fake: c.map(|x| x.fake),
                scam: c.map(|x| x.scam),
                is_forum: c.map(|x| x.forum),
                is_monoforum: if is_monoforum { Some(true) } else { None },
                linked_monoforum_id: c
                    .and_then(|x| x.linked_monoforum_id)
                    .map(|id| format!("-100{}", id.abs())),
                broadcast_messages_allowed: c
                    .filter(|x| x.broadcast_messages_allowed)
                    .map(|_| true),
                can_manage_direct_messages: if is_creator || adm_dm { Some(true) } else { None },
                available_reactions,
                can_react_with_stars: Some(can_react_with_stars),
                has_group_call: Some(has_group_call),
                group_call_id,
                group_call_access_hash,
                is_creator: Some(is_creator),
                is_admin: Some(is_admin),
                can_manage_calls: Some(is_creator || adm_call),
                can_manage_topics: Some(is_creator || adm_topics),
                can_view_admin_log: Some(is_creator || admin_rights.is_some()),
                can_manage_members: Some(is_creator || adm_ban || adm_invite || adm_promote),
                can_promote_members: Some(is_creator || adm_promote),
                can_change_info: Some(is_creator || adm_info),
                can_set_description: Some(is_creator || adm_info),
                can_ban_members: Some(is_creator || adm_ban),
                can_add_members: Some(is_creator || adm_invite),
                can_set_slow_mode: Some(is_supergroup && (is_creator || adm_info)),
                can_manage_join_requests: Some(is_creator || adm_invite || adm_ban),
                can_edit_permissions: Some(is_creator || adm_ban),
                slow_mode_seconds: if is_supergroup {
                    Some(full.slowmode_seconds.unwrap_or(0))
                } else {
                    Some(0)
                },
                join_requests_enabled: Some(c.is_some_and(|x| x.join_request)),
                can_send_messages: Some(can_post),
                permissions_matrix: Some(map_permissions_matrix(
                    is_creator,
                    admin_rights,
                    default_banned,
                    can_post,
                )),
                linked_chat_id: linked_chat_id.clone(),
                linked_chat_title,
                has_discussion_group: Some(linked_chat_id.is_some()),
                anti_spam_enabled: Some(full.antispam),
                can_toggle_anti_spam: Some(is_supergroup && (is_creator || adm_info || adm_ban)),
                slowmode_next_send_date: full.slowmode_next_send_date.map(|d| d as i64),
                migrated_from_chat_id: full.migrated_from_chat_id.map(|id| id.to_string()),
                migrated_from_max_id: full.migrated_from_max_id,
                ..Default::default()
            }
        }
        tl::enums::InputPeer::Chat(c_peer) => {
            let res = client
                .invoke(&tl::functions::messages::GetFullChat {
                    chat_id: c_peer.chat_id,
                })
                .await
                .map_err(|e| format!("messages.getFullChat failed: {e}"))?;
            let tl::enums::messages::ChatFull::Full(cf) = res;
            let lookup = TlPeerLookup::from_vecs(cf.users.clone(), cf.chats.clone());
            pool.cache_tl_peers(account_id, &lookup).await;

            let c = cf.chats.iter().find_map(|x| match x {
                tl::enums::Chat::Chat(ch) => Some(ch),
                _ => None,
            });
            let tl::enums::ChatFull::Full(full) = cf.full_chat else {
                return Err("Unexpected ChatFull variant for group".to_string());
            };
            let (available_reactions, can_react_with_stars) =
                parse_available_reactions(full.available_reactions.as_ref());
            let is_muted = is_notify_settings_muted(&full.notify_settings);
            let is_creator = c.is_some_and(|x| x.creator);
            let admin_rights = c.and_then(|x| x.admin_rights.as_ref());
            let default_banned = c.and_then(|x| x.default_banned_rights.as_ref());
            let is_admin = is_creator || admin_rights.is_some();
            let ban_send_msg = match default_banned {
                Some(tl::enums::ChatBannedRights::Rights(br)) => br.send_messages,
                None => false,
            };
            let can_post = is_creator || admin_rights.is_some() || !ban_send_msg;
            let members_count = match &full.participants {
                tl::enums::ChatParticipants::Participants(p) => Some(p.participants.len() as i32),
                _ => c.map(|x| x.participants_count),
            };

            ChatDetails {
                id: chat_id.to_string(),
                title: c.map(|x| x.title.clone()).unwrap_or_else(|| "Group".to_string()),
                about: Some(full.about),
                members_count,
                is_group: true,
                is_channel: false,
                is_supergroup: Some(false),
                is_user: false,
                is_bot: false,
                is_muted,
                avatar_url: c.and_then(|x| extract_stripped_thumb_from_chat_photo(&x.photo)),
                available_reactions,
                can_react_with_stars: Some(can_react_with_stars),
                is_creator: Some(is_creator),
                is_admin: Some(is_admin),
                can_send_messages: Some(can_post),
                permissions_matrix: Some(map_permissions_matrix(
                    is_creator,
                    admin_rights,
                    default_banned,
                    can_post,
                )),
                ..Default::default()
            }
        }
        _ => ChatDetails {
            id: chat_id.to_string(),
            title: "Chat".to_string(),
            ..Default::default()
        },
    };

    // Hydrate recent pinned messages cleanly
    if let Ok(search_res) = client
        .invoke(&tl::functions::messages::Search {
            peer: pool.resolve_input_peer(account_id, chat_id).await?,
            q: String::new(),
            from_id: None,
            saved_peer_id: None,
            saved_reaction: None,
            top_msg_id: None,
            filter: tl::enums::MessagesFilter::InputMessagesFilterPinned,
            min_date: 0,
            max_date: 0,
            offset_id: 0,
            add_offset: 0,
            limit: 10,
            max_id: 0,
            min_id: 0,
            hash: 0,
        })
        .await
    {
        let (msgs, users, chats) = match search_res {
            tl::enums::messages::Messages::Messages(m) => (m.messages, m.users, m.chats),
            tl::enums::messages::Messages::Slice(m) => (m.messages, m.users, m.chats),
            tl::enums::messages::Messages::ChannelMessages(m) => (m.messages, m.users, m.chats),
            tl::enums::messages::Messages::NotModified(_) => (Vec::new(), Vec::new(), Vec::new()),
        };
        let lookup = TlPeerLookup::from_vecs(users, chats);
        let empty = HashMap::new();
        let pinned: Vec<PinnedMessageItem> = msgs
            .iter()
            .filter_map(|m| {
                let item = map_tl_message_to_item(m, account_id, chat_id, &lookup, &empty, false, 0)?;
                Some(PinnedMessageItem {
                    id: item.id,
                    text: Some(item.text),
                    entities: item.entities,
                    sender_name: item.sender_name,
                    date: Some(item.date),
                })
            })
            .collect();
        details.pinned_message = pinned.first().cloned();
        details.pinned_messages = Some(pinned);
    }

    Ok(details)
}

pub async fn resolve_username(
    pool: &MtprotoPool,
    account_id: &str,
    username: &str,
    referer: Option<&str>,
) -> Result<DialogItem, String> {
    let client = pool.get_connected_client(account_id)?;
    let clean = username
        .trim()
        .trim_start_matches("https://t.me/")
        .trim_start_matches("http://t.me/")
        .trim_start_matches('@')
        .to_string();

    let res = client
        .invoke(&tl::functions::contacts::ResolveUsername {
            username: clean.clone(),
            referer: referer.map(str::to_string).filter(|s| !s.is_empty()),
        })
        .await
        .map_err(|e| format!("contacts.resolveUsername failed: {e}"))?;

    let tl::enums::contacts::ResolvedPeer::Peer(rp) = res;
    let lookup = TlPeerLookup::from_vecs(rp.users.clone(), rp.chats.clone());
    pool.cache_tl_peers(account_id, &lookup).await;

    match rp.peer {
        tl::enums::Peer::User(u) => {
            let user = lookup.users.get(&u.user_id);
            Ok(DialogItem {
                id: u.user_id.to_string(),
                account_id: account_id.to_string(),
                title: user.map(format_user_name).unwrap_or(clean),
                is_user: true,
                is_bot: user.is_some_and(|usr| usr.bot),
                username: user.and_then(|usr| usr.username.clone()),
                access_hash: user.and_then(|usr| usr.access_hash.map(|h| h.to_string())),
                avatar_url: user
                    .and_then(|usr| usr.photo.as_ref())
                    .and_then(extract_stripped_thumb_from_user_photo),
                is_premium: user.map(|usr| usr.premium),
                ..Default::default()
            })
        }
        tl::enums::Peer::Channel(ch) => {
            let chat = lookup.chats.get(&ch.channel_id);
            let (title, uname, ah, is_broadcast, avatar_url) = match chat {
                Some(tl::enums::Chat::Channel(c)) => (
                    c.title.clone(),
                    c.username.clone(),
                    c.access_hash.map(|h| h.to_string()),
                    c.broadcast && !c.megagroup && !c.gigagroup,
                    extract_stripped_thumb_from_chat_photo(&c.photo),
                ),
                _ => (clean, None, None, true, None),
            };
            Ok(DialogItem {
                id: format!("-100{}", ch.channel_id),
                account_id: account_id.to_string(),
                title,
                is_group: !is_broadcast,
                is_channel: is_broadcast,
                is_broadcast: Some(is_broadcast),
                username: uname,
                access_hash: ah,
                avatar_url,
                ..Default::default()
            })
        }
        tl::enums::Peer::Chat(c) => {
            let chat = lookup.chats.get(&c.chat_id);
            Ok(DialogItem {
                id: format!("-{}", c.chat_id),
                account_id: account_id.to_string(),
                title: chat.and_then(chat_title).unwrap_or(clean),
                is_group: true,
                ..Default::default()
            })
        }
    }
}

pub async fn get_user_profile_photos(
    pool: &MtprotoPool,
    account_id: &str,
    user_id: &str,
    limit: usize,
) -> Result<Vec<String>, String> {
    let client = pool.get_connected_client(account_id)?;
    let lim = limit.clamp(1, 20);
    let mut results = Vec::new();
    let is_bot = pool
        .get_account_info(account_id)
        .and_then(|a| a.is_bot)
        .unwrap_or(false);

    if !is_bot && !user_id.trim().starts_with('-') {
        if let Ok(input_user) = pool.resolve_input_user(account_id, user_id).await {
            if let Ok(res) = client
                .invoke(&tl::functions::photos::GetUserPhotos {
                    user_id: input_user,
                    offset: 0,
                    max_id: 0,
                    limit: lim as i32,
                })
                .await
            {
                let photos = match res {
                    tl::enums::photos::Photos::Photos(p) => p.photos,
                    tl::enums::photos::Photos::Slice(p) => p.photos,
                };
                for ph_enum in photos.into_iter().take(lim) {
                    if let tl::enums::Photo::Photo(photo) = ph_enum {
                        let safe_uid: String = user_id
                            .chars()
                            .filter(|c| c.is_ascii_alphanumeric() || *c == '_' || *c == '-')
                            .collect();
                        let dest = pool.paths.avatars_dir.join(format!(
                            "photo_{account_id}_{safe_uid}_{}.jpg",
                            photo.id
                        ));
                        if let Ok(Some(url)) =
                            media_transfer::download_photo_to_cache(pool, account_id, &photo, &dest)
                                .await
                        {
                            if !results.contains(&url) {
                                results.push(url);
                            }
                        }
                    }
                }
            }
        }
    }

    if results.is_empty() {
        if let Ok(Some(url)) = media_transfer::download_avatar(pool, account_id, user_id, true).await
        {
            results.push(url);
        }
    }

    Ok(results)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_build_user_details_extracts_premium_channel_gifts_birthday() {
        let user = tl::types::User {
            is_self: false,
            contact: true,
            mutual_contact: true,
            deleted: false,
            bot: false,
            bot_chat_history: false,
            bot_nochats: false,
            verified: true,
            restricted: false,
            min: false,
            bot_inline_geo: false,
            support: false,
            scam: false,
            apply_min_photo: false,
            fake: false,
            bot_attach_menu: false,
            premium: true,
            attach_menu_enabled: false,
            bot_can_edit: false,
            close_friend: false,
            stories_hidden: false,
            stories_unavailable: false,
            contact_require_premium: false,
            bot_business: false,
            bot_has_main_app: false,
            bot_forum_view: false,
            bot_forum_can_manage_topics: false,
            bot_can_manage_bots: false,
            bot_guestchat: false,
            bot_guard: false,
            bot_forum_sidebar: false,
            id: 555_123_456,
            access_hash: Some(987654321),
            first_name: Some("Dr".to_string()),
            last_name: Some("Ershad".to_string()),
            username: Some("ershad".to_string()),
            phone: Some("+989120000000".to_string()),
            photo: None,
            status: None,
            bot_info_version: None,
            restriction_reason: None,
            bot_inline_placeholder: None,
            lang_code: None,
            emoji_status: Some(tl::enums::EmojiStatus::Status(tl::types::EmojiStatus {
                document_id: 777888999,
                until: None,
            })),
            usernames: None,
            stories_max_id: None,
            color: None,
            profile_color: None,
            bot_active_users: None,
            bot_verification_icon: None,
            send_paid_messages_stars: None,
            linked_community_id: None,
        };

        let full = tl::types::UserFull {
            blocked: false,
            phone_calls_available: true,
            phone_calls_private: false,
            can_pin_message: true,
            has_scheduled: false,
            video_calls_available: true,
            voice_messages_forbidden: false,
            translations_disabled: false,
            stories_pinned_available: true,
            blocked_my_stories_from: false,
            wallpaper_overridden: false,
            contact_require_premium: false,
            read_dates_private: false,
            sponsored_enabled: false,
            can_view_revenue: false,
            bot_can_manage_emoji_status: false,
            display_gifts_button: true,
            noforwards_my_enabled: false,
            noforwards_peer_enabled: false,
            unofficial_security_risk: false,
            id: 555_123_456,
            about: Some("Physician & Systems Architect".to_string()),
            settings: tl::enums::PeerSettings::Settings(tl::types::PeerSettings {
                report_spam: false,
                add_contact: false,
                block_contact: false,
                share_contact: false,
                need_contacts_exception: false,
                report_geo: false,
                autoarchived: false,
                invite_members: false,
                request_chat_broadcast: false,
                business_bot_paused: false,
                business_bot_can_reply: false,
                spam: false,
                geo_distance: None,
                request_chat_title: None,
                request_chat_date: None,
                business_bot_id: None,
                business_bot_manage_url: None,
                charge_paid_message_stars: None,
                registration_month: None,
                phone_country: None,
                name_change_date: None,
                photo_change_date: None,
                bot_inviter_id: None,
                bot_owner_id: None,
            }),
            personal_photo: None,
            profile_photo: None,
            fallback_photo: None,
            notify_settings: tl::enums::PeerNotifySettings::Settings(tl::types::PeerNotifySettings {
                show_previews: None,
                silent: None,
                mute_until: None,
                ios_sound: None,
                android_sound: None,
                other_sound: None,
                stories_muted: None,
                stories_hide_sender: None,
                stories_ios_sound: None,
                stories_android_sound: None,
                stories_other_sound: None,
            }),
            bot_info: None,
            pinned_msg_id: None,
            common_chats_count: 2,
            folder_id: None,
            ttl_period: None,
            theme: None,
            private_forward_name: None,
            bot_group_admin_rights: None,
            bot_broadcast_admin_rights: None,
            wallpaper: None,
            stories: None,
            business_work_hours: None,
            business_location: None,
            business_greeting_message: None,
            business_away_message: None,
            business_intro: None,
            birthday: Some(tl::enums::Birthday::Birthday(tl::types::Birthday {
                day: 14,
                month: 5,
                year: Some(1995),
            })),
            personal_channel_id: Some(1999888777),
            personal_channel_message: Some(10),
            stargifts_count: Some(12),
            starref_program: None,
            bot_verification: None,
            send_paid_messages_stars: None,
            disallowed_gifts: None,
            stars_rating: None,
            stars_my_pending_rating: None,
            stars_my_pending_rating_date: None,
            main_tab: None,
            saved_music: None,
            note: None,
            bot_manager_id: None,
            wallet_card: None,
            share_theme: None,
            bot_profile_widget: None,
        };

        let chan = tl::enums::Chat::Channel(tl::types::Channel {
            creator: true,
            left: false,
            broadcast: true,
            verified: false,
            megagroup: false,
            restricted: false,
            signatures: false,
            min: false,
            scam: false,
            has_link: false,
            has_geo: false,
            slowmode_enabled: false,
            call_active: false,
            call_not_empty: false,
            fake: false,
            gigagroup: false,
            noforwards: false,
            join_to_send: false,
            join_request: false,
            forum: false,
            stories_hidden: false,
            stories_hidden_min: false,
            stories_unavailable: false,
            signature_profiles: false,
            autotranslation: false,
            broadcast_messages_allowed: false,
            monoforum: false,
            forum_tabs: false,
            in_news: false,
            forum_sidebar: false,
            id: 1999888777,
            access_hash: Some(444555666),
            title: "Guidegram Dev".to_string(),
            username: Some("guidegramdev".to_string()),
            photo: tl::enums::ChatPhoto::Empty,
            date: 1700000000,
            restriction_reason: None,
            admin_rights: None,
            banned_rights: None,
            default_banned_rights: None,
            participants_count: Some(100),
            usernames: None,
            stories_max_id: None,
            color: None,
            profile_color: None,
            emoji_status: None,
            level: None,
            subscription_until_date: None,
            bot_verification_icon: None,
            send_paid_messages_stars: None,
            linked_monoforum_id: None,
            linked_community_id: None,
            pinned_msg_id: None,
        });

        let details = build_user_details_from_tl("555123456", Some(&user), &full, &[chan]);
        assert_eq!(details.title, "Dr Ershad");
        assert_eq!(details.is_premium, Some(true));
        assert_eq!(details.custom_emoji_status_id.as_deref(), Some("777888999"));
        assert_eq!(details.personal_channel_id.as_deref(), Some("-1001999888777"));
        assert_eq!(details.personal_channel_title.as_deref(), Some("Guidegram Dev"));
        assert_eq!(details.stargifts_count, Some(12));
        assert_eq!(details.birthday.as_deref(), Some("14.5.1995"));
        assert_eq!(details.about.as_deref(), Some("Physician & Systems Architect"));
    }
}
