use crate::media::protocol::resolve_media_url_to_path;
use arboard::{Clipboard, ImageData};
use base64::engine::general_purpose::STANDARD as BASE64;
use base64::Engine as _;
use image::ImageFormat;
use std::borrow::Cow;
use std::io::Cursor;
use std::path::Path;
use std::time::Duration;

pub struct ClipboardService;

impl ClipboardService {
    pub fn is_sensitive_secret(text: &str) -> bool {
        let trimmed = text.trim();
        if trimmed.is_empty() {
            return false;
        }
        // Check for bot token pattern (8-12 digits : 30-45 token chars)
        if let Some((left, right)) = trimmed.split_once(':') {
            if (8..=12).contains(&left.len())
                && left.chars().all(|c| c.is_ascii_digit())
                && (30..=45).contains(&right.len())
                && right
                    .chars()
                    .all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '-')
            {
                return true;
            }
        }
        // Check for 64..512 char hex secret
        if (64..=512).contains(&trimmed.len()) && trimmed.chars().all(|c| c.is_ascii_hexdigit()) {
            return true;
        }
        false
    }

    pub fn write_text(
        text: &str,
        is_sensitive: Option<bool>,
        ttl_ms: Option<u64>,
    ) -> Result<bool, String> {
        let mut cb = Clipboard::new().map_err(|e| format!("Clipboard init failed: {e}"))?;
        cb.set_text(text.to_string())
            .map_err(|e| format!("Clipboard write_text failed: {e}"))?;

        let sensitive = is_sensitive.unwrap_or_else(|| Self::is_sensitive_secret(text));
        let wipe_ms = ttl_ms.unwrap_or(30_000);
        if sensitive && wipe_ms > 0 {
            let expected = text.to_string();
            if let Ok(handle) = tokio::runtime::Handle::try_current() {
                handle.spawn(async move {
                    tokio::time::sleep(Duration::from_millis(wipe_ms)).await;
                    if let Ok(mut cb) = Clipboard::new() {
                        if let Ok(current) = cb.get_text() {
                            if current == expected {
                                let _ = cb.clear();
                            }
                        }
                    }
                });
            }
        }

        Ok(true)
    }

    pub fn read_text() -> Result<String, String> {
        let mut cb = Clipboard::new().map_err(|e| format!("Clipboard init failed: {e}"))?;
        cb.get_text()
            .map_err(|e| format!("Clipboard read_text failed: {e}"))
    }

    pub fn write_image_from_path(raw_path: &str) -> Result<bool, String> {
        let resolved = if raw_path.starts_with("guidegram-media://")
            || raw_path.starts_with("http://guidegram-media.localhost")
            || raw_path.starts_with("https://guidegram-media.localhost")
        {
            resolve_media_url_to_path(raw_path)?
        } else {
            Path::new(raw_path).to_path_buf()
        };

        if !resolved.is_file() {
            return Err(format!("Image file not found: {}", resolved.display()));
        }

        let dyn_img = image::open(&resolved)
            .map_err(|e| format!("Failed decoding image {}: {e}", resolved.display()))?;
        Self::write_dynamic_image(dyn_img)
    }

    pub fn write_image_from_data_url(data_url: &str) -> Result<bool, String> {
        let b64 = if let Some((_, payload)) = data_url.split_once(";base64,") {
            payload
        } else {
            data_url
        };
        let bytes = BASE64
            .decode(b64.trim())
            .map_err(|e| format!("Invalid image base64: {e}"))?;
        let dyn_img = image::load_from_memory(&bytes)
            .map_err(|e| format!("Failed decoding image bytes: {e}"))?;
        Self::write_dynamic_image(dyn_img)
    }

    pub fn write_image_rgba(width: usize, height: usize, rgba_bytes: &[u8]) -> Result<bool, String> {
        let mut cb = Clipboard::new().map_err(|e| format!("Clipboard init failed: {e}"))?;
        let img = ImageData {
            width,
            height,
            bytes: Cow::Borrowed(rgba_bytes),
        };
        cb.set_image(img)
            .map_err(|e| format!("Clipboard set_image failed: {e}"))?;
        Ok(true)
    }

    fn write_dynamic_image(dyn_img: image::DynamicImage) -> Result<bool, String> {
        let rgba = dyn_img.to_rgba8();
        let (w, h) = rgba.dimensions();
        Self::write_image_rgba(w as usize, h as usize, rgba.as_raw())
    }

    pub fn read_image_png_data_url() -> Result<Option<String>, String> {
        let mut cb = Clipboard::new().map_err(|e| format!("Clipboard init failed: {e}"))?;
        let img = match cb.get_image() {
            Ok(i) => i,
            Err(_) => return Ok(None),
        };
        let Some(rgba_buf) =
            image::RgbaImage::from_raw(img.width as u32, img.height as u32, img.bytes.into_owned())
        else {
            return Ok(None);
        };
        let mut png_bytes = Cursor::new(Vec::new());
        image::DynamicImage::ImageRgba8(rgba_buf)
            .write_to(&mut png_bytes, ImageFormat::Png)
            .map_err(|e| format!("Failed encoding clipboard image to PNG: {e}"))?;
        Ok(Some(format!(
            "data:image/png;base64,{}",
            BASE64.encode(png_bytes.into_inner())
        )))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_clipboard_sensitive_detection() {
        assert!(ClipboardService::is_sensitive_secret(
            "123456789:AABBCCDDEEFFGGHHIIJJKKLLMMNNOOPPQQ"
        ));
        assert!(ClipboardService::is_sensitive_secret(&"a".repeat(64)));
        assert!(!ClipboardService::is_sensitive_secret("Hello Guidegram"));
    }
}
