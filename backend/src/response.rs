use crate::errors::AppError;
use axum::{
    extract::{rejection::JsonRejection, FromRequest, Request},
    http::StatusCode,
    Json,
};
use serde::{de::DeserializeOwned, Serialize};

/// Contrato de éxito: { "status": "success", "data": ..., "message": ... }
#[derive(Serialize)]
pub struct ApiResponse<T: Serialize> {
    pub status: &'static str,
    pub data: T,
    pub message: String,
}

pub type ApiResult<T> = Result<(StatusCode, Json<ApiResponse<T>>), AppError>;

fn build<T: Serialize>(
    code: StatusCode,
    data: T,
    message: &str,
) -> (StatusCode, Json<ApiResponse<T>>) {
    (code, Json(ApiResponse { status: "success", data, message: message.into() }))
}

pub fn ok<T: Serialize>(data: T, message: &str) -> ApiResult<T> {
    Ok(build(StatusCode::OK, data, message))
}

pub fn created<T: Serialize>(data: T, message: &str) -> ApiResult<T> {
    Ok(build(StatusCode::CREATED, data, message))
}

/// Json extractor que responde errores de cuerpo con el contrato de error de la API.
pub struct ApiJson<T>(pub T);

impl<T, S> FromRequest<S> for ApiJson<T>
where
    T: DeserializeOwned,
    S: Send + Sync,
{
    type Rejection = AppError;

    async fn from_request(req: Request, state: &S) -> Result<Self, Self::Rejection> {
        match Json::<T>::from_request(req, state).await {
            Ok(Json(v)) => Ok(ApiJson(v)),
            Err(e @ JsonRejection::MissingJsonContentType(_)) => {
                Err(AppError::BadRequest(e.body_text()))
            }
            Err(e) => Err(AppError::BadRequest(format!(
                "Cuerpo JSON inválido: {}",
                e.body_text()
            ))),
        }
    }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Page<T: Serialize> {
    pub items: Vec<T>,
    pub page: i64,
    pub per_page: i64,
    pub total: i64,
}

/// Devuelve (page, per_page, offset) con límites seguros.
pub fn paginate(page: Option<i64>, per_page: Option<i64>) -> (i64, i64, i64) {
    let page = page.unwrap_or(1).max(1);
    let per_page = per_page.unwrap_or(20).clamp(1, 100);
    (page, per_page, (page - 1) * per_page)
}
