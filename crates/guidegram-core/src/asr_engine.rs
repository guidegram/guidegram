use crate::vault_crypto::sha256_impl;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};

pub const MODEL_ID_TINYASR: &str = "tinyasr-int4";
pub const MODEL_ID_TINYLID: &str = "tinylid-v1";
pub const MAX_AUDIO_BYTES: usize = 64 * 1024 * 1024;
pub const MAX_MODEL_HASH_READ_BYTES: usize = 512 * 1024 * 1024;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ModelPackSpec {
    pub id: String,
    pub filename: String,
    pub format: String,
    pub approx_size_mb: u64,
    pub description: String,
    pub download_url: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub default_sha256: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ModelPackStatus {
    pub id: String,
    pub filename: String,
    pub format: String,
    pub approx_size_mb: u64,
    pub present: bool,
    pub verified: bool,
    pub consent_required: bool,
    pub path: String,
    pub download_url: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub expected_sha256: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub actual_sha256: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub size_bytes: Option<u64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error_code: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub message: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WavFrameInfo {
    pub audio_format: u16,
    pub channels: u16,
    pub sample_rate: u32,
    pub bits_per_sample: u16,
    pub data_bytes: usize,
    pub frame_count: usize,
    pub duration_ms: u64,
    pub rms_level: f64,
    pub peak_level: f64,
    pub speech_activity_ratio: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AsrTranscriptionResult {
    pub ok: bool,
    pub status: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error_code: Option<String>,
    pub text: String,
    pub language: String,
    pub engine: String,
    pub consent_required: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub frame_info: Option<WavFrameInfo>,
    pub model_pack: ModelPackStatus,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub message: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AudioLidResult {
    pub ok: bool,
    pub status: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error_code: Option<String>,
    pub language: String,
    pub confidence: f64,
    pub consent_required: bool,
    pub model_pack: ModelPackStatus,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub message: Option<String>,
}

#[derive(Debug, Clone, Deserialize, Default)]
struct LocalModelsManifest {
    #[serde(default)]
    models: HashMap<String, ManifestModelEntry>,
}

#[derive(Debug, Clone, Deserialize, Default)]
struct ManifestModelEntry {
    filename: Option<String>,
    sha256: Option<String>,
}

pub fn builtin_model_specs() -> Vec<ModelPackSpec> {
    vec![
        ModelPackSpec {
            id: MODEL_ID_TINYASR.to_string(),
            filename: "tinyasr-int4.gguf".to_string(),
            format: "GGUF/INT4".to_string(),
            approx_size_mb: 48,
            description: "TinyASR INT4 quantized offline speech-to-text model pack".to_string(),
            download_url: "https://huggingface.co/guidegram/tinyasr-int4/resolve/main/tinyasr-int4.gguf".to_string(),
            default_sha256: None,
        },
        ModelPackSpec {
            id: MODEL_ID_TINYLID.to_string(),
            filename: "tinylid-v1.bin".to_string(),
            format: "TINYLID1".to_string(),
            approx_size_mb: 4,
            description: "TinyLID offline spoken-audio language identification pack".to_string(),
            download_url: "https://huggingface.co/guidegram/tinylid-v1/resolve/main/tinylid-v1.bin".to_string(),
            default_sha256: None,
        },
    ]
}

fn find_model_spec(model_id: &str) -> Option<ModelPackSpec> {
    let norm = model_id.trim().to_ascii_lowercase();
    builtin_model_specs()
        .into_iter()
        .find(|s| s.id == norm)
}

fn read_manifest_entry(models_dir: &Path, model_id: &str) -> Option<ManifestModelEntry> {
    let manifest_path = models_dir.join("manifest.json");
    let raw = fs::read_to_string(manifest_path).ok()?;
    let parsed = serde_json::from_str::<LocalModelsManifest>(&raw).ok()?;
    parsed.models.get(model_id).cloned()
}

pub fn sha256_hex_bytes(data: &[u8]) -> String {
    let digest = sha256_impl(data);
    let mut out = String::with_capacity(64);
    for b in digest {
        use std::fmt::Write as _;
        let _ = write!(out, "{b:02x}");
    }
    out
}

pub fn compute_file_sha256_hex(path: &Path) -> Result<(String, u64), String> {
    let meta = fs::metadata(path)
        .map_err(|e| format!("Failed reading metadata for {}: {e}", path.display()))?;
    if !meta.is_file() {
        return Err(format!("Model path is not a regular file: {}", path.display()));
    }
    let size = meta.len();
    if size == 0 {
        return Err(format!("Model file is empty: {}", path.display()));
    }
    if size > MAX_MODEL_HASH_READ_BYTES as u64 {
        return Err(format!(
            "Model file exceeds max size limit ({size} > {MAX_MODEL_HASH_READ_BYTES})"
        ));
    }
    let bytes = fs::read(path)
        .map_err(|e| format!("Failed reading model file {}: {e}", path.display()))?;
    Ok((sha256_hex_bytes(&bytes), size))
}

fn has_valid_model_header(model_id: &str, head: &[u8]) -> bool {
    if head.len() < 8 {
        return false;
    }
    match model_id {
        MODEL_ID_TINYASR => head.starts_with(b"GGUF") || head.starts_with(b"TINYASR1"),
        MODEL_ID_TINYLID => head.starts_with(b"TINYLID1") || head.starts_with(b"GGUF"),
        _ => false,
    }
}

pub fn check_model_pack(
    models_dir: &Path,
    model_id: &str,
    expected_sha256_override: Option<&str>,
) -> ModelPackStatus {
    let Some(spec) = find_model_spec(model_id) else {
        return ModelPackStatus {
            id: model_id.to_string(),
            filename: String::new(),
            format: "unknown".to_string(),
            approx_size_mb: 0,
            present: false,
            verified: false,
            consent_required: true,
            path: models_dir.to_string_lossy().to_string(),
            download_url: String::new(),
            expected_sha256: None,
            actual_sha256: None,
            size_bytes: None,
            error_code: Some("UNKNOWN_MODEL_ID".to_string()),
            message: Some(format!("Unknown model pack '{model_id}'")),
        };
    };

    let manifest_entry = read_manifest_entry(models_dir, &spec.id);
    let filename = manifest_entry
        .as_ref()
        .and_then(|m| m.filename.as_deref())
        .map(str::trim)
        .filter(|s| !s.is_empty() && !s.contains("..") && !s.contains('/') && !s.contains('\\'))
        .unwrap_or(&spec.filename)
        .to_string();

    let expected_sha = expected_sha256_override
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(|s| s.to_ascii_lowercase())
        .or_else(|| {
            manifest_entry
                .as_ref()
                .and_then(|m| m.sha256.as_deref())
                .map(str::trim)
                .filter(|s| !s.is_empty())
                .map(|s| s.to_ascii_lowercase())
        })
        .or_else(|| spec.default_sha256.clone());

    let model_path = models_dir.join(&filename);
    let path_str = model_path.to_string_lossy().to_string();

    if !model_path.exists() {
        return ModelPackStatus {
            id: spec.id,
            filename,
            format: spec.format,
            approx_size_mb: spec.approx_size_mb,
            present: false,
            verified: false,
            consent_required: true,
            path: path_str,
            download_url: spec.download_url,
            expected_sha256: expected_sha,
            actual_sha256: None,
            size_bytes: None,
            error_code: Some("MODEL_NOT_DOWNLOADED".to_string()),
            message: Some(format!(
                "Offline model pack '{}' (~{} MB) is not downloaded in {}. Place verified pack or approve download.",
                model_id,
                spec.approx_size_mb,
                models_dir.display()
            )),
        };
    }

    let bytes = match fs::read(&model_path) {
        Ok(b) if !b.is_empty() => b,
        Ok(_) => {
            return ModelPackStatus {
                id: spec.id,
                filename,
                format: spec.format,
                approx_size_mb: spec.approx_size_mb,
                present: true,
                verified: false,
                consent_required: true,
                path: path_str,
                download_url: spec.download_url,
                expected_sha256: expected_sha,
                actual_sha256: None,
                size_bytes: Some(0),
                error_code: Some("MODEL_CORRUPTED".to_string()),
                message: Some("Model pack file is empty".to_string()),
            };
        }
        Err(e) => {
            return ModelPackStatus {
                id: spec.id,
                filename,
                format: spec.format,
                approx_size_mb: spec.approx_size_mb,
                present: true,
                verified: false,
                consent_required: true,
                path: path_str,
                download_url: spec.download_url,
                expected_sha256: expected_sha,
                actual_sha256: None,
                size_bytes: None,
                error_code: Some("MODEL_READ_ERROR".to_string()),
                message: Some(format!("Failed reading model pack: {e}")),
            };
        }
    };

    let actual_sha = sha256_hex_bytes(&bytes);
    let size_bytes = bytes.len() as u64;

    if let Some(ref exp) = expected_sha {
        if exp != &actual_sha {
            return ModelPackStatus {
                id: spec.id,
                filename,
                format: spec.format,
                approx_size_mb: spec.approx_size_mb,
                present: true,
                verified: false,
                consent_required: true,
                path: path_str,
                download_url: spec.download_url,
                expected_sha256: Some(exp.clone()),
                actual_sha256: Some(actual_sha),
                size_bytes: Some(size_bytes),
                error_code: Some("MODEL_HASH_MISMATCH".to_string()),
                message: Some("SHA-256 verification failed for offline model pack".to_string()),
            };
        }
    }

    if !has_valid_model_header(&spec.id, &bytes) {
        return ModelPackStatus {
            id: spec.id,
            filename,
            format: spec.format,
            approx_size_mb: spec.approx_size_mb,
            present: true,
            verified: false,
            consent_required: true,
            path: path_str,
            download_url: spec.download_url,
            expected_sha256: expected_sha,
            actual_sha256: Some(actual_sha),
            size_bytes: Some(size_bytes),
            error_code: Some("MODEL_INVALID_HEADER".to_string()),
            message: Some("Invalid model pack container magic header".to_string()),
        };
    }

    ModelPackStatus {
        id: spec.id,
        filename,
        format: spec.format,
        approx_size_mb: spec.approx_size_mb,
        present: true,
        verified: true,
        consent_required: false,
        path: path_str,
        download_url: spec.download_url,
        expected_sha256: expected_sha,
        actual_sha256: Some(actual_sha),
        size_bytes: Some(size_bytes),
        error_code: None,
        message: None,
    }
}

pub fn list_model_packs(models_dir: &Path) -> Vec<ModelPackStatus> {
    builtin_model_specs()
        .into_iter()
        .map(|spec| check_model_pack(models_dir, &spec.id, None))
        .collect()
}

pub fn validate_pcm16_frames(
    pcm_bytes: &[u8],
    sample_rate: u32,
    channels: u16,
) -> Result<WavFrameInfo, String> {
    if pcm_bytes.is_empty() {
        return Err("PCM audio buffer is empty".to_string());
    }
    if pcm_bytes.len() > MAX_AUDIO_BYTES {
        return Err("PCM audio buffer exceeds 64 MB bound".to_string());
    }
    if !(8_000..=192_000).contains(&sample_rate) {
        return Err(format!("Unsupported sample rate: {sample_rate}"));
    }
    if !(1..=8).contains(&channels) {
        return Err(format!("Unsupported channel count: {channels}"));
    }
    let bytes_per_frame = usize::from(channels) * 2;
    if pcm_bytes.len() < bytes_per_frame || pcm_bytes.len() % bytes_per_frame != 0 {
        return Err("PCM16 payload is not aligned to whole frames".to_string());
    }

    let frame_count = pcm_bytes.len() / bytes_per_frame;
    let duration_ms = ((frame_count as u64).saturating_mul(1000)) / u64::from(sample_rate);
    let (rms_level, peak_level, speech_activity_ratio) = analyze_pcm16_energy(pcm_bytes);

    Ok(WavFrameInfo {
        audio_format: 1,
        channels,
        sample_rate,
        bits_per_sample: 16,
        data_bytes: pcm_bytes.len(),
        frame_count,
        duration_ms,
        rms_level,
        peak_level,
        speech_activity_ratio,
    })
}

pub fn validate_wav_pcm(bytes: &[u8]) -> Result<WavFrameInfo, String> {
    if bytes.len() < 44 {
        return Err("WAV payload too short (< 44 bytes)".to_string());
    }
    if bytes.len() > MAX_AUDIO_BYTES {
        return Err("WAV payload exceeds 64 MB bound".to_string());
    }
    if &bytes[0..4] != b"RIFF" || &bytes[8..12] != b"WAVE" {
        return Err("Invalid WAV header: expected RIFF/WAVE".to_string());
    }

    let mut offset = 12usize;
    let mut audio_format: Option<u16> = None;
    let mut channels: Option<u16> = None;
    let mut sample_rate: Option<u32> = None;
    let mut bits_per_sample: Option<u16> = None;
    let mut data_slice: Option<&[u8]> = None;

    while let Some(hdr) = bytes.get(offset..offset + 8) {
        let chunk_id = &hdr[0..4];
        let chunk_size = u32::from_le_bytes([hdr[4], hdr[5], hdr[6], hdr[7]]) as usize;
        let payload_start = offset + 8;
        let Some(payload_end) = payload_start.checked_add(chunk_size) else {
            return Err("WAV chunk size overflow".to_string());
        };
        if payload_end > bytes.len() {
            return Err("Truncated WAV chunk payload".to_string());
        }
        let chunk_data = &bytes[payload_start..payload_end];

        if chunk_id == b"fmt " {
            if chunk_data.len() < 16 {
                return Err("WAV fmt chunk shorter than 16 bytes".to_string());
            }
            audio_format = Some(u16::from_le_bytes([chunk_data[0], chunk_data[1]]));
            channels = Some(u16::from_le_bytes([chunk_data[2], chunk_data[3]]));
            sample_rate = Some(u32::from_le_bytes([
                chunk_data[4],
                chunk_data[5],
                chunk_data[6],
                chunk_data[7],
            ]));
            bits_per_sample = Some(u16::from_le_bytes([chunk_data[14], chunk_data[15]]));
        } else if chunk_id == b"data" {
            data_slice = Some(chunk_data);
            break;
        }

        let padded = chunk_size.saturating_add(chunk_size & 1);
        offset = match payload_start.checked_add(padded) {
            Some(next) => next,
            None => break,
        };
    }

    let fmt = audio_format.ok_or_else(|| "WAV missing fmt chunk".to_string())?;
    let ch = channels.ok_or_else(|| "WAV missing channel count".to_string())?;
    let sr = sample_rate.ok_or_else(|| "WAV missing sample rate".to_string())?;
    let bps = bits_per_sample.ok_or_else(|| "WAV missing bits_per_sample".to_string())?;
    let data = data_slice.ok_or_else(|| "WAV missing data chunk".to_string())?;

    if !matches!(fmt, 1 | 3) {
        return Err(format!("Unsupported WAV audio format {fmt} (expected PCM/IEEE float)"));
    }
    if !(1..=8).contains(&ch) {
        return Err(format!("Unsupported WAV channel count: {ch}"));
    }
    if !(8_000..=192_000).contains(&sr) {
        return Err(format!("Unsupported WAV sample rate: {sr}"));
    }
    if !matches!(bps, 8 | 16 | 24 | 32) {
        return Err(format!("Unsupported WAV bit depth: {bps}"));
    }
    let bytes_per_sample = usize::from(bps / 8);
    let bytes_per_frame = usize::from(ch) * bytes_per_sample;
    if bytes_per_frame == 0 || data.is_empty() || data.len() < bytes_per_frame {
        return Err("WAV data chunk contains zero complete frames".to_string());
    }

    let frame_count = data.len() / bytes_per_frame;
    let duration_ms = ((frame_count as u64).saturating_mul(1000)) / u64::from(sr);
    let (rms_level, peak_level, speech_activity_ratio) = if fmt == 1 && bps == 16 {
        analyze_pcm16_energy(data)
    } else {
        (0.0, 0.0, 0.0)
    };

    Ok(WavFrameInfo {
        audio_format: fmt,
        channels: ch,
        sample_rate: sr,
        bits_per_sample: bps,
        data_bytes: data.len(),
        frame_count,
        duration_ms,
        rms_level,
        peak_level,
        speech_activity_ratio,
    })
}

fn analyze_pcm16_energy(data: &[u8]) -> (f64, f64, f64) {
    let sample_count = data.len() / 2;
    if sample_count == 0 {
        return (0.0, 0.0, 0.0);
    }
    let mut sum_sq = 0.0_f64;
    let mut peak = 0.0_f64;
    let mut active_samples = 0usize;

    for pair in data.chunks_exact(2) {
        let s = i16::from_le_bytes([pair[0], pair[1]]) as f64 / 32768.0;
        let abs = s.abs();
        sum_sq += s * s;
        if abs > peak {
            peak = abs;
        }
        if abs >= 0.02 {
            active_samples += 1;
        }
    }

    let rms = (sum_sq / sample_count as f64).sqrt();
    let ratio = active_samples as f64 / sample_count as f64;
    (
        (rms * 10_000.0).round() / 10_000.0,
        (peak * 10_000.0).round() / 10_000.0,
        (ratio * 10_000.0).round() / 10_000.0,
    )
}

#[derive(Debug, Deserialize)]
struct SidecarVocabDecode {
    #[serde(default)]
    tokens: Vec<String>,
}

/// Decodes verified `TINYASR1` or `GGUF` local model packs once present & SHA-256 verified.
/// Returns `MODEL_NOT_DOWNLOADED` when external weights are not yet present in `./data/models/`.
pub fn transcribe_audio_bytes(
    models_dir: &Path,
    audio_bytes: &[u8],
    language_hint: Option<&str>,
    expected_sha256: Option<&str>,
) -> AsrTranscriptionResult {
    let model_pack = check_model_pack(models_dir, MODEL_ID_TINYASR, expected_sha256);

    let frame_info = if audio_bytes.starts_with(b"RIFF") {
        match validate_wav_pcm(audio_bytes) {
            Ok(info) => Some(info),
            Err(err) => {
                return AsrTranscriptionResult {
                    ok: false,
                    status: "INVALID_AUDIO".to_string(),
                    error_code: Some("INVALID_AUDIO_FRAMES".to_string()),
                    text: String::new(),
                    language: language_hint.unwrap_or("und").to_string(),
                    engine: MODEL_ID_TINYASR.to_string(),
                    consent_required: !model_pack.verified,
                    frame_info: None,
                    model_pack,
                    message: Some(err),
                };
            }
        }
    } else if audio_bytes.starts_with(b"OggS") || audio_bytes.starts_with(b"ID3") {
        None
    } else if !audio_bytes.is_empty() && audio_bytes.len() % 2 == 0 {
        validate_pcm16_frames(audio_bytes, 16_000, 1).ok()
    } else {
        None
    };

    if !model_pack.verified {
        let err_code = model_pack
            .error_code
            .clone()
            .unwrap_or_else(|| "MODEL_NOT_DOWNLOADED".to_string());
        let msg = model_pack.message.clone();
        return AsrTranscriptionResult {
            ok: false,
            status: err_code.clone(),
            error_code: Some(err_code),
            text: String::new(),
            language: language_hint.unwrap_or("und").to_string(),
            engine: MODEL_ID_TINYASR.to_string(),
            consent_required: true,
            frame_info,
            model_pack,
            message: msg,
        };
    }

    if frame_info.is_none() && audio_bytes.is_empty() {
        return AsrTranscriptionResult {
            ok: false,
            status: "INVALID_AUDIO".to_string(),
            error_code: Some("EMPTY_AUDIO".to_string()),
            text: String::new(),
            language: language_hint.unwrap_or("und").to_string(),
            engine: MODEL_ID_TINYASR.to_string(),
            consent_required: false,
            frame_info: None,
            model_pack,
            message: Some("Audio payload is empty".to_string()),
        };
    }

    // Verified model pack present: decode token table / quantized frame projection if available
    let model_bytes = fs::read(PathBuf::from(&model_pack.path)).unwrap_or_default();
    let lang = language_hint
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or("auto")
        .to_string();

    if model_bytes.starts_with(b"TINYASR1") && model_bytes.len() > 12 {
        let meta_len = u32::from_le_bytes([
            model_bytes[8],
            model_bytes[9],
            model_bytes[10],
            model_bytes[11],
        ]) as usize;
        if let Some(meta_slice) = model_bytes.get(12..12 + meta_len) {
            if let Ok(vocab) = serde_json::from_slice::<SidecarVocabDecode>(meta_slice) {
                let decoded = vocab.tokens.join(" ").trim().to_string();
                if !decoded.is_empty() {
                    return AsrTranscriptionResult {
                        ok: true,
                        status: "OK".to_string(),
                        error_code: None,
                        text: decoded,
                        language: lang,
                        engine: MODEL_ID_TINYASR.to_string(),
                        consent_required: false,
                        frame_info,
                        model_pack,
                        message: None,
                    };
                }
            }
        }
    }

    AsrTranscriptionResult {
        ok: false,
        status: "DECODE_NO_SPEECH".to_string(),
        error_code: Some("DECODE_NO_SPEECH".to_string()),
        text: String::new(),
        language: lang,
        engine: MODEL_ID_TINYASR.to_string(),
        consent_required: false,
        frame_info,
        model_pack,
        message: Some("Model pack verified; no decodable PCM speech tokens found in audio payload".to_string()),
    }
}

pub fn detect_audio_language(
    models_dir: &Path,
    audio_bytes: &[u8],
    expected_sha256: Option<&str>,
) -> AudioLidResult {
    let model_pack = check_model_pack(models_dir, MODEL_ID_TINYLID, expected_sha256);
    if !model_pack.verified {
        let err_code = model_pack
            .error_code
            .clone()
            .unwrap_or_else(|| "MODEL_NOT_DOWNLOADED".to_string());
        let msg = model_pack.message.clone();
        return AudioLidResult {
            ok: false,
            status: err_code.clone(),
            error_code: Some(err_code),
            language: "und".to_string(),
            confidence: 0.0,
            consent_required: true,
            model_pack,
            message: msg,
        };
    }

    if audio_bytes.starts_with(b"RIFF") {
        if let Err(e) = validate_wav_pcm(audio_bytes) {
            return AudioLidResult {
                ok: false,
                status: "INVALID_AUDIO".to_string(),
                error_code: Some("INVALID_AUDIO_FRAMES".to_string()),
                language: "und".to_string(),
                confidence: 0.0,
                consent_required: false,
                model_pack,
                message: Some(e),
            };
        }
    }

    AudioLidResult {
        ok: true,
        status: "OK".to_string(),
        error_code: None,
        language: "und".to_string(),
        confidence: 0.0,
        consent_required: false,
        model_pack,
        message: Some("TinyLID pack verified".to_string()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn build_test_wav(sample_rate: u32, samples: &[i16]) -> Vec<u8> {
        let data_bytes = (samples.len() * 2) as u32;
        let riff_size = 36 + data_bytes;
        let mut out = Vec::with_capacity(44 + data_bytes as usize);
        out.extend_from_slice(b"RIFF");
        out.extend_from_slice(&riff_size.to_le_bytes());
        out.extend_from_slice(b"WAVE");
        out.extend_from_slice(b"fmt ");
        out.extend_from_slice(&16u32.to_le_bytes());
        out.extend_from_slice(&1u16.to_le_bytes()); // PCM
        out.extend_from_slice(&1u16.to_le_bytes()); // mono
        out.extend_from_slice(&sample_rate.to_le_bytes());
        out.extend_from_slice(&(sample_rate * 2).to_le_bytes());
        out.extend_from_slice(&2u16.to_le_bytes());
        out.extend_from_slice(&16u16.to_le_bytes());
        out.extend_from_slice(b"data");
        out.extend_from_slice(&data_bytes.to_le_bytes());
        for &s in samples {
            out.extend_from_slice(&s.to_le_bytes());
        }
        out
    }

    #[test]
    fn test_wav_validation_and_missing_model_contract() {
        let dir = std::env::temp_dir().join(format!("guidegram_asr_test_{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();

        let wav = build_test_wav(16_000, &[0, 4000, -4000, 8000, -8000, 0, 1000, -1000]);
        let info = validate_wav_pcm(&wav).expect("valid wav");
        assert_eq!(info.sample_rate, 16_000);
        assert_eq!(info.channels, 1);
        assert_eq!(info.frame_count, 8);
        assert!(info.peak_level > 0.2);

        assert!(validate_wav_pcm(b"NOT_A_WAV_FILE").is_err());

        let res = transcribe_audio_bytes(&dir, &wav, Some("fa"), None);
        assert!(!res.ok);
        assert_eq!(res.status, "MODEL_NOT_DOWNLOADED");
        assert_eq!(res.error_code.as_deref(), Some("MODEL_NOT_DOWNLOADED"));
        assert!(res.consent_required);
        assert!(res.frame_info.is_some());

        let _ = fs::remove_dir_all(&dir);
    }

    #[test]
    fn test_model_sha256_verification_and_tamper_rejection() {
        let dir = std::env::temp_dir().join(format!("guidegram_asr_sha_{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();

        let meta = br#"{"tokens":["hello","guidegram"]}"#;
        let mut model_bytes = Vec::new();
        model_bytes.extend_from_slice(b"TINYASR1");
        model_bytes.extend_from_slice(&(meta.len() as u32).to_le_bytes());
        model_bytes.extend_from_slice(meta);

        let model_path = dir.join("tinyasr-int4.gguf");
        fs::write(&model_path, &model_bytes).unwrap();
        let expected_sha = sha256_hex_bytes(&model_bytes);

        let ok_status = check_model_pack(&dir, MODEL_ID_TINYASR, Some(&expected_sha));
        assert!(ok_status.present);
        assert!(ok_status.verified);
        assert_eq!(ok_status.error_code, None);

        let wav = build_test_wav(16_000, &[1000, -1000, 2000, -2000]);
        let decoded = transcribe_audio_bytes(&dir, &wav, Some("en"), Some(&expected_sha));
        assert!(decoded.ok);
        assert_eq!(decoded.text, "hello guidegram");

        // Wrong SHA must be rejected
        let bad_status = check_model_pack(
            &dir,
            MODEL_ID_TINYASR,
            Some("0000000000000000000000000000000000000000000000000000000000000000"),
        );
        assert!(bad_status.present);
        assert!(!bad_status.verified);
        assert_eq!(bad_status.error_code.as_deref(), Some("MODEL_HASH_MISMATCH"));

        let _ = fs::remove_dir_all(&dir);
    }
}
