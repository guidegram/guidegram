use crate::models::{ProxyConfig, ProxyType};
use crate::net::proxy_harvester::pick_resilient_sni;
use base64::engine::general_purpose::STANDARD as BASE64;
use base64::Engine as _;
use guidegram_core::vault_crypto::sha256_impl;
use rand::RngCore;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::net::SocketAddr;
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::{TcpListener, TcpStream};
use tokio::sync::watch;
use url::Url;

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum VpnProbeState {
    TelegramReachable,
    VpnDropped,
    InternetOffline,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FakeTlsProfile {
    pub raw_secret: String,
    pub is_fake_tls: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub domain: Option<String>,
    pub sanitized_secret: String,
}

pub struct LocalSocksRelayHandle {
    pub socks_url: String,
    pub port: u16,
    shutdown_tx: watch::Sender<bool>,
}

impl Drop for LocalSocksRelayHandle {
    fn drop(&mut self) {
        let _ = self.shutdown_tx.send(true);
    }
}

pub struct ProxyManager {
    relays: Mutex<HashMap<String, Arc<LocalSocksRelayHandle>>>,
}

impl Default for ProxyManager {
    fn default() -> Self {
        Self::new()
    }
}

impl ProxyManager {
    pub fn new() -> Self {
        Self {
            relays: Mutex::new(HashMap::new()),
        }
    }

    pub async fn test_proxy_ping(proxy: &ProxyConfig) -> i64 {
        if proxy.host.trim().is_empty() || proxy.port == 0 {
            return -1;
        }
        let host = proxy.host.trim();
        let start = Instant::now();
        match tokio::time::timeout(
            Duration::from_millis(3500),
            TcpStream::connect((host, proxy.port)),
        )
        .await
        {
            Ok(Ok(stream)) => {
                drop(stream);
                start.elapsed().as_millis().max(1) as i64
            }
            _ => -1,
        }
    }

    pub async fn benchmark_proxies(proxies: &[ProxyConfig]) -> Vec<ProxyConfig> {
        let mut results = Vec::with_capacity(proxies.len());
        for chunk in proxies.chunks(8) {
            let mut tasks = Vec::with_capacity(chunk.len());
            for p in chunk {
                let p_clone = p.clone();
                tasks.push(tokio::spawn(async move {
                    let ping = Self::test_proxy_ping(&p_clone).await;
                    let mut out = p_clone;
                    out.last_checked = Some(chrono::Utc::now().timestamp_millis());
                    out.ping_ms = if ping >= 0 { Some(ping as u64) } else { None };
                    out
                }));
            }
            for task in tasks {
                if let Ok(res) = task.await {
                    results.push(res);
                }
            }
        }
        results.sort_by_key(|p| p.ping_ms.unwrap_or(u64::MAX));
        results
    }

    pub async fn detect_vpn_drop_vs_offline(timeout_ms: u64) -> VpnProbeState {
        let dur = Duration::from_millis(timeout_ms.max(500));
        let tcp_probe = |addr: &'static str| async move {
            tokio::time::timeout(dur, TcpStream::connect(addr))
                .await
                .is_ok_and(|r| r.is_ok())
        };

        let (cf_ok, google_ok, tg_ok) = tokio::join!(
            tcp_probe("1.1.1.1:443"),
            tcp_probe("8.8.8.8:443"),
            tcp_probe("149.154.167.50:443")
        );

        if tg_ok {
            VpnProbeState::TelegramReachable
        } else if cf_ok || google_ok {
            VpnProbeState::VpnDropped
        } else {
            VpnProbeState::InternetOffline
        }
    }

    pub fn parse_and_harden_fake_tls(raw_secret: &str) -> FakeTlsProfile {
        let clean = raw_secret.trim().to_ascii_lowercase();
        if clean.is_empty() {
            return FakeTlsProfile {
                raw_secret: String::new(),
                is_fake_tls: false,
                domain: None,
                sanitized_secret: String::new(),
            };
        }

        if clean.starts_with("ee") && clean.len() >= 34 {
            let core_key_hex = &clean[2..34];
            let domain_hex = &clean[34..];
            let detected_domain = hex::decode(domain_hex)
                .ok()
                .and_then(|b| String::from_utf8(b).ok())
                .unwrap_or_default();

            let is_blocked = detected_domain.is_empty()
                || detected_domain.contains("google.com")
                || detected_domain.contains("yandex.ru")
                || detected_domain.contains("mail.ru");

            if is_blocked {
                let modern_sni = pick_resilient_sni();
                let new_domain_hex = hex::encode(modern_sni.as_bytes());
                return FakeTlsProfile {
                    raw_secret: raw_secret.to_string(),
                    is_fake_tls: true,
                    domain: Some(modern_sni.to_string()),
                    sanitized_secret: format!("ee{core_key_hex}{new_domain_hex}"),
                };
            }

            return FakeTlsProfile {
                raw_secret: raw_secret.to_string(),
                is_fake_tls: true,
                domain: Some(detected_domain),
                sanitized_secret: clean,
            };
        }

        FakeTlsProfile {
            raw_secret: raw_secret.to_string(),
            is_fake_tls: false,
            domain: None,
            sanitized_secret: clean,
        }
    }

    pub fn calculate_killswitch_guarded_delay(
        attempt: u32,
        elapsed_ms: u64,
        error_snippet: Option<&str>,
    ) -> (bool, u64) {
        let is_instant = elapsed_ms < 100;
        let is_refusal = error_snippet.is_some_and(|e| {
            e.contains("ECONNREFUSED")
                || e.contains("WSAECONNREFUSED")
                || e.contains("EHOSTUNREACH")
                || e.contains("ENETUNREACH")
                || e.contains("WSAEACCES")
                || e.contains("Connection refused")
        });

        if is_instant || is_refusal {
            let safe_attempt = attempt.min(6) as i32;
            let base = 1500.0 * 1.5_f64.powi(safe_attempt);
            let jitter = (rand::random::<u64>() % 750) as f64;
            let delay = (base + jitter).round().min(30_000.0) as u64;
            (true, delay)
        } else {
            (false, 0)
        }
    }

    pub fn parse_proxy_url_or_text(raw: &str, default_name: Option<&str>) -> Option<ProxyConfig> {
        let s = raw.trim();
        if s.is_empty() {
            return None;
        }
        let lower = s.to_ascii_lowercase();
        let uid = format!(
            "custom_{}_{}",
            chrono::Utc::now().timestamp_millis(),
            rand::random::<u16>()
        );

        // 1. tg://proxy or t.me/proxy
        if lower.starts_with("tg://proxy?")
            || lower.contains("://t.me/proxy?")
            || lower.contains("://telegram.me/proxy?")
        {
            let norm = if lower.starts_with("tg://proxy?") {
                format!("https://t.me/proxy?{}", &s[11..])
            } else {
                s.to_string()
            };
            if let Ok(u) = Url::parse(&norm) {
                let mut host = None;
                let mut port = None;
                let mut secret = None;
                for (k, v) in u.query_pairs() {
                    match k.as_ref() {
                        "server" | "host" => host = Some(v.into_owned()),
                        "port" => port = v.parse::<u16>().ok(),
                        "secret" => secret = Some(v.into_owned()),
                        _ => {}
                    }
                }
                if let (Some(h), Some(p), Some(sec)) = (host, port, secret) {
                    if !h.is_empty() && p > 0 && !sec.is_empty() {
                        let h_low = h.to_ascii_lowercase();
                        return Some(ProxyConfig {
                            id: uid,
                            name: default_name
                                .map(str::to_string)
                                .unwrap_or_else(|| format!("MTProto ({h_low}:{p})")),
                            enabled: true,
                            proxy_type: ProxyType::Mtproto,
                            host: h_low,
                            port: p,
                            secret: Some(sec),
                            ..Default::default()
                        });
                    }
                }
            }
        }

        // 2. tg://socks or t.me/socks
        if lower.starts_with("tg://socks?")
            || lower.contains("://t.me/socks?")
            || lower.contains("://telegram.me/socks?")
        {
            let norm = if lower.starts_with("tg://socks?") {
                format!("https://t.me/socks?{}", &s[11..])
            } else {
                s.to_string()
            };
            if let Ok(u) = Url::parse(&norm) {
                let mut host = None;
                let mut port = None;
                let mut user = None;
                let mut pass = None;
                for (k, v) in u.query_pairs() {
                    match k.as_ref() {
                        "server" | "host" => host = Some(v.into_owned()),
                        "port" => port = v.parse::<u16>().ok(),
                        "user" | "username" => user = Some(v.into_owned()),
                        "pass" | "password" => pass = Some(v.into_owned()),
                        _ => {}
                    }
                }
                if let (Some(h), Some(p)) = (host, port) {
                    if !h.is_empty() && p > 0 {
                        let h_low = h.to_ascii_lowercase();
                        return Some(ProxyConfig {
                            id: uid,
                            name: default_name
                                .map(str::to_string)
                                .unwrap_or_else(|| format!("SOCKS5 ({h_low}:{p})")),
                            enabled: true,
                            proxy_type: ProxyType::Socks5,
                            host: h_low,
                            port: p,
                            username: user.filter(|u| !u.is_empty()),
                            password: pass.filter(|p| !p.is_empty()),
                            ..Default::default()
                        });
                    }
                }
            }
        }

        // 3. Standard URL: socks5://, socks4://, http://, https://
        if lower.starts_with("socks5://")
            || lower.starts_with("socks4://")
            || lower.starts_with("http://")
            || lower.starts_with("https://")
        {
            if let Ok(u) = Url::parse(s) {
                if let Some(h) = u.host_str() {
                    let is_socks = u.scheme().starts_with("socks");
                    let p = u.port().unwrap_or(if is_socks { 1080 } else { 8080 });
                    if p > 0 {
                        let h_low = h.to_ascii_lowercase();
                        let username = if u.username().is_empty() {
                            None
                        } else {
                            Some(u.username().to_string())
                        };
                        let password = u.password().map(str::to_string);
                        return Some(ProxyConfig {
                            id: uid,
                            name: default_name.map(str::to_string).unwrap_or_else(|| {
                                format!("{} ({h_low}:{p})", if is_socks { "SOCKS5" } else { "HTTP" })
                            }),
                            enabled: true,
                            proxy_type: if is_socks {
                                ProxyType::Socks5
                            } else {
                                ProxyType::Http
                            },
                            host: h_low,
                            port: p,
                            username,
                            password,
                            ..Default::default()
                        });
                    }
                }
            }
        }

        // 4. host:port:secret or host:port
        let parts: Vec<&str> = s.split(':').collect();
        if parts.len() == 3 {
            let host = parts[0].trim();
            let port_ok = parts[1].trim().parse::<u16>().ok();
            let secret = parts[2].trim();
            if !host.is_empty() && secret.len() >= 32 && secret.chars().all(|c| c.is_ascii_hexdigit())
            {
                if let Some(port) = port_ok.filter(|&p| p > 0) {
                    let h_low = host.to_ascii_lowercase();
                    return Some(ProxyConfig {
                        id: uid,
                        name: default_name
                            .map(str::to_string)
                            .unwrap_or_else(|| format!("MTProto ({h_low}:{port})")),
                        enabled: true,
                        proxy_type: ProxyType::Mtproto,
                        host: h_low,
                        port,
                        secret: Some(secret.to_string()),
                        ..Default::default()
                    });
                }
            }
        } else if parts.len() == 2 {
            let host = parts[0].trim();
            if let Ok(port) = parts[1].trim().parse::<u16>() {
                if !host.is_empty() && port > 0 && !host.contains('/') {
                    let h_low = host.to_ascii_lowercase();
                    return Some(ProxyConfig {
                        id: uid,
                        name: default_name
                            .map(str::to_string)
                            .unwrap_or_else(|| format!("SOCKS5 ({h_low}:{port})")),
                        enabled: true,
                        proxy_type: ProxyType::Socks5,
                        host: h_low,
                        port,
                        ..Default::default()
                    });
                }
            }
        }

        None
    }

    pub fn to_shareable_url(proxy: &ProxyConfig) -> String {
        match proxy.proxy_type {
            ProxyType::Mtproto => {
                if let Some(sec) = &proxy.secret {
                    format!(
                        "tg://proxy?server={}&port={}&secret={}",
                        url_encode_component(&proxy.host),
                        proxy.port,
                        url_encode_component(sec)
                    )
                } else {
                    format!("{}:{}", proxy.host, proxy.port)
                }
            }
            ProxyType::Socks5 => {
                let mut url = format!(
                    "tg://socks?server={}&port={}",
                    url_encode_component(&proxy.host),
                    proxy.port
                );
                if let Some(u) = &proxy.username {
                    url.push_str("&user=");
                    url.push_str(&url_encode_component(u));
                }
                if let Some(p) = &proxy.password {
                    url.push_str("&pass=");
                    url.push_str(&url_encode_component(p));
                }
                url
            }
            ProxyType::Http => {
                let auth = match (&proxy.username, &proxy.password) {
                    (Some(u), Some(p)) => {
                        format!("{}:{}@", url_encode_component(u), url_encode_component(p))
                    }
                    (Some(u), None) => format!("{}@", url_encode_component(u)),
                    _ => String::new(),
                };
                format!("http://{auth}{}:{}", proxy.host, proxy.port)
            }
        }
    }

    pub fn build_socks5_url(proxy: &ProxyConfig) -> Result<String, String> {
        if proxy.host.trim().is_empty() || proxy.port == 0 {
            return Err("Invalid SOCKS5 proxy host or port".to_string());
        }
        let auth = match (&proxy.username, &proxy.password) {
            (Some(u), Some(p)) if !u.is_empty() => {
                format!("{}:{}@", url_encode_component(u), url_encode_component(p))
            }
            (Some(u), None) if !u.is_empty() => format!("{}@", url_encode_component(u)),
            _ => String::new(),
        };
        Ok(format!("socks5://{auth}{}:{}", proxy.host.trim(), proxy.port))
    }

    /// Resolves a `socks5://` URL usable by `grammers-mtsender` for any `ProxyConfig`:
    /// - `Socks5`: returns direct `socks5://` URL
    /// - `Http` / `Mtproto`: spawns or reuses a local `127.0.0.1` SOCKS5 relay bridging to upstream
    pub async fn ensure_grammers_proxy_url(&self, proxy: &ProxyConfig) -> Result<String, String> {
        if !proxy.enabled {
            return Err("Proxy is disabled".to_string());
        }
        match proxy.proxy_type {
            ProxyType::Socks5 => Self::build_socks5_url(proxy),
            ProxyType::Http | ProxyType::Mtproto => {
                let key = format!(
                    "{:?}:{}:{}:{}:{}",
                    proxy.proxy_type,
                    proxy.host,
                    proxy.port,
                    proxy.username.as_deref().unwrap_or(""),
                    proxy.secret.as_deref().unwrap_or("")
                );
                if let Ok(guard) = self.relays.lock() {
                    if let Some(handle) = guard.get(&key) {
                        return Ok(handle.socks_url.clone());
                    }
                }

                let handle = Arc::new(spawn_local_socks_relay(proxy.clone()).await?);
                let url = handle.socks_url.clone();
                if let Ok(mut guard) = self.relays.lock() {
                    guard.insert(key, handle);
                }
                Ok(url)
            }
        }
    }

    pub fn stop_all_relays(&self) {
        if let Ok(mut guard) = self.relays.lock() {
            guard.clear();
        }
    }
}

fn url_encode_component(s: &str) -> String {
    url::form_urlencoded::byte_serialize(s.as_bytes()).collect()
}

pub async fn spawn_local_socks_relay(proxy: ProxyConfig) -> Result<LocalSocksRelayHandle, String> {
    let listener = TcpListener::bind("127.0.0.1:0")
        .await
        .map_err(|e| format!("Failed binding local SOCKS5 relay: {e}"))?;
    let port = listener
        .local_addr()
        .map_err(|e| format!("Failed getting relay local addr: {e}"))?
        .port();
    let (shutdown_tx, mut shutdown_rx) = watch::channel(false);

    tokio::spawn(async move {
        loop {
            tokio::select! {
                _ = shutdown_rx.changed() => {
                    if *shutdown_rx.borrow() {
                        break;
                    }
                }
                accepted = listener.accept() => {
                    match accepted {
                        Ok((client, _)) => {
                            let p = proxy.clone();
                            tokio::spawn(async move {
                                let _ = handle_socks5_relay_client(client, p).await;
                            });
                        }
                        Err(_) => break,
                    }
                }
            }
        }
    });

    Ok(LocalSocksRelayHandle {
        socks_url: format!("socks5://127.0.0.1:{port}"),
        port,
        shutdown_tx,
    })
}

async fn handle_socks5_relay_client(mut client: TcpStream, proxy: ProxyConfig) -> Result<(), String> {
    // 1. SOCKS5 Greeting: VER(1) NMETHODS(1) METHODS(N)
    let mut greet = [0u8; 2];
    client
        .read_exact(&mut greet)
        .await
        .map_err(|e| e.to_string())?;
    if greet[0] != 0x05 {
        return Err("Unsupported SOCKS version".to_string());
    }
    let nmethods = greet[1] as usize;
    let mut methods = vec![0u8; nmethods];
    client
        .read_exact(&mut methods)
        .await
        .map_err(|e| e.to_string())?;
    client
        .write_all(&[0x05, 0x00])
        .await
        .map_err(|e| e.to_string())?;

    // 2. SOCKS5 Request: VER CMD RSV ATYP
    let mut req_hdr = [0u8; 4];
    client
        .read_exact(&mut req_hdr)
        .await
        .map_err(|e| e.to_string())?;
    if req_hdr[0] != 0x05 || req_hdr[1] != 0x01 {
        let _ = client
            .write_all(&[0x05, 0x07, 0x00, 0x01, 0, 0, 0, 0, 0, 0])
            .await;
        return Err("Only SOCKS5 CONNECT is supported".to_string());
    }

    let target_host = match req_hdr[3] {
        0x01 => {
            let mut ip = [0u8; 4];
            client.read_exact(&mut ip).await.map_err(|e| e.to_string())?;
            format!("{}.{}.{}.{}", ip[0], ip[1], ip[2], ip[3])
        }
        0x03 => {
            let mut len_buf = [0u8; 1];
            client
                .read_exact(&mut len_buf)
                .await
                .map_err(|e| e.to_string())?;
            let mut dom = vec![0u8; len_buf[0] as usize];
            client
                .read_exact(&mut dom)
                .await
                .map_err(|e| e.to_string())?;
            String::from_utf8_lossy(&dom).to_string()
        }
        0x04 => {
            let mut ip6 = [0u8; 16];
            client
                .read_exact(&mut ip6)
                .await
                .map_err(|e| e.to_string())?;
            let addr = std::net::Ipv6Addr::from(ip6);
            format!("[{addr}]")
        }
        _ => return Err("Unsupported ATYP".to_string()),
    };

    let mut port_buf = [0u8; 2];
    client
        .read_exact(&mut port_buf)
        .await
        .map_err(|e| e.to_string())?;
    let target_port = u16::from_be_bytes(port_buf);

    match proxy.proxy_type {
        ProxyType::Http => {
            relay_via_http_connect(&mut client, &proxy, &target_host, target_port).await
        }
        ProxyType::Mtproto => {
            relay_via_mtproto_proxy(&mut client, &proxy, &target_host, target_port).await
        }
        ProxyType::Socks5 => {
            let mut upstream = TcpStream::connect((proxy.host.as_str(), proxy.port))
                .await
                .map_err(|e| e.to_string())?;
            client
                .write_all(&[0x05, 0x00, 0x00, 0x01, 127, 0, 0, 1, 0, 0])
                .await
                .map_err(|e| e.to_string())?;
            let _ = tokio::io::copy_bidirectional(&mut client, &mut upstream).await;
            Ok(())
        }
    }
}

async fn relay_via_http_connect(
    client: &mut TcpStream,
    proxy: &ProxyConfig,
    target_host: &str,
    target_port: u16,
) -> Result<(), String> {
    let mut upstream = match tokio::time::timeout(
        Duration::from_secs(10),
        TcpStream::connect((proxy.host.as_str(), proxy.port)),
    )
    .await
    {
        Ok(Ok(s)) => s,
        _ => {
            let _ = client
                .write_all(&[0x05, 0x04, 0x00, 0x01, 0, 0, 0, 0, 0, 0])
                .await;
            return Err("Failed connecting to HTTP proxy".to_string());
        }
    };

    let mut connect_req = format!(
        "CONNECT {target_host}:{target_port} HTTP/1.1\r\nHost: {target_host}:{target_port}\r\nProxy-Connection: Keep-Alive\r\n"
    );
    if let Some(user) = &proxy.username {
        let pass = proxy.password.as_deref().unwrap_or("");
        let creds = BASE64.encode(format!("{user}:{pass}").as_bytes());
        connect_req.push_str(&format!("Proxy-Authorization: Basic {creds}\r\n"));
    }
    connect_req.push_str("\r\n");

    upstream
        .write_all(connect_req.as_bytes())
        .await
        .map_err(|e| e.to_string())?;

    let mut resp_buf = vec![0u8; 4096];
    let mut total = 0usize;
    loop {
        let n = upstream
            .read(&mut resp_buf[total..])
            .await
            .map_err(|e| e.to_string())?;
        if n == 0 {
            return Err("HTTP proxy closed during CONNECT".to_string());
        }
        total += n;
        if resp_buf[..total].windows(4).any(|w| w == b"\r\n\r\n") || total >= resp_buf.len() {
            break;
        }
    }

    let resp_str = String::from_utf8_lossy(&resp_buf[..total]);
    let status_ok = resp_str
        .lines()
        .next()
        .is_some_and(|line| line.contains(" 200"));
    if !status_ok {
        let _ = client
            .write_all(&[0x05, 0x05, 0x00, 0x01, 0, 0, 0, 0, 0, 0])
            .await;
        return Err(format!("HTTP proxy rejected CONNECT: {resp_str}"));
    }

    client
        .write_all(&[0x05, 0x00, 0x00, 0x01, 127, 0, 0, 1, 0, 0])
        .await
        .map_err(|e| e.to_string())?;

    let _ = tokio::io::copy_bidirectional(client, &mut upstream).await;
    Ok(())
}

fn infer_dc_id_from_target(host: &str) -> i16 {
    if let Ok(addr) = host.trim_matches(['[', ']']).parse::<SocketAddr>() {
        let ip_str = addr.ip().to_string();
        return dc_id_from_ip(&ip_str);
    }
    dc_id_from_ip(host)
}

fn dc_id_from_ip(ip: &str) -> i16 {
    let bare = ip.trim_matches(['[', ']']);
    if bare == "149.154.175.100"
        || bare.starts_with("149.154.175.100:")
        || bare.contains("2001:b28:f23d:f003")
    {
        3
    } else if bare == "149.154.167.91"
        || bare.starts_with("149.154.167.91:")
        || bare == "149.154.167.92"
        || bare.starts_with("149.154.167.92:")
        || bare.contains("2001:67c:4e8:f004")
    {
        4
    } else if bare.starts_with("149.154.175.") || bare.contains("2001:b28:f23d:f001") {
        1
    } else if bare.starts_with("149.154.167.") || bare.contains("2001:67c:4e8:f002") {
        2
    } else if bare.starts_with("91.108.56.") || bare.contains("2001:b28:f23f:f005") {
        5
    } else {
        2
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
struct MtprotoSecret {
    key: Vec<u8>,
    padded: bool,
    fake_tls: bool,
    sni_domain: Option<String>,
}

fn parse_mtproto_secret_bytes(raw_secret: &str) -> Result<MtprotoSecret, String> {
    let trimmed = raw_secret.trim();
    let clean = trimmed.to_ascii_lowercase();
    if clean.starts_with("ee") && clean.len() >= 34 {
        let key = hex::decode(&clean[2..34])
            .map_err(|e| format!("Invalid MTProto ee secret: {e}"))?;
        let domain_hex = &clean[34..];
        let sni_domain = if domain_hex.is_empty() {
            None
        } else {
            hex::decode(domain_hex)
                .ok()
                .and_then(|b| String::from_utf8(b).ok())
                .map(|s| s.trim().to_string())
                .filter(|s| !s.is_empty())
        };
        return Ok(MtprotoSecret {
            key,
            padded: true,
            fake_tls: true,
            sni_domain,
        });
    }
    if clean.starts_with("dd") && clean.len() >= 34 {
        let key = hex::decode(&clean[2..34])
            .map_err(|e| format!("Invalid MTProto dd secret: {e}"))?;
        return Ok(MtprotoSecret {
            key,
            padded: true,
            fake_tls: false,
            sni_domain: None,
        });
    }
    if clean.len() >= 32 && clean.chars().all(|c| c.is_ascii_hexdigit()) {
        let key = hex::decode(&clean[..32])
            .map_err(|e| format!("Invalid MTProto secret: {e}"))?;
        return Ok(MtprotoSecret {
            key,
            padded: false,
            fake_tls: false,
            sni_domain: None,
        });
    }
    if let Ok(raw_bytes) =
        base64::engine::general_purpose::URL_SAFE_NO_PAD.decode(trimmed.trim_end_matches('='))
    {
        if raw_bytes.len() >= 17 && raw_bytes[0] == 0xee {
            let sni_domain = if raw_bytes.len() > 17 {
                String::from_utf8(raw_bytes[17..].to_vec())
                    .ok()
                    .map(|s| s.trim().to_string())
                    .filter(|s| !s.is_empty())
            } else {
                None
            };
            return Ok(MtprotoSecret {
                key: raw_bytes[1..17].to_vec(),
                padded: true,
                fake_tls: true,
                sni_domain,
            });
        }
        if raw_bytes.len() >= 17 && raw_bytes[0] == 0xdd {
            return Ok(MtprotoSecret {
                key: raw_bytes[1..17].to_vec(),
                padded: true,
                fake_tls: false,
                sni_domain: None,
            });
        }
        if raw_bytes.len() == 16 {
            return Ok(MtprotoSecret {
                key: raw_bytes,
                padded: false,
                fake_tls: false,
                sni_domain: None,
            });
        }
    }
    Err("MTProto secret too short".to_string())
}

fn hmac_sha256(key: &[u8], data: &[u8]) -> [u8; 32] {
    const BLOCK_SIZE: usize = 64;
    let normalized_key = if key.len() > BLOCK_SIZE {
        sha256_impl(key).to_vec()
    } else {
        key.to_vec()
    };
    let mut k_pad = [0u8; BLOCK_SIZE];
    k_pad[..normalized_key.len()].copy_from_slice(&normalized_key);

    let mut ipad = Vec::with_capacity(BLOCK_SIZE + data.len());
    let mut opad = Vec::with_capacity(BLOCK_SIZE + 32);
    for &b in &k_pad {
        ipad.push(b ^ 0x36);
        opad.push(b ^ 0x5c);
    }
    ipad.extend_from_slice(data);
    let inner = sha256_impl(&ipad);
    opad.extend_from_slice(&inner);
    sha256_impl(&opad)
}

fn push_u16_be(buf: &mut Vec<u8>, v: u16) {
    buf.extend_from_slice(&v.to_be_bytes());
}

fn push_tls_ext(exts: &mut Vec<u8>, ext_type: u16, body: &[u8]) {
    push_u16_be(exts, ext_type);
    push_u16_be(exts, body.len() as u16);
    exts.extend_from_slice(body);
}

fn build_fake_tls_client_hello(
    secret: &[u8],
    sni: &str,
    timestamp_sec: u32,
) -> (Vec<u8>, [u8; 32]) {
    let mut exts = Vec::with_capacity(384);

    // 1. server_name (0x0000)
    let sni_bytes = sni.as_bytes();
    let mut sni_body = Vec::with_capacity(5 + sni_bytes.len());
    push_u16_be(&mut sni_body, (3 + sni_bytes.len()) as u16);
    sni_body.push(0x00); // host_name
    push_u16_be(&mut sni_body, sni_bytes.len() as u16);
    sni_body.extend_from_slice(sni_bytes);
    push_tls_ext(&mut exts, 0x0000, &sni_body);

    // 2. ec_point_formats (0x000b)
    push_tls_ext(&mut exts, 0x000b, &[0x01, 0x00]);

    // 3. supported_groups (0x000a): x25519, secp256r1, secp384r1
    push_tls_ext(&mut exts, 0x000a, &[0x00, 0x06, 0x00, 0x1d, 0x00, 0x17, 0x00, 0x18]);

    // 4. session_ticket (0x0023)
    push_tls_ext(&mut exts, 0x0023, &[]);

    // 5. encrypt_then_mac (0x0016) & extended_master_secret (0x0017)
    push_tls_ext(&mut exts, 0x0016, &[]);
    push_tls_ext(&mut exts, 0x0017, &[]);

    // 6. signature_algorithms (0x000d)
    push_tls_ext(
        &mut exts,
        0x000d,
        &[
            0x00, 0x10, // list len: 16
            0x04, 0x03, // ecdsa_secp256r1_sha256
            0x05, 0x03, // ecdsa_secp384r1_sha384
            0x08, 0x04, // rsa_pss_rsae_sha256
            0x08, 0x05, // rsa_pss_rsae_sha384
            0x08, 0x06, // rsa_pss_rsae_sha512
            0x04, 0x01, // rsa_pkcs1_sha256
            0x05, 0x01, // rsa_pkcs1_sha384
            0x02, 0x01, // rsa_pkcs1_sha1
        ],
    );

    // 7. supported_versions (0x002b): TLS 1.3 + TLS 1.2
    push_tls_ext(&mut exts, 0x002b, &[0x04, 0x03, 0x04, 0x03, 0x03]);

    // 8. psk_key_exchange_modes (0x002d): psk_dhe_ke
    push_tls_ext(&mut exts, 0x002d, &[0x01, 0x01]);

    // 9. key_share (0x0033): x25519 (32 bytes)
    let mut key_share_key = [0u8; 32];
    rand::thread_rng().fill_bytes(&mut key_share_key);
    let mut ks_body = Vec::with_capacity(38);
    push_u16_be(&mut ks_body, 36);
    push_u16_be(&mut ks_body, 0x001d);
    push_u16_be(&mut ks_body, 32);
    ks_body.extend_from_slice(&key_share_key);
    push_tls_ext(&mut exts, 0x0033, &ks_body);

    let mut session_id = [0u8; 32];
    rand::thread_rng().fill_bytes(&mut session_id);

    let cipher_suites: &[u8] = &[
        0x13, 0x01, 0x13, 0x02, 0x13, 0x03, 0xc0, 0x2b, 0xc0, 0x2f, 0xc0, 0x2c, 0xc0, 0x30,
        0xcc, 0xa9, 0xcc, 0xa8, 0xc0, 0x13, 0xc0, 0x14, 0x00, 0x9c, 0x00, 0x9d, 0x00, 0x2f,
        0x00, 0x35,
    ];

    // Base record overhead before extensions:
    // 5 (record) + 4 (handshake) + 2 (ver) + 32 (random) + 1+32 (session_id)
    // + 2+30 (cipher_suites) + 2 (compression) + 2 (ext_len) = 112 bytes
    let current_total = 112 + exts.len();
    if current_total + 4 < 517 {
        let pad_len = 517 - (current_total + 4);
        let pad = vec![0u8; pad_len];
        push_tls_ext(&mut exts, 0x0015, &pad);
    }

    let hs_len = 2 + 32 + 1 + 32 + 2 + cipher_suites.len() + 2 + 2 + exts.len();
    let rec_len = 4 + hs_len;

    let mut record = Vec::with_capacity(5 + rec_len);
    // TLS record header: Handshake (0x16), TLS 1.0 legacy (0x03, 0x01)
    record.push(0x16);
    record.push(0x03);
    record.push(0x01);
    push_u16_be(&mut record, rec_len as u16);

    // Handshake header: ClientHello (0x01), 24-bit length
    record.push(0x01);
    record.push(((hs_len >> 16) & 0xff) as u8);
    record.push(((hs_len >> 8) & 0xff) as u8);
    record.push((hs_len & 0xff) as u8);

    // ClientHello body: TLS 1.2 legacy version + 32-byte zeroed random placeholder
    record.extend_from_slice(&[0x03, 0x03]);
    let random_offset = record.len();
    record.extend_from_slice(&[0u8; 32]);
    record.push(32);
    record.extend_from_slice(&session_id);
    push_u16_be(&mut record, cipher_suites.len() as u16);
    record.extend_from_slice(cipher_suites);
    record.extend_from_slice(&[0x01, 0x00]); // null compression
    push_u16_be(&mut record, exts.len() as u16);
    record.extend_from_slice(&exts);

    let mut digest = hmac_sha256(secret, &record);
    let ts_bytes = timestamp_sec.to_le_bytes();
    for i in 0..4 {
        digest[28 + i] ^= ts_bytes[i];
    }
    record[random_offset..random_offset + 32].copy_from_slice(&digest);
    (record, digest)
}

fn verify_fake_tls_server_flight(
    secret: &[u8],
    client_random: &[u8; 32],
    server_flight_zeroed: &[u8],
    server_random: &[u8; 32],
) -> bool {
    let mut mac_input = Vec::with_capacity(32 + server_flight_zeroed.len());
    mac_input.extend_from_slice(client_random);
    mac_input.extend_from_slice(server_flight_zeroed);
    let expected = hmac_sha256(secret, &mac_input);
    expected == *server_random
}

fn encode_tls_app_data_records(payload: &[u8]) -> Vec<u8> {
    const MAX_TLS_RECORD_PAYLOAD: usize = 16_384;
    if payload.is_empty() {
        return Vec::new();
    }
    let num_records = payload.len().div_ceil(MAX_TLS_RECORD_PAYLOAD);
    let mut out = Vec::with_capacity(payload.len() + num_records * 5);
    for chunk in payload.chunks(MAX_TLS_RECORD_PAYLOAD) {
        out.push(0x17);
        out.push(0x03);
        out.push(0x03);
        push_u16_be(&mut out, chunk.len() as u16);
        out.extend_from_slice(chunk);
    }
    out
}

async fn perform_fake_tls_handshake(
    upstream: &mut TcpStream,
    secret: &[u8],
    sni: &str,
) -> Result<(), String> {
    let ts = chrono::Utc::now().timestamp().max(0) as u32;
    let (client_hello, client_random) = build_fake_tls_client_hello(secret, sni, ts);
    upstream
        .write_all(&client_hello)
        .await
        .map_err(|e| format!("Failed sending Fake-TLS ClientHello: {e}"))?;

    let mut server_flight = Vec::with_capacity(2048);
    let mut server_random: Option<[u8; 32]> = None;

    tokio::time::timeout(Duration::from_secs(10), async {
        loop {
            let mut hdr = [0u8; 5];
            upstream
                .read_exact(&mut hdr)
                .await
                .map_err(|e| format!("Failed reading Fake-TLS ServerHello header: {e}"))?;
            let rec_len = u16::from_be_bytes([hdr[3], hdr[4]]) as usize;
            if rec_len > 16_640 {
                return Err("Fake-TLS server record too large".to_string());
            }
            let mut body = vec![0u8; rec_len];
            upstream
                .read_exact(&mut body)
                .await
                .map_err(|e| format!("Failed reading Fake-TLS server record body: {e}"))?;

            let record_start = server_flight.len();
            server_flight.extend_from_slice(&hdr);
            server_flight.extend_from_slice(&body);

            if server_random.is_none() {
                if hdr[0] != 0x16 || body.len() < 38 || body[0] != 0x02 {
                    return Err("Expected Fake-TLS ServerHello handshake record".to_string());
                }
                let mut rnd = [0u8; 32];
                rnd.copy_from_slice(&body[6..38]);
                server_random = Some(rnd);
                // Zero out ServerHello.random in the flight copy for HMAC verification
                server_flight[record_start + 5 + 6..record_start + 5 + 38].fill(0);
            }

            if hdr[0] == 0x17 {
                break;
            }
            if hdr[0] == 0x15 {
                return Err("Fake-TLS server returned TLS alert".to_string());
            }
            if server_flight.len() > 65_536 {
                return Err("Fake-TLS ServerHello flight exceeded 64KiB".to_string());
            }
        }
        Ok::<(), String>(())
    })
    .await
    .map_err(|_| "Fake-TLS handshake timed out".to_string())??;

    let srv_rnd = server_random
        .ok_or_else(|| "Missing ServerHello random in Fake-TLS response".to_string())?;
    if !verify_fake_tls_server_flight(secret, &client_random, &server_flight, &srv_rnd) {
        return Err("Fake-TLS ServerHello HMAC verification failed".to_string());
    }
    Ok(())
}

async fn relay_via_mtproto_proxy(
    client: &mut TcpStream,
    proxy: &ProxyConfig,
    target_host: &str,
    _target_port: u16,
) -> Result<(), String> {
    let raw_secret = proxy
        .secret
        .as_deref()
        .ok_or_else(|| "Missing MTProto proxy secret".to_string())?;
    let secret = parse_mtproto_secret_bytes(raw_secret)?;
    let secret_bytes = &secret.key;

    let mut upstream = match tokio::time::timeout(
        Duration::from_secs(10),
        TcpStream::connect((proxy.host.as_str(), proxy.port)),
    )
    .await
    {
        Ok(Ok(s)) => s,
        _ => {
            let _ = client
                .write_all(&[0x05, 0x04, 0x00, 0x01, 0, 0, 0, 0, 0, 0])
                .await;
            return Err("Failed connecting to MTProto proxy".to_string());
        }
    };

    if secret.fake_tls {
        let sni = match secret.sni_domain.as_deref() {
            Some(dom)
                if !dom.contains("google.com")
                    && !dom.contains("yandex.ru")
                    && !dom.contains("mail.ru") =>
            {
                dom
            }
            _ => pick_resilient_sni(),
        };
        if let Err(err) = perform_fake_tls_handshake(&mut upstream, secret_bytes, sni).await {
            let _ = client
                .write_all(&[0x05, 0x01, 0x00, 0x01, 0, 0, 0, 0, 0, 0])
                .await;
            return Err(err);
        }
    }

    client
        .write_all(&[0x05, 0x00, 0x00, 0x01, 127, 0, 0, 1, 0, 0])
        .await
        .map_err(|e| e.to_string())?;

    // Build obfuscated2 64-byte initialization header for MTProto proxy
    let mut init = [0u8; 64];
    loop {
        rand::thread_rng().fill_bytes(&mut init);
        let first = init[0];
        let first4 = u32::from_le_bytes([init[0], init[1], init[2], init[3]]);
        let second4 = u32::from_le_bytes([init[4], init[5], init[6], init[7]]);
        if first != 0xef
            && first4 != 0x4441_4548
            && first4 != 0x5453_4f50
            && first4 != 0x2054_4547
            && first4 != 0x4954_504f
            && first4 != 0xeeee_eeee
            && first4 != 0xdddd_dddd
            && second4 != 0x0000_0000
        {
            break;
        }
    }

    let proto_tag: [u8; 4] = if secret.padded {
        [0xdd, 0xdd, 0xdd, 0xdd]
    } else {
        [0xef, 0xef, 0xef, 0xef]
    };
    init[56..60].copy_from_slice(&proto_tag);
    let dc_id = infer_dc_id_from_target(target_host);
    init[60..62].copy_from_slice(&dc_id.to_le_bytes());

    let mut enc_seed = Vec::with_capacity(32 + secret_bytes.len());
    enc_seed.extend_from_slice(&init[8..40]);
    enc_seed.extend_from_slice(&secret_bytes);
    let tx_key = sha256_impl(&enc_seed);
    let mut tx_iv = [0u8; 16];
    tx_iv.copy_from_slice(&init[40..56]);

    let mut rev_init = [0u8; 48];
    rev_init.copy_from_slice(&init[8..56]);
    rev_init.reverse();
    let mut dec_seed = Vec::with_capacity(32 + secret_bytes.len());
    dec_seed.extend_from_slice(&rev_init[..32]);
    dec_seed.extend_from_slice(&secret_bytes);
    let rx_key = sha256_impl(&dec_seed);
    let mut rx_iv = [0u8; 16];
    rx_iv.copy_from_slice(&rev_init[32..48]);

    let mut tx_ctr = Aes256Ctr::new(&tx_key, &tx_iv);
    let mut rx_ctr = Aes256Ctr::new(&rx_key, &rx_iv);

    let mut encrypted_init = init;
    tx_ctr.apply_keystream(&mut encrypted_init);
    let mut header_to_send = init;
    header_to_send[56..64].copy_from_slice(&encrypted_init[56..64]);

    if secret.fake_tls {
        let framed_header = encode_tls_app_data_records(&header_to_send);
        upstream
            .write_all(&framed_header)
            .await
            .map_err(|e| e.to_string())?;
    } else {
        upstream
            .write_all(&header_to_send)
            .await
            .map_err(|e| e.to_string())?;
    }

    let strip_abridged_marker = !secret.padded && !secret.fake_tls;
    let use_fake_tls = secret.fake_tls;

    let (mut c_read, mut c_write) = client.split();
    let (mut u_read, mut u_write) = upstream.split();

    let c_to_u = async {
        let mut buf = [0u8; 8192];
        let mut first_byte_checked = false;
        loop {
            let n = c_read.read(&mut buf).await?;
            if n == 0 {
                break;
            }
            let slice = if !first_byte_checked {
                first_byte_checked = true;
                // Only strip Abridged 0xef marker when using plain (non-padded, non-FakeTLS) secret
                if strip_abridged_marker && buf[0] == 0xef {
                    &mut buf[1..n]
                } else {
                    &mut buf[..n]
                }
            } else {
                &mut buf[..n]
            };
            if !slice.is_empty() {
                tx_ctr.apply_keystream(slice);
                if use_fake_tls {
                    let framed = encode_tls_app_data_records(slice);
                    u_write.write_all(&framed).await?;
                } else {
                    u_write.write_all(slice).await?;
                }
            }
        }
        u_write.shutdown().await
    };

    let u_to_c = async {
        if use_fake_tls {
            loop {
                let mut hdr = [0u8; 5];
                match u_read.read_exact(&mut hdr).await {
                    Ok(_) => {}
                    Err(e) if e.kind() == std::io::ErrorKind::UnexpectedEof => break,
                    Err(e) => return Err(e),
                }
                let rtype = hdr[0];
                let rec_len = u16::from_be_bytes([hdr[3], hdr[4]]) as usize;
                if rec_len > 16_640 {
                    return Err(std::io::Error::new(
                        std::io::ErrorKind::InvalidData,
                        "TLS record too large",
                    ));
                }
                let mut rec_buf = vec![0u8; rec_len];
                u_read.read_exact(&mut rec_buf).await?;
                match rtype {
                    0x17 => {
                        if !rec_buf.is_empty() {
                            rx_ctr.apply_keystream(&mut rec_buf);
                            c_write.write_all(&rec_buf).await?;
                        }
                    }
                    0x14 => continue, // ChangeCipherSpec
                    0x15 => break,    // Alert
                    _ => break,
                }
            }
        } else {
            let mut buf = [0u8; 8192];
            loop {
                let n = u_read.read(&mut buf).await?;
                if n == 0 {
                    break;
                }
                rx_ctr.apply_keystream(&mut buf[..n]);
                c_write.write_all(&buf[..n]).await?;
            }
        }
        c_write.shutdown().await
    };

    let _ = tokio::try_join!(c_to_u, u_to_c);
    Ok(())
}

/// Pure-Rust FIPS-197 AES-256-CTR stream cipher for MTProto obfuscated2 proxy framing.
struct Aes256Ctr {
    round_keys: [[u8; 16]; 15],
    counter: [u8; 16],
    keystream_block: [u8; 16],
    offset: usize,
}

impl Aes256Ctr {
    fn new(key: &[u8; 32], iv: &[u8; 16]) -> Self {
        Self {
            round_keys: aes256_expand_key(key),
            counter: *iv,
            keystream_block: [0u8; 16],
            offset: 16,
        }
    }

    fn apply_keystream(&mut self, data: &mut [u8]) {
        for byte in data.iter_mut() {
            if self.offset >= 16 {
                self.keystream_block = aes256_encrypt_block(&self.counter, &self.round_keys);
                self.increment_counter();
                self.offset = 0;
            }
            *byte ^= self.keystream_block[self.offset];
            self.offset += 1;
        }
    }

    fn increment_counter(&mut self) {
        for b in self.counter.iter_mut().rev() {
            *b = b.wrapping_add(1);
            if *b != 0 {
                break;
            }
        }
    }
}

const AES_SBOX: [u8; 256] = [
    0x63, 0x7c, 0x77, 0x7b, 0xf2, 0x6b, 0x6f, 0xc5, 0x30, 0x01, 0x67, 0x2b, 0xfe, 0xd7, 0xab, 0x76,
    0xca, 0x82, 0xc9, 0x7d, 0xfa, 0x59, 0x47, 0xf0, 0xad, 0xd4, 0xa2, 0xaf, 0x9c, 0xa4, 0x72, 0xc0,
    0xb7, 0xfd, 0x93, 0x26, 0x36, 0x3f, 0xf7, 0xcc, 0x34, 0xa5, 0xe5, 0xf1, 0x71, 0xd8, 0x31, 0x15,
    0x04, 0xc7, 0x23, 0xc3, 0x18, 0x96, 0x05, 0x9a, 0x07, 0x12, 0x80, 0xe2, 0xeb, 0x27, 0xb2, 0x75,
    0x09, 0x83, 0x2c, 0x1a, 0x1b, 0x6e, 0x5a, 0xa0, 0x52, 0x3b, 0xd6, 0xb3, 0x29, 0xe3, 0x2f, 0x84,
    0x53, 0xd1, 0x00, 0xed, 0x20, 0xfc, 0xb1, 0x5b, 0x6a, 0xcb, 0xbe, 0x39, 0x4a, 0x4c, 0x58, 0xcf,
    0xd0, 0xef, 0xaa, 0xfb, 0x43, 0x4d, 0x33, 0x85, 0x45, 0xf9, 0x02, 0x7f, 0x50, 0x3c, 0x9f, 0xa8,
    0x51, 0xa3, 0x40, 0x8f, 0x92, 0x9d, 0x38, 0xf5, 0xbc, 0xb6, 0xda, 0x21, 0x10, 0xff, 0xf3, 0xd2,
    0xcd, 0x0c, 0x13, 0xec, 0x5f, 0x97, 0x44, 0x17, 0xc4, 0xa7, 0x7e, 0x3d, 0x64, 0x5d, 0x19, 0x73,
    0x60, 0x81, 0x4f, 0xdc, 0x22, 0x2a, 0x90, 0x88, 0x46, 0xee, 0xb8, 0x14, 0xde, 0x5e, 0x0b, 0xdb,
    0xe0, 0x32, 0x3a, 0x0a, 0x49, 0x06, 0x24, 0x5c, 0xc2, 0xd3, 0xac, 0x62, 0x91, 0x95, 0xe4, 0x79,
    0xe7, 0xc8, 0x37, 0x6d, 0x8d, 0xd5, 0x4e, 0xa9, 0x6c, 0x56, 0xf4, 0xea, 0x65, 0x7a, 0xae, 0x08,
    0xba, 0x78, 0x25, 0x2e, 0x1c, 0xa6, 0xb4, 0xc6, 0xe8, 0xdd, 0x74, 0x1f, 0x4b, 0xbd, 0x8b, 0x8a,
    0x70, 0x3e, 0xb5, 0x66, 0x48, 0x03, 0xf6, 0x0e, 0x61, 0x35, 0x57, 0xb9, 0x86, 0xc1, 0x1d, 0x9e,
    0xe1, 0xf8, 0x98, 0x11, 0x69, 0xd9, 0x8e, 0x94, 0x9b, 0x1e, 0x87, 0xe9, 0xce, 0x55, 0x28, 0xdf,
    0x8c, 0xa1, 0x89, 0x0d, 0xbf, 0xe6, 0x42, 0x68, 0x41, 0x99, 0x2d, 0x0f, 0xb0, 0x54, 0xbb, 0x16,
];

const AES_RCON: [u8; 8] = [0x01, 0x02, 0x04, 0x08, 0x10, 0x20, 0x40, 0x80];

fn aes256_expand_key(key: &[u8; 32]) -> [[u8; 16]; 15] {
    let mut w = [0u8; 240];
    w[..32].copy_from_slice(key);
    let mut i = 32usize;
    let mut rcon_idx = 0usize;
    while i < 240 {
        let mut temp = [w[i - 4], w[i - 3], w[i - 2], w[i - 1]];
        if i % 32 == 0 {
            temp.rotate_left(1);
            for b in &mut temp {
                *b = AES_SBOX[*b as usize];
            }
            temp[0] ^= AES_RCON[rcon_idx];
            rcon_idx += 1;
        } else if i % 32 == 16 {
            for b in &mut temp {
                *b = AES_SBOX[*b as usize];
            }
        }
        for j in 0..4 {
            w[i + j] = w[i - 32 + j] ^ temp[j];
        }
        i += 4;
    }
    let mut round_keys = [[0u8; 16]; 15];
    for (rk_idx, chunk) in w.chunks_exact(16).enumerate() {
        round_keys[rk_idx].copy_from_slice(chunk);
    }
    round_keys
}

#[inline]
fn xtime(x: u8) -> u8 {
    (x << 1) ^ (((x >> 7) & 1) * 0x1b)
}

fn aes256_encrypt_block(input: &[u8; 16], round_keys: &[[u8; 16]; 15]) -> [u8; 16] {
    let mut s = *input;
    for i in 0..16 {
        s[i] ^= round_keys[0][i];
    }
    for round in 1..=14 {
        for b in &mut s {
            *b = AES_SBOX[*b as usize];
        }
        // ShiftRows (column-major)
        let t1 = s[1];
        s[1] = s[5];
        s[5] = s[9];
        s[9] = s[13];
        s[13] = t1;
        s.swap(2, 10);
        s.swap(6, 14);
        let t3 = s[15];
        s[15] = s[11];
        s[11] = s[7];
        s[7] = s[3];
        s[3] = t3;

        if round < 14 {
            for col in 0..4 {
                let c = col * 4;
                let a0 = s[c];
                let a1 = s[c + 1];
                let a2 = s[c + 2];
                let a3 = s[c + 3];
                let t = a0 ^ a1 ^ a2 ^ a3;
                s[c] ^= t ^ xtime(a0 ^ a1);
                s[c + 1] ^= t ^ xtime(a1 ^ a2);
                s[c + 2] ^= t ^ xtime(a2 ^ a3);
                s[c + 3] ^= t ^ xtime(a3 ^ a0);
            }
        }

        for i in 0..16 {
            s[i] ^= round_keys[round][i];
        }
    }
    s
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_aes256_ctr_fips197_vector_and_proxy_parser() {
        // FIPS 197 Appendix C.3 AES-256 test vector
        let key: [u8; 32] = hex::decode(
            "000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f",
        )
        .unwrap()
        .try_into()
        .unwrap();
        let pt: [u8; 16] = hex::decode("00112233445566778899aabbccddeeff")
            .unwrap()
            .try_into()
            .unwrap();
        let expected_ct = hex::decode("8ea2b7ca516745bfeafc49904b496089").unwrap();
        let rks = aes256_expand_key(&key);
        assert_eq!(aes256_encrypt_block(&pt, &rks).to_vec(), expected_ct);

        let p1 = ProxyManager::parse_proxy_url_or_text(
            "tg://proxy?server=1.2.3.4&port=443&secret=dd00112233445566778899aabbccddeeff",
            None,
        )
        .unwrap();
        assert_eq!(p1.proxy_type, ProxyType::Mtproto);
        assert_eq!(p1.host, "1.2.3.4");
        assert_eq!(p1.port, 443);

        let p2 = ProxyManager::parse_proxy_url_or_text("socks5://user:pass@127.0.0.1:1080", None).unwrap();
        assert_eq!(p2.proxy_type, ProxyType::Socks5);
        assert_eq!(p2.username.as_deref(), Some("user"));
        assert_eq!(p2.password.as_deref(), Some("pass"));

        let hardened = ProxyManager::parse_and_harden_fake_tls(
            "ee00112233445566778899aabbccddeeff676f6f676c652e636f6d",
        );
        assert!(hardened.is_fake_tls);
        assert_ne!(hardened.domain.as_deref(), Some("google.com"));
    }

    #[test]
    fn test_dc_id_from_ip_ordering_and_secret_parsing() {
        // Exact DC3 and DC4 IPs must match before DC1/DC2 prefix checks
        assert_eq!(dc_id_from_ip("149.154.175.53"), 1);
        assert_eq!(dc_id_from_ip("149.154.175.100"), 3);
        assert_eq!(dc_id_from_ip("149.154.167.50"), 2);
        assert_eq!(dc_id_from_ip("149.154.167.91"), 4);
        assert_eq!(dc_id_from_ip("149.154.167.92"), 4);
        assert_eq!(dc_id_from_ip("91.108.56.130"), 5);
        assert_eq!(infer_dc_id_from_target("149.154.175.100:443"), 3);
        assert_eq!(infer_dc_id_from_target("149.154.167.92:443"), 4);

        let plain = parse_mtproto_secret_bytes("00112233445566778899aabbccddeeff").unwrap();
        assert!(!plain.padded);
        assert!(!plain.fake_tls);
        assert!(plain.sni_domain.is_none());

        let dd = parse_mtproto_secret_bytes("dd00112233445566778899aabbccddeeff").unwrap();
        assert!(dd.padded);
        assert!(!dd.fake_tls);
        assert!(dd.sni_domain.is_none());

        let ee = parse_mtproto_secret_bytes(
            "ee00112233445566778899aabbccddeeff7777772e636c6f7564666c6172652e636f6d",
        )
        .unwrap();
        assert!(ee.padded);
        assert!(ee.fake_tls);
        assert_eq!(ee.sni_domain.as_deref(), Some("www.cloudflare.com"));
    }

    #[test]
    fn test_fake_tls_client_hello_and_record_framing() {
        let secret = hex::decode("00112233445566778899aabbccddeeff").unwrap();
        let ts = 1_700_000_000u32;
        let (ch, client_random) =
            build_fake_tls_client_hello(&secret, "www.cloudflare.com", ts);
        assert_eq!(ch[0], 0x16);
        assert_eq!(ch[1], 0x03);
        assert_eq!(ch[2], 0x01);
        assert_eq!(ch[5], 0x01); // ClientHello
        let rec_len = u16::from_be_bytes([ch[3], ch[4]]) as usize;
        assert_eq!(ch.len(), 5 + rec_len);
        assert!(ch.windows(b"www.cloudflare.com".len()).any(|w| w == b"www.cloudflare.com"));

        // Verify ClientHello HMAC matches timestamp-XORed digest
        let mut ch_zeroed = ch.clone();
        ch_zeroed[11..43].fill(0);
        let mut expected_digest = hmac_sha256(&secret, &ch_zeroed);
        let ts_bytes = ts.to_le_bytes();
        for i in 0..4 {
            expected_digest[28 + i] ^= ts_bytes[i];
        }
        assert_eq!(client_random, expected_digest);
        assert_eq!(&ch[11..43], &client_random);

        // Build mock ServerHello + CCS + AppData flight and verify HMAC
        let mut flight = Vec::new();
        // ServerHello record (5B hdr + 4B hs hdr + 2B ver + 32B zero random + 2B cipher + 1B comp)
        flight.extend_from_slice(&[0x16, 0x03, 0x03, 0x00, 0x29]);
        flight.extend_from_slice(&[0x02, 0x00, 0x00, 0x25, 0x03, 0x03]);
        flight.extend_from_slice(&[0u8; 32]); // zeroed random at 5+6..5+38
        flight.extend_from_slice(&[0x13, 0x01, 0x00]);
        // CCS
        flight.extend_from_slice(&[0x14, 0x03, 0x03, 0x00, 0x01, 0x01]);
        // AppData
        flight.extend_from_slice(&[0x17, 0x03, 0x03, 0x00, 0x04, 0xde, 0xad, 0xbe, 0xef]);

        let mut mac_in = Vec::with_capacity(32 + flight.len());
        mac_in.extend_from_slice(&client_random);
        mac_in.extend_from_slice(&flight);
        let srv_rnd = hmac_sha256(&secret, &mac_in);
        assert!(verify_fake_tls_server_flight(&secret, &client_random, &flight, &srv_rnd));

        // TLS 1.3 ApplicationData framing check (0x17 0x03 0x03 <len>)
        let framed = encode_tls_app_data_records(b"hello-mtproto");
        assert_eq!(&framed[..5], &[0x17, 0x03, 0x03, 0x00, 13]);
        assert_eq!(&framed[5..], b"hello-mtproto");
    }

    #[tokio::test]
    async fn test_fake_tls_socks_relay_roundtrip() {
        let secret_hex = "ee00112233445566778899aabbccddeeff7777772e636c6f7564666c6172652e636f6d";
        let secret_bytes = hex::decode("00112233445566778899aabbccddeeff").unwrap();

        // Mock Fake-TLS MTProto proxy server
        let mock_listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let mock_port = mock_listener.local_addr().unwrap().port();
        let srv_secret = secret_bytes.clone();

        let server_task = tokio::spawn(async move {
            let (mut sock, _) = mock_listener.accept().await.unwrap();
            let mut hdr = [0u8; 5];
            sock.read_exact(&mut hdr).await.unwrap();
            assert_eq!(hdr[0], 0x16);
            let ch_len = u16::from_be_bytes([hdr[3], hdr[4]]) as usize;
            let mut ch_body = vec![0u8; ch_len];
            sock.read_exact(&mut ch_body).await.unwrap();
            let mut cli_rnd = [0u8; 32];
            cli_rnd.copy_from_slice(&ch_body[6..38]);

            let mut flight = Vec::new();
            flight.extend_from_slice(&[0x16, 0x03, 0x03, 0x00, 0x29]);
            flight.extend_from_slice(&[0x02, 0x00, 0x00, 0x25, 0x03, 0x03]);
            flight.extend_from_slice(&[0u8; 32]);
            flight.extend_from_slice(&[0x13, 0x01, 0x00]);
            flight.extend_from_slice(&[0x14, 0x03, 0x03, 0x00, 0x01, 0x01]);
            flight.extend_from_slice(&[0x17, 0x03, 0x03, 0x00, 0x04, 0x01, 0x02, 0x03, 0x04]);

            let mut mac_in = Vec::with_capacity(32 + flight.len());
            mac_in.extend_from_slice(&cli_rnd);
            mac_in.extend_from_slice(&flight);
            let srv_rnd = hmac_sha256(&srv_secret, &mac_in);
            flight[11..43].copy_from_slice(&srv_rnd);
            sock.write_all(&flight).await.unwrap();

            // Read TLS AppData carrying 64-byte obfuscated2 header
            let mut app_hdr = [0u8; 5];
            sock.read_exact(&mut app_hdr).await.unwrap();
            assert_eq!(&app_hdr, &[0x17, 0x03, 0x03, 0x00, 0x40]);
            let mut obf_init = [0u8; 64];
            sock.read_exact(&mut obf_init).await.unwrap();

            let mut dec_seed = Vec::with_capacity(32 + srv_secret.len());
            dec_seed.extend_from_slice(&obf_init[8..40]);
            dec_seed.extend_from_slice(&srv_secret);
            let c2s_key = sha256_impl(&dec_seed);
            let mut c2s_iv = [0u8; 16];
            c2s_iv.copy_from_slice(&obf_init[40..56]);
            let mut c2s_ctr = Aes256Ctr::new(&c2s_key, &c2s_iv);
            let mut enc_tail = obf_init;
            c2s_ctr.apply_keystream(&mut enc_tail);
            // Verify padded intermediate tag 0xdddddddd in decrypted bytes 56..60
            assert_eq!(&enc_tail[56..60], &[0xdd, 0xdd, 0xdd, 0xdd]);

            // Derive server->client stream cipher
            let mut rev_init = [0u8; 48];
            rev_init.copy_from_slice(&obf_init[8..56]);
            rev_init.reverse();
            let mut s2c_seed = Vec::with_capacity(32 + srv_secret.len());
            s2c_seed.extend_from_slice(&rev_init[..32]);
            s2c_seed.extend_from_slice(&srv_secret);
            let s2c_key = sha256_impl(&s2c_seed);
            let mut s2c_iv = [0u8; 16];
            s2c_iv.copy_from_slice(&rev_init[32..48]);
            let mut s2c_ctr = Aes256Ctr::new(&s2c_key, &s2c_iv);

            // Read first payload AppData record (starts with 0xef, must NOT be stripped for ee!)
            let mut p_hdr = [0u8; 5];
            sock.read_exact(&mut p_hdr).await.unwrap();
            assert_eq!(&p_hdr[..3], &[0x17, 0x03, 0x03]);
            let p_len = u16::from_be_bytes([p_hdr[3], p_hdr[4]]) as usize;
            let mut payload = vec![0u8; p_len];
            sock.read_exact(&mut payload).await.unwrap();
            c2s_ctr.apply_keystream(&mut payload);
            assert_eq!(payload, b"\xefPING");

            // Reply inside TLS AppData record
            let mut reply = b"PONG".to_vec();
            s2c_ctr.apply_keystream(&mut reply);
            let framed_reply = encode_tls_app_data_records(&reply);
            sock.write_all(&framed_reply).await.unwrap();
        });

        let proxy_cfg = ProxyConfig {
            id: "test_ee".to_string(),
            name: "Test FakeTLS".to_string(),
            enabled: true,
            proxy_type: ProxyType::Mtproto,
            host: "127.0.0.1".to_string(),
            port: mock_port,
            secret: Some(secret_hex.to_string()),
            ..Default::default()
        };
        let relay = spawn_local_socks_relay(proxy_cfg).await.unwrap();

        let mut cli = TcpStream::connect(("127.0.0.1", relay.port)).await.unwrap();
        cli.write_all(&[0x05, 0x01, 0x00]).await.unwrap();
        let mut g_resp = [0u8; 2];
        cli.read_exact(&mut g_resp).await.unwrap();
        assert_eq!(g_resp, [0x05, 0x00]);

        // CONNECT to DC4 149.154.167.92:443
        cli.write_all(&[0x05, 0x01, 0x00, 0x01, 149, 154, 167, 92, 0x01, 0xbb])
            .await
            .unwrap();
        let mut c_resp = [0u8; 10];
        cli.read_exact(&mut c_resp).await.unwrap();
        assert_eq!(c_resp[1], 0x00);

        cli.write_all(b"\xefPING").await.unwrap();
        let mut pong = [0u8; 4];
        cli.read_exact(&mut pong).await.unwrap();
        assert_eq!(&pong, b"PONG");

        server_task.await.unwrap();
    }
}
