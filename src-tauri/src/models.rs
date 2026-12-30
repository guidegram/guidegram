use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::HashMap;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum ProxyType {
    Socks5,
    Http,
    Mtproto,
}

impl Default for ProxyType {
    fn default() -> Self {
        Self::Socks5
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct ProxyConfig {
    pub id: String,
    pub name: String,
    pub enabled: bool,
    #[serde(rename = "type")]
    pub proxy_type: ProxyType,
    pub host: String,
    pub port: u16,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub username: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub password: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub secret: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub ping_ms: Option<u64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub last_checked: Option<i64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub fail_count: Option<u32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub channel_source: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_auto_harvested: Option<bool>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct WarpStatus {
    pub enabled: bool,
    pub connected: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub client_ip: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub endpoint: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub ping_ms: Option<u64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub port: Option<u16>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub bytes_sent: Option<u64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub bytes_received: Option<u64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum AccountStatus {
    Connected,
    Connecting,
    Disconnected,
    NeedsAuth,
}

impl Default for AccountStatus {
    fn default() -> Self {
        Self::Disconnected
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct DeviceProfile {
    pub device_model: String,
    pub system_version: String,
    pub app_version: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub system_lang_code: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub lang_code: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct AccountInfo {
    pub id: String,
    pub phone: String,
    pub first_name: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub last_name: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub username: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub avatar_url: Option<String>,
    pub status: AccountStatus,
    pub unread_total: i32,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub proxy_config: Option<ProxyConfig>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_premium: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_bot: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub bot_token: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub photo_id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub session_string: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub device_profile: Option<DeviceProfile>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct MessageReactionItem {
    pub emoji: String,
    pub count: i32,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub chosen: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_paid: Option<bool>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct MessageEntityItem {
    #[serde(rename = "type")]
    pub entity_type: String,
    pub offset: i32,
    pub length: i32,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub url: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub language: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub document_id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub user_id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub unix_time: Option<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct PinnedMessageItem {
    pub id: i32,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub text: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub entities: Option<Vec<MessageEntityItem>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub sender_name: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub date: Option<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct UserStatusInfo {
    pub status: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub last_online: Option<i64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub next_offline: Option<i64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub by_me: Option<bool>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct DraftItem {
    pub text: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub date: Option<i64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub reply_to_msg_id: Option<i32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub entities: Option<Vec<MessageEntityItem>>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct DialogStickerRef {
    pub id: String,
    pub access_hash: String,
    pub file_reference_hex: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub alt: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct DialogItem {
    pub id: String,
    pub account_id: String,
    pub title: String,
    pub unread_count: i32,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub read_inbox_max_id: Option<i32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub read_outbox_max_id: Option<i32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub unread_mentions_count: Option<i32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub unread_senders_count: Option<i32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_muted: Option<bool>,
    pub is_user: bool,
    pub is_group: bool,
    pub is_channel: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_broadcast: Option<bool>,
    pub is_bot: bool,
    pub is_pinned: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_saved_messages: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub pinned_message: Option<PinnedMessageItem>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub can_send_messages: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_creator: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_admin: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub last_message_text: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub last_message_entities: Option<Vec<MessageEntityItem>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub last_message_date: Option<i64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub last_message_id: Option<i32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub last_message_is_outgoing: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub last_message_read: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub last_message_media_type: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub last_message_thumb: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub last_message_sticker: Option<DialogStickerRef>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub avatar_initials: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub avatar_url: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub photo_id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub username: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub folder_id: Option<i32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub custom_emoji_status_id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_premium: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_forum: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub bot_forum_sidebar: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub has_topic_sidebar: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_monoforum: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub linked_monoforum_id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub broadcast_messages_allowed: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_sponsored: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_sponsor_channel: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub access_hash: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub draft: Option<DraftItem>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_secret_chat: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub secret_chat_fingerprint: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub secret_chat_visual_emojis: Option<Vec<String>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub secret_chat_ttl: Option<i32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub history_ttl_period: Option<i32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub chat_theme: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub chat_wallpaper: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub user_status: Option<UserStatusInfo>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_contact: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_mutual_contact: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_my_peer: Option<bool>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct ReplyInfo {
    pub reply_to_msg_id: i32,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub sender_name: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub sender_id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub text: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub entities: Option<Vec<MessageEntityItem>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub media_type: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub media_thumbnail_url: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_voice: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_sticker: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub stripped_thumb: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct MessageEditRevision {
    pub text: String,
    pub date: i64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub entities: Option<Vec<MessageEntityItem>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub media_type: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub media_meta: Option<HashMap<String, Value>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub media_thumbnail_url: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub stripped_thumb: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct PollOptionItem {
    pub text: String,
    pub option: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub voters: Option<i32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub chosen: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub correct: Option<bool>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct PollItem {
    pub id: String,
    pub question: String,
    pub answers: Vec<PollOptionItem>,
    pub closed: bool,
    pub public_voters: bool,
    pub multiple_choice: bool,
    pub quiz: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub total_voters: Option<i32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub solution: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct ForwardInfo {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub from_id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub from_title: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub date: Option<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct ServiceActionData {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub actor_name: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub actor_id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub target_name: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub target_id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub title: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub period: Option<i32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub duration: Option<i32>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default, PartialEq, Eq)]
#[serde(rename_all = "camelCase", default)]
pub struct MessageWidgetPayload {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub widget_id: Option<String>,
    pub html: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub public_data: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub public_data_hash: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub chat_data: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub width: Option<i32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub height: Option<i32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub can_query: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub background_query: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_copy: Option<bool>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct MessageItem {
    pub id: i32,
    pub chat_id: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub chat_title: Option<String>,
    pub account_id: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub sender_id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub sender_name: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub sender_username: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub sender_avatar_url: Option<String>,
    pub text: String,
    pub date: i64,
    pub is_outgoing: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_read: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_forwarded: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub forward_from_name: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub forward_from_id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub saved_peer_id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub saved_peer_name: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub saved_peer_avatar_url: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub forward_info: Option<ForwardInfo>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub reply_to_msg_id: Option<i32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub reply_to: Option<ReplyInfo>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_sticker: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_voice: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_round_video: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub voice_waveform: Option<Vec<u32>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub reactions: Option<Vec<MessageReactionItem>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub grouped_id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub media_type: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub media_meta: Option<HashMap<String, Value>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub media_title: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub media_performer: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub paid_media_stars: Option<i64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub paid_media_count: Option<i32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub poll: Option<PollItem>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub media_url: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub media_thumbnail_url: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub stripped_thumb: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub media_file_name: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub media_file_size: Option<u64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub media_duration: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub media_width: Option<u32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub media_height: Option<u32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub media_mime_type: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub media_file_path: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub web_page: Option<Value>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub entities: Option<Vec<MessageEntityItem>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub post_author: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub sender_rank: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub views: Option<i32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub forwards: Option<i32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub ttl_seconds: Option<i32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_silent: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_mention: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_channel_post: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub sender_emoji_status_id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub sender_color: Option<i32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub sender_is_premium: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub reply_markup: Option<Value>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub rich_message: Option<Value>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub widget: Option<MessageWidgetPayload>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_deleted_locally: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub deleted_at: Option<i64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub edit_date: Option<i64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub edit_history: Option<Vec<MessageEditRevision>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub transcription: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_transcribing: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_service: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub action_type: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub action_data: Option<ServiceActionData>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct AutoDownloadPeers {
    pub contacts: bool,
    pub private_chats: bool,
    pub groups: bool,
    pub channels: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct AutoDownloadNetworkRule {
    pub photos: bool,
    #[serde(rename = "maxPhotoSizeMB")]
    pub max_photo_size_mb: i32,
    pub videos: bool,
    #[serde(rename = "maxVideoSizeMB")]
    pub max_video_size_mb: i32,
    pub files: bool,
    #[serde(rename = "maxFileSizeMB")]
    pub max_file_size_mb: i32,
    pub voice: bool,
    pub auto_play_gifs: bool,
    pub auto_play_videos: bool,
    pub peers: AutoDownloadPeers,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct NetworkProfilesConfig {
    pub active_profile: String,
    pub cellular: AutoDownloadNetworkRule,
    pub wifi: AutoDownloadNetworkRule,
    pub roaming: AutoDownloadNetworkRule,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct AutoDownloadConfig {
    pub enabled: bool,
    pub photos_in_private: bool,
    pub photos_in_groups: bool,
    pub photos_in_channels: bool,
    pub videos_in_private: bool,
    pub videos_in_groups: bool,
    pub videos_in_channels: bool,
    pub files_in_private: bool,
    pub files_in_groups: bool,
    pub files_in_channels: bool,
    #[serde(rename = "maxPhotoSizeMB")]
    pub max_photo_size_mb: i32,
    #[serde(rename = "maxVideoSizeMB")]
    pub max_video_size_mb: i32,
    #[serde(rename = "maxFileSizeMB")]
    pub max_file_size_mb: i32,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub active_network_profile: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub network_profiles: Option<NetworkProfilesConfig>,
}

impl Default for AutoDownloadConfig {
    fn default() -> Self {
        Self {
            enabled: true,
            photos_in_private: true,
            photos_in_groups: true,
            photos_in_channels: false,
            videos_in_private: false,
            videos_in_groups: false,
            videos_in_channels: false,
            files_in_private: false,
            files_in_groups: false,
            files_in_channels: false,
            max_photo_size_mb: 5,
            max_video_size_mb: 10,
            max_file_size_mb: 5,
            active_network_profile: Some("wifi".to_string()),
            network_profiles: Some(NetworkProfilesConfig {
                active_profile: "wifi".to_string(),
                cellular: AutoDownloadNetworkRule {
                    photos: true,
                    max_photo_size_mb: 10,
                    videos: false,
                    max_video_size_mb: 5,
                    files: false,
                    max_file_size_mb: 1,
                    voice: true,
                    auto_play_gifs: false,
                    auto_play_videos: false,
                    peers: AutoDownloadPeers {
                        contacts: true,
                        private_chats: true,
                        groups: false,
                        channels: false,
                    },
                },
                wifi: AutoDownloadNetworkRule {
                    photos: true,
                    max_photo_size_mb: 10,
                    videos: true,
                    max_video_size_mb: 15,
                    files: true,
                    max_file_size_mb: 3,
                    voice: true,
                    auto_play_gifs: true,
                    auto_play_videos: true,
                    peers: AutoDownloadPeers {
                        contacts: true,
                        private_chats: true,
                        groups: true,
                        channels: false,
                    },
                },
                roaming: AutoDownloadNetworkRule {
                    photos: false,
                    max_photo_size_mb: 1,
                    videos: false,
                    max_video_size_mb: 1,
                    files: false,
                    max_file_size_mb: 1,
                    voice: false,
                    auto_play_gifs: false,
                    auto_play_videos: false,
                    peers: AutoDownloadPeers {
                        contacts: false,
                        private_chats: false,
                        groups: false,
                        channels: false,
                    },
                },
            }),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct McpServerConfig {
    pub enabled: bool,
    pub port: u16,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub token: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub allowed_chat_ids: Option<Vec<String>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub default_download_dir: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub auto_start_with_app: Option<bool>,
}

impl Default for McpServerConfig {
    fn default() -> Self {
        Self {
            enabled: true,
            port: 39527,
            token: None,
            allowed_chat_ids: Some(Vec::new()),
            default_download_dir: None,
            auto_start_with_app: Some(true),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct AppConfig {
    pub api_id: i32,
    pub api_hash: String,
    pub ghost_mode: bool,
    pub theme: String,
    pub accounts: Vec<AccountInfo>,
    pub proxies: Vec<ProxyConfig>,
    pub close_action: String,
    pub remember_close_action: bool,
    pub show_chat_id: bool,
    pub show_message_id: bool,
    pub show_seconds: bool,
    pub show_sender_avatar: bool,
    pub quick_forward_to_saved: bool,
    pub always_delete_both: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub keep_deleted_messages_locally: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub audit_track_deleted_private: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub audit_track_edited_private: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub audit_track_deleted_groups: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub audit_track_edited_groups: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub audit_track_deleted_channels: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub audit_track_edited_channels: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub audit_max_tracked_groups: Option<u32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub audit_max_tracked_channels: Option<u32>,
    pub mark_all_read_enabled: bool,
    pub copy_callback_data: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub disable_animations: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub composer_send_animation: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub enable_thanos_dust: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub suppress_link_warning: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub anti_fingerprinting: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub auto_connect_on_vpn_drop: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub auto_download: Option<AutoDownloadConfig>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub notifications_enabled: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub sound_enabled: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub notification_tone: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub notification_position: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub notification_max_stack: Option<u32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub notification_private_chats: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub notification_groups: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub notification_channels: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub notification_privacy_mode: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub notification_quick_reply: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub notification_batching: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub notification_vibrate: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub notification_flash_taskbar: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub downloads_path: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub always_ask_download_path: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub chat_font_size: Option<u32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub bubble_radius: Option<u32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub bubble_padding: Option<u32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub activity_tracker_enabled: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub profile_change_auditor_enabled: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub activity_retention_period: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub ignored_user_tracking_ids: Option<Vec<String>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub profile_audit_interaction_range: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub profile_audit_scan_on_online: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub profile_audit_contacts_only: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub mcp: Option<McpServerConfig>,
}

impl Default for AppConfig {
    fn default() -> Self {
        Self {
            api_id: 2040,
            api_hash: "b18441a1ff607e10a989891a5462e627".to_string(),
            ghost_mode: false,
            theme: "dark".to_string(),
            accounts: Vec::new(),
            proxies: Vec::new(),
            close_action: "ask".to_string(),
            remember_close_action: false,
            show_chat_id: true,
            show_message_id: true,
            show_seconds: true,
            show_sender_avatar: true,
            quick_forward_to_saved: true,
            always_delete_both: true,
            keep_deleted_messages_locally: Some(true),
            audit_track_deleted_private: Some(true),
            audit_track_edited_private: Some(true),
            audit_track_deleted_groups: Some(true),
            audit_track_edited_groups: Some(true),
            audit_track_deleted_channels: Some(false),
            audit_track_edited_channels: Some(false),
            audit_max_tracked_groups: Some(25),
            audit_max_tracked_channels: Some(10),
            mark_all_read_enabled: true,
            copy_callback_data: true,
            disable_animations: Some(false),
            composer_send_animation: Some(true),
            enable_thanos_dust: Some(false),
            suppress_link_warning: Some(false),
            anti_fingerprinting: Some(true),
            auto_connect_on_vpn_drop: Some(true),
            auto_download: Some(AutoDownloadConfig::default()),
            notifications_enabled: Some(true),
            sound_enabled: Some(true),
            notification_tone: Some("classic".to_string()),
            notification_position: Some("bottom-right".to_string()),
            notification_max_stack: Some(3),
            notification_private_chats: Some(true),
            notification_groups: Some(true),
            notification_channels: Some(false),
            notification_privacy_mode: Some("full".to_string()),
            notification_quick_reply: Some(true),
            notification_batching: Some(true),
            notification_vibrate: Some(true),
            notification_flash_taskbar: Some(true),
            downloads_path: None,
            always_ask_download_path: Some(false),
            chat_font_size: Some(14),
            bubble_radius: Some(16),
            bubble_padding: Some(10),
            activity_tracker_enabled: Some(true),
            profile_change_auditor_enabled: Some(true),
            activity_retention_period: Some("30d".to_string()),
            ignored_user_tracking_ids: Some(Vec::new()),
            profile_audit_interaction_range: Some("180d".to_string()),
            profile_audit_scan_on_online: Some(true),
            profile_audit_contacts_only: Some(false),
            mcp: Some(McpServerConfig::default()),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct ChatPermissionsMatrix {
    pub send_messages: bool,
    pub send_media: bool,
    pub send_stickers: bool,
    pub send_polls: bool,
    pub embed_links: bool,
    pub invite_users: bool,
    pub pin_messages: bool,
    pub change_info: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct ChatParticipantSummary {
    pub id: String,
    pub name: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub username: Option<String>,
    pub role: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub custom_title: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub avatar_url: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct ChatBotInfo {
    pub is_bot: bool,
    pub privacy_mode: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub commands: Option<Vec<Value>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub menu_button: Option<Value>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct BotFullInfo {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub user_id: Option<String>,
    pub name: String,
    pub about: String,
    pub description: String,
    pub has_topic_sidebar: bool,
    pub bot_forum_sidebar: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub bot_forum_view: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub bot_forum_can_manage_topics: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub can_manage_bots: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub bot_guestchat: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub bot_guard: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub commands: Option<Vec<Value>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub menu_button: Option<Value>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub profile_widget: Option<MessageWidgetPayload>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct ChatDetails {
    pub id: String,
    pub title: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub first_name: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub last_name: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub phone: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub username: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub about: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub members_count: Option<i32>,
    pub is_channel: bool,
    pub is_group: bool,
    pub is_user: bool,
    pub is_bot: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_contact: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_mutual_contact: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub participants_count: Option<i32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_blocked: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub avatar_url: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub verified: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub fake: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub scam: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub notifications_enabled: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub pinned_message: Option<PinnedMessageItem>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub pinned_messages: Option<Vec<PinnedMessageItem>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub can_send_messages: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub can_delete_messages: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_creator: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_admin: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub can_manage_calls: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub can_manage_topics: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub can_view_admin_log: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub permissions_matrix: Option<ChatPermissionsMatrix>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub participants: Option<Vec<ChatParticipantSummary>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub bot_info: Option<ChatBotInfo>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub bot_forum_sidebar: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub has_topic_sidebar: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub custom_emoji_status_id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_premium: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub personal_channel_id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub personal_channel_title: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub stargifts_count: Option<i32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub birthday: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_broadcast: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_supergroup: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_forum: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_monoforum: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub linked_monoforum_id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub broadcast_messages_allowed: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub can_manage_direct_messages: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_muted: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub available_reactions: Option<Vec<String>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub can_react_with_stars: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub has_group_call: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub group_call_id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub group_call_access_hash: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub group_call_participants_count: Option<i32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub can_manage_members: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub can_promote_members: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub can_change_info: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub can_set_description: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub can_ban_members: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub can_add_members: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub can_set_slow_mode: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub can_manage_join_requests: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub can_edit_permissions: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub default_restrictions: Option<Value>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub slow_mode_seconds: Option<i32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub join_requests_enabled: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub linked_chat_id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub linked_chat_title: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub has_discussion_group: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub anti_spam_enabled: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub can_toggle_anti_spam: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub slowmode_next_send_date: Option<i64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_secret_chat: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub secret_chat_fingerprint: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub secret_chat_visual_emojis: Option<Vec<String>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub secret_chat_ttl: Option<i32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub secret_chat_state: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub history_ttl_period: Option<i32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub default_history_ttl: Option<i32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub chat_theme: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub chat_wallpaper: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub user_status: Option<UserStatusInfo>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub migrated_from_chat_id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub migrated_from_max_id: Option<i32>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct CloudFolderItem {
    pub id: i32,
    pub title: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub emoticon: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub unread_count: Option<i32>,
    pub include_peer_ids: Vec<String>,
    pub exclude_peer_ids: Vec<String>,
    pub pinned_peer_ids: Vec<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub contacts: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub non_contacts: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub groups: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub broadcasts: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub bots: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub exclude_muted: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub exclude_read: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub exclude_archived: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub color: Option<i32>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct ContactItem {
    pub id: String,
    pub first_name: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub last_name: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub phone: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub username: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub avatar_url: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub user_status: Option<UserStatusInfo>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct ForumTopicItem {
    pub id: i32,
    pub title: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub icon_color: Option<i32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub icon_emoji_id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub top_message_id: Option<i32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub read_inbox_max_id: Option<i32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub unread_count: Option<i32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_closed: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_hidden: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_pinned: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub date: Option<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct StickerItem {
    pub id: String,
    pub access_hash: String,
    pub file_reference_hex: String,
    pub mime_type: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub dc_id: Option<i32>,
    pub emoticon: String,
    pub is_animated: bool,
    pub is_video: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub width: Option<u32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub height: Option<u32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub thumbnail_url: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct StickerSetItem {
    pub id: String,
    pub access_hash: String,
    pub title: String,
    pub short_name: String,
    pub count: i32,
    pub stickers: Vec<StickerItem>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_emoji: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub thumbnail_url: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub thumb_document_id: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct ActiveStoryPeer {
    pub peer_id: String,
    pub title: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub username: Option<String>,
    pub max_story_id: i32,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub max_read_id: Option<i32>,
    pub story_count: i32,
    pub has_unread: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_self: Option<bool>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct ActiveStoriesResult {
    pub peers: Vec<ActiveStoryPeer>,
    pub total_count: i32,
    pub has_more: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct StoryItemPayload {
    pub id: i32,
    pub date: i64,
    pub expire_date: i64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub caption: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub media_url: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub thumbnail_url: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_video: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub media_type: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub has_photo: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub has_video: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_pinned: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_public: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_out: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub privacy: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub forbid_forwards: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub views_count: Option<i32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub forwards_count: Option<i32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub reactions_count: Option<i32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub has_viewers: Option<bool>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct PeerStoriesPayload {
    pub peer_id: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub max_read_id: Option<i32>,
    pub stories: Vec<StoryItemPayload>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct ChannelBoostStatus {
    pub level: i32,
    pub boosts: i32,
    pub current_level_boosts: i32,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub next_level_boosts: Option<i32>,
    pub boost_url: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub my_boost: Option<bool>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct TwoFactorStatus {
    pub has_password: bool,
    pub has_recovery: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub hint: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub email_pattern: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct MyFullProfile {
    pub id: String,
    pub first_name: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub last_name: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub username: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub phone: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub bio: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub avatar_url: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_premium: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub custom_emoji_status_id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub personal_channel_id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub personal_channel_title: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub personal_channel_username: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub chat_automation_bot: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub stargifts_count: Option<i32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub birthday: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub name_color: Option<i32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub blocked_count: Option<i32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub active_sessions_count: Option<i32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub has_two_step_auth: Option<bool>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct PrivacySecuritySettings {
    pub two_step_verification: bool,
    pub auto_delete_messages: String,
    pub local_passcode: bool,
    pub passkeys: bool,
    pub blocked_users_count: i32,
    pub connected_websites_count: i32,
    pub active_sessions_count: i32,
    pub phone_number_privacy: String,
    pub last_seen_privacy: String,
    pub profile_photos_privacy: String,
    pub forwarded_messages_privacy: String,
    pub calls_privacy: String,
    pub voice_messages_privacy: String,
    pub messages_privacy: String,
    pub birthday_privacy: String,
    pub gifts_privacy: String,
    pub bio_privacy: String,
    pub saved_music_privacy: String,
    pub invites_privacy: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct SharedMediaItem {
    pub id: i32,
    pub chat_id: String,
    pub account_id: String,
    pub date: i64,
    #[serde(rename = "type")]
    pub item_type: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub caption: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub text: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub file_name: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub file_size: Option<u64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub mime_type: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub thumbnail_url: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub url: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub title: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub description: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub performer: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub duration: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub media_obj: Option<Value>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct SharedMediaResponse {
    pub items: Vec<SharedMediaItem>,
    pub total_count: i32,
    pub next_offset_id: i32,
    pub has_more: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct AdminLogItem {
    pub id: String,
    pub date: i64,
    pub user_id: String,
    pub user_name: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub user_avatar_url: Option<String>,
    pub action_type: String,
    pub action_title: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub action_description: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub prev_value: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub new_value: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct AdminLogResponse {
    pub events: Vec<AdminLogItem>,
    pub has_more: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct BusinessWorkHoursItem {
    pub start_minute: i32,
    pub end_minute: i32,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct BusinessWorkHours {
    pub timezone_id: String,
    pub weekly_open: Vec<BusinessWorkHoursItem>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub open_now: Option<bool>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct BusinessLocation {
    pub address: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub lat: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub long: Option<f64>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct BusinessIntro {
    pub title: String,
    pub description: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct BusinessChatLink {
    pub link: String,
    pub message: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub title: Option<String>,
    pub views: i32,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub slug: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct BusinessProfile {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub work_hours: Option<BusinessWorkHours>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub location: Option<BusinessLocation>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub intro: Option<BusinessIntro>,
    pub links: Vec<BusinessChatLink>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct StarsStatusPayload {
    pub balance: i64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub subscriptions: Option<Vec<Value>>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct StarsTransactionItem {
    pub id: String,
    pub stars: i64,
    pub date: i64,
    pub title: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub description: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_refund: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_pending: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_failed: Option<bool>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct GroupCallInfo {
    pub id: String,
    pub access_hash: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub title: Option<String>,
    pub participants_count: i32,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub can_change_join_muted: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub join_muted: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub can_start_video: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub rtmp_stream: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub version: Option<i32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub schedule_date: Option<i64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub record_start_date: Option<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct GroupCallParticipantItem {
    pub id: String,
    pub name: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub username: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub avatar_url: Option<String>,
    pub is_muted: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_self: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub can_self_unmute: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub volume: Option<i32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub raised_hand: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub has_video: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub has_presentation: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub just_joined: Option<bool>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct UpdateInfo {
    pub current_version: String,
    pub latest_version: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub release_notes: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub download_url: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub published_at: Option<String>,
    pub has_update: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_mandatory: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_security_update: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub severity: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct UpdateProgress {
    pub percent: f64,
    pub transferred_bytes: u64,
    pub total_bytes: u64,
    pub stage: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct CacheStats {
    pub total_bytes: u64,
    pub formatted_size: String,
    pub files_count: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct ShieldVaultDeletedSummary {
    pub id: i32,
    pub text: String,
    pub date: i64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub deleted_at: Option<i64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub sender_name: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub media_type: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct ShieldVaultChatSummary {
    pub chat_id: String,
    pub deleted_count: u64,
    pub edited_count: u64,
    pub estimated_bytes: u64,
    pub deleted_messages: Vec<ShieldVaultDeletedSummary>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct ShieldVaultSummary {
    pub total_deleted_count: u64,
    pub total_edited_count: u64,
    pub estimated_disk_bytes: u64,
    pub estimated_ram_bytes: u64,
    pub chats: Vec<ShieldVaultChatSummary>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct ShieldAuditStats {
    pub total_deleted: u64,
    pub total_edits: u64,
    pub total_chats: u64,
    pub disk_size_bytes: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct PreparedExportResult {
    pub session_token: String,
    pub pin: String,
    pub expires_at: i64,
    pub account_count: usize,
    pub chunks: Vec<String>,
    pub total_chunks: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct ExportedAccountPayload {
    pub id: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub phone: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub first_name: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub last_name: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub username: Option<String>,
    pub session_string: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_bot: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub proxy: Option<ProxyConfig>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct PasscodeStatus {
    pub is_passcode_set: bool,
    pub is_locked: bool,
    pub auto_lock_minutes: u32,
    pub failed_attempts: u32,
    pub is_rate_limited: bool,
    pub rate_limited_until_ms: Option<u64>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct BootstrapPayload {
    pub accounts: Vec<AccountInfo>,
    pub config: AppConfig,
    pub active_account_id: Option<String>,
    pub cached_dialogs: Vec<DialogItem>,
    pub passcode_status: PasscodeStatus,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct PortableLocatorInfo {
    pub executable_path: String,
    pub data_path: String,
    pub version: String,
    pub last_seen: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct UserActivitySession {
    pub id: String,
    pub start_time: i64,
    pub end_time: i64,
    pub duration_seconds: i64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_approximate: Option<bool>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct AppUptimeInterval {
    pub start: i64,
    pub end: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct UserActivityStats {
    pub user_id: String,
    pub current_status: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub last_seen_timestamp: Option<i64>,
    pub total_online_seconds_today: i64,
    pub total_online_seconds_week: i64,
    pub total_sessions_today: i64,
    pub sessions: Vec<UserActivitySession>,
    pub hourly_distribution: Vec<i64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub hourly_duration_seconds: Option<Vec<i64>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub app_uptime_intervals: Option<Vec<AppUptimeInterval>>,
    pub tracking_enabled: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct ContactChangeEvent {
    pub id: String,
    pub account_id: String,
    pub user_id: String,
    pub timestamp: i64,
    pub change_type: String,
    pub title: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub old_value: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub new_value: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub old_photo_url: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub new_photo_url: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_mutual_contact: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_my_contact: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub user_name: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub user_username: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub user_avatar_url: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct ContactOnlineSessionItem {
    pub id: String,
    pub user_id: String,
    pub user_name: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub user_username: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub avatar_url: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_mutual_contact: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_contact: Option<bool>,
    pub start_time: i64,
    pub end_time: i64,
    pub duration_seconds: i64,
    pub is_current_session: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct AccountOnlineTimelineUser {
    pub user_id: String,
    pub user_name: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub user_username: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub avatar_url: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_mutual_contact: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_contact: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub last_seen: Option<i64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub current_status: Option<String>,
    pub total_online_today: i64,
    pub session_count_today: i64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub last_online_timestamp: Option<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct TimeRange {
    pub start: i64,
    pub end: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct AccountOnlineTimelineData {
    pub sessions: Vec<ContactOnlineSessionItem>,
    pub users: Vec<AccountOnlineTimelineUser>,
    pub time_range: TimeRange,
}
