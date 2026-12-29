use futures_util::StreamExt;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::net::{IpAddr, Ipv4Addr, Ipv6Addr};
use std::path::Path;
use std::sync::Mutex;
use std::time::{Duration, Instant};
use url::Url;

const MAX_PREVIEW_CACHE: usize = 500;
const PREVIEW_CACHE_TTL: Duration = Duration::from_secs(6 * 60 * 60); // 6 hours
const MAX_HTML_BYTES: usize = 300 * 1024;
const MAX_REDIRECTS: usize = 5;

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct WebPagePreview {
    pub url: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub site_name: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub title: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub description: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub photo_url: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub image: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub domain: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub favicon: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub has_instant_view: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub instant_view_article: Option<serde_json::Value>,
}

#[derive(Debug, Clone)]
struct CachedPreview {
    data: Option<WebPagePreview>,
    inserted_at: Instant,
}

static PREVIEW_CACHE: std::sync::LazyLock<Mutex<HashMap<String, CachedPreview>>> =
    std::sync::LazyLock::new(|| Mutex::new(HashMap::new()));

pub fn is_private_ip_or_host(hostname: &str) -> bool {
    let trimmed = hostname.trim();
    if trimmed.is_empty() {
        return true;
    }
    let lower = trimmed.to_ascii_lowercase();
    let unbracketed = lower.trim_start_matches('[').trim_end_matches(']');

    if lower == "localhost"
        || lower.ends_with(".localhost")
        || lower.ends_with(".local")
        || lower.ends_with(".internal")
        || lower.ends_with(".lan")
    {
        return true;
    }

    if let Ok(ip) = unbracketed.parse::<IpAddr>() {
        return is_private_ip(ip);
    }

    // Also catch non-standard IPv4 prefix forms just in case
    if unbracketed.starts_with("127.")
        || unbracketed.starts_with("10.")
        || unbracketed.starts_with("192.168.")
        || unbracketed.starts_with("169.254.")
        || unbracketed.starts_with("::ffff:127.")
        || unbracketed.starts_with("fe80:")
        || unbracketed.starts_with("fc00:")
        || unbracketed.starts_with("fd")
    {
        return true;
    }

    false
}

pub fn is_private_ip(ip: IpAddr) -> bool {
    match ip {
        IpAddr::V4(v4) => is_private_ipv4(v4),
        IpAddr::V6(v6) => is_private_ipv6(v6),
    }
}

fn is_private_ipv4(v4: Ipv4Addr) -> bool {
    let oct = v4.octets();
    v4.is_loopback()
        || v4.is_private()
        || v4.is_link_local()
        || v4.is_unspecified()
        || v4.is_broadcast()
        || v4.is_multicast()
        // RFC 6598 CGNAT 100.64.0.0/10
        || (oct[0] == 100 && (64..=127).contains(&oct[1]))
}

fn is_private_ipv6(v6: Ipv6Addr) -> bool {
    if let Some(mapped) = v6.to_ipv4_mapped() {
        return is_private_ipv4(mapped);
    }
    let seg0 = v6.segments()[0];
    v6.is_loopback()
        || v6.is_unspecified()
        || v6.is_multicast()
        // Link-local fe80::/10
        || (seg0 & 0xffc0) == 0xfe80
        // Unique Local Addresses fc00::/7
        || (seg0 & 0xfe00) == 0xfc00
}

async fn validate_url_ssrf(url: &Url) -> Result<(), String> {
    match url.scheme() {
        "http" | "https" => {}
        other => return Err(format!("Disallowed URL scheme: {other}")),
    }
    let host = url
        .host_str()
        .ok_or_else(|| "URL missing host".to_string())?;
    if is_private_ip_or_host(host) {
        return Err(format!("SSRF blocked private host: {host}"));
    }

    let port = url.port_or_known_default().unwrap_or(443);
    if let Ok(addrs) = tokio::net::lookup_host((host, port)).await {
        for addr in addrs {
            if is_private_ip(addr.ip()) {
                return Err(format!("SSRF blocked resolved private IP: {}", addr.ip()));
            }
        }
    }
    Ok(())
}

pub async fn scrape_link_preview(target_url: &str) -> Option<WebPagePreview> {
    let parsed = Url::parse(target_url).ok()?;
    if parsed.scheme() != "http" && parsed.scheme() != "https" {
        return None;
    }
    let initial_host = parsed.host_str()?;
    if is_private_ip_or_host(initial_host) {
        return None;
    }

    if let Ok(guard) = PREVIEW_CACHE.lock() {
        if let Some(entry) = guard.get(target_url) {
            if entry.inserted_at.elapsed() < PREVIEW_CACHE_TTL {
                return entry.data.clone();
            }
        }
    }

    let result = fetch_and_parse_preview(target_url, parsed).await;
    set_bounded_cache(target_url, result.clone());
    result
}

async fn fetch_and_parse_preview(target_url: &str, initial_url: Url) -> Option<WebPagePreview> {
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(6))
        .redirect(reqwest::redirect::Policy::none())
        .build()
        .ok()?;

    let mut current_url = initial_url;
    let mut final_resp = None;

    for _ in 0..=MAX_REDIRECTS {
        if validate_url_ssrf(&current_url).await.is_err() {
            return None;
        }

        let resp = client
            .get(current_url.clone())
            .header(
                reqwest::header::USER_AGENT,
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Guidegram/1.0",
            )
            .header(
                reqwest::header::ACCEPT,
                "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8",
            )
            .header(reqwest::header::ACCEPT_LANGUAGE, "en-US,en;q=0.9")
            .send()
            .await
            .ok()?;

        if resp.status().is_redirection() {
            let loc = resp.headers().get(reqwest::header::LOCATION)?.to_str().ok()?;
            let next_url = current_url.join(loc).ok()?;
            if validate_url_ssrf(&next_url).await.is_err() {
                return None;
            }
            current_url = next_url;
            continue;
        }

        final_resp = Some(resp);
        break;
    }

    let resp = final_resp?;
    if !resp.status().is_success() {
        return None;
    }

    let final_url = resp.url().clone();
    let final_host = final_url.host_str()?;
    if is_private_ip_or_host(final_host) {
        return None;
    }

    let clean_domain = final_host.trim_start_matches("www.").to_string();
    let content_type = resp
        .headers()
        .get(reqwest::header::CONTENT_TYPE)
        .and_then(|v| v.to_str().ok())
        .unwrap_or("")
        .to_ascii_lowercase();

    if content_type.starts_with("image/") {
        let title = Path::new(final_url.path())
            .file_name()
            .and_then(|s| s.to_str())
            .filter(|s| !s.is_empty())
            .unwrap_or(&clean_domain)
            .to_string();
        return Some(WebPagePreview {
            url: target_url.to_string(),
            site_name: Some(clean_domain.clone()),
            domain: Some(clean_domain),
            title: Some(title),
            image: Some(target_url.to_string()),
            photo_url: Some(target_url.to_string()),
            description: None,
            favicon: None,
            has_instant_view: None,
            instant_view_article: None,
        });
    }

    if !content_type.contains("text/html") && !content_type.contains("application/xhtml") {
        return None;
    }

    let mut html_bytes = Vec::new();
    let mut stream = resp.bytes_stream();
    while let Some(chunk_res) = stream.next().await {
        let Ok(chunk) = chunk_res else { break; };
        let remaining = MAX_HTML_BYTES.saturating_sub(html_bytes.len());
        if remaining == 0 {
            break;
        }
        let take = chunk.len().min(remaining);
        html_bytes.extend_from_slice(&chunk[..take]);
        if let Ok(partial) = std::str::from_utf8(&html_bytes) {
            if partial.contains("</head>") || partial.contains("</HEAD>") {
                break;
            }
        }
    }

    let html_chunk = String::from_utf8_lossy(&html_bytes).into_owned();
    parse_html_preview(target_url, &final_url, &clean_domain, &html_chunk)
}

pub fn parse_html_preview(
    target_url: &str,
    base_url: &Url,
    clean_domain: &str,
    html: &str,
) -> Option<WebPagePreview> {
    let og_title = extract_meta_tag(html, "og:title")
        .or_else(|| extract_meta_tag(html, "twitter:title"))
        .or_else(|| extract_title_tag(html));

    let og_desc = extract_meta_tag(html, "og:description")
        .or_else(|| extract_meta_tag(html, "twitter:description"))
        .or_else(|| extract_meta_tag(html, "description"));

    let og_image = extract_meta_tag(html, "og:image")
        .or_else(|| extract_meta_tag(html, "twitter:image"))
        .or_else(|| extract_meta_tag(html, "image"))
        .and_then(|raw| base_url.join(&raw).ok())
        .map(|u| u.to_string());

    let og_site_name =
        extract_meta_tag(html, "og:site_name").unwrap_or_else(|| clean_domain.to_string());

    let favicon = extract_favicon_href(html)
        .and_then(|raw| base_url.join(&raw).ok())
        .map(|u| u.to_string())
        .or_else(|| Some(format!("{}://{}/favicon.ico", base_url.scheme(), base_url.host_str()?)));

    if og_title.is_none() && og_desc.is_none() && og_image.is_none() {
        return None;
    }

    Some(WebPagePreview {
        url: target_url.to_string(),
        title: og_title,
        description: og_desc,
        image: og_image.clone(),
        photo_url: og_image,
        site_name: Some(og_site_name),
        domain: Some(clean_domain.to_string()),
        favicon,
        has_instant_view: None,
        instant_view_article: None,
    })
}

fn extract_meta_tag(html: &str, key: &str) -> Option<String> {
    let lower_html = html.to_ascii_lowercase();
    let lower_key = key.to_ascii_lowercase();
    let mut pos = 0usize;

    while let Some(rel) = lower_html[pos..].find("<meta") {
        let start = pos + rel;
        let Some(rel_end) = lower_html[start..].find('>') else {
            break;
        };
        let end = start + rel_end + 1;
        let tag_orig = &html[start..end];
        let tag_low = &lower_html[start..end];

        let matches_prop = tag_low.contains(&format!("property=\"{lower_key}\""))
            || tag_low.contains(&format!("property='{lower_key}'"))
            || tag_low.contains(&format!("name=\"{lower_key}\""))
            || tag_low.contains(&format!("name='{lower_key}'"));

        if matches_prop {
            if let Some(content) = extract_attr_value(tag_orig, tag_low, "content") {
                let decoded = decode_html(content.trim());
                if !decoded.is_empty() {
                    return Some(decoded);
                }
            }
        }
        pos = end;
    }
    None
}

fn extract_title_tag(html: &str) -> Option<String> {
    let lower = html.to_ascii_lowercase();
    let start = lower.find("<title")?;
    let open_end = lower[start..].find('>')? + start + 1;
    let close_start = lower[open_end..].find("</title>")? + open_end;
    let raw = html[open_end..close_start].trim();
    let decoded = decode_html(raw);
    if decoded.is_empty() {
        None
    } else {
        Some(decoded)
    }
}

fn extract_favicon_href(html: &str) -> Option<String> {
    let lower = html.to_ascii_lowercase();
    let mut pos = 0usize;
    while let Some(rel) = lower[pos..].find("<link") {
        let start = pos + rel;
        let Some(rel_end) = lower[start..].find('>') else {
            break;
        };
        let end = start + rel_end + 1;
        let tag_orig = &html[start..end];
        let tag_low = &lower[start..end];
        if tag_low.contains("rel=\"icon\"")
            || tag_low.contains("rel='icon'")
            || tag_low.contains("rel=\"shortcut icon\"")
            || tag_low.contains("rel='shortcut icon'")
        {
            if let Some(href) = extract_attr_value(tag_orig, tag_low, "href") {
                let trimmed = href.trim();
                if !trimmed.is_empty() {
                    return Some(trimmed.to_string());
                }
            }
        }
        pos = end;
    }
    None
}

fn extract_attr_value<'a>(orig: &'a str, lower: &str, attr: &str) -> Option<&'a str> {
    for quote in ['"', '\''] {
        let needle = format!("{attr}={quote}");
        if let Some(idx) = lower.find(&needle) {
            let val_start = idx + needle.len();
            if let Some(rel_close) = orig[val_start..].find(quote) {
                return Some(&orig[val_start..val_start + rel_close]);
            }
        }
    }
    None
}

fn decode_html(input: &str) -> String {
    input
        .replace("&amp;", "&")
        .replace("&lt;", "<")
        .replace("&gt;", ">")
        .replace("&quot;", "\"")
        .replace("&#39;", "'")
        .replace("&#x27;", "'")
        .replace("&#x2F;", "/")
        .replace("&ndash;", "–")
        .replace("&mdash;", "—")
        .replace("&hellip;", "…")
}

fn set_bounded_cache(url: &str, data: Option<WebPagePreview>) {
    if let Ok(mut guard) = PREVIEW_CACHE.lock() {
        if guard.len() >= MAX_PREVIEW_CACHE {
            guard.retain(|_, v| v.inserted_at.elapsed() < PREVIEW_CACHE_TTL);
            if guard.len() >= MAX_PREVIEW_CACHE {
                guard.clear();
            }
        }
        guard.insert(
            url.to_string(),
            CachedPreview {
                data,
                inserted_at: Instant::now(),
            },
        );
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn test_link_preview_ssrf_blocking_and_og_parser() {
        assert!(is_private_ip_or_host("localhost"));
        assert!(is_private_ip_or_host("sub.localhost"));
        assert!(is_private_ip_or_host("127.0.0.1"));
        assert!(is_private_ip_or_host("127.55.12.1"));
        assert!(is_private_ip_or_host("10.0.0.1"));
        assert!(is_private_ip_or_host("192.168.1.1"));
        assert!(is_private_ip_or_host("172.16.0.1"));
        assert!(is_private_ip_or_host("172.31.255.254"));
        assert!(is_private_ip_or_host("169.254.169.254"));
        assert!(is_private_ip_or_host("::1"));
        assert!(is_private_ip_or_host("[fe80::1]"));
        assert!(is_private_ip_or_host("fc00::1"));
        assert!(is_private_ip_or_host("printer.local"));
        assert!(!is_private_ip_or_host("telegram.org"));
        assert!(!is_private_ip_or_host("172.32.0.1"));

        // SSRF blocked synchronously without making any network call
        assert!(scrape_link_preview("http://127.0.0.1:8080/admin").await.is_none());
        assert!(scrape_link_preview("http://169.254.169.254/latest/meta-data/").await.is_none());
        assert!(scrape_link_preview("file:///etc/passwd").await.is_none());

        let html = r#"<html><head>
            <meta property="og:title" content="Guidegram &amp; Rust" />
            <meta property="og:description" content="Native Tauri v2" />
            <meta property="og:image" content="/og.png" />
            <link rel="icon" href="/fav.png" />
        </head><body></body></html>"#;
        let base = Url::parse("https://guidegram.app/docs").unwrap();
        let preview = parse_html_preview("https://guidegram.app/docs", &base, "guidegram.app", html).unwrap();
        assert_eq!(preview.title.as_deref(), Some("Guidegram & Rust"));
        assert_eq!(preview.description.as_deref(), Some("Native Tauri v2"));
        assert_eq!(preview.image.as_deref(), Some("https://guidegram.app/og.png"));
        assert_eq!(preview.favicon.as_deref(), Some("https://guidegram.app/fav.png"));
    }
}
