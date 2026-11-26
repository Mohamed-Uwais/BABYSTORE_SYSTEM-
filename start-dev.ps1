# Start BABYSTORE-POS Development Environment (PowerShell)

Write-Host "`n================================================" -ForegroundColor Cyan
Write-Host "  BABYSTORE-POS Development Server Startup" -ForegroundColor Cyan
Write-Host "================================================`n" -ForegroundColor Cyan

# Check if MySQL is running
Write-Host "[1/3] Checking MySQL connection..." -ForegroundColor Yellow
try {
    Push-Location (Join-Path $PSScriptRoot 'backend')
    try {
        node -e "require('dotenv').config({quiet:true}); const cfg={host:process.env.DB_HOST,port:process.env.DB_PORT,user:process.env.DB_USER,password:process.env.DB_PASSWORD,database:process.env.DB_NAME}; if(!cfg.host||!cfg.user||!cfg.database){console.error('Private database configuration required');process.exit(1)} require('mysql2/promise').createConnection(cfg).then(c=>c.end()).catch(()=>{console.error('Database connection check failed; inspect private configuration');process.exitCode=1})"
    } finally { Pop-Location }

    if ($LASTEXITCODE -ne 0) {
        Write-Host "ERROR: Cannot connect to MySQL" -ForegroundColor Red
        Write-Host "Check private backend environment/configuration; values are not logged." -ForegroundColor Yellow
        Read-Host "Press Enter to exit"
        exit
    }
}
catch {
    Write-Host "ERROR: MySQL connection check failed" -ForegroundColor Red
    Read-Host "Press Enter to exit"
    exit
}

# Start Backend in a new window
Write-Host "[2/3] Starting Backend Server (port 5001)..." -ForegroundColor Yellow
Write-Host ""

$backendPath = Join-Path $PSScriptRoot "backend"
$backendStartScript = @"
cd "$backendPath"
npm install --silent
npm start
"@

$backendProcess = Start-Process powershell -ArgumentList "-NoExit", "-Command", $backendStartScript -PassThru -WindowStyle Hidden
Write-Host "✓ Backend process started (PID: $($backendProcess.Id))" -ForegroundColor Green

# Wait for backend to start
Write-Host "Waiting for backend to start..." -ForegroundColor Yellow
Start-Sleep -Seconds 3

# Verify backend is running
Write-Host "[3/3] Verifying backend connection..." -ForegroundColor Yellow
$backendReady = $false
for ($i = 0; $i -lt 10; $i++) {
    try {
        $response = Invoke-WebRequest -Uri "http://localhost:5001/api/health" -ErrorAction Stop
        Write-Host "✓ Backend running on http://localhost:5001" -ForegroundColor Green
        $backendReady = $true
        break
    }
    catch {
        Start-Sleep -Seconds 1
    }
}

if (-not $backendReady) {
    Write-Host "WARNING: Backend may not be running. Check the terminal window." -ForegroundColor Yellow
}

Write-Host ""
Write-Host "================================================" -ForegroundColor Cyan
Write-Host "  Frontend Development Server" -ForegroundColor Cyan
Write-Host "================================================" -ForegroundColor Cyan
Write-Host "Starting on http://localhost:5173`n" -ForegroundColor Cyan

$frontendPath = Join-Path $PSScriptRoot "frontend"
Set-Location $frontendPath
npm install --silent
npm run dev
