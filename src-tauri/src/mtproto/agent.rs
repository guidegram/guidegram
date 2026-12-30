use crate::mtproto::client_pool::MtprotoPool;
use crate::storage::vault_repo::scrub_secret_text;
use grammers_tl_types as tl;
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AgentProviderDto {
    pub id: String,
    pub title: String,
    pub vendor: String,
    pub key_url: String,
    pub models_searchable: bool,
    pub icon_emoji_id: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AgentProvidersResult {
    pub hash: String,
    pub not_modified: bool,
    pub providers: Vec<AgentProviderDto>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AgentModelDto {
    pub id: String,
    pub name: String,
    pub description: Option<String>,
    pub effort_supported: bool,
    pub icon_emoji_id: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AgentModelsResult {
    pub models: Vec<AgentModelDto>,
    pub next_offset: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AgentProviderKeyDto {
    pub provider: String,
    pub key_last4: String,
    pub date_connected: i32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AgentSettingsResult {
    pub effort_supported: bool,
    pub keys: Vec<AgentProviderKeyDto>,
    pub active_provider: Option<String>,
    pub model: Option<String>,
    pub model_name: Option<String>,
    pub effort: Option<String>,
}

#[derive(Debug, Clone, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct AiComposeToneInput {
    pub kind: Option<String>,
    pub tone: Option<String>,
    pub id: Option<i64>,
    pub access_hash: Option<i64>,
    pub slug: Option<String>,
    pub custom_prompt: Option<String>,
}

#[derive(Debug, Clone, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct AiComposeStyleInput {
    #[serde(default)]
    pub emojify: bool,
    #[serde(default)]
    pub proofread: bool,
    pub to_lang: Option<String>,
    pub tone: Option<AiComposeToneInput>,
}

fn map_settings(res: tl::enums::agent::Settings) -> AgentSettingsResult {
    let tl::enums::agent::Settings::Settings(s) = res;
    let keys = s
        .keys
        .into_iter()
        .map(|k| {
            let tl::enums::agent::ProviderKey::Key(pk) = k;
            AgentProviderKeyDto {
                provider: pk.provider,
                key_last4: pk.key_last4,
                date_connected: pk.date_connected,
            }
        })
        .collect();

    AgentSettingsResult {
        effort_supported: s.effort_supported,
        keys,
        active_provider: s.active_provider,
        model: s.model,
        model_name: s.model_name,
        effort: s.effort,
    }
}

pub fn build_input_ai_compose_tone(
    input: Option<AiComposeToneInput>,
) -> Result<Option<tl::enums::InputAiComposeTone>, String> {
    let Some(t) = input else {
        return Ok(None);
    };

    let kind = t
        .kind
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_ascii_lowercase);

    match kind.as_deref() {
        Some("id") => {
            let id = t
                .id
                .ok_or_else(|| "tone.id is required for kind='id'".to_string())?;
            let access_hash = t.access_hash.unwrap_or(0);
            Ok(Some(tl::enums::InputAiComposeTone::Id(
                tl::types::InputAiComposeToneId { id, access_hash },
            )))
        }
        Some("slug") => {
            let slug = t
                .slug
                .as_deref()
                .map(str::trim)
                .filter(|s| !s.is_empty())
                .ok_or_else(|| "tone.slug is required for kind='slug'".to_string())?
                .to_string();
            Ok(Some(tl::enums::InputAiComposeTone::Slug(
                tl::types::InputAiComposeToneSlug { slug },
            )))
        }
        Some("single_use") | Some("singleuse") | Some("custom") => {
            let custom_prompt = t
                .custom_prompt
                .as_deref()
                .map(str::trim)
                .filter(|s| !s.is_empty())
                .ok_or_else(|| {
                    "tone.customPrompt is required for kind='single_use'".to_string()
                })?
                .to_string();
            Ok(Some(tl::enums::InputAiComposeTone::SingleUse(
                tl::types::InputAiComposeToneSingleUse { custom_prompt },
            )))
        }
        Some("default") => {
            let tone = t
                .tone
                .as_deref()
                .map(str::trim)
                .filter(|s| !s.is_empty())
                .ok_or_else(|| "tone.tone is required for kind='default'".to_string())?
                .to_string();
            Ok(Some(tl::enums::InputAiComposeTone::Default(
                tl::types::InputAiComposeToneDefault { tone },
            )))
        }
        None => {
            if let (Some(id), Some(access_hash)) = (t.id, t.access_hash) {
                Ok(Some(tl::enums::InputAiComposeTone::Id(
                    tl::types::InputAiComposeToneId { id, access_hash },
                )))
            } else if let Some(slug) = t.slug.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
                Ok(Some(tl::enums::InputAiComposeTone::Slug(
                    tl::types::InputAiComposeToneSlug {
                        slug: slug.to_string(),
                    },
                )))
            } else if let Some(cp) = t
                .custom_prompt
                .as_deref()
                .map(str::trim)
                .filter(|s| !s.is_empty())
            {
                Ok(Some(tl::enums::InputAiComposeTone::SingleUse(
                    tl::types::InputAiComposeToneSingleUse {
                        custom_prompt: cp.to_string(),
                    },
                )))
            } else if let Some(tone) = t.tone.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
                Ok(Some(tl::enums::InputAiComposeTone::Default(
                    tl::types::InputAiComposeToneDefault {
                        tone: tone.to_string(),
                    },
                )))
            } else {
                Ok(None)
            }
        }
        Some(other) => Err(format!("Unsupported InputAiComposeTone kind '{other}'")),
    }
}

pub fn build_input_ai_compose_style(
    input: Option<AiComposeStyleInput>,
) -> Result<Option<tl::enums::InputAiComposeStyle>, String> {
    let Some(s) = input else {
        return Ok(None);
    };
    let tone = build_input_ai_compose_tone(s.tone)?;
    let to_lang = s
        .to_lang
        .as_deref()
        .map(str::trim)
        .filter(|v| !v.is_empty())
        .map(str::to_string);
    if !s.emojify && !s.proofread && tone.is_none() && to_lang.is_none() {
        return Ok(None);
    }
    Ok(Some(tl::enums::InputAiComposeStyle::Style(
        tl::types::InputAiComposeStyle {
            emojify: s.emojify,
            proofread: s.proofread,
            tone,
            to_lang,
        },
    )))
}

pub async fn get_providers(
    pool: &MtprotoPool,
    account_id: &str,
    hash: i64,
) -> Result<AgentProvidersResult, String> {
    let client = pool.get_connected_client(account_id)?;
    let res = client
        .invoke(&tl::functions::agent::GetProviders { hash })
        .await
        .map_err(|e| format!("agent.getProviders failed: {e}"))?;

    match res {
        tl::enums::agent::Providers::NotModified => Ok(AgentProvidersResult {
            hash: hash.to_string(),
            not_modified: true,
            providers: Vec::new(),
        }),
        tl::enums::agent::Providers::Providers(p) => {
            let providers = p
                .providers
                .into_iter()
                .map(|prov| {
                    let tl::enums::agent::Provider::AgentProvider(item) = prov;
                    AgentProviderDto {
                        id: item.id,
                        title: item.title,
                        vendor: item.vendor,
                        key_url: item.key_url,
                        models_searchable: item.models_searchable,
                        icon_emoji_id: item.icon_emoji_id.map(|id| id.to_string()),
                    }
                })
                .collect();
            Ok(AgentProvidersResult {
                hash: p.hash.to_string(),
                not_modified: false,
                providers,
            })
        }
    }
}

pub async fn get_models(
    pool: &MtprotoPool,
    account_id: &str,
    provider: &str,
    query: Option<String>,
    offset: Option<String>,
    limit: i32,
) -> Result<AgentModelsResult, String> {
    let clean_provider = provider.trim();
    if clean_provider.is_empty() {
        return Err("provider is required for agent.getModels".to_string());
    }
    let client = pool.get_connected_client(account_id)?;
    let res = client
        .invoke(&tl::functions::agent::GetModels {
            provider: clean_provider.to_string(),
            query: query.and_then(|q| {
                let t = q.trim().to_string();
                if t.is_empty() {
                    None
                } else {
                    Some(t)
                }
            }),
            offset: offset.and_then(|o| {
                let t = o.trim().to_string();
                if t.is_empty() {
                    None
                } else {
                    Some(t)
                }
            }),
            limit: limit.clamp(1, 200),
        })
        .await
        .map_err(|e| format!("agent.getModels failed: {e}"))?;

    let tl::enums::agent::Models::Models(m) = res;
    let models = m
        .models
        .into_iter()
        .map(|model| {
            let tl::enums::agent::Model::AgentModel(item) = model;
            AgentModelDto {
                id: item.id,
                name: item.name,
                description: item.description,
                effort_supported: item.effort_supported,
                icon_emoji_id: item.icon_emoji_id.map(|id| id.to_string()),
            }
        })
        .collect();

    Ok(AgentModelsResult {
        models,
        next_offset: m.next_offset,
    })
}

pub async fn get_settings(
    pool: &MtprotoPool,
    account_id: &str,
) -> Result<AgentSettingsResult, String> {
    let client = pool.get_connected_client(account_id)?;
    let res = client
        .invoke(&tl::functions::agent::GetSettings {})
        .await
        .map_err(|e| format!("agent.getSettings failed: {e}"))?;
    Ok(map_settings(res))
}

pub async fn connect(
    pool: &MtprotoPool,
    account_id: &str,
    provider: &str,
    key: &str,
) -> Result<AgentSettingsResult, String> {
    let clean_provider = provider.trim();
    let clean_key = key.trim();
    if clean_provider.is_empty() {
        return Err("provider is required for agent.connect".to_string());
    }
    if clean_key.is_empty() {
        return Err("key is required for agent.connect".to_string());
    }
    let client = pool.get_connected_client(account_id)?;
    let res = client
        .invoke(&tl::functions::agent::Connect {
            provider: clean_provider.to_string(),
            key: clean_key.to_string(),
        })
        .await
        .map_err(|e| scrub_secret_text(&format!("agent.connect failed: {e}"), Some(clean_key)))?;
    Ok(map_settings(res))
}

pub async fn disconnect(
    pool: &MtprotoPool,
    account_id: &str,
    provider: &str,
) -> Result<AgentSettingsResult, String> {
    let clean_provider = provider.trim();
    if clean_provider.is_empty() {
        return Err("provider is required for agent.disconnect".to_string());
    }
    let client = pool.get_connected_client(account_id)?;
    let res = client
        .invoke(&tl::functions::agent::Disconnect {
            provider: clean_provider.to_string(),
        })
        .await
        .map_err(|e| format!("agent.disconnect failed: {e}"))?;
    Ok(map_settings(res))
}

pub async fn set_active_provider(
    pool: &MtprotoPool,
    account_id: &str,
    provider: &str,
) -> Result<AgentSettingsResult, String> {
    let clean_provider = provider.trim();
    if clean_provider.is_empty() {
        return Err("provider is required for agent.setActiveProvider".to_string());
    }
    let client = pool.get_connected_client(account_id)?;
    let res = client
        .invoke(&tl::functions::agent::SetActiveProvider {
            provider: clean_provider.to_string(),
        })
        .await
        .map_err(|e| format!("agent.setActiveProvider failed: {e}"))?;
    Ok(map_settings(res))
}

pub async fn set_model(
    pool: &MtprotoPool,
    account_id: &str,
    model: &str,
) -> Result<AgentSettingsResult, String> {
    let clean_model = model.trim();
    if clean_model.is_empty() {
        return Err("model is required for agent.setModel".to_string());
    }
    let client = pool.get_connected_client(account_id)?;
    let res = client
        .invoke(&tl::functions::agent::SetModel {
            model: clean_model.to_string(),
        })
        .await
        .map_err(|e| format!("agent.setModel failed: {e}"))?;
    Ok(map_settings(res))
}

pub async fn set_effort(
    pool: &MtprotoPool,
    account_id: &str,
    effort: &str,
) -> Result<AgentSettingsResult, String> {
    let clean_effort = effort.trim();
    if clean_effort.is_empty() {
        return Err("effort is required for agent.setEffort".to_string());
    }
    let client = pool.get_connected_client(account_id)?;
    let res = client
        .invoke(&tl::functions::agent::SetEffort {
            effort: clean_effort.to_string(),
        })
        .await
        .map_err(|e| format!("agent.setEffort failed: {e}"))?;
    Ok(map_settings(res))
}

pub async fn set_chat_style(
    pool: &MtprotoPool,
    account_id: &str,
    peer_id: &str,
    style: Option<AiComposeStyleInput>,
) -> Result<bool, String> {
    let clean_peer = peer_id.trim();
    if clean_peer.is_empty() {
        return Err("peerId is required for aicompose.setChatStyle".to_string());
    }
    let client = pool.get_connected_client(account_id)?;
    let peer = pool.resolve_input_peer(account_id, clean_peer).await?;
    let tl_style = build_input_ai_compose_style(style)?;
    client
        .invoke(&tl::functions::aicompose::SetChatStyle {
            peer,
            style: tl_style,
        })
        .await
        .map_err(|e| format!("aicompose.setChatStyle failed: {e}"))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_build_input_ai_compose_style_variants() {
        assert!(build_input_ai_compose_style(None).unwrap().is_none());
        assert!(build_input_ai_compose_style(Some(AiComposeStyleInput::default()))
            .unwrap()
            .is_none());

        let style = build_input_ai_compose_style(Some(AiComposeStyleInput {
            emojify: true,
            proofread: true,
            to_lang: Some("fa".to_string()),
            tone: Some(AiComposeToneInput {
                kind: Some("slug".to_string()),
                slug: Some("formal".to_string()),
                ..Default::default()
            }),
        }))
        .unwrap()
        .expect("style constructed");

        let tl::enums::InputAiComposeStyle::Style(inner) = style;
        assert!(inner.emojify);
        assert!(inner.proofread);
        assert_eq!(inner.to_lang.as_deref(), Some("fa"));
        assert!(matches!(
            inner.tone,
            Some(tl::enums::InputAiComposeTone::Slug(tl::types::InputAiComposeToneSlug { ref slug })) if slug == "formal"
        ));

        let custom = build_input_ai_compose_style(Some(AiComposeStyleInput {
            emojify: false,
            proofread: false,
            to_lang: None,
            tone: Some(AiComposeToneInput {
                custom_prompt: Some("Be concise".to_string()),
                ..Default::default()
            }),
        }))
        .unwrap()
        .expect("custom prompt style");
        let tl::enums::InputAiComposeStyle::Style(c_inner) = custom;
        assert!(matches!(
            c_inner.tone,
            Some(tl::enums::InputAiComposeTone::SingleUse(tl::types::InputAiComposeToneSingleUse { ref custom_prompt })) if custom_prompt == "Be concise"
        ));
    }
}
