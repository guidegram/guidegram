use serde::Deserialize;
use std::collections::HashMap;
use std::net::IpAddr;
use std::sync::Mutex;
use std::time::{Duration, Instant};

const DEFAULT_TIMEOUT_MS: u64 = 3_000;
const DEFAULT_TTL_SECS: u64 = 300; // 5 minutes
const MAX_CACHE_ENTRIES: usize = 512;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum DnsRecordType {
    A,
    AAAA,
}

impl DnsRecordType {
    fn as_str(self) -> &'static str {
        match self {
            Self::A => "A",
            Self::AAAA => "AAAA",
        }
    }

    fn rr_type(self) -> u16 {
        match self {
            Self::A => 1,
            Self::AAAA => 28,
        }
    }
}

#[derive(Debug, Clone)]
struct CacheEntry {
    ips: Vec<String>,
    expires_at: Instant,
}

#[derive(Debug, Deserialize)]
struct DohJsonAnswer {
    #[serde(rename = "type")]
    rr_type: u16,
    data: String,
}

#[derive(Debug, Deserialize)]
struct DohJsonResponse {
    #[serde(rename = "Answer")]
    answer: Option<Vec<DohJsonAnswer>>,
}

pub struct DohResolver {
    client: reqwest::Client,
    cache: Mutex<HashMap<String, CacheEntry>>,
}

impl Default for DohResolver {
    fn default() -> Self {
        Self::new()
    }
}

impl DohResolver {
    pub fn new() -> Self {
        let client = reqwest::Client::builder()
            .timeout(Duration::from_millis(DEFAULT_TIMEOUT_MS))
            .pool_max_idle_per_host(4)
            .build()
            .unwrap_or_else(|_| reqwest::Client::new());
        Self {
            client,
            cache: Mutex::new(HashMap::new()),
        }
    }

    pub fn is_ip_address(host: &str) -> bool {
        let trimmed = host.trim();
        if trimmed.is_empty() {
            return false;
        }
        let unbracketed = trimmed.trim_start_matches('[').trim_end_matches(']');
        unbracketed.parse::<IpAddr>().is_ok()
    }

    pub async fn resolve(
        &self,
        hostname: &str,
        record_type: DnsRecordType,
        timeout_ms: Option<u64>,
    ) -> Vec<String> {
        let clean_host = hostname.trim().to_ascii_lowercase();
        if clean_host.is_empty() {
            return Vec::new();
        }

        // 1. Literal IP bypass
        if Self::is_ip_address(&clean_host) {
            let unbracketed = clean_host
                .trim_start_matches('[')
                .trim_end_matches(']')
                .to_string();
            return vec![unbracketed];
        }

        let cache_key = format!("{}:{}", clean_host, record_type.as_str());

        // 2. Check cache
        if let Ok(guard) = self.cache.lock() {
            if let Some(entry) = guard.get(&cache_key) {
                if Instant::now() < entry.expires_at {
                    return entry.ips.clone();
                }
            }
        }

        let timeout = Duration::from_millis(timeout_ms.unwrap_or(DEFAULT_TIMEOUT_MS));
        let ips = self
            .resolve_with_failover(&clean_host, record_type, timeout)
            .await;

        if !ips.is_empty() {
            if let Ok(mut guard) = self.cache.lock() {
                if guard.len() >= MAX_CACHE_ENTRIES {
                    let now = Instant::now();
                    guard.retain(|_, v| now < v.expires_at);
                    if guard.len() >= MAX_CACHE_ENTRIES {
                        guard.clear();
                    }
                }
                guard.insert(
                    cache_key,
                    CacheEntry {
                        ips: ips.clone(),
                        expires_at: Instant::now() + Duration::from_secs(DEFAULT_TTL_SECS),
                    },
                );
            }
        }

        ips
    }

    async fn resolve_with_failover(
        &self,
        hostname: &str,
        record_type: DnsRecordType,
        timeout: Duration,
    ) -> Vec<String> {
        // Provider 1: Cloudflare 1.1.1.1/dns-query
        if let Some(ips) = Self::query_doh_provider(
            &self.client,
            "https://1.1.1.1/dns-query",
            "application/dns-json",
            "cloudflare-dns.com",
            hostname,
            record_type,
            timeout,
        )
        .await
        {
            if !ips.is_empty() {
                return ips;
            }
        }

        // Provider 2: Google 8.8.8.8/resolve
        if let Some(ips) = Self::query_doh_provider(
            &self.client,
            "https://8.8.8.8/resolve",
            "application/json",
            "dns.google",
            hostname,
            record_type,
            timeout,
        )
        .await
        {
            if !ips.is_empty() {
                return ips;
            }
        }

        // Fallback: OS resolver via tokio::net::lookup_host
        Self::native_lookup(hostname, record_type).await
    }

    async fn query_doh_provider(
        client: &reqwest::Client,
        endpoint: &str,
        accept: &str,
        host_header: &str,
        hostname: &str,
        record_type: DnsRecordType,
        timeout: Duration,
    ) -> Option<Vec<String>> {
        let resp = client
            .get(endpoint)
            .query(&[("name", hostname), ("type", record_type.as_str())])
            .header(reqwest::header::ACCEPT, accept)
            .header(reqwest::header::HOST, host_header)
            .timeout(timeout)
            .send()
            .await
            .ok()?;

        if !resp.status().is_success() {
            return None;
        }

        let parsed: DohJsonResponse = resp.json().await.ok()?;
        let expected = record_type.rr_type();
        let ips: Vec<String> = parsed
            .answer
            .unwrap_or_default()
            .into_iter()
            .filter(|ans| ans.rr_type == expected && !ans.data.trim().is_empty())
            .map(|ans| ans.data.trim().to_string())
            .collect();
        Some(ips)
    }

    async fn native_lookup(hostname: &str, record_type: DnsRecordType) -> Vec<String> {
        let Ok(addrs) = tokio::net::lookup_host((hostname, 443)).await else {
            return Vec::new();
        };
        let mut out = Vec::new();
        for addr in addrs {
            let matches_family = match record_type {
                DnsRecordType::A => addr.ip().is_ipv4(),
                DnsRecordType::AAAA => addr.ip().is_ipv6(),
            };
            if matches_family {
                let ip_str = addr.ip().to_string();
                if !out.contains(&ip_str) {
                    out.push(ip_str);
                }
            }
        }
        out
    }

    pub fn clear_cache(&self) {
        if let Ok(mut guard) = self.cache.lock() {
            guard.clear();
        }
    }

    pub fn get_cache_size(&self) -> usize {
        self.cache.lock().map(|g| g.len()).unwrap_or(0)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn test_doh_literal_ip_bypass_and_cache() {
        assert!(DohResolver::is_ip_address("1.1.1.1"));
        assert!(DohResolver::is_ip_address("149.154.167.50"));
        assert!(DohResolver::is_ip_address("::1"));
        assert!(DohResolver::is_ip_address("[2001:4860:4860::8888]"));
        assert!(!DohResolver::is_ip_address("api.telegram.org"));

        let resolver = DohResolver::new();
        let res = resolver.resolve("149.154.167.50", DnsRecordType::A, None).await;
        assert_eq!(res, vec!["149.154.167.50".to_string()]);
        // Literal IP bypasses network and does not pollute DNS cache
        assert_eq!(resolver.get_cache_size(), 0);
    }
}
