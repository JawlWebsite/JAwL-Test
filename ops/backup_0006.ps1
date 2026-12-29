# JAwL-Test backup: export, restore locally, compare with the baseline, encrypt.
# It only reads from the hosted project. Everything else happens on this computer.
param([string]$Project = 'cfbbsgarvxuzknrlpyyv')
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$cli = 'supabase@3.8.0'
$gpgImage = 'postgres:17'
$name = 'jawl-restore-test'
$db = "supabase_db_$name"
$work = Join-Path $here ('work-' + (Get-Date -Format 'yyyyMMdd-HHmmss'))
$onWindows = $env:OS -eq 'Windows_NT'
$npx = if ($onWindows) { 'npx.cmd' } else { 'npx' }
$env:SUPABASE_TELEMETRY_DISABLED = '1'
$env:DO_NOT_TRACK = '1'

function Step($text) { Write-Host ''; Write-Host "== $text" -ForegroundColor Cyan }
# Windows PowerShell turns native stderr into errors, so judge by exit code only.
function Run([string]$what, [scriptblock]$command) {
  $old = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
  try { & $command 2>&1 | ForEach-Object { "$_" } | Out-File -Append -Encoding utf8 (Join-Path $work 'log.txt') }
  finally { $ErrorActionPreference = $old }
  if ($LASTEXITCODE -ne 0) { throw "$what failed." }
}
function Plain($secure) {
  $p = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
  try { [Runtime.InteropServices.Marshal]::PtrToStringBSTR($p) } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($p) }
}
function Ask($prompt, $testName) {
  if ($env:JAWL_BACKUP_TEST) { return [Environment]::GetEnvironmentVariable($testName) }
  Plain (Read-Host $prompt -AsSecureString)
}

New-Item -ItemType Directory $work | Out-Null
$started = $false; $ok = $false; $box = ''
try {
  Step '1/6 Checking Docker and Node'
  if (-not (Get-Command docker -ErrorAction SilentlyContinue)) { throw 'Docker Desktop is not installed.' }
  if (-not (Get-Command $npx -ErrorAction SilentlyContinue)) { throw 'Node.js is not installed. Install the LTS version from nodejs.org.' }
  Run 'Docker (is Docker Desktop running?)' { docker info }

  Step '2/6 Connection'
  Write-Host 'In the JAwL-Test dashboard choose Connect, then Session pooler, and copy the connection string.'
  Write-Host 'Leave [YOUR-PASSWORD] in it. The password is asked for separately.'
  $url = if ($env:JAWL_BACKUP_TEST) { $env:JAWL_TEST_URL } else { (Read-Host 'Paste the connection string').Trim().Trim('"') }
  if ($url -notlike '*[[]YOUR-PASSWORD]*') { throw 'The connection string must still contain [YOUR-PASSWORD].' }
  if ($url -notlike "*$Project*") { throw 'This is not the JAwL-Test project. Nothing was read.' }
  $password = Ask 'Database password (hidden)' 'JAWL_TEST_PASSWORD'
  $url = $url.Replace('[YOUR-PASSWORD]', [uri]::EscapeDataString($password))

  Step '3/6 Exporting (the first run downloads tools and can take several minutes)'
  Push-Location $work
  try {
    Run 'Export of roles' { & $npx --yes $cli db dump --db-url $url -f roles.sql --role-only }
    Run 'Export of the structure' { & $npx --yes $cli db dump --db-url $url -f schema.sql }
    Run 'Export of the data' { & $npx --yes $cli db dump --db-url $url -f data.sql --use-copy --data-only }
    $url = $null; $password = $null

    Step '4/6 Starting an empty local copy'
    New-Item -ItemType Directory $name | Out-Null
    Set-Location $name
    Run 'Local project setup' { & $npx --yes $cli init --yes }
    $started = $true
    Run 'Local start (is another local Supabase project running?)' { & $npx --yes $cli start -x 'studio,mailpit,logflare,vector,imgproxy,realtime,edge-runtime,postgres-meta,supavisor' }
  } finally { Pop-Location }

  Step '5/6 Restoring and comparing with the baseline'
  Run 'Folder' { docker exec $db mkdir -p /tmp/jawl }
  foreach ($f in 'roles.sql', 'schema.sql', 'data.sql') { Run "Copy $f" { docker cp (Join-Path $work $f) "${db}:/tmp/jawl/$f" } }
  foreach ($f in 'restore_prepare.sql', 'snapshot_0006.sql') { Run "Copy $f" { docker cp (Join-Path $here $f) "${db}:/tmp/jawl/$f" } }
  $conn = 'postgresql://postgres:postgres@127.0.0.1:5432/postgres'
  Run 'Restore' { docker exec -w /tmp/jawl $db psql -Xq -v ON_ERROR_STOP=1 --single-transaction -d $conn -f roles.sql -f restore_prepare.sql -f schema.sql -c 'set session_replication_role=replica' -f data.sql }
  Run 'Snapshot' { docker exec -w /tmp/jawl $db psql -XqAt -v ON_ERROR_STOP=1 -d $conn -f snapshot_0006.sql -o restored.txt }
  Run 'Snapshot copy' { docker cp "${db}:/tmp/jawl/restored.txt" (Join-Path $work 'restored.txt') }
  $want = @(Get-Content (Join-Path $here 'baseline.txt') | Where-Object { $_ })
  $got = @(Get-Content (Join-Path $work 'restored.txt') | Where-Object { $_ })
  if ($want.Count -ne 40 -or $got.Count -ne 40) { throw 'The snapshot is incomplete.' }
  $bad = @(); $notes = @()
  for ($i = 0; $i -lt 39; $i++) {
    if ($want[$i] -ceq $got[$i]) { continue }
    $w = $want[$i].Split('|'); $g = $got[$i].Split('|')
    $same = ($w[0] -ceq $g[0]) -and ($w[1] -ceq $g[1]) -and ($w[2] -ceq $g[2])
    # Local Auth and Storage versions may store extra columns. Counts must still match.
    if ($same -and $w[0] -eq '2 managed' -and $w[1] -ne 'auth.users ids') { $notes += $w[1] } else { $bad += "$($w[0]) $($w[1])" }
  }
  if ($bad.Count) { throw ('The restored copy differs from the baseline: ' + ($bad -join ', ')) }
  if ($notes.Count) { Write-Host ('Same counts, different version format: ' + ($notes -join ', ')) -ForegroundColor Yellow }
  else { Write-Host 'The restored copy is identical to the baseline.' -ForegroundColor Green }

  Step '6/6 Encrypting'
  Write-Host 'Choose a new passphrase (12 characters or more) and save it in your password manager.'
  $p1 = Ask 'Passphrase (hidden)' 'JAWL_TEST_PASSPHRASE'
  if ($p1 -cne (Ask 'Repeat the passphrase' 'JAWL_TEST_PASSPHRASE')) { throw 'The passphrases differ.' }
  if ($p1.Length -lt 12) { throw 'The passphrase is too short.' }
  $box = 'jawl-encrypt-' + [guid]::NewGuid().ToString('N').Substring(0, 8)
  Run 'Encryption tool' { docker run -d --name $box --network none --entrypoint sleep $gpgImage 900 }
  $key = Join-Path $work 'key.tmp'
  [IO.File]::WriteAllText($key, $p1, (New-Object Text.UTF8Encoding $false)); $p1 = $null
  Run 'Folder' { docker exec $box mkdir -p /b }
  Run 'Key' { docker cp $key "${box}:/b/key" }
  Remove-Item $key
  foreach ($f in 'roles.sql', 'schema.sql', 'data.sql') { Run "Copy $f" { docker cp (Join-Path $work $f) "${box}:/b/$f" } }
  $gpg = 'gpg --batch --pinentry-mode loopback --passphrase-file key'
  Run 'Encryption' { docker exec -w /b $box sh -ec "tar cf plain.tar roles.sql schema.sql data.sql; $gpg --symmetric --cipher-algo AES256 -o backup.tar.gpg plain.tar; $gpg -o check.tar --decrypt backup.tar.gpg; cmp plain.tar check.tar" }
  $file = 'JAwL-Test-0006-' + (Get-Date -Format 'yyyyMMdd-HHmm') + '.tar.gpg'
  $target = Join-Path $here $file
  Run 'Copy of the encrypted file' { docker cp "${box}:/b/backup.tar.gpg" $target }
  $hash = (Get-FileHash -Algorithm SHA256 $target).Hash.ToLower()
  Set-Content -Encoding ascii "$target.sha256" "$hash  $file"
  $ok = $true
  Write-Host ''
  Write-Host 'BACKUP OK' -ForegroundColor Green
  Write-Host "File:    $target"
  Write-Host "SHA-256: $hash"
  Write-Host ('Compare: ' + $(if ($notes.Count) { 'match, see note above' } else { 'identical' }))
} catch {
  Write-Host ''
  Write-Host "STOPPED: $($_.Exception.Message)" -ForegroundColor Red
} finally {
  Write-Host ''
  Write-Host 'Removing the temporary local copy...'
  $ErrorActionPreference = 'Continue'
  $url = $null; $password = $null; $p1 = $null
  if ($box) { docker rm -f $box 2>&1 | Out-Null }
  if ($started) { Push-Location (Join-Path $work $name); & $npx --yes $cli stop --no-backup 2>&1 | Out-Null; Pop-Location }
  foreach ($f in 'roles.sql', 'schema.sql', 'data.sql', 'key.tmp', $name) { Remove-Item -Recurse -Force -ErrorAction SilentlyContinue (Join-Path $work $f) }
  $left = @('roles.sql', 'schema.sql', 'data.sql', 'key.tmp') | Where-Object { Test-Path (Join-Path $work $_) }
  if ($left) { Write-Host "Delete these unencrypted files yourself: $work" -ForegroundColor Red }
  if ($ok) { Remove-Item -Recurse -Force -ErrorAction SilentlyContinue $work } else { Write-Host "Details: $(Join-Path $work 'log.txt')" }
}
if (-not $ok) { exit 1 }
