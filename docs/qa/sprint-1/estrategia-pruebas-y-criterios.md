# Estrategia de Pruebas y Criterios de Aceptación — Sprint 1

| Campo | Valor |
|---|---|
| **Proyecto** | Gestionador Empresarial Multi-Tenant |
| **Repositorio** | `ACLima21/gestionador-empresarial-multi-tenant` |
| **Sprint** | Sprint 1 — Base técnica y estructura inicial |
| **Rama de trabajo** | `docs/qa-sprint1-estrategia-checklist` |
| **Rama de integración** | `develop` |
| **Responsable QA / Tester** | Zambrano |
| **Fecha de elaboración** | 2026-12-02 |
| **Estado** | Documento inicial de QA para revisión del equipo |
| **Alcance** | Frontend React, backend Rust, PostgreSQL/Docker y aislamiento multi-tenant |

> Este documento define la estrategia inicial de verificación, los criterios de revisión de Pull Requests, los criterios de aceptación por área y los hallazgos de la auditoría del Sprint 1. No reemplaza los criterios de aceptación registrados en cada Issue de GitHub Projects; los complementa y los hace verificables.

---

## 1. Estrategia inicial de pruebas

### 1.1 Objetivo

Establecer un enfoque de verificación proporcional al estado real del proyecto en el Sprint 1, priorizando la compilación, el análisis estático, las convenciones de UI y el aislamiento multi-tenant. El Sprint 1 se centra en la **base técnica ejecutable**, por lo que las pruebas funcionales profundas y la automatización completa se planifican para el Sprint 2.

### 1.2 Enfoque por capas

| Capa | Herramientas / evidencia | Momento de ejecución | Responsable |
|---|---|---|---|
| Frontend | `npm run lint`, `npm run build`, revisión de `UI_CONVENTIONS.md`, validación responsive | Antes de cada PR | Frontend + QA |
| Backend Rust | `cargo check`, `cargo clippy`, `cargo test`, Postman/Bruno | Antes de cada PR | Backend + QA |
| Base de datos y entorno | `docker compose up`, `.env.example`, conexión local, integridad referencial | Al integrar cambios de infraestructura | DevOps + QA |
| Multi-tenant (transversal) | Autenticación del usuario, autorización sobre el tenant, aislamiento por `tenant_id` y propagación de `X-Tenant-ID` solo como contexto | En cada PR que toque datos o autenticación | QA + Backend |

### 1.3 Frontend

**Stack real:** React 19 + TypeScript + Vite 8 + Tailwind CSS 4 + Zustand + Axios + React Router 7 + Lucide.

| Verificación | Comando / criterio | Resultado esperado |
|---|---|---|
| Análisis estático | `cd frontend && npm run lint` (`oxlint`) | Sin errores. Los warnings deben justificarse en el PR. |
| Compilación | `cd frontend && npm run build` (`tsc -b && vite build`) | Compilación exitosa y generación de `dist/`. |
| Convenciones UI | Revisión de `frontend/docs/UI_CONVENTIONS.md` | Uso de variables de `src/styles/tokens.css`, sin hexadecimales ni colores fijos en componentes; sin `any`; iconos `lucide-react`; componentes en `PascalCase.tsx`. |
| Responsive | Inspección visual con DevTools | Correcto funcionamiento desde `360px` (móvil), `768px` (tablet) y `1280px` (escritorio). |
| Navegación base | Rutas `/login`, `/dashboard`, `/products`, `/accounts`, `/settings` | Renderizan sin errores; `/` redirige a `/dashboard`; ruta inexistente muestra 404. |
| Estado global | `src/store/tenantStore.ts` | El tenant y el usuario activo se mantienen consistentes durante la navegación. |
| Integración HTTP | `src/services/api.ts` | El cliente Axios inyecta `X-Tenant-ID` cuando existe un tenant activo. |

**Pruebas automatizadas:** el proyecto aún **no cuenta con runner de pruebas** ni con `npm test`. Para el Sprint 2 se planifica incorporar **Vitest + React Testing Library** con, como mínimo:

1. Prueba de renderizado de las páginas base.
2. Prueba de navegación y redirección del router.
3. Prueba unitaria de `tenantStore` (cambio de tenant y usuario).
4. Prueba del interceptor de Axios verificando la cabecera `X-Tenant-ID`.
5. Prueba de los componentes compartidos `Button`, `EmptyState` y `ResponsiveContainer`.

### 1.4 Backend (Rust — API REST)

> El backend se encuentra en fase de estructuración inicial. Estas verificaciones aplican en cuanto exista el `Cargo.toml` y el código base en `backend/`.

| Verificación | Comando | Resultado esperado |
|---|---|---|
| Compilación | `cargo check` | Sin errores de compilación. |
| Linter | `cargo clippy -- -D warnings` | Sin advertencias bloqueantes. |
| Pruebas unitarias/integración | `cargo test` | Todas las pruebas en verde. |
| Pruebas de endpoints | Postman o Bruno | Códigos HTTP, contratos y validaciones conforme a la documentación de API. |
| Documentación | OpenAPI/Swagger o colección exportada | Endpoints, payloads y códigos de error documentados. |

**Cobertura mínima esperada para el Sprint 1:** compilación limpia (`cargo check`) y rutas iniciales definidas. Las pruebas funcionales y de integración de autenticación, autorización y contexto de tenant se planifican para el Sprint 2, cuando existan endpoints y lógica de negocio implementados; en el Sprint 1 solo se exige como recomendada una primera prueba ejecutable.

### 1.5 Base de datos y entorno (PostgreSQL + Docker Compose)

| Verificación | Criterio | Resultado esperado |
|---|---|---|
| Levantamiento | `docker compose up -d` | Contenedores de aplicación y PostgreSQL inician sin errores. |
| Configuración | `.env.example` completo y sin secretos reales | Variables documentadas: credenciales locales de ejemplo, puerto, nombre de BD y URL de API. |
| Conexión local | Cliente SQL o endpoint de healthcheck | Conexión exitosa a PostgreSQL desde el entorno local. |
| Integridad referencial | Revisión de scripts/migraciones SQL | Claves primarias, foráneas y restricciones coherentes; sin pérdida de datos al migrar. |
| Reproducibilidad | `docker compose down` y nuevo `up` | El entorno se reconstruye de forma limpia. |

### 1.6 Pruebas transversales Multi-Tenant (prioridad crítica)

El aislamiento entre empresas es un pilar del sistema y se verifica en **todos** los PRs que toquen datos, autenticación o autorización.

**Responsabilidad del backend:** el backend debe **autenticar al usuario**, **validar su autorización sobre el tenant** solicitado y **aplicar el aislamiento de datos mediante `tenant_id`** en todas las consultas y mutaciones. La cabecera `X-Tenant-ID` **únicamente proporciona contexto** de tenant y **no debe considerarse un mecanismo de seguridad por sí solo**: nunca sustituye la autenticación, la autorización ni el filtrado por `tenant_id`.

| ID | Verificación | Criterio de aceptación |
|---|---|---|
| MT-01 | Propagación de `X-Tenant-ID` como contexto | El frontend envía la cabecera en cada petición autenticada; el backend la usa solo como contexto y valida autenticación, autorización y pertenencia al tenant antes de consultar o mutar datos. |
| MT-02 | Aislamiento en lecturas | Un usuario del tenant A no puede leer registros del tenant B, incluso manipulando la cabecera o los parámetros. |
| MT-03 | Aislamiento en mutaciones | Crear, actualizar o eliminar registros solo afecta al tenant autorizado. |
| MT-04 | Ausencia de `tenant_id` | El backend rechaza o corrige peticiones sin contexto de tenant; nunca asume un tenant por defecto. |
| MT-05 | Validación de roles | Un rol sin permiso no puede ejecutar operaciones restringidas, aunque pertenezca al tenant correcto. |
| MT-06 | Datos de prueba | Las pruebas usan al menos dos tenants distintos para evidenciar el aislamiento. |

**Evidencia requerida:** respuestas HTTP comparativas entre dos tenants, consultas SQL verificadas o pruebas automatizadas que demuestren que no existe fuga de información.

### 1.7 Flujo de validación QA en el tablero Kanban

```text
Backlog -> Ready -> In Progress -> In Review -> Testing -> Done
```

| Estado | Responsable | Criterio de transición |
|---|---|---|
| `In Progress` | Desarrollador | Tarea asignada y rama creada desde `develop`. |
| `In Review` | Desarrollador + Scrum Master | PR abierto hacia `develop`, plantilla completa y CI/validaciones ejecutadas. |
| `Testing` | QA / Tester | Checklist de PR verificado, criterios de aceptación comprobados y evidencia adjunta. |
| `Done` | Scrum Master | PR aprobado e integrado en `develop`; DoD cumplido. |

**Definition of Done (DoD) del Sprint 1:**

- [ ] La funcionalidad o entregable está implementado.
- [ ] Cumple los criterios de aceptación del Issue.
- [ ] `npm run lint` y `npm run build` pasan sin errores (frontend).
- [ ] `cargo check` y `cargo test` pasan sin errores (backend, cuando aplique).
- [ ] El aislamiento multi-tenant fue verificado (cuando aplique).
- [ ] No existen errores críticos conocidos.
- [ ] El PR fue revisado y aprobado.
- [ ] El cambio está integrado en `develop`.
- [ ] La documentación fue actualizada cuando correspondió.

---

## 2. Checklist de revisión de Pull Requests

La plantilla `.github/PULL_REQUEST_TEMPLATE.md` es de uso obligatorio. A continuación se resume qué criterios son **bloqueantes** (impiden la integración) y cuáles son **no bloqueantes** (requieren justificación o seguimiento).

### 2.1 Criterios bloqueantes

| Criterio | Motivo |
|---|---|
| La rama parte de `develop` actualizado. | Evita conflictos y garantiza una base común. |
| El PR apunta a `develop` y no a `main`. | `main` solo recibe versiones aprobadas. |
| Los commits siguen Conventional Commits. | Historial legible y trazabilidad con Issues. |
| No se incluyen credenciales reales, `.env` ni carpetas generadas. | Seguridad y limpieza del repositorio. |
| `npm run lint` y `npm run build` pasan sin errores (si hay cambios de frontend). | Calidad y compilación mínima. |
| Se respeta `UI_CONVENTIONS.md` (tokens, sin `any`, `lucide-react`, responsive). | Consistencia visual y mantenibilidad. |
| `cargo check` / `cargo test` pasan (si hay cambios de backend). | Estabilidad del servicio. |
| No se rompen migraciones ni claves foráneas (si hay cambios de BD). | Integridad de los datos. |
| El backend autentica al usuario, valida su autorización sobre el tenant y filtra por `tenant_id`; `X-Tenant-ID` solo aporta contexto. | Seguridad multi-tenant; la cabecera no es una medida de seguridad por sí sola. |
| La sección de evidencia de pruebas está completa. | Verificación objetiva del cambio. |

### 2.2 Criterios no bloqueantes

| Criterio | Tratamiento |
|---|---|
| Warnings de `oxlint` o `clippy`. | Se aceptan con justificación en el PR y seguimiento en el Sprint 2. |
| Cobertura de pruebas inferior a la deseada. | Se registra como deuda técnica en el Issue correspondiente. |
| Mejoras de estilo o refactorizaciones menores. | Se sugiere como comentario; no bloquea. |
| Documentación complementaria pendiente. | Debe quedar registrada como tarea de seguimiento. |
| Observaciones de auditoría del Sprint 1 (ver sección 4). | No bloquean el cierre del Sprint 1; se planifican para el Sprint 2. |

### 2.3 Responsabilidades en la revisión

| Rol | Responsabilidad |
|---|---|
| Autor del PR | Completar la plantilla, adjuntar evidencia y corregir observaciones. |
| Revisor técnico | Validar código, convenciones, compilación y aislamiento multi-tenant. |
| QA / Tester | Verificar criterios de aceptación y evidencias; mover a `Testing` o devolver a `In Progress`. |
| Scrum Master | Confirmar flujo correcto, PR hacia `develop` y cumplimiento del DoD antes de `Done`. |

---

## 3. Criterios de aceptación del Sprint 1 (por área)

Los criterios se separan explícitamente según el alcance real de cada sprint. Un entregable del Sprint 1 se considera cerrado cuando **todos** sus criterios marcados como “Sprint 1 — Obligatorio” están cumplidos y existe evidencia en el PR o en el Issue correspondiente.

### 3.1 Separación de alcance: Sprint 1 vs. Sprint 2

| Nivel | Qué incluye | ¿Bloquea el cierre del Sprint 1? |
|---|---|---|
| **Sprint 1 — Obligatorio** | Estructura base compilable/ejecutable, configuración del entorno local, estándares de código y documentación, rutas base, tokens CSS y estructura de componentes. | Sí |
| **Sprint 1 — Recomendado** | Buenas prácticas que agregan valor pero no condicionan la base técnica (por ejemplo, una primera prueba unitaria o el esquema inicial de BD). | No |
| **Sprint 2 — Planificado** | Pruebas funcionales, de integración y de aislamiento multi-tenant que dependen de endpoints, lógica de negocio, autenticación/autorización y componentes aún no implementados. | No; se ejecuta en el Sprint 2 |

> **Regla de interpretación:** los criterios marcados como “Sprint 2” no se evalúan en el Sprint 1. Se documentan desde ahora para planificar el trabajo, pero su incumplimiento no impide el cierre de la base técnica del Sprint 1.

### 3.2 Backend 1 y Backend 2 — Pita y Ushiña

| ID | Criterio | Verificación | Alcance |
|---|---|---|---|
| BE-01 | Estructura base del backend en Rust creada y compilable. | `cargo check` sin errores. | Sprint 1 — Obligatorio |
| BE-02 | Rutas iniciales de la API definidas (por ejemplo, healthcheck y estructura de contexto de tenant, sin lógica funcional completa). | Revisión de `routes/` y arranque del servicio. | Sprint 1 — Obligatorio |
| BE-03 | Arquitectura modular propuesta (rutas, handlers, servicios, repositorios, modelos). | Revisión de estructura de carpetas y documento de arquitectura. | Sprint 1 — Obligatorio |
| BE-04 | Documentación base de API disponible. | OpenAPI/Swagger o colección Postman/Bruno exportada. | Sprint 1 — Obligatorio |
| BE-05 | Validación de `X-Tenant-ID` junto con **autenticación del usuario**, **autorización sobre el tenant** y **filtrado por `tenant_id`** en endpoints que requieran contexto de tenant. | Prueba con y sin cabecera, con usuario no autorizado y con acceso cruzado entre dos tenants. | **Sprint 1 — Condicional / no obligatorio** mientras no existan endpoints funcionales que requieran contexto de tenant. **Sprint 2 — Bloqueante.** |
| BE-06 | Pruebas unitarias/integración de autenticación, autorización y aislamiento multi-tenant. | `cargo test` en verde. | Sprint 1 — Recomendado; Sprint 2 — Obligatorio |

> **Estado de referencia:** al cierre de la auditoría del Sprint 1 no existe aún `backend/` ni `Cargo.toml` en `develop`. Si el entregable no se completa, debe registrarse explícitamente como pendiente y no marcarse como `Done`.
>
> **Sobre BE-05:** en el Sprint 1 la validación de `X-Tenant-ID` es **condicional y no obligatoria**, porque aún no existen endpoints funcionales que requieran contexto de tenant. Pasa a ser **bloqueante en el Sprint 2**, junto con la autenticación, la autorización y el filtrado por `tenant_id`. La cabecera por sí sola nunca se considera un mecanismo de seguridad.

### 3.3 Frontend 1 y Frontend 2 — Robles y Paredes

| ID | Criterio | Verificación | Alcance |
|---|---|---|---|
| FE-01 | Proyecto React + Vite + TypeScript ejecutable. | `cd frontend && npm install && npm run dev` inicia en `http://localhost:5173`. | Sprint 1 — Obligatorio |
| FE-02 | `npm run lint` sin errores. | Ejecución de `oxlint`. | Sprint 1 — Obligatorio |
| FE-03 | `npm run build` sin errores. | Generación correcta de `dist/`. | Sprint 1 — Obligatorio |
| FE-04 | Rutas base disponibles: `/login`, `/dashboard`, `/products`, `/accounts`, `/settings`. | Navegación manual y revisión de `src/routes/AppRouter.tsx`. | Sprint 1 — Obligatorio |
| FE-05 | Tokens CSS multi-tenant definidos. | Revisión de `src/styles/tokens.css` y uso de variables. | Sprint 1 — Obligatorio |
| FE-06 | Estructura de componentes base creada (`ui/`, `feedback/`, `shared/`). | Revisión de `src/components/` y `UI_CONVENTIONS.md`. | Sprint 1 — Obligatorio |
| FE-07 | Diseño responsive validado desde `360px`. | Inspección en DevTools en 360, 768 y 1280 px. | Sprint 1 — Obligatorio (verificación inicial; la corrección completa de navegación móvil se registra en el bloque A de la sección 4). |
| FE-08 | Sin uso de `any` y `props` tipadas con `interface`. | Revisión de TypeScript. | Sprint 1 — Obligatorio |
| FE-09 | Cliente Axios que inyecta `X-Tenant-ID` únicamente como contexto. | Revisión de `src/services/api.ts`; no debe usarse como mecanismo de seguridad. | Sprint 1 — Recomendado; Sprint 2 — Obligatorio junto con autenticación y autorización |

> **Estado de referencia:** FE-01 a FE-06 están implementados en `develop` (PRs #3 y #4). FE-07 a FE-09 presentan observaciones registradas en la sección 4.

### 3.4 Base de Datos / DevOps — Cedeño

| ID | Criterio | Verificación | Alcance |
|---|---|---|---|
| DB-01 | PostgreSQL operativo mediante `docker-compose.yml`. | `docker compose up -d` y contenedor en estado `healthy`. | Sprint 1 — Obligatorio |
| DB-02 | `.env.example` documentado y sin secretos reales. | Revisión de variables y ausencia de credenciales productivas. | Sprint 1 — Obligatorio |
| DB-03 | Conexión local verificada. | Consulta SQL exitosa o healthcheck del servicio. | Sprint 1 — Obligatorio |
| DB-04 | Esquema inicial y relaciones definidas. | Revisión de scripts/migraciones y diagrama ER. | Sprint 1 — Recomendado; Sprint 2 — Obligatorio |
| DB-05 | Integridad referencial validada. | Prueba de claves foráneas y restricciones. | Sprint 1 — Recomendado; Sprint 2 — Obligatorio |

> **Estado de referencia:** en `develop` solo existe `frontend/.env.example` con `VITE_API_URL`; no hay `docker-compose.yml`, scripts SQL ni configuración de PostgreSQL todavía.

### 3.5 QA / Tester — Zambrano

| ID | Criterio | Verificación | Alcance |
|---|---|---|---|
| QA-01 | Estrategia inicial de pruebas documentada. | Este documento integrado en `develop`. | Sprint 1 — Obligatorio |
| QA-02 | Criterios de aceptación por área definidos. | Sección 3 de este documento. | Sprint 1 — Obligatorio |
| QA-03 | Plantilla de Pull Request disponible. | `.github/PULL_REQUEST_TEMPLATE.md` integrado en `develop`. | Sprint 1 — Obligatorio |
| QA-04 | Checklist de revisión de PR aplicado. | PRs del Sprint 1 con plantilla completa. | Sprint 1 — Obligatorio |
| QA-05 | Hallazgos de auditoría registrados con seguimiento. | Sección 4 de este documento. | Sprint 1 — Recomendado |

### 3.6 Scrum Master — Lima

| ID | Criterio | Verificación | Alcance |
|---|---|---|---|
| SM-01 | Tablero Kanban operativo con estados `Backlog` a `Done`. | Revisión de GitHub Projects. | Sprint 1 — Obligatorio |
| SM-02 | Acuerdos del equipo registrados. | Documentación o acta de acuerdos. | Sprint 1 — Obligatorio |
| SM-03 | Control del flujo de PRs hacia `develop`. | Ningún PR directo a `main`; revisiones registradas. | Sprint 1 — Obligatorio |
| SM-04 | Issues con descripción, responsable, prioridad, criterios de aceptación, sprint y etiqueta. | Revisión de Issues del Sprint 1. | Sprint 1 — Obligatorio |
| SM-05 | Cierre del Sprint con DoD verificado. | Checklist de DoD completo. | Sprint 1 — Obligatorio |

---

## 4. Hallazgos iniciales de auditoría QA

**Commit base auditado:** `f085067` (`feat(ui): add base component structure, multitenant tokens and UI con… (#4)`), último commit de `origin/develop` con código de `frontend/`. La rama de documentación parte de ese commit; se verificó que `git diff f085067..HEAD -- frontend README.md` no devuelve cambios.

**Alcance:** código de `frontend/` y documentación raíz en `develop`, correspondiente a los PRs #3 (inicialización del frontend) y #4 (estructura base de componentes, tokens y convenciones UI).

**Método:** inspección de archivos y ejecución de comandos de solo lectura desde la raíz del repositorio. Los números de línea corresponden al commit `f085067`.

**Criterio de clasificación:**

- **Bloque A:** discrepancias u observaciones comprobadas frente a definiciones vigentes del propio repositorio (`README.md`, `UI_CONVENTIONS.md`). Requieren corrección y seguimiento.
- **Bloque B:** oportunidades de mejora planificadas para el Sprint 2. **No representan incumplimiento del Sprint 1**, porque dependen de componentes, endpoints o prácticas aún no exigidas en la base técnica.

### 4.1 Bloque A — Discrepancias y observaciones comprobadas respecto a definiciones actuales

#### A-01 — Nomenclatura de ramas y flujo en `README.md`

- **Ruta y líneas exactas:**
  - `README.md:105`: `| developer | Rama de integración de las funcionalidades desarrolladas. |`
  - `README.md:111-115`: flujo de trabajo con “Actualizar la rama `developer`”, “Crear una rama de trabajo desde `developer`” y “Crear un Pull Request hacia `developer`”.
  - `README.md:126-127`: convención `feature/` (`feature/auth-login`, `feature/product-crud`).
  - `README.md:202` y `README.md:220`: DoD y “Estado actual” referidos a `developer`.
- **Definición vigente del repositorio:** las ramas reales son `develop` (integración) y `main` (estable); los PRs #3 y #4 se integraron en `develop`. Las ramas de trabajo usan `feat/` (por ejemplo, `origin/feat/ui-base-structure`) y `docs/` (rama actual).
- **Comandos verificados (desde la raíz):**

  ```powershell
  git show f085067:README.md | Select-String -Pattern 'developer|feature/'
  git branch -a
  git log -n 5 --oneline --decorate
  ```

- **Resultado observado:** `git branch -a` lista `develop`, `main`, `origin/develop`, `origin/feat/ui-base-structure`, etc.; no existe `developer`. `git log` muestra `f085067 (origin/develop, develop)`.
- **Impacto:** un colaborador nuevo puede crear ramas o PRs contra una rama inexistente (`developer`) o usar un prefijo distinto (`feature/`).
- **Recomendación:** corregir `README.md` para usar `develop` y `feat/`, y actualizar el checklist de “Estado actual”. Debe hacerse en un PR `docs`, sin mezclar cambios funcionales.
- **Criterio de cierre:** `README.md` alineado con `develop`, `feat/` y el estado real del monorepo.

#### A-02 — Colores Tailwind fijos frente a los tokens de `tokens.css`

- **Definición vigente:** `frontend/docs/UI_CONVENTIONS.md:15` exige “No usar colores hexadecimales directos (`#hex`) en componentes; usar las variables de `src/styles/tokens.css`”. Los tokens están definidos en `frontend/src/styles/tokens.css:3-15` (`--color-primary`, `--bg-app`, `--bg-surface`, `--bg-muted`, `--text-main`, `--text-muted`, etc.).
- **Evidencia en el código (commit `f085067`):**
  - `frontend/src/layouts/AppLayout.tsx:31`: `bg-slate-50 text-slate-900`; `:33`: `w-64 bg-slate-900 text-white`; `:46-47`: `bg-slate-800/80`, `text-slate-400`; `:74-75`: `bg-blue-600`, `text-slate-300`, `hover:bg-slate-800`; `:87`: `border-slate-800 bg-slate-950/50`; `:90`: `bg-blue-500/20 text-blue-400`; `:120,123,126,133`: `text-slate-800`, `text-slate-500`, `bg-slate-100`, `bg-slate-50/70`.
  - `frontend/src/pages/dashboard/DashboardOverviewPage.tsx:9-12`: `text-blue-600`, `bg-blue-50`, `text-indigo-600`, `bg-indigo-50`, `text-emerald-600`, `bg-emerald-50`, `text-violet-600`, `bg-violet-50`; `:18`: `from-blue-900 to-slate-900`; `:37,39-40`: `bg-white`, `text-slate-500`, `text-slate-800`.
  - `frontend/src/pages/auth/LoginPage.tsx:20-27`: `bg-slate-900`, `bg-white`, `bg-blue-50`, `text-blue-600`, `text-slate-800`, `text-slate-500`; `:40,58,75`: `bg-slate-50`, `text-slate-800`, `focus:ring-blue-500`; `:84`: `bg-blue-600 hover:bg-blue-700`.
  - `frontend/src/pages/accounts/AccountsPage.tsx:15-16,21,24,28,32,37-38,50`: `text-slate-800`, `text-slate-500`, `bg-white`, `bg-blue-50`, `text-blue-600`, `bg-blue-100`, `text-blue-700`, `bg-slate-100`, `text-slate-600`.
  - `frontend/src/pages/products/ProductsListPage.tsx:16-17,19,26,38,50,56,61,63`: `text-slate-800`, `text-slate-500`, `bg-blue-600`, `bg-white`, `bg-slate-50`, `text-blue-600`, `bg-slate-100`, `text-slate-900`, `text-emerald-600`.
  - `frontend/src/pages/settings/TenantSettingsPage.tsx:11-18,29,38,50-53,59`: `text-slate-800`, `text-slate-500`, `bg-white`, `text-blue-600`, `bg-slate-50`, `bg-slate-100`, `text-slate-700`, `bg-blue-600`.
- **Contraste (uso correcto):** `frontend/src/components/ui/Button.tsx:23-24` usa `bg-[var(--color-primary)]`, `text-[var(--text-main)]`, `bg-[var(--bg-surface)]` y `border-[var(--border-subtle)]`.
- **Comandos verificados:**

  ```powershell
  Select-String -Path frontend/src/layouts/AppLayout.tsx -Pattern 'bg-slate|text-slate|bg-blue'
  Get-ChildItem frontend/src/pages -Recurse -Include *.tsx | Select-String -Pattern 'bg-(blue|slate|white|emerald|indigo|violet)-|text-(blue|slate|white|emerald|indigo|violet)-'
  Select-String -Path frontend/src/styles/tokens.css -Pattern '--color-primary|--bg-|--text-'
  ```

- **Impacto:** la personalización por tenant vía tokens queda parcialmente anulada; los colores se duplican y son difíciles de mantener.
- **Recomendación:** migrar las clases de color de superficies, textos y color primario a utilidades basadas en variables (`bg-[var(--bg-surface)]`, `text-[var(--text-main)]`, `bg-[var(--color-primary)]`, etc.).
- **Criterio de cierre:** las vistas principales no usan clases de color fijas para superficies, textos ni color primario; solo los tokens.

#### A-03 — Sidebar fijo sin colapso móvil en `AppLayout.tsx`

- **Definición vigente:** `frontend/docs/UI_CONVENTIONS.md:10` exige diseño mobile-first desde `360px`; `:11` recomienda envolver las vistas en `ResponsiveContainer`.
- **Evidencia en el código:**
  - `frontend/src/layouts/AppLayout.tsx:31`: contenedor `flex h-screen`.
  - `frontend/src/layouts/AppLayout.tsx:33`: `<aside className="w-64 bg-slate-900 ...">` fijo, sin clases `hidden`, `lg:block` ni estado de apertura.
  - `frontend/src/layouts/AppLayout.tsx:113`: cierre `</aside>`; `:116`: área de contenido `flex-1`; `:118`: header `px-8`; `:133`: main `p-8`.
  - No existen marcadores de menú móvil: la búsqueda de `lg:hidden|md:hidden|sm:hidden|hamburger|Menu|toggle` devuelve **0 coincidencias**.
  - `frontend/src/components/shared/ResponsiveContainer.tsx:8-11` existe con `max-w-7xl mx-auto px-4 sm:px-6 lg:px-8`, pero no se usa en `AppLayout`.
- **Comandos verificados:**

  ```powershell
  Select-String -Path frontend/src/layouts/AppLayout.tsx -Pattern 'w-64|aside|hidden|menu'
  (Select-String -Path frontend/src/layouts/AppLayout.tsx -Pattern 'lg:hidden|md:hidden|sm:hidden|hamburger|Menu|toggle').Count
  Select-String -Path frontend/src/components/shared/ResponsiveContainer.tsx -Pattern 'max-w|px-'
  ```

- **Resultado observado:** el conteo de marcadores móviles es `0`; el sidebar permanece visible con ancho fijo de `16rem` (`w-64`).
- **Impacto:** en pantallas de `360px` el contenido dispone de muy poco ancho y la navegación no cumple el enfoque mobile-first.
- **Recomendación:** implementar menú colapsable (drawer/off-canvas) para resoluciones menores a `lg`, con botón de apertura/cierre y cierre al navegar; usar `ResponsiveContainer` en las vistas.
- **Criterio de cierre:** navegación funcional y sin desbordamiento horizontal en `360px`, `768px` y `1280px`.

### 4.2 Bloque B — Oportunidades de mejora para el Sprint 2 (no representan incumplimiento del Sprint 1)

> Las siguientes observaciones **no son incumplimientos del Sprint 1**: la base técnica exigida no incluye runner de pruebas, modo `strict` ni la integración completa de componentes/API. Se registran para planificación del Sprint 2.

#### B-01 — Ausencia de runner de pruebas (`Vitest`)

- **Evidencia:**
  - `frontend/package.json:6-11`: scripts `dev`, `build`, `lint`, `preview`; **no existe** `test`.
  - `frontend/package.json:21-32`: `devDependencies` con TypeScript, Vite, oxlint, Tailwind y tipos; **no incluye** `vitest`, `jest`, `@testing-library/*`, `playwright` ni `cypress`.
  - La búsqueda de `test|vitest|jest|testing-library` en `frontend/package.json` devuelve **0 coincidencias**; tampoco hay carpeta `tests/`, `__tests__/` ni archivos `*.test.*` / `*.spec.*`.
- **Comandos verificados:**

  ```powershell
  Select-String -Path frontend/package.json -Pattern '"scripts"|"dev"|"build"|"lint"|"preview"|"test"|vitest|jest|testing-library'
  (Select-String -Path frontend/package.json -Pattern 'test|vitest|jest|testing-library').Count
  ```

- **Impacto:** no hay red de seguridad automatizada para regresiones; las validaciones del Sprint 1 son manuales y de compilación.
- **Plan Sprint 2:** incorporar Vitest + React Testing Library, script `test`, y pruebas de `tenantStore`, router, interceptor Axios y componentes compartidos.
- **Criterio de cierre (Sprint 2):** `npm test` ejecuta pruebas en verde y se integra al flujo de PR.

#### B-02 — `"strict": true` pendiente en `tsconfig.app.json`

- **Evidencia:** `frontend/tsconfig.app.json:2` abre `compilerOptions`; `:19-23` define `noUnusedLocals`, `noUnusedParameters`, `erasableSyntaxOnly` y `noFallthroughCasesInSwitch`, pero **no** define `"strict": true`. La búsqueda de `strict` en el archivo devuelve **0 coincidencias**.
- **Comandos verificados:**

  ```powershell
  Select-String -Path frontend/tsconfig.app.json -Pattern 'strict|noUnused|noFallthrough'
  (Select-String -Path frontend/tsconfig.app.json -Pattern 'strict').Count
  ```

- **Impacto:** el chequeo de tipos es menos estricto de lo recomendado para un proyecto TypeScript; pueden pasar `null`/`undefined` no controlados.
- **Plan Sprint 2:** activar `"strict": true`, corregir los errores resultantes y mantener `npm run build` en verde.
- **Criterio de cierre (Sprint 2):** `tsc -b` compila con `strict` activo y sin errores.

#### B-03 — Componentes compartidos y `services/api.ts` sin integrar en las vistas

- **Evidencia:**
  - Existen `frontend/src/components/ui/Button.tsx`, `frontend/src/components/feedback/EmptyState.tsx`, `frontend/src/components/shared/ResponsiveContainer.tsx` y `frontend/src/services/api.ts`.
  - `frontend/src/services/api.ts:4-18` crea el cliente Axios y el interceptor que asigna `config.headers['X-Tenant-ID'] = currentTenant.id`; **no** implementa autenticación ni autorización.
  - La búsqueda en `frontend/src` de imports/uso de `services/api`, `components/ui/Button`, `components/feedback/EmptyState` y `components/shared/ResponsiveContainer` devuelve **0 coincidencias** (búsqueda sensible a mayúsculas).
  - Las páginas usan botones nativos: `frontend/src/pages/auth/LoginPage.tsx:82`, `frontend/src/pages/products/ProductsListPage.tsx:19`, `frontend/src/pages/settings/TenantSettingsPage.tsx:59`, `frontend/src/pages/accounts/AccountsPage.tsx:50`.
- **Comandos verificados:**

  ```powershell
  Get-ChildItem frontend/src -Recurse -Include *.ts,*.tsx | Select-String -CaseSensitive -Pattern "services/api|components/ui/Button|components/feedback/EmptyState|components/shared/ResponsiveContainer"
  Select-String -Path frontend/src/services/api.ts -Pattern 'axios|baseURL|X-Tenant-ID|interceptors'
  ```

- **Impacto:** la base está creada pero no se aprovecha; hay duplicación de estilos y el flujo HTTP real aún no se ejerce.
- **Plan Sprint 2:** integrar `Button`, `EmptyState` y `ResponsiveContainer` en las vistas; consumir `services/api.ts` cuando existan endpoints; mantener `X-Tenant-ID` solo como contexto y añadir autenticación/autorización en el backend.
- **Criterio de cierre (Sprint 2):** las vistas principales usan los componentes compartidos y al menos un flujo consume `services/api.ts`.

### 4.3 Conclusión de la auditoría

El Sprint 1 deja una **base frontend ejecutable** (React + Vite + TypeScript + Tailwind, rutas base, tokens y estructura de componentes) y una plantilla de PR operativa. El **bloque A** contiene discrepancias comprobadas frente a las definiciones vigentes del repositorio y debe corregirse para alinear documentación, estilos y responsive con `README.md` y `UI_CONVENTIONS.md`. El **bloque B** no representa incumplimiento del Sprint 1: son mejoras planificadas para el Sprint 2, dependientes de endpoints, lógica de negocio y componentes aún no implementados. Se recomienda priorizar en el Sprint 2: activar pruebas automatizadas (B-01), `strict` (B-02), integrar componentes/API (B-03) y cerrar las discrepancias A-01 a A-03.

---

## Anexos

### A. Comandos de verificación rápida

```bash
# Frontend
cd frontend
npm install
npm run lint
npm run build
npm run dev

# Backend (cuando exista)
cd backend
cargo check
cargo clippy -- -D warnings
cargo test

# Entorno local (cuando exista docker-compose.yml)
docker compose up -d
docker compose ps
docker compose down
```

### B. Referencias

- `README.md` — alcance, stack, flujo Git y Definition of Done.
- `frontend/README.md` — ejecución y estructura del frontend.
- `frontend/docs/UI_CONVENTIONS.md` — convenciones visuales y de componentes.
- `.github/PULL_REQUEST_TEMPLATE.md` — checklist obligatorio de PR.
- GitHub Projects — tablero Kanban e Issues del Sprint 1.
