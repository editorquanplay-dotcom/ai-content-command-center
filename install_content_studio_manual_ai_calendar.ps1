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

Write-Host "Installing Content Studio manual + AI + drag calendar update..."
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
Write-Host "Next:"
Write-Host "1. node scripts/audit-content-studio-update.js"
Write-Host "2. Update .env with CONTENT_WEBAPP_URL and CONTENT_WEBAPP_SECRET"
Write-Host "3. Ctrl + C"
Write-Host "4. Remove-Item -Recurse -Force .\.next -ErrorAction SilentlyContinue"
Write-Host "5. npm run dev"
