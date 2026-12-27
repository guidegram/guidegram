use std::io::{Read, Write};

use flate2::read::GzDecoder;
use flate2::write::GzEncoder;
use flate2::Compression;
#[cfg(feature = "napi")]
use napi::bindgen_prelude::*;
#[cfg(feature = "napi")]
use napi_derive::napi;

const MAX_DECOMPRESS_BYTES: usize = 256 * 1024 * 1024;

pub fn gzip_compress_impl(input: &[u8]) -> std::result::Result<Vec<u8>, String> {
    let mut encoder = GzEncoder::new(Vec::new(), Compression::default());
    encoder
        .write_all(input)
        .map_err(|e| format!("gzip compress failed: {e}"))?;
    encoder
        .finish()
        .map_err(|e| format!("gzip finish failed: {e}"))
}

pub fn gzip_decompress_impl(input: &[u8]) -> std::result::Result<Vec<u8>, String> {
    let decoder = GzDecoder::new(input);
    let mut limited = decoder.take((MAX_DECOMPRESS_BYTES + 1) as u64);
    let mut out = Vec::new();
    limited
        .read_to_end(&mut out)
        .map_err(|e| format!("gzip decompress failed: {e}"))?;
    if out.len() > MAX_DECOMPRESS_BYTES {
        return Err("gzip decompress exceeded maximum output size".to_string());
    }
    Ok(out)
}

#[cfg(feature = "napi")]
#[napi]
pub fn gzip_compress(input: Buffer) -> Result<Buffer> {
    let out = gzip_compress_impl(&input).map_err(Error::from_reason)?;
    Ok(Buffer::from(out))
}

#[cfg(feature = "napi")]
#[napi]
pub fn gzip_decompress(input: Buffer) -> Result<Buffer> {
    let out = gzip_decompress_impl(&input).map_err(Error::from_reason)?;
    Ok(Buffer::from(out))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_gzip_roundtrip_and_invalid() {
        let payload = b"guidegram audit log payload repeated ".repeat(100);
        let compressed = gzip_compress_impl(&payload).unwrap();
        assert!(compressed.len() < payload.len());
        let decompressed = gzip_decompress_impl(&compressed).unwrap();
        assert_eq!(decompressed, payload);

        assert!(gzip_decompress_impl(b"not-valid-gzip").is_err());
    }
}
