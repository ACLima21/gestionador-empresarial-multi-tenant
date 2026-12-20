use super::{models::*, service};
use crate::{
    middleware::auth::{Role, TenantCtx},
    response::{created, ok, ApiJson, ApiPath, ApiQuery, ApiResult, Page},
    state::AppState,
};
use axum::extract::State;
use serde_json::Value;
use uuid::Uuid;

pub async fn list(
    State(s): State<AppState>,
    ctx: TenantCtx,
    ApiQuery(q): ApiQuery<ListQuery>,
) -> ApiResult<Page<Customer>> {
    ok(
        service::list(&s.db, ctx.tenant_id, q).await?,
        "Clientes obtenidos",
    )
}

pub async fn get_one(
    State(s): State<AppState>,
    ctx: TenantCtx,
    ApiPath(id): ApiPath<Uuid>,
) -> ApiResult<Customer> {
    ok(
        service::get(&s.db, ctx.tenant_id, id).await?,
        "Cliente obtenido",
    )
}

pub async fn create(
    State(s): State<AppState>,
    ctx: TenantCtx,
    ApiJson(i): ApiJson<CustomerInput>,
) -> ApiResult<Customer> {
    created(
        service::create(&s.db, ctx.tenant_id, i).await?,
        "Cliente creado",
    )
}

pub async fn update(
    State(s): State<AppState>,
    ctx: TenantCtx,
    ApiPath(id): ApiPath<Uuid>,
    ApiJson(i): ApiJson<CustomerInput>,
) -> ApiResult<Customer> {
    ok(
        service::update(&s.db, ctx.tenant_id, id, i).await?,
        "Cliente actualizado",
    )
}

pub async fn remove(
    State(s): State<AppState>,
    ctx: TenantCtx,
    ApiPath(id): ApiPath<Uuid>,
) -> ApiResult<Value> {
    ctx.require(&[Role::Admin, Role::Manager])?;
    service::remove(&s.db, ctx.tenant_id, id).await?;
    ok(Value::Null, "Cliente eliminado")
}
