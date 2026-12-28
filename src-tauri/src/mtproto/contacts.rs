use crate::models::{ContactItem, DialogItem};
use crate::mtproto::client_pool::MtprotoPool;
use crate::mtproto::mappers::{
    chat_title, extract_stripped_thumb_from_chat_photo, extract_stripped_thumb_from_user_photo,
    format_user_name, map_user_status, peer_id_from_tl_peer, TlPeerLookup,
};
use crate::storage::dialogs_repo;
use grammers_tl_types as tl;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::{HashMap, HashSet};

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct ImportContactInput {
    pub client_id: Option<i64>,
    pub phone: String,
    pub first_name: String,
    pub last_name: Option<String>,
}

pub async fn get_contacts(pool: &MtprotoPool, account_id: &str) -> Result<Vec<ContactItem>, String> {
    if let Some(info) = pool.get_account_info(account_id) {
        if info.is_bot.unwrap_or(false) {
            return Ok(Vec::new());
        }
    }

    let client = pool.get_connected_client(account_id)?;
    let res = client
        .invoke(&tl::functions::contacts::GetContacts { hash: 0 })
        .await
        .map_err(|e| format!("contacts.getContacts failed: {e}"))?;

    let users = match res {
        tl::enums::contacts::Contacts::Contacts(c) => c.users,
        tl::enums::contacts::Contacts::NotModified => return Ok(Vec::new()),
    };

    let lookup = TlPeerLookup::from_vecs(users.clone(), Vec::new());
    pool.cache_tl_peers(account_id, &lookup).await;

    let mut out = Vec::with_capacity(users.len());
    for u_enum in users {
        let tl::enums::User::User(u) = u_enum else {
            continue;
        };
        if u.deleted || u.is_self {
            continue;
        }
        let uid = u.id.to_string();
        let avatar_url = u
            .photo
            .as_ref()
            .and_then(extract_stripped_thumb_from_user_photo);
        let user_status = if u.bot {
            None
        } else {
            Some(map_user_status(u.status.as_ref(), false))
        };

        out.push(ContactItem {
            id: uid,
            first_name: u.first_name.unwrap_or_default(),
            last_name: u.last_name.filter(|s| !s.is_empty()),
            phone: u.phone.map(|p| {
                if p.starts_with('+') {
                    p
                } else {
                    format!("+{p}")
                }
            }),
            username: u.username,
            avatar_url,
            user_status,
        });
    }

    let _ = dialogs_repo::upsert_contacts(&pool.db, account_id, &out);
    Ok(out)
}

#[allow(clippy::too_many_arguments)]
pub async fn add_contact(
    pool: &MtprotoPool,
    account_id: &str,
    user_id: &str,
    first_name: &str,
    last_name: Option<&str>,
    phone: Option<&str>,
    add_phone_privacy_exception: bool,
    note: Option<&str>,
) -> Result<Value, String> {
    let client = pool.get_connected_client(account_id)?;
    let input_user = pool.resolve_input_user(account_id, user_id).await?;
    let tl_note = note
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(|s| {
            tl::enums::TextWithEntities::Entities(tl::types::TextWithEntities {
                text: s.to_string(),
                entities: Vec::new(),
            })
        });

    let updates = client
        .invoke(&tl::functions::contacts::AddContact {
            add_phone_privacy_exception,
            id: input_user,
            first_name: first_name.to_string(),
            last_name: last_name.unwrap_or("").to_string(),
            phone: phone.unwrap_or("").to_string(),
            note: tl_note,
        })
        .await
        .map_err(|e| format!("contacts.addContact failed: {e}"))?;

    serde_json::to_value(&updates).map_err(|e| e.to_string())
}

pub async fn delete_contacts(
    pool: &MtprotoPool,
    account_id: &str,
    user_ids: &[String],
) -> Result<bool, String> {
    let client = pool.get_connected_client(account_id)?;
    let mut input_users = Vec::with_capacity(user_ids.len());
    for uid in user_ids {
        if let Ok(iu) = pool.resolve_input_user(account_id, uid).await {
            input_users.push(iu);
        }
    }
    if input_users.is_empty() {
        return Ok(false);
    }

    client
        .invoke(&tl::functions::contacts::DeleteContacts { id: input_users })
        .await
        .map_err(|e| format!("contacts.deleteContacts failed: {e}"))?;
    Ok(true)
}

pub async fn search_contacts(
    pool: &MtprotoPool,
    account_id: &str,
    query: &str,
    limit: Option<i32>,
) -> Result<Vec<DialogItem>, String> {
    let client = pool.get_connected_client(account_id)?;
    let q = query.trim();
    if q.is_empty() {
        return Ok(Vec::new());
    }

    let res = client
        .invoke(&tl::functions::contacts::Search {
            broadcasts: false,
            bots: false,
            q: q.to_string(),
            limit: limit.unwrap_or(30).clamp(1, 100),
        })
        .await
        .map_err(|e| format!("contacts.search failed: {e}"))?;

    let tl::enums::contacts::Found::Found(found) = res;
    let lookup = TlPeerLookup::from_vecs(found.users.clone(), found.chats.clone());
    pool.cache_tl_peers(account_id, &lookup).await;

    let mut users_by_id: HashMap<i64, tl::types::User> = HashMap::new();
    for u in found.users {
        if let tl::enums::User::User(user) = u {
            users_by_id.insert(user.id, user);
        }
    }
    let mut chats_by_id: HashMap<i64, tl::enums::Chat> = HashMap::new();
    for c in found.chats {
        chats_by_id.insert(c.id(), c);
    }

    let mut out = Vec::new();
    let mut seen = HashSet::new();

    let convert_peer = |peer: &tl::enums::Peer, is_my_peer: bool| -> Option<DialogItem> {
        let peer_id = peer_id_from_tl_peer(peer);
        match peer {
            tl::enums::Peer::User(pu) => {
                let u = users_by_id.get(&pu.user_id)?;
                Some(DialogItem {
                    id: peer_id,
                    account_id: account_id.to_string(),
                    title: format_user_name(u),
                    is_user: true,
                    is_bot: u.bot,
                    username: u.username.clone(),
                    access_hash: u.access_hash.map(|h| h.to_string()),
                    avatar_url: u.photo.as_ref().and_then(extract_stripped_thumb_from_user_photo),
                    is_premium: Some(u.premium),
                    is_contact: Some(u.contact),
                    is_mutual_contact: Some(u.mutual_contact),
                    is_my_peer: Some(is_my_peer),
                    ..Default::default()
                })
            }
            tl::enums::Peer::Channel(pc) => {
                let c = chats_by_id.get(&pc.channel_id)?;
                let (title, username, access_hash, is_broadcast, avatar_url) = match c {
                    tl::enums::Chat::Channel(ch) => (
                        ch.title.clone(),
                        ch.username.clone(),
                        ch.access_hash.map(|h| h.to_string()),
                        ch.broadcast && !ch.megagroup && !ch.gigagroup,
                        extract_stripped_thumb_from_chat_photo(&ch.photo),
                    ),
                    _ => (
                        chat_title(c).unwrap_or_else(|| "Channel".to_string()),
                        None,
                        None,
                        true,
                        None,
                    ),
                };
                Some(DialogItem {
                    id: peer_id,
                    account_id: account_id.to_string(),
                    title,
                    is_group: !is_broadcast,
                    is_channel: is_broadcast,
                    is_broadcast: Some(is_broadcast),
                    username,
                    access_hash,
                    avatar_url,
                    is_my_peer: Some(is_my_peer),
                    ..Default::default()
                })
            }
            tl::enums::Peer::Chat(pch) => {
                let c = chats_by_id.get(&pch.chat_id)?;
                let avatar_url = if let tl::enums::Chat::Chat(ch) = c {
                    extract_stripped_thumb_from_chat_photo(&ch.photo)
                } else {
                    None
                };
                Some(DialogItem {
                    id: peer_id,
                    account_id: account_id.to_string(),
                    title: chat_title(c).unwrap_or_else(|| "Group".to_string()),
                    is_group: true,
                    avatar_url,
                    is_my_peer: Some(is_my_peer),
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

pub async fn block_user(
    pool: &MtprotoPool,
    account_id: &str,
    peer_id: &str,
    my_stories_from: bool,
) -> Result<bool, String> {
    let client = pool.get_connected_client(account_id)?;
    let input_peer = pool.resolve_input_peer(account_id, peer_id).await?;
    client
        .invoke(&tl::functions::contacts::Block {
            my_stories_from,
            id: input_peer,
        })
        .await
        .map_err(|e| format!("contacts.block failed: {e}"))
}

pub async fn unblock_user(
    pool: &MtprotoPool,
    account_id: &str,
    peer_id: &str,
    my_stories_from: bool,
) -> Result<bool, String> {
    let client = pool.get_connected_client(account_id)?;
    let input_peer = pool.resolve_input_peer(account_id, peer_id).await?;
    client
        .invoke(&tl::functions::contacts::Unblock {
            my_stories_from,
            id: input_peer,
        })
        .await
        .map_err(|e| format!("contacts.unblock failed: {e}"))
}

pub async fn get_blocked_users(
    pool: &MtprotoPool,
    account_id: &str,
    offset: i32,
    limit: i32,
    my_stories_from: bool,
) -> Result<Value, String> {
    let client = pool.get_connected_client(account_id)?;
    let res = client
        .invoke(&tl::functions::contacts::GetBlocked {
            my_stories_from,
            offset: offset.max(0),
            limit: limit.clamp(1, 100),
        })
        .await
        .map_err(|e| format!("contacts.getBlocked failed: {e}"))?;

    let (blocked, chats, users, count) = match res {
        tl::enums::contacts::Blocked::Blocked(b) => {
            let cnt = b.blocked.len() as i32;
            (b.blocked, b.chats, b.users, cnt)
        }
        tl::enums::contacts::Blocked::Slice(b) => (b.blocked, b.chats, b.users, b.count),
    };

    let lookup = TlPeerLookup::from_vecs(users.clone(), chats.clone());
    pool.cache_tl_peers(account_id, &lookup).await;

    let mut items = Vec::with_capacity(blocked.len());
    for bp in blocked {
        let tl::enums::PeerBlocked::Blocked(b) = bp;
        let pid = peer_id_from_tl_peer(&b.peer_id);
        let name = lookup.resolve_peer_name(&b.peer_id).unwrap_or_else(|| pid.clone());
        let (username, avatar_url) = match &b.peer_id {
            tl::enums::Peer::User(pu) => lookup
                .users
                .get(&pu.user_id)
                .map(|u| {
                    (
                        u.username.clone(),
                        u.photo
                            .as_ref()
                            .and_then(extract_stripped_thumb_from_user_photo),
                    )
                })
                .unwrap_or((None, None)),
            _ => (None, None),
        };
        items.push(json!({
            "id": pid,
            "name": name,
            "username": username,
            "avatarUrl": avatar_url,
            "date": (b.date as i64) * 1000,
        }));
    }

    Ok(json!({
        "count": count,
        "blocked": items,
    }))
}

pub async fn import_contacts(
    pool: &MtprotoPool,
    account_id: &str,
    contacts: &[ImportContactInput],
) -> Result<Value, String> {
    let client = pool.get_connected_client(account_id)?;
    let input_contacts: Vec<tl::enums::InputContact> = contacts
        .iter()
        .enumerate()
        .map(|(idx, c)| {
            let clean_phone: String = c
                .phone
                .chars()
                .filter(|ch| ch.is_ascii_digit() || *ch == '+')
                .collect();
            tl::enums::InputContact::InputPhoneContact(tl::types::InputPhoneContact {
                client_id: c.client_id.unwrap_or((idx + 1) as i64),
                phone: clean_phone,
                first_name: c.first_name.clone(),
                last_name: c.last_name.clone().unwrap_or_default(),
                note: None,
            })
        })
        .collect();

    let res = client
        .invoke(&tl::functions::contacts::ImportContacts {
            contacts: input_contacts,
        })
        .await
        .map_err(|e| format!("contacts.importContacts failed: {e}"))?;

    let tl::enums::contacts::ImportedContacts::Contacts(imported) = res;
    let lookup = TlPeerLookup::from_vecs(imported.users.clone(), Vec::new());
    pool.cache_tl_peers(account_id, &lookup).await;

    let imported_ids: Vec<Value> = imported
        .imported
        .into_iter()
        .map(|tl::enums::ImportedContact::Contact(ic)| {
            json!({
                "userId": ic.user_id.to_string(),
                "clientId": ic.client_id.to_string(),
            })
        })
        .collect();

    let users_json: Vec<ContactItem> = imported
        .users
        .into_iter()
        .filter_map(|u| match u {
            tl::enums::User::User(user) => Some(ContactItem {
                id: user.id.to_string(),
                first_name: user.first_name.unwrap_or_default(),
                last_name: user.last_name,
                phone: user.phone,
                username: user.username,
                avatar_url: user
                    .photo
                    .as_ref()
                    .and_then(extract_stripped_thumb_from_user_photo),
                user_status: None,
            }),
            _ => None,
        })
        .collect();

    Ok(json!({
        "imported": imported_ids,
        "popularInvites": imported.popular_invites.len(),
        "retryContacts": imported.retry_contacts.into_iter().map(|c| c.to_string()).collect::<Vec<_>>(),
        "users": users_json,
    }))
}

pub async fn get_common_chats(
    pool: &MtprotoPool,
    account_id: &str,
    user_id: &str,
    limit: Option<i32>,
) -> Result<Vec<DialogItem>, String> {
    let client = pool.get_connected_client(account_id)?;
    let input_user = pool.resolve_input_user(account_id, user_id).await?;
    let res = client
        .invoke(&tl::functions::messages::GetCommonChats {
            user_id: input_user,
            max_id: 0,
            limit: limit.unwrap_or(50).clamp(1, 100),
        })
        .await
        .map_err(|e| format!("messages.getCommonChats failed: {e}"))?;

    let chats = match res {
        tl::enums::messages::Chats::Chats(c) => c.chats,
        tl::enums::messages::Chats::Slice(c) => c.chats,
    };

    let lookup = TlPeerLookup::from_vecs(Vec::new(), chats.clone());
    pool.cache_tl_peers(account_id, &lookup).await;

    let mut out = Vec::new();
    for c in chats {
        match c {
            tl::enums::Chat::Channel(ch) => {
                let is_broadcast = ch.broadcast && !ch.megagroup && !ch.gigagroup;
                out.push(DialogItem {
                    id: format!("-100{}", ch.id),
                    account_id: account_id.to_string(),
                    title: ch.title,
                    is_group: !is_broadcast,
                    is_channel: is_broadcast,
                    is_broadcast: Some(is_broadcast),
                    username: ch.username,
                    access_hash: ch.access_hash.map(|h| h.to_string()),
                    avatar_url: extract_stripped_thumb_from_chat_photo(&ch.photo),
                    ..Default::default()
                });
            }
            tl::enums::Chat::Chat(ch) => {
                out.push(DialogItem {
                    id: format!("-{}", ch.id),
                    account_id: account_id.to_string(),
                    title: ch.title,
                    is_group: true,
                    avatar_url: extract_stripped_thumb_from_chat_photo(&ch.photo),
                    ..Default::default()
                });
            }
            _ => {}
        }
    }
    Ok(out)
}
