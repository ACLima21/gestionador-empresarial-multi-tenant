# cedeno-db

Infraestructura de base de datos para el Gestionador Empresarial. PostgreSQL 16 vía Docker Compose.

## Requisitos

- Docker Desktop → https://www.docker.com/products/docker-desktop/

## Levantar

```bash
cp .env.example .env   # opcional: ajusta usuario/contraseña
docker compose up -d
```

## Verificar que está corriendo

```bash
docker compose exec db psql -U gestionador -c "select 1"
```

Debe responder:
```
 ?column?
----------
        1
(1 row)
```

## Detener

```bash
docker compose down
```

Para borrar también los datos:
```bash
docker compose down -v
```

## Conexión que usa el backend

```
postgres://gestionador:gestionador@localhost:5432/gestionador
```

Configúrala en `pita-backend/.env` como `DATABASE_URL`.

## Creación de tablas

Las tablas las crea el backend automáticamente con sus migraciones al hacer `cargo run`.
No hay scripts SQL aquí a propósito: ver `pita-backend/migrations/0001_init.sql`.

## Documentación del modelo

Ver `docs/database/README.md`.
