param(
  [switch]$Check,
  [switch]$Smoke,
  [switch]$Browser,
  [switch]$Verify,
  [switch]$Dev,
  [int]$Port = 3000
)

$ErrorActionPreference = "Stop"

function Ensure-EnvFile {
  if (-not (Test-Path ".env.local") -and (Test-Path ".env.example")) {
    Copy-Item ".env.example" ".env.local"
    Write-Host "Created .env.local from .env.example"
  }
}

function Ensure-Dependencies {
  if (-not (Test-Path "node_modules")) {
    Write-Host "Installing dependencies..."
    npm install
  }
}

Ensure-EnvFile
Ensure-Dependencies

if ($Check) {
  Write-Host "Running lint and build checks..."
  npm run check
  exit $LASTEXITCODE
}

if ($Smoke) {
  Write-Host "Running smoke checks..."
  powershell -ExecutionPolicy Bypass -File ".\\scripts\\smoke-check.ps1" -Port $Port
  exit $LASTEXITCODE
}

if ($Browser) {
  Write-Host "Running browser tests..."
  npm run build
  if ($LASTEXITCODE -ne 0) {
    exit $LASTEXITCODE
  }
  npm run browser:test
  exit $LASTEXITCODE
}

if ($Verify) {
  Write-Host "Running full verification flow..."
  npm run verify
  exit $LASTEXITCODE
}

if ($Dev) {
  Write-Host "Starting development server on port $Port..."
  npm run dev -- --port $Port
  exit $LASTEXITCODE
}

Write-Host "Usage:"
Write-Host "  ./init.ps1 -Check"
Write-Host "  ./init.ps1 -Smoke"
Write-Host "  ./init.ps1 -Browser"
Write-Host "  ./init.ps1 -Verify"
Write-Host "  ./init.ps1 -Dev"
