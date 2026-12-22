use crate::{errors::*, modules::auth::models::validate_password};
use serde::Deserialize;

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ListQuery {
    pub page: Option<i64>,
    pub per_page: Option<i64>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateUserRequest {
    pub email: String,
    pub full_name: String,
    pub password: String,
    pub role: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ChangeRoleRequest {
    pub role: String,
}

pub fn valid_role(r: &str) -> bool {
    matches!(r, "admin" | "manager" | "operator")
}

impl CreateUserRequest {
    pub fn validate(&self) -> Result<(), AppError> {
        let mut v = Validator::new();
        v.check(
            is_valid_email(&self.email.trim().to_lowercase()),
            "email",
            "El formato del correo no es válido",
        )
        .check(
            !self.full_name.trim().is_empty() && self.full_name.len() <= 120,
            "fullName",
            "El nombre es obligatorio (máx. 120 caracteres)",
        )
        .check(
            valid_role(&self.role),
            "role",
            "Rol inválido: admin, manager u operator",
        );
        validate_password(&mut v, &self.password);
        v.finish()
    }
}
