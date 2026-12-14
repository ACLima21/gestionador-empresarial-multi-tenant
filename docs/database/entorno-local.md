# Entorno local de base de datos

PostgreSQL 16 con Docker Compose. El `docker-compose.yml` está en la raíz del repositorio.

## Requisitos

- Docker Desktop: https://www.docker.com/products/docker-desktop/
- Rust 1.85 o superior (solo para ejecutar `cargo run` y aplicar migraciones): https://rustup.rs

## Levantar desde cero

Desde la raíz del repositorio:

```bash
cp .env.example .env
docker compose up -d
docker compose ps
```

En PowerShell el primer comando es `Copy-Item .env.example .env`.

Espera a que el servicio `db` aparezca como `healthy`.

## Verificar la conexión

```bash
docker compose exec db psql -U gestionador -d gestionador -c "SELECT 1;"
```

## Aplicar migraciones

Las migraciones se aplican solas al arrancar el backend:

```bash
cd backend
cargo run
```

SQLx ejecuta `sqlx::migrate!("./migrations")` al inicio y aplica en orden numérico las migraciones que falten (`0001_init.sql`, `0002_constraints_format.sql`). Las ya aplicadas se saltan.

## Verificar migraciones aplicadas

```bash
docker compose exec db psql -U gestionador -d gestionador -c "SELECT version, description, success FROM _sqlx_migrations ORDER BY version;"
```

Cada migración aplicada debe mostrar `success = t`. Si una migración falla, el backend no arranca y muestra el error: corrige el SQL y vuelve a ejecutar `cargo run`.

## Verificar el esquema

```bash
docker compose exec db psql -U gestionador -d gestionador -c "\dt"
```

Debe listar `_sqlx_migrations`, `customers`, `memberships`, `products`, `tenants` y `users`.

## Script de verificación

`backend/scripts/db-verify.sql` comprueba que la BD rechaza datos inválidos (roles, planes, duplicados, formatos, precios negativos) y que borrar un tenant elimina sus datos en cascada. Corre dentro de una transacción con `ROLLBACK`, así que no deja datos.

Bash:

```bash
docker compose exec -T db psql -U gestionador -d gestionador < backend/scripts/db-verify.sql
```

PowerShell:

```powershell
Get-Content backend\scripts\db-verify.sql | docker compose exec -T db psql -U gestionador -d gestionador
```

Cada comprobación imprime `OK`. Si alguna falla, el script termina con un mensaje que empieza por `FALLO`.

## Reset limpio

Para partir de una BD vacía (borra todos los datos):

```bash
docker compose down -v
docker compose up -d
```

Después ejecuta de nuevo `cargo run` para reaplicar las migraciones.

## Crear una migración nueva

1. Usa el número siguiente al mayor que exista en `backend/migrations/`. Si la última es `0002_...`, la nueva es `0003_...`.
2. Nombre del archivo: `NNNN_descripcion_breve.sql`, en minúsculas y con guiones bajos.
3. Escribe solo SQL hacia adelante. No borres ni recrees lo que ya existe.
4. **Nunca edites una migración ya aplicada.** SQLx guarda su checksum y el backend deja de arrancar si cambia.
5. Pruébala sobre una BD vacía (`docker compose down -v && docker compose up -d && cargo run`) y sobre una BD que ya tenga las migraciones anteriores.

## Detener el entorno

```bash
docker compose down      # conserva los datos
docker compose down -v   # borra también el volumen
```

## Conexión del backend

En `backend/.env`:

```
DATABASE_URL=postgres://gestionador:gestionador@localhost:5432/gestionador
```

## Credenciales

Las credenciales de ejemplo (`gestionador` / `gestionador`) son solo para desarrollo local.

**Deben cambiarse en cualquier entorno que no sea de desarrollo:** `POSTGRES_PASSWORD` en `.env` y `DATABASE_URL` en `backend/.env`. El puerto `5432` no debe exponerse fuera de la máquina; en `docker-compose.yml` ya está limitado a `127.0.0.1`.
