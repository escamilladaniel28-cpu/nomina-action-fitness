# Script de Restauracion para Windows PowerShell
$ErrorActionPreference = "Stop"

$ProjectRoot = Resolve-Path "$PSScriptRoot\.."
$BackupDir = Join-Path $ProjectRoot "backups"

if (-not (Test-Path $BackupDir)) {
    Write-Error "Error: La carpeta '$BackupDir' no existe."
    exit 1
}

$DirectUrl = $env:DIRECT_URL

if (-not $DirectUrl) {
    $EnvFiles = @(Join-Path $ProjectRoot ".env.local", Join-Path $ProjectRoot ".env")
    foreach ($File in $EnvFiles) {
        if (Test-Path $File) {
            $Match = Get-Content $File | Where-Object { $_ -match '^DIRECT_URL=' } | Select-Object -First 1
            if ($Match) {
                $DirectUrl = ($Match -replace '^DIRECT_URL=', '').Trim().Trim('"').Trim("'")
                break
            }
        }
    }
}

if (-not $DirectUrl) {
    Write-Error "Error: La variable DIRECT_URL no esta configurada ni en el entorno ni en .env.local / .env"
    exit 1
}

$LatestBackup = Get-ChildItem -Path $BackupDir -Filter "*.sql" | Sort-Object LastWriteTime -Descending | Select-Object -First 1

if (-not $LatestBackup) {
    Write-Error "Error: No se encontraron archivos de backup (.sql) en '$BackupDir'."
    exit 1
}

Write-Host "========================================================" -ForegroundColor Yellow
Write-Host "ADVERTENCIA DE SEGURIDAD - RESTAURACION DE BASE DE DATOS" -ForegroundColor Yellow
Write-Host "========================================================" -ForegroundColor Yellow
Write-Host "Se restaurara la base de datos usando el archivo mas reciente:"
Write-Host "Archivo: $($LatestBackup.Name)" -ForegroundColor Cyan
Write-Host "Ruta: $($LatestBackup.FullName)" -ForegroundColor Gray
Write-Host ""
$Confirm = Read-Host "Estas seguro de continuar? (escribe 'si' para confirmar)"

if ($Confirm -ne "si" -and $Confirm -ne "SI") {
    Write-Host "Operacion cancelada por el usuario." -ForegroundColor Yellow
    exit 0
}

Write-Host "Restaurando base de datos con psql..." -ForegroundColor Cyan
& psql "$DirectUrl" -f "$($LatestBackup.FullName)"

if ($LASTEXITCODE -eq 0) {
    Write-Host "========================================================" -ForegroundColor Green
    Write-Host "Base de datos restaurada exitosamente desde $($LatestBackup.Name)" -ForegroundColor Green
    Write-Host "========================================================" -ForegroundColor Green
} else {
    Write-Error "Fallo la ejecucion de psql durante la restauracion."
}
