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
| Multi-tenant (transversal) | Propagación de `X-Tenant-ID`, aislamiento por `tenant_id`, validación de roles | En cada PR que toque datos o autenticación | QA + Backend |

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

**Cobertura mínima esperada para el Sprint 1:** compilación limpia, rutas iniciales definidas y al menos una prueba de integración por módulo crítico (autenticación y contexto de tenant).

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

| ID | Verificación | Criterio de aceptación |
|---|---|---|
| MT-01 | Propagación de `X-Tenant-ID` | El frontend envía la cabecera en cada petición autenticada y el backend la valida. |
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
| Se respeta el aislamiento por `tenant_id` / `X-Tenant-ID`. | Seguridad multi-tenant. |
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

Los siguientes criterios son verificables y objetivos. Un entregable se considera cerrado cuando **todos** sus criterios obligatorios están cumplidos y existe evidencia en el PR o en el Issue correspondiente.

### 3.1 Backend 1 y Backend 2 — Pita y Ushiña

| ID | Criterio | Verificación | Obligatorio |
|---|---|---|---|
| BE-01 | Estructura base del backend en Rust creada y compilable. | `cargo check` sin errores. | Sí |
| BE-02 | Rutas iniciales de la API definidas (por ejemplo, healthcheck y contexto de tenant). | Revisión de `routes/` y prueba con Postman/Bruno. | Sí |
| BE-03 | Arquitectura modular propuesta (rutas, handlers, servicios, repositorios, modelos). | Revisión de estructura de carpetas y documento de arquitectura. | Sí |
| BE-04 | Documentación base de API disponible. | OpenAPI/Swagger o colección Postman/Bruno exportada. | Sí |
| BE-05 | Validación de la cabecera `X-Tenant-ID` en los endpoints que lo requieran. | Prueba con y sin cabecera; respuesta esperada. | Sí |
| BE-06 | Al menos una prueba unitaria o de integración ejecutable. | `cargo test` en verde. | Recomendado |

> **Estado de referencia:** al cierre de la auditoría del Sprint 1 no existe aún `backend/` ni `Cargo.toml` en `develop`. Si el entregable no se completa, debe registrarse explícitamente como pendiente y no marcarse como `Done`.

### 3.2 Frontend 1 y Frontend 2 — Robles y Paredes

| ID | Criterio | Verificación | Obligatorio |
|---|---|---|---|
| FE-01 | Proyecto React + Vite + TypeScript ejecutable. | `cd frontend && npm install && npm run dev` inicia en `http://localhost:5173`. | Sí |
| FE-02 | `npm run lint` sin errores. | Ejecución de `oxlint`. | Sí |
| FE-03 | `npm run build` sin errores. | Generación correcta de `dist/`. | Sí |
| FE-04 | Rutas base disponibles: `/login`, `/dashboard`, `/products`, `/accounts`, `/settings`. | Navegación manual y revisión de `src/routes/AppRouter.tsx`. | Sí |
| FE-05 | Tokens CSS multi-tenant definidos. | Revisión de `src/styles/tokens.css` y uso de variables. | Sí |
| FE-06 | Estructura de componentes base creada (`ui/`, `feedback/`, `shared/`). | Revisión de `src/components/` y `UI_CONVENTIONS.md`. | Sí |
| FE-07 | Diseño responsive validado desde `360px`. | Inspección en DevTools en 360, 768 y 1280 px. | Sí |
| FE-08 | Sin uso de `any` y `props` tipadas con `interface`. | Revisión de TypeScript. | Sí |
| FE-09 | Cliente Axios con inyección de `X-Tenant-ID`. | Revisión de `src/services/api.ts`. | Recomendado |

> **Estado de referencia:** FE-01 a FE-06 están implementados en `develop` (PRs #3 y #4). FE-07 a FE-09 presentan observaciones menores registradas en la sección 4.

### 3.3 Base de Datos / DevOps — Cedeño

| ID | Criterio | Verificación | Obligatorio |
|---|---|---|---|
| DB-01 | PostgreSQL operativo mediante `docker-compose.yml`. | `docker compose up -d` y contenedor en estado `healthy`. | Sí |
| DB-02 | `.env.example` documentado y sin secretos reales. | Revisión de variables y ausencia de credenciales productivas. | Sí |
| DB-03 | Conexión local verificada. | Consulta SQL exitosa o healthcheck del servicio. | Sí |
| DB-04 | Esquema inicial y relaciones definidas. | Revisión de scripts/migraciones y diagrama ER. | Recomendado |
| DB-05 | Integridad referencial validada. | Prueba de claves foráneas y restricciones. | Recomendado |

> **Estado de referencia:** en `develop` solo existe `frontend/.env.example` con `VITE_API_URL`; no hay `docker-compose.yml`, scripts SQL ni configuración de PostgreSQL todavía.

### 3.4 QA / Tester — Zambrano

| ID | Criterio | Verificación | Obligatorio |
|---|---|---|---|
| QA-01 | Estrategia inicial de pruebas documentada. | Este documento integrado en `develop`. | Sí |
| QA-02 | Criterios de aceptación por área definidos. | Sección 3 de este documento. | Sí |
| QA-03 | Plantilla de Pull Request disponible. | `.github/PULL_REQUEST_TEMPLATE.md` integrado en `develop`. | Sí |
| QA-04 | Checklist de revisión de PR aplicado. | PRs del Sprint 1 con plantilla completa. | Sí |
| QA-05 | Hallazgos de auditoría registrados con seguimiento. | Sección 4 de este documento. | Recomendado |

### 3.5 Scrum Master — Lima

| ID | Criterio | Verificación | Obligatorio |
|---|---|---|---|
| SM-01 | Tablero Kanban operativo con estados `Backlog` a `Done`. | Revisión de GitHub Projects. | Sí |
| SM-02 | Acuerdos del equipo registrados. | Documentación o acta de acuerdos. | Sí |
| SM-03 | Control del flujo de PRs hacia `develop`. | Ningún PR directo a `main`; revisiones registradas. | Sí |
| SM-04 | Issues con descripción, responsable, prioridad, criterios de aceptación, sprint y etiqueta. | Revisión de Issues del Sprint 1. | Sí |
| SM-05 | Cierre del Sprint con DoD verificado. | Checklist de DoD completo. | Sí |

---

## 4. Hallazgos iniciales de auditoría QA

**Alcance de la revisión:** código actual de `frontend/` en `develop`, correspondiente a los PRs #3 (inicialización del frontend) y #4 (estructura base de componentes, tokens y convenciones UI).

**Carácter:** observaciones técnicas constructivas. **Ninguna bloquea el cierre del Sprint 1**; se registran para seguimiento en el Sprint 2.

### 4.1 Resumen de hallazgos

| ID | Hallazgo | Severidad | Área | Seguimiento |
|---|---|---|---|---|
| H-01 | Uso de clases de color Tailwind directas en lugar de variables de `tokens.css`. | Media | Frontend | Sprint 2 |
| H-02 | Sidebar fijo de `w-64` sin menú colapsable para móvil. | Media | Frontend | Sprint 2 |
| H-03 | Cliente Axios y componentes compartidos creados pero no integrados en las vistas. | Baja | Frontend | Sprint 2 |
| H-04 | Ausencia de runner de pruebas (`Vitest`) y de `"strict": true` en TypeScript. | Media | Frontend / QA | Sprint 2 |
| H-05 | Discrepancia documental en `README.md` raíz (`developer`/`feature/` vs. `develop`/`feat/`). | Baja | Documentación | Sprint 2 |

### 4.2 Detalle de hallazgos

#### H-01 — Colores Tailwind directos en lugar de tokens CSS

- **Evidencia:** páginas como `DashboardOverviewPage.tsx`, `ProductsListPage.tsx`, `AccountsPage.tsx`, `TenantSettingsPage.tsx` y `AppLayout.tsx` usan clases como `bg-blue-600`, `bg-slate-900`, `text-slate-800`, `bg-slate-50`, etc.
- **Impacto:** dificulta la personalización visual por tenant y contradice la convención de usar las variables de `src/styles/tokens.css`.
- **Recomendación:** reemplazar progresivamente las clases de color fijas por utilidades basadas en variables CSS (`bg-[var(--bg-surface)]`, `text-[var(--text-main)]`, `bg-[var(--color-primary)]`, etc.), como ya hace `Button.tsx`.
- **Criterio de cierre (Sprint 2):** las vistas principales no contienen colores hexadecimales ni clases de color fijas para superficies, textos y color primario.

#### H-02 — Sidebar no responsive en `AppLayout.tsx`

- **Evidencia:** el layout usa `<aside className="w-64 ...">` de forma permanente, sin botón de menú ni comportamiento colapsable.
- **Impacto:** en pantallas de `360px` el área de contenido queda comprimida y la experiencia móvil incumple el enfoque mobile-first de `UI_CONVENTIONS.md`.
- **Recomendación:** implementar un menú colapsable (drawer u off-canvas) para resoluciones menores a `lg`, manteniendo el sidebar fijo en escritorio. Reutilizar `ResponsiveContainer` cuando aplique.
- **Criterio de cierre (Sprint 2):** navegación funcional y sin desbordamiento horizontal en `360px`, `768px` y `1280px`.

#### H-03 — Cliente Axios y componentes compartidos sin integrar

- **Evidencia:** `src/services/api.ts` define el interceptor de `X-Tenant-ID`, pero no se importa en ninguna página. `Button`, `EmptyState` y `ResponsiveContainer` existen en `src/components/` pero no se utilizan en las vistas.
- **Impacto:** la base está creada, pero no se está aprovechando; hay duplicación de estilos de botones y estados vacíos no estandarizados.
- **Recomendación:** integrar gradualmente los componentes compartidos en las páginas y consumir la API real cuando el backend esté disponible. Mantener datos mock solo como fallback de desarrollo.
- **Criterio de cierre (Sprint 2):** las vistas principales usan los componentes compartidos y al menos un flujo consume `services/api.ts`.

#### H-04 — Ausencia de pruebas automatizadas y de `"strict": true`

- **Evidencia:** `frontend/package.json` no tiene script `test` ni dependencias de Vitest/Jest/Testing Library. `tsconfig.app.json` no define `"strict": true`.
- **Impacto:** no hay red de seguridad automatizada para regresiones y el tipado es menos estricto de lo recomendado.
- **Recomendación:** incorporar Vitest + React Testing Library, añadir script `test`, crear las primeras pruebas de store, router e interceptor Axios, y activar `"strict": true` evaluando los errores resultantes.
- **Criterio de cierre (Sprint 2):** `npm test` ejecuta pruebas en verde y `tsc` compila con `strict` activo.

#### H-05 — Discrepancia documental en el README raíz

- **Evidencia:** `README.md` menciona la rama `developer` y la convención `feature/`, mientras que el repositorio usa `develop` y `feat/`. También declara pendientes el frontend y la estructura del monorepo, que ya existen parcialmente.
- **Impacto:** puede inducir a error a nuevos colaboradores y a las revisiones de PR.
- **Recomendación:** actualizar el README para reflejar `develop` y `feat/`, y ajustar el checklist de “Estado actual”. Esta corrección debe hacerse en un PR de tipo `docs`, sin mezclarla con cambios funcionales.
- **Criterio de cierre (Sprint 2):** README alineado con las ramas y convenciones reales del repositorio.

### 4.3 Conclusión de la auditoría

El Sprint 1 deja una **base frontend ejecutable y una estructura de componentes y tokens coherente con la arquitectura multi-tenant**. Los hallazgos son de naturaleza evolutiva y no impiden el cierre del Sprint 1. Se recomienda priorizar en el Sprint 2: activar pruebas automatizadas (H-04), completar el responsive del layout (H-02) y alinear los estilos con los tokens (H-01), en ese orden.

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
