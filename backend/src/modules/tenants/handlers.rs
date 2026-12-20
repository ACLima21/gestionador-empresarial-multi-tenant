use super::{models::*, service};
use crate::{
    errors::{AppError, Validator},
    middleware::auth::{Role, TenantCtx},
    response::{ok, ApiJson, ApiQuery, ApiResult},
    state::AppState,
};
use axum::extract::State;

pub async fn get_me(State(s): State<AppState>, ctx: TenantCtx) -> ApiResult<TenantDto> {
    ok(
        service::get_by_id(&s.db, ctx.tenant_id).await?,
        "Empresa obtenida",
    )
}

pub async fn update_me(
    State(s): State<AppState>,
    ctx: TenantCtx,
    ApiJson(req): ApiJson<UpdateTenantRequest>,
) -> ApiResult<TenantDto> {
    ctx.require(&[Role::Admin])?;
    let mut v = Validator::new();
    if let Some(n) = &req.name {
        v.check(
            !n.trim().is_empty() && n.len() <= 120,
            "name",
            "El nombre es obligatorio (máx. 120 caracteres)",
        );
    }
    v.finish()?;
    if let Some(settings) = &req.settings {
        settings.validate()?;
    }
    ok(
        service::update(&s.db, ctx.tenant_id, req).await?,
        "Empresa actualizada",
    )
}

pub async fn get_branding(
    State(s): State<AppState>,
    ApiQuery(q): ApiQuery<BrandingQuery>,
) -> ApiResult<PublicBranding> {
    if q.subdomain.trim().is_empty() {
        return Err(AppError::BadRequest("Indica el subdominio".into()));
    }
    ok(
        service::public_branding(&s.db, &q.subdomain).await?,
        "Configuración visual obtenida",
    )
}
