# Modelo de datos — Gestionador Empresarial

Última actualización: Sprint 2 (2026-12-13).

## Regla fundamental

Toda tabla de negocio lleva `tenant_id UUID NOT NULL REFERENCES tenants(id)`.
El backend lee `tenant_id` solo del token JWT validado (`TenantCtx` en `middleware/auth.rs`), nunca del cuerpo ni de los headers del cliente.

## Migraciones

| Archivo | Contenido | Sprint |
| --- | --- | --- |
| `0001_init.sql` | Esquema inicial: tenants, users, memberships, customers, products | 1 |
| `0002_constraints_format.sql` | CHECK de formato de subdomain y de nombre no vacío en tenants y users | 2 |

Una migración ya aplicada no se edita: los cambios van en un archivo nuevo con número mayor. Ver [entorno-local.md](entorno-local.md).

## Tablas

### tenants

Empresa registrada en la plataforma.

| Columna | Tipo | Restricciones |
| --- | --- | --- |
| id | UUID PK | DEFAULT gen_random_uuid() |
| name | TEXT NOT NULL | `tenants_name_check`: no vacío tras trim (0002) |
| subdomain | TEXT NOT NULL | `tenants_subdomain_key` UNIQUE; `tenants_subdomain_check`: 3 a 30 caracteres `[a-z0-9-]`, sin guión al inicio ni al final (0002) |
| plan | TEXT NOT NULL | CHECK IN ('basic','pro','enterprise'), DEFAULT 'basic' |
| status | TEXT NOT NULL | CHECK IN ('active','suspended'), DEFAULT 'active' |
| settings | JSONB NOT NULL | DEFAULT '{}'. Branding, locale, moneda, zona horaria |
| created_at | TIMESTAMPTZ NOT NULL | DEFAULT now() |
| updated_at | TIMESTAMPTZ NOT NULL | DEFAULT now() |

### users

Cuenta global de usuario. No pertenece a una empresa en particular; la relación está en `memberships`.

| Columna | Tipo | Restricciones |
| --- | --- | --- |
| id | UUID PK | DEFAULT gen_random_uuid() |
| email | TEXT NOT NULL | `users_email_key` UNIQUE; CHECK email = lower(email) |
| password_hash | TEXT NOT NULL | Argon2id con salt aleatorio |
| full_name | TEXT NOT NULL | `users_fullname_check`: no vacío tras trim (0002) |
| is_active | BOOLEAN NOT NULL | DEFAULT TRUE |
| created_at | TIMESTAMPTZ NOT NULL | DEFAULT now() |

### memberships

Relación N:M entre usuarios y empresas, con rol.

| Columna | Tipo | Restricciones |
| --- | --- | --- |
| user_id | UUID NOT NULL | FK → users(id) ON DELETE CASCADE |
| tenant_id | UUID NOT NULL | FK → tenants(id) ON DELETE CASCADE |
| role | TEXT NOT NULL | CHECK IN ('admin','manager','operator') |
| created_at | TIMESTAMPTZ NOT NULL | DEFAULT now() |

PK compuesta `(user_id, tenant_id)`. Índice `idx_memberships_tenant (tenant_id)`.

### customers

| Columna | Tipo | Restricciones |
| --- | --- | --- |
| id | UUID PK | DEFAULT gen_random_uuid() |
| tenant_id | UUID NOT NULL | FK → tenants(id) ON DELETE CASCADE |
| name | TEXT NOT NULL | |
| email | TEXT | Opcional |
| phone | TEXT | Opcional |
| created_at, updated_at | TIMESTAMPTZ NOT NULL | DEFAULT now() |

Índice `idx_customers_tenant_name (tenant_id, name)`.

### products

| Columna | Tipo | Restricciones |
| --- | --- | --- |
| id | UUID PK | DEFAULT gen_random_uuid() |
| tenant_id | UUID NOT NULL | FK → tenants(id) ON DELETE CASCADE |
| sku | TEXT NOT NULL | `products_tenant_sku_key` UNIQUE (tenant_id, sku) |
| name | TEXT NOT NULL | |
| category | TEXT NOT NULL | DEFAULT 'General' |
| price | NUMERIC(12,2) NOT NULL | CHECK price >= 0 |
| stock | INTEGER NOT NULL | CHECK stock >= 0, DEFAULT 0 |
| created_at, updated_at | TIMESTAMPTZ NOT NULL | DEFAULT now() |

Índice `idx_products_tenant_name (tenant_id, name)`.

## Usuarios, empresas y membresías

Comportamiento actual según el código del backend (Issue S2-02).

```
users (global)         memberships (N:M)        tenants
id  <----------------- user_id                  id
email                  tenant_id -------------> name, subdomain
password_hash          role                     plan, status, settings
full_name              created_at
is_active
```

- Un usuario existe en `users` independientemente de las empresas a las que pertenezca.
- `register` crea la empresa, el usuario y la membresía `admin` en una sola transacción.
- El tenant activo sale del JWT. En cada request, `TenantCtx` lo revalida contra `memberships` (usuario activo, rol vigente) y `tenants.status = 'active'`.
- Login con varias empresas: si el usuario pertenece a más de una empresa activa, `tenantId` es obligatorio en el body de `/auth/login`. Con una sola, se usa esa.
- Roles disponibles: `admin`, `manager`, `operator`.

### Pendiente de decisión del equipo

- Logout y revocación de tokens: no hay endpoint `/auth/logout` ni tabla de sesiones, así que cerrar sesión es descartar el token en el cliente. Si se decide invalidar tokens antes de que expiren, hará falta una tabla nueva y cambios en backend.
- Multi-empresa en el MVP: el modelo lo permite, pero hoy solo `/auth/register` crea una empresa y no hay flujo para unirse a otra.
- Roles mínimos: agregar un rol exige una migración que actualice el CHECK de `memberships.role`.

## Restricciones con nombre

`errors.rs` usa estos nombres para convertir errores de la BD en respuestas HTTP:

| Restricción | Tabla | Campo(s) | Respuesta |
| --- | --- | --- | --- |
| `tenants_subdomain_key` | tenants | subdomain | 409 "El subdominio ya está en uso" |
| `users_email_key` | users | email | 409 "El correo ya está registrado" |
| `products_tenant_sku_key` | products | (tenant_id, sku) | 409 "Ya existe un producto con ese SKU" |

Los CHECK de 0002 (`tenants_subdomain_check`, `tenants_name_check`, `users_fullname_check`) no están mapeados. El backend valida esos campos antes de insertar, por lo que no se alcanzan desde la API. Una inserción directa que los viole devolvería 500, porque `errors.rs` solo mapea violaciones UNIQUE.

## Creación de tablas

Las tablas las crean solo las migraciones de SQLx, al arrancar el backend (`cargo run`). No se usa `docker-entrypoint-initdb.d` para DDL.

Para levantar PostgreSQL en local, ver [entorno-local.md](entorno-local.md).

## Para las próximas tablas

Las tablas de inventario y ventas deberán llevar `tenant_id`. Si referencian a otra tabla de negocio, conviene una clave foránea compuesta `(tenant_id, id)` para que la referencia no cruce de empresa; eso requiere agregar `UNIQUE (tenant_id, id)` a la tabla referenciada en esa migración.
