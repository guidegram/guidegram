use crate::storage::db::SqliteDb;
use guidegram_core::persian_search::normalize_persian_impl;
use guidegram_core::text_lid::detect_text_language_impl;
use rusqlite::{params, OptionalExtension};
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VoiceTranscriptRecord {
    pub account_id: String,
    pub chat_id: String,
    pub msg_id: i32,
    pub lang: String,
    pub text: String,
    pub normalized_text: String,
    pub engine: String,
    pub updated_at: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VoiceTranscriptHit {
    pub account_id: String,
    pub chat_id: String,
    pub msg_id: i32,
    pub lang: String,
    pub text: String,
    pub engine: String,
    pub updated_at: i64,
    pub snippet: String,
    pub rank: f64,
}

pub fn upsert_voice_transcript(
    db: &SqliteDb,
    account_id: &str,
    chat_id: &str,
    msg_id: i32,
    lang: Option<&str>,
    text: &str,
    engine: &str,
) -> Result<VoiceTranscriptRecord, String> {
    let acc = account_id.trim();
    let cid = chat_id.trim();
    let raw_text = text.trim();
    if acc.is_empty() || cid.is_empty() || msg_id <= 0 {
        return Err("Invalid accountId, chatId, or msgId for voice transcript".to_string());
    }
    if raw_text.is_empty() {
        return Err("Voice transcript text cannot be empty".to_string());
    }

    let normalized_text = normalize_persian_impl(raw_text);
    let resolved_lang = lang
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(|s| s.to_ascii_lowercase())
        .unwrap_or_else(|| {
            let lid = detect_text_language_impl(&normalized_text);
            if lid.language == "und" {
                "auto".to_string()
            } else {
                lid.language
            }
        });
    let clean_engine = {
        let e = engine.trim();
        if e.is_empty() {
            "tinyasr".to_string()
        } else {
            e.to_string()
        }
    };
    let updated_at = chrono::Utc::now().timestamp_millis();

    db.with_writer_retry(|conn| {
        conn.execute(
            "INSERT INTO voice_transcripts (account_id, chat_id, msg_id, lang, text, normalized_text, engine, updated_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)
             ON CONFLICT(account_id, chat_id, msg_id) DO UPDATE SET
                lang = excluded.lang,
                text = excluded.text,
                normalized_text = excluded.normalized_text,
                engine = excluded.engine,
                updated_at = excluded.updated_at;",
            params![
                acc,
                cid,
                msg_id,
                resolved_lang,
                raw_text,
                normalized_text,
                clean_engine,
                updated_at
            ],
        )
        .map_err(|e| format!("Failed upserting voice transcript: {e}"))?;

        Ok(VoiceTranscriptRecord {
            account_id: acc.to_string(),
            chat_id: cid.to_string(),
            msg_id,
            lang: resolved_lang.clone(),
            text: raw_text.to_string(),
            normalized_text: normalized_text.clone(),
            engine: clean_engine.clone(),
            updated_at,
        })
    })
}

pub fn get_voice_transcript(
    db: &SqliteDb,
    account_id: &str,
    chat_id: &str,
    msg_id: i32,
) -> Result<Option<VoiceTranscriptRecord>, String> {
    db.with_reader(|conn| {
        conn.query_row(
            "SELECT account_id, chat_id, msg_id, lang, text, normalized_text, engine, updated_at
             FROM voice_transcripts
             WHERE account_id = ?1 AND chat_id = ?2 AND msg_id = ?3;",
            params![account_id.trim(), chat_id.trim(), msg_id],
            |r| {
                Ok(VoiceTranscriptRecord {
                    account_id: r.get(0)?,
                    chat_id: r.get(1)?,
                    msg_id: r.get(2)?,
                    lang: r.get(3)?,
                    text: r.get(4)?,
                    normalized_text: r.get(5)?,
                    engine: r.get(6)?,
                    updated_at: r.get(7)?,
                })
            },
        )
        .optional()
        .map_err(|e| format!("Failed reading voice transcript: {e}"))
    })
}

pub fn delete_voice_transcript(
    db: &SqliteDb,
    account_id: &str,
    chat_id: &str,
    msg_id: i32,
) -> Result<bool, String> {
    db.with_writer(|conn| {
        let count = conn
            .execute(
                "DELETE FROM voice_transcripts WHERE account_id = ?1 AND chat_id = ?2 AND msg_id = ?3;",
                params![account_id.trim(), chat_id.trim(), msg_id],
            )
            .map_err(|e| format!("Failed deleting voice transcript: {e}"))?;
        Ok(count > 0)
    })
}

fn build_safe_fts5_match_query(raw_query: &str) -> Option<String> {
    let stripped_ops: String = raw_query
        .split_whitespace()
        .filter(|tok| {
            let trimmed_punct = tok.trim_matches(|c: char| !c.is_alphanumeric());
            !matches!(trimmed_punct, "AND" | "OR" | "NOT" | "NEAR")
        })
        .collect::<Vec<_>>()
        .join(" ");
    let norm = normalize_persian_impl(if stripped_ops.is_empty() {
        raw_query
    } else {
        &stripped_ops
    });
    if norm.is_empty() {
        return None;
    }

    let tokens: Vec<String> = norm
        .split(|c: char| !c.is_alphanumeric() && c != '\u{200C}')
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(|tok| {
            let escaped = tok.replace('"', "");
            format!("\"{escaped}\"*")
        })
        .collect();

    if tokens.is_empty() {
        None
    } else {
        Some(tokens.join(" "))
    }
}

fn build_centered_snippet(text: &str, query: &str, max_chars: usize) -> String {
    let clean: String = text.split_whitespace().collect::<Vec<_>>().join(" ");
    let chars: Vec<char> = clean.chars().collect();
    if chars.len() <= max_chars {
        return clean;
    }

    let q_norm = normalize_persian_impl(query);
    let clean_norm = normalize_persian_impl(&clean);
    let byte_idx = if !q_norm.is_empty() {
        clean_norm.find(&q_norm)
    } else {
        None
    };

    let char_idx = byte_idx
        .map(|b| clean_norm[..b].chars().count())
        .unwrap_or(0);
    if char_idx < max_chars / 3 {
        let head: String = chars.iter().take(max_chars).collect();
        return format!("{head}…");
    }

    let start = char_idx.saturating_sub(32);
    let end = (start + max_chars).min(chars.len());
    let mid: String = chars[start..end].iter().collect();
    let prefix = if start > 0 { "…" } else { "" };
    let suffix = if end < chars.len() { "…" } else { "" };
    format!("{prefix}{mid}{suffix}")
}

pub fn search_voice_transcripts_fts(
    db: &SqliteDb,
    account_id: Option<&str>,
    chat_id: Option<&str>,
    query: &str,
    limit: usize,
) -> Result<Vec<VoiceTranscriptHit>, String> {
    let trimmed = query.trim();
    if trimmed.is_empty() {
        return Ok(Vec::new());
    }
    let effective_limit = limit.clamp(1, 200) as i64;
    let acc_filter = account_id.map(str::trim).filter(|s| !s.is_empty());
    let chat_filter = chat_id.map(str::trim).filter(|s| !s.is_empty());

    let Some(fts_query) = build_safe_fts5_match_query(trimmed) else {
        return Ok(Vec::new());
    };

    let mut hits = db.with_reader(|conn| {
        let mut stmt = conn
            .prepare(
                "SELECT vt.account_id, vt.chat_id, vt.msg_id, vt.lang, vt.text, vt.engine, vt.updated_at,
                        bm25(voice_transcripts_fts) AS rank
                 FROM voice_transcripts_fts
                 JOIN voice_transcripts vt ON vt.rowid = voice_transcripts_fts.rowid
                 WHERE voice_transcripts_fts MATCH ?1
                   AND (?2 IS NULL OR vt.account_id = ?2)
                   AND (?3 IS NULL OR vt.chat_id = ?3)
                 ORDER BY rank ASC, vt.updated_at DESC
                 LIMIT ?4;",
            )
            .map_err(|e| format!("Failed preparing FTS5 voice search: {e}"))?;

        let rows = stmt
            .query_map(
                params![fts_query, acc_filter, chat_filter, effective_limit],
                |r| {
                    let text: String = r.get(4)?;
                    let rank: f64 = r.get(7)?;
                    Ok(VoiceTranscriptHit {
                        account_id: r.get(0)?,
                        chat_id: r.get(1)?,
                        msg_id: r.get(2)?,
                        lang: r.get(3)?,
                        snippet: build_centered_snippet(&text, trimmed, 140),
                        text,
                        engine: r.get(5)?,
                        updated_at: r.get(6)?,
                        rank,
                    })
                },
            )
            .map_err(|e| format!("Failed executing FTS5 voice search: {e}"))?;

        let mut out = Vec::new();
        for row in rows {
            out.push(row.map_err(|e| format!("Failed decoding FTS5 voice row: {e}"))?);
        }
        Ok(out)
    })?;

    // Fallback LIKE match on normalized_text if FTS5 tokenizer missed substring/CJK partial matches
    if hits.is_empty() {
        let norm_like = format!("%{}%", normalize_persian_impl(trimmed));
        hits = db.with_reader(|conn| {
            let mut stmt = conn
                .prepare(
                    "SELECT account_id, chat_id, msg_id, lang, text, engine, updated_at
                     FROM voice_transcripts
                     WHERE normalized_text LIKE ?1
                       AND (?2 IS NULL OR account_id = ?2)
                       AND (?3 IS NULL OR chat_id = ?3)
                     ORDER BY updated_at DESC
                     LIMIT ?4;",
                )
                .map_err(|e| format!("Failed preparing fallback voice search: {e}"))?;

            let rows = stmt
                .query_map(
                    params![norm_like, acc_filter, chat_filter, effective_limit],
                    |r| {
                        let text: String = r.get(4)?;
                        Ok(VoiceTranscriptHit {
                            account_id: r.get(0)?,
                            chat_id: r.get(1)?,
                            msg_id: r.get(2)?,
                            lang: r.get(3)?,
                            snippet: build_centered_snippet(&text, trimmed, 140),
                            text,
                            engine: r.get(5)?,
                            updated_at: r.get(6)?,
                            rank: 0.0,
                        })
                    },
                )
                .map_err(|e| format!("Failed executing fallback voice search: {e}"))?;

            let mut out = Vec::new();
            for row in rows {
                out.push(row.map_err(|e| format!("Failed decoding fallback voice row: {e}"))?);
            }
            Ok(out)
        })?;
    }

    Ok(hits)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_voice_transcript_fts5_persian_normalization_and_adversarial_queries() {
        let db = SqliteDb::open_in_memory().expect("in-memory db");

        upsert_voice_transcript(
            &db,
            "acc1",
            "chat100",
            101,
            None,
            "سلام دكتر كشيك بيمارستان نمازي فردا ساعت ۸ است",
            "tinyasr",
        )
        .expect("insert persian transcript");

        upsert_voice_transcript(
            &db,
            "acc1",
            "chat200",
            102,
            Some("en"),
            "Quarterly cardiology lab report is ready for review.",
            "telegram",
        )
        .expect("insert english transcript");

        // Arabic kaf/yeh in stored text must match standard Persian query via normalize_persian_impl
        let hits_fa = search_voice_transcripts_fts(&db, Some("acc1"), None, "کشیک بیمارستان نمازی", 10)
            .expect("fts5 fa search");
        assert_eq!(hits_fa.len(), 1);
        assert_eq!(hits_fa[0].msg_id, 101);
        assert_eq!(hits_fa[0].lang, "fa");

        // Update trigger test
        upsert_voice_transcript(
            &db,
            "acc1",
            "chat200",
            102,
            Some("en"),
            "Updated neurology MRI report is ready.",
            "tinyasr",
        )
        .expect("update transcript");
        assert!(search_voice_transcripts_fts(&db, Some("acc1"), None, "cardiology", 10)
            .unwrap()
            .is_empty());
        let hits_updated = search_voice_transcripts_fts(&db, Some("acc1"), None, "neurology", 10)
            .unwrap();
        assert_eq!(hits_updated.len(), 1);
        assert_eq!(hits_updated[0].msg_id, 102);

        // Adversarial FTS5 operator syntax & emojis must never throw SQL errors
        let adv = search_voice_transcripts_fts(
            &db,
            None,
            None,
            "\"neurology\" AND (report OR NOT) ^:🔥",
            10,
        )
        .expect("adversarial query safe");
        assert_eq!(adv.len(), 1);
    }
}
