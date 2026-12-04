param(
  [switch]$Rebuild,
  [int]$Port = 8000
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$backendDir = Join-Path $root "backend"
$frontendDir = Join-Path $root "frontend"
$uvicorn = Join-Path $backendDir ".venv\Scripts\uvicorn.exe"
$py = Join-Path $backendDir ".venv\Scripts\python.exe"
$distIndex = Join-Path $frontendDir "dist\index.html"

if (-not (Test-Path $uvicorn)) {
  throw "Backend virtual environment not found at $uvicorn"
}

if ($Rebuild -or -not (Test-Path $distIndex)) {
  Write-Host "Building frontend production bundle..." -ForegroundColor Cyan
  Push-Location $frontendDir
  try {
    & bun run build
    if ($LASTEXITCODE -ne 0) {
      throw "Frontend production build failed."
    }
  } finally {
    Pop-Location
  }
}

$cloudflared = $null
$cmd = Get-Command cloudflared -ErrorAction SilentlyContinue
if ($cmd) {
  $cloudflared = $cmd.Source
} else {
  $candidates = @(
    "C:\Program Files (x86)\cloudflared\cloudflared.exe",
    "C:\Program Files\cloudflared\cloudflared.exe",
    (Join-Path $env:LOCALAPPDATA "Microsoft\WinGet\Links\cloudflared.exe")
  )
  foreach ($cand in $candidates) {
    if (Test-Path $cand) {
      $cloudflared = $cand
      break
    }
  }
}

if (-not $cloudflared) {
  throw "cloudflared topilmadi. O'rnatish uchun: winget install --id Cloudflare.cloudflared"
}

$cfOutLog = Join-Path $env:TEMP ("tekstil-cf-out-" + $PID + ".log")
$cfErrLog = Join-Path $env:TEMP ("tekstil-cf-err-" + $PID + ".log")

$backendProc = $null
$cfProc = $null

try {
  Write-Host "Starting production 1-port server on http://127.0.0.1:$Port ..." -ForegroundColor Cyan
  $backendProc = Start-Process -FilePath $uvicorn `
    -ArgumentList "app.main:app", "--host", "127.0.0.1", "--port", "$Port", "--workers", "1", "--no-access-log" `
    -WorkingDirectory $backendDir `
    -PassThru -NoNewWindow

  $ready = $false
  for ($i = 0; $i -lt 60; $i++) {
    if ($backendProc.HasExited) {
      throw "Backend server exited unexpectedly."
    }
    try {
      $resp = Invoke-WebRequest -Uri "http://127.0.0.1:$Port/api/health" -UseBasicParsing -TimeoutSec 2
      if ($resp.StatusCode -eq 200) {
        $ready = $true
        break
      }
    } catch {
      Start-Sleep -Milliseconds 250
    }
  }
  if (-not $ready) {
    throw "Backend server did not become ready in time."
  }

  Write-Host "Opening Cloudflare Quick Tunnel..." -ForegroundColor Cyan
  $cfProc = Start-Process -FilePath $cloudflared `
    -ArgumentList "tunnel", "--url", "http://127.0.0.1:$Port", "--no-autoupdate" `
    -RedirectStandardOutput $cfOutLog `
    -RedirectStandardError $cfErrLog `
    -PassThru -NoNewWindow

  $publicUrl = $null
  for ($i = 0; $i -lt 85; $i++) {
    if ($cfProc.HasExited) {
      break
    }
    $combined = ""
    if (Test-Path $cfErrLog) { $combined += (Get-Content $cfErrLog -Raw -ErrorAction SilentlyContinue) }
    if (Test-Path $cfOutLog) { $combined += (Get-Content $cfOutLog -Raw -ErrorAction SilentlyContinue) }
    if ($combined -match "https://[a-z0-9-]+\.trycloudflare\.com") {
      $publicUrl = $Matches[0]
      break
    }
    Start-Sleep -Milliseconds 300
  }

  Write-Host ""
  Write-Host "==========================================================" -ForegroundColor Green
  Write-Host "Local server:   http://127.0.0.1:$Port" -ForegroundColor White
  if ($publicUrl) {
    Write-Host "Online link:    $publicUrl" -ForegroundColor Green
    Push-Location $backendDir
    try {
      & $py -m app.features.textile.announce_url $publicUrl
    } finally {
      Pop-Location
    }
  } else {
    Write-Host "Online link hali tayyor bo'lmadi. Log: $cfErrLog" -ForegroundColor Yellow
  }
  Write-Host "To'xtatish uchun Ctrl+C bosing." -ForegroundColor Gray
  Write-Host "==========================================================" -ForegroundColor Green

  while (-not $backendProc.HasExited -and -not $cfProc.HasExited) {
    Start-Sleep -Milliseconds 500
  }
} finally {
  if ($cfProc -and -not $cfProc.HasExited) { Stop-Process -Id $cfProc.Id -Force -ErrorAction SilentlyContinue }
  if ($backendProc -and -not $backendProc.HasExited) { Stop-Process -Id $backendProc.Id -Force -ErrorAction SilentlyContinue }
  Remove-Item $cfOutLog, $cfErrLog -ErrorAction SilentlyContinue
  Write-Host "Server va Cloudflare tunnel to'xtatildi." -ForegroundColor Yellow
}
