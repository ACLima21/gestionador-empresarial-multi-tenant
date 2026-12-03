# Pull Request — Gestionador Empresarial Multi-Tenant

> Complete todas las secciones de esta plantilla antes de solicitar revisión. Los criterios marcados como obligatorios son **bloqueantes** para la integración en `develop`.

## Descripción del cambio

<!-- Describa de forma breve y concreta qué se implementó, modificó o corrigió. -->

- **Qué cambia:**
- **Por qué cambia:**
- **Alcance afectado:** <!-- frontend / backend / base de datos / DevOps / documentación -->
- **Consideraciones para el revisor:**

## Issue / Tarea asociada

<!-- Referencie el Issue de GitHub Projects correspondiente. -->

Closes #<numero>

- **Issue de GitHub Projects:**
- **Sprint:**
- **Responsable:**
- **Criterios de aceptación relacionados:**

## Tipo de cambio

Marque la opción que corresponda según **Conventional Commits**:

- [ ] `feat` — Nueva funcionalidad
- [ ] `fix` — Corrección de un error
- [ ] `docs` — Cambios exclusivos de documentación
- [ ] `refactor` — Reestructuración de código sin cambio funcional
- [ ] `test` — Añadir o modificar pruebas
- [ ] `chore` — Mantenimiento, configuración o dependencias

## Checklist obligatorio de calidad (QA y Scrum Master)

### Flujo de trabajo y repositorio

- [ ] La rama fue creada a partir de `develop` actualizado.
- [ ] El PR apunta hacia `develop` (nunca directo a `main`).
- [ ] Los commits siguen el estándar **Conventional Commits** (`feat:`, `fix:`, `docs:`, etc.).
- [ ] No se suben credenciales reales, archivos `.env` ni carpetas generadas (`node_modules/`, `target/`).

### Frontend (si aplica)

- [ ] `npm run lint` (`oxlint`) y `npm run build` ejecutan sin errores.
- [ ] Cumple `frontend/docs/UI_CONVENTIONS.md`:
  - [ ] Uso de variables de `src/styles/tokens.css`, sin colores hexadecimales ni valores de color fijos.
  - [ ] Sin uso de `any`; las `props` están tipadas con `interface`.
  - [ ] Iconos exclusivamente de `lucide-react`.
  - [ ] Diseño responsive validado desde `360px` (móvil) hasta escritorio.

### Backend / Base de datos (si aplica)

- [ ] Compila y pasa pruebas (`cargo check` / `cargo test`, o scripts SQL verificados).
- [ ] No rompe migraciones, claves foráneas ni datos existentes.
- [ ] Los endpoints nuevos o modificados están documentados (OpenAPI/Swagger o colección Postman/Bruno).

### Multi-tenancy (si aplica)

- [ ] El backend **autentica al usuario** antes de procesar la solicitud.
- [ ] El backend **valida la autorización del usuario sobre el tenant** solicitado (pertenencia al tenant y rol habilitado).
- [ ] El backend **aplica el aislamiento de datos mediante `tenant_id`** en todas las consultas y mutaciones.
- [ ] Las consultas y mutaciones no filtran datos entre empresas.
- [ ] Se validan los roles y permisos del usuario antes de acceder al recurso.

> **Importante:** la cabecera `X-Tenant-ID` **únicamente proporciona contexto** de tenant y **no debe considerarse un mecanismo de seguridad por sí solo**. La autenticación del usuario, la autorización sobre el tenant y el filtrado por `tenant_id` son responsabilidad obligatoria del backend.

## Evidencia de pruebas

<!-- Adjunte capturas de pantalla, respuestas de API, salida de terminal o enlaces a evidencias. -->

### Frontend

```text
# Pegue aquí la salida de npm run lint y npm run build, si aplica.
```

### Backend / Base de datos

```text
# Pegue aquí la salida de cargo check, cargo test o las validaciones SQL, si aplica.
```

### Capturas o enlaces

- **Capturas de pantalla:**
- **Respuestas de API / Postman / Bruno:**
- **Observaciones adicionales:**
