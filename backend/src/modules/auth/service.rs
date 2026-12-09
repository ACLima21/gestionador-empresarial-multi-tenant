use super::models::*;
use crate::{
    config::Config,
    errors::AppError,
    middleware::auth::issue_token,
    modules::tenants::{models::TenantSettings, service as tenants},
};
use argon2::{
    password_hash::{rand_core::OsRng, PasswordHash, PasswordHasher, PasswordVerifier, SaltString},
    Argon2,
};
use sqlx::{types::Json, PgPool};
use std::sync::OnceLock;
use uuid::Uuid;

/// Hash ficticio precalculado para mantener tiempo constante cuando el correo no existe.
/// Se usa exclusivamente en la rama de "usuario no encontrado" del login.
static DUMMY_HASH: OnceLock<String> = OnceLock::new();

fn dummy_hash() -> &'static str {
    DUMMY_HASH.get_or_init(|| {
        // Se genera una sola vez al primer acceso; en producción esto es el arranque.
        hash_password("dummy-password-for-timing-protection-only").unwrap_or_default()
    })
}

pub fn hash_password(password: &str) -> Result<String, AppError> {
    let salt = SaltString::generate(&mut OsRng);
    Argon2::default()
        .hash_password(password.as_bytes(), &salt)
        .map(|h| h.to_string())
        .map_err(|e| AppError::Internal(e.to_string()))
}

pub fn verify_password(password: &str, hash: &str) -> bool {
    PasswordHash::new(hash)
        .map(|p| Argon2::default().verify_password(password.as_bytes(), &p).is_ok())
        .unwrap_or(false)
}

/// Argon2 es costoso en CPU: se ejecuta fuera del hilo async.
pub async fn hash_async(password: String) -> Result<String, AppError> {
    tokio::task::spawn_blocking(move || hash_password(&password))
        .await
        .map_err(|e| AppError::Internal(e.to_string()))?
}

async fn verify_async(password: String, hash: String) -> bool {
    tokio::task::spawn_blocking(move || verify_password(&password, &hash))
        .await
        .unwrap_or(false)
}

pub async fn register(
    db: &PgPool,
    cfg: &Config,
    mut req: RegisterRequest,
) -> Result<AuthResponse, AppError> {
    req.normalize();
    req.validate()?;
    let hash = hash_async(req.password.clone()).await?;

    let mut tx = db.begin().await?;
    let tenant_id: Uuid = sqlx::query_scalar(
        "INSERT INTO tenants (name, subdomain, settings) VALUES ($1, $2, $3) RETURNING id",
    )
    .bind(&req.company_name)
    .bind(&req.subdomain)
    .bind(Json(TenantSettings::default()))
    .fetch_one(&mut *tx)
    .await?;

    let user_id: Uuid = sqlx::query_scalar(
        "INSERT INTO users (email, password_hash, full_name) VALUES ($1, $2, $3) RETURNING id",
    )
    .bind(&req.email)
    .bind(&hash)
    .bind(&req.full_name)
    .fetch_one(&mut *tx)
    .await?;

    sqlx::query("INSERT INTO memberships (user_id, tenant_id, role) VALUES ($1, $2, 'admin')")
        .bind(user_id)
        .bind(tenant_id)
        .execute(&mut *tx)
        .await?;
    tx.commit().await?;

    let user = UserDto {
        id: user_id,
        email: req.email,
        full_name: req.full_name,
        role: "admin".into(),
        tenant_id,
    };
    build_auth(db, cfg, user).await
}

pub async fn login(
    db: &PgPool,
    cfg: &Config,
    req: LoginRequest,
) -> Result<AuthResponse, AppError> {
    req.validate()?;
    let invalid = || AppError::Unauthorized("Credenciales inválidas".into());

    let row: Option<(Uuid, String, String, bool)> = sqlx::query_as(
        "SELECT id, password_hash, full_name, is_active FROM users WHERE email = $1",
    )
    .bind(req.email.trim().to_lowercase())
    .fetch_optional(db)
    .await?;

    // Timing-safe: si el correo no existe ejecutamos igualmente Argon2 contra un hash ficticio
    // para que el tiempo de respuesta no revele si la cuenta existe o no.
    match row {
        None => {
            let dummy = dummy_hash().to_string();
            verify_async(req.password, dummy).await;
            Err(invalid())
        }
        Some((user_id, hash, full_name, active)) => {
            if !verify_async(req.password, hash).await || !active {
                return Err(invalid());
            }

            let memberships: Vec<(Uuid, String)> = sqlx::query_as(
                "SELECT m.tenant_id, m.role FROM memberships m
                   JOIN tenants t ON t.id = m.tenant_id
                  WHERE m.user_id = $1 AND t.status = 'active'
                  ORDER BY m.created_at",
            )
            .bind(user_id)
            .fetch_all(db)
            .await?;

            let (tenant_id, role) = match (req.tenant_id, memberships.as_slice()) {
                (_, []) => {
                    return Err(AppError::Forbidden(
                        "No perteneces a ninguna empresa activa".into(),
                    ))
                }
                (Some(t), list) => list
                    .iter()
                    .find(|(id, _)| *id == t)
                    .cloned()
                    .ok_or_else(|| {
                        AppError::Forbidden("No tienes acceso a esa empresa".into())
                    })?,
                (None, [one]) => one.clone(),
                (None, _) => {
                    return Err(AppError::BadRequest(
                        "Perteneces a varias empresas: indica tenantId".into(),
                    ))
                }
            };

            let email = req.email.trim().to_lowercase();
            build_auth(db, cfg, UserDto { id: user_id, email, full_name, role, tenant_id }).await
        }
    }
}

async fn build_auth(
    db: &PgPool,
    cfg: &Config,
    user: UserDto,
) -> Result<AuthResponse, AppError> {
    let tenant = tenants::get_by_id(db, user.tenant_id).await?;
    let (token, expires_in) = issue_token(cfg, user.id, user.tenant_id)?;
    Ok(AuthResponse { token, token_type: "Bearer", expires_in, user, tenant })
}

pub async fn current_user(
    db: &PgPool,
    user_id: Uuid,
    tenant_id: Uuid,
) -> Result<UserDto, AppError> {
    sqlx::query_as::<_, UserDto>(
        "SELECT u.id, u.email, u.full_name, m.role, m.tenant_id
           FROM users u JOIN memberships m ON m.user_id = u.id
          WHERE u.id = $1 AND m.tenant_id = $2",
    )
    .bind(user_id)
    .bind(tenant_id)
    .fetch_optional(db)
    .await?
    .ok_or_else(|| AppError::NotFound("Usuario no encontrado".into()))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn password_roundtrip() {
        let h = hash_password("secreto123").unwrap();
        assert!(verify_password("secreto123", &h));
        assert!(!verify_password("otra", &h));
    }

    // 1.3-a: el hash no contiene la contraseña en claro
    #[test]
    fn hash_does_not_contain_plaintext() {
        let password = "mi_contrasena_super_secreta";
        let h = hash_password(password).unwrap();
        assert!(!h.contains(password), "El hash no debe contener la contraseña en claro");
    }

    // 1.3-b: el hash empieza por "$argon2id$" (confirma argon2id con salt aleatorio)
    #[test]
    fn hash_starts_with_argon2id() {
        let h = hash_password("cualquier").unwrap();
        assert!(h.starts_with("$argon2id$"), "Se esperaba formato argon2id, obtenido: {h}");
    }

    // 1.3-c: dos hashes de la misma contraseña son distintos (salt aleatorio por contraseña)
    #[test]
    fn two_hashes_differ() {
        let h1 = hash_password("misma").unwrap();
        let h2 = hash_password("misma").unwrap();
        assert_ne!(h1, h2, "Cada hash debe usar un salt diferente");
    }
}
