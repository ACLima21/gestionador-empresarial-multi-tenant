use crate::errors::*;
use rust_decimal::Decimal;
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use uuid::Uuid;

#[derive(Debug, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct Product {
    pub id: Uuid,
    pub sku: String,
    pub name: String,
    pub category: String,
    pub price: Decimal,
    pub stock: i32,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ListQuery {
    pub page: Option<i64>,
    pub per_page: Option<i64>,
    pub q: Option<String>,
    pub category: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProductInput {
    pub sku: Option<String>,
    pub name: Option<String>,
    pub category: Option<String>,
    pub price: Option<Decimal>,
    pub stock: Option<i32>,
}

impl ProductInput {
    pub fn validate(&self, creating: bool) -> Result<(), AppError> {
        let mut v = Validator::new();
        match &self.sku {
            Some(s) => v.check(
                !s.trim().is_empty() && s.len() <= 50,
                "sku",
                "El SKU es obligatorio (máx. 50 caracteres)",
            ),
            None => v.check(!creating, "sku", "El SKU es obligatorio"),
        };
        match &self.name {
            Some(n) => v.check(
                !n.trim().is_empty() && n.len() <= 120,
                "name",
                "El nombre es obligatorio (máx. 120 caracteres)",
            ),
            None => v.check(!creating, "name", "El nombre es obligatorio"),
        };
        match &self.price {
            Some(p) => v.check(
                !p.is_sign_negative() && *p < Decimal::from(10_000_000_000i64),
                "price",
                "El precio debe ser un número mayor o igual a 0",
            ),
            None => v.check(!creating, "price", "El precio es obligatorio"),
        };
        if let Some(s) = self.stock {
            v.check(s >= 0, "stock", "El stock no puede ser negativo");
        }
        if let Some(c) = &self.category {
            v.check(
                !c.trim().is_empty() && c.len() <= 60,
                "category",
                "Categoría inválida (máx. 60 caracteres)",
            );
        }
        v.finish()
    }
}
