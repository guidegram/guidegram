use crate::mtproto::client_pool::MtprotoPool;
use crate::mtproto::mappers::{format_user_name, TlPeerLookup};
use grammers_tl_types as tl;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StatsValuePair {
    pub current: f64,
    pub previous: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StatsPeriod {
    pub min_date: i32,
    pub max_date: i32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ChatStatsTopPoster {
    pub peer_id: String,
    pub title: String,
    pub messages: i32,
    pub avg_chars: i32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ChatStatsTopAdmin {
    pub peer_id: String,
    pub title: String,
    pub deleted: i32,
    pub kicked: i32,
    pub banned: i32,
    pub reports: i32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ChatStatsTopInviter {
    pub peer_id: String,
    pub title: String,
    pub invitations: i32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EnabledNotificationsStats {
    pub part: f64,
    pub total: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct ChatStatsPayload {
    pub kind: String,
    pub timeframe_days: Option<i32>,
    pub period: Option<StatsPeriod>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub members: Option<StatsValuePair>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub messages: Option<StatsValuePair>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub viewers: Option<StatsValuePair>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub posters: Option<StatsValuePair>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub followers: Option<StatsValuePair>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub views_per_post: Option<StatsValuePair>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub shares_per_post: Option<StatsValuePair>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub reactions_per_post: Option<StatsValuePair>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub views_per_story: Option<StatsValuePair>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub shares_per_story: Option<StatsValuePair>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub reactions_per_story: Option<StatsValuePair>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub enabled_notifications: Option<EnabledNotificationsStats>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub graphs: Option<Value>,
    pub top_posters: Vec<ChatStatsTopPoster>,
    pub top_admins: Vec<ChatStatsTopAdmin>,
    pub top_inviters: Vec<ChatStatsTopInviter>,
}

fn map_abs_val(v: &tl::enums::StatsAbsValueAndPrev) -> StatsValuePair {
    let tl::enums::StatsAbsValueAndPrev::Prev(p) = v;
    StatsValuePair {
        current: p.current,
        previous: p.previous,
    }
}

fn map_stats_graph(g: &tl::enums::StatsGraph) -> Value {
    match g {
        tl::enums::StatsGraph::Graph(gr) => {
            let tl::enums::DataJson::Json(dj) = &gr.json;
            let parsed: Value = serde_json::from_str(&dj.data).unwrap_or_else(|_| Value::String(dj.data.clone()));
            json!({
                "type": "graph",
                "json": parsed,
                "zoomToken": gr.zoom_token,
            })
        }
        tl::enums::StatsGraph::Async(a) => json!({
            "type": "async",
            "token": a.token,
        }),
        tl::enums::StatsGraph::Error(e) => json!({
            "type": "error",
            "error": e.error,
        }),
    }
}

pub fn filter_graph_for_timeframe(graph_json: &Value, timeframe_days: i32) -> Value {
    if timeframe_days <= 0 {
        return graph_json.clone();
    }
    let Some(obj) = graph_json.as_object() else {
        return graph_json.clone();
    };
    let Some(columns) = obj.get("columns").and_then(|c| c.as_array()) else {
        return graph_json.clone();
    };
    let Some(x_col) = columns.iter().find(|c| {
        c.as_array()
            .and_then(|a| a.first())
            .and_then(|v| v.as_str())
            == Some("x")
    }) else {
        return graph_json.clone();
    };
    let Some(x_arr) = x_col.as_array() else {
        return graph_json.clone();
    };
    if x_arr.len() <= 2 {
        return graph_json.clone();
    }

    let max_ts = x_arr
        .iter()
        .skip(1)
        .filter_map(|v| v.as_i64())
        .max()
        .unwrap_or(0);
    if max_ts == 0 {
        return graph_json.clone();
    }
    // Telegram graph X timestamps are milliseconds if > 1e12, else seconds
    let day_unit = if max_ts > 1_000_000_000_000 {
        86_400_000i64
    } else {
        86_400i64
    };
    let cutoff = max_ts.saturating_sub((timeframe_days as i64) * day_unit);

    let keep_indices: Vec<usize> = x_arr
        .iter()
        .enumerate()
        .skip(1)
        .filter_map(|(idx, v)| v.as_i64().filter(|&ts| ts >= cutoff).map(|_| idx))
        .collect();

    if keep_indices.is_empty() {
        return graph_json.clone();
    }

    let mut next_cols = Vec::with_capacity(columns.len());
    for col in columns {
        if let Some(arr) = col.as_array() {
            let mut filtered = Vec::with_capacity(keep_indices.len() + 1);
            if let Some(label) = arr.first() {
                filtered.push(label.clone());
            }
            for &idx in &keep_indices {
                if let Some(val) = arr.get(idx) {
                    filtered.push(val.clone());
                }
            }
            next_cols.push(Value::Array(filtered));
        } else {
            next_cols.push(col.clone());
        }
    }

    let mut cloned = obj.clone();
    cloned.insert("columns".to_string(), Value::Array(next_cols));
    Value::Object(cloned)
}

pub fn export_chat_stats_json(payload: &ChatStatsPayload) -> Result<String, String> {
    serde_json::to_string_pretty(payload).map_err(|e| format!("Failed exporting stats JSON: {e}"))
}

pub fn export_chat_stats_csv(payload: &ChatStatsPayload) -> String {
    let mut lines = vec!["section,label,current,previous,extra".to_string()];

    let push_pair = |lines: &mut Vec<String>, name: &str, pair: &Option<StatsValuePair>| {
        if let Some(p) = pair {
            lines.push(format!("summary,{name},{},{},", p.current, p.previous));
        }
    };
    push_pair(&mut lines, "members", &payload.members);
    push_pair(&mut lines, "messages", &payload.messages);
    push_pair(&mut lines, "viewers", &payload.viewers);
    push_pair(&mut lines, "posters", &payload.posters);
    push_pair(&mut lines, "followers", &payload.followers);
    push_pair(&mut lines, "viewsPerPost", &payload.views_per_post);
    push_pair(&mut lines, "sharesPerPost", &payload.shares_per_post);
    push_pair(&mut lines, "reactionsPerPost", &payload.reactions_per_post);

    for p in &payload.top_posters {
        lines.push(format!(
            "top_poster,{},{},{},avgChars={}",
            csv_escape(&p.title),
            p.messages,
            p.peer_id,
            p.avg_chars
        ));
    }
    for a in &payload.top_admins {
        lines.push(format!(
            "top_admin,{},{},{},kicked={};banned={};reports={}",
            csv_escape(&a.title),
            a.deleted,
            a.peer_id,
            a.kicked,
            a.banned,
            a.reports
        ));
    }
    for i in &payload.top_inviters {
        lines.push(format!(
            "top_inviter,{},{},{},",
            csv_escape(&i.title),
            i.invitations,
            i.peer_id
        ));
    }

    lines.join("\n")
}

fn csv_escape(s: &str) -> String {
    if s.contains([',', '"', '\n', '\r']) {
        format!("\"{}\"", s.replace('"', "\"\""))
    } else {
        s.to_string()
    }
}

pub async fn get_chat_stats(
    pool: &MtprotoPool,
    account_id: &str,
    chat_id: &str,
    dark: bool,
    timeframe_days: Option<i32>,
) -> Result<Value, String> {
    let client = match pool.get_connected_client(account_id) {
        Ok(c) => c,
        Err(_) => {
            return Ok(json!({
                "ok": false,
                "error": "unavailable",
                "message": "Telegram client is not connected.",
            }));
        }
    };

    let Ok(input_channel) = pool.resolve_input_channel(account_id, chat_id).await else {
        return Ok(json!({
            "ok": false,
            "error": "not_supergroup",
            "message": "Official statistics are only available for supergroups and channels.",
        }));
    };

    let channels_res = client
        .invoke(&tl::functions::channels::GetChannels {
            id: vec![input_channel.clone()],
        })
        .await;
    let is_broadcast = match channels_res {
        Ok(tl::enums::messages::Chats::Chats(c)) => {
            matches!(c.chats.first(), Some(tl::enums::Chat::Channel(ch)) if ch.broadcast)
        }
        Ok(tl::enums::messages::Chats::Slice(c)) => {
            matches!(c.chats.first(), Some(tl::enums::Chat::Channel(ch)) if ch.broadcast)
        }
        Err(_) => false,
    };

    if is_broadcast {
        match client
            .invoke(&tl::functions::stats::GetBroadcastStats {
                dark,
                channel: input_channel,
            })
            .await
        {
            Ok(tl::enums::stats::BroadcastStats::Stats(bs)) => {
                let tl::enums::StatsDateRangeDays::Days(per) = &bs.period;
                let tl::enums::StatsPercentValue::Value(notif) = &bs.enabled_notifications;
                let mut growth = map_stats_graph(&bs.growth_graph);
                let mut followers = map_stats_graph(&bs.followers_graph);
                if let Some(days) = timeframe_days {
                    if let Some(g_json) = growth.get("json").cloned() {
                        growth["json"] = filter_graph_for_timeframe(&g_json, days);
                    }
                    if let Some(f_json) = followers.get("json").cloned() {
                        followers["json"] = filter_graph_for_timeframe(&f_json, days);
                    }
                }
                let payload = ChatStatsPayload {
                    kind: "broadcast".to_string(),
                    timeframe_days,
                    period: Some(StatsPeriod {
                        min_date: per.min_date,
                        max_date: per.max_date,
                    }),
                    followers: Some(map_abs_val(&bs.followers)),
                    views_per_post: Some(map_abs_val(&bs.views_per_post)),
                    shares_per_post: Some(map_abs_val(&bs.shares_per_post)),
                    reactions_per_post: Some(map_abs_val(&bs.reactions_per_post)),
                    views_per_story: Some(map_abs_val(&bs.views_per_story)),
                    shares_per_story: Some(map_abs_val(&bs.shares_per_story)),
                    reactions_per_story: Some(map_abs_val(&bs.reactions_per_story)),
                    enabled_notifications: Some(EnabledNotificationsStats {
                        part: notif.part,
                        total: notif.total,
                    }),
                    graphs: Some(json!({
                        "growth": growth,
                        "followers": followers,
                        "mute": map_stats_graph(&bs.mute_graph),
                        "topHours": map_stats_graph(&bs.top_hours_graph),
                        "interactions": map_stats_graph(&bs.interactions_graph),
                        "ivInteractions": map_stats_graph(&bs.iv_interactions_graph),
                        "viewsBySource": map_stats_graph(&bs.views_by_source_graph),
                        "newFollowersBySource": map_stats_graph(&bs.new_followers_by_source_graph),
                        "languages": map_stats_graph(&bs.languages_graph),
                        "reactionsByEmotion": map_stats_graph(&bs.reactions_by_emotion_graph),
                        "storyInteractions": map_stats_graph(&bs.story_interactions_graph),
                        "storyReactionsByEmotion": map_stats_graph(&bs.story_reactions_by_emotion_graph),
                    })),
                    ..Default::default()
                };
                Ok(json!({
                    "ok": true,
                    "kind": "broadcast",
                    "stats": payload,
                }))
            }
            Err(e) => Ok(map_stats_error(&e.to_string())),
        }
    } else {
        match client
            .invoke(&tl::functions::stats::GetMegagroupStats {
                dark,
                channel: input_channel,
            })
            .await
        {
            Ok(tl::enums::stats::MegagroupStats::Stats(ms)) => {
                let lookup = TlPeerLookup::from_vecs(ms.users.clone(), Vec::new());
                pool.cache_tl_peers(account_id, &lookup).await;

                let tl::enums::StatsDateRangeDays::Days(per) = &ms.period;
                let mut growth = map_stats_graph(&ms.growth_graph);
                let mut members_g = map_stats_graph(&ms.members_graph);
                if let Some(days) = timeframe_days {
                    if let Some(g_json) = growth.get("json").cloned() {
                        growth["json"] = filter_graph_for_timeframe(&g_json, days);
                    }
                    if let Some(m_json) = members_g.get("json").cloned() {
                        members_g["json"] = filter_graph_for_timeframe(&m_json, days);
                    }
                }

                let name_for = |uid: i64| -> String {
                    lookup
                        .users
                        .get(&uid)
                        .map(format_user_name)
                        .unwrap_or_else(|| uid.to_string())
                };

                let top_posters = ms
                    .top_posters
                    .into_iter()
                    .map(|tl::enums::StatsGroupTopPoster::Poster(p)| ChatStatsTopPoster {
                        peer_id: p.user_id.to_string(),
                        title: name_for(p.user_id),
                        messages: p.messages,
                        avg_chars: p.avg_chars,
                    })
                    .collect();

                let top_admins = ms
                    .top_admins
                    .into_iter()
                    .map(|tl::enums::StatsGroupTopAdmin::Admin(a)| ChatStatsTopAdmin {
                        peer_id: a.user_id.to_string(),
                        title: name_for(a.user_id),
                        deleted: a.deleted,
                        kicked: a.kicked,
                        banned: a.banned,
                        reports: 0,
                    })
                    .collect();

                let top_inviters = ms
                    .top_inviters
                    .into_iter()
                    .map(|tl::enums::StatsGroupTopInviter::Inviter(i)| ChatStatsTopInviter {
                        peer_id: i.user_id.to_string(),
                        title: name_for(i.user_id),
                        invitations: i.invitations,
                    })
                    .collect();

                let payload = ChatStatsPayload {
                    kind: "megagroup".to_string(),
                    timeframe_days,
                    period: Some(StatsPeriod {
                        min_date: per.min_date,
                        max_date: per.max_date,
                    }),
                    members: Some(map_abs_val(&ms.members)),
                    messages: Some(map_abs_val(&ms.messages)),
                    viewers: Some(map_abs_val(&ms.viewers)),
                    posters: Some(map_abs_val(&ms.posters)),
                    graphs: Some(json!({
                        "growth": growth,
                        "members": members_g,
                        "newMembersBySource": map_stats_graph(&ms.new_members_by_source_graph),
                        "languages": map_stats_graph(&ms.languages_graph),
                        "messages": map_stats_graph(&ms.messages_graph),
                        "actions": map_stats_graph(&ms.actions_graph),
                        "topHours": map_stats_graph(&ms.top_hours_graph),
                        "weekdays": map_stats_graph(&ms.weekdays_graph),
                    })),
                    top_posters,
                    top_admins,
                    top_inviters,
                    ..Default::default()
                };

                Ok(json!({
                    "ok": true,
                    "kind": "megagroup",
                    "stats": payload,
                }))
            }
            Err(e) => Ok(map_stats_error(&e.to_string())),
        }
    }
}

fn map_stats_error(msg: &str) -> Value {
    if msg.contains("CHAT_ADMIN_REQUIRED") {
        json!({
            "ok": false,
            "error": "admin_required",
            "message": "Telegram did not return statistics. This usually happens when the chat is too small or inactive, or your account does not have admin rights.",
        })
    } else if msg.contains("MEGAGROUP_REQUIRED") {
        json!({
            "ok": false,
            "error": "not_supergroup",
            "message": "This chat is not a supergroup.",
        })
    } else if msg.contains("BROADCAST_REQUIRED") {
        json!({
            "ok": false,
            "error": "not_channel",
            "message": "This chat is not a broadcast channel.",
        })
    } else if msg.contains("CHANNEL_INVALID") || msg.contains("CHANNEL_PRIVATE") {
        json!({
            "ok": false,
            "error": "unavailable",
            "message": "This chat is not available for statistics.",
        })
    } else {
        json!({
            "ok": false,
            "error": "unknown",
            "message": msg,
        })
    }
}

pub async fn get_message_public_forwards(
    pool: &MtprotoPool,
    account_id: &str,
    channel_id: &str,
    msg_id: i32,
    offset: Option<&str>,
    limit: Option<i32>,
) -> Result<Value, String> {
    let client = pool.get_connected_client(account_id)?;
    let channel = pool.resolve_input_channel(account_id, channel_id).await?;
    let res = client
        .invoke(&tl::functions::stats::GetMessagePublicForwards {
            channel,
            msg_id,
            offset: offset.unwrap_or("").to_string(),
            limit: limit.unwrap_or(50).clamp(1, 100),
        })
        .await
        .map_err(|e| format!("stats.getMessagePublicForwards failed: {e}"))?;

    let tl::enums::stats::PublicForwards::Forwards(pf) = &res;
    let lookup = TlPeerLookup::from_vecs(pf.users.clone(), pf.chats.clone());
    pool.cache_tl_peers(account_id, &lookup).await;

    serde_json::to_value(&res).map_err(|e| e.to_string())
}

pub async fn load_async_graph(
    pool: &MtprotoPool,
    account_id: &str,
    token: &str,
    x: Option<i64>,
) -> Result<Value, String> {
    let client = pool.get_connected_client(account_id)?;
    let res = client
        .invoke(&tl::functions::stats::LoadAsyncGraph {
            token: token.to_string(),
            x,
        })
        .await
        .map_err(|e| format!("stats.loadAsyncGraph failed: {e}"))?;
    Ok(map_stats_graph(&res))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_filter_graph_for_timeframe_and_exports() {
        let graph = json!({
            "columns": [
                ["x", 1000, 87400, 173800, 260200, 346600],
                ["y0", 10, 20, 30, 40, 50]
            ]
        });
        // max_ts = 346600, 1 day = 86400 -> cutoff = 260200 -> keeps last 2 points
        let filtered = filter_graph_for_timeframe(&graph, 1);
        let cols = filtered["columns"].as_array().unwrap();
        assert_eq!(cols[0].as_array().unwrap(), &vec![json!("x"), json!(260200), json!(346600)]);
        assert_eq!(cols[1].as_array().unwrap(), &vec![json!("y0"), json!(40), json!(50)]);

        let payload = ChatStatsPayload {
            kind: "megagroup".to_string(),
            timeframe_days: Some(7),
            members: Some(StatsValuePair {
                current: 150.0,
                previous: 120.0,
            }),
            top_posters: vec![ChatStatsTopPoster {
                peer_id: "42".to_string(),
                title: "Ali, Reza".to_string(),
                messages: 18,
                avg_chars: 64,
            }],
            ..Default::default()
        };

        let json_out = export_chat_stats_json(&payload).unwrap();
        assert!(json_out.contains("\"megagroup\""));
        assert!(json_out.contains("Ali, Reza"));

        let csv_out = export_chat_stats_csv(&payload);
        assert!(csv_out.contains("summary,members,150,120,"));
        assert!(csv_out.contains("top_poster,\"Ali, Reza\",18,42,avgChars=64"));
    }
}
