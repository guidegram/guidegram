/// Mirrors `electron/mcp/utils/persianNormalizer.ts` `normalizePersian(input)`.
pub fn normalize_persian(input: &str) -> String {
    if input.is_empty() {
        return String::new();
    }

    let mut mapped = String::with_capacity(input.len());
    for ch in input.chars() {
        let out = match ch {
            // Yeh variants -> Persian Yeh ی
            '\u{064A}' | '\u{0649}' | '\u{0626}' | '\u{06D2}' => '\u{06CC}',
            // Kaf variants -> Persian Kaf ک
            '\u{0643}' | '\u{06AA}' => '\u{06A9}',
            // Teh Marbuta / Heh variants -> Heh ه
            '\u{0629}' | '\u{06C0}' | '\u{06C1}' => '\u{0647}',
            // Alef variants -> Alef ا
            '\u{0622}' | '\u{0623}' | '\u{0625}' | '\u{0671}' => '\u{0627}',
            // Waw with Hamza -> Waw و
            '\u{0624}' => '\u{0648}',
            // Persian & Arabic digits -> ASCII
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
            // Strip diacritics / harakat
            '\u{064B}'..='\u{065F}' | '\u{0670}' => continue,
            // Zero-width & directional marks -> space
            '\u{200B}'..='\u{200F}' | '\u{202A}'..='\u{202E}' | '\u{FEFF}' => ' ',
            other => other,
        };
        mapped.push(out);
    }

    // Collapse whitespace, trim, and lowercase
    let mut collapsed = String::with_capacity(mapped.len());
    let mut prev_ws = true;
    for ch in mapped.chars() {
        if ch.is_whitespace() {
            if !prev_ws {
                collapsed.push(' ');
                prev_ws = true;
            }
        } else {
            for lc in ch.to_lowercase() {
                collapsed.push(lc);
            }
            prev_ws = false;
        }
    }

    if collapsed.ends_with(' ') {
        collapsed.pop();
    }
    collapsed
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_normalize_persian() {
        assert_eq!(normalize_persian("  كِتابِ   مَدرِسَة  ۱۲۳ "), "کتاب مدرسه 123");
        assert_eq!(normalize_persian("می‌خواهم\u{200C}بروم"), "می خواهم بروم");
        assert_eq!(normalize_persian("آقای دكتر يوسفي"), "اقای دکتر یوسفی");
    }
}
