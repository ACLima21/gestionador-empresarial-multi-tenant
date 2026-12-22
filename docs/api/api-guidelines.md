# Guía de la API

**Estado:** Propuesta inicial para el MVP.

Este documento define convenciones preliminares para la API y su integración con el frontend. Las decisiones de tecnología y los endpoints siguen sujetos a revisión del equipo.

## Herramientas de prueba y documentación

- **Cliente HTTP:** Bruno es una opción para guardar colecciones de solicitudes como archivos versionables en el repositorio.
- **Documentación:** Se propone documentar la API con OpenAPI. Si el backend utiliza Axum, `utoipa` puede generar la especificación desde el código y exponer una interfaz Swagger UI.

## Versionado y rutas

Las rutas de la API llevarán el prefijo `/api/v1`. Cualquier endpoint nuevo, incluido el chequeo de salud, debe respetar ese prefijo.

## Contrato JSON

Las respuestas exitosas usarán el estado HTTP correspondiente (por ejemplo, `200 OK` o `201 Created`) y esta estructura:

```json
{
  "status": "success",
  "data": {
    "id": "uuid-generado",
    "nombre": "Ejemplo"
  },
  "message": "Operación realizada con éxito"
}
```

Las respuestas de error incluirán un estado HTTP apropiado y la siguiente estructura:

```json
{
  "status": "error",
  "data": null,
  "message": "Descripción clara del error",
  "code": 401
}
```

`code` debe coincidir con el estado HTTP de la respuesta. Para errores de validación (`400 Bad Request`), `data` contendrá una lista de errores por campo:

```json
{
  "status": "error",
  "data": [
    {
      "field": "email",
      "message": "El formato del correo no es válido"
    }
  ],
  "message": "Hay campos que requieren corrección",
  "code": 400
}
```

Los errores de autenticación usarán `401 Unauthorized`; un usuario autenticado sin permisos suficientes recibirá `403 Forbidden`.

## Endpoints iniciales propuestos

| Método | Ruta | Descripción | Acceso |
|---|---|---|---|
| `POST` | `/api/v1/auth/register` | Registrar un usuario. | Público |
| `POST` | `/api/v1/auth/login` | Iniciar sesión y obtener las credenciales de sesión. | Público |
| `GET` | `/api/v1/health` | Comprobar el estado del servicio. | Público |
| `GET` | `/api/v1/tenants/me` | Consultar el tenant asociado al contexto autenticado. | Autenticado |

Los endpoints son un borrador para el MVP; los métodos, permisos y formatos definitivos deben confirmarse junto con la implementación. En particular:

- **`POST /api/v1/auth/register`:** Está pendiente definir si el registro crea únicamente el usuario o también un tenant y su membresía inicial, así como la respuesta y si el registro inicia una sesión.
- **`GET /api/v1/tenants/me`:** Está pendiente definir qué tenant devuelve cuando el usuario pertenece a varios tenants o no tiene un contexto activo, además del formato de la respuesta. El tenant deberá autorizarse en cada solicitud protegida, no solo al autenticar al usuario.

El tipo de credencial de sesión aún no está decidido: JWT es una posibilidad por evaluar, no una decisión aprobada. Del mismo modo, SQLx se mantiene como opción propuesta para el acceso a PostgreSQL y no como una dependencia ya seleccionada.