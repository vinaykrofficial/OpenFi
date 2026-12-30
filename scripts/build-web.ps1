$ErrorActionPreference = "Stop"

$Root = Split-Path -Parent $PSScriptRoot
$WebDir = Join-Path $Root "web"
$StageDir = Join-Path $Root "backend\lua-ucode\www\unifi-lookout"

Write-Host "[1/3] Building web SPA..." -ForegroundColor Cyan
Push-Location $WebDir
try {
    npm run build
} finally {
    Pop-Location
}

Write-Host "[2/3] Staging static assets into $StageDir ..." -ForegroundColor Cyan
if (Test-Path $StageDir) {
    Remove-Item -Recurse -Force $StageDir
}
New-Item -ItemType Directory -Force -Path $StageDir | Out-Null
Copy-Item -Recurse -Force (Join-Path $WebDir "dist\*") $StageDir

Write-Host "[3/3] Done! Ready for .ipk / .apk packaging." -ForegroundColor Green
