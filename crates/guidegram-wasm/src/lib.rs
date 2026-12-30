mod bidi;
mod highlight;
mod layout;
mod math;
mod persian;
mod tokenizer;
mod waveform;

use std::alloc::{alloc, dealloc, Layout};
use std::cell::RefCell;
use std::slice;
use std::sync::atomic::{AtomicU32, Ordering};

const ALIGN: usize = 8;
static LAST_LEN: AtomicU32 = AtomicU32::new(0);

thread_local! {
    static OUT_U8: RefCell<Vec<u8>> = const { RefCell::new(Vec::new()) };
    static OUT_F32: RefCell<Vec<f32>> = const { RefCell::new(Vec::new()) };
    static OUT_U32: RefCell<Vec<u32>> = const { RefCell::new(Vec::new()) };
}

#[no_mangle]
pub extern "C" fn gg_alloc(len: u32) -> *mut u8 {
    let size = (len as usize).max(1);
    match Layout::from_size_align(size, ALIGN) {
        Ok(layout) => unsafe { alloc(layout) },
        Err(_) => std::ptr::null_mut(),
    }
}

/// # Safety
/// `ptr` must have been allocated by `gg_alloc(len)` and not yet deallocated.
#[no_mangle]
pub unsafe extern "C" fn gg_dealloc(ptr: *mut u8, len: u32) {
    if ptr.is_null() {
        return;
    }
    let size = (len as usize).max(1);
    if let Ok(layout) = Layout::from_size_align(size, ALIGN) {
        unsafe { dealloc(ptr, layout) };
    }
}

#[no_mangle]
pub extern "C" fn gg_last_len() -> u32 {
    LAST_LEN.load(Ordering::Relaxed)
}

#[inline]
unsafe fn read_utf8<'a>(ptr: *const u8, len: u32) -> &'a str {
    if ptr.is_null() || len == 0 {
        return "";
    }
    let bytes = unsafe { slice::from_raw_parts(ptr, len as usize) };
    std::str::from_utf8(bytes).unwrap_or("")
}

/// # Safety
/// `ptr` must point to `len` readable UTF-8 bytes in WASM linear memory.
#[no_mangle]
pub unsafe extern "C" fn gg_is_rtl(ptr: *const u8, len: u32) -> u32 {
    let s = unsafe { read_utf8(ptr, len) };
    if bidi::is_rtl(s) { 1 } else { 0 }
}

/// # Safety
/// `ptr` must point to `len` readable UTF-8 bytes in WASM linear memory.
#[no_mangle]
pub unsafe extern "C" fn gg_detect_text_direction(ptr: *const u8, len: u32) -> u32 {
    let s = unsafe { read_utf8(ptr, len) };
    bidi::detect_text_direction(s)
}

/// # Safety
/// `ptr` must point to `len` readable UTF-8 bytes in WASM linear memory.
#[no_mangle]
pub unsafe extern "C" fn gg_normalize_persian(ptr: *const u8, len: u32) -> *const u8 {
    let s = unsafe { read_utf8(ptr, len) };
    let normalized = persian::normalize_persian(s);
    OUT_U8.with(|cell| {
        let mut buf = cell.borrow_mut();
        buf.clear();
        buf.extend_from_slice(normalized.as_bytes());
        LAST_LEN.store(buf.len() as u32, Ordering::Relaxed);
        buf.as_ptr()
    })
}

/// # Safety
/// `in_ptr` must be 4-byte aligned and point to `item_count * 3` readable `f32` values.
#[no_mangle]
pub unsafe extern "C" fn gg_grouped_media_layout_packed(
    in_ptr: *const f32,
    item_count: u32,
    container_width: f32,
    max_height: f32,
    spacing: f32,
    corner_radius: f32,
) -> *const f32 {
    let input = if in_ptr.is_null() || item_count == 0 {
        &[][..]
    } else {
        unsafe { slice::from_raw_parts(in_ptr, (item_count as usize) * 3) }
    };

    OUT_F32.with(|cell| {
        let mut out = cell.borrow_mut();
        layout::compute_grouped_media_layout_packed(
            input,
            container_width,
            max_height,
            spacing,
            corner_radius,
            &mut out,
        );
        LAST_LEN.store(out.len() as u32, Ordering::Relaxed);
        out.as_ptr()
    })
}

/// # Safety
/// `in_ptr` must be 4-byte aligned and point to `len` readable `f32` values.
#[no_mangle]
pub unsafe extern "C" fn gg_resample_waveform_packed(
    in_ptr: *const f32,
    len: u32,
    target_bars: u32,
) -> *const f32 {
    let input = if in_ptr.is_null() || len == 0 {
        &[][..]
    } else {
        unsafe { slice::from_raw_parts(in_ptr, len as usize) }
    };

    OUT_F32.with(|cell| {
        let mut out = cell.borrow_mut();
        waveform::resample_waveform_packed(input, target_bars as usize, &mut out);
        LAST_LEN.store(out.len() as u32, Ordering::Relaxed);
        out.as_ptr()
    })
}

/// # Safety
/// `ptr` must point to `len` readable UTF-8 bytes in WASM linear memory.
#[no_mangle]
pub unsafe extern "C" fn gg_scan_inline_tokens_packed(ptr: *const u8, len: u32) -> *const u32 {
    let s = unsafe { read_utf8(ptr, len) };
    OUT_U32.with(|cell| {
        let mut out = cell.borrow_mut();
        tokenizer::scan_inline_tokens_packed(s, &mut out);
        LAST_LEN.store(out.len() as u32, Ordering::Relaxed);
        out.as_ptr()
    })
}

/// # Safety
/// `ptr` must point to `len` readable UTF-8 bytes in WASM linear memory.
#[no_mangle]
pub unsafe extern "C" fn gg_scan_markdown_entities_packed(ptr: *const u8, len: u32) -> *const u32 {
    let s = unsafe { read_utf8(ptr, len) };
    OUT_U32.with(|cell| {
        let mut out = cell.borrow_mut();
        tokenizer::scan_markdown_entities_packed(s, &mut out);
        LAST_LEN.store(out.len() as u32, Ordering::Relaxed);
        out.as_ptr()
    })
}

/// # Safety
/// `code_ptr` and `lang_ptr` must point to `code_len` and `lang_len` readable UTF-8 bytes.
#[no_mangle]
pub unsafe extern "C" fn gg_highlight_code_packed(
    code_ptr: *const u8,
    code_len: u32,
    lang_ptr: *const u8,
    lang_len: u32,
) -> *const u32 {
    let code = unsafe { read_utf8(code_ptr, code_len) };
    let lang = unsafe { read_utf8(lang_ptr, lang_len) };
    OUT_U32.with(|cell| {
        let mut out = cell.borrow_mut();
        highlight::highlight_code_packed(code, lang, &mut out);
        LAST_LEN.store(out.len() as u32, Ordering::Relaxed);
        out.as_ptr()
    })
}

/// # Safety
/// `ptr` must point to `len` readable UTF-8 bytes in WASM linear memory.
#[no_mangle]
pub unsafe extern "C" fn gg_render_math_html(
    ptr: *const u8,
    len: u32,
    display_mode: u32,
) -> *const u8 {
    let tex = unsafe { read_utf8(ptr, len) };
    let html = math::render_math_html(tex, display_mode != 0);
    OUT_U8.with(|cell| {
        let mut buf = cell.borrow_mut();
        buf.clear();
        buf.extend_from_slice(html.as_bytes());
        LAST_LEN.store(buf.len() as u32, Ordering::Relaxed);
        buf.as_ptr()
    })
}

pub fn detect_text_lang(text: &str) -> &'static str {
    let trimmed = text.trim();
    if trimmed.is_empty() {
        return "und";
    }

    let mut arabic_script = 0usize;
    let mut persian_specific = 0usize;
    let mut arabic_specific = 0usize;
    let mut latin = 0usize;
    let mut cyrillic = 0usize;
    let mut cjk = 0usize;
    let mut hiragana_katakana = 0usize;
    let mut hangul = 0usize;
    let mut hebrew = 0usize;
    let mut devanagari = 0usize;
    let mut greek = 0usize;
    let mut turkish_specific = 0usize;
    let mut german_specific = 0usize;
    let mut french_specific = 0usize;
    let mut spanish_specific = 0usize;

    for ch in trimmed.chars() {
        let cp = ch as u32;
        match cp {
            0x0600..=0x06FF | 0x0750..=0x077F | 0x08A0..=0x08FF | 0xFB50..=0xFDFF | 0xFE70..=0xFEFF => {
                arabic_script += 1;
                if matches!(ch, 'پ' | 'چ' | 'ژ' | 'گ' | 'ی' | 'ک' | '۰'..='۹') {
                    persian_specific += 1;
                } else if matches!(ch, 'ة' | 'ي' | 'ك' | 'ى' | 'أ' | 'إ' | 'ؤ' | 'ئ' | '٠'..='٩') {
                    arabic_specific += 1;
                }
            }
            0x0400..=0x04FF => cyrillic += 1,
            0x0590..=0x05FF => hebrew += 1,
            0x0900..=0x097F => devanagari += 1,
            0x0370..=0x03FF => greek += 1,
            0x3040..=0x30FF => hiragana_katakana += 1,
            0xAC00..=0xD7AF => hangul += 1,
            0x4E00..=0x9FFF => cjk += 1,
            0x0041..=0x005A | 0x0061..=0x007A | 0x00C0..=0x024F => {
                latin += 1;
                if matches!(ch, 'ğ' | 'Ğ' | 'ş' | 'Ş' | 'ı' | 'İ') {
                    turkish_specific += 1;
                } else if matches!(ch, 'ß' | 'ä' | 'Ä' | 'ö' | 'Ö' | 'ü' | 'Ü') {
                    german_specific += 1;
                } else if matches!(ch, 'é' | 'è' | 'ê' | 'ë' | 'ç' | 'à' | 'ù' | 'ô' | 'î' | 'œ') {
                    french_specific += 1;
                } else if matches!(ch, 'ñ' | 'Ñ' | 'á' | 'í' | 'ó' | 'ú' | '¿' | '¡') {
                    spanish_specific += 1;
                }
            }
            _ => {}
        }
    }

    let max_script = arabic_script
        .max(latin)
        .max(cyrillic)
        .max(cjk + hiragana_katakana)
        .max(hangul)
        .max(hebrew)
        .max(devanagari)
        .max(greek);

    if max_script == 0 {
        return "und";
    }
    if hiragana_katakana > 0 && hiragana_katakana + cjk >= max_script {
        return "ja";
    }
    if hangul == max_script {
        return "ko";
    }
    if cjk == max_script {
        return "zh";
    }
    if cyrillic == max_script {
        return "ru";
    }
    if hebrew == max_script {
        return "he";
    }
    if devanagari == max_script {
        return "hi";
    }
    if greek == max_script {
        return "el";
    }
    if arabic_script == max_script {
        if persian_specific > arabic_specific {
            return "fa";
        }
        if arabic_specific > persian_specific {
            return "ar";
        }
        let lower = trimmed.to_lowercase();
        if lower.contains("است") || lower.contains("این") || lower.contains("های") || lower.contains("می‌") || lower.contains("می ") || lower.contains("برای") || lower.contains("سلام") {
            return "fa";
        }
        return "ar";
    }

    // Latin language trigram/stopwords tie-breaker
    if turkish_specific > 0 {
        return "tr";
    }
    if german_specific > french_specific && german_specific > spanish_specific {
        return "de";
    }
    if french_specific > spanish_specific {
        return "fr";
    }
    if spanish_specific > 0 {
        return "es";
    }
    "en"
}

/// # Safety
/// `ptr` must point to `len` readable UTF-8 bytes in WASM linear memory.
#[no_mangle]
pub unsafe extern "C" fn gg_detect_text_lang(ptr: *const u8, len: u32) -> *const u8 {
    let s = unsafe { read_utf8(ptr, len) };
    let code = detect_text_lang(s);
    OUT_U8.with(|cell| {
        let mut buf = cell.borrow_mut();
        buf.clear();
        buf.extend_from_slice(code.as_bytes());
        LAST_LEN.store(buf.len() as u32, Ordering::Relaxed);
        buf.as_ptr()
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_detect_text_lang_scripts() {
        assert_eq!(detect_text_lang("سلام دنیا خوبی"), "fa");
        assert_eq!(detect_text_lang("مرحبا كيف حالك اليوم"), "ar");
        assert_eq!(detect_text_lang("Hello world from Guidegram"), "en");
        assert_eq!(detect_text_lang("Привет мир"), "ru");
        assert_eq!(detect_text_lang("こんにちは世界"), "ja");
        assert_eq!(detect_text_lang(""), "und");
    }
}
