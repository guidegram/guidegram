use crate::models::{ActiveStoriesResult, ActiveStoryPeer, PeerStoriesPayload, StoryItemPayload};
use crate::mtproto::client_pool::MtprotoPool;
use crate::mtproto::mappers::{
    extract_stripped_thumb_from_document, extract_stripped_thumb_from_photo, peer_id_from_tl_peer,
    TlPeerLookup,
};
use grammers_tl_types as tl;
use serde_json::{json, Value};
use std::collections::HashMap;

pub fn map_tl_story_item(story: &tl::enums::StoryItem) -> Option<StoryItemPayload> {
    let tl::enums::StoryItem::Item(s) = story else {
        return None;
    };

    let (is_video, has_photo, has_video, media_type, thumbnail_url) = match &s.media {
        tl::enums::MessageMedia::Photo(p) => (
            false,
            p.photo.is_some(),
            false,
            "photo".to_string(),
            p.photo
                .as_ref()
                .and_then(extract_stripped_thumb_from_photo),
        ),
        tl::enums::MessageMedia::Document(d) => {
            let vid = d.document.as_ref().is_some_and(|doc_enum| {
                let tl::enums::Document::Document(doc) = doc_enum else {
                    return false;
                };
                doc.mime_type.starts_with("video/")
                    || doc.attributes.iter().any(|a| {
                        matches!(
                            a,
                            tl::enums::DocumentAttribute::Video(_)
                                | tl::enums::DocumentAttribute::Animated
                        )
                    })
            });
            (
                vid,
                false,
                vid,
                if vid { "video" } else { "unsupported" }.to_string(),
                d.document
                    .as_ref()
                    .and_then(extract_stripped_thumb_from_document),
            )
        }
        _ => (false, false, false, "unsupported".to_string(), None),
    };

    let privacy = if s.close_friends {
        Some("close_friends".to_string())
    } else if s.contacts {
        Some("contacts".to_string())
    } else if s.selected_contacts {
        Some("selected_contacts".to_string())
    } else if s.public {
        Some("everyone".to_string())
    } else {
        None
    };

    let (views_count, forwards_count, reactions_count, has_viewers) = match &s.views {
        Some(tl::enums::StoryViews::Views(v)) => (
            Some(v.views_count),
            v.forwards_count,
            v.reactions_count,
            Some(v.has_viewers),
        ),
        None => (None, None, None, None),
    };

    Some(StoryItemPayload {
        id: s.id,
        date: s.date as i64,
        expire_date: s.expire_date as i64,
        caption: s.caption.clone(),
        media_url: None,
        thumbnail_url,
        is_video: Some(is_video),
        media_type: Some(media_type),
        has_photo: Some(has_photo),
        has_video: Some(has_video),
        is_pinned: Some(s.pinned),
        is_public: Some(s.public),
        is_out: Some(s.out),
        privacy,
        forbid_forwards: Some(s.noforwards),
        views_count,
        forwards_count,
        reactions_count,
        has_viewers,
    })
}

pub async fn get_all_stories(
    pool: &MtprotoPool,
    account_id: &str,
) -> Result<ActiveStoriesResult, String> {
    let client = pool.get_connected_client(account_id)?;
    let self_info = pool.get_account_info(account_id);
    let self_name = self_info
        .as_ref()
        .map(|i| {
            format!(
                "{} {}",
                i.first_name,
                i.last_name.as_deref().unwrap_or("")
            )
            .trim()
            .to_string()
        })
        .unwrap_or_default();
    let self_username = self_info.as_ref().and_then(|i| i.username.clone());

    let mut collected: HashMap<String, ActiveStoryPeer> = HashMap::new();
    let mut state: Option<String> = None;
    let mut next = false;
    let mut has_more = false;

    for _ in 0..5 {
        let res = client
            .invoke(&tl::functions::stories::GetAllStories {
                next,
                hidden: false,
                state: if next { state.clone() } else { None },
            })
            .await
            .map_err(|e| format!("stories.getAllStories failed: {e}"))?;

        let tl::enums::stories::AllStories::Stories(all) = res else {
            break;
        };
        state = Some(all.state);
        has_more = all.has_more;

        let lookup = TlPeerLookup::from_vecs(all.users, all.chats);
        pool.cache_tl_peers(account_id, &lookup).await;

        for tl::enums::PeerStories::Stories(ps) in all.peer_stories {
            let peer_id = peer_id_from_tl_peer(&ps.peer);
            let is_self = peer_id == account_id;
            let story_ids: Vec<i32> = ps
                .stories
                .iter()
                .filter_map(|st| match st {
                    tl::enums::StoryItem::Item(i) => Some(i.id),
                    _ => None,
                })
                .collect();
            if story_ids.is_empty() {
                continue;
            }
            let max_story_id = *story_ids.iter().max().unwrap_or(&0);
            let max_read_id = ps.max_read_id;
            let has_unread = if is_self {
                false
            } else {
                match max_read_id {
                    None => true,
                    Some(mr) => story_ids.iter().any(|&id| id > mr),
                }
            };

            let username = match &ps.peer {
                tl::enums::Peer::User(u) => lookup
                    .users
                    .get(&u.user_id)
                    .and_then(|usr| usr.username.clone())
                    .or_else(|| if is_self { self_username.clone() } else { None }),
                tl::enums::Peer::Channel(ch) => lookup
                    .chats
                    .get(&ch.channel_id)
                    .and_then(|c| match c {
                        tl::enums::Chat::Channel(c) => c.username.clone(),
                        _ => None,
                    }),
                _ => None,
            };

            let title = if is_self && !self_name.is_empty() {
                self_name.clone()
            } else {
                lookup
                    .resolve_peer_name(&ps.peer)
                    .or_else(|| username.clone())
                    .unwrap_or_else(|| {
                        if is_self {
                            "My Story".to_string()
                        } else {
                            format!("Story {peer_id}")
                        }
                    })
            };

            collected.insert(
                peer_id.clone(),
                ActiveStoryPeer {
                    peer_id,
                    title,
                    username,
                    max_story_id,
                    max_read_id,
                    story_count: story_ids.len() as i32,
                    has_unread,
                    is_self: Some(is_self),
                },
            );
        }

        if !has_more || state.as_deref().unwrap_or("").is_empty() {
            break;
        }
        next = true;
    }

    let mut peers: Vec<ActiveStoryPeer> = collected.into_values().collect();
    peers.sort_by_key(|p| {
        if p.is_self.unwrap_or(false) {
            0
        } else if p.has_unread {
            1
        } else {
            2
        }
    });

    Ok(ActiveStoriesResult {
        total_count: peers.len() as i32,
        peers,
        has_more,
    })
}

pub async fn get_peer_stories(
    pool: &MtprotoPool,
    account_id: &str,
    peer_id: &str,
) -> Result<Option<PeerStoriesPayload>, String> {
    let client = pool.get_connected_client(account_id)?;
    let peer = pool.resolve_input_peer(account_id, peer_id).await?;
    let res = client
        .invoke(&tl::functions::stories::GetPeerStories { peer })
        .await
        .map_err(|e| format!("stories.getPeerStories failed: {e}"))?;

    let tl::enums::stories::PeerStories::Stories(ps) = res;
    let lookup = TlPeerLookup::from_vecs(ps.users, ps.chats);
    pool.cache_tl_peers(account_id, &lookup).await;

    let tl::enums::PeerStories::Stories(inner) = ps.stories;
    let stories: Vec<StoryItemPayload> = inner
        .stories
        .iter()
        .filter_map(map_tl_story_item)
        .collect();

    Ok(Some(PeerStoriesPayload {
        peer_id: peer_id.to_string(),
        max_read_id: inner.max_read_id,
        stories,
    }))
}

pub async fn read_stories(
    pool: &MtprotoPool,
    account_id: &str,
    peer_id: &str,
    max_id: i32,
) -> Result<bool, String> {
    let client = pool.get_connected_client(account_id)?;
    let peer = pool.resolve_input_peer(account_id, peer_id).await?;
    client
        .invoke(&tl::functions::stories::ReadStories { peer, max_id })
        .await
        .map_err(|e| format!("stories.readStories failed: {e}"))?;
    Ok(true)
}

pub async fn send_story_reaction(
    pool: &MtprotoPool,
    account_id: &str,
    peer_id: &str,
    story_id: i32,
    reaction: &str,
) -> Result<Value, String> {
    let client = pool.get_connected_client(account_id)?;
    let peer = if peer_id.is_empty() || peer_id == "self" || peer_id == account_id {
        tl::enums::InputPeer::PeerSelf
    } else {
        pool.resolve_input_peer(account_id, peer_id).await?
    };

    let tl_reaction = if let Some(doc_id) = reaction
        .strip_prefix("custom:")
        .and_then(|s| s.parse::<i64>().ok())
    {
        tl::enums::Reaction::CustomEmoji(tl::types::ReactionCustomEmoji {
            document_id: doc_id,
        })
    } else {
        tl::enums::Reaction::Emoji(tl::types::ReactionEmoji {
            emoticon: reaction.to_string(),
        })
    };

    let res = client
        .invoke(&tl::functions::stories::SendReaction {
            add_to_recent: true,
            peer,
            story_id,
            reaction: tl_reaction,
        })
        .await
        .map_err(|e| format!("stories.sendReaction failed: {e}"))?;

    Ok(json!({
        "success": true,
        "result": serde_json::to_value(&res).ok(),
    }))
}

pub async fn get_story_views(
    pool: &MtprotoPool,
    account_id: &str,
    story_id: i32,
    peer_id: Option<&str>,
    offset: Option<&str>,
    limit: Option<i32>,
) -> Result<Value, String> {
    let client = pool.get_connected_client(account_id)?;
    let peer = match peer_id.filter(|s| !s.trim().is_empty() && *s != "self" && *s != account_id) {
        Some(pid) => pool.resolve_input_peer(account_id, pid).await?,
        None => tl::enums::InputPeer::PeerSelf,
    };

    let res = client
        .invoke(&tl::functions::stories::GetStoryViewsList {
            just_contacts: false,
            reactions_first: false,
            forwards_first: false,
            peer,
            q: None,
            id: story_id,
            offset: offset.unwrap_or("").to_string(),
            limit: limit.unwrap_or(50).clamp(1, 100),
        })
        .await
        .map_err(|e| format!("stories.getStoryViewsList failed: {e}"))?;

    let tl::enums::stories::StoryViewsList::List(list) = &res;
    let lookup = TlPeerLookup::from_vecs(list.users.clone(), list.chats.clone());
    pool.cache_tl_peers(account_id, &lookup).await;

    serde_json::to_value(&res).map_err(|e| e.to_string())
}

pub async fn delete_stories(
    pool: &MtprotoPool,
    account_id: &str,
    story_ids: &[i32],
    peer_id: Option<&str>,
) -> Result<Vec<i32>, String> {
    let client = pool.get_connected_client(account_id)?;
    let peer = match peer_id.filter(|s| !s.trim().is_empty() && *s != "self" && *s != account_id) {
        Some(pid) => pool.resolve_input_peer(account_id, pid).await?,
        None => tl::enums::InputPeer::PeerSelf,
    };

    let deleted = client
        .invoke(&tl::functions::stories::DeleteStories {
            peer,
            id: story_ids.to_vec(),
        })
        .await
        .map_err(|e| format!("stories.deleteStories failed: {e}"))?;

    Ok(deleted)
}

pub async fn get_pinned_stories(
    pool: &MtprotoPool,
    account_id: &str,
    peer_id: Option<&str>,
    offset_id: Option<i32>,
    limit: Option<i32>,
) -> Result<Value, String> {
    let client = pool.get_connected_client(account_id)?;
    let peer = match peer_id.filter(|s| !s.trim().is_empty() && *s != "self" && *s != account_id) {
        Some(pid) => pool.resolve_input_peer(account_id, pid).await?,
        None => tl::enums::InputPeer::PeerSelf,
    };

    let res = client
        .invoke(&tl::functions::stories::GetPinnedStories {
            peer,
            offset_id: offset_id.unwrap_or(0),
            limit: limit.unwrap_or(50).clamp(1, 100),
        })
        .await
        .map_err(|e| format!("stories.getPinnedStories failed: {e}"))?;

    let tl::enums::stories::Stories::Stories(st) = res;
    let lookup = TlPeerLookup::from_vecs(st.users, st.chats);
    pool.cache_tl_peers(account_id, &lookup).await;

    let stories: Vec<StoryItemPayload> = st.stories.iter().filter_map(map_tl_story_item).collect();
    Ok(json!({
        "count": st.count,
        "stories": stories,
        "peerId": peer_id.unwrap_or(account_id),
    }))
}
