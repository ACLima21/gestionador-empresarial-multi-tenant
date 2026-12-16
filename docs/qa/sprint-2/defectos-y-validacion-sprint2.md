# Defectos y Validación del Sprint 2

| Campo | Valor |
|---|---|
| **Proyecto** | Gestionador Empresarial Multi-Tenant |
| **Repositorio** | `ACLima21/gestionador-empresarial-multi-tenant` |
| **Sprint** | Sprint 2 — Autenticación y contexto de empresa |
| **Rama de trabajo QA** | `test/qa-sprint2-auth-multitenant` |
| **Base evaluada** | `origin/develop` (`b7d224e`) + merges temporales de PR `#14`, PR `#13` y PR `#12` en sandbox |
| **Fecha de ejecución** | `2026-12-16` |
| **Responsable QA / Tester** | Zambrano |
| **Referencia de criterios** | `contexto.md`, sección `12.5` — Criterios de aceptación del Sprint 2 |

> La validación se realizó en el sandbox limpio documentado en `casos-de-prueba-y-evidencias.md`. Ninguno de los PRs del Sprint 2 estaba fusionado en `develop` al momento de esta ejecución; por tanto, los estados de la sección 2 reflejan la evidencia obtenida en el sandbox y no sustituyen la regresión final sobre `develop`.

---

## 1. Registro de defectos y desalineaciones detectadas

### Resumen

| ID | Categoría | Severidad | Título | Origen |
|---|---|---|---|---|
| `DEF-S2-01` | A. Defecto técnico comprobado | Media | MSRV de Rust desactualizado y no declarado | Backend / Infraestructura |
| `DEF-S2-02` | A. Defecto técnico comprobado | Baja | `smoke-test.ps1` incompatible con PowerShell 7 al leer cuerpos de error | Tooling QA / Backend |
| `INT-S2-01` | B. Desalineación de integración | Media | Documentación del PR `#11` no refleja logout, `/auth/tenants`, `405` ni `TenantSummary[]` del PR `#14` | Documentación / Backend |
| `INT-S2-02` | B. Desalineación de integración | Media | Frontend del PR `#12` no consume logout ni `/auth/tenants` y pide UUID manual en vez de renderizar `TenantSummary[]` | Frontend / Backend |
| `INT-S2-03` | B. Desalineación de integración | Baja | PR `#12` ya contiene todo el PR `#10`; `origin/backend1-Nayeli` no aporta cambios nuevos en `backend/` | Gestión Git |
| `OBS-S2-01` | C. Observación de diseño | No bloqueante | Logout stateless confirmado: el JWT sigue vigente hasta `exp` | Backend / Diseño |
| `OBS-S2-02` | C. Observación de entorno | No bloqueante | Warnings `EBADENGINE` en `npm ci` por `jsdom` y `w3c-xmlserializer` | Frontend / Entorno |

---

### A. Defectos técnicos comprobados

#### `DEF-S2-01` — MSRV de Rust desactualizado y no declarado

- **Severidad:** Media
- **Área:** Backend / Infraestructura
- **Archivos involucrados:** `backend/README.md`, `backend/Cargo.toml`, `backend/Cargo.lock`
- **Descripción:** `backend/README.md` indica que se requiere `Rust 1.85 o superior`, pero `backend/Cargo.toml` no declara `rust-version` y el `Cargo.lock` resuelto contiene crates que exigen `rustc 1.88` y `rustc 1.89`. Un entorno que cumpla la versión documentada falla al compilar.
- **Evidencia de reproducción:**

```text
$ docker run --rm ... rust:1.86-bookworm sh -c "rustc --version && cargo check --all-targets"
rustc 1.86.0 (05f9846f8 2025-03-31)
error: rustc 1.86.0 is not supported by the following packages:
  home@0.5.12 requires rustc 1.88
  icu_collections@2.4.0 requires rustc 1.88
  icu_locale_core@2.4.0 requires rustc 1.88
  icu_normalizer@2.4.0 requires rustc 1.88
  icu_normalizer_data@2.4.0 requires rustc 1.88
  time@0.3.55 / time-core@0.1.9 / time-macros@0.2.32 requires rustc 1.88.0
  uuid@1.29.3 requires rustc 1.89.0
exit=101
```

Con `rust:1.90-bookworm` (`rustc 1.90.0`, `cargo 1.90.0`) la compilación sí fue exitosa: `cargo check --all-targets` terminó con exit `0` en `42.98 s`, sin errores ni warnings, y `cargo test` pasó `50/50`.

- **Impacto:** Un desarrollador o pipeline que siga la versión documentada (`>= 1.85`) no puede compilar el backend. La falta de `rust-version` en `Cargo.toml` impide además que Cargo informe tempranamente una incompatibilidad clara.
- **Recomendación:** Declarar `rust-version = "1.89"` en `backend/Cargo.toml` (o fijar la toolchain de CI y documentación en `1.90` si se decide usar la imagen ya validada), actualizar `backend/README.md` para indicar `Rust 1.89 o superior` como mínimo real y alinear el pipeline de CI con esa versión.

#### `DEF-S2-02` — `smoke-test.ps1` incompatible con PowerShell 7 al leer cuerpos de error

- **Severidad:** Baja
- **Área:** Tooling QA / Backend
- **Archivo involucrado:** `backend/scripts/smoke-test.ps1`
- **Descripción:** El script reporta un falso `FAIL` en el caso `ID invalido` cuando se ejecuta en PowerShell `7.6.11`, aunque el backend responde correctamente `HTTP 400` con `status: "error"`.
- **Evidencia de reproducción:**

```text
$ & .\backend\scripts\smoke-test.ps1 -BaseUrl http://localhost:8080/api/v1
[PASS] ... (36 casos)
[FAIL] ID invalido: body tiene status=error (expected=400 got=999) FALLO: status fue ''
Resultado: 36 PASS, 1 FAIL, exit 1
```

Verificación directa del endpoint con `-SkipHttpErrorCheck`:

```json
HTTP 400
{"code":400,"data":null,"message":"Identificador inválido","status":"error"}
```

- **Causa raíz:** El bloque `catch` de `smoke-test.ps1` solo intenta extraer el cuerpo de la excepción cuando esta es de tipo `System.Net.WebException`. En PowerShell 7, `Invoke-WebRequest` lanza `HttpResponseException` para respuestas HTTP no exitosas, por lo que el script no lee el cuerpo, deja `status` vacío y contabiliza el caso como fallo de `status` en vez de evaluar el `400`.
- **Impacto:** Falso negativo en la batería de smoke test bajo PowerShell 7; el backend no tiene el defecto, pero el resultado automatizado no es confiable en ese entorno.
- **Recomendación:** Adaptar el manejo de errores para soportar tanto `System.Net.WebException` (Windows PowerShell 5.1) como `HttpResponseException` (PowerShell 7), o usar `-SkipHttpErrorCheck` con extracción directa de `StatusCode` y `Content` en PS 7 manteniendo compatibilidad con 5.1. Añadir validación del script en ambos entornos.

---

### B. Desalineaciones de integración entre PRs abiertos del Sprint 2

#### `INT-S2-01` — Documentación del PR `#11` desalineada con Backend del PR `#14`

- **Severidad:** Media
- **Área:** Documentación (`origin/docs/backend2-architectureAPI`) vs Backend (`origin/feature/backend-auth-tenant-context`)
- **Archivos revisados:** `docs/api/api-guidelines.md`, `docs/architecture/backend-structure.md`
- **Descripción:** La documentación del PR `#11` no refleja el contrato implementado en el PR `#14`:
  - Afirma que no existe endpoint de logout ni revocación de JWT, cuando el PR `#14` implementa `POST /api/v1/auth/logout` (stateless) y responde `200` con mensaje de cierre de sesión en cliente.
  - No documenta `GET /api/v1/auth/tenants` ni su respuesta con empresas y `current: true/false`.
  - No documenta el contrato JSON de `405 Method Not Allowed` (`{"code":405,"data":null,"message":"Método no permitido","status":"error"}`).
  - Para el `400` de login multiempresa sin `tenantId`, no especifica que `data` contiene el arreglo `TenantSummary[]` con `id`, `name`, `role` y `subdomain`.
- **Evidencia:** En `origin/docs/backend2-architectureAPI`, `docs/api/api-guidelines.md` indica textualmente “no existe actualmente un endpoint de logout ni revocación de JWT” y `docs/architecture/backend-structure.md` señala “No hay endpoint de cierre de sesión ni lista de revocación”. En el sandbox, las pruebas manuales confirmaron `POST /auth/logout` `200`, `GET /auth/tenants` `200` y `400` con `data` poblado por dos objetos `TenantSummary`.
- **Impacto:** Frontend y QA no pueden basarse en la documentación del PR `#11` para implementar logout, selección de empresa ni manejo de `405`/`400`; el contrato documentado contradice la implementación real.
- **Recomendación:** Antes de fusionar el PR `#11`, actualizar ambos documentos para incluir logout stateless, `GET /auth/tenants`, el formato JSON de `405` y el esquema `TenantSummary[]` en `data` del `400` multiempresa, diferenciando explícitamente la revocación en servidor como pendiente.

#### `INT-S2-02` — Frontend del PR `#12` no alineado con endpoints de logout y multiempresa del PR `#14`

- **Severidad:** Media
- **Área:** Frontend (`origin/feature/auth-forms-ui`) vs Backend (`origin/feature/backend-auth-tenant-context`)
- **Archivos revisados:** `frontend/src/services/authService.ts`, `frontend/src/pages/auth/LoginPage.tsx`, `frontend/src/utils/authValidation.ts`
- **Descripción:**
  - `authService.logout()` en el PR `#12` es un stub local asíncrono con comentario para conectar `POST /auth/logout` “en caso de añadir” el endpoint; el frontend no llama al endpoint implementado por el backend.
  - El frontend no consume `GET /api/v1/auth/tenants` para listar las empresas del usuario.
  - Ante el `400` de login multiempresa, `LoginPage.tsx` solicita ingresar manualmente un UUID de empresa y `authValidation.ts` exige ese campo, en lugar de renderizar la lista `TenantSummary[]` que el backend ya devuelve en `data`.
- **Evidencia:** Búsqueda en `origin/feature/auth-forms-ui`: `authService.ts` contiene un método `logout()` local sin llamada HTTP; no hay referencias a `/auth/tenants`; `LoginPage.tsx` mantiene estado `tenantId` y un campo de texto para UUID; `authValidation.ts` muestra “Debes ingresar el ID de la empresa para continuar.” ante `requiresTenantSelection`. En el backend, `GET /auth/tenants` devolvió `200` con dos empresas y el login sin `tenantId` devolvió `400` con `data: TenantSummary[]`.
- **Impacto:** La experiencia multiempresa queda incompleta y propensa a errores manuales; el logout solo limpia estado local sin notificar al backend. Aunque el flujo básico de login/registro funciona, la integración frontend-backend no cubre todo el contrato del Sprint 2.
- **Recomendación:** Conectar `authService.logout()` con `POST /api/v1/auth/logout` (manteniendo limpieza local aunque falle la red), consumir `GET /auth/tenants` para el selector de empresa y renderizar `TenantSummary[]` recibido en `data` del `400` multiempresa; conservar el ingreso manual solo como alternativa excepcional. Actualizar `authStore`, `LoginPage` y pruebas Vitest.

#### `INT-S2-03` — Gestión Git de PR `#10`/`#12` y rama `origin/backend1-Nayeli`

- **Severidad:** Baja
- **Área:** Gestión Git / Coordinación de PRs
- **Descripción:**
  - El PR `#12` (`origin/feature/auth-forms-ui`) ya contiene la totalidad de commits del PR `#10` (`origin/feature/frontend-auth-session`): `origin/feature/frontend-auth-session` es ancestro de `origin/feature/auth-forms-ui` y el PR `#12` solo añade 1 commit adicional sobre esa línea. Fusionar ambos PRs por separado sin coordinación puede generar historial redundante o cierres inesperados del PR `#10`.
  - `origin/backend1-Nayeli` no aporta cambios nuevos de Sprint 2 en el backend: el árbol de `backend/` es idéntico al de `origin/develop` (`git diff --stat origin/develop..origin/backend1-Nayeli -- backend` no devuelve archivos).
- **Evidencia:**

```text
$ git rev-list --left-right --count origin/feature/auth-forms-ui...origin/feature/frontend-auth-session
1       0
$ git merge-base --is-ancestor origin/feature/frontend-auth-session origin/feature/auth-forms-ui
exit=0
$ git diff --name-only origin/develop..origin/backend1-Nayeli -- backend
(sin salida)
```

- **Impacto:** Riesgo de duplicidad/confusión en el tablero y en el historial de merges; trabajo aparente en `origin/backend1-Nayeli` sin cambios reales en `backend/`.
- **Recomendación:** Coordinar con el Scrum Master el orden de merge: fusionar primero el PR `#12` como contenedor de los commits de `#10` o consolidar/cerrar `#10` como superado; no integrar `origin/backend1-Nayeli` como entrega de Sprint 2 sin antes verificar si tiene cambios fuera de `backend/` que se deseen conservar.

---

### C. Observaciones de diseño y entorno (no bloqueantes)

#### `OBS-S2-01` — Comportamiento stateless confirmado en `POST /api/v1/auth/logout`

- **Tipo:** Observación de diseño / decisión pendiente
- **Descripción:** El endpoint de logout responde `200` e informa explícitamente que el token seguirá siendo válido hasta su expiración. La prueba inmediata con el mismo JWT en `GET /api/v1/auth/me` devolvió `200` con la misma identidad.
- **Evidencia:**

```json
HTTP 200 POST /api/v1/auth/logout
{"status":"success","data":null,"message":"Sesión cerrada en el cliente. El token seguirá siendo válido hasta su expiración; descártalo."}
```

```json
HTTP 200 GET /api/v1/auth/me (mismo token)
{"status":"success","data":{"id":"9fd7ae42-4a08-47c9-ad04-bd92930daa04","email":"qa-admin-a-141a82ed@qa.test","fullName":"Admin QA A","role":"admin","tenantId":"382dc6e5-85a0-4573-b7e8-808a36c0a469"},"message":"Usuario obtenido"}
```

- **Impacto:** No es un defecto si el equipo acordó logout stateless para el MVP, pero implica que un token robado o reutilizado sigue siendo válido hasta `exp`; no existe revocación en servidor.
- **Recomendación:** Dejar explícito el acuerdo en documentación y en el contrato API. Si en una iteración futura se requiere revocación anticipada, evaluar lista negra de JWT o sesiones persistidas con migración/limpieza asociada.

#### `OBS-S2-02` — Warnings `EBADENGINE` en `npm ci`

- **Tipo:** Observación de entorno / dependencias
- **Descripción:** Con Node `v24.11.1` y npm `11.6.2`, `npm ci` termina con exit `0` pero emite advertencias `EBADENGINE` para `jsdom@31.2.0` y `w3c-xmlserializer@6.0.0`, que declaran requerir Node `^22.22.2 || ^24.15.0 || >=26.0.0`.
- **Evidencia:**

```text
npm warn EBADENGINE package: 'jsdom@31.2.0'
npm warn EBADENGINE required: { node: '^22.22.2 || ^24.15.0 || >=26.0.0' }
npm warn EBADENGINE current: { node: 'v24.11.1', npm: '11.6.2' }
npm warn EBADENGINE package: 'w3c-xmlserializer@6.0.0'
...
added 155 packages, and audited 162 packages
found 0 vulnerabilities
exit=0
```

Las `5` suites y `19` pruebas Vitest pasaron en ese entorno, y `npm run lint` y `npm run build` terminaron sin errores.

- **Impacto:** Las pruebas pasan hoy, pero la combinación Node/dependencias no está oficialmente soportada por los paquetes y podría romperse en otra instalación o en CI.
- **Recomendación:** Estandarizar Node a una versión soportada (`>= 24.15.0` o `22.22.2` en la línea 22) mediante `.nvmrc`/`engines`/CI, o fijar versiones de `jsdom`/dependencias compatibles con la versión de Node adoptada.

---

## 2. Validación de los 11 criterios de aceptación del Sprint 2

Criterios tomados de `contexto.md`, sección `12.5` — *Criterios de aceptación del Sprint 2*. Los estados posibles son los definidos para esta validación: `Cumplido en sandbox`, `Parcial — requiere alineación` y `Pendiente de merge en develop`.

| # | Criterio de aceptación (`contexto.md` §12.5) | Estado | Evidencia exacta / observación |
|---:|---|---|---|
| 1 | Se revisó el código y las migraciones existentes antes de introducir cambios. | `Cumplido en sandbox` | El PR `#13` incorpora `docs/database/auditoria-sprint2.md` y `0002_constraints_format.sql` con solo 3 `ALTER TABLE` de restricciones sobre el esquema existente de `0001_init.sql`; no se duplican tablas ni estructuras. `db-verify.sql` valida 16/16 checks. |
| 2 | Las decisiones sobre autenticación, relación usuario-empresa y tenant activo están documentadas. | `Parcial — requiere alineación` | El PR `#11` y los documentos de BD describen JWT, login con `tenantId` y validación de contexto; sin embargo, el PR `#11` afirma que no existe endpoint de logout mientras el PR `#14` sí lo implementa, y no documenta `GET /auth/tenants`, `405` ni `TenantSummary[]` (`INT-S2-01`). |
| 3 | Las migraciones SQLx necesarias se ejecutan de forma reproducible y no duplican estructuras existentes. | `Cumplido en sandbox` | En base limpia `qa_verify`: `0001_init.sql` exit `0` (8 CREATE TABLE/INDEX) y `0002_constraints_format.sql` exit `0` (3 ALTER TABLE). Restricciones `tenants_subdomain_check`, `tenants_name_check`, `users_fullname_check` presentes. Al arrancar el backend, `_sqlx_migrations` registró versión 1 `init` y versión 2 `constraints format` con `success=t`. |
| 4 | El backend identifica al usuario autenticado y valida su pertenencia al tenant correspondiente. | `Cumplido en sandbox` | `GET /api/v1/auth/me` con JWT devolvió `200` con identidad; sin token/token inválido `401`. `GET /auth/tenants` devolvió `200` con membresías y `current`. Login de usuario A con `tenantId` de Empresa C (ajena) devolvió `403`; con Empresa B (autorizada) devolvió `200` con rol `operator`. Los 32 tests `#[sqlx::test]` pasaron. |
| 5 | El cliente no obtiene acceso a un tenant simplemente enviando o modificando un `tenant_id`. | `Cumplido en sandbox` | Token de Empresa A + `X-Tenant-ID` de Empresa B devolvió `403` en `GET /products` y `GET /tenants/me`. Login con `tenantId` ajeno devolvió `403`. Las 6 operaciones de B (`GET`/`PATCH`/`DELETE`) sobre producto y cliente de A devolvieron `404`. |
| 6 | Los flujos de autenticación acordados funcionan desde el frontend hasta el backend. | `Parcial — requiere alineación` | Backend: registro `201`, login `200`/`401`, `/auth/me` `200`/`401`, logout `200`, `/auth/tenants` `200` y multiempresa `400`/`403`/`200` verificados. Frontend: build, lint y `19` tests Vitest en verde. Pero el PR `#12` mantiene logout local sin llamar a `POST /auth/logout`, no consume `GET /auth/tenants` y pide UUID manual en vez de `TenantSummary[]` (`INT-S2-02`). No se ejecutó prueba E2E en navegador. |
| 7 | Las rutas privadas y los estados de sesión del frontend se comportan correctamente. | `Cumplido en sandbox` | `npm test` (Vitest): `5` archivos passed, `19` tests passed, `0` failed, incluyendo `RouteGuards.test.tsx` y `authStore.test.ts`. `npm run lint` (`oxlint`) exit `0` sin hallazgos; `npm run build` (`tsc -b && vite build`) exit `0`. Cobertura automatizada de guardas y sesión; no hubo prueba manual en navegador. |
| 8 | Existen pruebas que demuestran que un usuario no puede consultar ni modificar recursos de otro tenant. | `Cumplido en sandbox` | `cargo test`: `32` tests de integración `#[sqlx::test]` passed, incluyendo aislamiento y `X-Tenant-ID`; prueba manual: B obtuvo `404` en `GET`/`PATCH`/`DELETE` sobre producto y cliente de A, y A verificó después `200` con ambos registros intactos. Smoke test: 36 PASS en aislamiento y roles (el único FAIL es el falso negativo de herramienta `DEF-S2-02`). |
| 9 | Docker Compose y la aplicación continúan levantando en el entorno local. | `Cumplido en sandbox` | `docker compose up -d db` levantó `postgres:16` (`PostgreSQL 16.16`) en estado `healthy`; backend compilado en contenedor `rust:1.90-bookworm` expuesto en `8080:8080`; `GET /api/v1/health` devolvió `200` con `{"database":"up","service":"up"}` y migraciones aplicadas. Frontend verificado con `npm run build` exit `0`; no se mantuvo un servidor Vite interactivo. |
| 10 | Los PR tienen descripción, Issue asociado, revisión y verificaciones pertinentes. | `Pendiente de merge en develop` | En sandbox los PR `#14`, `#13` y `#12` se integraron sin conflictos; el PR `#11` no se incluyó en el sandbox. La revisión, Issue asociado y checks de GitHub son metadatos de la plataforma no verificables desde el checkout local; ninguno de los PRs está fusionado aún en `develop`. La verificación final queda pendiente de merge. |
| 11 | La documentación coincide con lo implementado y distingue los pendientes. | `Parcial — requiere alineación` | La documentación de BD del PR `#13` coincide con el esquema y el audit. Sin embargo, el PR `#11` contradice el logout implementado, omite `GET /auth/tenants`, `405` y `TenantSummary[]` (`INT-S2-01`); además el frontend del PR `#12` no refleja el contrato real de logout/multiempresa (`INT-S2-02`). La revocación en servidor sí queda reconocida como pendiente en la observación `OBS-S2-01`. |

**Cierre de la validación:** la validación final de regresión se cerrará una vez que el Scrum Master fusione los PRs `#11`, `#12`, `#13` y `#14` en `develop` y se corrijan o acepten formalmente las desalineaciones `INT-S2-01` e `INT-S2-02`. Hasta ese momento, los estados anteriores reflejan exclusivamente el resultado del sandbox.

---

## 3. Plan breve de prueba de regresión post-merge

Ejecutar sobre `develop` inmediatamente después de que el Scrum Master fusione los PRs `#11`, `#12`, `#13` y `#14`. El objetivo es confirmar que el resultado integrado en `develop` conserva los mismos resultados verdes del sandbox y que las correcciones de alineación quedaron incluidas.

### 3.1 Sincronizar y verificar base

```powershell
git switch develop
git pull --ff-only
git status --short --branch
git log --oneline -8
```

Verificar que el historial incluye los merges de `#11`, `#12`, `#13` y `#14`, y que el árbol queda limpio.

### 3.2 Base de datos y migraciones

```powershell
docker compose up -d db
docker inspect --format '{{.State.Health.Status}}' gestionador-db   # esperado: healthy
# Crear base limpia y aplicar migraciones + verificación
docker compose exec -T db psql -U gestionador -d postgres -v ON_ERROR_STOP=1 -c "DROP DATABASE IF EXISTS qa_verify;"
docker compose exec -T db psql -U gestionador -d postgres -v ON_ERROR_STOP=1 -c "CREATE DATABASE qa_verify;"
# Aplicar 0001_init.sql, 0002_constraints_format.sql y db-verify.sql con -v ON_ERROR_STOP=1
# Resultado esperado: exit 0, restricciones presentes, 16 NOTICE OK y ROLLBACK
```

### 3.3 Backend: compilación y pruebas

```powershell
# Ejecutar dentro de contenedor rust:1.90-bookworm con backend montado y red de docker compose
cargo check --all-targets
# esperado: exit 0, 0 warnings (o verificar que rust-version/README corregidos en DEF-S2-01)

# Con DATABASE_URL apuntando al servicio db de compose
cargo test
# esperado: 18 unitarios + 32 integración = 50 passed, 0 failed
```

Si `DEF-S2-01` fue corregido, ejecutar también `cargo check --all-targets` con la versión mínima declarada en `Cargo.toml` para confirmar el MSRV.

### 3.4 API viva, smoke test y seguridad multi-tenant

```powershell
# Levantar backend en contenedor temporal con JWT_SECRET sintético >= 32 caracteres
# y CORS_ORIGINS=http://localhost:5173; verificar salud:
Invoke-RestMethod http://localhost:8080/api/v1/health
# esperado: 200, data.database="up", data.service="up"

# Smoke test
& .\backend\scripts\smoke-test.ps1 -BaseUrl http://localhost:8080/api/v1
# esperado tras corregir DEF-S2-02: 37 PASS, 0 FAIL, exit 0
# si DEF-S2-02 sigue abierto: 36 PASS + 1 falso FAIL conocido; confirmar 400 real con -SkipHttpErrorCheck
```

Repetir las 6 verificaciones manuales de contrato con los códigos esperados:

| Verificación | Resultado esperado |
|---|---|
| Registro + login + `GET /auth/me` | `201`, `200`, `200` |
| `POST /auth/logout` y reutilización del token | `200` + `200` stateless (o comportamiento acordado si cambia el diseño) |
| `GET /auth/tenants`; login sin `tenantId`; `tenantId` ajeno; `tenantId` autorizado | `200`; `400` con `TenantSummary[]`; `403`; `200` con rol correspondiente |
| Token A + `X-Tenant-ID` de B en `GET /products` y `GET /tenants/me` | `403` en ambas |
| B `GET`/`PATCH`/`DELETE` sobre producto y cliente de A; verificación posterior con A | `404` en las 6 operaciones; `200` con datos de A intactos |
| `DELETE /auth/me` y `GET /products/no-es-uuid` | `405` JSON y `400` JSON |

### 3.5 Frontend: dependencias, lint, build y Vitest

```powershell
cd frontend
npm ci
npm run lint
npm run build
npm test
```

Resultado esperado: `npm ci` exit `0` (verificar si `OBS-S2-02` quedó resuelto), lint sin hallazgos, build exit `0` y Vitest `5` archivos / `19` o más tests passed, `0` failed. Si se corrigieron `INT-S2-02`, verificar que las pruebas cubran logout contra `POST /auth/logout` y la selección de empresa desde `GET /auth/tenants` / `TenantSummary[]`.

### 3.6 Limpieza y criterio de cierre

```powershell
docker stop qa-sprint2-backend; docker rm qa-sprint2-backend
docker compose down -v
docker volume rm qa-sprint2-cargo-registry qa-sprint2-cargo-target
git status --short --branch
```

Cierre de regresión: todos los comandos anteriores en verde sobre `develop`, `DEF-S2-01` y `DEF-S2-02` corregidos o aceptados formalmente, `INT-S2-01` e `INT-S2-02` resueltos antes del merge, y `develop` limpio sin artefactos (`node_modules/`, `target/`, `dist/`, `.env`).
