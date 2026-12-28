use std::env;
use std::fs::{self, File};
use std::io::{BufWriter, Write};
use std::path::PathBuf;

use grammers_tl_parser::parse_tl_file;
use grammers_tl_parser::tl::{Category, Definition, NormalParameterType, Parameter, ParameterType, Type};

fn type_has_generic_ref(ty: &Type) -> bool {
    ty.generic_ref
        || ty
            .generic_arg
            .as_deref()
            .is_some_and(type_has_generic_ref)
}

fn def_has_generic_ref(def: &Definition) -> bool {
    if type_has_generic_ref(&def.ty) {
        return true;
    }
    def.params.iter().any(|param| match &param.ty {
        ParameterType::Flags => false,
        ParameterType::Normal(NormalParameterType { ty, .. }) => type_has_generic_ref(ty),
    })
}

/// Exact mirror of `grammers-tl-gen`'s `rusty_type_name` so every generated struct
/// path matches `grammers_tl_types::functions::*` 1:1.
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

/// Exact serde JSON field name for `grammers_tl_types` struct fields.
/// Note: `grammers-tl-gen` maps `"self"` -> `"is_self"`, and raw identifiers
/// (`r#type`, `r#final`, `r#loop`, `r#static`) serialize in serde without `r#`.
fn serde_param_snake_name(param: &Parameter) -> String {
    match param.name.as_str() {
        "self" => "is_self".to_string(),
        _ => param.name.to_ascii_lowercase(),
    }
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

fn to_kebab_case(input: &str) -> String {
    let chars: Vec<char> = input.chars().collect();
    let mut out = String::with_capacity(input.len() + 8);
    for (i, &c) in chars.iter().enumerate() {
        if c == '_' {
            out.push('-');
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
                    out.push('-');
                }
            }
            out.push(c.to_ascii_lowercase());
        } else {
            out.push(c);
        }
    }
    out
}

fn classify_param_kind(ty: &Type, has_flag: bool) -> &'static str {
    if has_flag && ty.name() == "true" {
        return "TlParamKind::Flag";
    }
    let target = if ty.name().eq_ignore_ascii_case("vector") {
        ty.generic_arg.as_deref().unwrap_or(ty)
    } else {
        ty
    };
    match target.full_name() {
        "InputPeer" => "TlParamKind::Peer",
        "InputUser" => "TlParamKind::User",
        "InputChannel" => "TlParamKind::Channel",
        "bytes" => "TlParamKind::Bytes",
        "long" => "TlParamKind::Int64",
        "int" => "TlParamKind::Int32",
        "Bool" => "TlParamKind::Bool",
        "string" => "TlParamKind::String",
        _ => "TlParamKind::Other",
    }
}

fn main() {
    tauri_build::build();

    println!("cargo:rerun-if-changed=tl/api.tl");
    println!("cargo:rerun-if-changed=../electron/mcp/data/mtprotoSchemaCompact.json");

    let manifest_dir = PathBuf::from(env::var("CARGO_MANIFEST_DIR").expect("CARGO_MANIFEST_DIR"));
    let api_tl_path = manifest_dir.join("tl").join("api.tl");
    let tl_contents = fs::read_to_string(&api_tl_path)
        .unwrap_or_else(|e| panic!("Failed to read {}: {e}", api_tl_path.display()));

    let mut functions: Vec<Definition> = parse_tl_file(&tl_contents)
        .filter_map(|res| match res {
            Ok(def) => Some(def),
            Err(err) => {
                eprintln!("TL: skipping unimplemented/parse-error item: {err:?}");
                None
            }
        })
        .filter(|def| def.category == Category::Functions && !def_has_generic_ref(def))
        .collect();

    functions.sort_by(|a, b| a.full_name().cmp(b.full_name()));

    let out_dir = PathBuf::from(env::var("OUT_DIR").expect("OUT_DIR"));
    let out_path = out_dir.join("raw_rpc_generated.rs");
    let file = File::create(&out_path)
        .unwrap_or_else(|e| panic!("Failed to create {}: {e}", out_path.display()));
    let mut w = BufWriter::new(file);

    writeln!(
        w,
        "// AUTO-GENERATED by src-tauri/build.rs from src-tauri/tl/api.tl (Layer 233). DO NOT EDIT."
    )
    .unwrap();
    writeln!(w).unwrap();
    writeln!(
        w,
        r#"#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum TlParamKind {{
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
}}

#[derive(Debug, Clone, Copy)]
pub struct TlParamSpec {{
    pub snake_name: &'static str,
    pub camel_name: &'static str,
    pub kind: TlParamKind,
    pub is_vec: bool,
}}

#[derive(Debug, Clone, Copy)]
pub struct TlFunctionMeta {{
    pub tl_name: &'static str,
    pub raw_channel: &'static str,
    pub namespace: &'static str,
    pub params: &'static [TlParamSpec],
}}
"#
    )
    .unwrap();

    writeln!(w, "pub static TL_FUNCTIONS: &[TlFunctionMeta] = &[").unwrap();
    for def in &functions {
        let tl_name = def.full_name();
        let ns = def.namespace().unwrap_or("");
        let kebab = to_kebab_case(def.name());
        let raw_channel = if ns.is_empty() {
            format!("telegram:root:{kebab}-raw")
        } else {
            format!("telegram:{ns}:{kebab}-raw")
        };

        writeln!(w, "    TlFunctionMeta {{").unwrap();
        writeln!(w, "        tl_name: {:?},", tl_name).unwrap();
        writeln!(w, "        raw_channel: {:?},", raw_channel).unwrap();
        writeln!(w, "        namespace: {:?},", ns).unwrap();
        writeln!(w, "        params: &[").unwrap();
        for param in &def.params {
            if let ParameterType::Normal(NormalParameterType { ty, flag }) = &param.ty {
                let snake = serde_param_snake_name(param);
                let camel = snake_to_camel(&snake);
                let kind = classify_param_kind(ty, flag.is_some());
                let is_vec = ty.name().eq_ignore_ascii_case("vector");
                writeln!(
                    w,
                    "            TlParamSpec {{ snake_name: {:?}, camel_name: {:?}, kind: {}, is_vec: {} }},",
                    snake, camel, kind, is_vec
                )
                .unwrap();
            }
        }
        writeln!(w, "        ],").unwrap();
        writeln!(w, "    }},").unwrap();
    }
    writeln!(w, "];").unwrap();
    writeln!(w).unwrap();

    writeln!(w, "static TL_METHOD_NAMES: &[&str] = &[").unwrap();
    for def in &functions {
        writeln!(w, "    {:?},", def.full_name()).unwrap();
    }
    writeln!(w, "];").unwrap();
    writeln!(w).unwrap();

    writeln!(
        w,
        r#"pub fn get_all_tl_method_names() -> &'static [&'static str] {{
    TL_METHOD_NAMES
}}

fn normalize_lookup_key(input: &str) -> (String, String) {{
    let trimmed = input.trim();
    let body = trimmed.strip_prefix("telegram:").unwrap_or(trimmed);
    let body = body.strip_suffix("-raw").unwrap_or(body);

    let (ns, name) = if let Some((ns, name)) = body.split_once(':') {{
        let ns = if ns == "root" {{ "" }} else {{ ns }};
        (ns, name)
    }} else if let Some((ns, name)) = body.split_once('.') {{
        (ns, name)
    }} else {{
        ("", body)
    }};

    let norm_ns = ns.to_ascii_lowercase();
    let norm_name: String = name
        .chars()
        .filter(|&c| c != '-' && c != '_')
        .map(|c| c.to_ascii_lowercase())
        .collect();
    (norm_ns, norm_name)
}}

fn tl_name_matches_normalized(tl_name: &str, target_ns: &str, target_name: &str) -> bool {{
    let (ns, name) = match tl_name.split_once('.') {{
        Some((ns, name)) => (ns, name),
        None => ("", tl_name),
    }};
    if !ns.eq_ignore_ascii_case(target_ns) {{
        return false;
    }}
    let mut chars = name
        .chars()
        .filter(|&c| c != '_')
        .map(|c| c.to_ascii_lowercase());
    let mut target_chars = target_name.chars();
    loop {{
        match (chars.next(), target_chars.next()) {{
            (Some(a), Some(b)) if a == b => continue,
            (None, None) => return true,
            _ => return false,
        }}
    }}
}}

pub fn lookup_function_meta(method_or_channel: &str) -> Option<&'static TlFunctionMeta> {{
    if let Ok(idx) = TL_FUNCTIONS.binary_search_by_key(&method_or_channel, |m| m.tl_name) {{
        return Some(&TL_FUNCTIONS[idx]);
    }}
    if let Some(found) = TL_FUNCTIONS
        .iter()
        .find(|m| m.raw_channel == method_or_channel)
    {{
        return Some(found);
    }}
    let (norm_ns, norm_name) = normalize_lookup_key(method_or_channel);
    if norm_name.is_empty() {{
        return None;
    }}
    TL_FUNCTIONS
        .iter()
        .find(|m| tl_name_matches_normalized(m.tl_name, &norm_ns, &norm_name))
}}

async fn invoke_typed_rpc<R>(
    client: &grammers_client::Client,
    tl_method: &str,
    normalized_params: serde_json::Value,
) -> Result<serde_json::Value, String>
where
    R: grammers_tl_types::RemoteCall + serde::de::DeserializeOwned,
    R::Return: serde::Serialize,
{{
    let req: R = serde_json::from_value(normalized_params)
        .map_err(|e| format!("Invalid params for {{tl_method}}: {{e}}"))?;
    let resp = client
        .invoke(&req)
        .await
        .map_err(|e| format!("MTProto RPC {{tl_method}} failed: {{e}}"))?;
    serde_json::to_value(&resp)
        .map_err(|e| format!("Failed to serialize response for {{tl_method}}: {{e}}"))
}}

pub async fn invoke_generated_raw_rpc(
    client: &grammers_client::Client,
    tl_method: &str,
    normalized_params: serde_json::Value,
) -> Result<serde_json::Value, String> {{
    let resolved_method = if tl_method.contains(':') {{
        lookup_function_meta(tl_method)
            .map(|m| m.tl_name)
            .unwrap_or(tl_method)
    }} else {{
        tl_method
    }};

    match resolved_method {{"#
    )
    .unwrap();

    for def in &functions {
        let tl_name = def.full_name();
        let struct_name = rusty_type_name(def.name());
        let rust_path = match def.namespace() {
            Some(ns) => format!("grammers_tl_types::functions::{ns}::{struct_name}"),
            None => format!("grammers_tl_types::functions::{struct_name}"),
        };
        writeln!(
            w,
            "        {:?} => invoke_typed_rpc::<{}>(client, resolved_method, normalized_params).await,",
            tl_name, rust_path
        )
        .unwrap();
    }

    writeln!(
        w,
        r#"        _ => Err(format!("Unsupported or unknown MTProto TL method: {{tl_method}}")),
    }}
}}"#
    )
    .unwrap();

    w.flush().unwrap();
}
