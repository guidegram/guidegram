use crate::models::{GroupCallInfo, GroupCallParticipantItem};
use crate::mtproto::client_pool::MtprotoPool;
use crate::mtproto::mappers::{
    extract_stripped_thumb_from_user_photo, format_user_name, peer_id_from_tl_peer, TlPeerLookup,
};
use grammers_tl_types as tl;
use serde_json::{json, Value};

fn build_input_group_call(call_id: &str, access_hash: &str) -> Result<tl::enums::InputGroupCall, String> {
    let id = call_id
        .trim()
        .parse::<i64>()
        .map_err(|_| format!("Invalid group call ID: {call_id}"))?;
    let ah = access_hash.trim().parse::<i64>().unwrap_or(0);
    Ok(tl::enums::InputGroupCall::Call(tl::types::InputGroupCall {
        id,
        access_hash: ah,
    }))
}

fn map_group_call(call: &tl::enums::GroupCall) -> Option<GroupCallInfo> {
    let tl::enums::GroupCall::Call(c) = call else {
        return None;
    };
    Some(GroupCallInfo {
        id: c.id.to_string(),
        access_hash: c.access_hash.to_string(),
        title: c.title.clone(),
        participants_count: c.participants_count,
        can_change_join_muted: Some(c.can_change_join_muted),
        join_muted: Some(c.join_muted),
        can_start_video: Some(c.can_start_video),
        rtmp_stream: Some(c.rtmp_stream),
        version: Some(c.version),
        schedule_date: c.schedule_date.map(|d| (d as i64) * 1000),
        record_start_date: c.record_start_date.map(|d| (d as i64) * 1000),
    })
}

pub async fn create_group_call(
    pool: &MtprotoPool,
    account_id: &str,
    chat_id: &str,
    title: Option<&str>,
) -> Result<Option<GroupCallInfo>, String> {
    let client = pool.get_connected_client(account_id)?;
    let peer = pool.resolve_input_peer(account_id, chat_id).await?;
    let random_id = rand::random::<i32>().abs().max(1);

    let res = client
        .invoke(&tl::functions::phone::CreateGroupCall {
            rtmp_stream: false,
            peer,
            random_id,
            title: Some(title.unwrap_or("Group Voice Chat").to_string()),
            schedule_date: None,
        })
        .await
        .map_err(|e| format!("phone.createGroupCall failed: {e}"))?;

    let upd_list = match &res {
        tl::enums::Updates::Updates(u) => u.updates.as_slice(),
        tl::enums::Updates::Combined(u) => u.updates.as_slice(),
        _ => &[],
    };

    for upd in upd_list {
        if let tl::enums::Update::GroupCall(gc) = upd {
            return Ok(map_group_call(&gc.call));
        }
    }
    Ok(None)
}

pub async fn get_group_call(
    pool: &MtprotoPool,
    account_id: &str,
    chat_id: &str,
    call_id: Option<&str>,
    access_hash: Option<&str>,
) -> Result<Option<Value>, String> {
    let client = pool.get_connected_client(account_id)?;
    let (resolved_id, resolved_hash) = match (
        call_id.filter(|s| !s.trim().is_empty()),
        access_hash.filter(|s| !s.trim().is_empty()),
    ) {
        (Some(id), Some(ah)) => (id.to_string(), ah.to_string()),
        _ => {
            let input_peer = pool.resolve_input_peer(account_id, chat_id).await?;
            let call_ref = match input_peer {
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
                    match cf.full_chat {
                        tl::enums::ChatFull::ChannelFull(full) => full.call,
                        _ => None,
                    }
                }
                tl::enums::InputPeer::Chat(c) => {
                    let res = client
                        .invoke(&tl::functions::messages::GetFullChat { chat_id: c.chat_id })
                        .await
                        .map_err(|e| format!("messages.getFullChat failed: {e}"))?;
                    let tl::enums::messages::ChatFull::Full(cf) = res;
                    match cf.full_chat {
                        tl::enums::ChatFull::Full(full) => full.call,
                        _ => None,
                    }
                }
                _ => None,
            };
            match call_ref {
                Some(tl::enums::InputGroupCall::Call(c)) => {
                    (c.id.to_string(), c.access_hash.to_string())
                }
                _ => return Ok(None),
            }
        }
    };

    let call = build_input_group_call(&resolved_id, &resolved_hash)?;
    let res = client
        .invoke(&tl::functions::phone::GetGroupCall { call, limit: 100 })
        .await
        .map_err(|e| format!("phone.getGroupCall failed: {e}"))?;

    let tl::enums::phone::GroupCall::Call(gc) = res;
    let lookup = TlPeerLookup::from_vecs(gc.users, gc.chats);
    pool.cache_tl_peers(account_id, &lookup).await;

    let Some(call_info) = map_group_call(&gc.call) else {
        return Ok(None);
    };

    let participants: Vec<GroupCallParticipantItem> = gc
        .participants
        .into_iter()
        .map(|tl::enums::GroupCallParticipant::Participant(p)| {
            let pid = peer_id_from_tl_peer(&p.peer);
            let user = match &p.peer {
                tl::enums::Peer::User(u) => lookup.users.get(&u.user_id),
                _ => None,
            };
            let name = user
                .map(format_user_name)
                .or_else(|| lookup.resolve_peer_name(&p.peer))
                .or_else(|| p.about.clone())
                .unwrap_or_else(|| "Participant".to_string());

            GroupCallParticipantItem {
                id: pid,
                name,
                username: user.and_then(|u| u.username.clone()),
                avatar_url: user
                    .and_then(|u| u.photo.as_ref())
                    .and_then(extract_stripped_thumb_from_user_photo),
                is_muted: p.muted,
                is_self: Some(p.is_self),
                can_self_unmute: Some(p.can_self_unmute),
                volume: p.volume,
                raised_hand: Some(p.raise_hand_rating.is_some()),
                has_video: Some(p.video.is_some()),
                has_presentation: Some(p.presentation.is_some()),
                just_joined: Some(p.just_joined),
            }
        })
        .collect();

    Ok(Some(json!({
        "call": call_info,
        "participants": participants,
    })))
}

pub async fn join_group_call(
    pool: &MtprotoPool,
    account_id: &str,
    call_id: &str,
    access_hash: &str,
    muted: bool,
) -> Result<bool, String> {
    let client = pool.get_connected_client(account_id)?;
    let call = build_input_group_call(call_id, access_hash)?;
    client
        .invoke(&tl::functions::phone::JoinGroupCall {
            muted,
            video_stopped: true,
            call,
            join_as: tl::enums::InputPeer::PeerSelf,
            invite_hash: None,
            public_key: None,
            block: None,
            params: tl::enums::DataJson::Json(tl::types::DataJson {
                data: json!({ "transport": "webrtc" }).to_string(),
            }),
        })
        .await
        .map_err(|e| format!("phone.joinGroupCall failed: {e}"))?;
    Ok(true)
}

pub async fn leave_group_call(
    pool: &MtprotoPool,
    account_id: &str,
    call_id: &str,
    access_hash: &str,
) -> Result<bool, String> {
    let client = pool.get_connected_client(account_id)?;
    let call = build_input_group_call(call_id, access_hash)?;
    client
        .invoke(&tl::functions::phone::LeaveGroupCall { call, source: 0 })
        .await
        .map_err(|e| format!("phone.leaveGroupCall failed: {e}"))?;
    Ok(true)
}

pub async fn edit_group_call_participant(
    pool: &MtprotoPool,
    account_id: &str,
    call_id: &str,
    access_hash: &str,
    participant_id: &str,
    muted: Option<bool>,
    raise_hand: Option<bool>,
    volume: Option<i32>,
) -> Result<bool, String> {
    let client = pool.get_connected_client(account_id)?;
    let call = build_input_group_call(call_id, access_hash)?;
    let participant = pool.resolve_input_peer(account_id, participant_id).await?;
    let scaled_vol = volume.map(|v| (v * 100).clamp(1, 20_000));

    client
        .invoke(&tl::functions::phone::EditGroupCallParticipant {
            call,
            participant,
            muted,
            volume: scaled_vol,
            raise_hand,
            video_stopped: None,
            video_paused: None,
            presentation_paused: None,
        })
        .await
        .map_err(|e| format!("phone.editGroupCallParticipant failed: {e}"))?;
    Ok(true)
}

pub async fn discard_group_call(
    pool: &MtprotoPool,
    account_id: &str,
    call_id: &str,
    access_hash: &str,
) -> Result<bool, String> {
    let client = pool.get_connected_client(account_id)?;
    let call = build_input_group_call(call_id, access_hash)?;
    client
        .invoke(&tl::functions::phone::DiscardGroupCall { call })
        .await
        .map_err(|e| format!("phone.discardGroupCall failed: {e}"))?;
    Ok(true)
}

pub async fn toggle_group_call_record(
    pool: &MtprotoPool,
    account_id: &str,
    call_id: &str,
    access_hash: &str,
    start: bool,
    title: Option<&str>,
    video: bool,
    video_portrait: Option<bool>,
) -> Result<bool, String> {
    let client = pool.get_connected_client(account_id)?;
    let call = build_input_group_call(call_id, access_hash)?;
    client
        .invoke(&tl::functions::phone::ToggleGroupCallRecord {
            start,
            video,
            call,
            title: title.map(|s| s.to_string()).filter(|s| !s.is_empty()),
            video_portrait,
        })
        .await
        .map_err(|e| format!("phone.toggleGroupCallRecord failed: {e}"))?;
    Ok(true)
}
