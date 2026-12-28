use crate::mtproto::client_pool::MtprotoPool;
use crate::mtproto::mappers;
use crate::mtproto::raw_rpc::{TlFunctionMeta, TlParamKind};
use crate::mtproto::session::GuidegramSqliteSession;
use base64::engine::general_purpose::{STANDARD as BASE64, URL_SAFE_NO_PAD};
use base64::Engine as _;
use grammers_session::types::PeerKind;
use serde_json::{json, Map, Value};
use std::collections::{HashMap, HashSet};
use std::sync::OnceLock;

static API_TL_RAW: &str = include_str!("../../tl/api.tl");

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum SchemaFieldKind {
    Peer,
    User,
    Channel,
    Bytes,
    Int64,
    Int32,
    Bool,
    Flag,
    String,
    Other,
}

#[derive(Debug, Clone)]
struct SchemaField {
    snake_name: String,
    camel_name: String,
    kind: SchemaFieldKind,
    is_optional: bool,
    is_vec: bool,
}

#[derive(Debug, Clone)]
struct SchemaConstructor {
    tl_name: String,
    variant_name: String,
    is_unit: bool,
    fields: Vec<SchemaField>,
}

struct TlSchemaIndex {
    by_tl_name: HashMap<String, SchemaConstructor>,
    by_lower_name: HashMap<String, String>,
    by_variant: HashMap<String, Vec<String>>,
}

static SCHEMA_INDEX: OnceLock<TlSchemaIndex> = OnceLock::new();

fn schema_index() -> &'static TlSchemaIndex {
    SCHEMA_INDEX.get_or_init(|| parse_api_tl_schema(API_TL_RAW))
}

fn rusty_type_name(name: &str) -> String {
    enum Casing {
        Upper,
        Lower,
        Preserve,
    }

    let name = match name.rfind('.') {
        Some(pos) => &name[pos + 1..],
        None => name,
    };

    let mut result = String::with_capacity(name.len());
    name.chars().fold(Casing::Upper, |casing, c| {
        if c == '_' {
            return Casing::Upper;
        }
        match casing {
            Casing::Upper => {
                result.push(c.to_ascii_uppercase());
                Casing::Lower
            }
            Casing::Lower => {
                result.push(c.to_ascii_lowercase());
                if c.is_ascii_uppercase() {
                    Casing::Lower
                } else {
                    Casing::Preserve
                }
            }
            Casing::Preserve => {
                result.push(c);
                if c.is_ascii_uppercase() {
                    Casing::Lower
                } else {
                    Casing::Preserve
                }
            }
        }
    });
    result
}

fn grammers_variant_name(ctor_name: &str, return_type: &str) -> String {
    let name = rusty_type_name(ctor_name);
    let ty_name = rusty_type_name(return_type);

    let variant = if name.starts_with(&ty_name) {
        &name[ty_name.len()..]
    } else {
        &name
    };

    let resolved = match variant {
        "Self" => {
            &name[name
                .as_bytes()
                .iter()
                .take(name.len() - variant.len())
                .rposition(|c| c.is_ascii_uppercase())
                .unwrap_or(0)..]
        }
        _ if variant.chars().all(char::is_numeric) => {
            &name[name
                .as_bytes()
                .iter()
                .rposition(|c| c.is_ascii_uppercase())
                .unwrap_or(0)..]
        }
        _ => variant,
    };

    resolved.to_string()
}

pub fn camel_to_snake(input: &str) -> String {
    if input == "self" {
        return "is_self".to_string();
    }
    let chars: Vec<char> = input.chars().collect();
    let mut out = String::with_capacity(input.len() + 6);
    for (i, &c) in chars.iter().enumerate() {
        if c == '-' {
            out.push('_');
            continue;
        }
        if c.is_ascii_uppercase() {
            let prev = if i > 0 { Some(chars[i - 1]) } else { None };
            let next = chars.get(i + 1).copied();
            if let Some(p) = prev {
                let split_acronym = p.is_ascii_uppercase()
                    && next.is_some_and(|n| n.is_ascii_lowercase())
                    && !(p == 'I' && c == 'D' && next == Some('s'));
                if p.is_ascii_lowercase() || p.is_ascii_digit() || split_acronym {
                    out.push('_');
                }
            }
            out.push(c.to_ascii_lowercase());
        } else {
            out.push(c);
        }
    }
    out
}

fn snake_to_camel(snake: &str) -> String {
    let mut out = String::with_capacity(snake.len());
    for (idx, part) in snake.split('_').enumerate() {
        if part.is_empty() {
            continue;
        }
        if idx == 0 {
            out.push_str(part);
        } else {
            let mut chars = part.chars();
            if let Some(first) = chars.next() {
                out.push(first.to_ascii_uppercase());
                out.extend(chars);
            }
        }
    }
    out
}

fn classify_tl_type(raw_ty: &str) -> (SchemaFieldKind, bool, bool) {
    let (is_optional, inner_ty) = if let Some((_flag, rest)) = raw_ty.split_once('?') {
        (true, rest.trim())
    } else {
        (false, raw_ty.trim())
    };

    if is_optional && inner_ty == "true" {
        return (SchemaFieldKind::Flag, false, false);
    }

    let (is_vec, elem_ty) = if let Some(inner) = inner_ty
        .strip_prefix("Vector<")
        .and_then(|s| s.strip_suffix('>'))
    {
        (true, inner.trim())
    } else if let Some(inner) = inner_ty
        .strip_prefix("vector<")
        .and_then(|s| s.strip_suffix('>'))
    {
        (true, inner.trim())
    } else {
        (false, inner_ty)
    };

    let kind = match elem_ty {
        "InputPeer" => SchemaFieldKind::Peer,
        "InputUser" => SchemaFieldKind::User,
        "InputChannel" => SchemaFieldKind::Channel,
        "bytes" => SchemaFieldKind::Bytes,
        "long" => SchemaFieldKind::Int64,
        "int" => SchemaFieldKind::Int32,
        "Bool" | "true" => SchemaFieldKind::Bool,
        "string" => SchemaFieldKind::String,
        _ => SchemaFieldKind::Other,
    };

    (kind, is_optional, is_vec)
}

fn parse_api_tl_schema(raw: &str) -> TlSchemaIndex {
    let mut by_tl_name = HashMap::new();
    let mut by_lower_name = HashMap::new();
    let mut by_variant: HashMap<String, Vec<String>> = HashMap::new();
    let mut in_functions = false;

    for line in raw.lines() {
        let trimmed = line.trim();
        if trimmed.is_empty() || trimmed.starts_with("//") {
            continue;
        }
        if trimmed == "---functions---" {
            in_functions = true;
            continue;
        }
        if trimmed == "---types---" {
            in_functions = false;
            continue;
        }
        if in_functions {
            continue;
        }
        let Some(no_semi) = trimmed.strip_suffix(';') else {
            continue;
        };
        let Some((lhs, rhs)) = no_semi.split_once('=') else {
            continue;
        };
        let return_type = rhs.trim();
        let mut tokens = lhs.split_whitespace();
        let Some(head) = tokens.next() else {
            continue;
        };
        let tl_name = match head.split_once('#') {
            Some((n, _)) => n.trim(),
            None => head.trim(),
        };
        if tl_name.is_empty() {
            continue;
        }

        let mut param_count = 0usize;
        let mut fields = Vec::new();
        for tok in tokens {
            if tok.starts_with('{') || tok.ends_with('}') {
                continue;
            }
            let Some((pname, ptype)) = tok.split_once(':') else {
                continue;
            };
            param_count += 1;
            if ptype == "#" {
                continue;
            }
            let snake_name = if pname == "self" {
                "is_self".to_string()
            } else {
                pname.to_ascii_lowercase()
            };
            let camel_name = snake_to_camel(&snake_name);
            let (kind, is_optional, is_vec) = classify_tl_type(ptype);
            fields.push(SchemaField {
                snake_name,
                camel_name,
                kind,
                is_optional,
                is_vec,
            });
        }

        let variant_name = grammers_variant_name(tl_name, return_type);
        let ctor = SchemaConstructor {
            tl_name: tl_name.to_string(),
            variant_name: variant_name.clone(),
            is_unit: param_count == 0,
            fields,
        };
        by_lower_name.insert(tl_name.to_ascii_lowercase(), tl_name.to_string());
        by_variant
            .entry(variant_name)
            .or_default()
            .push(tl_name.to_string());
        by_tl_name.insert(tl_name.to_string(), ctor);
    }

    TlSchemaIndex {
        by_tl_name,
        by_lower_name,
        by_variant,
    }
}

pub fn decode_bytes_value(val: &Value) -> Result<Vec<u8>, String> {
    match val {
        Value::Array(arr) => {
            let mut out = Vec::with_capacity(arr.len());
            for v in arr {
                let n = v
                    .as_u64()
                    .ok_or_else(|| "Byte array elements must be integers 0..=255".to_string())?;
                if n > 255 {
                    return Err(format!("Byte value out of range: {n}"));
                }
                out.push(n as u8);
            }
            Ok(out)
        }
        Value::Object(obj) => {
            if let Some(Value::Array(data)) = obj.get("data") {
                return decode_bytes_value(&Value::Array(data.clone()));
            }
            Err("Invalid bytes object".to_string())
        }
        Value::String(s) => {
            let trimmed = s.trim();
            if trimmed.is_empty() {
                return Ok(Vec::new());
            }
            if let Some(h) = trimmed.strip_prefix("hex:") {
                return hex::decode(h.trim()).map_err(|e| format!("Invalid hex bytes: {e}"));
            }
            if let Some(b) = trimmed
                .strip_prefix("b64:")
                .or_else(|| trimmed.strip_prefix("base64:"))
            {
                return BASE64
                    .decode(b.trim())
                    .or_else(|_| URL_SAFE_NO_PAD.decode(b.trim()))
                    .map_err(|e| format!("Invalid base64 bytes: {e}"));
            }
            if trimmed.len() >= 2
                && trimmed.len() % 2 == 0
                && trimmed.chars().all(|c| c.is_ascii_hexdigit())
            {
                if let Ok(decoded) = hex::decode(trimmed) {
                    return Ok(decoded);
                }
            }
            if let Ok(decoded) = BASE64.decode(trimmed) {
                return Ok(decoded);
            }
            if let Ok(decoded) = URL_SAFE_NO_PAD.decode(trimmed) {
                return Ok(decoded);
            }
            Ok(trimmed.as_bytes().to_vec())
        }
        Value::Null => Ok(Vec::new()),
        _ => Err("Unsupported bytes value".to_string()),
    }
}

pub fn coerce_i64_value(val: &Value) -> Result<Value, String> {
    match val {
        Value::Number(n) => {
            if let Some(i) = n.as_i64() {
                Ok(Value::Number(i.into()))
            } else if let Some(u) = n.as_u64() {
                Ok(Value::Number((u as i64).into()))
            } else if let Some(f) = n.as_f64() {
                Ok(Value::Number((f as i64).into()))
            } else {
                Err("Invalid numeric i64 value".to_string())
            }
        }
        Value::String(s) => {
            let trimmed = s.trim();
            if trimmed.is_empty() {
                return Ok(json!(0));
            }
            let parsed = trimmed
                .parse::<i64>()
                .or_else(|_| trimmed.parse::<u64>().map(|u| u as i64))
                .map_err(|e| format!("Invalid i64 string '{trimmed}': {e}"))?;
            Ok(Value::Number(parsed.into()))
        }
        Value::Null => Ok(Value::Null),
        Value::Array(arr) => {
            let mut out = Vec::with_capacity(arr.len());
            for item in arr {
                out.push(coerce_i64_value(item)?);
            }
            Ok(Value::Array(out))
        }
        other => Ok(other.clone()),
    }
}

#[derive(Clone, Copy)]
pub enum PeerTargetKind {
    Peer,
    User,
    Channel,
}

fn peer_json_from_cached_sync(
    session: Option<&GuidegramSqliteSession>,
    raw_id: &str,
    target: PeerTargetKind,
    explicit_access_hash: Option<i64>,
) -> Option<Value> {
    let trimmed = raw_id.trim();
    if trimmed.is_empty() {
        return None;
    }
    if trimmed.eq_ignore_ascii_case("me") || trimmed.eq_ignore_ascii_case("self") {
        return Some(match target {
            PeerTargetKind::Peer => Value::String("PeerSelf".to_string()),
            PeerTargetKind::User => Value::String("UserSelf".to_string()),
            PeerTargetKind::Channel => Value::String("Empty".to_string()),
        });
    }

    let self_uid = session.and_then(|s| s.self_user_id());
    let pid = mappers::parse_peer_id_to_grammers(trimmed, self_uid)?;
    let cached_hash = explicit_access_hash.or_else(|| {
        session
            .and_then(|s| s.resolve_cached_peer_sync(pid))
            .and_then(|info| info.auth())
            .map(|a| a.hash())
    });

    match (target, pid.kind()) {
        (PeerTargetKind::Channel, PeerKind::Channel) | (PeerTargetKind::Peer, PeerKind::Channel) => {
            Some(json!({
                "Channel": {
                    "channel_id": pid.bare_id(),
                    "access_hash": cached_hash.unwrap_or(0),
                }
            }))
        }
        (PeerTargetKind::Peer, PeerKind::Chat) => Some(json!({
            "Chat": {
                "chat_id": pid.bare_id(),
            }
        })),
        (PeerTargetKind::User, PeerKind::User) | (PeerTargetKind::Peer, PeerKind::User) => {
            Some(json!({
                "User": {
                    "user_id": pid.bare_id(),
                    "access_hash": cached_hash.unwrap_or(0),
                }
            }))
        }
        (PeerTargetKind::Channel, _) => Some(json!({
            "Channel": {
                "channel_id": pid.bare_id(),
                "access_hash": cached_hash.unwrap_or(0),
            }
        })),
        (PeerTargetKind::User, _) => Some(json!({
            "User": {
                "user_id": pid.bare_id(),
                "access_hash": cached_hash.unwrap_or(0),
            }
        })),
    }
}

pub fn resolve_peer_value_sync(
    session: Option<&GuidegramSqliteSession>,
    val: &Value,
    target: PeerTargetKind,
) -> Result<Value, String> {
    match val {
        Value::Null => Ok(match target {
            PeerTargetKind::Peer | PeerTargetKind::User | PeerTargetKind::Channel => {
                Value::String("Empty".to_string())
            }
        }),
        Value::String(s) => {
            let t = s.trim();
            if matches!(
                t,
                "PeerSelf" | "UserSelf" | "Empty" | "InputPeerEmpty" | "InputUserEmpty" | "InputChannelEmpty"
            ) {
                let normalized = match t {
                    "InputPeerEmpty" | "InputUserEmpty" | "InputChannelEmpty" => "Empty",
                    other => other,
                };
                return Ok(Value::String(normalized.to_string()));
            }
            if let Some(resolved) = peer_json_from_cached_sync(session, t, target, None) {
                return Ok(resolved);
            }
            Err(format!("Unable to resolve peer '{t}' synchronously"))
        }
        Value::Number(n) => {
            let s = n.to_string();
            peer_json_from_cached_sync(session, &s, target, None)
                .ok_or_else(|| format!("Invalid numeric peer '{s}'"))
        }
        Value::Object(obj) => {
            if let Some(Value::String(ctor)) = obj.get("_") {
                match ctor.as_str() {
                    "inputPeerSelf" => return Ok(Value::String("PeerSelf".to_string())),
                    "inputUserSelf" => return Ok(Value::String("UserSelf".to_string())),
                    "inputPeerEmpty" | "inputUserEmpty" | "inputChannelEmpty" => {
                        return Ok(Value::String("Empty".to_string()))
                    }
                    "inputPeerUser" | "inputUser" => {
                        let uid = obj
                            .get("user_id")
                            .or_else(|| obj.get("userId"))
                            .and_then(|v| coerce_i64_value(v).ok())
                            .and_then(|v| v.as_i64())
                            .unwrap_or(0);
                        let ah = obj
                            .get("access_hash")
                            .or_else(|| obj.get("accessHash"))
                            .and_then(|v| coerce_i64_value(v).ok())
                            .and_then(|v| v.as_i64())
                            .unwrap_or(0);
                        return Ok(json!({ "User": { "user_id": uid, "access_hash": ah } }));
                    }
                    "inputPeerChannel" | "inputChannel" => {
                        let cid = obj
                            .get("channel_id")
                            .or_else(|| obj.get("channelId"))
                            .and_then(|v| coerce_i64_value(v).ok())
                            .and_then(|v| v.as_i64())
                            .unwrap_or(0);
                        let ah = obj
                            .get("access_hash")
                            .or_else(|| obj.get("accessHash"))
                            .and_then(|v| coerce_i64_value(v).ok())
                            .and_then(|v| v.as_i64())
                            .unwrap_or(0);
                        return Ok(json!({ "Channel": { "channel_id": cid, "access_hash": ah } }));
                    }
                    "inputPeerChat" => {
                        let cid = obj
                            .get("chat_id")
                            .or_else(|| obj.get("chatId"))
                            .and_then(|v| coerce_i64_value(v).ok())
                            .and_then(|v| v.as_i64())
                            .unwrap_or(0);
                        return Ok(json!({ "Chat": { "chat_id": cid } }));
                    }
                    _ => {}
                }
            }

            if obj.contains_key("User")
                || obj.contains_key("Channel")
                || obj.contains_key("Chat")
            {
                return Ok(Value::Object(obj.clone()));
            }

            let explicit_hash = obj
                .get("access_hash")
                .or_else(|| obj.get("accessHash"))
                .and_then(|v| coerce_i64_value(v).ok())
                .and_then(|v| v.as_i64());

            if let Some(pid_val) = obj
                .get("peerId")
                .or_else(|| obj.get("peer_id"))
                .or_else(|| obj.get("id"))
                .or_else(|| obj.get("userId"))
                .or_else(|| obj.get("user_id"))
                .or_else(|| obj.get("channelId"))
                .or_else(|| obj.get("channel_id"))
                .or_else(|| obj.get("chatId"))
                .or_else(|| obj.get("chat_id"))
            {
                let pid_str = match pid_val {
                    Value::String(s) => s.clone(),
                    Value::Number(n) => n.to_string(),
                    _ => String::new(),
                };
                if let Some(resolved) =
                    peer_json_from_cached_sync(session, &pid_str, target, explicit_hash)
                {
                    return Ok(resolved);
                }
            }

            Err(format!("Unable to resolve peer object: {val}"))
        }
        Value::Array(arr) => {
            let mut out = Vec::with_capacity(arr.len());
            for item in arr {
                out.push(resolve_peer_value_sync(session, item, target)?);
            }
            Ok(Value::Array(out))
        }
        _ => Err(format!("Unsupported peer value: {val}")),
    }
}

async fn resolve_peer_value_async(
    pool: &MtprotoPool,
    account_id: &str,
    session: Option<&GuidegramSqliteSession>,
    val: &Value,
    target: PeerTargetKind,
) -> Result<Value, String> {
    if let Value::Array(arr) = val {
        let mut out = Vec::with_capacity(arr.len());
        for item in arr {
            out.push(
                Box::pin(resolve_peer_value_async(
                    pool, account_id, session, item, target,
                ))
                .await?,
            );
        }
        return Ok(Value::Array(out));
    }

    if let Ok(sync_val) = resolve_peer_value_sync(session, val, target) {
        // If sync produced an object with access_hash == 0 and we have a connected pool, try resolving via pool
        let needs_network = match &sync_val {
            Value::Object(map) => map
                .values()
                .next()
                .and_then(|v| v.get("access_hash"))
                .and_then(|h| h.as_i64())
                == Some(0),
            _ => false,
        };
        if !needs_network {
            return Ok(sync_val);
        }
    }

    let raw_str = match val {
        Value::String(s) => s.trim().to_string(),
        Value::Number(n) => n.to_string(),
        Value::Object(obj) => obj
            .get("peerId")
            .or_else(|| obj.get("id"))
            .or_else(|| obj.get("username"))
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string(),
        _ => String::new(),
    };

    if !raw_str.is_empty() && pool.get_connected_client(account_id).is_ok() {
        match target {
            PeerTargetKind::Peer => {
                if let Ok(ip) = pool.resolve_input_peer(account_id, &raw_str).await {
                    if let Ok(v) = serde_json::to_value(&ip) {
                        return Ok(v);
                    }
                }
            }
            PeerTargetKind::User => {
                if let Ok(iu) = pool.resolve_input_user(account_id, &raw_str).await {
                    if let Ok(v) = serde_json::to_value(&iu) {
                        return Ok(v);
                    }
                }
            }
            PeerTargetKind::Channel => {
                if let Ok(ic) = pool.resolve_input_channel(account_id, &raw_str).await {
                    if let Ok(v) = serde_json::to_value(&ic) {
                        return Ok(v);
                    }
                }
            }
        }
    }

    resolve_peer_value_sync(session, val, target)
}

fn normalize_nested_value_sync(
    session: Option<&GuidegramSqliteSession>,
    val: Value,
    hint_kind: Option<SchemaFieldKind>,
    hint_is_vec: bool,
) -> Result<Value, String> {
    if hint_is_vec {
        return match val {
            Value::Null => Ok(Value::Null),
            Value::Array(arr) => {
                let mut out = Vec::with_capacity(arr.len());
                for item in arr {
                    out.push(normalize_nested_value_sync(session, item, hint_kind, false)?);
                }
                Ok(Value::Array(out))
            }
            single => Ok(Value::Array(vec![normalize_nested_value_sync(
                session, single, hint_kind, false,
            )?])),
        };
    }

    if let Some(kind) = hint_kind {
        match kind {
            SchemaFieldKind::Peer => {
                if !val.is_null() {
                    return resolve_peer_value_sync(session, &val, PeerTargetKind::Peer);
                }
                return Ok(Value::Null);
            }
            SchemaFieldKind::User => {
                if !val.is_null() {
                    return resolve_peer_value_sync(session, &val, PeerTargetKind::User);
                }
                return Ok(Value::Null);
            }
            SchemaFieldKind::Channel => {
                if !val.is_null() {
                    return resolve_peer_value_sync(session, &val, PeerTargetKind::Channel);
                }
                return Ok(Value::Null);
            }
            SchemaFieldKind::Bytes => {
                if val.is_null() {
                    return Ok(Value::Null);
                }
                if let Value::Array(ref arr) = val {
                    if arr.first().is_some_and(|x| x.is_string() || x.is_array()) {
                        let mut out = Vec::with_capacity(arr.len());
                        for item in arr {
                            let bytes = decode_bytes_value(item)?;
                            out.push(Value::Array(
                                bytes.into_iter().map(Value::from).collect(),
                            ));
                        }
                        return Ok(Value::Array(out));
                    }
                }
                let bytes = decode_bytes_value(&val)?;
                return Ok(Value::Array(
                    bytes.into_iter().map(Value::from).collect(),
                ));
            }
            SchemaFieldKind::Int64 => return coerce_i64_value(&val),
            SchemaFieldKind::Flag | SchemaFieldKind::Bool => {
                return Ok(match val {
                    Value::Null => Value::Null,
                    Value::Bool(b) => Value::Bool(b),
                    Value::Number(n) => Value::Bool(n.as_i64().unwrap_or(0) != 0),
                    Value::String(s) => Value::Bool(s == "true" || s == "1"),
                    other => other,
                });
            }
            SchemaFieldKind::Int32 => {
                return Ok(match val {
                    Value::String(s) => s
                        .trim()
                        .parse::<i32>()
                        .map(|n| Value::Number(n.into()))
                        .unwrap_or(Value::String(s)),
                    Value::Array(arr) => Value::Array(
                        arr.into_iter()
                            .map(|item| match item {
                                Value::String(s) => s
                                    .trim()
                                    .parse::<i32>()
                                    .map(|n| Value::Number(n.into()))
                                    .unwrap_or(Value::String(s)),
                                other => other,
                            })
                            .collect(),
                    ),
                    other => other,
                });
            }
            SchemaFieldKind::String | SchemaFieldKind::Other => {}
        }
    }

    match val {
        Value::Array(arr) => {
            let mut out = Vec::with_capacity(arr.len());
            for item in arr {
                out.push(normalize_nested_value_sync(session, item, None, false)?);
            }
            Ok(Value::Array(out))
        }
        Value::Object(mut obj) => {
            if let Some(ctor_val) = obj.remove("_") {
                if let Some(ctor_name) = ctor_val.as_str() {
                    return normalize_mtcute_object_sync(session, ctor_name, obj);
                }
            }
            let mut out = Map::with_capacity(obj.len());
            for (k, v) in obj {
                let snake_k = if k.chars().next().is_some_and(|c| c.is_ascii_uppercase()) {
                    k
                } else {
                    camel_to_snake(&k)
                };
                out.insert(snake_k, normalize_nested_value_sync(session, v, None, false)?);
            }
            Ok(Value::Object(out))
        }
        other => Ok(other),
    }
}

fn normalize_mtcute_object_sync(
    session: Option<&GuidegramSqliteSession>,
    ctor_name: &str,
    obj: Map<String, Value>,
) -> Result<Value, String> {
    let idx = schema_index();
    let resolved_name = idx
        .by_tl_name
        .get(ctor_name)
        .map(|c| c.tl_name.as_str())
        .or_else(|| {
            idx.by_lower_name
                .get(&ctor_name.to_ascii_lowercase())
                .map(|s| s.as_str())
        });

    if let Some(name) = resolved_name {
        let ctor = &idx.by_tl_name[name];
        if ctor.is_unit {
            return Ok(Value::String(ctor.variant_name.clone()));
        }

        let mut field_map: HashMap<&str, &SchemaField> = HashMap::new();
        for f in &ctor.fields {
            field_map.insert(f.snake_name.as_str(), f);
            field_map.insert(f.camel_name.as_str(), f);
        }

        let mut inner = Map::new();
        for (k, v) in obj {
            let f_meta = field_map.get(k.as_str()).copied().or_else(|| {
                let snake = camel_to_snake(&k);
                field_map.get(snake.as_str()).copied()
            });
            let (snake_k, kind, is_vec) = match f_meta {
                Some(f) => (f.snake_name.clone(), Some(f.kind), f.is_vec),
                None => (camel_to_snake(&k), None, false),
            };
            let norm_v = if v.is_null() {
                Value::Null
            } else {
                normalize_nested_value_sync(session, v, kind, is_vec)?
            };
            inner.insert(snake_k, norm_v);
        }

        for f in &ctor.fields {
            if !inner.contains_key(&f.snake_name) {
                if f.kind == SchemaFieldKind::Flag {
                    inner.insert(f.snake_name.clone(), Value::Bool(false));
                } else if f.is_optional {
                    inner.insert(f.snake_name.clone(), Value::Null);
                }
            } else if f.kind == SchemaFieldKind::Flag && inner.get(&f.snake_name) == Some(&Value::Null)
            {
                inner.insert(f.snake_name.clone(), Value::Bool(false));
            }
        }

        let mut wrapper = Map::new();
        wrapper.insert(ctor.variant_name.clone(), Value::Object(inner));
        return Ok(Value::Object(wrapper));
    }

    // Fallback if constructor wasn't found in api.tl
    let variant = rusty_type_name(ctor_name);
    if obj.is_empty() {
        Ok(Value::String(variant))
    } else {
        let mut inner = Map::new();
        for (k, v) in obj {
            inner.insert(
                camel_to_snake(&k),
                normalize_nested_value_sync(session, v, None, false)?,
            );
        }
        let mut wrapper = Map::new();
        wrapper.insert(variant, Value::Object(inner));
        Ok(Value::Object(wrapper))
    }
}

fn param_kind_to_schema_kind(kind: TlParamKind) -> SchemaFieldKind {
    match kind {
        TlParamKind::Peer => SchemaFieldKind::Peer,
        TlParamKind::User => SchemaFieldKind::User,
        TlParamKind::Channel => SchemaFieldKind::Channel,
        TlParamKind::Bytes => SchemaFieldKind::Bytes,
        TlParamKind::Int64 => SchemaFieldKind::Int64,
        TlParamKind::Int32 => SchemaFieldKind::Int32,
        TlParamKind::Bool => SchemaFieldKind::Bool,
        TlParamKind::Flag => SchemaFieldKind::Flag,
        TlParamKind::String => SchemaFieldKind::String,
        TlParamKind::Other => SchemaFieldKind::Other,
    }
}

/// Pure synchronous normalization entrypoint (used both by unit tests and as the core pass
/// before optional async peer resolution in `normalize_rpc_params`).
pub fn normalize_rpc_params_sync(
    session: Option<&GuidegramSqliteSession>,
    meta: &TlFunctionMeta,
    params_json: Value,
) -> Result<Value, String> {
    let mut input_obj = match params_json {
        Value::Null => Map::new(),
        Value::Object(map) => map,
        other => {
            return Err(format!(
                "RPC params for {} must be a JSON object, got {other}",
                meta.tl_name
            ));
        }
    };
    input_obj.remove("_");

    let mut spec_by_name: HashMap<&str, &crate::mtproto::raw_rpc::TlParamSpec> = HashMap::new();
    for p in meta.params {
        spec_by_name.insert(p.snake_name, p);
        spec_by_name.insert(p.camel_name, p);
    }

    // Map common convenience aliases (peerId -> peer, channelId -> channel, userId/userIdId -> user_id/id, botId -> bot/user_id)
    if !input_obj.contains_key("peer") && !input_obj.contains_key("peer_id") {
        if let Some(p) = spec_by_name.get("peer") {
            if p.kind == TlParamKind::Peer {
                if let Some(alias) = input_obj.remove("peerId") {
                    input_obj.insert("peer".to_string(), alias);
                } else if let Some(alias) = input_obj.remove("chatId") {
                    input_obj.insert("peer".to_string(), alias);
                }
            }
        }
    }
    if !input_obj.contains_key("channel") && spec_by_name.contains_key("channel") {
        if let Some(alias) = input_obj.remove("channelId") {
            input_obj.insert("channel".to_string(), alias);
        }
    }
    if !input_obj.contains_key("user_id") && !input_obj.contains_key("userId") {
        if let Some(p) = spec_by_name.get("user_id") {
            if p.kind == TlParamKind::User {
                if let Some(alias) = input_obj.remove("userIdId") {
                    input_obj.insert("user_id".to_string(), alias);
                }
            }
        }
    }
    if !input_obj.contains_key("id") {
        if let Some(p) = spec_by_name.get("id") {
            if p.kind == TlParamKind::User {
                if let Some(alias) = input_obj.remove("userId") {
                    input_obj.insert("id".to_string(), alias);
                } else if let Some(alias) = input_obj.remove("userIdId") {
                    input_obj.insert("id".to_string(), alias);
                }
            }
        }
    }
    if !input_obj.contains_key("bot") {
        if let Some(p) = spec_by_name.get("bot") {
            if p.kind == TlParamKind::User {
                if let Some(alias) = input_obj.remove("botId") {
                    input_obj.insert("bot".to_string(), alias);
                }
            }
        } else if !input_obj.contains_key("user_id") && !input_obj.contains_key("userId") {
            if let Some(p) = spec_by_name.get("user_id") {
                if p.kind == TlParamKind::User {
                    if let Some(alias) = input_obj.remove("botId") {
                        input_obj.insert("user_id".to_string(), alias);
                    }
                }
            }
        }
    }

    let mut out = Map::new();
    for (k, v) in input_obj {
        let spec = spec_by_name.get(k.as_str()).copied().or_else(|| {
            let snake = camel_to_snake(&k);
            spec_by_name.get(snake.as_str()).copied()
        });
        let (snake_k, hint_kind, hint_is_vec) = match spec {
            Some(s) => (
                s.snake_name.to_string(),
                Some(param_kind_to_schema_kind(s.kind)),
                s.is_vec,
            ),
            None => (camel_to_snake(&k), None, false),
        };
        let norm_v = if v.is_null() {
            Value::Null
        } else {
            normalize_nested_value_sync(session, v, hint_kind, hint_is_vec)?
        };
        out.insert(snake_k, norm_v);
    }

    // Fill missing Flag/Option/standard pagination/hash defaults required by grammers_tl_types serde
    let idx = schema_index();
    let fn_optional_set: HashSet<&str> = find_function_optional_fields(meta.tl_name);
    for p in meta.params {
        if !out.contains_key(p.snake_name) {
            if p.kind == TlParamKind::Flag {
                out.insert(p.snake_name.to_string(), Value::Bool(false));
            } else if fn_optional_set.contains(p.snake_name) {
                out.insert(p.snake_name.to_string(), Value::Null);
            } else if p.snake_name == "hash"
                || p.snake_name == "offset_id"
                || p.snake_name == "offset_date"
                || p.snake_name == "add_offset"
                || p.snake_name == "max_id"
                || p.snake_name == "min_id"
            {
                let default_val = if p.is_vec {
                    json!([])
                } else {
                    match p.kind {
                        TlParamKind::Int64 | TlParamKind::Int32 => json!(0),
                        TlParamKind::Bytes => json!([]),
                        TlParamKind::String => json!(""),
                        _ => continue,
                    }
                };
                out.insert(p.snake_name.to_string(), default_val);
            } else if p.snake_name == "random_id" {
                let make_random = |kind: TlParamKind| -> Option<Value> {
                    match kind {
                        TlParamKind::Int64 => Some(json!(rand::random::<i64>().abs().max(1))),
                        TlParamKind::Int32 => Some(json!(rand::random::<i32>().abs().max(1))),
                        TlParamKind::Bytes => {
                            let bytes: [u8; 8] = rand::random();
                            Some(json!(bytes.to_vec()))
                        }
                        TlParamKind::String => Some(json!(rand::random::<u64>().to_string())),
                        _ => None,
                    }
                };
                if p.is_vec {
                    let count = out
                        .get("id")
                        .and_then(|v| v.as_array())
                        .map(|a| a.len().max(1))
                        .unwrap_or(1);
                    let mut vals = Vec::with_capacity(count);
                    for _ in 0..count {
                        if let Some(v) = make_random(p.kind) {
                            vals.push(v);
                        }
                    }
                    if vals.len() == count {
                        out.insert(p.snake_name.to_string(), Value::Array(vals));
                    }
                } else if let Some(v) = make_random(p.kind) {
                    out.insert(p.snake_name.to_string(), v);
                }
            }
        } else if p.kind == TlParamKind::Flag && out.get(p.snake_name) == Some(&Value::Null) {
            out.insert(p.snake_name.to_string(), Value::Bool(false));
        }
    }
    let _ = idx;

    Ok(Value::Object(out))
}

static FUNCTION_OPTIONAL_FIELDS: OnceLock<HashMap<String, HashSet<String>>> = OnceLock::new();

fn function_optional_map() -> &'static HashMap<String, HashSet<String>> {
    FUNCTION_OPTIONAL_FIELDS.get_or_init(|| {
        let mut map = HashMap::new();
        let mut in_functions = false;
        for line in API_TL_RAW.lines() {
            let trimmed = line.trim();
            if trimmed.is_empty() || trimmed.starts_with("//") {
                continue;
            }
            if trimmed == "---functions---" {
                in_functions = true;
                continue;
            }
            if trimmed == "---types---" {
                in_functions = false;
                continue;
            }
            if !in_functions {
                continue;
            }
            let Some(no_semi) = trimmed.strip_suffix(';') else {
                continue;
            };
            let Some((lhs, _)) = no_semi.split_once('=') else {
                continue;
            };
            let mut tokens = lhs.split_whitespace();
            let Some(head) = tokens.next() else {
                continue;
            };
            let tl_name = head.split_once('#').map(|(n, _)| n).unwrap_or(head).trim();
            let mut opt_set = HashSet::new();
            for tok in tokens {
                if let Some((pname, ptype)) = tok.split_once(':') {
                    if let Some((_flag, rest)) = ptype.split_once('?') {
                        if rest.trim() != "true" {
                            let snake = if pname == "self" {
                                "is_self".to_string()
                            } else {
                                pname.to_ascii_lowercase()
                            };
                            opt_set.insert(snake);
                        }
                    }
                }
            }
            map.insert(tl_name.to_string(), opt_set);
        }
        map
    })
}

fn find_function_optional_fields(tl_name: &str) -> HashSet<&'static str> {
    let map = function_optional_map();
    match map.get(tl_name) {
        Some(set) => set.iter().map(|s| s.as_str()).collect(),
        None => HashSet::new(),
    }
}

/// Async normalization entrypoint: resolves `@username` / uncached peers via `MtprotoPool`
/// when connected, and delegates all schema/tag/bytes/i64 rules to the schema normalizer.
pub async fn normalize_rpc_params(
    pool: &MtprotoPool,
    account_id: &str,
    meta: &TlFunctionMeta,
    params_json: Value,
) -> Result<Value, String> {
    let session = pool.get_session(account_id).ok();
    let sess_ref = session.as_deref();

    let mut pre_map = match &params_json {
        Value::Object(m) => m.clone(),
        Value::Null => Map::new(),
        other => {
            return Err(format!(
                "RPC params for {} must be a JSON object, got {other}",
                meta.tl_name
            ));
        }
    };

    // Async resolve any @username / uncached top-level peer parameters first
    for p in meta.params {
        let target = match p.kind {
            TlParamKind::Peer => Some(PeerTargetKind::Peer),
            TlParamKind::User => Some(PeerTargetKind::User),
            TlParamKind::Channel => Some(PeerTargetKind::Channel),
            _ => None,
        };
        let Some(target_kind) = target else {
            continue;
        };

        let matched_key = if pre_map.contains_key(p.snake_name) {
            Some(p.snake_name.to_string())
        } else if pre_map.contains_key(p.camel_name) {
            Some(p.camel_name.to_string())
        } else if p.snake_name == "peer" && pre_map.contains_key("peerId") {
            Some("peerId".to_string())
        } else if p.snake_name == "peer" && pre_map.contains_key("chatId") {
            Some("chatId".to_string())
        } else if p.snake_name == "channel" && pre_map.contains_key("channelId") {
            Some("channelId".to_string())
        } else if p.snake_name == "user_id" && p.kind == TlParamKind::User && pre_map.contains_key("userIdId") {
            Some("userIdId".to_string())
        } else if p.snake_name == "user_id" && p.kind == TlParamKind::User && pre_map.contains_key("botId") {
            Some("botId".to_string())
        } else if p.snake_name == "bot" && p.kind == TlParamKind::User && pre_map.contains_key("botId") {
            Some("botId".to_string())
        } else if p.snake_name == "id"
            && p.kind == TlParamKind::User
            && pre_map.contains_key("userId")
        {
            Some("userId".to_string())
        } else if p.snake_name == "id"
            && p.kind == TlParamKind::User
            && pre_map.contains_key("userIdId")
        {
            Some("userIdId".to_string())
        } else {
            None
        };

        if let Some(key) = matched_key {
            if let Some(raw_val) = pre_map.get(&key).cloned() {
                if !raw_val.is_null() {
                    if let Ok(resolved) =
                        resolve_peer_value_async(pool, account_id, sess_ref, &raw_val, target_kind)
                            .await
                    {
                        pre_map.insert(key, resolved);
                    }
                }
            }
        }
    }

    normalize_rpc_params_sync(sess_ref, meta, Value::Object(pre_map))
}

fn should_stringify_i64_snake(k: &str) -> bool {
    matches!(
        k,
        "access_hash"
            | "query_id"
            | "grouped_id"
            | "random_id"
            | "form_id"
            | "gift_id"
            | "saved_id"
            | "document_id"
            | "thumb_document_id"
            | "photo_id"
            | "background_emoji_id"
            | "personal_channel_id"
            | "linked_monoforum_id"
            | "linked_chat_id"
            | "call_id"
            | "hash"
            | "user_id"
            | "channel_id"
            | "chat_id"
            | "bot_id"
            | "migrated_from_chat_id"
    )
}

fn should_stringify_i64(key: Option<&str>, n: i64) -> bool {
    if n.abs() > 9_007_199_254_740_991 {
        return true;
    }
    let Some(k) = key else {
        return false;
    };
    if should_stringify_i64_snake(k) {
        return true;
    }
    if k.bytes().any(|b| b.is_ascii_uppercase()) {
        let snake = camel_to_snake(k);
        return should_stringify_i64_snake(&snake);
    }
    false
}

fn resolve_tl_tag_for_variant(variant_name: &str, obj: &Map<String, Value>) -> String {
    let idx = schema_index();
    let Some(candidates) = idx.by_variant.get(variant_name) else {
        return variant_name.to_string();
    };
    if candidates.len() == 1 {
        return candidates[0].clone();
    }
    // Disambiguate by matching serialized field names (both snake_case and camelCase),
    // penalizing unknown keys in `obj`, missing required fields, and preferring constructors
    // whose discriminating stem field is present in `obj` (with -fields.len() tie-break).
    let variant_lower = variant_name.to_ascii_lowercase();
    let mut best_name: Option<&str> = None;
    let mut best_score = i64::MIN;
    for cand in candidates {
        if let Some(ctor) = idx.by_tl_name.get(cand) {
            let matched = ctor
                .fields
                .iter()
                .filter(|f| obj.contains_key(&f.snake_name) || obj.contains_key(&f.camel_name))
                .count();
            if matched == 0 && !obj.is_empty() {
                continue;
            }
            let extra_unknown = obj
                .keys()
                .filter(|k| {
                    k.as_str() != "_"
                        && !ctor
                            .fields
                            .iter()
                            .any(|f| f.snake_name == **k || f.camel_name == **k)
                })
                .count();
            let missing_required = ctor
                .fields
                .iter()
                .filter(|f| {
                    !f.is_optional
                        && f.kind != SchemaFieldKind::Flag
                        && !obj.contains_key(&f.snake_name)
                        && !obj.contains_key(&f.camel_name)
                })
                .count();

            let short_lower = ctor
                .tl_name
                .rsplit('.')
                .next()
                .unwrap_or(&ctor.tl_name)
                .to_ascii_lowercase();
            let stem = short_lower
                .strip_suffix(&variant_lower)
                .unwrap_or(&short_lower);
            let mut name_affinity: i64 = 0;
            if !stem.is_empty() {
                for f in &ctor.fields {
                    if f.snake_name == stem {
                        let present =
                            obj.contains_key(&f.snake_name) || obj.contains_key(&f.camel_name);
                        if present {
                            name_affinity += 1;
                        } else if !f.is_optional && f.kind != SchemaFieldKind::Flag {
                            name_affinity -= 1;
                        }
                    }
                }
            }

            let score = (matched as i64) * 100
                - (extra_unknown as i64) * 80
                - (missing_required as i64) * 30
                + name_affinity * 40
                - (ctor.fields.len() as i64);

            if score > best_score {
                best_score = score;
                best_name = Some(cand.as_str());
            }
        }
    }
    best_name.unwrap_or(variant_name).to_string()
}

/// Normalizes `grammers_tl_types` serialized JSON back into `@mtcute`/frontend-compatible JSON:
/// - Unwraps externally-tagged enum objects `{"Variant": { ...fields... }}` into `{ "_": "tlTag", ...fields... }`
/// - Stringifies 64-bit IDs/hashes where appropriate while preserving exact `snake_case` fields
/// - Injects `camelCase` aliases alongside `snake_case` (plus `isOut`/`isPinned`/`viewsCount` on messages/dialogs)
pub fn normalize_rpc_response(val: Value) -> Value {
    normalize_response_inner(val, None, false)
}

fn is_text_field_key(key: &str) -> bool {
    matches!(
        key,
        "_"
            | "q"
            | "query"
            | "message"
            | "text"
            | "caption"
            | "title"
            | "about"
            | "bio"
            | "description"
            | "first_name"
            | "last_name"
            | "username"
            | "phone"
            | "phone_number"
            | "url"
            | "display_url"
            | "site_name"
            | "author"
            | "post_author"
            | "from_name"
            | "saved_from_name"
            | "quote_text"
            | "emoticon"
            | "alt"
            | "mime_type"
            | "file_name"
            | "language"
            | "short_name"
            | "name"
            | "slug"
            | "token"
            | "ip"
            | "country"
            | "region"
            | "device_model"
            | "platform"
            | "system_version"
            | "app_name"
            | "app_version"
            | "lang_code"
            | "system_lang_code"
            | "hint"
            | "email_unconfirmed_pattern"
            | "currency"
            | "address"
            | "provider"
            | "copy_text"
            | "fwd_text"
            | "placeholder"
            | "data"
            | "from_rank"
            | "domain"
            | "browser"
            | "timezone_id"
            | "prize_description"
            | "solution"
            | "prompt"
            | "old_text"
            | "summary_from_language"
    )
}

fn maybe_convert_unit_variant_str(s: &str, parent_key: Option<&str>, is_string_field: bool) -> Option<Value> {
    if is_string_field || parent_key.is_some_and(is_text_field_key) {
        return None;
    }
    if s.len() < 4 || !s.chars().next().is_some_and(|c| c.is_ascii_uppercase()) {
        return None;
    }
    if !s.chars().all(|c| c.is_ascii_alphanumeric()) {
        return None;
    }
    let idx = schema_index();
    let candidates = idx.by_variant.get(s)?;
    if candidates.len() != 1 {
        return None;
    }
    let ctor = idx.by_tl_name.get(&candidates[0])?;
    if ctor.is_unit {
        Some(json!({ "_": ctor.tl_name }))
    } else {
        None
    }
}

fn insert_normalized_field_with_alias(
    out: &mut Map<String, Value>,
    key: String,
    norm: Value,
) {
    if key.contains('_') {
        let camel = snake_to_camel(&key);
        out.insert(key, norm.clone());
        if !camel.is_empty() && !out.contains_key(&camel) {
            out.insert(camel, norm);
        }
    } else {
        out.insert(key, norm);
    }
}

fn inject_mtcute_compat_aliases(tag: &str, out: &mut Map<String, Value>) {
    if matches!(
        tag,
        "message" | "messageService" | "dialog" | "dialogFolder"
    ) {
        if let Some(v) = out.get("out").cloned() {
            out.entry("isOut".to_string()).or_insert(v);
        }
        if let Some(v) = out.get("pinned").cloned() {
            out.entry("isPinned".to_string()).or_insert(v);
        }
        if let Some(v) = out.get("views").cloned() {
            out.entry("viewsCount".to_string()).or_insert(v);
        }
    }
}

fn normalize_response_inner(
    val: Value,
    parent_key: Option<&str>,
    is_string_field: bool,
) -> Value {
    match val {
        Value::Number(n) => {
            if let Some(i) = n.as_i64() {
                if should_stringify_i64(parent_key, i) {
                    return Value::String(i.to_string());
                }
            } else if let Some(u) = n.as_u64() {
                if u > 9_007_199_254_740_991 {
                    return Value::String(u.to_string());
                }
            }
            Value::Number(n)
        }
        Value::String(s) => {
            if let Some(converted) = maybe_convert_unit_variant_str(&s, parent_key, is_string_field) {
                return converted;
            }
            Value::String(s)
        }
        Value::Array(arr) => Value::Array(
            arr.into_iter()
                .map(|v| normalize_response_inner(v, None, is_string_field))
                .collect(),
        ),
        Value::Object(map) => {
            if map.len() == 1 {
                if let Some((k, v)) = map.iter().next() {
                    if k.chars().next().is_some_and(|c| c.is_ascii_uppercase()) {
                        if let Value::Object(inner) = v {
                            let tag = resolve_tl_tag_for_variant(k, inner);
                            let idx = schema_index();
                            let ctor_opt = idx.by_tl_name.get(&tag);
                            let mut unwrapped = Map::with_capacity(inner.len() * 2 + 1);
                            unwrapped.insert("_".to_string(), Value::String(tag.clone()));
                            for (ik, iv) in inner {
                                let field_is_str = ctor_opt.is_some_and(|c| {
                                    c.fields
                                        .iter()
                                        .any(|f| f.snake_name == *ik && f.kind == SchemaFieldKind::String)
                                });
                                let norm = normalize_response_inner(
                                    iv.clone(),
                                    Some(ik.as_str()),
                                    field_is_str,
                                );
                                insert_normalized_field_with_alias(
                                    &mut unwrapped,
                                    ik.clone(),
                                    norm,
                                );
                            }
                            inject_mtcute_compat_aliases(&tag, &mut unwrapped);
                            return Value::Object(unwrapped);
                        }
                    }
                }
            }

            let mut out = Map::with_capacity(map.len() * 2);
            for (k, v) in map {
                let norm = normalize_response_inner(v, Some(k.as_str()), false);
                insert_normalized_field_with_alias(&mut out, k, norm);
            }
            Value::Object(out)
        }
        other => other,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::{AccountInfo, AccountStatus};
    use crate::mtproto::raw_rpc::lookup_function_meta;
    use crate::storage::{config_repo, db::SqliteDb};
    use grammers_session::types::{ChannelKind, PeerAuth, PeerId, PeerInfo};
    use grammers_session::Session;
    use std::sync::Arc;

    #[test]
    fn test_normalize_camel_case_mtcute_enum_i64_and_bytes() {
        let meta = lookup_function_meta("messages.search").expect("messages.search meta");
        let input = json!({
            "peer": "me",
            "q": "hello",
            "filter": { "_": "inputMessagesFilterPhotos" },
            "minDate": 100,
            "maxDate": "200",
            "offsetId": 0,
            "addOffset": 0,
            "limit": 25,
            "maxId": 0,
            "minId": 0,
            "hash": "9876543210123"
        });

        let norm = normalize_rpc_params_sync(None, meta, input).unwrap();
        assert_eq!(norm["peer"], json!("PeerSelf"));
        assert_eq!(norm["filter"], json!("InputMessagesFilterPhotos"));
        assert_eq!(norm["min_date"], json!(100));
        assert_eq!(norm["max_date"], json!(200));
        assert_eq!(norm["hash"], json!(9876543210123_i64));
        assert_eq!(norm["from_id"], Value::Null);

        let parsed: grammers_tl_types::functions::messages::Search =
            serde_json::from_value(norm).expect("deserialize messages::Search");
        assert_eq!(parsed.q, "hello");
        assert_eq!(parsed.hash, 9876543210123_i64);

        // Verify bytes base64 decoding on messages.getBotCallbackAnswer
        let cb_meta = lookup_function_meta("messages.getBotCallbackAnswer").unwrap();
        let cb_input = json!({
            "peer": "me",
            "msgId": 42,
            "data": "AQIDBA=="
        });
        let cb_norm = normalize_rpc_params_sync(None, cb_meta, cb_input).unwrap();
        assert_eq!(cb_norm["msg_id"], json!(42));
        assert_eq!(cb_norm["data"], json!([1, 2, 3, 4]));
        assert_eq!(cb_norm["game"], json!(false));

        let cb_req: grammers_tl_types::functions::messages::GetBotCallbackAnswer =
            serde_json::from_value(cb_norm).expect("deserialize GetBotCallbackAnswer");
        assert_eq!(cb_req.data, Some(vec![1, 2, 3, 4]));
    }

    #[tokio::test(flavor = "multi_thread", worker_threads = 2)]
    async fn test_normalize_peer_resolution_from_sqlite_session() {
        let db = Arc::new(SqliteDb::open_in_memory().unwrap());
        config_repo::upsert_account(
            &db,
            &AccountInfo {
                id: "76874126".to_string(),
                first_name: "Test".to_string(),
                status: AccountStatus::Connected,
                ..Default::default()
            },
        )
        .unwrap();

        let session = GuidegramSqliteSession::open_or_create(Arc::clone(&db), "76874126").unwrap();
        session
            .cache_peers(vec![
                PeerInfo::User {
                    id: 999888777,
                    auth: Some(PeerAuth::from_hash(112233445566)),
                    bot: Some(false),
                    is_self: Some(false),
                },
                PeerInfo::Channel {
                    id: 1555666777,
                    auth: Some(PeerAuth::from_hash(-7788990011)),
                    kind: Some(ChannelKind::Megagroup),
                },
            ])
            .await
            .unwrap();

        let hist_meta = lookup_function_meta("telegram:messages:get-history-raw").unwrap();
        let norm_user = normalize_rpc_params_sync(
            Some(&session),
            hist_meta,
            json!({ "peer": "999888777", "limit": 20 }),
        )
        .unwrap();
        assert_eq!(
            norm_user["peer"],
            json!({ "User": { "user_id": 999888777_i64, "access_hash": 112233445566_i64 } })
        );
        let req_user: grammers_tl_types::functions::messages::GetHistory =
            serde_json::from_value(norm_user).expect("GetHistory user");
        assert_eq!(req_user.limit, 20);

        let full_chan_meta = lookup_function_meta("channels.getFullChannel").unwrap();
        let norm_chan = normalize_rpc_params_sync(
            Some(&session),
            full_chan_meta,
            json!({ "channel": "-1001555666777" }),
        )
        .unwrap();
        assert_eq!(
            norm_chan["channel"],
            json!({ "Channel": { "channel_id": 1555666777_i64, "access_hash": -7788990011_i64 } })
        );

        let _ = PeerId::user(999888777);
    }

    #[test]
    fn test_normalize_rpc_response_injects_tag_and_stringifies_i64() {
        let raw = json!({
            "Slice": {
                "count": 1,
                "messages": [
                    {
                        "Message": {
                            "id": 500,
                            "out": true,
                            "pinned": true,
                            "views": 42,
                            "grouped_id": 888999000111222_i64,
                            "peer_id": { "User": { "user_id": 76874126_i64 } }
                        }
                    }
                ]
            }
        });

        let norm = normalize_rpc_response(raw);
        assert_eq!(norm["_"], json!("messages.messagesSlice"));
        assert_eq!(norm["count"], json!(1));
        assert_eq!(norm["messages"][0]["_"], json!("message"));
        assert_eq!(norm["messages"][0]["id"], json!(500));
        assert_eq!(norm["messages"][0]["grouped_id"], json!("888999000111222"));
        assert_eq!(norm["messages"][0]["groupedId"], json!("888999000111222"));
        assert_eq!(norm["messages"][0]["peer_id"]["user_id"], json!("76874126"));
        assert_eq!(norm["messages"][0]["peerId"]["userId"], json!("76874126"));
        assert_eq!(norm["messages"][0]["isOut"], json!(true));
        assert_eq!(norm["messages"][0]["isPinned"], json!(true));
        assert_eq!(norm["messages"][0]["viewsCount"], json!(42));
    }

    #[test]
    fn test_decode_bytes_hex_vs_base64() {
        assert_eq!(
            decode_bytes_value(&json!("deadbeef")).unwrap(),
            vec![0xde, 0xad, 0xbe, 0xef]
        );
        assert_eq!(
            decode_bytes_value(&json!("01020304")).unwrap(),
            vec![1, 2, 3, 4]
        );
        assert_eq!(
            decode_bytes_value(&json!("hex:cafe")).unwrap(),
            vec![0xca, 0xfe]
        );
        assert_eq!(
            decode_bytes_value(&json!("AQIDBA==")).unwrap(),
            vec![1, 2, 3, 4]
        );
        assert_eq!(
            decode_bytes_value(&json!("b64:AQIDBA==")).unwrap(),
            vec![1, 2, 3, 4]
        );
    }

    #[test]
    fn test_vector_scalar_wrapping_aliases_and_defaults() {
        // Scalar passed to Vector<InputMessage> (or Vector<int>)
        let get_msgs = lookup_function_meta("messages.getMessages").unwrap();
        let norm_msgs = normalize_rpc_params_sync(
            None,
            get_msgs,
            json!({ "id": { "_": "inputMessageID", "id": 77 } }),
        )
        .unwrap();
        assert!(norm_msgs["id"].is_array());
        let parsed_msgs: grammers_tl_types::functions::messages::GetMessages =
            serde_json::from_value(norm_msgs).expect("deserialize messages::GetMessages");
        assert_eq!(parsed_msgs.id.len(), 1);

        // Scalar passed to Vector<int> in channels.deleteMessages
        let del_chan = lookup_function_meta("channels.deleteMessages").unwrap();
        let norm_del = normalize_rpc_params_sync(
            None,
            del_chan,
            json!({
                "channel": { "_": "inputChannel", "channelId": 1234, "accessHash": 5678 },
                "id": 99
            }),
        )
        .unwrap();
        assert_eq!(norm_del["id"], json!([99]));

        // Vector<long> random_id matching id array length in messages.forwardMessages
        let fwd_meta = lookup_function_meta("messages.forwardMessages").unwrap();
        let norm_fwd = normalize_rpc_params_sync(
            None,
            fwd_meta,
            json!({
                "fromPeer": "me",
                "toPeer": "me",
                "id": [10, 20, 30]
            }),
        )
        .unwrap();
        assert_eq!(norm_fwd["random_id"].as_array().map(|a| a.len()), Some(3));
        let parsed_fwd: grammers_tl_types::functions::messages::ForwardMessages =
            serde_json::from_value(norm_fwd).expect("deserialize ForwardMessages");
        assert_eq!(parsed_fwd.random_id.len(), 3);

        // Vector<bytes> with hex & base64 + scalar wrapping
        let vote_meta = lookup_function_meta("messages.sendVote").unwrap();
        let norm_vote = normalize_rpc_params_sync(
            None,
            vote_meta,
            json!({
                "peer": "me",
                "msgId": 5,
                "options": ["deadbeef", "AQIDBA=="]
            }),
        )
        .unwrap();
        assert_eq!(norm_vote["options"], json!([[0xde, 0xad, 0xbe, 0xef], [1, 2, 3, 4]]));
        let norm_vote_scalar = normalize_rpc_params_sync(
            None,
            vote_meta,
            json!({
                "peer": "me",
                "msgId": 5,
                "options": "deadbeef"
            }),
        )
        .unwrap();
        assert_eq!(norm_vote_scalar["options"], json!([[0xde, 0xad, 0xbe, 0xef]]));

        // userIdId & botId aliases
        let bot_info_meta = lookup_function_meta("bots.getBotInfo").unwrap();
        let norm_bi = normalize_rpc_params_sync(
            None,
            bot_info_meta,
            json!({ "botId": "me", "langCode": "en" }),
        )
        .unwrap();
        assert_eq!(norm_bi["bot"], json!("UserSelf"));

        let full_user = lookup_function_meta("users.getFullUser").unwrap();
        let norm_fu = normalize_rpc_params_sync(
            None,
            full_user,
            json!({ "userIdId": "me" }),
        )
        .unwrap();
        assert_eq!(norm_fu["id"], json!("UserSelf"));
    }
}
