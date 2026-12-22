# Entorno local de base de datos

PostgreSQL 16 con Docker Compose. El `docker-compose.yml` está en la raíz del repositorio.

## Requisitos

- Docker Desktop: https://www.docker.com/products/docker-desktop/

## Levantar

Desde la raíz del repositorio:

```bash
cp .env.example .env   # opcional: sin .env se usan los valores por defecto
docker compose config
docker compose up -d
```

## Verificar la conexión

```bash
docker compose ps
docker compose exec db psql -U gestionador -d gestionador -c "SELECT 1;"
```

## Detener

```bash
docker compose down      # conserva los datos
docker compose down -v   # borra también los datos
```

## Conexión del backend

En `backend/.env`:

```
DATABASE_URL=postgres://gestionador:gestionador@localhost:5432/gestionador
```

Las tablas las crean las migraciones de `backend/migrations/` al ejecutar el backend.

## Credenciales

Las credenciales de ejemplo (`gestionador` / `gestionador`) son solo para desarrollo local.

**Deben cambiarse en cualquier entorno que no sea de desarrollo** (`POSTGRES_PASSWORD` aquí y `JWT_SECRET` en el backend), y el puerto 5432 no debe exponerse fuera de la máquina local.
