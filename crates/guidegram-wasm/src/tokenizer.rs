/// Inline token kind constants matching `src/wasm/index.ts`:
/// 1 = bold (`**...**`)
/// 2 = italic (`__...__`)
/// 3 = code (`` `...` ``)
/// 4 = pre (```` ```...``` ````)
/// 5 = spoiler (`||...||`)
/// 6 = url (`https?://...`)
/// 7 = mention (`@username`)
/// 8 = hashtag (`#tag`)
/// 9 = botcommand (`/command`)
pub const TOKEN_BOLD: u32 = 1;
pub const TOKEN_ITALIC: u32 = 2;
pub const TOKEN_CODE: u32 = 3;
pub const TOKEN_PRE: u32 = 4;
pub const TOKEN_SPOILER: u32 = 5;
pub const TOKEN_URL: u32 = 6;
pub const TOKEN_MENTION: u32 = 7;
pub const TOKEN_HASHTAG: u32 = 8;
pub const TOKEN_BOT_COMMAND: u32 = 9;

#[inline]
fn is_boundary_before(bytes: &[u8], idx: usize) -> bool {
    if idx == 0 {
        return true;
    }
    let b = bytes[idx - 1];
    !(b.is_ascii_alphanumeric() || b == b'_' || b >= 0x80)
}

/// Scans `text` for inline markdown and entity tokens, writing packed
/// `[kind_u32, utf16_start_u32, utf16_len_u32, extra_u32]` tuples into `out`.
pub fn scan_inline_tokens_packed(text: &str, out: &mut Vec<u32>) {
    out.clear();
    if text.is_empty() {
        return;
    }

    let bytes = text.as_bytes();
    let len = bytes.len();

    // Build byte_offset -> utf16_offset lookup table for O(1) UTF-16 span mapping.
    let mut utf16_at = vec![0u32; len + 1];
    let mut u16_pos = 0u32;
    for (byte_idx, ch) in text.char_indices() {
        utf16_at[byte_idx] = u16_pos;
        u16_pos += ch.len_utf16() as u32;
        for k in 1..ch.len_utf8() {
            utf16_at[byte_idx + k] = u16_pos;
        }
    }
    utf16_at[len] = u16_pos;

    let mut i = 0usize;
    while i < len {
        // 1. Fenced code block ```...```
        if i + 5 < len && &bytes[i..i + 3] == b"```" {
            if let Some(rel_end) = text[i + 3..].find("```") {
                let end = i + 3 + rel_end + 3;
                let u_start = utf16_at[i];
                let u_len = utf16_at[end] - u_start;
                out.extend_from_slice(&[TOKEN_PRE, u_start, u_len, 3]);
                i = end;
                continue;
            }
        }

        // 2. Inline code `...` (single line)
        if bytes[i] == b'`' && !(i + 2 < len && &bytes[i..i + 3] == b"```") {
            if let Some(rel_end) = text[i + 1..].find('`') {
                let close = i + 1 + rel_end;
                if rel_end > 0 && !text[i + 1..close].contains('\n') {
                    let end = close + 1;
                    let u_start = utf16_at[i];
                    let u_len = utf16_at[end] - u_start;
                    out.extend_from_slice(&[TOKEN_CODE, u_start, u_len, 1]);
                    i = end;
                    continue;
                }
            }
        }

        // 3. Bold **...**
        if i + 4 < len && &bytes[i..i + 2] == b"**" {
            if let Some(rel_end) = text[i + 2..].find("**") {
                let close = i + 2 + rel_end;
                if rel_end > 0 && !text[i + 2..close].contains('\n') {
                    let end = close + 2;
                    let u_start = utf16_at[i];
                    let u_len = utf16_at[end] - u_start;
                    out.extend_from_slice(&[TOKEN_BOLD, u_start, u_len, 2]);
                    i = end;
                    continue;
                }
            }
        }

        // 4. Italic __...__
        if i + 4 < len && &bytes[i..i + 2] == b"__" {
            if let Some(rel_end) = text[i + 2..].find("__") {
                let close = i + 2 + rel_end;
                if rel_end > 0 && !text[i + 2..close].contains('\n') {
                    let end = close + 2;
                    let u_start = utf16_at[i];
                    let u_len = utf16_at[end] - u_start;
                    out.extend_from_slice(&[TOKEN_ITALIC, u_start, u_len, 2]);
                    i = end;
                    continue;
                }
            }
        }

        // 5. Spoiler ||...||
        if i + 4 < len && &bytes[i..i + 2] == b"||" {
            if let Some(rel_end) = text[i + 2..].find("||") {
                let close = i + 2 + rel_end;
                if rel_end > 0 && !text[i + 2..close].contains('\n') {
                    let end = close + 2;
                    let u_start = utf16_at[i];
                    let u_len = utf16_at[end] - u_start;
                    out.extend_from_slice(&[TOKEN_SPOILER, u_start, u_len, 2]);
                    i = end;
                    continue;
                }
            }
        }

        // 6. URL https:// or http://
        if i + 7 <= len
            && is_boundary_before(bytes, i)
            && bytes[i].eq_ignore_ascii_case(&b'h')
            && bytes[i + 1].eq_ignore_ascii_case(&b't')
            && bytes[i + 2].eq_ignore_ascii_case(&b't')
            && bytes[i + 3].eq_ignore_ascii_case(&b'p')
        {
            let rest_start = if bytes[i + 4] == b':' && bytes[i + 5] == b'/' && bytes[i + 6] == b'/' {
                Some(i + 7)
            } else if i + 8 <= len
                && bytes[i + 4].eq_ignore_ascii_case(&b's')
                && bytes[i + 5] == b':'
                && bytes[i + 6] == b'/'
                && bytes[i + 7] == b'/'
            {
                Some(i + 8)
            } else {
                None
            };

            if let Some(mut j) = rest_start {
                while j < len {
                    let ch = text[j..].chars().next().unwrap_or('\0');
                    if ch.is_whitespace() || matches!(ch, '<' | '>' | '"' | '\'') {
                        break;
                    }
                    j += ch.len_utf8();
                }
                while j > rest_start.unwrap()
                    && matches!(bytes[j - 1], b'.' | b',' | b';' | b':' | b'!' | b'?' | b')' | b']' | b'}')
                {
                    j -= 1;
                }
                if j > rest_start.unwrap() {
                    let u_start = utf16_at[i];
                    let u_len = utf16_at[j] - u_start;
                    out.extend_from_slice(&[TOKEN_URL, u_start, u_len, 0]);
                    i = j;
                    continue;
                }
            }
        }

        // 7. Mention @username
        if bytes[i] == b'@' && is_boundary_before(bytes, i) {
            let mut j = i + 1;
            while j < len && (bytes[j].is_ascii_alphanumeric() || bytes[j] == b'_') {
                j += 1;
            }
            let uname_len = j - (i + 1);
            if (3..=32).contains(&uname_len) {
                let u_start = utf16_at[i];
                let u_len = utf16_at[j] - u_start;
                out.extend_from_slice(&[TOKEN_MENTION, u_start, u_len, 0]);
                i = j;
                continue;
            }
        }

        // 8. Hashtag #tag
        if bytes[i] == b'#' && is_boundary_before(bytes, i) {
            let mut j = i + 1;
            while j < len {
                let ch = text[j..].chars().next().unwrap_or('\0');
                if ch.is_alphanumeric() || ch == '_' {
                    j += ch.len_utf8();
                } else {
                    break;
                }
            }
            if j > i + 1 {
                let u_start = utf16_at[i];
                let u_len = utf16_at[j] - u_start;
                out.extend_from_slice(&[TOKEN_HASHTAG, u_start, u_len, 0]);
                i = j;
                continue;
            }
        }

        // 9. Bot command /start or /start@mybot
        if bytes[i] == b'/' && (i == 0 || bytes[i - 1].is_ascii_whitespace()) && i + 1 < len && bytes[i + 1].is_ascii_alphabetic() {
            let mut j = i + 1;
            while j < len && (bytes[j].is_ascii_alphanumeric() || bytes[j] == b'_') {
                j += 1;
            }
            if j - (i + 1) <= 32 {
                if j + 1 < len && bytes[j] == b'@' {
                    let mut k = j + 1;
                    while k < len && (bytes[k].is_ascii_alphanumeric() || bytes[k] == b'_') {
                        k += 1;
                    }
                    if k > j + 1 {
                        j = k;
                    }
                }
                let u_start = utf16_at[i];
                let u_len = utf16_at[j] - u_start;
                out.extend_from_slice(&[TOKEN_BOT_COMMAND, u_start, u_len, 0]);
                i = j;
                continue;
            }
        }

        let ch_len = text[i..].chars().next().map(|c| c.len_utf8()).unwrap_or(1);
        i += ch_len;
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_scan_inline_tokens_utf16_and_emoji() {
        let mut out = Vec::new();
        let text = "🚀 **سلام** __world__ `code` ||secret|| https://t.me/guidegram @guidegram #پزشکی /start";
        scan_inline_tokens_packed(text, &mut out);
        assert_eq!(out.len() % 4, 0);
        let kinds: Vec<u32> = out.as_chunks::<4>().0.iter().map(|c| c[0]).collect();
        assert_eq!(
            kinds,
            vec![
                TOKEN_BOLD,
                TOKEN_ITALIC,
                TOKEN_CODE,
                TOKEN_SPOILER,
                TOKEN_URL,
                TOKEN_MENTION,
                TOKEN_HASHTAG,
                TOKEN_BOT_COMMAND,
            ]
        );
        // 🚀 is 2 UTF-16 code units + 1 space = offset 3
        assert_eq!(out[1], 3);
        assert_eq!(out[2], 8); // "**سلام**" = 2 + 4 + 2 = 8 UTF-16 units
        assert_eq!(out[3], 2);
    }
}
