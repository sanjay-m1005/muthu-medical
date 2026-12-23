<#
.SYNOPSIS
  Safely exports local MUTHU MEDICAL SQL Server data (MuthuMedicalV3Db) and
  original storage box photographs into the git-ignored local-backup/ folder.
.DESCRIPTION
  Does NOT modify or delete your local database or images.
  Supports optional -R2PublicBaseUrl to rewrite /uploads/boxes/... paths
  when generating cloud-ready SQL insert statements.
#>
param(
    [string]$Server = ".\SQLEXPRESS",
    [string]$Database = "MuthuMedicalV3Db",
    [string]$OutputDir = "local-backup",
    [string]$R2PublicBaseUrl = ""
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$backupRoot = Join-Path $root $OutputDir
$photosOut = Join-Path $backupRoot "photos"
$uploadsSrc = Join-Path $root "backend\wwwroot\uploads\boxes"

New-Item -ItemType Directory -Force -Path $photosOut | Out-Null

# 1. Copy all local uploaded box photographs safely (untouched originals)
$copiedPhotos = @()
if (Test-Path $uploadsSrc) {
    Get-ChildItem -Path $uploadsSrc -File | Where-Object { $_.Name -ne ".gitkeep" } | ForEach-Object {
        Copy-Item -Path $_.FullName -Destination (Join-Path $photosOut $_.Name) -Force
        $copiedPhotos += $_.Name
    }
}

# 2. Read live SQL Server tables
$connStr = "Server=$Server;Database=$Database;Trusted_Connection=True;TrustServerCertificate=True;"
$conn = New-Object System.Data.SqlClient.SqlConnection $connStr
$conn.Open()

function Read-TableRows($sql) {
    $cmd = $conn.CreateCommand()
    $cmd.CommandText = $sql
    $reader = $cmd.ExecuteReader()
    $rows = @()
    while ($reader.Read()) {
        $obj = [ordered]@{}
        for ($i = 0; $i -lt $reader.FieldCount; $i++) {
            $name = $reader.GetName($i)
            $val = $reader.GetValue($i)
            if ($val -is [DBNull]) { $obj[$name] = $null }
            elseif ($val -is [DateTime]) { $obj[$name] = $val.ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ss.fffffffZ") }
            else { $obj[$name] = $val }
        }
        $rows += [pscustomobject]$obj
    }
    $reader.Close()
    return ,$rows
}

$users = Read-TableRows "SELECT UserId, Role, PasswordHash, UpdatedDate FROM Users ORDER BY UserId"
$categories = Read-TableRows "SELECT CategoryId, CategoryName, ImagePath, CreatedDate FROM Categories ORDER BY CategoryId"
$boxes = Read-TableRows "SELECT BoxId, BoxName, BoxImagePath, CreatedDate, UpdatedDate FROM StorageBoxes ORDER BY BoxId"
$medicines = Read-TableRows "SELECT MedicineId, MedicineName, BoxId, CategoryId, BrandName, Combination, Purpose, Quantity, CreatedDate, UpdatedDate FROM Medicines ORDER BY MedicineId"
$conn.Close()

# 3. Save JSON snapshot (strictly local, git-ignored)
$snapshot = [ordered]@{
    exportedAtUtc = (Get-Date).ToUniversalTime().ToString("o")
    sourceDatabase = "$Server -> $Database"
    counts = [ordered]@{
        users = $users.Count
        categories = $categories.Count
        storageBoxes = $boxes.Count
        medicines = $medicines.Count
        uploadedPhotos = $copiedPhotos.Count
    }
    uploadedPhotos = $copiedPhotos
    users = $users
    categories = $categories
    storageBoxes = $boxes
    medicines = $medicines
}
$jsonPath = Join-Path $backupRoot "data-snapshot.json"
$snapshot | ConvertTo-Json -Depth 6 | Set-Content -Path $jsonPath -Encoding UTF8

# 4. Generate Azure SQL compatible idempotent data-insert.sql
function Sql-Str($s) {
    if ($null -eq $s) { return "N''" }
    return "N'" + ($s.ToString().Replace("'", "''")) + "'"
}

$r2Base = $R2PublicBaseUrl.Trim().TrimEnd('/')
$lines = New-Object System.Collections.Generic.List[string]
$lines.Add("-- MUTHU MEDICAL Data Migration Script (generated from local $Database)")
$lines.Add("-- Run AFTER database/schema.sql (or backend startup migration) on your target EMPTY cloud database.")
$lines.Add("-- WARNING: Contains PBKDF2-hashed user passwords. Keep strictly private — NEVER commit to GitHub!")
$lines.Add("SET XACT_ABORT ON;")
$lines.Add("BEGIN TRANSACTION;")
$lines.Add("")

# Users
$lines.Add("SET IDENTITY_INSERT [Users] ON;")
foreach ($u in $users) {
    $lines.Add("IF NOT EXISTS (SELECT 1 FROM [Users] WHERE [Role] = $(Sql-Str $u.Role))")
    $lines.Add("  INSERT INTO [Users] ([UserId],[Role],[PasswordHash],[UpdatedDate]) VALUES ($($u.UserId), $(Sql-Str $u.Role), $(Sql-Str $u.PasswordHash), $(Sql-Str $u.UpdatedDate));")
}
$lines.Add("SET IDENTITY_INSERT [Users] OFF;")
$lines.Add("")

# Categories
$lines.Add("SET IDENTITY_INSERT [Categories] ON;")
foreach ($c in $categories) {
    $lines.Add("IF NOT EXISTS (SELECT 1 FROM [Categories] WHERE [CategoryId] = $($c.CategoryId))")
    $lines.Add("  INSERT INTO [Categories] ([CategoryId],[CategoryName],[ImagePath],[CreatedDate]) VALUES ($($c.CategoryId), $(Sql-Str $c.CategoryName), $(Sql-Str $c.ImagePath), $(Sql-Str $c.CreatedDate));")
}
$lines.Add("SET IDENTITY_INSERT [Categories] OFF;")
$lines.Add("")

# StorageBoxes (optionally rewriting /uploads/boxes/<file> -> <R2PublicBaseUrl>/boxes/<file>)
$lines.Add("SET IDENTITY_INSERT [StorageBoxes] ON;")
foreach ($b in $boxes) {
    $imgPath = $b.BoxImagePath
    if ($r2Base -and $imgPath -like "/uploads/boxes/*") {
        $fileName = [System.IO.Path]::GetFileName($imgPath)
        $imgPath = "$r2Base/boxes/$fileName"
    }
    $lines.Add("IF NOT EXISTS (SELECT 1 FROM [StorageBoxes] WHERE [BoxId] = $($b.BoxId))")
    $lines.Add("  INSERT INTO [StorageBoxes] ([BoxId],[BoxName],[BoxImagePath],[CreatedDate],[UpdatedDate]) VALUES ($($b.BoxId), $(Sql-Str $b.BoxName), $(Sql-Str $imgPath), $(Sql-Str $b.CreatedDate), $(Sql-Str $b.UpdatedDate));")
}
$lines.Add("SET IDENTITY_INSERT [StorageBoxes] OFF;")
$lines.Add("")

# Medicines
$lines.Add("SET IDENTITY_INSERT [Medicines] ON;")
foreach ($m in $medicines) {
    $lines.Add("IF NOT EXISTS (SELECT 1 FROM [Medicines] WHERE [MedicineId] = $($m.MedicineId))")
    $lines.Add("  INSERT INTO [Medicines] ([MedicineId],[MedicineName],[BoxId],[CategoryId],[BrandName],[Combination],[Purpose],[Quantity],[CreatedDate],[UpdatedDate]) VALUES ($($m.MedicineId), $(Sql-Str $m.MedicineName), $($m.BoxId), $($m.CategoryId), $(Sql-Str $m.BrandName), $(Sql-Str $m.Combination), $(Sql-Str $m.Purpose), $(Sql-Str $m.Quantity), $(Sql-Str $m.CreatedDate), $(Sql-Str $m.UpdatedDate));")
}
$lines.Add("SET IDENTITY_INSERT [Medicines] OFF;")
$lines.Add("")
$lines.Add("COMMIT TRANSACTION;")

$sqlPath = Join-Path $backupRoot "data-insert.sql"
$lines | Set-Content -Path $sqlPath -Encoding UTF8

Write-Host "EXPORT COMPLETE (git-ignored folder: $OutputDir/)" -ForegroundColor Green
Write-Host ("  Users          : {0}" -f $users.Count)
Write-Host ("  Categories     : {0}" -f $categories.Count)
Write-Host ("  StorageBoxes   : {0}" -f $boxes.Count)
Write-Host ("  Medicines      : {0}" -f $medicines.Count)
Write-Host ("  Box Photos     : {0} (copied to $OutputDir/photos/)" -f $copiedPhotos.Count)
Write-Host "  JSON Snapshot  : $jsonPath"
Write-Host "  SQL Script     : $sqlPath"
