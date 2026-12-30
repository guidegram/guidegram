use crate::models::{MessageItem, StickerItem, StickerSetItem};
use crate::mtproto::client_pool::MtprotoPool;
use crate::mtproto::mappers::{extract_stripped_thumb_from_document, stripped_thumb_to_data_url};
use grammers_tl_types as tl;

fn extract_thumb_from_set(set: &tl::types::StickerSet) -> Option<String> {
    let thumbs = set.thumbs.as_ref()?;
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
    None
}

fn map_sticker_set_meta(
    pool: &MtprotoPool,
    account_id: &str,
    set: tl::types::StickerSet,
    force_emoji: bool,
) -> StickerSetItem {
    if let Some(thumb_doc_id) = set.thumb_document_id {
        let dummy = tl::types::Document {
            id: thumb_doc_id,
            access_hash: 0,
            file_reference: Vec::new(),
            date: 0,
            mime_type: String::new(),
            size: 0,
            thumbs: None,
            video_thumbs: None,
            dc_id: set.thumb_dc_id.unwrap_or(0),
            attributes: Vec::new(),
        };
        pool.record_sticker_doc_meta(account_id, &dummy, Some(set.id), Some(set.access_hash));
    }

    let thumbnail_url = extract_thumb_from_set(&set);
    StickerSetItem {
        id: set.id.to_string(),
        access_hash: set.access_hash.to_string(),
        title: set.title,
        short_name: set.short_name,
        count: set.count,
        stickers: Vec::new(),
        is_emoji: Some(force_emoji || set.emojis),
        thumbnail_url,
        thumb_document_id: set.thumb_document_id.map(|id| id.to_string()),
    }
}

fn map_document_to_sticker_item(
    pool: &MtprotoPool,
    account_id: &str,
    doc_enum: &tl::enums::Document,
    set_id: Option<i64>,
    set_access_hash: Option<i64>,
) -> Option<StickerItem> {
    let tl::enums::Document::Document(doc) = doc_enum else {
        return None;
    };
    pool.record_sticker_doc_meta(account_id, doc, set_id, set_access_hash);

    let mut emoticon = String::new();
    let mut width = None;
    let mut height = None;
    for attr in &doc.attributes {
        match attr {
            tl::enums::DocumentAttribute::Sticker(s) => {
                if emoticon.is_empty() {
                    emoticon = s.alt.clone();
                }
            }
            tl::enums::DocumentAttribute::CustomEmoji(ce) => {
                if emoticon.is_empty() {
                    emoticon = ce.alt.clone();
                }
            }
            tl::enums::DocumentAttribute::ImageSize(sz) => {
                width = Some(sz.w.max(0) as u32);
                height = Some(sz.h.max(0) as u32);
            }
            tl::enums::DocumentAttribute::Video(v) => {
                if width.is_none() {
                    width = Some(v.w.max(0) as u32);
                    height = Some(v.h.max(0) as u32);
                }
            }
            _ => {}
        }
    }

    Some(StickerItem {
        id: doc.id.to_string(),
        access_hash: doc.access_hash.to_string(),
        file_reference_hex: hex::encode(&doc.file_reference),
        mime_type: doc.mime_type.clone(),
        dc_id: Some(doc.dc_id),
        emoticon,
        is_animated: doc.mime_type == "application/x-tgsticker",
        is_video: doc.mime_type == "video/webm" || doc.mime_type == "video/mp4",
        width,
        height,
        thumbnail_url: extract_stripped_thumb_from_document(doc_enum),
    })
}

pub async fn get_installed_stickers(
    pool: &MtprotoPool,
    account_id: &str,
) -> Result<Vec<StickerSetItem>, String> {
    let client = pool.get_connected_client(account_id)?;
    let res = client
        .invoke(&tl::functions::messages::GetAllStickers { hash: 0 })
        .await
        .map_err(|e| format!("messages.getAllStickers failed: {e}"))?;

    match res {
        tl::enums::messages::AllStickers::NotModified => Ok(Vec::new()),
        tl::enums::messages::AllStickers::Stickers(s) => Ok(s
            .sets
            .into_iter()
            .map(|tl::enums::StickerSet::Set(set)| map_sticker_set_meta(pool, account_id, set, false))
            .collect()),
    }
}

pub async fn get_installed_emojis(
    pool: &MtprotoPool,
    account_id: &str,
) -> Result<Vec<StickerSetItem>, String> {
    let client = pool.get_connected_client(account_id)?;
    let res = client
        .invoke(&tl::functions::messages::GetEmojiStickers { hash: 0 })
        .await
        .map_err(|e| format!("messages.getEmojiStickers failed: {e}"))?;

    match res {
        tl::enums::messages::AllStickers::NotModified => Ok(Vec::new()),
        tl::enums::messages::AllStickers::Stickers(s) => Ok(s
            .sets
            .into_iter()
            .map(|tl::enums::StickerSet::Set(set)| map_sticker_set_meta(pool, account_id, set, true))
            .collect()),
    }
}

pub async fn get_stickerset(
    pool: &MtprotoPool,
    account_id: &str,
    set_id: &str,
    access_hash: &str,
) -> Result<Option<StickerSetItem>, String> {
    let client = pool.get_connected_client(account_id)?;
    let sid = set_id
        .trim()
        .parse::<i64>()
        .map_err(|_| format!("Invalid stickerset id: {set_id}"))?;
    let ah = access_hash.trim().parse::<i64>().unwrap_or(0);

    let res = client
        .invoke(&tl::functions::messages::GetStickerSet {
            stickerset: tl::enums::InputStickerSet::Id(tl::types::InputStickerSetId {
                id: sid,
                access_hash: ah,
            }),
            hash: 0,
        })
        .await
        .map_err(|e| format!("messages.getStickerSet failed: {e}"))?;

    match res {
        tl::enums::messages::StickerSet::NotModified => Ok(None),
        tl::enums::messages::StickerSet::Set(ss) => {
            let tl::enums::StickerSet::Set(set) = ss.set;
            let resolved_id = set.id;
            let resolved_ah = set.access_hash;
            let stickers: Vec<StickerItem> = ss
                .documents
                .iter()
                .filter_map(|d| {
                    map_document_to_sticker_item(pool, account_id, d, Some(resolved_id), Some(resolved_ah))
                })
                .collect();
            let mut item = map_sticker_set_meta(pool, account_id, set, false);
            if item.thumbnail_url.is_none() {
                item.thumbnail_url = stickers.first().and_then(|s| s.thumbnail_url.clone());
            }
            item.stickers = stickers;
            Ok(Some(item))
        }
    }
}

pub async fn install_stickerset(
    pool: &MtprotoPool,
    account_id: &str,
    set_id: &str,
    access_hash: &str,
    archived: bool,
) -> Result<bool, String> {
    let client = pool.get_connected_client(account_id)?;
    let sid = set_id
        .trim()
        .parse::<i64>()
        .map_err(|_| format!("Invalid stickerset id: {set_id}"))?;
    let ah = access_hash.trim().parse::<i64>().unwrap_or(0);

    client
        .invoke(&tl::functions::messages::InstallStickerSet {
            stickerset: tl::enums::InputStickerSet::Id(tl::types::InputStickerSetId {
                id: sid,
                access_hash: ah,
            }),
            archived,
        })
        .await
        .map_err(|e| format!("messages.installStickerSet failed: {e}"))?;
    Ok(true)
}

pub async fn uninstall_stickerset(
    pool: &MtprotoPool,
    account_id: &str,
    set_id: &str,
    access_hash: &str,
) -> Result<bool, String> {
    let client = pool.get_connected_client(account_id)?;
    let sid = set_id
        .trim()
        .parse::<i64>()
        .map_err(|_| format!("Invalid stickerset id: {set_id}"))?;
    let ah = access_hash.trim().parse::<i64>().unwrap_or(0);

    client
        .invoke(&tl::functions::messages::UninstallStickerSet {
            stickerset: tl::enums::InputStickerSet::Id(tl::types::InputStickerSetId {
                id: sid,
                access_hash: ah,
            }),
        })
        .await
        .map_err(|e| format!("messages.uninstallStickerSet failed: {e}"))
}

pub async fn get_recent_stickers(
    pool: &MtprotoPool,
    account_id: &str,
    attached: bool,
) -> Result<Vec<StickerItem>, String> {
    let client = pool.get_connected_client(account_id)?;
    let res = client
        .invoke(&tl::functions::messages::GetRecentStickers { attached, hash: 0 })
        .await
        .map_err(|e| format!("messages.getRecentStickers failed: {e}"))?;

    match res {
        tl::enums::messages::RecentStickers::NotModified => Ok(Vec::new()),
        tl::enums::messages::RecentStickers::Stickers(rs) => Ok(rs
            .stickers
            .iter()
            .filter_map(|d| map_document_to_sticker_item(pool, account_id, d, None, None))
            .collect()),
    }
}

pub async fn send_sticker(
    pool: &MtprotoPool,
    account_id: &str,
    chat_id: &str,
    sticker_id: &str,
    access_hash: &str,
    file_reference_hex: Option<&str>,
    reply_to_msg_id: Option<i32>,
) -> Result<MessageItem, String> {
    let client = pool.get_connected_client(account_id)?;
    let peer = pool.resolve_input_peer(account_id, chat_id).await?;
    let doc_id = sticker_id
        .trim()
        .parse::<i64>()
        .map_err(|_| format!("Invalid sticker_id: {sticker_id}"))?;
    let ah = access_hash.trim().parse::<i64>().unwrap_or(0);
    let file_ref = file_reference_hex
        .and_then(|h| hex::decode(h.trim()).ok())
        .unwrap_or_default();
    let random_id = rand::random::<i64>().abs().max(1);

    let reply_to = reply_to_msg_id.filter(|&id| id > 0).map(|id| {
        tl::enums::InputReplyTo::Message(tl::types::InputReplyToMessage {
            reply_to_msg_id: id,
            top_msg_id: None,
            reply_to_peer_id: None,
            quote_text: None,
            quote_entities: None,
            quote_offset: None,
            monoforum_peer_id: None,
            todo_item_id: None,
            poll_option: None,
            quote_rich: None,
        })
    });

    let res = client
        .invoke(&tl::functions::messages::SendMedia {
            silent: false,
            background: false,
            clear_draft: false,
            noforwards: false,
            update_stickersets_order: false,
            invert_media: false,
            allow_paid_floodskip: false,
            peer,
            reply_to,
            media: tl::enums::InputMedia::Document(tl::types::InputMediaDocument {
                spoiler: false,
                id: tl::enums::InputDocument::Document(tl::types::InputDocument {
                    id: doc_id,
                    access_hash: ah,
                    file_reference: file_ref,
                }),
                video_cover: None,
                video_timestamp: None,
                ttl_seconds: None,
                query: None,
            }),
            message: String::new(),
            random_id,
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
        .map_err(|e| format!("messages.sendMedia (sticker) failed: {e}"))?;

    let msg_id = match &res {
        tl::enums::Updates::UpdateShortSentMessage(u) => u.id,
        tl::enums::Updates::UpdateShortMessage(u) => u.id,
        tl::enums::Updates::UpdateShortChatMessage(u) => u.id,
        tl::enums::Updates::Updates(u) => u
            .updates
            .iter()
            .find_map(|upd| match upd {
                tl::enums::Update::MessageId(m) => Some(m.id),
                tl::enums::Update::NewMessage(m) => Some(m.message.id()),
                tl::enums::Update::NewChannelMessage(m) => Some(m.message.id()),
                _ => None,
            })
            .unwrap_or(0),
        tl::enums::Updates::Combined(u) => u
            .updates
            .iter()
            .find_map(|upd| match upd {
                tl::enums::Update::MessageId(m) => Some(m.id),
                tl::enums::Update::NewMessage(m) => Some(m.message.id()),
                tl::enums::Update::NewChannelMessage(m) => Some(m.message.id()),
                _ => None,
            })
            .unwrap_or(0),
        _ => 0,
    };

    Ok(MessageItem {
        id: msg_id,
        chat_id: chat_id.to_string(),
        account_id: account_id.to_string(),
        text: String::new(),
        date: chrono::Utc::now().timestamp(),
        is_outgoing: true,
        is_sticker: Some(true),
        media_type: Some("sticker".to_string()),
        ..Default::default()
    })
}

pub async fn search_stickers(
    pool: &MtprotoPool,
    account_id: &str,
    query: &str,
    emoticon: Option<&str>,
    emojis: bool,
    offset: Option<i32>,
    limit: Option<i32>,
) -> Result<Vec<StickerItem>, String> {
    let client = pool.get_connected_client(account_id)?;
    let res = client
        .invoke(&tl::functions::messages::SearchStickers {
            emojis,
            q: query.trim().to_string(),
            emoticon: emoticon.unwrap_or("").to_string(),
            lang_code: vec!["en".to_string()],
            offset: offset.unwrap_or(0),
            limit: limit.unwrap_or(40).clamp(1, 100),
            hash: 0,
        })
        .await
        .map_err(|e| format!("messages.searchStickers failed: {e}"))?;

    match res {
        tl::enums::messages::FoundStickers::NotModified(_) => Ok(Vec::new()),
        tl::enums::messages::FoundStickers::Stickers(fs) => Ok(fs
            .stickers
            .iter()
            .filter_map(|d| map_document_to_sticker_item(pool, account_id, d, None, None))
            .collect()),
    }
}
