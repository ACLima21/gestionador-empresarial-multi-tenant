# Casos de Prueba y Evidencias — Sprint 2 (S2-10 / S2-12)

| Campo | Valor |
|---|---|
| **Proyecto** | Gestionador Empresarial Multi-Tenant |
| **Repositorio** | `ACLima21/gestionador-empresarial-multi-tenant` |
| **Sprint** | Sprint 2 — Autenticación y contexto de empresa |
| **Tareas cubiertas** | `S2-10` (pruebas de autenticación, autorización y aislamiento) y `S2-12` (verificación de integración local y revisión de PR) |
| **Rama de trabajo QA** | `test/qa-sprint2-auth-multitenant` |
| **Rama base de integración** | `origin/develop` (`b7d224e`) |
| **Fecha de ejecución** | `2026-12-16` |
| **Responsable QA / Tester** | Zambrano |
| **Estado** | Ejecutado en sandbox limpio; pendiente de merge y regresión final en `develop` |

> Este documento registra la batería real de pruebas ejecutada sobre un sandbox temporal fuera de OneDrive, combinando los PRs activos del Sprint 2 sin modificar el repositorio principal. Las evidencias crudas se conservaron fuera del repositorio; aquí se resumen comandos, conteos y respuestas HTTP exactas sin exponer secretos reales.

---

## 1. Contexto y entorno de ejecución

### 1.1 Estrategia de integración en sandbox

Se creó un worktree desacoplado temporal en `C:\Temp\qa-sprint2-sandbox` a partir de `origin/develop` (`b7d224e`). Dentro del sandbox se fusionaron temporalmente las ramas de los PRs activos del Sprint 2, en el orden indicado, sin hacer commits ni cambios en el repositorio principal de OneDrive.

| Orden | PR | Rama fusionada | Commit de merge en sandbox | Estrategia | Archivos modificados | Conflictos |
|---:|---|---|---|---|---:|---|
| 1 | `#14` | `origin/feature/backend-auth-tenant-context` | `8689ae5` | `ort` | 29 (`+2073 / -168`) | Ninguno |
| 2 | `#13` | `origin/feature/db-sprint2-migrations` | `39ced05` | `ort` | 5 (`+507 / -69`) | Ninguno |
| 3 | `#12` | `origin/feature/auth-forms-ui` (incluye commits del PR `#10`) | `79c7190` | `ort` | 33 (`+3157 / -345`) | Ninguno |

El PR `#10` (`origin/feature/frontend-auth-session`) está contenido en la línea de historial del PR `#12`: es ancestro directo de `origin/feature/auth-forms-ui`. El PR `#11` (`origin/docs/backend2-architectureAPI`) es documental y no se fusionó en el sandbox de ejecución; su contenido se revisó por separado para la validación de alineación documental.

### 1.2 Entorno verificado

| Componente | Versión / configuración verificada |
|---|---|
| Docker | `29.1.3` |
| PostgreSQL | `16.16` (imagen `postgres:16`, contenedor `gestionador-db`, `127.0.0.1:5432:5432`, credenciales locales de `.env.example`) |
| Red Docker del sandbox | `qa-sprint2-sandbox_default` |
| Rust | `1.90.0` (`rustc 1.90.0`, `cargo 1.90.0`) en imagen `rust:1.90-bookworm` |
| Node.js | `v24.11.1` |
| npm | `11.6.2` |
| Vite | `8.4.0` |
| Vitest | `5.1.2` |
| Navegador / E2E | No se ejecutó suite E2E en navegador; la verificación frontend fue por lint, build y Vitest |

### 1.3 Datos de prueba y manejo de secretos

- Se usaron datos sintéticos de QA (`qa-*@qa.test`, empresas `QA Empresa A/B/C`, SKU `QA-SKU-*`).
- El `JWT_SECRET` usado en el sandbox fue un valor sintético local de prueba, nunca un secreto real; no se documenta.
- Los JWT emitidos durante las pruebas se omiten o sustituyen por `<JWT omitido>` en las evidencias.
- El archivo `.env` temporal solo existió dentro del sandbox y fue eliminado junto con este.

---

## 2. Matriz de casos de prueba del Sprint 2

| ID | Módulo / Flujo | Escenario probado | Precondición / Entrada | Resultado esperado | Resultado obtenido | Estado |
|---|---|---|---|---|---|---|
| `TC-S2-01` | Autenticación / Registro | Registro de empresa y administrador | `POST /api/v1/auth/register` con `companyName`, `subdomain`, `fullName`, `email` y `password` sintéticos | `201` con JWT, usuario `admin` y tenant activo | `201`; usuario `9fd7ae42-4a08-47c9-ad04-bd92930daa04`, tenant `382dc6e5-85a0-4573-b7e8-808a36c0a469`, rol `admin`, `expiresIn=28800` | Aprobado |
| `TC-S2-02` | Autenticación / Login | Inicio de sesión válido | `POST /api/v1/auth/login` con correo y contraseña registrados | `200` con Bearer JWT, usuario y tenant de la empresa | `200`; `tokenType="Bearer"`, `expiresIn=28800`, mismo usuario/tenant, mensaje `Inicio de sesión exitoso` | Aprobado |
| `TC-S2-03` | Autenticación / Login | Contraseña incorrecta | `POST /api/v1/auth/login` con correo existente y contraseña inválida | `401` | `401` (smoke test: `Login contrasena mala`) | Aprobado |
| `TC-S2-04` | Autenticación / Login | Correo inexistente | `POST /api/v1/auth/login` con correo no registrado | `401` | `401` (smoke test: `Login correo inexistente`) | Aprobado |
| `TC-S2-05` | Autenticación / Sesión | Consulta de identidad autenticada | `GET /api/v1/auth/me` con Bearer JWT válido | `200` con `id`, `email`, `fullName`, `role` y `tenantId` | `200`; devuelve el usuario y tenant esperados del token | Aprobado |
| `TC-S2-06` | Autenticación / Sesión | `/auth/me` sin token | `GET /api/v1/auth/me` sin cabecera `Authorization` | `401` | `401` (smoke test: `GET /products sin token` y ruta protegida equivalente) | Aprobado |
| `TC-S2-07` | Autenticación / Sesión | Token manipulado o basura | `GET` protegido con JWT alterado y con token no válido | `401` en ambos casos | `401` en `token manipulado` y `token basura` (smoke test) | Aprobado |
| `TC-S2-08` | Autenticación / Logout | Cierre de sesión con token válido | `POST /api/v1/auth/logout` con Bearer JWT válido | `200` con `data: null` y mensaje de sesión cerrada | `200`; mensaje: `Sesión cerrada en el cliente. El token seguirá siendo válido hasta su expiración; descártalo.` | Aprobado |
| `TC-S2-09` | Autenticación / Logout | Reutilización inmediata del JWT tras logout | Reusar el mismo token de `TC-S2-08` en `GET /api/v1/auth/me` | Comportamiento stateless: el token sigue siendo aceptado hasta `exp` | `200` con el mismo usuario y tenant; confirma que no hay revocación en servidor | Aprobado con observación (`OBS-S2-01`) |
| `TC-S2-10` | Autenticación / Logout | Logout sin token | `POST /api/v1/auth/logout` sin cabecera de autorización | `401` | `401` (smoke test: `Logout sin token`) | Aprobado |
| `TC-S2-11` | Multi-tenant / Membresías | Listado de empresas del usuario | Usuario A vinculado a Empresa A (`admin`) y Empresa B (`operator`); `GET /api/v1/auth/tenants` | `200` con dos empresas e indicador `current: true/false` | `200`; Empresa A `current:true` rol `admin`; Empresa B `current:false` rol `operator` | Aprobado |
| `TC-S2-12` | Multi-tenant / Login | Login multiempresa sin `tenantId` | Usuario A con dos membresías; `POST /api/v1/auth/login` sin `tenantId` | `400` con `data: TenantSummary[]` de las empresas disponibles | `400`; `data` contiene `QA Empresa A` (`admin`) y `QA Empresa B` (`operator`); mensaje `Perteneces a varias empresas: indica tenantId` | Aprobado |
| `TC-S2-13` | Multi-tenant / Login | Login con `tenantId` de empresa ajena | `POST /api/v1/auth/login` de usuario A con `tenantId` de Empresa C (sin membresía) | `403`; no emite token | `403`; `{"code":403,"data":null,"message":"No tienes acceso a esa empresa","status":"error"}` | Aprobado |
| `TC-S2-14` | Multi-tenant / Login | Login con segunda empresa autorizada | `POST /api/v1/auth/login` de usuario A con `tenantId` de Empresa B (`operator`) | `200` con token contextualizado en Empresa B y rol `operator` | `200`; usuario con `role:"operator"` y `tenantId` de Empresa B | Aprobado |
| `TC-S2-15` | Multi-tenant / Suplantación | `X-Tenant-ID` ajeno en `/products` | Token de Empresa A + cabecera `X-Tenant-ID` de Empresa B en `GET /api/v1/products` | `403` sin datos de B | `403`; `El tenant solicitado no coincide con tu sesión` | Aprobado |
| `TC-S2-16` | Multi-tenant / Suplantación | `X-Tenant-ID` ajeno en `/tenants/me` | Token de Empresa A + cabecera `X-Tenant-ID` de Empresa B en `GET /api/v1/tenants/me` | `403` | `403`; mismo mensaje de rechazo | Aprobado |
| `TC-S2-17` | Aislamiento / Productos | Empresa B intenta leer producto de Empresa A | Producto A `cc4dd0cb-6a2e-427b-9cca-bfa999fb6cab`; `GET /products/{id}` con token B | `404` sin revelar datos de A | `404`; `Producto no encontrado` | Aprobado |
| `TC-S2-18` | Aislamiento / Productos | Empresa B intenta modificar producto de Empresa A | `PATCH /products/{idA}` con token B y cambios `name`/`price` | `404`; no modifica el registro | `404`; `Producto no encontrado` | Aprobado |
| `TC-S2-19` | Aislamiento / Productos | Empresa B intenta eliminar producto de Empresa A | `DELETE /products/{idA}` con token B | `404`; no elimina el registro | `404`; `Producto no encontrado` | Aprobado |
| `TC-S2-20` | Aislamiento / Clientes | Empresa B intenta leer cliente de Empresa A | Cliente A `0452bf95-1d99-4293-b195-83561e3f702d`; `GET /customers/{id}` con token B | `404` sin revelar datos de A | `404`; `Cliente no encontrado` | Aprobado |
| `TC-S2-21` | Aislamiento / Clientes | Empresa B intenta modificar cliente de Empresa A | `PATCH /customers/{idA}` con token B | `404`; no modifica el registro | `404`; `Cliente no encontrado` | Aprobado |
| `TC-S2-22` | Aislamiento / Clientes | Empresa B intenta eliminar cliente de Empresa A | `DELETE /customers/{idA}` con token B | `404`; no elimina el registro | `404`; `Cliente no encontrado` | Aprobado |
| `TC-S2-23` | Aislamiento / Integridad | Producto de Empresa A permanece intacto | Tras los 3 intentos de B, `GET /products/{idA}` con token A | `200` con `Producto Original A`, precio `25.5`, stock `7` | `200`; producto sin cambios | Aprobado |
| `TC-S2-24` | Aislamiento / Integridad | Cliente de Empresa A permanece intacto | Tras los 3 intentos de B, `GET /customers/{idA}` con token A | `200` con `Cliente Original A`, email y teléfono originales | `200`; cliente sin cambios y `updatedAt` original | Aprobado |
| `TC-S2-25` | Validación / Rutas | UUID inválido en ruta | `GET /api/v1/products/no-es-uuid` con token válido | `400` en JSON estructurado | `400`; `{"code":400,"data":null,"message":"Identificador inválido","status":"error"}` | Aprobado |
| `TC-S2-26` | Validación / Método HTTP | Método no permitido en `/auth/me` | `DELETE /api/v1/auth/me` con token válido | `405` en JSON estructurado | `405`; `{"code":405,"data":null,"message":"Método no permitido","status":"error"}` | Aprobado |
| `TC-S2-27` | Base de Datos / Migraciones | Aplicación reproducible de migraciones SQLx | Base limpia `qa_verify`; ejecutar `0001_init.sql` y `0002_constraints_format.sql` | Ambas migraciones terminan sin error y crean las restricciones esperadas | `0001` exit `0` (8 CREATE TABLE/INDEX); `0002` exit `0` (3 ALTER TABLE); restricciones `tenants_subdomain_check`, `tenants_name_check`, `users_fullname_check` presentes | Aprobado |
| `TC-S2-28` | Base de Datos / Restricciones | Verificación de integridad y rollback | `backend/scripts/db-verify.sql` contra `qa_verify` con `ON_ERROR_STOP=1` | 16 comprobaciones OK dentro de transacción y `ROLLBACK` final sin persistir datos | Exit `0`; 16 avisos `NOTICE: OK`, `DO` y `ROLLBACK` | Aprobado (16/16) |
| `TC-S2-29` | Backend / Arranque y salud | Migraciones automáticas y healthcheck | Backend en contenedor con `DATABASE_URL` a `db:5432/gestionador`; `GET /api/v1/health` | Migraciones 1 y 2 aplicadas; `200` con `database` y `service` en `up` | `_sqlx_migrations`: versión 1 `init` y versión 2 `constraints format` con `success=t`; health `200` con `{"database":"up","service":"up"}` | Aprobado |
| `TC-S2-30` | Backend / Toolchain | Compatibilidad con versión mínima de Rust documentada | Compilar con `rust:1.86-bookworm` según README (`Rust 1.85 o superior`) | Compilación compatible sin errores de MSRV | Falla exit `101`: `home@0.5.12`, `icu_*@2.4.0` y `time@0.3.55` exigen `1.88`; `uuid@1.29.3` exige `1.89` | Falla de documentación/MSRV (`DEF-S2-01`) |
| `TC-S2-31` | Backend / Compilación | `cargo check --all-targets` con toolchain compatible | `rust:1.90-bookworm` (rustc/cargo `1.90.0`) sobre backend fusionado | Exit `0` sin errores ni warnings | Exit `0` en `42.98 s`; 0 errores, 0 warnings | Aprobado |
| `TC-S2-32` | Backend / Pruebas automatizadas | Suite completa `cargo test` contra PostgreSQL real | `DATABASE_URL=postgres://gestionador:gestionador@db:5432/gestionador` | Unitarios + integración `#[sqlx::test]` en verde | `18` unitarios + `32` integración = `50 passed, 0 failed`; 0 doc-tests | Aprobado (50/50) |
| `TC-S2-33` | Frontend / Dependencias y lint | `npm ci` y `npm run lint` | `frontend/` en sandbox con Node `v24.11.1` y npm `11.6.2` | Instalación reproducible y lint sin errores | `npm ci` exit `0`: 155 paquetes, 0 vulnerabilidades, warnings `EBADENGINE` (`OBS-S2-02`); `oxlint` exit `0` sin hallazgos | Aprobado con observación (`OBS-S2-02`) |
| `TC-S2-34` | Frontend / Build | Compilación de producción | `npm run build` (`tsc -b && vite build`) | Exit `0` y artefactos en `dist/` | Exit `0`; Vite `8.4.0`, 2272 módulos, `dist/index.html`, CSS `25.74 kB`, JS `369.39 kB`, `3.17 s` | Aprobado |
| `TC-S2-35` | Frontend / Pruebas automatizadas | Vitest de rutas, sesión, API y validación | `npm test` (`vitest run`) | Todos los archivos y pruebas en verde | `5` archivos passed, `19` tests passed, `0` failed; cubre `RouteGuards.test.tsx`, `authStore.test.ts`, `api.test.ts`, `apiError.test.ts` y `authValidation.test.ts` | Aprobado (5/5 archivos, 19/19 tests) |
| `TC-S2-36` | QA / Smoke test integral | Batería `smoke-test.ps1` contra API viva | Backend en `http://localhost:8080/api/v1`; PowerShell `7.6.11` | Todos los casos PASS | `36 PASS, 1 FAIL`; único fallo es falso negativo del script en `ID invalido` (`DEF-S2-02`); el backend devuelve realmente `400` con `status:"error"` | Aprobado con defecto de tooling (`DEF-S2-02`) |

---

## 3. Evidencias reales de ejecución

> Los logs crudos de la ejecución se conservaron en `C:\Temp\qa-sprint2-logs\` fuera del repositorio. No se copiaron archivos temporales ni logs al repositorio.

### 3.1 Sandbox y merges temporales

```powershell
git worktree add --detach C:\Temp\qa-sprint2-sandbox origin/develop
git -C C:\Temp\qa-sprint2-sandbox merge --no-edit origin/feature/backend-auth-tenant-context
# Merge made by the 'ort' strategy. -> 8689ae5
git -C C:\Temp\qa-sprint2-sandbox merge --no-edit origin/feature/db-sprint2-migrations
# Merge made by the 'ort' strategy. -> 39ced05
git -C C:\Temp\qa-sprint2-sandbox merge --no-edit origin/feature/auth-forms-ui
# Merge made by the 'ort' strategy. -> 79c7190
```

Resultado: los tres merges terminaron con exit `0` y sin conflictos.

### 3.2 Base de datos y migraciones

```powershell
Copy-Item C:\Temp\qa-sprint2-sandbox\.env.example C:\Temp\qa-sprint2-sandbox\.env
docker compose -f C:\Temp\qa-sprint2-sandbox\docker-compose.yml --project-directory C:\Temp\qa-sprint2-sandbox up -d db
docker inspect --format '{{.State.Health.Status}}' gestionador-db
```

Resultado: red `qa-sprint2-sandbox_default`, volumen `qa-sprint2-sandbox_pgdata`, contenedor `gestionador-db` (`postgres:16`) en estado `healthy`; PostgreSQL `16.16`; base `gestionador`, usuario `gestionador`.

```powershell
# Base limpia qa_verify
psql -v ON_ERROR_STOP=1 -U gestionador -d qa_verify -f 0001_init.sql   # exit 0: 8 CREATE TABLE/INDEX
psql -v ON_ERROR_STOP=1 -U gestionador -d qa_verify -f 0002_constraints_format.sql # exit 0: 3 ALTER TABLE
psql -v ON_ERROR_STOP=1 -U gestionador -d qa_verify -f db-verify.sql   # exit 0: 16 NOTICE OK + DO + ROLLBACK
```

Restricciones verificadas en `pg_constraint`: `tenants_subdomain_check`, `tenants_name_check`, `users_fullname_check`.

Checks OK de `db-verify.sql` (16/16):

```text
rol invalido rechazado; plan invalido rechazado; status invalido rechazado;
nombre de empresa vacio rechazado; subdomain con formato invalido rechazado;
full_name vacio rechazado; email con mayusculas rechazado;
subdomain duplicado rechazado; email duplicado rechazado;
SKU duplicado en mismo tenant rechazado; mismo SKU en tenant diferente permitido;
membresia duplicada rechazada; FK usuario inexistente rechazada;
precio negativo rechazado; stock negativo rechazado;
borrar tenant elimina en cascada memberships, customers y products
```

### 3.3 Backend Rust en Docker

```powershell
# Toolchain documentada como mínima (falla por MSRV)
docker run --rm ... rust:1.86-bookworm sh -c "rustc --version && cargo check --all-targets"
# rustc 1.86.0 (05f9846f8 2025-03-31)
# error: rustc 1.86.0 is not supported by the following packages:
#   home@0.5.12 requires rustc 1.88
#   icu_*@2.4.0 requires rustc 1.88
#   time@0.3.55 / time-core@0.1.9 / time-macros@0.2.32 requires rustc 1.88.0
#   uuid@1.29.3 requires rustc 1.89.0
# exit=101

# Toolchain compatible usada en la ejecución
docker run --rm ... rust:1.90-bookworm sh -c "rustc --version && cargo --version && cargo check --all-targets"
# rustc 1.90.0 (1159e78c4 2025-09-14)
# cargo 1.90.0 (840b83a10 2025-07-30)
# Finished `dev` profile [unoptimized + debuginfo] target(s) in 42.98s
# exit=0, sin warnings

docker run --rm ... -e DATABASE_URL=postgres://gestionador:gestionador@db:5432/gestionador \
  rust:1.90-bookworm sh -c "cargo test"
# running 18 tests  -> 18 passed; 0 failed
# running 0 tests   -> 0 passed; 0 failed
# running 32 tests  -> 32 passed; 0 failed (41.98s)
# running 0 tests   -> 0 passed; 0 failed
```

Conteo total backend: **50 passed, 0 failed** (`18` unitarios + `32` de integración `#[sqlx::test]` contra PostgreSQL real).

### 3.4 Frontend: instalación, lint, build y Vitest

```powershell
node --version   # v24.11.1
npm --version    # 11.6.2

npm ci
# npm warn EBADENGINE: jsdom@31.2.0 y w3c-xmlserializer@6.0.0 requieren Node
# ^22.22.2 || ^24.15.0 || >=26.0.0 (entorno actual v24.11.1)
# added 155 packages, audited 162 packages; found 0 vulnerabilities
# exit=0

npm run lint     # oxlint -> exit=0, sin salida
npm run build    # tsc -b && vite build -> exit=0
# vite v8.4.0: 2272 modules transformed
# dist/index.html 0.47 kB, CSS 25.74 kB, JS 369.39 kB, built in 3.17s

npm test         # vitest run -> exit=0
# Test Files  5 passed (5)
# Tests       19 passed (19)
# Duration    15.41s
```

Archivos de prueba que componen las 5 suites (19 tests):

- `RouteGuards.test.tsx`
- `authStore.test.ts`
- `api.test.ts`
- `apiError.test.ts`
- `authValidation.test.ts`

### 3.5 Smoke test integral

```powershell
& C:\Temp\qa-sprint2-sandbox\backend\scripts\smoke-test.ps1 -BaseUrl http://localhost:8080/api/v1
```

Resultado: **36 PASS, 1 FAIL**, exit `1`. El único FAIL fue:

```text
FAIL   ID invalido: body tiene status=error   (expected=400 got=999) FALLO: status fue ''
```

El backend sí devolvió `400`; el fallo es del script en PowerShell `7.6.11` (`DEF-S2-02`). Verificado directamente con `-SkipHttpErrorCheck`:

```json
HTTP 400
{"code":400,"data":null,"message":"Identificador inválido","status":"error"}
```

El smoke test cubrió además: registros A/B, login correcto/incorrecto, ausencia y manipulación de token, aislamiento de productos/clientes (`404`), suplantación `X-Tenant-ID` (`403`), SKU duplicado en el mismo tenant (`409`) y mismo SKU permitido en otro tenant (`201`), roles `operator` (`403` en creación/borrado/modificación de tenant y `200` en listado), validación de color de tenant (`400`), logout con/sin token (`200`/`401`), `GET /auth/tenants` (`200`/`401`) y validación de UUID/página (`400` JSON).

### 3.6 Seis pruebas manuales específicas del Sprint 2

Los JWT se sustituyen por `<JWT omitido>`; el resto de campos y mensajes corresponde a las respuestas reales capturadas.

#### Prueba 1 — Registro + Login + `/auth/me`

`POST /api/v1/auth/register` (`QA Empresa A`, `qa-alpha-141a82ed`, `Admin QA A`) → **HTTP 201**:

```json
{"status":"success","data":{"token":"<JWT omitido>","tokenType":"Bearer","expiresIn":28800,"user":{"id":"9fd7ae42-4a08-47c9-ad04-bd92930daa04","email":"qa-admin-a-141a82ed@qa.test","fullName":"Admin QA A","role":"admin","tenantId":"382dc6e5-85a0-4573-b7e8-808a36c0a469"},"tenant":{"id":"382dc6e5-85a0-4573-b7e8-808a36c0a469","name":"QA Empresa A","subdomain":"qa-alpha-141a82ed","plan":"basic","status":"active","settings":{"branding":{"primaryColor":"#2563eb","secondaryColor":"#475569","logoUrl":null},"locale":"es-EC","currency":"USD","timezone":"America/Guayaquil"}}},"message":"Empresa registrada con éxito"}
```

`POST /api/v1/auth/login` con `qa-admin-a-141a82ed@qa.test` y contraseña sintética → **HTTP 200**:

```json
{"status":"success","data":{"token":"<JWT omitido>","tokenType":"Bearer","expiresIn":28800,"user":{"id":"9fd7ae42-4a08-47c9-ad04-bd92930daa04","email":"qa-admin-a-141a82ed@qa.test","fullName":"Admin QA A","role":"admin","tenantId":"382dc6e5-85a0-4573-b7e8-808a36c0a469"},"tenant":{"id":"382dc6e5-85a0-4573-b7e8-808a36c0a469","name":"QA Empresa A","subdomain":"qa-alpha-141a82ed","plan":"basic","status":"active","settings":{"branding":{"primaryColor":"#2563eb","secondaryColor":"#475569","logoUrl":null},"locale":"es-EC","currency":"USD","timezone":"America/Guayaquil"}}},"message":"Inicio de sesión exitoso"}
```

`GET /api/v1/auth/me` con token válido → **HTTP 200**:

```json
{"status":"success","data":{"id":"9fd7ae42-4a08-47c9-ad04-bd92930daa04","email":"qa-admin-a-141a82ed@qa.test","fullName":"Admin QA A","role":"admin","tenantId":"382dc6e5-85a0-4573-b7e8-808a36c0a469"},"message":"Usuario obtenido"}
```

#### Prueba 2 — Logout y reutilización inmediata del token (stateless)

`POST /api/v1/auth/logout` con token válido → **HTTP 200**:

```json
{"status":"success","data":null,"message":"Sesión cerrada en el cliente. El token seguirá siendo válido hasta su expiración; descártalo."}
```

`GET /api/v1/auth/me` inmediatamente con el mismo token → **HTTP 200**:

```json
{"status":"success","data":{"id":"9fd7ae42-4a08-47c9-ad04-bd92930daa04","email":"qa-admin-a-141a82ed@qa.test","fullName":"Admin QA A","role":"admin","tenantId":"382dc6e5-85a0-4573-b7e8-808a36c0a469"},"message":"Usuario obtenido"}
```

Conclusión: logout stateless confirmado; el JWT no se revoca en servidor y sigue siendo aceptado hasta `exp`.

#### Prueba 3 — Pertenencia múltiple

Se registraron Empresa B (`cf81a6d6-8f8d-4cb5-9d9e-ffe47d164b79`) y Empresa C (`d468c105-01fa-4532-8d77-8f9ae4b8406a`) con `201`. Se vinculó al usuario A con Empresa B mediante SQL (`INSERT 0 1`):

```sql
INSERT INTO memberships (user_id, tenant_id, role)
VALUES ('9fd7ae42-4a08-47c9-ad04-bd92930daa04', 'cf81a6d6-8f8d-4cb5-9d9e-ffe47d164b79', 'operator');
```

`GET /api/v1/auth/tenants` con token A → **HTTP 200**:

```json
{"status":"success","data":[{"id":"382dc6e5-85a0-4573-b7e8-808a36c0a469","name":"QA Empresa A","subdomain":"qa-alpha-141a82ed","role":"admin","current":true},{"id":"cf81a6d6-8f8d-4cb5-9d9e-ffe47d164b79","name":"QA Empresa B","subdomain":"qa-beta-141a82ed","role":"operator","current":false}],"message":"Empresas obtenidas"}
```

`POST /api/v1/auth/login` sin `tenantId` → **HTTP 400** con `TenantSummary[]` en `data`:

```json
{"code":400,"data":[{"id":"382dc6e5-85a0-4573-b7e8-808a36c0a469","name":"QA Empresa A","role":"admin","subdomain":"qa-alpha-141a82ed"},{"id":"cf81a6d6-8f8d-4cb5-9d9e-ffe47d164b79","name":"QA Empresa B","role":"operator","subdomain":"qa-beta-141a82ed"}],"message":"Perteneces a varias empresas: indica tenantId","status":"error"}
```

`POST /api/v1/auth/login` con `tenantId` de Empresa C (ajena) → **HTTP 403**:

```json
{"code":403,"data":null,"message":"No tienes acceso a esa empresa","status":"error"}
```

`POST /api/v1/auth/login` con `tenantId` de Empresa B (autorizada) → **HTTP 200**. Campos relevantes de la respuesta exacta (JWT omitido):

```json
{"status":"success","data":{"token":"<JWT omitido>","tokenType":"Bearer","expiresIn":28800,"user":{"id":"9fd7ae42-4a08-47c9-ad04-bd92930daa04","email":"qa-admin-a-141a82ed@qa.test","fullName":"Admin QA A","role":"operator","tenantId":"cf81a6d6-8f8d-4cb5-9d9e-ffe47d164b79"},"tenant":{"id":"cf81a6d6-8f8d-4cb5-9d9e-ffe47d164b79","name":"QA Empresa B","subdomain":"qa-beta-141a82ed","plan":"basic","status":"active","settings":{"branding":{"primaryColor":"#2563eb","secondaryColor":"#475569","logoUrl":null},"locale":"es-EC","currency":"USD","timezone":"America/Guayaquil"}}},"message":"Inicio de sesión exitoso"}
```

#### Prueba 4 — Suplantación de `X-Tenant-ID`

Token válido de Empresa A + `X-Tenant-ID: cf81a6d6-8f8d-4cb5-9d9e-ffe47d164b79` (Empresa B) → **HTTP 403** en ambas rutas:

- `GET /api/v1/products` → **403** `{"code":403,"data":null,"message":"El tenant solicitado no coincide con tu sesión","status":"error"}`
- `GET /api/v1/tenants/me` → **403** `{"code":403,"data":null,"message":"El tenant solicitado no coincide con tu sesión","status":"error"}`

#### Prueba 5 — Aislamiento de lectura y modificación cruzada

Empresa A crea producto → **HTTP 201**:

```json
{"status":"success","data":{"id":"cc4dd0cb-6a2e-427b-9cca-bfa999fb6cab","sku":"QA-SKU-141a82ed","name":"Producto Original A","category":"QA","price":25.5,"stock":7},"message":"Producto creado"}
```

Empresa A crea cliente → **HTTP 201**:

```json
{"status":"success","data":{"id":"0452bf95-1d99-4293-b195-83561e3f702d","name":"Cliente Original A","email":"cliente-a-141a82ed@qa.test","phone":"0999999999","createdAt":"2026-12-16T17:07:12.678810Z","updatedAt":"2026-12-16T17:07:12.678810Z"},"message":"Cliente creado"}
```

Empresa B sobre el producto de A (`cc4dd0cb-6a2e-427b-9cca-bfa999fb6cab`):

- `GET /products/{idA}` → **404** `{"code":404,"data":null,"message":"Producto no encontrado","status":"error"}`
- `PATCH /products/{idA}` con `{"name":"HACKEADO POR B","price":1.0}` → **404** `{"code":404,"data":null,"message":"Producto no encontrado","status":"error"}`
- `DELETE /products/{idA}` → **404** `{"code":404,"data":null,"message":"Producto no encontrado","status":"error"}`

Empresa B sobre el cliente de A (`0452bf95-1d99-4293-b195-83561e3f702d`):

- `GET /customers/{idA}` → **404** `{"code":404,"data":null,"message":"Cliente no encontrado","status":"error"}`
- `PATCH /customers/{idA}` con `{"name":"CLIENTE HACKEADO POR B"}` → **404** `{"code":404,"data":null,"message":"Cliente no encontrado","status":"error"}`
- `DELETE /customers/{idA}` → **404** `{"code":404,"data":null,"message":"Cliente no encontrado","status":"error"}`

Verificación posterior con token de Empresa A:

`GET /products/{idA}` → **HTTP 200**:

```json
{"status":"success","data":{"id":"cc4dd0cb-6a2e-427b-9cca-bfa999fb6cab","sku":"QA-SKU-141a82ed","name":"Producto Original A","category":"QA","price":25.5,"stock":7},"message":"Producto obtenido"}
```

`GET /customers/{idA}` → **HTTP 200**:

```json
{"status":"success","data":{"id":"0452bf95-1d99-4293-b195-83561e3f702d","name":"Cliente Original A","email":"cliente-a-141a82ed@qa.test","phone":"0999999999","createdAt":"2026-12-16T17:07:12.678810Z","updatedAt":"2026-12-16T17:07:12.678810Z"},"message":"Cliente obtenido"}
```

#### Prueba 6 — Validación de entrada y método HTTP

`DELETE /api/v1/auth/me` con token válido → **HTTP 405**:

```json
{"code":405,"data":null,"message":"Método no permitido","status":"error"}
```

`GET /api/v1/products/no-es-uuid` con token válido → **HTTP 400**:

```json
{"code":400,"data":null,"message":"Identificador inválido","status":"error"}
```

### 3.7 Limpieza y verificación del repositorio principal

```powershell
docker stop qa-sprint2-backend && docker rm qa-sprint2-backend
docker compose -f C:\Temp\qa-sprint2-sandbox\docker-compose.yml --project-directory C:\Temp\qa-sprint2-sandbox down -v
docker volume rm qa-sprint2-cargo-registry qa-sprint2-cargo-target
git worktree remove --force C:\Temp\qa-sprint2-sandbox
git status --short --branch
```

Resultado: contenedor temporal, contenedor `gestionador-db`, red `qa-sprint2-sandbox_default`, volumen `qa-sprint2-sandbox_pgdata` y volúmenes de Cargo eliminados. El repositorio principal permaneció en `develop` en `b7d224e`, limpio y sin `node_modules/`, `target/`, `dist/` ni `.env`.
