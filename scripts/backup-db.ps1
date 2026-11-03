# Script de Backup para Windows PowerShell
$ErrorActionPreference = "Stop"

$ProjectRoot = Resolve-Path "$PSScriptRoot\.."
$BackupDir = Join-Path $ProjectRoot "backups"

if (-not (Test-Path $BackupDir)) {
    New-Item -ItemType Directory -Path $BackupDir -Force | Out-Null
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
    Write-Error "Error: La variable DIRECT_URL no está configurada ni en el entorno ni en .env.local / .env"
    exit 1
}

$Timestamp = Get-Date -Format "yyyy-MM-dd_HHmm"
$BackupFile = Join-Path $BackupDir "nomina_backup_$Timestamp.sql"

Write-Host "========================================================" -ForegroundColor Cyan
Write-Host "Iniciando Backup de Base de Datos (Neon PostgreSQL)" -ForegroundColor Cyan
Write-Host "Destino: $BackupFile" -ForegroundColor Cyan
Write-Host "========================================================" -ForegroundColor Cyan

& pg_dump "$DirectUrl" --clean --if-exists --no-owner --no-privileges --quote-all-identifiers --file="$BackupFile"

if ($LASTEXITCODE -eq 0 -and (Test-Path $BackupFile)) {
    $Size = (Get-Item $BackupFile).Length / 1KB
    Write-Host "========================================================" -ForegroundColor Green
    Write-Host "Backup completado exitosamente!" -ForegroundColor Green
    Write-Host "Archivo generado: $BackupFile" -ForegroundColor Green
    Write-Host ("Tamano: {0:N2} KB" -f $Size) -ForegroundColor Green
    Write-Host "========================================================" -ForegroundColor Green
} else {
    Write-Error "Fallo la ejecucion de pg_dump."
}
