use crate::models::{
    BotFullInfo, CloudFolderItem, DialogItem, DraftItem, ForwardInfo, MessageEntityItem,
    MessageItem, MessageReactionItem, MessageWidgetPayload, PollItem, PollOptionItem, ReplyInfo,
    ServiceActionData, UserStatusInfo,
};
use base64::engine::general_purpose::STANDARD as BASE64;
use base64::Engine as _;
use flate2::read::GzDecoder;
use grammers_session::types::{ChannelKind, PeerAuth, PeerId, PeerInfo};
use grammers_tl_types as tl;
use guidegram_core::media_waveform::{
    decode_mtproto_waveform_impl, encode_mtproto_waveform_impl,
};
use serde_json::{json, Map, Value};
use std::collections::HashMap;
use std::io::Read;

const STRIPPED_JPEG_HEADER: [u8; 623] = [
    0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00,
    0x00, 0x01, 0x00, 0x01, 0x00, 0x00, 0xff, 0xdb, 0x00, 0x43, 0x00, 0x28, 0x1c, 0x1e,
    0x23, 0x1e, 0x19, 0x28, 0x23, 0x21, 0x23, 0x2d, 0x2b, 0x28, 0x30, 0x3c, 0x64, 0x41,
    0x3c, 0x37, 0x37, 0x3c, 0x7b, 0x58, 0x5d, 0x49, 0x64, 0x91, 0x80, 0x99, 0x96, 0x8f,
    0x80, 0x8c, 0x8a, 0xa0, 0xb4, 0xe6, 0xc3, 0xa0, 0xaa, 0xda, 0xad, 0x8a, 0x8c, 0xc8,
    0xff, 0xcb, 0xda, 0xee, 0xf5, 0xff, 0xff, 0xff, 0x9b, 0xc1, 0xff, 0xff, 0xff, 0xfa,
    0xff, 0xe6, 0xfd, 0xff, 0xf8, 0xff, 0xdb, 0x00, 0x43, 0x01, 0x2b, 0x2d, 0x2d, 0x3c,
    0x35, 0x3c, 0x76, 0x41, 0x41, 0x76, 0xf8, 0xa5, 0x8c, 0xa5, 0xf8, 0xf8, 0xf8, 0xf8,
    0xf8, 0xf8, 0xf8, 0xf8, 0xf8, 0xf8, 0xf8, 0xf8, 0xf8, 0xf8, 0xf8, 0xf8, 0xf8, 0xf8,
    0xf8, 0xf8, 0xf8, 0xf8, 0xf8, 0xf8, 0xf8, 0xf8, 0xf8, 0xf8, 0xf8, 0xf8, 0xf8, 0xf8,
    0xf8, 0xf8, 0xf8, 0xf8, 0xf8, 0xf8, 0xf8, 0xf8, 0xf8, 0xf8, 0xf8, 0xf8, 0xf8, 0xf8,
    0xf8, 0xf8, 0xf8, 0xf8, 0xff, 0xc0, 0x00, 0x11, 0x08, 0x00, 0x00, 0x00, 0x00, 0x03,
    0x01, 0x22, 0x00, 0x02, 0x11, 0x01, 0x03, 0x11, 0x01, 0xff, 0xc4, 0x00, 0x1f, 0x00,
    0x00, 0x01, 0x05, 0x01, 0x01, 0x01, 0x01, 0x01, 0x01, 0x00, 0x00, 0x00, 0x00, 0x00,
    0x00, 0x00, 0x00, 0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07, 0x08, 0x09, 0x0a, 0x0b,
    0xff, 0xc4, 0x00, 0xb5, 0x10, 0x00, 0x02, 0x01, 0x03, 0x03, 0x02, 0x04, 0x03, 0x05,
    0x05, 0x04, 0x04, 0x00, 0x00, 0x01, 0x7d, 0x01, 0x02, 0x03, 0x00, 0x04, 0x11, 0x05,
    0x12, 0x21, 0x31, 0x41, 0x06, 0x13, 0x51, 0x61, 0x07, 0x22, 0x71, 0x14, 0x32, 0x81,
    0x91, 0xa1, 0x08, 0x23, 0x42, 0xb1, 0xc1, 0x15, 0x52, 0xd1, 0xf0, 0x24, 0x33, 0x62,
    0x72, 0x82, 0x09, 0x0a, 0x16, 0x17, 0x18, 0x19, 0x1a, 0x25, 0x26, 0x27, 0x28, 0x29,
    0x2a, 0x34, 0x35, 0x36, 0x37, 0x38, 0x39, 0x3a, 0x43, 0x44, 0x45, 0x46, 0x47, 0x48,
    0x49, 0x4a, 0x53, 0x54, 0x55, 0x56, 0x57, 0x58, 0x59, 0x5a, 0x63, 0x64, 0x65, 0x66,
    0x67, 0x68, 0x69, 0x6a, 0x73, 0x74, 0x75, 0x76, 0x77, 0x78, 0x79, 0x7a, 0x83, 0x84,
    0x85, 0x86, 0x87, 0x88, 0x89, 0x8a, 0x92, 0x93, 0x94, 0x95, 0x96, 0x97, 0x98, 0x99,
    0x9a, 0xa2, 0xa3, 0xa4, 0xa5, 0xa6, 0xa7, 0xa8, 0xa9, 0xaa, 0xb2, 0xb3, 0xb4, 0xb5,
    0xb6, 0xb7, 0xb8, 0xb9, 0xba, 0xc2, 0xc3, 0xc4, 0xc5, 0xc6, 0xc7, 0xc8, 0xc9, 0xca,
    0xd2, 0xd3, 0xd4, 0xd5, 0xd6, 0xd7, 0xd8, 0xd9, 0xda, 0xe1, 0xe2, 0xe3, 0xe4, 0xe5,
    0xe6, 0xe7, 0xe8, 0xe9, 0xea, 0xf1, 0xf2, 0xf3, 0xf4, 0xf5, 0xf6, 0xf7, 0xf8, 0xf9,
    0xfa, 0xff, 0xc4, 0x00, 0x1f, 0x01, 0x00, 0x03, 0x01, 0x01, 0x01, 0x01, 0x01, 0x01,
    0x01, 0x01, 0x01, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x01, 0x02, 0x03, 0x04, 0x05,
    0x06, 0x07, 0x08, 0x09, 0x0a, 0x0b, 0xff, 0xc4, 0x00, 0xb5, 0x11, 0x00, 0x02, 0x01,
    0x02, 0x04, 0x04, 0x03, 0x04, 0x07, 0x05, 0x04, 0x04, 0x00, 0x01, 0x02, 0x77, 0x00,
    0x01, 0x02, 0x03, 0x11, 0x04, 0x05, 0x21, 0x31, 0x06, 0x12, 0x41, 0x51, 0x07, 0x61,
    0x71, 0x13, 0x22, 0x32, 0x81, 0x08, 0x14, 0x42, 0x91, 0xa1, 0xb1, 0xc1, 0x09, 0x23,
    0x33, 0x52, 0xf0, 0x15, 0x62, 0x72, 0xd1, 0x0a, 0x16, 0x24, 0x34, 0xe1, 0x25, 0xf1,
    0x17, 0x18, 0x19, 0x1a, 0x26, 0x27, 0x28, 0x29, 0x2a, 0x35, 0x36, 0x37, 0x38, 0x39,
    0x3a, 0x43, 0x44, 0x45, 0x46, 0x47, 0x48, 0x49, 0x4a, 0x53, 0x54, 0x55, 0x56, 0x57,
    0x58, 0x59, 0x5a, 0x63, 0x64, 0x65, 0x66, 0x67, 0x68, 0x69, 0x6a, 0x73, 0x74, 0x75,
    0x76, 0x77, 0x78, 0x79, 0x7a, 0x82, 0x83, 0x84, 0x85, 0x86, 0x87, 0x88, 0x89, 0x8a,
    0x92, 0x93, 0x94, 0x95, 0x96, 0x97, 0x98, 0x99, 0x9a, 0xa2, 0xa3, 0xa4, 0xa5, 0xa6,
    0xa7, 0xa8, 0xa9, 0xaa, 0xb2, 0xb3, 0xb4, 0xb5, 0xb6, 0xb7, 0xb8, 0xb9, 0xba, 0xc2,
    0xc3, 0xc4, 0xc5, 0xc6, 0xc7, 0xc8, 0xc9, 0xca, 0xd2, 0xd3, 0xd4, 0xd5, 0xd6, 0xd7,
    0xd8, 0xd9, 0xda, 0xe2, 0xe3, 0xe4, 0xe5, 0xe6, 0xe7, 0xe8, 0xe9, 0xea, 0xf2, 0xf3,
    0xf4, 0xf5, 0xf6, 0xf7, 0xf8, 0xf9, 0xfa, 0xff, 0xda, 0x00, 0x0c, 0x03, 0x01, 0x00,
    0x02, 0x11, 0x03, 0x11, 0x00, 0x3f, 0x00,
];

pub fn stripped_thumb_to_data_url(bytes: &[u8]) -> Option<String> {
    if bytes.len() < 3 {
        return None;
    }
    if bytes[0] == 0x01 {
        let mut jpeg = Vec::with_capacity(STRIPPED_JPEG_HEADER.len() + bytes.len() - 3 + 2);
        jpeg.extend_from_slice(&STRIPPED_JPEG_HEADER);
        jpeg[164] = bytes[1];
        jpeg[166] = bytes[2];
        jpeg.extend_from_slice(&bytes[3..]);
        jpeg.extend_from_slice(&[0xff, 0xd9]);
        return Some(format!("data:image/jpeg;base64,{}", BASE64.encode(&jpeg)));
    }
    if bytes[0] == 0xff && bytes[1] == 0xd8 {
        return Some(format!("data:image/jpeg;base64,{}", BASE64.encode(bytes)));
    }
    if bytes.len() > 12 && &bytes[0..4] == b"RIFF" && &bytes[8..12] == b"WEBP" {
        return Some(format!("data:image/webp;base64,{}", BASE64.encode(bytes)));
    }
    if bytes.len() > 8 && bytes[0..4] == [0x89, 0x50, 0x4e, 0x47] {
        return Some(format!("data:image/png;base64,{}", BASE64.encode(bytes)));
    }
    None
}

pub fn extract_stripped_thumb_dimensions(bytes: &[u8]) -> Option<(u32, u32)> {
    if bytes.len() >= 3 && bytes[0] == 0x01 && bytes[1] > 0 && bytes[2] > 0 {
        return Some((bytes[2] as u32, bytes[1] as u32));
    }
    None
}

pub fn extract_stripped_thumb_from_photo(photo: &tl::enums::Photo) -> Option<String> {
    if let tl::enums::Photo::Photo(p) = photo {
        for size in &p.sizes {
            match size {
                tl::enums::PhotoSize::PhotoStrippedSize(s) => {
                    if let Some(u) = stripped_thumb_to_data_url(&s.bytes) {
                        return Some(u);
                    }
                }
                tl::enums::PhotoSize::PhotoCachedSize(s) => {
                    if let Some(u) = stripped_thumb_to_data_url(&s.bytes) {
                        return Some(u);
                    }
                }
                _ => {}
            }
        }
    }
    None
}

pub fn extract_stripped_thumb_from_document(doc: &tl::enums::Document) -> Option<String> {
    if let tl::enums::Document::Document(d) = doc {
        if let Some(thumbs) = &d.thumbs {
            for t in thumbs {
                match t {
                    tl::enums::PhotoSize::PhotoStrippedSize(s) => {
                        if let Some(u) = stripped_thumb_to_data_url(&s.bytes) {
                            return Some(u);
                        }
                    }
                    tl::enums::PhotoSize::PhotoCachedSize(s) => {
                        if let Some(u) = stripped_thumb_to_data_url(&s.bytes) {
                            return Some(u);
                        }
                    }
                    _ => {}
                }
            }
        }
    }
    None
}

pub fn extract_stripped_thumb_from_user_photo(photo: &tl::enums::UserProfilePhoto) -> Option<String> {
    if let tl::enums::UserProfilePhoto::Photo(p) = photo {
        if let Some(bytes) = &p.stripped_thumb {
            return stripped_thumb_to_data_url(bytes);
        }
    }
    None
}

pub fn extract_stripped_thumb_from_chat_photo(photo: &tl::enums::ChatPhoto) -> Option<String> {
    if let tl::enums::ChatPhoto::Photo(p) = photo {
        if let Some(bytes) = &p.stripped_thumb {
            return stripped_thumb_to_data_url(bytes);
        }
    }
    None
}

pub fn decode_waveform(raw: &[u8]) -> Option<Vec<u32>> {
    let decoded = decode_mtproto_waveform_impl(raw);
    if decoded.is_empty() {
        None
    } else {
        Some(decoded)
    }
}

pub fn encode_waveform(samples: &[f64]) -> Vec<u8> {
    encode_mtproto_waveform_impl(samples)
}

pub fn peer_id_from_tl_peer(peer: &tl::enums::Peer) -> String {
    match peer {
        tl::enums::Peer::User(u) => u.user_id.to_string(),
        tl::enums::Peer::Chat(c) => format!("-{}", c.chat_id),
        tl::enums::Peer::Channel(ch) => format!("-100{}", ch.channel_id),
    }
}

pub fn peer_id_from_input_peer(peer: &tl::enums::InputPeer) -> Option<String> {
    match peer {
        tl::enums::InputPeer::PeerSelf => Some("self".to_string()),
        tl::enums::InputPeer::User(u) => Some(u.user_id.to_string()),
        tl::enums::InputPeer::Chat(c) => Some(format!("-{}", c.chat_id)),
        tl::enums::InputPeer::Channel(ch) => Some(format!("-100{}", ch.channel_id)),
        tl::enums::InputPeer::UserFromMessage(u) => Some(u.user_id.to_string()),
        tl::enums::InputPeer::ChannelFromMessage(ch) => Some(format!("-100{}", ch.channel_id)),
        tl::enums::InputPeer::Empty => None,
    }
}

pub fn parse_peer_id_to_grammers(chat_id: &str, self_user_id: Option<i64>) -> Option<PeerId> {
    let trimmed = chat_id.trim();
    if trimmed.is_empty() {
        return None;
    }
    if trimmed.eq_ignore_ascii_case("me") || trimmed.eq_ignore_ascii_case("self") {
        return Some(
            self_user_id
                .and_then(PeerId::user)
                .unwrap_or_else(PeerId::self_user),
        );
    }
    if let Some(rest) = trimmed.strip_prefix("-100") {
        let bare = rest.parse::<i64>().ok()?;
        return PeerId::channel(bare);
    }
    if let Some(rest) = trimmed.strip_prefix('-') {
        let bare = rest.parse::<i64>().ok()?;
        if bare > 2_000_000_000 {
            return PeerId::channel(bare);
        }
        return PeerId::chat(bare);
    }
    let id_val = trimmed.parse::<i64>().ok()?;
    if id_val > 0 {
        return PeerId::user(id_val);
    }
    PeerId::from_bot_api_dialog_id(id_val)
}

pub fn is_peer_match(a: &str, b: &str) -> bool {
    if a.is_empty() || b.is_empty() {
        return false;
    }
    if a == b {
        return true;
    }
    let a_neg = a.starts_with('-');
    let b_neg = b.starts_with('-');
    if a_neg != b_neg {
        return false;
    }
    let clean_a = a.strip_prefix("-100").or_else(|| a.strip_prefix('-')).unwrap_or(a);
    let clean_b = b.strip_prefix("-100").or_else(|| b.strip_prefix('-')).unwrap_or(b);
    clean_a == clean_b
}

pub fn text_with_entities_str(t: &tl::enums::TextWithEntities) -> &str {
    match t {
        tl::enums::TextWithEntities::Entities(inner) => inner.text.as_str(),
    }
}

pub fn format_user_name(user: &tl::types::User) -> String {
    let first = user.first_name.as_deref().unwrap_or("").trim();
    let last = user.last_name.as_deref().unwrap_or("").trim();
    match (first.is_empty(), last.is_empty()) {
        (false, false) => format!("{first} {last}"),
        (false, true) => first.to_string(),
        (true, false) => last.to_string(),
        (true, true) => {
            if let Some(u) = user.username.as_deref().filter(|s| !s.is_empty()) {
                format!("@{u}")
            } else if let Some(p) = user.phone.as_deref().filter(|s| !s.is_empty()) {
                p.to_string()
            } else {
                format!("User {}", user.id)
            }
        }
    }
}

pub fn map_user_status(status: Option<&tl::enums::UserStatus>, is_bot: bool) -> UserStatusInfo {
    if is_bot {
        return UserStatusInfo {
            status: "bot".to_string(),
            ..Default::default()
        };
    }
    match status {
        Some(tl::enums::UserStatus::Online(o)) => UserStatusInfo {
            status: "online".to_string(),
            next_offline: Some((o.expires as i64) * 1000),
            ..Default::default()
        },
        Some(tl::enums::UserStatus::Offline(o)) => UserStatusInfo {
            status: "offline".to_string(),
            last_online: Some((o.was_online as i64) * 1000),
            ..Default::default()
        },
        Some(tl::enums::UserStatus::Recently(r)) => UserStatusInfo {
            status: "recently".to_string(),
            by_me: Some(r.by_me),
            ..Default::default()
        },
        Some(tl::enums::UserStatus::LastWeek(w)) => UserStatusInfo {
            status: "within_week".to_string(),
            by_me: Some(w.by_me),
            ..Default::default()
        },
        Some(tl::enums::UserStatus::LastMonth(m)) => UserStatusInfo {
            status: "within_month".to_string(),
            by_me: Some(m.by_me),
            ..Default::default()
        },
        _ => UserStatusInfo {
            status: "long_time_ago".to_string(),
            ..Default::default()
        },
    }
}

pub fn extract_emoji_status_id(status: Option<&tl::enums::EmojiStatus>) -> Option<String> {
    match status? {
        tl::enums::EmojiStatus::Empty => None,
        tl::enums::EmojiStatus::Status(s) => Some(s.document_id.to_string()),
        tl::enums::EmojiStatus::Collectible(c) => Some(c.document_id.to_string()),
        tl::enums::EmojiStatus::InputEmojiStatusCollectible(c) => Some(c.collectible_id.to_string()),
    }
}

pub fn map_tl_entities(raw_entities: &[tl::enums::MessageEntity]) -> Option<Vec<MessageEntityItem>> {
    if raw_entities.is_empty() {
        return None;
    }
    let mut out = Vec::with_capacity(raw_entities.len());
    for ent in raw_entities {
        let item = match ent {
            tl::enums::MessageEntity::Bold(e) => MessageEntityItem {
                entity_type: "bold".to_string(),
                offset: e.offset,
                length: e.length,
                ..Default::default()
            },
            tl::enums::MessageEntity::Italic(e) => MessageEntityItem {
                entity_type: "italic".to_string(),
                offset: e.offset,
                length: e.length,
                ..Default::default()
            },
            tl::enums::MessageEntity::Code(e) => MessageEntityItem {
                entity_type: "code".to_string(),
                offset: e.offset,
                length: e.length,
                ..Default::default()
            },
            tl::enums::MessageEntity::Pre(e) => MessageEntityItem {
                entity_type: "pre".to_string(),
                offset: e.offset,
                length: e.length,
                language: Some(e.language.clone()).filter(|s| !s.is_empty()),
                ..Default::default()
            },
            tl::enums::MessageEntity::TextUrl(e) => MessageEntityItem {
                entity_type: "text_url".to_string(),
                offset: e.offset,
                length: e.length,
                url: Some(e.url.clone()),
                ..Default::default()
            },
            tl::enums::MessageEntity::Url(e) => MessageEntityItem {
                entity_type: "url".to_string(),
                offset: e.offset,
                length: e.length,
                ..Default::default()
            },
            tl::enums::MessageEntity::Mention(e) => MessageEntityItem {
                entity_type: "mention".to_string(),
                offset: e.offset,
                length: e.length,
                ..Default::default()
            },
            tl::enums::MessageEntity::MentionName(e) => MessageEntityItem {
                entity_type: "mention".to_string(),
                offset: e.offset,
                length: e.length,
                user_id: Some(e.user_id.to_string()),
                ..Default::default()
            },
            tl::enums::MessageEntity::InputMessageEntityMentionName(e) => {
                let uid = match &e.user_id {
                    tl::enums::InputUser::User(u) => Some(u.user_id.to_string()),
                    _ => None,
                };
                MessageEntityItem {
                    entity_type: "mention".to_string(),
                    offset: e.offset,
                    length: e.length,
                    user_id: uid,
                    ..Default::default()
                }
            }
            tl::enums::MessageEntity::CustomEmoji(e) => MessageEntityItem {
                entity_type: "custom_emoji".to_string(),
                offset: e.offset,
                length: e.length,
                document_id: Some(e.document_id.to_string()),
                ..Default::default()
            },
            tl::enums::MessageEntity::Strike(e) => MessageEntityItem {
                entity_type: "strike".to_string(),
                offset: e.offset,
                length: e.length,
                ..Default::default()
            },
            tl::enums::MessageEntity::Spoiler(e) => MessageEntityItem {
                entity_type: "spoiler".to_string(),
                offset: e.offset,
                length: e.length,
                ..Default::default()
            },
            tl::enums::MessageEntity::Underline(e) => MessageEntityItem {
                entity_type: "underline".to_string(),
                offset: e.offset,
                length: e.length,
                ..Default::default()
            },
            tl::enums::MessageEntity::Blockquote(e) => MessageEntityItem {
                entity_type: if e.collapsed {
                    "expandable_blockquote".to_string()
                } else {
                    "blockquote".to_string()
                },
                offset: e.offset,
                length: e.length,
                ..Default::default()
            },
            tl::enums::MessageEntity::FormattedDate(e) => MessageEntityItem {
                entity_type: "formatteddate".to_string(),
                offset: e.offset,
                length: e.length,
                unix_time: Some(e.date as i64),
                ..Default::default()
            },
            tl::enums::MessageEntity::Hashtag(e) => MessageEntityItem {
                entity_type: "hashtag".to_string(),
                offset: e.offset,
                length: e.length,
                ..Default::default()
            },
            tl::enums::MessageEntity::BotCommand(e) => MessageEntityItem {
                entity_type: "botcommand".to_string(),
                offset: e.offset,
                length: e.length,
                ..Default::default()
            },
            tl::enums::MessageEntity::Email(e) => MessageEntityItem {
                entity_type: "email".to_string(),
                offset: e.offset,
                length: e.length,
                ..Default::default()
            },
            tl::enums::MessageEntity::Phone(e) => MessageEntityItem {
                entity_type: "phone".to_string(),
                offset: e.offset,
                length: e.length,
                ..Default::default()
            },
            tl::enums::MessageEntity::Cashtag(e) => MessageEntityItem {
                entity_type: "cashtag".to_string(),
                offset: e.offset,
                length: e.length,
                ..Default::default()
            },
            tl::enums::MessageEntity::BankCard(e) => MessageEntityItem {
                entity_type: "bankcard".to_string(),
                offset: e.offset,
                length: e.length,
                ..Default::default()
            },
            tl::enums::MessageEntity::Unknown(e) => MessageEntityItem {
                entity_type: "unknown".to_string(),
                offset: e.offset,
                length: e.length,
                ..Default::default()
            },
            tl::enums::MessageEntity::DiffInsert(e) => MessageEntityItem {
                entity_type: "diffinsert".to_string(),
                offset: e.offset,
                length: e.length,
                ..Default::default()
            },
            tl::enums::MessageEntity::DiffReplace(e) => MessageEntityItem {
                entity_type: "diffreplace".to_string(),
                offset: e.offset,
                length: e.length,
                ..Default::default()
            },
            tl::enums::MessageEntity::DiffDelete(e) => MessageEntityItem {
                entity_type: "diffdelete".to_string(),
                offset: e.offset,
                length: e.length,
                ..Default::default()
            },
            tl::enums::MessageEntity::TonAddress(e) => MessageEntityItem {
                entity_type: "tonaddress".to_string(),
                offset: e.offset,
                length: e.length,
                ..Default::default()
            },
        };
        out.push(item);
    }
    Some(out)
}

pub fn to_tl_entities(entities: &[MessageEntityItem]) -> Vec<tl::enums::MessageEntity> {
    let mut out = Vec::new();
    for ent in entities {
        if ent.length <= 0 {
            continue;
        }
        let offset = ent.offset;
        let length = ent.length;
        match ent.entity_type.as_str() {
            "custom_emoji" => {
                if let Some(doc_id) = ent.document_id.as_deref().and_then(|s| s.parse::<i64>().ok()) {
                    out.push(
                        tl::types::MessageEntityCustomEmoji {
                            offset,
                            length,
                            document_id: doc_id,
                        }
                        .into(),
                    );
                }
            }
            "bold" => out.push(tl::types::MessageEntityBold { offset, length }.into()),
            "italic" => out.push(tl::types::MessageEntityItalic { offset, length }.into()),
            "underline" => out.push(tl::types::MessageEntityUnderline { offset, length }.into()),
            "strike" => out.push(tl::types::MessageEntityStrike { offset, length }.into()),
            "spoiler" => out.push(tl::types::MessageEntitySpoiler { offset, length }.into()),
            "code" => out.push(tl::types::MessageEntityCode { offset, length }.into()),
            "pre" => out.push(
                tl::types::MessageEntityPre {
                    offset,
                    length,
                    language: ent.language.clone().unwrap_or_default(),
                }
                .into(),
            ),
            "blockquote" => out.push(
                tl::types::MessageEntityBlockquote {
                    offset,
                    length,
                    collapsed: false,
                }
                .into(),
            ),
            "expandable_blockquote" => out.push(
                tl::types::MessageEntityBlockquote {
                    offset,
                    length,
                    collapsed: true,
                }
                .into(),
            ),
            "text_url" => {
                if let Some(url) = &ent.url {
                    out.push(
                        tl::types::MessageEntityTextUrl {
                            offset,
                            length,
                            url: url.clone(),
                        }
                        .into(),
                    );
                }
            }
            "url" => out.push(tl::types::MessageEntityUrl { offset, length }.into()),
            "mention" => {
                if let Some(uid) = ent.user_id.as_deref().and_then(|s| s.parse::<i64>().ok()) {
                    out.push(
                        tl::types::MessageEntityMentionName {
                            offset,
                            length,
                            user_id: uid,
                        }
                        .into(),
                    );
                } else {
                    out.push(tl::types::MessageEntityMention { offset, length }.into());
                }
            }
            _ => {}
        }
    }
    out
}

pub fn map_poll_from_media(media: &tl::types::MessageMediaPoll, message_id: i32) -> PollItem {
    let tl::enums::Poll::Poll(raw_poll) = &media.poll;
    let tl::enums::PollResults::Results(raw_results) = &media.results;

    let mut results_by_opt: HashMap<String, (i32, bool, bool)> = HashMap::new();
    if let Some(results) = &raw_results.results {
        for r in results {
            let tl::enums::PollAnswerVoters::Voters(v) = r;
            let key = hex::encode(&v.option);
            results_by_opt.insert(key, (v.voters.unwrap_or(0), v.chosen, v.correct));
        }
    }

    let answers = raw_poll
        .answers
        .iter()
        .map(|ans| match ans {
            tl::enums::PollAnswer::Answer(a) => {
                let key = hex::encode(&a.option);
                let (voters, chosen, correct) = results_by_opt
                    .get(&key)
                    .copied()
                    .unwrap_or((0, false, false));
                PollOptionItem {
                    text: text_with_entities_str(&a.text).to_string(),
                    option: key,
                    voters: Some(voters),
                    chosen: Some(chosen),
                    correct: Some(correct),
                }
            }
            tl::enums::PollAnswer::InputPollAnswer(a) => PollOptionItem {
                text: text_with_entities_str(&a.text).to_string(),
                option: String::new(),
                voters: Some(0),
                chosen: Some(false),
                correct: Some(false),
            },
        })
        .collect();

    PollItem {
        id: if raw_poll.id != 0 {
            raw_poll.id.to_string()
        } else {
            message_id.to_string()
        },
        question: text_with_entities_str(&raw_poll.question).to_string(),
        answers,
        closed: raw_poll.closed,
        public_voters: raw_poll.public_voters,
        multiple_choice: raw_poll.multiple_choice,
        quiz: raw_poll.quiz,
        total_voters: Some(raw_results.total_voters.unwrap_or(0)),
        solution: raw_results.solution.clone(),
    }
}

pub fn map_reactions(reactions: &tl::enums::MessageReactions) -> Option<Vec<MessageReactionItem>> {
    let tl::enums::MessageReactions::Reactions(r) = reactions;
    if r.results.is_empty() {
        return None;
    }
    let mut out = Vec::new();
    for rc in &r.results {
        let tl::enums::ReactionCount::Count(c) = rc;
        let chosen = c.chosen_order.is_some();
        match &c.reaction {
            tl::enums::Reaction::Emoji(e) => out.push(MessageReactionItem {
                emoji: e.emoticon.clone(),
                count: c.count,
                chosen: Some(chosen),
                is_paid: None,
            }),
            tl::enums::Reaction::CustomEmoji(ce) => out.push(MessageReactionItem {
                emoji: format!("custom:{}", ce.document_id),
                count: c.count,
                chosen: Some(chosen),
                is_paid: None,
            }),
            tl::enums::Reaction::Paid => out.push(MessageReactionItem {
                emoji: "⭐️".to_string(),
                count: c.count,
                chosen: Some(chosen),
                is_paid: Some(true),
            }),
            tl::enums::Reaction::Empty => {}
        }
    }
    if out.is_empty() {
        None
    } else {
        Some(out)
    }
}

pub fn map_tl_draft(draft: &tl::enums::DraftMessage) -> Option<DraftItem> {
    match draft {
        tl::enums::DraftMessage::Empty(_) => None,
        tl::enums::DraftMessage::Message(d) => {
            if d.message.is_empty() {
                return None;
            }
            let reply_to_msg_id = d.reply_to.as_ref().and_then(|rt| match rt {
                tl::enums::InputReplyTo::Message(m) => Some(m.reply_to_msg_id),
                _ => None,
            });
            let entities = d.entities.as_deref().and_then(map_tl_entities);
            Some(DraftItem {
                text: d.message.clone(),
                date: Some((d.date as i64) * 1000),
                reply_to_msg_id,
                entities,
            })
        }
    }
}

pub fn map_tl_dialog_filter(filter: &tl::enums::DialogFilter) -> Option<CloudFolderItem> {
    match filter {
        tl::enums::DialogFilter::Default => None,
        tl::enums::DialogFilter::Filter(f) => {
            let extract = |peers: &[tl::enums::InputPeer]| -> Vec<String> {
                peers.iter().filter_map(peer_id_from_input_peer).collect()
            };
            Some(CloudFolderItem {
                id: f.id,
                title: {
                    let t = text_with_entities_str(&f.title);
                    if t.is_empty() {
                        "Folder".to_string()
                    } else {
                        t.to_string()
                    }
                },
                emoticon: f.emoticon.clone(),
                unread_count: None,
                include_peer_ids: extract(&f.include_peers),
                exclude_peer_ids: extract(&f.exclude_peers),
                pinned_peer_ids: extract(&f.pinned_peers),
                contacts: Some(f.contacts),
                non_contacts: Some(f.non_contacts),
                groups: Some(f.groups),
                broadcasts: Some(f.broadcasts),
                bots: Some(f.bots),
                exclude_muted: Some(f.exclude_muted),
                exclude_read: Some(f.exclude_read),
                exclude_archived: Some(f.exclude_archived),
                color: f.color,
            })
        }
        tl::enums::DialogFilter::Chatlist(f) => {
            let extract = |peers: &[tl::enums::InputPeer]| -> Vec<String> {
                peers.iter().filter_map(peer_id_from_input_peer).collect()
            };
            Some(CloudFolderItem {
                id: f.id,
                title: {
                    let t = text_with_entities_str(&f.title);
                    if t.is_empty() {
                        "Folder".to_string()
                    } else {
                        t.to_string()
                    }
                },
                emoticon: f.emoticon.clone(),
                unread_count: None,
                include_peer_ids: extract(&f.include_peers),
                exclude_peer_ids: Vec::new(),
                pinned_peer_ids: extract(&f.pinned_peers),
                contacts: Some(false),
                non_contacts: Some(false),
                groups: Some(false),
                broadcasts: Some(false),
                bots: Some(false),
                exclude_muted: Some(false),
                exclude_read: Some(false),
                exclude_archived: Some(false),
                color: None,
            })
        }
    }
}

pub struct TlPeerLookup {
    pub users: HashMap<i64, tl::types::User>,
    pub chats: HashMap<i64, tl::enums::Chat>,
}

impl TlPeerLookup {
    pub fn from_vecs(users: Vec<tl::enums::User>, chats: Vec<tl::enums::Chat>) -> Self {
        let mut user_map = HashMap::with_capacity(users.len());
        for u in users {
            if let tl::enums::User::User(user) = u {
                user_map.insert(user.id, user);
            }
        }
        let mut chat_map = HashMap::with_capacity(chats.len());
        for c in chats {
            chat_map.insert(c.id(), c);
        }
        Self {
            users: user_map,
            chats: chat_map,
        }
    }

    pub fn collect_peer_infos(&self) -> Vec<PeerInfo> {
        let mut out = Vec::with_capacity(self.users.len() + self.chats.len());
        for u in self.users.values() {
            if !u.min {
                out.push(PeerInfo::User {
                    id: u.id,
                    auth: u.access_hash.map(PeerAuth::from_hash),
                    bot: Some(u.bot),
                    is_self: Some(u.is_self),
                });
            }
        }
        for c in self.chats.values() {
            match c {
                tl::enums::Chat::Chat(ch) => out.push(PeerInfo::Chat { id: ch.id }),
                tl::enums::Chat::Forbidden(ch) => out.push(PeerInfo::Chat { id: ch.id }),
                tl::enums::Chat::Channel(ch) if !ch.min => {
                    let kind = if ch.gigagroup {
                        Some(ChannelKind::Gigagroup)
                    } else if ch.megagroup {
                        Some(ChannelKind::Megagroup)
                    } else if ch.broadcast {
                        Some(ChannelKind::Broadcast)
                    } else {
                        None
                    };
                    out.push(PeerInfo::Channel {
                        id: ch.id,
                        auth: ch.access_hash.map(PeerAuth::from_hash),
                        kind,
                    });
                }
                tl::enums::Chat::ChannelForbidden(ch) => out.push(PeerInfo::Channel {
                    id: ch.id,
                    auth: Some(PeerAuth::from_hash(ch.access_hash)),
                    kind: if ch.broadcast {
                        Some(ChannelKind::Broadcast)
                    } else if ch.megagroup {
                        Some(ChannelKind::Megagroup)
                    } else {
                        None
                    },
                }),
                _ => {}
            }
        }
        out
    }

    pub fn resolve_peer_name(&self, peer: &tl::enums::Peer) -> Option<String> {
        match peer {
            tl::enums::Peer::User(u) => self.users.get(&u.user_id).map(format_user_name),
            tl::enums::Peer::Chat(c) => self.chats.get(&c.chat_id).and_then(chat_title),
            tl::enums::Peer::Channel(ch) => self.chats.get(&ch.channel_id).and_then(chat_title),
        }
    }

    pub fn resolve_user_name(&self, user_id: i64) -> String {
        self.users
            .get(&user_id)
            .map(format_user_name)
            .unwrap_or_else(|| "User".to_string())
    }
}

pub fn chat_title(chat: &tl::enums::Chat) -> Option<String> {
    match chat {
        tl::enums::Chat::Chat(c) => Some(c.title.clone()),
        tl::enums::Chat::Forbidden(c) => Some(c.title.clone()),
        tl::enums::Chat::Channel(c) => Some(c.title.clone()),
        tl::enums::Chat::ChannelForbidden(c) => Some(c.title.clone()),
        tl::enums::Chat::Community(c) => Some(c.title.clone()),
        tl::enums::Chat::CommunityForbidden(c) => Some(c.title.clone()),
        tl::enums::Chat::Empty(_) => None,
    }
}

pub fn map_message_action(
    action: &tl::enums::MessageAction,
    from_id: Option<&tl::enums::Peer>,
    lookup: &TlPeerLookup,
    fallback_actor_name: Option<&str>,
) -> (String, String, ServiceActionData) {
    let actor_user_id = from_id.and_then(|p| match p {
        tl::enums::Peer::User(u) => Some(u.user_id),
        _ => None,
    });
    let actor_id_str = actor_user_id.map(|id| id.to_string());
    let actor_name = fallback_actor_name
        .filter(|s| !s.is_empty())
        .map(str::to_string)
        .unwrap_or_else(|| {
            actor_user_id
                .map(|id| lookup.resolve_user_name(id))
                .unwrap_or_else(|| "User".to_string())
        });

    match action {
        tl::enums::MessageAction::ChatDeleteUser(a) => {
            let target_id_str = a.user_id.to_string();
            let is_self_left = actor_id_str.as_deref() == Some(target_id_str.as_str());
            if is_self_left {
                let name = fallback_actor_name
                    .filter(|s| !s.is_empty())
                    .map(str::to_string)
                    .unwrap_or_else(|| lookup.resolve_user_name(a.user_id));
                (
                    format!("{name} left the group"),
                    "user_left".to_string(),
                    ServiceActionData {
                        actor_name: Some(name.clone()),
                        actor_id: Some(target_id_str.clone()),
                        target_name: Some(name),
                        target_id: Some(target_id_str),
                        ..Default::default()
                    },
                )
            } else {
                let target_name = lookup.resolve_user_name(a.user_id);
                (
                    format!("{actor_name} removed {target_name}"),
                    "user_removed".to_string(),
                    ServiceActionData {
                        actor_name: Some(actor_name),
                        actor_id: actor_id_str,
                        target_name: Some(target_name),
                        target_id: Some(target_id_str),
                        ..Default::default()
                    },
                )
            }
        }
        tl::enums::MessageAction::ChatAddUser(a) => {
            if a.users.len() == 1 && Some(a.users[0]) == actor_user_id {
                return (
                    format!("{actor_name} joined the group"),
                    "user_joined".to_string(),
                    ServiceActionData {
                        actor_name: Some(actor_name.clone()),
                        target_name: Some(actor_name),
                        target_id: actor_id_str,
                        ..Default::default()
                    },
                );
            }
            let names: Vec<String> = a
                .users
                .iter()
                .map(|&uid| lookup.resolve_user_name(uid))
                .filter(|n| n != "User")
                .collect();
            let target_names = if names.is_empty() {
                "member".to_string()
            } else {
                names.join(", ")
            };
            (
                format!("{actor_name} added {target_names}"),
                "users_added".to_string(),
                ServiceActionData {
                    actor_name: Some(actor_name),
                    actor_id: actor_id_str,
                    target_name: Some(target_names),
                    ..Default::default()
                },
            )
        }
        tl::enums::MessageAction::ChatJoinedByLink(_) => (
            format!("{actor_name} joined the group via invite link"),
            "user_joined_link".to_string(),
            ServiceActionData {
                actor_name: Some(actor_name),
                actor_id: actor_id_str,
                ..Default::default()
            },
        ),
        tl::enums::MessageAction::ChatJoinedByRequest => (
            format!("{actor_name} joined the group via request"),
            "user_joined_request".to_string(),
            ServiceActionData {
                actor_name: Some(actor_name),
                actor_id: actor_id_str,
                ..Default::default()
            },
        ),
        tl::enums::MessageAction::ChatCreate(a) => (
            format!("{actor_name} created the group \"{}\"", a.title),
            "chat_created".to_string(),
            ServiceActionData {
                actor_name: Some(actor_name),
                actor_id: actor_id_str,
                title: Some(a.title.clone()),
                ..Default::default()
            },
        ),
        tl::enums::MessageAction::ChannelCreate(a) => (
            format!("{actor_name} created the channel \"{}\"", a.title),
            "channel_created".to_string(),
            ServiceActionData {
                actor_name: Some(actor_name),
                actor_id: actor_id_str,
                title: Some(a.title.clone()),
                ..Default::default()
            },
        ),
        tl::enums::MessageAction::ChatEditTitle(a) => (
            format!("{actor_name} changed group name to \"{}\"", a.title),
            "title_changed".to_string(),
            ServiceActionData {
                actor_name: Some(actor_name),
                actor_id: actor_id_str,
                title: Some(a.title.clone()),
                ..Default::default()
            },
        ),
        tl::enums::MessageAction::ChatEditPhoto(_) => (
            format!("{actor_name} updated group photo"),
            "photo_changed".to_string(),
            ServiceActionData {
                actor_name: Some(actor_name),
                actor_id: actor_id_str,
                ..Default::default()
            },
        ),
        tl::enums::MessageAction::ChatDeletePhoto => (
            format!("{actor_name} removed group photo"),
            "photo_deleted".to_string(),
            ServiceActionData {
                actor_name: Some(actor_name),
                actor_id: actor_id_str,
                ..Default::default()
            },
        ),
        tl::enums::MessageAction::PinMessage => (
            format!("{actor_name} pinned a message"),
            "message_pinned".to_string(),
            ServiceActionData {
                actor_name: Some(actor_name),
                actor_id: actor_id_str,
                ..Default::default()
            },
        ),
        tl::enums::MessageAction::HistoryClear => (
            "Chat history was cleared".to_string(),
            "history_cleared".to_string(),
            ServiceActionData::default(),
        ),
        tl::enums::MessageAction::ContactSignUp => (
            format!("{actor_name} joined Telegram!"),
            "contact_joined".to_string(),
            ServiceActionData {
                actor_name: Some(actor_name),
                actor_id: actor_id_str,
                ..Default::default()
            },
        ),
        tl::enums::MessageAction::SetMessagesTtl(a) => (
            format!("{actor_name} set auto-delete timer"),
            "ttl_changed".to_string(),
            ServiceActionData {
                actor_name: Some(actor_name),
                actor_id: actor_id_str,
                period: Some(a.period),
                ..Default::default()
            },
        ),
        tl::enums::MessageAction::GroupCall(a) => {
            let is_ended = a.duration.is_some();
            let text = match a.duration {
                Some(d) => format!("Voice chat ended ({d}s)"),
                None => format!("{actor_name} started a voice chat"),
            };
            (
                text,
                if is_ended {
                    "group_call_ended".to_string()
                } else {
                    "group_call_started".to_string()
                },
                ServiceActionData {
                    actor_name: Some(actor_name),
                    actor_id: actor_id_str,
                    duration: a.duration,
                    ..Default::default()
                },
            )
        }
        tl::enums::MessageAction::TopicCreate(a) => (
            format!("{actor_name} created topic \"{}\"", a.title),
            "topic_created".to_string(),
            ServiceActionData {
                actor_name: Some(actor_name),
                actor_id: actor_id_str,
                title: Some(a.title.clone()),
                ..Default::default()
            },
        ),
        tl::enums::MessageAction::TopicEdit(a) => {
            let title = a.title.clone().unwrap_or_default();
            (
                format!("{actor_name} edited topic \"{title}\""),
                "topic_edited".to_string(),
                ServiceActionData {
                    actor_name: Some(actor_name),
                    actor_id: actor_id_str,
                    title: Some(title),
                    ..Default::default()
                },
            )
        }
        tl::enums::MessageAction::CustomAction(a) => (
            a.message.clone(),
            "custom".to_string(),
            ServiceActionData {
                actor_name: Some(actor_name),
                title: Some(a.message.clone()),
                ..Default::default()
            },
        ),
        _ => (
            format!("{actor_name} performed an action"),
            "unknown".to_string(),
            ServiceActionData {
                actor_name: Some(actor_name),
                actor_id: actor_id_str,
                ..Default::default()
            },
        ),
    }
}

#[derive(Default)]
struct ParsedMediaFields {
    media_type: Option<String>,
    media_meta: Option<HashMap<String, Value>>,
    media_file_name: Option<String>,
    media_file_size: Option<u64>,
    media_duration: Option<f64>,
    media_width: Option<u32>,
    media_height: Option<u32>,
    media_title: Option<String>,
    media_performer: Option<String>,
    media_mime_type: Option<String>,
    media_url: Option<String>,
    stripped_thumb: Option<String>,
    is_voice: Option<bool>,
    is_round_video: Option<bool>,
    is_sticker: Option<bool>,
    voice_waveform: Option<Vec<u32>>,
    poll: Option<PollItem>,
    paid_media_stars: Option<i64>,
    paid_media_count: Option<i32>,
    web_page: Option<Value>,
    widget: Option<MessageWidgetPayload>,
}

const MAX_WIDGET_HTML_BYTES: usize = 512 * 1024;

pub fn decode_widget_payload_html(payload: &[u8]) -> String {
    if payload.is_empty() {
        return String::new();
    }
    // Telegram widget payloads may arrive raw UTF-8 or gzip-compressed
    if payload.len() >= 2 && payload[0] == 0x1f && payload[1] == 0x8b {
        let mut decoder = GzDecoder::new(payload).take((MAX_WIDGET_HTML_BYTES + 1) as u64);
        let mut decompressed = Vec::new();
        if decoder.read_to_end(&mut decompressed).is_ok() {
            if decompressed.len() > MAX_WIDGET_HTML_BYTES {
                decompressed.truncate(MAX_WIDGET_HTML_BYTES);
            }
            return String::from_utf8_lossy(&decompressed).into_owned();
        }
    }
    let slice = if payload.len() > MAX_WIDGET_HTML_BYTES {
        &payload[..MAX_WIDGET_HTML_BYTES]
    } else {
        payload
    };
    String::from_utf8_lossy(slice).into_owned()
}

pub fn map_tl_message_widget(w: &tl::types::MessageMediaWidget) -> MessageWidgetPayload {
    let widget_id = w.widget_id.map(|id| id.to_string());
    MessageWidgetPayload {
        id: widget_id.clone(),
        widget_id,
        html: decode_widget_payload_html(&w.payload),
        public_data: w.public_data.clone(),
        public_data_hash: w.public_data_hash.map(|h| h.to_string()),
        chat_data: w.chat_data.clone(),
        width: Some(w.width),
        height: Some(w.height),
        can_query: Some(w.can_query),
        background_query: Some(w.background_query),
        is_copy: Some(w.is_copy),
    }
}

pub fn map_tl_bot_profile_widget(w: &tl::types::BotProfileWidget) -> MessageWidgetPayload {
    MessageWidgetPayload {
        id: None,
        widget_id: None,
        html: decode_widget_payload_html(&w.payload),
        public_data: w.public_data.clone(),
        public_data_hash: w.public_data_hash.map(|h| h.to_string()),
        chat_data: w.chat_data.clone(),
        width: None,
        height: None,
        can_query: Some(w.can_query),
        background_query: Some(w.background_query),
        is_copy: None,
    }
}

pub fn map_user_bot_forum_sidebar(user: &tl::types::User) -> bool {
    user.bot && user.bot_forum_sidebar
}

pub fn map_bot_full_info(
    user_opt: Option<&tl::types::User>,
    full_opt: Option<&tl::types::UserFull>,
    bot_info_opt: Option<&tl::types::bots::BotInfo>,
) -> BotFullInfo {
    let has_topic_sidebar = user_opt.is_some_and(map_user_bot_forum_sidebar);
    let user_id = user_opt
        .map(|u| u.id.to_string())
        .or_else(|| full_opt.map(|f| f.id.to_string()));
    let name = bot_info_opt
        .map(|bi| bi.name.clone())
        .filter(|s| !s.is_empty())
        .or_else(|| user_opt.map(format_user_name))
        .unwrap_or_default();
    let about = bot_info_opt
        .map(|bi| bi.about.clone())
        .filter(|s| !s.is_empty())
        .or_else(|| full_opt.and_then(|f| f.about.clone()))
        .unwrap_or_default();
    let description = bot_info_opt
        .map(|bi| bi.description.clone())
        .filter(|s| !s.is_empty())
        .or_else(|| {
            full_opt.and_then(|f| {
                f.bot_info.as_ref().and_then(|bi| {
                    let tl::enums::BotInfo::Info(info) = bi;
                    info.description.clone()
                })
            })
        })
        .unwrap_or_default();

    let commands = full_opt.and_then(|f| {
        f.bot_info.as_ref().and_then(|bi| {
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
        })
    });

    let menu_button = full_opt.and_then(|f| {
        f.bot_info.as_ref().and_then(|bi| {
            let tl::enums::BotInfo::Info(info) = bi;
            info.menu_button.as_ref().map(|mb| match mb {
                tl::enums::BotMenuButton::Commands => {
                    json!({ "type": "commands", "text": "Commands" })
                }
                tl::enums::BotMenuButton::Button(b) => json!({
                    "type": "web_app",
                    "text": b.text,
                    "url": b.url,
                }),
                tl::enums::BotMenuButton::Default => json!({ "type": "default" }),
            })
        })
    });

    let profile_widget = full_opt.and_then(|f| {
        f.bot_profile_widget.as_ref().map(|pw| {
            let tl::enums::BotProfileWidget::Widget(w) = pw;
            map_tl_bot_profile_widget(w)
        })
    });

    BotFullInfo {
        user_id,
        name,
        about,
        description,
        has_topic_sidebar,
        bot_forum_sidebar: has_topic_sidebar,
        bot_forum_view: user_opt.map(|u| u.bot_forum_view),
        bot_forum_can_manage_topics: user_opt.map(|u| u.bot_forum_can_manage_topics),
        can_manage_bots: user_opt.map(|u| u.bot_can_manage_bots),
        bot_guestchat: user_opt.map(|u| u.bot_guestchat),
        bot_guard: user_opt.map(|u| u.bot_guard),
        commands,
        menu_button,
        profile_widget,
    }
}

fn extract_media_fields(media: Option<&tl::enums::MessageMedia>, msg_id: i32) -> ParsedMediaFields {
    let mut out = ParsedMediaFields::default();
    let Some(m) = media else {
        return out;
    };

    match m {
        tl::enums::MessageMedia::Photo(p) => {
            out.media_type = Some("photo".to_string());
            if let Some(photo) = &p.photo {
                out.stripped_thumb = extract_stripped_thumb_from_photo(photo);
                if let tl::enums::Photo::Photo(ph) = photo {
                    let mut max_area = 0i64;
                    for s in &ph.sizes {
                        match s {
                            tl::enums::PhotoSize::Size(sz) if sz.w > 0 && sz.h > 0 => {
                                let area = (sz.w as i64) * (sz.h as i64);
                                if area > max_area {
                                    max_area = area;
                                    out.media_width = Some(sz.w as u32);
                                    out.media_height = Some(sz.h as u32);
                                }
                            }
                            tl::enums::PhotoSize::Progressive(sz) if sz.w > 0 && sz.h > 0 => {
                                let area = (sz.w as i64) * (sz.h as i64);
                                if area > max_area {
                                    max_area = area;
                                    out.media_width = Some(sz.w as u32);
                                    out.media_height = Some(sz.h as u32);
                                }
                            }
                            tl::enums::PhotoSize::PhotoStrippedSize(sz) if out.media_width.is_none() => {
                                if let Some((w, h)) = extract_stripped_thumb_dimensions(&sz.bytes) {
                                    out.media_width = Some(w);
                                    out.media_height = Some(h);
                                }
                            }
                            _ => {}
                        }
                    }
                }
            }
        }
        tl::enums::MessageMedia::Document(d) => {
            if let Some(doc_enum) = &d.document {
                if let tl::enums::Document::Document(doc) = doc_enum {
                    out.media_type = Some("document".to_string());
                    out.media_file_size = Some(doc.size.max(0) as u64);
                    out.media_mime_type = Some(doc.mime_type.clone());
                    out.stripped_thumb = extract_stripped_thumb_from_document(doc_enum);

                    for attr in &doc.attributes {
                        match attr {
                            tl::enums::DocumentAttribute::Filename(f) => {
                                out.media_file_name = Some(f.file_name.clone());
                            }
                            tl::enums::DocumentAttribute::ImageSize(sz) if sz.w > 0 && sz.h > 0 => {
                                out.media_width = Some(sz.w as u32);
                                out.media_height = Some(sz.h as u32);
                            }
                            tl::enums::DocumentAttribute::Video(v) => {
                                out.media_duration = Some(v.duration);
                                if v.w > 0 && v.h > 0 {
                                    out.media_width = Some(v.w as u32);
                                    out.media_height = Some(v.h as u32);
                                }
                                if v.round_message {
                                    out.is_round_video = Some(true);
                                }
                                out.media_type = Some("video".to_string());
                            }
                            tl::enums::DocumentAttribute::Audio(a) => {
                                out.media_duration = Some(a.duration as f64);
                                if let Some(wf) = &a.waveform {
                                    out.voice_waveform = decode_waveform(wf);
                                }
                                if a.voice {
                                    out.is_voice = Some(true);
                                    out.media_type = Some("voice".to_string());
                                } else {
                                    out.media_type = Some("audio".to_string());
                                    out.media_title = a.title.clone();
                                    out.media_performer = a.performer.clone();
                                }
                            }
                            tl::enums::DocumentAttribute::Sticker(st) => {
                                out.is_sticker = Some(true);
                                out.media_type = Some("sticker".to_string());
                                if !st.alt.is_empty() {
                                    out.media_title = Some(st.alt.clone());
                                }
                            }
                            _ => {}
                        }
                    }

                    if out.media_type.as_deref() == Some("document") {
                        let mime = doc.mime_type.as_str();
                        if mime.starts_with("image/gif") {
                            out.media_type = Some("gif".to_string());
                        } else if mime.starts_with("image/") {
                            out.media_type = Some("photo".to_string());
                        }
                    }
                }
            }
        }
        tl::enums::MessageMedia::WebPage(wp) => {
            out.media_type = Some("webpage".to_string());
            if let tl::enums::WebPage::Page(page) = &wp.webpage {
                out.media_title = page.title.clone().or_else(|| page.site_name.clone());
                out.media_url = Some(page.url.clone());
            }
            out.web_page = map_web_page_preview(&wp.webpage);
        }
        tl::enums::MessageMedia::Poll(poll) => {
            out.media_type = Some("poll".to_string());
            out.poll = Some(map_poll_from_media(poll, msg_id));
        }
        tl::enums::MessageMedia::PaidMedia(pm) => {
            out.media_type = Some("paid_media".to_string());
            out.paid_media_stars = Some(pm.stars_amount);
            out.paid_media_count = Some(pm.extended_media.len().max(1) as i32);
        }
        tl::enums::MessageMedia::Dice(dice) => {
            out.media_type = Some("dice".to_string());
            let mut meta = HashMap::new();
            meta.insert("emoticon".to_string(), Value::String(dice.emoticon.clone()));
            meta.insert("value".to_string(), Value::from(dice.value));
            out.media_meta = Some(meta);
        }
        tl::enums::MessageMedia::Geo(geo) => {
            out.media_type = Some("geo".to_string());
            if let tl::enums::GeoPoint::Point(pt) = &geo.geo {
                let mut meta = HashMap::new();
                meta.insert("lat".to_string(), Value::from(pt.lat));
                meta.insert("lng".to_string(), Value::from(pt.long));
                out.media_meta = Some(meta);
            }
        }
        tl::enums::MessageMedia::GeoLive(gl) => {
            out.media_type = Some("geo".to_string());
            if let tl::enums::GeoPoint::Point(pt) = &gl.geo {
                let mut meta = HashMap::new();
                meta.insert("lat".to_string(), Value::from(pt.lat));
                meta.insert("lng".to_string(), Value::from(pt.long));
                meta.insert("period".to_string(), Value::from(gl.period));
                out.media_meta = Some(meta);
            }
        }
        tl::enums::MessageMedia::Venue(v) => {
            out.media_type = Some("venue".to_string());
            let mut meta = HashMap::new();
            if let tl::enums::GeoPoint::Point(pt) = &v.geo {
                meta.insert("lat".to_string(), Value::from(pt.lat));
                meta.insert("lng".to_string(), Value::from(pt.long));
            }
            meta.insert("title".to_string(), Value::String(v.title.clone()));
            meta.insert("address".to_string(), Value::String(v.address.clone()));
            meta.insert("provider".to_string(), Value::String(v.provider.clone()));
            out.media_meta = Some(meta);
        }
        tl::enums::MessageMedia::Contact(c) => {
            out.media_type = Some("contact".to_string());
            let mut meta = HashMap::new();
            meta.insert("firstName".to_string(), Value::String(c.first_name.clone()));
            meta.insert("lastName".to_string(), Value::String(c.last_name.clone()));
            meta.insert("phoneNumber".to_string(), Value::String(c.phone_number.clone()));
            if c.user_id > 0 {
                meta.insert("userId".to_string(), Value::String(c.user_id.to_string()));
            }
            out.media_meta = Some(meta);
        }
        tl::enums::MessageMedia::Invoice(inv) => {
            out.media_type = Some("invoice".to_string());
            let mut meta = HashMap::new();
            meta.insert("title".to_string(), Value::String(inv.title.clone()));
            meta.insert("description".to_string(), Value::String(inv.description.clone()));
            meta.insert("currency".to_string(), Value::String(inv.currency.clone()));
            meta.insert("totalAmount".to_string(), Value::from(inv.total_amount));
            meta.insert("test".to_string(), Value::Bool(inv.test));
            out.media_meta = Some(meta);
        }
        tl::enums::MessageMedia::Game(g) => {
            out.media_type = Some("game".to_string());
            let tl::enums::Game::Game(game) = &g.game;
            let mut meta = HashMap::new();
            meta.insert("title".to_string(), Value::String(game.title.clone()));
            meta.insert("description".to_string(), Value::String(game.description.clone()));
            meta.insert("shortName".to_string(), Value::String(game.short_name.clone()));
            out.media_meta = Some(meta);
        }
        tl::enums::MessageMedia::Giveaway(g) => {
            out.media_type = Some("giveaway".to_string());
            let mut meta = HashMap::new();
            meta.insert("quantity".to_string(), Value::from(g.quantity));
            if let Some(m) = g.months {
                meta.insert("months".to_string(), Value::from(m));
            }
            if let Some(s) = g.stars {
                meta.insert("stars".to_string(), Value::from(s));
            }
            if let Some(desc) = &g.prize_description {
                meta.insert("prizeDescription".to_string(), Value::String(desc.clone()));
            }
            out.media_meta = Some(meta);
        }
        tl::enums::MessageMedia::GiveawayResults(g) => {
            out.media_type = Some("giveaway".to_string());
            let mut meta = HashMap::new();
            meta.insert("winnersCount".to_string(), Value::from(g.winners_count));
            if let Some(desc) = &g.prize_description {
                meta.insert("prizeDescription".to_string(), Value::String(desc.clone()));
            }
            out.media_meta = Some(meta);
        }
        tl::enums::MessageMedia::Story(s) => {
            out.media_type = Some("story".to_string());
            let mut meta = HashMap::new();
            meta.insert("id".to_string(), Value::from(s.id));
            meta.insert("viaMention".to_string(), Value::Bool(s.via_mention));
            out.media_meta = Some(meta);
        }
        tl::enums::MessageMedia::Widget(w) => {
            out.media_type = Some("widget".to_string());
            if w.width > 0 {
                out.media_width = Some(w.width as u32);
            }
            if w.height > 0 {
                out.media_height = Some(w.height as u32);
            }
            let mapped = map_tl_message_widget(w);
            let mut meta = HashMap::new();
            if let Some(ref wid) = mapped.widget_id {
                meta.insert("widgetId".to_string(), Value::String(wid.clone()));
            }
            if let Some(ref pd) = mapped.public_data {
                meta.insert("publicData".to_string(), Value::String(pd.clone()));
            }
            meta.insert("canQuery".to_string(), Value::Bool(w.can_query));
            meta.insert("backgroundQuery".to_string(), Value::Bool(w.background_query));
            meta.insert("isCopy".to_string(), Value::Bool(w.is_copy));
            meta.insert("width".to_string(), Value::from(w.width));
            meta.insert("height".to_string(), Value::from(w.height));
            out.media_meta = Some(meta);
            out.widget = Some(mapped);
        }
        _ => {}
    }

    out
}

pub fn map_tl_message_to_item(
    raw: &tl::enums::Message,
    account_id: &str,
    chat_id: &str,
    lookup: &TlPeerLookup,
    raw_msg_map: &HashMap<i32, tl::enums::Message>,
    is_self_chat: bool,
    read_outbox_max_id: i32,
) -> Option<MessageItem> {
    match raw {
        tl::enums::Message::Empty(_) => None,
        tl::enums::Message::Service(s) => {
            let mut sender_id = None;
            let mut sender_name = None;
            let mut sender_avatar_url = None;
            if let Some(from) = &s.from_id {
                let sid = peer_id_from_tl_peer(from);
                sender_name = lookup.resolve_peer_name(from);
                if let tl::enums::Peer::User(u) = from {
                    if let Some(user) = lookup.users.get(&u.user_id) {
                        sender_avatar_url =
                            user.photo.as_ref().and_then(extract_stripped_thumb_from_user_photo);
                    }
                }
                sender_id = Some(sid);
            }
            let (text, action_type, action_data) = map_message_action(
                &s.action,
                s.from_id.as_ref(),
                lookup,
                sender_name.as_deref(),
            );
            let is_read = if s.out {
                Some(is_self_chat || (read_outbox_max_id > 0 && s.id <= read_outbox_max_id))
            } else {
                Some(true)
            };
            let reply_to_msg_id = s.reply_to.as_ref().and_then(|rt| match rt {
                tl::enums::MessageReplyHeader::Header(h) => h.reply_to_msg_id,
                _ => None,
            });
            Some(MessageItem {
                id: s.id,
                chat_id: chat_id.to_string(),
                account_id: account_id.to_string(),
                sender_id,
                sender_name,
                sender_avatar_url,
                text,
                date: s.date as i64,
                is_outgoing: s.out,
                is_read,
                is_silent: Some(s.silent),
                is_mention: Some(s.mentioned),
                is_channel_post: Some(s.post),
                reply_to_msg_id,
                ttl_seconds: s.ttl_period,
                is_service: Some(true),
                action_type: Some(action_type),
                action_data: Some(action_data),
                ..Default::default()
            })
        }
        tl::enums::Message::Message(m) => {
            let mut sender_id = None;
            let mut sender_name = None;
            let mut sender_username = None;
            let mut sender_avatar_url = None;
            let mut sender_emoji_status_id = None;
            let mut sender_color = None;
            let mut sender_is_premium = None;

            let effective_from = m.from_id.clone().or_else(|| {
                if !chat_id.starts_with('-') {
                    if m.out {
                        account_id.parse::<i64>().ok().map(|id| {
                            tl::enums::Peer::User(tl::types::PeerUser { user_id: id })
                        })
                    } else {
                        chat_id.parse::<i64>().ok().map(|id| {
                            tl::enums::Peer::User(tl::types::PeerUser { user_id: id })
                        })
                    }
                } else {
                    None
                }
            });

            if let Some(from) = &effective_from {
                let sid = peer_id_from_tl_peer(from);
                match from {
                    tl::enums::Peer::User(u) => {
                        if let Some(user) = lookup.users.get(&u.user_id) {
                            sender_name = Some(format_user_name(user));
                            sender_username = user.username.clone();
                            sender_avatar_url = user
                                .photo
                                .as_ref()
                                .and_then(extract_stripped_thumb_from_user_photo);
                            sender_emoji_status_id =
                                extract_emoji_status_id(user.emoji_status.as_ref());
                            sender_is_premium = Some(user.premium);
                            sender_color = user
                                .color
                                .as_ref()
                                .and_then(|c| match c {
                                    tl::enums::PeerColor::Color(pc) => pc.color,
                                    _ => None,
                                })
                                .or_else(|| Some((u.user_id.unsigned_abs() % 7) as i32));
                        }
                    }
                    tl::enums::Peer::Channel(ch) => {
                        if let Some(chat) = lookup.chats.get(&ch.channel_id) {
                            sender_name = chat_title(chat);
                            if let tl::enums::Chat::Channel(c) = chat {
                                sender_username = c.username.clone();
                                sender_avatar_url =
                                    extract_stripped_thumb_from_chat_photo(&c.photo);
                                sender_color = c.color.as_ref().and_then(|col| match col {
                                    tl::enums::PeerColor::Color(pc) => pc.color,
                                    _ => None,
                                });
                            }
                        }
                    }
                    tl::enums::Peer::Chat(c) => {
                        if let Some(chat) = lookup.chats.get(&c.chat_id) {
                            sender_name = chat_title(chat);
                            if let tl::enums::Chat::Chat(ch) = chat {
                                sender_avatar_url =
                                    extract_stripped_thumb_from_chat_photo(&ch.photo);
                            }
                        }
                    }
                }
                sender_id = Some(sid);
            }

            let media_fields = extract_media_fields(m.media.as_ref(), m.id);
            let reactions = m.reactions.as_ref().and_then(map_reactions);
            let entities = m.entities.as_deref().and_then(map_tl_entities);

            let (reply_to_msg_id, reply_to) = match &m.reply_to {
                Some(tl::enums::MessageReplyHeader::Header(hdr)) => {
                    let rid = hdr.reply_to_msg_id;
                    let info = rid.map(|msg_id| {
                        if let Some(tl::enums::Message::Message(ref_m)) = raw_msg_map.get(&msg_id) {
                            let ref_sender_id = ref_m.from_id.as_ref().map(peer_id_from_tl_peer);
                            let ref_sender_name = ref_m
                                .from_id
                                .as_ref()
                                .and_then(|p| lookup.resolve_peer_name(p))
                                .or_else(|| Some("Reply".to_string()));
                            let ref_media = extract_media_fields(ref_m.media.as_ref(), ref_m.id);
                            ReplyInfo {
                                reply_to_msg_id: msg_id,
                                sender_name: ref_sender_name,
                                sender_id: ref_sender_id,
                                text: Some(if ref_m.message.is_empty() {
                                    hdr.quote_text.clone().unwrap_or_default()
                                } else {
                                    ref_m.message.clone()
                                }),
                                entities: ref_m.entities.as_deref().and_then(map_tl_entities),
                                media_type: ref_media.media_type,
                                media_thumbnail_url: None,
                                is_voice: ref_media.is_voice,
                                is_sticker: ref_media.is_sticker,
                                stripped_thumb: ref_media.stripped_thumb,
                            }
                        } else {
                            ReplyInfo {
                                reply_to_msg_id: msg_id,
                                sender_name: Some("Reply".to_string()),
                                text: Some(hdr.quote_text.clone().unwrap_or_default()),
                                ..Default::default()
                            }
                        }
                    });
                    (rid, info)
                }
                _ => (None, None),
            };

            let (is_forwarded, forward_from_name, forward_from_id, forward_info) =
                if let Some(tl::enums::MessageFwdHeader::Header(fwd)) = &m.fwd_from {
                    let mut from_name = fwd.from_name.clone().or_else(|| fwd.saved_from_name.clone());
                    let mut from_id = None;
                    if let Some(p) = fwd
                        .from_id
                        .as_ref()
                        .or(fwd.saved_from_peer.as_ref())
                        .or(fwd.saved_from_id.as_ref())
                    {
                        from_id = Some(peer_id_from_tl_peer(p));
                        if from_name.is_none() {
                            from_name = lookup.resolve_peer_name(p);
                        }
                    }
                    let info = ForwardInfo {
                        from_id: from_id.clone(),
                        from_title: from_name.clone(),
                        date: Some((fwd.date as i64) * 1000),
                    };
                    (Some(true), from_name, from_id, Some(info))
                } else {
                    (None, None, None, None)
                };

            let saved_peer_id = m.saved_peer_id.as_ref().map(peer_id_from_tl_peer);
            let saved_peer_name = m
                .saved_peer_id
                .as_ref()
                .and_then(|p| lookup.resolve_peer_name(p));

            let is_read = if m.out {
                Some(is_self_chat || (read_outbox_max_id > 0 && m.id <= read_outbox_max_id))
            } else {
                Some(true)
            };

            let reply_markup = m.reply_markup.as_ref().and_then(map_reply_markup);

            Some(MessageItem {
                id: m.id,
                chat_id: chat_id.to_string(),
                account_id: account_id.to_string(),
                sender_id,
                sender_name,
                sender_username,
                sender_avatar_url,
                text: m.message.clone(),
                date: m.date as i64,
                is_outgoing: m.out,
                is_read,
                is_forwarded,
                forward_from_name,
                forward_from_id,
                saved_peer_id,
                saved_peer_name,
                forward_info,
                reply_to_msg_id,
                reply_to,
                is_sticker: media_fields.is_sticker,
                is_voice: media_fields.is_voice,
                is_round_video: media_fields.is_round_video,
                voice_waveform: media_fields.voice_waveform,
                reactions,
                grouped_id: m.grouped_id.map(|g| g.to_string()),
                media_type: media_fields.media_type,
                media_meta: media_fields.media_meta,
                media_title: media_fields.media_title,
                media_performer: media_fields.media_performer,
                paid_media_stars: media_fields.paid_media_stars,
                paid_media_count: media_fields.paid_media_count,
                poll: media_fields.poll,
                media_url: media_fields.media_url,
                stripped_thumb: media_fields.stripped_thumb,
                media_file_name: media_fields.media_file_name,
                media_file_size: media_fields.media_file_size,
                media_duration: media_fields.media_duration,
                media_width: media_fields.media_width,
                media_height: media_fields.media_height,
                media_mime_type: media_fields.media_mime_type,
                web_page: media_fields.web_page,
                entities,
                post_author: m.post_author.clone(),
                sender_rank: m.from_rank.clone(),
                views: m.views,
                forwards: m.forwards,
                ttl_seconds: m.ttl_period,
                is_silent: Some(m.silent),
                is_mention: Some(m.mentioned),
                is_channel_post: Some(m.post),
                sender_emoji_status_id,
                sender_color,
                sender_is_premium,
                reply_markup,
                widget: media_fields.widget,
                edit_date: m.edit_date.map(|d| d as i64),
                ..Default::default()
            })
        }
    }
}

pub fn is_notify_settings_muted(settings: &tl::enums::PeerNotifySettings) -> Option<bool> {
    let tl::enums::PeerNotifySettings::Settings(s) = settings;
    if s.silent == Some(true) {
        return Some(true);
    }
    if let Some(mute_until) = s.mute_until {
        let now = chrono::Utc::now().timestamp();
        return Some((mute_until as i64) > now);
    }
    if s.silent == Some(false) {
        return Some(false);
    }
    None
}

pub fn map_tl_dialog_to_item(
    raw_dialog: &tl::enums::Dialog,
    account_id: &str,
    lookup: &TlPeerLookup,
    top_messages: &HashMap<i32, &tl::enums::Message>,
) -> Option<DialogItem> {
    let d = match raw_dialog {
        tl::enums::Dialog::Dialog(d) => d,
        _ => return None,
    };
    let peer_id = peer_id_from_tl_peer(&d.peer);
    let mut is_user = false;
    let mut is_group = false;
    let mut is_channel = false;
    let mut is_broadcast = false;
    let mut is_bot = false;
    let mut is_self = peer_id == account_id;
    let mut is_creator = false;
    let mut is_admin = false;
    let mut can_send_messages = true;
    let mut title = String::new();
    let mut username = None;
    let mut access_hash = None;
    let mut photo_id = None;
    let mut avatar_url = None;
    let mut custom_emoji_status_id = None;
    let mut is_premium = None;
    let mut is_forum = None;
    let mut bot_forum_sidebar = None;
    let mut has_topic_sidebar = None;
    let mut is_monoforum = None;
    let mut linked_monoforum_id = None;
    let mut broadcast_messages_allowed = None;
    let mut user_status = None;
    let mut is_contact = None;
    let mut is_mutual_contact = None;

    match &d.peer {
        tl::enums::Peer::User(u) => {
            is_user = true;
            if let Some(user) = lookup.users.get(&u.user_id) {
                is_self = is_self || user.is_self;
                is_bot = user.bot;
                if user.bot {
                    bot_forum_sidebar = Some(user.bot_forum_sidebar);
                    has_topic_sidebar = Some(user.bot_forum_sidebar);
                }
                title = format_user_name(user);
                username = user.username.clone();
                access_hash = user.access_hash.map(|h| h.to_string());
                is_premium = Some(user.premium);
                is_contact = Some(user.contact);
                is_mutual_contact = Some(user.mutual_contact);
                custom_emoji_status_id = extract_emoji_status_id(user.emoji_status.as_ref());
                if let Some(tl::enums::UserProfilePhoto::Photo(ph)) = &user.photo {
                    photo_id = Some(ph.photo_id.to_string());
                    avatar_url = ph.stripped_thumb.as_deref().and_then(stripped_thumb_to_data_url);
                }
                if !is_bot && !is_self {
                    user_status = Some(map_user_status(user.status.as_ref(), false));
                }
            }
        }
        tl::enums::Peer::Chat(c) => {
            is_group = true;
            if let Some(chat) = lookup.chats.get(&c.chat_id) {
                match chat {
                    tl::enums::Chat::Chat(ch) => {
                        title = ch.title.clone();
                        is_creator = ch.creator;
                        is_admin = ch.creator || ch.admin_rights.is_some();
                        can_send_messages = is_admin
                            || ch.default_banned_rights.as_ref().is_none_or(|r| {
                                let tl::enums::ChatBannedRights::Rights(rights) = r;
                                !rights.send_messages
                            });
                        if let tl::enums::ChatPhoto::Photo(ph) = &ch.photo {
                            photo_id = Some(ph.photo_id.to_string());
                            avatar_url = ph
                                .stripped_thumb
                                .as_deref()
                                .and_then(stripped_thumb_to_data_url);
                        }
                    }
                    tl::enums::Chat::Forbidden(ch) => {
                        title = ch.title.clone();
                        can_send_messages = false;
                    }
                    _ => {}
                }
            }
        }
        tl::enums::Peer::Channel(ch) => {
            if let Some(chat) = lookup.chats.get(&ch.channel_id) {
                match chat {
                    tl::enums::Chat::Channel(c) => {
                        title = c.title.clone();
                        username = c.username.clone();
                        access_hash = c.access_hash.map(|h| h.to_string());
                        is_monoforum = if c.monoforum { Some(true) } else { None };
                        linked_monoforum_id = c
                            .linked_monoforum_id
                            .map(|id| format!("-100{}", id.abs()));
                        broadcast_messages_allowed = if c.broadcast_messages_allowed {
                            Some(true)
                        } else {
                            None
                        };
                        is_forum = Some(c.forum);
                        is_group = c.megagroup || c.gigagroup;
                        is_channel = c.broadcast || c.monoforum || !is_group;
                        is_broadcast = c.broadcast && !is_group && !c.monoforum;
                        is_creator = c.creator;
                        is_admin = c.creator || c.admin_rights.is_some();
                        custom_emoji_status_id = extract_emoji_status_id(c.emoji_status.as_ref());
                        can_send_messages = if c.broadcast {
                            is_creator
                                || c.admin_rights.as_ref().is_some_and(|ar| {
                                    let tl::enums::ChatAdminRights::Rights(r) = ar;
                                    r.post_messages
                                })
                        } else {
                            is_admin
                                || c.default_banned_rights.as_ref().is_none_or(|r| {
                                    let tl::enums::ChatBannedRights::Rights(rights) = r;
                                    !rights.send_messages
                                })
                        };
                        if let tl::enums::ChatPhoto::Photo(ph) = &c.photo {
                            photo_id = Some(ph.photo_id.to_string());
                            avatar_url = ph
                                .stripped_thumb
                                .as_deref()
                                .and_then(stripped_thumb_to_data_url);
                        }
                    }
                    tl::enums::Chat::ChannelForbidden(c) => {
                        title = c.title.clone();
                        access_hash = Some(c.access_hash.to_string());
                        is_group = c.megagroup;
                        is_channel = c.broadcast || !is_group;
                        is_broadcast = c.broadcast;
                        can_send_messages = false;
                    }
                    _ => {}
                }
            }
        }
    }

    if title.is_empty() {
        title = if is_self {
            "Saved Messages".to_string()
        } else {
            format!("Chat {peer_id}")
        };
    } else if is_self {
        title = "Saved Messages".to_string();
    }

    let initials: String = title
        .split_whitespace()
        .filter_map(|w| w.chars().next())
        .take(2)
        .collect::<String>()
        .to_uppercase();

    let mut last_message_text = None;
    let mut last_message_entities = None;
    let mut last_message_date = None;
    let mut last_message_id = Some(d.top_message).filter(|&id| id > 0);
    let mut last_message_is_outgoing = None;
    let mut last_message_read = None;
    let mut last_message_media_type = None;
    let mut last_message_thumb = None;

    if let Some(raw_msg) = top_messages.get(&d.top_message) {
        let empty_map = HashMap::new();
        if let Some(mapped) = map_tl_message_to_item(
            raw_msg,
            account_id,
            &peer_id,
            lookup,
            &empty_map,
            is_self,
            d.read_outbox_max_id,
        ) {
            last_message_id = Some(mapped.id);
            last_message_date = Some(mapped.date * 1000);
            last_message_is_outgoing = Some(mapped.is_outgoing);
            last_message_read = mapped.is_read;
            last_message_media_type = mapped.media_type.clone();
            last_message_thumb = mapped.stripped_thumb.clone();
            last_message_entities = mapped.entities.clone();
            last_message_text = Some(if !mapped.text.is_empty() {
                mapped.text
            } else if let Some(ref mt) = mapped.media_type {
                format!("[{mt}]")
            } else {
                String::new()
            });
        }
    }

    let unread_count = if is_self {
        0
    } else if d.unread_mark {
        d.unread_count.max(1)
    } else if last_message_is_outgoing == Some(true) {
        0
    } else {
        d.unread_count.max(0)
    };

    let is_muted = is_notify_settings_muted(&d.notify_settings);
    let draft = d.draft.as_ref().and_then(map_tl_draft);

    Some(DialogItem {
        id: peer_id,
        account_id: account_id.to_string(),
        title,
        unread_count,
        read_inbox_max_id: Some(d.read_inbox_max_id),
        read_outbox_max_id: Some(d.read_outbox_max_id),
        unread_mentions_count: Some(d.unread_mentions_count),
        is_muted,
        is_user,
        is_group,
        is_channel,
        is_broadcast: Some(is_broadcast),
        is_bot,
        is_pinned: d.pinned,
        is_saved_messages: if is_self { Some(true) } else { None },
        can_send_messages: Some(can_send_messages),
        is_creator: Some(is_creator),
        is_admin: Some(is_admin),
        last_message_text,
        last_message_entities,
        last_message_date,
        last_message_id,
        last_message_is_outgoing,
        last_message_read,
        last_message_media_type,
        last_message_thumb,
        avatar_initials: if initials.is_empty() {
            None
        } else {
            Some(initials)
        },
        avatar_url,
        photo_id,
        username,
        folder_id: d.folder_id,
        custom_emoji_status_id,
        is_premium,
        is_forum,
        bot_forum_sidebar,
        has_topic_sidebar,
        is_monoforum,
        linked_monoforum_id,
        broadcast_messages_allowed,
        access_hash,
        draft,
        history_ttl_period: d.ttl_period,
        user_status,
        is_contact,
        is_mutual_contact,
        ..Default::default()
    })
}

fn extract_button_style(
    style: Option<&tl::enums::KeyboardButtonStyle>,
) -> (Option<&'static str>, Option<String>) {
    match style {
        Some(tl::enums::KeyboardButtonStyle::Style(s)) => {
            let btn_style = if s.bg_success {
                Some("success")
            } else if s.bg_danger {
                Some("danger")
            } else if s.bg_primary {
                Some("primary")
            } else {
                None
            };
            let icon = s.icon.map(|id| id.to_string());
            (btn_style, icon)
        }
        None => (None, None),
    }
}

fn insert_button_style_fields(
    obj: &mut Map<String, Value>,
    style: Option<&'static str>,
    icon_custom_emoji_id: Option<String>,
) {
    if let Some(st) = style {
        obj.entry("style".to_string())
            .or_insert_with(|| Value::String(st.to_string()));
    }
    if let Some(icon) = icon_custom_emoji_id {
        obj.insert("iconCustomEmojiId".to_string(), Value::String(icon));
    }
}

pub fn map_reply_markup(rm: &tl::enums::ReplyMarkup) -> Option<Value> {
    match rm {
        tl::enums::ReplyMarkup::ReplyInlineMarkup(m) => {
            let mut rows_out = Vec::with_capacity(m.rows.len());
            for tl::enums::KeyboardInlineButtonRow::Row(row) in &m.rows {
                let mut btns_out = Vec::with_capacity(row.buttons.len());
                for tl::enums::KeyboardInlineButton::Button(btn) in &row.buttons {
                    let (btn_style, icon_id) = extract_button_style(btn.style.as_ref());
                    let mut obj = Map::new();
                    obj.insert("text".to_string(), Value::String(btn.text.clone()));
                    match &btn.r#type {
                        tl::enums::InlineButtonType::Callback(cb) => {
                            obj.insert(
                                "_".to_string(),
                                Value::String("keyboardButtonCallback".to_string()),
                            );
                            obj.insert("type".to_string(), Value::String("callback".to_string()));
                            let data_str = String::from_utf8(cb.data.clone()).unwrap_or_else(|_| {
                                format!("b64:{}", BASE64.encode(&cb.data))
                            });
                            obj.insert("data".to_string(), Value::String(data_str));
                            if cb.requires_password {
                                obj.insert("requiresPassword".to_string(), Value::Bool(true));
                            }
                        }
                        tl::enums::InlineButtonType::Url(u) => {
                            obj.insert(
                                "_".to_string(),
                                Value::String("keyboardButtonUrl".to_string()),
                            );
                            obj.insert("type".to_string(), Value::String("url".to_string()));
                            obj.insert("url".to_string(), Value::String(u.url.clone()));
                        }
                        tl::enums::InlineButtonType::UrlAuth(u) => {
                            obj.insert(
                                "_".to_string(),
                                Value::String("keyboardButtonUrlAuth".to_string()),
                            );
                            obj.insert("type".to_string(), Value::String("url".to_string()));
                            obj.insert("url".to_string(), Value::String(u.url.clone()));
                            if let Some(ref fwd) = u.fwd_text {
                                obj.insert("fwdText".to_string(), Value::String(fwd.clone()));
                            }
                            obj.insert("buttonId".to_string(), json!(u.button_id));
                        }
                        tl::enums::InlineButtonType::InputInlineButtonTypeUrlAuth(u) => {
                            obj.insert(
                                "_".to_string(),
                                Value::String("keyboardButtonUrlAuth".to_string()),
                            );
                            obj.insert("type".to_string(), Value::String("url".to_string()));
                            obj.insert("url".to_string(), Value::String(u.url.clone()));
                            if let Some(ref fwd) = u.fwd_text {
                                obj.insert("fwdText".to_string(), Value::String(fwd.clone()));
                            }
                        }
                        tl::enums::InlineButtonType::WebView(w) => {
                            obj.insert(
                                "_".to_string(),
                                Value::String("keyboardButtonWebView".to_string()),
                            );
                            obj.insert("type".to_string(), Value::String("web_app".to_string()));
                            obj.insert("url".to_string(), Value::String(w.url.clone()));
                            obj.insert("webAppUrl".to_string(), Value::String(w.url.clone()));
                            obj.insert("isMiniApp".to_string(), Value::Bool(true));
                        }
                        tl::enums::InlineButtonType::SwitchInline(si) => {
                            obj.insert(
                                "_".to_string(),
                                Value::String("keyboardButtonSwitchInline".to_string()),
                            );
                            obj.insert(
                                "type".to_string(),
                                Value::String("switch_inline".to_string()),
                            );
                            obj.insert(
                                "switchInlineQuery".to_string(),
                                Value::String(si.query.clone()),
                            );
                            obj.insert(
                                "switchInlineQueryCurrentChat".to_string(),
                                Value::Bool(si.same_peer),
                            );
                        }
                        tl::enums::InlineButtonType::Game => {
                            obj.insert(
                                "_".to_string(),
                                Value::String("keyboardButtonGame".to_string()),
                            );
                            obj.insert("type".to_string(), Value::String("game".to_string()));
                            obj.insert("isGame".to_string(), Value::Bool(true));
                        }
                        tl::enums::InlineButtonType::Buy => {
                            obj.insert(
                                "_".to_string(),
                                Value::String("keyboardButtonBuy".to_string()),
                            );
                            obj.insert("type".to_string(), Value::String("buy".to_string()));
                            if btn_style.is_none() {
                                obj.insert("style".to_string(), Value::String("success".to_string()));
                            }
                        }
                        tl::enums::InlineButtonType::Copy(cp) => {
                            obj.insert(
                                "_".to_string(),
                                Value::String("keyboardButtonCopy".to_string()),
                            );
                            obj.insert("type".to_string(), Value::String("copy".to_string()));
                            obj.insert(
                                "copyText".to_string(),
                                Value::String(cp.copy_text.clone()),
                            );
                        }
                        tl::enums::InlineButtonType::UserProfile(up) => {
                            obj.insert(
                                "_".to_string(),
                                Value::String("keyboardButtonUserProfile".to_string()),
                            );
                            obj.insert(
                                "userId".to_string(),
                                Value::String(up.user_id.to_string()),
                            );
                        }
                        tl::enums::InlineButtonType::InputInlineButtonTypeUserProfile(_) => {
                            obj.insert(
                                "_".to_string(),
                                Value::String("keyboardButtonUserProfile".to_string()),
                            );
                        }
                        tl::enums::InlineButtonType::Disabled => {
                            obj.insert(
                                "_".to_string(),
                                Value::String("keyboardButtonCallback".to_string()),
                            );
                            obj.insert("type".to_string(), Value::String("callback".to_string()));
                            obj.insert("disabled".to_string(), Value::Bool(true));
                        }
                    }
                    insert_button_style_fields(&mut obj, btn_style, icon_id);
                    btns_out.push(Value::Object(obj));
                }
                if !btns_out.is_empty() {
                    rows_out.push(btns_out);
                }
            }
            Some(json!({
                "_": "replyInlineMarkup",
                "resize": false,
                "singleUse": false,
                "selective": false,
                "placeholder": Value::Null,
                "rows": rows_out,
            }))
        }
        tl::enums::ReplyMarkup::ReplyKeyboardMarkup(m) => {
            let mut rows_out = Vec::with_capacity(m.rows.len());
            for tl::enums::KeyboardButtonRow::Row(row) in &m.rows {
                let mut btns_out = Vec::with_capacity(row.buttons.len());
                for tl::enums::KeyboardButton::Button(btn) in &row.buttons {
                    let (btn_style, icon_id) = extract_button_style(btn.style.as_ref());
                    let mut obj = Map::new();
                    obj.insert("text".to_string(), Value::String(btn.text.clone()));
                    match &btn.r#type {
                        tl::enums::ButtonType::Default => {
                            obj.insert(
                                "_".to_string(),
                                Value::String("keyboardButton".to_string()),
                            );
                            obj.insert("type".to_string(), Value::String("default".to_string()));
                        }
                        tl::enums::ButtonType::RequestPhone => {
                            obj.insert(
                                "_".to_string(),
                                Value::String("keyboardButtonRequestPhone".to_string()),
                            );
                            obj.insert(
                                "type".to_string(),
                                Value::String("request_phone".to_string()),
                            );
                        }
                        tl::enums::ButtonType::RequestGeoLocation => {
                            obj.insert(
                                "_".to_string(),
                                Value::String("keyboardButtonRequestGeoLocation".to_string()),
                            );
                            obj.insert(
                                "type".to_string(),
                                Value::String("request_location".to_string()),
                            );
                        }
                        tl::enums::ButtonType::RequestPoll(p) => {
                            obj.insert(
                                "_".to_string(),
                                Value::String("keyboardButtonRequestPoll".to_string()),
                            );
                            obj.insert(
                                "type".to_string(),
                                Value::String("request_poll".to_string()),
                            );
                            if let Some(q) = p.quiz {
                                obj.insert("quiz".to_string(), Value::Bool(q));
                            }
                        }
                        tl::enums::ButtonType::SimpleWebView(w) => {
                            obj.insert(
                                "_".to_string(),
                                Value::String("keyboardButtonSimpleWebView".to_string()),
                            );
                            obj.insert("type".to_string(), Value::String("web_app".to_string()));
                            obj.insert("url".to_string(), Value::String(w.url.clone()));
                            obj.insert("webAppUrl".to_string(), Value::String(w.url.clone()));
                            obj.insert("isMiniApp".to_string(), Value::Bool(true));
                        }
                        tl::enums::ButtonType::RequestPeer(_)
                        | tl::enums::ButtonType::InputButtonTypeRequestPeer(_) => {
                            obj.insert(
                                "_".to_string(),
                                Value::String("keyboardButtonRequestPeer".to_string()),
                            );
                            obj.insert(
                                "type".to_string(),
                                Value::String("request_peer".to_string()),
                            );
                        }
                    }
                    insert_button_style_fields(&mut obj, btn_style, icon_id);
                    btns_out.push(Value::Object(obj));
                }
                if !btns_out.is_empty() {
                    rows_out.push(btns_out);
                }
            }
            Some(json!({
                "_": "replyKeyboardMarkup",
                "resize": m.resize,
                "singleUse": m.single_use,
                "selective": m.selective,
                "persistent": m.persistent,
                "placeholder": m.placeholder,
                "rows": rows_out,
            }))
        }
        tl::enums::ReplyMarkup::ReplyKeyboardHide(m) => Some(json!({
            "_": "replyKeyboardHide",
            "resize": false,
            "singleUse": false,
            "selective": m.selective,
            "placeholder": Value::Null,
            "rows": [],
        })),
        tl::enums::ReplyMarkup::ReplyKeyboardForceReply(m) => Some(json!({
            "_": "replyKeyboardForceReply",
            "resize": false,
            "singleUse": m.single_use,
            "selective": m.selective,
            "placeholder": m.placeholder,
            "rows": [],
        })),
    }
}

pub fn map_web_page_preview(webpage: &tl::enums::WebPage) -> Option<Value> {
    let tl::enums::WebPage::Page(page) = webpage else {
        return None;
    };
    let thumb_url = page
        .photo
        .as_ref()
        .and_then(extract_stripped_thumb_from_photo)
        .or_else(|| {
            page.document
                .as_ref()
                .and_then(extract_stripped_thumb_from_document)
        });

    let mut obj = Map::new();
    obj.insert("id".to_string(), Value::String(page.id.to_string()));
    obj.insert("url".to_string(), Value::String(page.url.clone()));
    obj.insert(
        "displayUrl".to_string(),
        Value::String(page.display_url.clone()),
    );
    if let Some(ref ty) = page.r#type {
        obj.insert("type".to_string(), Value::String(ty.clone()));
    }
    if let Some(ref sn) = page.site_name {
        obj.insert("siteName".to_string(), Value::String(sn.clone()));
    }
    if let Some(ref title) = page.title {
        obj.insert("title".to_string(), Value::String(title.clone()));
    }
    if let Some(ref desc) = page.description {
        obj.insert("description".to_string(), Value::String(desc.clone()));
    }
    if let Some(ref img) = thumb_url {
        obj.insert("image".to_string(), Value::String(img.clone()));
        obj.insert("photoUrl".to_string(), Value::String(img.clone()));
    }
    if let Some(dur) = page.duration {
        obj.insert("duration".to_string(), json!(dur));
    }
    if let Some(ref author) = page.author {
        obj.insert("author".to_string(), Value::String(author.clone()));
    }
    obj.insert(
        "hasInstantView".to_string(),
        Value::Bool(page.cached_page.is_some()),
    );
    Some(Value::Object(obj))
}

/// Splits a long message into chunks of at most `max_chars` characters,
/// preferring newline and whitespace boundaries to match Telegram's 4096-char limit.
pub fn split_message_text(text: &str, max_chars: usize) -> Vec<String> {
    let limit = max_chars.max(1);
    let total_chars = text.chars().count();
    if total_chars <= limit {
        return vec![text.to_string()];
    }

    let mut chunks = Vec::new();
    let mut remaining = text;

    while !remaining.is_empty() {
        if remaining.chars().count() <= limit {
            chunks.push(remaining.to_string());
            break;
        }

        let split_byte_limit = remaining
            .char_indices()
            .nth(limit)
            .map(|(idx, _)| idx)
            .unwrap_or(remaining.len());

        let slice = &remaining[..split_byte_limit];
        let min_preferred = split_byte_limit / 2;

        let break_at = slice
            .rfind('\n')
            .filter(|&pos| pos >= min_preferred)
            .or_else(|| slice.rfind(' ').filter(|&pos| pos >= min_preferred))
            .map(|pos| pos + 1)
            .unwrap_or(split_byte_limit);

        let chunk = remaining[..break_at].trim_end_matches('\r');
        if !chunk.is_empty() {
            chunks.push(chunk.to_string());
        }
        remaining = remaining[break_at..].trim_start_matches(['\n', ' ']);
    }

    if chunks.is_empty() {
        chunks.push(String::new());
    }
    chunks
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_peer_id_resolution_and_64bit_stringification() {
        let large_uid: i64 = 9_876_543_210_123;
        let peer_u = tl::enums::Peer::User(tl::types::PeerUser { user_id: large_uid });
        assert_eq!(peer_id_from_tl_peer(&peer_u), "9876543210123");

        let peer_ch = tl::enums::Peer::Channel(tl::types::PeerChannel {
            channel_id: 1987654321,
        });
        assert_eq!(peer_id_from_tl_peer(&peer_ch), "-1001987654321");

        let peer_chat = tl::enums::Peer::Chat(tl::types::PeerChat { chat_id: 424242 });
        assert_eq!(peer_id_from_tl_peer(&peer_chat), "-424242");

        assert_eq!(
            parse_peer_id_to_grammers("me", Some(76874126)),
            PeerId::user(76874126)
        );
        assert_eq!(
            parse_peer_id_to_grammers("self", None),
            Some(PeerId::self_user())
        );
        assert_eq!(
            parse_peer_id_to_grammers("-1001987654321", None),
            PeerId::channel(1987654321)
        );
        assert_eq!(
            parse_peer_id_to_grammers("-424242", None),
            PeerId::chat(424242)
        );
        assert!(is_peer_match("-1001987654321", "-1987654321"));
        assert!(!is_peer_match("-1001987654321", "1987654321"));
    }

    #[test]
    fn test_stripped_thumb_jpeg_synthesis_and_waveform() {
        let stripped = [0x01, 20, 32, 0xaa, 0xbb, 0xcc];
        let url = stripped_thumb_to_data_url(&stripped).expect("data url");
        assert!(url.starts_with("data:image/jpeg;base64,"));
        let b64 = url.strip_prefix("data:image/jpeg;base64,").unwrap();
        let decoded = BASE64.decode(b64).unwrap();
        assert_eq!(&decoded[0..2], &[0xff, 0xd8]); // JPEG SOI
        assert_eq!(decoded[164], 20); // height
        assert_eq!(decoded[166], 32); // width
        assert_eq!(&decoded[decoded.len() - 2..], &[0xff, 0xd9]); // JPEG EOI
        assert_eq!(extract_stripped_thumb_dimensions(&stripped), Some((32, 20)));

        let raw_wf = encode_waveform(&[0.0, 15.0, 31.0, 7.0]);
        assert_eq!(decode_waveform(&raw_wf), Some(vec![0, 15, 31, 7]));
    }

    #[test]
    fn test_split_message_over_4096() {
        let long_text = "word ".repeat(2000); // 10,000 chars
        let parts = split_message_text(&long_text, 4096);
        assert!(parts.len() >= 3);
        for part in &parts {
            assert!(part.chars().count() <= 4096);
        }
        let short = "Hello Guidegram";
        assert_eq!(split_message_text(short, 4096), vec![short.to_string()]);
    }

    #[test]
    fn test_map_reply_markup_inline_and_keyboard() {
        let inline_rm = tl::enums::ReplyMarkup::ReplyInlineMarkup(tl::types::ReplyInlineMarkup {
            force_reply: false,
            rows: vec![tl::enums::KeyboardInlineButtonRow::Row(
                tl::types::KeyboardInlineButtonRow {
                    buttons: vec![
                        tl::enums::KeyboardInlineButton::Button(tl::types::KeyboardInlineButton {
                            style: Some(tl::enums::KeyboardButtonStyle::Style(
                                tl::types::KeyboardButtonStyle {
                                    bg_primary: true,
                                    bg_danger: false,
                                    bg_success: false,
                                    icon: Some(555666),
                                },
                            )),
                            text: "Click Me".to_string(),
                            r#type: tl::enums::InlineButtonType::Callback(
                                tl::types::InlineButtonTypeCallback {
                                    requires_password: false,
                                    data: b"act:42".to_vec(),
                                },
                            ),
                        }),
                        tl::enums::KeyboardInlineButton::Button(tl::types::KeyboardInlineButton {
                            style: None,
                            text: "Open Site".to_string(),
                            r#type: tl::enums::InlineButtonType::Url(
                                tl::types::InlineButtonTypeUrl {
                                    url: "https://example.com".to_string(),
                                },
                            ),
                        }),
                    ],
                },
            )],
        });

        let mapped_inline = map_reply_markup(&inline_rm).expect("inline markup");
        assert_eq!(mapped_inline["_"], json!("replyInlineMarkup"));
        assert_eq!(mapped_inline["rows"][0][0]["_"], json!("keyboardButtonCallback"));
        assert_eq!(mapped_inline["rows"][0][0]["text"], json!("Click Me"));
        assert_eq!(mapped_inline["rows"][0][0]["data"], json!("act:42"));
        assert_eq!(mapped_inline["rows"][0][0]["style"], json!("primary"));
        assert_eq!(mapped_inline["rows"][0][0]["iconCustomEmojiId"], json!("555666"));
        assert_eq!(mapped_inline["rows"][0][1]["_"], json!("keyboardButtonUrl"));
        assert_eq!(mapped_inline["rows"][0][1]["url"], json!("https://example.com"));

        let kbd_rm = tl::enums::ReplyMarkup::ReplyKeyboardMarkup(tl::types::ReplyKeyboardMarkup {
            resize: true,
            single_use: true,
            selective: false,
            persistent: false,
            force_reply: false,
            placeholder: Some("Choose an option".to_string()),
            rows: vec![tl::enums::KeyboardButtonRow::Row(
                tl::types::KeyboardButtonRow {
                    buttons: vec![
                        tl::enums::KeyboardButton::Button(tl::types::KeyboardButton {
                            style: None,
                            text: "Hello".to_string(),
                            r#type: tl::enums::ButtonType::Default,
                        }),
                        tl::enums::KeyboardButton::Button(tl::types::KeyboardButton {
                            style: None,
                            text: "Share Phone".to_string(),
                            r#type: tl::enums::ButtonType::RequestPhone,
                        }),
                    ],
                },
            )],
        });

        let mapped_kbd = map_reply_markup(&kbd_rm).expect("reply keyboard markup");
        assert_eq!(mapped_kbd["_"], json!("replyKeyboardMarkup"));
        assert_eq!(mapped_kbd["resize"], json!(true));
        assert_eq!(mapped_kbd["singleUse"], json!(true));
        assert_eq!(mapped_kbd["placeholder"], json!("Choose an option"));
        assert_eq!(mapped_kbd["rows"][0][0]["_"], json!("keyboardButton"));
        assert_eq!(mapped_kbd["rows"][0][1]["_"], json!("keyboardButtonRequestPhone"));

        let hide_rm = tl::enums::ReplyMarkup::ReplyKeyboardHide(tl::types::ReplyKeyboardHide {
            selective: true,
        });
        let mapped_hide = map_reply_markup(&hide_rm).unwrap();
        assert_eq!(mapped_hide["_"], json!("replyKeyboardHide"));
        assert_eq!(mapped_hide["selective"], json!(true));

        let force_rm =
            tl::enums::ReplyMarkup::ReplyKeyboardForceReply(tl::types::ReplyKeyboardForceReply {
                single_use: true,
                selective: false,
                placeholder: Some("Reply here".to_string()),
            });
        let mapped_force = map_reply_markup(&force_rm).unwrap();
        assert_eq!(mapped_force["_"], json!("replyKeyboardForceReply"));
        assert_eq!(mapped_force["singleUse"], json!(true));
        assert_eq!(mapped_force["placeholder"], json!("Reply here"));
    }

    #[test]
    fn test_map_web_page_preview_camel_case() {
        let wp = tl::enums::WebPage::Page(tl::types::WebPage {
            has_large_media: false,
            video_cover_photo: false,
            id: 987654321,
            url: "https://example.org/article".to_string(),
            display_url: "example.org/article".to_string(),
            hash: 123,
            r#type: Some("article".to_string()),
            site_name: Some("Example Org".to_string()),
            title: Some("Sample Article".to_string()),
            description: Some("A short summary".to_string()),
            photo: Some(tl::enums::Photo::Photo(tl::types::Photo {
                has_stickers: false,
                id: 55,
                access_hash: 66,
                file_reference: vec![],
                date: 1700000000,
                sizes: vec![tl::enums::PhotoSize::PhotoStrippedSize(
                    tl::types::PhotoStrippedSize {
                        r#type: "i".to_string(),
                        bytes: vec![0x01, 10, 10, 0xaa, 0xbb],
                    },
                )],
                video_sizes: None,
                dc_id: 2,
            })),
            embed_url: None,
            embed_type: None,
            embed_width: None,
            embed_height: None,
            duration: Some(95),
            author: Some("Dr. Author".to_string()),
            document: None,
            cached_page: None,
            attributes: None,
        });

        let mapped = map_web_page_preview(&wp).expect("webpage preview");
        assert_eq!(mapped["url"], json!("https://example.org/article"));
        assert_eq!(mapped["displayUrl"], json!("example.org/article"));
        assert_eq!(mapped["type"], json!("article"));
        assert_eq!(mapped["siteName"], json!("Example Org"));
        assert_eq!(mapped["title"], json!("Sample Article"));
        assert_eq!(mapped["description"], json!("A short summary"));
        assert_eq!(mapped["duration"], json!(95));
        assert_eq!(mapped["author"], json!("Dr. Author"));
        assert!(mapped["image"].as_str().unwrap().starts_with("data:image/jpeg;base64,"));
        assert_eq!(mapped["image"], mapped["photoUrl"]);

        let empty_wp = tl::enums::WebPage::Empty(tl::types::WebPageEmpty {
            id: 1,
            url: None,
        });
        assert!(map_web_page_preview(&empty_wp).is_none());
    }

    #[test]
    fn test_map_message_media_widget_utf8_and_gzip() {
        use flate2::write::GzEncoder;
        use flate2::Compression;
        use std::io::Write;

        let raw_html = "<div>Hello Widget</div>";
        let widget = tl::enums::MessageMedia::Widget(tl::types::MessageMediaWidget {
            is_copy: false,
            can_query: true,
            background_query: false,
            width: 320,
            height: 200,
            payload: raw_html.as_bytes().to_vec(),
            public_data: Some("{\"count\":42}".to_string()),
            public_data_hash: Some(123456),
            chat_data: Some("{\"theme\":\"dark\"}".to_string()),
            widget_id: Some(987654321),
        });

        let parsed = extract_media_fields(Some(&widget), 77);
        assert_eq!(parsed.media_type.as_deref(), Some("widget"));
        assert_eq!(parsed.media_width, Some(320));
        assert_eq!(parsed.media_height, Some(200));
        let mapped = parsed.widget.expect("mapped widget");
        assert_eq!(mapped.html, raw_html);
        assert_eq!(mapped.public_data.as_deref(), Some("{\"count\":42}"));
        assert_eq!(mapped.widget_id.as_deref(), Some("987654321"));
        assert_eq!(mapped.id.as_deref(), Some("987654321"));
        assert_eq!(mapped.can_query, Some(true));

        let mut gz = GzEncoder::new(Vec::new(), Compression::default());
        gz.write_all(b"<span>Gzipped Widget</span>").unwrap();
        let gz_bytes = gz.finish().unwrap();
        assert_eq!(decode_widget_payload_html(&gz_bytes), "<span>Gzipped Widget</span>");
    }

    #[test]
    fn test_map_bot_full_info_topic_sidebar() {
        let bot_user = tl::types::User {
            is_self: false,
            contact: false,
            mutual_contact: false,
            deleted: false,
            bot: true,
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
            premium: false,
            attach_menu_enabled: false,
            bot_can_edit: false,
            close_friend: false,
            stories_hidden: false,
            stories_unavailable: false,
            contact_require_premium: false,
            bot_business: false,
            bot_has_main_app: false,
            bot_forum_view: true,
            bot_forum_can_manage_topics: true,
            bot_can_manage_bots: false,
            bot_guestchat: false,
            bot_guard: false,
            bot_forum_sidebar: true,
            id: 424242,
            access_hash: Some(999),
            first_name: Some("TopicBot".to_string()),
            last_name: None,
            username: Some("topic_bot".to_string()),
            phone: None,
            photo: None,
            status: None,
            bot_info_version: Some(1),
            restriction_reason: None,
            bot_inline_placeholder: None,
            lang_code: None,
            emoji_status: None,
            usernames: None,
            stories_max_id: None,
            color: None,
            profile_color: None,
            bot_active_users: None,
            bot_verification_icon: None,
            send_paid_messages_stars: None,
            linked_community_id: None,
        };

        assert!(map_user_bot_forum_sidebar(&bot_user));
        let full_info = map_bot_full_info(Some(&bot_user), None, None);
        assert!(full_info.has_topic_sidebar);
        assert!(full_info.bot_forum_sidebar);
        assert_eq!(full_info.bot_forum_view, Some(true));
        assert_eq!(full_info.bot_forum_can_manage_topics, Some(true));
    }
}
