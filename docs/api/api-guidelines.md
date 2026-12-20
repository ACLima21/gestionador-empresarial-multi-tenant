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

Los endpoints con parámetros de consulta usan `ApiQuery`: si un parámetro requerido falta o un valor no puede convertirse al tipo esperado, responden `400 Bad Request` con la envoltura JSON de error de la API. Los parámetros opcionales omitidos se aceptan. En los listados, los valores numéricos válidos pero fuera de rango se limitan a los límites descritos más adelante.

Cuando las validaciones de longitud usan `str.len()`, cuentan bytes UTF-8, no caracteres Unicode. Algunos mensajes emitidos por el backend dicen “caracteres”; para esos límites prevalece la cantidad de bytes indicada aquí.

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

Si falla la consulta a PostgreSQL, responde `500 Internal Server Error` con la envoltura estándar:

```json
{
  "status": "error",
  "data": null,
  "message": "Error interno del servidor",
  "code": 500
}
```

## Autenticación y contexto de empresa

Las rutas protegidas reciben el token en:

```http
Authorization: Bearer <token>
```

El token es JWT firmado con HS256. Contiene `sub` (UUID del usuario), `tenant_id` (UUID de la empresa), `iat` y `exp`; no contiene el rol. Su vigencia se configura mediante `JWT_TTL_HOURS` (8 horas por defecto).

`X-Tenant-ID` es opcional. Si se envía en una ruta protegida, debe coincidir con `tenant_id` del token; si no coincide o no es un UUID válido, la solicitud se rechaza con `403 Forbidden`. El encabezado no concede acceso ni reemplaza la autorización. En cada solicitud protegida el backend vuelve a comprobar que el usuario esté activo, que la membresía exista y que la empresa esté activa; el rol vigente también se obtiene de la base de datos durante esta validación.

Los JWT no tienen revocación individual ni global. Sin embargo, cada solicitud protegida vuelve a validar el estado del usuario, su membresía y el estado de la empresa: quitar la membresía o desactivar al usuario o la empresa puede cortar el acceso antes de que expire el token.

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

Validaciones: `companyName` y `fullName` son obligatorios y tienen un máximo de 120 bytes UTF-8; `subdomain` tiene entre 3 y 30 caracteres ASCII, solo minúsculas, números y guiones, no puede comenzar/terminar con guion ni ser reservado; `email` debe pasar la validación de formato del backend (máximo 254 bytes); `password` debe tener entre 8 y 128 bytes UTF-8. El correo y subdominio se normalizan a minúsculas.

El backend aplica el formato y rango de longitud de `subdomain`; PostgreSQL no tiene una restricción `CHECK` que los imponga. La base de datos sí exige que el valor no sea nulo y que sea único globalmente.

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

`expiresIn` es la duración del token en segundos. Un correo o subdominio duplicado devuelve `409 Conflict`; los errores de validación devuelven `400 Bad Request`. El correo es único globalmente, no por empresa: el conflicto puede indicar que la cuenta ya existe en otra empresa.

### Iniciar sesión

```http
POST /api/v1/auth/login
Content-Type: application/json
```

Público. `email` y `password` son obligatorios. `tenantId` es opcional cuando el usuario tiene una sola membresía activa y requerido cuando pertenece a varias. Si tiene varias y se omite `tenantId`, responde `400` con las empresas elegibles en `data`; el cliente debe elegir una y volver a iniciar sesión enviando su `tenantId`.

Solicitud:

```json
{
  "email": "usuario@ejemplo.com",
  "password": "una-clave-segura",
  "tenantId": "<uuid-opcional>"
}
```

Respuesta `200 OK`: mismo esquema `data` de registro (`token`, `tokenType`, `expiresIn`, `user` y `tenant`). Si hay varias empresas y no se envía `tenantId`, responde `400`; si el usuario no pertenece a una empresa activa o no tiene acceso al `tenantId` solicitado, responde `403`. Credenciales incorrectas o cuenta inactiva responden `401` con un mensaje genérico.

En el caso de varias empresas sin `tenantId`, el cuerpo de error tiene la envoltura estándar y `data` es una lista de empresas con `id`, `name`, `subdomain` y `role`.

### Listar empresas del usuario autenticado

```http
GET /api/v1/auth/tenants
Authorization: Bearer <token>
```

Autenticado. Devuelve las empresas activas donde el usuario tiene membresía. Cada elemento de `data` contiene `id`, `name`, `subdomain`, `role` y `current`; `current` indica si es la empresa asociada al token actual. Este endpoint informa las opciones disponibles, pero no cambia la empresa del token.

Ejemplo de `data`:

```json
[
  {
    "id": "<uuid>",
    "name": "Empresa Ejemplo",
    "subdomain": "empresa-ejemplo",
    "role": "admin",
    "current": true
  }
]
```

### Consultar usuario autenticado

```http
GET /api/v1/auth/me
Authorization: Bearer <token>
```

Autenticado. Devuelve `data` con `id`, `email`, `fullName`, `role` y `tenantId` del contexto del token. El rol se consulta en la base de datos durante la validación de la membresía; no forma parte del JWT. Responde `401` si falta o no es válido el token, y `403` si ya no existe la membresía o el tenant/usuario no está activo.

### Cerrar sesión

```http
POST /api/v1/auth/logout
Authorization: Bearer <token>
```

Autenticado. Valida el token y responde `200 OK` con `data: null` y el mensaje `Sesión cerrada en el cliente. El token seguirá siendo válido hasta su expiración; descártalo.` El cierre de sesión descarta el token en el cliente; el endpoint no revoca el JWT en el servidor. El token seguirá siendo válido hasta expirar mientras el middleware permita el acceso según el estado vigente del usuario, la membresía y la empresa.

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

La sustitución de `settings` no es una actualización parcial de sus propiedades: si se omiten propiedades dentro del objeto enviado, se completan con los valores por defecto del backend (por ejemplo, moneda `USD` y locale `es-EC`). Para conservar valores actuales al cambiar una propiedad, el cliente debe enviar el objeto completo con esos valores.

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

Devuelve `200 OK` con el tenant actualizado. `name` tiene un máximo de 120 bytes UTF-8. En `settings`, los colores deben ser `#` seguido de seis dígitos hexadecimales; `logoUrl`, si no es `null`, debe ser una URL HTTP(S) de hasta 500 bytes UTF-8; `locale` no puede estar vacío y admite hasta 20 bytes; `timezone` no puede estar vacío y admite hasta 64 bytes; `currency` debe tener tres letras ASCII mayúsculas. Los límites de longitud cuentan bytes UTF-8. Un rol insuficiente responde `403`; errores de validación responden `400`.

### Consultar branding público

```http
GET /api/v1/tenants/branding?subdomain=empresa-ejemplo
```

Público. Devuelve `name`, `subdomain` y `settings` de una empresa activa. `subdomain` es obligatorio; una empresa inexistente o inactiva responde `404`.

## Errores relevantes

| HTTP | Uso |
|---|---|
| `400 Bad Request` | JSON/campos o parámetros de consulta inválidos, o falta `tenantId` al elegir entre varias empresas. |
| `401 Unauthorized` | Token faltante, inválido o expirado; credenciales no válidas. |
| `403 Forbidden` | Usuario sin membresía, empresa suspendida, tenant del encabezado distinto al token o rol insuficiente. |
| `404 Not Found` | Ruta, empresa o recurso no encontrado dentro del contexto autorizado. |
| `409 Conflict` | Correo global, subdominio u otro valor único duplicado. Un correo duplicado puede pertenecer a una cuenta asociada a otra empresa. |
| `500 Internal Server Error` | Error interno; el mensaje de respuesta no expone detalles internos. |

## Notas de alcance

- Las tablas actuales permiten que un usuario global tenga membresías en varias empresas (`memberships`); el registro público crea la primera empresa y el usuario administrador inicial.
- Los endpoints de listado de usuarios, clientes y productos están implementados y sus contratos se detallan a continuación.
- OpenAPI/Swagger e invitaciones por correo no están implementados. `POST /auth/logout` existe, pero no revoca los JWT en el servidor.

## Listados de usuarios, clientes y productos

Los tres listados requieren autenticación y devuelven `200 OK` con la envoltura estándar. `data` tiene esta estructura:

```json
{
  "items": [],
  "page": 1,
  "perPage": 20,
  "total": 0
}
```

`page` y `perPage` son opcionales: por defecto valen `1` y `20`, respectivamente. `page` se limita al rango `1..=1000000`; `perPage`, a `1..=100`. Un valor no numérico o que no pueda convertirse a entero devuelve `400` con la envoltura JSON de error. Un entero válido fuera del rango se ajusta al límite más cercano, no produce error. Los parámetros omitidos conservan el valor por defecto.

### Listar usuarios

```http
GET /api/v1/users?page=1&perPage=20
Authorization: Bearer <token>
```

Permitido para roles `admin` y `manager`. No tiene filtros adicionales. `items` contiene usuarios de la empresa del contexto, con los campos `id`, `email`, `fullName`, `role` y `tenantId`, ordenados por `fullName`.

Ejemplo de elemento:

```json
{
  "id": "<uuid>",
  "email": "usuario@ejemplo.com",
  "fullName": "Nombre Apellido",
  "role": "manager",
  "tenantId": "<uuid>"
}
```

### Listar clientes

```http
GET /api/v1/customers?page=1&perPage=20&q=texto
Authorization: Bearer <token>
```

Permitido para cualquier usuario autenticado de la empresa. `q` es opcional; busca una coincidencia parcial, sin distinguir mayúsculas, en `name`. Se recortan espacios al inicio y al final; si queda vacío, no se aplica el filtro. `items` contiene los campos `id`, `name`, `email`, `phone`, `createdAt` y `updatedAt`, ordenados por `name`. `email` y `phone` pueden ser `null`.

Ejemplo de elemento:

```json
{
  "id": "<uuid>",
  "name": "Cliente Ejemplo",
  "email": null,
  "phone": null,
  "createdAt": "2026-01-01T12:00:00Z",
  "updatedAt": "2026-01-01T12:00:00Z"
}
```

### Listar productos

```http
GET /api/v1/products?page=1&perPage=20&q=texto&category=General
Authorization: Bearer <token>
```

Permitido para cualquier usuario autenticado de la empresa. `q` es opcional y busca una coincidencia parcial, sin distinguir mayúsculas, en `name` o `sku`; tras recortar espacios, si queda vacío no se aplica el filtro. `category` es opcional y se compara por igualdad exacta, sin validar contra un catálogo. Los filtros se combinan. `items` contiene los campos `id`, `sku`, `name`, `category`, `price` (número JSON) y `stock`, ordenados por `name`. Una consulta sin coincidencias responde `200` con `items: []` y `total: 0`; filtros de texto o categoría sin coincidencias no son errores.

Ejemplo de elemento:

```json
{
  "id": "<uuid>",
  "sku": "PROD-001",
  "name": "Producto Ejemplo",
  "category": "General",
  "price": 12.5,
  "stock": 10
}
```
