use std::env;
use std::fs::{self, File};
use std::io::Write;
use std::path::PathBuf;

use flate2::write::GzEncoder;
use flate2::Compression;

fn main() {
    #[cfg(feature = "napi")]
    napi_build::setup();

    let manifest_dir = PathBuf::from(
        env::var("CARGO_MANIFEST_DIR").expect("CARGO_MANIFEST_DIR must be set"),
    );
    let schema_path = manifest_dir
        .join("..")
        .join("..")
        .join("electron")
        .join("mcp")
        .join("data")
        .join("mtprotoSchemaCompact.json");

    println!("cargo:rerun-if-changed={}", schema_path.display());

    let raw_bytes = fs::read(&schema_path).unwrap_or_else(|e| {
        panic!(
            "Failed to read MTProto schema JSON at {}: {}",
            schema_path.display(),
            e
        )
    });

    let out_dir = PathBuf::from(env::var("OUT_DIR").expect("OUT_DIR must be set"));
    let gz_path = out_dir.join("mtproto_schema.json.gz");

    let out_file = File::create(&gz_path)
        .unwrap_or_else(|e| panic!("Failed to create {}: {}", gz_path.display(), e));
    let mut encoder = GzEncoder::new(out_file, Compression::best());
    encoder
        .write_all(&raw_bytes)
        .expect("Failed to compress MTProto schema JSON");
    encoder
        .finish()
        .expect("Failed to finalize gzip MTProto schema");
}
