<#
.SYNOPSIS
    Kiem tra an toan cua media truoc khi deploy (L4).

.DESCRIPTION
    Sau su co mat video/anh demo cua 58 bai tap he thong (Dec 2026), canh bao khi:
      1. Nhanh co chua ban fix "moveToFolderKeepingName" (commit 98c8bc7) - nguyen nhan goc
         cua su co: file bi doi ten ngau nhien khi chuyen vao thung rac, nen reconcile() khong
         tim thay file va xoa lien ket cua bai tap.
      2. Co bao nhieu bai tap dang tro toi media ma khong co dong tuong ung trong media_files
         (media_files dang lech voi exercises).
      3. Co bao nhieu dong media_files dang ACTIVE nhung khong bai tap nao dung (se bien thanh
         ORPHANED va bi don).
      4. Co bao nhieu bai tap ACTIVE bi thieu video/anh (canh bao som).
      5. Migration V107 da chay chua (cot was_linked va linked_trash_retention_days).

.PARAMETER Strict
    Thoat voi ma loi (exit 1) khi phat hien van de. Mac dinh chi can bao.

.EXAMPLE
    .\scripts\check-media-safety.ps1
    .\scripts\check-media-safety.ps1 -Strict
#>
[CmdletBinding()]
param(
    [switch]$Strict
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$envFile = Join-Path $root ".env"

if (-not (Test-Path $envFile)) {
    Write-Host "[LOI] Khong tim thay file .env: $envFile" -ForegroundColor Red
    exit 1
}

# --- Doc thong tin ket noi tu .env ---
function Get-EnvValue([string]$name) {
    $line = Get-Content $envFile | Where-Object { $_ -match "^\s*$name\s*=" } | Select-Object -First 1
    if (-not $line) { return $null }
    return ($line -split '=', 2)[1].Trim().Trim('"').Trim("'")
}

$dbUser = Get-EnvValue "DB_USERNAME"
$dbPass = Get-EnvValue "DB_PASSWORD"
$dbName = Get-EnvValue "DB_NAME"
$dbHost = Get-EnvValue "DB_HOST"
$dbPort = Get-EnvValue "DB_PORT"

if (-not $dbUser -or -not $dbPass) {
    Write-Host "[LOI] .env thieu DB_USERNAME hoac DB_PASSWORD." -ForegroundColor Red
    exit 1
}
if (-not $dbName) { $dbName = "calishealth" }
if (-not $dbHost) { $dbHost = "localhost" }
if (-not $dbPort) { $dbPort = "3306" }

# --- Tim mysql client ---
$mysql = Get-Command mysql -ErrorAction SilentlyContinue
if (-not $mysql) {
    $candidates = @(
        "C:\Program Files\MySQL\MySQL Server 9.1\bin\mysql.exe",
        "C:\Program Files\MySQL\MySQL Server 8.4\bin\mysql.exe",
        "C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe",
        "C:\Program Files\MySQL\MySQL Workbench 8.0 CE\mysql.exe",
        "C:\xampp\mysql\bin\mysql.exe"
    ) | Where-Object { Test-Path $_ }
    if ($candidates) { $mysql = $candidates[0] }
}
if (-not $mysql) {
    Write-Host "[LOI] Khong tim thay mysql client. Cai dat MySQL Client hoac them vao PATH." -ForegroundColor Red
    exit 1
}

$env:MYSQL_PWD = $dbPass

# Ket qua cua mysql duoc giu lai nguyEN mang (khong bi PowerShell tach ra thanh tung dong),
# nen moi gia tri doc duoc bang chi so [0] ma luon dung.
function Invoke-Sql([string]$query) {
    $lines = @(& $mysql --default-character-set=utf8mb4 -h $dbHost -P $dbPort -u $dbUser -D $dbName -N -B -e $query 2>&1)
    if ($LASTEXITCODE -ne 0) {
        Write-Host "[LOI] Truy van that bai: $query" -ForegroundColor Red
        Write-Host ($lines -join [Environment]::NewLine) -ForegroundColor Red
        exit 1
    }
    return ,$lines
}

# Gia tri dau tien cua ket qua, chuyen ve int (0 khi khong co dong nao).
function Sql-Int([string]$query) {
    $rows = Invoke-Sql $query
    if ($rows.Count -eq 0) { return 0 }
    $value = 0
    if ([int]::TryParse(($rows[0] -split "`t")[0].Trim(), [ref]$value)) { return $value }
    return 0
}

$problems = 0
function Report([string]$level, [string]$message) {
    switch ($level) {
        "OK"   { Write-Host "[OK]   $message" -ForegroundColor Green }
        "WARN" { Write-Host "[WARN] $message" -ForegroundColor Yellow; $script:problems++ }
        "FAIL" { Write-Host "[FAIL] $message" -ForegroundColor Red;   $script:problems++ }
    }
}

Write-Host ""
Write-Host "=== KIEM TRA AN TOAN MEDIA (L4) ===" -ForegroundColor Cyan
Write-Host "Database: $dbUser@$dbHost`:$dbPort/$dbName"
Write-Host ""

# --- 1. Ban fix goc cua su co ---
Write-Host "[1] Ban fix doi ten file khi chuyen vao thung rac (commit 98c8bc7)"
Push-Location $root
try {
    git merge-base --is-ancestor 98c8bc7 HEAD 2>$null
    if ($LASTEXITCODE -eq 0) {
        Report "OK" "Commit 98c8bc7 co trong HEAD - rename giu ten khi move da duoc dung."
    } else {
        Report "FAIL" "Thiếu commit 98c8bc7 trong HEAD! File bi doi ten ngau nhien khi vao thung rac, nen reconcile() se xoa lien ket cua bai tap."
    }
} finally {
    Pop-Location
}
Write-Host ""

# --- 2. Co cot V107 chua ---
Write-Host "[2] Migration V107 (was_linked / linked_trash_retention_days)"
$cols = Sql-Int "SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = '$dbName' AND table_name = 'media_files' AND column_name = 'was_linked'"
if ($cols -gt 0) {
    Report "OK" "Cot media_files.was_linked da ton tai."
} else {
    Report "FAIL" "Chua co cot media_files.was_linked. Chay migrate (V107) truoc khi deploy."
}
$linkedCols = Sql-Int "SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = '$dbName' AND table_name = 'storage_settings' AND column_name = 'linked_trash_retention_days'"
if ($linkedCols -gt 0) {
    $linked = Invoke-Sql "SELECT linked_trash_retention_days FROM storage_settings WHERE id = 1"
    if ($linked.Count -gt 0) {
        Report "OK" "storage_settings.linked_trash_retention_days = $($linked[0]) ngay."
    } else {
        Report "WARN" "storage_settings khong co dong id = 1."
    }
} else {
    Report "FAIL" "Chua co cot storage_settings.linked_trash_retention_days. Chay migrate (V107)."
}
Write-Host ""

# --- 3. Media_files co khop voi exercises khong ---
Write-Host "[3] Lien khop giua media_files va exercises"
$orphanLinks = Sql-Int @"
SELECT COUNT(*) FROM exercises e
WHERE e.moderation_status <> 'DELETED'
  AND (e.video_url IS NOT NULL OR e.anatomy_image_url IS NOT NULL)
  AND NOT EXISTS (
      SELECT 1 FROM media_files m
      WHERE m.file_url = e.video_url OR m.file_url = e.anatomy_image_url
  )
"@
if ($orphanLinks -eq 0) {
    Report "OK" "Moi duong dan media cua bai tap deu co dong trong media_files."
} else {
    Report "FAIL" "$orphanLinks duong dan media cua bai tap khong co dong media_files tuong ung. Media co the bi dung nham."
}
Write-Host ""

# --- 4. Dong ACTIVE khong bai tap nao dung ---
Write-Host "[4] Dong media_files ACTIVE ma khong bai tap nao dung"
$unused = Sql-Int @"
SELECT COUNT(*) FROM media_files m
WHERE m.status = 'ACTIVE'
  AND m.category IS NOT NULL
  AND NOT EXISTS (
      SELECT 1 FROM exercises e
      WHERE e.moderation_status <> 'DELETED'
        AND (e.video_url = m.file_url OR e.anatomy_image_url = m.file_url)
  )
"@
if ($unused -eq 0) {
    Report "OK" "Khong co media ACTIVE nao bi bo ho."
} else {
    Report "WARN" "$unused dong media ACTIVE khong bai tap nao dung. Chung se bien thanh ORPHANED va duoc dua vao thung rac."
}
Write-Host ""

# --- 5. Bai tap thieu media ---
Write-Host "[5] Bai tap ACTIVE thieu video demo / anh anatomy"
$noMedia = Sql-Int @"
SELECT COUNT(*) FROM exercises
WHERE moderation_status = 'ACTIVE'
  AND (video_url IS NULL OR anatomy_image_url IS NULL)
"@
if ($noMedia -eq 0) {
    Report "OK" "Moi bai tap ACTIVE deu co video va anh anatomy."
} else {
    Report "WARN" "$noMedia bai tap ACTIVE thieu video hoac anh anatomy."
}
Write-Host ""

# --- 6. Trang thai tong quan ---
Write-Host "[6] Trang thai media_files"
foreach ($row in (Invoke-Sql "SELECT status, COUNT(*) FROM media_files GROUP BY status")) {
    $parts = $row -split "`t"
    Write-Host ("       {0,-10} {1}" -f $parts[0], $parts[1])
}
Write-Host ""

# --- 7. Lan don gan nhat ---
Write-Host "[7] Lan don gan nhat"
foreach ($row in (Invoke-Sql "SELECT COALESCE(CAST(last_cleanup_at AS CHAR), 'chua chay'), last_cleanup_freed_bytes FROM storage_settings WHERE id = 1")) {
    $parts = $row -split "`t"
    Write-Host ("       Lan don gan nhat: {0}   (freed bytes: {1})" -f $parts[0], $parts[1])
}
Write-Host ""

if ($problems -eq 0) {
    Write-Host "=== KHONG CO VAN DE ===" -ForegroundColor Green
    exit 0
}
Write-Host "=== $problems VAN DE CAN XEM LAI ===" -ForegroundColor Yellow
if ($Strict) { exit 1 }
exit 0
