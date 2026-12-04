$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$backend = Join-Path $root "backend"
$py = Join-Path $backend ".venv\Scripts\python.exe"
$ruff = Join-Path $backend ".venv\Scripts\ruff.exe"
$pytest = Join-Path $backend ".venv\Scripts\pytest.exe"

$failures = 0

function Report-Check {
    param([string]$Name, [string]$Status, [string]$Detail)
    $color = switch ($Status) {
        "PASS" { "Green" }
        "WARN" { "Yellow" }
        default { "Red" }
    }
    Write-Host ("[{0}] {1,-32} {2}" -f $Status, $Name, $Detail) -ForegroundColor $color
    if ($Status -eq "FAIL") { $script:failures++ }
}

Write-Host "`n=== TEKSTIL YORDAMCHI - PRODUCTION PREFLIGHT ===`n" -ForegroundColor Cyan

# 1. .env & Auth config
$envPath = Join-Path $root ".env"
if (Test-Path $envPath) {
    $envText = Get-Content $envPath -Raw
    if ($envText -match "ADMIN_USERNAME=\S+" -and $envText -match "ADMIN_PASSWORD=\S+") {
        Report-Check ".env + ADMIN auth" "PASS" "Manager login credentials configured"
    } else {
        Report-Check ".env + ADMIN auth" "FAIL" "ADMIN_USERNAME or ADMIN_PASSWORD missing in .env"
    }
    if ($envText -match "GEMINI_API_KEY=\S+") {
        Report-Check ".env + GEMINI_API_KEY" "PASS" "LIVE + DEMO_FALLBACK=1 ready"
    } else {
        Report-Check ".env + GEMINI_API_KEY" "WARN" "Running in deterministic offline mode"
    }
} else {
    Report-Check ".env file" "FAIL" "Missing .env (run: Copy-Item .env.example .env)"
}

# 2. Ruff lint
Push-Location $backend
try {
    & $ruff check app tests | Out-Null
    if ($LASTEXITCODE -eq 0) {
        Report-Check "Backend ruff lint" "PASS" "0 issues"
    } else {
        Report-Check "Backend ruff lint" "FAIL" "ruff reported errors"
    }

    # 3. Full pytest suite
    & $pytest -q | Out-Null
    if ($LASTEXITCODE -eq 0) {
        Report-Check "Backend pytest suite" "PASS" "All unit + HTTP integration tests green"
    } else {
        Report-Check "Backend pytest suite" "FAIL" "pytest failed"
    }

    # 4. Real DB init & artifacts sanity check
    $seedOut = & $py -m app.seed
    if ($LASTEXITCODE -eq 0) {
        Report-Check "Real DB initialization" "PASS" ($seedOut -join " ")
    } else {
        Report-Check "Real DB initialization" "FAIL" "app.seed failed"
    }

    $artOut = & $py -c "from app.features.textile.service import export_pitch_deck, export_pdf_report; d = export_pitch_deck(); p = export_pdf_report(); print('PPTX=' + str(d.item_count) + ' slides, PDF=' + str(p.item_count) + ' pages')"
    if ($LASTEXITCODE -eq 0) {
        Report-Check "PPTX & PDF export" "PASS" ($artOut -join " ")
    } else {
        Report-Check "PPTX & PDF export" "FAIL" "artifact export failed"
    }
} finally {
    Pop-Location
}

# 5. Frontend build & cloudflared check
$distHtml = Join-Path $root "frontend\dist\index.html"
if (Test-Path $distHtml) {
    Report-Check "Frontend production bundle" "PASS" "frontend/dist/index.html present (1-port ready)"
} else {
    Report-Check "Frontend production bundle" "WARN" "Not built yet (run: cd frontend; bun run build)"
}

$cf = Get-Command cloudflared -ErrorAction SilentlyContinue
$cfWinget = Join-Path $env:LOCALAPPDATA "Microsoft\WinGet\Links\cloudflared.exe"
if ($cf -or (Test-Path "C:\Program Files (x86)\cloudflared\cloudflared.exe") -or (Test-Path "C:\Program Files\cloudflared\cloudflared.exe") -or (Test-Path $cfWinget)) {
    Report-Check "Cloudflare Tunnel CLI" "PASS" "cloudflared installed"
} else {
    Report-Check "Cloudflare Tunnel CLI" "WARN" "Install via: winget install --id Cloudflare.cloudflared"
}

Write-Host ""
if ($failures -gt 0) {
    Write-Host "PREFLIGHT FAILED ($failures failure(s))." -ForegroundColor Red
    exit 1
}
Write-Host "PREFLIGHT READY FOR PRODUCTION!" -ForegroundColor Green
exit 0
