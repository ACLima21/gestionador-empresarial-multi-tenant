# pita-backend

Backend en Rust del Gestionador Empresarial Multi-Tenant. Sprint 2.

## Requisitos

- Rust 1.85 o superior → https://rustup.rs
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

## Endpoints bajo /api/v1

| Método | Ruta | Acceso |
|--------|------|--------|
| GET | /health | Público |
| POST | /auth/register | Público |
| POST | /auth/login | Público |
| GET | /auth/me | Autenticado |
| POST | /auth/logout | Autenticado |
| GET | /auth/tenants | Autenticado |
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

## Variables de entorno

| Variable | Descripción | Default |
|----------|-------------|---------|
| DATABASE_URL | Cadena de conexión PostgreSQL | — (requerida) |
| JWT_SECRET | Secreto JWT (mín. 32 chars; no puede ser el valor de `.env.example`) | — (requerida) |
| JWT_TTL_HOURS | Duración del token en horas | 8 |
| PORT | Puerto del servidor | 8080 |
| CORS_ORIGINS | Orígenes permitidos (separados por coma) | http://localhost:5173 |
| RUST_LOG | Nivel de logs | info,tower_http=debug |
