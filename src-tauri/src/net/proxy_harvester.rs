use crate::models::{ProxyConfig, ProxyType};
use crate::net::doh::{DnsRecordType, DohResolver};
use rand::Rng;
use serde::{Deserialize, Serialize};
use std::collections::{HashMap, HashSet};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};
use tokio::net::TcpStream;
use url::Url;

pub const DEFAULT_CHANNELS: &[&str] = &["ProxyMTProto", "proxymtprotoir", "mineproxy", "iMTProto"];

#[derive(Debug, Clone)]
pub struct RawProxyCandidate {
    pub server: String,
    pub port: u16,
    pub secret: String,
    pub source: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct AutoHarvestStatus {
    pub enabled: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub last_scan_time: Option<i64>,
    pub scanned_channels: Vec<String>,
    pub healthy_count: usize,
    pub total_harvested: usize,
    pub is_scanning: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct ProxyHealthReport {
    pub total: usize,
    pub healthy: usize,
    pub dead: usize,
    pub avg_latency_ms: u64,
    pub min_latency_ms: u64,
    pub max_latency_ms: u64,
    pub is_scanning: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub last_scan_time: Option<i64>,
    pub channels: Vec<String>,
}

pub struct ProxyHarvester {
    cached_proxies: Mutex<HashMap<String, ProxyConfig>>,
    is_scanning: AtomicBool,
    auto_harvest_enabled: AtomicBool,
    last_scan_time: Mutex<Option<i64>>,
    doh: Arc<DohResolver>,
}

impl Default for ProxyHarvester {
    fn default() -> Self {
        Self::new(Arc::new(DohResolver::new()))
    }
}

impl ProxyHarvester {
    pub fn new(doh: Arc<DohResolver>) -> Self {
        Self {
            cached_proxies: Mutex::new(HashMap::new()),
            is_scanning: AtomicBool::new(false),
            auto_harvest_enabled: AtomicBool::new(false),
            last_scan_time: Mutex::new(None),
            doh,
        }
    }

    pub fn parse_proxy_url(raw_url: &str, source: &str) -> Option<RawProxyCandidate> {
        let mut normalized = raw_url.trim().replace("&amp;", "&");
        if normalized.starts_with("tg://proxy?") {
            normalized = normalized.replacen("tg://proxy?", "https://t.me/proxy?", 1);
        } else if normalized.starts_with("TG://proxy?") {
            normalized = normalized.replacen("TG://proxy?", "https://t.me/proxy?", 1);
        }
        let parsed = Url::parse(&normalized).ok()?;
        let mut server = None;
        let mut port_str = None;
        let mut secret = None;

        for (k, v) in parsed.query_pairs() {
            match k.as_ref() {
                "server" | "host" => server = Some(v.into_owned()),
                "port" => port_str = Some(v.into_owned()),
                "secret" => secret = Some(v.into_owned()),
                _ => {}
            }
        }

        let server = server?.trim().to_ascii_lowercase();
        let port: u16 = port_str?.trim().parse().ok()?;
        let secret = secret?.trim().to_string();
        if server.is_empty() || port == 0 || secret.is_empty() {
            return None;
        }

        let formatted_source = if source.starts_with('@') {
            source.to_string()
        } else {
            format!("@{source}")
        };

        Some(RawProxyCandidate {
            server,
            port,
            secret,
            source: formatted_source,
        })
    }

    pub fn extract_proxies_from_text(text: &str, source_channel: &str) -> Vec<RawProxyCandidate> {
        let mut candidates = Vec::new();
        let mut seen = HashSet::new();

        for prefix in [
            "tg://proxy?",
            "https://t.me/proxy?",
            "http://t.me/proxy?",
            "https://telegram.me/proxy?",
        ] {
            let mut search_start = 0usize;
            while let Some(rel_idx) = text[search_start..].find(prefix) {
                let start = search_start + rel_idx;
                let rest = &text[start..];
                let end = rest
                    .find(|c: char| {
                        c.is_whitespace() || matches!(c, '<' | '>' | '"' | '\'' | '`' | ')')
                    })
                    .unwrap_or(rest.len());
                let raw_link = &rest[..end];
                if let Some(cand) = Self::parse_proxy_url(raw_link, source_channel) {
                    let key = format!("{}:{}", cand.server, cand.port);
                    if seen.insert(key) {
                        candidates.push(cand);
                    }
                }
                search_start = start + end.max(prefix.len());
            }
        }

        candidates
    }

    pub async fn scrape_web_channel(channel_name: &str) -> Vec<RawProxyCandidate> {
        let clean_name = channel_name.trim_start_matches('@');
        let url = format!("https://t.me/s/{clean_name}");
        let Ok(client) = reqwest::Client::builder()
            .timeout(Duration::from_secs(6))
            .build()
        else {
            return Vec::new();
        };
        let Ok(resp) = client
            .get(&url)
            .header(
                reqwest::header::USER_AGENT,
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36",
            )
            .send()
            .await
        else {
            return Vec::new();
        };
        if !resp.status().is_success() {
            return Vec::new();
        }
        let Ok(html) = resp.text().await else {
            return Vec::new();
        };
        Self::extract_proxies_from_text(&html, clean_name)
    }

    pub async fn ping_proxy(&self, host: &str, port: u16, timeout_ms: u64) -> i64 {
        let connect_host = if DohResolver::is_ip_address(host) {
            host.to_string()
        } else {
            let resolved = self.doh.resolve(host, DnsRecordType::A, Some(2000)).await;
            resolved.into_iter().next().unwrap_or_else(|| host.to_string())
        };

        let start = Instant::now();
        let fut = TcpStream::connect((connect_host.as_str(), port));
        match tokio::time::timeout(Duration::from_millis(timeout_ms), fut).await {
            Ok(Ok(stream)) => {
                drop(stream);
                start.elapsed().as_millis().max(1) as i64
            }
            _ => -1,
        }
    }

    pub async fn harvest_now(&self, channels: Option<&[String]>) -> Vec<ProxyConfig> {
        if self.is_scanning.swap(true, Ordering::SeqCst) {
            return self.get_cached_proxies();
        }

        let target_channels: Vec<String> = match channels {
            Some(ch) if !ch.is_empty() => ch.to_vec(),
            _ => DEFAULT_CHANNELS.iter().map(|s| s.to_string()).collect(),
        };

        let mut scrape_tasks = Vec::with_capacity(target_channels.len());
        for ch in &target_channels {
            let ch_owned = ch.clone();
            scrape_tasks.push(tokio::spawn(async move {
                Self::scrape_web_channel(&ch_owned).await
            }));
        }

        let mut all_candidates = Vec::new();
        for task in scrape_tasks {
            if let Ok(cands) = task.await {
                all_candidates.extend(cands);
            }
        }

        {
            let mut guard = self
                .cached_proxies
                .lock()
                .unwrap_or_else(|e| e.into_inner());
            for cand in all_candidates {
                let id = format!("auto_{}_{}", cand.server, cand.port);
                guard.entry(id.clone()).or_insert_with(|| ProxyConfig {
                    id,
                    name: format!("MTProto ({}:{})", cand.server, cand.port),
                    enabled: true,
                    proxy_type: ProxyType::Mtproto,
                    host: cand.server,
                    port: cand.port,
                    secret: Some(cand.secret),
                    channel_source: Some(cand.source),
                    is_auto_harvested: Some(true),
                    fail_count: Some(0),
                    ..Default::default()
                });
            }
        }

        let auto_entries: Vec<ProxyConfig> = self
            .get_cached_proxies()
            .into_iter()
            .filter(|p| p.is_auto_harvested.unwrap_or(false))
            .collect();

        // Bounded concurrency health check
        for chunk in auto_entries.chunks(10) {
            let mut probes = Vec::with_capacity(chunk.len());
            for p in chunk {
                let id = p.id.clone();
                let host = p.host.clone();
                let port = p.port;
                let doh = Arc::clone(&self.doh);
                probes.push(tokio::spawn(async move {
                    let temp_harvester = ProxyHarvester::new(doh);
                    let ping = temp_harvester.ping_proxy(&host, port, 2500).await;
                    (id, ping)
                }));
            }
            let now_ms = chrono::Utc::now().timestamp_millis();
            let mut results = Vec::with_capacity(probes.len());
            for task in probes {
                if let Ok(res) = task.await {
                    results.push(res);
                }
            }
            let mut guard = self
                .cached_proxies
                .lock()
                .unwrap_or_else(|e| e.into_inner());
            for (id, ping) in results {
                if let Some(entry) = guard.get_mut(&id) {
                    entry.last_checked = Some(now_ms);
                    if ping > 0 {
                        entry.ping_ms = Some(ping as u64);
                        entry.fail_count = Some(0);
                        entry.enabled = true;
                    } else {
                        let fails = entry.fail_count.unwrap_or(0) + 1;
                        entry.fail_count = Some(fails);
                        entry.ping_ms = None;
                        if fails >= 2 {
                            guard.remove(&id);
                        }
                    }
                }
            }
        }

        if let Ok(mut ts) = self.last_scan_time.lock() {
            *ts = Some(chrono::Utc::now().timestamp_millis());
        }
        self.is_scanning.store(false, Ordering::SeqCst);
        self.get_cached_proxies()
    }

    pub fn set_auto_harvest_enabled(&self, enabled: bool) {
        self.auto_harvest_enabled.store(enabled, Ordering::SeqCst);
    }

    pub fn get_cached_proxies(&self) -> Vec<ProxyConfig> {
        let guard = self
            .cached_proxies
            .lock()
            .unwrap_or_else(|e| e.into_inner());
        guard.values().cloned().collect()
    }

    pub fn seed_cached_proxies(&self, proxies: Vec<ProxyConfig>) {
        let mut guard = self
            .cached_proxies
            .lock()
            .unwrap_or_else(|e| e.into_inner());
        for p in proxies {
            guard.insert(p.id.clone(), p);
        }
    }

    pub fn distribute_proxies_to_accounts(
        &self,
        account_ids: &[String],
    ) -> HashMap<String, Option<ProxyConfig>> {
        let mut healthy: Vec<ProxyConfig> = self
            .get_cached_proxies()
            .into_iter()
            .filter(|p| p.ping_ms.is_some_and(|ms| ms > 0))
            .collect();
        healthy.sort_by_key(|p| p.ping_ms.unwrap_or(9999));

        let mut assignments = HashMap::new();
        if healthy.is_empty() {
            for id in account_ids {
                assignments.insert(id.clone(), None);
            }
            return assignments;
        }
        for (idx, acc_id) in account_ids.iter().enumerate() {
            let assigned = healthy[idx % healthy.len()].clone();
            assignments.insert(acc_id.clone(), Some(assigned));
        }
        assignments
    }

    pub fn get_status(&self) -> AutoHarvestStatus {
        let proxies = self.get_cached_proxies();
        let healthy_count = proxies
            .iter()
            .filter(|p| p.ping_ms.is_some_and(|ms| ms > 0))
            .count();
        let last_scan_time = self.last_scan_time.lock().ok().and_then(|g| *g);
        AutoHarvestStatus {
            enabled: self.auto_harvest_enabled.load(Ordering::SeqCst),
            last_scan_time,
            scanned_channels: DEFAULT_CHANNELS.iter().map(|s| s.to_string()).collect(),
            healthy_count,
            total_harvested: proxies.len(),
            is_scanning: self.is_scanning.load(Ordering::SeqCst),
        }
    }

    pub fn get_detailed_health(&self) -> ProxyHealthReport {
        let proxies = self.get_cached_proxies();
        let latencies: Vec<u64> = proxies
            .iter()
            .filter_map(|p| p.ping_ms.filter(|&ms| ms > 0))
            .collect();
        let healthy = latencies.len();
        let dead = proxies.len().saturating_sub(healthy);
        let avg_latency_ms = if latencies.is_empty() {
            0
        } else {
            latencies.iter().sum::<u64>() / latencies.len() as u64
        };
        let min_latency_ms = latencies.iter().copied().min().unwrap_or(0);
        let max_latency_ms = latencies.iter().copied().max().unwrap_or(0);
        let last_scan_time = self.last_scan_time.lock().ok().and_then(|g| *g);

        ProxyHealthReport {
            total: proxies.len(),
            healthy,
            dead,
            avg_latency_ms,
            min_latency_ms,
            max_latency_ms,
            is_scanning: self.is_scanning.load(Ordering::SeqCst),
            last_scan_time,
            channels: DEFAULT_CHANNELS.iter().map(|s| s.to_string()).collect(),
        }
    }
}

pub fn pick_resilient_sni() -> &'static str {
    const SNI_POOL: &[&str] = &[
        "www.cloudflare.com",
        "gateway.icloud.com",
        "login.microsoftonline.com",
        "aws.amazon.com",
        "edge.microsoft.com",
    ];
    let idx = rand::thread_rng().gen_range(0..SNI_POOL.len());
    SNI_POOL[idx]
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_harvester_extract_and_distribute() {
        let html = r#"
            <a href="tg://proxy?server=1.2.3.4&amp;port=443&amp;secret=dd00112233445566778899aabbccddeeff">Proxy 1</a>
            <a href="https://t.me/proxy?server=5.6.7.8&port=8443&secret=ee00112233445566778899aabbccddeeff7777772e636c6f7564666c6172652e636f6d">Proxy 2</a>
        "#;
        let cands = ProxyHarvester::extract_proxies_from_text(html, "ProxyMTProto");
        assert_eq!(cands.len(), 2);
        assert_eq!(cands[0].server, "1.2.3.4");
        assert_eq!(cands[0].port, 443);
        assert_eq!(cands[1].server, "5.6.7.8");
        assert_eq!(cands[1].port, 8443);
    }
}
