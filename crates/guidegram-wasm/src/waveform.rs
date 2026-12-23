/// Resamples audio amplitude samples into `target_bars` normalized `f32` bars.
/// Normalizes unit-scale `[0..1]` inputs to `[0..31]` while preserving `0..31` / `0..100` scales.
pub fn resample_waveform_packed(samples: &[f32], target_bars: usize, out: &mut Vec<f32>) {
    out.clear();
    if target_bars == 0 {
        return;
    }
    out.reserve(target_bars);

    if samples.is_empty() {
        out.resize(target_bars, 0.0);
        return;
    }

    let max_sample = samples
        .iter()
        .copied()
        .filter(|v| v.is_finite())
        .fold(0.0_f32, f32::max);
    let unit_scale = max_sample > 0.0 && max_sample <= 1.0;

    if samples.len() == target_bars {
        for &s in samples {
            let v = if s.is_finite() && s > 0.0 { s } else { 0.0 };
            let scaled = if unit_scale { (v * 31.0).clamp(0.0, 31.0) } else { v };
            out.push(scaled);
        }
        return;
    }

    let step = (samples.len() as f64) / (target_bars as f64);
    for i in 0..target_bars {
        let start = ((i as f64) * step).floor() as usize;
        let end = (((i + 1) as f64) * step).floor() as usize;

        let avg = if end > start {
            let mut sum = 0.0_f64;
            let mut count = 0usize;
            let limit = end.min(samples.len());
            for &s in &samples[start.min(samples.len())..limit] {
                if s.is_finite() && s > 0.0 {
                    sum += s as f64;
                }
                count += 1;
            }
            if count > 0 { (sum / (count as f64)) as f32 } else { 0.0 }
        } else {
            let idx = start.min(samples.len() - 1);
            let s = samples[idx];
            if s.is_finite() && s > 0.0 { s } else { 0.0 }
        };

        let scaled = if unit_scale {
            (avg * 31.0).clamp(0.0, 31.0)
        } else {
            avg
        };
        out.push(scaled);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_resample_waveform() {
        let mut out = Vec::new();
        resample_waveform_packed(&[0.0, 0.5, 1.0, 0.5], 2, &mut out);
        assert_eq!(out.len(), 2);
        assert!((out[0] - 0.25 * 31.0).abs() < 1e-4);
        assert!((out[1] - 0.75 * 31.0).abs() < 1e-4);

        resample_waveform_packed(&[10.0, 20.0], 64, &mut out);
        assert_eq!(out.len(), 64);
        assert_eq!(out[0], 10.0);
        assert_eq!(out[63], 20.0);
    }
}
