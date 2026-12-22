use super::models::*;
use crate::{
    errors::AppError,
    response::{paginate, Page},
};
use sqlx::PgPool;
use uuid::Uuid;

pub async fn list(
    db: &PgPool,
    tenant_id: Uuid,
    q: MovementListQuery,
) -> Result<Page<InventoryMovementDto>, AppError> {
    let (page, per_page, offset) = paginate(q.page, q.per_page);
    let mtype = q
        .movement_type
        .map(|s| s.trim().to_lowercase())
        .filter(|s| !s.is_empty());

    let total: i64 = sqlx::query_scalar(
        "SELECT COUNT(*)
           FROM inventory_movements m
          WHERE m.tenant_id = $1
            AND ($2::uuid IS NULL OR m.product_id = $2)
            AND ($3::text IS NULL OR m.movement_type = $3)",
    )
    .bind(tenant_id)
    .bind(q.product_id)
    .bind(&mtype)
    .fetch_one(db)
    .await?;

    let items = sqlx::query_as::<_, InventoryMovementDto>(
        "SELECT m.id, m.product_id, p.sku AS product_sku, p.name AS product_name,
                m.user_id, u.full_name AS user_name, m.movement_type,
                m.quantity, m.previous_stock, m.new_stock, m.reason, m.created_at
           FROM inventory_movements m
           JOIN products p ON p.id = m.product_id AND p.tenant_id = m.tenant_id
           LEFT JOIN users u ON u.id = m.user_id
          WHERE m.tenant_id = $1
            AND ($2::uuid IS NULL OR m.product_id = $2)
            AND ($3::text IS NULL OR m.movement_type = $3)
          ORDER BY m.created_at DESC
          LIMIT $4 OFFSET $5",
    )
    .bind(tenant_id)
    .bind(q.product_id)
    .bind(&mtype)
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
    user_id: Uuid,
    req: CreateMovementRequest,
) -> Result<InventoryMovementDto, AppError> {
    req.validate()?;
    let reason = req
        .reason
        .map(|r| r.trim().to_string())
        .filter(|r| !r.is_empty());

    let mut tx = db.begin().await?;

    let product: Option<(String, String, i32)> = sqlx::query_as(
        "SELECT sku, name, stock FROM products WHERE id = $1 AND tenant_id = $2 FOR UPDATE",
    )
    .bind(req.product_id)
    .bind(tenant_id)
    .fetch_optional(&mut *tx)
    .await?;

    let (product_sku, product_name, previous_stock) =
        product.ok_or_else(|| AppError::NotFound("Producto no encontrado".into()))?;

    let new_stock = match req.movement_type.as_str() {
        "in" => previous_stock
            .checked_add(req.quantity)
            .ok_or_else(|| AppError::BadRequest("El stock resultante excede el límite".into()))?,
        "out" => {
            if previous_stock < req.quantity {
                return Err(AppError::BadRequest(format!(
                    "Stock insuficiente para realizar la salida (disponible: {previous_stock})"
                )));
            }
            previous_stock - req.quantity
        }
        "adjustment" => req.quantity,
        _ => return Err(AppError::BadRequest("Tipo de movimiento inválido".into())),
    };

    sqlx::query(
        "UPDATE products SET stock = $3, updated_at = now() WHERE id = $1 AND tenant_id = $2",
    )
    .bind(req.product_id)
    .bind(tenant_id)
    .bind(new_stock)
    .execute(&mut *tx)
    .await?;

    let (id, created_at): (Uuid, chrono::DateTime<chrono::Utc>) = sqlx::query_as(
        "INSERT INTO inventory_movements
            (tenant_id, product_id, user_id, movement_type, quantity, previous_stock, new_stock, reason)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING id, created_at",
    )
    .bind(tenant_id)
    .bind(req.product_id)
    .bind(user_id)
    .bind(&req.movement_type)
    .bind(req.quantity)
    .bind(previous_stock)
    .bind(new_stock)
    .bind(&reason)
    .fetch_one(&mut *tx)
    .await?;

    let user_name: Option<String> = sqlx::query_scalar("SELECT full_name FROM users WHERE id = $1")
        .bind(user_id)
        .fetch_optional(&mut *tx)
        .await?;

    tx.commit().await?;

    Ok(InventoryMovementDto {
        id,
        product_id: req.product_id,
        product_sku,
        product_name,
        user_id: Some(user_id),
        user_name,
        movement_type: req.movement_type,
        quantity: req.quantity,
        previous_stock,
        new_stock,
        reason,
        created_at,
    })
}
