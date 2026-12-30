use crate::net::proxy::ProxyManager;
use crate::storage::{config_repo, db::SqliteDb, kv_repo};
use serde::{Deserialize, Serialize};
use serde_json::json;

#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CliOptions {
    pub help: bool,
    pub version: bool,
    pub proxy_set: Option<String>,
    pub proxy_enable: bool,
    pub proxy_disable: bool,
    pub theme: Option<String>,
    pub notifications: Option<bool>,
}

impl CliOptions {
    pub fn has_mutations(&self) -> bool {
        self.proxy_set.is_some()
            || self.proxy_enable
            || self.proxy_disable
            || self.theme.is_some()
            || self.notifications.is_some()
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum CliParseOutcome {
    PrintHelp(String),
    PrintVersion(String),
    RunApp(CliOptions),
}

#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CliApplySummary {
    pub applied: bool,
    pub proxy_updated: bool,
    pub proxy_enabled: Option<bool>,
    pub theme: Option<String>,
    pub notifications_enabled: Option<bool>,
}

pub fn format_help_text() -> String {
    format!(
        "Guidegram {} — Native Tauri v2 + Rust MTProto Client\n\n\
         USAGE:\n\
         \tguidegram [OPTIONS] [DEEP_LINK]\n\n\
         OPTIONS:\n\
         \t    --proxy-set <URL>          Configure and enable a proxy (socks5://, http://, tg://proxy?..., tg://socks?...)\n\
         \t    --proxy-enable             Enable the configured proxy\n\
         \t    --proxy-disable            Disable all active proxies\n\
         \t    --theme <NAME>             Set UI theme (e.g. dark, light, system)\n\
         \t    --notifications <on|off>   Enable or disable desktop notifications\n\
         \t-h, --help                     Print help information and exit\n\
         \t-v, -V, --version              Print version information and exit\n",
        env!("CARGO_PKG_VERSION")
    )
}

pub fn format_version_text() -> String {
    format!("Guidegram {}", env!("CARGO_PKG_VERSION"))
}

fn parse_notifications_flag(raw: &str) -> Result<bool, String> {
    match raw.trim().to_ascii_lowercase().as_str() {
        "on" | "true" | "1" | "enable" | "enabled" | "yes" => Ok(true),
        "off" | "false" | "0" | "disable" | "disabled" | "no" => Ok(false),
        other => Err(format!(
            "Invalid --notifications value '{other}': expected 'on' or 'off'"
        )),
    }
}

fn parse_theme_flag(raw: &str) -> Result<String, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() || trimmed.len() > 64 {
        return Err("Invalid --theme value: must be 1..64 characters".to_string());
    }
    if !trimmed
        .chars()
        .all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_')
    {
        return Err(format!(
            "Invalid --theme value '{trimmed}': only ASCII alphanumeric, '-' and '_' allowed"
        ));
    }
    Ok(trimmed.to_ascii_lowercase())
}

fn take_flag_value<'a>(
    args: &'a [String],
    idx: &mut usize,
    inline_val: Option<&'a str>,
    flag_name: &str,
) -> Result<String, String> {
    if let Some(val) = inline_val {
        let trimmed = val.trim();
        if trimmed.is_empty() {
            return Err(format!("Missing value for {flag_name}"));
        }
        return Ok(trimmed.to_string());
    }
    let next_idx = *idx + 1;
    if next_idx >= args.len() {
        return Err(format!("Missing value for {flag_name}"));
    }
    let next = args[next_idx].trim();
    if next.is_empty() {
        return Err(format!("Missing value for {flag_name}"));
    }
    *idx = next_idx;
    Ok(next.to_string())
}

/// Pure, deterministic CLI argument parser for Guidegram startup flags.
pub fn parse_cli_args(args: &[String]) -> Result<CliParseOutcome, String> {
    let mut opts = CliOptions::default();
    let mut i = 0usize;

    while i < args.len() {
        let arg = args[i].trim();

        // Skip executable path at argv[0] if it does not look like a flag or deep-link
        if i == 0 && !arg.starts_with('-') && !arg.contains("://") {
            i += 1;
            continue;
        }

        if arg == "--help" || arg == "-h" {
            opts.help = true;
            return Ok(CliParseOutcome::PrintHelp(format_help_text()));
        }
        if arg == "--version" || arg == "-v" || arg == "-V" {
            opts.version = true;
            return Ok(CliParseOutcome::PrintVersion(format_version_text()));
        }
        if arg == "--proxy-enable" {
            opts.proxy_enable = true;
            opts.proxy_disable = false;
            i += 1;
            continue;
        }
        if arg == "--proxy-disable" {
            opts.proxy_disable = true;
            opts.proxy_enable = false;
            i += 1;
            continue;
        }

        if arg == "--proxy-set" || arg.starts_with("--proxy-set=") {
            let inline = arg.strip_prefix("--proxy-set=");
            let val = take_flag_value(args, &mut i, inline, "--proxy-set")?;
            if ProxyManager::parse_proxy_url_or_text(&val, None).is_none() {
                return Err(format!(
                    "Invalid proxy specification for --proxy-set: '{val}'"
                ));
            }
            opts.proxy_set = Some(val);
            i += 1;
            continue;
        }

        if arg == "--theme" || arg.starts_with("--theme=") {
            let inline = arg.strip_prefix("--theme=");
            let val = take_flag_value(args, &mut i, inline, "--theme")?;
            opts.theme = Some(parse_theme_flag(&val)?);
            i += 1;
            continue;
        }

        if arg == "--notifications" || arg.starts_with("--notifications=") {
            let inline = arg.strip_prefix("--notifications=");
            let val = take_flag_value(args, &mut i, inline, "--notifications")?;
            opts.notifications = Some(parse_notifications_flag(&val)?);
            i += 1;
            continue;
        }

        i += 1;
    }

    Ok(CliParseOutcome::RunApp(opts))
}

/// Applies parsed CLI settings to SQLite (`app_config` + `kv_store`).
pub fn apply_cli_options_to_db(
    db: &SqliteDb,
    opts: &CliOptions,
) -> Result<CliApplySummary, String> {
    if !opts.has_mutations() {
        return Ok(CliApplySummary::default());
    }

    let mut cfg = config_repo::get_config(db).unwrap_or_default();
    let mut summary = CliApplySummary {
        applied: true,
        ..Default::default()
    };

    if let Some(ref proxy_spec) = opts.proxy_set {
        let mut parsed = ProxyManager::parse_proxy_url_or_text(proxy_spec, Some("CLI Proxy"))
            .ok_or_else(|| format!("Invalid proxy URL/spec: '{proxy_spec}'"))?;
        parsed.enabled = !opts.proxy_disable;

        for existing in &mut cfg.proxies {
            existing.enabled = false;
        }

        if let Some(found) = cfg.proxies.iter_mut().find(|p| {
            p.host.eq_ignore_ascii_case(&parsed.host)
                && p.port == parsed.port
                && p.proxy_type == parsed.proxy_type
        }) {
            found.enabled = parsed.enabled;
            found.username = parsed.username.clone();
            found.password = parsed.password.clone();
            found.secret = parsed.secret.clone();
        } else {
            cfg.proxies.insert(0, parsed);
        }
        summary.proxy_updated = true;
        summary.proxy_enabled = Some(!opts.proxy_disable);
    } else if opts.proxy_disable {
        for p in &mut cfg.proxies {
            p.enabled = false;
        }
        summary.proxy_updated = true;
        summary.proxy_enabled = Some(false);
    } else if opts.proxy_enable {
        if let Some(first) = cfg.proxies.first_mut() {
            first.enabled = true;
            summary.proxy_updated = true;
            summary.proxy_enabled = Some(true);
        }
    }

    if let Some(ref theme) = opts.theme {
        cfg.theme = theme.clone();
        summary.theme = Some(theme.clone());
    }

    if let Some(notifs) = opts.notifications {
        cfg.notifications_enabled = Some(notifs);
        summary.notifications_enabled = Some(notifs);
    }

    config_repo::save_config(db, &cfg)?;

    let kv_payload = json!({
        "appliedAt": chrono::Utc::now().timestamp_millis(),
        "theme": cfg.theme,
        "notificationsEnabled": cfg.notifications_enabled,
        "activeProxyCount": cfg.proxies.iter().filter(|p| p.enabled).count(),
        "summary": summary,
    });
    kv_repo::kv_set(db, "cli:last_applied", &kv_payload.to_string())?;

    Ok(summary)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn vec_s(items: &[&str]) -> Vec<String> {
        items.iter().map(|s| (*s).to_string()).collect()
    }

    #[test]
    fn test_parse_cli_help_and_version() {
        let help = parse_cli_args(&vec_s(&["guidegram.exe", "--help"])).unwrap();
        assert!(matches!(help, CliParseOutcome::PrintHelp(ref s) if s.contains("--proxy-set")));

        let short_help = parse_cli_args(&vec_s(&["-h"])).unwrap();
        assert!(matches!(short_help, CliParseOutcome::PrintHelp(_)));

        let ver = parse_cli_args(&vec_s(&["guidegram.exe", "--version"])).unwrap();
        assert!(matches!(ver, CliParseOutcome::PrintVersion(ref s) if s.contains("Guidegram")));
    }

    #[test]
    fn test_parse_cli_flags_and_apply_to_db() {
        let outcome = parse_cli_args(&vec_s(&[
            "guidegram.exe",
            "--proxy-set",
            "socks5://127.0.0.1:1080",
            "--proxy-enable",
            "--theme=light",
            "--notifications",
            "off",
        ]))
        .unwrap();

        let CliParseOutcome::RunApp(opts) = outcome else {
            panic!("Expected RunApp");
        };
        assert_eq!(opts.proxy_set.as_deref(), Some("socks5://127.0.0.1:1080"));
        assert!(opts.proxy_enable);
        assert!(!opts.proxy_disable);
        assert_eq!(opts.theme.as_deref(), Some("light"));
        assert_eq!(opts.notifications, Some(false));

        let db = SqliteDb::open_in_memory().expect("in-memory db");
        let summary = apply_cli_options_to_db(&db, &opts).expect("apply cli options");
        assert!(summary.applied);
        assert!(summary.proxy_updated);
        assert_eq!(summary.proxy_enabled, Some(true));
        assert_eq!(summary.theme.as_deref(), Some("light"));
        assert_eq!(summary.notifications_enabled, Some(false));

        let cfg = config_repo::get_config(&db).unwrap();
        assert_eq!(cfg.theme, "light");
        assert_eq!(cfg.notifications_enabled, Some(false));
        assert_eq!(cfg.proxies.len(), 1);
        assert!(cfg.proxies[0].enabled);
        assert_eq!(cfg.proxies[0].host, "127.0.0.1");
        assert_eq!(cfg.proxies[0].port, 1080);

        let kv = kv_repo::kv_get(&db, "cli:last_applied").unwrap().unwrap();
        assert!(kv.contains("\"theme\":\"light\""));

        // Now test --proxy-disable and --notifications on
        let disable_outcome = parse_cli_args(&vec_s(&[
            "--proxy-disable",
            "--notifications=on",
            "--theme",
            "dark",
        ]))
        .unwrap();
        let CliParseOutcome::RunApp(disable_opts) = disable_outcome else {
            panic!("Expected RunApp");
        };
        apply_cli_options_to_db(&db, &disable_opts).unwrap();
        let cfg2 = config_repo::get_config(&db).unwrap();
        assert_eq!(cfg2.theme, "dark");
        assert_eq!(cfg2.notifications_enabled, Some(true));
        assert!(!cfg2.proxies[0].enabled);
    }

    #[test]
    fn test_parse_cli_rejects_invalid_values() {
        assert!(parse_cli_args(&vec_s(&["--notifications", "maybe"])).is_err());
        assert!(parse_cli_args(&vec_s(&["--theme", "bad theme!"])).is_err());
        assert!(parse_cli_args(&vec_s(&["--proxy-set", "not-a-proxy"])).is_err());
        assert!(parse_cli_args(&vec_s(&["--theme"])).is_err());
    }
}
