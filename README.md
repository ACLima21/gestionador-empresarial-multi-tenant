# Gestionador Empresarial Multi-Tenant

Sistema web de gestión empresarial diseñado para permitir que múltiples empresas administren sus operaciones desde una misma plataforma, manteniendo sus datos, usuarios y recursos aislados entre sí.

El proyecto se desarrolla bajo una arquitectura multi-tenant, con una estructura modular y tecnologías orientadas a la escalabilidad, seguridad y mantenibilidad del sistema.

---

## Estado actual del proyecto

<badge color="success">Sprint 1 completado</badge>

Actualmente, el proyecto ha superado la etapa inicial de planificación y preparación técnica.

Se cuenta con las bases iniciales del frontend, backend, base de datos, infraestructura local y documentación técnica. El equipo ha completado la revisión e integración de las entregas correspondientes al primer sprint.

**Avances alcanzados:**

- [x] Repositorio privado y flujo de colaboración mediante GitHub.
- [x] Configuración inicial del monorepo.
- [x] Backend inicial con Rust y Axum.
- [x] Acceso a base de datos mediante SQLx.
- [x] Frontend inicial con React 19 y TypeScript.
- [x] Configuración de PostgreSQL 16 con Docker Compose.
- [x] Documentación inicial de arquitectura y API.
- [x] Lineamientos visuales y componentes reutilizables.
- [x] Documentación inicial del modelo de datos.
- [x] Estrategia inicial de QA y revisión de Pull Requests.
- [x] Cierre y revisión del Sprint 1.

**En desarrollo para las siguientes etapas:**

- [ ] Completar los flujos de autenticación y autorización.
- [ ] Implementar y validar el aislamiento multi-tenant.
- [ ] Integrar progresivamente frontend y backend.
- [ ] Desarrollar los módulos empresariales.
- [ ] Ampliar las pruebas automatizadas y de integración.
- [ ] Preparar el despliegue del sistema.

---

## Objetivo del proyecto

Construir una plataforma de gestión empresarial que permita a diferentes empresas administrar sus operaciones desde un mismo sistema, garantizando que cada organización tenga acceso únicamente a su propia información.

El sistema busca centralizar la administración empresarial mediante módulos independientes e integrados, ofreciendo una solución organizada, segura y extensible.

## Funcionalidades previstas

El alcance inicial del MVP contempla los siguientes módulos:

| Módulo | Funcionalidad |
|---|---|
| Autenticación | Inicio de sesión, cierre de sesión y gestión de sesiones. |
| Empresas | Registro y configuración de empresas (tenants). |
| Usuarios y roles | Gestión de usuarios, roles y permisos. |
| Dashboard | Resumen general de información empresarial. |
| Clientes | Gestión de clientes mediante operaciones CRUD. |
| Productos | Gestión de productos y categorías. |
| Inventario | Control de existencias y movimientos de stock. |
| Ventas | Registro y administración de ventas. |
| Configuración | Información general y preferencias de la empresa. |

> Estos módulos representan el alcance previsto del MVP. Su implementación se realizará progresivamente y no implica que todas las funcionalidades estén disponibles actualmente.

## Stack tecnológico

El stack tecnológico establecido para el proyecto es el siguiente:

| Capa | Tecnología | Propósito |
|---|---|---|
| Backend | Rust | Lenguaje de programación del servidor. |
| Framework backend | Axum | Desarrollo de la API REST. |
| Acceso a datos | SQLx | Consultas y migraciones de base de datos. |
| Base de datos | PostgreSQL 16 | Persistencia de información. |
| Frontend | React 19 | Construcción de la interfaz web. |
| Lenguaje frontend | TypeScript | Tipado estático. |
| Herramienta frontend | Vite | Desarrollo y construcción. |
| Estilos | Tailwind CSS | Diseño y estilos de interfaz. |
| Navegación | React Router | Gestión de rutas. |
| Estado global | Zustand | Administración del estado. |
| Iconografía | Lucide | Iconos de interfaz. |
| Infraestructura | Docker Compose | Entorno local de desarrollo. |

### Herramientas complementarias

- GitHub: control de versiones y colaboración.
- GitHub Actions: automatización y CI.
- Postman / Bruno: pruebas de API.
- Swagger / OpenAPI: documentación de endpoints.

## Arquitectura del proyecto

Se utiliza una arquitectura de monorepo para centralizar el desarrollo del frontend, backend, infraestructura y documentación.

```text
gestionador-empresarial/
│
├── frontend/
│   └── Aplicación React + TypeScript
│
├── backend/
│   └── API desarrollada con Rust + Axum
│
├── docs/
│   ├── architecture/
│   ├── database/
│   ├── api/
│   └── requirements/
│
├── .github/
│   ├── workflows/
│   ├── ISSUE_TEMPLATE/
│   └── pull_request_template.md
│
├── docker-compose.yml
├── README.md
└── .gitignore
```

La organización interna de `frontend/` y `backend/` puede evolucionar conforme avance la implementación.

### Backend

El backend concentra la lógica de negocio, autenticación, autorización, validaciones y acceso a los datos.

Tecnologías principales:
- Rust.
- Axum.
- SQLx.
- PostgreSQL.

El prefijo inicial documentado para los endpoints de la API es:

`/api/v1`

### Frontend

El frontend proporciona la interfaz web mediante la cual los usuarios interactuarán con las funcionalidades del sistema.

Tecnologías principales:
- React 19.
- TypeScript.
- Vite.
- Tailwind CSS.
- React Router.
- Zustand.
- Lucide.

Se utilizan componentes reutilizables y lineamientos de diseño responsive para mantener la consistencia visual de la aplicación.

### Base de datos e infraestructura

La persistencia se gestiona mediante PostgreSQL 16, ejecutado localmente con Docker Compose.

La configuración inicial contempla:
- Volumen persistente para conservar los datos.
- Healthcheck para verificar la disponibilidad del servicio.
- Variables de entorno de ejemplo.
- Conexión desde el backend mediante SQLx.
- Migraciones SQLx como mecanismo para crear y evolucionar el esquema de la base de datos.

---

## Arquitectura multi-tenant

El principio fundamental del sistema es que múltiples empresas puedan utilizar la misma plataforma sin compartir indebidamente su información.

Cada empresa representa un tenant independiente.

Los principales criterios de seguridad son:

- Los registros empresariales estarán asociados a un `tenant_id`.
- Los usuarios tendrán acceso únicamente a los tenants a los que estén autorizados.
- Las operaciones protegidas utilizarán un contexto de tenant validado.
- El backend será responsable de aplicar el aislamiento de datos.
- Un encabezado o identificador enviado desde el frontend no constituye autorización por sí mismo.
- Las consultas y modificaciones deberán limitarse a los recursos del tenant autorizado.

La implementación y validación integral de estos mecanismos continuará durante las siguientes etapas del desarrollo.

---

## Configuración del entorno de desarrollo

### Requisitos previos

Para trabajar en el proyecto se necesitarán las siguientes herramientas:

- Git.
- Docker.
- Docker Compose.
- Rust y Cargo.
- Node.js y npm.
- Un editor de código, preferentemente Visual Studio Code.

### Obtener el proyecto

Clonar el repositorio privado:

```bash
git clone <URL_DEL_REPOSITORIO>
```

Ingresar al directorio:

```bash
cd gestionador-empresarial
```

### Configurar el entorno

1. Revisar la documentación técnica disponible en `docs/`.
2. Configurar las variables de entorno necesarias utilizando los archivos de ejemplo disponibles.
3. Levantar los servicios de infraestructura mediante Docker Compose.
4. Ejecutar las migraciones de base de datos correspondientes.
5. Instalar las dependencias del frontend.
6. Ejecutar los servicios de frontend y backend según sus instrucciones de desarrollo.

> Los comandos específicos de instalación y ejecución deberán mantenerse documentados en sus respectivos directorios cuando las configuraciones definitivas estén establecidas.

---

## Flujo de trabajo y colaboración

El desarrollo se realiza de manera colaborativa utilizando Git y GitHub.

### Ramas principales

| Rama | Responsabilidad |
|---|---|
| `main` | Contiene las versiones estables del proyecto. |
| Rama de integración | Recibe las funcionalidades mediante Pull Requests. |

Las ramas principales cuentan con reglas de protección. No se debe trabajar directamente sobre ellas.

### Flujo de desarrollo

1. Actualizar la rama de integración.
2. Crear una rama de trabajo para la tarea asignada.
3. Implementar los cambios correspondientes.
4. Ejecutar las pruebas necesarias.
5. Crear un Pull Request hacia la rama de integración.
6. Realizar la revisión del código.
7. Corregir las observaciones recibidas.
8. Integrar los cambios después de su aprobación.

### Convención de ramas

| Tipo | Ejemplo |
|---|---|
| `feature/` | `feature/auth-login` |
| `fix/` | `fix/stock-validation` |
| `docs/` | `docs/api-documentation` |
| `refactor/` | `refactor/user-service` |
| `test/` | `test/auth-integration` |

### Convención de commits

Se utiliza Conventional Commits para mantener un historial de cambios organizado.

| Prefijo | Descripción |
|---|---|
| `feat:` | Nueva funcionalidad. |
| `fix:` | Corrección de errores. |
| `docs:` | Cambios en documentación. |
| `test:` | Incorporación o modificación de pruebas. |
| `refactor:` | Reestructuración del código. |
| `chore:` | Configuración y mantenimiento. |

Ejemplos:

```bash
feat: implement user authentication
fix: correct stock validation
docs: update api documentation
test: add product service tests
refactor: restructure tenant service
chore: configure docker environment
```

### Gestión de tareas

El seguimiento del desarrollo se realiza mediante GitHub Projects, utilizando un tablero Kanban con los siguientes estados:

`Backlog → Ready → In Progress → In Review → Testing → Done`

Las tareas deben contar con descripción, responsable, prioridad y criterios de aceptación.

---

## Documentación adicional

La documentación técnica y funcional se encuentra centralizada en `docs/`.

| Directorio | Contenido |
|---|---|
| `docs/architecture/` | Arquitectura y decisiones técnicas. |
| `docs/database/` | Modelo de datos, relaciones y migraciones. |
| `docs/api/` | Endpoints y contratos de API. |
| `docs/requirements/` | Requerimientos funcionales y no funcionales. |

Para consultar el historial de entregas, resultados de los sprints y decisiones registradas, revisar el documento de seguimiento de avances del proyecto.

---

## Roadmap

El desarrollo se organiza en las siguientes etapas:

| Fase | Objetivo | Estado |
|---|---|---|
| 0 | Planificación y definición | Completada |
| 1 | Preparación y arquitectura inicial | Completada |
| 2 | Autenticación y multi-tenancy | Pendiente |
| 3 | Estructura principal del sistema | Pendiente |
| 4 | Módulos empresariales | Pendiente |
| 5 | Integración y QA | Pendiente |
| 6 | Despliegue | Pendiente |

El roadmap representa la planificación general. Las tareas y prioridades específicas se establecerán durante la planificación de cada sprint.

---

## Criterios de finalización (Definition of Done)

Una tarea se considera finalizada cuando:

- Cumple con sus criterios de aceptación.
- La implementación está completa.
- Se ejecutaron las pruebas pertinentes.
- No introduce errores críticos conocidos.
- Fue revisada mediante Pull Request.
- Se integró correctamente en la rama correspondiente.
- Se actualizó la documentación cuando fue necesario.

---

**Proyecto en desarrollo.**
