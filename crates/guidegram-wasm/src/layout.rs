#[inline]
fn js_round(val: f32) -> f32 {
    (val + 0.5).floor()
}

#[inline]
fn clamp_ratio(ratio: f32) -> f32 {
    let r = if ratio.is_finite() && ratio > 0.0 {
        ratio
    } else {
        1.0
    };
    r.clamp(0.2, 3.0)
}

/// Mirrors `src/utils/groupedMediaLayout.ts` `computeGroupedMediaLayout`.
/// Input slice is packed `[width, height, aspectRatio]` (`len == count * 3`).
/// Output buffer is packed `[x, y, layoutWidth, layoutHeight, tl, tr, bl, br]` (`count * 8` floats).
pub fn compute_grouped_media_layout_packed(
    input: &[f32],
    container_width: f32,
    max_height: f32,
    spacing: f32,
    corner_radius: f32,
    out: &mut Vec<f32>,
) {
    out.clear();
    let count = input.len() / 3;
    if count == 0 {
        return;
    }

    out.reserve(count * 8);

    if count == 1 {
        let ratio = clamp_ratio(input[2]);
        let h = max_height.min(js_round(container_width / ratio));
        out.extend_from_slice(&[
            0.0,
            0.0,
            container_width,
            h,
            corner_radius,
            corner_radius,
            corner_radius,
            corner_radius,
        ]);
        return;
    }

    // Partition indices into rows (up to 3 rows for 2..10+ items)
    let mut rows: [Vec<usize>; 3] = [Vec::new(), Vec::new(), Vec::new()];

    let num_rows: usize = if count == 2 {
        rows[0].extend_from_slice(&[0, 1]);
        1
    } else if count == 3 {
        let first_ratio = if input[2].is_finite() && input[2] != 0.0 {
            input[2]
        } else {
            1.0
        };
        if first_ratio >= 1.2 {
            rows[0].push(0);
            rows[1].extend_from_slice(&[1, 2]);
        } else {
            rows[0].extend_from_slice(&[0, 1]);
            rows[1].push(2);
        }
        2
    } else if count == 4 {
        rows[0].extend_from_slice(&[0, 1]);
        rows[1].extend_from_slice(&[2, 3]);
        2
    } else if count <= 6 {
        let first_row_len = count.div_ceil(2);
        for i in 0..first_row_len {
            rows[0].push(i);
        }
        for i in first_row_len..count {
            rows[1].push(i);
        }
        2
    } else {
        let r1 = count.div_ceil(3);
        let r2 = (count - r1).div_ceil(2);
        for i in 0..r1 {
            rows[0].push(i);
        }
        for i in r1..(r1 + r2) {
            rows[1].push(i);
        }
        for i in (r1 + r2)..count {
            rows[2].push(i);
        }
        3
    };

    let total_row_spacing = ((num_rows - 1) as f32) * spacing;
    let max_available_height = 100.0_f32.max(max_height - total_row_spacing);
    let target_row_height = (max_available_height / (num_rows as f32)).floor();

    let mut current_y = 0.0_f32;

    for (row_index, row) in rows[..num_rows].iter().enumerate() {
        let row_len = row.len();
        if row_len == 0 {
            continue;
        }
        let is_single_item_row = row_len == 1;
        let available_width = container_width - ((row_len - 1) as f32) * spacing;
        let total_ratio: f32 = row.iter().map(|&idx| clamp_ratio(input[idx * 3 + 2])).sum();

        let mut row_height = if is_single_item_row {
            (target_row_height * 1.5).min(js_round(available_width / total_ratio))
        } else {
            target_row_height.min(js_round(available_width / total_ratio))
        };
        row_height = row_height.max(60.0);

        let mut current_x = 0.0_f32;
        let mut accumulated_width = 0.0_f32;

        for (col_index, &item_idx) in row.iter().enumerate() {
            let is_first_row = row_index == 0;
            let is_last_row = row_index == num_rows - 1;
            let is_first_col = col_index == 0;
            let is_last_col = col_index == row_len - 1;

            let item_width = if is_last_col {
                available_width - accumulated_width
            } else {
                let item_ratio = clamp_ratio(input[item_idx * 3 + 2]);
                let w = js_round(available_width * (item_ratio / total_ratio));
                accumulated_width += w;
                w
            };

            out.extend_from_slice(&[
                current_x,
                current_y,
                item_width,
                row_height,
                if is_first_row && is_first_col { corner_radius } else { 0.0 },
                if is_first_row && is_last_col { corner_radius } else { 0.0 },
                if is_last_row && is_first_col { corner_radius } else { 0.0 },
                if is_last_row && is_last_col { corner_radius } else { 0.0 },
            ]);

            current_x += item_width + spacing;
        }

        current_y += row_height + spacing;
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_grouped_layout_single_and_album() {
        let mut out = Vec::new();
        compute_grouped_media_layout_packed(&[800.0, 600.0, 1.3333334], 400.0, 420.0, 4.0, 16.0, &mut out);
        assert_eq!(out.len(), 8);
        assert_eq!(out[2], 400.0);
        assert_eq!(out[3], 300.0);
        assert_eq!(out[4], 16.0);

        // 4-item 2x2 grid: zero width overflow
        let four = [
            100.0, 100.0, 1.0,
            200.0, 100.0, 2.0,
            150.0, 150.0, 1.0,
            100.0, 150.0, 0.66,
        ];
        compute_grouped_media_layout_packed(&four, 400.0, 420.0, 4.0, 16.0, &mut out);
        assert_eq!(out.len(), 32);
        // Row 1 total width + spacing == 400
        assert_eq!(out[2] + out[8 + 2] + 4.0, 400.0);
        // Row 2 total width + spacing == 400
        assert_eq!(out[16 + 2] + out[24 + 2] + 4.0, 400.0);
    }
}
