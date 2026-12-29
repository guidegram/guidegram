<#
.SYNOPSIS
    Automated Release Packaging and Cryptographic Attestation for Guidegram (Native Tauri v2).
.DESCRIPTION
    Builds the native Tauri v2 Windows binary and frontend, packages it into a clean portable archive,
    and computes SHA256 and SHA512 checksums for GitHub Releases.
#>

[CmdletBinding()]
param(
    [string]$Version = "3.0.0",
    [switch]$SkipBuild = $false
)

$ErrorActionPreference = "Stop"
Write-Host "====================================================" -ForegroundColor Cyan
Write-Host "  Guidegram Tauri v2 Release Packaging Pipeline     " -ForegroundColor Cyan
Write-Host "  Version: $Version                                " -ForegroundColor Cyan
Write-Host "====================================================" -ForegroundColor Cyan

$RootDir = Get-Location
$ReleaseDir = Join-Path $RootDir "release"
$StagingDir = Join-Path $ReleaseDir "tauri-win-x64"
$ArchiveName = "Guidegram-v$Version-Windows-x64-Portable.zip"
$ArchivePath = Join-Path $ReleaseDir $ArchiveName
$BinaryPath = Join-Path $RootDir "target\release\guidegram-tauri.exe"

if (-not $SkipBuild) {
    Write-Host "`n[1/4] Building WASM engine and Tauri v2 frontend..." -ForegroundColor Yellow
    node scripts/build-rust.mjs --wasm-only
    if ($LASTEXITCODE -ne 0) {
        Write-Error "WASM build failed."
    }
    pnpm run build:tauri-frontend
    if ($LASTEXITCODE -ne 0) {
        Write-Error "Tauri frontend build failed."
    }

    Write-Host "`n[2/4] Building native Tauri v2 desktop binary (guidegram-tauri)..." -ForegroundColor Yellow
    pnpm run build:tauri
    if ($LASTEXITCODE -ne 0) {
        Write-Error "Tauri native Rust build failed."
    }
} else {
    Write-Host "`n[SKIP] Skipping compilation step as requested." -ForegroundColor Gray
}

if (-not (Test-Path $BinaryPath)) {
    Write-Error "Compiled Tauri binary not found at: $BinaryPath"
}

New-Item -ItemType Directory -Force -Path $StagingDir | Out-Null
Copy-Item $BinaryPath (Join-Path $StagingDir "guidegram-tauri.exe") -Force

Write-Host "`n[3/4] Creating standalone ZIP archive: $ArchiveName..." -ForegroundColor Yellow
if (Test-Path $ArchivePath) {
    Remove-Item -Path $ArchivePath -Force
}

Compress-Archive -Path "$StagingDir\*" -DestinationPath $ArchivePath -CompressionLevel Optimal
$ArchiveSizeMB = [math]::Round(((Get-Item $ArchivePath).Length / 1MB), 2)
Write-Host "  -> Archive created: $ArchivePath ($ArchiveSizeMB MB)" -ForegroundColor Green

Write-Host "`n[4/4] Generating cryptographic checksums..." -ForegroundColor Yellow
$Sha256 = (Get-FileHash -Algorithm SHA256 -Path $ArchivePath).Hash.ToLower()
$Sha512 = (Get-FileHash -Algorithm SHA512 -Path $ArchivePath).Hash.ToLower()

$Sha256Line = "$Sha256  $ArchiveName"
$Sha512Line = "$Sha512  $ArchiveName"

Set-Content -Path (Join-Path $ReleaseDir "SHA256SUMS.txt") -Value $Sha256Line -Encoding utf8
Set-Content -Path (Join-Path $ReleaseDir "SHA512SUMS.txt") -Value $Sha512Line -Encoding utf8

Write-Host "  -> SHA256: $Sha256" -ForegroundColor Cyan
Write-Host "  -> Checksum files written to release/SHA256SUMS.txt and release/SHA512SUMS.txt" -ForegroundColor Green

Write-Host "`n====================================================" -ForegroundColor Green
Write-Host "  Packaging Complete! Release assets ready for GitHub" -ForegroundColor Green
Write-Host "====================================================" -ForegroundColor Green
