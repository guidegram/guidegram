use crate::models::{PrivacySecuritySettings, TwoFactorStatus};
use crate::mtproto::client_pool::MtprotoPool;
use crate::security::passcode::PasscodeGuard;
use grammers_tl_types as tl;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct ActiveSessionItem {
    pub hash: String,
    pub device_model: String,
    pub platform: String,
    pub system_version: String,
    pub app_name: String,
    pub app_version: String,
    pub date_active: i32,
    pub date_created: i32,
    pub ip: String,
    pub country: String,
    pub region: String,
    pub is_current: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct NotifySettingsInput {
    pub show_previews: Option<bool>,
    pub silent: Option<bool>,
    pub mute_until: Option<i32>,
    pub stories_muted: Option<bool>,
    pub stories_hide_sender: Option<bool>,
}

fn parse_privacy_key(key: &str) -> Result<tl::enums::InputPrivacyKey, String> {
    let clean = key.trim();
    match clean {
        "statusTimestamp" | "lastSeen" | "inputPrivacyKeyStatusTimestamp" => {
            Ok(tl::enums::InputPrivacyKey::StatusTimestamp)
        }
        "chatInvite" | "invites" | "inputPrivacyKeyChatInvite" => {
            Ok(tl::enums::InputPrivacyKey::ChatInvite)
        }
        "phoneCall" | "calls" | "inputPrivacyKeyPhoneCall" => {
            Ok(tl::enums::InputPrivacyKey::PhoneCall)
        }
        "phoneP2P" | "callsP2P" | "inputPrivacyKeyPhoneP2P" => {
            Ok(tl::enums::InputPrivacyKey::PhoneP2P)
        }
        "forwards" | "forwardedMessages" | "inputPrivacyKeyForwards" => {
            Ok(tl::enums::InputPrivacyKey::Forwards)
        }
        "profilePhoto" | "profilePhotos" | "inputPrivacyKeyProfilePhoto" => {
            Ok(tl::enums::InputPrivacyKey::ProfilePhoto)
        }
        "phoneNumber" | "inputPrivacyKeyPhoneNumber" => {
            Ok(tl::enums::InputPrivacyKey::PhoneNumber)
        }
        "addedByPhone" | "inputPrivacyKeyAddedByPhone" => {
            Ok(tl::enums::InputPrivacyKey::AddedByPhone)
        }
        "voiceMessages" | "inputPrivacyKeyVoiceMessages" => {
            Ok(tl::enums::InputPrivacyKey::VoiceMessages)
        }
        "about" | "bio" | "inputPrivacyKeyAbout" => Ok(tl::enums::InputPrivacyKey::About),
        "birthday" | "inputPrivacyKeyBirthday" => Ok(tl::enums::InputPrivacyKey::Birthday),
        "starGiftsAutoSave" | "gifts" | "inputPrivacyKeyStarGiftsAutoSave" => {
            Ok(tl::enums::InputPrivacyKey::StarGiftsAutoSave)
        }
        "noPaidMessages" | "messages" | "inputPrivacyKeyNoPaidMessages" => {
            Ok(tl::enums::InputPrivacyKey::NoPaidMessages)
        }
        "savedMusic" | "inputPrivacyKeySavedMusic" => {
            Ok(tl::enums::InputPrivacyKey::SavedMusic)
        }
        _ => serde_json::from_value(Value::String(clean.to_string()))
            .map_err(|e| format!("Unknown privacy key '{clean}': {e}")),
    }
}

fn summarize_privacy_rules(rules: &[tl::enums::PrivacyRule], fallback: &str) -> String {
    if rules.is_empty() {
        return fallback.to_string();
    }
    let mut base = "Everybody";
    let mut allowed_count = 0usize;
    let mut disallowed_count = 0usize;

    for rule in rules {
        match rule {
            tl::enums::PrivacyRule::PrivacyValueDisallowAll => base = "Nobody",
            tl::enums::PrivacyRule::PrivacyValueAllowContacts => base = "My contacts",
            tl::enums::PrivacyRule::PrivacyValueAllowAll => base = "Everybody",
            tl::enums::PrivacyRule::PrivacyValueAllowUsers(u) => {
                allowed_count += u.users.len();
            }
            tl::enums::PrivacyRule::PrivacyValueDisallowUsers(u) => {
                disallowed_count += u.users.len();
            }
            tl::enums::PrivacyRule::PrivacyValueAllowChatParticipants(c) => {
                allowed_count += c.chats.len();
            }
            tl::enums::PrivacyRule::PrivacyValueDisallowChatParticipants(c) => {
                disallowed_count += c.chats.len();
            }
            _ => {}
        }
    }

    match base {
        "Nobody" => {
            if allowed_count > 0 {
                format!("Nobody (+{allowed_count})")
            } else {
                "Nobody".to_string()
            }
        }
        "Everybody" => {
            if disallowed_count > 0 {
                format!("Everybody (-{disallowed_count})")
            } else {
                "Everybody".to_string()
            }
        }
        "My contacts" => match (allowed_count > 0, disallowed_count > 0) {
            (true, true) => format!("My contacts (+{allowed_count}, -{disallowed_count})"),
            (true, false) => format!("My contacts (+{allowed_count})"),
            (false, true) => format!("My contacts (-{disallowed_count})"),
            (false, false) => "My contacts".to_string(),
        },
        _ => fallback.to_string(),
    }
}

pub async fn get_authorizations(
    pool: &MtprotoPool,
    account_id: &str,
) -> Result<Value, String> {
    let client = pool.get_connected_client(account_id)?;
    let res = client
        .invoke(&tl::functions::account::GetAuthorizations {})
        .await
        .map_err(|e| format!("account.getAuthorizations failed: {e}"))?;
    serde_json::to_value(&res).map_err(|e| e.to_string())
}

pub async fn get_active_sessions(
    pool: &MtprotoPool,
    account_id: &str,
) -> Result<Vec<ActiveSessionItem>, String> {
    let client = pool.get_connected_client(account_id)?;
    let res = client
        .invoke(&tl::functions::account::GetAuthorizations {})
        .await
        .map_err(|e| format!("account.getAuthorizations failed: {e}"))?;

    let tl::enums::account::Authorizations::Authorizations(auths) = res;
    Ok(auths
        .authorizations
        .into_iter()
        .map(|tl::enums::Authorization::Authorization(a)| ActiveSessionItem {
            hash: a.hash.to_string(),
            device_model: a.device_model,
            platform: a.platform,
            system_version: a.system_version,
            app_name: a.app_name,
            app_version: a.app_version,
            date_active: a.date_active,
            date_created: a.date_created,
            ip: a.ip,
            country: a.country,
            region: a.region,
            is_current: a.current,
        })
        .collect())
}

pub async fn terminate_session(
    pool: &MtprotoPool,
    account_id: &str,
    hash: &str,
) -> Result<bool, String> {
    let client = pool.get_connected_client(account_id)?;
    let hash_val = hash
        .trim()
        .parse::<i64>()
        .map_err(|_| format!("Invalid session hash: {hash}"))?;

    client
        .invoke(&tl::functions::account::ResetAuthorization { hash: hash_val })
        .await
        .map_err(|e| format!("account.resetAuthorization failed: {e}"))
}

pub async fn reset_authorizations(pool: &MtprotoPool, account_id: &str) -> Result<bool, String> {
    let client = pool.get_connected_client(account_id)?;
    client
        .invoke(&tl::functions::auth::ResetAuthorizations {})
        .await
        .map_err(|e| format!("auth.resetAuthorizations failed: {e}"))
}

pub async fn get_two_factor_status(
    pool: &MtprotoPool,
    account_id: &str,
) -> Result<TwoFactorStatus, String> {
    let client = pool.get_connected_client(account_id)?;
    let res = client
        .invoke(&tl::functions::account::GetPassword {})
        .await
        .map_err(|e| format!("account.getPassword failed: {e}"))?;

    let tl::enums::account::Password::Password(pwd) = res;
    Ok(TwoFactorStatus {
        has_password: pwd.has_password,
        has_recovery: pwd.has_recovery,
        hint: pwd.hint,
        email_pattern: pwd.email_unconfirmed_pattern,
    })
}

pub async fn get_privacy_rules(
    pool: &MtprotoPool,
    account_id: &str,
    key: &str,
) -> Result<Value, String> {
    let client = pool.get_connected_client(account_id)?;
    let tl_key = parse_privacy_key(key)?;
    let res = client
        .invoke(&tl::functions::account::GetPrivacy { key: tl_key })
        .await
        .map_err(|e| format!("account.getPrivacy failed: {e}"))?;
    serde_json::to_value(&res).map_err(|e| e.to_string())
}

pub async fn set_privacy_rules(
    pool: &MtprotoPool,
    account_id: &str,
    key: &str,
    rules_json: &Value,
) -> Result<Value, String> {
    let client = pool.get_connected_client(account_id)?;
    let tl_key = parse_privacy_key(key)?;

    let mut rules: Vec<tl::enums::InputPrivacyRule> = Vec::new();
    let arr = rules_json
        .as_array()
        .ok_or_else(|| "Privacy rules must be an array.".to_string())?;

    for item in arr {
        if let Some(tag) = item
            .as_str()
            .or_else(|| item.get("_").and_then(|v| v.as_str()))
        {
            match tag {
                "allowAll" | "everybody" | "inputPrivacyValueAllowAll" => {
                    rules.push(tl::enums::InputPrivacyRule::InputPrivacyValueAllowAll);
                }
                "allowContacts" | "contacts" | "inputPrivacyValueAllowContacts" => {
                    rules.push(tl::enums::InputPrivacyRule::InputPrivacyValueAllowContacts);
                }
                "disallowAll" | "nobody" | "inputPrivacyValueDisallowAll" => {
                    rules.push(tl::enums::InputPrivacyRule::InputPrivacyValueDisallowAll);
                }
                "disallowContacts" | "inputPrivacyValueDisallowContacts" => {
                    rules.push(tl::enums::InputPrivacyRule::InputPrivacyValueDisallowContacts);
                }
                "allowCloseFriends" | "inputPrivacyValueAllowCloseFriends" => {
                    rules.push(tl::enums::InputPrivacyRule::InputPrivacyValueAllowCloseFriends);
                }
                "allowPremium" | "inputPrivacyValueAllowPremium" => {
                    rules.push(tl::enums::InputPrivacyRule::InputPrivacyValueAllowPremium);
                }
                "allowBots" | "inputPrivacyValueAllowBots" => {
                    rules.push(tl::enums::InputPrivacyRule::InputPrivacyValueAllowBots);
                }
                "disallowBots" | "inputPrivacyValueDisallowBots" => {
                    rules.push(tl::enums::InputPrivacyRule::InputPrivacyValueDisallowBots);
                }
                "inputPrivacyValueAllowUsers" | "allowUsers" => {
                    let mut users = Vec::new();
                    if let Some(list) = item.get("users").and_then(|v| v.as_array()) {
                        for u in list {
                            if let Some(uid) = u
                                .as_str()
                                .map(str::to_string)
                                .or_else(|| u.as_i64().map(|n| n.to_string()))
                            {
                                if let Ok(iu) = pool.resolve_input_user(account_id, &uid).await {
                                    users.push(iu);
                                }
                            }
                        }
                    }
                    rules.push(tl::enums::InputPrivacyRule::InputPrivacyValueAllowUsers(
                        tl::types::InputPrivacyValueAllowUsers { users },
                    ));
                }
                "inputPrivacyValueDisallowUsers" | "disallowUsers" => {
                    let mut users = Vec::new();
                    if let Some(list) = item.get("users").and_then(|v| v.as_array()) {
                        for u in list {
                            if let Some(uid) = u
                                .as_str()
                                .map(str::to_string)
                                .or_else(|| u.as_i64().map(|n| n.to_string()))
                            {
                                if let Ok(iu) = pool.resolve_input_user(account_id, &uid).await {
                                    users.push(iu);
                                }
                            }
                        }
                    }
                    rules.push(
                        tl::enums::InputPrivacyRule::InputPrivacyValueDisallowUsers(
                            tl::types::InputPrivacyValueDisallowUsers { users },
                        ),
                    );
                }
                _ => {
                    if let Ok(parsed) =
                        serde_json::from_value::<tl::enums::InputPrivacyRule>(item.clone())
                    {
                        rules.push(parsed);
                    }
                }
            }
        } else if let Ok(parsed) =
            serde_json::from_value::<tl::enums::InputPrivacyRule>(item.clone())
        {
            rules.push(parsed);
        }
    }

    let res = client
        .invoke(&tl::functions::account::SetPrivacy { key: tl_key, rules })
        .await
        .map_err(|e| format!("account.setPrivacy failed: {e}"))?;
    serde_json::to_value(&res).map_err(|e| e.to_string())
}

pub async fn get_privacy_settings(
    pool: &MtprotoPool,
    account_id: &str,
) -> Result<PrivacySecuritySettings, String> {
    let client = pool.get_connected_client(account_id)?;
    let passcode_guard = PasscodeGuard::new(Some(&pool.paths.data_dir));
    let local_passcode = passcode_guard.is_passcode_set();

    let (
        blocked_res,
        sessions_res,
        web_sessions_res,
        pwd_res,
        passkeys_res,
        ttl_res,
        phone_res,
        last_seen_res,
        photos_res,
        forwards_res,
        calls_res,
        voice_res,
        invites_res,
        bio_res,
        birthday_res,
        gifts_res,
        no_paid_res,
        saved_music_res,
    ) = tokio::join!(
        client.invoke(&tl::functions::contacts::GetBlocked {
            my_stories_from: false,
            offset: 0,
            limit: 1,
        }),
        client.invoke(&tl::functions::account::GetAuthorizations {}),
        client.invoke(&tl::functions::account::GetWebAuthorizations {}),
        client.invoke(&tl::functions::account::GetPassword {}),
        client.invoke(&tl::functions::account::GetPasskeys {}),
        client.invoke(&tl::functions::messages::GetDefaultHistoryTtl {}),
        client.invoke(&tl::functions::account::GetPrivacy {
            key: tl::enums::InputPrivacyKey::PhoneNumber,
        }),
        client.invoke(&tl::functions::account::GetPrivacy {
            key: tl::enums::InputPrivacyKey::StatusTimestamp,
        }),
        client.invoke(&tl::functions::account::GetPrivacy {
            key: tl::enums::InputPrivacyKey::ProfilePhoto,
        }),
        client.invoke(&tl::functions::account::GetPrivacy {
            key: tl::enums::InputPrivacyKey::Forwards,
        }),
        client.invoke(&tl::functions::account::GetPrivacy {
            key: tl::enums::InputPrivacyKey::PhoneCall,
        }),
        client.invoke(&tl::functions::account::GetPrivacy {
            key: tl::enums::InputPrivacyKey::VoiceMessages,
        }),
        client.invoke(&tl::functions::account::GetPrivacy {
            key: tl::enums::InputPrivacyKey::ChatInvite,
        }),
        client.invoke(&tl::functions::account::GetPrivacy {
            key: tl::enums::InputPrivacyKey::About,
        }),
        client.invoke(&tl::functions::account::GetPrivacy {
            key: tl::enums::InputPrivacyKey::Birthday,
        }),
        client.invoke(&tl::functions::account::GetPrivacy {
            key: tl::enums::InputPrivacyKey::StarGiftsAutoSave,
        }),
        client.invoke(&tl::functions::account::GetPrivacy {
            key: tl::enums::InputPrivacyKey::NoPaidMessages,
        }),
        client.invoke(&tl::functions::account::GetPrivacy {
            key: tl::enums::InputPrivacyKey::SavedMusic,
        }),
    );

    let blocked_users_count = match blocked_res {
        Ok(tl::enums::contacts::Blocked::Blocked(b)) => b.blocked.len() as i32,
        Ok(tl::enums::contacts::Blocked::Slice(b)) => b.count,
        Err(_) => 0,
    };

    let active_sessions_count = match sessions_res {
        Ok(tl::enums::account::Authorizations::Authorizations(a)) => a.authorizations.len() as i32,
        Err(_) => 1,
    };

    let connected_websites_count = match web_sessions_res {
        Ok(tl::enums::account::WebAuthorizations::Authorizations(a)) => {
            a.authorizations.len() as i32
        }
        Err(_) => 0,
    };

    let two_step_verification = match pwd_res {
        Ok(tl::enums::account::Password::Password(p)) => p.has_password || p.current_algo.is_some(),
        Err(_) => false,
    };

    let passkeys = match passkeys_res {
        Ok(tl::enums::account::Passkeys::Passkeys(pk)) => !pk.passkeys.is_empty(),
        Err(_) => false,
    };

    let auto_delete_messages = match ttl_res {
        Ok(tl::enums::DefaultHistoryTtl::Ttl(t)) => {
            if t.period >= 2_592_000 {
                "1m".to_string()
            } else if t.period >= 604_800 {
                "1w".to_string()
            } else if t.period >= 86_400 {
                "1d".to_string()
            } else {
                "off".to_string()
            }
        }
        Err(_) => "off".to_string(),
    };

    let extract_rules = |r: Result<tl::enums::account::PrivacyRules, _>, fallback: &str| -> String {
        match r {
            Ok(tl::enums::account::PrivacyRules::Rules(pr)) => {
                summarize_privacy_rules(&pr.rules, fallback)
            }
            Err(_) => fallback.to_string(),
        }
    };

    Ok(PrivacySecuritySettings {
        two_step_verification,
        auto_delete_messages,
        local_passcode,
        passkeys,
        blocked_users_count,
        connected_websites_count,
        active_sessions_count,
        phone_number_privacy: extract_rules(phone_res, "Nobody"),
        last_seen_privacy: extract_rules(last_seen_res, "Everybody"),
        profile_photos_privacy: extract_rules(photos_res, "Everybody"),
        forwarded_messages_privacy: extract_rules(forwards_res, "Everybody"),
        calls_privacy: extract_rules(calls_res, "My contacts"),
        voice_messages_privacy: extract_rules(voice_res, "Everybody"),
        messages_privacy: extract_rules(no_paid_res, "Everybody"),
        birthday_privacy: extract_rules(birthday_res, "My contacts"),
        gifts_privacy: extract_rules(gifts_res, "Everybody"),
        bio_privacy: extract_rules(bio_res, "Everybody"),
        saved_music_privacy: extract_rules(saved_music_res, "Everybody"),
        invites_privacy: extract_rules(invites_res, "Everybody"),
    })
}

pub async fn update_password(
    pool: &MtprotoPool,
    account_id: &str,
    password: &Value,
    new_settings: &Value,
) -> Result<bool, String> {
    let client = pool.get_connected_client(account_id)?;
    let input_pwd: tl::enums::InputCheckPasswordSrp = if password.is_null() {
        tl::enums::InputCheckPasswordSrp::InputCheckPasswordEmpty
    } else {
        serde_json::from_value(password.clone())
            .map_err(|e| format!("Invalid InputCheckPasswordSRP: {e}"))?
    };
    let settings: tl::enums::account::PasswordInputSettings =
        serde_json::from_value(new_settings.clone())
            .map_err(|e| format!("Invalid PasswordInputSettings: {e}"))?;

    client
        .invoke(&tl::functions::account::UpdatePasswordSettings {
            password: input_pwd,
            new_settings: settings,
        })
        .await
        .map_err(|e| format!("account.updatePasswordSettings failed: {e}"))
}

async fn resolve_input_notify_peer(
    pool: &MtprotoPool,
    account_id: &str,
    scope: &str,
) -> Result<tl::enums::InputNotifyPeer, String> {
    match scope.trim() {
        "users" | "inputNotifyUsers" => Ok(tl::enums::InputNotifyPeer::InputNotifyUsers),
        "chats" | "inputNotifyChats" => Ok(tl::enums::InputNotifyPeer::InputNotifyChats),
        "broadcasts" | "channels" | "inputNotifyBroadcasts" => {
            Ok(tl::enums::InputNotifyPeer::InputNotifyBroadcasts)
        }
        other => {
            let peer = pool.resolve_input_peer(account_id, other).await?;
            Ok(tl::enums::InputNotifyPeer::Peer(tl::types::InputNotifyPeer {
                peer,
            }))
        }
    }
}

pub async fn get_notify_settings(
    pool: &MtprotoPool,
    account_id: &str,
    scope: &str,
) -> Result<Value, String> {
    let client = pool.get_connected_client(account_id)?;
    let peer = resolve_input_notify_peer(pool, account_id, scope).await?;
    let res = client
        .invoke(&tl::functions::account::GetNotifySettings { peer })
        .await
        .map_err(|e| format!("account.getNotifySettings failed: {e}"))?;
    serde_json::to_value(&res).map_err(|e| e.to_string())
}

pub async fn update_notify_settings(
    pool: &MtprotoPool,
    account_id: &str,
    scope: &str,
    settings: NotifySettingsInput,
) -> Result<bool, String> {
    let client = pool.get_connected_client(account_id)?;
    let peer = resolve_input_notify_peer(pool, account_id, scope).await?;
    client
        .invoke(&tl::functions::account::UpdateNotifySettings {
            peer,
            settings: tl::enums::InputPeerNotifySettings::Settings(
                tl::types::InputPeerNotifySettings {
                    show_previews: settings.show_previews,
                    silent: settings.silent,
                    mute_until: settings.mute_until,
                    sound: None,
                    stories_muted: settings.stories_muted,
                    stories_hide_sender: settings.stories_hide_sender,
                    stories_sound: None,
                },
            ),
        })
        .await
        .map_err(|e| format!("account.updateNotifySettings failed: {e}"))
}

pub async fn reset_notify_settings(pool: &MtprotoPool, account_id: &str) -> Result<bool, String> {
    let client = pool.get_connected_client(account_id)?;
    client
        .invoke(&tl::functions::account::ResetNotifySettings {})
        .await
        .map_err(|e| format!("account.resetNotifySettings failed: {e}"))
}

pub async fn get_wallpapers(
    pool: &MtprotoPool,
    account_id: &str,
    hash: Option<i64>,
) -> Result<Value, String> {
    let client = pool.get_connected_client(account_id)?;
    let res = client
        .invoke(&tl::functions::account::GetWallPapers {
            hash: hash.unwrap_or(0),
        })
        .await
        .map_err(|e| format!("account.getWallPapers failed: {e}"))?;
    match res {
        tl::enums::account::WallPapers::NotModified => Ok(json!({ "wallpapers": [] })),
        tl::enums::account::WallPapers::Papers(p) => {
            serde_json::to_value(&p).map_err(|e| e.to_string())
        }
    }
}

pub async fn update_personal_channel(
    pool: &MtprotoPool,
    account_id: &str,
    channel_id: Option<&str>,
) -> Result<bool, String> {
    let client = pool.get_connected_client(account_id)?;
    let channel = match channel_id.filter(|s| !s.trim().is_empty()) {
        Some(cid) => pool.resolve_input_channel(account_id, cid).await?,
        None => tl::enums::InputChannel::Empty,
    };
    client
        .invoke(&tl::functions::account::UpdatePersonalChannel { channel })
        .await
        .map_err(|e| format!("account.updatePersonalChannel failed: {e}"))
}

pub async fn update_color(
    pool: &MtprotoPool,
    account_id: &str,
    color: Option<i32>,
    background_emoji_id: Option<i64>,
    for_profile: bool,
) -> Result<bool, String> {
    let client = pool.get_connected_client(account_id)?;
    let peer_color = if color.is_some() || background_emoji_id.is_some() {
        Some(tl::enums::PeerColor::Color(tl::types::PeerColor {
            color,
            background_emoji_id,
        }))
    } else {
        None
    };

    client
        .invoke(&tl::functions::account::UpdateColor {
            for_profile,
            color: peer_color,
        })
        .await
        .map_err(|e| format!("account.updateColor failed: {e}"))
}
