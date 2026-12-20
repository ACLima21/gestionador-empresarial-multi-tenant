use std::env;

#[derive(Debug, Clone)]
pub struct Config {
    pub database_url: String,
    pub jwt_secret: String,
    pub jwt_ttl_hours: i64,
    pub port: u16,
    pub cors_origins: Vec<String>,
}

impl Config {
    pub fn from_env() -> Result<Self, String> {
        let jwt_secret = required("JWT_SECRET")?;
        validate_jwt_secret(&jwt_secret)?;
        Ok(Self {
            database_url: required("DATABASE_URL")?,
            jwt_secret,
            jwt_ttl_hours: env::var("JWT_TTL_HOURS")
                .ok()
                .and_then(|v| v.parse().ok())
                .unwrap_or(8),
            port: env::var("PORT")
                .ok()
                .and_then(|v| v.parse().ok())
                .unwrap_or(8080),
            cors_origins: env::var("CORS_ORIGINS")
                .unwrap_or_else(|_| "http://localhost:5173".into())
                .split(',')
                .map(|s| s.trim().to_string())
                .filter(|s| !s.is_empty())
                .collect(),
        })
    }
}

/// Valida que `jwt_secret` sea apto para uso en producción.
///
/// Rechaza:
/// - Secretos de menos de 32 caracteres.
/// - Secretos que empiecen por "cambia-" (valor de ejemplo del `.env.example`).
pub fn validate_jwt_secret(secret: &str) -> Result<(), String> {
    if secret.len() < 32 {
        return Err("JWT_SECRET debe tener al menos 32 caracteres".into());
    }
    if secret.starts_with("cambia-") {
        return Err(
            "JWT_SECRET no puede ser el valor de ejemplo; genera un secreto aleatorio seguro"
                .into(),
        );
    }
    Ok(())
}

fn required(key: &str) -> Result<String, String> {
    env::var(key).map_err(|_| format!("Falta la variable de entorno {key}"))
}

#[cfg(test)]
mod tests {
    use super::validate_jwt_secret;

    #[test]
    fn rejects_short_secret() {
        let err = validate_jwt_secret("corto").unwrap_err();
        assert!(
            err.contains("32"),
            "mensaje debe mencionar 32 caracteres: {err}"
        );
    }

    #[test]
    fn rejects_example_secret() {
        // Este es el valor exacto de .env.example; debe rechazarse aunque tenga más de 32 chars.
        let err = validate_jwt_secret("cambia-este-secreto-por-uno-de-al-menos-32-caracteres")
            .unwrap_err();
        assert!(
            err.contains("ejemplo") || err.contains("cambia"),
            "mensaje debe indicar el problema: {err}"
        );
    }

    #[test]
    fn accepts_valid_secret() {
        // Secretos usados en tests de integración: deben seguir pasando.
        assert!(validate_jwt_secret("test-secret-at-least-32-characters-long!").is_ok());
        assert!(validate_jwt_secret("secreto-de-prueba-con-32-o-mas-chars!!").is_ok());
    }
}
