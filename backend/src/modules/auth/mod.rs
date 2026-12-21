mod handlers;
pub mod models;
pub mod service;

use crate::state::AppState;
use axum::{
    routing::{get, post},
    Router,
};

pub fn routes() -> Router<AppState> {
    Router::new()
        .route("/register", post(handlers::register))
        .route("/login", post(handlers::login))
        .route("/me", get(handlers::me))
        .route("/tenants", get(handlers::tenant_list))
        .route("/switch-tenant", post(handlers::switch_tenant))
        .route("/logout", post(handlers::logout))
}
