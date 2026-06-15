$ErrorActionPreference = "Stop"

$envPath = ".env"
$examplePath = ".env.example"

if (!(Test-Path $examplePath)) {
  throw ".env.example not found"
}

if (!(Test-Path $envPath)) {
  Copy-Item $examplePath $envPath
  Write-Host "Created .env from .env.example" -ForegroundColor Green
}
else {
  Write-Host ".env already exists. Missing keys will be appended if needed." -ForegroundColor Cyan

  $envText = Get-Content $envPath -Raw
  $exampleLines = Get-Content $examplePath

  foreach ($line in $exampleLines) {
    $trimmed = $line.Trim()
    if (!$trimmed -or $trimmed.StartsWith("#") -or !$trimmed.Contains("=")) { continue }

    $key = $trimmed.Split("=")[0].Trim()
    if ($envText -notmatch "(?m)^\s*$([regex]::Escape($key))\s*=") {
      Add-Content $envPath $line
      Write-Host "Added missing key: $key" -ForegroundColor Green
    }
  }
}

Write-Host ""
Write-Host "Next:" -ForegroundColor Yellow
Write-Host "1. Open .env and verify DATABASE_URL, CONTENT_SHEET_ID"
Write-Host "2. node scripts/check-runtime-env.js"
Write-Host "3. npx prisma generate"
Write-Host "4. npx prisma migrate dev"
Write-Host "5. npm run dev"
