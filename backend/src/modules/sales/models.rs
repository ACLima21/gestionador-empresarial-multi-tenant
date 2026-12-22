use crate::errors::{AppError, Validator};
use chrono::{DateTime, Utc};
use rust_decimal::Decimal;
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use uuid::Uuid;

#[derive(Debug, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct SaleSummaryDto {
    pub id: Uuid,
    pub customer_id: Option<Uuid>,
    pub customer_name: Option<String>,
    pub user_id: Option<Uuid>,
    pub user_name: Option<String>,
    pub status: String,
    pub total: Decimal,
    pub notes: Option<String>,
    pub items_count: i64,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct SaleItemDto {
    pub id: Uuid,
    pub product_id: Option<Uuid>,
    pub product_name: String,
    pub product_sku: String,
    pub quantity: i32,
    pub unit_price: Decimal,
    pub subtotal: Decimal,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SaleDetailDto {
    pub id: Uuid,
    pub customer_id: Option<Uuid>,
    pub customer_name: Option<String>,
    pub user_id: Option<Uuid>,
    pub user_name: Option<String>,
    pub status: String,
    pub total: Decimal,
    pub notes: Option<String>,
    pub created_at: DateTime<Utc>,
    pub items: Vec<SaleItemDto>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SalesKpiDto {
    pub total_sales_count: i64,
    pub completed_sales_count: i64,
    pub total_revenue: Decimal,
    pub today_revenue: Decimal,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SaleListQuery {
    pub page: Option<i64>,
    pub per_page: Option<i64>,
    pub status: Option<String>,
    pub customer_id: Option<Uuid>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateSaleItemInput {
    pub product_id: Uuid,
    pub quantity: i32,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateSaleRequest {
    pub customer_id: Option<Uuid>,
    pub notes: Option<String>,
    pub items: Vec<CreateSaleItemInput>,
}

impl CreateSaleRequest {
    pub fn validate(&self) -> Result<(), AppError> {
        let mut v = Validator::new();
        v.check(
            !self.items.is_empty(),
            "items",
            "Debes agregar al menos un producto a la venta",
        );
        v.check(
            self.items.len() <= 100,
            "items",
            "Una venta no puede superar los 100 ítems",
        );
        for (idx, item) in self.items.iter().enumerate() {
            v.check(
                item.quantity > 0,
                &format!("items[{idx}].quantity"),
                "La cantidad debe ser mayor a 0",
            );
        }
        if let Some(notes) = &self.notes {
            v.check(
                notes.trim().len() <= 500,
                "notes",
                "Las notas no pueden superar 500 caracteres",
            );
        }
        v.finish()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn validates_sale_items() {
        let empty = CreateSaleRequest {
            customer_id: None,
            notes: None,
            items: vec![],
        };
        assert!(empty.validate().is_err());

        let zero_qty = CreateSaleRequest {
            customer_id: None,
            notes: None,
            items: vec![CreateSaleItemInput {
                product_id: Uuid::new_v4(),
                quantity: 0,
            }],
        };
        assert!(zero_qty.validate().is_err());

        let valid = CreateSaleRequest {
            customer_id: None,
            notes: Some("Factura #001".into()),
            items: vec![CreateSaleItemInput {
                product_id: Uuid::new_v4(),
                quantity: 2,
            }],
        };
        assert!(valid.validate().is_ok());
    }
}
