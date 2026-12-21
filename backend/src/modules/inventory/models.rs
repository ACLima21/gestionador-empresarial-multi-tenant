use crate::errors::{AppError, Validator};
use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use uuid::Uuid;

#[derive(Debug, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct InventoryMovementDto {
    pub id: Uuid,
    pub product_id: Uuid,
    pub product_sku: String,
    pub product_name: String,
    pub user_id: Option<Uuid>,
    pub user_name: Option<String>,
    pub movement_type: String,
    pub quantity: i32,
    pub previous_stock: i32,
    pub new_stock: i32,
    pub reason: Option<String>,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MovementListQuery {
    pub page: Option<i64>,
    pub per_page: Option<i64>,
    pub product_id: Option<Uuid>,
    pub movement_type: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateMovementRequest {
    pub product_id: Uuid,
    pub movement_type: String,
    pub quantity: i32,
    pub reason: Option<String>,
}

impl CreateMovementRequest {
    pub fn validate(&self) -> Result<(), AppError> {
        let mut v = Validator::new();
        let valid_type = matches!(self.movement_type.as_str(), "in" | "out" | "adjustment");
        v.check(
            valid_type,
            "movementType",
            "Tipo inválido: usa 'in', 'out' o 'adjustment'",
        );

        if self.movement_type == "adjustment" {
            v.check(
                self.quantity >= 0,
                "quantity",
                "El stock objetivo debe ser mayor o igual a 0",
            );
        } else {
            v.check(
                self.quantity > 0,
                "quantity",
                "La cantidad debe ser mayor a 0",
            );
        }

        if let Some(reason) = &self.reason {
            v.check(
                reason.trim().len() <= 250,
                "reason",
                "El motivo no puede exceder 250 caracteres",
            );
        }

        v.finish()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn validates_movement_types_and_quantities() {
        let ok_in = CreateMovementRequest {
            product_id: Uuid::new_v4(),
            movement_type: "in".into(),
            quantity: 10,
            reason: Some("Reposición".into()),
        };
        assert!(ok_in.validate().is_ok());

        let ok_adj_zero = CreateMovementRequest {
            product_id: Uuid::new_v4(),
            movement_type: "adjustment".into(),
            quantity: 0,
            reason: None,
        };
        assert!(ok_adj_zero.validate().is_ok());

        let bad_out = CreateMovementRequest {
            product_id: Uuid::new_v4(),
            movement_type: "out".into(),
            quantity: 0,
            reason: None,
        };
        assert!(bad_out.validate().is_err());

        let bad_type = CreateMovementRequest {
            product_id: Uuid::new_v4(),
            movement_type: "sale".into(),
            quantity: 5,
            reason: None,
        };
        assert!(bad_type.validate().is_err());
    }
}
