//! MTProto Group/P2P/Conference Calls & WebRTC Signaling Bridge (`CAP-019`).
//!
//! Note on external C++ dependencies:
//! Native C++ `tgcalls`/`tg_owt` sidecar linking is externally blocked in this repository
//! (missing C++ WebRTC sources/toolchain). These helpers bridge the WebView `RTCPeerConnection`
//! & WebAudio media engine (`src/utils/webrtcCallEngine.ts`) to Telegram MTProto `phone.*`
//! signaling RPCs and conference E2E key-commitment payloads.

use crate::models::{GroupCallInfo, GroupCallParticipantItem};
use crate::mtproto::client_pool::MtprotoPool;
use crate::mtproto::mappers::{
    extract_stripped_thumb_from_user_photo, format_user_name, peer_id_from_tl_peer, TlPeerLookup,
};
use grammers_tl_types as tl;
use serde::{Deserialize, Serialize};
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

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct WebRtcIceServer {
    pub urls: Vec<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub username: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub credential: Option<String>,
}

#[derive(Debug, Clone, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct WebRtcJoinPayload {
    pub sdp_offer: Option<String>,
    pub ice_ufrag: Option<String>,
    pub ice_pwd: Option<String>,
    pub ssrc: Option<u32>,
    pub audio_only: Option<bool>,
    pub muted: Option<bool>,
    pub video_stopped: Option<bool>,
    pub invite_hash: Option<String>,
    pub public_key_hex: Option<String>,
    pub block_hex: Option<String>,
}

pub fn build_webrtc_join_params(payload: &WebRtcJoinPayload) -> Value {
    let mut obj = json!({
        "transport": "webrtc",
        "audioOnly": payload.audio_only.unwrap_or(true),
        "codecs": ["opus", "VP8", "H264"],
    });
    if let Some(map) = obj.as_object_mut() {
        if let Some(ufrag) = payload.ice_ufrag.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
            map.insert("ufrag".to_string(), Value::String(ufrag.to_string()));
        }
        if let Some(pwd) = payload.ice_pwd.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
            map.insert("pwd".to_string(), Value::String(pwd.to_string()));
        }
        if let Some(ssrc) = payload.ssrc {
            map.insert("ssrc".to_string(), json!(ssrc));
        }
        if let Some(sdp) = payload.sdp_offer.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
            map.insert("sdp".to_string(), Value::String(sdp.to_string()));
        }
    }
    obj
}

pub fn parse_call_config_ice_servers(raw_config: &Value) -> Vec<WebRtcIceServer> {
    let mut servers: Vec<WebRtcIceServer> = Vec::new();
    let candidate_arrays = [
        raw_config.get("rtc_servers"),
        raw_config.get("rtcServers"),
        raw_config.get("stun_servers"),
        raw_config.get("turn_servers"),
        raw_config.get("iceServers"),
    ];

    for arr_opt in candidate_arrays.into_iter().flatten() {
        if let Some(arr) = arr_opt.as_array() {
            for item in arr {
                if let Some(url_str) = item.as_str() {
                    let clean = url_str.trim();
                    if !clean.is_empty() {
                        servers.push(WebRtcIceServer {
                            urls: vec![clean.to_string()],
                            username: None,
                            credential: None,
                        });
                    }
                    continue;
                }
                let mut urls = Vec::new();
                if let Some(u) = item.get("url").and_then(|v| v.as_str()) {
                    if !u.trim().is_empty() {
                        urls.push(u.trim().to_string());
                    }
                }
                if let Some(u_arr) = item.get("urls").and_then(|v| v.as_array()) {
                    for u in u_arr {
                        if let Some(s) = u.as_str() {
                            if !s.trim().is_empty() {
                                urls.push(s.trim().to_string());
                            }
                        }
                    }
                }
                if let Some(ip) = item.get("ip").and_then(|v| v.as_str()) {
                    let port = item.get("port").and_then(|v| v.as_u64()).unwrap_or(3478);
                    let is_turn = item.get("turn").and_then(|v| v.as_bool()).unwrap_or(false)
                        || item.get("username").is_some();
                    let scheme = if is_turn { "turn" } else { "stun" };
                    if !ip.trim().is_empty() {
                        urls.push(format!("{scheme}:{}:{port}", ip.trim()));
                    }
                }
                if urls.is_empty() {
                    continue;
                }
                let username = item
                    .get("username")
                    .and_then(|v| v.as_str())
                    .map(str::trim)
                    .filter(|s| !s.is_empty())
                    .map(str::to_string);
                let credential = item
                    .get("password")
                    .or_else(|| item.get("credential"))
                    .and_then(|v| v.as_str())
                    .map(str::trim)
                    .filter(|s| !s.is_empty())
                    .map(str::to_string);
                servers.push(WebRtcIceServer {
                    urls,
                    username,
                    credential,
                });
            }
        }
    }

    if servers.is_empty() {
        servers.push(WebRtcIceServer {
            urls: vec![
                "stun:stun.l.google.com:19302".to_string(),
                "stun:stun1.l.google.com:19302".to_string(),
            ],
            username: None,
            credential: None,
        });
    }

    servers
}

fn parse_public_key_32(hex_str: &str) -> Result<[u8; 32], String> {
    let clean = hex_str
        .trim()
        .strip_prefix("0x")
        .or_else(|| hex_str.trim().strip_prefix("0X"))
        .unwrap_or(hex_str.trim());
    let bytes = hex::decode(clean).map_err(|e| format!("Invalid publicKeyHex: {e}"))?;
    bytes
        .try_into()
        .map_err(|_| "publicKeyHex must decode to exactly 32 bytes".to_string())
}

pub async fn get_webrtc_ice_config(
    pool: &MtprotoPool,
    account_id: &str,
) -> Result<Value, String> {
    let raw_json = match pool.get_connected_client(account_id) {
        Ok(client) => match client.invoke(&tl::functions::phone::GetCallConfig {}).await {
            Ok(tl::enums::DataJson::Json(dj)) => serde_json::from_str::<Value>(&dj.data)
                .unwrap_or_else(|_| json!({ "raw": dj.data })),
            Err(_) => json!({}),
        },
        Err(_) => json!({}),
    };

    let ice_servers = parse_call_config_ice_servers(&raw_json);
    Ok(json!({
        "iceServers": ice_servers,
        "rawConfig": raw_json,
        "transport": "webview-webrtc",
        "externalBlockNote": "Native C++ tgcalls/tg_owt sidecar is externally blocked (missing C++ WebRTC sources/toolchain); using WebView RTCPeerConnection + WebAudio engine."
    }))
}

pub async fn join_group_call_with_webrtc(
    pool: &MtprotoPool,
    account_id: &str,
    call_id: &str,
    access_hash: &str,
    payload: WebRtcJoinPayload,
) -> Result<Value, String> {
    let client = pool.get_connected_client(account_id)?;
    let call = build_input_group_call(call_id, access_hash)?;
    let params_json = build_webrtc_join_params(&payload);
    let public_key = payload
        .public_key_hex
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(parse_public_key_32)
        .transpose()?;
    let block = payload
        .block_hex
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(|h| hex::decode(h.strip_prefix("0x").unwrap_or(h)))
        .transpose()
        .map_err(|e| format!("Invalid blockHex: {e}"))?;

    let muted = payload.muted.unwrap_or(false);
    let video_stopped = payload
        .video_stopped
        .unwrap_or_else(|| payload.audio_only.unwrap_or(true));

    let updates = client
        .invoke(&tl::functions::phone::JoinGroupCall {
            muted,
            video_stopped,
            call,
            join_as: tl::enums::InputPeer::PeerSelf,
            invite_hash: payload.invite_hash.filter(|s| !s.trim().is_empty()),
            public_key,
            block,
            params: tl::enums::DataJson::Json(tl::types::DataJson {
                data: params_json.to_string(),
            }),
        })
        .await
        .map_err(|e| format!("phone.joinGroupCall (webrtc) failed: {e}"))?;

    let updates_count = match &updates {
        tl::enums::Updates::Updates(u) => u.updates.len(),
        tl::enums::Updates::Combined(u) => u.updates.len(),
        _ => 0,
    };

    Ok(json!({
        "joined": true,
        "callId": call_id,
        "transport": "webrtc",
        "muted": muted,
        "videoStopped": video_stopped,
        "params": params_json,
        "updatesCount": updates_count,
    }))
}

pub async fn send_webrtc_signaling(
    pool: &MtprotoPool,
    account_id: &str,
    call_id: &str,
    access_hash: &str,
    mode: &str,
    signal_payload: &Value,
) -> Result<Value, String> {
    let client = pool.get_connected_client(account_id)?;
    let id = call_id
        .trim()
        .parse::<i64>()
        .map_err(|_| format!("Invalid call ID: {call_id}"))?;
    let ah = access_hash.trim().parse::<i64>().unwrap_or(0);
    let encoded_bytes = serde_json::to_vec(signal_payload)
        .map_err(|e| format!("Failed serializing WebRTC signal payload: {e}"))?;
    let bytes_len = encoded_bytes.len();

    if mode.trim().eq_ignore_ascii_case("conference") {
        client
            .invoke(&tl::functions::phone::SendConferenceCallBroadcast {
                call: tl::enums::InputGroupCall::Call(tl::types::InputGroupCall {
                    id,
                    access_hash: ah,
                }),
                block: encoded_bytes,
            })
            .await
            .map_err(|e| format!("phone.sendConferenceCallBroadcast failed: {e}"))?;
        return Ok(json!({
            "ok": true,
            "mode": "conference",
            "bytesSent": bytes_len,
        }));
    }

    let ok = client
        .invoke(&tl::functions::phone::SendSignalingData {
            peer: tl::enums::InputPhoneCall::Call(tl::types::InputPhoneCall {
                id,
                access_hash: ah,
            }),
            data: encoded_bytes,
        })
        .await
        .map_err(|e| format!("phone.sendSignalingData failed: {e}"))?;

    Ok(json!({
        "ok": ok,
        "mode": "p2p",
        "bytesSent": bytes_len,
    }))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_webrtc_join_params_and_ice_server_parsing() {
        let params = build_webrtc_join_params(&WebRtcJoinPayload {
            sdp_offer: Some("v=0\r\no=- 1 2 IN IP4 127.0.0.1".to_string()),
            ice_ufrag: Some("ufrag123".to_string()),
            ice_pwd: Some("pwd456".to_string()),
            ssrc: Some(4242),
            audio_only: Some(false),
            ..Default::default()
        });
        assert_eq!(params["transport"], "webrtc");
        assert_eq!(params["ufrag"], "ufrag123");
        assert_eq!(params["pwd"], "pwd456");
        assert_eq!(params["ssrc"], 4242);
        assert_eq!(params["audioOnly"], false);

        let parsed = parse_call_config_ice_servers(&json!({
            "rtc_servers": [
                { "ip": "149.154.167.91", "port": 3478, "turn": true, "username": "u", "password": "p" },
                { "urls": ["stun:stun.telegram.org:3478"] }
            ]
        }));
        assert_eq!(parsed.len(), 2);
        assert_eq!(parsed[0].urls[0], "turn:149.154.167.91:3478");
        assert_eq!(parsed[0].username.as_deref(), Some("u"));
        assert_eq!(parsed[0].credential.as_deref(), Some("p"));
        assert_eq!(parsed[1].urls[0], "stun:stun.telegram.org:3478");

        let fallback = parse_call_config_ice_servers(&json!({}));
        assert_eq!(fallback.len(), 1);
        assert!(fallback[0].urls[0].starts_with("stun:"));
    }
}
