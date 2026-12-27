use std::sync::OnceLock;

use aho_corasick::AhoCorasick;
#[cfg(feature = "napi")]
use napi_derive::napi;

#[cfg(feature = "napi")]
#[napi(object)]
pub struct RedactTextResult {
    pub text: String,
    pub redactions: u32,
}

static ANCHOR_AC: OnceLock<AhoCorasick> = OnceLock::new();

fn anchor_scanner() -> &'static AhoCorasick {
    ANCHOR_AC.get_or_init(|| {
        AhoCorasick::builder()
            .ascii_case_insensitive(true)
            .build([
                ":",
                "/",
                "eyJ",
                "Bearer",
                "Token",
                "Users\\",
                "/Users/",
                "/home/",
            ])
            .expect("static AhoCorasick patterns must compile")
    })
}

#[inline]
fn is_word_byte(b: u8) -> bool {
    b.is_ascii_alphanumeric() || b == b'_'
}

#[inline]
fn is_word_boundary_left(bytes: &[u8], pos: usize) -> bool {
    if pos == 0 {
        return true;
    }
    !is_word_byte(bytes[pos - 1])
}

#[inline]
fn is_word_boundary_right(bytes: &[u8], end: usize) -> bool {
    if end >= bytes.len() {
        return true;
    }
    !is_word_byte(bytes[end])
}

#[inline]
fn is_token_char(b: u8) -> bool {
    b.is_ascii_alphanumeric() || b == b'_' || b == b'-'
}

#[inline]
fn is_session_char(b: u8) -> bool {
    b.is_ascii_alphanumeric() || matches!(b, b'+' | b'/' | b'=' | b'_' | b'-')
}

#[inline]
fn is_auth_char(b: u8) -> bool {
    b.is_ascii_alphanumeric() || matches!(b, b'.' | b'_' | b'~' | b'+' | b'/' | b'-')
}

fn replace_bot_tokens(input: &str, redactions: &mut u32) -> String {
    let bytes = input.as_bytes();
    let len = bytes.len();
    let mut out = String::with_capacity(len);
    let mut last = 0usize;
    let mut i = 0usize;

    while i < len {
        if bytes[i].is_ascii_digit() && is_word_boundary_left(bytes, i) {
            let mut d_end = i;
            while d_end < len && bytes[d_end].is_ascii_digit() && d_end - i <= 12 {
                d_end += 1;
            }
            let d_len = d_end - i;
            if (8..=12).contains(&d_len) && d_end < len && bytes[d_end] == b':' {
                let mut t_end = d_end + 1;
                while t_end < len && is_token_char(bytes[t_end]) && t_end - (d_end + 1) <= 45 {
                    t_end += 1;
                }
                let t_len = t_end - (d_end + 1);
                if (30..=45).contains(&t_len) && is_word_boundary_right(bytes, t_end) {
                    out.push_str(&input[last..i]);
                    out.push_str("[REDACTED_BOT_TOKEN]");
                    *redactions += 1;
                    last = t_end;
                    i = t_end;
                    continue;
                }
            }
        }
        i += 1;
    }

    if last == 0 {
        return input.to_string();
    }
    out.push_str(&input[last..]);
    out
}

fn replace_session_strings(input: &str, redactions: &mut u32) -> String {
    let bytes = input.as_bytes();
    let len = bytes.len();
    let mut out = String::with_capacity(len);
    let mut last = 0usize;
    let mut i = 0usize;

    while i + 42 <= len {
        if matches!(bytes[i], b'1'..=b'4')
            && bytes[i + 1] == b'/'
            && is_word_boundary_left(bytes, i)
        {
            let mut j = i + 2;
            while j < len && is_session_char(bytes[j]) {
                j += 1;
            }
            if j - (i + 2) >= 40 && is_word_boundary_right(bytes, j) {
                out.push_str(&input[last..i]);
                out.push_str("[REDACTED_SESSION_STRING]");
                *redactions += 1;
                last = j;
                i = j;
                continue;
            }
        }
        i += 1;
    }

    if last == 0 {
        return input.to_string();
    }
    out.push_str(&input[last..]);
    out
}

fn replace_hex_keys(input: &str, redactions: &mut u32) -> String {
    let bytes = input.as_bytes();
    let len = bytes.len();
    let mut out = String::with_capacity(len);
    let mut last = 0usize;
    let mut i = 0usize;

    while i < len {
        if bytes[i].is_ascii_hexdigit() && is_word_boundary_left(bytes, i) {
            let mut j = i;
            while j < len && bytes[j].is_ascii_hexdigit() {
                j += 1;
            }
            let hex_len = j - i;
            if (64..=512).contains(&hex_len) && is_word_boundary_right(bytes, j) {
                out.push_str(&input[last..i]);
                out.push_str("[REDACTED_HEX_KEY]");
                *redactions += 1;
                last = j;
                i = j;
                continue;
            }
            i = j;
            continue;
        }
        i += 1;
    }

    if last == 0 {
        return input.to_string();
    }
    out.push_str(&input[last..]);
    out
}

fn replace_jwts(input: &str, redactions: &mut u32) -> String {
    let bytes = input.as_bytes();
    let len = bytes.len();
    let mut out = String::with_capacity(len);
    let mut last = 0usize;
    let mut i = 0usize;

    while i + 3 <= len {
        if &bytes[i..i + 3] == b"eyJ" && is_word_boundary_left(bytes, i) {
            let mut p1 = i + 3;
            while p1 < len && is_token_char(bytes[p1]) {
                p1 += 1;
            }
            if p1 - i >= 13 && p1 < len && bytes[p1] == b'.' {
                let mut p2 = p1 + 1;
                while p2 < len && is_token_char(bytes[p2]) {
                    p2 += 1;
                }
                if p2 - (p1 + 1) >= 10 && p2 < len && bytes[p2] == b'.' {
                    let mut p3 = p2 + 1;
                    while p3 < len && is_token_char(bytes[p3]) {
                        p3 += 1;
                    }
                    if p3 - (p2 + 1) >= 10 && is_word_boundary_right(bytes, p3) {
                        out.push_str(&input[last..i]);
                        out.push_str("[REDACTED_JWT]");
                        *redactions += 1;
                        last = p3;
                        i = p3;
                        continue;
                    }
                }
            }
        }
        i += 1;
    }

    if last == 0 {
        return input.to_string();
    }
    out.push_str(&input[last..]);
    out
}

fn replace_auth_headers(input: &str, redactions: &mut u32) -> String {
    let bytes = input.as_bytes();
    let len = bytes.len();
    let mut out = String::with_capacity(len);
    let mut last = 0usize;
    let mut i = 0usize;

    while i < len {
        let prefix_len = if i + 6 < len && bytes[i..i + 6].eq_ignore_ascii_case(b"Bearer") {
            Some(6)
        } else if i + 5 < len && bytes[i..i + 5].eq_ignore_ascii_case(b"Token") {
            Some(5)
        } else {
            None
        };

        if let Some(plen) = prefix_len {
            let mut ws = i + plen;
            if ws < len && bytes[ws].is_ascii_whitespace() {
                while ws < len && bytes[ws].is_ascii_whitespace() {
                    ws += 1;
                }
                let mut tok_end = ws;
                while tok_end < len && is_auth_char(bytes[tok_end]) {
                    tok_end += 1;
                }
                if tok_end - ws >= 15 {
                    out.push_str(&input[last..i]);
                    out.push_str(&input[i..i + plen]);
                    out.push_str(" [REDACTED_AUTH_TOKEN]");
                    *redactions += 1;
                    last = tok_end;
                    i = tok_end;
                    continue;
                }
            }
        }
        i += 1;
    }

    if last == 0 {
        return input.to_string();
    }
    out.push_str(&input[last..]);
    out
}

fn replace_phone_numbers(input: &str, redactions: &mut u32) -> String {
    let bytes = input.as_bytes();
    let len = bytes.len();
    let mut out = String::with_capacity(len);
    let mut last = 0usize;
    let mut i = 0usize;

    while i < len {
        let has_plus = bytes[i] == b'+';
        let digit_start = if has_plus { i + 1 } else { i };
        if digit_start < len
            && bytes[digit_start].is_ascii_digit()
            && is_word_boundary_left(bytes, digit_start)
        {
            let mut j = digit_start;
            while j < len && bytes[j].is_ascii_digit() {
                j += 1;
            }
            let dlen = j - digit_start;
            if (10..=15).contains(&dlen) && is_word_boundary_right(bytes, j) {
                out.push_str(&input[last..i]);
                out.push_str("[REDACTED_PHONE]");
                *redactions += 1;
                last = j;
                i = j;
                continue;
            }
        }
        i += 1;
    }

    if last == 0 {
        return input.to_string();
    }
    out.push_str(&input[last..]);
    out
}

fn replace_user_paths(input: &str) -> String {
    let bytes = input.as_bytes();
    let len = bytes.len();
    let mut out = String::with_capacity(len);
    let mut last = 0usize;
    let mut i = 0usize;

    while i < len {
        // Windows: [A-Za-z]:\Users\<name>
        if i + 9 < len
            && bytes[i].is_ascii_alphabetic()
            && bytes[i + 1] == b':'
            && bytes[i + 2..i + 9].eq_ignore_ascii_case(b"\\Users\\")
        {
            let mut j = i + 9;
            while j < len && bytes[j] != b'\\' {
                j += 1;
            }
            if j > i + 9 {
                out.push_str(&input[last..i]);
                out.push_str("[LOCAL_USER_PATH]");
                last = j;
                i = j;
                continue;
            }
        }

        // POSIX: /Users/<name> or /home/<name>
        if i + 7 < len && bytes[i..i + 7].eq_ignore_ascii_case(b"/Users/") {
            let mut j = i + 7;
            while j < len && bytes[j] != b'/' {
                j += 1;
            }
            if j > i + 7 {
                out.push_str(&input[last..i]);
                out.push_str("[LOCAL_USER_PATH]");
                last = j;
                i = j;
                continue;
            }
        }

        if i + 6 < len && bytes[i..i + 6].eq_ignore_ascii_case(b"/home/") {
            let mut j = i + 6;
            while j < len && bytes[j] != b'/' {
                j += 1;
            }
            if j > i + 6 {
                out.push_str(&input[last..i]);
                out.push_str("[LOCAL_USER_PATH]");
                last = j;
                i = j;
                continue;
            }
        }

        i += 1;
    }

    if last == 0 {
        return input.to_string();
    }
    out.push_str(&input[last..]);
    out
}

pub fn redact_text_secrets_impl(input: &str, mask_phone_numbers: bool) -> (String, u32) {
    if input.is_empty() {
        return (String::new(), 0);
    }

    let ac = anchor_scanner();
    let has_anchor = ac.is_match(input);
    let might_have_hex = input.len() >= 64;
    let might_have_phone = mask_phone_numbers && input.len() >= 10;

    if !has_anchor && !might_have_hex && !might_have_phone {
        return (input.to_string(), 0);
    }

    let mut redactions = 0u32;
    let mut cur = replace_bot_tokens(input, &mut redactions);
    cur = replace_session_strings(&cur, &mut redactions);
    cur = replace_hex_keys(&cur, &mut redactions);
    cur = replace_jwts(&cur, &mut redactions);
    cur = replace_auth_headers(&cur, &mut redactions);
    if mask_phone_numbers {
        cur = replace_phone_numbers(&cur, &mut redactions);
    }
    cur = replace_user_paths(&cur);

    (cur, redactions)
}

#[cfg(feature = "napi")]
#[napi]
pub fn redact_text_secrets(input: String, mask_phone_numbers: bool) -> RedactTextResult {
    let (text, redactions) = redact_text_secrets_impl(&input, mask_phone_numbers);
    RedactTextResult { text, redactions }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_redact_text_secrets() {
        let bot = "token=123456789:AABBCCDDEEFFGGHHIIJJKKLLMMNNOOPPQQ";
        let (res, cnt) = redact_text_secrets_impl(bot, false);
        assert_eq!(res, "token=[REDACTED_BOT_TOKEN]");
        assert_eq!(cnt, 1);

        let jwt = "auth Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U";
        let (res2, cnt2) = redact_text_secrets_impl(jwt, false);
        assert_eq!(res2, "auth Bearer [REDACTED_JWT]");
        assert_eq!(cnt2, 1);

        let hex_key = "a".repeat(64);
        let (res3, cnt3) = redact_text_secrets_impl(&hex_key, false);
        assert_eq!(res3, "[REDACTED_HEX_KEY]");
        assert_eq!(cnt3, 1);

        let (res4, cnt4) = redact_text_secrets_impl("C:\\Users\\ersha\\secret +989121234567", true);
        assert_eq!(res4, "[LOCAL_USER_PATH]\\secret [REDACTED_PHONE]");
        assert_eq!(cnt4, 1);
    }
}
