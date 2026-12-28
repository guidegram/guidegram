use flate2::read::GzDecoder;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::fs;
use std::io::Read;
use std::path::Path;

const MAX_LOTTIE_DECOMPRESS_BYTES: usize = 10 * 1024 * 1024;

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum StickerKind {
    Lottie,
    Video,
    Image,
}

#[derive(Debug, Clone)]
pub enum DetectedStickerMedia {
    Lottie {
        ext: &'static str,
        data: Value,
        json_str: String,
    },
    Video {
        ext: &'static str,
    },
    Image {
        ext: &'static str,
    },
}

impl DetectedStickerMedia {
    pub fn kind(&self) -> StickerKind {
        match self {
            Self::Lottie { .. } => StickerKind::Lottie,
            Self::Video { .. } => StickerKind::Video,
            Self::Image { .. } => StickerKind::Image,
        }
    }

    pub fn ext(&self) -> &'static str {
        match self {
            Self::Lottie { ext, .. } => ext,
            Self::Video { ext } => ext,
            Self::Image { ext } => ext,
        }
    }
}

#[derive(Debug, Clone)]
pub enum StickerValidationResult {
    Valid {
        format: StickerKind,
        data: Option<Value>,
    },
    Invalid,
}

impl StickerValidationResult {
    pub fn is_valid(&self) -> bool {
        matches!(self, Self::Valid { .. })
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProcessedSticker {
    pub format: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub data: Option<Value>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub url: Option<String>,
}

pub fn is_valid_lottie_json(data: &Value) -> bool {
    data.as_object()
        .and_then(|obj| obj.get("layers"))
        .and_then(|layers| layers.as_array())
        .is_some_and(|arr| !arr.is_empty())
}

pub fn detect_sticker_media_from_buffer(buffer: &[u8]) -> Option<DetectedStickerMedia> {
    if buffer.len() < 3 {
        return None;
    }

    // Gzipped Lottie (.tgs): magic 0x1f 0x8b
    if buffer[0] == 0x1f && buffer[1] == 0x8b {
        let decoder = GzDecoder::new(buffer);
        let mut limited = decoder.take((MAX_LOTTIE_DECOMPRESS_BYTES + 1) as u64);
        let mut unzipped = Vec::new();
        if limited.read_to_end(&mut unzipped).is_err() {
            return None;
        }
        if unzipped.len() > MAX_LOTTIE_DECOMPRESS_BYTES {
            return None;
        }
        let json_str = String::from_utf8(unzipped).ok()?;
        let data: Value = serde_json::from_str(&json_str).ok()?;
        if !is_valid_lottie_json(&data) {
            return None;
        }
        return Some(DetectedStickerMedia::Lottie {
            ext: ".json",
            data,
            json_str,
        });
    }

    if buffer.len() < 12 {
        return None;
    }

    // WebM: 0x1A 0x45 0xDF 0xA3
    if buffer[0] == 0x1a && buffer[1] == 0x45 && buffer[2] == 0xdf && buffer[3] == 0xa3 {
        return Some(DetectedStickerMedia::Video { ext: ".webm" });
    }

    // MP4: 'ftyp' at offset 4..8
    if &buffer[4..8] == b"ftyp" {
        return Some(DetectedStickerMedia::Video { ext: ".mp4" });
    }

    // GIF: 'GIF87a' or 'GIF89a'
    if &buffer[0..6] == b"GIF87a" || &buffer[0..6] == b"GIF89a" {
        return Some(DetectedStickerMedia::Image { ext: ".gif" });
    }

    // WebP: 'RIFF' at 0..4 and 'WEBP' at 8..12
    if &buffer[0..4] == b"RIFF" && &buffer[8..12] == b"WEBP" {
        return Some(DetectedStickerMedia::Image { ext: ".webp" });
    }

    // PNG: 0x89 0x50 0x4E 0x47
    if buffer[0] == 0x89 && buffer[1] == 0x50 && buffer[2] == 0x4e && buffer[3] == 0x47 {
        return Some(DetectedStickerMedia::Image { ext: ".png" });
    }

    // JPEG: 0xFF 0xD8 0xFF
    if buffer[0] == 0xff && buffer[1] == 0xd8 && buffer[2] == 0xff {
        return Some(DetectedStickerMedia::Image { ext: ".jpg" });
    }

    None
}

pub fn validate_cached_sticker_file(
    file_path: &Path,
    expected_ext: &str,
) -> StickerValidationResult {
    let Ok(meta) = fs::metadata(file_path) else {
        return StickerValidationResult::Invalid;
    };
    if !meta.is_file() || meta.len() == 0 {
        let _ = fs::remove_file(file_path);
        return StickerValidationResult::Invalid;
    }

    if expected_ext.eq_ignore_ascii_case(".json") {
        let Ok(raw) = fs::read_to_string(file_path) else {
            let _ = fs::remove_file(file_path);
            return StickerValidationResult::Invalid;
        };
        let Ok(parsed) = serde_json::from_str::<Value>(&raw) else {
            let _ = fs::remove_file(file_path);
            return StickerValidationResult::Invalid;
        };
        if !is_valid_lottie_json(&parsed) {
            let _ = fs::remove_file(file_path);
            return StickerValidationResult::Invalid;
        }
        return StickerValidationResult::Valid {
            format: StickerKind::Lottie,
            data: Some(parsed),
        };
    }

    if expected_ext.eq_ignore_ascii_case(".tgs") {
        let Ok(buf) = fs::read(file_path) else {
            let _ = fs::remove_file(file_path);
            return StickerValidationResult::Invalid;
        };
        return match detect_sticker_media_from_buffer(&buf) {
            Some(DetectedStickerMedia::Lottie { data, .. }) => StickerValidationResult::Valid {
                format: StickerKind::Lottie,
                data: Some(data),
            },
            _ => {
                let _ = fs::remove_file(file_path);
                StickerValidationResult::Invalid
            }
        };
    }

    if meta.len() < 12 {
        let _ = fs::remove_file(file_path);
        return StickerValidationResult::Invalid;
    }

    let mut header = [0u8; 16];
    let read_res = fs::File::open(file_path).and_then(|mut f| f.read(&mut header));
    let Ok(bytes_read) = read_res else {
        let _ = fs::remove_file(file_path);
        return StickerValidationResult::Invalid;
    };
    if bytes_read < 12 {
        let _ = fs::remove_file(file_path);
        return StickerValidationResult::Invalid;
    }

    match detect_sticker_media_from_buffer(&header[..bytes_read]) {
        Some(detected) if detected.ext().eq_ignore_ascii_case(expected_ext) => {
            StickerValidationResult::Valid {
                format: detected.kind(),
                data: None,
            }
        }
        _ => {
            let _ = fs::remove_file(file_path);
            StickerValidationResult::Invalid
        }
    }
}

pub fn process_downloaded_sticker(
    media_dir: &Path,
    sticker_id: &str,
    raw_file: &Path,
) -> Option<ProcessedSticker> {
    let Ok(meta) = fs::metadata(raw_file) else {
        return None;
    };
    if !meta.is_file() || meta.len() == 0 {
        let _ = fs::remove_file(raw_file);
        return None;
    }

    let Ok(buf) = fs::read(raw_file) else {
        let _ = fs::remove_file(raw_file);
        return None;
    };

    let Some(detected) = detect_sticker_media_from_buffer(&buf) else {
        let _ = fs::remove_file(raw_file);
        return None;
    };

    match detected {
        DetectedStickerMedia::Lottie { data, json_str, .. } => {
            let lottie_cache = media_dir.join(format!("sticker_{sticker_id}.json"));
            let tmp_json = media_dir.join(format!(
                "sticker_{sticker_id}.json.{}.{}.tmp",
                std::process::id(),
                chrono::Utc::now().timestamp_millis()
            ));
            if fs::write(&tmp_json, json_str.as_bytes()).is_err() {
                let _ = fs::remove_file(&tmp_json);
                return None;
            }
            if fs::rename(&tmp_json, &lottie_cache)
                .or_else(|_| {
                    let _ = fs::remove_file(&lottie_cache);
                    fs::rename(&tmp_json, &lottie_cache)
                })
                .is_err()
            {
                let _ = fs::remove_file(&tmp_json);
                return None;
            }
            if raw_file != lottie_cache {
                let _ = fs::remove_file(raw_file);
            }
            Some(ProcessedSticker {
                format: "lottie".to_string(),
                data: Some(data),
                url: None,
            })
        }
        DetectedStickerMedia::Video { ext } | DetectedStickerMedia::Image { ext } => {
            let format_str = if matches!(detected, DetectedStickerMedia::Video { .. }) {
                "video"
            } else {
                "image"
            };
            let target_cache = media_dir.join(format!("sticker_{sticker_id}{ext}"));
            let already_valid = target_cache.exists()
                && validate_cached_sticker_file(&target_cache, ext).is_valid();

            if !already_valid {
                let tmp_target = media_dir.join(format!(
                    "sticker_{sticker_id}{ext}.{}.{}.tmp",
                    std::process::id(),
                    chrono::Utc::now().timestamp_millis()
                ));
                if fs::copy(raw_file, &tmp_target).is_err() {
                    let _ = fs::remove_file(&tmp_target);
                    return None;
                }
                if fs::rename(&tmp_target, &target_cache)
                    .or_else(|_| {
                        let _ = fs::remove_file(&target_cache);
                        fs::rename(&tmp_target, &target_cache)
                    })
                    .is_err()
                {
                    let _ = fs::remove_file(&tmp_target);
                    return None;
                }
            }

            if raw_file != target_cache {
                let _ = fs::remove_file(raw_file);
            }

            let slash_path = target_cache.to_string_lossy().replace('\\', "/");
            Some(ProcessedSticker {
                format: format_str.to_string(),
                data: None,
                url: Some(format!("guidegram-media://{slash_path}")),
            })
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use flate2::write::GzEncoder;
    use flate2::Compression;
    use std::io::Write;

    fn gzip_bytes(input: &[u8]) -> Vec<u8> {
        let mut enc = GzEncoder::new(Vec::new(), Compression::default());
        enc.write_all(input).unwrap();
        enc.finish().unwrap()
    }

    #[test]
    fn test_sticker_magic_byte_validation_and_unlink() {
        assert!(is_valid_lottie_json(&serde_json::json!({ "layers": [{ "ty": 0 }] })));
        assert!(!is_valid_lottie_json(&serde_json::json!({ "layers": [] })));
        assert!(!is_valid_lottie_json(&serde_json::json!(null)));

        let valid_tgs = gzip_bytes(br#"{"v":"5.7.0","layers":[{"ty":0,"nm":"test"}]}"#);
        let mut valid_webp = b"RIFF\x20\x00\x00\x00WEBP".to_vec();
        valid_webp.extend_from_slice(&[0x11; 16]);
        let mut valid_mp4 = b"\x00\x00\x00\x18ftypmp42".to_vec();
        valid_mp4.extend_from_slice(&[0x22; 16]);
        let mut valid_webm = vec![0x1a, 0x45, 0xdf, 0xa3];
        valid_webm.extend_from_slice(&[0x33; 16]);
        let mut valid_png = vec![0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
        valid_png.extend_from_slice(&[0x44; 16]);
        let mut valid_jpg = vec![0xff, 0xd8, 0xff, 0xe0];
        valid_jpg.extend_from_slice(&[0x55; 16]);
        let mut valid_gif = b"GIF89a".to_vec();
        valid_gif.extend_from_slice(&[0x66; 16]);

        assert_eq!(detect_sticker_media_from_buffer(&valid_tgs).unwrap().ext(), ".json");
        assert_eq!(detect_sticker_media_from_buffer(&valid_webp).unwrap().ext(), ".webp");
        assert_eq!(detect_sticker_media_from_buffer(&valid_mp4).unwrap().ext(), ".mp4");
        assert_eq!(detect_sticker_media_from_buffer(&valid_webm).unwrap().ext(), ".webm");
        assert_eq!(detect_sticker_media_from_buffer(&valid_png).unwrap().ext(), ".png");
        assert_eq!(detect_sticker_media_from_buffer(&valid_jpg).unwrap().ext(), ".jpg");
        assert_eq!(detect_sticker_media_from_buffer(&valid_gif).unwrap().ext(), ".gif");

        // Poisoned buffers rejected
        assert!(detect_sticker_media_from_buffer(b"").is_none());
        assert!(detect_sticker_media_from_buffer(b"<html>502 Bad Gateway</html>").is_none());
        assert!(detect_sticker_media_from_buffer(&gzip_bytes(br#"{"layers":[]}"#)).is_none());

        let tmp = std::env::temp_dir().join(format!("guidegram_m30_test_{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        fs::create_dir_all(&tmp).unwrap();

        // Poisoned .webp must be unlinked
        let poisoned_webp = tmp.join("poison.webp");
        fs::write(&poisoned_webp, b"<html>corrupt</html>").unwrap();
        assert!(!validate_cached_sticker_file(&poisoned_webp, ".webp").is_valid());
        assert!(!poisoned_webp.exists());

        // Mismatched .tgs disguised as .webp must be unlinked
        let disguised = tmp.join("disguised.webp");
        fs::write(&disguised, &valid_tgs).unwrap();
        assert!(!validate_cached_sticker_file(&disguised, ".webp").is_valid());
        assert!(!disguised.exists());

        // Invalid Lottie .json must be unlinked
        let bad_json = tmp.join("bad.json");
        fs::write(&bad_json, br#"{"layers":[]}"#).unwrap();
        assert!(!validate_cached_sticker_file(&bad_json, ".json").is_valid());
        assert!(!bad_json.exists());

        // Valid .tgs passes
        let good_tgs = tmp.join("good.tgs");
        fs::write(&good_tgs, &valid_tgs).unwrap();
        assert!(validate_cached_sticker_file(&good_tgs, ".tgs").is_valid());
        assert!(good_tgs.exists());

        // Corrupt .bin never poisons .webp
        let corrupt_bin = tmp.join("sticker_9001.bin");
        fs::write(&corrupt_bin, [0x1f, 0x8b, 0x08, 0xde, 0xad, 0xbe, 0xef]).unwrap();
        assert!(process_downloaded_sticker(&tmp, "9001", &corrupt_bin).is_none());
        assert!(!corrupt_bin.exists());
        assert!(!tmp.join("sticker_9001.webp").exists());

        // Valid .tgs .bin writes .json and cleans .bin
        let tgs_bin = tmp.join("sticker_9002.bin");
        fs::write(&tgs_bin, &valid_tgs).unwrap();
        let processed = process_downloaded_sticker(&tmp, "9002", &tgs_bin).unwrap();
        assert_eq!(processed.format, "lottie");
        assert!(tmp.join("sticker_9002.json").exists());
        assert!(!tgs_bin.exists());

        let _ = fs::remove_dir_all(&tmp);
    }
}
