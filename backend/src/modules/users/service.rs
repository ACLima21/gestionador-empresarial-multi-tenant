use super::models::*;
use crate::{
    errors::AppError,
    modules::auth::{models::UserDto, service::hash_async},
    response::{paginate, Page},
};
use sqlx::PgPool;
use uuid::Uuid;

pub async fn list(db: &PgPool, tenant_id: Uuid, q: ListQuery) -> Result<Page<UserDto>, AppError> {
    let (page, per_page, offset) = paginate(q.page, q.per_page);
    let total: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM memberships WHERE tenant_id = $1")
        .bind(tenant_id)
        .fetch_one(db)
        .await?;
    let items = sqlx::query_as::<_, UserDto>(
        "SELECT u.id, u.email, u.full_name, m.role, m.tenant_id
           FROM memberships m JOIN users u ON u.id = m.user_id
          WHERE m.tenant_id = $1
          ORDER BY u.full_name LIMIT $2 OFFSET $3",
    )
    .bind(tenant_id)
    .bind(per_page)
    .bind(offset)
    .fetch_all(db)
    .await?;
    Ok(Page {
        items,
        page,
        per_page,
        total,
    })
}

pub async fn create(
    db: &PgPool,
    tenant_id: Uuid,
    req: CreateUserRequest,
) -> Result<UserDto, AppError> {
    req.validate()?;
    let email = req.email.trim().to_lowercase();
    let hash = hash_async(req.password).await?;

    let mut tx = db.begin().await?;
    // Si el correo ya existe, la restricción UNIQUE responde 409.
    // NOTA: el mensaje "El correo ya está registrado" revela que esa cuenta existe en el sistema
    // (aunque no revela a qué empresa pertenece). Es una limitación conocida del esquema global
    // de usuarios; se discute en el PR la opción de invitaciones vs. MVP de empresa única.
    let id: Uuid = sqlx::query_scalar(
        "INSERT INTO users (email, password_hash, full_name) VALUES ($1, $2, $3) RETURNING id",
    )
    .bind(&email)
    .bind(&hash)
    .bind(req.full_name.trim())
    .fetch_one(&mut *tx)
    .await?;

    sqlx::query("INSERT INTO memberships (user_id, tenant_id, role) VALUES ($1, $2, $3)")
        .bind(id)
        .bind(tenant_id)
        .bind(&req.role)
        .execute(&mut *tx)
        .await?;
    tx.commit().await?;

    Ok(UserDto {
        id,
        email,
        full_name: req.full_name.trim().to_string(),
        role: req.role,
        tenant_id,
    })
}

pub async fn change_role(
    db: &PgPool,
    tenant_id: Uuid,
    user_id: Uuid,
    role: &str,
) -> Result<UserDto, AppError> {
    if !valid_role(role) {
        return Err(AppError::BadRequest(
            "Rol inválido: admin, manager u operator".into(),
        ));
    }
    let res = sqlx::query("UPDATE memberships SET role = $3 WHERE tenant_id = $1 AND user_id = $2")
        .bind(tenant_id)
        .bind(user_id)
        .bind(role)
        .execute(db)
        .await?;
    if res.rows_affected() == 0 {
        return Err(AppError::NotFound(
            "Usuario no encontrado en esta empresa".into(),
        ));
    }
    crate::modules::auth::service::current_user(db, user_id, tenant_id).await
}

/// Quita al usuario de ESTA empresa (la cuenta global no se borra).
pub async fn remove(db: &PgPool, tenant_id: Uuid, user_id: Uuid) -> Result<(), AppError> {
    let res = sqlx::query("DELETE FROM memberships WHERE tenant_id = $1 AND user_id = $2")
        .bind(tenant_id)
        .bind(user_id)
        .execute(db)
        .await?;
    if res.rows_affected() == 0 {
        return Err(AppError::NotFound(
            "Usuario no encontrado en esta empresa".into(),
        ));
    }
    Ok(())
}
