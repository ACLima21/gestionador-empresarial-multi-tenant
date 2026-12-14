use crate::errors::AppError;
use axum::extract::Path;
use axum::extract::Query;
use axum::{
    extract::{
        rejection::{JsonRejection, PathRejection, QueryRejection},
        FromRequest, FromRequestParts, Request,
    },
    http::request::Parts,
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

pub type ApiResult<T> = Result<(axum::http::StatusCode, Json<ApiResponse<T>>), AppError>;

fn build<T: Serialize>(
    code: axum::http::StatusCode,
    data: T,
    message: &str,
) -> (axum::http::StatusCode, Json<ApiResponse<T>>) {
    (
        code,
        Json(ApiResponse {
            status: "success",
            data,
            message: message.into(),
        }),
    )
}

pub fn ok<T: Serialize>(data: T, message: &str) -> ApiResult<T> {
    Ok(build(axum::http::StatusCode::OK, data, message))
}

pub fn created<T: Serialize>(data: T, message: &str) -> ApiResult<T> {
    Ok(build(axum::http::StatusCode::CREATED, data, message))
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

/// Path extractor que convierte rechazos en AppError::BadRequest con mensaje en español.
/// Reemplaza `axum::extract::Path` en todos los handlers.
pub struct ApiPath<T>(pub T);

impl<T, S> FromRequestParts<S> for ApiPath<T>
where
    T: DeserializeOwned + Send,
    S: Send + Sync,
{
    type Rejection = AppError;

    async fn from_request_parts(parts: &mut Parts, state: &S) -> Result<Self, Self::Rejection> {
        match Path::<T>::from_request_parts(parts, state).await {
            Ok(Path(v)) => Ok(ApiPath(v)),
            Err(PathRejection::FailedToDeserializePathParams(_)) => {
                Err(AppError::BadRequest("Identificador inválido".into()))
            }
            Err(e) => Err(AppError::BadRequest(e.body_text())),
        }
    }
}

/// Query extractor que convierte rechazos en AppError::BadRequest con mensaje en español.
/// Reemplaza `axum::extract::Query` en todos los handlers.
pub struct ApiQuery<T>(pub T);

impl<T, S> FromRequestParts<S> for ApiQuery<T>
where
    T: DeserializeOwned + Send,
    S: Send + Sync,
{
    type Rejection = AppError;

    async fn from_request_parts(parts: &mut Parts, state: &S) -> Result<Self, Self::Rejection> {
        match Query::<T>::from_request_parts(parts, state).await {
            Ok(Query(v)) => Ok(ApiQuery(v)),
            Err(QueryRejection::FailedToDeserializeQueryString(_)) => Err(AppError::BadRequest(
                "Parámetros de consulta inválidos".into(),
            )),
            Err(e) => Err(AppError::BadRequest(e.body_text())),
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
/// `page` se acota a [1, 1_000_000] para que `(page - 1) * per_page` no desborde.
pub fn paginate(page: Option<i64>, per_page: Option<i64>) -> (i64, i64, i64) {
    let page = page.unwrap_or(1).clamp(1, 1_000_000);
    let per_page = per_page.unwrap_or(20).clamp(1, 100);
    (page, per_page, (page - 1) * per_page)
}

/// Envuelve un campo opcional que puede ser omitido (no tocar) o puesto explícitamente en null
/// (borrar) desde el cuerpo JSON.
///
/// Deserialización:
/// - campo ausente en JSON  →  `Nullable::Absent`   (COALESCE mantiene el valor actual)
/// - `"campo": null`        →  `Nullable::Null`     (actualizar a NULL en BD)
/// - `"campo": "valor"`     →  `Nullable::Value(v)` (actualizar al nuevo valor)
///
/// Uso: `#[serde(default)] pub campo: Nullable<String>`
#[derive(Debug, Default)]
pub enum Nullable<T> {
    #[default]
    Absent,
    Null,
    Value(T),
}

impl<'de, T: serde::Deserialize<'de>> serde::Deserialize<'de> for Nullable<T> {
    fn deserialize<D: serde::Deserializer<'de>>(d: D) -> Result<Self, D::Error> {
        Option::<Option<T>>::deserialize(d).map(|v| match v {
            None => Nullable::Null,
            Some(None) => Nullable::Null,
            Some(Some(inner)) => Nullable::Value(inner),
        })
    }
}

impl<T> Nullable<T> {
    /// Convierte a `Option<Option<T>>` listo para pasar a SQLx:
    /// - `Absent`     →  `None`         (COALESCE ignorará este parámetro)
    /// - `Null`       →  `Some(None)`   (escribe NULL en la columna)
    /// - `Value(v)`   →  `Some(Some(v))`
    pub fn into_option(self) -> Option<Option<T>> {
        match self {
            Nullable::Absent => None,
            Nullable::Null => Some(None),
            Nullable::Value(v) => Some(Some(v)),
        }
    }

    pub fn is_absent(&self) -> bool {
        matches!(self, Nullable::Absent)
    }
}
