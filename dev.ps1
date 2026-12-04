$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path

Write-Host "Starting Hackathon Command Core (Backend :8000 + Frontend :5173)..." -ForegroundColor Cyan

$backendProc = Start-Process -FilePath "$root\backend\.venv\Scripts\uvicorn.exe" `
  -ArgumentList "app.main:app", "--reload", "--port", "8000" `
  -WorkingDirectory "$root\backend" `
  -PassThru -NoNewWindow

$frontendProc = Start-Process -FilePath "bun" `
  -ArgumentList "run", "dev" `
  -WorkingDirectory "$root\frontend" `
  -PassThru -NoNewWindow

try {
  Write-Host "Backend PID=$($backendProc.Id) -> http://127.0.0.1:8000"
  Write-Host "Frontend PID=$($frontendProc.Id) -> http://localhost:5173"
  Write-Host "Press Ctrl+C to stop both services."
  while (-not $backendProc.HasExited -and -not $frontendProc.HasExited) {
    Start-Sleep -Milliseconds 500
  }
} finally {
  if ($backendProc -and -not $backendProc.HasExited) { Stop-Process -Id $backendProc.Id -Force -ErrorAction SilentlyContinue }
  if ($frontendProc -and -not $frontendProc.HasExited) { Stop-Process -Id $frontendProc.Id -Force -ErrorAction SilentlyContinue }
  Write-Host "Stopped all dev services."
}
