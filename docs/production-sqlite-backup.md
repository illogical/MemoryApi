# Back up production SQLite on Windows

Use this procedure on the MemoryApi host for a small database. It captures the whole SQLite database, including pending review data and history. The [live store check](plans/2026-12-22-seed-memories.md#reconcile-the-live-stores) and [index recovery rehearsal](plans/2026-12-22-seed-memories.md#planned-export-and-recovery-rehearsal) are separate steps.

## Verified local copy on 2026-12-29

| Check | Result |
| --- | --- |
| Source | Compose service `memory`, environment `production`, default bind mount `data/prod/memory.db` |
| Encrypted file | `%LOCALAPPDATA%\MemoryApi\Backups\memory-20261229T055632206Z.db.dpapi` |
| SHA-256 of ciphertext | `8D6CAEFBE056F0AB7F0E9C4E8A251AC270498B5A3E59BA712FB5808123076BFD` |
| Recovery check | A second Windows PowerShell process reopened and decrypted the file into memory. All six tables matched the source by SQLite SQL dump. Both integrity checks returned `ok` and both foreign key checks returned zero rows. |
| Record counts | 26 stored, zero deleted, 26 mapping rows with 26 distinct vector IDs and 26 distinct graph IDs |

**Recovery depends on the Windows profile.** The file uses Windows DPAPI with `CurrentUser`. Keep the original profile and its keys available. Copying this file alone to a different host cannot establish independent disaster recovery. The [roadmap](TASKS.md) tracks encrypted off-host storage, independent key recovery, alerts and a restore rehearsal. [Windows data protection scope](https://learn.microsoft.com/en-us/dotnet/api/system.security.cryptography.dataprotectionscope)

## Confirm the source

Open a fresh Windows PowerShell session at the Compose project root under the backup owner's Windows account. Use the same Compose configuration, overrides and environment as deployment. Have Docker Compose, the Python launcher and Python 3.11+ with SQLite serialization available. The verified run used Python 3.12 and SQLite 3.42. [Python SQLite backup and serialization](https://docs.python.org/3/library/sqlite3.html#sqlite3.Connection.backup)

```powershell
docker compose ps --all memory
$container = docker compose ps --all --quiet memory
if ($container) {
    docker inspect --format '{{range .Mounts}}{{if eq .Destination "/app/data/prod"}}{{.Source}}{{end}}{{end}}' $container
}
```

Compare the inspected mount to the resolved production bind source before continuing. Resolve overrides or conflicting targets on the host. If the engine is offline, a copy of a known production file is still valuable. Record it as a file backup and compare the actual mount when the engine is back. Pause writes during comparison, including review approvals and imports. Leave a stopped service stopped. This method uses SQLite's [online backup API](https://sqlite.org/backup.html) with a read-only source.

## Create one copy

Use the creation block and the immediate verification block in a fresh session. Keep transcripts and debugging off because the intermediate variables hold plaintext. Save the printed path and checksum separately. The file contains only encrypted bytes.

```powershell
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Security
$service = (docker compose config --format json | ConvertFrom-Json).services.memory
$mount = @($service.volumes | Where-Object target -eq '/app/data/prod')
if ($LASTEXITCODE -ne 0 -or $service.environment.MEMORY_DATA_ENV -ne 'production' -or
    $mount.Count -ne 1 -or $mount[0].type -ne 'bind') { throw 'Check production configuration' }
$source = (Resolve-Path -LiteralPath (Join-Path $mount[0].source 'memory.db')).Path
if ($source -ne (Join-Path $PWD.Path 'data\prod\memory.db')) { throw 'Review custom production mount' }
$folder = Join-Path $env:LOCALAPPDATA 'MemoryApi\Backups'
$dest = Join-Path $folder ("memory-{0}.db.dpapi" -f [DateTime]::UtcNow.ToString('yyyyMMddTHHmmssfffZ'))
$scope = [System.Security.Cryptography.DataProtectionScope]::CurrentUser
$env:MEMORY_DATA_ENV = 'production'
$env:MEMORY_ALLOW_PRODUCTION_WRITES = 'false'
$code = @'
import base64, os, pathlib, sqlite3
if os.environ['MEMORY_DATA_ENV'] != 'production' or os.environ['MEMORY_ALLOW_PRODUCTION_WRITES'] != 'false':
    raise RuntimeError('Expected read-only production audit')
source = pathlib.Path(os.environ['MEMORY_SNAPSHOT_SOURCE']).resolve(strict=True)
if source.parts[-3:] != ('data', 'prod', 'memory.db'):
    raise RuntimeError('Unexpected source')
db = sqlite3.connect(source.as_uri() + '?mode=ro', uri=True, timeout=10)
copy = sqlite3.connect(':memory:')
try:
    db.execute('PRAGMA query_only=ON')
    if db.execute('PRAGMA journal_mode').fetchone()[0] != 'delete':
        raise RuntimeError('Review journal mode before serialization')
    db.execute('BEGIN')
    db.execute('SELECT count(*) FROM Memories').fetchone()
    db.backup(copy)
    if list(db.iterdump()) != list(copy.iterdump()):
        raise RuntimeError('Source and snapshot differ')
    print(base64.b64encode(copy.serialize()).decode('ascii'))
finally:
    db.close()
    copy.close()
'@
$env:MEMORY_SNAPSHOT_SOURCE = $source
$payload = $code | py -3 -
if ($LASTEXITCODE -ne 0 -or !$payload) { throw 'Snapshot failed' }
$bytes = [Convert]::FromBase64String($payload)
$sealed = [Security.Cryptography.ProtectedData]::Protect($bytes, $null, $scope)
[IO.Directory]::CreateDirectory($folder) | Out-Null
$file = [IO.File]::Open($dest, 'CreateNew', 'Write', 'None')
try {
    $file.Write($sealed, 0, $sealed.Length)
    $file.Flush($true)
} finally {
    $file.Dispose()
}
$dest
Get-FileHash -Algorithm SHA256 -LiteralPath $dest | Format-List Hash
```

## Reopen and verify

For a **new backup**, keep the creation session open, set `$expectedHash` to the printed SHA-256 in single quotes and skip the three example assignments below. Run the verification block before resuming writes.

For the **December 29 copy**, these are the exact variables for a fresh session. When the original has changed or is missing, use [offline verification](#offline-verification) instead.

```powershell
$source = (Resolve-Path -LiteralPath 'data/prod/memory.db').Path
$dest = Join-Path $env:LOCALAPPDATA 'MemoryApi\Backups\memory-20261229T055632206Z.db.dpapi'
$expectedHash = '8D6CAEFBE056F0AB7F0E9C4E8A251AC270498B5A3E59BA712FB5808123076BFD'
```

```powershell
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Security
if (!$dest -or !$source) { throw 'Set the exact backup and source paths first' }
$hash = (Get-FileHash -Algorithm SHA256 -LiteralPath $dest).Hash
if ($hash -ne $expectedHash) { throw 'Encrypted file checksum mismatch' }
$scope = [System.Security.Cryptography.DataProtectionScope]::CurrentUser
$plain = [Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($dest), $null, $scope)
$verify = @'
import base64, os, pathlib, sqlite3, sys
source = pathlib.Path(os.environ['MEMORY_SNAPSHOT_SOURCE']).resolve(strict=True)
db = sqlite3.connect(source.as_uri() + '?mode=ro', uri=True, timeout=10)
copy = sqlite3.connect(':memory:')
try:
    copy.deserialize(base64.b64decode(sys.stdin.buffer.read().strip(), validate=True))
    copy.execute('PRAGMA query_only=ON')
    db.execute('PRAGMA query_only=ON')
    db.execute('BEGIN')
    for conn in (db, copy):
        if conn.execute('PRAGMA integrity_check').fetchall() != [('ok',)]:
            raise RuntimeError('Integrity check failed')
        if conn.execute('PRAGMA foreign_key_check').fetchone() is not None:
            raise RuntimeError('Foreign key violation')
    if list(db.iterdump()) != list(copy.iterdump()):
        raise RuntimeError('Source differs from snapshot. Check for intervening writes.')
    print('Verified schema and rows across', copy.execute("SELECT COUNT(*) FROM sqlite_schema WHERE type='table'").fetchone()[0], 'tables')
    print('Status, deleted, rows:', copy.execute('SELECT Status, Deleted, COUNT(*) FROM Memories GROUP BY Status, Deleted').fetchall())
    print('Mappings, distinct vector IDs, distinct graph IDs:', copy.execute('SELECT COUNT(*), COUNT(DISTINCT VectorId), COUNT(DISTINCT GraphId) FROM MemoryDatabaseRelations').fetchone())
finally:
    copy.close()
    db.close()
'@
$env:MEMORY_SNAPSHOT_SOURCE = $source
[Convert]::ToBase64String($plain) | py -3 -c $verify
if ($LASTEXITCODE -ne 0) { throw 'Verification failed' }
"Verified encrypted SHA-256 $hash"
```

Require the final verified hash and inspect the aggregate counts. Record the UTC filename, host, checkout revision (`git rev-parse HEAD`), encryption scope, checksum, counts and verification outcome in a private operator log. Close the PowerShell session to clear transient variables. Retain the previous verified copy if any step fails.

## Troubleshooting and later recovery

- **Docker unavailable on December 29.** Docker Desktop's Linux engine pipe was missing and the HTTP service was unreachable. Host access resolved the Compose mount and the 26 records matched the earlier seed. No container was stopped or started. When Docker returns, compare mounts, check health and reconcile live IDs. If the mount differs, back up that database separately before changing anything.
- **Missing SQLite CLI.** The host had no `sqlite3` executable. The Python standard library and Windows PowerShell provided the backup and encryption functions. If the `py` launcher or serialization is missing, resolve the runtime before taking a copy.
- **Restricted shell.** The sandbox could read SQLite but lacked Docker configuration and external destination access. Use the operator's host session and confirm the destination resolves outside the checkout. Volume encryption status was unavailable, so the file itself was encrypted.
- **Changed data or journal mode.** The tested database uses DELETE journaling. The procedure stops for other modes. A later write can cause a valid historical snapshot to differ from the source. Keep that file, record the discrepancy and repeat during a quiet window. The in-memory dump comparison requires enough RAM for both databases and their SQL text.

## Offline verification

This check succeeded on December 29 in a separate process with no source connection. It verifies the encrypted file independently after the live database changes. Use the original Windows profile. Set `$dest` and `$expectedHash` from the saved receipt, then run the following block. Compare both output lines with the receipt. A failed checksum, decryption or integrity check disqualifies this copy until resolved. This check ends in RAM. Keep full recovery rehearsals on isolated synthetic fixtures.

```powershell
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Security
$hash = (Get-FileHash -Algorithm SHA256 -LiteralPath $dest).Hash
if ($hash -ne $expectedHash) { throw 'Checksum mismatch' }
$scope = [System.Security.Cryptography.DataProtectionScope]::CurrentUser
$plain = [Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($dest), $null, $scope)
$inspect = @'
import base64, sqlite3, sys
db = sqlite3.connect(':memory:')
try:
    db.deserialize(base64.b64decode(sys.stdin.buffer.read().strip(), validate=True))
    db.execute('PRAGMA query_only=ON')
    if db.execute('PRAGMA integrity_check').fetchall() != [('ok',)]:
        raise RuntimeError('Integrity check failed')
    if db.execute('PRAGMA foreign_key_check').fetchone() is not None:
        raise RuntimeError('Foreign key violation')
    print(db.execute('SELECT Status, Deleted, COUNT(*) FROM Memories GROUP BY Status, Deleted').fetchall())
    print(db.execute('SELECT COUNT(*), COUNT(DISTINCT VectorId), COUNT(DISTINCT GraphId) FROM MemoryDatabaseRelations').fetchone())
finally:
    db.close()
'@
[Convert]::ToBase64String($plain) | py -3 -c $inspect
if ($LASTEXITCODE -ne 0) { throw 'Inspection failed' }
```

