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
        "" => {
            &name[name
                .as_bytes()
                .iter()
                .rposition(|c| c.is_ascii_uppercase())
                .unwrap_or(0)..]
        }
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

fn unpack_options_into_map(input_obj: &mut Map<String, Value>) {
    if let Some(Value::Object(opts)) = input_obj.remove("options") {
        for (k, v) in opts {
            let snake = camel_to_snake(&k);
            let exists_non_null = input_obj
                .get(&k)
                .or_else(|| input_obj.get(&snake))
                .is_some_and(|existing| !existing.is_null());
            if !exists_non_null && !v.is_null() {
                input_obj.insert(k, v);
            }
        }
    }
}

fn coerce_i64_or_zero(val: Option<&Value>) -> Result<i64, String> {
    match val {
        None | Some(Value::Null) => Ok(0),
        Some(v) => {
            let coerced = coerce_i64_value(v)?;
            Ok(coerced.as_i64().unwrap_or(0))
        }
    }
}

fn build_input_document_value(val: &Value) -> Result<Value, String> {
    match val {
        Value::Null => Ok(Value::String("Empty".to_string())),
        Value::String(s) => {
            let t = s.trim();
            if t.is_empty() || t.eq_ignore_ascii_case("empty") || t == "inputDocumentEmpty" {
                return Ok(Value::String("Empty".to_string()));
            }
            let id = t
                .parse::<i64>()
                .map_err(|_| format!("Invalid InputDocument id '{t}'"))?;
            Ok(json!({
                "Document": {
                    "id": id,
                    "access_hash": 0_i64,
                    "file_reference": [],
                }
            }))
        }
        Value::Number(n) => {
            let id = coerce_i64_or_zero(Some(&Value::Number(n.clone())))?;
            Ok(json!({
                "Document": {
                    "id": id,
                    "access_hash": 0_i64,
                    "file_reference": [],
                }
            }))
        }
        Value::Object(obj) => {
            if obj.contains_key("Document") {
                return Ok(Value::Object(obj.clone()));
            }
            if let Some(Value::String(ctor)) = obj.get("_") {
                if ctor == "inputDocumentEmpty" {
                    return Ok(Value::String("Empty".to_string()));
                }
                if ctor == "inputDocument" {
                    return normalize_mtcute_object_sync(None, ctor, {
                        let mut m = obj.clone();
                        m.remove("_");
                        m
                    });
                }
            }
            let id_val = obj
                .get("docId")
                .or_else(|| obj.get("doc_id"))
                .or_else(|| obj.get("documentId"))
                .or_else(|| obj.get("document_id"))
                .or_else(|| obj.get("id"));
            let id = coerce_i64_or_zero(id_val)?;
            let access_hash = coerce_i64_or_zero(
                obj.get("accessHash").or_else(|| obj.get("access_hash")),
            )?;
            let file_ref = match obj
                .get("fileReferenceHex")
                .or_else(|| obj.get("file_reference_hex"))
                .or_else(|| obj.get("fileReference"))
                .or_else(|| obj.get("file_reference"))
            {
                Some(v) if !v.is_null() => decode_bytes_value(v)?,
                _ => Vec::new(),
            };
            Ok(json!({
                "Document": {
                    "id": id,
                    "access_hash": access_hash,
                    "file_reference": file_ref,
                }
            }))
        }
        other => Err(format!("Unsupported InputDocument value: {other}")),
    }
}

fn build_input_sticker_set_value(val: &Value) -> Result<Value, String> {
    match val {
        Value::Null => Ok(Value::String("Empty".to_string())),
        Value::String(s) => {
            let t = s.trim();
            if t.is_empty() || t == "Empty" || t == "inputStickerSetEmpty" {
                Ok(Value::String("Empty".to_string()))
            } else {
                Ok(json!({ "ShortName": { "short_name": t } }))
            }
        }
        Value::Object(obj) => {
            if obj.contains_key("Id") || obj.contains_key("ShortName") {
                return Ok(Value::Object(obj.clone()));
            }
            if let Some(Value::String(ctor)) = obj.get("_") {
                return normalize_mtcute_object_sync(None, ctor, {
                    let mut m = obj.clone();
                    m.remove("_");
                    m
                });
            }
            if let Some(sn) = obj
                .get("shortName")
                .or_else(|| obj.get("short_name"))
                .and_then(|v| v.as_str())
                .map(str::trim)
                .filter(|s| !s.is_empty())
            {
                return Ok(json!({ "ShortName": { "short_name": sn } }));
            }
            let id_val = obj
                .get("setId")
                .or_else(|| obj.get("set_id"))
                .or_else(|| obj.get("id"));
            let id = coerce_i64_or_zero(id_val)?;
            let access_hash = coerce_i64_or_zero(
                obj.get("accessHash").or_else(|| obj.get("access_hash")),
            )?;
            Ok(json!({
                "Id": {
                    "id": id,
                    "access_hash": access_hash,
                }
            }))
        }
        other => Err(format!("Unsupported InputStickerSet value: {other}")),
    }
}

fn build_input_sticker_set_item_value(val: &Value) -> Result<Value, String> {
    let Value::Object(obj) = val else {
        return Err(format!("InputStickerSetItem must be an object, got {val}"));
    };
    if let Some(Value::Object(inner)) = obj.get("Item") {
        let mut out = inner.clone();
        if let Some(doc) = out.get("document").cloned() {
            out.insert("document".to_string(), build_input_document_value(&doc)?);
        }
        if !out.contains_key("mask_coords") {
            out.insert("mask_coords".to_string(), Value::Null);
        }
        if !out.contains_key("keywords") {
            out.insert("keywords".to_string(), Value::Null);
        }
        return Ok(json!({ "Item": Value::Object(out) }));
    }
    let doc_source = obj.get("document").unwrap_or(val);
    let document = build_input_document_value(doc_source)?;
    let emoji = obj
        .get("emoji")
        .or_else(|| obj.get("emoticon"))
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .to_string();
    let mask_coords = match obj.get("maskCoords").or_else(|| obj.get("mask_coords")) {
        Some(v) if !v.is_null() => normalize_nested_value_sync(None, v.clone(), None, false)?,
        _ => Value::Null,
    };
    let keywords = match obj.get("keywords") {
        Some(Value::String(s)) => Value::String(s.clone()),
        _ => Value::Null,
    };
    Ok(json!({
        "Item": {
            "document": document,
            "emoji": emoji,
            "mask_coords": mask_coords,
            "keywords": keywords,
        }
    }))
}

fn build_input_collectible_value(val: &Value, kind_hint: Option<&str>) -> Result<Value, String> {
    match val {
        Value::Object(obj) => {
            if obj.contains_key("Username") || obj.contains_key("Phone") {
                return Ok(Value::Object(obj.clone()));
            }
            if let Some(Value::String(ctor)) = obj.get("_") {
                return normalize_mtcute_object_sync(None, ctor, {
                    let mut m = obj.clone();
                    m.remove("_");
                    m
                });
            }
            let kind = obj
                .get("type")
                .and_then(|v| v.as_str())
                .or(kind_hint)
                .unwrap_or("username");
            if kind.eq_ignore_ascii_case("phone") || obj.contains_key("phone") {
                let phone = obj
                    .get("phone")
                    .or_else(|| obj.get("query"))
                    .and_then(|v| v.as_str())
                    .unwrap_or("")
                    .trim()
                    .to_string();
                return Ok(json!({ "Phone": { "phone": phone } }));
            }
            let username = obj
                .get("username")
                .or_else(|| obj.get("query"))
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .trim()
                .trim_start_matches('@')
                .to_string();
            Ok(json!({ "Username": { "username": username } }))
        }
        Value::String(s) => {
            let trimmed = s.trim();
            if kind_hint.is_some_and(|k| k.eq_ignore_ascii_case("phone")) {
                Ok(json!({ "Phone": { "phone": trimmed } }))
            } else {
                Ok(json!({ "Username": { "username": trimmed.trim_start_matches('@') } }))
            }
        }
        other => Err(format!("Unsupported InputCollectible value: {other}")),
    }
}

fn build_input_notify_peer_value(
    session: Option<&GuidegramSqliteSession>,
    val: &Value,
) -> Result<Value, String> {
    match val {
        Value::Null => Ok(Value::String("InputNotifyUsers".to_string())),
        Value::String(s) => {
            let t = s.trim();
            match t.to_ascii_lowercase().as_str() {
                "" | "default" | "users" | "inputnotifyusers" => {
                    Ok(Value::String("InputNotifyUsers".to_string()))
                }
                "chats" | "groups" | "inputnotifychats" => {
                    Ok(Value::String("InputNotifyChats".to_string()))
                }
                "broadcasts" | "channels" | "inputnotifybroadcasts" => {
                    Ok(Value::String("InputNotifyBroadcasts".to_string()))
                }
                _ => {
                    let peer = resolve_peer_value_sync(session, val, PeerTargetKind::Peer)?;
                    Ok(json!({ "Peer": { "peer": peer } }))
                }
            }
        }
        Value::Number(_) => {
            let peer = resolve_peer_value_sync(session, val, PeerTargetKind::Peer)?;
            Ok(json!({ "Peer": { "peer": peer } }))
        }
        Value::Object(obj) => {
            if obj.contains_key("Peer")
                || obj.contains_key("NotifyForumTopic")
                || obj.contains_key("NotifyCommunity")
            {
                return Ok(Value::Object(obj.clone()));
            }
            if let Some(Value::String(ctor)) = obj.get("_") {
                return normalize_mtcute_object_sync(session, ctor, {
                    let mut m = obj.clone();
                    m.remove("_");
                    m
                });
            }
            if let Some(inner) = obj
                .get("peer")
                .or_else(|| obj.get("peerId"))
                .or_else(|| obj.get("peer_id"))
            {
                return build_input_notify_peer_value(session, inner);
            }
            let peer = resolve_peer_value_sync(session, val, PeerTargetKind::Peer)?;
            Ok(json!({ "Peer": { "peer": peer } }))
        }
        other => Err(format!("Unsupported InputNotifyPeer value: {other}")),
    }
}

fn build_input_check_password_srp_value(val: &Value) -> Result<Value, String> {
    match val {
        Value::Null => Ok(Value::String("InputCheckPasswordEmpty".to_string())),
        Value::String(s) => {
            let t = s.trim();
            if t.is_empty() || t == "InputCheckPasswordEmpty" || t == "inputCheckPasswordEmpty" {
                Ok(Value::String("InputCheckPasswordEmpty".to_string()))
            } else {
                Err(format!("Unsupported InputCheckPasswordSRP string '{t}'"))
            }
        }
        Value::Object(obj) => {
            if obj.contains_key("Srp") {
                return Ok(Value::Object(obj.clone()));
            }
            if let Some(Value::String(ctor)) = obj.get("_") {
                if ctor == "inputCheckPasswordEmpty" {
                    return Ok(Value::String("InputCheckPasswordEmpty".to_string()));
                }
                if ctor == "inputCheckPasswordSRP" {
                    return normalize_mtcute_object_sync(None, ctor, {
                        let mut m = obj.clone();
                        m.remove("_");
                        m
                    });
                }
            }
            if obj.is_empty() {
                return Ok(Value::String("InputCheckPasswordEmpty".to_string()));
            }
            let srp_id = coerce_i64_or_zero(obj.get("srpId").or_else(|| obj.get("srp_id")))?;
            let a = match obj.get("a").or_else(|| obj.get("A")) {
                Some(v) => decode_bytes_value(v)?,
                None => Vec::new(),
            };
            let m1 = match obj.get("m1").or_else(|| obj.get("M1")) {
                Some(v) => decode_bytes_value(v)?,
                None => Vec::new(),
            };
            Ok(json!({
                "Srp": {
                    "srp_id": srp_id,
                    "a": a,
                    "m1": m1,
                }
            }))
        }
        other => Err(format!("Unsupported InputCheckPasswordSRP value: {other}")),
    }
}

fn build_messages_filter_value(val: &Value) -> Result<Value, String> {
    match val {
        Value::Null => Ok(Value::String("InputMessagesFilterEmpty".to_string())),
        Value::String(s) => {
            let t = s.trim();
            if t.starts_with("InputMessagesFilter") && t != "InputMessagesFilterPhoneCalls" {
                return Ok(Value::String(t.to_string()));
            }
            let mapped = match t.to_ascii_lowercase().as_str() {
                "" | "all" | "empty" | "inputmessagesfilterempty" => {
                    json!("InputMessagesFilterEmpty")
                }
                "photo" | "photos" | "inputmessagesfilterphotos" => {
                    json!("InputMessagesFilterPhotos")
                }
                "video" | "videos" | "inputmessagesfiltervideo" => {
                    json!("InputMessagesFilterVideo")
                }
                "media" | "photo_video" | "photos_videos" | "inputmessagesfilterphotovideo" => {
                    json!("InputMessagesFilterPhotoVideo")
                }
                "file" | "files" | "document" | "documents" | "inputmessagesfilterdocument" => {
                    json!("InputMessagesFilterDocument")
                }
                "url" | "link" | "links" | "inputmessagesfilterurl" => {
                    json!("InputMessagesFilterUrl")
                }
                "gif" | "gifs" | "inputmessagesfiltergif" => json!("InputMessagesFilterGif"),
                "voice" | "inputmessagesfiltervoice" => json!("InputMessagesFilterVoice"),
                "audio" | "music" | "inputmessagesfiltermusic" => {
                    json!("InputMessagesFilterMusic")
                }
                "chat_photos" | "inputmessagesfilterchatphotos" => {
                    json!("InputMessagesFilterChatPhotos")
                }
                "phone_calls" | "calls" | "inputmessagesfilterphonecalls" => {
                    json!({ "InputMessagesFilterPhoneCalls": { "missed": false } })
                }
                "missed_calls" => {
                    json!({ "InputMessagesFilterPhoneCalls": { "missed": true } })
                }
                "round" | "round_voice" | "inputmessagesfilterroundvoice" => {
                    json!("InputMessagesFilterRoundVoice")
                }
                "round_video" | "inputmessagesfilterroundvideo" => {
                    json!("InputMessagesFilterRoundVideo")
                }
                "mentions" | "my_mentions" | "inputmessagesfiltermymentions" => {
                    json!("InputMessagesFilterMyMentions")
                }
                "geo" | "location" | "inputmessagesfiltergeo" => {
                    json!("InputMessagesFilterGeo")
                }
                "contacts" | "inputmessagesfiltercontacts" => {
                    json!("InputMessagesFilterContacts")
                }
                "pinned" | "inputmessagesfilterpinned" => json!("InputMessagesFilterPinned"),
                "poll" | "polls" | "inputmessagesfilterpoll" => json!("InputMessagesFilterPoll"),
                _ => json!("InputMessagesFilterEmpty"),
            };
            Ok(mapped)
        }
        other => normalize_nested_value_sync(None, other.clone(), None, false),
    }
}

fn build_bot_command_scope_value(
    session: Option<&GuidegramSqliteSession>,
    val: &Value,
) -> Result<Value, String> {
    match val {
        Value::Null => Ok(Value::String("Default".to_string())),
        Value::String(s) => {
            let t = s.trim();
            match t.to_ascii_lowercase().as_str() {
                "" | "default" | "botcommandscopedefault" => Ok(Value::String("Default".to_string())),
                "users" | "botcommandscopeusers" => Ok(Value::String("Users".to_string())),
                "chats" | "botcommandscopechats" => Ok(Value::String("Chats".to_string())),
                "chatadmins" | "chat_admins" | "botcommandscopechatadmins" => {
                    Ok(Value::String("ChatAdmins".to_string()))
                }
                _ => {
                    if let Ok(peer) = resolve_peer_value_sync(session, val, PeerTargetKind::Peer) {
                        Ok(json!({ "Peer": { "peer": peer } }))
                    } else {
                        Ok(Value::String("Default".to_string()))
                    }
                }
            }
        }
        Value::Object(obj) => {
            if obj.contains_key("Peer")
                || obj.contains_key("PeerAdmins")
                || obj.contains_key("PeerUser")
            {
                return Ok(Value::Object(obj.clone()));
            }
            if obj.contains_key("_") {
                return normalize_nested_value_sync(session, Value::Object(obj.clone()), None, false);
            }
            if let Some(kind) = obj.get("type").and_then(|v| v.as_str()) {
                match kind.to_ascii_lowercase().as_str() {
                    "users" => return Ok(Value::String("Users".to_string())),
                    "chats" => return Ok(Value::String("Chats".to_string())),
                    "chat_admins" | "chatadmins" => {
                        return Ok(Value::String("ChatAdmins".to_string()))
                    }
                    "peer" => {
                        if let Some(p) = obj.get("peer").or_else(|| obj.get("peerId")) {
                            let peer = resolve_peer_value_sync(session, p, PeerTargetKind::Peer)?;
                            return Ok(json!({ "Peer": { "peer": peer } }));
                        }
                    }
                    "peer_admins" | "peeradmins" => {
                        if let Some(p) = obj.get("peer").or_else(|| obj.get("peerId")) {
                            let peer = resolve_peer_value_sync(session, p, PeerTargetKind::Peer)?;
                            return Ok(json!({ "PeerAdmins": { "peer": peer } }));
                        }
                    }
                    "peer_user" | "peeruser" => {
                        if let (Some(p), Some(u)) = (
                            obj.get("peer").or_else(|| obj.get("peerId")),
                            obj.get("userId").or_else(|| obj.get("user_id")),
                        ) {
                            let peer = resolve_peer_value_sync(session, p, PeerTargetKind::Peer)?;
                            let user = resolve_peer_value_sync(session, u, PeerTargetKind::User)?;
                            return Ok(json!({ "PeerUser": { "peer": peer, "user_id": user } }));
                        }
                    }
                    _ => return Ok(Value::String("Default".to_string())),
                }
            }
            Ok(Value::String("Default".to_string()))
        }
        _ => Ok(Value::String("Default".to_string())),
    }
}

fn build_text_with_entities_value(val: &Value) -> Result<Value, String> {
    match val {
        Value::Null => Ok(json!({ "Entities": { "text": "", "entities": [] } })),
        Value::String(s) => Ok(json!({ "Entities": { "text": s, "entities": [] } })),
        Value::Object(obj) => {
            if obj.contains_key("Entities") {
                return Ok(Value::Object(obj.clone()));
            }
            if obj.contains_key("_") {
                return normalize_nested_value_sync(None, Value::Object(obj.clone()), None, false);
            }
            let text = obj
                .get("text")
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .to_string();
            let entities = match obj.get("entities") {
                Some(Value::Array(arr)) => {
                    normalize_nested_value_sync(None, Value::Array(arr.clone()), None, false)?
                }
                _ => json!([]),
            };
            Ok(json!({ "Entities": { "text": text, "entities": entities } }))
        }
        other => Err(format!("Unsupported TextWithEntities value: {other}")),
    }
}

fn build_single_reaction_value(val: &Value) -> Result<Option<Value>, String> {
    match val {
        Value::Null => Ok(None),
        Value::String(s) => {
            let t = s.trim();
            if t.is_empty() {
                Ok(None)
            } else if t == "Empty" || t == "reactionEmpty" {
                Ok(Some(Value::String("Empty".to_string())))
            } else if t == "Paid" || t == "reactionPaid" {
                Ok(Some(Value::String("Paid".to_string())))
            } else {
                Ok(Some(json!({ "Emoji": { "emoticon": t } })))
            }
        }
        Value::Object(obj) => {
            if obj.contains_key("Emoji") || obj.contains_key("CustomEmoji") {
                return Ok(Some(Value::Object(obj.clone())));
            }
            if obj.contains_key("_") {
                return Ok(Some(normalize_nested_value_sync(
                    None,
                    Value::Object(obj.clone()),
                    None,
                    false,
                )?));
            }
            if let Some(doc_val) = obj
                .get("customEmojiId")
                .or_else(|| obj.get("custom_emoji_id"))
                .or_else(|| obj.get("documentId"))
                .or_else(|| obj.get("document_id"))
            {
                let doc_id = coerce_i64_or_zero(Some(doc_val))?;
                return Ok(Some(json!({ "CustomEmoji": { "document_id": doc_id } })));
            }
            if let Some(emo) = obj
                .get("emoticon")
                .or_else(|| obj.get("emoji"))
                .and_then(|v| v.as_str())
                .map(str::trim)
                .filter(|s| !s.is_empty())
            {
                return Ok(Some(json!({ "Emoji": { "emoticon": emo } })));
            }
            Ok(None)
        }
        other => Err(format!("Unsupported Reaction value: {other}")),
    }
}

fn build_reaction_list_value(val: &Value) -> Result<Value, String> {
    match val {
        Value::Null => Ok(Value::Null),
        Value::Array(arr) => {
            let mut out = Vec::with_capacity(arr.len());
            for item in arr {
                if let Some(r) = build_single_reaction_value(item)? {
                    out.push(r);
                }
            }
            Ok(Value::Array(out))
        }
        single => match build_single_reaction_value(single)? {
            Some(r) => Ok(Value::Array(vec![r])),
            None => Ok(Value::Array(Vec::new())),
        },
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

    // Method-specific unpacking and parameter-shape normalization for Tier-4 / CHANNEL_TL_ALIASES
    match meta.tl_name {
        "stickers.changeStickerPosition" | "stickers.removeStickerFromSet" => {
            let missing_sticker = input_obj.get("sticker").is_none_or(Value::is_null);
            if missing_sticker
                && (input_obj.contains_key("docId")
                    || input_obj.contains_key("doc_id")
                    || input_obj.contains_key("documentId")
                    || input_obj.contains_key("id"))
            {
                let mut doc_obj = Map::new();
                for k in [
                    "docId",
                    "doc_id",
                    "documentId",
                    "document_id",
                    "id",
                    "accessHash",
                    "access_hash",
                    "fileReferenceHex",
                    "file_reference_hex",
                    "fileReference",
                    "file_reference",
                ] {
                    if let Some(v) = input_obj.remove(k) {
                        doc_obj.insert(k.to_string(), v);
                    }
                }
                let built = build_input_document_value(&Value::Object(doc_obj))?;
                input_obj.insert("sticker".to_string(), built);
            } else if let Some(s) = input_obj.get("sticker").cloned() {
                input_obj.insert("sticker".to_string(), build_input_document_value(&s)?);
            }
        }
        "users.getSavedMusicByID" => {
            if (input_obj.contains_key("userId")
                || input_obj.contains_key("user_id")
                || input_obj.contains_key("userIdId"))
                && input_obj.get("documents").is_none_or(Value::is_null)
            {
                if let Some(doc_ids) = input_obj.remove("id") {
                    let docs = match doc_ids {
                        Value::Array(arr) => {
                            let mut out = Vec::with_capacity(arr.len());
                            for item in arr {
                                out.push(build_input_document_value(&item)?);
                            }
                            Value::Array(out)
                        }
                        single => Value::Array(vec![build_input_document_value(&single)?]),
                    };
                    input_obj.insert("documents".to_string(), docs);
                }
            } else if let Some(docs_val) = input_obj.get("documents").cloned() {
                let docs = match docs_val {
                    Value::Array(arr) => {
                        let mut out = Vec::with_capacity(arr.len());
                        for item in arr {
                            out.push(build_input_document_value(&item)?);
                        }
                        Value::Array(out)
                    }
                    single => Value::Array(vec![build_input_document_value(&single)?]),
                };
                input_obj.insert("documents".to_string(), docs);
            }
        }
        "stickers.deleteStickerSet" | "stickers.renameStickerSet" => {
            let missing_set = input_obj.get("stickerset").is_none_or(Value::is_null);
            if missing_set
                && (input_obj.contains_key("setId")
                    || input_obj.contains_key("set_id")
                    || input_obj.contains_key("shortName")
                    || input_obj.contains_key("short_name")
                    || input_obj.contains_key("id"))
            {
                let mut set_obj = Map::new();
                for k in [
                    "setId",
                    "set_id",
                    "id",
                    "accessHash",
                    "access_hash",
                    "shortName",
                    "short_name",
                ] {
                    if let Some(v) = input_obj.remove(k) {
                        set_obj.insert(k.to_string(), v);
                    }
                }
                let built = build_input_sticker_set_value(&Value::Object(set_obj))?;
                input_obj.insert("stickerset".to_string(), built);
            } else if let Some(ss) = input_obj.get("stickerset").cloned() {
                input_obj.insert("stickerset".to_string(), build_input_sticker_set_value(&ss)?);
            }
        }
        "stickers.createStickerSet" => {
            unpack_options_into_map(&mut input_obj);
            if input_obj.get("user_id").is_none_or(Value::is_null)
                && input_obj.get("userId").is_none_or(Value::is_null)
            {
                input_obj.insert("user_id".to_string(), Value::String("UserSelf".to_string()));
            }
            if let Some(thumb) = input_obj.get("thumb").cloned() {
                if !thumb.is_null() {
                    input_obj.insert("thumb".to_string(), build_input_document_value(&thumb)?);
                }
            }
            if let Some(stickers_val) = input_obj.get("stickers").cloned() {
                let items = match stickers_val {
                    Value::Array(arr) => {
                        let mut out = Vec::with_capacity(arr.len());
                        for item in arr {
                            out.push(build_input_sticker_set_item_value(&item)?);
                        }
                        Value::Array(out)
                    }
                    single => Value::Array(vec![build_input_sticker_set_item_value(&single)?]),
                };
                input_obj.insert("stickers".to_string(), items);
            }
        }
        "stickers.addStickerToSet" => {
            if let Some(ss) = input_obj.get("stickerset").cloned() {
                input_obj.insert("stickerset".to_string(), build_input_sticker_set_value(&ss)?);
            }
            if let Some(st) = input_obj.get("sticker").cloned() {
                input_obj.insert("sticker".to_string(), build_input_sticker_set_item_value(&st)?);
            }
        }
        "fragment.getCollectibleInfo" => {
            if input_obj.get("collectible").is_none_or(Value::is_null) {
                let mut col_obj = Map::new();
                let kind_hint = input_obj
                    .remove("type")
                    .and_then(|v| v.as_str().map(str::to_string));
                for k in ["query", "username", "phone"] {
                    if let Some(v) = input_obj.remove(k) {
                        col_obj.insert(k.to_string(), v);
                    }
                }
                if let Some(ref k) = kind_hint {
                    col_obj.insert("type".to_string(), Value::String(k.clone()));
                }
                let built = build_input_collectible_value(
                    &Value::Object(col_obj),
                    kind_hint.as_deref(),
                )?;
                input_obj.insert("collectible".to_string(), built);
            } else if let Some(col) = input_obj.get("collectible").cloned() {
                input_obj.insert(
                    "collectible".to_string(),
                    build_input_collectible_value(&col, None)?,
                );
            }
        }
        "account.getNotifySettings" | "account.updateNotifySettings" => {
            if input_obj.get("peer").is_none_or(Value::is_null) {
                if let Some(scope_val) = input_obj
                    .remove("scope")
                    .or_else(|| input_obj.remove("peerId"))
                    .or_else(|| input_obj.remove("peer_id"))
                {
                    let np = build_input_notify_peer_value(session, &scope_val)?;
                    input_obj.insert("peer".to_string(), np);
                }
            } else if let Some(p) = input_obj.get("peer").cloned() {
                input_obj.remove("scope");
                input_obj.remove("peerId");
                input_obj.remove("peer_id");
                input_obj.insert(
                    "peer".to_string(),
                    build_input_notify_peer_value(session, &p)?,
                );
            }
        }
        "account.getPasswordSettings" | "account.getTmpPassword" => {
            if input_obj.get("password").is_none_or(Value::is_null) {
                if let Some(srp) = input_obj
                    .remove("passwordSRP")
                    .or_else(|| input_obj.remove("passwordSrp"))
                    .or_else(|| input_obj.remove("password_srp"))
                {
                    input_obj.insert(
                        "password".to_string(),
                        build_input_check_password_srp_value(&srp)?,
                    );
                } else {
                    input_obj.insert(
                        "password".to_string(),
                        Value::String("InputCheckPasswordEmpty".to_string()),
                    );
                }
            } else if let Some(pwd) = input_obj.get("password").cloned() {
                input_obj.insert(
                    "password".to_string(),
                    build_input_check_password_srp_value(&pwd)?,
                );
            }
        }
        "messages.createChat" => {
            if input_obj.get("users").is_none_or(Value::is_null) {
                if let Some(uids) = input_obj
                    .remove("userIds")
                    .or_else(|| input_obj.remove("user_ids"))
                {
                    input_obj.insert("users".to_string(), uids);
                }
            }
        }
        "messages.deleteParticipantReaction"
        | "messages.deleteParticipantReactions"
        | "messages.editChatParticipantRank" => {
            if input_obj.get("participant").is_none_or(Value::is_null) {
                if let Some(pid) = input_obj
                    .remove("participantId")
                    .or_else(|| input_obj.remove("participant_id"))
                {
                    input_obj.insert("participant".to_string(), pid);
                }
            }
        }
        "messages.editMessage" => {
            if input_obj.get("id").is_none_or(Value::is_null) {
                if let Some(mid) = input_obj
                    .remove("messageId")
                    .or_else(|| input_obj.remove("message_id"))
                    .or_else(|| input_obj.remove("msgId"))
                    .or_else(|| input_obj.remove("msg_id"))
                {
                    input_obj.insert("id".to_string(), mid);
                }
            }
            if input_obj.get("message").is_none_or(Value::is_null) {
                if let Some(txt) = input_obj.remove("text") {
                    input_obj.insert("message".to_string(), txt);
                }
            }
        }
        "messages.searchGlobal" => {
            if input_obj.get("offset_peer").is_none_or(Value::is_null)
                && input_obj.get("offsetPeer").is_none_or(Value::is_null)
            {
                input_obj.insert(
                    "offset_peer".to_string(),
                    Value::String("Empty".to_string()),
                );
            }
            if let Some(f) = input_obj.get("filter").cloned() {
                input_obj.insert("filter".to_string(), build_messages_filter_value(&f)?);
            } else {
                input_obj.insert(
                    "filter".to_string(),
                    Value::String("InputMessagesFilterEmpty".to_string()),
                );
            }
        }
        "contacts.setBlocked" => {
            if input_obj.get("limit").is_none_or(Value::is_null) {
                input_obj.insert("limit".to_string(), json!(20));
            }
        }
        "toncenter.performApiRequest" => {
            if input_obj.get("post").is_none_or(Value::is_null) {
                if let Some(is_post) = input_obj
                    .remove("isPost")
                    .or_else(|| input_obj.remove("is_post"))
                {
                    input_obj.insert("post".to_string(), is_post);
                }
            }
            if let Some(q) = input_obj.get("query").cloned() {
                if q.is_object() || q.is_array() {
                    let s = serde_json::to_string(&q).map_err(|e| e.to_string())?;
                    input_obj.insert("query".to_string(), Value::String(s));
                }
            }
            if let Some(p) = input_obj.get("payload").cloned() {
                if p.is_object() || p.is_array() {
                    let s = serde_json::to_string(&p).map_err(|e| e.to_string())?;
                    input_obj.insert("payload".to_string(), Value::String(s));
                }
            }
        }
        "wallet.tonConnectCloseSession" => {
            if input_obj.get("body").is_none_or(Value::is_null) {
                if let Some(bh) = input_obj
                    .remove("bodyHex")
                    .or_else(|| input_obj.remove("body_hex"))
                {
                    input_obj.insert("body".to_string(), bh);
                }
            }
        }
        "contacts.updateContactNote" => {
            if let Some(n) = input_obj.get("note").cloned() {
                input_obj.insert("note".to_string(), build_text_with_entities_value(&n)?);
            } else {
                input_obj.insert(
                    "note".to_string(),
                    build_text_with_entities_value(&Value::Null)?,
                );
            }
        }
        "messages.sendReaction" => {
            if let Some(r) = input_obj.get("reaction").cloned() {
                input_obj.insert("reaction".to_string(), build_reaction_list_value(&r)?);
            }
        }
        "payments.getStarsTransactions" => {
            unpack_options_into_map(&mut input_obj);
            if input_obj.get("peer").is_none_or(Value::is_null) {
                if let Some(pid) = input_obj
                    .remove("peerId")
                    .or_else(|| input_obj.remove("peer_id"))
                {
                    if pid.is_null() {
                        input_obj.insert("peer".to_string(), Value::String("PeerSelf".to_string()));
                    } else {
                        input_obj.insert("peer".to_string(), pid);
                    }
                } else {
                    input_obj.insert("peer".to_string(), Value::String("PeerSelf".to_string()));
                }
            }
            if input_obj.get("offset").is_none_or(Value::is_null) {
                input_obj.insert("offset".to_string(), Value::String(String::new()));
            }
            if input_obj.get("limit").is_none_or(Value::is_null) {
                input_obj.insert("limit".to_string(), json!(50));
            }
        }
        "payments.getStarsStatus" => {
            if input_obj.get("peer").is_none_or(Value::is_null) {
                if let Some(pid) = input_obj
                    .remove("peerId")
                    .or_else(|| input_obj.remove("peer_id"))
                {
                    if pid.is_null() {
                        input_obj.insert("peer".to_string(), Value::String("PeerSelf".to_string()));
                    } else {
                        input_obj.insert("peer".to_string(), pid);
                    }
                } else {
                    input_obj.insert("peer".to_string(), Value::String("PeerSelf".to_string()));
                }
            }
        }
        "bots.getBotCommands" => {
            let scope_val = input_obj.get("scope").cloned().unwrap_or(Value::Null);
            input_obj.insert(
                "scope".to_string(),
                build_bot_command_scope_value(session, &scope_val)?,
            );
            if input_obj.get("lang_code").is_none_or(Value::is_null)
                && input_obj.get("langCode").is_none_or(Value::is_null)
            {
                input_obj.insert("lang_code".to_string(), Value::String(String::new()));
            }
        }
        "wallet.getUserAddresses" => {
            if input_obj.get("id").is_none_or(Value::is_null) {
                if let Some(uids) = input_obj
                    .remove("userIds")
                    .or_else(|| input_obj.remove("user_ids"))
                {
                    input_obj.insert("id".to_string(), uids);
                }
            }
            if input_obj.get("addresses").is_none_or(Value::is_null) {
                input_obj.insert("addresses".to_string(), json!([]));
            }
        }
        _ => {}
    }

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

    // Unpack method-specific alias keys before async peer resolution so @usernames & uncached IDs resolve via MtprotoPool
    match meta.tl_name {
        "messages.createChat" => {
            if pre_map.get("users").is_none_or(Value::is_null) {
                if let Some(uids) = pre_map
                    .remove("userIds")
                    .or_else(|| pre_map.remove("user_ids"))
                {
                    pre_map.insert("users".to_string(), uids);
                }
            }
        }
        "wallet.getUserAddresses" => {
            if pre_map.get("id").is_none_or(Value::is_null) {
                if let Some(uids) = pre_map
                    .remove("userIds")
                    .or_else(|| pre_map.remove("user_ids"))
                {
                    pre_map.insert("id".to_string(), uids);
                }
            }
        }
        "messages.deleteParticipantReaction"
        | "messages.deleteParticipantReactions"
        | "messages.editChatParticipantRank" => {
            if pre_map.get("participant").is_none_or(Value::is_null) {
                if let Some(pid) = pre_map
                    .remove("participantId")
                    .or_else(|| pre_map.remove("participant_id"))
                {
                    pre_map.insert("participant".to_string(), pid);
                }
            }
        }
        "users.getSavedMusicByID" => {
            if (pre_map.contains_key("userId")
                || pre_map.contains_key("user_id")
                || pre_map.contains_key("userIdId"))
                && pre_map.get("documents").is_none_or(Value::is_null)
            {
                if let Some(doc_ids) = pre_map.remove("id") {
                    pre_map.insert("documents".to_string(), doc_ids);
                }
            }
        }
        "payments.getStarsTransactions" => {
            unpack_options_into_map(&mut pre_map);
        }
        "account.getNotifySettings" | "account.updateNotifySettings" => {
            for key in ["scope", "peerId", "peer_id", "peer"] {
                if let Some(Value::String(s)) = pre_map.get(key).cloned() {
                    let low = s.trim().to_ascii_lowercase();
                    if !matches!(
                        low.as_str(),
                        "" | "default"
                            | "users"
                            | "inputnotifyusers"
                            | "chats"
                            | "groups"
                            | "inputnotifychats"
                            | "broadcasts"
                            | "channels"
                            | "inputnotifybroadcasts"
                    ) {
                        if let Ok(resolved) =
                            resolve_peer_value_async(pool, account_id, sess_ref, &Value::String(s), PeerTargetKind::Peer)
                                .await
                        {
                            pre_map.insert("peer".to_string(), json!({ "Peer": { "peer": resolved } }));
                        }
                        break;
                    }
                }
            }
        }
        _ => {}
    }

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

    #[test]
    fn test_tier4_and_channel_tl_aliases_parameter_shapes() {
        // 1. stickers.changeStickerPosition (docId, accessHash, fileReferenceHex, position -> sticker: InputDocument)
        let meta = lookup_function_meta("stickers.changeStickerPosition").unwrap();
        let norm = normalize_rpc_params_sync(
            None,
            meta,
            json!({
                "docId": "123456789",
                "accessHash": "987654321",
                "fileReferenceHex": "deadbeef",
                "position": 2
            }),
        )
        .unwrap();
        let parsed: grammers_tl_types::functions::stickers::ChangeStickerPosition =
            serde_json::from_value(norm).expect("stickers::ChangeStickerPosition");
        assert_eq!(parsed.position, 2);
        match parsed.sticker {
            grammers_tl_types::enums::InputDocument::Document(d) => {
                assert_eq!(d.id, 123456789);
                assert_eq!(d.access_hash, 987654321);
                assert_eq!(d.file_reference, vec![0xde, 0xad, 0xbe, 0xef]);
            }
            _ => panic!("Expected InputDocument::Document"),
        }

        // 2. stickers.removeStickerFromSet
        let meta = lookup_function_meta("stickers.removeStickerFromSet").unwrap();
        let norm = normalize_rpc_params_sync(
            None,
            meta,
            json!({
                "docId": 555,
                "accessHash": 666,
                "fileReferenceHex": "0102"
            }),
        )
        .unwrap();
        let parsed: grammers_tl_types::functions::stickers::RemoveStickerFromSet =
            serde_json::from_value(norm).expect("stickers::RemoveStickerFromSet");
        assert!(matches!(
            parsed.sticker,
            grammers_tl_types::enums::InputDocument::Document(d) if d.id == 555 && d.file_reference == vec![1, 2]
        ));

        // 3. users.getSavedMusicByID (userId -> id: InputUser, id -> documents: Vector<InputDocument>)
        let meta = lookup_function_meta("users.getSavedMusicByID").unwrap();
        let norm = normalize_rpc_params_sync(
            None,
            meta,
            json!({
                "userId": "me",
                "id": ["111", { "docId": "222", "accessHash": "333", "fileReferenceHex": "cafe" }]
            }),
        )
        .unwrap();
        let parsed: grammers_tl_types::functions::users::GetSavedMusicById =
            serde_json::from_value(norm).expect("users::GetSavedMusicById");
        assert!(matches!(parsed.id, grammers_tl_types::enums::InputUser::UserSelf));
        assert_eq!(parsed.documents.len(), 2);

        // 4. stickers.deleteStickerSet & stickers.renameStickerSet & stickers.createStickerSet
        let meta = lookup_function_meta("stickers.deleteStickerSet").unwrap();
        let norm = normalize_rpc_params_sync(
            None,
            meta,
            json!({ "setId": "444", "accessHash": "555" }),
        )
        .unwrap();
        let parsed: grammers_tl_types::functions::stickers::DeleteStickerSet =
            serde_json::from_value(norm).expect("stickers::DeleteStickerSet");
        assert!(matches!(
            parsed.stickerset,
            grammers_tl_types::enums::InputStickerSet::Id(s) if s.id == 444 && s.access_hash == 555
        ));

        let meta = lookup_function_meta("stickers.renameStickerSet").unwrap();
        let norm = normalize_rpc_params_sync(
            None,
            meta,
            json!({ "shortName": "my_pack", "title": "My Pack" }),
        )
        .unwrap();
        let parsed: grammers_tl_types::functions::stickers::RenameStickerSet =
            serde_json::from_value(norm).expect("stickers::RenameStickerSet");
        assert_eq!(parsed.title, "My Pack");
        assert!(matches!(
            parsed.stickerset,
            grammers_tl_types::enums::InputStickerSet::ShortName(s) if s.short_name == "my_pack"
        ));

        let meta = lookup_function_meta("stickers.createStickerSet").unwrap();
        let norm = normalize_rpc_params_sync(
            None,
            meta,
            json!({
                "title": "Pack Title",
                "shortName": "pack_by_bot",
                "stickers": [{ "docId": "101", "accessHash": "202", "emoji": "🔥" }],
                "options": { "emojis": true, "software": "Guidegram" }
            }),
        )
        .unwrap();
        let parsed: grammers_tl_types::functions::stickers::CreateStickerSet =
            serde_json::from_value(norm).expect("stickers::CreateStickerSet");
        assert!(parsed.emojis);
        assert_eq!(parsed.software.as_deref(), Some("Guidegram"));
        assert!(matches!(parsed.user_id, grammers_tl_types::enums::InputUser::UserSelf));
        assert_eq!(parsed.stickers.len(), 1);

        // 5. fragment.getCollectibleInfo (type + query -> InputCollectible)
        let meta = lookup_function_meta("fragment.getCollectibleInfo").unwrap();
        let norm_u = normalize_rpc_params_sync(
            None,
            meta,
            json!({ "query": "@durov", "type": "username" }),
        )
        .unwrap();
        let parsed_u: grammers_tl_types::functions::fragment::GetCollectibleInfo =
            serde_json::from_value(norm_u).expect("fragment::GetCollectibleInfo username");
        assert!(matches!(
            parsed_u.collectible,
            grammers_tl_types::enums::InputCollectible::Username(u) if u.username == "durov"
        ));
        let norm_p = normalize_rpc_params_sync(
            None,
            meta,
            json!({ "query": "+88800001234", "type": "phone" }),
        )
        .unwrap();
        let parsed_p: grammers_tl_types::functions::fragment::GetCollectibleInfo =
            serde_json::from_value(norm_p).expect("fragment::GetCollectibleInfo phone");
        assert!(matches!(
            parsed_p.collectible,
            grammers_tl_types::enums::InputCollectible::Phone(p) if p.phone == "+88800001234"
        ));

        // 6. account.getNotifySettings (scope / peerId -> InputNotifyPeer)
        let meta = lookup_function_meta("account.getNotifySettings").unwrap();
        let norm_n1 = normalize_rpc_params_sync(None, meta, json!({ "scope": "broadcasts" })).unwrap();
        let p_n1: grammers_tl_types::functions::account::GetNotifySettings =
            serde_json::from_value(norm_n1).expect("GetNotifySettings broadcasts");
        assert!(matches!(
            p_n1.peer,
            grammers_tl_types::enums::InputNotifyPeer::InputNotifyBroadcasts
        ));
        let norm_n2 = normalize_rpc_params_sync(None, meta, json!({ "peerId": "me" })).unwrap();
        let p_n2: grammers_tl_types::functions::account::GetNotifySettings =
            serde_json::from_value(norm_n2).expect("GetNotifySettings peerId");
        assert!(matches!(
            p_n2.peer,
            grammers_tl_types::enums::InputNotifyPeer::Peer(_)
        ));

        // 7. account.getPasswordSettings & account.getTmpPassword
        let meta = lookup_function_meta("account.getPasswordSettings").unwrap();
        let norm = normalize_rpc_params_sync(None, meta, json!({})).unwrap();
        let parsed: grammers_tl_types::functions::account::GetPasswordSettings =
            serde_json::from_value(norm).expect("account::GetPasswordSettings");
        assert!(matches!(
            parsed.password,
            grammers_tl_types::enums::InputCheckPasswordSrp::InputCheckPasswordEmpty
        ));

        let meta = lookup_function_meta("account.getTmpPassword").unwrap();
        let norm = normalize_rpc_params_sync(
            None,
            meta,
            json!({ "passwordSRP": { "srpId": "42", "A": "0102", "M1": "0304" }, "period": 300 }),
        )
        .unwrap();
        let parsed: grammers_tl_types::functions::account::GetTmpPassword =
            serde_json::from_value(norm).expect("account::GetTmpPassword");
        assert_eq!(parsed.period, 300);
        assert!(matches!(
            parsed.password,
            grammers_tl_types::enums::InputCheckPasswordSrp::Srp(s) if s.srp_id == 42 && s.a == vec![1, 2] && s.m1 == vec![3, 4]
        ));

        // 8. messages.createChat (userIds -> users: Vector<InputUser>)
        let meta = lookup_function_meta("messages.createChat").unwrap();
        let norm = normalize_rpc_params_sync(
            None,
            meta,
            json!({ "userIds": ["me"], "title": "Test Group", "ttlPeriod": 86400 }),
        )
        .unwrap();
        let parsed: grammers_tl_types::functions::messages::CreateChat =
            serde_json::from_value(norm).expect("messages::CreateChat");
        assert_eq!(parsed.title, "Test Group");
        assert_eq!(parsed.users.len(), 1);
        assert_eq!(parsed.ttl_period, Some(86400));

        // 9. deleteParticipantReaction, deleteParticipantReactions, editChatParticipantRank (participantId -> participant)
        let meta = lookup_function_meta("messages.deleteParticipantReaction").unwrap();
        let norm = normalize_rpc_params_sync(
            None,
            meta,
            json!({ "peerId": "me", "msgId": 10, "participantId": "me" }),
        )
        .unwrap();
        let parsed: grammers_tl_types::functions::messages::DeleteParticipantReaction =
            serde_json::from_value(norm).expect("messages::DeleteParticipantReaction");
        assert_eq!(parsed.msg_id, 10);

        let meta = lookup_function_meta("messages.deleteParticipantReactions").unwrap();
        let norm = normalize_rpc_params_sync(
            None,
            meta,
            json!({ "peerId": "me", "participantId": "me" }),
        )
        .unwrap();
        let _parsed: grammers_tl_types::functions::messages::DeleteParticipantReactions =
            serde_json::from_value(norm).expect("messages::DeleteParticipantReactions");

        let meta = lookup_function_meta("messages.editChatParticipantRank").unwrap();
        let norm = normalize_rpc_params_sync(
            None,
            meta,
            json!({ "peerId": "me", "participantId": "me", "rank": "Architect" }),
        )
        .unwrap();
        let parsed: grammers_tl_types::functions::messages::EditChatParticipantRank =
            serde_json::from_value(norm).expect("messages::EditChatParticipantRank");
        assert_eq!(parsed.rank, "Architect");

        // 10. messages.editMessage (chatId -> peer, messageId -> id, text -> message)
        let meta = lookup_function_meta("messages.editMessage").unwrap();
        let norm = normalize_rpc_params_sync(
            None,
            meta,
            json!({ "chatId": "me", "messageId": 77, "text": "Updated text" }),
        )
        .unwrap();
        let parsed: grammers_tl_types::functions::messages::EditMessage =
            serde_json::from_value(norm).expect("messages::EditMessage");
        assert_eq!(parsed.id, 77);
        assert_eq!(parsed.message.as_deref(), Some("Updated text"));

        // 11. messages.searchGlobal (default offset_peer: Empty + string filter)
        let meta = lookup_function_meta("messages.searchGlobal").unwrap();
        let norm = normalize_rpc_params_sync(
            None,
            meta,
            json!({ "q": "rust", "filter": "photos", "minDate": 0, "maxDate": 0, "offsetRate": 0, "offsetId": 0, "limit": 20 }),
        )
        .unwrap();
        let parsed: grammers_tl_types::functions::messages::SearchGlobal =
            serde_json::from_value(norm).expect("messages::SearchGlobal");
        assert!(matches!(
            parsed.offset_peer,
            grammers_tl_types::enums::InputPeer::Empty
        ));
        assert!(matches!(
            parsed.filter,
            grammers_tl_types::enums::MessagesFilter::InputMessagesFilterPhotos
        ));

        // 12. contacts.setBlocked (default limit: 20)
        let meta = lookup_function_meta("contacts.setBlocked").unwrap();
        let norm = normalize_rpc_params_sync(
            None,
            meta,
            json!({ "id": ["me"], "myStoriesFrom": false }),
        )
        .unwrap();
        let parsed: grammers_tl_types::functions::contacts::SetBlocked =
            serde_json::from_value(norm).expect("contacts::SetBlocked");
        assert_eq!(parsed.limit, 20);
        assert_eq!(parsed.id.len(), 1);

        // 13. toncenter.performApiRequest (isPost -> post, object query/payload -> JSON string)
        let meta = lookup_function_meta("toncenter.performApiRequest").unwrap();
        let norm = normalize_rpc_params_sync(
            None,
            meta,
            json!({ "endpoint": "/getAddressInformation", "isPost": true, "query": { "address": "EQ..." }, "payload": { "ok": 1 } }),
        )
        .unwrap();
        let parsed: grammers_tl_types::functions::toncenter::PerformApiRequest =
            serde_json::from_value(norm).expect("toncenter::PerformApiRequest");
        assert!(parsed.post);
        assert!(parsed.query.as_deref().unwrap().contains("EQ..."));
        assert!(parsed.payload.as_deref().unwrap().contains("ok"));

        // 14. wallet.tonConnectCloseSession (bodyHex -> body: bytes)
        let meta = lookup_function_meta("wallet.tonConnectCloseSession").unwrap();
        let norm = normalize_rpc_params_sync(
            None,
            meta,
            json!({ "sessionId": "9001", "bodyHex": "deadbeef" }),
        )
        .unwrap();
        let parsed: grammers_tl_types::functions::wallet::TonConnectCloseSession =
            serde_json::from_value(norm).expect("wallet::TonConnectCloseSession");
        assert_eq!(parsed.session_id, 9001);
        assert_eq!(parsed.body, Some(vec![0xde, 0xad, 0xbe, 0xef]));

        // 15. contacts.updateContactNote (string note -> TextWithEntities)
        let meta = lookup_function_meta("contacts.updateContactNote").unwrap();
        let norm = normalize_rpc_params_sync(
            None,
            meta,
            json!({ "userId": "me", "note": "Colleague" }),
        )
        .unwrap();
        let parsed: grammers_tl_types::functions::contacts::UpdateContactNote =
            serde_json::from_value(norm).expect("contacts::UpdateContactNote");
        match parsed.note {
            grammers_tl_types::enums::TextWithEntities::Entities(t) => {
                assert_eq!(t.text, "Colleague");
                assert!(t.entities.is_empty());
            }
        }

        // 16. messages.sendReaction (string reaction -> Vector<Reaction>)
        let meta = lookup_function_meta("messages.sendReaction").unwrap();
        let norm = normalize_rpc_params_sync(
            None,
            meta,
            json!({ "peerId": "me", "msgId": 5, "reaction": "🔥", "big": true, "addToRecent": true }),
        )
        .unwrap();
        let parsed: grammers_tl_types::functions::messages::SendReaction =
            serde_json::from_value(norm).expect("messages::SendReaction");
        assert!(parsed.big);
        assert_eq!(parsed.reaction.as_ref().map(|v| v.len()), Some(1));

        // 17. payments.getStarsTransactions (options unpacking + default peer: PeerSelf)
        let meta = lookup_function_meta("payments.getStarsTransactions").unwrap();
        let norm = normalize_rpc_params_sync(
            None,
            meta,
            json!({ "offset": "", "limit": 25, "options": { "inbound": true, "ton": true } }),
        )
        .unwrap();
        let parsed: grammers_tl_types::functions::payments::GetStarsTransactions =
            serde_json::from_value(norm).expect("payments::GetStarsTransactions");
        assert!(parsed.inbound);
        assert!(parsed.ton);
        assert_eq!(parsed.limit, 25);
        assert!(matches!(parsed.peer, grammers_tl_types::enums::InputPeer::PeerSelf));

        // 18. payments.getStarsStatus (default peer: PeerSelf)
        let meta = lookup_function_meta("payments.getStarsStatus").unwrap();
        let norm = normalize_rpc_params_sync(None, meta, json!({})).unwrap();
        let parsed: grammers_tl_types::functions::payments::GetStarsStatus =
            serde_json::from_value(norm).expect("payments::GetStarsStatus");
        assert!(matches!(parsed.peer, grammers_tl_types::enums::InputPeer::PeerSelf));

        // 19. bots.getBotCommands (scope: null / "default" -> BotCommandScope::Default)
        let meta = lookup_function_meta("bots.getBotCommands").unwrap();
        let norm = normalize_rpc_params_sync(None, meta, json!({ "scope": null, "langCode": "en" })).unwrap();
        let parsed: grammers_tl_types::functions::bots::GetBotCommands =
            serde_json::from_value(norm).expect("bots::GetBotCommands");
        assert!(matches!(parsed.scope, grammers_tl_types::enums::BotCommandScope::Default));
        assert_eq!(parsed.lang_code, "en");

        // 20. wallet.getUserAddresses (userIds -> id: Vector<InputUser>)
        let meta = lookup_function_meta("wallet.getUserAddresses").unwrap();
        let norm = normalize_rpc_params_sync(
            None,
            meta,
            json!({ "userIds": ["me"], "addresses": ["EQ123"], "force": true }),
        )
        .unwrap();
        let parsed: grammers_tl_types::functions::wallet::GetUserAddresses =
            serde_json::from_value(norm).expect("wallet::GetUserAddresses");
        assert!(parsed.force);
        assert_eq!(parsed.id.len(), 1);
        assert_eq!(parsed.addresses, vec!["EQ123"]);
    }
}
