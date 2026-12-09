use crate::{
    errors::AppError,
    modules::{auth, customers, products, tenants, users},
    response::{ok, ApiResult},
    state::AppState,
};
use axum::{
    extract::State,
    http::{
        header::{AUTHORIZATION, CONTENT_TYPE},
        HeaderName, Method,
    },
    routing::get,
    Router,
};
use serde_json::{json, Value};
use tower_http::{
    cors::{AllowOrigin, CorsLayer},
    trace::TraceLayer,
};

pub fn build_router(state: AppState) -> Router {
    let origins = state
        .config
        .cors_origins
        .iter()
        .filter_map(|o| o.parse().ok())
        .collect::<Vec<_>>();

    let cors = CorsLayer::new()
        .allow_origin(AllowOrigin::list(origins))
        .allow_methods([
            Method::GET,
            Method::POST,
            Method::PATCH,
            Method::PUT,
            Method::DELETE,
        ])
        .allow_headers([
            AUTHORIZATION,
            CONTENT_TYPE,
            HeaderName::from_static("x-tenant-id"),
        ]);

    let api = Router::new()
        .route("/health", get(health))
        .nest("/auth", auth::routes())
        .nest("/tenants", tenants::routes())
        .nest("/users", users::routes())
        .nest("/customers", customers::routes())
        .nest("/products", products::routes());

    Router::new()
        .nest("/api/v1", api)
        .fallback(|| async { AppError::NotFound("Ruta no encontrada".into()) })
        .layer(cors)
        .layer(TraceLayer::new_for_http())
        .with_state(state)
}

async fn health(State(state): State<AppState>) -> ApiResult<Value> {
    sqlx::query("SELECT 1").execute(&state.db).await?;
    ok(json!({ "service": "up", "database": "up" }), "Servicio operativo")
}
