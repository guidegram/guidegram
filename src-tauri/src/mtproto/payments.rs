use crate::models::{StarsStatusPayload, StarsTransactionItem};
use crate::mtproto::client_pool::MtprotoPool;
use crate::mtproto::mappers::{
    extract_stripped_thumb_from_document, peer_id_from_tl_peer, text_with_entities_str,
    TlPeerLookup,
};
use crate::mtproto::raw_rpc_norm::normalize_rpc_response;
use grammers_tl_types as tl;
use serde_json::{json, Value};
use std::collections::HashSet;

fn stars_amount_value(amount: &tl::enums::StarsAmount) -> i64 {
    match amount {
        tl::enums::StarsAmount::Amount(a) => a.amount,
        tl::enums::StarsAmount::StarsTonAmount(t) => t.amount,
    }
}

pub async fn get_stars_status(
    pool: &MtprotoPool,
    account_id: &str,
    peer_id: Option<&str>,
    ton: bool,
) -> Result<StarsStatusPayload, String> {
    let client = pool.get_connected_client(account_id)?;
    let peer = match peer_id.filter(|s| !s.trim().is_empty()) {
        Some(pid) => pool.resolve_input_peer(account_id, pid).await?,
        None => tl::enums::InputPeer::PeerSelf,
    };

    let res = client
        .invoke(&tl::functions::payments::GetStarsStatus { ton, peer })
        .await
        .map_err(|e| format!("payments.getStarsStatus failed: {e}"))?;

    let tl::enums::payments::StarsStatus::Status(st) = res;
    let balance = stars_amount_value(&st.balance);
    let subscriptions = st.subscriptions.map(|subs| {
        subs.into_iter()
            .filter_map(|s| serde_json::to_value(s).ok())
            .collect()
    });

    Ok(StarsStatusPayload {
        balance,
        subscriptions,
    })
}

pub async fn get_stars_transactions(
    pool: &MtprotoPool,
    account_id: &str,
    peer_id: Option<&str>,
    offset: Option<&str>,
    limit: Option<i32>,
) -> Result<Vec<StarsTransactionItem>, String> {
    let client = pool.get_connected_client(account_id)?;
    let peer = match peer_id.filter(|s| !s.trim().is_empty()) {
        Some(pid) => pool.resolve_input_peer(account_id, pid).await?,
        None => tl::enums::InputPeer::PeerSelf,
    };

    let res = client
        .invoke(&tl::functions::payments::GetStarsTransactions {
            inbound: false,
            outbound: false,
            ascending: false,
            ton: false,
            subscription_id: None,
            peer,
            offset: offset.unwrap_or("").to_string(),
            limit: limit.unwrap_or(20).clamp(1, 100),
        })
        .await
        .map_err(|e| format!("payments.getStarsTransactions failed: {e}"))?;

    let tl::enums::payments::StarsStatus::Status(st) = res;
    let lookup = TlPeerLookup::from_vecs(st.users, st.chats);
    pool.cache_tl_peers(account_id, &lookup).await;

    let Some(history) = st.history else {
        return Ok(Vec::new());
    };

    Ok(history
        .into_iter()
        .map(|tl::enums::StarsTransaction::Transaction(tx)| StarsTransactionItem {
            id: tx.id,
            stars: stars_amount_value(&tx.amount),
            date: (tx.date as i64) * 1000,
            title: tx
                .title
                .unwrap_or_else(|| "Telegram Stars Transaction".to_string()),
            description: tx.description,
            is_refund: Some(tx.refund),
            is_pending: Some(tx.pending),
            is_failed: Some(tx.failed),
        })
        .collect())
}

pub async fn send_paid_reaction(
    pool: &MtprotoPool,
    account_id: &str,
    chat_id: &str,
    message_id: i32,
    count: i32,
    is_private: bool,
) -> Result<bool, String> {
    let client = pool.get_connected_client(account_id)?;
    let peer = pool.resolve_input_peer(account_id, chat_id).await?;
    let random_id = rand::random::<i64>().abs().max(1);
    let privacy = if is_private {
        Some(tl::enums::PaidReactionPrivacy::Anonymous)
    } else {
        Some(tl::enums::PaidReactionPrivacy::Default)
    };

    client
        .invoke(&tl::functions::messages::SendPaidReaction {
            peer,
            msg_id: message_id,
            count: count.max(1),
            random_id,
            private: privacy,
        })
        .await
        .map_err(|e| format!("messages.sendPaidReaction failed: {e}"))?;

    Ok(true)
}

pub async fn get_star_gifts(
    pool: &MtprotoPool,
    account_id: &str,
    hash: Option<i32>,
) -> Result<Vec<Value>, String> {
    let client = pool.get_connected_client(account_id)?;
    let res = client
        .invoke(&tl::functions::payments::GetStarGifts {
            hash: hash.unwrap_or(0),
        })
        .await
        .map_err(|e| format!("payments.getStarGifts failed: {e}"))?;

    let tl::enums::payments::StarGifts::Gifts(sg) = res else {
        return Ok(Vec::new());
    };
    let lookup = TlPeerLookup::from_vecs(sg.users, sg.chats);
    pool.cache_tl_peers(account_id, &lookup).await;

    let mut out = Vec::with_capacity(sg.gifts.len());
    for g in sg.gifts {
        match g {
            tl::enums::StarGift::Gift(gift) => {
                let doc_id = match &gift.sticker {
                    tl::enums::Document::Document(d) => {
                        pool.record_sticker_doc_meta(account_id, d, None, None);
                        Some(d.id.to_string())
                    }
                    _ => None,
                };
                out.push(json!({
                    "id": gift.id.to_string(),
                    "stars": gift.stars,
                    "convertStars": gift.convert_stars,
                    "title": gift.title,
                    "limited": gift.limited,
                    "soldOut": gift.sold_out,
                    "birthday": gift.birthday,
                    "availabilityRemains": gift.availability_remains,
                    "availabilityTotal": gift.availability_total,
                    "upgradeStars": gift.upgrade_stars,
                    "documentId": doc_id,
                    "thumbnailUrl": extract_stripped_thumb_from_document(&gift.sticker),
                }));
            }
            tl::enums::StarGift::Unique(u) => {
                out.push(json!({
                    "id": u.id.to_string(),
                    "title": u.title,
                    "slug": u.slug,
                    "num": u.num,
                    "isUnique": true,
                    "availabilityIssued": u.availability_issued,
                    "availabilityTotal": u.availability_total,
                }));
            }
        }
    }
    Ok(out)
}

pub async fn get_saved_star_gifts(
    pool: &MtprotoPool,
    account_id: &str,
    user_id: Option<&str>,
    offset: Option<&str>,
    limit: Option<i32>,
) -> Result<Vec<Value>, String> {
    let client = pool.get_connected_client(account_id)?;
    let peer = match user_id.filter(|s| !s.trim().is_empty()) {
        Some(uid) => pool.resolve_input_peer(account_id, uid).await?,
        None => tl::enums::InputPeer::PeerSelf,
    };

    let res = client
        .invoke(&tl::functions::payments::GetSavedStarGifts {
            exclude_unsaved: false,
            exclude_saved: false,
            exclude_unlimited: false,
            exclude_unique: false,
            sort_by_value: false,
            exclude_upgradable: false,
            exclude_unupgradable: false,
            peer_color_available: false,
            exclude_hosted: false,
            peer,
            collection_id: None,
            offset: offset.unwrap_or("").to_string(),
            limit: limit.unwrap_or(50).clamp(1, 100),
        })
        .await
        .map_err(|e| format!("payments.getSavedStarGifts failed: {e}"))?;

    let tl::enums::payments::SavedStarGifts::Gifts(sg) = res;
    let lookup = TlPeerLookup::from_vecs(sg.users, sg.chats);
    pool.cache_tl_peers(account_id, &lookup).await;

    let mut out = Vec::with_capacity(sg.gifts.len());
    for (idx, tl::enums::SavedStarGift::Gift(g)) in sg.gifts.into_iter().enumerate() {
        let from_id = g.from_id.as_ref().map(peer_id_from_tl_peer);
        let from_name = g.from_id.as_ref().and_then(|p| lookup.resolve_peer_name(p));
        let msg_text = g
            .message
            .as_ref()
            .map(|m| text_with_entities_str(m).to_string());

        let (gift_id, stars, title, is_unique, slug, num, doc_id, thumb_url) = match &g.gift {
            tl::enums::StarGift::Gift(base) => {
                let doc_id = match &base.sticker {
                    tl::enums::Document::Document(d) => {
                        pool.record_sticker_doc_meta(account_id, d, None, None);
                        Some(d.id.to_string())
                    }
                    _ => None,
                };
                (
                    base.id.to_string(),
                    base.stars,
                    base.title.clone(),
                    false,
                    None,
                    g.gift_num,
                    doc_id,
                    extract_stripped_thumb_from_document(&base.sticker),
                )
            }
            tl::enums::StarGift::Unique(u) => (
                u.id.to_string(),
                0,
                Some(u.title.clone()),
                true,
                Some(u.slug.clone()),
                g.gift_num.or(Some(u.num)),
                None,
                None,
            ),
        };

        out.push(json!({
            "id": if gift_id.is_empty() { format!("saved_gift_{}_{}", g.date, idx) } else { gift_id },
            "stars": stars,
            "convertStars": g.convert_stars.unwrap_or(0),
            "title": title,
            "fromId": from_id,
            "fromName": from_name,
            "date": (g.date as i64) * 1000,
            "message": msg_text,
            "msgId": g.msg_id,
            "savedId": g.saved_id.map(|s| s.to_string()),
            "isAnonymous": g.name_hidden,
            "isSaved": !g.unsaved,
            "canExportAt": g.can_export_at.map(|t| (t as i64) * 1000),
            "transferStars": g.transfer_stars,
            "documentId": doc_id,
            "thumbnailUrl": thumb_url,
            "isUnique": is_unique,
            "slug": slug,
            "num": num,
        }));
    }
    Ok(out)
}

pub async fn send_star_gift(
    pool: &MtprotoPool,
    account_id: &str,
    peer_id: &str,
    gift_id: &str,
    message: Option<&str>,
    hide_name: bool,
    include_upgrade: bool,
) -> Result<Value, String> {
    let client = pool.get_connected_client(account_id)?;
    let peer = pool.resolve_input_peer(account_id, peer_id).await?;
    let gid = gift_id
        .trim()
        .parse::<i64>()
        .map_err(|_| format!("Invalid gift_id: {gift_id}"))?;

    let tl_msg = message
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(|s| {
            tl::enums::TextWithEntities::Entities(tl::types::TextWithEntities {
                text: s.to_string(),
                entities: Vec::new(),
            })
        });

    let invoice = tl::enums::InputInvoice::StarGift(tl::types::InputInvoiceStarGift {
        hide_name,
        include_upgrade,
        peer,
        gift_id: gid,
        message: tl_msg,
    });

    let form = client
        .invoke(&tl::functions::payments::GetPaymentForm {
            invoice: invoice.clone(),
            theme_params: None,
        })
        .await
        .map_err(|e| format!("payments.getPaymentForm (starGift) failed: {e}"))?;

    let form_id = form.form_id();

    let res = client
        .invoke(&tl::functions::payments::SendStarsForm { form_id, invoice })
        .await
        .map_err(|e| format!("payments.sendStarsForm failed: {e}"))?;

    let val = serde_json::to_value(&res).map_err(|e| e.to_string())?;
    Ok(normalize_rpc_response(val))
}

fn rarity_percent_from_tl(rarity: &tl::enums::StarGiftAttributeRarity) -> f64 {
    match rarity {
        tl::enums::StarGiftAttributeRarity::Rarity(r) => (r.permille as f64) / 10.0,
        tl::enums::StarGiftAttributeRarity::Uncommon => 2.0,
        tl::enums::StarGiftAttributeRarity::Rare => 1.0,
        tl::enums::StarGiftAttributeRarity::Epic => 0.5,
        tl::enums::StarGiftAttributeRarity::Legendary => 0.1,
    }
}

fn color_int_to_hex(color: i32) -> String {
    format!("#{:06X}", (color as u32) & 0x00FF_FFFF)
}

fn extract_traits_from_attributes(
    attrs: &[tl::enums::StarGiftAttribute],
    selected_model: Option<&str>,
    selected_backdrop: Option<&str>,
    selected_symbol: Option<&str>,
) -> Value {
    let mut models = Vec::new();
    let mut backdrops = Vec::new();
    let mut symbols = Vec::new();
    let mut seen_models = HashSet::new();
    let mut seen_backdrops = HashSet::new();
    let mut seen_symbols = HashSet::new();

    for attr in attrs {
        match attr {
            tl::enums::StarGiftAttribute::Model(m) => {
                if seen_models.insert(m.name.clone()) {
                    let doc_id = match &m.document {
                        tl::enums::Document::Document(d) => Some(d.id.to_string()),
                        _ => None,
                    };
                    models.push(json!({
                        "name": m.name,
                        "rarityPercent": rarity_percent_from_tl(&m.rarity),
                        "documentId": doc_id,
                        "isSelected": selected_model == Some(m.name.as_str()),
                    }));
                }
            }
            tl::enums::StarGiftAttribute::Backdrop(b) => {
                if seen_backdrops.insert(b.name.clone()) {
                    backdrops.push(json!({
                        "name": b.name,
                        "rarityPercent": rarity_percent_from_tl(&b.rarity),
                        "centerColor": color_int_to_hex(b.center_color),
                        "edgeColor": color_int_to_hex(b.edge_color),
                        "isSelected": selected_backdrop == Some(b.name.as_str()),
                    }));
                }
            }
            tl::enums::StarGiftAttribute::Pattern(p) => {
                if seen_symbols.insert(p.name.clone()) {
                    let doc_id = match &p.document {
                        tl::enums::Document::Document(d) => Some(d.id.to_string()),
                        _ => None,
                    };
                    symbols.push(json!({
                        "name": p.name,
                        "rarityPercent": rarity_percent_from_tl(&p.rarity),
                        "documentId": doc_id,
                        "isSelected": selected_symbol == Some(p.name.as_str()),
                    }));
                }
            }
            tl::enums::StarGiftAttribute::OriginalDetails(_) => {}
        }
    }

    json!({
        "models": models,
        "backdrops": backdrops,
        "symbols": symbols,
    })
}

pub async fn get_star_gift_collection_traits(
    pool: &MtprotoPool,
    account_id: &str,
    slug: Option<&str>,
) -> Result<Value, String> {
    let client = pool.get_connected_client(account_id)?;
    let mut selected_model: Option<String> = None;
    let mut selected_backdrop: Option<String> = None;
    let mut selected_symbol: Option<String> = None;
    let mut gift_id: Option<i64> = None;
    let mut fallback_attrs: Vec<tl::enums::StarGiftAttribute> = Vec::new();

    if let Some(clean_slug) = slug.map(str::trim).filter(|s| !s.is_empty()) {
        if let Ok(tl::enums::payments::UniqueStarGift::Gift(ug)) = client
            .invoke(&tl::functions::payments::GetUniqueStarGift {
                slug: clean_slug.to_string(),
            })
            .await
        {
            if let tl::enums::StarGift::Unique(u) = ug.gift {
                gift_id = Some(u.gift_id);
                for attr in &u.attributes {
                    match attr {
                        tl::enums::StarGiftAttribute::Model(m) => {
                            selected_model = Some(m.name.clone());
                        }
                        tl::enums::StarGiftAttribute::Backdrop(b) => {
                            selected_backdrop = Some(b.name.clone());
                        }
                        tl::enums::StarGiftAttribute::Pattern(p) => {
                            selected_symbol = Some(p.name.clone());
                        }
                        _ => {}
                    }
                }
                fallback_attrs = u.attributes;
            }
        }
    }

    if let Some(gid) = gift_id {
        if let Ok(tl::enums::payments::ResaleStarGifts::Gifts(rsg)) = client
            .invoke(&tl::functions::payments::GetResaleStarGifts {
                sort_by_price: false,
                sort_by_num: false,
                for_craft: false,
                stars_only: false,
                ton_only: false,
                fragment_only: false,
                attributes_hash: Some(0),
                gift_id: gid,
                attributes: None,
                offset: String::new(),
                limit: 1,
            })
            .await
        {
            if let Some(attrs) = rsg.attributes {
                if !attrs.is_empty() {
                    return Ok(extract_traits_from_attributes(
                        &attrs,
                        selected_model.as_deref(),
                        selected_backdrop.as_deref(),
                        selected_symbol.as_deref(),
                    ));
                }
            }
        }
    }

    if !fallback_attrs.is_empty() {
        return Ok(extract_traits_from_attributes(
            &fallback_attrs,
            selected_model.as_deref(),
            selected_backdrop.as_deref(),
            selected_symbol.as_deref(),
        ));
    }

    // Catalog / resale fallback when slug is absent or unique gift lookup yielded no catalog traits
    if let Ok(tl::enums::payments::StarGifts::Gifts(sg)) = client
        .invoke(&tl::functions::payments::GetStarGifts { hash: 0 })
        .await
    {
        let candidate_ids: Vec<i64> = sg
            .gifts
            .into_iter()
            .filter_map(|g| match g {
                tl::enums::StarGift::Unique(u) => Some(u.gift_id),
                tl::enums::StarGift::Gift(base) if base.upgrade_stars.is_some() => Some(base.id),
                _ => None,
            })
            .take(5)
            .collect();

        for cid in candidate_ids {
            if let Ok(tl::enums::payments::ResaleStarGifts::Gifts(rsg)) = client
                .invoke(&tl::functions::payments::GetResaleStarGifts {
                    sort_by_price: false,
                    sort_by_num: false,
                    for_craft: false,
                    stars_only: false,
                    ton_only: false,
                    fragment_only: false,
                    attributes_hash: Some(0),
                    gift_id: cid,
                    attributes: None,
                    offset: String::new(),
                    limit: 1,
                })
                .await
            {
                if let Some(attrs) = rsg.attributes {
                    if !attrs.is_empty() {
                        return Ok(extract_traits_from_attributes(&attrs, None, None, None));
                    }
                }
            }
        }
    }

    Ok(json!({ "models": [], "backdrops": [], "symbols": [] }))
}

pub async fn convert_star_gift(
    pool: &MtprotoPool,
    account_id: &str,
    stargift_msg_id: i32,
    peer_id: Option<&str>,
    saved_id: Option<i64>,
) -> Result<Value, String> {
    let client = pool.get_connected_client(account_id)?;
    let stargift = if let (Some(pid), Some(sid)) = (peer_id.filter(|s| !s.trim().is_empty()), saved_id) {
        let peer = pool.resolve_input_peer(account_id, pid).await?;
        tl::enums::InputSavedStarGift::Chat(tl::types::InputSavedStarGiftChat {
            peer,
            saved_id: sid,
        })
    } else {
        tl::enums::InputSavedStarGift::User(tl::types::InputSavedStarGiftUser {
            msg_id: stargift_msg_id,
        })
    };

    let ok = client
        .invoke(&tl::functions::payments::ConvertStarGift { stargift })
        .await
        .map_err(|e| format!("payments.convertStarGift failed: {e}"))?;
    Ok(json!({ "success": ok }))
}

pub async fn resolve_input_invoice(
    pool: &MtprotoPool,
    account_id: &str,
    invoice: &Value,
) -> Result<tl::enums::InputInvoice, String> {
    if let Some(slug) = invoice.as_str() {
        return Ok(tl::enums::InputInvoice::Slug(tl::types::InputInvoiceSlug {
            slug: slug.trim().to_string(),
        }));
    }
    if let Some(slug) = invoice.get("slug").and_then(|v| v.as_str()) {
        return Ok(tl::enums::InputInvoice::Slug(tl::types::InputInvoiceSlug {
            slug: slug.trim().to_string(),
        }));
    }
    if let Some(gift_val) = invoice.get("giftId").or_else(|| invoice.get("gift_id")) {
        let gid = match gift_val {
            Value::Number(n) => n.as_i64().unwrap_or(0),
            Value::String(s) => s.trim().parse::<i64>().unwrap_or(0),
            _ => 0,
        };
        if gid > 0 {
            let pid = invoice
                .get("peerId")
                .or_else(|| invoice.get("peer_id"))
                .or_else(|| invoice.get("peer"))
                .and_then(|v| v.as_str())
                .unwrap_or("me");
            let peer = pool.resolve_input_peer(account_id, pid).await?;
            let hide_name = invoice
                .get("hideName")
                .or_else(|| invoice.get("hide_name"))
                .and_then(|v| v.as_bool())
                .unwrap_or(false);
            let include_upgrade = invoice
                .get("includeUpgrade")
                .or_else(|| invoice.get("include_upgrade"))
                .and_then(|v| v.as_bool())
                .unwrap_or(false);
            let msg = invoice
                .get("message")
                .and_then(|v| v.as_str())
                .map(str::trim)
                .filter(|s| !s.is_empty())
                .map(|s| {
                    tl::enums::TextWithEntities::Entities(tl::types::TextWithEntities {
                        text: s.to_string(),
                        entities: Vec::new(),
                    })
                });
            return Ok(tl::enums::InputInvoice::StarGift(
                tl::types::InputInvoiceStarGift {
                    hide_name,
                    include_upgrade,
                    peer,
                    gift_id: gid,
                    message: msg,
                },
            ));
        }
    }
    if let (Some(chat_id), Some(msg_id)) = (
        invoice
            .get("chatId")
            .or_else(|| invoice.get("peerId"))
            .or_else(|| invoice.get("peer_id"))
            .and_then(|v| v.as_str()),
        invoice
            .get("msgId")
            .or_else(|| invoice.get("msg_id"))
            .and_then(|v| v.as_i64()),
    ) {
        let peer = pool.resolve_input_peer(account_id, chat_id).await?;
        return Ok(tl::enums::InputInvoice::Message(
            tl::types::InputInvoiceMessage {
                peer,
                msg_id: msg_id as i32,
            },
        ));
    }
    serde_json::from_value(invoice.clone())
        .map_err(|e| format!("Invalid InputInvoice payload: {e}"))
}

pub async fn get_payment_form(
    pool: &MtprotoPool,
    account_id: &str,
    invoice: &Value,
    theme_params: Option<&str>,
) -> Result<Value, String> {
    let client = pool.get_connected_client(account_id)?;
    let input_invoice = resolve_input_invoice(pool, account_id, invoice).await?;
    let theme = theme_params
        .filter(|s| !s.trim().is_empty())
        .map(|data| tl::enums::DataJson::Json(tl::types::DataJson { data: data.to_string() }));

    let form = client
        .invoke(&tl::functions::payments::GetPaymentForm {
            invoice: input_invoice,
            theme_params: theme,
        })
        .await
        .map_err(|e| format!("payments.getPaymentForm failed: {e}"))?;

    let val = serde_json::to_value(&form).map_err(|e| e.to_string())?;
    Ok(normalize_rpc_response(val))
}

pub async fn get_payment_form_with_theme(
    pool: &MtprotoPool,
    account_id: &str,
    invoice: &Value,
    theme_params: Option<&Value>,
) -> Result<Value, String> {
    let theme_str = match theme_params {
        Some(Value::String(s)) if !s.trim().is_empty() => Some(s.clone()),
        Some(Value::Object(obj)) if !obj.is_empty() => serde_json::to_string(obj).ok(),
        _ => None,
    };
    get_payment_form(pool, account_id, invoice, theme_str.as_deref()).await
}

pub async fn send_payment_form(
    pool: &MtprotoPool,
    account_id: &str,
    form_id: i64,
    invoice: &Value,
    credentials: Option<&Value>,
    requested_info_id: Option<&str>,
    shipping_option_id: Option<&str>,
    tip_amount: Option<i64>,
) -> Result<Value, String> {
    let client = pool.get_connected_client(account_id)?;
    let input_invoice = resolve_input_invoice(pool, account_id, invoice).await?;
    let input_creds = match credentials {
        Some(c) => serde_json::from_value(c.clone()).unwrap_or_else(|_| {
            tl::enums::InputPaymentCredentials::Credentials(
                tl::types::InputPaymentCredentials {
                    save: false,
                    data: tl::enums::DataJson::Json(tl::types::DataJson {
                        data: "{}".to_string(),
                    }),
                },
            )
        }),
        None => tl::enums::InputPaymentCredentials::Credentials(
            tl::types::InputPaymentCredentials {
                save: false,
                data: tl::enums::DataJson::Json(tl::types::DataJson {
                    data: "{}".to_string(),
                }),
            },
        ),
    };

    let res = client
        .invoke(&tl::functions::payments::SendPaymentForm {
            form_id,
            invoice: input_invoice,
            requested_info_id: requested_info_id
                .map(|s| s.trim().to_string())
                .filter(|s| !s.is_empty()),
            shipping_option_id: shipping_option_id
                .map(|s| s.trim().to_string())
                .filter(|s| !s.is_empty()),
            credentials: input_creds,
            tip_amount,
        })
        .await
        .map_err(|e| format!("payments.sendPaymentForm failed: {e}"))?;

    let val = serde_json::to_value(&res).map_err(|e| e.to_string())?;
    Ok(normalize_rpc_response(val))
}
