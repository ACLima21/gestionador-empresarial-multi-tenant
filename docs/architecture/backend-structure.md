# Propuesta de arquitectura y estructura del backend

**Estado:** Propuesta inicial para el MVP.

El backend se implementará en Rust y será responsable de la API, la lógica de negocio, la autenticación y el aislamiento entre tenants. Las decisiones de framework, mecanismo de autenticación y persistencia deben confirmarse con el equipo antes de iniciar su implementación.

## Framework y acceso a datos

- **Framework web:** Se propone Axum por su integración con Tokio y su modelo de extractores y middleware. Actix Web es una alternativa que el equipo puede evaluar antes de fijar la decisión.
- **Base de datos:** PostgreSQL es la base de datos definida para el proyecto en el README. Se propone evaluar SQLx para acceso asíncrono y consultas SQL; su adopción todavía no está aprobada.
- **Autenticación:** El uso de JWT no está definido ni aprobado. El formato y el mecanismo de las credenciales de sesión se acordarán al concretar el contrato de autenticación.

## Estructura propuesta

La documentación general del proyecto vive en `docs/` en la raíz del repositorio. Cuando se cree el backend, se propone organizarlo por responsabilidades y por módulos de negocio:

```text
backend/
├── Cargo.toml
├── migrations/
└── src/
    ├── main.rs
    ├── config/
    │   └── mod.rs
    ├── db/
    │   └── mod.rs
    ├── errors/
    │   └── mod.rs
    ├── middleware/
    │   └── mod.rs
    └── modules/
        ├── auth/
        │   ├── mod.rs
        │   ├── handlers.rs
        │   ├── models.rs
        │   └── service.rs
        ├── tenants/
        │   ├── mod.rs
        │   ├── handlers.rs
        │   ├── models.rs
        │   └── service.rs
        ├── users/
        │   ├── mod.rs
        │   ├── handlers.rs
        │   ├── models.rs
        │   └── service.rs
        ├── customers/
        ├── products/
        ├── inventory/
        └── sales/
```

Cada módulo de negocio puede incorporar los archivos que necesite. Si la lógica de persistencia crece, se puede separar en un `repository.rs`; no es necesario crear esa capa antes de que exista ese requerimiento. Las migraciones se mantienen fuera de `src/`, en `backend/migrations/`.

## Aislamiento multi-tenant

1. **Autenticación:** En cada solicitud a una ruta protegida se validarán las credenciales de sesión y se establecerá la identidad del usuario. Si el usuario opera en varios tenants, el contexto activo deberá verificarse contra sus membresías autorizadas en esa misma solicitud; no basta con validarlo al iniciar sesión.
2. **Contexto de tenant:** En cada solicitud protegida, el backend resolverá y autorizará el tenant correspondiente. No se debe confiar en un `tenant_id` enviado por el cliente sin comprobar en esa solicitud que el usuario tenga acceso a ese tenant.
3. **Acceso a datos:** Las operaciones sobre recursos de tenant deben aplicar el contexto autorizado en las consultas y escrituras. La verificación debe realizarse en el backend, nunca depender del frontend.

El mecanismo concreto para transportar el contexto (por ejemplo, claims de un token o selección explícita del tenant) y las medidas adicionales de base de datos se definirán al implementar autenticación y persistencia. La mención de tokens no implica que JWT esté seleccionado.