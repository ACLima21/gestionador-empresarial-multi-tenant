# Gestionador Empresarial Multi-Tenant

Sistema web de gestión empresarial diseñado para que múltiples empresas (**tenants**) administren sus operaciones desde una misma plataforma, manteniendo sus datos, usuarios, clientes, productos, inventario y ventas completamente aislados entre sí.

---

## Estado actual del proyecto

El MVP contempla los **9 módulos empresariales** conectados extremo a extremo (PostgreSQL 16 + SQLx + Rust/Axum + React 19/TypeScript):

| Módulo | Ruta Web | Endpoints API (`/api/v1`) | Estado |
|---|---|---|---|
| **Autenticación** | `/login`, `/register` | `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me` | Implementado |
| **Empresas (Multi-Tenant)** | Sidebar + `/settings` | `GET /auth/tenants`, `POST /auth/switch-tenant`, `GET /tenants/branding` | Implementado |
| **Usuarios y Roles** | `/users` | `GET/POST /users`, `PATCH/DELETE /users/{id}` | Implementado |
| **Dashboard** | `/dashboard` | KPIs reales (`/customers`, `/products`, `/sales/summary`, `/health`) | Implementado |
| **Clientes** | `/customers` | `GET/POST /customers`, `GET/PATCH/DELETE /customers/{id}` | Implementado |
| **Productos** | `/products` | `GET/POST /products`, `GET/PATCH/DELETE /products/{id}` | Implementado |
| **Inventario** | `/inventory` | `GET/POST /inventory/movements` (kardex transaccional `FOR UPDATE`) | Implementado |
| **Ventas** | `/sales` | `GET/POST /sales`, `GET /sales/summary`, `GET /sales/{id}`, `POST /sales/{id}/cancel` | Implementado |
| **Configuración** | `/settings` | `GET/PATCH /tenants/me` (nombre, branding CSS en vivo, locale, moneda, zona horaria) | Implementado |

---

## Stack tecnológico

| Capa | Tecnología | Propósito |
|---|---|---|
| **Base de datos** | PostgreSQL 16 (Docker Compose) | Persistencia, integridad referencial y aislamiento por `tenant_id`. |
| **Backend** | Rust (`>= 1.89`) + Axum + SQLx | API REST (`/api/v1`), JWT HS256, Argon2id, RBAC y migraciones SQLx automáticas. |
| **Frontend** | React 19 + TypeScript (`strict`) + Vite | SPA responsive, Tailwind CSS v4 con tokens por tenant, React Router v7, Zustand, Axios y Lucide. |
| **Pruebas** | `cargo test` (`sqlx::test`), Vitest + Testing Library, `oxlint`, `smoke-test.ps1` | Validación local sin GitHub Actions (acuerdo del equipo). |

---

## Arquitectura del monorepo

```text
gestionador-empresarial-multi-tenant/
├── backend/
│   ├── migrations/
│   │   ├── 0001_init.sql                  # tenants, users, memberships, customers, products
│   │   ├── 0002_constraints_format.sql    # restricciones de formato de subdomain/nombres
│   │   └── 0003_inventory_and_sales.sql   # inventory_movements, sales, sale_items
│   ├── scripts/smoke-test.ps1             # prueba end-to-end (PowerShell 5.1 y 7+)
│   ├── src/
│   │   ├── middleware/auth.rs             # validación JWT + membresía activa en BD (TenantCtx)
│   │   └── modules/                       # auth, tenants, users, customers, products, inventory, sales
│   ├── tests/api.rs                       # pruebas de integración y aislamiento multi-tenant
│   └── .env.example
├── frontend/
│   ├── docs/UI_CONVENTIONS.md             # convenciones visuales y tokens obligatorios
│   ├── src/
│   │   ├── components/                    # ui (Button, Input, Modal, Badge), feedback, shared
│   │   ├── layouts/AppLayout.tsx          # navegación responsive + selector multi-empresa
│   │   ├── pages/                         # auth, dashboard, customers, products, inventory, sales, users, settings
│   │   ├── routes/                        # AppRouter, ProtectedRoute (RBAC), PublicRoute
│   │   ├── services/                      # api.ts (Axios + JWT + X-Tenant-ID) y servicios por módulo
│   │   └── store/                         # authStore.ts y tenantStore.ts (Zustand)
│   └── .env.example
├── docs/                                  # architecture/, api/, database/, qa/
├── docker-compose.yml                     # servicio PostgreSQL 16 local con healthcheck y volumen
└── .env.example                           # credenciales locales para Docker Compose
```

---

## Guía rápida: cómo levantar y ejecutar la aplicación desde cero

### Requisitos previos

- **Git**
- **Docker** y **Docker Compose** (para PostgreSQL 16 local)
- **Rust 1.89 o superior** (`rustc` y `cargo` vía https://rustup.rs)
- **Node.js 20+** y **npm**

### Paso 1 — Clonar el repositorio

```bash
git clone https://github.com/ACLima21/gestionador-empresarial-multi-tenant.git
cd gestionador-empresarial-multi-tenant
git checkout develop
```

### Paso 2 — Levantar la Base de Datos (PostgreSQL 16 con Docker Compose)

En la **raíz del repositorio**:

```bash
# Copiar variables de ejemplo para Docker Compose
cp .env.example .env

# Levantar PostgreSQL 16 en segundo plano
docker compose up -d

# Verificar que el contenedor "gestionador-db" aparezca como "healthy"
docker compose ps
```

> **Conexión por defecto (solo desarrollo local):**
> - Host: `127.0.0.1:5432`
> - Usuario / Contraseña / BD: `gestionador` / `gestionador` / `gestionador`
> - Los datos persisten en el volumen Docker `pgdata`. Para reiniciar desde cero: `docker compose down -v && docker compose up -d`.

### Paso 3 — Configurar y ejecutar el Backend (Rust + Axum + SQLx)

En una terminal dentro de `backend/`:

```bash
cd backend
cp .env.example .env
```

Edita `backend/.env` y **reemplaza `JWT_SECRET`** por un secreto propio de **al menos 32 caracteres** (el backend rechaza arrancar con el valor de ejemplo por seguridad):

```env
DATABASE_URL=postgres://gestionador:gestionador@127.0.0.1:5432/gestionador
JWT_SECRET=mi-secreto-local-seguro-de-al-menos-32-caracteres-2026
JWT_TTL_HOURS=8
PORT=8080
CORS_ORIGINS=http://localhost:5173
RUST_LOG=info,tower_http=debug
```

Luego inicia el servidor:

```bash
cargo run
```

Al arrancar, el backend:
1. Se conecta a PostgreSQL (`DATABASE_URL`).
2. **Aplica automáticamente todas las migraciones SQLx** (`0001_init.sql`, `0002_constraints_format.sql`, `0003_inventory_and_sales.sql`) sin pasos manuales extra.
3. Queda escuchando en `http://localhost:8080/api/v1`.
4. Comprueba que está operativo visitando: `http://localhost:8080/api/v1/health` (debe responder `{"status":"success","data":{"database":"up","service":"up"},...}`).

### Paso 4 — Configurar y ejecutar el Frontend (React + Vite)

En una **segunda terminal** dentro de `frontend/`:

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Abre en tu navegador: **http://localhost:5173**

---

## Datos de demostración (2 empresas con identidades distintas) y Backup de BD

El repositorio incluye datos de demostración completos para **todas las tablas** (`tenants`, `users`, `memberships`, `customers`, `products`, `inventory_movements`, `sales`, `sale_items`) con **2 empresas de rubros e identidades visuales distintas**:

| Empresa | Subdominio | Plan | Identidad Visual (`tokens.css`) | Zona / Locale |
|---|---|---|---|---|
| **TecnoAndina S.A.** (Tecnología y POS) | `tecnoandina` | `enterprise` | Azul corporativo (`#1d4ed8` / `#0f172a`) | `es-EC` · `America/Guayaquil` |
| **VerdeOrgánico Cía. Ltda.** (Alimentos orgánicos) | `verdeorganico` | `pro` | Verde esmeralda (`#059669` / `#065f46`) | `es-CO` · `America/Bogota` |

### Credenciales de prueba (contraseña para todos: `Demo1234!`)

| Correo | Empresa | Rol | Nota |
|---|---|---|---|
| `admin@tecnoandina.demo` | TecnoAndina S.A. **y** VerdeOrgánico | `admin` / `manager` | **Usuario multi-empresa** (permite probar selector en login y `switch-tenant` en el sidebar) |
| `manager@tecnoandina.demo` | TecnoAndina S.A. | `manager` | Gestión de productos, inventario, clientes y ventas |
| `operador@tecnoandina.demo` | TecnoAndina S.A. | `operator` | Solo lectura de productos/inventario; crea ventas y clientes |
| `admin@verdeorganico.demo` | VerdeOrgánico Cía. Ltda. | `admin` | Al iniciar sesión, el tema de toda la app cambia a verde esmeralda |
| `manager@verdeorganico.demo` | VerdeOrgánico Cía. Ltda. | `manager` | Gestión operativa de VerdeOrgánico |
| `operador@verdeorganico.demo` | VerdeOrgánico Cía. Ltda. | `operator` | Operación en punto de venta de VerdeOrgánico |

### Cargar datos demo, hacer backup y restaurar la BD

1. **Cargar datos demo sobre la BD ya migrada por `cargo run`** (recomendado para usar con el backend SQLx):
   ```powershell
   .\backend\scripts\restore-db.ps1 -Mode Seed
   ```
   *(En Linux/macOS: `docker exec -i gestionador-db psql -U gestionador -d gestionador < backend/scripts/seed-demo.sql`)*

2. **Respaldo SQL completo incluido en el repositorio (`docs/database/backup-demo.sql`):**
   Contiene tanto el esquema completo (`0001` + `0002` + `0003`) como todos los datos de ambas empresas demo. Para restaurarlo en una BD vacía (ideal para inspección en pgAdmin/DBeaver o demos rápidas):
   ```powershell
   .\backend\scripts\restore-db.ps1 -Mode Backup
   ```

3. **Generar un backup actualizado (`pg_dump`) en cualquier momento:**
   ```powershell
   .\backend\scripts\backup-db.ps1 -OutputPath "docs/database/backup-latest.sql"
   ```

---

## Cómo usar la aplicación (flujo completo)

1. **Crear tu primera empresa (Tenant) y usuario administrador:**
   - Al entrar a `http://localhost:5173` sin sesión, el sistema te redirige automáticamente a `/login`.
   - Haz clic en **"Crear cuenta empresarial"** (`/register`).
   - Ingresa nombre de empresa (ej. `Corporación Andina S.A.`), subdominio (se sugiere automáticamente, ej. `corporacion-andina`), nombre completo, correo y contraseña (mínimo 8 caracteres).
   - El sistema crea la empresa aislada, asigna el rol `admin` y te lleva al **Dashboard** (`/dashboard`).
2. **Personalizar tu empresa (`/settings`):**
   - Como `admin`, puedes actualizar el nombre comercial, colores primario/secundario (actualiza los tokens CSS en vivo), URL del logo, idioma, moneda y zona horaria (`PATCH /api/v1/tenants/me`).
3. **Gestionar usuarios y roles (`/users`):**
   - Crea miembros adicionales para tu empresa con rol `admin`, `manager` u `operator`, cambia roles o remueve accesos.
   - Permisos aplicados en backend (y reflejados en UI):
     - `admin`: acceso total (usuarios, configuración, productos, inventario, clientes y ventas).
     - `manager`: gestiona productos, inventario, clientes, ventas (incluyendo anulaciones) y consulta usuarios.
     - `operator`: consulta productos/inventario, gestiona clientes (sin eliminar) y registra ventas.
4. **Administrar Clientes (`/customers`) y Productos (`/products`):**
   - Crea, busca, filtra por categoría, edita o elimina registros aislados a tu empresa.
5. **Controlar Inventario (`/inventory`):**
   - Registra entradas (`in`), salidas (`out`) o ajustes exactos (`adjustment`) de stock; cada movimiento queda auditado con stock anterior, stock nuevo, usuario y motivo.
6. **Registrar Ventas (`/sales`):**
   - Crea ventas con múltiples productos y cliente opcional; el backend valida y descuenta el stock de forma atómica en PostgreSQL y registra el movimiento en el kardex.
   - Desde el detalle de una venta completada, un `admin` o `manager` puede anularla restaurando el stock automáticamente.
7. **Cambiar de empresa (Multi-Tenant):**
   - Si tu usuario tiene membresías en más de una empresa activa, al iniciar sesión puedes elegir empresa desde el selector y, una vez dentro, cambiar desde el selector del menú lateral (`POST /api/v1/auth/switch-tenant`).
8. **Cerrar sesión:**
   - El botón **Cerrar Sesión** invoca `POST /api/v1/auth/logout`, limpia el token local y restablece el tema visual.

---

## Verificación y pruebas

### Frontend

```bash
cd frontend
npm run lint     # análisis estático con oxlint
npm test         # pruebas unitarias y de componentes con Vitest
npm run build    # verificación TypeScript strict (tsc -b) + bundle Vite
```

### Backend y aislamiento multi-tenant

> Para ejecutar `cargo test` (`sqlx::test`), el usuario de PostgreSQL necesita el privilegio `CREATEDB`:
> ```bash
> docker exec -it gestionador-db psql -U gestionador -d gestionador -c "ALTER ROLE gestionador CREATEDB;"
> ```

```bash
cd backend
cargo check
cargo clippy -- -D warnings
cargo test
```

### Smoke Test End-to-End (con backend levantado)

Compatible con Windows PowerShell 5.1 y PowerShell 7+:

```powershell
.\backend\scripts\smoke-test.ps1 -BaseUrl "http://localhost:8080/api/v1"
```

---

## Seguridad multi-tenant

- Cada recurso empresarial (`customers`, `products`, `inventory_movements`, `sales`, `sale_items`) contiene `tenant_id` obligatorio con clave foránea a `tenants`.
- El backend extrae `user_id` y `tenant_id` del **JWT firmado (HS256)** y valida en PostgreSQL en **cada petición protegida** que el usuario esté activo, la empresa esté `active` y exista membresía vigente (`TenantCtx`).
- La cabecera `X-Tenant-ID` **solo aporta contexto**: si se manipula y no coincide con el token autenticado, el backend responde `403 Forbidden`.
- Un usuario nunca puede consultar, editar, mover stock ni facturar recursos de otro tenant (`404 Not Found` / `403 Forbidden`).

---

## Flujo de trabajo Git

- **Rama estable:** `main` (solo recibe PRs aprobados desde `develop`).
- **Rama oficial de integración:** `develop` (nadie trabaja directamente sobre `main` ni `develop`).
- **Ramas de trabajo:** `feature/*`, `fix/*`, `docs/*`, `refactor/*`, `test/*` creadas desde `develop` actualizado, con PR hacia `develop` y commits siguiendo **Conventional Commits**.
- **Tablero Kanban:** `Backlog → Ready → In Progress → In Review → Testing → Done`.
