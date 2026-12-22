use axum::{
    http::StatusCode,
    response::{IntoResponse, Response},
    Json,
};
use serde::Serialize;
use serde_json::{json, Value};

#[derive(Debug, Serialize)]
pub struct FieldError {
    pub field: String,
    pub message: String,
}

/// Resumen de empresa devuelto en el error 400 de login multi-empresa.
#[derive(Debug, Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct TenantSummary {
    pub id: uuid::Uuid,
    pub name: String,
    pub subdomain: String,
    pub role: String,
}

#[derive(Debug)]
pub enum AppError {
    Validation(Vec<FieldError>),
    BadRequest(String),
    /// Login con varias empresas y sin tenantId: 400 con lista de opciones en data.
    TenantSelectionRequired(Vec<TenantSummary>),
    Unauthorized(String),
    Forbidden(String),
    NotFound(String),
    MethodNotAllowed,
    Conflict(String),
    Internal(String),
}

impl IntoResponse for AppError {
    fn into_response(self) -> Response {
        let (status, message, data): (StatusCode, String, Value) = match self {
            AppError::Validation(errs) => (
                StatusCode::BAD_REQUEST,
                "Hay campos que requieren corrección".into(),
                json!(errs),
            ),
            AppError::TenantSelectionRequired(list) => (
                StatusCode::BAD_REQUEST,
                "Perteneces a varias empresas: indica tenantId".into(),
                json!(list),
            ),
            AppError::BadRequest(m) => (StatusCode::BAD_REQUEST, m, Value::Null),
            AppError::Unauthorized(m) => (StatusCode::UNAUTHORIZED, m, Value::Null),
            AppError::Forbidden(m) => (StatusCode::FORBIDDEN, m, Value::Null),
            AppError::NotFound(m) => (StatusCode::NOT_FOUND, m, Value::Null),
            AppError::MethodNotAllowed => (
                StatusCode::METHOD_NOT_ALLOWED,
                "Método no permitido".into(),
                Value::Null,
            ),
            AppError::Conflict(m) => (StatusCode::CONFLICT, m, Value::Null),
            AppError::Internal(m) => {
                tracing::error!("error interno: {m}");
                (
                    StatusCode::INTERNAL_SERVER_ERROR,
                    "Error interno del servidor".into(),
                    Value::Null,
                )
            }
        };
        let body = json!({
            "status": "error",
            "data": data,
            "message": message,
            "code": status.as_u16()
        });
        (status, Json(body)).into_response()
    }
}

impl From<sqlx::Error> for AppError {
    fn from(e: sqlx::Error) -> Self {
        if let sqlx::Error::Database(db) = &e {
            if db.is_unique_violation() {
                let msg = match db.constraint() {
                    Some("tenants_subdomain_key") => "El subdominio ya está en uso",
                    Some("users_email_key") => "El correo ya está registrado",
                    Some("products_tenant_sku_key") => "Ya existe un producto con ese SKU",
                    _ => "El registro ya existe",
                };
                return AppError::Conflict(msg.into());
            }
        }
        AppError::Internal(e.to_string())
    }
}

/// Acumula errores de validación por campo.
#[derive(Default)]
pub struct Validator(Vec<FieldError>);

impl Validator {
    pub fn new() -> Self {
        Self::default()
    }

    pub fn check(&mut self, ok: bool, field: &str, message: &str) -> &mut Self {
        if !ok {
            self.0.push(FieldError {
                field: field.into(),
                message: message.into(),
            });
        }
        self
    }

    pub fn finish(&mut self) -> Result<(), AppError> {
        if self.0.is_empty() {
            Ok(())
        } else {
            Err(AppError::Validation(std::mem::take(&mut self.0)))
        }
    }
}

pub fn is_valid_email(email: &str) -> bool {
    let mut parts = email.split('@');
    match (parts.next(), parts.next(), parts.next()) {
        (Some(l), Some(d), None) => {
            !l.is_empty()
                && d.contains('.')
                && !d.starts_with('.')
                && !d.ends_with('.')
                && !email.contains(char::is_whitespace)
                && email.len() <= 254
        }
        _ => false,
    }
}
