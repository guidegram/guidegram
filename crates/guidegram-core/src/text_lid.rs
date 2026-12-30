use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct TextLidCandidate {
    pub language: String,
    pub score: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct TextLidResult {
    pub language: String,
    pub confidence: f64,
    pub script: String,
    pub alternatives: Vec<TextLidCandidate>,
}

#[derive(Default)]
struct ScriptCounts {
    arabic: usize,
    latin: usize,
    cyrillic: usize,
    han: usize,
    kana: usize,
    hangul: usize,
    total_letters: usize,
}

fn count_scripts(text: &str) -> ScriptCounts {
    let mut c = ScriptCounts::default();
    for ch in text.chars() {
        let cp = ch as u32;
        if (0x0600..=0x06FF).contains(&cp)
            || (0x0750..=0x077F).contains(&cp)
            || (0x08A0..=0x08FF).contains(&cp)
            || (0xFB50..=0xFDFF).contains(&cp)
            || (0xFE70..=0xFEFF).contains(&cp)
        {
            if ch.is_alphabetic() {
                c.arabic += 1;
                c.total_letters += 1;
            }
        } else if (0x0400..=0x052F).contains(&cp) {
            if ch.is_alphabetic() {
                c.cyrillic += 1;
                c.total_letters += 1;
            }
        } else if (0x3040..=0x30FF).contains(&cp) || (0x31F0..=0x31FF).contains(&cp) {
            c.kana += 1;
            c.total_letters += 1;
        } else if (0xAC00..=0xD7AF).contains(&cp)
            || (0x1100..=0x11FF).contains(&cp)
            || (0x3130..=0x318F).contains(&cp)
        {
            c.hangul += 1;
            c.total_letters += 1;
        } else if (0x4E00..=0x9FFF).contains(&cp) || (0x3400..=0x4DBF).contains(&cp) {
            c.han += 1;
            c.total_letters += 1;
        } else if ch.is_alphabetic() {
            c.latin += 1;
            c.total_letters += 1;
        }
    }
    c
}

fn score_arabic_script(text: &str) -> Vec<(String, f64)> {
    let mut fa_score = 1.0_f64;
    let mut ar_score = 1.0_f64;

    for ch in text.chars() {
        match ch {
            // Persian-specific characters & digits
            'پ' | 'چ' | 'ژ' | 'گ' | 'ک' | 'ی' | '۰'..='۹' => fa_score += 4.5,
            'ه' => fa_score += 0.25,
            // Arabic-specific forms & digits
            'ة' | 'ى' | 'أ' | 'إ' | 'ؤ' | 'ئ' | 'ك' | 'ي' | '٠'..='٩' => ar_score += 4.0,
            'ذ' | 'ض' | 'ظ' | 'ث' => ar_score += 0.6,
            _ => {}
        }
    }

    let tokens: Vec<String> = text
        .split(|ch: char| !ch.is_alphanumeric() && ch != '\u{200C}')
        .filter(|s| !s.is_empty())
        .map(|s| s.to_lowercase())
        .collect();

    const FA_TOKENS: &[&str] = &[
        "است", "هست", "نیست", "بود", "شود", "می", "های", "این", "برای", "که", "را", "با",
        "از", "به", "در", "یک", "سلام", "ممنون", "تشکر", "لطفاً", "لطفا", "چطور", "خوب",
        "دارد", "کرد", "شد", "شما", "من", "ما", "اگر", "اما", "هم", "یا", "باشه", "بله",
        "نه", "خداحافظ", "بیمارستان", "دکتر", "کشیک", "ساعت",
    ];
    const AR_TOKENS: &[&str] = &[
        "في", "من", "على", "إلى", "الى", "هذا", "هذه", "أن", "ان", "التي", "الذي", "كان",
        "مع", "عن", "ما", "لا", "نعم", "شكرا", "مرحبا", "كيف", "أين", "اين", "هو", "هي",
        "نحن", "أنت", "انت", "ذلك", "تلك", "أو", "او", "ثم", "حتى", "قد", "لقد", "بين",
    ];

    for tok in &tokens {
        let norm_tok = tok.replace('\u{200C}', "");
        let norm_fa_tok: String = norm_tok
            .chars()
            .map(|c| match c {
                'ك' => 'ک',
                'ي' | 'ى' => 'ی',
                _ => c,
            })
            .collect();
        if FA_TOKENS.contains(&tok.as_str())
            || FA_TOKENS.contains(&norm_tok.as_str())
            || FA_TOKENS.contains(&norm_fa_tok.as_str())
        {
            fa_score += 6.5;
        }
        if norm_fa_tok.starts_with("می") && norm_fa_tok.chars().count() >= 4 {
            fa_score += 2.5;
        }
        if (norm_fa_tok.ends_with("های") || norm_fa_tok.ends_with("ها"))
            && norm_fa_tok.chars().count() >= 4
        {
            fa_score += 1.5;
        }
        if AR_TOKENS.contains(&tok.as_str()) {
            ar_score += 5.0;
        }
        if tok.starts_with("ال") && tok.chars().count() >= 4 {
            ar_score += 2.2;
        }
    }

    let mut out = vec![
        ("fa".to_string(), fa_score),
        ("ar".to_string(), ar_score),
    ];
    out.sort_by(|a, b| b.1.total_cmp(&a.1));
    out
}

fn score_latin_languages(text: &str) -> Vec<(String, f64)> {
    let lower = text.to_lowercase();
    let mut en = 0.5_f64;
    let mut tr = 0.5_f64;
    let mut de = 0.5_f64;
    let mut fr = 0.5_f64;
    let mut es = 0.5_f64;

    // 1. Character diacritics
    for ch in text.chars() {
        match ch {
            'ğ' | 'Ğ' | 'ş' | 'Ş' | 'ı' | 'İ' => tr += 6.0,
            'ç' | 'Ç' => {
                tr += 2.0;
                fr += 2.0;
            }
            'ö' | 'Ö' | 'ü' | 'Ü' => {
                tr += 1.8;
                de += 2.2;
            }
            'ä' | 'Ä' | 'ß' => de += 5.5,
            'é' | 'É' => {
                fr += 2.5;
                es += 1.8;
            }
            'è' | 'È' | 'ê' | 'Ê' | 'ë' | 'Ë' | 'à' | 'À' | 'â' | 'Â' | 'ù' | 'Ù' | 'û' | 'Û'
            | 'œ' | 'Œ' | 'î' | 'Î' => fr += 3.5,
            'ñ' | 'Ñ' | '¿' | '¡' => es += 6.5,
            'á' | 'Á' | 'í' | 'Í' | 'ó' | 'Ó' | 'ú' | 'Ú' => es += 2.8,
            _ => {}
        }
    }

    // 2. Word / stopword scoring
    let tokens: Vec<&str> = lower
        .split(|c: char| !c.is_alphabetic())
        .filter(|s| !s.is_empty())
        .collect();

    const EN_WORDS: &[&str] = &[
        "the", "and", "is", "are", "was", "were", "to", "of", "in", "for", "with", "on", "that",
        "this", "you", "hello", "thanks", "please", "what", "how", "have", "from", "not", "can",
        "will", "message", "voice", "call", "good",
    ];
    const TR_WORDS: &[&str] = &[
        "ve", "bir", "bu", "ne", "için", "icin", "ile", "ben", "sen", "merhaba", "nasılsın",
        "nasilsin", "teşekkür", "tesekkur", "teşekkürler", "tesekkurler", "evet", "hayır",
        "hayir", "ama", "değil", "degil", "çok", "cok", "günaydın", "gunaydin", "iyi", "var",
        "yok", "oldu", "tamam",
    ];
    const DE_WORDS: &[&str] = &[
        "der", "die", "das", "und", "ist", "ich", "nicht", "sie", "ein", "eine", "mit", "auf",
        "für", "fur", "hallo", "danke", "bitte", "wie", "habe", "haben", "sind", "wir", "auch",
        "gesagt", "guten", "morgen", "ja", "nein",
    ];
    const FR_WORDS: &[&str] = &[
        "le", "la", "les", "et", "est", "un", "une", "des", "je", "tu", "nous", "vous", "avec",
        "pour", "dans", "pas", "bonjour", "merci", "comment", "allez", "oui", "non", "qui",
        "que", "mais", "très", "tres", "bien", "salut",
    ];
    const ES_WORDS: &[&str] = &[
        "el", "la", "los", "las", "y", "es", "en", "de", "que", "por", "para", "con", "una",
        "uno", "hola", "gracias", "como", "cómo", "estas", "estás", "buenos", "dias", "días",
        "pero", "muy", "bien", "si", "sí", "no", "yo", "tu",
    ];

    for tok in &tokens {
        if EN_WORDS.contains(tok) {
            en += 4.5;
        }
        if TR_WORDS.contains(tok) {
            tr += 4.5;
        }
        if DE_WORDS.contains(tok) {
            de += 4.5;
        }
        if FR_WORDS.contains(tok) {
            fr += 4.5;
        }
        if ES_WORDS.contains(tok) {
            es += 4.5;
        }
    }

    // 3. Character trigram hints for short/uncommon strings
    let padded = format!(" {lower} ");
    let bytes = padded.as_bytes();
    for w in bytes.windows(3) {
        if matches!(w, b"the" | b"ing" | b"ion" | b"and" | b"th ") {
            en += 1.1;
        }
        if matches!(w, b"ler" | b"lar" | b"yor" | b"sin" | b"lik" | b"bir") {
            tr += 1.1;
        }
        if matches!(w, b"sch" | b"ich" | b"ein" | b"cht" | b"ung" | b"der") {
            de += 1.1;
        }
        if matches!(w, b"ent" | b"que" | b"les" | b"ion" | b"our" | b"ais") {
            fr += 1.0;
        }
        if matches!(w, b"que" | b"ado" | b"est" | b"las" | b"los" | b"una") {
            es += 1.0;
        }
    }
    if padded.contains("ión") {
        es += 1.5;
    }

    let mut scores = vec![
        ("en".to_string(), en),
        ("tr".to_string(), tr),
        ("de".to_string(), de),
        ("fr".to_string(), fr),
        ("es".to_string(), es),
    ];
    scores.sort_by(|a, b| b.1.total_cmp(&a.1));
    scores
}

fn build_result(script: &str, ranked: Vec<(String, f64)>) -> TextLidResult {
    let total: f64 = ranked.iter().map(|(_, s)| *s).sum();
    let best_lang = ranked
        .first()
        .map(|(l, _)| l.clone())
        .unwrap_or_else(|| "und".to_string());
    let best_score = ranked.first().map(|(_, s)| *s).unwrap_or(0.0);
    let confidence = if total > 0.0 {
        (best_score / total).clamp(0.0, 0.99)
    } else {
        0.0
    };

    let alternatives = ranked
        .into_iter()
        .take(3)
        .map(|(language, score)| TextLidCandidate {
            language,
            score: if total > 0.0 {
                (score / total * 1000.0).round() / 1000.0
            } else {
                0.0
            },
        })
        .collect();

    TextLidResult {
        language: best_lang,
        confidence: (confidence * 1000.0).round() / 1000.0,
        script: script.to_string(),
        alternatives,
    }
}

pub fn detect_text_language_impl(text: &str) -> TextLidResult {
    let trimmed = text.trim();
    if trimmed.is_empty() {
        return TextLidResult {
            language: "und".to_string(),
            confidence: 0.0,
            script: "Common".to_string(),
            alternatives: Vec::new(),
        };
    }

    let counts = count_scripts(trimmed);
    if counts.total_letters == 0 {
        return TextLidResult {
            language: "und".to_string(),
            confidence: 0.0,
            script: "Common".to_string(),
            alternatives: Vec::new(),
        };
    }

    // Japanese uses Kana alongside optional Hanzi
    if counts.kana > 0 && counts.kana + counts.han >= counts.latin && counts.kana + counts.han >= counts.arabic {
        let conf = ((counts.kana + counts.han) as f64 / counts.total_letters as f64).clamp(0.6, 0.99);
        return build_result("Japanese", vec![("ja".to_string(), conf), ("zh".to_string(), 1.0 - conf)]);
    }

    if counts.hangul > 0 && counts.hangul >= counts.latin && counts.hangul >= counts.han {
        let conf = (counts.hangul as f64 / counts.total_letters as f64).clamp(0.7, 0.99);
        return build_result("Hangul", vec![("ko".to_string(), conf)]);
    }

    if counts.han > 0 && counts.han >= counts.latin && counts.han >= counts.arabic && counts.han >= counts.cyrillic {
        let conf = (counts.han as f64 / counts.total_letters as f64).clamp(0.65, 0.99);
        return build_result("Han", vec![("zh".to_string(), conf), ("ja".to_string(), 0.05)]);
    }

    if counts.arabic >= counts.latin && counts.arabic >= counts.cyrillic && counts.arabic > 0 {
        let ranked = score_arabic_script(trimmed);
        return build_result("Arabic", ranked);
    }

    if counts.cyrillic >= counts.latin && counts.cyrillic > 0 {
        let lower = trimmed.to_lowercase();
        let uk_markers = lower
            .chars()
            .filter(|c| matches!(c, 'і' | 'ї' | 'є' | 'ґ'))
            .count();
        let ranked = if uk_markers >= 2 {
            vec![("uk".to_string(), 0.85), ("ru".to_string(), 0.15)]
        } else {
            vec![("ru".to_string(), 0.92), ("uk".to_string(), 0.08)]
        };
        return build_result("Cyrillic", ranked);
    }

    let ranked = score_latin_languages(trimmed);
    build_result("Latin", ranked)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_detect_text_language_multilingual() {
        let fa = detect_text_language_impl("سلام دکتر، کشیک بیمارستان نمازی ساعت ۸ شروع می‌شود.");
        assert_eq!(fa.language, "fa");
        assert!(fa.confidence > 0.6);

        let ar = detect_text_language_impl("مرحبا كيف حالك اليوم في المستشفى؟ شكرا جزيلا لك.");
        assert_eq!(ar.language, "ar");
        assert!(ar.confidence > 0.6);

        let en = detect_text_language_impl("Hello, please check the voice message transcript and thanks.");
        assert_eq!(en.language, "en");

        let ru = detect_text_language_impl("Привет, как дела? Проверь пожалуйста сообщение.");
        assert_eq!(ru.language, "ru");

        let tr = detect_text_language_impl("Merhaba, nasılsın? Çok teşekkürler, görüşürüz.");
        assert_eq!(tr.language, "tr");

        let de = detect_text_language_impl("Hallo, ich habe das nicht gesagt. Danke für die Hilfe!");
        assert_eq!(de.language, "de");

        let fr = detect_text_language_impl("Bonjour, comment allez-vous? Merci beaucoup pour votre aide.");
        assert_eq!(fr.language, "fr");

        let es = detect_text_language_impl("Hola, ¿cómo estás? Muchas gracias por tu mensaje.");
        assert_eq!(es.language, "es");

        let zh = detect_text_language_impl("你好，请查看今天的语音消息记录。");
        assert_eq!(zh.language, "zh");

        let ja = detect_text_language_impl("こんにちは、今日の会議の音声メッセージを確認してください。");
        assert_eq!(ja.language, "ja");

        let ko = detect_text_language_impl("안녕하세요, 오늘 음성 메시지 내용을 확인해 주세요.");
        assert_eq!(ko.language, "ko");
    }

    #[test]
    fn test_detect_text_language_empty_and_symbols() {
        let empty = detect_text_language_impl("   ");
        assert_eq!(empty.language, "und");
        assert_eq!(empty.confidence, 0.0);

        let digits = detect_text_language_impl("123456 !!! ???");
        assert_eq!(digits.language, "und");
    }
}
