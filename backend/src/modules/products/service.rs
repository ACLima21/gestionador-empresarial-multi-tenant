use super::models::*;
use crate::{
    errors::AppError,
    response::{paginate, Page},
};
use sqlx::PgPool;
use uuid::Uuid;

const COLS: &str = "id, sku, name, category, price, stock";

fn not_found() -> AppError {
    AppError::NotFound("Producto no encontrado".into())
}

pub async fn list(
    db: &PgPool,
    tenant_id: Uuid,
    q: ListQuery,
) -> Result<Page<Product>, AppError> {
    let (page, per_page, offset) = paginate(q.page, q.per_page);
    let term = q.q.map(|s| s.trim().to_string()).filter(|s| !s.is_empty());
    let filter = "tenant_id = $1
        AND ($2::text IS NULL OR name ILIKE '%' || $2 || '%' OR sku ILIKE '%' || $2 || '%')
        AND ($3::text IS NULL OR category = $3)";
    let total: i64 =
        sqlx::query_scalar(&format!("SELECT COUNT(*) FROM products WHERE {filter}"))
            .bind(tenant_id)
            .bind(&term)
            .bind(&q.category)
            .fetch_one(db)
            .await?;
    let items = sqlx::query_as::<_, Product>(&format!(
        "SELECT {COLS} FROM products WHERE {filter} ORDER BY name LIMIT $4 OFFSET $5"
    ))
    .bind(tenant_id)
    .bind(&term)
    .bind(&q.category)
    .bind(per_page)
    .bind(offset)
    .fetch_all(db)
    .await?;
    Ok(Page { items, page, per_page, total })
}

pub async fn get(db: &PgPool, tenant_id: Uuid, id: Uuid) -> Result<Product, AppError> {
    sqlx::query_as::<_, Product>(&format!(
        "SELECT {COLS} FROM products WHERE id = $1 AND tenant_id = $2"
    ))
    .bind(id)
    .bind(tenant_id)
    .fetch_optional(db)
    .await?
    .ok_or_else(not_found)
}

pub async fn create(db: &PgPool, tenant_id: Uuid, i: ProductInput) -> Result<Product, AppError> {
    i.validate(true)?;
    Ok(sqlx::query_as::<_, Product>(&format!(
        "INSERT INTO products (tenant_id, sku, name, category, price, stock)
         VALUES ($1, $2, $3, COALESCE($4, 'General'), $5, COALESCE($6, 0)) RETURNING {COLS}"
    ))
    .bind(tenant_id)
    .bind(i.sku.unwrap_or_default().trim())
    .bind(i.name.unwrap_or_default().trim())
    .bind(i.category.map(|c| c.trim().to_string()))
    .bind(i.price.unwrap_or_default().round_dp(2))
    .bind(i.stock)
    .fetch_one(db)
    .await?)
}

pub async fn update(
    db: &PgPool,
    tenant_id: Uuid,
    id: Uuid,
    i: ProductInput,
) -> Result<Product, AppError> {
    i.validate(false)?;
    sqlx::query_as::<_, Product>(&format!(
        "UPDATE products SET sku = COALESCE($3, sku), name = COALESCE($4, name),
                category = COALESCE($5, category), price = COALESCE($6, price),
                stock = COALESCE($7, stock), updated_at = now()
          WHERE id = $1 AND tenant_id = $2 RETURNING {COLS}"
    ))
    .bind(id)
    .bind(tenant_id)
    .bind(i.sku.map(|s| s.trim().to_string()))
    .bind(i.name.map(|n| n.trim().to_string()))
    .bind(i.category.map(|c| c.trim().to_string()))
    .bind(i.price.map(|p| p.round_dp(2)))
    .bind(i.stock)
    .fetch_optional(db)
    .await?
    .ok_or_else(not_found)
}

pub async fn remove(db: &PgPool, tenant_id: Uuid, id: Uuid) -> Result<(), AppError> {
    let res = sqlx::query("DELETE FROM products WHERE id = $1 AND tenant_id = $2")
        .bind(id)
        .bind(tenant_id)
        .execute(db)
        .await?;
    if res.rows_affected() == 0 {
        return Err(not_found());
    }
    Ok(())
}
