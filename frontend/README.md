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
  - Limpian automáticamente la sesión local si el backend responde `401 Unauthorized` en rutas protegidas.
- `authService.ts`: conexión con los endpoints reales del backend Rust/Axum:
  - `POST /api/v1/auth/login`
  - `POST /api/v1/auth/register`
  - `GET /api/v1/auth/me`
  - `GET /api/v1/tenants/me`
  - `GET /api/v1/tenants/branding?subdomain=`
  - `GET /api/v1/health`

### Estado global de sesión (`src/store/authStore.ts`)
Expone `useAuthStore` (Zustand) sincronizado con `useTenantStore` para coordinación con Frontend 2 (Paredes):
- **Estado:** `token`, `user`, `tenant`, `isAuthenticated`, `isInitializing`, `isLoading`, `error`, `fieldErrors`, `requiresTenantSelection`, `sessionMessage`.
- **Acciones:** `login(payload)`, `register(payload)`, `hydrateSession()`, `refreshTenant()`, `logout(reason?)`, `clearError()`, `clearSessionMessage()`.
- Al iniciar la aplicación (`App.tsx`), `hydrateSession()` revalida cualquier token persistido contra `/auth/me` y `/tenants/me`, aplicando además los tokens visuales de branding del tenant (`--color-primary`, `--color-secondary`).

### Protección de rutas (`src/routes/`)
- `PublicRoute.tsx`: envuelve `/login` y `/register`; redirige al destino previo o `/dashboard` si ya existe una sesión válida.
- `ProtectedRoute.tsx`: envuelve `/dashboard`, `/products`, `/accounts` y `/settings`; muestra `SessionLoader` mientras se valida la sesión y redirige a `/login` si no está autenticado.

---

## Estructura del Proyecto

```text
src/
├── components/
│   ├── feedback/    # EmptyState, SessionLoader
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
