# Gestionador Empresarial Multi-Tenant

Sistema de gestión empresarial diseñado para permitir que múltiples empresas administren sus operaciones desde una misma plataforma, manteniendo la seguridad, organización y aislamiento de sus datos.

## Descripción

El proyecto consiste en desarrollar un gestionador empresarial multi-tenant, donde distintas empresas puedan utilizar el sistema de manera independiente, con sus propios usuarios, información, clientes, productos, inventario y ventas.

El sistema busca ofrecer una estructura modular, escalable y mantenible, priorizando la seguridad de los datos, la separación de responsabilidades y las buenas prácticas de desarrollo colaborativo.

## Objetivo

Construir una aplicación web de gestión empresarial que permita centralizar operaciones básicas de una empresa, garantizando que cada tenant únicamente pueda acceder a la información y funcionalidades que le corresponden.

## Alcance inicial (MVP)

El MVP contempla inicialmente los siguientes módulos:

| Módulo | Descripción |
|---|---|
| Autenticación | Inicio de sesión, cierre de sesión y gestión de sesiones. |
| Empresas (Tenants) | Registro y configuración de empresas. |
| Usuarios y roles | Gestión de usuarios, roles y permisos. |
| Dashboard | Resumen general de información empresarial. |
| Clientes | Registro, consulta, actualización y eliminación de clientes. |
| Productos | Gestión de productos y categorías. |
| Inventario | Control de existencias y movimientos de stock. |
| Ventas | Registro y gestión de ventas. |
| Configuración | Datos generales y preferencias de la empresa. |

> El alcance es inicial y podrá ajustarse durante el desarrollo. No todos los módulos necesariamente formarán parte de la primera entrega funcional.

## Stack tecnológico

| Tecnología | Uso |
|---|---|
| Rust | Backend, API y lógica de negocio. |
| React + TypeScript | Frontend web (propuesta tecnológica). |
| PostgreSQL | Base de datos relacional. |
| Docker | Entorno reproducible de desarrollo. |
| Docker Compose | Orquestación de servicios locales. |
| GitHub | Control de versiones y colaboración. |
| GitHub Actions | Automatización y CI. |
| Postman / Bruno | Pruebas de API. |
| Swagger / OpenAPI | Documentación de API. |

## Arquitectura general

El proyecto se organiza bajo una arquitectura de monorepo, manteniendo el frontend, backend, infraestructura y documentación dentro de un mismo repositorio.

```text
gestionador-empresarial/
├── frontend/
├── backend/
├── docs/
│   ├── architecture/
│   ├── database/
│   ├── api/
│   └── requirements/
├── .github/
│   ├── workflows/
│   ├── ISSUE_TEMPLATE/
│   └── pull_request_template.md
├── docker-compose.yml
├── README.md
└── .gitignore
```

Esta estructura es una base organizativa inicial. La organización interna de cada componente podrá evolucionar conforme se definan las decisiones arquitectónicas.

### Responsabilidades

- `frontend/`: interfaz web, componentes, páginas, estilos, validaciones de interfaz y consumo de API.
- `backend/`: API, lógica de negocio, autenticación, autorización y acceso a datos.
- `docs/architecture/`: decisiones arquitectónicas y diagramas del sistema.
- `docs/database/`: modelo de datos, diagramas ER y documentación de base de datos.
- `docs/api/`: documentación de endpoints y contratos de API.
- `docs/requirements/`: requerimientos funcionales y no funcionales.
- `.github/workflows/`: automatizaciones, verificaciones y CI.
- `docker-compose.yml`: configuración de servicios locales.

## Multi-tenancy

El sistema utilizará una arquitectura multi-tenant, donde cada empresa representa un tenant independiente.

Los principios fundamentales de esta arquitectura son:

- Cada empresa tendrá su propia información empresarial.
- Los registros empresariales estarán asociados a un `tenant_id`.
- Los usuarios deberán estar vinculados a los tenants a los que tengan acceso.
- El acceso a los recursos estará condicionado por la autenticación, permisos y pertenencia al tenant.
- El backend será responsable de garantizar el aislamiento de los datos.
- El frontend no será considerado una barrera de seguridad para el aislamiento.
- Las consultas y operaciones sobre datos empresariales deberán respetar el contexto del tenant autorizado.

La seguridad del aislamiento entre empresas será uno de los pilares fundamentales del sistema.

## Flujo de trabajo Git

### Ramas principales

| Rama | Propósito |
|---|---|
| `main` | Rama estable, destinada a versiones aprobadas y entregas. |
| `developer` | Rama de integración de las funcionalidades desarrolladas. |

Ambas ramas cuentan con reglas de protección configuradas.

### Flujo de desarrollo

1. Actualizar la rama `developer`.
2. Crear una rama de trabajo desde `developer`.
3. Desarrollar la tarea asignada.
4. Realizar las pruebas correspondientes.
5. Crear un Pull Request hacia `developer`.
6. Someter el PR a revisión.
7. Verificar que las validaciones automatizadas sean satisfactorias.
8. Integrar la tarea tras su aprobación.

No se trabajará directamente sobre `main` ni `developer`.

### Convención de ramas

| Tipo | Ejemplo |
|---|---|
| `feature/` | `feature/auth-login` |
| `feature/` | `feature/product-crud` |
| `fix/` | `fix/stock-validation` |
| `docs/` | `docs/api-documentation` |
| `refactor/` | `refactor/user-service` |
| `test/` | `test/auth-integration` |

### Convención de commits

Se utilizará Conventional Commits para mantener un historial de cambios claro y consistente.

| Prefijo | Uso |
|---|---|
| `feat:` | Nueva funcionalidad. |
| `fix:` | Corrección de errores. |
| `docs:` | Cambios en documentación. |
| `test:` | Añadir o modificar pruebas. |
| `refactor:` | Reestructuración del código sin cambiar funcionalidad. |
| `chore:` | Tareas de mantenimiento y configuración. |

Ejemplos:

```text
feat: implement user authentication
fix: correct stock validation
docs: update api documentation
test: add product service tests
refactor: restructure tenant service
chore: configure docker environment
```

## Gestión del trabajo

El seguimiento de tareas se realizará mediante GitHub Projects, utilizando un tablero Kanban.

### Estados del tablero

| Estado | Descripción |
|---|---|
| Backlog | Tareas pendientes de priorización. |
| Ready | Tareas listas para comenzar. |
| In Progress | Tareas en desarrollo. |
| In Review | Tareas pendientes de revisión de código. |
| Testing | Tareas en verificación y pruebas. |
| Done | Tareas finalizadas. |

Cada Issue deberá incluir:

- Descripción de la tarea.
- Responsable.
- Prioridad.
- Criterios de aceptación.
- Sprint asignado.
- Etiqueta de área correspondiente.

## Roadmap del proyecto

| Fase | Objetivo |
|---|---|
| 0. Planificación | Definición de alcance, requerimientos, tecnologías y backlog. |
| 1. Preparación y arquitectura | Configuración del entorno, estructura del repositorio y estándares. |
| 2. Autenticación y multi-tenancy | Usuarios, empresas, autenticación, roles y aislamiento de datos. |
| 3. Estructura principal | Dashboard, navegación y configuración base. |
| 4. Módulos empresariales | Clientes, productos, inventario, ventas y funcionalidades adicionales. |
| 5. Integración y QA | Pruebas, validaciones de seguridad y corrección de errores. |
| 6. Despliegue | CI/CD, producción, monitoreo y entrega. |

## Definition of Done (DoD)

Una tarea se considerará finalizada cuando:

- [ ] La funcionalidad o tarea esté implementada.
- [ ] Cumpla con los criterios de aceptación definidos.
- [ ] Se hayan ejecutado las pruebas pertinentes.
- [ ] No existan errores críticos conocidos asociados a la tarea.
- [ ] Haya sido revisada mediante Pull Request.
- [ ] Se haya integrado correctamente en `developer`.
- [ ] Se haya actualizado la documentación cuando corresponda.

## Documentación

La documentación técnica y funcional del proyecto se centralizará en `docs/`, organizada por áreas:

- Arquitectura.
- Base de datos.
- API.
- Requerimientos.

Los acuerdos relevantes de arquitectura y desarrollo deberán documentarse para facilitar la colaboración y el mantenimiento del sistema.

## Estado actual

- [x] Repositorio privado creado.
- [x] Rama `main` configurada y protegida.
- [x] Rama `developer` configurada y protegida.
- [x] Reglas de protección establecidas.
- [x] Planificación inicial definida.
- [ ] Estructura definitiva del monorepo.
- [ ] Backend inicial.
- [ ] Frontend inicial.
- [ ] Base de datos y entorno local.
- [ ] CI inicial.

---

Proyecto en desarrollo.
