use crate::models::BotFullInfo;
use crate::mtproto::client_pool::MtprotoPool;
use crate::mtproto::mappers::{map_bot_full_info, TlPeerLookup};
use base64::engine::general_purpose::STANDARD as BASE64;
use base64::Engine as _;
use grammers_tl_types as tl;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct SendInlineResultOptions {
    pub reply_to_msg_id: Option<i32>,
    pub silent: Option<bool>,
    pub clear_draft: Option<bool>,
    pub hide_via: Option<bool>,
    pub schedule_date: Option<i32>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct BotCommandInput {
    pub command: String,
    pub description: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct BotSettingsInput {
    pub inline_mode: Option<bool>,
    pub inline_placeholder: Option<String>,
    pub inline_geo: Option<bool>,
    pub inline_feedback: Option<i32>,
    pub nochats: Option<bool>,
    pub chat_history: Option<bool>,
    pub business: Option<bool>,
    pub can_manage_bots: Option<bool>,
    pub guestchat: Option<bool>,
    pub guard: Option<bool>,
    pub forum_view: Option<bool>,
    pub forum_can_manage_topics: Option<bool>,
    pub forum_sidebar: Option<bool>,
    pub has_topic_sidebar: Option<bool>,
    pub bot_to_bot_communication_mode: Option<bool>,
    pub callback_mode: Option<String>,
}

fn default_webview_theme_params() -> tl::enums::DataJson {
    tl::enums::DataJson::Json(tl::types::DataJson {
        data: json!({
            "bg_color": "#0F1117",
            "text_color": "#FFFFFF",
            "hint_color": "#7E8597",
            "link_color": "#6366F1",
            "button_color": "#6366F1",
            "button_text_color": "#FFFFFF",
            "secondary_bg_color": "#181B26",
        })
        .to_string(),
    })
}

fn decode_callback_data(raw: Option<&str>) -> Option<Vec<u8>> {
    let s = raw?.trim();
    if s.is_empty() {
        return None;
    }
    if let Some(hex_str) = s.strip_prefix("hex:") {
        if let Ok(bytes) = hex::decode(hex_str) {
            return Some(bytes);
        }
    }
    if let Some(b64_str) = s.strip_prefix("b64:").or_else(|| s.strip_prefix("base64:")) {
        if let Ok(bytes) = BASE64.decode(b64_str) {
            return Some(bytes);
        }
    }
    Some(s.as_bytes().to_vec())
}

pub async fn get_inline_bot_results(
    pool: &MtprotoPool,
    account_id: &str,
    bot_id_or_username: &str,
    query: &str,
    offset: Option<&str>,
    peer_id: Option<&str>,
) -> Result<Value, String> {
    let client = pool.get_connected_client(account_id)?;
    let bot = pool.resolve_input_user(account_id, bot_id_or_username).await?;
    let peer = match peer_id.filter(|s| !s.trim().is_empty()) {
        Some(pid) => pool.resolve_input_peer(account_id, pid).await?,
        None => tl::enums::InputPeer::PeerSelf,
    };

    let res = client
        .invoke(&tl::functions::messages::GetInlineBotResults {
            bot,
            peer,
            geo_point: None,
            query: query.to_string(),
            offset: offset.unwrap_or("").to_string(),
        })
        .await
        .map_err(|e| format!("messages.getInlineBotResults failed: {e}"))?;

    let tl::enums::messages::BotResults::Results(br) = res;
    let lookup = TlPeerLookup::from_vecs(br.users.clone(), Vec::new());
    pool.cache_tl_peers(account_id, &lookup).await;

    serde_json::to_value(&br).map_err(|e| e.to_string())
}

pub async fn send_inline_bot_result(
    pool: &MtprotoPool,
    account_id: &str,
    peer_id: &str,
    query_id: &str,
    result_id: &str,
    options: SendInlineResultOptions,
) -> Result<Value, String> {
    let client = pool.get_connected_client(account_id)?;
    let peer = pool.resolve_input_peer(account_id, peer_id).await?;
    let qid = query_id
        .trim()
        .parse::<i64>()
        .map_err(|_| format!("Invalid inline queryId: {query_id}"))?;
    let random_id = rand::random::<i64>().abs().max(1);
    let reply_to = options.reply_to_msg_id.filter(|&id| id > 0).map(|id| {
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
        .invoke(&tl::functions::messages::SendInlineBotResult {
            silent: options.silent.unwrap_or(false),
            background: false,
            clear_draft: options.clear_draft.unwrap_or(false),
            hide_via: options.hide_via.unwrap_or(false),
            peer,
            reply_to,
            random_id,
            query_id: qid,
            id: result_id.to_string(),
            schedule_date: options.schedule_date,
            send_as: None,
            quick_reply_shortcut: None,
            allow_paid_stars: None,
        })
        .await
        .map_err(|e| format!("messages.sendInlineBotResult failed: {e}"))?;

    serde_json::to_value(&res).map_err(|e| e.to_string())
}

fn extract_callback_bytes_from_raw_msg(
    raw_msg: &tl::enums::Message,
    row: usize,
    col: usize,
) -> Option<Vec<u8>> {
    let tl::enums::Message::Message(m) = raw_msg else {
        return None;
    };
    let Some(tl::enums::ReplyMarkup::ReplyInlineMarkup(markup)) = &m.reply_markup else {
        return None;
    };
    let tl::enums::KeyboardInlineButtonRow::Row(r) = markup.rows.get(row)?;
    let tl::enums::KeyboardInlineButton::Button(btn) = r.buttons.get(col)?;
    match &btn.r#type {
        tl::enums::InlineButtonType::Callback(cb) => Some(cb.data.clone()),
        _ => None,
    }
}

pub async fn send_bot_callback_query(
    pool: &MtprotoPool,
    account_id: &str,
    chat_id: &str,
    message_id: i32,
    data: Option<&str>,
    row: Option<usize>,
    col: Option<usize>,
) -> Result<Value, String> {
    let client = pool.get_connected_client(account_id)?;
    let mut bytes_data = match (row, col) {
        (Some(r), Some(c)) => pool
            .get_cached_raw_message(account_id, chat_id, message_id)
            .and_then(|msg| extract_callback_bytes_from_raw_msg(&msg, r, c)),
        _ => None,
    };
    if bytes_data.is_none() {
        bytes_data = decode_callback_data(data);
    }

    if pool
        .get_account_info(account_id)
        .and_then(|i| i.is_bot)
        .unwrap_or(false)
    {
        // Bots cannot invoke messages.getBotCallbackAnswer directly; relay via a connected user account if present.
        for acc in pool.list_connected_accounts() {
            if acc.is_bot.unwrap_or(false) {
                continue;
            }
            if let Ok(user_client) = pool.get_connected_client(&acc.id) {
                if let Ok(peer) = pool.resolve_input_peer(&acc.id, chat_id).await {
                    if let Ok(tl::enums::messages::BotCallbackAnswer::Answer(ans)) = user_client
                        .invoke(&tl::functions::messages::GetBotCallbackAnswer {
                            game: false,
                            peer,
                            msg_id: message_id,
                            data: bytes_data.clone(),
                            password: None,
                        })
                        .await
                    {
                        return Ok(json!({
                            "message": ans.message,
                            "alert": ans.alert,
                            "url": ans.url,
                        }));
                    }
                }
            }
        }
        return Ok(json!({
            "alert": false,
            "message": "BOT_METHOD_INVALID: Bot accounts cannot directly click inline callback buttons.",
        }));
    }

    let peer = pool.resolve_input_peer(account_id, chat_id).await?;
    let res = client
        .invoke(&tl::functions::messages::GetBotCallbackAnswer {
            game: false,
            peer: peer.clone(),
            msg_id: message_id,
            data: bytes_data,
            password: None,
        })
        .await;

    let ans = match res {
        Ok(tl::enums::messages::BotCallbackAnswer::Answer(a)) => a,
        Err(err)
            if err.to_string().contains("DATA_INVALID")
                && row.is_some()
                && col.is_some() =>
        {
            let (r, c) = (row.unwrap(), col.unwrap());
            let fresh_msg = match &peer {
                tl::enums::InputPeer::Channel(ch) => client
                    .invoke(&tl::functions::channels::GetMessages {
                        channel: tl::enums::InputChannel::Channel(tl::types::InputChannel {
                            channel_id: ch.channel_id,
                            access_hash: ch.access_hash,
                        }),
                        id: vec![tl::enums::InputMessage::Id(tl::types::InputMessageId {
                            id: message_id,
                        })],
                    })
                    .await
                    .ok()
                    .and_then(|res| match res {
                        tl::enums::messages::Messages::ChannelMessages(cm) => {
                            cm.messages.into_iter().find(|m| m.id() == message_id)
                        }
                        _ => None,
                    }),
                _ => client
                    .invoke(&tl::functions::messages::GetMessages {
                        id: vec![tl::enums::InputMessage::Id(tl::types::InputMessageId {
                            id: message_id,
                        })],
                    })
                    .await
                    .ok()
                    .and_then(|res| match res {
                        tl::enums::messages::Messages::Messages(mm) => {
                            mm.messages.into_iter().find(|m| m.id() == message_id)
                        }
                        _ => None,
                    }),
            };

            let fresh_bytes = fresh_msg
                .as_ref()
                .and_then(|m| extract_callback_bytes_from_raw_msg(m, r, c))
                .ok_or_else(|| format!("messages.getBotCallbackAnswer failed: {err}"))?;

            let tl::enums::messages::BotCallbackAnswer::Answer(retry_ans) = client
                .invoke(&tl::functions::messages::GetBotCallbackAnswer {
                    game: false,
                    peer,
                    msg_id: message_id,
                    data: Some(fresh_bytes),
                    password: None,
                })
                .await
                .map_err(|e| format!("messages.getBotCallbackAnswer retry failed: {e}"))?;
            retry_ans
        }
        Err(e) => return Err(format!("messages.getBotCallbackAnswer failed: {e}")),
    };

    Ok(json!({
        "message": ans.message,
        "alert": ans.alert,
        "url": ans.url,
    }))
}

pub async fn request_web_view(
    pool: &MtprotoPool,
    account_id: &str,
    peer_id: &str,
    bot_id: &str,
    url: Option<&str>,
    start_param: Option<&str>,
    from_bot_menu: bool,
) -> Result<Value, String> {
    let client = pool.get_connected_client(account_id)?;
    let peer = pool.resolve_input_peer(account_id, peer_id).await?;
    let bot = pool.resolve_input_user(account_id, bot_id).await?;

    let res = client
        .invoke(&tl::functions::messages::RequestWebView {
            from_bot_menu,
            silent: false,
            compact: false,
            fullscreen: false,
            peer,
            bot,
            url: url.map(str::to_string).filter(|s| !s.is_empty()),
            start_param: start_param.map(str::to_string).filter(|s| !s.is_empty()),
            theme_params: Some(default_webview_theme_params()),
            platform: "tdesktop".to_string(),
            reply_to: None,
            send_as: None,
        })
        .await
        .map_err(|e| format!("messages.requestWebView failed: {e}"))?;

    let tl::enums::WebViewResult::Url(wv) = res;
    Ok(json!({
        "url": wv.url,
        "queryId": wv.query_id.map(|q| q.to_string()),
        "fullsize": wv.fullsize,
        "fullscreen": wv.fullscreen,
    }))
}

pub async fn prolong_web_view(
    pool: &MtprotoPool,
    account_id: &str,
    peer_id: &str,
    bot_id: &str,
    query_id: &str,
    silent: bool,
) -> Result<bool, String> {
    let client = pool.get_connected_client(account_id)?;
    let peer = pool.resolve_input_peer(account_id, peer_id).await?;
    let bot = pool.resolve_input_user(account_id, bot_id).await?;
    let qid = query_id
        .trim()
        .parse::<i64>()
        .map_err(|_| format!("Invalid WebView queryId: {query_id}"))?;

    client
        .invoke(&tl::functions::messages::ProlongWebView {
            silent,
            peer,
            bot,
            query_id: qid,
            reply_to: None,
            send_as: None,
        })
        .await
        .map_err(|e| format!("messages.prolongWebView failed: {e}"))
}

pub async fn send_web_view_data(
    pool: &MtprotoPool,
    account_id: &str,
    bot_peer_id: &str,
    button_text: &str,
    data: &str,
) -> Result<bool, String> {
    let client = pool.get_connected_client(account_id)?;
    let bot = pool.resolve_input_user(account_id, bot_peer_id).await?;
    let random_id = rand::random::<i64>().abs().max(1);

    client
        .invoke(&tl::functions::messages::SendWebViewData {
            bot,
            random_id,
            button_text: button_text.to_string(),
            data: data.to_string(),
        })
        .await
        .map_err(|e| format!("messages.sendWebViewData failed: {e}"))?;
    Ok(true)
}

pub async fn request_simple_web_view(
    pool: &MtprotoPool,
    account_id: &str,
    bot_id: &str,
    url: Option<&str>,
    start_param: Option<&str>,
    from_switch_webview: bool,
    from_side_menu: bool,
) -> Result<Value, String> {
    let client = pool.get_connected_client(account_id)?;
    let bot = pool.resolve_input_user(account_id, bot_id).await?;

    let res = client
        .invoke(&tl::functions::messages::RequestSimpleWebView {
            from_switch_webview,
            from_side_menu,
            compact: false,
            fullscreen: false,
            bot,
            url: url.map(str::to_string).filter(|s| !s.is_empty()),
            start_param: start_param.map(str::to_string).filter(|s| !s.is_empty()),
            theme_params: Some(default_webview_theme_params()),
            platform: "tdesktop".to_string(),
        })
        .await
        .map_err(|e| format!("messages.requestSimpleWebView failed: {e}"))?;

    let tl::enums::WebViewResult::Url(wv) = res;
    Ok(json!({
        "url": wv.url,
        "queryId": wv.query_id.map(|q| q.to_string()),
        "fullsize": wv.fullsize,
        "fullscreen": wv.fullscreen,
    }))
}

pub async fn get_bot_info(
    pool: &MtprotoPool,
    account_id: &str,
    bot_id: Option<&str>,
    lang_code: Option<&str>,
) -> Result<Value, String> {
    let client = pool.get_connected_client(account_id)?;
    let bot = match bot_id.filter(|s| !s.trim().is_empty()) {
        Some(bid) => Some(pool.resolve_input_user(account_id, bid).await?),
        None => None,
    };

    let res = client
        .invoke(&tl::functions::bots::GetBotInfo {
            bot,
            lang_code: lang_code.unwrap_or("").to_string(),
        })
        .await
        .map_err(|e| format!("bots.getBotInfo failed: {e}"))?;

    let tl::enums::bots::BotInfo::Info(info) = res;
    Ok(json!({
        "name": info.name,
        "about": info.about,
        "description": info.description,
    }))
}

pub async fn get_bot_full_info(
    pool: &MtprotoPool,
    account_id: &str,
    bot_id: Option<&str>,
    lang_code: Option<&str>,
) -> Result<BotFullInfo, String> {
    let client = pool.get_connected_client(account_id)?;
    let input_bot = match bot_id.filter(|s| !s.trim().is_empty()) {
        Some(bid) => Some(pool.resolve_input_user(account_id, bid).await?),
        None => None,
    };

    let info_res = client
        .invoke(&tl::functions::bots::GetBotInfo {
            bot: input_bot.clone(),
            lang_code: lang_code.unwrap_or("").to_string(),
        })
        .await
        .map_err(|e| format!("bots.getBotInfo failed: {e}"))?;
    let tl::enums::bots::BotInfo::Info(bot_info) = info_res;

    let full_target = input_bot.unwrap_or(tl::enums::InputUser::UserSelf);
    match client
        .invoke(&tl::functions::users::GetFullUser { id: full_target })
        .await
    {
        Ok(tl::enums::users::UserFull::Full(uf)) => {
            let lookup = TlPeerLookup::from_vecs(uf.users.clone(), uf.chats.clone());
            pool.cache_tl_peers(account_id, &lookup).await;
            let tl::enums::UserFull::Full(full) = uf.full_user;
            let target_user = uf
                .users
                .iter()
                .find_map(|u| match u {
                    tl::enums::User::User(usr) if usr.id == full.id => Some(usr),
                    _ => None,
                })
                .or_else(|| {
                    uf.users.first().and_then(|u| match u {
                        tl::enums::User::User(usr) => Some(usr),
                        _ => None,
                    })
                });
            Ok(map_bot_full_info(target_user, Some(&full), Some(&bot_info)))
        }
        Err(_) => Ok(map_bot_full_info(None, None, Some(&bot_info))),
    }
}

pub fn build_set_bot_settings_request(
    bot: Option<tl::enums::InputUser>,
    settings: &BotSettingsInput,
) -> tl::functions::bots::SetBotSettings {
    tl::functions::bots::SetBotSettings {
        bot,
        inline_mode: settings.inline_mode,
        inline_placeholder: settings.inline_placeholder.clone(),
        inline_geo: settings.inline_geo,
        inline_feedback: settings.inline_feedback,
        nochats: settings.nochats,
        chat_history: settings.chat_history,
        business: settings.business,
        can_manage_bots: settings.can_manage_bots,
        guestchat: settings.guestchat,
        guard: settings.guard,
        forum_view: settings.forum_view,
        forum_can_manage_topics: settings.forum_can_manage_topics,
        forum_sidebar: settings.forum_sidebar.or(settings.has_topic_sidebar),
        bot_to_bot_communication_mode: settings.bot_to_bot_communication_mode,
        callback_mode: settings.callback_mode.clone(),
    }
}

pub async fn set_bot_settings(
    pool: &MtprotoPool,
    account_id: &str,
    bot_id: Option<&str>,
    settings: BotSettingsInput,
) -> Result<Value, String> {
    let client = pool.get_connected_client(account_id)?;
    let bot = match bot_id.filter(|s| !s.trim().is_empty()) {
        Some(bid) => Some(pool.resolve_input_user(account_id, bid).await?),
        None => None,
    };

    let req = build_set_bot_settings_request(bot, &settings);
    let tl::enums::User::User(u) = client
        .invoke(&req)
        .await
        .map_err(|e| format!("bots.setBotSettings failed: {e}"))?
    else {
        return Ok(json!({ "ok": true }));
    };

    Ok(json!({
        "id": u.id.to_string(),
        "username": u.username,
        "botForumSidebar": u.bot_forum_sidebar,
        "hasTopicSidebar": u.bot_forum_sidebar,
        "botForumView": u.bot_forum_view,
        "botForumCanManageTopics": u.bot_forum_can_manage_topics,
        "canManageBots": u.bot_can_manage_bots,
        "botGuestchat": u.bot_guestchat,
        "botGuard": u.bot_guard,
    }))
}

pub async fn get_bot_widget_query_answer(
    pool: &MtprotoPool,
    account_id: &str,
    peer_id: &str,
    msg_id: i32,
    data: &[u8],
) -> Result<Value, String> {
    let client = pool.get_connected_client(account_id)?;
    let peer = pool.resolve_input_peer(account_id, peer_id).await?;
    let tl::enums::messages::BotWidgetQueryAnswer::Answer(ans) = client
        .invoke(&tl::functions::messages::GetBotWidgetQueryAnswer {
            peer,
            msg_id,
            query_type: tl::enums::WidgetQueryType::Data(tl::types::WidgetQueryTypeData {
                with_wallet: false,
            }),
            data: data.to_vec(),
        })
        .await
        .map_err(|e| format!("messages.getBotWidgetQueryAnswer failed: {e}"))?;
    Ok(json!({ "result": ans.result }))
}

pub fn map_widget_public_data_to_json(res: &tl::enums::messages::WidgetPublicData) -> Value {
    match res {
        tl::enums::messages::WidgetPublicData::NotModified(nm) => json!({
            "modified": false,
            "period": nm.period,
        }),
        tl::enums::messages::WidgetPublicData::Data(d) => json!({
            "modified": true,
            "hash": d.hash.to_string(),
            "data": d.data,
            "period": d.period,
        }),
    }
}

pub async fn get_widget_public_data(
    pool: &MtprotoPool,
    account_id: &str,
    peer_id: &str,
    msg_id: i32,
    hash: i64,
) -> Result<Value, String> {
    let client = pool.get_connected_client(account_id)?;
    let peer = pool.resolve_input_peer(account_id, peer_id).await?;
    let res = client
        .invoke(&tl::functions::messages::GetWidgetPublicData { peer, msg_id, hash })
        .await
        .map_err(|e| format!("messages.getWidgetPublicData failed: {e}"))?;
    Ok(map_widget_public_data_to_json(&res))
}

pub async fn set_bot_commands(
    pool: &MtprotoPool,
    account_id: &str,
    commands: &[BotCommandInput],
    lang_code: Option<&str>,
) -> Result<bool, String> {
    let client = pool.get_connected_client(account_id)?;
    let tl_commands: Vec<tl::enums::BotCommand> = commands
        .iter()
        .map(|c| {
            tl::enums::BotCommand::Command(tl::types::BotCommand {
                ephemeral: false,
                command: c.command.trim().trim_start_matches('/').to_string(),
                description: c.description.clone(),
            })
        })
        .collect();

    client
        .invoke(&tl::functions::bots::SetBotCommands {
            scope: tl::enums::BotCommandScope::Default,
            lang_code: lang_code.unwrap_or("").to_string(),
            commands: tl_commands,
        })
        .await
        .map_err(|e| format!("bots.setBotCommands failed: {e}"))
}

pub fn map_bot_menu_button_to_json(button: &tl::enums::BotMenuButton) -> Value {
    match button {
        tl::enums::BotMenuButton::Commands => {
            json!({ "type": "commands", "text": "Commands" })
        }
        tl::enums::BotMenuButton::Button(b) => {
            json!({ "type": "web_app", "text": b.text, "url": b.url })
        }
        tl::enums::BotMenuButton::Default => {
            json!({ "type": "default" })
        }
    }
}

pub async fn get_bot_menu_button(
    pool: &MtprotoPool,
    account_id: &str,
    bot_id: &str,
) -> Result<Value, String> {
    let client = pool.get_connected_client(account_id)?;
    let user_id = pool.resolve_input_user(account_id, bot_id).await?;
    let res = client
        .invoke(&tl::functions::bots::GetBotMenuButton { user_id })
        .await
        .map_err(|e| format!("bots.getBotMenuButton failed: {e}"))?;
    Ok(map_bot_menu_button_to_json(&res))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_map_bot_menu_button_to_json() {
        assert_eq!(
            map_bot_menu_button_to_json(&tl::enums::BotMenuButton::Default),
            json!({ "type": "default" })
        );
        assert_eq!(
            map_bot_menu_button_to_json(&tl::enums::BotMenuButton::Commands),
            json!({ "type": "commands", "text": "Commands" })
        );
        assert_eq!(
            map_bot_menu_button_to_json(&tl::enums::BotMenuButton::Button(
                tl::types::BotMenuButton {
                    text: "Open App".to_string(),
                    url: "https://example.com/app".to_string(),
                }
            )),
            json!({ "type": "web_app", "text": "Open App", "url": "https://example.com/app" })
        );
    }

    #[test]
    fn test_bot_settings_has_topic_sidebar_and_widget_public_data() {
        let req = build_set_bot_settings_request(
            None,
            &BotSettingsInput {
                has_topic_sidebar: Some(true),
                forum_view: Some(true),
                ..Default::default()
            },
        );
        assert_eq!(req.forum_sidebar, Some(true));
        assert_eq!(req.forum_view, Some(true));

        let modified = map_widget_public_data_to_json(
            &tl::enums::messages::WidgetPublicData::Data(tl::types::messages::WidgetPublicData {
                hash: 777,
                data: "{\"ok\":true}".to_string(),
                period: 30,
            }),
        );
        assert_eq!(modified["modified"], json!(true));
        assert_eq!(modified["data"], json!("{\"ok\":true}"));

        let not_modified = map_widget_public_data_to_json(
            &tl::enums::messages::WidgetPublicData::NotModified(
                tl::types::messages::WidgetPublicDataNotModified { period: 60 },
            ),
        );
        assert_eq!(not_modified["modified"], json!(false));
        assert_eq!(not_modified["period"], json!(60));
    }
}
