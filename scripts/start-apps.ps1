param([ValidateSet('admin-api','admin-web','client-api','client-web','backends','admin','client','all')][string]$Target='all')
$ErrorActionPreference='Stop'
$root = Split-Path -Parent $PSScriptRoot
$stateDir = Join-Path $root '.run'
$apps = [ordered]@{
 'admin-api'=@{dir='apps/admin/api';port=5001;backend=$true}
 'client-api'=@{dir='apps/client/api';port=5000;backend=$true}
 'admin-web'=@{dir='apps/admin/web';port=5173;backend=$false}
 'client-web'=@{dir='apps/client/web';port=3000;backend=$false}
}
$chosen = switch ($Target) {
 'all' { @('admin-api','client-api','admin-web','client-web') }
 'backends' { @('admin-api','client-api') }
 'admin' { @('admin-api','admin-web') }
 'client' { @('client-api','client-web') }
 default { @($Target) }
}
function Read-EnvSetting([string]$File,[string]$Name) {
 if (Test-Path $File) {
  $line = Get-Content -LiteralPath $File | Where-Object { $_ -match ('^\s*'+[regex]::Escape($Name)+'\s*=') } | Select-Object -Last 1
  if ($line) { return (($line -split '=',2)[1].Trim().Trim('"').Trim("'")) }
 }
 return $null
}
if (-not (Get-Command npm.cmd -ErrorAction SilentlyContinue)) { throw 'Node.js/npm is required.' }
if (-not (Get-Command Get-NetTCPConnection -ErrorAction SilentlyContinue)) { throw 'This launcher requires Windows PowerShell networking cmdlets.' }
New-Item -ItemType Directory -Path $stateDir -Force | Out-Null
# Validate all requested processes before starting any.
$ports = @{}
foreach ($name in $chosen) {
 $app = $apps[$name]; $dir = Join-Path $root $app.dir; $port = $app.port
 if (-not (Test-Path (Join-Path $dir 'node_modules/.bin'))) { throw "Install dependencies in $($app.dir) with npm ci first." }
 if ($app.backend) {
  $envFile = Join-Path $dir '.env'
  if (-not (Test-Path $envFile)) { throw "Create $($app.dir)/.env from its template before starting." }
  $specified = Read-EnvSetting $envFile 'PORT'
  if ($env:PORT) { $specified = $env:PORT }
  if ($specified) { $port = [int]$specified }
 }
 if ($port -lt 1 -or $port -gt 65535) { throw "Invalid port for $name" }
 if ($ports.ContainsKey($port)) { throw "Duplicate configured port: $port" }
 $ports[$port] = $name
 $app.port = $port
 $pidFile = Join-Path $stateDir "$name.json"
 if (Test-Path $pidFile) {
  $record = Get-Content -Raw -LiteralPath $pidFile | ConvertFrom-Json
  $old = Get-Process -Id $record.pid -ErrorAction SilentlyContinue
  if ($old -and $old.StartTime.ToUniversalTime().Ticks.ToString() -eq [string]$record.startedTicks) { throw "$name is already running. Use stop-all.ps1 before restarting." }
  Remove-Item -LiteralPath $pidFile
 }
 if (Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue) { throw "Port $port is already occupied; no existing process was stopped." }
}
$started = @()
try {
 foreach ($name in $chosen) {
  $app = $apps[$name]; $dir = Join-Path $root $app.dir
  # Separate process tree; do not use an arbitrary working directory.
  $command = 'npm run dev'
  if ($name -eq 'client-web') { $command += ' -- --port 3000' }
  $proc = Start-Process -FilePath $env:ComSpec -ArgumentList @('/d','/c',$command) -WorkingDirectory $dir -PassThru
  $record = @{pid=$proc.Id;startedTicks=$proc.StartTime.ToUniversalTime().Ticks.ToString();name=$name;port=$app.port}
  $record | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $stateDir "$name.json") -Encoding UTF8
  $started += $name
  Start-Sleep -Milliseconds 900
  $proc.Refresh()
  if ($proc.HasExited) { throw "$name exited during startup; inspect its console." }
  Write-Host "Started $name (PID $($proc.Id)); expected port $($app.port)."
 }
 Write-Host 'Processes launched. Verify health/API and database connectivity separately; launch is not a readiness check.'
} catch {
 Write-Warning "Startup stopped: $($_.Exception.Message). Started processes: $($started -join ', '). Use stop-all.ps1 to stop only tracked processes."
 throw
}
