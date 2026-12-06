$ErrorActionPreference = 'Stop'

$postgresBin = 'C:\Program Files\PostgreSQL\17\bin'
$pgCtl = Join-Path $postgresBin 'pg_ctl.exe'
$pgIsReady = Join-Path $postgresBin 'pg_isready.exe'
$dataDirectory = Join-Path $env:LOCALAPPDATA 'KanbanTaskManager\postgres-data'
$logFile = Join-Path (Split-Path $dataDirectory -Parent) 'postgres.log'

if (-not (Test-Path $pgCtl) -or -not (Test-Path $pgIsReady)) {
  throw 'PostgreSQL 17 command-line tools were not found in the default Windows installation path.'
}
if (-not (Test-Path (Join-Path $dataDirectory 'PG_VERSION'))) {
  throw 'The local PostgreSQL cluster has not been initialized.'
}

& $pgIsReady -h 127.0.0.1 -p 5433 2>$null
if ($LASTEXITCODE -eq 0) {
  Write-Output 'Local PostgreSQL is already running on port 5433.'
  exit 0
}

& $pgCtl -D $dataDirectory -l $logFile -o '-h 127.0.0.1 -p 5433' start
if ($LASTEXITCODE -ne 0) {
  throw 'Could not start the local PostgreSQL cluster.'
}

for ($attempt = 0; $attempt -lt 30; $attempt++) {
  & $pgIsReady -h 127.0.0.1 -p 5433 2>$null
  if ($LASTEXITCODE -eq 0) {
    Write-Output 'Local PostgreSQL is ready on port 5433.'
    exit 0
  }
  Start-Sleep -Seconds 1
}

throw 'PostgreSQL did not become ready on port 5433.'
