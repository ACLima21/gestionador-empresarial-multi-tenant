use crate::errors::*;
use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use uuid::Uuid;

#[derive(Debug, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct Customer {
    pub id: Uuid,
    pub name: String,
    pub email: Option<String>,
    pub phone: Option<String>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ListQuery {
    pub page: Option<i64>,
    pub per_page: Option<i64>,
    pub q: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct CustomerInput {
    pub name: Option<String>,
    pub email: Option<String>,
    pub phone: Option<String>,
}

impl CustomerInput {
    pub fn validate(&self, creating: bool) -> Result<(), AppError> {
        let mut v = Validator::new();
        match &self.name {
            Some(n) => v.check(
                !n.trim().is_empty() && n.len() <= 120,
                "name",
                "El nombre es obligatorio (máx. 120 caracteres)",
            ),
            None => v.check(!creating, "name", "El nombre es obligatorio"),
        };
        if let Some(e) = &self.email {
            v.check(is_valid_email(e.trim()), "email", "El formato del correo no es válido");
        }
        if let Some(p) = &self.phone {
            v.check(p.len() <= 30, "phone", "Teléfono demasiado largo");
        }
        v.finish()
    }
}
