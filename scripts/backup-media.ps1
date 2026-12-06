<#
.SYNOPSIS
    Sao luu du lieu media truoc khi deploy hoac chay job don dep (L4).

.DESCRIPTION
    Luu bang media_files va exercises (ke ca duong dan video/anh) vao mot file SQL.
    Khoi phuc duoc bang:
        mysql -u <user> -p <db> < file-backup.sql

    File backup duoc dat ten theo ngay, nen cac ban cu duoc giu lai. Script giu lai
    $KeepDays ban cu (mac dinh 14 ngay) va xoa cac ban cu hon.

.PARAMETER KeepDays
    So ngay giu lai cac ban backup cu. Mac dinh 14.

.EXAMPLE
    .\scripts\backup-media.ps1
    .\scripts\backup-media.ps1 -KeepDays 30
#>
[CmdletBinding()]
param(
    [int]$KeepDays = 14
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$envFile = Join-Path $root ".env"
$backupDir = Join-Path $root "backups"

if (-not (Test-Path $envFile)) {
    Write-Host "[LOI] Khong tim thay file .env: $envFile" -ForegroundColor Red
    exit 1
}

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
    Write-Host "[LOI] Khong tim thay mysql client." -ForegroundColor Red
    exit 1
}

if (-not (Test-Path $backupDir)) {
    New-Item -ItemType Directory -Path $backupDir | Out-Null
}

$stamp = Get-Date -Format "yyyyMMdd-HHmmss"
$outFile = Join-Path $backupDir "media-backup-$stamp.sql"

$env:MYSQL_PWD = $dbPass
Write-Host "Dang sao luu media_files va exercises vao: $outFile"

$query = @"
-- Backup media cua CalisHealth, sinh luc $stamp
-- Khoi phuc: mysql -u <user> -p <db> < file nay
SET NAMES utf8mb4;
SELECT 'media_files' AS bang;
SELECT * FROM media_files;
SELECT 'exercises' AS bang;
SELECT * FROM exercises;
SELECT 'storage_settings' AS bang;
SELECT * FROM storage_settings;
"@

$query | & $mysql --default-character-set=utf8mb4 -h $dbHost -P $dbPort -u $dbUser -D $dbName -N -B 2>&1 |
    Out-File -FilePath $outFile -Encoding utf8

if ($LASTEXITCODE -ne 0) {
    Write-Host "[LOI] Sao luu that bai." -ForegroundColor Red
    exit 1
}

$size = [math]::Round((Get-Item $outFile).Length / 1KB, 1)
Write-Host "[OK] Da sao luu ($size KB): $outFile" -ForegroundColor Green

# Xoa cac ban backup cu hon $KeepDays ngay
$cutoff = (Get-Date).AddDays(-$KeepDays)
Get-ChildItem $backupDir -Filter "media-backup-*.sql" -ErrorAction SilentlyContinue |
    Where-Object { $_.LastWriteTime -lt $cutoff } |
    ForEach-Object {
        Remove-Item $_.FullName -Force
        Write-Host "[DON] Xoa ban backup cu: $($_.Name)"
    }

Write-Host ""
Write-Host "Khoi phuc duoc bang:" -ForegroundColor Cyan
Write-Host "  mysql -u $dbUser -p $dbName < `"$outFile`""
