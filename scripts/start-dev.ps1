# Starts the whole project for local development, each app in its own window.
# Run from anywhere:  powershell -ExecutionPolicy Bypass -File scripts\start-dev.ps1
$root = Split-Path -Parent $PSScriptRoot

docker start tabibi-verification-ai | Out-Null
if ($LASTEXITCODE -ne 0) { Write-Host "AI container not found. Create it with the docker run command in docs/verification/AI-Setup-and-Photo-Checks.md" -ForegroundColor Yellow }

foreach ($app in @('apps\client\api', 'apps\admin\api', 'apps\client\web', 'apps\admin\web')) {
  $dir = Join-Path $root $app
  Start-Process powershell -WorkingDirectory $dir -ArgumentList '-NoExit', '-Command', "`$host.UI.RawUI.WindowTitle = '$app'; npm run dev"
}

Write-Host "Started. Client web: http://localhost:3000   Admin: http://localhost:5173" -ForegroundColor Green
Write-Host "Check the AI in a minute:  cd apps\client\api; npm run verification:doctor"
