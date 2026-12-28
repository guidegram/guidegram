use crate::models::{DraftItem, MessageEntityItem};
use crate::mtproto::client_pool::MtprotoPool;
use crate::mtproto::mappers::{self, map_tl_draft, peer_id_from_tl_peer, to_tl_entities};
use crate::storage::dialogs_repo;
use grammers_tl_types as tl;
use serde_json::json;
use std::collections::HashMap;

pub async fn save_draft(
    pool: &MtprotoPool,
    account_id: &str,
    chat_id: &str,
    message: &str,
    reply_to_msg_id: Option<i32>,
    entities: Option<&[MessageEntityItem]>,
) -> Result<bool, String> {
    let client = pool.get_connected_client(account_id)?;
    let input_peer = pool.resolve_input_peer(account_id, chat_id).await?;
    let tl_entities = entities.map(to_tl_entities).filter(|v| !v.is_empty());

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
        .invoke(&tl::functions::messages::SaveDraft {
            no_webpage: false,
            invert_media: false,
            reply_to,
            peer: input_peer,
            message: message.to_string(),
            entities: tl_entities,
            media: None,
            effect: None,
            suggested_post: None,
            rich_message: None,
        })
        .await;

    if let Err(err) = res {
        let msg = err.to_string();
        if msg.contains("CHAT_ADMIN_REQUIRED")
            || msg.contains("CHANNEL_INVALID")
            || msg.contains("CHANNEL_PRIVATE")
            || msg.contains("USER_BANNED_IN_CHANNEL")
        {
            return Ok(false);
        }
        return Err(format!("messages.saveDraft failed: {msg}"));
    }

    let draft_item = if !message.trim().is_empty() {
        Some(DraftItem {
            text: message.to_string(),
            date: Some(chrono::Utc::now().timestamp_millis()),
            reply_to_msg_id,
            entities: entities.map(|e| e.to_vec()),
        })
    } else {
        None
    };

    if let Ok(Some(mut dlg)) = dialogs_repo::get_dialog(&pool.db, account_id, chat_id) {
        dlg.draft = draft_item.clone();
        let _ = dialogs_repo::upsert_dialogs(&pool.db, account_id, &[dlg]);
    } else if let Ok(all) = dialogs_repo::get_cached_dialogs(&pool.db, account_id, Some(200)) {
        if let Some(mut dlg) = all.into_iter().find(|d| mappers::is_peer_match(&d.id, chat_id)) {
            dlg.draft = draft_item.clone();
            let _ = dialogs_repo::upsert_dialogs(&pool.db, account_id, &[dlg]);
        }
    }

    pool.emit_event(
        "telegram:draft-updated",
        json!({
            "accountId": account_id,
            "chatId": chat_id,
            "draft": draft_item,
        }),
    );

    Ok(true)
}

pub async fn clear_draft(
    pool: &MtprotoPool,
    account_id: &str,
    chat_id: &str,
) -> Result<bool, String> {
    save_draft(pool, account_id, chat_id, "", None, None).await
}

pub async fn get_all_drafts(
    pool: &MtprotoPool,
    account_id: &str,
) -> Result<HashMap<String, DraftItem>, String> {
    let client = pool.get_connected_client(account_id)?;
    let updates = client
        .invoke(&tl::functions::messages::GetAllDrafts {})
        .await
        .map_err(|e| format!("messages.getAllDrafts failed: {e}"))?;

    let mut out = HashMap::new();
    let updates_vec = match updates {
        tl::enums::Updates::Updates(u) => Some(u.updates),
        tl::enums::Updates::Combined(u) => Some(u.updates),
        _ => None,
    };
    if let Some(list) = updates_vec {
        for upd in list {
            if let tl::enums::Update::DraftMessage(dm) = upd {
                let peer_id = peer_id_from_tl_peer(&dm.peer);
                if let Some(draft) = map_tl_draft(&dm.draft) {
                    out.insert(peer_id, draft);
                }
            }
        }
    }

    Ok(out)
}
