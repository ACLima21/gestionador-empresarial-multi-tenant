use super::{models::*, service};
use crate::{
    middleware::auth::TenantCtx,
    response::{created, ok, ApiJson, ApiResult},
    state::AppState,
};
use axum::extract::State;

pub async fn register(
    State(s): State<AppState>,
    ApiJson(req): ApiJson<RegisterRequest>,
) -> ApiResult<AuthResponse> {
    created(service::register(&s.db, &s.config, req).await?, "Empresa registrada con éxito")
}

pub async fn login(
    State(s): State<AppState>,
    ApiJson(req): ApiJson<LoginRequest>,
) -> ApiResult<AuthResponse> {
    ok(service::login(&s.db, &s.config, req).await?, "Inicio de sesión exitoso")
}

pub async fn me(State(s): State<AppState>, ctx: TenantCtx) -> ApiResult<UserDto> {
    ok(service::current_user(&s.db, ctx.user_id, ctx.tenant_id).await?, "Usuario obtenido")
}
