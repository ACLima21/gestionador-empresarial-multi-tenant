# Arquitectura y estructura actual del backend

**Estado:** descripción de la implementación presente en `backend/`. Las capacidades no implementadas se identifican como pendientes, no como decisiones ya acordadas.

## Stack y responsabilidades

- **Lenguaje y framework:** Rust + Axum.
- **Base de datos y migraciones:** PostgreSQL + SQLx.
- El backend expone la API versionada bajo `/api/v1`, ejecuta la lógica de negocio, autentica solicitudes y aplica autorización y aislamiento por tenant.
- La configuración de ejecución se carga desde variables de entorno; JWT usa `JWT_SECRET` y `JWT_TTL_HOURS`.

## Organización implementada

```text
backend/
├── migrations/
│   └── 0001_init.sql
└── src/
    ├── config.rs
    ├── db.rs
    ├── errors.rs
    ├── main.rs
    ├── middleware/
    │   └── auth.rs
    ├── modules/
    │   ├── auth/
    │   ├── customers/
    │   ├── products/
    │   ├── tenants/
    │   └── users/
    ├── response.rs
    ├── routes.rs
    └── state.rs
```

Los módulos separan rutas/handlers, modelos y servicios. SQLx ejecuta las migraciones existentes al iniciar el backend. `inventory`, `sales` y otros módulos del MVP todavía no aparecen en esta estructura implementada.

## Identidad, empresa y membresía

- `users` representa cuentas globales, identificadas por correo único a nivel global y normalizado a minúsculas. PostgreSQL impone el valor en minúsculas y la unicidad; una colisión puede producir `409 Conflict` aunque la cuenta pertenezca a otra empresa. Las contraseñas se guardan como hashes Argon2, no en texto plano.
- `tenants` representa empresas y contiene nombre, subdominio, plan, estado y configuración JSONB. PostgreSQL exige que `subdomain` no sea nulo y que sea único globalmente, pero no impone su formato ni longitud. Esas reglas se validan en el backend: de 3 a 30 caracteres ASCII en minúsculas, números o guiones; sin guiones al inicio/final y sin nombres reservados.
- `memberships` relaciona usuarios y empresas, con una clave primaria compuesta (`user_id`, `tenant_id`) y rol `admin`, `manager` u `operator`. El modelo permite que una cuenta pertenezca a varias empresas.
- El registro público implementado crea de forma transaccional una empresa, su usuario inicial y su membresía como `admin`, y luego emite un token para esa empresa.
- La migración actual también crea las tablas de `customers` y `products`, ambas asociadas con `tenant_id`. El detalle del esquema está en `docs/database/README.md`.

## Autenticación y sesión

1. `POST /api/v1/auth/register` y `POST /api/v1/auth/login` emiten un JWT firmado con HS256.
2. Los tokens incluyen el usuario (`sub`), el tenant (`tenant_id`) y los tiempos de emisión y expiración (`iat`, `exp`); el rol no está en el JWT. La duración se configura con `JWT_TTL_HOURS`.
3. Las rutas protegidas extraen `Authorization: Bearer <token>` y validan firma, algoritmo y expiración.
4. `POST /api/v1/auth/logout` existe y valida el contexto autenticado, pero solo indica al cliente que descarte el token. No hay revocación individual ni global del JWT; sin otros cambios, sigue siendo válido hasta expirar.

## Autorización y aislamiento multi-tenant

El extractor `TenantCtx` es el contexto autenticado y autorizado que usan los handlers:

1. Valida el JWT y obtiene el usuario y el tenant de sus claims.
2. Si se envía `X-Tenant-ID`, comprueba que coincida con el `tenant_id` del token. La cabecera es contexto opcional, nunca una credencial ni fuente de autorización.
3. En cada solicitud protegida consulta la membresía, el estado activo del usuario y el estado activo del tenant; obtiene el rol vigente desde la base de datos. Por eso, eliminar la membresía o desactivar el usuario o la empresa corta el acceso antes de que expire el JWT.
4. Los handlers aplican las restricciones de rol necesarias y los servicios consultan o modifican registros usando el `tenant_id` de `TenantCtx`, no uno confiado del cuerpo de la solicitud.

Al iniciar sesión, si el usuario tiene una sola membresía activa se selecciona automáticamente. Si tiene varias, `POST /auth/login` sin `tenantId` responde `400` con las empresas elegibles para que el cliente seleccione una; `GET /auth/tenants`, con un token válido, también lista las membresías activas y marca la empresa actual con `current`. Para cambiar de empresa se inicia sesión de nuevo enviando el `tenantId` elegido; no se permite cambiar el tenant del token alterando `X-Tenant-ID`.

En `PATCH /api/v1/tenants/me`, omitir `settings` conserva la configuración actual. Cuando se incluye, se reemplaza el objeto completo: no es una actualización parcial de sus propiedades. Las propiedades omitidas dentro del objeto enviado reciben los valores por defecto definidos por el backend.

## Contratos relacionados

Los cuerpos JSON, respuestas, validaciones y códigos HTTP de autenticación y empresa se describen en `docs/api/api-guidelines.md`. Endpoints y permisos de los demás módulos están enumerados en `backend/README.md`.

## Pendientes identificados

- Evaluar si el producto requiere revocación anticipada de JWT; el endpoint de logout actual no revoca tokens.
- Definir y documentar OpenAPI/Swagger; actualmente no existe especificación generada.
- Añadir soporte para los módulos empresariales que aún no existen en el backend, conforme al alcance priorizado.
- Mantener sincronizados contratos, migraciones y comportamiento real en futuras integraciones.
