use serde::de::DeserializeOwned;
use serde_json::{Map, Value};

/// Returns the first packed object argument (`[{ ... }]` or `{ ... }`), if present.
pub fn arg_obj(args: &Value) -> Option<&Map<String, Value>> {
    match args {
        Value::Object(map) => Some(map),
        Value::Array(arr) => arr.first().and_then(|v| v.as_object()),
        _ => None,
    }
}

/// Returns the positional argument at `pos` (`[arg0, arg1, ...]`), or `args` itself when `pos == 0`
/// and `args` is not an array.
pub fn arg_pos(args: &Value, pos: usize) -> Option<&Value> {
    match args {
        Value::Array(arr) => arr.get(pos),
        Value::Null => None,
        other if pos == 0 => Some(other),
        _ => None,
    }
}

/// Extracts a raw `&Value` by looking up `keys` in the packed object first, then falling back to
/// positional array slot `pos` (only if the positional slot isn't the packed params object at `0`
/// when keys exist, or when `args` isn't a packed object).
pub fn arg_val<'a>(args: &'a Value, keys: &[&str], pos: usize) -> Option<&'a Value> {
    if let Some(obj) = arg_obj(args) {
        for key in keys {
            if let Some(val) = obj.get(*key) {
                if !val.is_null() {
                    return Some(val);
                }
            }
        }
        // If args was `[{ ... }, arg1, ...]`, allow pos >= 1 positional fallback
        if let Value::Array(arr) = args {
            if pos > 0 {
                return arr.get(pos).filter(|v| !v.is_null());
            }
        }
        return None;
    }

    arg_pos(args, pos).filter(|v| !v.is_null())
}

pub fn arg_opt_str(args: &Value, keys: &[&str], pos: usize) -> Option<String> {
    let val = arg_val(args, keys, pos)?;
    match val {
        Value::String(s) => Some(s.clone()),
        Value::Number(n) => Some(n.to_string()),
        Value::Bool(b) => Some(b.to_string()),
        _ => None,
    }
}

pub fn arg_opt_nonempty_str(args: &Value, keys: &[&str], pos: usize) -> Option<String> {
    arg_opt_str(args, keys, pos).and_then(|s| {
        let trimmed = s.trim();
        if trimmed.is_empty() {
            None
        } else {
            Some(trimmed.to_string())
        }
    })
}

pub fn arg_str(args: &Value, keys: &[&str], pos: usize) -> Result<String, String> {
    arg_opt_str(args, keys, pos)
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .ok_or_else(|| {
            let name = keys.first().copied().unwrap_or("argument");
            format!("Missing required string parameter '{name}'")
        })
}

pub fn arg_str_raw(args: &Value, keys: &[&str], pos: usize) -> Result<String, String> {
    arg_opt_str(args, keys, pos).ok_or_else(|| {
        let name = keys.first().copied().unwrap_or("argument");
        format!("Missing required string parameter '{name}'")
    })
}

pub fn arg_i64(args: &Value, keys: &[&str], pos: usize) -> Option<i64> {
    let val = arg_val(args, keys, pos)?;
    match val {
        Value::Number(n) => n.as_i64().or_else(|| n.as_f64().map(|f| f as i64)),
        Value::String(s) => s.trim().parse::<i64>().ok(),
        _ => None,
    }
}

pub fn arg_i32(args: &Value, keys: &[&str], pos: usize) -> Option<i32> {
    arg_i64(args, keys, pos).and_then(|v| i32::try_from(v).ok())
}

pub fn arg_u64(args: &Value, keys: &[&str], pos: usize) -> Option<u64> {
    let val = arg_val(args, keys, pos)?;
    match val {
        Value::Number(n) => n
            .as_u64()
            .or_else(|| n.as_i64().and_then(|i| u64::try_from(i).ok()))
            .or_else(|| n.as_f64().filter(|f| *f >= 0.0).map(|f| f as u64)),
        Value::String(s) => s.trim().parse::<u64>().ok(),
        _ => None,
    }
}

pub fn arg_usize(args: &Value, keys: &[&str], pos: usize) -> Option<usize> {
    arg_u64(args, keys, pos).and_then(|v| usize::try_from(v).ok())
}

pub fn arg_bool(args: &Value, keys: &[&str], pos: usize) -> Option<bool> {
    let val = arg_val(args, keys, pos)?;
    match val {
        Value::Bool(b) => Some(*b),
        Value::String(s) => match s.trim().to_ascii_lowercase().as_str() {
            "true" | "1" => Some(true),
            "false" | "0" => Some(false),
            _ => None,
        },
        Value::Number(n) => n.as_i64().map(|i| i != 0),
        _ => None,
    }
}

pub fn arg_str_vec(args: &Value, keys: &[&str], pos: usize) -> Vec<String> {
    let Some(val) = arg_val(args, keys, pos) else {
        return Vec::new();
    };
    match val {
        Value::Array(arr) => arr
            .iter()
            .filter_map(|v| match v {
                Value::String(s) => Some(s.clone()),
                Value::Number(n) => Some(n.to_string()),
                _ => None,
            })
            .collect(),
        Value::String(s) if !s.trim().is_empty() => vec![s.clone()],
        _ => Vec::new(),
    }
}

pub fn arg_i32_vec(args: &Value, keys: &[&str], pos: usize) -> Vec<i32> {
    let Some(val) = arg_val(args, keys, pos) else {
        return Vec::new();
    };
    match val {
        Value::Array(arr) => arr
            .iter()
            .filter_map(|v| match v {
                Value::Number(n) => n.as_i64().and_then(|i| i32::try_from(i).ok()),
                Value::String(s) => s.trim().parse::<i32>().ok(),
                _ => None,
            })
            .collect(),
        Value::Number(n) => n
            .as_i64()
            .and_then(|i| i32::try_from(i).ok())
            .into_iter()
            .collect(),
        _ => Vec::new(),
    }
}

pub fn arg_typed<T: DeserializeOwned>(args: &Value, keys: &[&str], pos: usize) -> Option<T> {
    let val = arg_val(args, keys, pos)?;
    serde_json::from_value(val.clone()).ok()
}

/// Converts packed `{ accountId, ... }` or positional `[arg0, ...]` into a flat JSON object
/// suitable for `mtproto::raw_rpc::invoke_mtproto_rpc` (strips `accountId` / `account_id`).
pub fn extract_raw_rpc_params(args: &Value) -> Value {
    if let Some(obj) = arg_obj(args) {
        let only_account_and_params = obj
            .keys()
            .all(|k| k == "accountId" || k == "account_id" || k == "params");
        if only_account_and_params {
            if let Some(inner) = obj.get("params").and_then(|v| v.as_object()) {
                return Value::Object(inner.clone());
            }
        }
        let mut out = Map::new();
        for (k, v) in obj {
            if k == "accountId" || k == "account_id" {
                continue;
            }
            if k == "options" {
                if let Some(opt_map) = v.as_object() {
                    for (ok, ov) in opt_map {
                        out.insert(ok.clone(), ov.clone());
                    }
                    continue;
                }
            }
            out.insert(k.clone(), v.clone());
        }
        return Value::Object(out);
    }
    Value::Object(Map::new())
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn test_arg_extractors_packed_and_positional() {
        let packed = json!([{
            "accountId": "12345",
            "chatId": -100999,
            "limit": "50",
            "pinned": true,
            "tags": ["a", "b"]
        }]);
        assert_eq!(arg_str(&packed, &["accountId"], 0).unwrap(), "12345");
        assert_eq!(arg_str(&packed, &["chatId"], 1).unwrap(), "-100999");
        assert_eq!(arg_i64(&packed, &["limit"], 2), Some(50));
        assert_eq!(arg_bool(&packed, &["pinned"], 3), Some(true));
        assert_eq!(arg_str_vec(&packed, &["tags"], 4), vec!["a", "b"]);

        let positional = json!(["acc_1", "chat_2", 25, false]);
        assert_eq!(arg_str(&positional, &["accountId"], 0).unwrap(), "acc_1");
        assert_eq!(arg_str(&positional, &["chatId"], 1).unwrap(), "chat_2");
        assert_eq!(arg_u64(&positional, &["limit"], 2), Some(25));
        assert_eq!(arg_bool(&positional, &["pinned"], 3), Some(false));

        let direct_obj = json!({ "accountId": "777", "query": "hello" });
        assert_eq!(arg_str(&direct_obj, &["accountId"], 0).unwrap(), "777");
        assert_eq!(arg_str(&direct_obj, &["query"], 1).unwrap(), "hello");
    }

    #[test]
    fn test_extract_raw_rpc_params_preserves_sibling_fields() {
        // Pure { accountId, params } unwraps inner params object
        let wrapped = json!([{ "accountId": "1001", "params": { "peer": "me", "limit": 20 } }]);
        let unwrapped = extract_raw_rpc_params(&wrapped);
        assert_eq!(unwrapped, json!({ "peer": "me", "limit": 20 }));

        // Sibling fields like botId + customMethod + params must NOT drop sibling fields
        let webview_call = json!([{
            "accountId": "1001",
            "botId": "999",
            "customMethod": "getStatus",
            "params": { "foo": "bar" }
        }]);
        let extracted = extract_raw_rpc_params(&webview_call);
        assert_eq!(extracted["botId"], json!("999"));
        assert_eq!(extracted["customMethod"], json!("getStatus"));
        assert_eq!(extracted["params"], json!({ "foo": "bar" }));
        assert!(extracted.get("accountId").is_none());

        // Sibling fields like call + joinAs + params must NOT drop call/joinAs
        let call_join = json!([{
            "account_id": "1001",
            "call": { "id": "12", "accessHash": "34" },
            "joinAs": "me",
            "params": { "transport": "webrtc" }
        }]);
        let extracted_call = extract_raw_rpc_params(&call_join);
        assert_eq!(extracted_call["call"], json!({ "id": "12", "accessHash": "34" }));
        assert_eq!(extracted_call["joinAs"], json!("me"));
        assert_eq!(extracted_call["params"], json!({ "transport": "webrtc" }));
        assert!(extracted_call.get("account_id").is_none());
    }
}
