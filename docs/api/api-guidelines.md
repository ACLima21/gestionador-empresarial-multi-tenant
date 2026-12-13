# Contratos de la API

**Estado:** contratos documentados a partir de la implementación actual del backend. Los endpoints descritos existen bajo el prefijo `/api/v1`; las decisiones futuras se marcan como pendientes.

## Convenciones generales

- Base local: `http://localhost:8080/api/v1`.
- Los nombres de campos JSON usan `camelCase`.
- Las respuestas exitosas siguen el formato:

```json
{
  "status": "success",
  "data": {},
  "message": "Operación realizada con éxito"
}
```

- Las respuestas de error siguen el formato:

```json
{
  "status": "error",
  "data": null,
  "message": "Descripción del error",
  "code": 400
}
```

`code` coincide con el estado HTTP. Para errores de validación, `data` es una lista de objetos `{ "field": "...", "message": "..." }`. Los estados usados por los flujos documentados incluyen `200`, `201`, `400`, `401`, `403`, `404`, `409` y `500`.

## Estado del servicio

```http
GET /api/v1/health
```

Público. Comprueba la conexión a PostgreSQL y responde `200 OK` cuando el servicio y la base de datos están disponibles:

```json
{
  "status": "success",
  "data": {
    "service": "up",
    "database": "up"
  },
  "message": "Servicio operativo"
}
```

## Autenticación y contexto de empresa

Las rutas protegidas reciben el token en:

```http
Authorization: Bearer <token>
```

El token es JWT firmado con HS256. Contiene `sub` (UUID del usuario), `tenant_id` (UUID de la empresa), `iat` y `exp`. Su vigencia se configura mediante `JWT_TTL_HOURS` (8 horas por defecto).

`X-Tenant-ID` es opcional. Si se envía en una ruta protegida, debe coincidir con `tenant_id` del token; si no coincide o no es un UUID válido, la solicitud se rechaza con `403 Forbidden`. El encabezado no concede acceso ni reemplaza la autorización. En cada solicitud protegida el backend vuelve a comprobar que el usuario esté activo, que la membresía exista y que la empresa esté activa; el rol se obtiene de la base de datos.

## Endpoints de autenticación

### Registrar empresa y administrador inicial

```http
POST /api/v1/auth/register
Content-Type: application/json
```

Público. Crea en una transacción una empresa, una cuenta de usuario global y su membresía con rol `admin`. Al completar el registro, también emite un token de acceso.

Solicitud:

```json
{
  "companyName": "Empresa Ejemplo",
  "subdomain": "empresa-ejemplo",
  "fullName": "Nombre Apellido",
  "email": "admin@ejemplo.com",
  "password": "una-clave-segura"
}
```

Validaciones: `companyName` y `fullName` son obligatorios y tienen un máximo de 120 bytes; `subdomain` tiene entre 3 y 30 caracteres ASCII, solo minúsculas, números y guiones, no puede comenzar/terminar con guion ni ser reservado; `email` debe tener formato válido; `password` debe tener entre 8 y 128 bytes. El correo y subdominio se normalizan a minúsculas.

Respuesta `201 Created`:

```json
{
  "status": "success",
  "data": {
    "token": "<jwt>",
    "tokenType": "Bearer",
    "expiresIn": 28800,
    "user": {
      "id": "<uuid>",
      "email": "admin@ejemplo.com",
      "fullName": "Nombre Apellido",
      "role": "admin",
      "tenantId": "<uuid>"
    },
    "tenant": {
      "id": "<uuid>",
      "name": "Empresa Ejemplo",
      "subdomain": "empresa-ejemplo",
      "plan": "basic",
      "status": "active",
      "settings": {
        "branding": {
          "primaryColor": "#2563eb",
          "secondaryColor": "#475569",
          "logoUrl": null
        },
        "locale": "es-EC",
        "currency": "USD",
        "timezone": "America/Guayaquil"
      }
    }
  },
  "message": "Empresa registrada con éxito"
}
```

`expiresIn` es la duración del token en segundos. Un correo o subdominio duplicado devuelve `409 Conflict`; los errores de validación devuelven `400 Bad Request`.

### Iniciar sesión

```http
POST /api/v1/auth/login
Content-Type: application/json
```

Público. `email` y `password` son obligatorios. `tenantId` es opcional cuando el usuario tiene una sola membresía activa y requerido cuando pertenece a varias.

Solicitud:

```json
{
  "email": "usuario@ejemplo.com",
  "password": "una-clave-segura",
  "tenantId": "<uuid-opcional>"
}
```

Respuesta `200 OK`: mismo esquema `data` de registro (`token`, `tokenType`, `expiresIn`, `user` y `tenant`). Si hay varias empresas y no se envía `tenantId`, responde `400`; si el usuario no pertenece a una empresa activa o no tiene acceso al `tenantId` solicitado, responde `403`. Credenciales incorrectas o cuenta inactiva responden `401` con un mensaje genérico.

### Consultar usuario autenticado

```http
GET /api/v1/auth/me
Authorization: Bearer <token>
```

Autenticado. Devuelve `data` con `id`, `email`, `fullName`, `role` y `tenantId` del contexto del token. Responde `401` si falta o no es válido el token, y `403` si ya no existe la membresía o el tenant/usuario no está activo.

**Cierre de sesión:** no existe actualmente un endpoint de logout ni revocación de JWT. El cliente debe descartar el token; este deja de ser aceptado al expirar. La revocación anticipada queda pendiente de una decisión e implementación del equipo.

## Endpoints de empresa

### Consultar empresa activa

```http
GET /api/v1/tenants/me
Authorization: Bearer <token>
```

Autenticado. Devuelve el objeto `tenant` (`id`, `name`, `subdomain`, `plan`, `status`, `settings`) asociado al `tenant_id` validado en el token. Cuando hay varias membresías, la empresa del contexto se selecciona enviando `tenantId` en el inicio de sesión; el token emitido queda asociado a esa empresa.

### Actualizar empresa activa

```http
PATCH /api/v1/tenants/me
Authorization: Bearer <token>
Content-Type: application/json
```

Solo rol `admin`. Se pueden enviar `name`, `settings` o ambos. Los campos omitidos permanecen sin cambios. Si se envía `settings`, se reemplaza el objeto completo y se validan sus valores.

```json
{
  "name": "Nuevo nombre",
  "settings": {
    "branding": {
      "primaryColor": "#2563eb",
      "secondaryColor": "#475569",
      "logoUrl": "https://ejemplo.com/logo.png"
    },
    "locale": "es-EC",
    "currency": "USD",
    "timezone": "America/Guayaquil"
  }
}
```

Devuelve `200 OK` con el tenant actualizado. Un rol insuficiente responde `403`; errores de validación responden `400`.

### Consultar branding público

```http
GET /api/v1/tenants/branding?subdomain=empresa-ejemplo
```

Público. Devuelve `name`, `subdomain` y `settings` de una empresa activa. `subdomain` es obligatorio; una empresa inexistente o inactiva responde `404`.

## Errores relevantes

| HTTP | Uso |
|---|---|
| `400 Bad Request` | JSON/campos inválidos o falta `tenantId` al elegir entre varias empresas. |
| `401 Unauthorized` | Token faltante, inválido o expirado; credenciales no válidas. |
| `403 Forbidden` | Usuario sin membresía, empresa suspendida, tenant del encabezado distinto al token o rol insuficiente. |
| `404 Not Found` | Ruta, empresa o recurso no encontrado dentro del contexto autorizado. |
| `409 Conflict` | Correo, subdominio u otro valor único duplicado. |
| `500 Internal Server Error` | Error interno; el mensaje de respuesta no expone detalles internos. |

## Notas de alcance

- Las tablas actuales permiten que un usuario global tenga membresías en varias empresas (`memberships`); el registro público crea la primera empresa y el usuario administrador inicial.
- Los endpoints de usuarios, clientes y productos están implementados y su inventario está en `backend/README.md`; los contratos de autenticación y empresa de esta guía son el alcance de documentación de este flujo.
- OpenAPI/Swagger, invitaciones por correo y revocación de tokens no están implementados actualmente.
