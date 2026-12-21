use crate::{
    errors::AppError,
    modules::{auth, customers, inventory, products, sales, tenants, users},
    response::{ok, ApiResult},
    state::AppState,
};
use axum::{
    body::Body,
    extract::State,
    http::{
        header::{AUTHORIZATION, CONTENT_TYPE},
        HeaderName, Method, Request, StatusCode,
    },
    middleware::{self, Next},
    response::{IntoResponse, Response},
    routing::get,
    Router,
};
use serde_json::{json, Value};
use tower_http::{
    cors::{AllowOrigin, CorsLayer},
    trace::TraceLayer,
};

/// Intercepta respuestas 405 de Axum y las reemplaza con el contrato JSON de error.
async fn handle_405(req: Request<Body>, next: Next) -> Response {
    let resp = next.run(req).await;
    if resp.status() == StatusCode::METHOD_NOT_ALLOWED {
        return AppError::MethodNotAllowed.into_response();
    }
    resp
}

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
        .nest("/products", products::routes())
        .nest("/inventory", inventory::routes())
        .nest("/sales", sales::routes());

    Router::new()
        .nest("/api/v1", api)
        .fallback(|| async { AppError::NotFound("Ruta no encontrada".into()) })
        .layer(middleware::from_fn(handle_405))
        .layer(cors)
        .layer(TraceLayer::new_for_http())
        .with_state(state)
}

async fn health(State(state): State<AppState>) -> ApiResult<Value> {
    sqlx::query("SELECT 1").execute(&state.db).await?;
    ok(
        json!({ "service": "up", "database": "up" }),
        "Servicio operativo",
    )
}
