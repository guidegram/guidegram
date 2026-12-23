mod bidi;
mod layout;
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
