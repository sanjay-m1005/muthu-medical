# Starts MUTHU MEDICAL Full-Stack App (Backend API + React Frontend)
# Usage: Right-click -> Run with PowerShell, or run: .\start-muthu-medical.ps1

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$backendDir = Join-Path $root "backend"
$frontendDir = Join-Path $root "frontend"

Write-Host "Starting MUTHU MEDICAL Backend (ASP.NET Core API + SQL Server)..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$backendDir'; dotnet run --launch-profile http"

Start-Sleep -Seconds 3

Write-Host "Starting MUTHU MEDICAL Frontend (React + Vite)..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$frontendDir'; npm run dev -- --port 5173"

Write-Host ""
Write-Host "MUTHU MEDICAL is starting up!" -ForegroundColor Green
Write-Host "  Frontend : http://localhost:5173/" -ForegroundColor White
Write-Host "  Backend  : http://localhost:5296/api/health" -ForegroundColor White
Write-Host "  Database : .\SQLEXPRESS -> MuthuMedicalV3Db" -ForegroundColor White
Write-Host "  Login    : password = 4 | Admin Menu = 123" -ForegroundColor Yellow
