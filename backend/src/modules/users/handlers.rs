use super::{models::*, service};
use crate::{
    errors::AppError,
    middleware::auth::{Role, TenantCtx},
    modules::auth::models::UserDto,
    response::{created, ok, ApiJson, ApiResult, Page},
    state::AppState,
};
use axum::extract::{Path, Query, State};
use serde_json::Value;
use uuid::Uuid;

pub async fn list(
    State(s): State<AppState>,
    ctx: TenantCtx,
    Query(q): Query<ListQuery>,
) -> ApiResult<Page<UserDto>> {
    ctx.require(&[Role::Admin, Role::Manager])?;
    ok(service::list(&s.db, ctx.tenant_id, q).await?, "Usuarios obtenidos")
}

pub async fn create(
    State(s): State<AppState>,
    ctx: TenantCtx,
    ApiJson(req): ApiJson<CreateUserRequest>,
) -> ApiResult<UserDto> {
    ctx.require(&[Role::Admin])?;
    created(service::create(&s.db, ctx.tenant_id, req).await?, "Usuario creado")
}

pub async fn change_role(
    State(s): State<AppState>,
    ctx: TenantCtx,
    Path(id): Path<Uuid>,
    ApiJson(req): ApiJson<ChangeRoleRequest>,
) -> ApiResult<UserDto> {
    ctx.require(&[Role::Admin])?;
    if id == ctx.user_id {
        return Err(AppError::Forbidden("No puedes cambiar tu propio rol".into()));
    }
    ok(service::change_role(&s.db, ctx.tenant_id, id, &req.role).await?, "Rol actualizado")
}

pub async fn remove(
    State(s): State<AppState>,
    ctx: TenantCtx,
    Path(id): Path<Uuid>,
) -> ApiResult<Value> {
    ctx.require(&[Role::Admin])?;
    if id == ctx.user_id {
        return Err(AppError::Forbidden("No puedes eliminarte a ti mismo".into()));
    }
    service::remove(&s.db, ctx.tenant_id, id).await?;
    ok(Value::Null, "Usuario removido de la empresa")
}
