# pita-backend

Backend en Rust del Gestionador Empresarial Multi-Tenant. Sprint 2.

## Requisitos

- Rust 1.89 o superior (declarado en `Cargo.toml` como `rust-version = "1.89"`) → https://rustup.rs
- PostgreSQL 16 (local)

## Correr

```bash
cp .env.example .env   # ajusta DATABASE_URL y JWT_SECRET
cargo run              # aplica migraciones y levanta en :8080
```

## Verificar

```bash
cargo check
cargo test
cargo clippy -- -D warnings
```

> **Requisitos para `cargo test`:**
> Los tests de integración (`tests/api.rs`) usan `sqlx::test`, que crea una base temporal por cada test.
> Necesitas:
> - `DATABASE_URL` apuntando a un PostgreSQL 16 accesible (ej. `postgres://gestionador:gestionador@127.0.0.1:5432/gestionador`).
> - El usuario de BD debe tener el privilegio `CREATEDB` (`ALTER ROLE gestionador CREATEDB;`).
> - `JWT_SECRET` con al menos 32 caracteres y distinto del valor de `.env.example`.

## Endpoints bajo /api/v1

| Método | Ruta | Acceso |
|--------|------|--------|
| GET | /health | Público |
| POST | /auth/register | Público |
| POST | /auth/login | Público |
| GET | /auth/me | Autenticado |
| POST | /auth/logout | Autenticado |
| GET | /auth/tenants | Autenticado |
| POST | /auth/switch-tenant | Autenticado |
| GET | /tenants/branding?subdomain= | Público |
| GET | /tenants/me | Autenticado |
| PATCH | /tenants/me | Admin |
| GET | /users | Admin, Manager |
| POST | /users | Admin |
| PATCH | /users/{id} | Admin |
| DELETE | /users/{id} | Admin |
| GET | /customers | Todos |
| POST | /customers | Todos |
| GET | /customers/{id} | Todos |
| PATCH | /customers/{id} | Todos |
| DELETE | /customers/{id} | Admin, Manager |
| GET | /products | Todos |
| POST | /products | Admin, Manager |
| GET | /products/{id} | Todos |
| PATCH | /products/{id} | Admin, Manager |
| DELETE | /products/{id} | Admin, Manager |
| GET | /inventory/movements | Todos |
| POST | /inventory/movements | Admin, Manager |
| GET | /sales | Todos |
| GET | /sales/summary | Todos |
| POST | /sales | Todos |
| GET | /sales/{id} | Todos |
| POST | /sales/{id}/cancel | Admin, Manager |

## Notas sobre endpoints

**`POST /auth/logout`** — Cierra la sesión en el cliente descartando el token.
El JWT **no se revoca en el servidor**: seguirá siendo válido hasta su expiración (`JWT_TTL_HOURS`).
La revocación real queda pendiente como deuda técnica (requiere migración de BD).

**`GET /tenants/branding`** — Requiere el parámetro `?subdomain=<valor>`. Sin él responde 400.

**`DELETE` en cualquier recurso** — Responde HTTP 200 con `data: null` si la operación tiene éxito.

## Scripts

**`scripts/smoke-test.ps1`** — Compatible con Windows PowerShell 5.1 y PowerShell 7+.
Ejecutar con:
```powershell
.\scripts\smoke-test.ps1 -BaseUrl "http://localhost:8080/api/v1"
```

## Variables de entorno

| Variable | Descripción | Default |
|----------|-------------|---------|
| DATABASE_URL | Cadena de conexión PostgreSQL | — (requerida) |
| JWT_SECRET | Secreto JWT (mín. 32 chars; no puede ser el valor de `.env.example`) | — (requerida) |
| JWT_TTL_HOURS | Duración del token en horas | 8 |
| PORT | Puerto del servidor | 8080 |
| CORS_ORIGINS | Orígenes permitidos (separados por coma) | http://localhost:5173 |
| RUST_LOG | Nivel de logs | info,tower_http=debug |
