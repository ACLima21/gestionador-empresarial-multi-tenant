use super::{models::*, service};
use crate::{
    middleware::auth::{Role, TenantCtx},
    response::{created, ok, ApiJson, ApiQuery, ApiResult, Page},
    state::AppState,
};
use axum::extract::State;

pub async fn list(
    State(s): State<AppState>,
    ctx: TenantCtx,
    ApiQuery(q): ApiQuery<MovementListQuery>,
) -> ApiResult<Page<InventoryMovementDto>> {
    ok(
        service::list(&s.db, ctx.tenant_id, q).await?,
        "Movimientos de inventario obtenidos",
    )
}

pub async fn create(
    State(s): State<AppState>,
    ctx: TenantCtx,
    ApiJson(req): ApiJson<CreateMovementRequest>,
) -> ApiResult<InventoryMovementDto> {
    ctx.require(&[Role::Admin, Role::Manager])?;
    created(
        service::create(&s.db, ctx.tenant_id, ctx.user_id, req).await?,
        "Movimiento de inventario registrado",
    )
}
