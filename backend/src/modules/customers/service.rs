use super::models::*;
use crate::{
    errors::AppError,
    response::{paginate, Nullable, Page},
};
use sqlx::PgPool;
use uuid::Uuid;

const COLS: &str = "id, name, email, phone, created_at, updated_at";

fn not_found() -> AppError {
    AppError::NotFound("Cliente no encontrado".into())
}

// REGLA: toda consulta incluye `tenant_id = $n` tomado del TenantCtx, jamás del cliente.

pub async fn list(db: &PgPool, tenant_id: Uuid, q: ListQuery) -> Result<Page<Customer>, AppError> {
    let (page, per_page, offset) = paginate(q.page, q.per_page);
    let term = q.q.map(|s| s.trim().to_string()).filter(|s| !s.is_empty());
    let total: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM customers WHERE tenant_id = $1 AND ($2::text IS NULL OR name ILIKE '%' || $2 || '%')",
    )
    .bind(tenant_id)
    .bind(&term)
    .fetch_one(db)
    .await?;
    let items = sqlx::query_as::<_, Customer>(&format!(
        "SELECT {COLS} FROM customers
          WHERE tenant_id = $1 AND ($2::text IS NULL OR name ILIKE '%' || $2 || '%')
          ORDER BY name LIMIT $3 OFFSET $4"
    ))
    .bind(tenant_id)
    .bind(&term)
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

pub async fn get(db: &PgPool, tenant_id: Uuid, id: Uuid) -> Result<Customer, AppError> {
    sqlx::query_as::<_, Customer>(&format!(
        "SELECT {COLS} FROM customers WHERE id = $1 AND tenant_id = $2"
    ))
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(db)
    .await?
    .ok_or_else(not_found)
}

pub async fn create(db: &PgPool, tenant_id: Uuid, i: CustomerInput) -> Result<Customer, AppError> {
    i.validate(true)?;
    // En creación, email/phone ausentes o null se insertan como NULL.
    let email = match i.email {
        Nullable::Value(v) => Some(v.trim().to_lowercase()),
        _ => None,
    };
    let phone = match i.phone {
        Nullable::Value(v) => Some(v.trim().to_string()),
        _ => None,
    };
    Ok(sqlx::query_as::<_, Customer>(&format!(
        "INSERT INTO customers (tenant_id, name, email, phone) VALUES ($1, $2, $3, $4) RETURNING {COLS}"
    ))
    .bind(tenant_id)
    .bind(i.name.unwrap_or_default().trim())
    .bind(email)
    .bind(phone)
    .fetch_one(db)
    .await?)
}

pub async fn update(
    db: &PgPool,
    tenant_id: Uuid,
    id: Uuid,
    i: CustomerInput,
) -> Result<Customer, AppError> {
    i.validate(false)?;
    // Para cada campo opcional:
    //   COALESCE(CASE WHEN $keep THEN col ELSE $new_val END, col)
    // Semántica:
    //   - Ausente ($keep=true)  → mantiene el valor actual
    //   - null explícito        → escribe NULL en la columna
    //   - valor presente        → actualiza al nuevo valor
    let email_keep = i.email.is_absent();
    let phone_keep = i.phone.is_absent();
    let email_val: Option<Option<String>> = i
        .email
        .into_option()
        .map(|o| o.map(|s| s.trim().to_lowercase()));
    let phone_val: Option<Option<String>> = i
        .phone
        .into_option()
        .map(|o| o.map(|s| s.trim().to_string()));

    sqlx::query_as::<_, Customer>(&format!(
        "UPDATE customers
            SET name  = COALESCE($3, name),
                email = CASE WHEN $4 THEN email ELSE $5 END,
                phone = CASE WHEN $6 THEN phone ELSE $7 END,
                updated_at = now()
          WHERE id = $1 AND tenant_id = $2
          RETURNING {COLS}"
    ))
    .bind(id)
    .bind(tenant_id)
    .bind(i.name.map(|n| n.trim().to_string())) // $3
    .bind(email_keep) // $4 — true → CASE escoge `email` (no tocar)
    .bind(email_val.unwrap_or(None)) // $5 — nuevo valor o NULL
    .bind(phone_keep) // $6
    .bind(phone_val.unwrap_or(None)) // $7
    .fetch_optional(db)
    .await?
    .ok_or_else(not_found)
}

pub async fn remove(db: &PgPool, tenant_id: Uuid, id: Uuid) -> Result<(), AppError> {
    let res = sqlx::query("DELETE FROM customers WHERE id = $1 AND tenant_id = $2")
        .bind(id)
        .bind(tenant_id)
        .execute(db)
        .await?;
    if res.rows_affected() == 0 {
        return Err(not_found());
    }
    Ok(())
}
