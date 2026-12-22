#Requires -Version 5.1
param(
    [string]$BaseUrl = "http://localhost:8080/api/v1"
)
$ErrorActionPreference = "Continue"
$results = [System.Collections.ArrayList]::new()
$r = $null
$tokenA = $null
$tokenB = $null
$tokenOp = $null
$tenantIdA = $null
$productIdA = $null
$customerIdA = $null

function Record-Result {
    param([string]$Name, [int]$Expected, [int]$Actual, [string]$Detail = "")
    $pass   = ($Expected -eq $Actual)
    $status = if ($pass) { "PASS" } else { "FAIL" }
    [void]$results.Add([PSCustomObject]@{ Status=$status; Name=$Name; Expected=$Expected; Actual=$Actual; Detail=$Detail })
    $color = if ($pass) { "Green" } else { "Red" }
    Write-Host ("  [{0}] {1}  (expected={2} got={3}) {4}" -f $status, $Name, $Expected, $Actual, $Detail) -ForegroundColor $color
}

function Invoke-Api {
    param([string]$Method, [string]$Path, [hashtable]$Headers = @{}, [object]$Body = $null)
    $uri = $BaseUrl + $Path
    $reqHeaders = @{ "Content-Type" = "application/json" }
    foreach ($k in $Headers.Keys) { $reqHeaders[$k] = $Headers[$k] }
    $splat = @{ Method = $Method; Uri = $uri; Headers = $reqHeaders; ErrorAction = "Stop" }
    if ($null -ne $Body) { $splat["Body"] = ($Body | ConvertTo-Json -Depth 10 -Compress) }
    try {
        $resp = Invoke-WebRequest @splat -UseBasicParsing
        $parsed = $null
        try { $parsed = $resp.Content | ConvertFrom-Json } catch {}
        return @{ Status = [int]$resp.StatusCode; Body = $parsed }
    } catch {
        $ex = $_.Exception
        if ($ex -is [System.Net.WebException] -and $null -ne $ex.Response) {
            $httpResp = [System.Net.HttpWebResponse]$ex.Response
            $code = [int]$httpResp.StatusCode
            $parsed = $null
            try {
                $stream = $httpResp.GetResponseStream()
                $reader = New-Object System.IO.StreamReader($stream)
                $parsed = $reader.ReadToEnd() | ConvertFrom-Json
            } catch {}
            return @{ Status = $code; Body = $parsed }
        }
        # Compatibilidad con PowerShell 7+ (HttpResponseException / HttpResponseMessage)
        if ($null -ne $ex.Response -and $null -ne $ex.Response.StatusCode) {
            $code = [int]$ex.Response.StatusCode
            $rawBody = $null
            if ($null -ne $_.ErrorDetails -and -not [string]::IsNullOrWhiteSpace($_.ErrorDetails.Message)) {
                $rawBody = $_.ErrorDetails.Message
            } elseif ($null -ne $ex.Response.Content) {
                try { $rawBody = $ex.Response.Content.ReadAsStringAsync().GetAwaiter().GetResult() } catch {}
            }
            $parsed = $null
            if ($rawBody) {
                try { $parsed = $rawBody | ConvertFrom-Json } catch {}
            }
            return @{ Status = $code; Body = $parsed }
        }
        if ($null -ne $ex.StatusCode) { return @{ Status = [int]$ex.StatusCode; Body = $null } }
        Write-Host ("  [ERR] Network error on {0} {1}: {2}" -f $Method, $Path, $ex.Message) -ForegroundColor Magenta
        return @{ Status = 0; Body = $null }
    }
}

function Get-BodyValue {
    param([object]$Obj, [string[]]$Path)
    $cur = $Obj
    foreach ($seg in $Path) {
        if ($null -eq $cur) { return $null }
        try { $cur = $cur.$seg } catch { return $null }
    }
    return $cur
}

$rnd = ([System.Guid]::NewGuid().ToString("N").Substring(0, 8))
$emailA  = "admin-a-" + $rnd + "@empresa-a.test"
$subdomA = "empresa-a-" + $rnd
$emailB  = "admin-b-" + $rnd + "@empresa-b.test"
$subdomB = "empresa-b-" + $rnd
$emailOp = "operator-" + $rnd + "@empresa-a.test"
$skuDup  = "SKU-DUP-" + $rnd

Write-Host ""
Write-Host ("=== SMOKE TEST (run={0}) ===" -f $rnd) -ForegroundColor Cyan
Write-Host ("Base URL : {0}" -f $BaseUrl)
Write-Host ("Tenant A : {0}" -f $subdomA)
Write-Host ("Tenant B : {0}" -f $subdomB)
Write-Host ""
Write-Host "--- AUTENTICACION ---" -ForegroundColor Cyan

$r = Invoke-Api POST "/auth/register" -Body @{
    companyName = ("Empresa A " + $rnd); subdomain = $subdomA
    email = $emailA; fullName = "Admin A"; password = "Password123!"
}
Record-Result "Registrar empresa A" 201 $r.Status
$tokenA = Get-BodyValue $r.Body @("data","token")

$r = Invoke-Api POST "/auth/register" -Body @{
    companyName = ("Empresa B " + $rnd); subdomain = $subdomB
    email = $emailB; fullName = "Admin B"; password = "Password123!"
}
Record-Result "Registrar empresa B" 201 $r.Status
$tokenB = Get-BodyValue $r.Body @("data","token")

$r = Invoke-Api POST "/auth/login" -Body @{ email = $emailA; password = "Password123!" }
Record-Result "Login correcto" 200 $r.Status
$loginToken = Get-BodyValue $r.Body @("data","token")
if ($loginToken) { $tokenA = $loginToken }

$r = Invoke-Api POST "/auth/login" -Body @{ email = $emailA; password = "MalaClave!" }
Record-Result "Login contrasena mala" 401 $r.Status

$emailNoEx = "noexiste-" + $rnd + "-test@ejemplo.com"
$r = Invoke-Api POST "/auth/login" -Body @{ email = $emailNoEx; password = "cualquiera" }
Record-Result "Login correo inexistente" 401 $r.Status

$r = Invoke-Api GET "/products"
Record-Result "GET /products sin token" 401 $r.Status

if ($null -ne $tokenA) {
    $parts = $tokenA.Split(".")
    $payload = $parts[1]
    if ($payload[0] -eq "e") { $rep = "f" } else { $rep = "e" }
    $tampered = $rep + $payload.Substring(1)
    $badToken = $parts[0] + "." + $tampered + "." + $parts[2]
    $r = Invoke-Api GET "/products" -Headers @{ Authorization = ("Bearer " + $badToken) }
    Record-Result "GET /products token manipulado" 401 $r.Status
}

$r = Invoke-Api GET "/products" -Headers @{ Authorization = "Bearer esto.no.es.jwt" }
Record-Result "GET /products token basura" 401 $r.Status

Write-Host ""
Write-Host "--- AISLAMIENTO ---" -ForegroundColor Cyan

$r = Invoke-Api POST "/products" -Headers @{ Authorization = ("Bearer " + $tokenA) } -Body @{
    sku = ("SKU-A-" + $rnd); name = ("Producto A " + $rnd); price = 10.99; stock = 5
}
Record-Result "A crea producto" 201 $r.Status
$productIdA = Get-BodyValue $r.Body @("data","id")

$r = Invoke-Api GET "/products" -Headers @{ Authorization = ("Bearer " + $tokenB) }
Record-Result "B lista productos (200)" 200 $r.Status
$itemsB = Get-BodyValue $r.Body @("data","items")
$itemCount = if ($null -ne $itemsB) { @($itemsB).Count } else { 0 }
if ($itemCount -eq 0) {
    Record-Result "B lista productos vacio (sin datos de A)" 200 200 "(items=0)"
} else {
    Record-Result "B lista productos vacio (sin datos de A)" 200 999 ("FALLO: items=" + $itemCount)
}

if ($null -ne $productIdA) {
    $r = Invoke-Api GET ("/products/" + $productIdA) -Headers @{ Authorization = ("Bearer " + $tokenB) }
    Record-Result "B GET producto de A -> 404" 404 $r.Status
    $r = Invoke-Api PATCH ("/products/" + $productIdA) -Headers @{ Authorization = ("Bearer " + $tokenB) } -Body @{ name = "hack" }
    Record-Result "B PATCH producto de A -> 404" 404 $r.Status
    $r = Invoke-Api DELETE ("/products/" + $productIdA) -Headers @{ Authorization = ("Bearer " + $tokenB) }
    Record-Result "B DELETE producto de A -> 404" 404 $r.Status
}

$rMe = Invoke-Api GET "/auth/me" -Headers @{ Authorization = ("Bearer " + $tokenA) }
$tenantIdA = Get-BodyValue $rMe.Body @("data","tenantId")
if ($null -ne $tenantIdA) {
    $r = Invoke-Api GET "/products" -Headers @{ Authorization = ("Bearer " + $tokenB); "x-tenant-id" = $tenantIdA }
    Record-Result "B envia X-Tenant-ID de A con su token -> 403" 403 $r.Status
}

$r = Invoke-Api POST "/customers" -Headers @{ Authorization = ("Bearer " + $tokenA) } -Body @{
    name = ("Cliente A " + $rnd); email = ("cliente-" + $rnd + "-test@test.com")
}
Record-Result "A crea cliente" 201 $r.Status
$customerIdA = Get-BodyValue $r.Body @("data","id")

if ($null -ne $customerIdA) {
    $r = Invoke-Api GET ("/customers/" + $customerIdA) -Headers @{ Authorization = ("Bearer " + $tokenB) }
    Record-Result "B GET cliente de A -> 404" 404 $r.Status
    $r = Invoke-Api DELETE ("/customers/" + $customerIdA) -Headers @{ Authorization = ("Bearer " + $tokenB) }
    Record-Result "B DELETE cliente de A -> 404" 404 $r.Status
}

$r = Invoke-Api POST "/products" -Headers @{ Authorization = ("Bearer " + $tokenA) } -Body @{
    sku = $skuDup; name = "Dup 1"; price = 1.00
}
Record-Result "A crea producto (SKU unico, primer uso)" 201 $r.Status

$r = Invoke-Api POST "/products" -Headers @{ Authorization = ("Bearer " + $tokenA) } -Body @{
    sku = $skuDup; name = "Dup 2"; price = 2.00
}
Record-Result "SKU duplicado dentro de A -> 409" 409 $r.Status

$r = Invoke-Api POST "/products" -Headers @{ Authorization = ("Bearer " + $tokenB) } -Body @{
    sku = $skuDup; name = "Same SKU en B"; price = 3.00
}
Record-Result "Mismo SKU en B -> 201 (aislamiento OK)" 201 $r.Status

Write-Host ""
Write-Host "--- ROLES ---" -ForegroundColor Cyan

$r = Invoke-Api POST "/users" -Headers @{ Authorization = ("Bearer " + $tokenA) } -Body @{
    email = $emailOp; fullName = ("Operator " + $rnd); password = "Password123!"; role = "operator"
}
Record-Result "Admin crea usuario operator" 201 $r.Status

$r = Invoke-Api POST "/auth/login" -Body @{ email = $emailOp; password = "Password123!" }
Record-Result "Login operator" 200 $r.Status
$tokenOp = Get-BodyValue $r.Body @("data","token")

$r = Invoke-Api POST "/products" -Headers @{ Authorization = ("Bearer " + $tokenOp) } -Body @{
    sku = ("OP-SKU-" + $rnd); name = "Op Product"; price = 5.00
}
Record-Result "Operator crea producto -> 403" 403 $r.Status

if ($null -ne $customerIdA) {
    $r = Invoke-Api DELETE ("/customers/" + $customerIdA) -Headers @{ Authorization = ("Bearer " + $tokenOp) }
    Record-Result "Operator borra cliente -> 403" 403 $r.Status
}

$r = Invoke-Api GET "/products" -Headers @{ Authorization = ("Bearer " + $tokenOp) }
Record-Result "Operator lista productos -> 200" 200 $r.Status

$r = Invoke-Api PATCH "/tenants/me" -Headers @{ Authorization = ("Bearer " + $tokenOp) } -Body @{ name = "Hack" }
Record-Result "Operator PATCH /tenants/me -> 403" 403 $r.Status

$r = Invoke-Api PATCH "/tenants/me" -Headers @{ Authorization = ("Bearer " + $tokenA) } -Body @{
    name = ("Empresa A Updated " + $rnd)
}
Record-Result "Admin PATCH /tenants/me -> 200" 200 $r.Status

$r = Invoke-Api PATCH "/tenants/me" -Headers @{ Authorization = ("Bearer " + $tokenA) } -Body @{
    settings = @{
        branding   = @{ primaryColor = "azul"; secondaryColor = "#475569" }
        locale     = "es-EC"; currency = "USD"; timezone = "America/Guayaquil"
    }
}
Record-Result "PATCH /tenants/me color invalido -> 400" 400 $r.Status

Write-Host ""
Write-Host "--- SPRINT 2: NUEVOS CASOS ---" -ForegroundColor Cyan

# Logout con token (200)
$r = Invoke-Api POST "/auth/logout" -Headers @{ Authorization = ("Bearer " + $tokenA) }
Record-Result "Logout con token -> 200" 200 $r.Status

# Logout sin token (401)
$r = Invoke-Api POST "/auth/logout"
Record-Result "Logout sin token -> 401" 401 $r.Status

# GET /auth/tenants con token (200, lista con current)
$r = Invoke-Api GET "/auth/tenants" -Headers @{ Authorization = ("Bearer " + $tokenA) }
Record-Result "GET /auth/tenants -> 200" 200 $r.Status
$tenantsList = Get-BodyValue $r.Body @("data")
$tenantsCount = if ($null -ne $tenantsList) { @($tenantsList).Count } else { 0 }
if ($tenantsCount -ge 1) {
    Record-Result "GET /auth/tenants devuelve al menos 1 empresa" 200 200 ("(count=" + $tenantsCount + ")")
} else {
    Record-Result "GET /auth/tenants devuelve al menos 1 empresa" 200 999 "(FALLO: count=0)"
}

# GET /auth/tenants sin token (401)
$r = Invoke-Api GET "/auth/tenants"
Record-Result "GET /auth/tenants sin token -> 401" 401 $r.Status

# GET /products/not-a-uuid -> 400 JSON con status = "error"
$r = Invoke-Api GET "/products/not-a-uuid" -Headers @{ Authorization = ("Bearer " + $tokenA) }
Record-Result "GET /products/not-a-uuid -> 400 JSON" 400 $r.Status
$errStatus = ""
try { $errStatus = $r.Body.status } catch {}
if ($errStatus -eq "error") {
    Record-Result "ID invalido: body tiene status=error" 400 400 "(status=error)"
} else {
    Record-Result "ID invalido: body tiene status=error" 400 999 ("FALLO: status fue '" + $errStatus + "'")
}

# GET /products?page=abc -> 400 JSON
$r = Invoke-Api GET "/products?page=abc" -Headers @{ Authorization = ("Bearer " + $tokenA) }
Record-Result "GET /products?page=abc -> 400 JSON" 400 $r.Status

Write-Host ""
Write-Host "=== TABLA DE RESULTADOS ===" -ForegroundColor Cyan
$passCount = ($results | Where-Object { $_.Status -eq "PASS" }).Count
$failCount = ($results | Where-Object { $_.Status -eq "FAIL" }).Count
$results | Format-Table -AutoSize @(
    @{Label="Estado";   Expression={ $_.Status };   Width=6}
    @{Label="Caso";     Expression={ $_.Name };     Width=52}
    @{Label="Esperado"; Expression={ $_.Expected }; Width=9}
    @{Label="Obtenido"; Expression={ $_.Actual };   Width=9}
    @{Label="Detalle";  Expression={ $_.Detail };   Width=28}
)
$color = if ($failCount -eq 0) { "Green" } else { "Yellow" }
Write-Host ("Total: {0} PASS, {1} FAIL" -f $passCount, $failCount) -ForegroundColor $color
if ($failCount -gt 0) {
    Write-Host "FALLOS - revisar backend, NO ajustar la prueba para que pase." -ForegroundColor Red
    exit 1
} else {
    Write-Host "Todos los casos pasaron." -ForegroundColor Green
    exit 0
}