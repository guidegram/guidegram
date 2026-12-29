use crate::models::{
    AccountOnlineTimelineData, AccountOnlineTimelineUser, AppUptimeInterval, ContactChangeEvent,
    ContactOnlineSessionItem, TimeRange, UserActivitySession, UserActivityStats,
};
use crate::storage::db::SqliteDb;
use rusqlite::{params, OptionalExtension};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::sync::Mutex;

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct UserSnapshot {
    pub id: String,
    pub name: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub username: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub phone: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub bio: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub personal_channel_id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub personal_channel_title: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub photo_id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub avatar_url: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_mutual_contact: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_contact: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub last_seen: Option<i64>,
    pub updated_at: i64,
}

const MAX_TRACKED_CLOCK_ENTRIES: usize = 4096;

#[derive(Default)]
pub struct ClockExclusionTracker {
    counts: Mutex<HashMap<(String, String), u32>>,
}

impl ClockExclusionTracker {
    pub fn new() -> Self {
        Self::default()
    }

    pub fn record_and_check(
        &self,
        db: &SqliteDb,
        account_id: &str,
        user_id: &str,
        old_name: &str,
        new_name: &str,
    ) -> Result<bool, String> {
        if !is_clock_name_change(old_name, new_name) {
            if let Ok(mut map) = self.counts.lock() {
                map.remove(&(account_id.to_string(), user_id.to_string()));
            }
            return Ok(false);
        }

        let count = {
            let mut map = self
                .counts
                .lock()
                .map_err(|_| "Clock tracker mutex poisoned".to_string())?;
            let key = (account_id.to_string(), user_id.to_string());
            if !map.contains_key(&key) && map.len() >= MAX_TRACKED_CLOCK_ENTRIES {
                map.retain(|_, v| *v >= 5);
                if map.len() >= MAX_TRACKED_CLOCK_ENTRIES {
                    map.clear();
                }
            }
            let entry = map.entry(key).or_insert(0);
            *entry = entry.saturating_add(1);
            *entry
        };

        if count >= 5 {
            if count % 5 == 0 {
                purge_clock_name_changes(db, account_id, user_id)?;
            }
            return Ok(true);
        }
        Ok(false)
    }
}

fn is_colon_char(ch: char) -> bool {
    matches!(ch, ':' | '：' | '﹕' | 'ː' | '∶')
}

fn is_multi_script_digit(ch: char) -> bool {
    ch.is_ascii_digit()
        || ('\u{0660}'..='\u{0669}').contains(&ch)
        || ('\u{06F0}'..='\u{06F9}').contains(&ch)
        || ('\u{1D7CE}'..='\u{1D805}').contains(&ch)
}

/// Detects purely clock/time-bot display name updates (e.g. "Name 03:52" -> "Name 03:53" or bold Unicode digits).
pub fn is_clock_name_change(old_name: &str, new_name: &str) -> bool {
    if old_name.is_empty() || new_name.is_empty() || old_name == new_name {
        return false;
    }
    if !old_name.chars().any(is_colon_char) && !new_name.chars().any(is_colon_char) {
        return false;
    }

    let old_chars: Vec<char> = old_name.chars().collect();
    let new_chars: Vec<char> = new_name.chars().collect();
    let min_len = old_chars.len().min(new_chars.len());

    let mut prefix_len = 0usize;
    while prefix_len < min_len && old_chars[prefix_len] == new_chars[prefix_len] {
        prefix_len += 1;
    }

    let mut suffix_len = 0usize;
    let max_suffix = min_len - prefix_len;
    while suffix_len < max_suffix
        && old_chars[old_chars.len() - 1 - suffix_len]
            == new_chars[new_chars.len() - 1 - suffix_len]
    {
        suffix_len += 1;
    }

    let old_diff = &old_chars[prefix_len..old_chars.len() - suffix_len];
    let new_diff = &new_chars[prefix_len..new_chars.len() - suffix_len];
    if old_diff.len() > 16 || new_diff.len() > 16 {
        return false;
    }

    let old_start = prefix_len.saturating_sub(6);
    let old_end = (old_chars.len() - suffix_len + 6).min(old_chars.len());
    let old_window = &old_chars[old_start..old_end];

    let new_start = prefix_len.saturating_sub(6);
    let new_end = (new_chars.len() - suffix_len + 6).min(new_chars.len());
    let new_window = &new_chars[new_start..new_end];

    let has_colon_in_window = old_window.iter().copied().any(is_colon_char)
        || new_window.iter().copied().any(is_colon_char);
    if !has_colon_in_window {
        return false;
    }

    old_diff.iter().copied().any(is_multi_script_digit)
        || new_diff.iter().copied().any(is_multi_script_digit)
        || (old_window.iter().copied().any(is_multi_script_digit)
            && new_window.iter().copied().any(is_multi_script_digit))
}

pub fn purge_clock_name_changes(
    db: &SqliteDb,
    account_id: &str,
    user_id: &str,
) -> Result<usize, String> {
    let rows = db.with_reader(|conn| {
        let mut stmt = conn
            .prepare(
                "SELECT id, old_value, new_value FROM contact_changes
                 WHERE account_id = ?1 AND user_id = ?2 AND change_type = 'name_change'",
            )
            .map_err(|e| e.to_string())?;
        let mapped = stmt
            .query_map(params![account_id, user_id], |r| {
                Ok((
                    r.get::<_, i64>(0)?,
                    r.get::<_, Option<String>>(1)?,
                    r.get::<_, Option<String>>(2)?,
                ))
            })
            .map_err(|e| e.to_string())?;
        let mut ids = Vec::new();
        for item in mapped {
            let (id, old_v, new_v) = item.map_err(|e| e.to_string())?;
            let old_s = old_v.as_deref().unwrap_or("");
            let new_s = new_v.as_deref().unwrap_or("");
            if is_clock_name_change(old_s, new_s) || new_s.chars().any(is_colon_char) {
                ids.push(id);
            }
        }
        Ok(ids)
    })?;

    if rows.is_empty() {
        return Ok(0);
    }

    db.with_writer(|conn| {
        let tx = conn.transaction().map_err(|e| e.to_string())?;
        let mut removed = 0usize;
        for id in rows {
            removed += tx
                .execute("DELETE FROM contact_changes WHERE id = ?1", params![id])
                .map_err(|e| e.to_string())?;
        }
        tx.commit().map_err(|e| e.to_string())?;
        Ok(removed)
    })
}

pub fn record_status_transition(
    db: &SqliteDb,
    account_id: &str,
    user_id: &str,
    status: &str,
    timestamp_sec: i64,
) -> Result<bool, String> {
    if account_id.is_empty() || user_id.is_empty() || user_id == account_id {
        return Ok(false);
    }

    db.with_writer(|conn| {
        let last: Option<(i64, String, Option<i64>)> = conn
            .query_row(
                "SELECT id, status, ended_at FROM activity_sessions
                 WHERE account_id = ?1 AND user_id = ?2
                 ORDER BY started_at DESC, id DESC LIMIT 1",
                params![account_id, user_id],
                |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)),
            )
            .optional()
            .map_err(|e| e.to_string())?;

        if status == "online" {
            if let Some((_, ref prev_status, prev_end)) = last {
                if prev_status == "online" && prev_end.is_none() {
                    return Ok(false);
                }
            }
            conn.execute(
                "INSERT INTO activity_sessions (account_id, user_id, status, started_at, ended_at)
                 VALUES (?1, ?2, 'online', ?3, NULL)",
                params![account_id, user_id, timestamp_sec],
            )
            .map_err(|e| e.to_string())?;
            return Ok(true);
        }

        if let Some((last_id, ref prev_status, prev_end)) = last {
            if prev_status == "online" && prev_end.is_none() {
                conn.execute(
                    "UPDATE activity_sessions SET ended_at = ?1 WHERE id = ?2",
                    params![timestamp_sec, last_id],
                )
                .map_err(|e| e.to_string())?;
                return Ok(true);
            }
            if prev_status != "online" {
                return Ok(false);
            }
        }

        conn.execute(
            "INSERT INTO activity_sessions (account_id, user_id, status, started_at, ended_at)
             VALUES (?1, ?2, ?3, ?4, ?4)",
            params![account_id, user_id, status, timestamp_sec],
        )
        .map_err(|e| e.to_string())?;
        Ok(true)
    })
}

pub fn record_contact_change(
    db: &SqliteDb,
    account_id: &str,
    event: &ContactChangeEvent,
) -> Result<(), String> {
    if account_id.is_empty() || event.user_id == account_id {
        return Ok(());
    }
    let mut clean = event.clone();
    clean.account_id = account_id.to_string();
    if clean
        .user_avatar_url
        .as_deref()
        .is_some_and(|s| s.starts_with("data:image"))
    {
        clean.user_avatar_url = None;
    }
    if clean
        .old_photo_url
        .as_deref()
        .is_some_and(|s| s.starts_with("data:image"))
    {
        clean.old_photo_url = None;
    }
    if clean
        .new_photo_url
        .as_deref()
        .is_some_and(|s| s.starts_with("data:image"))
    {
        clean.new_photo_url = None;
    }

    let payload_json = serde_json::to_string(&clean).map_err(|e| e.to_string())?;
    db.with_writer(|conn| {
        // Avoid duplicate event within 10 seconds for same user + type + new_value
        let dup: Option<i64> = conn
            .query_row(
                "SELECT id FROM contact_changes
                 WHERE account_id = ?1 AND user_id = ?2 AND change_type = ?3
                   AND ABS(detected_at - ?4) < 10
                   AND COALESCE(new_value, '') = COALESCE(?5, '')
                 LIMIT 1",
                params![
                    account_id,
                    clean.user_id,
                    clean.change_type,
                    clean.timestamp,
                    clean.new_value
                ],
                |r| r.get(0),
            )
            .optional()
            .map_err(|e| e.to_string())?;
        if dup.is_some() {
            return Ok(());
        }

        conn.execute(
            "INSERT INTO contact_changes (
                account_id, user_id, change_type, old_value, new_value, detected_at, payload_json
            ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
            params![
                account_id,
                clean.user_id,
                clean.change_type,
                clean.old_value,
                clean.new_value,
                clean.timestamp,
                payload_json
            ],
        )
        .map_err(|e| e.to_string())?;
        Ok(())
    })
}

fn escape_like_pattern(input: &str) -> String {
    let mut out = String::with_capacity(input.len());
    for ch in input.chars() {
        match ch {
            '\\' | '%' | '_' => {
                out.push('\\');
                out.push(ch);
            }
            _ => out.push(ch),
        }
    }
    out
}

pub fn get_contact_changes(
    db: &SqliteDb,
    account_id: &str,
    change_type: Option<&str>,
    query: Option<&str>,
    limit: usize,
) -> Result<Vec<ContactChangeEvent>, String> {
    let lim = limit.clamp(1, 500);
    let q_lc = query.map(|q| q.trim().to_lowercase()).filter(|q| !q.is_empty());
    let ct_filter = change_type.filter(|c| *c != "all" && !c.is_empty());

    db.with_reader(|conn| {
        let mut out = Vec::new();
        let decode_row = |r: &rusqlite::Row<'_>| {
            Ok((
                r.get::<_, Option<String>>(0)?,
                r.get::<_, String>(1)?,
                r.get::<_, String>(2)?,
                r.get::<_, Option<String>>(3)?,
                r.get::<_, Option<String>>(4)?,
                r.get::<_, i64>(5)?,
            ))
        };

        let mut push_if_matches = |row_res: rusqlite::Result<(
            Option<String>,
            String,
            String,
            Option<String>,
            Option<String>,
            i64,
        )>| -> Result<bool, String> {
            let (payload_opt, user_id, ct, old_v, new_v, ts) =
                row_res.map_err(|e| e.to_string())?;
            let ev = if let Some(json) = payload_opt {
                serde_json::from_str::<ContactChangeEvent>(&json).unwrap_or(ContactChangeEvent {
                    id: format!("change_{ts}_{user_id}"),
                    account_id: account_id.to_string(),
                    user_id,
                    timestamp: ts,
                    change_type: ct,
                    title: "Profile Change".to_string(),
                    old_value: old_v,
                    new_value: new_v,
                    ..Default::default()
                })
            } else {
                ContactChangeEvent {
                    id: format!("change_{ts}_{user_id}"),
                    account_id: account_id.to_string(),
                    user_id,
                    timestamp: ts,
                    change_type: ct,
                    title: "Profile Change".to_string(),
                    old_value: old_v,
                    new_value: new_v,
                    ..Default::default()
                }
            };
            if let Some(ref q) = q_lc {
                let matches = ev
                    .user_name
                    .as_deref()
                    .is_some_and(|s| s.to_lowercase().contains(q))
                    || ev
                        .user_username
                        .as_deref()
                        .is_some_and(|s| s.to_lowercase().contains(q))
                    || ev
                        .old_value
                        .as_deref()
                        .is_some_and(|s| s.to_lowercase().contains(q))
                    || ev
                        .new_value
                        .as_deref()
                        .is_some_and(|s| s.to_lowercase().contains(q))
                    || ev.user_id.to_lowercase().contains(q);
                if !matches {
                    return Ok(false);
                }
            }
            out.push(ev);
            Ok(out.len() >= lim)
        };

        if let Some(ref q) = q_lc {
            let pattern = format!("%{}%", escape_like_pattern(q));
            let mut stmt = conn
                .prepare(
                    "SELECT payload_json, user_id, change_type, old_value, new_value, detected_at
                     FROM contact_changes
                     WHERE account_id = ?1
                       AND (?2 IS NULL OR change_type = ?2)
                       AND (
                           LOWER(user_id) LIKE ?3 ESCAPE '\\'
                           OR LOWER(COALESCE(old_value, '')) LIKE ?3 ESCAPE '\\'
                           OR LOWER(COALESCE(new_value, '')) LIKE ?3 ESCAPE '\\'
                           OR LOWER(COALESCE(payload_json, '')) LIKE ?3 ESCAPE '\\'
                       )
                     ORDER BY detected_at DESC, id DESC",
                )
                .map_err(|e| e.to_string())?;
            let rows = stmt
                .query_map(params![account_id, ct_filter, pattern], decode_row)
                .map_err(|e| e.to_string())?;
            for row in rows {
                if push_if_matches(row)? {
                    break;
                }
            }
        } else {
            let mut stmt = conn
                .prepare(
                    "SELECT payload_json, user_id, change_type, old_value, new_value, detected_at
                     FROM contact_changes
                     WHERE account_id = ?1
                       AND (?2 IS NULL OR change_type = ?2)
                     ORDER BY detected_at DESC, id DESC
                     LIMIT ?3",
                )
                .map_err(|e| e.to_string())?;
            let rows = stmt
                .query_map(params![account_id, ct_filter, lim as i64], decode_row)
                .map_err(|e| e.to_string())?;
            for row in rows {
                if push_if_matches(row)? {
                    break;
                }
            }
        }

        Ok(out)
    })
}

pub fn upsert_user_snapshot(
    db: &SqliteDb,
    account_id: &str,
    snapshot: &UserSnapshot,
) -> Result<(), String> {
    let mut clean = snapshot.clone();
    if clean
        .avatar_url
        .as_deref()
        .is_some_and(|s| s.starts_with("data:image"))
    {
        clean.avatar_url = None;
    }
    let json = serde_json::to_string(&clean).map_err(|e| e.to_string())?;
    db.with_writer(|conn| {
        conn.execute(
            "INSERT INTO user_snapshots (account_id, user_id, payload_json, updated_at)
             VALUES (?1, ?2, ?3, ?4)
             ON CONFLICT(account_id, user_id) DO UPDATE SET
                payload_json = excluded.payload_json,
                updated_at = excluded.updated_at",
            params![account_id, clean.id, json, clean.updated_at],
        )
        .map_err(|e| e.to_string())?;
        Ok(())
    })
}

pub fn get_user_snapshot(
    db: &SqliteDb,
    account_id: &str,
    user_id: &str,
) -> Result<Option<UserSnapshot>, String> {
    db.with_reader(|conn| {
        let raw: Option<String> = conn
            .query_row(
                "SELECT payload_json FROM user_snapshots WHERE account_id = ?1 AND user_id = ?2",
                params![account_id, user_id],
                |r| r.get(0),
            )
            .optional()
            .map_err(|e| e.to_string())?;
        Ok(raw.and_then(|s| serde_json::from_str::<UserSnapshot>(&s).ok()))
    })
}

pub fn record_uptime_heartbeat(db: &SqliteDb, now_sec: i64) -> Result<(), String> {
    db.with_writer(|conn| {
        let last: Option<(i64, i64)> = conn
            .query_row(
                "SELECT id, end_ts FROM app_uptime_intervals ORDER BY id DESC LIMIT 1",
                [],
                |r| Ok((r.get(0)?, r.get(1)?)),
            )
            .optional()
            .map_err(|e| e.to_string())?;
        if let Some((id, end_ts)) = last {
            if now_sec - end_ts < 180 {
                conn.execute(
                    "UPDATE app_uptime_intervals SET end_ts = ?1 WHERE id = ?2",
                    params![now_sec, id],
                )
                .map_err(|e| e.to_string())?;
                return Ok(());
            }
        }
        conn.execute(
            "INSERT INTO app_uptime_intervals (start_ts, end_ts) VALUES (?1, ?1)",
            params![now_sec],
        )
        .map_err(|e| e.to_string())?;
        Ok(())
    })
}

pub fn get_uptime_intervals(db: &SqliteDb) -> Result<Vec<AppUptimeInterval>, String> {
    let cutoff = chrono::Utc::now().timestamp() - 30 * 86400;
    db.with_reader(|conn| {
        let mut stmt = conn
            .prepare(
                "SELECT start_ts, end_ts FROM app_uptime_intervals WHERE end_ts >= ?1 ORDER BY start_ts ASC",
            )
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map(params![cutoff], |r| {
                Ok(AppUptimeInterval {
                    start: r.get(0)?,
                    end: r.get(1)?,
                })
            })
            .map_err(|e| e.to_string())?;
        let mut out = Vec::new();
        for row in rows {
            out.push(row.map_err(|e| e.to_string())?);
        }
        Ok(out)
    })
}

pub fn get_user_activity_stats(
    db: &SqliteDb,
    account_id: &str,
    user_id: &str,
    tracking_enabled: bool,
) -> Result<UserActivityStats, String> {
    let now = chrono::Utc::now().timestamp();
    let day_start = now - (now.rem_euclid(86400));
    let week_start = now - 7 * 86400;

    let rows = db.with_reader(|conn| {
        let mut stmt = conn
            .prepare(
                "SELECT id, status, started_at, ended_at FROM activity_sessions
                 WHERE account_id = ?1 AND user_id = ?2
                 ORDER BY started_at DESC LIMIT 200",
            )
            .map_err(|e| e.to_string())?;
        let mapped = stmt
            .query_map(params![account_id, user_id], |r| {
                Ok((
                    r.get::<_, i64>(0)?,
                    r.get::<_, String>(1)?,
                    r.get::<_, i64>(2)?,
                    r.get::<_, Option<i64>>(3)?,
                ))
            })
            .map_err(|e| e.to_string())?;
        let mut list = Vec::new();
        for r in mapped {
            list.push(r.map_err(|e| e.to_string())?);
        }
        Ok(list)
    })?;

    let current_status = rows
        .first()
        .map(|(_, s, _, _)| s.clone())
        .unwrap_or_else(|| "empty".to_string());

    let mut sessions = Vec::new();
    let mut total_today = 0i64;
    let mut total_week = 0i64;
    let mut sessions_today = 0i64;
    let mut hourly_dist = vec![0i64; 24];
    let mut hourly_dur = vec![0i64; 24];

    for (id, status, start, end_opt) in rows {
        if status != "online" {
            continue;
        }
        let end = end_opt.unwrap_or(now);
        let dur = (end - start).max(0);
        if start >= day_start {
            total_today += dur;
            sessions_today += 1;
        }
        if start >= week_start {
            total_week += dur;
        }
        let hour = ((start.rem_euclid(86400)) / 3600) as usize;
        if hour < 24 {
            hourly_dist[hour] += 1;
            hourly_dur[hour] = (hourly_dur[hour] + dur).min(3600);
        }
        sessions.push(UserActivitySession {
            id: format!("sess_{id}"),
            start_time: start,
            end_time: end,
            duration_seconds: dur,
            is_approximate: Some(end_opt.is_none()),
        });
    }

    let uptime = get_uptime_intervals(db).ok();

    Ok(UserActivityStats {
        user_id: user_id.to_string(),
        current_status,
        last_seen_timestamp: sessions.first().map(|s| s.end_time),
        total_online_seconds_today: total_today,
        total_online_seconds_week: total_week,
        total_sessions_today: sessions_today,
        sessions,
        hourly_distribution: hourly_dist,
        hourly_duration_seconds: Some(hourly_dur),
        app_uptime_intervals: uptime,
        tracking_enabled,
    })
}

pub fn get_account_online_timeline(
    db: &SqliteDb,
    account_id: &str,
    start_ts: i64,
    end_ts: i64,
) -> Result<AccountOnlineTimelineData, String> {
    let now = chrono::Utc::now().timestamp();
    let rows = db.with_reader(|conn| {
        let mut stmt = conn
            .prepare(
                "SELECT a.id, a.user_id, a.started_at, a.ended_at, u.payload_json
                 FROM activity_sessions a
                 LEFT JOIN user_snapshots u
                   ON u.account_id = a.account_id AND u.user_id = a.user_id
                 WHERE a.account_id = ?1 AND a.status = 'online'
                   AND a.started_at >= ?2 AND a.started_at <= ?3
                 ORDER BY a.started_at DESC
                 LIMIT 1000",
            )
            .map_err(|e| e.to_string())?;
        let mapped = stmt
            .query_map(params![account_id, start_ts, end_ts], |r| {
                Ok((
                    r.get::<_, i64>(0)?,
                    r.get::<_, String>(1)?,
                    r.get::<_, i64>(2)?,
                    r.get::<_, Option<i64>>(3)?,
                    r.get::<_, Option<String>>(4)?,
                ))
            })
            .map_err(|e| e.to_string())?;
        let mut list = Vec::new();
        for r in mapped {
            list.push(r.map_err(|e| e.to_string())?);
        }
        Ok(list)
    })?;

    let mut sessions = Vec::new();
    let mut user_agg: HashMap<String, AccountOnlineTimelineUser> = HashMap::new();
    let mut snapshot_cache: HashMap<String, UserSnapshot> = HashMap::new();

    for (id, user_id, s, e_opt, snap_json_opt) in rows {
        let end = e_opt.unwrap_or(now);
        let dur = (end - s).max(0);
        let snap = snapshot_cache
            .entry(user_id.clone())
            .or_insert_with(|| {
                snap_json_opt
                    .as_deref()
                    .and_then(|raw| serde_json::from_str::<UserSnapshot>(raw).ok())
                    .unwrap_or_default()
            })
            .clone();
        let uname = if snap.name.is_empty() {
            user_id.clone()
        } else {
            snap.name.clone()
        };

        sessions.push(ContactOnlineSessionItem {
            id: format!("sess_{id}"),
            user_id: user_id.clone(),
            user_name: uname.clone(),
            user_username: snap.username.clone(),
            avatar_url: snap.avatar_url.clone(),
            is_mutual_contact: snap.is_mutual_contact,
            is_contact: snap.is_contact,
            start_time: s,
            end_time: end,
            duration_seconds: dur,
            is_current_session: e_opt.is_none(),
        });

        let entry = user_agg.entry(user_id.clone()).or_insert_with(|| {
            AccountOnlineTimelineUser {
                user_id,
                user_name: uname,
                user_username: snap.username,
                avatar_url: snap.avatar_url,
                is_mutual_contact: snap.is_mutual_contact,
                is_contact: snap.is_contact,
                last_seen: snap.last_seen,
                current_status: if e_opt.is_none() {
                    Some("online".to_string())
                } else {
                    Some("offline".to_string())
                },
                total_online_today: 0,
                session_count_today: 0,
                last_online_timestamp: Some(end),
            }
        });
        entry.total_online_today += dur;
        entry.session_count_today += 1;
    }

    let users: Vec<AccountOnlineTimelineUser> = user_agg.into_values().collect();
    Ok(AccountOnlineTimelineData {
        sessions,
        users,
        time_range: TimeRange {
            start: start_ts,
            end: end_ts,
        },
    })
}

pub fn cleanup_retention(db: &SqliteDb, retention_period: &str) -> Result<usize, String> {
    let days: i64 = match retention_period {
        "1d" => 1,
        "7d" => 7,
        "30d" => 30,
        "90d" => 90,
        "180d" => 180,
        "365d" => 365,
        "forever" => return Ok(0),
        _ => 30,
    };
    let deleted = prune_retention_period(db, None, days)?;
    Ok(deleted as usize)
}

pub fn prune_retention_period(
    db: &SqliteDb,
    account_id: Option<&str>,
    days: i64,
) -> Result<u64, String> {
    if days <= 0 {
        return Ok(0);
    }
    let cutoff = chrono::Utc::now().timestamp() - days * 86400;
    let scoped_account = account_id.map(str::trim).filter(|s| !s.is_empty());

    db.with_writer(|conn| {
        let (a, b) = if let Some(acc) = scoped_account {
            let a = conn
                .execute(
                    "DELETE FROM activity_sessions WHERE account_id = ?1 AND started_at < ?2",
                    params![acc, cutoff],
                )
                .map_err(|e| e.to_string())?;
            let b = conn
                .execute(
                    "DELETE FROM contact_changes WHERE account_id = ?1 AND detected_at < ?2",
                    params![acc, cutoff],
                )
                .map_err(|e| e.to_string())?;
            (a, b)
        } else {
            let a = conn
                .execute(
                    "DELETE FROM activity_sessions WHERE started_at < ?1",
                    params![cutoff],
                )
                .map_err(|e| e.to_string())?;
            let b = conn
                .execute(
                    "DELETE FROM contact_changes WHERE detected_at < ?1",
                    params![cutoff],
                )
                .map_err(|e| e.to_string())?;
            (a, b)
        };
        Ok((a + b) as u64)
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_clock_name_change_detection_and_auto_exclusion() {
        assert!(is_clock_name_change("Ershad 03:52", "Ershad 03:53"));
        assert!(is_clock_name_change("Ali 𝟬𝟯:𝟱𝟮", "Ali 𝟬𝟯:𝟱𝟯"));
        assert!(is_clock_name_change("Sara ۱۲:۳۴", "Sara ۱۲:۳۵"));
        assert!(!is_clock_name_change("Ershad", "Dr. Ershad Zolfi"));
        assert!(!is_clock_name_change("Dr: House", "Dr: Wilson"));

        let db = SqliteDb::open_in_memory().unwrap();
        let tracker = ClockExclusionTracker::new();

        for i in 0..5 {
            let old_n = format!("Bot 12:0{i}");
            let new_n = format!("Bot 12:0{}", i + 1);
            record_contact_change(
                &db,
                "1",
                &ContactChangeEvent {
                    id: format!("c{i}"),
                    account_id: "1".to_string(),
                    user_id: "777".to_string(),
                    timestamp: 1000 + i * 60,
                    change_type: "name_change".to_string(),
                    title: "Name Changed".to_string(),
                    old_value: Some(old_n.clone()),
                    new_value: Some(new_n.clone()),
                    ..Default::default()
                },
            )
            .unwrap();
            let excluded = tracker
                .record_and_check(&db, "1", "777", &old_n, &new_n)
                .unwrap();
            assert_eq!(excluded, i == 4);
        }

        let remaining = get_contact_changes(&db, "1", None, None, 50).unwrap();
        assert!(remaining.is_empty());
    }

    #[test]
    fn test_contact_changes_sql_filter_does_not_drop_older_matches_and_timeline_join() {
        let db = SqliteDb::open_in_memory().unwrap();

        // Older matching event (timestamp 100)
        record_contact_change(
            &db,
            "1",
            &ContactChangeEvent {
                id: "old_match".to_string(),
                account_id: "1".to_string(),
                user_id: "42".to_string(),
                timestamp: 100,
                change_type: "username_change".to_string(),
                title: "Username Changed".to_string(),
                old_value: Some("old_ali".to_string()),
                new_value: Some("dr_ershad_100%".to_string()),
                user_name: Some("Dr Ershad".to_string()),
                ..Default::default()
            },
        )
        .unwrap();

        // Insert 10 newer non-matching events
        for i in 0..10 {
            record_contact_change(
                &db,
                "1",
                &ContactChangeEvent {
                    id: format!("newer_{i}"),
                    account_id: "1".to_string(),
                    user_id: format!("{}", 500 + i),
                    timestamp: 200 + i * 20,
                    change_type: "name_change".to_string(),
                    title: "Name Changed".to_string(),
                    old_value: Some("A".to_string()),
                    new_value: Some("B".to_string()),
                    ..Default::default()
                },
            )
            .unwrap();
        }

        // With limit=1 and filter, the older matching event must still be returned!
        let by_type = get_contact_changes(&db, "1", Some("username_change"), None, 1).unwrap();
        assert_eq!(by_type.len(), 1);
        assert_eq!(by_type[0].user_id, "42");

        // Query with literal '%' must not match everything
        let by_query = get_contact_changes(&db, "1", None, Some("100%"), 1).unwrap();
        assert_eq!(by_query.len(), 1);
        assert_eq!(by_query[0].user_id, "42");

        // Timeline JOIN with user_snapshots
        upsert_user_snapshot(
            &db,
            "1",
            &UserSnapshot {
                id: "42".to_string(),
                name: "Dr Ershad".to_string(),
                username: Some("dr_ershad".to_string()),
                is_contact: Some(true),
                updated_at: 1000,
                ..Default::default()
            },
        )
        .unwrap();
        record_status_transition(&db, "1", "42", "online", 1000).unwrap();
        record_status_transition(&db, "1", "42", "offline", 1060).unwrap();

        let timeline = get_account_online_timeline(&db, "1", 900, 1100).unwrap();
        assert_eq!(timeline.sessions.len(), 1);
        assert_eq!(timeline.sessions[0].user_name, "Dr Ershad");
        assert_eq!(timeline.sessions[0].user_username.as_deref(), Some("dr_ershad"));
        assert_eq!(timeline.sessions[0].duration_seconds, 60);
        assert_eq!(timeline.users.len(), 1);
        assert_eq!(timeline.users[0].total_online_today, 60);

        // Retention pruning returns actual deleted count across sessions & contact changes
        let old_ts = chrono::Utc::now().timestamp() - 40 * 86400;
        record_status_transition(&db, "1", "99", "online", old_ts).unwrap();
        record_contact_change(
            &db,
            "1",
            &ContactChangeEvent {
                id: "old_cc".to_string(),
                account_id: "1".to_string(),
                user_id: "99".to_string(),
                timestamp: old_ts,
                change_type: "bio_change".to_string(),
                title: "Bio Changed".to_string(),
                old_value: Some("a".to_string()),
                new_value: Some("b".to_string()),
                ..Default::default()
            },
        )
        .unwrap();
        let pruned = prune_retention_period(&db, Some("1"), 30).unwrap();
        assert!(pruned >= 2);
    }
}
