use super::models::*;
use crate::errors::AppError;
use sqlx::{types::Json, PgPool};
use uuid::Uuid;

pub async fn get_by_id(db: &PgPool, tenant_id: Uuid) -> Result<TenantDto, AppError> {
    sqlx::query_as::<_, TenantDto>(
        "SELECT id, name, subdomain, plan, status, settings FROM tenants WHERE id = $1",
    )
    .bind(tenant_id)
    .fetch_optional(db)
    .await?
    .ok_or_else(|| AppError::NotFound("Empresa no encontrada".into()))
}

pub async fn update(
    db: &PgPool,
    tenant_id: Uuid,
    req: UpdateTenantRequest,
) -> Result<TenantDto, AppError> {
    sqlx::query_as::<_, TenantDto>(
        "UPDATE tenants
            SET name = COALESCE($2, name),
                settings = COALESCE($3, settings),
                updated_at = now()
          WHERE id = $1
      RETURNING id, name, subdomain, plan, status, settings",
    )
    .bind(tenant_id)
    .bind(req.name.map(|n| n.trim().to_string()))
    .bind(req.settings.map(Json))
    .fetch_optional(db)
    .await?
    .ok_or_else(|| AppError::NotFound("Empresa no encontrada".into()))
}

pub async fn public_branding(db: &PgPool, subdomain: &str) -> Result<PublicBranding, AppError> {
    sqlx::query_as::<_, PublicBranding>(
        "SELECT name, subdomain, settings FROM tenants WHERE subdomain = $1 AND status = 'active'",
    )
    .bind(subdomain.trim().to_lowercase())
    .fetch_optional(db)
    .await?
    .ok_or_else(|| AppError::NotFound("Empresa no encontrada".into()))
}
