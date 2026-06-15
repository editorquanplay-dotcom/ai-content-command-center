$ErrorActionPreference = "Stop"

$projectPath = "E:\ai-content-command-center-final"
if (!(Test-Path $projectPath)) {
  $projectPath = "E:\ai-content-command-center-starter\ai-content-command-center"
}

$packageRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$srcRoot = Join-Path $packageRoot "src_files"

if (!(Test-Path $projectPath)) {
  throw "Project path not found. Update `$projectPath in this script."
}

if (!(Test-Path $srcRoot)) {
  throw "src_files not found. Extract the whole package first."
}

Write-Host "Installing AI Content App v4.1 account + date fix package..."
Write-Host "Project: $projectPath"
Write-Host ""

Get-ChildItem $srcRoot -Recurse -File | ForEach-Object {
  $relative = $_.FullName.Substring($srcRoot.Length).TrimStart("\", "/")
  $target = Join-Path $projectPath $relative
  $targetDir = Split-Path -Parent $target

  New-Item -ItemType Directory -Force $targetDir | Out-Null

  if (Test-Path $target) {
    $backup = "$target.backup-$(Get-Date -Format 'yyyyMMdd-HHmmss')"
    Copy-Item $target $backup -Force
    Write-Host "Backup: $relative"
  }

  Copy-Item $_.FullName $target -Force
  Write-Host "Copied: $relative"
}

Write-Host ""
Write-Host "DONE."
Write-Host ""
Write-Host "Next commands:"
Write-Host "1. node scripts/audit-ai-content-app-v41.js"
Write-Host "2. Replace Apps Script with google-apps-script/content_studio_sync_webapp_v4_safe.gs and deploy new version"
Write-Host "3. Ctrl + C"
Write-Host "4. Remove-Item -Recurse -Force .\.next -ErrorAction SilentlyContinue"
Write-Host "5. npm run dev"
