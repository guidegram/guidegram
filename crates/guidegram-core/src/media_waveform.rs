#[cfg(feature = "napi")]
use napi::bindgen_prelude::*;
#[cfg(feature = "napi")]
use napi_derive::napi;

pub fn decode_mtproto_waveform_impl(raw: &[u8]) -> Vec<u32> {
    if raw.is_empty() {
        return Vec::new();
    }
    let bits_count = raw.len() * 8;
    let samples_count = bits_count / 5;
    if samples_count == 0 {
        return Vec::new();
    }

    let mut result = Vec::with_capacity(samples_count);
    for i in 0..samples_count {
        let bit_offset = i * 5;
        let byte_offset = bit_offset / 8;
        let bit_shift = bit_offset % 8;
        let mut value = (raw[byte_offset] as u32) >> bit_shift;
        if bit_shift > 3 && byte_offset + 1 < raw.len() {
            value |= (raw[byte_offset + 1] as u32) << (8 - bit_shift);
        }
        result.push(value & 0x1f);
    }
    result
}

pub fn encode_mtproto_waveform_impl(samples: &[f64]) -> Vec<u8> {
    if samples.is_empty() {
        return Vec::new();
    }
    let bit_count = samples.len() * 5;
    let byte_count = bit_count.div_ceil(8);
    let mut buf = vec![0u8; byte_count];

    for (i, &sample) in samples.iter().enumerate() {
        let rounded = if sample.is_finite() {
            (sample + 0.5).floor() as i64
        } else {
            0
        };
        let val = rounded.clamp(0, 31) as u8;
        let bit_offset = i * 5;
        let byte_offset = bit_offset / 8;
        let bit_shift = bit_offset % 8;

        buf[byte_offset] |= (val & 0x1f) << bit_shift;
        if bit_shift > 3 && byte_offset + 1 < byte_count {
            buf[byte_offset + 1] |= (val & 0x1f) >> (8 - bit_shift);
        }
    }

    buf
}

pub fn normalize_waveform_samples_impl(samples: &[f64], target_bars: usize) -> Vec<u32> {
    if target_bars == 0 {
        return Vec::new();
    }
    if samples.is_empty() {
        return vec![0; target_bars];
    }
    if samples.len() == target_bars {
        return samples
            .iter()
            .map(|&s| {
                if s.is_finite() {
                    ((s + 0.5).floor() as i64).clamp(0, 31) as u32
                } else {
                    0
                }
            })
            .collect();
    }

    let mut result = Vec::with_capacity(target_bars);
    let step = (samples.len() as f64) / (target_bars as f64);
    for i in 0..target_bars {
        let start = ((i as f64) * step).floor() as usize;
        let end = (((i + 1) as f64) * step).floor() as usize;
        let mut sum = 0.0_f64;
        let mut count = 0usize;
        for &val in &samples[start.min(samples.len())..end.min(samples.len())] {
            if val.is_finite() {
                sum += val;
            }
            count += 1;
        }
        let avg = if count > 0 { sum / (count as f64) } else { 0.0 };
        let scaled = if avg <= 1.0 { avg * 31.0 } else { avg };
        let bar = ((scaled + 0.5).floor() as i64).clamp(0, 31) as u32;
        result.push(bar);
    }
    result
}

#[cfg(feature = "napi")]
#[napi]
pub fn decode_mtproto_waveform(raw: Buffer) -> Vec<u32> {
    decode_mtproto_waveform_impl(&raw)
}

#[cfg(feature = "napi")]
#[napi]
pub fn encode_mtproto_waveform(samples: Vec<f64>) -> Buffer {
    Buffer::from(encode_mtproto_waveform_impl(&samples))
}

#[cfg(feature = "napi")]
#[napi]
pub fn normalize_waveform_samples(samples: Vec<f64>, target_bars: Option<u32>) -> Vec<u32> {
    normalize_waveform_samples_impl(&samples, target_bars.unwrap_or(32) as usize)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_waveform_roundtrip() {
        let samples: Vec<f64> = (0..32).map(|i| (i % 32) as f64).collect();
        let encoded = encode_mtproto_waveform_impl(&samples);
        assert_eq!(encoded.len(), 20);
        let decoded = decode_mtproto_waveform_impl(&encoded);
        let expected: Vec<u32> = (0..32).map(|i| (i % 32) as u32).collect();
        assert_eq!(decoded, expected);

        let normalized = normalize_waveform_samples_impl(&[0.0, 0.5, 1.0, 0.5], 2);
        assert_eq!(normalized, vec![8, 23]);
    }
}
