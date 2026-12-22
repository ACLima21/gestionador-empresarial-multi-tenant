use super::{models::*, service};
use crate::{
    middleware::auth::{Role, TenantCtx},
    response::{created, ok, ApiJson, ApiPath, ApiQuery, ApiResult, Page},
    state::AppState,
};
use axum::extract::State;
use uuid::Uuid;

pub async fn list(
    State(s): State<AppState>,
    ctx: TenantCtx,
    ApiQuery(q): ApiQuery<SaleListQuery>,
) -> ApiResult<Page<SaleSummaryDto>> {
    ok(
        service::list(&s.db, ctx.tenant_id, q).await?,
        "Ventas obtenidas",
    )
}

pub async fn summary(State(s): State<AppState>, ctx: TenantCtx) -> ApiResult<SalesKpiDto> {
    ok(
        service::summary(&s.db, ctx.tenant_id).await?,
        "Resumen de ventas obtenido",
    )
}

pub async fn get_one(
    State(s): State<AppState>,
    ctx: TenantCtx,
    ApiPath(id): ApiPath<Uuid>,
) -> ApiResult<SaleDetailDto> {
    ok(
        service::get_by_id(&s.db, ctx.tenant_id, id).await?,
        "Detalle de venta obtenido",
    )
}

pub async fn create(
    State(s): State<AppState>,
    ctx: TenantCtx,
    ApiJson(req): ApiJson<CreateSaleRequest>,
) -> ApiResult<SaleDetailDto> {
    created(
        service::create(&s.db, ctx.tenant_id, ctx.user_id, req).await?,
        "Venta registrada con éxito",
    )
}

pub async fn cancel(
    State(s): State<AppState>,
    ctx: TenantCtx,
    ApiPath(id): ApiPath<Uuid>,
) -> ApiResult<SaleDetailDto> {
    ctx.require(&[Role::Admin, Role::Manager])?;
    ok(
        service::cancel(&s.db, ctx.tenant_id, ctx.user_id, id).await?,
        "Venta anulada y stock restaurado",
    )
}
