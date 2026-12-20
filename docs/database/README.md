# Modelo de datos — Gestionador Empresarial

## Regla fundamental

Toda tabla de negocio lleva `tenant_id UUID NOT NULL REFERENCES tenants(id)`.
El backend lee `tenant_id` exclusivamente del token JWT validado (TenantCtx), nunca del cliente.

## Tablas

### tenants

Empresa registrada en la plataforma.

| Columna    | Tipo        | Descripción                            |
| ---------- | ----------- | -------------------------------------- |
| id         | UUID PK     | Generado automáticamente               |
| name       | TEXT        | Nombre de la empresa                   |
| subdomain  | TEXT NOT NULL UNIQUE | El backend valida formato ASCII de 3-30 caracteres; PostgreSQL impone que no sea nulo y la unicidad global |
| plan       | TEXT        | basic / pro / enterprise               |
| status     | TEXT        | active / suspended                     |
| settings   | JSONB       | Branding, locale, moneda, zona horaria |
| created_at | TIMESTAMPTZ |                                        |
| updated_at | TIMESTAMPTZ |                                        |

### users

Cuenta global de usuario (independiente del tenant).

| Columna       | Tipo        | Descripción           |
| ------------- | ----------- | --------------------- |
| id            | UUID PK     |                       |
| email         | TEXT UNIQUE | Siempre en minúsculas |
| password_hash | TEXT        | Argon2                |
| full_name     | TEXT        |                       |
| is_active     | BOOLEAN     | Default true          |
| created_at    | TIMESTAMPTZ |                       |

### memberships

Relación usuario ↔ empresa con rol. Un usuario puede pertenecer a varias empresas.

| Columna    | Tipo              | Descripción                |
| ---------- | ----------------- | -------------------------- |
| user_id    | UUID FK → users   |                            |
| tenant_id  | UUID FK → tenants |                            |
| role       | TEXT              | admin / manager / operator |
| created_at | TIMESTAMPTZ       |                            |

PK compuesta: (user_id, tenant_id).

### customers

Clientes de una empresa.

| Columna    | Tipo              | Descripción              |
| ---------- | ----------------- | ------------------------ |
| id         | UUID PK           |                          |
| tenant_id  | UUID FK → tenants | Aislamiento multi-tenant |
| name       | TEXT              |                          |
| email      | TEXT              | Opcional                 |
| phone      | TEXT              | Opcional                 |
| created_at | TIMESTAMPTZ       |                          |
| updated_at | TIMESTAMPTZ       |                          |

### products

Productos de una empresa.

| Columna    | Tipo              | Descripción              |
| ---------- | ----------------- | ------------------------ |
| id         | UUID PK           |                          |
| tenant_id  | UUID FK → tenants | Aislamiento multi-tenant |
| sku        | TEXT              | Único por tenant         |
| name       | TEXT              |                          |
| category   | TEXT              | Default 'General'        |
| price      | NUMERIC(12,2)     | >= 0                     |
| stock      | INTEGER           | >= 0, default 0          |
| created_at | TIMESTAMPTZ       |                          |
| updated_at | TIMESTAMPTZ       |                          |

## Restricciones UNIQUE nombradas

Estos nombres los usa el backend para convertir errores de BD en respuestas 409 con mensaje claro:

| Restricción             | Tabla    | Campo            |
| ----------------------- | -------- | ---------------- |
| tenants_subdomain_key   | tenants  | subdomain        |
| users_email_key         | users    | email            |
| products_tenant_sku_key | products | (tenant_id, sku) |

## Creación de tablas

Las tablas las crea **exclusivamente** `backend/migrations/0001_init.sql`, mediante las migraciones de SQLx, al arrancar el backend (`cargo run`).

No usar `docker-entrypoint-initdb.d` para DDL: chocaría con las migraciones.

Para levantar PostgreSQL en local, ver [entorno-local.md](entorno-local.md).
