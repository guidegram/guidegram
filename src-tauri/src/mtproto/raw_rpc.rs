use crate::mtproto::client_pool::MtprotoPool;
use crate::mtproto::raw_rpc_norm::{normalize_rpc_params, normalize_rpc_response};
use serde_json::Value;

include!(concat!(env!("OUT_DIR"), "/raw_rpc_generated.rs"));

pub fn get_all_mtproto_methods() -> Vec<String> {
    get_all_tl_method_names()
        .iter()
        .map(|s| (*s).to_string())
        .collect()
}

pub async fn invoke_mtproto_rpc(
    pool: &MtprotoPool,
    account_id: &str,
    method_or_channel: &str,
    params_json: Value,
) -> Result<Value, String> {
    let meta = lookup_function_meta(method_or_channel).ok_or_else(|| {
        format!("Unsupported or unknown MTProto TL method/channel: {method_or_channel}")
    })?;

    let client = pool.get_connected_client(account_id)?;
    let normalized_params = normalize_rpc_params(pool, account_id, meta, params_json).await?;
    let raw_response = invoke_generated_raw_rpc(&client, meta.tl_name, normalized_params).await?;
    Ok(normalize_rpc_response(raw_response))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_lookup_function_meta_and_method_count() {
        let all = get_all_mtproto_methods();
        assert!(
            all.len() >= 910,
            "Expected >= 910 Layer 239 methods, got {}",
            all.len()
        );

        let m1 = lookup_function_meta("messages.getHistory").expect("messages.getHistory");
        assert_eq!(m1.tl_name, "messages.getHistory");
        assert_eq!(m1.raw_channel, "telegram:messages:get-history-raw");

        let m2 = lookup_function_meta("telegram:messages:get-history-raw")
            .expect("telegram:messages:get-history-raw");
        assert_eq!(m2.tl_name, "messages.getHistory");

        let m3 = lookup_function_meta("account.getPrivacy").expect("account.getPrivacy");
        assert_eq!(m3.tl_name, "account.getPrivacy");
        assert_eq!(m3.raw_channel, "telegram:account:get-privacy-raw");

        let m4 = lookup_function_meta("telegram:account:get-privacy-raw")
            .expect("telegram:account:get-privacy-raw");
        assert_eq!(m4.tl_name, "account.getPrivacy");
    }
}
