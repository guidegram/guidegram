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
pub const TOKEN_UNDERLINE: u32 = 10;
pub const TOKEN_STRIKE: u32 = 11;
pub const TOKEN_TEXT_URL: u32 = 12;
pub const TOKEN_BLOCKQUOTE: u32 = 13;
pub const TOKEN_EXPANDABLE_BLOCKQUOTE: u32 = 14;

const MAX_NESTING_DEPTH: usize = 8;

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

#[inline]
fn build_utf16_table(text: &str) -> Vec<u32> {
    let len = text.len();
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
    utf16_at
}

#[inline]
fn is_escaped(bytes: &[u8], idx: usize) -> bool {
    let mut backslashes = 0usize;
    let mut pos = idx;
    while pos > 0 && bytes[pos - 1] == b'\\' {
        backslashes += 1;
        pos -= 1;
    }
    backslashes % 2 == 1
}

/// Finds an unescaped single-line closing delimiter `delim` within `text[from..limit]`,
/// skipping inline code spans `` `...` `` and stopping at `\n`.
fn find_inline_close(text: &str, bytes: &[u8], from: usize, limit: usize, delim: &[u8]) -> Option<usize> {
    let dlen = delim.len();
    let mut p = from;
    while p + dlen <= limit {
        let b = bytes[p];
        if b == b'\n' || b == b'\r' {
            return None;
        }
        if b == b'\\' && p + 1 < limit {
            let next_len = text[p + 1..].chars().next().map(|c| c.len_utf8()).unwrap_or(1);
            p += 1 + next_len;
            continue;
        }
        if b == b'`' && delim != b"`" {
            // Skip inline code literal so delimiters inside `...` don't close outer spans
            let mut q = p + 1;
            while q < limit && bytes[q] != b'\n' && bytes[q] != b'\r' {
                if bytes[q] == b'`' && !is_escaped(bytes, q) {
                    p = q + 1;
                    break;
                }
                q += text[q..].chars().next().map(|c| c.len_utf8()).unwrap_or(1);
            }
            if q >= limit || bytes[q] == b'\n' || bytes[q] == b'\r' {
                p += 1;
            }
            continue;
        }
        if &bytes[p..p + dlen] == delim && !is_escaped(bytes, p) {
            if dlen == 1 && delim == b"_" {
                // Avoid matching `__` or mid-word underscores
                if p + 1 < limit && bytes[p + 1] == b'_' {
                    p += 2;
                    continue;
                }
                if p > from && bytes[p - 1] == b'_' {
                    p += 1;
                    continue;
                }
                if p + 1 < limit && (bytes[p + 1].is_ascii_alphanumeric() || bytes[p + 1] >= 0x80) {
                    p += 1;
                    continue;
                }
            }
            if p > from {
                return Some(p);
            }
            return None;
        }
        let ch_len = text[p..].chars().next().map(|c| c.len_utf8()).unwrap_or(1);
        p += ch_len;
    }
    None
}

fn scan_markdown_range(
    text: &str,
    bytes: &[u8],
    utf16_at: &[u32],
    start: usize,
    end: usize,
    depth: usize,
    allow_blocks: bool,
    out: &mut Vec<u32>,
) {
    if start >= end || depth > MAX_NESTING_DEPTH {
        return;
    }
    let mut i = start;
    while i < end {
        let b = bytes[i];

        // Skip backslash escapes
        if b == b'\\' && i + 1 < end {
            let next_len = text[i + 1..].chars().next().map(|c| c.len_utf8()).unwrap_or(1);
            i += 1 + next_len;
            continue;
        }

        // Blockquotes at line start (`>` or `**>`)
        if allow_blocks && (i == start || bytes[i - 1] == b'\n') {
            let mut ws = i;
            while ws < end && (bytes[ws] == b' ' || bytes[ws] == b'\t') {
                ws += 1;
            }
            let is_expandable = ws + 2 < end && &bytes[ws..ws + 3] == b"**>";
            let is_quote = is_expandable || (ws < end && bytes[ws] == b'>');
            if is_quote {
                let block_start = ws;
                let mut line_spans: Vec<(usize, usize)> = Vec::new();
                let mut cursor = ws;
                let mut block_end = ws;
                let expandable_flag = is_expandable;

                while cursor < end {
                    let mut lws = cursor;
                    while lws < end && (bytes[lws] == b' ' || bytes[lws] == b'\t') {
                        lws += 1;
                    }
                    let line_exp = lws + 2 < end && &bytes[lws..lws + 3] == b"**>";
                    let line_q = if is_expandable {
                        line_exp || (lws < end && bytes[lws] == b'>')
                    } else {
                        !line_exp && lws < end && bytes[lws] == b'>'
                    };
                    if !line_q {
                        break;
                    }
                    if line_exp && !line_spans.is_empty() && is_expandable {
                        // A second **> starts a new expandable blockquote
                        break;
                    }
                    let prefix_end = if line_exp { lws + 3 } else { lws + 1 };
                    let content_start = if prefix_end < end && bytes[prefix_end] == b' ' {
                        prefix_end + 1
                    } else {
                        prefix_end
                    };
                    let mut line_end = content_start;
                    while line_end < end && bytes[line_end] != b'\n' {
                        line_end += 1;
                    }
                    let trimmed_line_end = if line_end > content_start && bytes[line_end - 1] == b'\r' {
                        line_end - 1
                    } else {
                        line_end
                    };
                    line_spans.push((content_start, trimmed_line_end));
                    block_end = trimmed_line_end;
                    if line_end < end && bytes[line_end] == b'\n' {
                        cursor = line_end + 1;
                    } else {
                        break;
                    }
                }

                if !line_spans.is_empty() {
                    let mut inner_end = block_end;
                    let mut has_exp_terminator = 0u32;
                    if expandable_flag && inner_end >= block_start + 2 && &bytes[inner_end - 2..inner_end] == b"||" {
                        inner_end -= 2;
                        has_exp_terminator = 1;
                        if let Some(last) = line_spans.last_mut() {
                            if last.1 >= 2 && &bytes[last.1 - 2..last.1] == b"||" {
                                last.1 -= 2;
                            }
                        }
                    }
                    let first_inner_start = line_spans[0].0.min(inner_end);
                    let kind = if expandable_flag {
                        TOKEN_EXPANDABLE_BLOCKQUOTE
                    } else {
                        TOKEN_BLOCKQUOTE
                    };
                    out.extend_from_slice(&[
                        kind,
                        utf16_at[block_start],
                        utf16_at[block_end] - utf16_at[block_start],
                        utf16_at[first_inner_start],
                        utf16_at[inner_end] - utf16_at[first_inner_start],
                        0,
                        has_exp_terminator,
                    ]);
                    for (ls, le) in line_spans {
                        if ls < le {
                            scan_markdown_range(text, bytes, utf16_at, ls, le, depth + 1, false, out);
                        }
                    }
                    i = if block_end < end && bytes[block_end] == b'\r' {
                        block_end + 1
                    } else {
                        block_end
                    };
                    if i < end && bytes[i] == b'\n' {
                        i += 1;
                    }
                    continue;
                }
            }
        }

        // 1. Fenced code block ```[lang]\n...```
        if allow_blocks && i + 5 < end && &bytes[i..i + 3] == b"```" {
            if let Some(rel_end) = text[i + 3..end].find("```") {
                let close = i + 3 + rel_end;
                let fence_end = close + 3;
                let mut body_start = i + 3;
                let mut lang_start = 0usize;
                let mut lang_end = 0usize;

                // Optional language tag on opening line
                let mut nl = body_start;
                while nl < close && bytes[nl] != b'\n' {
                    nl += 1;
                }
                if nl < close {
                    let header = text[body_start..nl].trim();
                    if !header.is_empty()
                        && header.len() <= 24
                        && header
                            .bytes()
                            .all(|c| c.is_ascii_alphanumeric() || matches!(c, b'_' | b'-' | b'+' | b'#'))
                    {
                        let offset_in_slice = text[body_start..nl].find(header).unwrap_or(0);
                        lang_start = body_start + offset_in_slice;
                        lang_end = lang_start + header.len();
                    }
                    body_start = nl + 1;
                }

                out.extend_from_slice(&[
                    TOKEN_PRE,
                    utf16_at[i],
                    utf16_at[fence_end] - utf16_at[i],
                    utf16_at[body_start.min(close)],
                    utf16_at[close] - utf16_at[body_start.min(close)],
                    utf16_at[lang_start],
                    utf16_at[lang_end] - utf16_at[lang_start],
                ]);
                i = fence_end;
                continue;
            }
        }

        // 2. Inline code `...`
        if b == b'`' && !(i + 2 < end && &bytes[i..i + 3] == b"```") {
            if let Some(close) = find_inline_close(text, bytes, i + 1, end, b"`") {
                let tok_end = close + 1;
                out.extend_from_slice(&[
                    TOKEN_CODE,
                    utf16_at[i],
                    utf16_at[tok_end] - utf16_at[i],
                    utf16_at[i + 1],
                    utf16_at[close] - utf16_at[i + 1],
                    0,
                    0,
                ]);
                i = tok_end;
                continue;
            }
        }

        // 3. Markdown link [label](url)
        if b == b'[' {
            let mut p = i + 1;
            let mut label_close = None;
            while p < end && bytes[p] != b'\n' && bytes[p] != b'\r' {
                if bytes[p] == b'\\' && p + 1 < end {
                    let nl = text[p + 1..].chars().next().map(|c| c.len_utf8()).unwrap_or(1);
                    p += 1 + nl;
                    continue;
                }
                if bytes[p] == b'[' {
                    break;
                }
                if bytes[p] == b']' {
                    label_close = Some(p);
                    break;
                }
                p += text[p..].chars().next().map(|c| c.len_utf8()).unwrap_or(1);
            }
            if let Some(rc) = label_close {
                if rc > i + 1 && rc + 2 < end && bytes[rc + 1] == b'(' {
                    let url_start = rc + 2;
                    let mut u = url_start;
                    let mut paren_depth = 1usize;
                    let mut url_close = None;
                    while u < end {
                        let ub = bytes[u];
                        if ub.is_ascii_whitespace() {
                            break;
                        }
                        if ub == b'(' {
                            paren_depth += 1;
                        } else if ub == b')' {
                            paren_depth -= 1;
                            if paren_depth == 0 {
                                url_close = Some(u);
                                break;
                            }
                        }
                        u += 1;
                    }
                    if let Some(uc) = url_close {
                        let url_slice = &text[url_start..uc];
                        let lower_ok = url_slice.len() >= 6
                            && (url_slice[..5].eq_ignore_ascii_case("tg://")
                                || (url_slice.len() >= 8 && url_slice[..7].eq_ignore_ascii_case("http://"))
                                || (url_slice.len() >= 9 && url_slice[..8].eq_ignore_ascii_case("https://")));
                        if lower_ok {
                            let tok_end = uc + 1;
                            out.extend_from_slice(&[
                                TOKEN_TEXT_URL,
                                utf16_at[i],
                                utf16_at[tok_end] - utf16_at[i],
                                utf16_at[i + 1],
                                utf16_at[rc] - utf16_at[i + 1],
                                utf16_at[url_start],
                                utf16_at[uc] - utf16_at[url_start],
                            ]);
                            scan_markdown_range(text, bytes, utf16_at, i + 1, rc, depth + 1, false, out);
                            i = tok_end;
                            continue;
                        }
                    }
                }
            }
        }

        // 4. Bold **...**
        if i + 4 < end && &bytes[i..i + 2] == b"**" {
            if let Some(close) = find_inline_close(text, bytes, i + 2, end, b"**") {
                let tok_end = close + 2;
                out.extend_from_slice(&[
                    TOKEN_BOLD,
                    utf16_at[i],
                    utf16_at[tok_end] - utf16_at[i],
                    utf16_at[i + 2],
                    utf16_at[close] - utf16_at[i + 2],
                    0,
                    0,
                ]);
                scan_markdown_range(text, bytes, utf16_at, i + 2, close, depth + 1, false, out);
                i = tok_end;
                continue;
            }
        }

        // 5. Underline __...__
        if i + 4 < end && &bytes[i..i + 2] == b"__" {
            if let Some(close) = find_inline_close(text, bytes, i + 2, end, b"__") {
                let tok_end = close + 2;
                out.extend_from_slice(&[
                    TOKEN_UNDERLINE,
                    utf16_at[i],
                    utf16_at[tok_end] - utf16_at[i],
                    utf16_at[i + 2],
                    utf16_at[close] - utf16_at[i + 2],
                    0,
                    0,
                ]);
                scan_markdown_range(text, bytes, utf16_at, i + 2, close, depth + 1, false, out);
                i = tok_end;
                continue;
            }
        }

        // 6. Italic _..._ (word-boundary guarded)
        if b == b'_'
            && !(i + 1 < end && bytes[i + 1] == b'_')
            && is_boundary_before(bytes, i)
        {
            if let Some(close) = find_inline_close(text, bytes, i + 1, end, b"_") {
                let tok_end = close + 1;
                out.extend_from_slice(&[
                    TOKEN_ITALIC,
                    utf16_at[i],
                    utf16_at[tok_end] - utf16_at[i],
                    utf16_at[i + 1],
                    utf16_at[close] - utf16_at[i + 1],
                    0,
                    0,
                ]);
                scan_markdown_range(text, bytes, utf16_at, i + 1, close, depth + 1, false, out);
                i = tok_end;
                continue;
            }
        }

        // 7. Strikethrough ~~...~~
        if i + 4 < end && &bytes[i..i + 2] == b"~~" {
            if let Some(close) = find_inline_close(text, bytes, i + 2, end, b"~~") {
                let tok_end = close + 2;
                out.extend_from_slice(&[
                    TOKEN_STRIKE,
                    utf16_at[i],
                    utf16_at[tok_end] - utf16_at[i],
                    utf16_at[i + 2],
                    utf16_at[close] - utf16_at[i + 2],
                    0,
                    0,
                ]);
                scan_markdown_range(text, bytes, utf16_at, i + 2, close, depth + 1, false, out);
                i = tok_end;
                continue;
            }
        }

        // 8. Spoiler ||...||
        if i + 4 < end && &bytes[i..i + 2] == b"||" {
            if let Some(close) = find_inline_close(text, bytes, i + 2, end, b"||") {
                let tok_end = close + 2;
                out.extend_from_slice(&[
                    TOKEN_SPOILER,
                    utf16_at[i],
                    utf16_at[tok_end] - utf16_at[i],
                    utf16_at[i + 2],
                    utf16_at[close] - utf16_at[i + 2],
                    0,
                    0,
                ]);
                scan_markdown_range(text, bytes, utf16_at, i + 2, close, depth + 1, false, out);
                i = tok_end;
                continue;
            }
        }

        // 9. Autolink URL http(s):// or tg://
        if is_boundary_before(bytes, i) {
            let url_body_start = if i + 8 <= end
                && bytes[i..i + 8].eq_ignore_ascii_case(b"https://")
            {
                Some(i + 8)
            } else if i + 7 <= end && bytes[i..i + 7].eq_ignore_ascii_case(b"http://") {
                Some(i + 7)
            } else if i + 5 <= end && bytes[i..i + 5].eq_ignore_ascii_case(b"tg://") {
                Some(i + 5)
            } else {
                None
            };

            if let Some(body_start) = url_body_start {
                let mut j = body_start;
                while j < end {
                    let ch = text[j..].chars().next().unwrap_or('\0');
                    if ch.is_whitespace() || matches!(ch, '<' | '>' | '"' | '\'') {
                        break;
                    }
                    j += ch.len_utf8();
                }
                while j > body_start
                    && matches!(bytes[j - 1], b'.' | b',' | b';' | b':' | b'!' | b'?' | b')' | b']' | b'}')
                {
                    j -= 1;
                }
                if j > body_start {
                    let u_start = utf16_at[i];
                    let u_len = utf16_at[j] - u_start;
                    out.extend_from_slice(&[TOKEN_URL, u_start, u_len, u_start, u_len, 0, 0]);
                    i = j;
                    continue;
                }
            }
        }

        // 10. Mention @username
        if b == b'@' && is_boundary_before(bytes, i) {
            let mut j = i + 1;
            while j < end && (bytes[j].is_ascii_alphanumeric() || bytes[j] == b'_') {
                j += 1;
            }
            let uname_len = j - (i + 1);
            if (3..=32).contains(&uname_len) {
                let u_start = utf16_at[i];
                let u_len = utf16_at[j] - u_start;
                out.extend_from_slice(&[TOKEN_MENTION, u_start, u_len, u_start, u_len, 0, 0]);
                i = j;
                continue;
            }
        }

        // 11. Hashtag #tag
        if b == b'#' && is_boundary_before(bytes, i) {
            let mut j = i + 1;
            while j < end {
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
                out.extend_from_slice(&[TOKEN_HASHTAG, u_start, u_len, u_start, u_len, 0, 0]);
                i = j;
                continue;
            }
        }

        // 12. Bot command /cmd
        if b == b'/'
            && (i == start || bytes[i - 1].is_ascii_whitespace())
            && i + 1 < end
            && bytes[i + 1].is_ascii_alphabetic()
        {
            let mut j = i + 1;
            while j < end && (bytes[j].is_ascii_alphanumeric() || bytes[j] == b'_') {
                j += 1;
            }
            if j - (i + 1) <= 32 {
                if j + 1 < end && bytes[j] == b'@' {
                    let mut k = j + 1;
                    while k < end && (bytes[k].is_ascii_alphanumeric() || bytes[k] == b'_') {
                        k += 1;
                    }
                    if k > j + 1 {
                        j = k;
                    }
                }
                let u_start = utf16_at[i];
                let u_len = utf16_at[j] - u_start;
                out.extend_from_slice(&[TOKEN_BOT_COMMAND, u_start, u_len, u_start, u_len, 0, 0]);
                i = j;
                continue;
            }
        }

        let ch_len = text[i..].chars().next().map(|c| c.len_utf8()).unwrap_or(1);
        i += ch_len;
    }
}

/// Scans `text` for full `tmarkdown` nested entities & blocks (`>` blockquote, `**>` expandable
/// blockquote, `[text](url)`, `~~strike~~`, `__underline__`, `_italic_`, `**bold**`, `||spoiler||`,
/// `` `code` ``, ```` ```lang\n...``` ````), writing 7-u32 packed tuples into `out`:
/// `[kind, utf16_start, utf16_len, inner_utf16_start, inner_utf16_len, meta_utf16_start, meta_utf16_len]`.
pub fn scan_markdown_entities_packed(text: &str, out: &mut Vec<u32>) {
    out.clear();
    if text.is_empty() {
        return;
    }
    let bytes = text.as_bytes();
    let utf16_at = build_utf16_table(text);
    scan_markdown_range(text, bytes, &utf16_at, 0, bytes.len(), 0, true, out);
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

    #[test]
    fn test_scan_markdown_entities_nested_and_blocks() {
        let mut out = Vec::new();
        let text = "🚀 **bold __under ~~strike~~__** [link **here**](https://t.me/guidegram)\n> quote line 1\n> quote _ital_\n**> expandable **bold** line\n> second line||";
        scan_markdown_entities_packed(text, &mut out);
        assert_eq!(out.len() % 7, 0);
        let kinds: Vec<u32> = out.chunks_exact(7).map(|c| c[0]).collect();
        assert!(kinds.contains(&TOKEN_BOLD));
        assert!(kinds.contains(&TOKEN_UNDERLINE));
        assert!(kinds.contains(&TOKEN_STRIKE));
        assert!(kinds.contains(&TOKEN_TEXT_URL));
        assert!(kinds.contains(&TOKEN_BLOCKQUOTE));
        assert!(kinds.contains(&TOKEN_EXPANDABLE_BLOCKQUOTE));
        assert!(kinds.contains(&TOKEN_ITALIC));
    }

    #[test]
    fn test_scan_markdown_entities_pre_lang_and_escapes() {
        let mut out = Vec::new();
        let text = "\\**not bold\\** ```rust\nfn main() {}\n```";
        scan_markdown_entities_packed(text, &mut out);
        assert_eq!(out.len() % 7, 0);
        let chunks: Vec<&[u32]> = out.chunks_exact(7).collect();
        assert_eq!(chunks.len(), 1);
        assert_eq!(chunks[0][0], TOKEN_PRE);
        assert!(chunks[0][6] > 0); // language meta length > 0 ("rust")
    }
}
