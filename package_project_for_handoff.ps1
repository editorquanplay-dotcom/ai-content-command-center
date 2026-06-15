$ErrorActionPreference = "Stop"

$projectPath = "E:\ai-content-command-center-starter\ai-content-command-center"

if (!(Test-Path $projectPath)) {
  throw "Project path not found: $projectPath"
}

$stamp = Get-Date -Format "yyyyMMdd-HHmmss"
$parent = Split-Path $projectPath -Parent
$stage = Join-Path $env:TEMP "ai-content-command-center-package-$stamp"
$outZip = Join-Path $parent "ai-content-command-center-package-$stamp.zip"

if (Test-Path $stage) {
  Remove-Item $stage -Recurse -Force
}

New-Item -ItemType Directory -Force $stage | Out-Null

Write-Host "Copying project without node_modules, .next, .git..."

robocopy $projectPath $stage /E `
  /XD node_modules .next .git .turbo .vercel `
  /XF .env *.log | Out-Null

$envExample = @'
N8N_BASE_URL="https://hoctoanchuong1.io.vn"
N8N_CHANNEL_UPSERT_WEBHOOK_URL="https://hoctoanchuong1.io.vn/webhook/app-channel-upsert"
N8N_WEBHOOK_SECRET="dev-n8n-secret-123456"

CONTENT_SHEET_ID="12X7PWEpE6ktR7K51xxd3a8AV6qv26sVAgEebJmKx4sw"
CHANNEL_SETTINGS_SHEET_GID="457301490"
CONTENT_CALENDAR_SHEET_NAME="Calendar page"
CHANNEL_SETTINGS_SHEET_NAME="Quản lý Page"

DATABASE_URL="postgresql://postgres:postgres@localhost:5432/ai_content?schema=public"
'@

[System.IO.File]::WriteAllText((Join-Path $stage ".env.example"), $envExample, (New-Object System.Text.UTF8Encoding($false)))

if (Test-Path $outZip) {
  Remove-Item $outZip -Force
}

Compress-Archive -Path (Join-Path $stage "*") -DestinationPath $outZip -Force

Write-Host "DONE: $outZip"
Write-Host "Note: .env was excluded. Use .env.example for setup."
