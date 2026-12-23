#[inline]
fn is_rtl_codepoint(cp: u32) -> bool {
    (0x0590..=0x05FF).contains(&cp)
        || (0x0600..=0x08FF).contains(&cp)
        || (0xFB50..=0xFDFF).contains(&cp)
        || (0xFE70..=0xFEFF).contains(&cp)
}

#[inline]
fn is_rtl_primary_codepoint(cp: u32) -> bool {
    (0x0600..=0x06FF).contains(&cp)
        || (0x0750..=0x077F).contains(&cp)
        || (0x08A0..=0x08FF).contains(&cp)
        || (0xFB50..=0xFDFF).contains(&cp)
        || (0xFE70..=0xFEFF).contains(&cp)
}

#[inline]
fn is_ltr_codepoint(cp: u32) -> bool {
    (0x0041..=0x005A).contains(&cp)
        || (0x0061..=0x007A).contains(&cp)
        || (0x00C0..=0x024F).contains(&cp)
        || (0x0400..=0x04FF).contains(&cp)
}

#[inline]
fn is_leading_ignorable(ch: char) -> bool {
    if ch.is_whitespace() || ch.is_numeric() || ch.is_ascii_punctuation() {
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

/// Mirrors `src/utils/textUtils.ts` `isRTL(text)`.
pub fn is_rtl(text: &str) -> bool {
    let trimmed = text.trim();
    if trimmed.is_empty() {
        return false;
    }

    let cleaned = trimmed.trim_start_matches(is_leading_ignorable);
    if cleaned.is_empty() {
        return trimmed.chars().any(|c| is_rtl_primary_codepoint(c as u32));
    }

    if let Some(first) = cleaned.chars().next() {
        if is_rtl_codepoint(first as u32) {
            return true;
        }
    }

    cleaned.chars().any(|c| is_rtl_primary_codepoint(c as u32))
}

/// Mirrors `src/utils/textUtils.ts` `detectTextDirection(text)`.
/// Returns `0` = `'auto'`, `1` = `'ltr'`, `2` = `'rtl'`.
pub fn detect_text_direction(text: &str) -> u32 {
    if text.is_empty() {
        return 0;
    }

    // Strip URLs (`https?://\S+`) and mentions (`@[A-Za-z0-9_]+`) in a single scan.
    let bytes = text.as_bytes();
    let len = bytes.len();
    let mut stripped = String::with_capacity(len);
    let mut i = 0usize;

    while i < len {
        // Check http:// or https:// (case-insensitive)
        if i + 7 <= len
            && bytes[i].eq_ignore_ascii_case(&b'h')
            && bytes[i + 1].eq_ignore_ascii_case(&b't')
            && bytes[i + 2].eq_ignore_ascii_case(&b't')
            && bytes[i + 3].eq_ignore_ascii_case(&b'p')
        {
            let url_start = if i + 7 <= len
                && bytes[i + 4] == b':'
                && bytes[i + 5] == b'/'
                && bytes[i + 6] == b'/'
            {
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

            if let Some(mut j) = url_start {
                while j < len {
                    let ch = text[j..].chars().next().unwrap_or('\0');
                    if ch.is_whitespace() {
                        break;
                    }
                    j += ch.len_utf8();
                }
                stripped.push(' ');
                i = j;
                continue;
            }
        }

        // Check @[A-Za-z0-9_]+
        if bytes[i] == b'@' && i + 1 < len && (bytes[i + 1].is_ascii_alphanumeric() || bytes[i + 1] == b'_') {
            let mut j = i + 1;
            while j < len && (bytes[j].is_ascii_alphanumeric() || bytes[j] == b'_') {
                j += 1;
            }
            stripped.push(' ');
            i = j;
            continue;
        }

        if let Some(ch) = text[i..].chars().next() {
            stripped.push(ch);
            i += ch.len_utf8();
        } else {
            break;
        }
    }

    let trimmed = stripped.trim();
    if trimmed.is_empty() {
        return 0;
    }

    let mut rtl_count = 0usize;
    let mut ltr_count = 0usize;
    let mut first_strong_rtl: Option<bool> = None;

    for ch in trimmed.chars() {
        let cp = ch as u32;
        if is_rtl_codepoint(cp) {
            rtl_count += 1;
            if first_strong_rtl.is_none() {
                first_strong_rtl = Some(true);
            }
        } else if is_ltr_codepoint(cp) {
            ltr_count += 1;
            if first_strong_rtl.is_none() {
                first_strong_rtl = Some(false);
            }
        }
    }

    if rtl_count == 0 && ltr_count == 0 {
        return 0;
    }
    if rtl_count == 0 {
        return 1;
    }
    if ltr_count == 0 {
        return 2;
    }

    let rtl_ratio = (rtl_count as f64) / ((rtl_count + ltr_count) as f64);
    if first_strong_rtl.unwrap_or(false) {
        if rtl_ratio >= 0.15 { 2 } else { 1 }
    } else if rtl_ratio >= 0.25 {
        2
    } else {
        1
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_is_rtl_cases() {
        assert!(!is_rtl(""));
        assert!(!is_rtl("Hello world"));
        assert!(is_rtl("سلام دنیا"));
        assert!(is_rtl("123. سلام"));
        assert!(is_rtl("🚀 سلام"));
        assert!(!is_rtl("123456"));
    }

    #[test]
    fn test_detect_text_direction_cases() {
        assert_eq!(detect_text_direction(""), 0);
        assert_eq!(detect_text_direction("https://t.me/guidegram @user"), 0);
        assert_eq!(detect_text_direction("Hello Guidegram"), 1);
        assert_eq!(detect_text_direction("سلام بر تو"), 2);
        assert_eq!(detect_text_direction("Hello world سلام به همه دوستان عزیز"), 2);
        assert_eq!(detect_text_direction("Hello world this is mostly English with یک"), 1);
    }
}
