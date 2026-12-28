use crate::models::{CloudFolderItem, DialogItem};
use crate::mtproto::client_pool::MtprotoPool;
use crate::mtproto::mappers::{self, map_tl_dialog_filter, map_tl_dialog_to_item, TlPeerLookup};
use crate::storage::dialogs_repo;
use grammers_tl_types as tl;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct CloudFolderInput {
    pub title: Option<String>,
    pub emoticon: Option<String>,
    pub include_peer_ids: Option<Vec<String>>,
    pub exclude_peer_ids: Option<Vec<String>>,
    pub pinned_peer_ids: Option<Vec<String>>,
    pub contacts: Option<bool>,
    pub non_contacts: Option<bool>,
    pub groups: Option<bool>,
    pub broadcasts: Option<bool>,
    pub bots: Option<bool>,
    pub exclude_muted: Option<bool>,
    pub exclude_read: Option<bool>,
    pub exclude_archived: Option<bool>,
    pub color: Option<i32>,
}

pub async fn get_cloud_folders(
    pool: &MtprotoPool,
    account_id: &str,
) -> Result<Vec<CloudFolderItem>, String> {
    let client = pool.get_connected_client(account_id)?;
    let res = client
        .invoke(&tl::functions::messages::GetDialogFilters {})
        .await
        .map_err(|e| format!("messages.getDialogFilters failed: {e}"))?;

    let tl::enums::messages::DialogFilters::Filters(df) = res;
    Ok(df
        .filters
        .iter()
        .filter_map(map_tl_dialog_filter)
        .collect())
}

async fn resolve_peer_vec(
    pool: &MtprotoPool,
    account_id: &str,
    ids: Option<&Vec<String>>,
) -> Vec<tl::enums::InputPeer> {
    let Some(list) = ids else {
        return Vec::new();
    };
    let mut out = Vec::with_capacity(list.len());
    for pid in list {
        if let Ok(ip) = pool.resolve_input_peer(account_id, pid).await {
            out.push(ip);
        }
    }
    out
}

pub async fn create_cloud_folder(
    pool: &MtprotoPool,
    account_id: &str,
    data: CloudFolderInput,
) -> Result<i32, String> {
    let existing = get_cloud_folders(pool, account_id).await.unwrap_or_default();
    let next_id = existing
        .iter()
        .map(|f| f.id)
        .max()
        .unwrap_or(1)
        .saturating_add(1)
        .max(2);
    update_cloud_folder(pool, account_id, next_id, Some(data)).await?;
    Ok(next_id)
}

pub async fn update_cloud_folder(
    pool: &MtprotoPool,
    account_id: &str,
    id: i32,
    data: Option<CloudFolderInput>,
) -> Result<bool, String> {
    let client = pool.get_connected_client(account_id)?;

    let filter = match data {
        None => None,
        Some(d) => {
            let include_peers =
                resolve_peer_vec(pool, account_id, d.include_peer_ids.as_ref()).await;
            let exclude_peers =
                resolve_peer_vec(pool, account_id, d.exclude_peer_ids.as_ref()).await;
            let pinned_peers =
                resolve_peer_vec(pool, account_id, d.pinned_peer_ids.as_ref()).await;

            Some(tl::enums::DialogFilter::Filter(tl::types::DialogFilter {
                contacts: d.contacts.unwrap_or(false),
                non_contacts: d.non_contacts.unwrap_or(false),
                groups: d.groups.unwrap_or(false),
                broadcasts: d.broadcasts.unwrap_or(false),
                bots: d.bots.unwrap_or(false),
                exclude_muted: d.exclude_muted.unwrap_or(false),
                exclude_read: d.exclude_read.unwrap_or(false),
                exclude_archived: d.exclude_archived.unwrap_or(false),
                title_noanimate: false,
                id,
                title: tl::enums::TextWithEntities::Entities(tl::types::TextWithEntities {
                    text: d.title.unwrap_or_else(|| "Folder".to_string()),
                    entities: Vec::new(),
                }),
                emoticon: d.emoticon.filter(|s| !s.is_empty()),
                color: d.color,
                pinned_peers,
                include_peers,
                exclude_peers,
            }))
        }
    };

    client
        .invoke(&tl::functions::messages::UpdateDialogFilter { id, filter })
        .await
        .map_err(|e| format!("messages.updateDialogFilter failed: {e}"))
}

pub async fn delete_cloud_folder(
    pool: &MtprotoPool,
    account_id: &str,
    id: i32,
) -> Result<bool, String> {
    update_cloud_folder(pool, account_id, id, None).await
}

pub async fn get_folder_peer_dialogs(
    pool: &MtprotoPool,
    account_id: &str,
    peer_ids: &[String],
) -> Result<Vec<DialogItem>, String> {
    if peer_ids.is_empty() {
        return Ok(Vec::new());
    }
    let client = pool.get_connected_client(account_id)?;
    let cached = dialogs_repo::get_cached_dialogs(&pool.db, account_id, Some(2000)).unwrap_or_default();

    let mut result = Vec::new();
    let mut missing = Vec::new();

    for raw_pid in peer_ids {
        let pid = raw_pid.trim();
        if pid.is_empty() {
            continue;
        }
        if let Some(found) = cached.iter().find(|d| mappers::is_peer_match(&d.id, pid)) {
            result.push(found.clone());
        } else {
            missing.push(pid.to_string());
        }
    }

    if missing.is_empty() {
        return Ok(result);
    }

    let mut input_peers = Vec::new();
    for pid in &missing {
        if let Ok(ip) = pool.resolve_input_peer(account_id, pid).await {
            input_peers.push(tl::enums::InputDialogPeer::Peer(tl::types::InputDialogPeer {
                peer: ip,
            }));
        }
    }
    if input_peers.is_empty() {
        return Ok(result);
    }

    let res = client
        .invoke(&tl::functions::messages::GetPeerDialogs { peers: input_peers })
        .await
        .map_err(|e| format!("messages.getPeerDialogs failed: {e}"))?;

    let tl::enums::messages::PeerDialogs::Dialogs(pd) = res;
    let lookup = TlPeerLookup::from_vecs(pd.users, pd.chats);
    pool.cache_tl_peers(account_id, &lookup).await;

    let mut msg_by_id = HashMap::new();
    for m in &pd.messages {
        msg_by_id.insert(m.id(), m);
    }

    let mut newly_fetched = Vec::new();
    for d in &pd.dialogs {
        if let Some(item) = map_tl_dialog_to_item(d, account_id, &lookup, &msg_by_id) {
            newly_fetched.push(item.clone());
            result.push(item);
        }
    }

    if !newly_fetched.is_empty() {
        let _ = dialogs_repo::upsert_dialogs(&pool.db, account_id, &newly_fetched);
    }

    Ok(result)
}
