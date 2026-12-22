# Frontend — Sistema de Gestión Empresarial Multi-Tenant

**Stack:** React 19 + TypeScript (`strict`) + Vite + Tailwind CSS v4 + React Router v7 + Zustand + Axios + Lucide Icons + Vitest.

---

## Cómo ejecutar el proyecto localmente

1. **Configurar variables de entorno:**
   ```bash
   cd frontend
   cp .env.example .env
   ```
   Por defecto `VITE_API_URL` apunta a `http://localhost:8080/api/v1`.

2. **Instalar dependencias:**
   ```bash
   npm install
   ```

3. **Ejecutar en modo desarrollo:**
   ```bash
   npm run dev
   ```
   Abrir en el navegador: http://localhost:5173

4. **Verificar calidad (lint, pruebas y build):**
   ```bash
   npm run lint
   npm test
   npm run build
   ```

---

## Integración de Autenticación y Sesión (Sprint 2 — Frontend 1)

### Servicios conectados (`src/services/`)
- `api.ts`: cliente Axios con interceptores que:
  - Adjuntan `Authorization: Bearer <token>` en peticiones autenticadas.
  - Adjuntan `X-Tenant-ID` únicamente como contexto de la empresa activa (la autorización y aislamiento los aplica el backend).
  - Limpian automáticamente la sesión local si el backend responde `401 Unauthorized` en rutas protegidas, excluyendo `/auth/login`, `/auth/register` y `/auth/logout` para evitar recursión.
- `authService.ts`: alineado con los endpoints vigentes del backend Rust/Axum (`backend/README.md`):
  - `POST /api/v1/auth/login` — autenticación (incluye soporte para error `400` con lista `TenantSummary[]` cuando el usuario pertenece a varias empresas).
  - `POST /api/v1/auth/register` — registro de empresa y primer usuario administrador.
  - `POST /api/v1/auth/logout` — valida el token en el backend y cierra la sesión (con limpieza local garantizada; la revocación en servidor queda registrada como deuda técnica en backend).
  - `GET /api/v1/auth/me` — obtiene el usuario autenticado en el contexto del tenant activo.
  - `GET /api/v1/auth/tenants` — lista todas las empresas activas (`TenantMembership[]`) del usuario autenticado, indicando `current: true` para el tenant activo.
  - `GET /api/v1/tenants/me` — obtiene el detalle completo y configuración visual (`settings`) del tenant activo.
  - `GET /api/v1/tenants/branding?subdomain=` — obtiene branding público por subdominio.
  - `GET /api/v1/health` — estado de salud del servicio y base de datos.

### Estado global de sesión (`src/store/authStore.ts`)
Expone `useAuthStore` (Zustand) sincronizado con `useTenantStore` para coordinación con Frontend 2 (Paredes):
- **Estado:** `token`, `user`, `tenant`, `tenants`, `isAuthenticated`, `isInitializing`, `isLoading`, `isLoggingOut`, `error`, `hydrationError`, `fieldErrors`, `requiresTenantSelection`, `tenantOptions`, `sessionMessage`.
- **Acciones:** `login(payload)`, `register(payload)`, `hydrateSession()`, `fetchUserTenants()`, `refreshTenant()`, `logout(reason?, options?)`, `clearError()`, `clearSessionMessage()`.
- **Resiliencia en hidratación de sesión:** al iniciar la aplicación (`App.tsx`), `hydrateSession()` revalida el token persistido contra `/auth/me`, `/tenants/me` y `/auth/tenants`:
  - Ante `401 Unauthorized` o `403 Forbidden`: elimina el token y limpia la sesión local.
  - Ante fallos de red o respuestas `5xx`: **preserva el token almacenado** y muestra la pantalla de recuperación (`SessionRecovery`) con opción de reintento sin destruir una sesión potencialmente válida.

### Protección de rutas (`src/routes/`)
- `PublicRoute.tsx`: envuelve `/login` y `/register`; redirige al destino previo o `/dashboard` si ya existe una sesión válida.
- `ProtectedRoute.tsx`: envuelve `/dashboard`, `/customers`, `/products`, `/users` (restringido a `admin` y `manager`) y `/settings`; muestra `SessionLoader` durante la validación, `SessionRecovery` ante indisponibilidad temporal del backend con token almacenado, y redirige a `/login` si no está autenticado.

## Módulos Core del MVP (Fases 3 y 4)
- **Dashboard (`/dashboard`):** métricas reales de clientes, productos, ingresos por ventas, stock crítico (`<= 5`), estado `/health` y empresas activas (`/auth/tenants`).
- **Clientes (`/customers`):** CRUD completo paginado y con búsqueda (`/api/v1/customers`), soporte `Nullable<T>` en edición y eliminación restringida a `admin`/`manager`.
- **Productos (`/products`):** CRUD completo paginado con filtro por texto y categoría (`/api/v1/products`), indicadores de stock y escritura restringida a `admin`/`manager`.
- **Inventario (`/inventory`):** kardex auditado de movimientos (`in`, `out`, `adjustment`, `sale`) vía `/api/v1/inventory/movements` con actualización atómica de stock.
- **Ventas (`/sales`):** registro multi-ítem con cálculo de total, descuento atómico de stock, KPIs (`/api/v1/sales/summary`), detalle de ítems y anulación con reposición de stock (`/api/v1/sales/{id}/cancel`).
- **Usuarios y Roles (`/users`):** listado para `admin`/`manager` y creación, cambio de rol y remoción exclusiva de `admin` (`/api/v1/users`), protegiendo la sesión propia.
- **Cambio de Empresa (`POST /api/v1/auth/switch-tenant`):** selector rápido en el sidebar cuando el usuario tiene membresías en múltiples empresas activas.
- **Configuración (`/settings`):** edición de nombre comercial, branding dinámico (`primaryColor`, `secondaryColor`, `logoUrl`) y parámetros regionales vía `PATCH /api/v1/tenants/me` (solo `admin`).

---

## Estructura del Proyecto

```text
src/
├── components/
│   ├── feedback/    # EmptyState, SessionLoader, SessionRecovery
│   ├── shared/      # ResponsiveContainer
│   └── ui/          # Button (y componentes atómicos de Frontend 2)
├── layouts/         # AppLayout responsive (drawer móvil < lg + ResponsiveContainer)
├── pages/
│   ├── auth/        # LoginPage, RegisterPage
│   ├── dashboard/   # DashboardOverviewPage
│   ├── products/    # ProductsListPage
│   ├── accounts/    # AccountsPage
│   ├── settings/    # TenantSettingsPage
│   └── error/       # NotFoundPage
├── routes/          # AppRouter, ProtectedRoute, PublicRoute
├── services/        # api.ts (Axios), authService.ts
├── store/           # authStore.ts, tenantStore.ts
├── styles/          # tokens.css
├── types/           # Contratos TypeScript alineados al backend
└── utils/           # apiError.ts, authStorage.ts
```
