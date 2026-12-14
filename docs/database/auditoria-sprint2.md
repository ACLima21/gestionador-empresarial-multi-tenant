# Auditoría de base de datos — Sprint 2

**Responsable:** Cedeño (BD / DevOps)
**Fecha:** 2026-12-13
**Issue:** S2-01
**Migración base auditada:** `backend/migrations/0001_init.sql`

---

## 1. Esquema real (0001_init.sql) vs documentación existente

| Elemento documentado en docs/database/README.md | Presente en 0001_init.sql | Diferencia |
|---|---|---|
| Tabla `tenants` con id, name, subdomain, plan, status, settings, created_at, updated_at | Sí | Ninguna |
| Tabla `users` con id, email, password_hash, full_name, is_active, created_at | Sí | Ninguna |
| Tabla `memberships` con PK (user_id, tenant_id), role, created_at | Sí | Ninguna |
| Tabla `customers` con tenant_id NOT NULL FK, índice (tenant_id, name) | Sí | Ninguna |
| Tabla `products` con tenant_id NOT NULL FK, UNIQUE (tenant_id, sku) | Sí | Ninguna |
| Restricción `tenants_subdomain_key` | Sí | Ninguna |
| Restricción `users_email_key` | Sí | Ninguna |
| Restricción `products_tenant_sku_key` | Sí | Ninguna |
| Índice `idx_memberships_tenant` sobre memberships(tenant_id) | Sí | Ninguna |
| Índice `idx_customers_tenant_name` sobre customers(tenant_id, name) | Sí | Ninguna |
| Índice `idx_products_tenant_name` sobre products(tenant_id, name) | Sí | Ninguna |

**La documentación existente refleja fielmente la migración. No hay discrepancias.**

---

## 2. Consultas del backend vs esquema

### middleware/auth.rs — TenantCtx (revalidación por request)

| Consulta | Columnas accedidas | Existe en 0001 | Índice que cubre el filtro | Estado |
|---|---|---|---|---|
| SELECT m.role, t.status FROM memberships m JOIN users u JOIN tenants t WHERE m.user_id=$1 AND m.tenant_id=$2 AND u.is_active | memberships.user_id, memberships.tenant_id, memberships.role, users.is_active, tenants.status | Sí | PK (user_id, tenant_id) cubre el filtro exacto | OK |

### modules/auth/service.rs — register

| Consulta | Columnas | Existe en 0001 | Restricción usada | Estado |
|---|---|---|---|---|
| INSERT INTO tenants (name, subdomain, settings) | name, subdomain, settings | Sí | `tenants_subdomain_key` → 409 | OK |
| INSERT INTO users (email, password_hash, full_name) | email, password_hash, full_name | Sí | `users_email_key` → 409 | OK |
| INSERT INTO memberships (user_id, tenant_id, role) VALUES (..., 'admin') | user_id, tenant_id, role | Sí | CHECK role IN ('admin','manager','operator') | OK |

### modules/auth/service.rs — login

| Consulta | Columnas | Existe en 0001 | Estado |
|---|---|---|---|
| SELECT id, password_hash, full_name, is_active FROM users WHERE email=$1 | email, id, password_hash, full_name, is_active | Sí | OK |
| SELECT m.tenant_id, m.role FROM memberships m JOIN tenants t WHERE m.user_id=$1 AND t.status='active' ORDER BY m.created_at | memberships.user_id, memberships.tenant_id, memberships.role, memberships.created_at, tenants.status | Sí | OK |

### modules/auth/service.rs — current_user

| Consulta | Columnas | Existe en 0001 | Estado |
|---|---|---|---|
| SELECT u.id, u.email, u.full_name, m.role, m.tenant_id FROM users u JOIN memberships m WHERE u.id=$1 AND m.tenant_id=$2 | users y memberships completas | Sí | OK |

### modules/tenants/service.rs

| Consulta | Columnas | Existe en 0001 | Estado |
|---|---|---|---|
| SELECT id, name, subdomain, plan, status, settings FROM tenants WHERE id=$1 | PK de tenants | Sí | OK |
| UPDATE tenants SET name, settings, updated_at WHERE id=$1 | name, settings, updated_at | Sí | OK |
| SELECT name, subdomain, settings FROM tenants WHERE subdomain=$1 AND status='active' | subdomain, status | Sí | `tenants_subdomain_key` cubre eq — OK |

### modules/users/service.rs

| Consulta | Columnas | Existe en 0001 | Índice | Estado |
|---|---|---|---|---|
| SELECT COUNT(*) FROM memberships WHERE tenant_id=$1 | tenant_id | Sí | `idx_memberships_tenant` | OK |
| SELECT u.* FROM memberships m JOIN users u WHERE m.tenant_id=$1 ORDER BY u.full_name | memberships.tenant_id, users | Sí | `idx_memberships_tenant` | OK |
| INSERT INTO users (email, password_hash, full_name) | users | Sí | `users_email_key` → 409 | OK |
| INSERT INTO memberships (user_id, tenant_id, role) | memberships | Sí | CHECK role | OK |
| UPDATE memberships SET role WHERE tenant_id=$1 AND user_id=$2 | PK memberships | Sí | PK cubre | OK |
| DELETE FROM memberships WHERE tenant_id=$1 AND user_id=$2 | PK memberships | Sí | PK cubre | OK |

### modules/customers/service.rs

| Consulta | Columnas | Existe en 0001 | Índice | Estado |
|---|---|---|---|---|
| Todas las consultas filtran tenant_id=$1 | customers.tenant_id | Sí | `idx_customers_tenant_name` cubre list | OK |
| INSERT INTO customers (tenant_id, name, email, phone) | customers | Sí | FK → tenants | OK |

### modules/products/service.rs

| Consulta | Columnas | Existe en 0001 | Índice | Estado |
|---|---|---|---|---|
| Todas las consultas filtran tenant_id=$1 | products.tenant_id | Sí | `idx_products_tenant_name` cubre list | OK |
| INSERT INTO products (tenant_id, sku, name, category, price, stock) | products | Sí | `products_tenant_sku_key` → 409 | OK |

---

## 3. Restricciones nombradas usadas por errors.rs

| Nombre en BD | Tabla | Código Rust que la captura | HTTP |
|---|---|---|---|
| `tenants_subdomain_key` | tenants(subdomain) | `From<sqlx::Error> for AppError` branch `is_unique_violation` | 409 |
| `users_email_key` | users(email) | Ídem | 409 |
| `products_tenant_sku_key` | products(tenant_id, sku) | Ídem | 409 |

Las tres existen en `0001_init.sql` con esos nombres exactos. No hay desalineación.

---

## 4. Aislamiento multi-tenant: tablas de negocio

| Tabla | tenant_id NOT NULL | FK → tenants ON DELETE CASCADE | Índice con tenant_id primero |
|---|---|---|---|
| customers | Sí | Sí | `idx_customers_tenant_name (tenant_id, name)` |
| products | Sí | Sí | `idx_products_tenant_name (tenant_id, name)` |
| memberships | N/A (es la tabla de relación) | Sí | `idx_memberships_tenant (tenant_id)` |

Todas las consultas de negocio obtienen `tenant_id` del `TenantCtx` (nunca del cliente). El middleware lo valida en cada request autenticado.

---

## 5. Endpoint de logout

No existe ningún handler, ruta ni tabla de revocación en el código. La sesión es stateless (JWT). El "logout" es solo descartar el token en el cliente. Pendiente de decisión del equipo — ver `LEEME-ENTREGA.md`.

---

## 6. Brechas encontradas

| Elemento | Validado en backend Rust | CHECK en BD (0001) | Brecha |
|---|---|---|---|
| `tenants.subdomain` formato (3-30 chars, `[a-z0-9-]`, sin guión extremo, no reservado) | Sí — `RegisterRequest::validate()` en `modules/auth/models.rs` | No tiene CHECK de formato, solo UNIQUE | **Brecha: inserción directa en BD puede violar el formato** |
| `tenants.name` no vacío tras trim | Sí — validado en `register` y en `tenants/service.rs` update | No tiene CHECK trim | **Brecha: BD acepta `' '` (solo espacios)** |
| `users.full_name` no vacío tras trim | Sí — `RegisterRequest::validate()` y `CreateUserRequest::validate()` | No tiene CHECK trim | **Brecha: BD acepta `' '` (solo espacios)** |
| `users.email` lowercase | Sí (normalización antes de INSERT) | Sí — `CHECK (email = lower(email))` | Cubierto |
| `tenants.plan` valores válidos | No editable por API (campo solo lectura) | Sí — `CHECK (plan IN ('basic','pro','enterprise'))` | Cubierto |
| `tenants.status` valores válidos | No editable por API | Sí — `CHECK (status IN ('active','suspended'))` | Cubierto |
| `memberships.role` valores válidos | Sí — `valid_role()` en `modules/users/models.rs` | Sí — `CHECK (role IN ('admin','manager','operator'))` | Cubierto |
| `products.price >= 0` | Sí — `ProductInput::validate()` | Sí — `CHECK (price >= 0)` | Cubierto |
| `products.stock >= 0` | Sí — `ProductInput::validate()` | Sí — `CHECK (stock >= 0)` | Cubierto |
| Tabla de sesiones / revocación de tokens | No existe | No existe | Pendiente de decisión del equipo |

---

## 7. Decisión sobre migración 0002

Se crea `0002_constraints_format.sql`.

Las brechas de subdomain, `tenants.name` y `users.full_name` permiten que datos inválidos entren a la BD por cualquier ruta que no pase por el backend (psql directo, seeds, scripts de migración de datos). Reforzarlas en la BD no cambia el comportamiento de la API.

Los subdominios reservados se siguen validando solo en el backend.

---

## 8. Estado final

| Categoría | Estado |
|---|---|
| Esquema 0001 completo y correcto | Implementado |
| Restricciones UNIQUE nombradas mapeadas en errors.rs | Implementado |
| Aislamiento multi-tenant en todas las tablas de negocio | Implementado |
| CHECK formato subdomain, name y full_name no vacíos | Solo en código backend — se agrega en 0002 |
| Logout / revocación de tokens | Falta (pendiente decisión del equipo) |
| Documentación README.md alineada con migración | Implementado (actualizado en Sprint 2) |
