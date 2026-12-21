use crate::{errors::*, modules::tenants::models::TenantDto};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use uuid::Uuid;

/// Alta de empresa nueva: crea el tenant + su primer usuario administrador.
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RegisterRequest {
    pub company_name: String,
    pub subdomain: String,
    pub full_name: String,
    pub email: String,
    pub password: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LoginRequest {
    pub email: String,
    pub password: String,
    /// Solo necesario si el usuario pertenece a más de una empresa.
    pub tenant_id: Option<Uuid>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SwitchTenantRequest {
    pub tenant_id: Uuid,
}

#[derive(Debug, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct UserDto {
    pub id: Uuid,
    pub email: String,
    pub full_name: String,
    pub role: String,
    pub tenant_id: Uuid,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AuthResponse {
    pub token: String,
    pub token_type: &'static str,
    pub expires_in: i64,
    pub user: UserDto,
    pub tenant: TenantDto,
}

/// Entrada en la lista de empresas del usuario autenticado (GET /auth/tenants).
#[derive(Debug, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct TenantMembership {
    pub id: Uuid,
    pub name: String,
    pub subdomain: String,
    pub role: String,
    pub current: bool,
}

pub fn validate_password(v: &mut Validator, password: &str) {
    v.check(
        password.len() >= 8 && password.len() <= 128,
        "password",
        "La contraseña debe tener entre 8 y 128 caracteres",
    );
}

const RESERVED: [&str; 6] = ["www", "api", "admin", "app", "static", "mail"];

impl RegisterRequest {
    pub fn normalize(&mut self) {
        self.company_name = self.company_name.trim().to_string();
        self.subdomain = self.subdomain.trim().to_lowercase();
        self.full_name = self.full_name.trim().to_string();
        self.email = self.email.trim().to_lowercase();
    }

    pub fn validate(&self) -> Result<(), AppError> {
        let sd = &self.subdomain;
        let sd_ok = (3..=30).contains(&sd.len())
            && sd
                .chars()
                .all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '-')
            && !sd.starts_with('-')
            && !sd.ends_with('-')
            && !RESERVED.contains(&sd.as_str());
        let mut v = Validator::new();
        v.check(
            !self.company_name.is_empty() && self.company_name.len() <= 120,
            "companyName",
            "El nombre de la empresa es obligatorio (máx. 120 caracteres)",
        )
        .check(
            sd_ok,
            "subdomain",
            "3 a 30 caracteres: minúsculas, números y guiones (no reservado)",
        )
        .check(
            !self.full_name.is_empty() && self.full_name.len() <= 120,
            "fullName",
            "El nombre es obligatorio (máx. 120 caracteres)",
        )
        .check(
            is_valid_email(&self.email),
            "email",
            "El formato del correo no es válido",
        );
        validate_password(&mut v, &self.password);
        v.finish()
    }
}

impl LoginRequest {
    pub fn validate(&self) -> Result<(), AppError> {
        let mut v = Validator::new();
        v.check(
            !self.email.trim().is_empty(),
            "email",
            "El correo es obligatorio",
        )
        .check(
            !self.password.is_empty(),
            "password",
            "La contraseña es obligatoria",
        );
        v.finish()
    }
}
