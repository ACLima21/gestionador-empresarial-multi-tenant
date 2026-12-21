#Requires -Version 5.1
param(
    [ValidateSet("Seed", "Backup")]
    [string]$Mode = "Seed",
    [string]$Container = "gestionador-db",
    [string]$DbUser = "gestionador",
    [string]$DbName = "gestionador",
    [string]$SqlFile = ""
)

$ErrorActionPreference = "Stop"

if ([string]::IsNullOrWhiteSpace($SqlFile)) {
    $SqlFile = if ($Mode -eq "Seed") {
        "backend/scripts/seed-demo.sql"
    } else {
        "docs/database/backup-demo.sql"
    }
}

if (-not (Test-Path $SqlFile)) {
    Write-Error ("No se encontró el archivo SQL: {0}" -f $SqlFile)
    exit 1
}

Write-Host ("Cargando '{0}' en '{1}' ({2})..." -f $SqlFile, $Container, $DbName) -ForegroundColor Cyan
Get-Content -Raw -Encoding UTF8 $SqlFile | docker exec -i $Container psql -v ON_ERROR_STOP=1 -U $DbUser -d $DbName

if ($LASTEXITCODE -ne 0) {
    Write-Error "Error al ejecutar el script SQL. Verifica que '$Container' esté saludable y las migraciones aplicadas."
    exit 1
}

Write-Host "Base de datos cargada correctamente." -ForegroundColor Green
