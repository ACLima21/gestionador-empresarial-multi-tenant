#Requires -Version 5.1
param(
    [string]$Container = "gestionador-db",
    [string]$DbUser = "gestionador",
    [string]$DbName = "gestionador",
    [string]$OutputPath = "docs/database/backup-latest.sql"
)

$ErrorActionPreference = "Stop"

$dir = Split-Path -Parent $OutputPath
if ($dir -and -not (Test-Path $dir)) {
    New-Item -ItemType Directory -Force -Path $dir | Out-Null
}

Write-Host ("Generando respaldo pg_dump desde '{0}' ({1})..." -f $Container, $DbName) -ForegroundColor Cyan
docker exec $Container pg_dump -U $DbUser -d $DbName --clean --if-exists --no-owner --no-privileges | Out-File -FilePath $OutputPath -Encoding utf8

if ($LASTEXITCODE -ne 0) {
    Write-Error "No se pudo generar el respaldo. Verifica que Docker y el contenedor '$Container' estén en ejecución."
    exit 1
}

Write-Host ("Respaldo guardado correctamente en: {0}" -f $OutputPath) -ForegroundColor Green
