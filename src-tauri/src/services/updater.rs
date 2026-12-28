use crate::models::{ProxyConfig, UpdateInfo, UpdateProgress};
use crate::net::proxy::ProxyManager;
use futures_util::StreamExt;
use serde::Deserialize;
use std::fs;
use std::path::Path;
use std::time::Duration;
use tokio::io::AsyncWriteExt;

const DEFAULT_REPO_OWNER: &str = "guidegram";
const DEFAULT_REPO_NAME: &str = "guidegram";

#[derive(Debug, Clone, Deserialize)]
pub struct GitHubAsset {
    pub name: String,
    pub browser_download_url: String,
}

#[derive(Debug, Clone, Deserialize)]
pub struct GitHubRelease {
    pub tag_name: String,
    #[serde(default)]
    pub draft: bool,
    #[serde(default)]
    pub prerelease: bool,
    pub body: Option<String>,
    pub published_at: Option<String>,
    #[serde(default)]
    pub assets: Vec<GitHubAsset>,
}

pub struct UpdateManager {
    current_version: String,
    repo_owner: String,
    repo_name: String,
}

impl Default for UpdateManager {
    fn default() -> Self {
        Self::new(env!("CARGO_PKG_VERSION"))
    }
}

impl UpdateManager {
    pub fn new(current_version: &str) -> Self {
        Self {
            current_version: current_version.trim().to_string(),
            repo_owner: DEFAULT_REPO_OWNER.to_string(),
            repo_name: DEFAULT_REPO_NAME.to_string(),
        }
    }

    pub fn current_version(&self) -> &str {
        &self.current_version
    }

    pub fn compare_semver(a: &str, b: &str) -> i32 {
        let parse_parts = |s: &str| -> [u64; 3] {
            let base = s.trim().trim_start_matches('v').split('-').next().unwrap_or("");
            let mut parts = [0u64; 3];
            for (idx, seg) in base.split('.').take(3).enumerate() {
                parts[idx] = seg.parse::<u64>().unwrap_or(0);
            }
            parts
        };
        let pa = parse_parts(a);
        let pb = parse_parts(b);
        for i in 0..3 {
            if pa[i] > pb[i] {
                return 1;
            }
            if pa[i] < pb[i] {
                return -1;
            }
        }
        0
    }

    pub fn is_valid_stable_release(release: &GitHubRelease) -> bool {
        !release.draft
            && !release.prerelease
            && !release.tag_name.trim().is_empty()
            && !release.tag_name.contains('-')
    }

    pub fn select_best_stable_release(releases: &[GitHubRelease]) -> Option<&GitHubRelease> {
        let mut stable: Vec<&GitHubRelease> = releases
            .iter()
            .filter(|r| Self::is_valid_stable_release(r))
            .collect();
        stable.sort_by(|a, b| {
            let ver_a = a.tag_name.trim().trim_start_matches('v');
            let ver_b = b.tag_name.trim().trim_start_matches('v');
            Self::compare_semver(ver_b, ver_a)
                .cmp(&0)
        });
        stable.into_iter().next()
    }

    pub fn find_windows_asset_url(assets: &[GitHubAsset]) -> Option<String> {
        if let Some(zip) = assets
            .iter()
            .find(|a| a.name.to_ascii_lowercase().ends_with(".zip"))
        {
            return Some(zip.browser_download_url.clone());
        }
        if let Some(exe) = assets
            .iter()
            .find(|a| a.name.to_ascii_lowercase().ends_with(".exe"))
        {
            return Some(exe.browser_download_url.clone());
        }
        assets
            .iter()
            .find(|a| a.name.to_ascii_lowercase().ends_with(".msi"))
            .map(|a| a.browser_download_url.clone())
    }

    pub fn evaluate_release(&self, release: &GitHubRelease) -> Option<UpdateInfo> {
        if !Self::is_valid_stable_release(release) {
            return None;
        }

        let tag_name = release.tag_name.trim();
        let latest_ver = tag_name.trim_start_matches('v').trim();
        let mut is_newer = Self::compare_semver(latest_ver, &self.current_version) > 0;

        if !is_newer && self.current_version.contains('-') {
            let cur_base = self
                .current_version
                .split('-')
                .next()
                .unwrap_or(&self.current_version)
                .trim();
            if Self::compare_semver(latest_ver, cur_base) >= 0 {
                is_newer = true;
            }
        }

        let download_url = Self::find_windows_asset_url(&release.assets);
        let has_update = is_newer && download_url.is_some();

        let body_str = release
            .body
            .as_deref()
            .filter(|b| !b.trim().is_empty())
            .unwrap_or("No release notes provided.");
        let notes_lower = body_str.to_ascii_lowercase();
        let tag_lower = tag_name.to_ascii_lowercase();

        let has_security_keyword = notes_lower.contains("security")
            || notes_lower.contains("critical")
            || notes_lower.contains("mandatory")
            || notes_lower.contains("vulnerability")
            || notes_lower.contains("breaking")
            || tag_lower.contains("sec")
            || tag_lower.contains("crit");

        let parse_ver = |s: &str| -> [u64; 3] {
            let base = s.trim().trim_start_matches('v').split('-').next().unwrap_or("");
            let mut arr = [0u64; 3];
            for (idx, p) in base.split('.').take(3).enumerate() {
                arr[idx] = p.parse::<u64>().unwrap_or(0);
            }
            arr
        };
        let cur_parts = parse_ver(&self.current_version);
        let lat_parts = parse_ver(latest_ver);
        let is_major_bump = lat_parts[0] > cur_parts[0];
        let is_minor_bump = lat_parts[0] == cur_parts[0] && lat_parts[1] > cur_parts[1];

        let is_mandatory = has_update && (is_major_bump || is_minor_bump || has_security_keyword);
        let is_security_update = has_update && has_security_keyword;
        let severity = if is_mandatory { "critical" } else { "normal" };

        Some(UpdateInfo {
            current_version: self.current_version.clone(),
            latest_version: latest_ver.to_string(),
            release_notes: Some(body_str.to_string()),
            download_url,
            published_at: release.published_at.clone(),
            has_update,
            is_mandatory: Some(is_mandatory),
            is_security_update: Some(is_security_update),
            severity: Some(severity.to_string()),
        })
    }

    pub async fn check_for_updates(
        &self,
        proxy: Option<&ProxyConfig>,
        proxy_manager: Option<&ProxyManager>,
    ) -> Option<UpdateInfo> {
        let client = Self::build_http_client(proxy, proxy_manager, 12).await.ok()?;
        let release = self.fetch_latest_release(&client).await?;
        self.evaluate_release(&release)
    }

    async fn build_http_client(
        proxy: Option<&ProxyConfig>,
        proxy_manager: Option<&ProxyManager>,
        timeout_secs: u64,
    ) -> Result<reqwest::Client, String> {
        let mut builder = reqwest::Client::builder()
            .timeout(Duration::from_secs(timeout_secs))
            .user_agent("Guidegram-Desktop-App");

        if let Some(p) = proxy.filter(|p| p.enabled) {
            if let Some(pm) = proxy_manager {
                if let Ok(socks_url) = pm.ensure_grammers_proxy_url(p).await {
                    if let Ok(req_proxy) = reqwest::Proxy::all(&socks_url) {
                        builder = builder.proxy(req_proxy);
                    }
                }
            } else if let Ok(socks_url) = ProxyManager::build_socks5_url(p) {
                if let Ok(req_proxy) = reqwest::Proxy::all(&socks_url) {
                    builder = builder.proxy(req_proxy);
                }
            }
        }

        builder
            .build()
            .map_err(|e| format!("Failed building updater HTTP client: {e}"))
    }

    async fn fetch_latest_release(&self, client: &reqwest::Client) -> Option<GitHubRelease> {
        let list_url = format!(
            "https://api.github.com/repos/{}/{}/releases?per_page=30",
            self.repo_owner, self.repo_name
        );
        if let Ok(resp) = client
            .get(&list_url)
            .header(reqwest::header::ACCEPT, "application/vnd.github.v3+json")
            .send()
            .await
        {
            if resp.status().is_success() {
                if let Ok(releases) = resp.json::<Vec<GitHubRelease>>().await {
                    if let Some(best) = Self::select_best_stable_release(&releases) {
                        return Some(best.clone());
                    }
                }
            }
        }

        let latest_url = format!(
            "https://api.github.com/repos/{}/{}/releases/latest",
            self.repo_owner, self.repo_name
        );
        let resp = client
            .get(&latest_url)
            .header(reqwest::header::ACCEPT, "application/vnd.github.v3+json")
            .send()
            .await
            .ok()?;
        if !resp.status().is_success() {
            return None;
        }
        let release = resp.json::<GitHubRelease>().await.ok()?;
        if Self::is_valid_stable_release(&release) {
            Some(release)
        } else {
            None
        }
    }

    pub async fn perform_portable_update<F>(
        &self,
        download_url: &str,
        app_install_dir: &Path,
        data_dir: &Path,
        exe_path: &Path,
        target_version: Option<&str>,
        proxy: Option<&ProxyConfig>,
        proxy_manager: Option<&ProxyManager>,
        mut on_progress: F,
    ) -> Result<(), String>
    where
        F: FnMut(UpdateProgress),
    {
        let validated_url = Self::validate_download_url(download_url)?;

        let temp_dir = data_dir.join("temp");
        if !temp_dir.exists() {
            fs::create_dir_all(&temp_dir)
                .map_err(|e| format!("Failed creating update temp dir: {e}"))?;
        }

        let lower_url = validated_url.to_ascii_lowercase();
        let asset_name = if lower_url.ends_with(".exe") {
            "update_installer.exe"
        } else if lower_url.ends_with(".msi") {
            "update_installer.msi"
        } else {
            "update.zip"
        };
        let package_path = temp_dir.join(asset_name);

        let client = Self::build_http_client(proxy, proxy_manager, 180).await?;
        let resp = client
            .get(&validated_url)
            .send()
            .await
            .map_err(|e| format!("Failed downloading update: {e}"))?;

        if !resp.status().is_success() {
            return Err(format!("Update download failed with HTTP {}", resp.status()));
        }

        let total_bytes = resp.content_length().unwrap_or(0);
        let mut transferred_bytes = 0u64;
        let mut file = tokio::fs::File::create(&package_path)
            .await
            .map_err(|e| format!("Failed creating update package file: {e}"))?;

        let mut stream = resp.bytes_stream();
        while let Some(chunk_res) = stream.next().await {
            let chunk = chunk_res.map_err(|e| format!("Update stream error: {e}"))?;
            file.write_all(&chunk)
                .await
                .map_err(|e| format!("Failed writing update chunk: {e}"))?;
            transferred_bytes += chunk.len() as u64;
            let percent = if total_bytes > 0 {
                ((transferred_bytes as f64 / total_bytes as f64) * 100.0).min(99.0)
            } else {
                0.0
            };
            on_progress(UpdateProgress {
                percent,
                transferred_bytes,
                total_bytes,
                stage: "downloading".to_string(),
            });
        }
        file.flush()
            .await
            .map_err(|e| format!("Failed flushing update package: {e}"))?;

        on_progress(UpdateProgress {
            percent: 100.0,
            transferred_bytes,
            total_bytes: if total_bytes > 0 {
                total_bytes
            } else {
                transferred_bytes
            },
            stage: "extracting".to_string(),
        });

        let script_path = temp_dir.join("apply_update.ps1");
        let resolved_ver = target_version.unwrap_or("latest");
        let esc = |p: &Path| p.to_string_lossy().replace('\'', "''");

        let ps_script = if asset_name == "update.zip" {
            format!(
                r#"$tempDir = '{temp}'
$zipFile = '{pkg}'
$targetDir = '{target}'
$exe = '{exe}'
$stagedDir = Join-Path $tempDir 'staged_update'
$markerFile = Join-Path $tempDir 'update_completed.json'

& taskkill.exe /F /IM Guidegram.exe /T 2>&1 | Out-Null
Start-Sleep -Milliseconds 300

if (Test-Path $stagedDir) {{ Remove-Item -Recurse -Force $stagedDir -ErrorAction SilentlyContinue }}
New-Item -ItemType Directory -Path $stagedDir -Force | Out-Null
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [System.IO.Compression.ZipFile]::OpenRead($zipFile)
foreach ($entry in $zip.Entries) {{
    if ($entry.FullName -like "data/*" -or $entry.FullName -like "data\*") {{ continue }}
    $destPath = Join-Path $stagedDir $entry.FullName
    $destParent = [System.IO.Path]::GetDirectoryName($destPath)
    if (-not (Test-Path $destParent)) {{ New-Item -ItemType Directory -Path $destParent -Force | Out-Null }}
    if (-not [string]::IsNullOrEmpty($entry.Name)) {{
        [System.IO.Compression.ZipFileExtensions]::ExtractToFile($entry, $destPath, $true)
    }}
}}
$zip.Dispose()

$sourceDir = $stagedDir
$nestedExe = Get-ChildItem -Path $stagedDir -Filter "Guidegram.exe" -Recurse -Depth 2 -ErrorAction SilentlyContinue | Select-Object -First 1
if ($nestedExe -and $nestedExe.DirectoryName -ne $stagedDir) {{ $sourceDir = $nestedExe.DirectoryName }}
if (Test-Path (Join-Path $sourceDir "data")) {{ Remove-Item -Recurse -Force (Join-Path $sourceDir "data") -ErrorAction SilentlyContinue }}

& robocopy $sourceDir $targetDir /E /XD "data" /R:2 /W:1 /NP /NFL /NDL /NJH /NJS 2>&1 | Out-Null
$markerJson = '{{"status":"success","version":"{ver}","timestamp":' + [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds() + '}}'
[System.IO.File]::WriteAllText($markerFile, $markerJson, (New-Object System.Text.UTF8Encoding($false)))
Remove-Item -Recurse -Force $stagedDir -ErrorAction SilentlyContinue
Remove-Item -Force $zipFile -ErrorAction SilentlyContinue
Start-Process -FilePath $exe -WorkingDirectory $targetDir
"#,
                temp = esc(&temp_dir),
                pkg = esc(&package_path),
                target = esc(app_install_dir),
                exe = esc(exe_path),
                ver = resolved_ver.replace('\'', ""),
            )
        } else {
            format!(
                r#"$pkg = '{pkg}'
$exe = '{exe}'
& taskkill.exe /F /IM Guidegram.exe /T 2>&1 | Out-Null
Start-Sleep -Milliseconds 300
Start-Process -FilePath $pkg -Wait
Start-Process -FilePath $exe
"#,
                pkg = esc(&package_path),
                exe = esc(exe_path),
            )
        };

        fs::write(&script_path, ps_script.as_bytes())
            .map_err(|e| format!("Failed writing update script: {e}"))?;

        on_progress(UpdateProgress {
            percent: 100.0,
            transferred_bytes,
            total_bytes: if total_bytes > 0 {
                total_bytes
            } else {
                transferred_bytes
            },
            stage: "restarting".to_string(),
        });

        spawn_breakaway_powershell(&script_path)?;
        Ok(())
    }

    fn validate_download_url(download_url: &str) -> Result<String, String> {
        let trimmed = download_url.trim();
        let is_https = trimmed.starts_with("https://");
        #[cfg(test)]
        let is_test_local = trimmed.starts_with("http://127.0.0.1")
            || trimmed.starts_with("http://localhost");
        #[cfg(not(test))]
        let is_test_local = false;

        if !is_https && !is_test_local {
            return Err("Update download URL must use HTTPS".to_string());
        }
        Ok(trimmed.to_string())
    }
}

fn spawn_breakaway_powershell(script_path: &Path) -> Result<(), String> {
    let mut cmd = std::process::Command::new("powershell.exe");
    cmd.args([
        "-ExecutionPolicy",
        "Bypass",
        "-WindowStyle",
        "Hidden",
        "-File",
    ])
    .arg(script_path)
    .stdin(std::process::Stdio::null())
    .stdout(std::process::Stdio::null())
    .stderr(std::process::Stdio::null());

    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        const DETACHED_PROCESS: u32 = 0x0000_0008;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        const CREATE_BREAKAWAY_FROM_JOB: u32 = 0x0100_0000;
        cmd.creation_flags(DETACHED_PROCESS | CREATE_NO_WINDOW | CREATE_BREAKAWAY_FROM_JOB);
    }

    cmd.spawn()
        .map(|_| ())
        .or_else(|_| {
            // Fallback without CREATE_BREAKAWAY_FROM_JOB if job policy denies breakaway
            let mut fallback = std::process::Command::new("cmd.exe");
            fallback
                .args(["/c", "start", "", "/min", "powershell.exe", "-ExecutionPolicy", "Bypass", "-WindowStyle", "Hidden", "-File"])
                .arg(script_path)
                .stdin(std::process::Stdio::null())
                .stdout(std::process::Stdio::null())
                .stderr(std::process::Stdio::null());
            fallback.spawn().map(|_| ())
        })
        .map_err(|e| format!("Failed spawning breakaway updater: {e}"))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn mk_release(tag: &str, draft: bool, prerelease: bool, body: Option<&str>, asset: Option<&str>) -> GitHubRelease {
        GitHubRelease {
            tag_name: tag.to_string(),
            draft,
            prerelease,
            body: body.map(str::to_string),
            published_at: Some("2026-12-20T00:00:00Z".to_string()),
            assets: asset
                .map(|name| {
                    vec![GitHubAsset {
                        name: name.to_string(),
                        browser_download_url: format!("https://github.com/guidegram/guidegram/releases/download/{tag}/{name}"),
                    }]
                })
                .unwrap_or_default(),
        }
    }

    #[test]
    fn test_updater_semver_prerelease_and_security_mandatory() {
        let releases = vec![
            mk_release("v3.1.0-rc.1", false, true, None, Some("Guidegram.zip")),
            mk_release("v3.2.0-beta.1", true, false, None, Some("Guidegram.zip")),
            mk_release("v3.0.1", false, false, Some("Patch release"), Some("Guidegram.zip")),
            mk_release("v3.0.2", false, false, Some("Critical security fix"), Some("Guidegram.zip")),
        ];

        let best = UpdateManager::select_best_stable_release(&releases).unwrap();
        assert_eq!(best.tag_name, "v3.0.2");

        // Running 3.0.0-rc.4 upgrades to stable 3.0.0 or 3.0.2
        let mgr_rc = UpdateManager::new("3.0.0-rc.4");
        let info_sec = mgr_rc.evaluate_release(best).unwrap();
        assert!(info_sec.has_update);
        assert_eq!(info_sec.is_security_update, Some(true));
        assert_eq!(info_sec.is_mandatory, Some(true));
        assert_eq!(info_sec.severity.as_deref(), Some("critical"));

        // Running 3.0.2 has no update for 3.0.2
        let mgr_cur = UpdateManager::new("3.0.2");
        assert!(!mgr_cur.evaluate_release(best).unwrap().has_update);

        // Patch without security keyword is non-mandatory
        let mgr_old = UpdateManager::new("3.0.0");
        let info_patch = mgr_old.evaluate_release(&releases[2]).unwrap();
        assert!(info_patch.has_update);
        assert_eq!(info_patch.is_mandatory, Some(false));
        assert_eq!(info_patch.severity.as_deref(), Some("normal"));

        // Minor bump is mandatory
        let minor_rel = mk_release("v3.1.0", false, false, Some("Feature release"), Some("Guidegram.zip"));
        let info_minor = mgr_old.evaluate_release(&minor_rel).unwrap();
        assert!(info_minor.has_update);
        assert_eq!(info_minor.is_mandatory, Some(true));

        // Release without binary assets does not report has_update
        let no_asset = mk_release("v4.0.0", false, false, Some("Building"), None);
        assert!(!mgr_old.evaluate_release(&no_asset).unwrap().has_update);

        // Prerelease payload rejected directly
        assert!(mgr_old.evaluate_release(&releases[0]).is_none());

        // HTTPS enforcement on download URL
        assert!(UpdateManager::validate_download_url("https://github.com/guidegram/guidegram/releases/download/v3.0.2/Guidegram.zip").is_ok());
        assert!(UpdateManager::validate_download_url("http://127.0.0.1:8080/update.zip").is_ok());
        assert!(UpdateManager::validate_download_url("http://evil.example.com/update.zip").is_err());
        assert!(UpdateManager::validate_download_url("file:///C:/temp/update.zip").is_err());
    }

    #[tokio::test]
    async fn test_perform_portable_update_rejects_non_https() {
        let mgr = UpdateManager::new("3.0.0");
        let tmp = std::env::temp_dir().join(format!("guidegram_upd_test_{}", std::process::id()));
        let res = mgr
            .perform_portable_update(
                "http://insecure.example.com/Guidegram.zip",
                &tmp,
                &tmp,
                &tmp.join("Guidegram.exe"),
                Some("3.0.2"),
                None,
                None,
                |_| {},
            )
            .await;
        assert!(res.is_err());
        assert!(res.unwrap_err().contains("HTTPS"));
    }
}
