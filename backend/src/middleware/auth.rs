use crate::{config::Config, errors::AppError, state::AppState};
use axum::{
    extract::FromRequestParts,
    http::{header::AUTHORIZATION, request::Parts},
};
use jsonwebtoken::{decode, encode, Algorithm, DecodingKey, EncodingKey, Header, Validation};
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
    let claims = Claims {
        sub: user_id,
        tenant_id,
        iat: now,
        exp: now + ttl,
    };
    let token = encode(
        &Header::default(),
        &claims,
        &EncodingKey::from_secret(cfg.jwt_secret.as_bytes()),
    )
    .map_err(|e| AppError::Internal(e.to_string()))?;
    Ok((token, ttl))
}

fn decode_token(cfg: &Config, token: &str) -> Result<Claims, AppError> {
    let mut validation = Validation::new(Algorithm::HS256);
    validation.leeway = 0;
    validation.set_required_spec_claims(&["exp", "sub"]);
    decode::<Claims>(
        token,
        &DecodingKey::from_secret(cfg.jwt_secret.as_bytes()),
        &validation,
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

        Ok(TenantCtx {
            user_id: claims.sub,
            tenant_id: claims.tenant_id,
            role,
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use jsonwebtoken::{encode, Algorithm, EncodingKey, Header};

    fn test_config() -> Config {
        Config {
            database_url: "postgres://x".into(),
            jwt_secret: "secreto-de-prueba-con-32-o-mas-chars!!".into(),
            jwt_ttl_hours: 8,
            port: 8080,
            cors_origins: vec![],
        }
    }

    fn make_claims(exp_offset_secs: i64) -> Claims {
        let now = chrono::Utc::now().timestamp();
        Claims {
            sub: Uuid::new_v4(),
            tenant_id: Uuid::new_v4(),
            iat: now,
            exp: now + exp_offset_secs,
        }
    }

    // a) Token expirado
    #[test]
    fn rejects_expired_token() {
        let cfg = test_config();
        let claims = make_claims(-10); // expiró hace 10 s
        let token = encode(
            &Header::default(),
            &claims,
            &EncodingKey::from_secret(cfg.jwt_secret.as_bytes()),
        )
        .unwrap();
        assert!(decode_token(&cfg, &token).is_err());
    }

    // b) Token firmado con otro secreto
    #[test]
    fn rejects_wrong_secret() {
        let cfg = test_config();
        let claims = make_claims(3600);
        let token = encode(
            &Header::default(),
            &claims,
            &EncodingKey::from_secret(b"otro-secreto-completamente-diferente!!"),
        )
        .unwrap();
        assert!(decode_token(&cfg, &token).is_err());
    }

    // c) Payload alterado (cambio un carácter en la parte central)
    #[test]
    fn rejects_tampered_payload() {
        let cfg = test_config();
        let claims = make_claims(3600);
        let token = encode(
            &Header::default(),
            &claims,
            &EncodingKey::from_secret(cfg.jwt_secret.as_bytes()),
        )
        .unwrap();
        let mut parts: Vec<&str> = token.split('.').collect();
        let mut payload = parts[1].to_string();
        // Cambia el primer carácter (si es 'e', lo reemplaza por 'f'; si no, por 'e')
        let first = payload.chars().next().unwrap();
        let replacement = if first == 'e' { 'f' } else { 'e' };
        payload.replace_range(..1, &replacement.to_string());
        parts[1] = Box::leak(payload.into_boxed_str());
        let tampered = parts.join(".");
        assert!(decode_token(&cfg, &tampered).is_err());
    }

    // d) Token con algoritmo distinto (HS512)
    #[test]
    fn rejects_hs512_algorithm() {
        let cfg = test_config();
        let claims = make_claims(3600);
        let token = encode(
            &Header::new(Algorithm::HS512),
            &claims,
            &EncodingKey::from_secret(cfg.jwt_secret.as_bytes()),
        )
        .unwrap();
        assert!(decode_token(&cfg, &token).is_err());
    }

    // e) Token sin "exp" — se construye a mano con serde_json para omitir el campo
    #[test]
    fn rejects_token_without_exp() {
        let cfg = test_config();
        // Claims sin exp
        #[derive(serde::Serialize)]
        struct NoExp {
            sub: Uuid,
            tenant_id: Uuid,
            iat: i64,
        }
        let claims = NoExp {
            sub: Uuid::new_v4(),
            tenant_id: Uuid::new_v4(),
            iat: chrono::Utc::now().timestamp(),
        };
        let token = encode(
            &Header::default(),
            &claims,
            &EncodingKey::from_secret(cfg.jwt_secret.as_bytes()),
        )
        .unwrap();
        assert!(decode_token(&cfg, &token).is_err());
    }

    // f) Cadena basura
    #[test]
    fn rejects_garbage_string() {
        let cfg = test_config();
        assert!(decode_token(&cfg, "esto.no.es.un.jwt").is_err());
        assert!(decode_token(&cfg, "").is_err());
        assert!(decode_token(&cfg, "basura").is_err());
    }

    // Acepta token válido recién emitido
    #[test]
    fn accepts_valid_token() {
        let cfg = test_config();
        let user_id = Uuid::new_v4();
        let tenant_id = Uuid::new_v4();
        let (token, _) = issue_token(&cfg, user_id, tenant_id).unwrap();
        let claims = decode_token(&cfg, &token).unwrap();
        assert_eq!(claims.sub, user_id);
        assert_eq!(claims.tenant_id, tenant_id);
    }
}
