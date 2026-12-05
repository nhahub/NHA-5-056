$ErrorActionPreference='Stop'
$stateDir = Join-Path (Split-Path -Parent $PSScriptRoot) '.run'
if (-not (Test-Path $stateDir)) { Write-Host 'No tracked processes.'; exit 0 }
foreach ($name in @('client-web','admin-web','client-api','admin-api')) {
 $file=Join-Path $stateDir "$name.json"
 if (-not (Test-Path $file)) { continue }
 $record=Get-Content -Raw -LiteralPath $file | ConvertFrom-Json
 $proc=Get-Process -Id $record.pid -ErrorAction SilentlyContinue
 if (-not $proc) { Remove-Item -LiteralPath $file; continue }
 if ($proc.StartTime.ToUniversalTime().Ticks.ToString() -ne [string]$record.startedTicks -or $proc.ProcessName -ne 'cmd') { Write-Warning "PID identity changed for $name; no process stopped."; continue }
 & taskkill.exe /PID $proc.Id /T /F
 if ($LASTEXITCODE -eq 0) { Remove-Item -LiteralPath $file; Write-Host "Stopped $name" } else { Write-Warning "Could not stop $name" }
}
