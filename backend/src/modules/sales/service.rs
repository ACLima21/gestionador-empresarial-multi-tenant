use super::models::*;
use crate::{
    errors::AppError,
    response::{paginate, Page},
};
use rust_decimal::Decimal;
use sqlx::PgPool;
use std::collections::BTreeMap;
use uuid::Uuid;

fn not_found() -> AppError {
    AppError::NotFound("Venta no encontrada".into())
}

pub async fn list(
    db: &PgPool,
    tenant_id: Uuid,
    q: SaleListQuery,
) -> Result<Page<SaleSummaryDto>, AppError> {
    let (page, per_page, offset) = paginate(q.page, q.per_page);
    let status = q
        .status
        .map(|s| s.trim().to_lowercase())
        .filter(|s| !s.is_empty());

    let total: i64 = sqlx::query_scalar(
        "SELECT COUNT(*)
           FROM sales s
          WHERE s.tenant_id = $1
            AND ($2::text IS NULL OR s.status = $2)
            AND ($3::uuid IS NULL OR s.customer_id = $3)",
    )
    .bind(tenant_id)
    .bind(&status)
    .bind(q.customer_id)
    .fetch_one(db)
    .await?;

    let items = sqlx::query_as::<_, SaleSummaryDto>(
        "SELECT s.id, s.customer_id, c.name AS customer_name,
                s.user_id, u.full_name AS user_name, s.status,
                s.total, s.notes,
                (SELECT COUNT(*) FROM sale_items si WHERE si.sale_id = s.id AND si.tenant_id = s.tenant_id) AS items_count,
                s.created_at
           FROM sales s
           LEFT JOIN customers c ON c.id = s.customer_id AND c.tenant_id = s.tenant_id
           LEFT JOIN users u ON u.id = s.user_id
          WHERE s.tenant_id = $1
            AND ($2::text IS NULL OR s.status = $2)
            AND ($3::uuid IS NULL OR s.customer_id = $3)
          ORDER BY s.created_at DESC
          LIMIT $4 OFFSET $5",
    )
    .bind(tenant_id)
    .bind(&status)
    .bind(q.customer_id)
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

pub async fn summary(db: &PgPool, tenant_id: Uuid) -> Result<SalesKpiDto, AppError> {
    let row: (i64, i64, Decimal, Decimal) = sqlx::query_as(
        "SELECT
            COUNT(*)::bigint AS total_sales_count,
            COUNT(*) FILTER (WHERE status = 'completed')::bigint AS completed_sales_count,
            COALESCE(SUM(total) FILTER (WHERE status = 'completed'), 0)::numeric(12,2) AS total_revenue,
            COALESCE(SUM(total) FILTER (WHERE status = 'completed' AND created_at >= date_trunc('day', now())), 0)::numeric(12,2) AS today_revenue
         FROM sales
        WHERE tenant_id = $1",
    )
    .bind(tenant_id)
    .fetch_one(db)
    .await?;

    Ok(SalesKpiDto {
        total_sales_count: row.0,
        completed_sales_count: row.1,
        total_revenue: row.2,
        today_revenue: row.3,
    })
}

pub async fn get_by_id(
    db: &PgPool,
    tenant_id: Uuid,
    sale_id: Uuid,
) -> Result<SaleDetailDto, AppError> {
    #[derive(sqlx::FromRow)]
    struct SaleHeaderRow {
        id: Uuid,
        customer_id: Option<Uuid>,
        customer_name: Option<String>,
        user_id: Option<Uuid>,
        user_name: Option<String>,
        status: String,
        total: Decimal,
        notes: Option<String>,
        created_at: chrono::DateTime<chrono::Utc>,
    }

    let header = sqlx::query_as::<_, SaleHeaderRow>(
        "SELECT s.id, s.customer_id, c.name AS customer_name,
                s.user_id, u.full_name AS user_name, s.status,
                s.total, s.notes, s.created_at
           FROM sales s
           LEFT JOIN customers c ON c.id = s.customer_id AND c.tenant_id = s.tenant_id
           LEFT JOIN users u ON u.id = s.user_id
          WHERE s.id = $1 AND s.tenant_id = $2",
    )
    .bind(sale_id)
    .bind(tenant_id)
    .fetch_optional(db)
    .await?
    .ok_or_else(not_found)?;

    let items = sqlx::query_as::<_, SaleItemDto>(
        "SELECT id, product_id, product_name, product_sku, quantity, unit_price, subtotal
           FROM sale_items
          WHERE sale_id = $1 AND tenant_id = $2
          ORDER BY product_name",
    )
    .bind(sale_id)
    .bind(tenant_id)
    .fetch_all(db)
    .await?;

    Ok(SaleDetailDto {
        id: header.id,
        customer_id: header.customer_id,
        customer_name: header.customer_name,
        user_id: header.user_id,
        user_name: header.user_name,
        status: header.status,
        total: header.total,
        notes: header.notes,
        created_at: header.created_at,
        items,
    })
}

pub async fn create(
    db: &PgPool,
    tenant_id: Uuid,
    user_id: Uuid,
    req: CreateSaleRequest,
) -> Result<SaleDetailDto, AppError> {
    req.validate()?;
    let notes = req
        .notes
        .map(|n| n.trim().to_string())
        .filter(|n| !n.is_empty());

    // Agrupa cantidades por product_id en orden determinístico (evita deadlocks de FOR UPDATE)
    let mut aggregated: BTreeMap<Uuid, i32> = BTreeMap::new();
    for item in req.items {
        let entry = aggregated.entry(item.product_id).or_insert(0);
        *entry = entry
            .checked_add(item.quantity)
            .ok_or_else(|| AppError::BadRequest("Cantidad de producto excede el límite".into()))?;
    }

    let mut tx = db.begin().await?;

    // Verifica que el cliente pertenezca al mismo tenant
    if let Some(cid) = req.customer_id {
        let exists: Option<Uuid> =
            sqlx::query_scalar("SELECT id FROM customers WHERE id = $1 AND tenant_id = $2")
                .bind(cid)
                .bind(tenant_id)
                .fetch_optional(&mut *tx)
                .await?;
        if exists.is_none() {
            return Err(AppError::NotFound("Cliente no encontrado".into()));
        }
    }

    struct ResolvedItem {
        product_id: Uuid,
        sku: String,
        name: String,
        quantity: i32,
        unit_price: Decimal,
        subtotal: Decimal,
        previous_stock: i32,
        new_stock: i32,
    }

    let mut resolved: Vec<ResolvedItem> = Vec::with_capacity(aggregated.len());
    let mut total = Decimal::ZERO;

    for (product_id, quantity) in aggregated {
        let product: Option<(String, String, Decimal, i32)> = sqlx::query_as(
            "SELECT sku, name, price, stock
               FROM products
              WHERE id = $1 AND tenant_id = $2
              FOR UPDATE",
        )
        .bind(product_id)
        .bind(tenant_id)
        .fetch_optional(&mut *tx)
        .await?;

        let (sku, name, unit_price, previous_stock) =
            product.ok_or_else(|| AppError::NotFound("Producto no encontrado".into()))?;

        if previous_stock < quantity {
            return Err(AppError::BadRequest(format!(
                "Stock insuficiente para {name} (disponible: {previous_stock}, solicitado: {quantity})"
            )));
        }

        let new_stock = previous_stock - quantity;
        let subtotal = (unit_price * Decimal::from(quantity)).round_dp(2);
        total = (total + subtotal).round_dp(2);

        resolved.push(ResolvedItem {
            product_id,
            sku,
            name,
            quantity,
            unit_price,
            subtotal,
            previous_stock,
            new_stock,
        });
    }

    let sale_id: Uuid = sqlx::query_scalar(
        "INSERT INTO sales (tenant_id, customer_id, user_id, status, total, notes)
         VALUES ($1, $2, $3, 'completed', $4, $5)
         RETURNING id",
    )
    .bind(tenant_id)
    .bind(req.customer_id)
    .bind(user_id)
    .bind(total)
    .bind(&notes)
    .fetch_one(&mut *tx)
    .await?;

    for item in &resolved {
        sqlx::query(
            "INSERT INTO sale_items
                (tenant_id, sale_id, product_id, product_name, product_sku, quantity, unit_price, subtotal)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8)",
        )
        .bind(tenant_id)
        .bind(sale_id)
        .bind(item.product_id)
        .bind(&item.name)
        .bind(&item.sku)
        .bind(item.quantity)
        .bind(item.unit_price)
        .bind(item.subtotal)
        .execute(&mut *tx)
        .await?;

        sqlx::query(
            "UPDATE products SET stock = $3, updated_at = now() WHERE id = $1 AND tenant_id = $2",
        )
        .bind(item.product_id)
        .bind(tenant_id)
        .bind(item.new_stock)
        .execute(&mut *tx)
        .await?;

        sqlx::query(
            "INSERT INTO inventory_movements
                (tenant_id, product_id, user_id, movement_type, quantity, previous_stock, new_stock, reason)
             VALUES ($1, $2, $3, 'sale', $4, $5, $6, $7)",
        )
        .bind(tenant_id)
        .bind(item.product_id)
        .bind(user_id)
        .bind(item.quantity)
        .bind(item.previous_stock)
        .bind(item.new_stock)
        .bind(format!("Venta {sale_id}"))
        .execute(&mut *tx)
        .await?;
    }

    tx.commit().await?;
    get_by_id(db, tenant_id, sale_id).await
}

pub async fn cancel(
    db: &PgPool,
    tenant_id: Uuid,
    user_id: Uuid,
    sale_id: Uuid,
) -> Result<SaleDetailDto, AppError> {
    let mut tx = db.begin().await?;

    let current_status: Option<String> = sqlx::query_scalar(
        "SELECT status FROM sales WHERE id = $1 AND tenant_id = $2 FOR UPDATE",
    )
    .bind(sale_id)
    .bind(tenant_id)
    .fetch_optional(&mut *tx)
    .await?;

    let status = current_status.ok_or_else(not_found)?;
    if status == "cancelled" {
        return Err(AppError::BadRequest("La venta ya se encuentra anulada".into()));
    }

    sqlx::query("UPDATE sales SET status = 'cancelled' WHERE id = $1 AND tenant_id = $2")
        .bind(sale_id)
        .bind(tenant_id)
        .execute(&mut *tx)
        .await?;

    let sale_items: Vec<(Option<Uuid>, i32)> = sqlx::query_as(
        "SELECT product_id, quantity FROM sale_items WHERE sale_id = $1 AND tenant_id = $2 ORDER BY product_id",
    )
    .bind(sale_id)
    .bind(tenant_id)
    .fetch_all(&mut *tx)
    .await?;

    for (maybe_product_id, qty) in sale_items {
        if let Some(product_id) = maybe_product_id {
            let current_stock: Option<i32> = sqlx::query_scalar(
                "SELECT stock FROM products WHERE id = $1 AND tenant_id = $2 FOR UPDATE",
            )
            .bind(product_id)
            .bind(tenant_id)
            .fetch_optional(&mut *tx)
            .await?;

            if let Some(prev_stock) = current_stock {
                let restored_stock = prev_stock + qty;
                sqlx::query(
                    "UPDATE products SET stock = $3, updated_at = now() WHERE id = $1 AND tenant_id = $2",
                )
                .bind(product_id)
                .bind(tenant_id)
                .bind(restored_stock)
                .execute(&mut *tx)
                .await?;

                sqlx::query(
                    "INSERT INTO inventory_movements
                        (tenant_id, product_id, user_id, movement_type, quantity, previous_stock, new_stock, reason)
                     VALUES ($1, $2, $3, 'in', $4, $5, $6, $7)",
                )
                .bind(tenant_id)
                .bind(product_id)
                .bind(user_id)
                .bind(qty)
                .bind(prev_stock)
                .bind(restored_stock)
                .bind(format!("Anulación de venta {sale_id}"))
                .execute(&mut *tx)
                .await?;
            }
        }
    }

    tx.commit().await?;
    get_by_id(db, tenant_id, sale_id).await
}
