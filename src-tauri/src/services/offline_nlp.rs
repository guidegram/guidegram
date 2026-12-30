use crate::storage::db::SqliteDb;
use guidegram_core::persian_search::{levenshtein_distance_impl, normalize_persian_impl};
use guidegram_core::text_lid::detect_text_language_impl;
use guidegram_core::vault_crypto::sha256_impl;
use rusqlite::{params, OptionalExtension};
use serde::{Deserialize, Serialize};
use std::collections::{BTreeSet, HashSet};
use std::fs;
use std::path::{Path, PathBuf};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OfflineTranslateResult {
    pub ok: bool,
    pub source_lang: String,
    pub target_lang: String,
    pub source_text: String,
    pub translated_text: String,
    pub provider: String,
    pub from_cache: bool,
    pub confidence: f64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub note: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SpellcheckIssue {
    pub word: String,
    pub offset: usize,
    pub length: usize,
    pub suggestions: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SpellcheckResult {
    pub language: String,
    pub total_words: usize,
    pub misspelled_count: usize,
    pub issues: Vec<SpellcheckIssue>,
    pub loaded_dictionaries: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DictionaryInfo {
    pub name: String,
    pub word_count: usize,
    pub path: String,
    pub is_custom: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DictionaryListResult {
    pub dictionaries: Vec<DictionaryInfo>,
    pub custom_words_count: usize,
}

fn sha256_hex(input: &str) -> String {
    let bytes = sha256_impl(input.as_bytes());
    let mut out = String::with_capacity(64);
    for b in bytes {
        use std::fmt::Write as _;
        let _ = write!(out, "{b:02x}");
    }
    out
}

fn normalize_lang_code(raw: Option<&str>) -> String {
    let clean = raw.unwrap_or("").trim().to_ascii_lowercase();
    if clean.is_empty() || clean == "auto" {
        return "auto".to_string();
    }
    clean
        .split(['-', '_'])
        .next()
        .unwrap_or("en")
        .to_string()
}

pub fn save_translation_memory(
    db: &SqliteDb,
    src_lang: &str,
    dst_lang: &str,
    src_text: &str,
    translated_text: &str,
) -> Result<(), String> {
    let src = normalize_lang_code(Some(src_lang));
    let dst = normalize_lang_code(Some(dst_lang));
    let clean_src = src_text.trim();
    let clean_dst = translated_text.trim();
    if clean_src.is_empty() || clean_dst.is_empty() {
        return Err("Source and translated text must be non-empty".to_string());
    }
    let hash = sha256_hex(&normalize_persian_impl(clean_src));
    let updated_at = chrono::Utc::now().timestamp_millis();

    db.with_writer_retry(|conn| {
        conn.execute(
            "INSERT INTO translation_memory (src_lang, dst_lang, src_hash, src_text, translated_text, updated_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6)
             ON CONFLICT(src_lang, dst_lang, src_hash) DO UPDATE SET
                src_text = excluded.src_text,
                translated_text = excluded.translated_text,
                updated_at = excluded.updated_at;",
            params![src, dst, hash, clean_src, clean_dst, updated_at],
        )
        .map_err(|e| format!("Failed saving translation memory: {e}"))?;
        Ok(())
    })
}

pub fn lookup_translation_memory(
    db: &SqliteDb,
    src_lang: &str,
    dst_lang: &str,
    src_text: &str,
) -> Result<Option<(String, String)>, String> {
    let dst = normalize_lang_code(Some(dst_lang));
    let clean_src = src_text.trim();
    if clean_src.is_empty() {
        return Ok(None);
    }
    let hash = sha256_hex(&normalize_persian_impl(clean_src));
    let src = normalize_lang_code(Some(src_lang));

    db.with_reader(|conn| {
        if src != "auto" {
            let hit: Option<(String, String)> = conn
                .query_row(
                    "SELECT src_lang, translated_text FROM translation_memory
                     WHERE src_lang = ?1 AND dst_lang = ?2 AND src_hash = ?3;",
                    params![src, dst, hash],
                    |r| Ok((r.get(0)?, r.get(1)?)),
                )
                .optional()
                .map_err(|e| format!("Failed querying translation memory: {e}"))?;
            if hit.is_some() {
                return Ok(hit);
            }
        }

        conn.query_row(
            "SELECT src_lang, translated_text FROM translation_memory
             WHERE dst_lang = ?1 AND src_hash = ?2
             ORDER BY updated_at DESC LIMIT 1;",
            params![dst, hash],
            |r| Ok((r.get(0)?, r.get(1)?)),
        )
        .optional()
        .map_err(|e| format!("Failed querying translation memory fallback: {e}"))
    })
}

pub fn get_translation_memory_count(db: &SqliteDb) -> Result<u64, String> {
    db.with_reader(|conn| {
        conn.query_row("SELECT COUNT(*) FROM translation_memory;", [], |r| {
            r.get::<_, i64>(0)
        })
        .map(|n| n.max(0) as u64)
        .map_err(|e| format!("Failed counting translation memory: {e}"))
    })
}

const OFFLINE_PHRASE_LEXICON: &[(&str, &str, &str, &str)] = &[
    ("en", "fa", "hello", "سلام"),
    ("en", "fa", "hi", "سلام"),
    ("en", "fa", "good morning", "صبح بخیر"),
    ("en", "fa", "good evening", "عصر بخیر"),
    ("en", "fa", "good night", "شب بخیر"),
    ("en", "fa", "thank you", "ممنون"),
    ("en", "fa", "thanks", "ممنون"),
    ("en", "fa", "please", "لطفاً"),
    ("en", "fa", "yes", "بله"),
    ("en", "fa", "no", "خیر"),
    ("en", "fa", "ok", "باشه"),
    ("en", "fa", "okay", "باشه"),
    ("en", "fa", "how are you", "حالتون چطوره"),
    ("en", "fa", "goodbye", "خداحافظ"),
    ("en", "fa", "bye", "خداحافظ"),
    ("en", "fa", "doctor", "دکتر"),
    ("en", "fa", "hospital", "بیمارستان"),
    ("en", "fa", "patient", "بیمار"),
    ("en", "fa", "prescription", "نسخه"),
    ("en", "fa", "appointment", "نوبت"),
    ("en", "fa", "emergency", "اورژانس"),
    ("en", "fa", "voice message", "پیام صوتی"),
    ("en", "fa", "message", "پیام"),
    ("en", "fa", "urgent", "فوری"),
    ("en", "fa", "today", "امروز"),
    ("en", "fa", "tomorrow", "فردا"),
    ("fa", "en", "سلام", "Hello"),
    ("fa", "en", "ممنون", "Thank you"),
    ("fa", "en", "سپاسگزارم", "Thank you"),
    ("fa", "en", "لطفاً", "Please"),
    ("fa", "en", "لطفا", "Please"),
    ("fa", "en", "بله", "Yes"),
    ("fa", "en", "خیر", "No"),
    ("fa", "en", "باشه", "Okay"),
    ("fa", "en", "خداحافظ", "Goodbye"),
    ("fa", "en", "صبح بخیر", "Good morning"),
    ("fa", "en", "شب بخیر", "Good night"),
    ("fa", "en", "دکتر", "Doctor"),
    ("fa", "en", "بیمارستان", "Hospital"),
    ("fa", "en", "بیمار", "Patient"),
    ("fa", "en", "اورژانس", "Emergency"),
    ("fa", "en", "پیام صوتی", "Voice message"),
    ("fa", "en", "پیام", "Message"),
    ("fa", "en", "فوری", "Urgent"),
    ("fa", "en", "امروز", "Today"),
    ("fa", "en", "فردا", "Tomorrow"),
    ("ar", "fa", "مرحبا", "سلام"),
    ("ar", "fa", "شكرا", "ممنون"),
    ("ar", "fa", "نعم", "بله"),
    ("ar", "fa", "لا", "خیر"),
    ("en", "de", "hello", "Hallo"),
    ("en", "de", "thank you", "Danke"),
    ("en", "fr", "hello", "Bonjour"),
    ("en", "fr", "thank you", "Merci"),
    ("en", "es", "hello", "Hola"),
    ("en", "es", "thank you", "Gracias"),
    ("en", "tr", "hello", "Merhaba"),
    ("en", "tr", "thank you", "Teşekkürler"),
    ("en", "ru", "hello", "Привет"),
    ("en", "ru", "thank you", "Спасибо"),
];

pub fn translate_offline(
    db: &SqliteDb,
    text: &str,
    target_lang: &str,
    source_lang: Option<&str>,
) -> Result<OfflineTranslateResult, String> {
    let clean = text.trim();
    if clean.is_empty() {
        return Err("Translation text cannot be empty".to_string());
    }
    let dst = normalize_lang_code(Some(target_lang));
    if dst == "auto" {
        return Err("Target language must be specified".to_string());
    }

    let detected = detect_text_language_impl(clean);
    let src = match normalize_lang_code(source_lang).as_str() {
        "auto" => {
            if detected.language == "und" {
                "en".to_string()
            } else {
                detected.language.clone()
            }
        }
        explicit => explicit.to_string(),
    };

    if src == dst {
        return Ok(OfflineTranslateResult {
            ok: true,
            source_lang: src,
            target_lang: dst,
            source_text: clean.to_string(),
            translated_text: clean.to_string(),
            provider: "identity".to_string(),
            from_cache: false,
            confidence: 1.0,
            note: None,
        });
    }

    // 1. Check SQLite translation_memory cache
    if let Some((cached_src, cached_dst)) = lookup_translation_memory(db, &src, &dst, clean)? {
        return Ok(OfflineTranslateResult {
            ok: true,
            source_lang: cached_src,
            target_lang: dst,
            source_text: clean.to_string(),
            translated_text: cached_dst,
            provider: "translation_memory".to_string(),
            from_cache: true,
            confidence: 0.99,
            note: None,
        });
    }

    // 2. Deterministic exact phrase lookup
    let norm_input = normalize_persian_impl(clean);
    for &(l_src, l_dst, phrase, trans) in OFFLINE_PHRASE_LEXICON {
        if l_src == src && l_dst == dst && normalize_persian_impl(phrase) == norm_input {
            let _ = save_translation_memory(db, &src, &dst, clean, trans);
            return Ok(OfflineTranslateResult {
                ok: true,
                source_lang: src,
                target_lang: dst,
                source_text: clean.to_string(),
                translated_text: trans.to_string(),
                provider: "offline_lexicon".to_string(),
                from_cache: false,
                confidence: 0.92,
                note: None,
            });
        }
    }

    // 3. Deterministic word-for-word glossary fallback when >= 1 word matches and all tokens resolve
    let words: Vec<&str> = norm_input.split_whitespace().collect();
    if words.len() > 1 && words.len() <= 8 {
        let mut translated_words = Vec::with_capacity(words.len());
        let mut all_matched = true;
        for w in &words {
            if let Some((_, _, _, trans)) = OFFLINE_PHRASE_LEXICON
                .iter()
                .find(|&&(ls, ld, p, _)| ls == src && ld == dst && normalize_persian_impl(p) == *w)
            {
                translated_words.push(*trans);
            } else {
                all_matched = false;
                break;
            }
        }
        if all_matched {
            let joined = translated_words.join(" ");
            return Ok(OfflineTranslateResult {
                ok: true,
                source_lang: src,
                target_lang: dst,
                source_text: clean.to_string(),
                translated_text: joined,
                provider: "offline_lexicon".to_string(),
                from_cache: false,
                confidence: 0.72,
                note: Some("Composed via offline phrase/glossary fallback".to_string()),
            });
        }
    }

    Ok(OfflineTranslateResult {
        ok: false,
        source_lang: src,
        target_lang: dst,
        source_text: clean.to_string(),
        translated_text: String::new(),
        provider: "unavailable".to_string(),
        from_cache: false,
        confidence: 0.0,
        note: Some(
            "No cached translation memory or offline lexicon entry for this phrase; online MTProto translation or user-supplied offline glossary entry required."
                .to_string(),
        ),
    })
}

// --- Offline Spellchecker & Custom/Hunspell-compatible Dictionaries ---

const BUILTIN_EN_WORDS: &[&str] = &[
    "a", "about", "account", "accounts", "active", "add", "after", "all", "also", "am", "an",
    "and", "any", "app", "are", "as", "at", "audio", "auto", "available", "back", "backup",
    "be", "because", "been", "before", "best", "between", "bot", "bots", "but", "by", "call",
    "can", "cannot", "channel", "channels", "chat", "chats", "check", "clear", "clinic",
    "close", "code", "comment", "config", "confirm", "connect", "connected", "contact",
    "contacts", "continue", "copy", "create", "custom", "data", "date", "day", "days",
    "default", "delete", "desktop", "device", "dialog", "dialogs", "dictionary", "direct",
    "do", "doctor", "document", "download", "downloaded", "draft", "edit", "email", "emoji",
    "empty", "enable", "enabled", "encrypted", "end", "english", "enter", "error", "export",
    "failed", "file", "files", "filter", "find", "first", "folder", "for", "forward", "from",
    "get", "gift", "gifts", "go", "good", "group", "groups", "guidegram", "has", "have", "he",
    "health", "hello", "help", "here", "hi", "history", "home", "hospital", "hour", "hours",
    "how", "i", "id", "if", "image", "import", "in", "info", "input", "install", "into", "is",
    "it", "item", "join", "just", "key", "keys", "language", "last", "later", "latency",
    "left", "link", "list", "local", "lock", "login", "logout", "made", "make", "manage",
    "mark", "may", "me", "media", "member", "members", "memory", "message", "messages", "mic",
    "min", "minute", "minutes", "missing", "modal", "mode", "model", "models", "more",
    "morning", "most", "mute", "my", "name", "need", "network", "new", "next", "night", "no",
    "not", "note", "notes", "notification", "notifications", "now", "number", "of", "off",
    "offline", "ok", "okay", "on", "one", "online", "only", "open", "option", "options", "or",
    "order", "other", "our", "out", "over", "pack", "page", "passcode", "password", "path",
    "patient", "patients", "pause", "payment", "peer", "peers", "pending", "persian", "phone",
    "photo", "photos", "pin", "pinned", "play", "please", "poll", "port", "prescription",
    "preview", "privacy", "private", "profile", "proxy", "proxies", "public", "query",
    "queue", "quick", "read", "ready", "recent", "record", "refresh", "register", "remove",
    "reply", "report", "request", "reset", "resolve", "restore", "result", "results", "retry",
    "review", "right", "rotate", "run", "safe", "save", "saved", "scan", "schedule",
    "scheduled", "search", "second", "seconds", "secret", "secure", "security", "select",
    "send", "sent", "server", "session", "sessions", "set", "settings", "share", "she",
    "shield", "show", "sign", "size", "skip", "slow", "small", "some", "sound", "source",
    "spell", "spellcheck", "start", "state", "status", "sticker", "stickers", "stop", "store",
    "story", "stories", "success", "summary", "support", "sync", "system", "tab", "table",
    "take", "telegram", "test", "text", "than", "thank", "thanks", "that", "the", "their",
    "them", "then", "there", "these", "they", "this", "those", "time", "timeout", "to",
    "today", "toggle", "token", "tomorrow", "topic", "topics", "total", "transcribe",
    "transcript", "transcripts", "translate", "translation", "try", "tunnel", "two", "type",
    "undo", "unknown", "unlock", "unread", "until", "up", "update", "updated", "upload",
    "urgent", "url", "us", "use", "used", "user", "username", "users", "using", "valid",
    "value", "vault", "verified", "verify", "version", "very", "video", "view", "voice",
    "wait", "wallet", "want", "warp", "was", "watch", "we", "web", "week", "welcome", "were",
    "what", "when", "where", "which", "while", "who", "why", "widget", "will", "window",
    "with", "without", "word", "words", "work", "world", "would", "write", "wrong", "yes",
    "yet", "you", "your",
];

const BUILTIN_FA_WORDS: &[&str] = &[
    "سلام", "درود", "خوب", "خوبی", "ممنون", "متشکرم", "سپاسگزارم", "لطفاً", "لطفا", "بله",
    "خیر", "نه", "باشه", "خداحافظ", "دکتر", "پزشک", "بیمار", "بیمارستان", "نسخه", "نوبت",
    "اورژانس", "کشیک", "بخش", "جراحی", "دارو", "آزمایش", "گزارش", "پیام", "صوتی", "وویس",
    "متن", "ترجمه", "جستجو", "فوری", "امروز", "فردا", "دیروز", "ساعت", "دقیقه", "روز",
    "شب", "صبح", "عصر", "این", "آن", "است", "هست", "نیست", "بود", "شد", "شود", "دارد",
    "دارم", "داریم", "می", "برای", "با", "از", "به", "در", "که", "را", "یک", "دو", "سه",
    "چطور", "کجا", "کی", "چرا", "اگر", "اما", "یا", "هم", "شما", "من", "ما", "نمازی",
    "تهران", "شیراز", "فایل", "تصویر", "ویدیو", "کانال", "گروه", "تنظیمات", "امنیت",
    "پشتیبان", "ذخیره", "بازیابی", "پروکسی", "سرور", "آنلاین", "آفلاین", "کاربر",
];

fn dictionaries_dir(data_dir: &Path) -> PathBuf {
    data_dir.join("dictionaries")
}

fn custom_dictionary_path(data_dir: &Path) -> PathBuf {
    dictionaries_dir(data_dir).join("custom_user.dic")
}

fn parse_hunspell_dic_lines(raw: &str) -> Vec<String> {
    let mut words = Vec::new();
    for (idx, line) in raw.lines().enumerate() {
        let trimmed = line.trim();
        if trimmed.is_empty() || trimmed.starts_with('#') {
            continue;
        }
        // Hunspell .dic first line is often an integer word count
        if idx == 0 && trimmed.chars().all(|c| c.is_ascii_digit()) {
            continue;
        }
        let base = trimmed.split('/').next().unwrap_or("").trim();
        if !base.is_empty() {
            words.push(normalize_persian_impl(base));
        }
    }
    words
}

pub fn load_all_dictionary_words(data_dir: &Path, lang: &str) -> (HashSet<String>, Vec<DictionaryInfo>) {
    let mut words = HashSet::new();
    let mut infos = Vec::new();

    if lang == "all" || lang == "en" {
        for &w in BUILTIN_EN_WORDS {
            words.insert(w.to_string());
        }
        infos.push(DictionaryInfo {
            name: "builtin-en".to_string(),
            word_count: BUILTIN_EN_WORDS.len(),
            path: "builtin://en".to_string(),
            is_custom: false,
        });
    }
    if lang == "all" || lang == "fa" {
        for &w in BUILTIN_FA_WORDS {
            words.insert(normalize_persian_impl(w));
        }
        infos.push(DictionaryInfo {
            name: "builtin-fa".to_string(),
            word_count: BUILTIN_FA_WORDS.len(),
            path: "builtin://fa".to_string(),
            is_custom: false,
        });
    }

    let dir = dictionaries_dir(data_dir);
    if dir.is_dir() {
        if let Ok(entries) = fs::read_dir(&dir) {
            let mut paths: Vec<PathBuf> = entries
                .flatten()
                .map(|e| e.path())
                .filter(|p| {
                    p.is_file()
                        && p.extension()
                            .and_then(|e| e.to_str())
                            .is_some_and(|e| e.eq_ignore_ascii_case("dic") || e.eq_ignore_ascii_case("txt"))
                })
                .collect();
            paths.sort();

            for path in paths {
                if let Ok(raw) = fs::read_to_string(&path) {
                    let parsed = parse_hunspell_dic_lines(&raw);
                    let count = parsed.len();
                    for w in parsed {
                        words.insert(w);
                    }
                    let name = path
                        .file_name()
                        .and_then(|n| n.to_str())
                        .unwrap_or("dict.dic")
                        .to_string();
                    infos.push(DictionaryInfo {
                        is_custom: name == "custom_user.dic",
                        name,
                        word_count: count,
                        path: path.to_string_lossy().to_string(),
                    });
                }
            }
        }
    }

    (words, infos)
}

pub fn add_custom_dictionary_word(data_dir: &Path, word: &str) -> Result<(bool, usize), String> {
    let norm = normalize_persian_impl(word.trim());
    if norm.is_empty() || norm.contains(char::is_whitespace) || norm.len() > 128 {
        return Err("Custom dictionary entry must be a single non-empty word <= 128 bytes".to_string());
    }
    let dir = dictionaries_dir(data_dir);
    fs::create_dir_all(&dir)
        .map_err(|e| format!("Failed creating dictionaries dir {}: {e}", dir.display()))?;
    let path = custom_dictionary_path(data_dir);

    let mut existing = BTreeSet::new();
    if path.is_file() {
        if let Ok(raw) = fs::read_to_string(&path) {
            for w in parse_hunspell_dic_lines(&raw) {
                existing.insert(w);
            }
        }
    }
    let inserted = existing.insert(norm);
    if inserted {
        let mut lines = Vec::with_capacity(existing.len() + 1);
        lines.push(existing.len().to_string());
        lines.extend(existing.iter().cloned());
        fs::write(&path, lines.join("\n"))
            .map_err(|e| format!("Failed writing custom_user.dic: {e}"))?;
    }
    Ok((inserted, existing.len()))
}

pub fn list_dictionaries(data_dir: &Path) -> DictionaryListResult {
    let (_, infos) = load_all_dictionary_words(data_dir, "all");
    let custom_words_count = infos
        .iter()
        .find(|d| d.is_custom)
        .map(|d| d.word_count)
        .unwrap_or(0);
    DictionaryListResult {
        dictionaries: infos,
        custom_words_count,
    }
}

pub fn check_spelling(data_dir: &Path, text: &str, lang: Option<&str>) -> SpellcheckResult {
    let detected = detect_text_language_impl(text);
    let resolved_lang = match normalize_lang_code(lang).as_str() {
        "auto" => {
            if detected.language == "fa" || detected.language == "en" {
                detected.language
            } else {
                "all".to_string()
            }
        }
        other => other.to_string(),
    };

    let (dict, infos) = load_all_dictionary_words(data_dir, &resolved_lang);
    let loaded_dictionaries: Vec<String> = infos.into_iter().map(|i| i.name).collect();

    let mut issues = Vec::new();
    let mut total_words = 0usize;

    let chars: Vec<(usize, char)> = text.char_indices().collect();
    let mut i = 0usize;
    while i < chars.len() {
        let (start_byte, ch) = chars[i];
        if ch.is_alphabetic() {
            let mut end_i = i + 1;
            while end_i < chars.len()
                && (chars[end_i].1.is_alphabetic() || chars[end_i].1 == '\'' || chars[end_i].1 == '\u{200C}')
            {
                end_i += 1;
            }
            let end_byte = if end_i < chars.len() {
                chars[end_i].0
            } else {
                text.len()
            };
            let raw_word = &text[start_byte..end_byte];
            let norm_word = normalize_persian_impl(raw_word);
            let char_len = raw_word.chars().count();
            total_words += 1;

            if char_len >= 2
                && !raw_word.chars().all(|c| c.is_uppercase())
                && !dict.contains(&norm_word)
            {
                let mut candidates: Vec<(u32, &String)> = dict
                    .iter()
                    .filter(|w| {
                        let wc = w.chars().count();
                        wc.abs_diff(norm_word.chars().count()) <= 2
                    })
                    .map(|w| (levenshtein_distance_impl(&norm_word, w), w))
                    .filter(|(dist, _)| *dist > 0 && *dist <= 2)
                    .collect();
                candidates.sort_by(|a, b| a.0.cmp(&b.0).then_with(|| a.1.cmp(b.1)));
                let suggestions = candidates
                    .into_iter()
                    .take(5)
                    .map(|(_, w)| w.clone())
                    .collect();

                issues.push(SpellcheckIssue {
                    word: raw_word.to_string(),
                    offset: start_byte,
                    length: end_byte - start_byte,
                    suggestions,
                });
            }
            i = end_i;
        } else {
            i += 1;
        }
    }

    SpellcheckResult {
        language: resolved_lang,
        total_words,
        misspelled_count: issues.len(),
        issues,
        loaded_dictionaries,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_offline_translation_memory_and_lexicon() {
        let db = SqliteDb::open_in_memory().expect("in-memory db");

        // Builtin deterministic phrase hit + auto-saved to translation_memory
        let res1 = translate_offline(&db, "hello", "fa", Some("en")).expect("lexicon translate");
        assert!(res1.ok);
        assert_eq!(res1.translated_text, "سلام");
        assert_eq!(res1.provider, "offline_lexicon");

        // Second lookup hits SQLite translation_memory cache
        let res2 = translate_offline(&db, "hello", "fa", Some("en")).expect("tm cached translate");
        assert!(res2.ok);
        assert!(res2.from_cache);
        assert_eq!(res2.provider, "translation_memory");

        // Custom saved translation memory hit
        save_translation_memory(&db, "en", "fa", "Cardiology Clinic", "کلینیک قلب").unwrap();
        let res3 = translate_offline(&db, "Cardiology Clinic", "fa", Some("en")).unwrap();
        assert!(res3.ok);
        assert!(res3.from_cache);
        assert_eq!(res3.translated_text, "کلینیک قلب");
        assert!(get_translation_memory_count(&db).unwrap() >= 2);
    }

    #[test]
    fn test_offline_spellcheck_and_hunspell_dic_loading() {
        let dir = std::env::temp_dir().join(format!("guidegram_spell_test_{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        let dic_dir = dir.join("dictionaries");
        fs::create_dir_all(&dic_dir).unwrap();

        // Hunspell-compatible .dic file with count header + /flags
        fs::write(dic_dir.join("medical.dic"), "2\ntroponin/MS\nangiography\n").unwrap();

        let sp1 = check_spelling(&dir, "helo troponin mesage", Some("en"));
        assert_eq!(sp1.misspelled_count, 2);
        assert!(sp1.issues.iter().any(|i| i.word == "helo" && i.suggestions.contains(&"hello".to_string())));
        assert!(sp1.issues.iter().any(|i| i.word == "mesage" && i.suggestions.contains(&"message".to_string())));
        assert!(!sp1.issues.iter().any(|i| i.word == "troponin"));

        let (added, count) = add_custom_dictionary_word(&dir, "Guidegrammed").unwrap();
        assert!(added);
        assert_eq!(count, 1);

        let sp2 = check_spelling(&dir, "Guidegrammed troponin", Some("en"));
        assert_eq!(sp2.misspelled_count, 0);

        let _ = fs::remove_dir_all(&dir);
    }
}
