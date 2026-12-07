use super::{models::*, service};
use crate::{
    middleware::auth::{Role, TenantCtx},
    response::{created, ok, ApiJson, ApiResult, Page},
    state::AppState,
};
use axum::extract::{Path, Query, State};
use serde_json::Value;
use uuid::Uuid;

const WRITERS: [Role; 2] = [Role::Admin, Role::Manager];

pub async fn list(
    State(s): State<AppState>,
    ctx: TenantCtx,
    Query(q): Query<ListQuery>,
) -> ApiResult<Page<Product>> {
    ok(service::list(&s.db, ctx.tenant_id, q).await?, "Productos obtenidos")
}

pub async fn get_one(
    State(s): State<AppState>,
    ctx: TenantCtx,
    Path(id): Path<Uuid>,
) -> ApiResult<Product> {
    ok(service::get(&s.db, ctx.tenant_id, id).await?, "Producto obtenido")
}

pub async fn create(
    State(s): State<AppState>,
    ctx: TenantCtx,
    ApiJson(i): ApiJson<ProductInput>,
) -> ApiResult<Product> {
    ctx.require(&WRITERS)?;
    created(service::create(&s.db, ctx.tenant_id, i).await?, "Producto creado")
}

pub async fn update(
    State(s): State<AppState>,
    ctx: TenantCtx,
    Path(id): Path<Uuid>,
    ApiJson(i): ApiJson<ProductInput>,
) -> ApiResult<Product> {
    ctx.require(&WRITERS)?;
    ok(service::update(&s.db, ctx.tenant_id, id, i).await?, "Producto actualizado")
}

pub async fn remove(
    State(s): State<AppState>,
    ctx: TenantCtx,
    Path(id): Path<Uuid>,
) -> ApiResult<Value> {
    ctx.require(&WRITERS)?;
    service::remove(&s.db, ctx.tenant_id, id).await?;
    ok(Value::Null, "Producto eliminado")
}
