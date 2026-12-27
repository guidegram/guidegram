use std::io::Read;
use std::sync::OnceLock;

use flate2::read::GzDecoder;
#[cfg(feature = "napi")]
use napi::bindgen_prelude::*;
#[cfg(feature = "napi")]
use napi_derive::napi;
use serde::{Deserialize, Serialize};

static COMPRESSED_SCHEMA_GZ: &[u8] = include_bytes!(concat!(env!("OUT_DIR"), "/mtproto_schema.json.gz"));

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CompactMethodSchema {
    pub method: String,
    pub category: String,
    pub action: String,
    pub description: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub keywords: Option<Vec<String>>,
    pub params: Vec<String>,
}

struct IndexedMethod {
    raw: CompactMethodSchema,
    method_lc: String,
    category_lc: String,
    action_lc: String,
    description_lc: String,
    keywords_lc: Vec<String>,
}

static SCHEMA_INDEX: OnceLock<std::result::Result<Vec<IndexedMethod>, String>> = OnceLock::new();

fn get_index() -> std::result::Result<&'static [IndexedMethod], String> {
    let res = SCHEMA_INDEX.get_or_init(|| {
        let mut decoder = GzDecoder::new(COMPRESSED_SCHEMA_GZ);
        let mut json_bytes = Vec::with_capacity(800 * 1024);
        decoder
            .read_to_end(&mut json_bytes)
            .map_err(|e| format!("Failed to decompress embedded MTProto schema: {e}"))?;
        let parsed: Vec<CompactMethodSchema> = serde_json::from_slice(&json_bytes)
            .map_err(|e| format!("Failed to parse embedded MTProto schema: {e}"))?;

        let indexed = parsed
            .into_iter()
            .map(|raw| {
                let method_lc = raw.method.to_lowercase();
                let category_lc = raw.category.to_lowercase();
                let action_lc = raw.action.to_lowercase();
                let description_lc = raw.description.to_lowercase();
                let keywords_lc = raw
                    .keywords
                    .as_ref()
                    .map(|kws| kws.iter().map(|k| k.to_lowercase()).collect())
                    .unwrap_or_default();

                IndexedMethod {
                    raw,
                    method_lc,
                    category_lc,
                    action_lc,
                    description_lc,
                    keywords_lc,
                }
            })
            .collect();

        Ok(indexed)
    });

    match res {
        Ok(vec) => Ok(vec.as_slice()),
        Err(msg) => Err(msg.clone()),
    }
}

pub fn search_mtproto_schema_impl(
    query: &str,
    category: Option<&str>,
    limit: Option<u32>,
) -> std::result::Result<String, String> {
    let index = get_index()?;
    let q = query.trim().to_lowercase();
    let cat = category.map(|c| c.trim().to_lowercase()).filter(|c| !c.is_empty());
    let limit = limit.unwrap_or(20).clamp(1, 100) as usize;

    let mut matches: Vec<&IndexedMethod> = index
        .iter()
        .filter(|item| {
            if let Some(ref c) = cat {
                if &item.category_lc != c {
                    return false;
                }
            }
            if q.is_empty() {
                return true;
            }
            item.method_lc.contains(&q)
                || item.action_lc.contains(&q)
                || item.description_lc.contains(&q)
                || item.keywords_lc.iter().any(|k| k.contains(&q))
        })
        .collect();

    matches.sort_by(|a, b| {
        let a_starts = a.method_lc.starts_with(&q);
        let b_starts = b.method_lc.starts_with(&q);
        b_starts.cmp(&a_starts)
    });

    let selected: Vec<&CompactMethodSchema> = matches.into_iter().take(limit).map(|m| &m.raw).collect();
    serde_json::to_string(&selected).map_err(|e| format!("Failed to serialize schema results: {e}"))
}

pub fn get_mtproto_schema_count_impl() -> std::result::Result<u32, String> {
    let index = get_index()?;
    Ok(index.len() as u32)
}

#[cfg(feature = "napi")]
#[napi]
pub fn search_mtproto_schema(
    query: String,
    category: Option<String>,
    limit: Option<u32>,
) -> Result<String> {
    search_mtproto_schema_impl(&query, category.as_deref(), limit).map_err(Error::from_reason)
}

#[cfg(feature = "napi")]
#[napi]
pub fn get_mtproto_schema_count() -> Result<u32> {
    get_mtproto_schema_count_impl().map_err(Error::from_reason)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_embedded_schema_count_and_search() {
        let count = get_mtproto_schema_count_impl().unwrap();
        assert!(count >= 800, "expected >= 800 schema methods, got {count}");

        let json = search_mtproto_schema_impl("messages.getHistory", None, Some(5)).unwrap();
        let parsed: Vec<CompactMethodSchema> = serde_json::from_str(&json).unwrap();
        assert!(!parsed.is_empty());
        assert_eq!(parsed[0].method, "messages.getHistory");

        let cat_json = search_mtproto_schema_impl("", Some("channels"), Some(10)).unwrap();
        let cat_parsed: Vec<CompactMethodSchema> = serde_json::from_str(&cat_json).unwrap();
        assert_eq!(cat_parsed.len(), 10);
        assert!(cat_parsed.iter().all(|m| m.category == "channels"));
    }
}
