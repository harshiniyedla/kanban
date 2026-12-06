$ErrorActionPreference = 'Stop'

$pgCtl = 'C:\Program Files\PostgreSQL\17\bin\pg_ctl.exe'
$pgIsReady = 'C:\Program Files\PostgreSQL\17\bin\pg_isready.exe'
$dataDirectory = Join-Path $env:LOCALAPPDATA 'KanbanTaskManager\postgres-data'

if (-not (Test-Path $pgCtl) -or -not (Test-Path $dataDirectory)) {
  Write-Output 'The local PostgreSQL cluster is not configured.'
  exit 0
}

& $pgIsReady -h 127.0.0.1 -p 5433 2>$null
if ($LASTEXITCODE -ne 0) {
  Write-Output 'Local PostgreSQL is already stopped.'
  exit 0
}

& $pgCtl -D $dataDirectory -m fast stop
if ($LASTEXITCODE -ne 0) {
  throw 'Could not stop the local PostgreSQL cluster cleanly.'
}
