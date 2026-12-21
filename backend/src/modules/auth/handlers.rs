use super::{models::*, service};
use crate::{
    middleware::auth::TenantCtx,
    response::{created, ok, ApiJson, ApiResult},
    state::AppState,
};
use axum::extract::State;
use serde_json::Value;

pub async fn register(
    State(s): State<AppState>,
    ApiJson(req): ApiJson<RegisterRequest>,
) -> ApiResult<AuthResponse> {
    created(
        service::register(&s.db, &s.config, req).await?,
        "Empresa registrada con éxito",
    )
}

pub async fn login(
    State(s): State<AppState>,
    ApiJson(req): ApiJson<LoginRequest>,
) -> ApiResult<AuthResponse> {
    ok(
        service::login(&s.db, &s.config, req).await?,
        "Inicio de sesión exitoso",
    )
}

pub async fn me(State(s): State<AppState>, ctx: TenantCtx) -> ApiResult<UserDto> {
    ok(
        service::current_user(&s.db, ctx.user_id, ctx.tenant_id).await?,
        "Usuario obtenido",
    )
}

/// GET /auth/tenants — lista las empresas activas del usuario autenticado.
/// Requiere token válido (TenantCtx). Sin token -> 401.
pub async fn tenant_list(
    State(s): State<AppState>,
    ctx: TenantCtx,
) -> ApiResult<Vec<TenantMembership>> {
    ok(
        service::list_tenants(&s.db, ctx.user_id, ctx.tenant_id).await?,
        "Empresas obtenidas",
    )
}

/// POST /auth/switch-tenant — cambia de empresa activa si el usuario tiene membresía vigente.
pub async fn switch_tenant(
    State(s): State<AppState>,
    ctx: TenantCtx,
    ApiJson(req): ApiJson<SwitchTenantRequest>,
) -> ApiResult<AuthResponse> {
    ok(
        service::switch_tenant(&s.db, &s.config, ctx.user_id, req.tenant_id).await?,
        "Contexto de empresa actualizado",
    )
}

/// POST /auth/logout — valida el token (sin token -> 401) y responde 200.
/// La revocación real de tokens es PENDIENTE: requiere migración acordada con Cedeño/Ushiña.
pub async fn logout(_ctx: TenantCtx) -> ApiResult<Value> {
    ok(
        Value::Null,
        "Sesión cerrada en el cliente. El token seguirá siendo válido hasta su expiración; descártalo.",
    )
}
