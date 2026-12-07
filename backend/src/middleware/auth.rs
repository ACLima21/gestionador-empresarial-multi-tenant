use crate::{config::Config, errors::AppError, state::AppState};
use axum::{
    extract::FromRequestParts,
    http::{header::AUTHORIZATION, request::Parts},
};
use jsonwebtoken::{decode, encode, DecodingKey, EncodingKey, Header, Validation};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Role {
    Admin,
    Manager,
    Operator,
}

impl Role {
    pub fn parse(s: &str) -> Option<Role> {
        match s {
            "admin" => Some(Role::Admin),
            "manager" => Some(Role::Manager),
            "operator" => Some(Role::Operator),
            _ => None,
        }
    }
}

#[derive(Debug, Serialize, Deserialize)]
pub struct Claims {
    pub sub: Uuid,
    pub tenant_id: Uuid,
    pub iat: i64,
    pub exp: i64,
}

pub fn issue_token(
    cfg: &Config,
    user_id: Uuid,
    tenant_id: Uuid,
) -> Result<(String, i64), AppError> {
    let now = chrono::Utc::now().timestamp();
    let ttl = cfg.jwt_ttl_hours * 3600;
    let claims = Claims { sub: user_id, tenant_id, iat: now, exp: now + ttl };
    let token = encode(
        &Header::default(),
        &claims,
        &EncodingKey::from_secret(cfg.jwt_secret.as_bytes()),
    )
    .map_err(|e| AppError::Internal(e.to_string()))?;
    Ok((token, ttl))
}

fn decode_token(cfg: &Config, token: &str) -> Result<Claims, AppError> {
    decode::<Claims>(
        token,
        &DecodingKey::from_secret(cfg.jwt_secret.as_bytes()),
        &Validation::default(),
    )
    .map(|d| d.claims)
    .map_err(|_| AppError::Unauthorized("Sesión inválida o expirada".into()))
}

/// Contexto autenticado y autorizado de la solicitud.
/// Es la ÚNICA fuente del tenant_id para consultar datos.
#[derive(Debug, Clone)]
pub struct TenantCtx {
    pub user_id: Uuid,
    pub tenant_id: Uuid,
    pub role: Role,
}

impl TenantCtx {
    pub fn require(&self, allowed: &[Role]) -> Result<(), AppError> {
        if allowed.contains(&self.role) {
            Ok(())
        } else {
            Err(AppError::Forbidden(
                "No tienes permisos para realizar esta acción".into(),
            ))
        }
    }
}

impl FromRequestParts<AppState> for TenantCtx {
    type Rejection = AppError;

    async fn from_request_parts(
        parts: &mut Parts,
        state: &AppState,
    ) -> Result<Self, Self::Rejection> {
        // 1. Autenticación: JWT válido.
        let token = parts
            .headers
            .get(AUTHORIZATION)
            .and_then(|v| v.to_str().ok())
            .and_then(|v| v.strip_prefix("Bearer "))
            .ok_or_else(|| AppError::Unauthorized("Falta el token de autenticación".into()))?;
        let claims = decode_token(&state.config, token)?;

        // 2. X-Tenant-ID solo es contexto: si llega, debe coincidir con el tenant del token.
        if let Some(h) = parts.headers.get("x-tenant-id") {
            let header_tenant = h.to_str().ok().and_then(|s| Uuid::parse_str(s).ok());
            if header_tenant != Some(claims.tenant_id) {
                return Err(AppError::Forbidden(
                    "El tenant solicitado no coincide con tu sesión".into(),
                ));
            }
        }

        // 3. Autorización: membresía vigente, usuario activo y tenant activo (rol leído de la BD).
        let row: Option<(String, String)> = sqlx::query_as(
            "SELECT m.role, t.status
               FROM memberships m
               JOIN users u   ON u.id = m.user_id
               JOIN tenants t ON t.id = m.tenant_id
              WHERE m.user_id = $1 AND m.tenant_id = $2 AND u.is_active",
        )
        .bind(claims.sub)
        .bind(claims.tenant_id)
        .fetch_optional(&state.db)
        .await?;

        let (role, status) =
            row.ok_or_else(|| AppError::Forbidden("No tienes acceso a este tenant".into()))?;
        if status != "active" {
            return Err(AppError::Forbidden("La empresa está suspendida".into()));
        }
        let role =
            Role::parse(&role).ok_or_else(|| AppError::Internal("rol desconocido en BD".into()))?;

        Ok(TenantCtx { user_id: claims.sub, tenant_id: claims.tenant_id, role })
    }
}
