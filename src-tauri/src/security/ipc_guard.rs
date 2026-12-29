use guidegram_core::ipc_redactor::redact_text_secrets_impl;
use serde::{Deserialize, Serialize};
use serde_json::{Map, Value};
use std::collections::{BTreeMap, HashMap};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::Mutex;
use std::time::{Duration, Instant};
use url::Url;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum RateLimitTier {
    Auth,
    HeavyWrite,
    Standard,
    ReadHeavy,
}

#[derive(Debug, Clone, Copy)]
pub struct RateLimitOptions {
    pub capacity: f64,
    pub refill_per_sec: f64,
}

impl RateLimitTier {
    pub fn options(self) -> RateLimitOptions {
        match self {
            Self::Auth => RateLimitOptions {
                capacity: 5.0,
                refill_per_sec: 0.5,
            },
            Self::HeavyWrite => RateLimitOptions {
                capacity: 15.0,
                refill_per_sec: 3.0,
            },
            Self::Standard => RateLimitOptions {
                capacity: 60.0,
                refill_per_sec: 20.0,
            },
            Self::ReadHeavy => RateLimitOptions {
                capacity: 120.0,
                refill_per_sec: 50.0,
            },
        }
    }
}

pub fn tier_for_channel(channel: &str) -> RateLimitTier {
    match channel {
        "telegram:send-code"
        | "telegram:sign-in"
        | "telegram:sign-in-bot"
        | "telegram:login-bot"
        | "telegram:check-password" => RateLimitTier::Auth,
        "telegram:send-message"
        | "telegram:send-media"
        | "telegram:forward-messages"
        | "telegram:delete-messages"
        | "telegram:send-story"
        | "telegram:edit-message" => RateLimitTier::HeavyWrite,
        "telegram:get-dialogs"
        | "telegram:get-messages"
        | "telegram:get-chat-details"
        | "telegram:get-shared-media"
        | "telegram:get-dialog-filters"
        | "telegram:get-cloud-folders" => RateLimitTier::ReadHeavy,
        _ => RateLimitTier::Standard,
    }
}

#[derive(Debug, Clone)]
struct Bucket {
    tokens: f64,
    last_refill: Instant,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct RateLimiterMetrics {
    pub total_requests: u64,
    pub allowed_requests: u64,
    pub throttled_requests: u64,
    pub active_buckets: usize,
    pub violations_by_method: HashMap<String, u64>,
}

#[derive(Debug, Clone)]
pub struct RateCheckResult {
    pub allowed: bool,
    pub retry_after_ms: Option<u64>,
}

pub struct RateLimiter {
    buckets: Mutex<HashMap<String, Bucket>>,
    violations_by_method: Mutex<HashMap<String, u64>>,
    total_requests: AtomicU64,
    allowed_requests: AtomicU64,
    throttled_requests: AtomicU64,
}

impl Default for RateLimiter {
    fn default() -> Self {
        Self::new()
    }
}

impl RateLimiter {
    pub fn new() -> Self {
        Self {
            buckets: Mutex::new(HashMap::new()),
            violations_by_method: Mutex::new(HashMap::new()),
            total_requests: AtomicU64::new(0),
            allowed_requests: AtomicU64::new(0),
            throttled_requests: AtomicU64::new(0),
        }
    }

    pub fn consume(&self, key: &str, tokens: f64, opts: RateLimitOptions) -> RateCheckResult {
        self.total_requests.fetch_add(1, Ordering::Relaxed);
        let now = Instant::now();
        let mut guard = self.buckets.lock().unwrap_or_else(|e| e.into_inner());

        // Prevent unbounded bucket growth
        if guard.len() > 2048 {
            guard.retain(|_, b| now.duration_since(b.last_refill) < Duration::from_secs(600));
        }

        let bucket = guard.entry(key.to_string()).or_insert(Bucket {
            tokens: opts.capacity,
            last_refill: now,
        });

        let elapsed = now.duration_since(bucket.last_refill).as_secs_f64();
        bucket.tokens = (bucket.tokens + elapsed * opts.refill_per_sec).min(opts.capacity);
        bucket.last_refill = now;

        if bucket.tokens >= tokens {
            bucket.tokens -= tokens;
            self.allowed_requests.fetch_add(1, Ordering::Relaxed);
            RateCheckResult {
                allowed: true,
                retry_after_ms: None,
            }
        } else {
            self.throttled_requests.fetch_add(1, Ordering::Relaxed);
            let missing = tokens - bucket.tokens;
            let retry_after_ms = ((missing / opts.refill_per_sec) * 1000.0).ceil().max(1.0) as u64;
            RateCheckResult {
                allowed: false,
                retry_after_ms: Some(retry_after_ms),
            }
        }
    }

    pub fn consume_method(&self, method: &str, account_id: Option<&str>) -> RateCheckResult {
        let tier = tier_for_channel(method);
        let bucket_key = format!("{}:{}", method, account_id.unwrap_or("global"));
        let res = self.consume(&bucket_key, 1.0, tier.options());
        if !res.allowed {
            let mut v = self
                .violations_by_method
                .lock()
                .unwrap_or_else(|e| e.into_inner());
            *v.entry(method.to_string()).or_insert(0) += 1;
        }
        res
    }

    pub fn check_or_err(&self, method: &str, account_id: Option<&str>) -> Result<(), String> {
        let res = self.consume_method(method, account_id);
        if !res.allowed {
            let sec = (res.retry_after_ms.unwrap_or(1000) as f64) / 1000.0;
            return Err(format!(
                "[RATE-LIMIT-EXCEEDED] Rate limit exceeded for method '{method}'. Please retry after {sec:.1}s."
            ));
        }
        Ok(())
    }

    pub fn get_metrics(&self) -> RateLimiterMetrics {
        let buckets_len = self.buckets.lock().map(|g| g.len()).unwrap_or(0);
        let violations = self
            .violations_by_method
            .lock()
            .map(|g| g.clone())
            .unwrap_or_default();
        RateLimiterMetrics {
            total_requests: self.total_requests.load(Ordering::Relaxed),
            allowed_requests: self.allowed_requests.load(Ordering::Relaxed),
            throttled_requests: self.throttled_requests.load(Ordering::Relaxed),
            active_buckets: buckets_len,
            violations_by_method: violations,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct IpcRedactionTelemetry {
    pub total_payloads_processed: u64,
    pub sensitive_keys_stripped: u64,
    pub secret_patterns_redacted: u64,
    pub prototype_pollution_blocked: u64,
    pub errors_sanitized: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct IpcSecurityTelemetry {
    pub total_checked: u64,
    pub total_allowed: u64,
    pub total_blocked: u64,
    pub violations_by_channel: BTreeMap<String, u64>,
}

const SENSITIVE_KEYS: &[&str] = &[
    "sessionstring",
    "session",
    "authkey",
    "apihash",
    "token",
    "bottoken",
    "password",
    "passcode",
    "currentpasscode",
    "newpasscode",
    "secret",
    "privatekey",
    "apikey",
    "masterpasscode",
    "salt",
    "encryptionkey",
    "cookie",
    "credential",
    "pin",
];

const DANGEROUS_PROTO_KEYS: &[&str] = &["__proto__", "constructor", "prototype"];

pub struct IpcSecurityFilter {
    rate_limiter: RateLimiter,
    total_payloads_processed: AtomicU64,
    sensitive_keys_stripped: AtomicU64,
    secret_patterns_redacted: AtomicU64,
    prototype_pollution_blocked: AtomicU64,
    errors_sanitized: AtomicU64,
    sec_total_checked: AtomicU64,
    sec_total_allowed: AtomicU64,
    sec_total_blocked: AtomicU64,
    sec_violations_by_channel: Mutex<BTreeMap<String, u64>>,
}

impl Default for IpcSecurityFilter {
    fn default() -> Self {
        Self::new()
    }
}

impl IpcSecurityFilter {
    pub fn new() -> Self {
        Self {
            rate_limiter: RateLimiter::new(),
            total_payloads_processed: AtomicU64::new(0),
            sensitive_keys_stripped: AtomicU64::new(0),
            secret_patterns_redacted: AtomicU64::new(0),
            prototype_pollution_blocked: AtomicU64::new(0),
            errors_sanitized: AtomicU64::new(0),
            sec_total_checked: AtomicU64::new(0),
            sec_total_allowed: AtomicU64::new(0),
            sec_total_blocked: AtomicU64::new(0),
            sec_violations_by_channel: Mutex::new(BTreeMap::new()),
        }
    }

    pub fn check_caller_origin(
        &self,
        label: &str,
        url: Option<&str>,
        channel: &str,
    ) -> Result<(), String> {
        self.sec_total_checked.fetch_add(1, Ordering::Relaxed);
        let clean_label = label.trim();
        let ch_key = if channel.trim().is_empty() {
            "unknown"
        } else {
            channel.trim()
        };

        if clean_label.starts_with("miniapp-") {
            self.record_security_violation(ch_key);
            return Err(format!(
                "[SecurityViolation] IPC denied for sandboxed Mini App window '{clean_label}'"
            ));
        }

        if let Some(raw_url) = url {
            let trimmed_url = raw_url.trim();
            if !is_allowed_tauri_origin(trimmed_url) {
                self.record_security_violation(ch_key);
                return Err(format!(
                    "[SecurityViolation] Untrusted caller origin rejected on '{ch_key}': {trimmed_url}"
                ));
            }
        } else if clean_label != "main"
            && clean_label != "notifications"
            && !clean_label.starts_with("account-")
        {
            self.record_security_violation(ch_key);
            return Err(format!(
                "[SecurityViolation] Missing caller URL for non-core window '{clean_label}'"
            ));
        }

        self.sec_total_allowed.fetch_add(1, Ordering::Relaxed);
        Ok(())
    }

    fn record_security_violation(&self, channel: &str) {
        self.sec_total_blocked.fetch_add(1, Ordering::Relaxed);
        if let Ok(mut map) = self.sec_violations_by_channel.lock() {
            *map.entry(channel.to_string()).or_insert(0) += 1;
        }
    }

    pub fn get_security_telemetry(&self) -> IpcSecurityTelemetry {
        let violations = self
            .sec_violations_by_channel
            .lock()
            .map(|g| g.clone())
            .unwrap_or_default();
        IpcSecurityTelemetry {
            total_checked: self.sec_total_checked.load(Ordering::Relaxed),
            total_allowed: self.sec_total_allowed.load(Ordering::Relaxed),
            total_blocked: self.sec_total_blocked.load(Ordering::Relaxed),
            violations_by_channel: violations,
        }
    }

    pub fn get_telemetry_json(&self) -> Value {
        serde_json::to_value(self.get_security_telemetry()).unwrap_or_else(|_| {
            serde_json::json!({
                "totalChecked": 0,
                "totalAllowed": 0,
                "totalBlocked": 0,
                "violationsByChannel": {}
            })
        })
    }

    pub fn rate_limiter(&self) -> &RateLimiter {
        &self.rate_limiter
    }

    pub fn check_rate_limit(&self, channel: &str, account_id: Option<&str>) -> Result<(), String> {
        self.rate_limiter.check_or_err(channel, account_id)
    }

    pub fn redact_value(&self, value: &Value, mask_phone_numbers: bool) -> Value {
        self.total_payloads_processed.fetch_add(1, Ordering::Relaxed);
        let mut stats = RedactStats::default();
        let out = redact_value_inner(value, mask_phone_numbers, 0, &mut stats);
        self.sensitive_keys_stripped
            .fetch_add(stats.keys_stripped, Ordering::Relaxed);
        self.secret_patterns_redacted
            .fetch_add(stats.patterns_redacted, Ordering::Relaxed);
        self.prototype_pollution_blocked
            .fetch_add(stats.proto_blocked, Ordering::Relaxed);
        out
    }

    pub fn sanitize_error(&self, err_msg: &str, mask_phone_numbers: bool) -> String {
        self.errors_sanitized.fetch_add(1, Ordering::Relaxed);
        let (redacted, count) = redact_text_secrets_impl(err_msg, mask_phone_numbers);
        if count > 0 {
            self.secret_patterns_redacted
                .fetch_add(u64::from(count), Ordering::Relaxed);
        }
        redacted
    }

    pub fn get_redaction_telemetry(&self) -> IpcRedactionTelemetry {
        IpcRedactionTelemetry {
            total_payloads_processed: self.total_payloads_processed.load(Ordering::Relaxed),
            sensitive_keys_stripped: self.sensitive_keys_stripped.load(Ordering::Relaxed),
            secret_patterns_redacted: self.secret_patterns_redacted.load(Ordering::Relaxed),
            prototype_pollution_blocked: self.prototype_pollution_blocked.load(Ordering::Relaxed),
            errors_sanitized: self.errors_sanitized.load(Ordering::Relaxed),
        }
    }

    pub fn reset_redaction_telemetry(&self) {
        self.total_payloads_processed.store(0, Ordering::Relaxed);
        self.sensitive_keys_stripped.store(0, Ordering::Relaxed);
        self.secret_patterns_redacted.store(0, Ordering::Relaxed);
        self.prototype_pollution_blocked.store(0, Ordering::Relaxed);
        self.errors_sanitized.store(0, Ordering::Relaxed);
    }
}

#[derive(Default)]
struct RedactStats {
    keys_stripped: u64,
    patterns_redacted: u64,
    proto_blocked: u64,
}

fn is_sensitive_key(key: &str) -> bool {
    let normalized: String = key
        .chars()
        .filter(|c| *c != '-' && *c != '_')
        .flat_map(|c| c.to_lowercase())
        .collect();
    SENSITIVE_KEYS.contains(&normalized.as_str())
}

fn redact_value_inner(
    value: &Value,
    mask_phone_numbers: bool,
    depth: usize,
    stats: &mut RedactStats,
) -> Value {
    if depth > 64 {
        return Value::String("[TRUNCATED_DEPTH]".to_string());
    }
    match value {
        Value::Null | Value::Bool(_) | Value::Number(_) => value.clone(),
        Value::String(s) => {
            let (clean, count) = redact_text_secrets_impl(s, mask_phone_numbers);
            stats.patterns_redacted += u64::from(count);
            Value::String(clean)
        }
        Value::Array(arr) => Value::Array(
            arr.iter()
                .map(|v| redact_value_inner(v, mask_phone_numbers, depth + 1, stats))
                .collect(),
        ),
        Value::Object(map) => {
            let mut out = Map::new();
            for (k, v) in map {
                if DANGEROUS_PROTO_KEYS.contains(&k.as_str()) {
                    stats.proto_blocked += 1;
                    continue;
                }
                if is_sensitive_key(k) {
                    stats.keys_stripped += 1;
                    continue;
                }
                out.insert(
                    k.clone(),
                    redact_value_inner(v, mask_phone_numbers, depth + 1, stats),
                );
            }
            Value::Object(out)
        }
    }
}

pub fn redact_payload_value(value: &Value, mask_phone_numbers: bool) -> Value {
    let mut stats = RedactStats::default();
    redact_value_inner(value, mask_phone_numbers, 0, &mut stats)
}

pub fn redact_text_secrets(text: &str, mask_phone_numbers: bool) -> (String, u32) {
    redact_text_secrets_impl(text, mask_phone_numbers)
}

fn is_allowed_tauri_origin(raw_url: &str) -> bool {
    is_allowed_tauri_origin_for_mode(raw_url, cfg!(debug_assertions))
}

fn is_allowed_tauri_origin_for_mode(raw_url: &str, allow_dev_localhost: bool) -> bool {
    let Ok(parsed) = Url::parse(raw_url) else {
        return false;
    };
    let scheme = parsed.scheme().to_ascii_lowercase();
    let Some(host) = parsed.host_str() else {
        return false;
    };
    let host_low = host.to_ascii_lowercase();
    match scheme.as_str() {
        "tauri" => host_low == "localhost",
        "http" | "https" => {
            if host_low == "tauri.localhost" {
                return true;
            }
            allow_dev_localhost && (host_low == "localhost" || host_low == "127.0.0.1")
        }
        _ => false,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn test_ipc_guard_redaction_and_rate_limiter() {
        let filter = IpcSecurityFilter::new();

        let payload = json!({
            "accountId": "123",
            "botToken": "123456789:AABBCCDDEEFFGGHHIIJJKKLLMMNNOOPPQQ",
            "__proto__": { "polluted": true },
            "note": "Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U"
        });
        let redacted = filter.redact_value(&payload, false);
        assert!(redacted.get("botToken").is_none());
        assert!(redacted.get("__proto__").is_none());
        assert_eq!(redacted["accountId"], "123");
        assert!(redacted["note"].as_str().unwrap().contains("[REDACTED_JWT]"));

        // Auth tier burst = 5
        for _ in 0..5 {
            assert!(filter.check_rate_limit("telegram:send-code", Some("acc1")).is_ok());
        }
        assert!(filter.check_rate_limit("telegram:send-code", Some("acc1")).is_err());

        let err = filter.sanitize_error("failed with token ghp_1234567890abcdef1234567890abcdef1234", false);
        assert!(!err.contains("ghp_1234567890"));
        let tel_before = filter.get_redaction_telemetry();
        assert!(tel_before.total_payloads_processed >= 1);
        assert!(tel_before.sensitive_keys_stripped >= 1);
        assert!(tel_before.prototype_pollution_blocked >= 1);
        assert!(tel_before.errors_sanitized >= 1);

        filter.reset_redaction_telemetry();
        let tel_after = filter.get_redaction_telemetry();
        assert_eq!(tel_after.total_payloads_processed, 0);
        assert_eq!(tel_after.sensitive_keys_stripped, 0);
        assert_eq!(tel_after.secret_patterns_redacted, 0);
        assert_eq!(tel_after.prototype_pollution_blocked, 0);
        assert_eq!(tel_after.errors_sanitized, 0);
    }

    #[test]
    fn test_caller_origin_guard_and_security_telemetry() {
        let filter = IpcSecurityFilter::new();

        assert!(filter
            .check_caller_origin("main", Some("tauri://localhost/index.html"), "app:get-version")
            .is_ok());
        assert!(filter
            .check_caller_origin("main", Some("http://tauri.localhost/index.html"), "app:get-version")
            .is_ok());
        assert!(filter
            .check_caller_origin("account-1", Some("https://tauri.localhost/"), "telegram:get-dialogs")
            .is_ok());
        assert!(filter
            .check_caller_origin("main", Some("http://localhost:5173/"), "app:get-version")
            .is_ok());
        assert!(filter
            .check_caller_origin("main", Some("http://127.0.0.1:5173/"), "app:get-version")
            .is_ok());

        // Reject miniapp-* and external origins
        assert!(filter
            .check_caller_origin("miniapp-1", Some("https://evil.example/app"), "telegram:get-dialogs")
            .is_err());
        assert!(filter
            .check_caller_origin("miniapp-2", Some("http://tauri.localhost/"), "app:get-version")
            .is_err());
        assert!(filter
            .check_caller_origin("main", Some("https://evil.example/"), "passcode:unlock")
            .is_err());

        let tel = filter.get_telemetry_json();
        assert_eq!(tel["totalChecked"], 8);
        assert_eq!(tel["totalAllowed"], 5);
        assert_eq!(tel["totalBlocked"], 3);
        assert_eq!(tel["violationsByChannel"]["telegram:get-dialogs"], 1);
        assert_eq!(tel["violationsByChannel"]["app:get-version"], 1);
        assert_eq!(tel["violationsByChannel"]["passcode:unlock"], 1);

        // Release mode strictly disallows arbitrary localhost/127.0.0.1 ports
        assert!(is_allowed_tauri_origin_for_mode("tauri://localhost/index.html", false));
        assert!(is_allowed_tauri_origin_for_mode("http://tauri.localhost/index.html", false));
        assert!(is_allowed_tauri_origin_for_mode("https://tauri.localhost/index.html", false));
        assert!(!is_allowed_tauri_origin_for_mode("http://localhost:5173/", false));
        assert!(!is_allowed_tauri_origin_for_mode("https://localhost:5173/", false));
        assert!(!is_allowed_tauri_origin_for_mode("http://127.0.0.1:5173/", false));
        assert!(is_allowed_tauri_origin_for_mode("http://localhost:5173/", true));
        assert!(is_allowed_tauri_origin_for_mode("http://127.0.0.1:5173/", true));
    }
}
