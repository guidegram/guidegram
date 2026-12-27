#[cfg(feature = "napi")]
use napi_derive::napi;

#[cfg(feature = "napi")]
#[napi(object)]
pub struct FuzzyMatchResult {
    pub matched: bool,
    pub score: f64,
}

const PERSIAN_TITLES: &[&str] = &[
    "دکتر",
    "خانم",
    "اقای",
    "آقای",
    "مهندس",
    "استاد",
    "سید",
    "سیده",
    "حاج",
    "حاجی",
    "پروفسور",
    "جناب",
    "سرکار",
    "همکار",
];

#[inline]
fn is_persian_title(token: &str) -> bool {
    PERSIAN_TITLES.contains(&token)
}

#[inline]
fn is_punct_or_symbol(ch: char) -> bool {
    if ch.is_ascii_punctuation() {
        return true;
    }
    let cp = ch as u32;
    matches!(
        cp,
        0x00A0..=0x00BF
            | 0x060C
            | 0x061B
            | 0x061F
            | 0x066A..=0x066D
            | 0x06D4
            | 0x2000..=0x27BF
            | 0x2900..=0x2BFF
            | 0x3000..=0x303F
            | 0xFE00..=0xFE6F
            | 0xFF00..=0xFFEF
            | 0x1F000..=0x1FAFF
    )
}

pub fn normalize_persian_impl(input: &str) -> String {
    if input.is_empty() {
        return String::new();
    }

    let mut mapped = String::with_capacity(input.len());
    for ch in input.chars() {
        let out = match ch {
            '\u{064A}' | '\u{0649}' | '\u{0626}' | '\u{06D2}' => '\u{06CC}',
            '\u{0643}' | '\u{06AA}' => '\u{06A9}',
            '\u{0629}' | '\u{06C0}' | '\u{06C1}' => '\u{0647}',
            '\u{0622}' | '\u{0623}' | '\u{0625}' | '\u{0671}' => '\u{0627}',
            '\u{0624}' => '\u{0648}',
            '۰' | '٠' => '0',
            '۱' | '١' => '1',
            '۲' | '٢' => '2',
            '۳' | '٣' => '3',
            '۴' | '٤' => '4',
            '۵' | '٥' => '5',
            '۶' | '٦' => '6',
            '۷' | '٧' => '7',
            '۸' | '٨' => '8',
            '۹' | '٩' => '9',
            '\u{064B}'..='\u{065F}' | '\u{0670}' => continue,
            '\u{200B}'..='\u{200F}' | '\u{202A}'..='\u{202E}' | '\u{FEFF}' => ' ',
            other => other,
        };
        mapped.push(out);
    }

    let mut out = String::with_capacity(mapped.len());
    let mut prev_ws = true;
    for ch in mapped.chars() {
        if ch.is_whitespace() {
            if !prev_ws {
                out.push(' ');
                prev_ws = true;
            }
        } else {
            for lc in ch.to_lowercase() {
                out.push(lc);
            }
            prev_ws = false;
        }
    }
    if out.ends_with(' ') {
        out.pop();
    }
    out
}

pub fn compact_persian_impl(input: &str) -> String {
    let norm = normalize_persian_impl(input);
    norm.chars()
        .filter(|&c| !c.is_whitespace() && !is_punct_or_symbol(c))
        .collect()
}

pub fn tokenize_persian_impl(input: &str) -> Vec<String> {
    let norm = normalize_persian_impl(input);
    if norm.is_empty() {
        return Vec::new();
    }
    norm.split(|c: char| c.is_whitespace() || is_punct_or_symbol(c))
        .filter(|s| !s.is_empty())
        .map(str::to_string)
        .collect()
}

pub fn levenshtein_distance_impl(a: &str, b: &str) -> u32 {
    if a == b {
        return 0;
    }
    let a_chars: Vec<char> = a.chars().collect();
    let b_chars: Vec<char> = b.chars().collect();
    if a_chars.is_empty() {
        return b_chars.len() as u32;
    }
    if b_chars.is_empty() {
        return a_chars.len() as u32;
    }

    let (short, long) = if a_chars.len() < b_chars.len() {
        (&a_chars, &b_chars)
    } else {
        (&b_chars, &a_chars)
    };

    let mut prev: Vec<u32> = (0..=short.len() as u32).collect();
    let mut curr = vec![0u32; short.len() + 1];

    for (i, &lc) in long.iter().enumerate() {
        curr[0] = (i + 1) as u32;
        for (j, &sc) in short.iter().enumerate() {
            let cost = if lc == sc { 0 } else { 1 };
            curr[j + 1] = (prev[j + 1] + 1)
                .min(curr[j] + 1)
                .min(prev[j] + cost);
        }
        std::mem::swap(&mut prev, &mut curr);
    }

    prev[short.len()]
}

fn string_similarity(a: &str, b: &str) -> f64 {
    let len_a = a.chars().count();
    let len_b = b.chars().count();
    let max_len = len_a.max(len_b);
    if max_len == 0 {
        return 1.0;
    }
    let dist = levenshtein_distance_impl(a, b) as f64;
    1.0 - dist / (max_len as f64)
}

pub fn fuzzy_token_match_impl(query: &str, target: &str) -> (bool, f64) {
    let min_score = 0.55_f64;
    let norm_query = normalize_persian_impl(query);
    let norm_target = normalize_persian_impl(target);

    if norm_query.is_empty() || norm_target.is_empty() {
        return (false, 0.0);
    }

    if norm_target.contains(&norm_query) || norm_query.contains(&norm_target) {
        return (true, 1.0);
    }

    let comp_query = compact_persian_impl(query);
    let comp_target = compact_persian_impl(target);
    if !comp_query.is_empty()
        && !comp_target.is_empty()
        && (comp_target.contains(&comp_query) || comp_query.contains(&comp_target))
    {
        return (true, 0.95);
    }

    let query_tokens = tokenize_persian_impl(query);
    let target_tokens = tokenize_persian_impl(target);
    if query_tokens.is_empty() || target_tokens.is_empty() {
        return (false, 0.0);
    }

    let substantive: Vec<&String> = query_tokens
        .iter()
        .filter(|t| !is_persian_title(t.as_str()))
        .collect();
    let tokens_to_check: Vec<&str> = if substantive.is_empty() {
        query_tokens.iter().map(String::as_str).collect()
    } else {
        substantive.iter().map(|s| s.as_str()).collect()
    };

    let mut matched_tokens_count = 0usize;
    let mut total_score = 0.0_f64;

    for q_tok in &tokens_to_check {
        let mut best = 0.0_f64;
        for t_tok in &target_tokens {
            if t_tok == q_tok {
                best = 1.0;
                break;
            }
            if t_tok.contains(q_tok) || q_tok.contains(t_tok.as_str()) {
                best = best.max(0.85);
                continue;
            }
            let sim = string_similarity(q_tok, t_tok);
            if sim > best {
                best = sim;
            }
        }
        if best >= 0.7 {
            matched_tokens_count += 1;
        }
        total_score += best;
    }

    let avg_score = total_score / (tokens_to_check.len() as f64);
    let matched = (matched_tokens_count > 0 && avg_score >= min_score)
        || matched_tokens_count == tokens_to_check.len();

    (matched, avg_score)
}

#[cfg(feature = "napi")]
#[napi]
pub fn normalize_persian(input: String) -> String {
    normalize_persian_impl(&input)
}

#[cfg(feature = "napi")]
#[napi]
pub fn compact_persian(input: String) -> String {
    compact_persian_impl(&input)
}

#[cfg(feature = "napi")]
#[napi]
pub fn tokenize_persian(input: String) -> Vec<String> {
    tokenize_persian_impl(&input)
}

#[cfg(feature = "napi")]
#[napi]
pub fn levenshtein_distance(a: String, b: String) -> u32 {
    levenshtein_distance_impl(&a, &b)
}

#[cfg(feature = "napi")]
#[napi]
pub fn fuzzy_token_match(query: String, target: String) -> FuzzyMatchResult {
    let (matched, score) = fuzzy_token_match_impl(&query, &target);
    FuzzyMatchResult { matched, score }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_persian_search_parity() {
        assert_eq!(normalize_persian_impl("كِتاب يار ۱۲۳"), "کتاب یار 123");
        assert_eq!(compact_persian_impl("دکتر مریم کریمی!"), "دکترمریمکریمی");
        assert_eq!(
            tokenize_persian_impl("مریم کریمی (پزشک)"),
            vec!["مریم", "کریمی", "پزشک"]
        );
        assert_eq!(levenshtein_distance_impl("kitten", "sitting"), 3);

        let (m1, s1) = fuzzy_token_match_impl("دکتر کریمی", "مریم کریمی (پزشک)");
        assert!(m1 && s1 >= 0.55);
        let (m2, _) = fuzzy_token_match_impl("کشیک نمازی", "کشیک بیمارستان نمازی شیراز");
        assert!(m2);
    }
}
