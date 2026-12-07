use crate::errors::{AppError, Validator};
use serde::{Deserialize, Serialize};
use sqlx::{types::Json, FromRow};
use uuid::Uuid;

/// Ajustes por empresa. Todo tiene valor por defecto: una empresa nueva funciona
/// sin configurar nada y se personaliza después (PATCH /tenants/me).
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct TenantSettings {
    pub branding: Branding,
    pub locale: String,
    pub currency: String,
    pub timezone: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Branding {
    pub primary_color: String,
    pub secondary_color: String,
    pub logo_url: Option<String>,
}

impl Default for Branding {
    fn default() -> Self {
        Self {
            primary_color: "#2563eb".into(),
            secondary_color: "#475569".into(),
            logo_url: None,
        }
    }
}

impl Default for TenantSettings {
    fn default() -> Self {
        Self {
            branding: Branding::default(),
            locale: "es-EC".into(),
            currency: "USD".into(),
            timezone: "America/Guayaquil".into(),
        }
    }
}

fn is_hex_color(s: &str) -> bool {
    s.len() == 7 && s.starts_with('#') && s[1..].chars().all(|c| c.is_ascii_hexdigit())
}

impl TenantSettings {
    pub fn validate(&self) -> Result<(), AppError> {
        let mut v = Validator::new();
        v.check(
            is_hex_color(&self.branding.primary_color),
            "settings.branding.primaryColor",
            "Debe ser un color hexadecimal, por ejemplo #2563eb",
        )
        .check(
            is_hex_color(&self.branding.secondary_color),
            "settings.branding.secondaryColor",
            "Debe ser un color hexadecimal, por ejemplo #475569",
        )
        .check(
            self.branding.logo_url.as_deref().map_or(true, |u| {
                (u.starts_with("https://") || u.starts_with("http://")) && u.len() <= 500
            }),
            "settings.branding.logoUrl",
            "Debe ser una URL http(s) de hasta 500 caracteres",
        )
        .check(
            !self.locale.trim().is_empty() && self.locale.len() <= 20,
            "settings.locale",
            "Idioma inválido",
        )
        .check(
            self.currency.len() == 3 && self.currency.chars().all(|c| c.is_ascii_uppercase()),
            "settings.currency",
            "Debe ser un código ISO de 3 letras, por ejemplo USD",
        )
        .check(
            !self.timezone.trim().is_empty() && self.timezone.len() <= 64,
            "settings.timezone",
            "Zona horaria inválida",
        );
        v.finish()
    }
}

#[derive(Debug, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct TenantDto {
    pub id: Uuid,
    pub name: String,
    pub subdomain: String,
    pub plan: String,
    pub status: String,
    pub settings: Json<TenantSettings>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateTenantRequest {
    pub name: Option<String>,
    /// Reemplaza el objeto de ajustes completo: el cliente envía el actual con sus cambios.
    pub settings: Option<TenantSettings>,
}

#[derive(Debug, Deserialize)]
pub struct BrandingQuery {
    pub subdomain: String,
}

#[derive(Debug, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct PublicBranding {
    pub name: String,
    pub subdomain: String,
    pub settings: Json<TenantSettings>,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn default_settings_are_valid() {
        assert!(TenantSettings::default().validate().is_ok());
    }

    #[test]
    fn rejects_bad_color() {
        let mut s = TenantSettings::default();
        s.branding.primary_color = "azul".into();
        assert!(s.validate().is_err());
    }

    #[test]
    fn empty_json_uses_defaults() {
        let s: TenantSettings = serde_json::from_str("{}").unwrap();
        assert_eq!(s.currency, "USD");
    }
}
